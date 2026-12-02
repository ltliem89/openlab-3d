/**
 * OPENLAB 3D — Vòng 9 (5): kiểm định LTI backend (launch / session / score).
 *
 * Node + jose, KHÔNG cần server LMS thật, KHÔNG cần Vercel:
 *   npx tsx scripts/verify-vong9-lti-launch.ts
 *
 * - Sinh cặp khóa RSA, JWKS stub trong bộ nhớ (HTTP server local chỉ để
 *   phục vụ JWKS + mock token endpoint / lineitem AGS).
 * - Ký token giả đúng claims → gọi trực tiếp handler launch → assert 302 +
 *   Set-Cookie; sai iss → 401; hết exp → 401; sai deployment_id → 403;
 *   sửa 1 byte chữ ký → 401; JWKS chết + chưa có key cache → 502;
 *   JWKS chết + đã có key cache → vẫn 302 (fallback key cache).
 * - Score: mock AGS local → assert POST đúng body; thiếu cookie → 401;
 *   401 từ AGS → refresh token 1 lần rồi thử lại.
 * - Vòng 9 (5) SPA wiring: session trả sub/platformIssuer/email (null khi
 *   LMS không cấp email); prefillActorFromLti tạo actor account khi không có
 *   email, mbox khi có email, không ghi đè actor đã lưu; statement với actor
 *   account có account, không có mbox; submitGradePassback (fetch stub)
 *   → submitted / not-configured / failed.
 *
 * Chạy trong ~/workspace/openlab-3d-v250-run. Thoát 0 khi 100% pass,
 * thoát 1 khi có test fail.
 *
 * GHI RÕ: đây là kiểm chứng tối đa khi chưa có LMS — không thay thế một lần
 * launch thật từ Moodle/Canvas của nhà trường.
 */

import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { randomBytes } from 'node:crypto';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { handler as launchHandler } from '../api/lti/launch';
import { handler as sessionHandler } from '../api/lti/session';
import { handler as scoreHandler } from '../api/lti/score';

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
// JWKS stub + AGS mock (2 HTTP server local riêng biệt)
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

// AGS mock: token endpoint + lineitem scores.
let tokenCalls = 0;
let scoresCalls = 0;
let lastScoresBody: Record<string, unknown> | null = null;
let lastScoresAuth: string | null = null;
let scoresBehavior: 'ok' | 'unauthorized-once' = 'ok';
let scoresUnauthorizedUsed = false;

const agsServer = createServer((req: IncomingMessage, res: ServerResponse) => {
  let body = '';
  req.on('data', (chunk: unknown) => {
    body += String(chunk);
  });
  req.on('end', () => {
    if (req.url === '/token' && req.method === 'POST') {
      tokenCalls += 1;
      const auth = req.headers.authorization ?? '';
      if (!auth.startsWith('Basic ')) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'invalid_client' }));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          access_token: 'mock-access-token',
          token_type: 'Bearer',
          expires_in: 3600,
          scope:
            'https://purl.imsglobal.org/spec/lti-ags/scope/score https://purl.imsglobal.org/spec/lti-ags/scope/lineitem',
        }),
      );
      return;
    }
    if (req.url === '/lineitems/1/scores' && req.method === 'POST') {
      scoresCalls += 1;
      lastScoresAuth = (req.headers.authorization as string) ?? null;
      if (scoresBehavior === 'unauthorized-once' && !scoresUnauthorizedUsed) {
        scoresUnauthorizedUsed = true;
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'unauthorized' }));
        return;
      }
      try {
        lastScoresBody = JSON.parse(body) as Record<string, unknown>;
      } catch {
        lastScoresBody = null;
      }
      res.writeHead(201, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({}));
      return;
    }
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'not-found' }));
  });
});
await new Promise<void>((resolve) => agsServer.listen(0, '127.0.0.1', resolve));
const agsPort = (agsServer.address() as { port: number }).port;
const lineitemUrl = `http://127.0.0.1:${agsPort}/lineitems/1`;
const tokenEndpoint = `http://127.0.0.1:${agsPort}/token`;

// ---------------------------------------------------------------------------
// Env test (đọc theo từng request nên đặt trước khi gọi handler là đủ)
// ---------------------------------------------------------------------------

