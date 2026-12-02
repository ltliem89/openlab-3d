/**
 * OPENLAB 3D — Vòng 7 (D): đọc tham số launch LTI từ URL (frontend-only).
 *
 * CHỈ ĐỌC ĐỂ HIỂN THỊ — KHÔNG TIN CẬY, KHÔNG XÁC THỰC:
 * - Các tham số `?lti_user=...&lti_course=...` là chuỗi query do LMS (hoặc bất
 *   cứ ai) gắn vào URL; không có chữ ký, không có JWT, không qua JWKS nên
 *   KHÔNG chứng minh được người dùng thật sự là ai.
 * - Vì vậy giá trị đọc được CHỈ hiển thị trong panel xAPI để giáo viên đối
 *   chiếu, TUYỆT ĐỐI KHÔNG dùng để phân quyền, KHÔNG dùng làm actor xAPI,
 *   KHÔNG dùng để ghi điểm về LMS.
 * - Ghi điểm / xác thực thật cần backend LTI Advantage (xem
 *   LTI_PREREQUISITES trong xapiEmitter.ts) — chờ nhà trường cung cấp đủ
 *   6 mục (issuer, client_id, deployment_id, jwks_url, lineitem_url,
 *   token endpoint URL) + secret; KHÔNG làm backend /api/lti/* ở vòng này.
 */

export interface LtiLaunchParams {
  /** Giá trị ?lti_user=... (tên hiển thị do LMS truyền sang, CHƯA xác thực). */
  user: string | null;
  /** Giá trị ?lti_course=... (mã/tên khóa học do LMS truyền sang, CHƯA xác thực). */
  course: string | null;
  /** true khi URL có ít nhất một trong hai tham số trên. */
  present: boolean;
  /** Chuỗi query gốc đã đọc (để panel hiển thị/ghi log khi cần). */
  rawSearch: string;
}

function cleanParam(value: string | null): string | null {
  if (value === null) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/** Parse một chuỗi query dạng "?lti_user=...&lti_course=..." (dùng cho test). */
export function parseLtiLaunchParams(search: string): LtiLaunchParams {
  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
  const user = cleanParam(params.get('lti_user'));
  const course = cleanParam(params.get('lti_course'));
  return {
    user,
    course,
    present: user !== null || course !== null,
    rawSearch: search,
  };
}

/** Đọc tham số launch LTI từ URL hiện tại của trình duyệt. */
export function readLtiLaunchParams(): LtiLaunchParams {
  if (typeof window === 'undefined' || !window.location) {
    return { user: null, course: null, present: false, rawSearch: '' };
  }
  return parseLtiLaunchParams(window.location.search || '');
}
