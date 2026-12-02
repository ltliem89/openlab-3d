/**
 * Vòng 10 (4): khôi phục phiên LTI sau tải lại — logic thuần, test được.
 *
 * Cờ localStorage ol3d_lti_session_v1 {v, expiresAt} CHỈ chứa thời hạn,
 * KHÔNG chứa tên/sub/email/PII. Mọi quyết định xác thực/chấm điểm vẫn dựa
 * vào cookie HttpOnly verify ở server (api/lti/session.ts) — cờ chỉ là gợi
 * ý UI để SPA biết có nên tự GET lại session sau tải lại hay không.
 *
 * Luồng (App.tsx dùng lại các hàm này):
 * - Launch (?lti=1): luôn GET /api/lti/session.
 * - Tải lại (không ?lti=1): chỉ GET khi cờ còn hạn (trừ 60 s đệm); cờ hết
 *   hạn/không hợp lệ thì xóa, không fetch; không có cờ thì không fetch.
 * - 200 + authenticated: set session + ghi lại cờ (expiresAt mới).
 * - 401/hết hạn: xóa cờ, ẩn badge, notify lti.sessionExpired.
 * - Lỗi mạng: giữ cờ + trạng thái cũ, thử lại 1 lần sau 10 s; lần 2 vẫn
 *   lỗi thì dừng, không spam.
 */

export const LTI_SESSION_FLAG_KEY = 'ol3d_lti_session_v1';
/** Đệm trừ khi so thời hạn cờ: không khôi phục khi session sắp hết < 60 s. */
export const LTI_SESSION_RESTORE_SKEW_MS = 60_000;
/** Thử lại 1 lần sau 10 s khi lỗi mạng. */
export const LTI_SESSION_RETRY_MS = 10_000;
/** Tối đa 2 lần thử (lần đầu + 1 lần thử lại). */
export const LTI_SESSION_MAX_ATTEMPTS = 2;

export interface LtiSessionFlag {
  v: 1;
  expiresAt: string | null;
}

export type LtiSessionAction = 'launch' | 'restore' | 'none';

/** Session JSON trả về từ GET /api/lti/session (khớp LtiSessionResponse). */
export interface LtiSessionLike {
  authenticated: boolean;
  user: { name: string; roles: string[] } | null;
  courseId: string | null;
  hasGradePassback: boolean;
  sub: string | null;
  email: string | null;
  platformIssuer: string | null;
  expiresAt?: string | null;
}

export function readLtiSessionFlag(
  storage: Pick<Storage, 'getItem'>,
): LtiSessionFlag | null {
  try {
    const raw = storage.getItem(LTI_SESSION_FLAG_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const { v, expiresAt } = parsed as { v?: unknown; expiresAt?: unknown };
    if (v !== 1) return null;
    if (expiresAt !== null && typeof expiresAt !== 'string') return null;
    return { v: 1, expiresAt: expiresAt as string | null };
  } catch {
    return null;
  }
}

export function writeLtiSessionFlag(
  storage: Pick<Storage, 'setItem'>,
  expiresAt: string | null,
): void {
  try {
    storage.setItem(
      LTI_SESSION_FLAG_KEY,
      JSON.stringify({ v: 1, expiresAt }),
    );
  } catch {
    // Ghi cờ thất bại — phiên vẫn hiện badge lần này, chỉ không tự khôi
    // phục sau tải lại. Không chặn app.
  }
}

export function clearLtiSessionFlag(
  storage: Pick<Storage, 'removeItem'>,
): void {
  try {
    storage.removeItem(LTI_SESSION_FLAG_KEY);
  } catch {
    // Bỏ qua.
  }
}

export function decideLtiSessionAction(
  isLaunch: boolean,
  flag: LtiSessionFlag | null,
  nowMs: number,
): LtiSessionAction {
  if (isLaunch) return 'launch';
  if (!flag || typeof flag.expiresAt !== 'string') return 'none';
  const expiresMs = Date.parse(flag.expiresAt);
  if (!Number.isFinite(expiresMs)) return 'none';
  return nowMs < expiresMs - LTI_SESSION_RESTORE_SKEW_MS
    ? 'restore'
    : 'none';
}

export interface LtiSessionCheckerDeps {
  /**
   * Trả session JSON khi HTTP 200, null khi không-OK (401...);
   * reject khi lỗi mạng (fetch reject / 5xx ném lỗi).
   */
  fetchSession: () => Promise<LtiSessionLike | null>;
  onAuthenticated: (session: LtiSessionLike) => void;
  /** 401/hết hạn: caller xóa cờ, ẩn badge, notify lti.sessionExpired. */
  onExpired: () => void;
  scheduleRetry: (fn: () => void, ms: number) => void;
  maxAttempts?: number;
}

/**
 * Một lần kiểm tra session + tối đa 1 lần thử lại khi lỗi mạng.
 * run() bắt đầu lần thử đầu; stop() hủy mọi lần thử còn chờ (unmount).
 */
export function createLtiSessionChecker(deps: LtiSessionCheckerDeps): {
  run: () => void;
  stop: () => void;
} {
  const maxAttempts = deps.maxAttempts ?? LTI_SESSION_MAX_ATTEMPTS;
  let attempts = 0;
  let alive = true;
  const attempt = (): void => {
    if (!alive) return;
    attempts += 1;
    deps
      .fetchSession()
      .then((session) => {
        if (!alive) return;
        if (!session || session.authenticated !== true) {
          deps.onExpired();
          return;
        }
        deps.onAuthenticated(session);
      })
      .catch(() => {
        if (!alive || attempts >= maxAttempts) return;
        deps.scheduleRetry(() => {
          if (alive) attempt();
        }, LTI_SESSION_RETRY_MS);
      });
  };
  return {
    run: () => {
      attempt();
    },
    stop: () => {
      alive = false;
    },
  };
}
