/**
 * OPENLAB 3D — Vòng 9 (5): LTI 1.3 Advantage backend — launch endpoint.
 *
 * POST /api/lti/launch — LMS (Moodle / Canvas / ...) POST form
 * `application/x-www-form-urlencoded` với `id_token` (JWT LTI 1.3) + `state`.
 *
 * Luồng:
 *  1. Từ chối method khác POST, Content-Type khác form, body > 64 KiB.
 *  2. Xác thực chữ ký id_token bằng JWKS của LMS (createRemoteJWKSet,
 *     cache theo kid) với issuer = LTI_ISSUER, audience = LTI_CLIENT_ID,
 *     clockTolerance 60s. Kiểm deployment_id === LTI_DEPLOYMENT_ID và
 *     nonce phải có mặt.
 *  3. Thành công: ký session JWT riêng (HS256, LTI_SESSION_SECRET,
 *     exp 4 giờ), set cookie httpOnly Secure SameSite=None, redirect 302
 *     về /?lti=1.
 *  4. Thất bại: trang lỗi HTML tĩnh song ngữ, KHÔNG lộ stack trace hay
 *     chi tiết JWT. Token hết hạn → thông điệp riêng; deployment_id sai →
 *     403 + log server; JWKS không lấy được và không có key cache → 502.
 *
 * CHỐNG REPLAY NONCE (Vòng 10 (2)): hai lớp.
 *  (a) KV nonce (chính): sau khi xác thực id_token, nonce được ghi vào
 *      Vercel KV (Upstash Redis) bằng SET NX EX — ghi lần 2 trả null →
 *      replay → 401. KV chưa cấu hình → không chặn (hành vi Vòng 9) +
 *      cảnh báo log; KV lỗi/timeout → chặn 502, trừ khi LTI_NONCE_FAIL_OPEN=1.
 *      Xem api/lti/ltiNonceKv.ts.
 *  (b) Cookie state dùng một lần (bổ sung): khi launch đi qua login
 *      initiation (/api/lti/login), cookie ol3d_lti_state mang state+nonce
 *      đã ký; launch đối chiếu rồi xóa cookie. Launch trực tiếp không có
 *      cookie → giữ hành vi cũ (chỉ kiểm nonce có mặt) + ghi log.
 *      Giới hạn: Safari ITP có thể chặn cookie SameSite=None trong iframe
 *      → rơi về cửa sổ thời hạn token; KV vẫn là lớp chính.
 *      Xem api/lti/ltiState.ts.
 *
 * Biến môi trường (KHÔNG đặt giá trị thật trong repo):
 *  LTI_ISSUER, LTI_CLIENT_ID, LTI_DEPLOYMENT_ID, LTI_JWKS_URL,
 *  LTI_LINEITEM_URL (fallback), LTI_SESSION_SECRET (tự sinh 32+ byte).
 *
 * KHÔNG sửa vercel.json: Vercel tự nhận thư mục api/ làm Serverless Function.
 * Handler export default (Vercel) + export named `handler` (để test import).
 */

import {
  createRemoteJWKSet,
  decodeProtectedHeader,
  importJWK,
  jwtVerify,
  SignJWT,
  type JWTPayload,
} from 'jose';
import {
  getCookieHeader,
  parseCookies,
  sendHtml,
  type LtiRequest,
  type LtiResponse,
} from './ltiError';
import {
  clearLtiStateCookieHeader,
  LTI_STATE_COOKIE,
  verifyLtiState,
} from './ltiState';
import {
  checkAndStoreNonce,
  isNonceFailOpenEnabled,
  LTI_NONCE_KV_DEFAULT_TTL_SECONDS,
} from './ltiNonceKv';

// Re-export để endpoint khác (session.ts) dùng chung kiểu.
export type { LtiRequest, LtiResponse };

// ---------------------------------------------------------------------------
// Hằng số
// ---------------------------------------------------------------------------