process.env.LTI_ISSUER = 'https://lms.test';
process.env.LTI_CLIENT_ID = 'test-client-123';
process.env.LTI_DEPLOYMENT_ID = 'dep-1';
process.env.LTI_JWKS_URL = jwksUrl;
process.env.LTI_TOKEN_ENDPOINT_URL = tokenEndpoint;
process.env.LTI_LINEITEM_URL = lineitemUrl;
process.env.LTI_CLIENT_SECRET = 'test-client-secret';
process.env.LTI_SESSION_SECRET = randomBytes(32).toString('base64');

// ---------------------------------------------------------------------------
// Ký id_token giả
// ---------------------------------------------------------------------------

const DEPLOYMENT_CLAIM = 'https://purl.imsglobal.org/spec/lti/claim/deployment_id';
const ROLES_CLAIM = 'https://purl.imsglobal.org/spec/lti/claim/roles';
const CONTEXT_CLAIM = 'https://purl.imsglobal.org/spec/lti/claim/context';
const AGS_CLAIM = 'https://purl.imsglobal.org/spec/lti-ags/claim/endpoint';

interface SignOpts {
  iss?: string;
  exp?: number | string;
  deploymentId?: string;
  omitNonce?: boolean;
  email?: string;
}

async function signIdToken(opts: SignOpts = {}): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const claims: Record<string, unknown> = {
    sub: 'user-42',
    name: 'Nguyễn Văn A',
    nonce: 'nonce-abc-123',
    [DEPLOYMENT_CLAIM]: opts.deploymentId ?? 'dep-1',
    [ROLES_CLAIM]: ['http://purl.imsglobal.org/vocab/lis/v2/membership#Learner'],
    [CONTEXT_CLAIM]: { id: 'course-101', title: 'KHTN 8' },
    [AGS_CLAIM]: {
      lineitem: lineitemUrl,
      scope: [
        'https://purl.imsglobal.org/spec/lti-ags/scope/lineitem',
        'https://purl.imsglobal.org/spec/lti-ags/scope/score',
      ],
    },
  };
  if (opts.omitNonce) delete claims.nonce;
  if (opts.email) claims.email = opts.email;
  const jwt = new SignJWT(claims)
    .setProtectedHeader({ alg: 'RS256', kid: 'test-key-1', typ: 'JWT' })
    .setIssuer(opts.iss ?? 'https://lms.test')
    .setAudience('test-client-123')
    .setIssuedAt(now);
  if (opts.exp !== undefined) jwt.setExpirationTime(opts.exp);
  else jwt.setExpirationTime('10m');
  return jwt.sign(privateKey);
}

async function callLaunch(idToken: string | null, contentType?: string): Promise<Captured> {
  const params = new URLSearchParams();
  if (idToken !== null) params.set('id_token', idToken);
  params.set('state', 'state-xyz');
  return callHandler(launchHandler, {
    method: 'POST',
    headers: {
      'content-type':
        contentType ?? 'application/x-www-form-urlencoded; charset=UTF-8',
    },
    body: params.toString(),
  });
}

function sessionCookieFrom(captured: Captured): string | null {
  const setCookie = captured.headers['Set-Cookie'];
  const raw = Array.isArray(setCookie) ? setCookie[0] : setCookie;
  if (!raw) return null;
  return raw.split(';')[0] ?? null;
}

// ---------------------------------------------------------------------------
// 1. Launch — JWKS chết + chưa có key cache → 502
// ---------------------------------------------------------------------------

console.log('— launch: JWKS / lỗi xác thực —');
process.env.LTI_JWKS_URL = 'http://127.0.0.1:9/jwks.json'; // cổng chết
{
  const token = await signIdToken();
  const res = await callLaunch(token);
  check('JWKS chết + chưa có key cache → 502', res.status === 502, `status=${res.status}`);
  check('trang lỗi 502 không lộ chi tiết JWT', !res.body.includes('jwt') && !res.body.includes('JWKS'), res.body.slice(0, 80));
}
process.env.LTI_JWKS_URL = jwksUrl;

// ---------------------------------------------------------------------------
// 2. Launch — thành công → 302 + Set-Cookie
// ---------------------------------------------------------------------------

