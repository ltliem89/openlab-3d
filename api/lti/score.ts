/**
 * OPENLAB 3D — Vòng 9 (5): LTI 1.3 Advantage backend — score endpoint.
 *
 * POST /api/lti/score — frontend (sau này nối từ stub submitGradePassback
 * trong src/packaging/xapiEmitter.ts) gửi { score0to100, workflowId }.
 *
 * Luồng:
 *  1. Verify cookie session (như /api/lti/session).
 *  2. Validate body: score0to100 là số 0–100, workflowId là chuỗi khác rỗng.
 *  3. Lấy access token OAuth2 client_credentials tại LTI_TOKEN_ENDPOINT_URL
 *     (scope lti-ags/score + lineitem, Basic client_id:client_secret với
 *     LTI_CLIENT_SECRET), cache tới exp − 60s.
 *  4. POST tới {lineitem_url}/scores (lineitem_url ưu tiên từ session claim,
 *     fallback LTI_LINEITEM_URL) với body AGS:
 *     { userId: sub, scoreGiven, scoreMaximum: 100,
 *       activityProgress: 'Completed', gradingProgress: 'FullyGraded',
 *       timestamp: ISO }.
 *  5. Ánh xạ lỗi LMS: 401 → refresh token 1 lần rồi thử lại; 403 →
 *     missing-scope; 404 → bad-lineitem; 200/201/204 → { status: 'submitted' }.
 *
 * KHÔNG log client_secret / access token. Token chỉ giữ trong bộ nhớ của
 * function (không ghi disk, không trả về client).
 * Handler export default (Vercel) + export named `handler` (để test import).
 */

import { verifyLtiSession } from './session';

export interface LtiRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  url?: string;
  body?: unknown;
  rawBody?: string;
  on?: (event: string, listener: (...args: unknown[]) => void) => void;
}

export interface LtiResponse {
  setHeader(name: string, value: string | string[]): void;
  writeHead(statusCode: number, headers?: Record<string, string | string[]>): void;
  end(body?: string): void;
}

function env(name: string): string | undefined {
  const proc = (globalThis as {
    process?: { env?: Record<string, string | undefined> };
  }).process;
  const value = proc?.env?.[name];
  return value && value.length > 0 ? value : undefined;
}

function base64EncodeUtf8(value: string): string {
  const g = globalThis as {
    Buffer?: { from: (s: string, enc: string) => { toString: (enc: string) => string } };
  };
  if (g.Buffer) return g.Buffer.from(value, 'utf-8').toString('base64');
  return btoa(unescape(encodeURIComponent(value)));
}

function sendJson(res: LtiResponse, status: number, data: unknown): void {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

async function readBodyText(req: LtiRequest): Promise<string> {
  if (typeof req.body === 'string') return req.body;
  if (req.body && typeof req.body === 'object') return JSON.stringify(req.body);
  if (typeof req.rawBody === 'string') return req.rawBody;
  if (typeof req.on === 'function') {
    return new Promise<string>((resolve) => {
      const chunks: string[] = [];
      let done = false;
      const finish = (value: string): void => {
        if (!done) {
          done = true;
          resolve(value);
        }
      };
      req.on!('data', (chunk: unknown) => chunks.push(String(chunk)));
      req.on!('end', () => finish(chunks.join('')));
      req.on!('error', () => finish(''));
    });
  }
  return '';
}

// ---------------------------------------------------------------------------
// Access token cache (bộ nhớ function, tới exp − 60s)
// ---------------------------------------------------------------------------

interface CachedToken {
  endpoint: string;
  accessToken: string;
  expiresAtMs: number;
}

let cachedToken: CachedToken | null = null;

export function clearCachedAccessToken(): void {
  cachedToken = null;
}

const AGS_SCOPE =
  'https://purl.imsglobal.org/spec/lti-ags/scope/score ' +
  'https://purl.imsglobal.org/spec/lti-ags/scope/lineitem';

async function fetchAccessToken(
  tokenEndpoint: string,
  clientId: string,
  clientSecret: string,
): Promise<string> {
  const now = Date.now();
  if (
    cachedToken &&
    cachedToken.endpoint === tokenEndpoint &&
    cachedToken.expiresAtMs > now
  ) {
    return cachedToken.accessToken;
  }
  const res = await fetch(tokenEndpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: `Basic ${base64EncodeUtf8(`${clientId}:${clientSecret}`)}`,
    },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      scope: AGS_SCOPE,
    }).toString(),
  });
  if (!res.ok) {
    throw new Error(`token-endpoint-http-${res.status}`);
  }
  const data = (await res.json()) as {
    access_token?: unknown;
    expires_in?: unknown;
  };
  if (typeof data.access_token !== 'string' || !data.access_token) {
    throw new Error('token-endpoint-no-access-token');
  }
  const expiresInSeconds =
    typeof data.expires_in === 'number' && Number.isFinite(data.expires_in)
      ? data.expires_in
      : 3600;
  // Cache tới exp − 60s (không bao giờ cache token đã hết hạn).
  const ttlMs = Math.max(0, (expiresInSeconds - 60) * 1000);
  cachedToken = {
    endpoint: tokenEndpoint,
    accessToken: data.access_token,
    expiresAtMs: now + ttlMs,
  };
  return data.access_token;
}

