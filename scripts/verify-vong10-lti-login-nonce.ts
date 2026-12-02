/**
 * OPENLAB 3D — Vòng 10 (2): kiểm định LTI login initiation + chống replay nonce.
 *
 * Node + jose, KHÔNG cần server LMS thật, KHÔNG cần Vercel, KHÔNG cần KV thật:
 *   npx tsx scripts/verify-vong10-lti-login-nonce.ts
 *
 * - Sinh cặp khóa RSA, JWKS stub trong bộ nhớ (HTTP server local).
 * - Mock fetch: chặn KV REST (https://kv.test) + discovery OIDC
 *   (/.well-known/openid-configuration), còn lại (JWKS local) đi fetch thật.
 * - Login: thiếu iss → 400; đúng → 302, Location đủ 9 tham số, cookie state
 *   là JWT HS256; sai target_link_uri / client_id lệch / thiếu login_hint → 400.
 * - Launch: state/nonce cookie khớp → 302 + Set-Cookie session (kèm xóa
 *   cookie state); launch lại cùng nonce (KV mock trả null lần 2) → 401
 *   replay; state sai → 401; cookie vắng → vẫn 302 (tương thích ngược);
 *   KV lỗi khi đã cấu hình → 502; KV chưa cấu hình → 302 (fallback);
 *   LTI_NONCE_FAIL_OPEN=1 + KV lỗi → 302.
 *
 * Chạy trong ~/workspace/openlab-3d-v250-run. Thoát 0 khi 100% pass,
 * thoát 1 khi có test fail.
 *
 * GHI RÕ: đây là kiểm chứng tối đa khi chưa có LMS — không thay thế một lần
 * launch thật từ Moodle/Canvas của nhà trường (chưa kiểm chứng end-to-end).
 */

import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { randomBytes } from 'node:crypto';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { handler as launchHandler } from '../api/lti/launch';
import {
  clearDiscoveryCache,
  handler as loginHandler,
} from '../api/lti/login';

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

interface Captured {
  status: number;
  headers: Record<string, string | string[]>;
  body: string;
}

function mockRes(): { res: Record<string, unknown>; captured: Captured } {
  const captured: Captured = { status: 0, headers: {}, body: '' };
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

type MockReq = {
  method: string;
  headers: Record<string, string | string[] | undefined>;
  url?: string;
  body?: unknown;
  rawBody?: string;
};

async function callHandler(
  handlerFn: (req: never, res: never) => Promise<void>,
  req: MockReq,
): Promise<Captured> {
  const { res, captured } = mockRes();
  await handlerFn(req as never, res as never);
  return captured;
}

// ---------------------------------------------------------------------------
// JWKS stub (HTTP server local)
// ---------------------------------------------------------------------------

const { publicKey, privateKey } = await generateKeyPair('RS256');
const publicJwk = await exportJWK(publicKey);
publicJwk.kid = 'test-key-1';
publicJwk.alg = 'RS256';
publicJwk.use = 'sig';

const jwksServer = createServer((_req: IncomingMessage, res: ServerResponse) => {
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ keys: [publicJwk] }));
});
await new Promise<void>((resolve) => jwksServer.listen(0, '127.0.0.1', resolve));
const jwksPort = (jwksServer.address() as { port: number }).port;
const jwksUrl = `http://127.0.0.1:${jwksPort}/jwks.json`;

// ---------------------------------------------------------------------------
// Mock fetch: KV REST + discovery OIDC; còn lại đi fetch thật (JWKS local)
// ---------------------------------------------------------------------------

const KV_URL = 'https://kv.test';
const DISCOVERY_AUTH_ENDPOINT = 'https://lms.test/auth';
const kvNonces = new Set<string>();
let kvMode: 'ok' | 'error' = 'ok';
let discoveryCalls = 0;
let kvCalls = 0;

