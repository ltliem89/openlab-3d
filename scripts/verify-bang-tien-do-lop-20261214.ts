/**
 * Verify bảng tiến độ lớp trực tiếp (Làn A API + storage, 14/12/2026).
 * Bao phủ: tạo buổi → 2 HS join → gửi trạng thái → board đúng; sai
 * teacherKey/studentId 403 (HS không xem được bảng); mã sai 404, mã sai
 * định dạng 400; payload bẩn bị từ chối (tên dài/ký tự điều khiển, score
 * chuỗi/âm, state lạ, step âm/vượt tổng, field lạ email/landmark, payload
 * quá lớn); đóng buổi rồi board/join fail; hết hạn 410 (TTL ngắn qua
 * tham số nội bộ của store, handler HTTP không nhận TTL từ request);
 * trần 60 HS thật (join 61); rate limit đoán mã 429; storage memory khi
 * thiếu env KV; KV giả lập qua fetch stub (storage 'kv', không lưu
 * teacherKey/studentId thô); KV đã cấu hình nhưng hỏng → 502, không rơi
 * âm thầm về memory.
 *
 * Chạy: npx tsx scripts/verify-bang-tien-do-lop-20261214.ts
 */

// Đảm bảo bắt đầu ở chế độ memory bất kể môi trường chạy script.
delete process.env.KV_REST_API_URL;
delete process.env.KV_REST_API_TOKEN;

const { handler, resetClassroomForTests } = await import('../api/classroom');
const store = await import('../api/classroomStore');

let passed = 0;
let failed = 0;
function check(ok: boolean, name: string, extra = ''): void {
  if (ok) {
    passed++;
    console.log(`  ✅ PASS: ${name}`);
  } else {
    failed++;
    console.log(`  ❌ FAIL: ${name}${extra ? ` — ${extra}` : ''}`);
  }
}

interface CallResult {
  status: number;
  json: Record<string, unknown>;
}