// ---------------------------------------------------------------------------
// Handler
// ---------------------------------------------------------------------------

export async function handler(req: LtiRequest, res: LtiResponse): Promise<void> {
  if ((req.method ?? 'GET').toUpperCase() !== 'POST') {
    sendJson(res, 405, { error: 'method-not-allowed' });
    return;
  }

  // 1. Verify cookie session.
  const session = await verifyLtiSession(req);
  if (!session) {
    sendJson(res, 401, { error: 'unauthenticated' });
    return;
  }

  // 2. Validate body.
  let parsed: unknown = null;
  try {
    const text = await readBodyText(req);
    parsed = text ? JSON.parse(text) : null;
  } catch {
    sendJson(res, 400, { error: 'invalid-json' });
    return;
  }
  const body = (parsed ?? {}) as Record<string, unknown>;
  const scoreRaw = body.score0to100;
  const workflowId = body.workflowId;
  const score =
    typeof scoreRaw === 'number' && Number.isFinite(scoreRaw) ? scoreRaw : NaN;
  if (Number.isNaN(score) || score < 0 || score > 100) {
    sendJson(res, 400, { error: 'invalid-score' });
    return;
  }
  if (typeof workflowId !== 'string' || workflowId.trim().length === 0) {
    sendJson(res, 400, { error: 'invalid-workflowId' });
    return;
  }

  // 3. Cấu hình AGS.
  const lineitemUrl = session.lineitem_url ?? env('LTI_LINEITEM_URL');
  const tokenEndpoint = env('LTI_TOKEN_ENDPOINT_URL');
  const clientId = env('LTI_CLIENT_ID');
  const clientSecret = env('LTI_CLIENT_SECRET');
  if (!lineitemUrl || !tokenEndpoint || !clientId || !clientSecret) {
    console.error('[lti/score] missing AGS configuration');
    sendJson(res, 500, { error: 'grade-passback-not-configured' });
    return;
  }
  const scoresUrl = `${lineitemUrl.replace(/\/$/, '')}/scores`;
  const scoreBody = {
    userId: session.sub,
    scoreGiven: score,
    scoreMaximum: 100,
    activityProgress: 'Completed',
    gradingProgress: 'FullyGraded',
    timestamp: new Date().toISOString(),
  };

  // 4. POST score; 401 → refresh token 1 lần rồi thử lại.
  for (let attempt = 0; attempt < 2; attempt += 1) {
    let accessToken: string;
    try {
      accessToken = await fetchAccessToken(tokenEndpoint, clientId, clientSecret);
    } catch {
      console.error('[lti/score] token endpoint failed');
      sendJson(res, 502, { error: 'token-endpoint-error' });
      return;
    }
    let agsRes: Response;
    try {
      agsRes = await fetch(scoresUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(scoreBody),
      });
    } catch {
      console.error('[lti/score] AGS request failed');
      sendJson(res, 502, { error: 'ags-error' });
      return;
    }
    if (agsRes.status === 401 && attempt === 0) {
      // Token có thể đã hết hạn sớm: xóa cache, lấy token mới, thử lại 1 lần.
      clearCachedAccessToken();
      continue;
    }
    if (agsRes.status === 401) {
      sendJson(res, 502, { error: 'ags-unauthorized' });
      return;
    }
    if (agsRes.status === 403) {
      sendJson(res, 403, { error: 'missing-scope' });
      return;
    }
    if (agsRes.status === 404) {
      sendJson(res, 404, { error: 'bad-lineitem' });
      return;
    }
    if (
      agsRes.status === 200 ||
      agsRes.status === 201 ||
      agsRes.status === 204
    ) {
      sendJson(res, 200, { status: 'submitted' });
      return;
    }
    sendJson(res, 502, { error: 'ags-error' });
    return;
  }
}

export default handler;
