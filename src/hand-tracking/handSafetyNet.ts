// ---------------------------------------------------------------------------
// 12/12/2026 — Lưới an toàn cuối chống vật lơ lửng (user báo 05:30: buông
// tay, khớp vàng → xanh = lệnh buông đã nhận, nhưng vật vẫn không rơi chạm
// bàn sau 3 lần sửa ngưỡng/pose). Module THUẦN: App quét độc lập mỗi
// 50 ms, KHÔNG qua panel/máy ý định/nhận diện cử chỉ — vật nào cao hơn mặt
// đỡ mà không được cầm chặt liên tục thì bị ép rơi thẳng đứng tại XZ hiện
// tại xuống mặt đỡ/khớp bên dưới. Đây là lưới cuối: dù lỗi nằm ở drop
// session, dock slot treo, reconcile kéo về kệ hay mesh render ở lại độ
// cao cũ, vật vẫn phải chạm mặt đỡ trong ≤ 500 ms từ lúc hết cầm chặt.
//
// 13/12/2026 — Sửa P0-1 + P0-2 audit 12/12:
//  P0-1: lưới cũ ép đáp cả vật đang rơi ĐÚNG (buông 0,35 m bị teleport khi
//        còn cao 5–10 cm; g sàn 2,0 đáp hộ khi còn ~31 cm). Nay phiên rơi
//        KHỎE được miễn: độ cao đang giảm qua các lần quét, hoặc tuổi phiên
//        còn trong thời gian rơi kỳ vọng từ độ cao buông + biên và chưa
//        kẹt. Chỉ ép đáp vật kẹt thật (không giảm độ cao ≥ 200 ms) hoặc
//        quá thời gian kỳ vọng + biên. Vật lơ lửng KHÔNG có drop session
//        vẫn bị ép đáp sau 200 ms quan sát như vòng 4 (không phá vòng 4).
//  P0-2: lưới cũ chạy vô điều kiện kể cả camera tay tắt — giết nâng vật
//        hợp lệ bằng PageUp/gizmo. Nay mặc định AN TOÀN: không truyền
//        trạng thái camera thì KHÔNG quét. App phải truyền camera đang
//        bật, hoặc mốc vừa tắt (chỉ quét trong cửa sổ dọn dẹp ngắn sau
//        tắt), id đang kéo chuột và tập id đang nâng bằng phím/gizmo
//        (miễn trừ). Miễn trừ phím/gizmo KHÔNG thắng vật đang cầm tay mà
//        hết cầm chặt — lưới vòng 4 vẫn ép đáp vật đó sau 500 ms.
//  Vá lỗ P0-2 (kiểm định độc lập 13/12): App từng truyền exempt = vật
//        đang chọn vô điều kiện, mà grab tay phát select-instance và
//        buông không deselect — vật vừa buông luôn là vật đang chọn nên
//        exempt thắng cả drop đóng băng, vật treo vĩnh viễn. App nay chỉ
//        exempt vật đang nâng chủ động PageUp/gizmo; lớp đai ở đây:
//        exempt KHÔNG thắng drop-stuck/drop-overdue (có drop session
//        kẹt/quá hạn vẫn bị ép dù exempt), vẫn thắng floating thường
//        (PageUp giữ vật, không drop session) và vẫn thua held-loose.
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
 * P0-2: sau khi tắt camera tay, lưới còn quét trong cửa sổ này để dọn vật
 * lơ lửng của phiên tay vừa kết thúc (panel unmount phát tracking-lost →
 * drop rơi nốt / vật treo bị ép đáp), rồi dừng hẳn — nâng vật bằng
 * phím/gizmo/chuột sau đó không bị lưới đụng. 3 s = trần một vòng rơi
 * (HAND_DROP_MAX_MS trong handMath.ts).
 */
export const HAND_SAFETY_CAMERA_OFF_GRACE_MS = 3000;
/**
 * P0-1: biên cộng thêm vào thời gian rơi kỳ vọng trước khi coi phiên rơi
 * là quá hạn (jank khung hình, commit vị trí trễ, vy đầu bị kẹp…). Rơi
 * thật từ 0,35 m: ~267 ms ở g = 9,80665, ~592 ms ở g sàn 2,0 — biên
 * 350 ms vẫn bắt được phiên kẹt/quá hạn trong ~1 s mà không teleport
 * phiên khỏe; phiên kẹt cứng bị bắt sớm hơn bởi HAND_SAFETY_STUCK_MS.
 */
