/**
 * OPENLAB 3D — Vòng 10 (2): LTI 1.3 login initiation (OIDC third-party initiation).
 *
 * GET /api/lti/login?iss={iss}&login_hint={login_hint}
 *   &target_link_uri={target_link_uri}[&lti_message_hint={...}][&client_id={...}]
 * — LMS gọi khi người học mở tool (thay vì POST launch trực tiếp).
 *
 * Luồng:
 *  1. Validate: iss phải === LTI_ISSUER (sai/thiếu → 400); login_hint bắt
 *     buộc (thiếu → 400); target_link_uri bắt buộc và phải bắt đầu bằng
 *     https://openlab-3d.vercel.app/ (allowlist chống open-redirect, sai → 400);
 *     client_id nếu LMS gửi thêm thì đối chiếu với LTI_CLIENT_ID (lệch → 400).
 *  2. Sinh state + nonce: mỗi cái 32 byte ngẫu nhiên (crypto.randomBytes).
 *  3. Gói {state, nonce, target_link_uri, exp 600s} thành JWT HS256 ký bằng
 *     LTI_SESSION_SECRET, set cookie ol3d_lti_state (HttpOnly, Secure,
 *     SameSite=None, Path=/api/lti, Max-Age=600).
 *  4. Redirect 302 tới authorization endpoint của LMS — ưu tiên biến môi
 *     trường LTI_AUTH_URL; nếu không có, discovery GET
 *     {iss}/.well-known/openid-configuration → authorization_endpoint,
 *     cache trong bộ nhớ function 1 giờ (cùng mẫu cache như launch.ts);
 *     cả hai đều không có → 500.
 *  5. Tham số redirect (query string, chính xác): response_type=id_token,
 *     response_mode=form_post, scope=openid, client_id={LTI_CLIENT_ID},
 *     redirect_uri=https://openlab-3d.vercel.app/api/lti/launch (hằng số,
 *     không lấy từ request), login_hint (nguyên văn),
 *     lti_message_hint (chỉ khi LMS gửi), state, nonce, prompt=none.
 *  6. launch.ts đối chiếu lại state/nonce trong cookie này (bước 6b) rồi
 *     xóa cookie để dùng một lần — xem api/lti/ltiState.ts.
 *
 * GIỚI HẠN: cookie state chỉ hiệu quả khi launch đi qua endpoint này;
 * Safari ITP có thể chặn cookie SameSite=None trong iframe → launch rơi
 * về cửa sổ thời hạn token; lớp chống replay chính vẫn là KV nonce
 * (xem ltiNonceKv.ts).
 *
 * Biến môi trường (KHÔNG đặt giá trị thật trong repo):
 *  LTI_ISSUER, LTI_CLIENT_ID, LTI_SESSION_SECRET, LTI_AUTH_URL (mới, tùy chọn).
 *
 * KHÔNG sửa vercel.json: Vercel tự nhận thư mục api/ làm Serverless Function.
 * Handler export default (Vercel) + export named `handler` (để test import).
 */

import { randomBytes } from 'node:crypto';
import { sendHtml, type LtiRequest, type LtiResponse } from './ltiError';
import {
  LTI_STATE_COOKIE,
  LTI_STATE_MAX_AGE_SECONDS,
  signLtiState,
} from './ltiState';

// Re-export để test / endpoint khác dùng chung kiểu (tránh nhân bản interface).
export type { LtiRequest, LtiResponse };

// ---------------------------------------------------------------------------
// Hằng số
// ---------------------------------------------------------------------------

export const LTI_LAUNCH_URL = 'https://openlab-3d.vercel.app/api/lti/launch';
export const LTI_ALLOWED_TARGET_PREFIX = 'https://openlab-3d.vercel.app/';
export const LTI_DISCOVERY_CACHE_TTL_MS = 60 * 60 * 1000; // 1 giờ
export const LTI_DISCOVERY_TIMEOUT_MS = 5000; // 5 giây

function env(name: string): string | undefined {
  const proc = (globalThis as {
    process?: { env?: Record<string, string | undefined> };
  }).process;
  const value = proc?.env?.[name];
  return value && value.length > 0 ? value : undefined;
}

// ---------------------------------------------------------------------------
// Discovery cache (bộ nhớ function, theo mẫu cache trong launch.ts:104-147)
// ---------------------------------------------------------------------------

interface CachedDiscovery {
  authorizationEndpoint: string;
  expiresAtMs: number;
}

const discoveryCacheByIssuer = new Map<string, CachedDiscovery>();

/** Xóa cache discovery — dùng cho test (đổi iss/endpoint giữa các case). */
export function clearDiscoveryCache(): void {
  discoveryCacheByIssuer.clear();
}