let sessionCookie: string | null = null;
{
  const token = await signIdToken();
  const res = await callLaunch(token);
  check('launch đúng claims → 302', res.status === 302, `status=${res.status}`);
  check('redirect về /?lti=1', res.headers.Location === '/?lti=1', String(res.headers.Location));
  const setCookie = String(res.headers['Set-Cookie'] ?? '');
  check(
    'Set-Cookie có session HttpOnly Secure SameSite=None Max-Age=14400',
    setCookie.startsWith('ol3d_lti_session=') &&
      setCookie.includes('HttpOnly') &&
      setCookie.includes('Secure') &&
      setCookie.includes('SameSite=None') &&
      setCookie.includes('Max-Age=14400'),
    setCookie.slice(0, 120),
  );
  sessionCookie = sessionCookieFrom(res);
  check('cookie session không rỗng', Boolean(sessionCookie && sessionCookie.length > 20));
}

// ---------------------------------------------------------------------------
// 3. Launch — các trường hợp lỗi
// ---------------------------------------------------------------------------

{
  const res = await callLaunch(await signIdToken({ iss: 'https://evil.test' }));
  check('sai iss → 401', res.status === 401, `status=${res.status}`);
}
{
  const res = await callLaunch(
    await signIdToken({ exp: Math.floor(Date.now() / 1000) - 120 }),
  );
  check('hết exp → 401', res.status === 401, `status=${res.status}`);
  check(
    'token hết hạn → thông điệp "Phiên đã hết hạn"',
    res.body.includes('Phiên đã hết hạn'),
    res.body.slice(0, 80),
  );
}
{
  const res = await callLaunch(await signIdToken({ deploymentId: 'dep-wrong' }));
  check('sai deployment_id → 403', res.status === 403, `status=${res.status}`);
}
{
  // Vòng 9 (sửa test flaky): KHÔNG sửa ký tự cuối JWT — ký tự cuối của chữ ký
  // base64url chỉ mang 2 bit dữ liệu + 4 bit đệm; đổi nó có khi chỉ đổi bit
  // đệm (jose bỏ qua) → chữ ký vẫn hợp lệ, test lúc pass lúc fail. Sửa 1 ký
  // tự ở GIỮA phần chữ ký thì luôn đổi byte chữ ký thật.
  const good = await signIdToken();
  const parts = good.split('.');
  const sig = parts[2];
  const mid = Math.floor(sig.length / 2);
  const tamperedSig = sig.slice(0, mid) + (sig[mid] === 'A' ? 'B' : 'A') + sig.slice(mid + 1);
  const tampered = `${parts[0]}.${parts[1]}.${tamperedSig}`;
  const res = await callLaunch(tampered);
  check('sửa 1 byte chữ ký → 401', res.status === 401, `status=${res.status}`);
}
{
  const res = await callLaunch(null);
  check('thiếu id_token → 400', res.status === 400, `status=${res.status}`);
}
{
  const token = await signIdToken();
  const res = await callLaunch(token, 'application/json');
  check('sai Content-Type → 415', res.status === 415, `status=${res.status}`);
}
{
  const token = await signIdToken({ omitNonce: true });
  const res = await callLaunch(token);
  check('thiếu nonce → 401', res.status === 401, `status=${res.status}`);
}
{
  const res = await callHandler(launchHandler, {
    method: 'GET',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: '',
  });
  check('launch GET → 405', res.status === 405, `status=${res.status}`);
}

// ---------------------------------------------------------------------------
// 4. Launch — JWKS chết + đã có key cache → vẫn 302 (fallback key cache)
// ---------------------------------------------------------------------------

{
  process.env.LTI_JWKS_URL = 'http://127.0.0.1:9/jwks.json'; // cổng chết, URL khác
  const token = await signIdToken();
  const res = await callLaunch(token);
  check('JWKS chết + có key cache → vẫn 302', res.status === 302, `status=${res.status}`);
  process.env.LTI_JWKS_URL = jwksUrl;
}

// ---------------------------------------------------------------------------
// 5. Session
// ---------------------------------------------------------------------------