export const HAND_SAFETY_DROP_MARGIN_MS = 350;
/**
 * P0-1: phiên rơi không giảm độ cao liên tục đủ lâu này (tính từ lần giảm
 * gần nhất, hoặc từ lúc tạo phiên nếu chưa giảm lần nào) là kẹt thật →
 * ép đáp, kể cả khi tuổi phiên chưa quá thời gian kỳ vọng + biên.
 */
export const HAND_SAFETY_STUCK_MS = 200;
/**
 * P0-1: độ cao giảm hơn ngưỡng này giữa 2 lần quét mới tính là đang rơi
 * thật. Rơi tự do 50 ms đầu đã giảm ~12 mm (g Trái Đất) / ~2,5 mm
 * (g sàn 2,0) nên 0,5 mm không bỏ sót rơi thật mà loại nhiễu commit.
 */
export const HAND_SAFETY_DESCENT_EPS_M = 0.0005;
/**
 * P0-1: trần miễn trừ theo độ cao đang giảm liên tục. Rơi thật dài nhất
 * từ độ cao tay tối đa 0,35 m ở g sàn 2,0 là ~592 ms; vật chìm chậm bất
 * thường (giảm đều nhưng không bao giờ đáp) quá trần này vẫn bị ép đáp.
 */
export const HAND_SAFETY_MAX_DESCENT_EXEMPT_MS = 1500;
/**
 * Sàn trọng lực rơi buông tay — đồng bộ HAND_DROP_MIN_GRAVITY_MPS2 trong
 * handMath.ts (không import handMath để module này thuần, không kéo
 * environmentStore). g truyền vào thấp hơn sàn thì kỳ vọng tính theo sàn,
 * đúng tốc độ stepHandDrop thật sự rơi.
 */
export const HAND_SAFETY_DROP_MIN_GRAVITY_MPS2 = 2.0;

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

/**
 * P0-1: thời gian rơi kỳ vọng (ms) từ độ cao buông xuống mặt đỡ đích,
 * rơi tự do từ nghỉ với g hiệu dụng (sàn 2,0 như stepHandDrop). Độ cao
 * buông ≤ mặt đỡ → 0. Thuần.
 */
export function expectedHandDropFallMs(
  releaseHeightM: number,
  dockYM: number,
  gravityMps2?: number,
): number {
  const h = releaseHeightM - dockYM;
  if (!Number.isFinite(h) || h <= 0) return 0;
  const g =
    gravityMps2 !== undefined && Number.isFinite(gravityMps2)
      ? Math.max(gravityMps2, HAND_SAFETY_DROP_MIN_GRAVITY_MPS2)
      : HAND_SAFETY_DROP_MIN_GRAVITY_MPS2;
  return Math.sqrt((2 * h) / g) * 1000;
}

/**
 * P0-2: lưới có được quét ở mốc này không. Chỉ quét khi camera tay đang
 * bật, hoặc vừa tắt trong HAND_SAFETY_CAMERA_OFF_GRACE_MS. Không truyền
 * trạng thái camera (cả hai đều undefined/null) → KHÔNG quét (mặc định
 * an toàn: caller quên nối cổng camera thì lưới im lặng, không giết nâng
 * vật hợp lệ ngoài đường tay). Thuần.
 */
export function isHandSafetySweepEnabled(args: {
  nowMs: number;
  handCameraActive?: boolean;
  handCameraOffAtMs?: number | null;
}): boolean {
  if (args.handCameraActive === true) return true;
  const offAt = args.handCameraOffAtMs;
  return (
    offAt !== null &&
    offAt !== undefined &&
    Number.isFinite(offAt) &&
    args.nowMs >= offAt &&
    args.nowMs - offAt <= HAND_SAFETY_CAMERA_OFF_GRACE_MS
  );
}

