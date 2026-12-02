/**
 * Vòng 54 (UX dây nối) — luật tháo dây thuần (không chạm DOM/three.js).
 *
 * Cơ chế tháo dây ĐÃ CÓ trong LabViewport3D từ Vòng 13/14: bấm lại chốt đã
 * cắm thì tháo dây đó. Hai hàm dưới đây là đúng vị ngữ (predicate) mà
 * các nhánh tap trong LabViewport3D dùng — tách ra để kiểm định trực tiếp
 * bằng harness (không cần chạy pointer 3D), và để nhánh tap + helper
 * không lệch nhau (một nguồn thật duy nhất cho luật tháo).
 *
 * - removeWiresAtTerminal: nhánh chốt mạch (RES/RHE/DMM/khóa K …): tháo
 *   MỌI dây gắn vào đúng chốt đó (cả 2 chiều from/to), giữ nguyên dây khác.
 * - removeLampPolarityWire: nhánh đèn↔nguồn: tháo đúng dây cùng cực
 *   (pos/neg) giữa bóng đèn và PSU (cả 2 chiều), giữ nguyên dây cực còn lại.
 * - isPendingSourceTerminal: bấm lại đúng chốt nguồn lúc đang chờ nối
 *   thì hủy chế độ chờ nối (LabViewport3D ~:7885).
 */
import type { CircuitWire } from '../domain/types';

export function removeWiresAtTerminal(
  wires: CircuitWire[],
  instanceId: string,
  terminalId: string,
): CircuitWire[] {
  return wires.filter(
    (w) =>
      !(
        (w.from.instanceId === instanceId &&
          w.from.terminalId === terminalId) ||
        (w.to.instanceId === instanceId && w.to.terminalId === terminalId)
      ),
  );
}

export function removeLampPolarityWire(
  wires: CircuitWire[],
  polarity: 'pos' | 'neg',
  lampInstanceId: string,
  psuInstanceId: string,
): CircuitWire[] {
  return wires.filter(
    (w) =>
      !(
        (w.from.instanceId === psuInstanceId &&
          w.from.terminalId === polarity &&
          w.to.instanceId === lampInstanceId &&
          w.to.terminalId === polarity) ||
        (w.to.instanceId === psuInstanceId &&
          w.to.terminalId === polarity &&
          w.from.instanceId === lampInstanceId &&
          w.from.terminalId === polarity)
      ),
  );
}

export function isPendingSourceTerminal(
  pending: { sourceInstId: string; sourceTerminalId: string } | null,
  instanceId: string,
  terminalId: string,
): boolean {
  if (!pending) return false;
  return (
    pending.sourceInstId === instanceId &&
    pending.sourceTerminalId === terminalId
  );
}
