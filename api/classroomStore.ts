/**
 * OPENLAB 3D — Bảng tiến độ lớp trực tiếp: tầng lưu trữ (Làn A, 14/12/2026).
 *
 * Mô hình dữ liệu (tránh ghi đè nhau khi cả lớp thao tác cùng lúc):
 *   classroom:{code}:meta            JSON { teacherKeyHash, createdAt,
 *                                            expiresAt, maxStudents }
 *   classroom:{code}:students        SET các studentIdHash (SADD nguyên tử,
 *                                            KHÔNG read-modify-write danh sách
 *                                            trong meta → join đồng thời không
 *                                            nuốt mất nhau)
 *   classroom:{code}:student:{hash}  JSON 1 học sinh (tên + trạng thái);
 *                                            mỗi HS chỉ ghi key của mình.
 * Mọi key đặt EX theo TTL còn lại của buổi. Riêng meta sống thêm
 * EXPIRED_GRACE_MS sau expiresAt để phân biệt "hết hạn" (410) với
 * "không tồn tại" (404); key học sinh hết hạn đúng expiresAt nên tên HS
 * không còn lưu sau buổi học. Meta chỉ chứa hash SHA-256 của teacherKey,
 * key học sinh chứa hash SHA-256 của studentId — lộ dữ liệu KV không cho
 * khóa dùng được.
 *
 * Backend:
 * - Có KV_REST_API_URL + KV_REST_API_TOKEN → Upstash Redis REST (fetch POST
 *   mảng lệnh, cùng mẫu api/lti/ltiNonceKv.ts, timeout 3 s). KV lỗi khi đã
 *   cấu hình → ném ClassroomStorageError (handler trả 502), KHÔNG âm thầm
 *   rơi về memory (bảng trống khó hiểu + dữ liệu tách hai nơi).
 * - Chưa cấu hình KV → Map trên globalThis, storage:'memory'. Chỉ sống
 *   trong 1 function instance, mất khi restart/scale — KHÔNG bền vững,
 *   chỉ để dùng thử/demo 1 máy chủ.
 *
 * Logic nghiệp vụ viết một lần trên giao diện lệnh tối thiểu (GET/SET NX
 * EX/SADD/SCARD/SREM/SMEMBERS/MGET/DEL/EXPIRE); backend memory mô phỏng
 * đúng các lệnh đó kèm hết hạn lười (lazy expiry) khi đọc.
 *
 * Không log tên học sinh / teacherKey / studentId ở bất cứ đâu trong file.
 */

export type ClassroomStorageKind = 'kv' | 'memory';
export type StudentState = 'working' | 'stuck' | 'done';

export interface StudentStatusInput {
  workflowId: string;
  workflowTitle: string;
  stepIndex: number;
  totalSteps: number;
  score: number | null;
  attempts: number;
  state: StudentState;
  stuckReason: string | null;
}

export interface BoardStudent {
  displayName: string;
  workflowId: string | null;
  workflowTitle: string | null;
  stepIndex: number | null;
  totalSteps: number | null;
  score: number | null;
  attempts: number | null;
  state: StudentState | null;
  stuckReason: string | null;
  joinedAt: string;
  updatedAt: string;
}

export type ClassroomStoreErrorCode =
  | 'not-found'
  | 'expired'
  | 'forbidden'
  | 'full';

export type StoreResult<T extends object = Record<never, never>> =
  | ({ ok: true; storage: ClassroomStorageKind } & T)
  | { ok: false; code: ClassroomStoreErrorCode };

export class ClassroomStorageError extends Error {
  constructor(message = 'classroom storage unavailable') {
    super(message);
    this.name = 'ClassroomStorageError';
  }
}

export const CLASSROOM_DEFAULT_TTL_MS = 4 * 60 * 60 * 1000; // 4 giờ
export const CLASSROOM_MAX_STUDENTS = 60;
export const CLASSROOM_EXPIRED_GRACE_MS = 30 * 60 * 1000; // meta giữ thêm 30'
const KV_TIMEOUT_MS = 3000;
const CREATE_CODE_ATTEMPTS = 5;

