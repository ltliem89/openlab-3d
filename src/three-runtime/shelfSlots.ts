/**
 * Vòng 73 (D-1) — Đóng băng slot kệ: lưới cố định 8 ô hàng 1 (+ tầng 2
 * kho tràn mở khi hàng 1 đủ 8/8) và trường `shelfSlotX`/`shelfTier` lưu
 * theo vật — một nguồn sự thật duy nhất thay công thức căn-giữa-theo-count
 * (công thức cũ làm mọi vật cũ dời chỗ khi thêm/bớt 1 vật).
 *
 * Module thuần (không React/App) để test trực tiếp bằng tsx. Ba nơi tiêu
 * thụ đọc kết quả từ đây: reconcile + nạp gợi ý (App.tsx), chuột đặt kệ
 * (LabViewport3D qua `nearestFreeShelfSlot`); `displayPos` (handSession)
 * chỉ đọc trường đã gán, không import module này.
 *
 * Luật gán (gói V73 §1.1):
 * - Lượt 1 tôn trọng claim: vật có `shelfSlotX` thuộc lưới + `shelfTier`
 *   (vắng mặt = 1) giữ ô nếu ô chưa bị vật trước (theo thứ tự đầu vào)
 *   claim. Claim trùng/ngoài lưới → vật xuống lượt 2.
 * - Lượt 2 gán tươi: ô trống gần `positionM[0]` nhất trên tầng 1 (hòa
 *   khoảng cách → ô trái hơn); tầng 1 đầy 8/8 mới xét tầng 2; cả 2 tầng
 *   đầy → vắng mặt trong Map (caller giữ nguyên transform vật đó).
 * - Vật rời kệ: ô thành trống, vật khác không dời.
 */
import type { SceneInstance } from '../domain/types';

/** Lưới slot hàng 1: 8 ô, bước 0,16 m, |x| ≤ 0,62 khớp mốc kẹp chuột. */
export const SHELF_GRID_XS = [-0.56, -0.4, -0.24, -0.08, 0.08, 0.24, 0.4, 0.56] as const;

export interface ShelfAssignment {
  slotX: number;
  tier: 1 | 2;
}

/** Khóa ô trong Set occupied: `${tier}:${slotX}`. */
export function shelfSlotKey(tier: 1 | 2, slotX: number): string {
  return `${tier}:${slotX}`;
}

function isGridX(x: unknown): x is number {
  return typeof x === 'number' && SHELF_GRID_XS.some((g) => Math.abs(g - x) < 1e-9);
}

function claimOf(inst: SceneInstance): ShelfAssignment | null {
  const x = inst.instanceState.shelfSlotX;
  if (!isGridX(x)) return null;
  const tier = inst.instanceState.shelfTier === 2 ? 2 : 1;
  return { slotX: x, tier };
}

/** Ô trống gần nearX nhất trên 1 tầng; hòa khoảng cách → ô trái hơn. */
function nearestFreeOnTier(occupied: Set<string>, tier: 1 | 2, nearX: number): number | null {
  let best: number | null = null;
  let bestDist = Infinity;
  for (const x of SHELF_GRID_XS) {
    if (occupied.has(shelfSlotKey(tier, x))) continue;
    const d = Math.abs(x - nearX);
    if (d < bestDist - 1e-9) {
      best = x;
      bestDist = d;
    }
  }
  return best;
}

/**
 * Ô trống gần nearX nhất cho chuột đặt kệ: tầng 1 trước, tầng 2 chỉ khi
 * hàng 1 đầy 8/8. null khi cả 2 tầng đầy (16/16).
 */
export function nearestFreeShelfSlot(occupied: Set<string>, nearX: number): ShelfAssignment | null {
  const t1 = nearestFreeOnTier(occupied, 1, nearX);
  if (t1 !== null) return { slotX: t1, tier: 1 };
  const t2 = nearestFreeOnTier(occupied, 2, nearX);
  if (t2 !== null) return { slotX: t2, tier: 2 };
  return null;
}

/**
 * Gán ô cho tập vật đang trên kệ (reconcile). Vật vắng mặt trong Map
 * (overflow > 16) → caller giữ nguyên transform vật đó.
 */
export function assignShelfSlots(shelfItems: SceneInstance[]): Map<string, ShelfAssignment> {
  const result = new Map<string, ShelfAssignment>();
  const occupied = new Set<string>();
  // Lượt 1: tôn trọng claim duy nhất theo thứ tự đầu vào.
  for (const inst of shelfItems) {
    const claim = claimOf(inst);
    if (!claim) continue;
    const key = shelfSlotKey(claim.tier, claim.slotX);
    if (occupied.has(key)) continue;
    occupied.add(key);
    result.set(inst.instanceId, claim);
  }
  // Lượt 2: gán tươi ô trống gần positionM[0] nhất.
  for (const inst of shelfItems) {
    if (result.has(inst.instanceId)) continue;
    const nearX = inst.transform.positionM[0];
    const slot = nearestFreeShelfSlot(occupied, nearX);
    if (!slot) continue;
    occupied.add(shelfSlotKey(slot.tier, slot.slotX));
    result.set(inst.instanceId, slot);
  }
  return result;
}

/**
 * Gán ô cho nạp đồ gợi ý: khớp theo assetId với vật đang trên kệ trong
 * prevInstances → kế thừa ô cũ (instanceId đổi không sao); assetId mới →
 * quét trái→phải (ô trống đầu tiên từ −0,56; tầng 1 đầy → tầng 2).
 * Asset vượt 16 → vắng mặt trong Map (caller bỏ qua + notify shelfFull).
 */
export function assignPopulatedShelfSlots(
  prevInstances: SceneInstance[],
  uniqueShelfIds: string[],
): Map<string, ShelfAssignment> {
  const result = new Map<string, ShelfAssignment>();
  const occupied = new Set<string>();
  const prevByAsset = new Map<string, SceneInstance>();
  for (const inst of prevInstances) {
    if (inst.instanceState.attachmentSlot === 'shelf' && !prevByAsset.has(inst.assetId)) {
      prevByAsset.set(inst.assetId, inst);
    }
  }
  // Kế thừa claim cũ theo assetId (claim duy nhất).
  for (const assetId of uniqueShelfIds) {
    const prev = prevByAsset.get(assetId);
    if (!prev) continue;
    const claim = claimOf(prev);
    if (!claim) continue;
    const key = shelfSlotKey(claim.tier, claim.slotX);
    if (occupied.has(key)) continue;
    occupied.add(key);
    result.set(assetId, claim);
  }
  // Asset mới: quét trái→phải, tầng 1 trước.
  for (const assetId of uniqueShelfIds) {
    if (result.has(assetId)) continue;
    let placed: ShelfAssignment | null = null;
    for (const tier of [1, 2] as const) {
      for (const x of SHELF_GRID_XS) {
        if (!occupied.has(shelfSlotKey(tier, x))) {
          placed = { slotX: x, tier };
          break;
        }
      }
      if (placed) break;
    }
    if (!placed) continue;
    occupied.add(shelfSlotKey(placed.tier, placed.slotX));
    result.set(assetId, placed);
  }
  return result;
}
