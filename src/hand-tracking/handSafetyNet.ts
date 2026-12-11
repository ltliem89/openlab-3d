// ---------------------------------------------------------------------------
// 12/12/2026 — Lưới an toàn cuối chống vật lơ lửng (user báo 05:30: buông
// tay, khớp vàng → xanh = lệnh buông đã nhận, nhưng vật vẫn không rơi chạm
// bàn sau 3 lần sửa ngưỡng/pose). Module THUẦN: App quét độc lập mỗi
// 50 ms, KHÔNG qua panel/máy ý định/nhận diện cử chỉ — vật nào cao hơn mặt
// đỡ mà không được cầm chặt liên tục thì bị ép rơi thẳng đứng tại XZ hiện
// tại xuống mặt đỡ/khớp bên dưới. Đây là lưới cuối: dù lỗi nằm ở drop
// session, dock slot treo, reconcile kéo về kệ hay mesh render ở lại độ
// cao cũ, vật vẫn phải chạm mặt đỡ trong ≤ 500 ms từ lúc hết cầm chặt.
// ---------------------------------------------------------------------------

import type { SceneInstance } from '../domain/types';
import { SHELF_TIER2_Y_M, SHELF_Y_M } from '../three-runtime/benchMath';

/** Vật đang cầm nhưng tay hết chụm/nắm chặt → tối đa 500 ms phải đáp. */
export const HAND_SAFETY_HELD_MS = 500;
/** Vật đã buông (không ai cầm) mà còn treo → ép rơi sau 200 ms quan sát. */
export const HAND_SAFETY_FLOATING_MS = 200;
/** Cao hơn mặt đỡ quá 4 mm mới tính là treo (tránh nhiễu đáp/bounce). */
export const HAND_SAFETY_EPS_M = 0.004;
/** Tín hiệu cầm chặt còn tươi trong 150 ms thì vật được miễn quét. */
export const HAND_SAFETY_TIGHT_GRIP_FRESH_MS = 150;

/**
 * Cao độ mặt đỡ của một instance, hoặc null khi vật đang được đỡ hợp lệ
 * bởi vật cha (dock thật: đĩa cân, miệng bình, móc lực kế, lưới, kẹp,
 * khấc cổng quang, ray quang học…) — lưới không đụng vật dock thật.
 * Slot dock mà KHÔNG có cha (attachedToInstanceId rỗng) là trạng thái
 * treo/dock ma → mặt đỡ là mặt bàn, lưới kéo xuống và App xóa slot.
 */
export function handSafetySupportYM(inst: SceneInstance): number | null {
  const slot = inst.instanceState.attachmentSlot ?? 'bench';
  if (slot === 'shelf') {
    return inst.instanceState.shelfTier === 2 ? SHELF_TIER2_Y_M : SHELF_Y_M;
  }
  if (inst.instanceState.attachedToInstanceId) return null;
  return 0;
}

export interface HandSafetyCandidate {
  instanceId: string;
  /** Độ cao hiện tại trên mặt bàn (m). */
  yM: number;
  /** Cao độ mặt đỡ đích (m). */
  supportYM: number;
  /** Đang là vật App ghi nhận cầm (grab) hay vật treo tự do. */
  held: boolean;
  /** Đã treo liên tục bao lâu (ms) tính tới lần quét này. */
  floatingMs: number;
}

/**
 * Quét vật treo: gọi mỗi ~50 ms với instances tươi nhất. Trả về danh sách
 * vật phải ép rơi NGAY ở lần quét này. Vật đang cầm CHẶT (tightGripFresh)
 * được miễn và đồng hồ treo của nó reset — chỉ khi tay hết chụm/nắm chặt
 * liên tục đủ ngưỡng mới ép rơi, nên cầm chắc di chuyển không rơi nhầm.
 * Vật có drop session đang chạy vẫn bị quét: drop kẹt/đáp sai độ cao cũng
 * bị ép đáp (App fast-forward drop về dockY của nó).
 */
export class FloatingObjectSweep {
  private sinceMs = new Map<string, number>();