console.log('— session —');
{
  const res = await callHandler(sessionHandler, {
    method: 'GET',
    headers: { cookie: sessionCookie ?? '' },
  });
  const data = JSON.parse(res.body) as Record<string, unknown>;
  check('session có cookie → 200 authenticated', res.status === 200 && data.authenticated === true, `status=${res.status} body=${res.body}`);
  const user = data.user as Record<string, unknown> | null;
  check('session trả đúng tên user', user?.name === 'Nguyễn Văn A', JSON.stringify(user));
  check(
    'session trả đúng roles',
    Array.isArray(user?.roles) &&
      (user?.roles as string[]).includes(
        'http://purl.imsglobal.org/vocab/lis/v2/membership#Learner',
      ),
    JSON.stringify(user?.roles),
  );
  check('session trả đúng courseId', data.courseId === 'course-101', String(data.courseId));
  check('session hasGradePassback=true (có lineitem)', data.hasGradePassback === true, String(data.hasGradePassback));
  check('session KHÔNG trả secret/token/email', !res.body.includes('secret') && !res.body.includes('mock-access-token') && !res.body.includes('@'), res.body);
}
{
  const res = await callHandler(sessionHandler, { method: 'GET', headers: {} });
  const data = JSON.parse(res.body) as Record<string, unknown>;
  check('session thiếu cookie → 401', res.status === 401 && data.authenticated === false, `status=${res.status}`);
}
{
  const res = await callHandler(sessionHandler, {
    method: 'GET',
    headers: { cookie: 'ol3d_lti_session=tampered.invalid.signature' },
  });
  check('session cookie giả → 401', res.status === 401, `status=${res.status}`);
}
{
  const res = await callHandler(sessionHandler, {
    method: 'POST',
    headers: { cookie: sessionCookie ?? '' },
  });
  check('session POST → 405', res.status === 405, `status=${res.status}`);
}

// ---------------------------------------------------------------------------
// 6. Score
// ---------------------------------------------------------------------------

console.log('— score —');
{
  const beforeToken = tokenCalls;
  const res = await callHandler(scoreHandler, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      cookie: sessionCookie ?? '',
    },
    body: JSON.stringify({ score0to100: 85, workflowId: 'WF-08' }),
  });
  const data = JSON.parse(res.body) as Record<string, unknown>;
  check('score đúng → 200 {status:submitted}', res.status === 200 && data.status === 'submitted', `status=${res.status} body=${res.body}`);
  check('score gọi token endpoint 1 lần', tokenCalls === beforeToken + 1, `tokenCalls=${tokenCalls}`);
  check('score POST tới lineitem 1 lần', scoresCalls === 1, `scoresCalls=${scoresCalls}`);
  check(
    'score gửi đúng body AGS',
    lastScoresBody !== null &&
      lastScoresBody.userId === 'user-42' &&
      lastScoresBody.scoreGiven === 85 &&
      lastScoresBody.scoreMaximum === 100 &&
      lastScoresBody.activityProgress === 'Completed' &&
      lastScoresBody.gradingProgress === 'FullyGraded' &&
      typeof lastScoresBody.timestamp === 'string' &&
      !Number.isNaN(Date.parse(lastScoresBody.timestamp as string)),
    JSON.stringify(lastScoresBody),
  );
  check('score gửi Bearer token', lastScoresAuth === 'Bearer mock-access-token', String(lastScoresAuth));
}
{
  const res = await callHandler(scoreHandler, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ score0to100: 85, workflowId: 'WF-08' }),
  });
  check('score thiếu cookie → 401', res.status === 401, `status=${res.status}`);
}
{
  const res = await callHandler(scoreHandler, {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie: sessionCookie ?? '' },
    body: JSON.stringify({ score0to100: 150, workflowId: 'WF-08' }),
  });
  check('score 150 (ngoài 0–100) → 400', res.status === 400, `status=${res.status}`);
}
{
  const res = await callHandler(scoreHandler, {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie: sessionCookie ?? '' },
    body: JSON.stringify({ score0to100: 85, workflowId: '' }),
  });
  check('score thiếu workflowId → 400', res.status === 400, `status=${res.status}`);
}
{
  // AGS trả 401 lần đầu → refresh token 1 lần rồi thử lại → submitted.
  scoresBehavior = 'unauthorized-once';
  scoresUnauthorizedUsed = false;
  const beforeToken = tokenCalls;
  const beforeScores = scoresCalls;
  const res = await callHandler(scoreHandler, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      cookie: sessionCookie ?? '',
    },
    body: JSON.stringify({ score0to100: 90, workflowId: 'WF-07' }),
  });
  const data = JSON.parse(res.body) as Record<string, unknown>;
  check('score AGS 401 → refresh 1 lần → submitted', res.status === 200 && data.status === 'submitted', `status=${res.status} body=${res.body}`);
  check('score refresh: token endpoint gọi thêm 1 lần', tokenCalls === beforeToken + 1, `tokenCalls=${tokenCalls} before=${beforeToken}`);
  check('score refresh: scores POST thử lại (2 lần gọi)', scoresCalls === beforeScores + 2, `scoresCalls=${scoresCalls} before=${beforeScores}`);
  check('score refresh: body lần 2 đúng điểm 90', lastScoresBody?.scoreGiven === 90, JSON.stringify(lastScoresBody));
  scoresBehavior = 'ok';
}