const realFetch = globalThis.fetch;
(globalThis as unknown as { fetch: unknown }).fetch = async (
  input: unknown,
  init?: { body?: unknown; method?: string },
): Promise<unknown> => {
  const urlStr =
    typeof input === 'string'
      ? input
      : String((input as { url?: unknown }).url ?? input);
  if (urlStr.startsWith(KV_URL)) {
    kvCalls += 1;
    if (kvMode === 'error') {
      return {
        ok: false,
        status: 500,
        json: async () => ({ error: 'mock kv down' }),
      };
    }
    let args: unknown[] = [];
    try {
      args = JSON.parse(String(init?.body ?? '[]')) as unknown[];
    } catch {
      args = [];
    }
    if (args[0] === 'SET' && typeof args[1] === 'string') {
      if (kvNonces.has(args[1])) {
        return { ok: true, status: 200, json: async () => ({ result: null }) };
      }
      kvNonces.add(args[1]);
      return { ok: true, status: 200, json: async () => ({ result: 'OK' }) };
    }
    return { ok: false, status: 400, json: async () => ({ error: 'bad command' }) };
  }
  if (urlStr.includes('/.well-known/openid-configuration')) {
    discoveryCalls += 1;
    return {
      ok: true,
      status: 200,
      json: async () => ({
        issuer: 'https://lms.test',
        authorization_endpoint: DISCOVERY_AUTH_ENDPOINT,
      }),
    };
  }
  return realFetch(input as never, init as never);
};

// ---------------------------------------------------------------------------
// Env test
// ---------------------------------------------------------------------------

process.env.LTI_ISSUER = 'https://lms.test';
process.env.LTI_CLIENT_ID = 'test-client-123';
process.env.LTI_DEPLOYMENT_ID = 'dep-1';
process.env.LTI_JWKS_URL = jwksUrl;
process.env.LTI_SESSION_SECRET = randomBytes(32).toString('base64');
process.env.KV_REST_API_URL = KV_URL;
process.env.KV_REST_API_TOKEN = 'mock-kv-token';
delete process.env.LTI_AUTH_URL;
delete process.env.LTI_NONCE_FAIL_OPEN;

// ---------------------------------------------------------------------------
// Ký id_token giả (nonce riêng mỗi lần gọi khi không truyền vào)
// ---------------------------------------------------------------------------

const DEPLOYMENT_CLAIM = 'https://purl.imsglobal.org/spec/lti/claim/deployment_id';
const ROLES_CLAIM = 'https://purl.imsglobal.org/spec/lti/claim/roles';
const CONTEXT_CLAIM = 'https://purl.imsglobal.org/spec/lti/claim/context';

let nonceCounter = 0;
function freshNonce(): string {
  nonceCounter += 1;
  return `nonce-v10-${nonceCounter}-${randomBytes(8).toString('hex')}`;
}

async function signIdToken(opts: { nonce?: string; exp?: number | string } = {}): Promise<{
  token: string;
  nonce: string;
}> {
  const nonce = opts.nonce ?? freshNonce();
  const now = Math.floor(Date.now() / 1000);
  const jwt = new SignJWT({
    sub: 'user-42',
    name: 'Nguyễn Văn A',
    nonce,
    [DEPLOYMENT_CLAIM]: 'dep-1',
    [ROLES_CLAIM]: ['http://purl.imsglobal.org/vocab/lis/v2/membership#Learner'],
    [CONTEXT_CLAIM]: { id: 'course-101', title: 'KHTN 8' },
  })
    .setProtectedHeader({ alg: 'RS256', kid: 'test-key-1', typ: 'JWT' })
    .setIssuer('https://lms.test')
    .setAudience('test-client-123')
    .setIssuedAt(now);
  if (opts.exp !== undefined) jwt.setExpirationTime(opts.exp);
  else jwt.setExpirationTime('10m');
  return { token: await jwt.sign(privateKey), nonce };
}

function loginUrl(params: Record<string, string | undefined>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined) q.set(k, v);
  }
  const suffix = q.toString();
  return suffix ? `/api/lti/login?${suffix}` : '/api/lti/login';
}

async function callLogin(
  params: Record<string, string | undefined>,
  method = 'GET',
): Promise<Captured> {
  return callHandler(loginHandler, {
    method,
    headers: {},
    url: loginUrl(params),
  });
}

async function callLaunch(
  idToken: string,
  state: string,
  cookieHeader?: string,
): Promise<Captured> {
  const params = new URLSearchParams();
  params.set('id_token', idToken);
  params.set('state', state);
  const headers: Record<string, string | string[] | undefined> = {
    'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
  };
  if (cookieHeader) headers.cookie = cookieHeader;
  return callHandler(launchHandler, { method: 'POST', headers, body: params.toString() });
}

function setCookieValues(captured: Captured): string[] {
  const raw = captured.headers['Set-Cookie'];
  if (!raw) return [];
  return Array.isArray(raw) ? raw : [raw];
}