export const LTI_SESSION_COOKIE = 'ol3d_lti_session';
export const LTI_SESSION_MAX_AGE_SECONDS = 4 * 60 * 60; // 4 giờ
export const LTI_LAUNCH_MAX_BODY_BYTES = 64 * 1024; // 64 KiB
export const LTI_SESSION_ISSUER = 'openlab-3d';
export const LTI_SESSION_AUDIENCE = 'openlab-3d-lti';

const LTI_DEPLOYMENT_CLAIM =
  'https://purl.imsglobal.org/spec/lti/claim/deployment_id';
const LTI_ROLES_CLAIM = 'https://purl.imsglobal.org/spec/lti/claim/roles';
const LTI_CONTEXT_CLAIM = 'https://purl.imsglobal.org/spec/lti/claim/context';
const LTI_AGS_ENDPOINT_CLAIM =
  'https://purl.imsglobal.org/spec/lti-ags/claim/endpoint';

// ---------------------------------------------------------------------------
// Env / JWKS cache
// ---------------------------------------------------------------------------

function env(name: string): string | undefined {
  const proc = (globalThis as {
    process?: { env?: Record<string, string | undefined> };
  }).process;
  const value = proc?.env?.[name];
  return value && value.length > 0 ? value : undefined;
}

/** createRemoteJWKSet cache theo JWKS URL (mỗi URL một instance). */
const remoteJwksByUrl = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

function getRemoteJWKSet(jwksUrl: string): ReturnType<typeof createRemoteJWKSet> {
  let set = remoteJwksByUrl.get(jwksUrl);
  if (!set) {
    set = createRemoteJWKSet(new URL(jwksUrl), {
      cacheMaxAge: 10 * 60 * 1000, // 10 phút
      cooldownDuration: 30 * 1000, // 30 giây
      timeoutDuration: 5 * 1000, // 5 giây
    });
    remoteJwksByUrl.set(jwksUrl, set);
  }
  return set;
}

/**
 * Cache key đã lấy được, theo kid — dùng làm fallback khi JWKS fetch lỗi.
 * Được nạp mỗi lần launch thành công lấy JWKS (fetch trực tiếp 1 lần);
 * nếu fetch lỗi mà kid đã có trong cache thì vẫn xác thực được.
 */
const cachedJwkByKid = new Map<string, Record<string, unknown>>();

async function refreshJwksCache(jwksUrl: string): Promise<void> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(jwksUrl, { signal: controller.signal });
    if (!res.ok) return;
    const data = (await res.json()) as { keys?: Array<Record<string, unknown>> };
    if (!Array.isArray(data.keys)) return;
    for (const key of data.keys) {
      if (typeof key.kid === 'string' && key.kid) {
        cachedJwkByKid.set(key.kid, key);
      }
    }
  } catch {
    // Lấy JWKS lỗi: không chặn launch — jwtVerify qua remote set vẫn có
    // cache riêng của nó; fallback key cache chỉ dùng khi verify lỗi JWKS.
  } finally {
    clearTimeout(timer);
  }
}

function isJwksError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = (err as { code?: unknown }).code;
  if (typeof code === 'string' && code.startsWith('ERR_JWKS')) return true;
  if ((err as { name?: unknown }).name === 'JWKSTimeout') return true;
  // jose v6: lỗi fetch JWKS lan ra ngoài dạng TypeError 'fetch failed'
  // (không bọc mã ERR_JWKS_*), cho cả timeout / DNS / connection refused.
  // Không nhầm với lỗi chữ ký: lỗi chữ ký là ERR_JWS_* / ERR_JWT_*.
  if (err instanceof TypeError) {
    const message = (err as Error).message ?? '';
    if (
      message.includes('fetch failed') ||
      message.includes('Failed to fetch')
    ) {
      return true;
    }
  }
  return false;
}

// ---------------------------------------------------------------------------
// Đọc body form (giới hạn kích thước)
// ---------------------------------------------------------------------------