// ---------------------------------------------------------------------------
// 7. SPA wiring (Vòng 9 (5)): session fields + prefill actor + grade passback
// ---------------------------------------------------------------------------

console.log('— SPA wiring: session fields —');
{
  const res = await callHandler(sessionHandler, {
    method: 'GET',
    headers: { cookie: sessionCookie ?? '' },
  });
  const data = JSON.parse(res.body) as Record<string, unknown>;
  check('session trả sub (id LMS) cho xAPI account', data.sub === 'user-42', String(data.sub));
  check('session trả platformIssuer (homePage account)', data.platformIssuer === 'https://lms.test', String(data.platformIssuer));
  check('session email=null khi LMS không cấp email (không bịa)', data.email === null, String(data.email));
}
{
  // Launch thứ hai CÓ email trong claim → session trả đúng email đó.
  const token = await signIdToken({ email: 'a@truong.edu.vn' });
  const launchRes = await callLaunch(token);
  const cookie2 = sessionCookieFrom(launchRes);
  check('launch có email → 302 + cookie', launchRes.status === 302 && Boolean(cookie2), `status=${launchRes.status}`);
  const res = await callHandler(sessionHandler, {
    method: 'GET',
    headers: { cookie: cookie2 ?? '' },
  });
  const data = JSON.parse(res.body) as Record<string, unknown>;
  check('session trả đúng email khi LMS cấp', data.email === 'a@truong.edu.vn', String(data.email));
}

console.log('— SPA wiring: prefill actor xAPI —');
// Stub localStorage trong bộ nhớ trước khi import xapiEmitter (nó đọc
// window.localStorage; Node không có window).
const memStore = new Map<string, string>();
(globalThis as unknown as { window: unknown }).window = {
  localStorage: {
    getItem: (k: string) => memStore.get(k) ?? null,
    setItem: (k: string, v: string) => {
      memStore.set(k, v);
    },
    removeItem: (k: string) => {
      memStore.delete(k);
    },
  },
};
const xapi = await import('../src/packaging/xapiEmitter');
{
  memStore.clear();
  const actor = xapi.prefillActorFromLti({
    name: 'Nguyễn Văn A',
    sub: 'user-42',
    email: null,
    platformIssuer: 'https://lms.test',
  });
  check(
    'prefill không email → actor account (không mbox, không bịa email)',
    actor !== null &&
      actor.account?.homePage === 'https://lms.test' &&
      actor.account?.name === 'user-42' &&
      actor.mbox === undefined,
    JSON.stringify(actor),
  );
  const loaded = xapi.loadActor();
  check('actor account lưu + load lại được', loaded?.account?.name === 'user-42', JSON.stringify(loaded));
  check('isValidActorInput chấp nhận actor account', xapi.isValidActorInput(loaded) === true);
  // Statement với actor account: có account, không có mbox.
  const stmt = xapi.labEventToXapiStatement(
    {
      eventId: 'evt-1',
      eventType: 'WORKFLOW_STEP_PASS',
      realTimestampUtc: new Date().toISOString(),
      localTimestamp: '',
      simulationElapsedSeconds: 0,
      summaryVi: 'WF-08 bước 1: đạt',
      payload: { workflowId: 'WF-08', stepIndex: 1 },
    },
    loaded,
    [],
    'vi',
  );
  check(
    'statement actor account có account, không mbox',
    stmt !== null &&
      (stmt.actor as { account?: { homePage: string; name: string }; mbox?: string }).account?.name === 'user-42' &&
      (stmt.actor as { mbox?: string }).mbox === undefined,
    JSON.stringify(stmt?.actor),
  );
}
{
  // Prefill KHÔNG ghi đè actor đã lưu tay.
  memStore.clear();
  xapi.saveActor({ name: 'Cô Giáo', mbox: 'co@truong.edu.vn' });
  const kept = xapi.prefillActorFromLti({
    name: 'Nguyễn Văn A',
    sub: 'user-42',
    email: null,
    platformIssuer: 'https://lms.test',
  });
  check('prefill không ghi đè actor đã lưu', kept?.name === 'Cô Giáo' && kept?.mbox === 'co@truong.edu.vn', JSON.stringify(kept));
}
{
  // Có email → mbox; thiếu cả tên/sub → null.
  memStore.clear();
  const withEmail = xapi.prefillActorFromLti({
    name: 'Nguyễn Văn A',
    sub: 'user-42',
    email: 'a@truong.edu.vn',
    platformIssuer: 'https://lms.test',
  });
  check('prefill có email → actor mbox', withEmail?.mbox === 'a@truong.edu.vn' && withEmail?.account === undefined, JSON.stringify(withEmail));
  memStore.clear();
  const none = xapi.prefillActorFromLti({ name: null, sub: null, email: null, platformIssuer: null });
  check('prefill thiếu tên/sub → null (không tạo actor rỗng)', none === null, JSON.stringify(none));
}