/** P0-1: thông tin phiên rơi App truyền cho lưới (từ handSession drops). */
export interface HandSafetyDropInfo {
  instanceId: string;
  /** Mốc tạo phiên rơi (HandSessionDrop.createdMs). Thiếu → chỉ xét độ cao giảm. */
  createdMs?: number;
  /** Độ cao lúc buông (HandSessionDrop.releaseHeightM, m trên mặt bàn). */
  releaseHeightM: number;
  /** Cao độ mặt đỡ đích của phiên (HandSessionDrop.dockY, m). */
  dockYM: number;
  /** Độ cao hiện tại trong phiên (HandSessionDrop.y) — ưu tiên hơn y logic khi xét đang giảm. */
  yM?: number;
  /** g môi trường hiện tại; thiếu → tính kỳ vọng theo g sàn (dài nhất, an toàn nhất). */
  gravityMps2?: number;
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
  /** Vì sao ép đáp — cho chẩn đoán (App hiện trong lastSafety). */
  reason: 'floating' | 'held-loose' | 'drop-stuck' | 'drop-overdue';
}

interface FloatingTrack {
  /** Mốc đầu tiên quan sát vật treo liên tục (đồng hồ ngưỡng ép đáp). */
  sinceMs: number;
  /** Mốc đầu tiên thấy vật trong đợt treo này (gốc tính kẹt khi không có drop). */
  firstSeenMs: number;
  /** Độ cao hiệu dụng lần quét trước (y phiên rơi nếu có, else y logic). */
  lastYM: number;
  /** Lần quét gần nhất độ cao giảm thật; null nếu chưa giảm lần nào. */
  lastDescentMs: number | null;
  /** Mốc bắt đầu đợt giảm liên tục hiện tại; null nếu lần quét trước không giảm. */
  descentStartMs: number | null;
  /** Đã ép đáp 1 lần trong đợt treo này — sau đó không miễn theo tuổi phiên nữa. */
  forcedOnce: boolean;
}

/**
 * Quét vật treo: gọi mỗi ~50 ms với instances tươi nhất. Trả về danh sách
 * vật phải ép rơi NGAY ở lần quét này. Vật đang cầm CHẶT (tightGripFresh)
 * được miễn và đồng hồ treo của nó reset — chỉ khi tay hết chụm/nắm chặt
 * liên tục đủ ngưỡng mới ép rơi, nên cầm chắc di chuyển không rơi nhầm.
 *
 * P0-1: vật KHÔNG ai cầm mà đang rơi khỏe được miễn — độ cao giảm thật
 * qua các lần quét (tự suy từ y logic, kể cả khi App chưa truyền
 * dropSessions), hoặc có drop session tuổi còn trong thời gian rơi kỳ
 * vọng + biên và chưa kẹt. Vật đang cầm (held) KHÔNG được miễn theo độ
 * cao giảm: tay cầm lỏng hạ vật chậm vẫn phải đáp sau 500 ms như vòng 4.
 *
 * P0-2: chỉ quét khi camera tay bật hoặc vừa tắt trong cửa sổ dọn dẹp;
 * mặc định (không truyền trạng thái camera) là không quét. Vật kéo chuột
 * được miễn và reset đồng hồ. Vật trong exemptInstanceIds (đang nâng chủ
 * động bằng phím PageUp / gizmo elevate-y — App truyền từ
 * liftedByKeyboardOrGizmoRef, KHÔNG phải vật đang chọn nói chung) được
 * miễn floating thường; miễn trừ này không áp cho vật đang cầm tay hết
 * cầm chặt, và không thắng drop-stuck/drop-overdue: vật exempt mà có
 * drop session kẹt/quá hạn vẫn bị ép đáp (đai an toàn vá lỗ exempt =
 * vật vừa buông), còn drop session rơi khỏe thì vẫn được miễn như P0-1.
 */
export class FloatingObjectSweep {
  private track = new Map<string, FloatingTrack>();