async function readBodyText(req: LtiRequest): Promise<string | null> {
  if (typeof req.body === 'string') {
    return req.body.length <= LTI_LAUNCH_MAX_BODY_BYTES ? req.body : null;
  }
  if (req.body && typeof req.body === 'object') {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(req.body as Record<string, unknown>)) {
      if (typeof v === 'string') params.set(k, v);
    }
    const text = params.toString();
    return text.length <= LTI_LAUNCH_MAX_BODY_BYTES ? text : null;
  }
  if (typeof req.rawBody === 'string') {
    return req.rawBody.length <= LTI_LAUNCH_MAX_BODY_BYTES ? req.rawBody : null;
  }
  if (typeof req.on === 'function') {
    return new Promise<string | null>((resolve) => {
      const chunks: string[] = [];
      let size = 0;
      let done = false;
      const finish = (value: string | null): void => {
        if (!done) {
          done = true;
          resolve(value);
        }
      };
      req.on!('data', (chunk: unknown) => {
        const text = String(chunk);
        size += text.length;
        if (size > LTI_LAUNCH_MAX_BODY_BYTES) {
          finish(null);
          return;
        }
        chunks.push(text);
      });
      req.on!('end', () => finish(chunks.join('')));
      req.on!('error', () => finish(null));
    });
  }
  return '';
}

// ---------------------------------------------------------------------------
// Session JWT riêng của OpenLab 3D
// ---------------------------------------------------------------------------

export interface LtiSessionPayload extends JWTPayload {
  sub: string;
  name: string;
  roles: string[];
  courseId: string | null;
  deployment_id: string;
  lineitem_url: string | null;
  /**
   * Vòng 9 (5) SPA wiring: email chỉ có khi LMS cấp trong id_token (không
   * bịa — null khi không có, SPA dùng account thay mbox); platform_issuer là
   * homePage của xAPI account (định danh LMS phát hành launch).
   */
  email: string | null;
  platform_issuer: string;
}

