/**
 * OPENLAB 3D — Vòng 10 (2): helper dùng chung cho các endpoint LTI
 * (launch.ts / login.ts / session.ts).
 *
 * - Kiểu request/response tối thiểu (tương thích Vercel Node runtime:
 *   res là http.ServerResponse nên có writeHead/end; test mock cũng vậy).
 * - Trang lỗi HTML tĩnh song ngữ (không lộ stack trace hay chi tiết JWT).
 * - parseCookies: đọc cookie từ header (dùng cho cả session lẫn state).
 *
 * Tách ra từ launch.ts (Vòng 9) để login.ts dùng cùng mẫu lỗi mà không
 * nhân bản code. Handler export default (Vercel) + export named `handler`
 * vẫn nằm ở từng endpoint, không ở đây.
 */

export interface LtiRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  url?: string;
  /** Body đã parse sẵn (Vercel) hoặc chuỗi form thô (test). */
  body?: unknown;
  /** Body thô (dùng khi body chưa parse). */
  rawBody?: string;
  /** Stream Node (đọc body khi chưa có body/rawBody). */
  on?: (event: string, listener: (...args: unknown[]) => void) => void;
}

export interface LtiResponse {
  setHeader(name: string, value: string | string[]): void;
  writeHead(statusCode: number, headers?: Record<string, string | string[]>): void;
  end(body?: string): void;
}

// ---------------------------------------------------------------------------
// Trang lỗi tĩnh song ngữ (không lộ stack / chi tiết JWT)
// ---------------------------------------------------------------------------

export function errorPage(
  titleVi: string,
  titleEn: string,
  detailVi: string,
  detailEn: string,
): string {
  return [
    '<!doctype html><html lang="vi"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${titleVi} — OpenLab 3D</title></head><body style="font-family:sans-serif;max-width:640px;margin:48px auto;padding:0 16px">`,
    `<h1>${titleVi}</h1><p>${detailVi}</p>`,
    `<hr><h1 lang="en">${titleEn}</h1><p lang="en">${detailEn}</p>`,
    '</body></html>',
  ].join('');
}

export function sendHtml(
  res: LtiResponse,
  status: number,
  titleVi: string,
  titleEn: string,
  detailVi: string,
  detailEn: string,
): void {
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(errorPage(titleVi, titleEn, detailVi, detailEn));
}

// ---------------------------------------------------------------------------
// Cookie
// ---------------------------------------------------------------------------

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    const key = part.slice(0, eq).trim();
    const value = part.slice(eq + 1).trim();
    if (key) out[key] = decodeURIComponent(value);
  }
  return out;
}

export function getCookieHeader(req: LtiRequest): string | undefined {
  const raw = req.headers.cookie ?? req.headers.Cookie;
  return Array.isArray(raw) ? raw.join('; ') : raw;
}
