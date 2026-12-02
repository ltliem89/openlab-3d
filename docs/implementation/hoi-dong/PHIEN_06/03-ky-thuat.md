# BÁO CÁO ĐÁNH GIÁ — AI KỸ THUẬT, PHIÊN 06

**Ngày:** 2026-11-27
**Trạng thái hệ thống lúc đánh giá:** bản sao chạy thử `~/workspace/openlab-3d-v250-run` = v2.5.0 + Vòng 1–35 + Iron Man GĐ1–GĐ5 (sau Vòng 35).
**Kiểm định chạy lại thật trong phiên này (số liệu hiện trạng):** `npx tsc --noEmit` → exit 0; `npm run build` → exit 0, chunk chính `dist/assets/index-NpKZesY9.js` = **1.001.703 B** (trần 1.048.576 B, dư **46.873 B** = 4,47%; +3.933 B so với Vòng 34); toàn bộ battery `scripts/verify-*.ts` → **71/71 script exit 0, 0 FAIL** (chạy thật toàn bộ; grep toàn bộ log: không có dòng nào "N FAILED" với N > 0); script V35 **93 PASSED, 0 FAILED**; `verify-i18n` **256 PASSED, 0 FAILED, 2 SKIP** (KaTeX CSS tsx).
**Lưu ý phương pháp:** phiên này không spawn được 4 subagent độc lập (điều phối viên depth 2/2, `can_spawn=no`) — báo cáo này do điều phối viên thực hiện ở vai Kỹ thuật, mọi phát hiện đều đọc code thật + chạy kiểm định thật.

## 0. Kết luận tổng thể

Vòng 35 triển khai đúng kỹ thuật, không gây lỗi mới: asset + builder + toggle quick-action + guard `===` + khởi tạo `isClosed` đều khớp đặc tả Phiên 05 (Đ1/Đ2), battery chạy lại xanh hoàn toàn. Không có phát hiện nghiêm trọng mới. KT-02, S-4, KT-03 còn nguyên 100% — phạm vi V36 (KT-02 + S-4) và V41 (KT-03) vẫn đúng từng chữ sau V35. Có 1 đính chính quan trọng: khẳng định "KT-05 vẫn 0 lần `aria-live`" của Phiên 05 là **sai khi kiểm lại** — `aria-live` đã có trong code (xem KT-06-S-4).

## 1. Phát hiện

### 1.1 Nghiêm trọng (0)

Không có phát hiện nghiêm trọng mới. V35 không gây regression nào (battery 71/71 xanh, tsc/build 0).

### 1.2 Nên sửa (4)