function base64UrlDecode(segment: string): string {
  const b64 = segment.replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(b64, 'base64').toString('utf-8');
}

// ---------------------------------------------------------------------------
// 1. Login — validate đầu vào
// ---------------------------------------------------------------------------

console.log('— login: validate —');
{
  const res = await callLogin({
    login_hint: 'hint-1',
    target_link_uri: 'https://openlab-3d.vercel.app/?lti=1',
  });
  check('login thiếu iss → 400', res.status === 400, `status=${res.status}`);
}
{
  const res = await callLogin({
    iss: 'https://evil.test',
    login_hint: 'hint-1',
    target_link_uri: 'https://openlab-3d.vercel.app/?lti=1',
  });
  check('login sai iss → 400', res.status === 400, `status=${res.status}`);
}
{
  const res = await callLogin({
    iss: 'https://lms.test',
    target_link_uri: 'https://openlab-3d.vercel.app/?lti=1',
  });
  check('login thiếu login_hint → 400', res.status === 400, `status=${res.status}`);
}
{
  const res = await callLogin({ iss: 'https://lms.test', login_hint: 'hint-1' });
  check('login thiếu target_link_uri → 400', res.status === 400, `status=${res.status}`);
}
{
  const res = await callLogin({
    iss: 'https://lms.test',
    login_hint: 'hint-1',
    target_link_uri: 'https://evil.test/phish',
  });
  check('login target_link_uri ngoài allowlist → 400', res.status === 400, `status=${res.status}`);
}
{
  const res = await callLogin({
    iss: 'https://lms.test',
    login_hint: 'hint-1',
    target_link_uri: 'https://openlab-3d.vercel.app/?lti=1',
    client_id: 'other-client',
  });
  check('login client_id lệch → 400', res.status === 400, `status=${res.status}`);
}
{
  const res = await callLogin(
    {
      iss: 'https://lms.test',
      login_hint: 'hint-1',
      target_link_uri: 'https://openlab-3d.vercel.app/?lti=1',
    },
    'POST',
  );
  check('login POST → 405', res.status === 405, `status=${res.status}`);
}

// ---------------------------------------------------------------------------
// 2. Login — đúng (discovery, chưa có LTI_AUTH_URL) → 302 đủ 9 tham số
// ---------------------------------------------------------------------------

