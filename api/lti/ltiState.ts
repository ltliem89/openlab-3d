/**
 * OPENLAB 3D — Vòng 10 (2): cookie state dùng một lần cho LTI login initiation.
 *
 * Luồng login initiation (OIDC third-party initiation, LTI 1.3):
 *  login.ts sinh `state` + `nonce` ngẫu nhiên, gói cùng `target_link_uri`
 *  vào JWT HS256 ký bằng LTI_SESSION_SECRET (tái dùng secret của session),
 *  set cookie `ol3d_lti_state` (HttpOnly, Secure, SameSite=None, Path=/api/lti,
 *  Max-Age 600s). launch.ts sau khi xác thực id_token sẽ đối chiếu state
 *  trong cookie với state trong form và nonce trong cookie với payload.nonce;
 *  khớp thì xóa cookie (Max-Age=0) để chỉ dùng một lần.
 *
 * GIỚI HẠN (ghi rõ, không giấu): lớp này chỉ hiệu quả khi launch đi qua
 * login initiation. LMS launch trực tiếp (không qua /api/lti/login) thì
 * không có cookie → launch.ts giữ hành vi cũ (chỉ kiểm nonce có mặt) và
 * ghi log. Ngoài ra Safari ITP có thể chặn cookie SameSite=None trong
 * iframe → trình duyệt rơi về cửa sổ thời hạn token; lớp chống replay
 * chính vẫn là KV nonce trong ltiNonceKv.ts.
 */

import { jwtVerify, SignJWT, type JWTPayload } from 'jose';

export const LTI_STATE_COOKIE = 'ol3d_lti_state';
export const LTI_STATE_MAX_AGE_SECONDS = 600; // 10 phút
export const LTI_STATE_ISSUER = 'openlab-3d';
export const LTI_STATE_AUDIENCE = 'openlab-3d-lti-state';

export interface LtiStatePayload extends JWTPayload {
  /** state ngẫu nhiên đã gửi kèm redirect tới LMS. */
  state: string;
  /** nonce ngẫu nhiên đã gửi kèm redirect tới LMS. */
  nonce: string;
  /** target_link_uri đã nhận ở login initiation (để đối chiếu sau này). */
  target_link_uri: string;
}

export async function signLtiState(
  payload: Omit<LtiStatePayload, 'iss' | 'aud' | 'exp' | 'iat'>,
  secret: string,
): Promise<string> {
  return new SignJWT(payload as unknown as JWTPayload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuer(LTI_STATE_ISSUER)
    .setAudience(LTI_STATE_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${LTI_STATE_MAX_AGE_SECONDS}s`)
    .sign(new TextEncoder().encode(secret));
}

/**
 * Verify cookie state. Trả payload khi hợp lệ, null khi sai chữ ký,
 * hết hạn, sai iss/aud hoặc thiếu trường state/nonce/target_link_uri.
 * Không throw — caller quyết định mã lỗi (401).
 */
export async function verifyLtiState(
  token: string,
  secret: string,
): Promise<LtiStatePayload | null> {
  try {
    const { payload } = await jwtVerify(
      token,
      new TextEncoder().encode(secret),
      {
        issuer: LTI_STATE_ISSUER,
        audience: LTI_STATE_AUDIENCE,
        algorithms: ['HS256'],
      },
    );
    const p = payload as unknown as LtiStatePayload;
    if (
      typeof p.state !== 'string' ||
      !p.state ||
      typeof p.nonce !== 'string' ||
      !p.nonce ||
      typeof p.target_link_uri !== 'string' ||
      !p.target_link_uri
    ) {
      return null;
    }
    return p;
  } catch {
    return null;
  }
}

/** Header Set-Cookie xóa cookie state (dùng một lần). */
export function clearLtiStateCookieHeader(): string {
  return `${LTI_STATE_COOKIE}=; HttpOnly; Secure; SameSite=None; Path=/api/lti; Max-Age=0`;
}
