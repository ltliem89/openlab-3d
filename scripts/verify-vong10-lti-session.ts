/**
 * OPENLAB 3D — Vòng 10 (4): kiểm định khôi phục phiên LTI sau tải lại.
 *
 * Node + jose, KHÔNG cần server LMS thật, KHÔNG cần Vercel:
 *   npx tsx scripts/verify-vong10-lti-session.ts
 *
 * - Cờ localStorage: chỉ chứa {v, expiresAt} (không PII); đọc/ghi/xóa.
 * - Quyết định launch/restore/none: ?lti=1 → launch; cờ còn hạn (trừ 60 s
 *   đệm) → restore; cờ hết hạn/không hợp lệ/không có cờ → none (không fetch).
 * - Checker: 200 + authenticated → onAuthenticated; 401 → onExpired;
 *   lỗi mạng → thử lại đúng 1 lần sau 10 s, lần 2 vẫn lỗi thì dừng.
 * - Server: GET /api/lti/session trả expiresAt (ISO từ payload.exp);
 *   thiếu cookie → 401 + expiresAt null.
 * - i18n: key lti.sessionExpired vi/en (en không chứa ký tự Việt).
 *
 * Chạy trong ~/workspace/openlab-3d-v250-run. Thoát 0 khi 100% pass,
 * thoát 1 khi có test fail.
 *
 * GHI RÕ: đây là kiểm chứng tối đa khi chưa có LMS — không thay thế một lần
 * launch thật từ Moodle/Canvas của nhà trường.
 */

import { SignJWT } from 'jose';
import { handler as sessionHandler } from '../api/lti/session';
import { LTI_SESSION_AUDIENCE, LTI_SESSION_COOKIE, LTI_SESSION_ISSUER } from '../api/lti/launch';
import {
  LTI_SESSION_FLAG_KEY,
  LTI_SESSION_RETRY_MS,
  clearLtiSessionFlag,
  createLtiSessionChecker,
  decideLtiSessionAction,
  readLtiSessionFlag,
  writeLtiSessionFlag,
  type LtiSessionLike,
} from '../src/packaging/ltiSessionRestore';
import {
  ensureEnTableLoaded,
  ensureViTableLoaded,
  translate,
} from '../src/i18n/LanguageContext';

await ensureViTableLoaded();
await ensureEnTableLoaded();

// ---------------------------------------------------------------------------
// Harness
// ---------------------------------------------------------------------------

let passed = 0;
let failed = 0;
const failures: string[] = [];