// Bảng chữ mã lớp 6 ký tự, bỏ ký tự nhập nhằng 0/O/1/I/L (31 ký tự,
// không gian mã 31^6 ≈ 887 triệu — đoán mò bị chặn thêm bởi rate limit
// ở api/classroom.ts).
export const CLASS_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CLASS_CODE_LENGTH = 6;

// ---------------------------------------------------------------------------
// Tiện ích: env, ngẫu nhiên, hash
// ---------------------------------------------------------------------------

function env(name: string): string | undefined {
  const proc = (globalThis as {
    process?: { env?: Record<string, string | undefined> };
  }).process;
  const value = proc?.env?.[name];
  return value && value.length > 0 ? value : undefined;
}

function randomClassCode(): string {
  const alphabet = CLASS_CODE_ALPHABET;
  // Rejection sampling để phân phối đều (256 không chia hết cho 31).
  const limit = Math.floor(256 / alphabet.length) * alphabet.length;
  let code = '';
  while (code.length < CLASS_CODE_LENGTH) {
    const bytes = new Uint8Array(CLASS_CODE_LENGTH * 2);
    globalThis.crypto.getRandomValues(bytes);
    for (const b of bytes) {
      if (b < limit && code.length < CLASS_CODE_LENGTH) {
        code += alphabet[b % alphabet.length];
      }
    }
  }
  return code;
}

/** Token ngẫu nhiên 24 byte → 32 ký tự base64url (teacherKey/studentId). */
function randomToken(): string {
  const bytes = new Uint8Array(24);
  globalThis.crypto.getRandomValues(bytes);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(text),
  );
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** So sánh chuỗi hằng-thời-gian (hash cùng độ dài). */
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// ---------------------------------------------------------------------------
// Backend lệnh tối thiểu
// ---------------------------------------------------------------------------

type CommandArg = string | number;

interface CommandBackend {
  kind: ClassroomStorageKind;
  /** Chạy 1 lệnh Redis; trả result thô của Upstash. Ném ClassroomStorageError khi KV lỗi. */
  run(args: CommandArg[]): Promise<unknown>;
}