  update(args: {
    instances: SceneInstance[];
    nowMs: number;
    /** instanceId App đang ghi nhận cầm (grab), null nếu không. */
    heldInstanceId: string | null;
    /** Tay còn chụm/nắm chặt tươi (panel báo) — chỉ miễn vật đang cầm. */
    tightGripFresh: boolean;
    /** Vật đang kéo bằng chuột — miễn quét (chuột giữ vật trên không hợp lệ). */
    mouseDragInstanceId?: string | null;
    /** P0-2: camera tay đang bật. Không truyền → lưới không quét. */
    handCameraActive?: boolean;
    /** P0-2: mốc camera tay vừa tắt — còn quét trong cửa sổ dọn dẹp sau mốc này. */
    handCameraOffAtMs?: number | null;
    /**
     * P0-2: id đang nâng chủ động ngoài đường tay (phím PageUp/gizmo
     * elevate-y) — miễn floating thường, không thắng held-loose và
     * drop-stuck/drop-overdue.
     */
    exemptInstanceIds?: Iterable<string> | null;
    /** P0-1: phiên rơi đang chạy (mảng hoặc record theo instanceId). */
    dropSessions?:
      | Iterable<HandSafetyDropInfo>
      | Record<string, HandSafetyDropInfo>
      | null;
  }): HandSafetyCandidate[] {
    const { instances, nowMs, heldInstanceId, tightGripFresh } = args;
    if (
      !isHandSafetySweepEnabled({
        nowMs,
        handCameraActive: args.handCameraActive,
        handCameraOffAtMs: args.handCameraOffAtMs,
      })
    ) {
      // Camera tắt quá cửa sổ dọn dẹp: dừng quét và xóa đồng hồ — bật lại
      // camera thì quan sát lại từ đầu, không ép đáp tức thì theo đồng hồ cũ.
      this.track.clear();
      return [];
    }
    const exempt = new Set(args.exemptInstanceIds ?? []);
    const drops = new Map<string, HandSafetyDropInfo>();
    if (args.dropSessions) {
      const list =
        Symbol.iterator in Object(args.dropSessions)
          ? (args.dropSessions as Iterable<HandSafetyDropInfo>)
          : Object.values(args.dropSessions as Record<string, HandSafetyDropInfo>);
      for (const d of list) {
        if (d && typeof d.instanceId === 'string') drops.set(d.instanceId, d);
      }
    }
    const seen = new Set<string>();
    const out: HandSafetyCandidate[] = [];
    for (const inst of instances) {
      if (!inst.visible) continue;
      const supportYM = handSafetySupportYM(inst);
      if (supportYM === null) {
        this.track.delete(inst.instanceId);
        continue;
      }
      const yM = inst.transform.positionM[1];
      if (!Number.isFinite(yM) || yM <= supportYM + HAND_SAFETY_EPS_M) {
        this.track.delete(inst.instanceId);
        continue;
      }
      seen.add(inst.instanceId);
      const held = inst.instanceId === heldInstanceId;
      if (held && tightGripFresh) {
        this.track.delete(inst.instanceId);
        continue;
      }
      if (args.mouseDragInstanceId && inst.instanceId === args.mouseDragInstanceId) {
        this.track.delete(inst.instanceId);
        continue;
      }
      // Miễn trừ nâng phím/gizmo không thắng vật đang cầm tay hết cầm
      // chặt, và không thắng drop session kẹt/quá hạn (vá lỗ P0-2: vật
      // vừa buông từng luôn là vật exempt). Exempt chỉ thắng floating
      // thường — không có drop session thì miễn + reset đồng hồ ngay;
      // có drop session thì đi tiếp xuống xét kẹt/quá hạn/rơi khỏe.
      const isExempt = !held && exempt.has(inst.instanceId);
      const drop = drops.get(inst.instanceId);
      if (isExempt && !drop) {
        this.track.delete(inst.instanceId);
        continue;
      }
      // Độ cao hiệu dụng để xét đang giảm: y trong phiên rơi tươi hơn y
      // logic (commit vị trí có thể trễ 1 nhịp render).
      const effYM =
        drop && drop.yM !== undefined && Number.isFinite(drop.yM) ? drop.yM : yM;
      let tr = this.track.get(inst.instanceId);
      if (!tr) {
        tr = {
          sinceMs: nowMs,
          firstSeenMs: nowMs,
          lastYM: effYM,
          lastDescentMs: null,
          descentStartMs: null,
          forcedOnce: false,
        };
        this.track.set(inst.instanceId, tr);
        continue;
      }
      const descending = effYM < tr.lastYM - HAND_SAFETY_DESCENT_EPS_M;
      if (descending) {
        if (tr.descentStartMs === null) tr.descentStartMs = nowMs;
        tr.lastDescentMs = nowMs;
      } else {
        tr.descentStartMs = null;
      }
      tr.lastYM = effYM;

      // P0-1: phiên rơi khỏe được miễn (chỉ vật không ai cầm).
      let healthy = false;
      let dropStuck = false;
      let dropOverdue = false;
      if (!held) {
        const descentHealthy =
          descending &&
          tr.descentStartMs !== null &&
          nowMs - tr.descentStartMs <= HAND_SAFETY_MAX_DESCENT_EXEMPT_MS;
        if (descentHealthy) healthy = true;
        if (drop) {
          const createdMs =
            drop.createdMs !== undefined && Number.isFinite(drop.createdMs)
              ? drop.createdMs
              : null;
          // Kẹt = không giảm độ cao liên tục ≥ ngưỡng, tính từ mốc tiến
          // triển gần nhất: lần giảm cuối, lúc tạo phiên, hoặc lần đầu
          // thấy treo — mốc nào muộn nhất (cầm lỏng rồi mới buông thì
          // đồng hồ kẹt chạy từ lúc buông, không từ lúc cầm).
          const lastProgressMs = Math.max(
            tr.firstSeenMs,
            createdMs ?? Number.NEGATIVE_INFINITY,
            tr.lastDescentMs ?? Number.NEGATIVE_INFINITY,
          );
          dropStuck = nowMs - lastProgressMs >= HAND_SAFETY_STUCK_MS;
          if (createdMs !== null && nowMs >= createdMs && !tr.forcedOnce) {
            const expectedMs = expectedHandDropFallMs(
              drop.releaseHeightM,
              drop.dockYM,
              drop.gravityMps2,
            );
            dropOverdue = nowMs - createdMs > expectedMs + HAND_SAFETY_DROP_MARGIN_MS;
            if (!dropOverdue && !dropStuck) healthy = true;
          } else if (createdMs !== null && nowMs >= createdMs) {
            const expectedMs = expectedHandDropFallMs(
              drop.releaseHeightM,
              drop.dockYM,
              drop.gravityMps2,
            );
            dropOverdue = nowMs - createdMs > expectedMs + HAND_SAFETY_DROP_MARGIN_MS;
          }
        }
      }
      if (healthy) continue;

      const floatingMs = nowMs - tr.sinceMs;
      const limit = held ? HAND_SAFETY_HELD_MS : HAND_SAFETY_FLOATING_MS;
      // Vá lỗ P0-2: vật exempt (không cầm tay) chỉ bị ép khi drop session
      // kẹt/quá hạn thật — floating thường vẫn được miễn, drop rơi khỏe
      // đã được miễn ở nhánh healthy phía trên nên không teleport.
      if (
        floatingMs >= limit &&
        (!isExempt || dropStuck || dropOverdue)
      ) {
        out.push({
          instanceId: inst.instanceId,
          yM,
          supportYM,
          held,
          floatingMs,
          reason: held
            ? 'held-loose'
            : dropStuck
              ? 'drop-stuck'
              : dropOverdue
                ? 'drop-overdue'
                : 'floating',
        });
        // Reset đồng hồ: nếu lần ép rơi này vẫn không đáp (lỗi sâu hơn),
        // lưới ép lại sau một ngưỡng nữa thay vì spam mỗi 50 ms. Vật bắt
        // đầu rơi thật sau khi ép (độ cao giảm) vẫn được miễn như thường;
        // chỉ miễn theo tuổi phiên là tắt (forcedOnce).
        tr.sinceMs = nowMs;
        tr.firstSeenMs = nowMs;
        tr.forcedOnce = true;
      }
    }
    for (const id of [...this.track.keys()]) {
      if (!seen.has(id)) this.track.delete(id);
    }
    return out;
  }

  /** Vật đang treo đã quan sát được (cho lớp chẩn đoán), chưa tới ngưỡng. */
  pendingCount(): number {
    return this.track.size;
  }

  reset(): void {
    this.track.clear();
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