console.log('— SPA wiring: submitGradePassback (fetch stub) —');
{
  const realFetch = globalThis.fetch;
  let lastScoreBody: Record<string, unknown> | null = null;
  let sessionMode: 'ok' | 'unauthorized' = 'ok';
  let scoreMode: 'ok' | 'error' = 'ok';
  (globalThis as unknown as { fetch: unknown }).fetch = async (
    url: string,
    _init?: unknown,
  ): Promise<unknown> => {
    if (url === '/api/lti/session') {
      if (sessionMode === 'unauthorized') return { ok: false, status: 401, json: async () => ({ authenticated: false }) };
      return {
        ok: true,
        status: 200,
        json: async () => ({ authenticated: true, hasGradePassback: true }),
      };
    }
    if (url === '/api/lti/score') {
      const init = _init as { body?: string };
      lastScoreBody = JSON.parse(init.body ?? '{}') as Record<string, unknown>;
      if (scoreMode === 'error') return { ok: false, status: 500, json: async () => ({}) };
      return { ok: true, status: 200, json: async () => ({ status: 'submitted' }) };
    }
    throw new Error(`fetch không ngờ tới: ${url}`);
  };
  try {
    const r1 = await xapi.submitGradePassback({ score0to100: 85, workflowId: 'WF-08' });
    check(
      'submitGradePassback có session → submitted + POST đúng body',
      r1.status === 'submitted' && lastScoreBody?.score0to100 === 85 && lastScoreBody?.workflowId === 'WF-08',
      `${r1.status} ${JSON.stringify(lastScoreBody)}`,
    );
    sessionMode = 'unauthorized';
    const r2 = await xapi.submitGradePassback({ score0to100: 85, workflowId: 'WF-08' });
    check('submitGradePassback không session → not-configured', r2.status === 'not-configured', r2.status);
    sessionMode = 'ok';
    scoreMode = 'error';
    const r3 = await xapi.submitGradePassback({ score0to100: 85, workflowId: 'WF-08' });
    check('submitGradePassback LMS lỗi 500 → failed', r3.status === 'failed', r3.status);
  } finally {
    (globalThis as unknown as { fetch: unknown }).fetch = realFetch;
  }
}

// ---------------------------------------------------------------------------
// Tổng kết
// ---------------------------------------------------------------------------

jwksServer.close();
agsServer.close();

console.log(`\nVòng 9 LTI: ${passed} PASS, ${failed} FAIL`);
if (failed > 0) {
  console.log(`FAILURES: ${failures.join(', ')}`);
  process.exit(1);
}
process.exit(0);