async function signSession(
  payload: Omit<LtiSessionPayload, 'iss' | 'aud' | 'exp' | 'iat'>,
  secret: string,
): Promise<string> {
  return new SignJWT(payload as unknown as JWTPayload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuer(LTI_SESSION_ISSUER)
    .setAudience(LTI_SESSION_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${LTI_SESSION_MAX_AGE_SECONDS}s`)
    .sign(new TextEncoder().encode(secret));
}

// ---------------------------------------------------------------------------
// Handler
// ---------------------------------------------------------------------------

export async function handler(req: LtiRequest, res: LtiResponse): Promise<void> {
  // 1. Chỉ nhận POST.
  if ((req.method ?? 'GET').toUpperCase() !== 'POST') {
    sendHtml(
      res,
      405,
      'Phương thức không được phép',
      'Method not allowed',
      'Endpoint này chỉ nhận POST từ LMS.',
      'This endpoint only accepts POST from the LMS.',
    );
    return;
  }

  // 2. Chỉ nhận form urlencoded.
  const contentType = String(req.headers['content-type'] ?? '').toLowerCase();
  if (!contentType.startsWith('application/x-www-form-urlencoded')) {
    sendHtml(
      res,
      415,
      'Định dạng không được hỗ trợ',
      'Unsupported media type',
      'LMS phải gửi launch dưới dạng form (application/x-www-form-urlencoded).',
      'The LMS must send the launch as a form (application/x-www-form-urlencoded).',
    );
    return;
  }

  // 3. Cấu hình server phải đủ (thiếu → 500 chung chung, không lộ tên biến).
  const issuer = env('LTI_ISSUER');
  const clientId = env('LTI_CLIENT_ID');
  const deploymentId = env('LTI_DEPLOYMENT_ID');
  const jwksUrl = env('LTI_JWKS_URL');
  const sessionSecret = env('LTI_SESSION_SECRET');
  if (!issuer || !clientId || !deploymentId || !jwksUrl || !sessionSecret) {
    console.error('[lti/launch] missing LTI server configuration');
    sendHtml(
      res,
      500,
      'Lỗi cấu hình máy chủ',
      'Server configuration error',
      'Máy chủ chưa cấu hình LTI. Vui lòng liên hệ quản trị viên.',
      'The server is not configured for LTI. Please contact an administrator.',
    );
    return;
  }

  // 4. Đọc body (giới hạn 64 KiB).
  const bodyText = await readBodyText(req);
  if (bodyText === null) {
    sendHtml(
      res,
      413,
      'Nội dung quá lớn',
      'Payload too large',
      'Nội dung launch vượt quá giới hạn cho phép.',
      'The launch payload exceeds the allowed size.',
    );
    return;
  }
  const form = new URLSearchParams(bodyText);
  const idToken = form.get('id_token');
  const state = form.get('state');
  if (!idToken || !state) {
    sendHtml(
      res,
      400,
      'Thiếu thông tin launch',
      'Missing launch information',
      'Không nhận được id_token hoặc state từ LMS. Hãy mở lại bài từ LMS.',
      'No id_token or state was received from the LMS. Please relaunch from the LMS.',
    );
    return;
  }

  // 5. Xác thực id_token bằng JWKS.
  let payload: JWTPayload;
  try {
    const kid = decodeProtectedHeader(idToken).kid;
    await refreshJwksCache(jwksUrl);
    try {
      const verified = await jwtVerify(idToken, getRemoteJWKSet(jwksUrl), {
        issuer,
        audience: clientId,
        algorithms: ['RS256', 'RS384', 'RS512'],
        clockTolerance: 60,
      });
      payload = verified.payload;
    } catch (verifyErr) {
      if (isJwksError(verifyErr)) {
        // JWKS fetch lỗi: thử lại với key đã cache theo kid.
        const cached = kid ? cachedJwkByKid.get(kid) : undefined;
        if (cached) {
          console.error('[lti/launch] JWKS fetch failed, retrying with cached key', {
            kid,
          });
          const key = await importJWK(cached, cached.alg as string | undefined);
          const verified = await jwtVerify(idToken, key, {
            issuer,
            audience: clientId,
            algorithms: ['RS256', 'RS384', 'RS512'],
            clockTolerance: 60,
          });
          payload = verified.payload;
        } else {
          console.error('[lti/launch] JWKS fetch failed, no cached key', { kid });
          sendHtml(
            res,
            502,
            'Không xác thực được với LMS',
            'Could not verify with the LMS',
            'Máy chủ LMS tạm thời không phản hồi. Hãy thử mở lại bài sau ít phút.',
            'The LMS server is temporarily unreachable. Please try relaunching in a few minutes.',
          );
          return;
        }
      } else {
        throw verifyErr;
      }
    }
  } catch (err) {
    const code = (err as { code?: unknown } | null)?.code;
    if (code === 'ERR_JWT_EXPIRED') {
      sendHtml(
        res,
        401,
        'Phiên đã hết hạn — hãy mở lại bài từ LMS',
        'Session expired — please relaunch from the LMS',
        'Phiên launch đã hết hạn. Hãy quay lại LMS và mở lại bài thực hành.',
        'The launch session has expired. Please go back to the LMS and open the activity again.',
      );
      return;
    }
    console.error('[lti/launch] id_token verification failed', {
      code: typeof code === 'string' ? code : 'unknown',
    });
    sendHtml(
      res,
      401,
      'Không xác thực được phiên launch',
      'Launch verification failed',
      'Không xác thực được phiên launch từ LMS. Hãy mở lại bài từ LMS.',
      'The launch session could not be verified. Please relaunch from the LMS.',
    );
    return;
  }

  // 6. Kiểm deployment_id + nonce.
  const tokenDeploymentId = payload[LTI_DEPLOYMENT_CLAIM];
  if (tokenDeploymentId !== deploymentId) {
    console.error('[lti/launch] deployment_id mismatch', {
      expected: deploymentId,
      received: typeof tokenDeploymentId === 'string' ? tokenDeploymentId : 'missing',
    });
    sendHtml(
      res,
      403,
      'Bài thực hành không thuộc triển khai này',
      'Activity not part of this deployment',
      'Bài thực hành này không thuộc triển khai LTI đã đăng ký. Vui lòng liên hệ quản trị viên LMS.',
      'This activity is not part of the registered LTI deployment. Please contact the LMS administrator.',
    );
    return;
  }
  const nonce = payload.nonce;
  if (typeof nonce !== 'string' || nonce.length === 0) {
    sendHtml(
      res,
      401,
      'Không xác thực được phiên launch',
      'Launch verification failed',
      'Thiếu nonce trong phiên launch. Hãy mở lại bài từ LMS.',
      'The launch session is missing a nonce. Please relaunch from the LMS.',
    );
    return;
  }

  // 6a. Chống replay nonce bằng KV (Vòng 10 (2), lớp chính) — SAU jwtVerify
  //      và SAU kiểm deployment_id, TRƯỚC khi ký session.
  //      TTL = min(exp_token − now, 600)s; exp vắng → 300s.
  const nowSeconds = Math.floor(Date.now() / 1000);
  const tokenExp =
    typeof payload.exp === 'number' && Number.isFinite(payload.exp)
      ? payload.exp
      : null;
  const nonceTtlSeconds =
    tokenExp !== null
      ? Math.min(600, Math.max(1, tokenExp - nowSeconds))
      : LTI_NONCE_KV_DEFAULT_TTL_SECONDS;
  const nonceCheck = await checkAndStoreNonce(nonce, nonceTtlSeconds);
  if (nonceCheck === 'replay') {
    console.error('[lti/launch] nonce replay detected', {
      nonce: `${nonce.slice(0, 8)}…`,
    });
    sendHtml(
      res,
      401,
      'Không xác thực được phiên launch',
      'Launch verification failed',
      'Phiên launch này đã được dùng rồi. Hãy mở lại bài từ LMS.',
      'This launch session has already been used. Please relaunch from the LMS.',
    );
    return;
  }
  if (nonceCheck === 'error') {
    if (isNonceFailOpenEnabled()) {
      // Ngoại lệ fail-open duy nhất: LTI_NONCE_FAIL_OPEN=1, chỉ bật tạm
      // khi KV sự cố kéo dài — mỗi lần đều ghi log để có dấu vết.
      console.error('[lti/launch] KV nonce check failed, fail-open enabled (LTI_NONCE_FAIL_OPEN=1)');
    } else {
      console.error('[lti/launch] KV nonce check failed');
      sendHtml(
        res,
        502,
        'Không xác thực được với kho phiên',
        'Could not verify with the session store',
        'Máy chủ tạm thời không kiểm tra được phiên launch. Hãy thử mở lại bài sau ít phút.',
        'The server temporarily could not verify the launch session. Please try relaunching in a few minutes.',
      );
      return;
    }
  }
  if (nonceCheck === 'not-configured') {
    // KV chưa cấu hình: KHÔNG chặn launch — dùng lại hành vi Vòng 9
    // (cửa sổ replay = thời hạn id_token) + cảnh báo mỗi lần launch.
    console.error(
      '[lti/launch] KV not configured — nonce replay window is the id_token lifetime; set KV_REST_API_URL/KV_REST_API_TOKEN',
    );
  }

  // 6b. Đóng lỗ hổng state (Vòng 10 (2), lớp bổ sung) — TRƯỚC khi ký session.
  //      Nếu cookie ol3d_lti_state có mặt (launch qua login initiation):
  //      verify JWT HS256, đối chiếu state trong cookie với state trong form
  //      và nonce trong cookie với payload.nonce; lệch/hết hạn → 401; khớp
  //      → xóa cookie để dùng một lần. Nếu cookie VẮNG MẶT (LMS launch trực
  //      tiếp, không qua login initiation) → GIỮ hành vi cũ (chỉ kiểm nonce
  //      có mặt ở trên) + ghi log, không chặn.
  let stateCookieMatched = false;
  const stateCookie = parseCookies(getCookieHeader(req))[LTI_STATE_COOKIE];
  if (stateCookie) {
    const statePayload = await verifyLtiState(stateCookie, sessionSecret);
    if (
      !statePayload ||
      statePayload.state !== state ||
      statePayload.nonce !== nonce
    ) {
      console.error('[lti/launch] login-initiation state mismatch or expired');
      sendHtml(
        res,
        401,
        'Không xác thực được phiên launch',
        'Launch verification failed',
        'Phiên launch không khớp với phiên đăng nhập từ LMS. Hãy mở lại bài từ LMS.',
        'The launch session does not match the login session from the LMS. Please relaunch from the LMS.',
      );
      return;
    }
    stateCookieMatched = true;
  } else {
    console.error('[lti/launch] launch without login-initiation state');
  }

  // 7. Đọc roles / context / AGS endpoint từ claim (ưu tiên lineitem_url
  //    trong claim thay vì biến môi trường LTI_LINEITEM_URL).
  const rolesClaim = payload[LTI_ROLES_CLAIM];
  const roles: string[] = Array.isArray(rolesClaim)
    ? rolesClaim.filter((r): r is string => typeof r === 'string')
    : typeof rolesClaim === 'string'
      ? [rolesClaim]
      : [];
  const contextClaim = payload[LTI_CONTEXT_CLAIM];
  const courseId =
    contextClaim && typeof contextClaim === 'object' && !Array.isArray(contextClaim)
      ? typeof (contextClaim as Record<string, unknown>).id === 'string'
        ? ((contextClaim as Record<string, unknown>).id as string)
        : null
      : null;
  const agsClaim = payload[LTI_AGS_ENDPOINT_CLAIM];
  const claimLineitem =
    agsClaim && typeof agsClaim === 'object' && !Array.isArray(agsClaim)
      ? (agsClaim as Record<string, unknown>).lineitem
      : undefined;
  const lineitemUrl =
    typeof claimLineitem === 'string' && claimLineitem
      ? claimLineitem
      : (env('LTI_LINEITEM_URL') ?? null);
  const name =
    typeof payload.name === 'string' && payload.name
      ? payload.name
      : typeof payload.given_name === 'string'
        ? payload.given_name
        : '';
  const sub = typeof payload.sub === 'string' ? payload.sub : '';
  // Vòng 9 (5): email chỉ lấy khi LMS cấp trong claim — không bịa, không suy
  // ra từ sub/name. platform_issuer = LTI_ISSUER (homePage của xAPI account).
  const email =
    typeof payload.email === 'string' && payload.email.includes('@')
      ? payload.email
      : null;

  // 8. Ký session JWT riêng, set cookie, redirect về app.
  const sessionJwt = await signSession(
    {
      sub,
      name,
      roles,
      courseId,
      deployment_id: deploymentId,
      lineitem_url: lineitemUrl,
      email,
      platform_issuer: issuer,
    },
    sessionSecret,
  );
  // 8. Ký session JWT riêng, set cookie, redirect về app.
  //    Nếu state cookie đã khớp (6b) thì xóa nó cùng lúc để dùng một lần.
  const sessionCookieHeader =
    `${LTI_SESSION_COOKIE}=${sessionJwt}; HttpOnly; Secure; SameSite=None; Path=/; Max-Age=${LTI_SESSION_MAX_AGE_SECONDS}`;
  res.setHeader(
    'Set-Cookie',
    stateCookieMatched
      ? [sessionCookieHeader, clearLtiStateCookieHeader()]
      : sessionCookieHeader,
  );
  res.writeHead(302, { Location: '/?lti=1' });
  res.end();
}

export default handler;
