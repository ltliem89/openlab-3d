# Vòng 31 — Verdict lưới cho đường thả tay (A1, quyết định Hội đồng AI Phiên 01)

- **Ngày:** 2026-11-27.
- **Trạng thái:** Implemented + verified (local run copy only, NOT yet pushed).
- **Quyết định:** Hội đồng AI Phiên 01, biên bản `docs/implementation/hoi-dong/PHIEN_01/05-dieu-hanh-quyet-dinh.md` §3 — Vòng 31 = A1 (verdict lưới cho đường thả tay). Thiết kế: `docs/implementation/INTL_VONG31_AUDIT_DESIGN.md` §2 + §11.
- **Vấn đề (A1):** `startHandDrop` chưa hỏi verdict lưới — R10 coi GRD là vật cản nên cốc buông tay trượt sang bên thay vì lên lưới; WF-11 s1 không làm được bằng tay (chỉ làm được bằng chuột). Học sinh chỉ dùng tay không thể hoàn thành WF-11 dù làm đúng mọi thao tác.

> **Ảnh chụp trước refactor V32 (nhãn gắn ở V37):** "đường thả tay" trong doc
> này lúc V31 là `startHandDrop` ở `App.tsx` — sau refactor V32, đường rơi nay
> là `stepHandDrop` (`handSession.ts:879`); thứ tự verdict 5 tầng (ống đong >
> gắn lại > lưới > R10 > cũ) vẫn đúng. Nội dung lịch sử bên dưới giữ nguyên.

## 1. Phạm vi (1 mục duy nhất)

Thêm verdict lưới vào đường thả tay. Thứ tự đáp mới:

**verdict ống đong (Vòng 16) > verdict gắn lại (Vòng 30a) > verdict lưới (Vòng 31) > R10 (Vòng 29) > hành vi cũ.**

## 2. Cách làm (lựa chọn trong 2 phương án thiết kế đưa ra)

Thiết kế V31 §2 đưa 2 cách gọi `computeGauzeSnapTarget`: (a) App tự gọi trực tiếp, (b) hỏi viewport qua event đồng bộ như 2 verdict kia. **Chọn (a) — App gọi trực tiếp qua helper thuần mới `resolveHandGauzeDrop` (gauzeSnap.ts).** Lý do:

- `computeGauzeSnapTarget` đã nằm ngoài chunk lazy (App đã import `resolveHandDropLanding` từ cùng file `gauzeSnap.ts`) — không cần event xuyên chunk như verdict ống đong/gắn lại (2 verdict kia sống trong LabViewport3D, chunk lazy, nên mới cần event đồng bộ).
- Verdict là hàm thuần trên `scene.instances` + archetype — App đã có đủ dữ liệu trong tay, cùng mẫu `resolveHandDropLanding` của Vòng 29.
- Kiểm định được trực tiếp bằng tsx (không cần harness App-level).

## 3. File đã đổi

| File | Đổi |
|---|---|
| `src/three-runtime/gauzeSnap.ts` | Thêm `resolveHandGauzeDrop` (pure, export) + type `HandGauzeDropTarget` — tìm lưới GRD đầu tiên còn trên bàn (visible, không trên kệ, archetype `wire-gauze`, cùng predicate với đường chuột `evaluateLabDockingTarget`), gọi `computeGauzeSnapTarget` với điểm đáp dự đoán. Không sửa `computeGauzeSnapTarget` / `findFreeBenchLanding` / `collectBenchObstacles` / `invalidateGauzeAttachments`. |
| `src/App.tsx` | Import `resolveHandGauzeDrop` + `GAUZE_SURFACE_Y_M`. `startHandDrop`: (1) verdict lưới sau verdict gắn lại, trước R10 — điểm đáp dự đoán = điểm buông + `releaseDrift` (tính 1 lần, dùng chung cho cả verdict lưới và R10); (2) R10 chỉ chạy khi `!handVerdict && !handRedock && !handGauze`; (3) cao độ đáp chung `dockY = handGauze ? GAUZE_SURFACE_Y_M : redockDockY` (0,093 m khi có verdict lưới — cùng mẫu `redockDockY` Vòng 30a); (4) tâm rơi `dockCentreX/Z` thêm mắt xích `handGauze?.pos`; (5) nhánh `landed` mới `else if (handGauze)` → `handlePhysicalDockInteraction` slot `'on-gauze'` tại `[pos, 0,093, pos]`. Comment thứ tự ưu tiên sửa đủ 5 tầng (V31 §1.2 ghi comment cũ sai 3 thay vì 4 tầng — sửa luôn tại chỗ vì đang chạm đúng dòng đó). |
| `scripts/verify-vong31-hand-gauze-drop.ts` | **Mới** — 54 checks (§0–§5). |
| `scripts/verify-vong16-hand-cylinder-drop.ts` | 1 check chuỗi tĩnh cập nhật (không phải hồi quy hành vi): chuỗi `??` của `dockCentreX/Z` giờ có thêm mắt xích `handGauze?.pos` (Vòng 31) — cùng mẫu Vòng 30a đã cập nhật script này. |