function check(name: string, cond: boolean, detail?: string): void {
  if (cond) {
    passed += 1;
    console.log(`  PASS — ${name}`);
  } else {
    failed += 1;
    failures.push(name);
    console.log(`  FAIL — ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

const VI =
  /[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđÀÁẢÃẠĂẮẰẲẴẶÂẤẦẨẪẬÈÉẺẼẸÊẾỀỂỄỆÌÍỈĨỊÒÓỎÕỌÔỐỒỔỖỘƠỚỜỞỠỢÙÚỦŨỤƯỨỪỬỮỰỲÝỶỸỴĐ]/;

class MockStorage {
  private map = new Map<string, string>();
  getItem(k: string): string | null {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string): void {
    this.map.set(k, v);
  }
  removeItem(k: string): void {
    this.map.delete(k);
  }
  has(k: string): boolean {
    return this.map.has(k);
  }
}

function mockRes(): {
  res: Record<string, unknown>;
  captured: { status: number; headers: Record<string, string | string[]>; body: string };
} {
  const captured = { status: 0, headers: {} as Record<string, string | string[]>, body: '' };
  const res: Record<string, unknown> = {
    setHeader: (name: string, value: string | string[]) => {
      captured.headers[name] = value;
    },
    writeHead: (status: number, headers?: Record<string, string | string[]>) => {
      captured.status = status;
      if (headers) Object.assign(captured.headers, headers);
    },
    end: (body?: string) => {
      captured.body = body ?? '';
    },
  };
  return { res, captured };
}

const flush = async (): Promise<void> => {
  await new Promise((r) => setTimeout(r, 0));
  await new Promise((r) => setTimeout(r, 0));
};

// ---------------------------------------------------------------------------
// (a) Cờ còn hạn + session 200 → khôi phục, ghi lại cờ
// ---------------------------------------------------------------------------

const NOW = Date.now();
const futureIso = new Date(NOW + 3 * 3600 * 1000).toISOString();
const pastIso = new Date(NOW - 1000).toISOString();
const soonIso = new Date(NOW + 30_000).toISOString(); // < 60 s đệm → không khôi phục

const goodSession: LtiSessionLike = {
  authenticated: true,
  user: { name: 'An', roles: ['Learner'] },
  courseId: 'c1',
  hasGradePassback: true,
  sub: 'u1',
  email: null,
  platformIssuer: 'https://lms.test',
  expiresAt: futureIso,
};

{
  const storage = new MockStorage();
  writeLtiSessionFlag(storage, futureIso);
  const flag = readLtiSessionFlag(storage);
  check('(a) co doc duoc, dung {v, expiresAt}', !!flag && flag.v === 1 && flag.expiresAt === futureIso);
  check('(a) co khong chua PII (chi v + expiresAt)',
    storage.getItem(LTI_SESSION_FLAG_KEY) === JSON.stringify({ v: 1, expiresAt: futureIso }));
  check('(a) co con han -> restore', decideLtiSessionAction(false, flag, NOW) === 'restore');
  let authed: LtiSessionLike | null = null;
  const checker = createLtiSessionChecker({
    fetchSession: async () => goodSession,
    onAuthenticated: (s) => {
      authed = s;
      writeLtiSessionFlag(storage, typeof s.expiresAt === 'string' ? s.expiresAt : null);
    },
    onExpired: () => {},
    scheduleRetry: () => {},
  });
  checker.run();
  await flush();
  check('(a) session 200 -> onAuthenticated duoc goi', authed !== null && authed.sub === 'u1');
  check('(a) sau 200, co duoc ghi lai voi expiresAt moi',
    readLtiSessionFlag(storage)?.expiresAt === futureIso);
}

// ---------------------------------------------------------------------------
// (b) Cờ có + 401 → onExpired (caller xóa cờ + notify)
// ---------------------------------------------------------------------------

{
  const storage = new MockStorage();
  writeLtiSessionFlag(storage, futureIso);
  let expired = 0;
  const checker = createLtiSessionChecker({
    fetchSession: async () => null, // 401 → null
    onAuthenticated: () => {},
    onExpired: () => {
      expired += 1;
      clearLtiSessionFlag(storage);
    },
    scheduleRetry: () => {},
  });
  checker.run();
  await flush();
  check('(b) 401 -> onExpired duoc goi 1 lan', expired === 1);
  check('(b) 401 -> co bi xoa', !storage.has(LTI_SESSION_FLAG_KEY));
}

// ---------------------------------------------------------------------------
// (c) Không cờ + không ?lti=1 → không fetch
// ---------------------------------------------------------------------------

{
  const storage = new MockStorage();
  const flag = readLtiSessionFlag(storage);
  check('(c) khong co -> flag null', flag === null);
  check('(c) khong co + khong launch -> none (khong fetch)',
    decideLtiSessionAction(false, flag, NOW) === 'none');
  let fetches = 0;
  if (decideLtiSessionAction(false, flag, NOW) !== 'none') {
    fetches += 1; // nhánh này không được chạy
  }
  check('(c) khong co fetch nao', fetches === 0);
}

// ---------------------------------------------------------------------------
// (d) Cờ hết hạn / sắp hết / không hợp lệ → không fetch + cờ bị xóa
// ---------------------------------------------------------------------------

{
  const storage = new MockStorage();
  writeLtiSessionFlag(storage, pastIso);
  const flag = readLtiSessionFlag(storage);
  check('(d) co het han -> none', decideLtiSessionAction(false, flag, NOW) === 'none');
  clearLtiSessionFlag(storage);
  check('(d) co het han bi xoa', !storage.has(LTI_SESSION_FLAG_KEY));

  writeLtiSessionFlag(storage, soonIso);
  check('(d) co sap het (< 60 s dem) -> none',
    decideLtiSessionAction(false, readLtiSessionFlag(storage), NOW) === 'none');

  writeLtiSessionFlag(storage, null);
  check('(d) co khong co expiresAt -> none',
    decideLtiSessionAction(false, readLtiSessionFlag(storage), NOW) === 'none');

  storage.setItem(LTI_SESSION_FLAG_KEY, 'khong-phai-json');
  check('(d) co JSON hong -> flag null', readLtiSessionFlag(storage) === null);
  storage.setItem(LTI_SESSION_FLAG_KEY, JSON.stringify({ v: 2, expiresAt: futureIso }));
  check('(d) co sai version -> flag null', readLtiSessionFlag(storage) === null);
}

// ---------------------------------------------------------------------------
// (e) Lỗi mạng → cờ còn nguyên, đúng 1 lần thử lại sau 10 s
// ---------------------------------------------------------------------------

{
  const storage = new MockStorage();
  writeLtiSessionFlag(storage, futureIso);
  let fetches = 0;
  const retryCalls: number[] = [];
  const checker = createLtiSessionChecker({
    fetchSession: async () => {
      fetches += 1;
      throw new Error('network down');
    },
    onAuthenticated: () => {},
    onExpired: () => {},
    // Fake timer: chạy lại ngay để test đồng bộ, chỉ ghi lại ms yêu cầu.
    scheduleRetry: (fn, ms) => {
      retryCalls.push(ms);
      fn();
    },
  });
  checker.run();
  await flush();
  await flush();
  check('(e) loi mang -> dung 2 lan fetch (lan dau + 1 lan thu lai)', fetches === 2, `${fetches} lan`);
  check('(e) dung 1 lan thu lai sau 10 s', retryCalls.length === 1 && retryCalls[0] === LTI_SESSION_RETRY_MS,
    retryCalls.join(','));
  check('(e) loi mang -> co con nguyen', storage.has(LTI_SESSION_FLAG_KEY));
}

// ---------------------------------------------------------------------------
// (f) ?lti=1 + 401 → launch + notify (onExpired)
// ---------------------------------------------------------------------------

{
  const storage = new MockStorage();
  check('(f) ?lti=1 -> launch (khong can co)', decideLtiSessionAction(true, null, NOW) === 'launch');
  let expired = 0;
  const checker = createLtiSessionChecker({
    fetchSession: async () => null,
    onAuthenticated: () => {},
    onExpired: () => {
      expired += 1;
      clearLtiSessionFlag(storage);
    },
    scheduleRetry: () => {},
  });
  checker.run();
  await flush();
  check('(f) ?lti=1 + 401 -> onExpired duoc goi', expired === 1);
  check('(f) key lti.sessionExpired vi dung',
    translate('vi', 'lti.sessionExpired') === 'Phiên LMS đã hết hạn — mở lại bài từ LMS');
  check('(f) key lti.sessionExpired en sach ky tu Viet',
    !VI.test(translate('en', 'lti.sessionExpired')), translate('en', 'lti.sessionExpired'));
  check('(f) key lti.disconnect/disconnected vi/en dong bo',
    translate('vi', 'lti.disconnect') === 'Ngắt kết nối LMS' &&
      !VI.test(translate('en', 'lti.disconnect')) &&
      !VI.test(translate('en', 'lti.disconnected')));
}

// ---------------------------------------------------------------------------
// (g) Server: session trả expiresAt (ISO từ payload.exp)
// ---------------------------------------------------------------------------

{
  process.env.LTI_SESSION_SECRET = 'test-session-secret-vong10';
  const expSec = Math.floor(Date.now() / 1000) + 3600;
  const token = await new SignJWT({
    sub: 'u1',
    name: 'An',
    roles: ['Learner'],
    courseId: 'c1',
    deployment_id: 'dep-1',
    lineitem_url: null,
    email: null,
    platform_issuer: 'https://lms.test',
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuer(LTI_SESSION_ISSUER)
    .setAudience(LTI_SESSION_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(expSec)
    .sign(new TextEncoder().encode('test-session-secret-vong10'));

  const { res, captured } = mockRes();
  await sessionHandler(
    { method: 'GET', headers: { cookie: `${LTI_SESSION_COOKIE}=${token}` } } as never,
    res as never,
  );
  const data = JSON.parse(captured.body) as { authenticated: boolean; expiresAt: string | null };
  check('(g) session co cookie -> 200 + expiresAt ISO dung exp',
    captured.status === 200 && data.authenticated === true &&
      data.expiresAt === new Date(expSec * 1000).toISOString(),
    `status=${captured.status} expiresAt=${data.expiresAt}`);

  const noCookie = mockRes();
  await sessionHandler(
    { method: 'GET', headers: {} } as never,
    noCookie.res as never,
  );
  const data401 = JSON.parse(noCookie.captured.body) as { authenticated: boolean; expiresAt: string | null };
  check('(g) session thieu cookie -> 401 + expiresAt null',
    noCookie.captured.status === 401 && data401.authenticated === false && data401.expiresAt === null,
    `status=${noCookie.captured.status}`);
}

console.log(`\n================================================================`);
console.log(`🏁 VÒNG 10 LTI SESSION TESTS: ${passed} PASSED, ${failed} FAILED`);
console.log(`================================================================`);
process.exit(failed > 0 ? 1 : 0);
