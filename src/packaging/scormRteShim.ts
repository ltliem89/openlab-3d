/**
 * OPENLAB 3D — Vòng 7 (D): SCORM 2004 RTE shim (nhỏ, CHƯA NỐI VÀO main.tsx).
 *
 * Mục đích: khi app chạy trong một LMS SCORM thật (gói tạo bởi
 * scripts/package-scorm.mjs), LMS sẽ cung cấp đối tượng `window.API_1484_11`
 * (SCORM 2004 Run-Time Environment). Shim này bọc API đó để song song với
 * việc LMS ghi nhận, OpenLab 3D cũng ghi một bản vào xAPI outbox cục bộ:
 *
 *   API.Initialize("")              → statement xAPI `initialized`
 *   API.SetValue("cmi.score.scaled", v) → ghi điểm scaled (0..1) vào outbox
 *   API.Terminate("")               → statement xAPI `completed` (kèm điểm
 *                                     scaled cuối cùng nếu đã SetValue)
 *
 * RANH GIỚI — người tích hợp nối sau (KHÔNG tự nối ở vòng này):
 * - File này KHÔNG được import từ main.tsx / App.tsx. Người tích hợp sẽ gọi
 *   `installScormRteShim()` ở điểm khởi động app (sau khi DOM sẵn sàng) và
 *   chỉ khi `detectScormRteApi()` tìm thấy `window.API_1484_11`.
 * - Shim CHỈ kích hoạt khi phát hiện `window.API_1484_11`. Không có API thì
 *   `installScormRteShim()` trả `{ installed: false }` và không làm gì cả.
 * - Mọi lời gọi khác (GetValue/SetValue khác, Commit, ...) được chuyển tiếp
 *   nguyên vẹn sang API gốc của LMS; shim không can thiệp dữ liệu LMS.
 * - Điểm chỉ ghi vào outbox khi đã có actor xAPI (giáo viên/học sinh đã nhập
 *   tên + email trong panel). Chưa có actor thì điểm chỉ giữ trong bộ nhớ
 *   phiên (`lastScoreScaled`) và KHÔNG bịa actor.
 */

import {
  scormXapiPackageEngine,
  type XApiActor,
} from './ScormXapiPackageEngine';
import {
  loadActor,
  loadOutbox,
  saveOutbox,
  enqueueLabEventForXapi,
  type XapiOutboxEntry,
  type XApiStatementWithExtensions,
} from './xapiEmitter';
import type { LabEventLog } from '../three-runtime/LabEnvironmentEngine';
import type { ExperimentWorkflowDefinition } from '../experiments/ExperimentWorkflows';

/** Giao diện tối thiểu của SCORM 2004 RTE API (window.API_1484_11). */
export interface ScormRteApi {
  Initialize(param: string): string;
  Terminate(param: string): string;
  GetValue(element: string): string;
  SetValue(element: string, value: string): string;
  Commit(param: string): string;
  GetLastError(): string;
  GetErrorString(errorCode: string): string;
  GetDiagnostic(errorCode: string): string;
}

export type ScormRteGlobal = typeof globalThis & {
  API_1484_11?: ScormRteApi;
};

const XAPI_ACTIVITY_BASE = 'http://openlab.edu.vn/activities';

/** Điểm scaled (0..1) cuối cùng nhận qua SetValue trong phiên này. */
let lastScoreScaled: number | null = null;

export function getLastScoreScaled(): number | null {
  return lastScoreScaled;
}

/** Tìm API SCORM 2004 RTE do LMS cung cấp (null khi chạy ngoài LMS). */
export function detectScormRteApi(): ScormRteApi | null {
  if (typeof window === 'undefined') return null;
  const api = (window as unknown as ScormRteGlobal).API_1484_11;
  return api && typeof api.Initialize === 'function' &&
    typeof api.Terminate === 'function' &&
    typeof api.SetValue === 'function'
    ? api
    : null;
}

function workflowLike(workflowId: string): ExperimentWorkflowDefinition {
  return {
    workflowId,
    titleVi: workflowId,
    descriptionVi: 'Phiên SCORM — OpenLab 3D',
  } as unknown as ExperimentWorkflowDefinition;
}