## 4. Hành vi

- Thả tay cốc/bình/đĩa sứ/ống đong trong XZ < 0,05 m của tâm lưới (lưới visible, không trên kệ) → vật rơi tới mặt lưới y = 0,093 m rồi dock `'on-gauze'` như chuột. Vị trí logic commit ngay (guard đọc đúng ngay); cơ chế follow Vòng 23/25 áp dụng như cũ vì trạng thái `'on-gauze'` đã đúng (kéo lưới đi → vật rơi tìm chỗ trống; xóa lưới → fail s1g).
- Thả lệch ≥ 5 cm / không có lưới / lưới trên kệ / vật không snap (DST kit, bình tràn, nhiệt kế) → không verdict → R10 như cũ (GRD vẫn là vật cản khi không có verdict).
- Áp dụng cho cả 3 đường thả tay (`release` giữ quán tính, `place`, `tracking-lost` vận tốc 0) — cả 3 đều gọi `startHandDrop`, không cần sửa riêng.
- Buông thấp hơn mặt lưới (cốc đang dưới 0,093 m): `stepDrop` trả `landed` ngay ở khung đầu — cốc snap lên mặt lưới như chuột (Vòng 14), không rơi xuyên qua lưới.
- Guard WF-11 s1 **không sửa code** — chỉ đọc trạng thái đã dock: cốc dock tay lên lưới + nhiệt kế trong cốc + đèn dưới vòng → pass s1k.

### Giới hạn phạm vi (đính chính ở Vòng 33 — quyết định Phiên 03 §3 mục 4b)

V31 chỉ mở khóa bước s1 khi dụng cụ **đã ở trên bàn** và đèn **đã châm**.
Lấy dụng cụ từ kệ xuống bàn và châm lửa đèn cồn vẫn cần chuột (N-5 — xem
biên bản Phiên 02 §1.3.4 và Phiên 03 §5.8). Vòng 33 đóng N-5a: tay không cầm
vật trên kệ / vật ẩn nữa (không còn cầm nhầm rồi bị reconcile kéo về kệ);
châm lửa bằng tay (N-5b) vẫn chưa có và cần thiết kế riêng. Câu "WF-11 s1
làm được hoàn toàn bằng tay" (trong roadmap §5, không phải trong doc này —
biên bản Phiên 03 ghi nhầm vị trí câu) đã được sửa lại cho đúng phạm vi này
ở Vòng 33.

### Lưu ý về key fail khi thả lệch (đính chính cách diễn đạt trong brief)

Brief giao việc ghi "thả lệch XZ ≥ 0,05 m → không dock, fail s1i như chuột". Kiểm tra code thật cho thấy: cốc thả lệch ≥ 5 cm KHÔNG dock → R10 đáp xuống bàn y = 0 → guard fail **s1h** (đáy cốc y ∉ [0,085, 0,100]) — **giống hệt chuột** (chuột thả lệch cũng về bench fallback y = 0, cũng s1h). **s1i** là key của guard cho cốc ĐÃ ở cao độ lưới (y ∈ [0,085, 0,100]) nhưng lệch tâm ≥ 5 cm — trạng thái này không sinh ra từ một lần thả (tay hay chuột đều không đặt được cốc ở cao độ lưới mà lệch tâm), mà từ guard đọc vị trí hiện tại. Script kiểm cả hai: thả lệch → s1h (§2), và trạng thái ở cao độ lưới lệch tâm → s1i (mức guard, cùng assert với verify-vong13-heater).