**KT-06-S-1 — KT-02 còn nguyên 100%; phạm vi Phiên 05 §4 vẫn đúng sau V35.**
- Nhánh `grab` (`handSession.ts:560–607`) trả về `{ ...state, grab }` — **không xóa `state.drops[instanceId]`** của vật vừa cầm lại. Vật đang rơi mà bị cầm lại thì vòng rơi cũ vẫn nằm trong `state.drops` và `stepHandDrop` vẫn tick nó.
- V35 không chạm vùng này: `grep` toàn bộ thay đổi V35 trong `handSession.ts` chỉ trúng 2 dòng comment (`:209`, `:942` — đổi địa chỉ `App.tsx:1732` → `:1733`). `stepHandDrop` (`:867–1027`) không đổi một dòng.
- Phạm vi sửa đã chốt vẫn đúng, không cần thêm/bớt: (a) nhánh `grab` xóa `state.drops[instanceId]`; (b) `stepHandDrop` bỏ qua/kết thúc drop đang được cầm (`state.grab?.instanceId === instanceId`) trước mọi commit/dock/**`commit-slot`**; (c) không cần thêm `cancelAnimationFrame` (vòng rAF duy nhất tự dừng khi `drops` rỗng); kèm test harness 1 script / 2 nhóm assert (0 commit-position/dock/commit-slot cho vật cầm lại; vật còn lại vẫn đáp bình thường).
- Ghi chú kèm (kế thừa Phiên 05): nhánh `grab` ghi đè grab đang cầm mà không có guard — panel chặn ở nguồn nên chưa kích hoạt được; không đưa vào V36 trừ khi harness bắt được.

**KT-06-S-2 — S-4 mid-fall còn nguyên; comment "vô hại" SAI vẫn nằm trong code.**
- Điều kiện `shelfLanding` (`handSession.ts:950–957`) vẫn chỉ phát `commit-slot` khi `res.landed` — các tick rơi giữa chừng vẫn chỉ `commit-position`, reconcile nhánh kệ (`App.tsx:1733`) vẫn kéo vị trí logic về kệ `[slotX, 0,138, −0,450]` mỗi tick. Glitch hiển thị ~200–300 ms (phán quyết Phiên 05 kết luận (ii)) còn nguyên.
- Comment tại `:942–948` vẫn ghi: "Giới hạn trung thực: các tick rơi giữa chừng (chưa landed) vẫn chỉ commit-position nên reconcile tạm kéo vị trí logic về kệ — **vô hại** (mỗi tick bị supersede bởi tick sau; **tầng trực quan theo tay, không đọc vị trí logic**; chỉ tick landed mới quyết định trạng thái cuối)." — câu này đã được Phiên 05 §1.3.1 phán là **sai ở tầng trực quan** (trực quan đọc vị trí logic trong suốt thời gian rơi, vì `handHeldRef` đã null sau release). V35 chỉ sửa địa chỉ `App.tsx` trong comment này, không sửa nội dung sai.
- Phạm vi S-4 phương án A vẫn đúng (~5 dòng trong cùng hàm `stepHandDrop`): nới điều kiện `shelfLanding` thành `(!drop.handVerdict && !drop.handRedock && !drop.handGauze && slot === 'shelf')` cho mọi tick, phát `commit-slot` ngay tick rơi đầu tiên, chỉ 1 lần; kèm đính chính doc V33 §2.2 + sửa comment `:942–948` thành mô tả đúng cơ chế mới trong mục doc có tên của V36. Giới hạn bằng chứng còn lại sau sửa như Phiên 05: harness chỉ assert được vị trí logic, độ nhấp nháy trên màn hình thật vẫn chỉ kiểm được bằng mắt sau merge (KT-06 (e)).

**KT-06-S-3 — KT-03 (= A3) còn nguyên; phạm vi V41 vẫn đúng.**
- `decideRotateTarget` nhánh `held` (`handMath.ts:1507–1525`) chỉ kiểm khoảng cách hai tay tới vật đang cầm, **không kiểm `attachedToInstanceId`/`attachmentSlot`**; nhánh không-cầm (`:1526–1550`) thì có bỏ qua vật gắn (`if (c.attachedToInstanceId) continue;` + bỏ qua vật trên kệ).
- Call site (`handSession.ts:785–792`) đưa `heldInst` nguyên trạng vào `decideRotateTarget` (kể cả khi đang ở slot `'inside-vessel'`) — nhiệt kế đang cầm trong bình vẫn là target xoay, nhấp nháy mỗi 100 ms trong phiên xoay như Phiên 05 mô tả.
- Phạm vi V41 còn đúng: 1 điều kiện trong `decideRotateTarget` (nhánh holding) + test. Không đổi trạng thái.

**KT-06-S-4 — ĐÍNH CHÍNH: khẳng định "KT-05 vẫn 0 lần `aria-live`" của Phiên 05 là sai khi kiểm lại.**
- Grep toàn `src/` thấy `aria-live` thật ở **4 chỗ** (không phải 0): `ExperimentMetaStates.tsx:16` (`role="status" aria-live="polite"`); `LabViewport3D.tsx:12370` (live region riêng `id={SCENE_LIVE_REGION_ID}`, `aria-live="polite"`) + `:13356` (`aria-live="polite"`); `LanguageContext.tsx:271` (`aria-live="polite"`). Các comment kèm theo (`SceneSummaryList.tsx:24/:110`, `LabViewport3D.tsx:3030/:12374`) cho thấy live region đã được thiết kế có chủ ý (chỉ báo sự kiện rời rạc, tránh spam khi kéo).
- Hệ quả: KT-05 như Phiên 05 viết ("WCAG — 0 lần `aria-live`") **không còn đúng ở dạng đó**. Có 2 khả năng: (i) KT-05 thực chất là "thông báo **trạng thái tay** cho screen reader" (hẹp hơn "có aria-live trong app") — khi đó vẫn mở và cần viết lại định nghĩa; (ii) KT-05 đã được đóng từ trước bởi live region hiện có — khi đó Phiên 05 đếm sai. **Phiên này không tự kết luận khả năng nào đúng** — cần parent hoặc Kỹ thuật phiên sau xác nhận định nghĩa đúng của KT-05 trước khi xếp vòng.
- Mức nên sửa (đính chính phạm vi, không phải lỗi code): sửa backlog #14 — tách KT-05 ra khỏi KT-04 cho tới khi có định nghĩa đúng; không đưa KT-05 vào vòng code gần với phạm vi chưa rõ. KT-04 (9 chuỗi tiếng Việt hardcode) không bị ảnh hưởng bởi đính chính này.

### 1.3 Ghi chú (5)

**KT-06-G-1 — V35 triển khai đúng kỹ thuật (đối chiếu từng điểm chạm).**
- Asset `OL3D-EQP-SWT-0001` (`mockCatalog.ts:3955`, slug `cong-tac-dong-ngat-khoa-k`, archetype `'switch-spst'`, bbox 0,08×0,035×0,05 m, 120 g — danh nghĩa, giả định #32) ✓; `'switch-spst'` trong union (`types.ts:137`) ✓; builder `case 'switch-spst'` (`ProceduralLabModels.ts:5885–5931`) + xoay `lever-pivot` theo `isClosed` ở ngoài nhánh bình chứa (`:8647–8656`, MỞ 0,6 rad / ĐÓNG 0,02 rad) ✓; `'toggle-switch'` trong union (`LabViewport3D.tsx:267`) + nút quick-action (`:16193–16212`, nhãn đổi theo trạng thái) ✓; handler flip `isClosed` + `mechanical-click` + notify (`App.tsx:5398–5427`) ✓; khởi tạo `isClosed = false` (`App.tsx:1283`) ✓; trường `isClosed` khai báo tường minh + comment Đ1 (`types.ts:369–378`) ✓; thumbnail (`EquipmentThumbnailSvg.tsx:1229–1242`) ✓.
- Guard `===` đúng assetId thật ở b.1–b.4; không còn `includes('AMM'|'MET'|'KEY'|'SWT'|'BAT'|'LMP'|'VMT')` trong guard WF-05 ✓. Quét lại trong phiên: 18 mẫu `includes()` riêng biệt còn lại trong guard (khớp doc V35), 8 chuỗi chết (GAT, OVR, PHO, RAL, SPG, TIM, TMR, TRK).
- Không chạm `public/hand-tracking/`, scorm zip, `WF0708_NEW_BLOCK.ts.txt`; không git/push/merge ✓.

**KT-06-G-2 — KT-04 (9 chuỗi hardcode) chưa kiểm lại trong phiên này — kế thừa Phiên 05.**
- Không đếm lại 9 chuỗi trong phiên này (KT-04 là chuỗi tiếng Việt hardcode trong UI, không phải mẫu `includes()`); V35 không chạm vùng đó (chỉ thêm key i18n mới `vp.u.switchClose/switchOpen` + `guard.wf05.s1c/s1d`, không thêm chuỗi hardcode mới — `grep` handler V35 thấy notify dùng template có sẵn, không có chuỗi vi mới ngoài i18n). Giữ nguyên backlog #14, chờ đính chính KT-05 (KT-06-S-4) rồi xử lý chung hay tách ra theo quyết định parent.

**KT-06-G-3 — KT-06 (giới hạn) còn nguyên, thêm 1 giới hạn mới đã biết.**
- 4 giới hạn cũ (Phiên 05) + 1 giới hạn mới do S-4: harness V36 chỉ assert được vị trí logic sau reconcile, không assert được `Object3D` không nhấp nháy trên màn hình thật. Không đổi trạng thái.

**KT-06-G-4 — KT-07 còn nguyên: `shouldTryWebWorker` vẫn không được gọi ngoài test.**
- `grep` toàn `src/` (trừ script verify): `shouldTryWebWorker` chỉ có định nghĩa tại `handPerf.ts:46`, 0 caller. Đúng thiết kế (cổng Web Worker chưa bật) — không phải lỗi. Giữ nguyên, không đưa vào vòng.

**KT-06-G-5 — Chunk + hiệu năng: dư 46.873 B, tốc độ tăng chậm.**
- Chunk 1.001.703 B (dư 4,47%), +3.933 B so với V34 (+0,39%). V36 (KT-02 + S-4, ~5 dòng logic + test harness) dự kiến tăng < 1.000 B — không chạm trần. FPS / độ trễ tay→vật vẫn "chưa đo" (thuộc bảng 40 mục của Ứng dụng, D-23–D-31).

## 2. KT-02 + S-4 (V36) ở góc kỹ thuật — xác nhận phạm vi

Phạm vi Phiên 05 §4 **vẫn đúng từng chữ sau V35** (V35 chỉ chạm `handSession.ts` ở 2 comment):
- (a) nhánh `grab` xóa `state.drops[instanceId]`; (b) `stepHandDrop` bỏ qua/kết thúc drop đang được cầm trước mọi commit/dock/`commit-slot`; (c) không cần `cancelAnimationFrame`; S-4 phương án A: phát `commit-slot` ngay tick rơi đầu tiên khi slot `'shelf'` và không verdict, chỉ 1 lần.
- Cùng 1 hàm `stepHandDrop` (`handSession.ts:867–1027`) + cùng 1 test harness (1 script, 2 nhóm assert) + thay đổi ~5 dòng cho S-4. Kèm mục doc có tên — trong đó đính chính doc V33 §2.2 + sửa comment `:942–948`.
- Rủi ro kỹ thuật duy nhất cần lưu ý khi triển khai: `stepHandDrop` tick TẤT CẢ drop trong `state.drops` (vòng `for` tại `:874`); việc "bỏ qua drop đang cầm" phải xóa khỏi map làm việc cục bộ `drops` trong hàm (không chỉ bỏ qua phát effect) để vòng rAF dừng đúng lúc — chi tiết để người triển khai quyết, test harness bắt được nếu sai.

## 3. KT-03 / KT-04 / KT-05 còn nguyên không

- KT-03: còn nguyên (KT-06-S-3). KT-04: chưa kiểm lại, kế thừa Phiên 05 (KT-06-G-2). KT-05: **đính chính** — không phải "0 lần aria-live" như Phiên 05 ghi (KT-06-S-4); định nghĩa lại trước khi xếp vòng.

## 4. S-17 — ghi nhận, không truy vết lại

Phiên 05 §1.3.4 để lại S-17 "chưa xác minh được"; task Phiên 06 nêu parent đã kiểm chứng (cơ chế trừ điểm thật nhưng chưa kích hoạt với WF-04 vì WF-04 không phải workflow pilot). Chuyên môn đã truy vết độc lập trong phiên này và **khớp kết luận parent** (xem `02-chuyen-mon.md` §4: nút điểm chỉ hiện cho pilot WF-08/01/12; sàn 50%/bước chặn mất điểm oan). S-17 **ĐÓNG** — không cần truy vết lại ở phiên sau.

## 5. Tổng số phát hiện

| Mức | Số | Nhãn |
|---|---|---|
| Nghiêm trọng | 0 | — |
| Nên sửa | 4 | KT-06-S-1 (KT-02), KT-06-S-2 (S-4 + comment sai), KT-06-S-3 (KT-03), KT-06-S-4 (đính chính KT-05) |
| Ghi chú | 5 | KT-06-G-1 (V35 đúng), KT-06-G-2 (KT-04 kế thừa), KT-06-G-3 (KT-06), KT-06-G-4 (KT-07), KT-06-G-5 (chunk) |

— AI Kỹ thuật, Hội đồng AI OpenLab 3D, Phiên 06, 2026-11-27. Chỉ đọc + đánh giá; không sửa code/script, không git/push/merge.
