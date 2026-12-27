/**
 * Đợt 3A — nối dây từng mối: khi bước hiện tại là nối dây và guard đã
 * chỉ rõ đoạn thiếu đầu tiên (lampLoopMissingSegment qua reason/hint),
 * thẻ hướng dẫn chỉ hiện một mối tiếp theo thay vì cả chuỗi 5 mối.
 */
export function nextWireInstruction(
  instructionVi: string,
  reasonVi: string,
  hintVi?: string | null,
): string | null {
  if (!/nối dây/i.test(instructionVi)) return null;
  const fromReason = reasonVi.match(/Chưa mắc đủ dây:\s*(.+)$/)?.[1]?.trim();
  const fromHint = hintVi?.match(/Nối dây đoạn\s*(.+)$/)?.[1]?.trim();
  const segment = fromReason || fromHint;
  if (!segment || segment === 'thiếu thiết bị') return null;
  return `Nối một dây: ${segment}. Xong mối này thẻ sẽ chỉ mối tiếp theo.`;
}