## 5. Kết quả checkpoint (đã chạy, không phải ước tính)

- **Script mới: 54 PASSED, 0 FAILED** — §0 fixture/hằng số (8), §1 `resolveHandGauzeDrop` thuần (16), §2 guard WF-11 s1 (6), §3 thứ tự ưu tiên (8), §4 hồi quy Vòng 25/29 (3), §5 khóa tĩnh (13).
- **`npx tsc --noEmit`: exit 0.**
- **`npm run build`: exit 0** — main chunk `dist/assets/index-BCnZXmiY.js` **992.114 B** (trần 1.048.576 B, dư 56.462 B; +689 B so với GĐ5).
- **Toàn bộ battery: 67/67 script verify exit 0, 3.103 PASS, 0 FAIL, 3 SKIP** (3.049 + 54 Vòng 31; 3 SKIP là giới hạn KaTeX CSS tsx đã biết). Lưu ý về cách đếm: 3.103 theo phép cộng baseline đã lập qua các vòng (tổng cũ + suite mới); Hội đồng Phiên 01 (§6.4) đã ghi nhận Kỹ thuật đếm được 2.837 theo định dạng tổng kết chuẩn vì 19 script dùng định dạng tổng kết khác — con số tổng tuyệt đối vẫn là điểm parent cần chốt, nhưng battery sạch (0 FAIL, 67/67 exit 0) được xác nhận trực tiếp.
  - **Đính chính (V37):** tổng PASS tuyệt đối (3.103 ở đây, 3.049 ở doc audit thiết kế) **không trích dẫn nữa** theo quy tắc đếm chốt Phiên 02 — chỉ trích "67/67 script exit 0, 0 FAIL" + 54 check suite V31. Số 3.103/3.049 giữ nguyên ở trên với tư cách lịch sử, không dùng làm bằng chứng tổng.
- Suite liên quan giữ nguyên số: Vòng 25 lamp-drop 56, Vòng 14 gauze-snap 30, Vòng 23 follow 36, Vòng 13 heater 38, Vòng 29 hand-drop-landing 92, Vòng 30 hand-gd5 256, WF-09/WF-15 guards 71, Vòng 16 grading 69, Vòng 16 cylinder-drop 50 (sau khi cập nhật 1 check chuỗi tĩnh, xem §3).
- 1 lỗi ban đầu là lỗi check tĩnh của chính script mới (`computeGauzeSnapTarget` xuất hiện 1 lần trong comment của mình — đã sửa check thành đếm lời gọi `computeGauzeSnapTarget(` = 0); không phải lỗi code sản phẩm.

## 6. Không đổi

Guard WF-01–WF-15, solver khoa học, GUM, trọng lực, luật Vòng 25/29/30a, `computeGauzeSnapTarget`, `findFreeBenchLanding`. Không chạm `public/hand-tracking/`, scorm zip, `WF0708_NEW_BLOCK.ts.txt`; không git/push/merge; không làm các mục backlog khác (KT-01, WF-05, A2, A3 — vòng sau theo quyết định Phiên 01 §4).

## 7. Chỉ kiểm được bằng tay thật + camera thật sau merge

- Cảm giác đặt cốc lên lưới bằng tay (snap 5 cm có vừa tay không, cốc có "dính" đúng tâm lưới không).
- Vật đáp cạnh đèn + modal Socrates khi thả lệch (HEATER_NO_PROTECTION).
- `place` (nắm tay đặt nhẹ) lên lưới vs `release` (buông giữ quán tính) — cảm giác khác nhau ra sao.
- Buông cốc ở độ cao thấp hơn mặt lưới (snap nhảy lên 0,093 m) — có giật không.
- WF-11 trọn vẹn bằng tay (từ đặt lưới → đặt cốc → cắm nhiệt kế → đun) trên UI thật.