function pushStatementToOutbox(
  statement: XApiStatementWithExtensions,
): string | null {
  const outbox = loadOutbox();
  const entry: XapiOutboxEntry = {
    id: `scorm-rte-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    statement,
    status: 'queued',
    queuedAtUtc: new Date().toISOString(),
  };
  outbox.push(entry);
  saveOutbox(outbox);
  return entry.id;
}

/**
 * Ghi statement `completed` kèm điểm scaled vào outbox (dùng cho SetValue
 * cmi.score.scaled và Terminate). Trả null khi chưa có actor.
 */
export function scormScoreToOutbox(
  scoreScaled: number,
  workflowId = 'lab-session',
): string | null {
  const actor = loadActor();
  if (!actor) return null;
  const clamped = Math.max(0, Math.min(1, scoreScaled));
  // Vòng 9 (5): actor account (không email) vẫn phát được statement.
  const actorMbox = typeof actor.mbox === 'string' ? actor.mbox.trim() : '';
  const xapiActor: XApiActor = {
    name: actor.name.trim(),
    ...(actorMbox
      ? { mbox: actorMbox }
      : actor.account
        ? { account: { homePage: actor.account.homePage.trim(), name: actor.account.name.trim() } }
        : {}),
  };
  const statement = scormXapiPackageEngine.createXApiStatement(
    xapiActor,
    workflowLike(workflowId),
    null,
    Math.round(clamped * 100),
    true,
    0,
  ) as XApiStatementWithExtensions;
  statement.verb = {
    id: 'http://adlnet.gov/expapi/verbs/completed',
    display: { 'vi-VN': 'hoàn thành', 'en-US': 'completed' },
  };
  statement.object = {
    ...statement.object,
    id: `${XAPI_ACTIVITY_BASE}/${workflowId}`,
    definition: {
      ...statement.object.definition,
      name: { 'vi-VN': `Phiên SCORM — ${workflowId}` },
      description: { 'vi-VN': 'Điểm SCORM cmi.score.scaled ghi vào xAPI outbox.' },
    },
  };
  return pushStatementToOutbox(statement);
}

function sessionInitEvent(): LabEventLog {
  const now = new Date().toISOString();
  return {
    eventId: `scorm-rte-init-${Date.now()}`,
    eventType: 'SESSION_INIT',
    realTimestampUtc: now,
    localTimestamp: now,
    simulationElapsedSeconds: 0,
    summaryVi: 'Khởi tạo phiên SCORM (API_1484_11 Initialize).',
    payload: {},
  };
}

export interface ScormRteShimResult {
  installed: boolean;
  reasonVi: string;
}

/**
 * Bọc window.API_1484_11 (nếu có) bằng shim ghi xAPI outbox. Chỉ gọi ở điểm
 * khởi động app sau khi DOM sẵn sàng. Trả installed=false khi không có API.
 */
export function installScormRteShim(): ScormRteShimResult {
  const api = detectScormRteApi();
  if (!api) {
    return {
      installed: false,
      reasonVi: 'Không tìm thấy window.API_1484_11 — app đang chạy ngoài LMS SCORM.',
    };
  }
  const original = api;

  const wrapped: ScormRteApi = {
    Initialize(param: string): string {
      const result = original.Initialize(param);
      if (result === 'true') {
        // Ghi statement `initialized` vào outbox (qua emitter chuẩn).
        enqueueLabEventForXapi(sessionInitEvent(), []);
      }
      return result;
    },
    Terminate(param: string): string {
      // Ghi `completed` kèm điểm scaled cuối (nếu có) TRƯỚC khi đóng phiên.
      if (lastScoreScaled !== null) {
        scormScoreToOutbox(lastScoreScaled);
      }
      return original.Terminate(param);
    },
    GetValue(element: string): string {
      if (element === 'cmi.score.scaled' && lastScoreScaled !== null) {
        return String(lastScoreScaled);
      }
      return original.GetValue(element);
    },
    SetValue(element: string, value: string): string {
      const result = original.SetValue(element, value);
      if (result === 'true' && element === 'cmi.score.scaled') {
        const parsed = Number(value);
        if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 1) {
          lastScoreScaled = parsed;
          scormScoreToOutbox(parsed);
        }
      }
      return result;
    },
    Commit(param: string): string {
      return original.Commit(param);
    },
    GetLastError(): string {
      return original.GetLastError();
    },
    GetErrorString(errorCode: string): string {
      return original.GetErrorString(errorCode);
    },
    GetDiagnostic(errorCode: string): string {
      return original.GetDiagnostic(errorCode);
    },
  };

  (window as unknown as ScormRteGlobal).API_1484_11 = wrapped;
  return {
    installed: true,
    reasonVi: 'Đã bọc window.API_1484_11: Initialize → xAPI initialized, SetValue cmi.score.scaled → outbox, Terminate → completed.',
  };
}