console.log('— login: thành công qua discovery —');
clearDiscoveryCache();
const discoveryBefore = discoveryCalls;
let loginState = '';
let loginNonce = '';
let loginStateCookie = '';
{
  const res = await callLogin({
    iss: 'https://lms.test',
    login_hint: 'hint-123',
    target_link_uri: 'https://openlab-3d.vercel.app/?lti=1',
  });
  check('login đúng → 302', res.status === 302, `status=${res.status}`);
  const location = String(res.headers.Location ?? '');
  check(
    'redirect tới authorization endpoint từ discovery',
    location.startsWith(`${DISCOVERY_AUTH_ENDPOINT}?`),
    location.slice(0, 80),
  );
  const redirectUrl = new URL(location);
  const p = redirectUrl.searchParams;
  check('redirect response_type=id_token', p.get('response_type') === 'id_token');
  check('redirect response_mode=form_post', p.get('response_mode') === 'form_post');
  check('redirect scope=openid', p.get('scope') === 'openid');
  check('redirect client_id đúng', p.get('client_id') === 'test-client-123');
  check(
    'redirect_uri là hằng số launch (không lấy từ request)',
    p.get('redirect_uri') === 'https://openlab-3d.vercel.app/api/lti/launch',
    String(p.get('redirect_uri')),
  );
  check('redirect login_hint nguyên văn', p.get('login_hint') === 'hint-123');
  check('redirect không có lti_message_hint khi LMS không gửi', p.get('lti_message_hint') === null);
  check('redirect prompt=none', p.get('prompt') === 'none');
  loginState = p.get('state') ?? '';
  loginNonce = p.get('nonce') ?? '';
  check('state 32 byte base64url (43 ký tự)', loginState.length === 43, `len=${loginState.length}`);
  check('nonce 32 byte base64url (43 ký tự)', loginNonce.length === 43, `len=${loginNonce.length}`);
  check('state khác nonce', loginState !== loginNonce);
  check('discovery được gọi 1 lần', discoveryCalls === discoveryBefore + 1, `calls=${discoveryCalls}`);
  const cookies = setCookieValues(res);
  check('login set đúng 1 cookie state', cookies.length === 1, JSON.stringify(cookies));
  const stateCookie = cookies[0] ?? '';
  check(
    'cookie state HttpOnly Secure SameSite=None Path=/api/lti Max-Age=600',
    stateCookie.startsWith('ol3d_lti_state=') &&
      stateCookie.includes('HttpOnly') &&
      stateCookie.includes('Secure') &&
      stateCookie.includes('SameSite=None') &&
      stateCookie.includes('Path=/api/lti') &&
      stateCookie.includes('Max-Age=600'),
    stateCookie.slice(0, 120),
  );
  const jwt = stateCookie.split(';')[0]?.replace('ol3d_lti_state=', '') ?? '';
  const parts = jwt.split('.');
  check('cookie state là JWT 3 phần', parts.length === 3, `parts=${parts.length}`);
  let headerAlg = '';
  try {
    headerAlg = (JSON.parse(base64UrlDecode(parts[0])) as { alg?: string }).alg ?? '';
  } catch {
    headerAlg = '';
  }
  check('cookie state ký HS256', headerAlg === 'HS256', headerAlg);
  let statePayload: Record<string, unknown> = {};
  try {
    statePayload = JSON.parse(base64UrlDecode(parts[1])) as Record<string, unknown>;
  } catch {
    statePayload = {};
  }
  check(
    'payload cookie state chứa đúng state/nonce/target_link_uri',
    statePayload.state === loginState &&
      statePayload.nonce === loginNonce &&
      statePayload.target_link_uri === 'https://openlab-3d.vercel.app/?lti=1',
    JSON.stringify(statePayload),
  );
  loginStateCookie = stateCookie.split(';')[0] ?? '';
}
{
  // lti_message_hint chỉ xuất hiện khi LMS gửi.
  const res = await callLogin({
    iss: 'https://lms.test',
    login_hint: 'hint-123',
    target_link_uri: 'https://openlab-3d.vercel.app/?lti=1',
    lti_message_hint: 'msg-9',
  });
  const location = String(res.headers.Location ?? '');
  const p = new URL(location).searchParams;
  check('redirect có lti_message_hint khi LMS gửi', p.get('lti_message_hint') === 'msg-9');
  check('discovery lần 2 dùng cache (không gọi thêm)', discoveryCalls === discoveryBefore + 1, `calls=${discoveryCalls}`);
}
{
  // LTI_AUTH_URL được ưu tiên hơn discovery.
  process.env.LTI_AUTH_URL = 'https://lms.test/auth-direct';
  const before = discoveryCalls;
  const res = await callLogin({
    iss: 'https://lms.test',
    login_hint: 'hint-123',
    target_link_uri: 'https://openlab-3d.vercel.app/?lti=1',
  });
  const location = String(res.headers.Location ?? '');
  check(
    'LTI_AUTH_URL được ưu tiên (không discovery)',
    location.startsWith('https://lms.test/auth-direct?') && discoveryCalls === before,
    location.slice(0, 80),
  );
}

// ---------------------------------------------------------------------------
// 3. Launch với state/nonce cookie khớp → 302 + Set-Cookie session
// ---------------------------------------------------------------------------

console.log('— launch: state cookie khớp —');
let sessionCookieFromLoginFlow = '';
{
  const { token } = await signIdToken({ nonce: loginNonce });
  const res = await callLaunch(token, loginState, loginStateCookie);
  check('launch cookie khớp → 302', res.status === 302, `status=${res.status}`);
  check('launch cookie khớp redirect về /?lti=1', res.headers.Location === '/?lti=1', String(res.headers.Location));
  const cookies = setCookieValues(res);
  const session = cookies.find((c) => c.startsWith('ol3d_lti_session='));
  check('launch cookie khớp set session cookie', Boolean(session), JSON.stringify(cookies));
  const cleared = cookies.find((c) => c.startsWith('ol3d_lti_state='));
  check(
    'launch cookie khớp xóa cookie state (Max-Age=0, dùng 1 lần)',
    Boolean(cleared && cleared.includes('Max-Age=0')),
    JSON.stringify(cookies),
  );
  sessionCookieFromLoginFlow = session?.split(';')[0] ?? '';
  check('session cookie không rỗng', sessionCookieFromLoginFlow.length > 20);
}