function kvBackend(url: string, token: string): CommandBackend {
  return {
    kind: 'kv',
    async run(args) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), KV_TIMEOUT_MS);
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(args),
          signal: controller.signal,
        });
        if (!res.ok) throw new ClassroomStorageError(`kv http ${res.status}`);
        const data = (await res.json()) as { result?: unknown; error?: unknown };
        if (typeof data.error === 'string' && data.error) {
          throw new ClassroomStorageError('kv command error');
        }
        return data.result ?? null;
      } catch (err) {
        if (err instanceof ClassroomStorageError) throw err;
        throw new ClassroomStorageError('kv request failed');
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

interface MemoryEntry {
  value: string | Set<string>;
  expiresAtMs: number | null;
}

const MEMORY_GLOBAL_KEY = '__openlabClassroomMemory';

function memoryMap(): Map<string, MemoryEntry> {
  const g = globalThis as Record<string, unknown>;
  let map = g[MEMORY_GLOBAL_KEY] as Map<string, MemoryEntry> | undefined;
  if (!map) {
    map = new Map();
    g[MEMORY_GLOBAL_KEY] = map;
  }
  return map;
}

/** Chỉ dùng cho verify/test: xóa toàn bộ buổi học trong memory fallback. */
export function resetClassroomMemoryForTests(): void {
  memoryMap().clear();
}

function memoryBackend(): CommandBackend {
  const map = memoryMap();
  const live = (key: string): MemoryEntry | undefined => {
    const entry = map.get(key);
    if (!entry) return undefined;
    if (entry.expiresAtMs !== null && entry.expiresAtMs <= Date.now()) {
      map.delete(key);
      return undefined;
    }
    return entry;
  };
  return {
    kind: 'memory',
    // Thân hàm đồng bộ (không await giữa kiểm tra và ghi) nên các thao tác
    // check-then-write trong 1 process là nguyên tử theo event loop.
    async run(args) {
      const cmd = String(args[0]).toUpperCase();
      const key = String(args[1]);
      switch (cmd) {
        case 'GET': {
          const entry = live(key);
          return entry && typeof entry.value === 'string' ? entry.value : null;
        }
        case 'MGET': {
          return args.slice(1).map((k) => {
            const entry = live(String(k));
            return entry && typeof entry.value === 'string' ? entry.value : null;
          });
        }
        case 'SET': {
          const value = String(args[2]);
          let nx = false;
          let exSeconds: number | null = null;
          for (let i = 3; i < args.length; i++) {
            const flag = String(args[i]).toUpperCase();
            if (flag === 'NX') nx = true;
            if (flag === 'EX') exSeconds = Number(args[++i]);
          }
          if (nx && live(key)) return null;
          map.set(key, {
            value,
            expiresAtMs: exSeconds ? Date.now() + exSeconds * 1000 : null,
          });
          return 'OK';
        }
        case 'SADD': {
          let entry = live(key);
          if (!entry || typeof entry.value === 'string') {
            entry = { value: new Set<string>(), expiresAtMs: null };
            map.set(key, entry);
          }
          const set = entry.value as Set<string>;
          const before = set.size;
          set.add(String(args[2]));
          return set.size - before;
        }
        case 'SREM': {
          const entry = live(key);
          if (!entry || typeof entry.value === 'string') return 0;
          return (entry.value as Set<string>).delete(String(args[2])) ? 1 : 0;
        }
        case 'SCARD': {
          const entry = live(key);
          return entry && typeof entry.value !== 'string'
            ? (entry.value as Set<string>).size
            : 0;
        }
        case 'SMEMBERS': {
          const entry = live(key);
          return entry && typeof entry.value !== 'string'
            ? Array.from(entry.value as Set<string>)
            : [];
        }
        case 'EXPIRE': {
          const entry = live(key);
          if (!entry) return 0;
          entry.expiresAtMs = Date.now() + Number(args[2]) * 1000;
          return 1;
        }
        case 'DEL': {
          let removed = 0;
          for (const k of args.slice(1)) {
            if (live(String(k))) {
              map.delete(String(k));
              removed++;
            }
          }
          return removed;
        }
        default:
          throw new ClassroomStorageError(`unsupported memory command ${cmd}`);
      }
    },
  };
}

function backend(): CommandBackend {
  const url = env('KV_REST_API_URL');
  const token = env('KV_REST_API_TOKEN');
  if (url && token) return kvBackend(url, token);
  return memoryBackend();
}

// ---------------------------------------------------------------------------
// Bản ghi
// ---------------------------------------------------------------------------

interface ClassroomMeta {
  teacherKeyHash: string;
  createdAt: number;
  expiresAt: number;
  maxStudents: number;
}

interface StudentRecord {
  displayName: string;
  joinedAt: number;
  updatedAt: number;
  status: StudentStatusInput | null;
}

const metaKey = (code: string) => `classroom:${code}:meta`;
const studentsKey = (code: string) => `classroom:${code}:students`;
const studentKey = (code: string, studentIdHash: string) =>
  `classroom:${code}:student:${studentIdHash}`;

function parseMeta(raw: unknown): ClassroomMeta | null {
  if (typeof raw !== 'string') return null;
  try {
    const m = JSON.parse(raw) as Partial<ClassroomMeta>;
    if (
      typeof m.teacherKeyHash !== 'string' ||
      typeof m.expiresAt !== 'number' ||
      typeof m.createdAt !== 'number'
    ) {
      return null;
    }
    return {
      teacherKeyHash: m.teacherKeyHash,
      createdAt: m.createdAt,
      expiresAt: m.expiresAt,
      maxStudents:
        typeof m.maxStudents === 'number' && m.maxStudents > 0
          ? Math.floor(m.maxStudents)
          : CLASSROOM_MAX_STUDENTS,
    };
  } catch {
    return null;
  }
}

function parseStudent(raw: unknown): StudentRecord | null {
  if (typeof raw !== 'string') return null;
  try {
    const s = JSON.parse(raw) as Partial<StudentRecord>;
    if (
      typeof s.displayName !== 'string' ||
      typeof s.joinedAt !== 'number' ||
      typeof s.updatedAt !== 'number'
    ) {
      return null;
    }
    return {
      displayName: s.displayName,
      joinedAt: s.joinedAt,
      updatedAt: s.updatedAt,
      status: s.status && typeof s.status === 'object' ? s.status : null,
    };
  } catch {
    return null;
  }
}

type MetaLookup =
  | { ok: true; meta: ClassroomMeta }
  | { ok: false; code: 'not-found' | 'expired' };

async function lookupMeta(
  be: CommandBackend,
  classCode: string,
): Promise<MetaLookup> {
  const meta = parseMeta(await be.run(['GET', metaKey(classCode)]));
  if (!meta) return { ok: false, code: 'not-found' };
  if (meta.expiresAt <= Date.now()) return { ok: false, code: 'expired' };
  return { ok: true, meta };
}

function remainingSeconds(meta: ClassroomMeta): number {
  return Math.max(1, Math.ceil((meta.expiresAt - Date.now()) / 1000));
}

async function verifyTeacher(
  meta: ClassroomMeta,
  teacherKey: string,
): Promise<boolean> {
  return timingSafeEqual(await sha256Hex(teacherKey), meta.teacherKeyHash);
}

// ---------------------------------------------------------------------------
// Thao tác nghiệp vụ
// ---------------------------------------------------------------------------

export interface CreateClassroomOptions {
  /**
   * CHỈ dùng nội bộ/test (verify hết hạn, hạ giới hạn HS). Handler HTTP
   * không bao giờ truyền từ request — production luôn TTL 4 giờ, tối đa
   * 60 HS. Vẫn kẹp khoảng an toàn tại đây.
   */
  ttlMs?: number;
  maxStudents?: number;
}

export async function createClassroom(
  options: CreateClassroomOptions = {},
): Promise<
  StoreResult<{ classCode: string; teacherKey: string; expiresAt: string }>
> {
  const be = backend();
  const ttlMs = Math.min(
    Math.max(Math.floor(options.ttlMs ?? CLASSROOM_DEFAULT_TTL_MS), 10),
    CLASSROOM_DEFAULT_TTL_MS,
  );
  const maxStudents = Math.min(
    Math.max(Math.floor(options.maxStudents ?? CLASSROOM_MAX_STUDENTS), 1),
    CLASSROOM_MAX_STUDENTS,
  );
  const teacherKey = randomToken();
  const now = Date.now();
  const meta: ClassroomMeta = {
    teacherKeyHash: await sha256Hex(teacherKey),
    createdAt: now,
    expiresAt: now + ttlMs,
    maxStudents,
  };
  const metaExSeconds = Math.ceil((ttlMs + CLASSROOM_EXPIRED_GRACE_MS) / 1000);
  for (let attempt = 0; attempt < CREATE_CODE_ATTEMPTS; attempt++) {
    const classCode = randomClassCode();
    const result = await be.run([
      'SET',
      metaKey(classCode),
      JSON.stringify(meta),
      'NX',
      'EX',
      metaExSeconds,
    ]);
    if (result === 'OK') {
      return {
        ok: true,
        storage: be.kind,
        classCode,
        teacherKey,
        expiresAt: new Date(meta.expiresAt).toISOString(),
      };
    }
    // Mã trùng buổi đang sống/hết hạn gần đây → thử mã khác.
  }
  throw new ClassroomStorageError('could not allocate class code');
}

export async function joinClassroom(
  classCode: string,
  displayName: string,
): Promise<StoreResult<{ studentId: string; expiresAt: string }>> {
  const be = backend();
  const lookup = await lookupMeta(be, classCode);
  if (!lookup.ok) return lookup;
  const { meta } = lookup;
  const studentId = randomToken();
  const studentIdHash = await sha256Hex(studentId);
  const now = Date.now();
  const record: StudentRecord = {
    displayName,
    joinedAt: now,
    updatedAt: now,
    status: null,
  };
  const ex = remainingSeconds(meta);
  await be.run([
    'SET',
    studentKey(classCode, studentIdHash),
    JSON.stringify(record),
    'EX',
    ex,
  ]);
  await be.run(['SADD', studentsKey(classCode), studentIdHash]);
  await be.run(['EXPIRE', studentsKey(classCode), ex]);
  // Kiểm tra trần SAU khi thêm để không bao giờ vượt maxStudents kể cả khi
  // join đồng thời; vượt thì tự rút lui. Đánh đổi: khi >max HS bấm join
  // cùng một khoảnh khắc, vài bạn có thể nhận 'full' tạm thời dù sau đó
  // còn chỗ (người khác rút) — bấm lại là vào được.
  const count = Number(await be.run(['SCARD', studentsKey(classCode)]));
  if (count > meta.maxStudents) {
    await be.run(['SREM', studentsKey(classCode), studentIdHash]);
    await be.run(['DEL', studentKey(classCode, studentIdHash)]);
    return { ok: false, code: 'full' };
  }
  return {
    ok: true,
    storage: be.kind,
    studentId,
    expiresAt: new Date(meta.expiresAt).toISOString(),
  };
}

export async function updateStudentStatus(
  classCode: string,
  studentId: string,
  status: StudentStatusInput,
): Promise<StoreResult> {
  const be = backend();
  const lookup = await lookupMeta(be, classCode);
  if (!lookup.ok) return lookup;
  const studentIdHash = await sha256Hex(studentId);
  const key = studentKey(classCode, studentIdHash);
  const existing = parseStudent(await be.run(['GET', key]));
  // studentId không thuộc buổi này (sai token / chưa join / đã bị đóng) → 403.
  if (!existing) return { ok: false, code: 'forbidden' };
  const record: StudentRecord = {
    displayName: existing.displayName,
    joinedAt: existing.joinedAt,
    updatedAt: Date.now(),
    status,
  };
  await be.run([
    'SET',
    key,
    JSON.stringify(record),
    'EX',
    remainingSeconds(lookup.meta),
  ]);
  return { ok: true, storage: be.kind };
}

export async function getClassroomBoard(
  classCode: string,
  teacherKey: string,
): Promise<
  StoreResult<{ expiresAt: string; students: BoardStudent[] }>
> {
  const be = backend();
  const lookup = await lookupMeta(be, classCode);
  if (!lookup.ok) return lookup;
  const { meta } = lookup;
  if (!(await verifyTeacher(meta, teacherKey))) {
    return { ok: false, code: 'forbidden' };
  }
  const hashesRaw = await be.run(['SMEMBERS', studentsKey(classCode)]);
  const hashes = Array.isArray(hashesRaw)
    ? hashesRaw.filter((h): h is string => typeof h === 'string')
    : [];
  let records: StudentRecord[] = [];
  if (hashes.length > 0) {
    const rawList = await be.run([
      'MGET',
      ...hashes.map((h) => studentKey(classCode, h)),
    ]);
    if (Array.isArray(rawList)) {
      records = rawList
        .map(parseStudent)
        .filter((r): r is StudentRecord => r !== null);
    }
  }
  records.sort((a, b) => a.joinedAt - b.joinedAt);
  const students: BoardStudent[] = records.map((r) => ({
    displayName: r.displayName,
    workflowId: r.status?.workflowId ?? null,
    workflowTitle: r.status?.workflowTitle ?? null,
    stepIndex: r.status?.stepIndex ?? null,
    totalSteps: r.status?.totalSteps ?? null,
    score: r.status?.score ?? null,
    attempts: r.status?.attempts ?? null,
    state: r.status?.state ?? null,
    stuckReason: r.status?.stuckReason ?? null,
    joinedAt: new Date(r.joinedAt).toISOString(),
    updatedAt: new Date(r.updatedAt).toISOString(),
  }));
  return {
    ok: true,
    storage: be.kind,
    expiresAt: new Date(meta.expiresAt).toISOString(),
    students,
  };
}

export async function closeClassroom(
  classCode: string,
  teacherKey: string,
): Promise<StoreResult> {
  const be = backend();
  const lookup = await lookupMeta(be, classCode);
  if (!lookup.ok) return lookup;
  if (!(await verifyTeacher(lookup.meta, teacherKey))) {
    return { ok: false, code: 'forbidden' };
  }
  const hashesRaw = await be.run(['SMEMBERS', studentsKey(classCode)]);
  const hashes = Array.isArray(hashesRaw)
    ? hashesRaw.filter((h): h is string => typeof h === 'string')
    : [];
  await be.run([
    'DEL',
    metaKey(classCode),
    studentsKey(classCode),
    ...hashes.map((h) => studentKey(classCode, h)),
  ]);
  return { ok: true, storage: be.kind };
}
