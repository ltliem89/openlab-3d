/**
 * OPENLAB 3D — Vòng 9 (5): LTI 1.3 Advantage backend — session endpoint.
 *
 * GET /api/lti/session — frontend hỏi "phiên LTI hiện tại đã xác thực chưa?"
 * sau khi được redirect về /?lti=1. Đọc cookie `ol3d_lti_session` (do
 * /api/lti/launch set), verify HS256 bằng LTI_SESSION_SECRET (iss
 * `openlab-3d`, aud `openlab-3d-lti`, exp 4 giờ).
 *
 * Trả về: { authenticated, user: { name, roles }, courseId, hasGradePassback }.
 * KHÔNG trả secret, KHÔNG trả token LMS, KHÔNG trả email (trừ khi cần mbox
 * cho xAPI — hiện chưa cần nên không trả).
 *
 * Chưa xác thực / cookie sai / hết hạn → 401 { authenticated: false }.
 * Handler export default (Vercel) + export named `handler` (để test import).
 */

import { jwtVerify } from 'jose';
import {
  getCookieHeader,
  parseCookies,
  type LtiRequest,
  type LtiResponse,
} from './ltiError';
import {
  LTI_SESSION_AUDIENCE,
  LTI_SESSION_COOKIE,
  LTI_SESSION_ISSUER,
  type LtiSessionPayload,
} from './launch';

// Re-export helper cookie dùng chung (giữ API cũ cho module khác nếu cần).
export { getCookieHeader, parseCookies };
export type { LtiRequest, LtiResponse };

function env(name: string): string | undefined {
  const proc = (globalThis as {
    process?: { env?: Record<string, string | undefined> };
  }).process;
  const value = proc?.env?.[name];
  return value && value.length > 0 ? value : undefined;
}

/** Verify cookie session, trả payload hoặc null. Dùng chung cho score.ts. */
export async function verifyLtiSession(
  req: LtiRequest,
): Promise<LtiSessionPayload | null> {
  const secret = env('LTI_SESSION_SECRET');
  if (!secret) return null;
  const token = parseCookies(getCookieHeader(req))[LTI_SESSION_COOKIE];
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(
      token,
      new TextEncoder().encode(secret),
      {
        issuer: LTI_SESSION_ISSUER,
        audience: LTI_SESSION_AUDIENCE,
        algorithms: ['HS256'],
      },
    );
    const p = payload as unknown as LtiSessionPayload;
    if (typeof p.sub !== 'string') return null;
    return p;
  } catch {
    return null;
  }
}

export interface LtiSessionResponse {
  authenticated: boolean;
  user: { name: string; roles: string[] } | null;
  courseId: string | null;
  hasGradePassback: boolean;
  /**
   * Vòng 9 (5) SPA wiring: sub (id người dùng LMS, dùng làm xAPI account
   * name) + email (chỉ khi LMS cấp — null khi không có, KHÔNG bịa) +
   * platformIssuer (homePage của xAPI account). Không trả secret/token LMS.
   */
  sub: string | null;
  email: string | null;
  platformIssuer: string | null;
  /**
   * Vòng 10 (4): thời hạn session (chuỗi ISO từ payload.exp của session JWT,
   * null khi không xác thực). SPA dùng để biết cờ khôi phục localStorage còn
   * hạn không — chỉ chứa thời hạn, KHÔNG chứa tên/sub/email/PII.
   */
  expiresAt: string | null;
}

function sendJson(res: LtiResponse, status: number, data: unknown): void {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

export async function handler(req: LtiRequest, res: LtiResponse): Promise<void> {
  if ((req.method ?? 'GET').toUpperCase() !== 'GET') {
    sendJson(res, 405, { authenticated: false, error: 'method-not-allowed' });
    return;
  }
  const session = await verifyLtiSession(req);
  if (!session) {
    sendJson(res, 401, {
      authenticated: false,
      user: null,
      courseId: null,
      hasGradePassback: false,
      sub: null,
      email: null,
      platformIssuer: null,
      expiresAt: null,
    } satisfies LtiSessionResponse);
    return;
  }
  const response: LtiSessionResponse = {
    authenticated: true,
    user: {
      name: session.name ?? '',
      roles: Array.isArray(session.roles) ? session.roles : [],
    },
    courseId: session.courseId ?? null,
    hasGradePassback: Boolean(session.lineitem_url),
    sub: typeof session.sub === 'string' && session.sub ? session.sub : null,
    email: typeof session.email === 'string' && session.email ? session.email : null,
    platformIssuer:
      typeof session.platform_issuer === 'string' && session.platform_issuer
        ? session.platform_issuer
        : null,
    // Vòng 10 (4): exp của session JWT (giây) → ISO; verifyLtiSession đã
    // trả cả payload nên chỉ map thêm 1 trường.
    expiresAt:
      typeof session.exp === 'number' && Number.isFinite(session.exp)
        ? new Date(session.exp * 1000).toISOString()
        : null,
  };
  sendJson(res, 200, response);
}

export default handler;