async function call(
  body: unknown,
  ip = '10.0.0.1',
  method = 'POST',
): Promise<CallResult> {
  let status = 0;
  let text = '';
  const req = {
    method,
    headers: { 'x-forwarded-for': ip },
    body,
  };
  const res = {
    setHeader: () => undefined,
    writeHead: (code: number) => {
      status = code;
    },
    end: (chunk?: string) => {
      text = chunk ?? '';
    },
  };
  await handler(req as never, res as never);
  return { status, json: JSON.parse(text) as Record<string, unknown> };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const WRONG_TOKEN = 'x'.repeat(32);

resetClassroomForTests();

// --- §1 Happy path (memory) -------------------------------------------------
console.log('§1 Tạo buổi → join → trạng thái → board (memory)');
const created = await call({ action: 'create' });
check(created.status === 200 && created.json.ok === true, 'create 200 ok');
const classCode = String(created.json.classCode);
const teacherKey = String(created.json.teacherKey);
check(
  /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/.test(classCode),
  'mã lớp 6 ký tự, không 0/O/1/I/L',
  classCode,
);
check(teacherKey.length >= 16, 'teacherKey ≥16 ký tự', `${teacherKey.length}`);
check(created.json.storage === 'memory', "thiếu env KV → storage 'memory'");
const ttlMs = Date.parse(String(created.json.expiresAt)) - Date.now();
check(
  ttlMs > 3.9 * 3600e3 && ttlMs <= 4 * 3600e3,
  'TTL mặc định ~4 giờ',
  `${Math.round(ttlMs / 60000)} phút`,
);

const joinA = await call({
  action: 'join',
  classCode: classCode.toLowerCase(), // chuẩn hóa viết hoa
  displayName: '  An  ',
});
check(joinA.status === 200 && joinA.json.ok === true, 'HS A join (mã chữ thường)');
const studentA = String(joinA.json.studentId);
check(studentA.length >= 16, 'studentId là token ngẫu nhiên ≥16 ký tự');
check(joinA.json.storage === 'memory', 'join trả storage memory');

const joinB = await call({ action: 'join', classCode, displayName: 'Bình' });
const studentB = String(joinB.json.studentId);
check(joinB.status === 200 && studentB !== studentA, 'HS B join, studentId khác A');

const statusA = await call({
  action: 'status',
  classCode,
  studentId: studentA,
  status: {
    workflowId: 'wf-01',
    workflowTitle: 'Cân điện tử',
    stepIndex: 2,
    totalSteps: 5,
    score: null,
    attempts: 3,
    state: 'stuck',
    stuckReason: 'Chưa biết đặt cốc',
  },
});
check(statusA.status === 200 && statusA.json.ok === true, 'A gửi trạng thái stuck');

const statusB = await call({
  action: 'status',
  classCode,
  studentId: studentB,
  status: {
    workflowId: 'wf-01',
    workflowTitle: 'Cân điện tử',
    stepIndex: 5,
    totalSteps: 5,
    score: 90,
    attempts: 1,
    state: 'done',
    stuckReason: 'lý do cũ phải bị xóa',
  },
});
check(statusB.status === 200, 'B gửi trạng thái done');

const board = await call({ action: 'board', classCode, teacherKey });
check(board.status === 200 && board.json.ok === true, 'board 200 với teacherKey');
const students = board.json.students as Record<string, unknown>[];
check(Array.isArray(students) && students.length === 2, 'board có đúng 2 HS');
const rowA = students.find((s) => s.displayName === 'An');
const rowB = students.find((s) => s.displayName === 'Bình');
check(
  !!rowA &&
    rowA.state === 'stuck' &&
    rowA.stepIndex === 2 &&
    rowA.totalSteps === 5 &&
    rowA.score === null &&
    rowA.attempts === 3 &&
    rowA.stuckReason === 'Chưa biết đặt cốc' &&
    typeof rowA.joinedAt === 'string' &&
    typeof rowA.updatedAt === 'string',
  'dòng A đúng trạng thái (tên đã trim, score null)',
  JSON.stringify(rowA),
);
check(
  !!rowB && rowB.state === 'done' && rowB.score === 90 && rowB.stuckReason === null,
  'dòng B done, stuckReason bị xóa khi không còn stuck',
  JSON.stringify(rowB),
);
check(board.json.storage === 'memory', 'board trả storage memory');

// HS mới join chưa gửi trạng thái → các trường trạng thái null (chưa bắt đầu).
const joinC = await call({ action: 'join', classCode, displayName: 'Chi' });
const board2 = await call({ action: 'board', classCode, teacherKey });
const rowC = (board2.json.students as Record<string, unknown>[]).find(
  (s) => s.displayName === 'Chi',
);
check(
  joinC.status === 200 &&
    !!rowC &&
    rowC.state === null &&
    rowC.workflowId === null &&
    rowC.stepIndex === null,
  'HS chưa gửi trạng thái → state/workflow/step null',
);

// --- §2 Sai khóa / mã không tồn tại -----------------------------------------
console.log('§2 Sai khóa, mã sai');
const boardWrongKey = await call({
  action: 'board',
  classCode,
  teacherKey: WRONG_TOKEN,
});
check(boardWrongKey.status === 403 && boardWrongKey.json.ok === false, 'board sai teacherKey → 403');
const boardAsStudent = await call({
  action: 'board',
  classCode,
  teacherKey: studentA,
});
check(boardAsStudent.status === 403, 'HS dùng studentId xem bảng → 403');
const statusWrongStudent = await call({
  action: 'status',
  classCode,
  studentId: WRONG_TOKEN,
  status: {
    workflowId: 'wf-01',
    workflowTitle: 'x',
    stepIndex: 0,
    totalSteps: 1,
    score: null,
    attempts: 0,
    state: 'working',
  },
});
check(statusWrongStudent.status === 403, 'status sai studentId → 403');
const unknownCode = ['QQQQQQ', 'ZZZZZZ', 'XXXXXX'].find((c) => c !== classCode)!;
const joinUnknown = await call({
  action: 'join',
  classCode: unknownCode,
  displayName: 'Ai đó',
});
check(joinUnknown.status === 404, 'join mã không tồn tại → 404');
const boardUnknown = await call({
  action: 'board',
  classCode: unknownCode,
  teacherKey: WRONG_TOKEN,
});
check(boardUnknown.status === 404, 'board mã không tồn tại → 404');
const joinBadFormat = await call({
  action: 'join',
  classCode: 'AB0O1I',
  displayName: 'Ai đó',
});
check(joinBadFormat.status === 400, 'mã chứa ký tự nhập nhằng → 400');
const closeWrongKey = await call({
  action: 'close',
  classCode,
  teacherKey: WRONG_TOKEN,
});
check(closeWrongKey.status === 403, 'close sai teacherKey → 403');

// --- §3 Payload bẩn -----------------------------------------------------------
console.log('§3 Payload bẩn bị từ chối');
const dirty: [string, unknown, number][] = [
  ['tên 41 ký tự', { action: 'join', classCode, displayName: 'a'.repeat(41) }, 400],
  ['tên rỗng sau trim', { action: 'join', classCode, displayName: '   ' }, 400],
  ['tên có ký tự điều khiển', { action: 'join', classCode, displayName: 'An\u0007' }, 400],
  ['field lạ email ở join', { action: 'join', classCode, displayName: 'An', email: 'a@b.c' }, 400],
  ['action lạ', { action: 'peek', classCode }, 400],
  [
    'score là chuỗi',
    { action: 'status', classCode, studentId: studentA, status: { workflowId: 'w', workflowTitle: 't', stepIndex: 0, totalSteps: 1, score: '80', attempts: 0, state: 'working' } },
    400,
  ],
  [
    'score âm',
    { action: 'status', classCode, studentId: studentA, status: { workflowId: 'w', workflowTitle: 't', stepIndex: 0, totalSteps: 1, score: -1, attempts: 0, state: 'working' } },
    400,
  ],
  [
    'state lạ',
    { action: 'status', classCode, studentId: studentA, status: { workflowId: 'w', workflowTitle: 't', stepIndex: 0, totalSteps: 1, score: null, attempts: 0, state: 'lost' } },
    400,
  ],
  [
    'step âm',
    { action: 'status', classCode, studentId: studentA, status: { workflowId: 'w', workflowTitle: 't', stepIndex: -1, totalSteps: 1, score: null, attempts: 0, state: 'working' } },
    400,
  ],
  [
    'step vượt totalSteps',
    { action: 'status', classCode, studentId: studentA, status: { workflowId: 'w', workflowTitle: 't', stepIndex: 6, totalSteps: 5, score: null, attempts: 0, state: 'working' } },
    400,
  ],
  [
    'attempts 1001',
    { action: 'status', classCode, studentId: studentA, status: { workflowId: 'w', workflowTitle: 't', stepIndex: 0, totalSteps: 1, score: null, attempts: 1001, state: 'working' } },
    400,
  ],
  [
    'field lạ landmark trong status',
    { action: 'status', classCode, studentId: studentA, status: { workflowId: 'w', workflowTitle: 't', stepIndex: 0, totalSteps: 1, score: null, attempts: 0, state: 'working', landmark: [1, 2] } },
    400,
  ],
  [
    'payload quá lớn',
    { action: 'join', classCode, displayName: 'a'.repeat(9000) },
    413,
  ],
];
for (const [name, body, expected] of dirty) {
  const r = await call(body, '10.0.0.2');
  check(r.status === expected && r.json.ok === false, `${name} → ${expected}`, `nhận ${r.status}`);
}
const badJson = await call('{oops', '10.0.0.2');
check(badJson.status === 400, 'JSON hỏng → 400');
const getMethod = await call({ action: 'create' }, '10.0.0.2', 'GET');
check(getMethod.status === 405, 'GET → 405');

// workflowTitle dài bị cắt 120 chứ không từ chối.
const longTitle = await call({
  action: 'status',
  classCode,
  studentId: studentA,
  status: {
    workflowId: 'wf-02',
    workflowTitle: 'T'.repeat(200),
    stepIndex: 0,
    totalSteps: 1,
    score: null,
    attempts: 0,
    state: 'working',
  },
});
const board3 = await call({ action: 'board', classCode, teacherKey });
const rowA3 = (board3.json.students as Record<string, unknown>[]).find(
  (s) => s.displayName === 'An',
);
check(
  longTitle.status === 200 &&
    typeof rowA3?.workflowTitle === 'string' &&
    (rowA3.workflowTitle as string).length === 120,
  'workflowTitle 200 ký tự bị cắt còn 120',
);

// --- §4 Đóng buổi -------------------------------------------------------------
console.log('§4 Đóng buổi');
const closed = await call({ action: 'close', classCode, teacherKey });
check(closed.status === 200 && closed.json.ok === true, 'close đúng khóa → 200');
const boardAfterClose = await call({ action: 'board', classCode, teacherKey });
check(boardAfterClose.status === 404, 'board sau close → 404');
const joinAfterClose = await call({
  action: 'join',
  classCode,
  displayName: 'Muộn',
});
check(joinAfterClose.status === 404, 'join sau close → 404');

// --- §5 Trần 60 HS ------------------------------------------------------------
console.log('§5 Trần 60 học sinh');
check(store.CLASSROOM_MAX_STUDENTS === 60, 'hằng số trần = 60');
const bigClass = await call({ action: 'create' }, '10.0.0.3');
const bigCode = String(bigClass.json.classCode);
let joinedCount = 0;
for (let i = 0; i < 60; i++) {
  const r = await call(
    { action: 'join', classCode: bigCode, displayName: `HS ${i + 1}` },
    '10.0.0.3',
  );
  if (r.status === 200) joinedCount++;
}
check(joinedCount === 60, '60 HS join thành công', `${joinedCount}/60`);
const join61 = await call(
  { action: 'join', classCode: bigCode, displayName: 'HS 61' },
  '10.0.0.3',
);
check(join61.status === 409, 'HS thứ 61 → 409 class-full', `nhận ${join61.status}`);
const bigBoard = await call(
  { action: 'board', classCode: bigCode, teacherKey: String(bigClass.json.teacherKey) },
  '10.0.0.3',
);
check(
  (bigBoard.json.students as unknown[]).length === 60,
  'board lớp đầy có đúng 60 dòng',
);

// --- §6 Hết hạn ---------------------------------------------------------------
console.log('§6 Hết hạn → 410');
// TTL ngắn chỉ qua tham số nội bộ store; handler HTTP không nhận TTL.
const shortLived = await store.createClassroom({ ttlMs: 120 });
if (!shortLived.ok) throw new Error('create short-lived failed');
const shortJoin = await call(
  { action: 'join', classCode: shortLived.classCode, displayName: 'Sắp hết hạn' },
  '10.0.0.4',
);
check(shortJoin.status === 200, 'join trước khi hết hạn → 200');
await sleep(200);
const boardExpired = await call(
  { action: 'board', classCode: shortLived.classCode, teacherKey: shortLived.teacherKey },
  '10.0.0.4',
);
check(boardExpired.status === 410, 'board sau hết hạn → 410', `nhận ${boardExpired.status}`);
const joinExpired = await call(
  { action: 'join', classCode: shortLived.classCode, displayName: 'Muộn' },
  '10.0.0.4',
);
check(joinExpired.status === 410, 'join sau hết hạn → 410');
const statusExpired = await call(
  {
    action: 'status',
    classCode: shortLived.classCode,
    studentId: String(shortJoin.json.studentId),
    status: { workflowId: 'w', workflowTitle: 't', stepIndex: 0, totalSteps: 1, score: null, attempts: 0, state: 'working' },
  },
  '10.0.0.4',
);
check(statusExpired.status === 410, 'status sau hết hạn → 410');

// --- §7 Rate limit đoán mã ----------------------------------------------------
console.log('§7 Rate limit');
const rlClass = await call({ action: 'create' }, '10.0.0.5');
const rlCode = String(rlClass.json.classCode);
let forbiddenCount = 0;
let lastStatus = 0;
for (let i = 0; i < 31; i++) {
  const r = await call(
    { action: 'board', classCode: rlCode, teacherKey: WRONG_TOKEN },
    '10.0.0.5',
  );
  lastStatus = r.status;
  if (r.status === 403) forbiddenCount++;
}
check(forbiddenCount === 30, '30 lần sai khóa đầu → 403', `${forbiddenCount}`);
check(lastStatus === 429, 'lần đoán thứ 31 trong 1 phút → 429', `nhận ${lastStatus}`);
const rlOtherIp = await call(
  { action: 'board', classCode: rlCode, teacherKey: String(rlClass.json.teacherKey) },
  '10.0.0.6',
);
check(rlOtherIp.status === 200, 'IP khác không bị ảnh hưởng');

// --- §8 KV giả lập + KV hỏng --------------------------------------------------
console.log('§8 KV (fetch giả lập) và KV hỏng');
const fakeKv = new Map<string, string | Set<string>>();
const realFetch = globalThis.fetch;
globalThis.fetch = (async (_url: unknown, init?: { body?: string }) => {
  const args = JSON.parse(String(init?.body)) as (string | number)[];
  const cmd = String(args[0]).toUpperCase();
  const key = String(args[1]);
  let result: unknown = null;
  if (cmd === 'GET') {
    const v = fakeKv.get(key);
    result = typeof v === 'string' ? v : null;
  } else if (cmd === 'MGET') {
    result = args.slice(1).map((k) => {
      const v = fakeKv.get(String(k));
      return typeof v === 'string' ? v : null;
    });
  } else if (cmd === 'SET') {
    const nx = args.some((a) => String(a).toUpperCase() === 'NX');
    if (nx && fakeKv.has(key)) result = null;
    else {
      fakeKv.set(key, String(args[2]));
      result = 'OK';
    }
  } else if (cmd === 'SADD') {
    let set = fakeKv.get(key) as Set<string> | undefined;
    if (!(set instanceof Set)) {
      set = new Set();
      fakeKv.set(key, set);
    }
    const before = set.size;
    set.add(String(args[2]));
    result = set.size - before;
  } else if (cmd === 'SREM') {
    const set = fakeKv.get(key) as Set<string> | undefined;
    result = set instanceof Set && set.delete(String(args[2])) ? 1 : 0;
  } else if (cmd === 'SCARD') {
    const set = fakeKv.get(key) as Set<string> | undefined;
    result = set instanceof Set ? set.size : 0;
  } else if (cmd === 'SMEMBERS') {
    const set = fakeKv.get(key) as Set<string> | undefined;
    result = set instanceof Set ? Array.from(set) : [];
  } else if (cmd === 'EXPIRE') {
    result = fakeKv.has(key) ? 1 : 0;
  } else if (cmd === 'DEL') {
    let removed = 0;
    for (const k of args.slice(1)) if (fakeKv.delete(String(k))) removed++;
    result = removed;
  }
  return { ok: true, status: 200, json: async () => ({ result }) };
}) as typeof fetch;
process.env.KV_REST_API_URL = 'https://fake-kv.example';
process.env.KV_REST_API_TOKEN = 'fake-token';
try {
  const kvCreated = await call({ action: 'create' }, '10.0.1.1');
  check(kvCreated.status === 200 && kvCreated.json.storage === 'kv', "có env KV → storage 'kv'");
  const kvCode = String(kvCreated.json.classCode);
  const kvTeacherKey = String(kvCreated.json.teacherKey);
  const kvJoin = await call(
    { action: 'join', classCode: kvCode, displayName: 'KV An' },
    '10.0.1.1',
  );
  const kvStudentId = String(kvJoin.json.studentId);
  check(kvJoin.status === 200 && kvJoin.json.storage === 'kv', 'join qua KV');
  const kvStatus = await call(
    {
      action: 'status',
      classCode: kvCode,
      studentId: kvStudentId,
      status: { workflowId: 'wf-01', workflowTitle: 'Cân', stepIndex: 1, totalSteps: 5, score: 50, attempts: 2, state: 'working' },
    },
    '10.0.1.1',
  );
  check(kvStatus.status === 200, 'status qua KV');
  const kvBoard = await call(
    { action: 'board', classCode: kvCode, teacherKey: kvTeacherKey },
    '10.0.1.1',
  );
  const kvStudents = kvBoard.json.students as Record<string, unknown>[];
  check(
    kvBoard.status === 200 &&
      kvStudents.length === 1 &&
      kvStudents[0].displayName === 'KV An' &&
      kvStudents[0].score === 50,
    'board qua KV đúng 1 HS + điểm',
  );
  const kvDump = JSON.stringify(
    Array.from(fakeKv.entries()).map(([k, v]) => [
      k,
      v instanceof Set ? Array.from(v) : v,
    ]),
  );
  check(!kvDump.includes(kvTeacherKey), 'KV không lưu teacherKey thô (chỉ hash)');
  check(!kvDump.includes(kvStudentId), 'KV không lưu studentId thô (chỉ hash)');
  const kvClose = await call(
    { action: 'close', classCode: kvCode, teacherKey: kvTeacherKey },
    '10.0.1.1',
  );
  const kvBoardAfter = await call(
    { action: 'board', classCode: kvCode, teacherKey: kvTeacherKey },
    '10.0.1.1',
  );
  check(kvClose.status === 200 && kvBoardAfter.status === 404, 'close qua KV → board 404');
} finally {
  globalThis.fetch = realFetch;
}

// KV đã cấu hình nhưng không nối được → 502, KHÔNG rơi về memory.
process.env.KV_REST_API_URL = 'http://127.0.0.1:9';
process.env.KV_REST_API_TOKEN = 'fake-token';
const kvBroken = await call({ action: 'create' }, '10.0.1.2');
check(
  kvBroken.status === 502 && kvBroken.json.error === 'storage-unavailable',
  'KV hỏng → 502 storage-unavailable',
  `nhận ${kvBroken.status}`,
);
delete process.env.KV_REST_API_URL;
delete process.env.KV_REST_API_TOKEN;
resetClassroomForTests();
const backToMemory = await call({ action: 'create' }, '10.0.1.3');
check(
  backToMemory.status === 200 && backToMemory.json.storage === 'memory',
  'gỡ env KV → memory trở lại',
);

console.log(`\nBảng tiến độ lớp verify: ${passed} PASS / ${failed} FAIL`);
if (failed > 0) process.exit(1);
