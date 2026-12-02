/**
 * OPENLAB 3D — Vòng 10 (2): chống replay nonce bằng Vercel KV (Upstash Redis).
 *
 * Gọi KV REST API trực tiếp bằng fetch — KHÔNG thêm dependency @vercel/kv
 * (chỉ cần 1 lệnh SET NX EX, fetch đủ dùng). Lệnh gửi:
 *   POST {KV_REST_API_URL}
 *   Authorization: Bearer {KV_REST_API_TOKEN}
 *   Body (JSON): ["SET", "lti:nonce:{nonce}", "1", "NX", "EX", {ttl}]
 * Upstash trả {"result":"OK"} khi ghi mới, {"result":null} khi key đã tồn
 * tại (nonce đã dùng → replay).
 *
 * Hành vi khi KV không sẵn sàng (fail-closed, trừ ngoại lệ ghi rõ):
 * - KV chưa cấu hình (thiếu KV_REST_API_URL hoặc KV_REST_API_TOKEN):
 *   KHÔNG chặn launch — dùng lại hành vi Vòng 9 (cửa sổ replay = thời hạn
 *   id_token) + console.error cảnh báo mỗi lần launch. Đây là trạng thái
 *   mặc định cho tới khi nhà trường tạo KV resource.
 * - KV đã cấu hình nhưng request lỗi/timeout (3 s): CHẶN launch (502).
 * - Ngoại lệ fail-open duy nhất: LTI_NONCE_FAIL_OPEN=1 (mặc định vắng =
 *   fail-closed). Chỉ bật tạm khi KV sự cố kéo dài; mỗi lần fail-open
 *   phải console.error để có dấu vết trong log.
 *
 * LỚP BỔ SUNG: cookie ol3d_lti_state dùng một lần (xem ltiState.ts) —
 * chỉ hiệu quả khi launch đi qua login initiation; Safari ITP có thể chặn
 * cookie SameSite=None trong iframe → rơi về cửa sổ thời hạn token.
 * KV vẫn là lớp chống replay chính.
 */

export type NonceCheckResult =
  | 'stored' // nonce mới, đã ghi KV — cho launch tiếp tục
  | 'replay' // nonce đã có trong KV — chặn launch
  | 'not-configured' // KV chưa cấu hình — caller quyết định (fail-open + log)
  | 'error'; // KV đã cấu hình nhưng request lỗi/timeout — caller chặn (502)

export const LTI_NONCE_KV_PREFIX = 'lti:nonce:';
export const LTI_NONCE_KV_TIMEOUT_MS = 3000; // 3 giây
export const LTI_NONCE_KV_DEFAULT_TTL_SECONDS = 300; // khi id_token không có exp

function env(name: string): string | undefined {
  const proc = (globalThis as {
    process?: { env?: Record<string, string | undefined> };
  }).process;
  const value = proc?.env?.[name];
  return value && value.length > 0 ? value : undefined;
}

/**
 * Ghi nonce vào KV với SET NX EX. Trả 'stored' / 'replay' /
 * 'not-configured' / 'error'. Không throw (lỗi mạng/timeout → 'error').
 */
export async function checkAndStoreNonce(
  nonce: string,
  ttlSeconds: number,
): Promise<NonceCheckResult> {
  const kvUrl = env('KV_REST_API_URL');
  const kvToken = env('KV_REST_API_TOKEN');
  if (!kvUrl || !kvToken) return 'not-configured';

  const ttl = Math.max(
    1,
    Math.min(600, Math.floor(ttlSeconds) || LTI_NONCE_KV_DEFAULT_TTL_SECONDS),
  );
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LTI_NONCE_KV_TIMEOUT_MS);
  try {
    const res = await fetch(kvUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${kvToken}`,
      },
      body: JSON.stringify([
        'SET',
        `${LTI_NONCE_KV_PREFIX}${nonce}`,
        '1',
        'NX',
        'EX',
        ttl,
      ]),
      signal: controller.signal,
    });
    if (!res.ok) return 'error';
    const data = (await res.json()) as { result?: unknown; error?: unknown };
    if (typeof data.error === 'string' && data.error) return 'error';
    // Upstash: result "OK" khi ghi mới, null khi key đã tồn tại (NX thất bại).
    if (data.result === null || data.result === undefined) return 'replay';
    return 'stored';
  } catch {
    return 'error';
  } finally {
    clearTimeout(timer);
  }
}

/** true khi biến môi trường cho phép fail-open tạm thời khi KV lỗi. */
export function isNonceFailOpenEnabled(): boolean {
  return env('LTI_NONCE_FAIL_OPEN') === '1';
}