// ---------------------------------------------------------------------------
// 4. Launch lại cùng nonce (KV mock trả null lần 2) → 401 replay
// ---------------------------------------------------------------------------

console.log('— launch: replay nonce —');
{
  const { token } = await signIdToken({ nonce: loginNonce });
  const res = await callLaunch(token, loginState);
  check('launch lại cùng nonce → 401 replay', res.status === 401, `status=${res.status}`);
  check(
    'thông điệp replay ("đã được dùng")',
    res.body.includes('đã được dùng'),
    res.body.slice(0, 80),
  );
}

// ---------------------------------------------------------------------------
// 5. State sai → 401
// ---------------------------------------------------------------------------

console.log('— launch: state sai —');
{
  const { token, nonce } = await signIdToken();
  // Login mới để lấy cookie state thật, rồi gửi state giả trong form.
  const loginRes = await callLogin({
    iss: 'https://lms.test',
    login_hint: 'hint-123',
    target_link_uri: 'https://openlab-3d.vercel.app/?lti=1',
  });
  const cookie = setCookieValues(loginRes)[0]?.split(';')[0] ?? '';
  const res = await callLaunch(token, 'state-gia-khong-khop', cookie);
  check('launch state form sai cookie → 401', res.status === 401, `status=${res.status}`);
  void nonce;
}
{
  // Cookie state bị sửa chữ ký → 401 (nonce mới nên không chạm KV replay).
  const { token } = await signIdToken();
  const res = await callLaunch(token, 'state-xyz', 'ol3d_lti_state=aaa.bbb.ccc');
  check('launch cookie state giả mạo → 401', res.status === 401, `status=${res.status}`);
}

// ---------------------------------------------------------------------------
// 6. Cookie vắng (launch trực tiếp, tương thích ngược) → vẫn 302
// ---------------------------------------------------------------------------

console.log('— launch: cookie vắng (tương thích ngược) —');
{
  const { token } = await signIdToken();
  const res = await callLaunch(token, 'state-xyz');
  check('launch không cookie → vẫn 302', res.status === 302, `status=${res.status}`);
  check(
    'launch không cookie chỉ set session (không xóa state)',
    setCookieValues(res).every((c) => !c.startsWith('ol3d_lti_state=')),
    JSON.stringify(setCookieValues(res)),
  );
}

// ---------------------------------------------------------------------------
// 7. KV lỗi khi đã cấu hình → 502; fail-open tạm → 302
// ---------------------------------------------------------------------------

console.log('— launch: KV lỗi / fail-open —');
{
  kvMode = 'error';
  const { token } = await signIdToken();
  const res = await callLaunch(token, 'state-xyz');
  check('KV lỗi khi đã cấu hình → 502', res.status === 502, `status=${res.status}`);
}
{
  process.env.LTI_NONCE_FAIL_OPEN = '1';
  const { token } = await signIdToken();
  const res = await callLaunch(token, 'state-xyz');
  check('KV lỗi + LTI_NONCE_FAIL_OPEN=1 → 302 (fail-open tạm)', res.status === 302, `status=${res.status}`);
  delete process.env.LTI_NONCE_FAIL_OPEN;
  kvMode = 'ok';
}

// ---------------------------------------------------------------------------
// 8. KV chưa cấu hình → 302 (fallback cửa sổ token, Vòng 9)
// ---------------------------------------------------------------------------

console.log('— launch: KV chưa cấu hình —');
{
  delete process.env.KV_REST_API_URL;
  delete process.env.KV_REST_API_TOKEN;
  const { token } = await signIdToken();
  const res = await callLaunch(token, 'state-xyz');
  check('KV chưa cấu hình → 302 (fallback)', res.status === 302, `status=${res.status}`);
  process.env.KV_REST_API_URL = KV_URL;
  process.env.KV_REST_API_TOKEN = 'mock-kv-token';
}

// ---------------------------------------------------------------------------
// Tổng kết
// ---------------------------------------------------------------------------

(globalThis as unknown as { fetch: unknown }).fetch = realFetch;
jwksServer.close();

console.log(`\nVòng 10 LTI login+nonce: ${passed} PASS, ${failed} FAIL`);
if (failed > 0) {
  console.log(`FAILURES: ${failures.join(', ')}`);
  process.exit(1);
}
process.exit(0);