async function fetchAuthorizationEndpoint(iss: string): Promise<string | null> {
  const now = Date.now();
  const cached = discoveryCacheByIssuer.get(iss);
  if (cached && cached.expiresAtMs > now) {
    return cached.authorizationEndpoint;
  }
  const discoveryUrl = `${iss.replace(/\/$/, '')}/.well-known/openid-configuration`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LTI_DISCOVERY_TIMEOUT_MS);
  try {
    const res = await fetch(discoveryUrl, { signal: controller.signal });
    if (!res.ok) return null;
    const data = (await res.json()) as { authorization_endpoint?: unknown };
    if (typeof data.authorization_endpoint !== 'string' || !data.authorization_endpoint) {
      return null;
    }
    discoveryCacheByIssuer.set(iss, {
      authorizationEndpoint: data.authorization_endpoint,
      expiresAtMs: now + LTI_DISCOVERY_CACHE_TTL_MS,
    });
    return data.authorization_endpoint;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------------------
// Handler
// ---------------------------------------------------------------------------

export async function handler(req: LtiRequest, res: LtiResponse): Promise<void> {
  // Chỉ nhận GET.
  if ((req.method ?? 'GET').toUpperCase() !== 'GET') {
    sendHtml(
      res,
      405,
      'Phương thức không được phép',
      'Method not allowed',
      'Endpoint này chỉ nhận GET từ LMS.',
      'This endpoint only accepts GET from the LMS.',
    );
    return;
  }

  // Cấu hình server phải đủ (thiếu → 500 chung chung, không lộ tên biến).
  const issuer = env('LTI_ISSUER');
  const clientId = env('LTI_CLIENT_ID');
  const sessionSecret = env('LTI_SESSION_SECRET');
  if (!issuer || !clientId || !sessionSecret) {
    console.error('[lti/login] missing LTI server configuration');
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

  // Đọc query từ URL (Vercel truyền đường dẫn đầy đủ; test truyền tương tự).
  let query: URLSearchParams;
  try {
    query = new URL(req.url ?? '/api/lti/login', 'http://localhost').searchParams;
  } catch {
    sendHtml(
      res,
      400,
      'Thiếu thông tin login initiation',
      'Missing login initiation information',
      'Không đọc được thông tin login initiation từ LMS. Hãy mở lại bài từ LMS.',
      'Could not read the login initiation information from the LMS. Please relaunch from the LMS.',
    );
    return;
  }

  const iss = query.get('iss');
  const loginHint = query.get('login_hint');
  const targetLinkUri = query.get('target_link_uri');
  const ltiMessageHint = query.get('lti_message_hint');
  const requestClientId = query.get('client_id');

  // 1a. iss phải đúng LTI_ISSUER — không tin iss từ request ngoài việc này.
  if (!iss || iss !== issuer) {
    sendHtml(
      res,
      400,
      'Thiếu thông tin login initiation',
      'Missing login initiation information',
      'Issuer của LMS không đúng hoặc bị thiếu. Hãy mở lại bài từ LMS.',
      'The LMS issuer is missing or does not match. Please relaunch from the LMS.',
    );
    return;
  }
  // 1b. login_hint bắt buộc.
  if (!loginHint) {
    sendHtml(
      res,
      400,
      'Thiếu thông tin login initiation',
      'Missing login initiation information',
      'Thiếu login_hint từ LMS. Hãy mở lại bài từ LMS.',
      'The LMS did not provide a login_hint. Please relaunch from the LMS.',
    );
    return;
  }
  // 1c. target_link_uri bắt buộc + allowlist chống open-redirect.
  if (!targetLinkUri || !targetLinkUri.startsWith(LTI_ALLOWED_TARGET_PREFIX)) {
    sendHtml(
      res,
      400,
      'Thiếu thông tin login initiation',
      'Missing login initiation information',
      'Địa chỉ đích (target_link_uri) không đúng hoặc bị thiếu. Hãy mở lại bài từ LMS.',
      'The target_link_uri is missing or not allowed. Please relaunch from the LMS.',
    );
    return;
  }
  // 1d. client_id nếu LMS gửi thêm thì đối chiếu — không tin, chỉ đối chiếu.
  if (requestClientId !== null && requestClientId !== clientId) {
    sendHtml(
      res,
      400,
      'Thiếu thông tin login initiation',
      'Missing login initiation information',
      'Client ID không khớp với tool đã đăng ký. Hãy mở lại bài từ LMS.',
      'The client ID does not match the registered tool. Please relaunch from the LMS.',
    );
    return;
  }

  // 2. Sinh state + nonce (mỗi cái 32 byte ngẫu nhiên).
  const state = randomBytes(32).toString('base64url');
  const nonce = randomBytes(32).toString('base64url');

  // 3. Gói state+nonce+target_link_uri thành JWT HS256, set cookie dùng 1 lần.
  const stateJwt = await signLtiState(
    { state, nonce, target_link_uri: targetLinkUri },
    sessionSecret,
  );
  res.setHeader(
    'Set-Cookie',
    `${LTI_STATE_COOKIE}=${stateJwt}; HttpOnly; Secure; SameSite=None; Path=/api/lti; Max-Age=${LTI_STATE_MAX_AGE_SECONDS}`,
  );

  // 4. Authorization endpoint: LTI_AUTH_URL trước, rồi discovery (cache 1 giờ).
  let authorizationEndpoint: string | null | undefined = env('LTI_AUTH_URL');
  if (!authorizationEndpoint) {
    authorizationEndpoint = await fetchAuthorizationEndpoint(iss);
  }
  if (!authorizationEndpoint) {
    console.error('[lti/login] no authorization endpoint (no LTI_AUTH_URL, discovery failed)');
    sendHtml(
      res,
      500,
      'Lỗi cấu hình máy chủ',
      'Server configuration error',
      'Máy chủ chưa cấu hình địa chỉ xác thực của LMS. Vui lòng liên hệ quản trị viên.',
      'The server is not configured with the LMS authorization endpoint. Please contact an administrator.',
    );
    return;
  }

  // 5. Redirect 302 với đúng 9 tham số theo thứ tự quy định.
  const params = new URLSearchParams();
  params.set('response_type', 'id_token');
  params.set('response_mode', 'form_post');
  params.set('scope', 'openid');
  params.set('client_id', clientId);
  params.set('redirect_uri', LTI_LAUNCH_URL);
  params.set('login_hint', loginHint);
  if (ltiMessageHint !== null) params.set('lti_message_hint', ltiMessageHint);
  params.set('state', state);
  params.set('nonce', nonce);
  params.set('prompt', 'none');

  res.writeHead(302, { Location: `${authorizationEndpoint}?${params.toString()}` });
  res.end();
}

export default handler;