  update(args: {
    instances: SceneInstance[];
    nowMs: number;
    /** instanceId App đang ghi nhận cầm (grab), null nếu không. */
    heldInstanceId: string | null;
    /** Tay còn chụm/nắm chặt tươi (panel báo) — chỉ miễn vật đang cầm. */
    tightGripFresh: boolean;
    /** Vật đang kéo bằng chuột — miễn quét (chuột giữ vật trên không hợp lệ). */
    mouseDragInstanceId?: string | null;
  }): HandSafetyCandidate[] {
    const { instances, nowMs, heldInstanceId, tightGripFresh } = args;
    const seen = new Set<string>();
    const out: HandSafetyCandidate[] = [];
    for (const inst of instances) {
      if (!inst.visible) continue;
      const supportYM = handSafetySupportYM(inst);
      if (supportYM === null) {
        this.sinceMs.delete(inst.instanceId);
        continue;
      }
      const yM = inst.transform.positionM[1];
      if (!Number.isFinite(yM) || yM <= supportYM + HAND_SAFETY_EPS_M) {
        this.sinceMs.delete(inst.instanceId);
        continue;
      }
      seen.add(inst.instanceId);
      const held = inst.instanceId === heldInstanceId;
      if (held && tightGripFresh) {
        this.sinceMs.delete(inst.instanceId);
        continue;
      }
      if (args.mouseDragInstanceId && inst.instanceId === args.mouseDragInstanceId) {
        this.sinceMs.delete(inst.instanceId);
        continue;
      }
      const since = this.sinceMs.get(inst.instanceId);
      if (since === undefined) {
        this.sinceMs.set(inst.instanceId, nowMs);
        continue;
      }
      const floatingMs = nowMs - since;
      const limit = held ? HAND_SAFETY_HELD_MS : HAND_SAFETY_FLOATING_MS;
      if (floatingMs >= limit) {
        out.push({ instanceId: inst.instanceId, yM, supportYM, held, floatingMs });
        // Reset đồng hồ: nếu lần ép rơi này vẫn không đáp (lỗi sâu hơn),
        // lưới ép lại sau một ngưỡng nữa thay vì spam mỗi 50 ms.
        this.sinceMs.set(inst.instanceId, nowMs);
      }
    }
    for (const id of [...this.sinceMs.keys()]) {
      if (!seen.has(id)) this.sinceMs.delete(id);
    }
    return out;
  }

  /** Vật đang treo đã quan sát được (cho lớp chẩn đoán), chưa tới ngưỡng. */
  pendingCount(): number {
    return this.sinceMs.size;
  }

  reset(): void {
    this.sinceMs.clear();
  }
}

/** Một dòng chẩn đoán buông vật — panel hiện trên khung camera. */
export interface HandDiagSnapshot {
  /** Panel: đang cầm (holding) + đường cầm + tay dẫn. */
  holding: boolean;
  grabMode: string;
  guideSlot: string | null;
  poseA: string;
  poseB: string;
  ratioA: number;
  ratioB: number;
  tightGrip: boolean;
  /** Sự kiện buông gần nhất panel đã phát (release/place/tracking-lost/failsafe). */
  lastRelease: string;
  /** App: instanceId đang cầm theo App (grab), null nếu không. */
  appHeldId: string | null;
  /** App: drop session đang chạy — id, độ cao hiện tại, mặt đỡ đích. */
  drops: Array<{ instanceId: string; yM: number; dockYM: number; landingYM: number }>;
  /** App: vật cao nhất đang treo tự do + mặt đỡ của nó (null nếu không). */
  floating: { instanceId: string; yM: number; supportYM: number } | null;
  /** Lần lưới an toàn ép rơi gần nhất. */
  lastSafety: string;
}

export function formatHandDiag(d: HandDiagSnapshot): string {
  const r = (v: number) => (Number.isFinite(v) ? v.toFixed(2) : '--');
  const m = (v: number) => `${Math.round(v * 1000)}mm`;
  const drops =
    d.drops.length > 0
      ? d.drops.map((x) => `${x.instanceId} y=${m(x.yM)}→đỡ ${m(x.dockYM)}`).join(' | ')
      : 'không';
  const floating = d.floating
    ? `${d.floating.instanceId} y=${m(d.floating.yM)} đỡ=${m(d.floating.supportYM)}`
    : 'không';
  return [
    `CHẨN ĐOÁN BUÔNG VẬT (tắt trong Cài đặt)`,
    `cầm(panel)=${d.holding ? 'CÓ' : 'không'} đường=${d.grabMode} tay=${d.guideSlot ?? '-'} cầm(App)=${d.appHeldId ?? '-'}`,
    `pose A=${d.poseA} B=${d.poseB} ratio A=${r(d.ratioA)} B=${r(d.ratioB)} chặt=${d.tightGrip ? 'CÓ' : 'không'}`,
    `buông gần nhất: ${d.lastRelease}`,
    `đang rơi: ${drops}`,
    `treo tự do: ${floating}`,
    `lưới an toàn: ${d.lastSafety}`,
  ].join('\n');
}
