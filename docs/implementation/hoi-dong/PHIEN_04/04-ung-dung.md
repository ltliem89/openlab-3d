# BÁO CÁO 04 — AI ỨNG DỤNG ĐÓNG GÓP (Hội đồng AI OpenLab 3D, Phiên 04)

**Ngày đánh giá:** 2026-11-27 (tối, giờ Việt Nam)
**Vai trò:** AI Ứng dụng đóng góp — điều lệ `docs/implementation/HOI_DONG_AI_OPENLAB.md` §1.4
**Ngôn ngữ:** tiếng Việt. **Phương pháp:** chỉ đọc tài liệu + code thật, không sửa code/script, không chạy git/push/merge, không chạm `public/hand-tracking/`, scorm zip, `WF0708_NEW_BLOCK.ts.txt`. Không bịa số đo tay thật/máy thật — chưa đo thì ghi "chưa đo".

## 0. Trạng thái hệ thống lúc đánh giá (theo bối cảnh parent đã kiểm chứng)

- Bản sao chạy thử `~/workspace/openlab-3d-v250-run` = v2.5.0 + Vòng 1–33 + Iron Man GĐ1–GĐ5.
- Vòng 33 (A2 + N-5a) đã xong và parent đã kiểm chứng: script mới `scripts/verify-vong33-a2-shelf.ts` **73 PASSED**, `tsc 0`, `build 0`, **69/69 script verify exit 0, 0 FAIL**, chunk chính **997.640 B** (trần 1.048.576 B → còn dư **50.936 B**; +576 B so với Vòng 32).
- **Như Phiên 01–03: toàn bộ Vòng 6–33 + GĐ1–GĐ5 mới chỉ ở bản sao local, CHƯA đẩy lên GitHub; web chính vẫn chạy Batch 1 + Vòng 1–5.** Mọi nhận xét dưới đây về tay/camera là đánh giá **tiềm năng của code local**, không phải thứ học sinh đang dùng được hôm nay.

## Kết luận tóm tắt (1 đoạn)

Vòng 33 đóng đúng N-5a **ở tầng logic** (tay không cầm được vật trên kệ/vật ẩn nữa, buông xuống bàn thì slot đổi sang `'bench'` và vật ở lại bàn — 73 check mới xanh, hồi quy giữ nguyên) và làm đủ mục doc có tên (roadmap §5 dòng 414 đã sửa, doc V31/V32 đã đính chính). Nhưng **V33 không cho lớp học thêm thao tác tay nào mới**: lấy đồ từ kệ xuống bàn vẫn bắt buộc chuột — A2 chỉ biến "cầm nhầm rồi bật về kệ" thành "tay báo trung thực chưa chạm thiết bị nào". Mở bài một workflow bằng tay vẫn kẹt ở bước đầu (đồ gợi ý nằm trên kệ), chỉ khác là nay kẹt một cách trung thực, có thể giải thích được. Kiểm lại bằng code thật sau V33: **N-5b còn nguyên 100%** (châm lửa vẫn chỉ là nút DOM `onClick`, grep HandEvent → quick-action = 0); **N-1, N-2, N-3/N-4 còn nguyên** (không đổi một dòng hằng số/cờ nào); **S-9 cho WF-07 không bị V33 ảnh hưởng** (xoay đã lọc kệ từ trước); **S-10 cần cập nhật** (thêm bước lấy đồ bằng chuột + cảnh báo tay không cầm được đồ trên kệ). Bảng "chưa đo" tăng 28 → **31 mục** (3 mục mới từ doc V33 §6: D-29–D-31), **0 mục đã đo được**. Đề xuất mới của phiên này: **đưa "cử chỉ tay lấy đồ từ kệ" vào backlog làm mục mới, xếp ngay sau N-5b** (xem mục riêng §(a)) — vì đó mới là thứ biến "mở bài không còn cầm nhầm" thành "mở bài làm được bằng tay".

---

## (a) Cử chỉ lấy đồ từ kệ — có nên vào backlog? (mục riêng theo nhiệm vụ)

### a1. Phạm vi N-5a sau V33 — nói lại cho đúng, để không ai đọc quá

Doc V33 §5.5 đã làm rõ, và code thật xác nhận đúng từng chữ:

- **Cái A2 làm:** `findNearestHandTarget` (`src/hand-tracking/handSession.ts:292–335`) thêm 2 điều kiện lọc — `if (!inst.visible) continue;` (`:305`) và `if (inst.instanceState.attachmentSlot === 'shelf') continue;` (`:306`) — ở vòng lặp chính và guard tương đương ở nhánh cầm lại < 300 ms (`:325`). Pinch gần kệ mà không có vật bàn nào trong tầm → toast trung thực "Tay chưa chạm thiết bị nào — đưa tay tới gần một thiết bị rồi chụm lại" (`handSession.ts:576`).
- **Cái A2 không làm:** tay vẫn **không lấy được đồ từ kệ xuống bàn**. Lấy đồ từ kệ xuống bàn vẫn chỉ có đường chuột (`handleAddAssetToScene`, `src/App.tsx:1165` trở đi; mở bài xếp đồ gợi ý lên kệ qua `populateShelfWithSuggestedAssets`, `App.tsx:1351`).
- **Phần 2 của A2** (`stepHandDrop` nhánh landed, `handSession.ts:950–957` + effect `commit-slot` `:957` → `App.tsx:2708`) chỉ xử lý trạng thái dư: vật đang cầm bị chuột đưa lên kệ giữa lúc cầm, buông xuống bàn thì ở lại bàn. Đây là đường cứu hộ cho trạng thái hiếm, không phải đường lấy đồ từ kệ.
- **Hệ quả:** quyết định Phiên 03 §3 mục 1 viết "A2 mở khóa bước lấy đồ cho mọi workflow" là **dễ đọc nhầm** — doc V33 §5.5 đã đính chính. Câu đúng: "A2 đóng lỗ cầm nhầm ở bước lấy đồ; bước lấy đồ vẫn cần chuột".

### a2. Học sinh mở bài một workflow có mượt không?

**Không mượt nếu "mượt" nghĩa là làm được bằng tay từ đầu tới cuối; mượt vừa đủ nếu chấp nhận bước 0 bằng chuột.** Phân tích cụ thể theo trình tự một tiết:

1. **Mở bài (kẹt — nhưng nay kẹt trung thực):** học sinh mở WF-11 (hoặc bất kỳ workflow nào — `populateShelfWithSuggestedAssets` chạy khi mở bài/kit, `App.tsx:1462`), đồ gợi ý nằm trên kệ (Y = 0,138 m, Z = −0,45 m, tỉ lệ tượng trưng 0,28–0,52 — `App.tsx:1730–1756`). Tay pinch gần kệ → toast "Tay chưa chạm thiết bị nào". Học sinh chưa được dặn trước sẽ hiểu đây là **tay hỏng**, không phải **tay cố tình không cầm đồ trên kệ** — vì toast không nói "đồ còn trên kệ, lấy xuống bằng chuột". Đây là điểm kẹt về mặt giao tiếp, không phải về mặt logic.
2. **Lấy đồ xuống bàn (chuột, 1 lần/mỗi món):** giáo viên hoặc học sinh kéo từng món kệ→bàn bằng chuột. WF-11 cần ít nhất cốc + đèn + lưới + nhiệt kế (4 lần kéo). Mỗi lần kéo là một lần đổi chế độ tay↔chuột. Với lớp 30+ học sinh, nếu mỗi em tự làm thì đây là 4 lần thao tác chuột trước khi tay bắt đầu có ích — không phải "mở bài bằng tay".
3. **Thân bài (tay làm được, với điều kiện):** khi đồ đã ở trên bàn, tay làm được phần còn lại của WF-11 s1 (verdict lưới V31 còn nguyên, hồi quy V33 §8: V31 54 PASSED giữ nguyên) — trừ bước đun vẫn cần chuột châm lửa (N-5b).
4. **So sánh với trước V33:** trước V33, bước 1 là "cầm nhầm → vật bật về kệ → không hiểu vì sao" (tệ hơn: học sinh tưởng mình làm sai thao tác tay). Sau V33, bước 1 là "tay báo không chạm gì → giáo viên giải thích 1 câu → lấy bằng chuột". **Cải thiện thật nhưng chỉ ở mức "không còn lừa học sinh", chưa ở mức "làm được bằng tay".**

**Kết luận a2:** mở bài vẫn kẹt ở bước đầu cho học sinh chỉ dùng tay; mức kẹt đã hạ từ "kẹt + hiểu lầm" xuống "kẹt + hiểu được lý do (nếu có người giải thích hoặc toast nói rõ)". Không nên tuyên bố "mở bài đã mượt".

### a3. Hai phương án cử chỉ lấy đồ từ kệ (đề xuất thiết kế sơ bộ — chưa phải đặc tả giao code)

**Phương án 1 — "Pinch giữ + kéo xuống" (kéo vật từ kệ xuống bàn bằng tay):**
- Cách làm: tay pinch đúng vật trên kệ (con trỏ tay trong bán kính ~20 cm quanh vật kệ, cùng ngưỡng `bestD = 0.2` hiện tại) rồi **kéo tay xuống dưới / ra trước** vượt ngưỡng (vd. tay hạ > 5 cm theo Y hoặc tiến > 5 cm theo Z) → vật "rời kệ", rơi theo tay xuống bàn tại XZ tay, slot đổi `'shelf'`→`'bench'` (tái dùng cơ chế `commit-slot` của V33 + `findFreeBenchLanding` V25 để tránh chồng vật/đèn).
- Ưu điểm: giữ đúng ẩn dụ "tay là tay" — giống lấy đồ từ giá xuống bàn ngoài đời; không thêm nút bấm; tái dùng được hạ tầng V25/V33.
- Rủi ro bấm nhầm/cầm nhầm: **cao nhất ở vùng mép sau bàn** — kệ nằm sát mép sau (Z = −0,45 m), vật bàn đặt gần mép sau có thể nằm trong bán kính 20 cm của vật kệ; cần phân biệt "pinch vật kệ" vs "pinch vật bàn gần kệ" (chỉ cho phép kéo-kệ khi đích gần nhất là vật kệ VÀ tay đang ở vùng kệ, vd. Z < −0,30 m); học sinh vô tình kéo tay xuống trong lúc đang cầm vật bàn gần kệ có thể làm vật bàn "dính" theo — cần ngưỡng kéo rõ ràng + chỉ kích hoạt khi bắt đầu pinch ngay trên vật kệ, không kích hoạt giữa chừng. Cần đo ngưỡng kéo trên tay thật (chưa đo).
- Điểm cần thiết kế trước khi code: ngưỡng kéo bao nhiêu cm thì vừa tay trẻ em (tay nhỏ, run) mà không quá nhạy; vật rời kệ thì tỉ lệ tượng trưng (0,28–0,52) về 1:1 lúc nào (ngay khi rời kệ hay khi chạm bàn — nếu về 1:1 ngay thì vật "phình" giữa không trung); vật kéo xuống mà bàn đầy thì đáp ở đâu (`findFreeBenchLanding` đã có, nhưng chưa từng chạy cho đường kệ→bàn).

**Phương án 2 — "Tap đúp vật kệ → vật tự xuống bàn" (gọi đồ xuống bằng tap):**
- Cách làm: tap 2 lần nhanh (vd. < 500 ms) lên vật trên kệ → vật tự di chuyển xuống chỗ trống gần nhất trên bàn (tái dùng `findFreeBenchLanding`, V25), slot đổi sang `'bench'`; có thể kèm hiệu ứng trượt ngắn cho học sinh thấy vật "đi" từ kệ xuống bàn.
- Ưu điểm: đơn giản, ít rủi ro bấm nhầm hơn phương án 1 (không có kéo-lê, không nhầm vật bàn — tap dùng chung `findNearestHandTarget`, chỉ cần bỏ lọc kệ cho riêng đường tap-đúp); không đòi hỏi độ khéo tay; trẻ em tay run vẫn làm được.
- Rủi ro bấm nhầm/cầm nhầm: **thấp hơn nhưng vẫn có** — tap đúp là cử chỉ đã có nghĩa khác trên vật bàn (tap lần 2 khi đã chọn → mở mạng chỉ dẫn, `handSession.ts:743–751`); may mắn là vật kệ hiện **không chọn được bằng tap** (đã bị lọc ở `findNearestHandTarget`), nên tap đúp lên kệ hôm nay không làm gì cả — không xung đột nghĩa cũ. Rủi ro còn lại: học sinh tap đúp vật kệ để "xem nó là gì" (muốn mở hướng dẫn) thì vật nhảy xuống bàn thay vì mở hướng dẫn — cần quy ước rõ: tap 1 lần lên vật kệ = chọn + hiện tên (cần mở lại đường tap-chọn cho vật kệ mà không cho cầm), tap đúp = gọi xuống bàn. Cần thiết kế rõ trước khi code, nếu không sẽ tạo ra một nghĩa tap mới gây nhầm với tap mở hướng dẫn trên vật bàn.
- Điểm cần thiết kế trước khi code: tap 1 lần lên vật kệ có chọn được không (đề xuất: có — chọn để xem tên/hướng dẫn, nhưng không cầm được; điều này sửa cả phát hiện mới N-6 dưới đây); cửa sổ tap đúp bao nhiêu ms thì vừa tay trẻ em; vật đáp xuống chỗ nào nếu bàn đầy (giữ nguyên trên kệ + toast "bàn đầy, dọn chỗ trống đã" thay vì đáp chồng).

**So sánh nhanh:** phương án 1 "thật tay" hơn nhưng rủi ro nhầm cao hơn và cần đo ngưỡng kéo; phương án 2 đơn giản, an toàn, dễ kiểm định ở local hơn (test reducer thuần như V33), nhưng hơi phá ẩn dụ "tay là tay" và cần quy ước tap rõ ràng. **Đề xuất của Ứng dụng: thiết kế phương án 2 trước** (rẻ, ít rủi ro, đo được ngay bằng tay thật sau merge), giữ phương án 1 làm phương án dự phòng nếu giáo viên/học sinh thử phương án 2 thấy "gọi đồ xuống" không tự nhiên.

### a4. Mức ưu tiên so với N-5b + chặn workflow nào

**Chặn workflow nào:**
- Cử chỉ lấy đồ từ kệ chặn **bước mở bài của mọi workflow có đồ gợi ý trên kệ** — thực tế là mọi workflow (đồ gợi ý luôn xếp lên kệ khi mở bài/kit qua `populateShelfWithSuggestedAssets`, `App.tsx:1462`). Nhưng nó chỉ chặn **bước đầu**; sau khi đồ đã xuống bàn (bằng chuột), thân bài không bị nó chặn nữa.
- N-5b chặn **bước giữa/cuối của WF-11** (đun s2–s3: châm lửa đèn cồn) và mọi thao tác dùng đèn cồn — ít workflow hơn (chủ yếu WF-11), nhưng chặn ở chỗ **không có cách nào làm trước**: đồ trên kệ thì giáo viên dọn sẵn trước tiết được (bước 0 tự nhiên), còn lửa thì châm trước tiết cũng được — cả hai đều có workaround "giáo viên làm trước bằng chuột". Khác biệt: đồ dọn trước tiết là việc giáo viên vẫn làm ngoài đời thật (chuẩn bị dụng cụ lên bàn trước tiết); lửa châm trước tiết thì **không giống tiết thật** (đèn phải châm đúng lúc đun, để lửa cháy sẵn cả tiết vừa phí cồn vừa sai quy trình an toàn — học sinh không học được "châm lửa khi cần đun").

**Thứ hạng đề xuất: đưa vào backlog làm mục mới, xếp NGAY SAU N-5b (tức #19, sau N-5b #18 theo backlog Phiên 03 §2).** Lý do xếp sau chứ không xếp trước N-5b, dù cử chỉ kệ chặn nhiều workflow hơn:
1. N-5b là bước cuối để **WF-11 trọn vẹn bằng tay** — workflow tay mẫu đã rà từng bước (V31) và là minh chứng "tay dùng được trong tiết thật"; hoàn thiện nó có giá trị demo/dạy cao nhất. Cử chỉ kệ hoàn thiện bước đầu của mọi workflow, nhưng mỗi workflow vẫn còn các bước tay khác chưa rà (S-9) — làm cử chỉ kệ trước thì mở bài xong vẫn kẹt ở các bước sau chưa biết.
2. Thiết kế N-5b (tap → quick-action) là **nguyên mẫu tái dùng cho cả họ quick-action** (đo DMM, xoay 90°, xóa vật, tare cân — xem `QuickLabActionType`, `LabViewport3D.tsx:263–266`), trong khi cử chỉ kệ chỉ phục vụ một đường duy nhất.
3. Rủi ro bấm nhầm của cử chỉ kệ cao hơn (vùng kệ sát mép bàn, tỉ lệ tượng trưng, ngưỡng kéo chưa biết) nên cần thiết kế + đo kỹ hơn; N-5b là ánh xạ tap→nút đã có sẵn trên UI, rủi ro thấp hơn.
4. Workaround của cử chỉ kệ ("giáo viên dọn đồ xuống bàn trước tiết") đã là bước 0 trong kịch bản S-10 và giống chuẩn bị tiết thật; workaround của N-5b ("châm lửa sẵn trước tiết") sai quy trình đun — workaround của N-5b tệ hơn về mặt sư phạm, nên N-5b đáng sửa trước.
- **Lưu ý bất đồng có thể có:** nếu Điều hành ưu tiên "số workflow được mở khóa ở bước đầu" hơn "WF-11 trọn vẹn", thì đổi thứ tự hai mục này cho nhau cũng hợp lý — hai mục kề nhau, đều cần thiết kế trước, không code ngay. Ghi rõ để Phiên 04 không giấu bất đồng này.

**Đề xuất ghi vào backlog (để Điều hành quyết):** mục mới **"#19 (mới) — Cử chỉ tay lấy đồ từ kệ xuống bàn"**: cần thiết kế trước (chọn phương án 1 hay 2 ở §a3 + ngưỡng + quy ước tap + chỗ đáp khi bàn đầy + toast giải thích); làm ở local được (reducer thuần + test kệ→bàn như V33, không cần tay thật để code, chỉ cần tay thật để đo ngưỡng); tới lúc đó tài liệu giáo viên vẫn ghi "lấy đồ từ kệ bằng chuột" cho tới khi cử chỉ này xong + đo xong.

---

## (b) Kiểm lại N-5b sau Vòng 33 — còn nguyên 100%

**Kết quả: N-5b CÒN NGUYÊN, không đổi một dòng hành vi nào sau V33.** V33 không chạm cơ chế quick-action nào (doc V33 §2.3 ghi rõ "N-5b: không làm").

Bằng chứng đọc/grep lại code thật **sau** V33 (không dựa vào trí nhớ Phiên 03):

- `toggle-burner-flame` vẫn chỉ là nút DOM `onClick`: `src/three-runtime/LabViewport3D.tsx:16176` (nút trong inspector, chỉ hiện khi vật đang chọn là `porcelain-dish` / `distillation-flask` — vật đang chọn mới châm được lửa, đèn cồn ALC tự nó không có nút châm riêng trên inspector) và `src/components/student/StudentBottomPanelsRow.tsx:282, 905, 1135` (nút "Thao tác nhanh" ở panel dưới, qua prop `onQuickIgniteBurner`).
- Đầu bên App: `handleQuickToggleBurnerFlame` (`src/App.tsx:4221`), nhánh xử lý action `if (action === 'toggle-burner-flame' ...)` (`App.tsx:5369`), prop `onQuickIgniteBurner={handleQuickToggleBurnerFlame}` (`App.tsx:6988`) — đều là đường chuột.
- Nhánh `tap` trong reducer (`src/hand-tracking/handSession.ts:737–762`): tap chỉ làm 2 việc — chọn vật (`select-instance`) hoặc mở mạng chỉ dẫn (`dispatch-neural-modal`) khi vật đã được chọn. Không có nhánh nào gọi quick-action.
- Grep toàn `src/hand-tracking/` cho `quick`: **0 kết quả**. Grep HandEvent → quick-action/ignite/burner/flame: **0 kết quả**. Không có loại HandEvent mới nào trong V33 (doc V33 §2 chỉ thêm effect `commit-slot`, không thêm loại HandEvent).
- **Mức độ chặn sau khi A2 xong — nặng hơn một bậc theo nghĩa tương đối:** trước V33, N-5a và N-5b cùng chặn WF-11 nên N-5b "chìm" sau N-5a; sau V33, N-5a đã đóng ở tầng logic nên **N-5b nay là rào cản tay duy nhất còn lại của WF-11** (khi đồ đã ở trên bàn). Học sinh làm WF-11 bằng tay sau V33 (giả sử đã merge): mở bài lấy đồ bằng chuột → làm s1 bằng tay → **kẹt cứng ở s2–s3** vì không châm được lửa; không còn bước tay nào sau đó để "đi vòng". Giáo viên vẫn phải châm sẵn bằng chuột trước tiết — với hệ quả sư phạm đã nêu ở §a4 (lửa cháy sẵn cả tiết, sai quy trình đun).
- **Lưu ý phạm vi N-5b rộng hơn "chỉ châm lửa":** cùng một thiết kế "tap tay gọi quick-action" sẽ quyết định cả họ quick-action (`QuickLabActionType`, `LabViewport3D.tsx:263–266`: `multimeter-mode-v/a/ohm`, `toggle-burner-flame`, `open-microscope-viewport`, …) — học sinh dùng tay cũng không đổi được thang đo DMM hay mở kính hiển vi. Nhưng trong báo cáo này N-5b vẫn giữ phạm vi đã chốt ở Phiên 03 (tối thiểu `toggle-burner-flame`); mở rộng sang cả họ quick-action là quyết định thiết kế, thuộc về parent/Điều hành lúc làm N-5b, không phình phạm vi trong phiên rà này.

---

## (c) Kiểm lại N-1, N-2, N-3/N-4 sau Vòng 33

### N-1 — còn nguyên (phạm vi chưa đẩy nay là Vòng 6–33)

**Còn nguyên.** V33 thêm 1 script mới + 576 B chunk vào bản local, không thêm một tính năng nào lên web. Cập nhật số: phạm vi chưa đẩy nay là **Vòng 6–33** (thêm Vòng 33) + GĐ1–GĐ5; battery **69/69 script exit 0, 0 FAIL**; chunk **997.640 B, dư 50.936 B**. Học sinh trên web hôm nay vẫn dùng hand-tracking đời đầu Vòng 1–5 — vẫn còn lỗi đổi trục tay lên → vật đi xa, chưa có verdict lưới, chưa có xoay 2 tay, chưa có A2. Mọi tuyên bố về V33 (kể cả "tay không cầm nhầm nữa") phải kèm hậu tố "(ở tầng logic, chưa lên web)".

### N-2 — còn nguyên (đã đọc lại `cameraConsent.ts` sau V33)

**Còn nguyên, không đổi một dòng nào.** V33 chỉ chạm `handSession.ts`, `App.tsx` vùng tay, script verify và doc — không chạm file đồng ý nào. Kiểm lại trong phiên này:
- `src/packaging/cameraConsent.ts`: cờ `ol3d_camera_consent_v1 = { v: 1, consentedAt }` (`:14`, `:19`) — chỉ phiên bản + thời điểm, **không danh tính, không tuổi, không trường nào ghi phụ huynh đã đồng ý**; `hasCameraConsent()` trả true khi cờ hợp lệ, không có hết hạn.
- `docs/privacy/CHINH_SACH_DU_LIEU.md:34,73` (không đổi): cờ giữ "đến khi xóa"; công tắc giáo viên "chỉ có hiệu lực trên máy giáo viên (localStorage), không phải chính sách phía máy chủ".
- S-11 còn nguyên: cờ theo phiên vẫn lọt đổi học sinh trong cùng tab chưa đóng — phần còn lại vẫn là quy trình giáo viên ("chờ người").

### N-3/N-4 — còn nguyên (đã grep lại các hằng số sau V33)

**Còn nguyên. V33 không đổi bất cứ hằng số nào trong nhóm này.** Grep lại trong phiên này, khớp đúng số Phiên 03:
- **Cổng 2 tay:** `src/hand-tracking/handMath.ts:941` vẫn `HAND_TWO_HANDS_GATE_MEDIAN_MS = 40`, `:943` `HAND_TWO_HANDS_GATE_WINDOW_MS = 5000`. **Không biết máy trường nào qua cổng — chưa đo.**
- **Toast "máy yếu":** `src/i18n/vi.ts:314` vẫn đúng 1 chuỗi cũ: `'Máy yếu — đã giảm chất lượng nhận diện tay (240×180, 15 Hz)'`. Không đổi câu chữ, không đổi logic kích hoạt.
- **Nấc degrade cuối:** `HAND_ULTRA_DEGRADE_MEDIAN_MS = 150`, `HAND_ULTRA_DEGRADE_SUSTAIN_MS = 2000` (`handMath.ts:1255–1257`) không đổi; ngưỡng degrade thường 100 ms (`HAND_DEGRADE_MEDIAN_MS`, `:211`) không đổi. Nấc cuối vẫn chưa từng kích hoạt trên máy thật; 15 Hz vẫn là mức "còn hơn đứng hình", độ trễ cảm nhận vượt mục tiêu 250 ms là gần như chắc chắn trên giấy nhưng **chưa đo** nên không khẳng định.
- **HUD `?perf=1`** vẫn là công cụ dev (S-2 còn nguyên); không có chỉ báo sức khỏe máy bằng tiếng Việt cho giáo viên.
- **N-3 cập nhật số:** bảng "chưa đo" tăng 28 → **31 mục** (3 mục mới từ V33 §6, xem bảng dưới). **Không mục nào trong 28 mục cũ đổi trạng thái** — chưa mục nào đo được, vì chưa merge và chưa có tay thật/máy thật nào được đo.

---

## (d) S-9/S-10 sau Vòng 33

### S-9 — không bị V33 ảnh hưởng; vẫn làm được một nửa như Phiên 03 đã quyết

- **A2 không chạm đường xoay:** `decideRotateTarget` (`src/hand-tracking/handMath.ts:1507`) đã lọc vật kệ từ trước (`:1534` `if (c.attachmentSlot === 'shelf') continue;`) — V33 không đổi dòng này, và `findNearestHandTarget` (grab/tap) nay lọc kệ theo cùng một quy tắc. Hai đường (grab/tap vs rotate) nay **nhất quán** về vật trên kệ: đều không chạm được. Không có mâu thuẫn mới nào do V33 gây ra cho việc rà WF-07.
- **Rà WF-07 ở tầng logic vẫn làm được ngay** (như Phiên 03 đã quyết): yaw ổn định, guard đọc góc mới, SLB/PRM không phải vật con `inside-vessel` nên A3 không chặn WF-07. Nhưng **chưa thể chốt** cho tới khi D-23–D-28 được đo bằng tay thật.
- **Một lưu ý mới cho S-9:** ma trận WF×tay từ nay phải có thêm một cột/hàng cho **bước mở bài (lấy đồ từ kệ)**: mọi workflow đều có bước này, và sau V33 đáp án ở cột "tay (logic)" cho bước mở bài là **"không làm được — cần chuột"** (trước V33 đáp án là "cầm nhầm — sai"). Đây là thay đổi về chất lượng đáp án, không phải về số workflow rà được. Khi cử chỉ lấy đồ từ kệ (§a) xong thì cột này mới đổi đáp án.
- **WF-11 s1 trong ma trận:** sau V33, đáp án tầng logic cho WF-11 s1 đổi từ "làm được bằng tay khi dụng cụ đã ở trên bàn, đèn đã châm" (vẫn đúng) sang **đã có bằng chứng test khóa**: 73 check V33 khóa đúng hành vi kệ→bàn (trong đó §4: buông vật slot shelf xuống bàn → slot `bench`, ở lại bàn sau reconcile; đối chứng bỏ qua commit-slot → reconcile kéo về kệ). Ma trận nên trích số test này làm bằng chứng, không chỉ trích doc.

### S-10 — cần cập nhật 2 chỗ sau V33 (doc, không code)

Kịch bản 2 phút đầu tiết (§a4 Phiên 02, giữ nguyên bước 0 bằng chuột) cần sửa:
1. **Thêm bước lấy đồ bằng chuột + câu giải thích tay:** "Đồ gợi ý đang ở trên kệ — lấy xuống bàn bằng chuột trước. Tay **không cầm được đồ trên kệ** (cố tình, để khỏi cầm nhầm); pinch gần kệ thì tay báo 'Tay chưa chạm thiết bị nào', không phải tay hỏng." Nếu không có câu này, học sinh sẽ báo "tay em hỏng" ngay phút đầu tiên (xem §a2 mục 1).
2. **Giữ nguyên cảnh báo xoay chưa kiểm cảm giác cho tiết WF-07** (D-23–D-28 chưa đo) + cảnh báo châm lửa bằng chuột (N-5b còn nguyên).
- Đề xuất: viết/cập nhật tài liệu giáo viên cùng đợt merge, trước tiết đầu tiên dùng tay thật; không cần vòng code riêng. Nội dung cập nhật là doc, có thể làm cùng vòng doc đầy đủ sau V35 hoặc cùng S-9 (không code).

---

## Phát hiện xếp mức

### NGHIÊM TRỌNG

**N-1. (Còn nguyên từ Phiên 01) Học sinh chưa dùng được gì của Vòng 6–33 + GĐ1–GĐ5 — code chỉ ở local, web vẫn Batch 1 + Vòng 1–5.**
- Cập nhật số: phạm vi chưa đẩy nay là Vòng 6–33 (thêm Vòng 33) + GĐ1–GĐ5; battery 69/69 script exit 0, 0 FAIL; chunk 997.640 B, dư 50.936 B.
- V33 không làm N-1 nhẹ đi: nó thêm 576 B chunk và 1 script mới vào bản local, không thêm một tính năng nào lên web.
- Đề xuất: không đổi (Điều hành đưa "đóng PR #3/#4/#5 thừa + 1 PR merge đã kiểm chứng" vào backlog hạng cao; sau merge chạy ngay checklist đo máy thật — nay là 31 mục — trước khi quảng bá tay).

**N-2. (Còn nguyên, đã kiểm lại code thật trong phiên này) Đồng ý camera ghi theo trình duyệt, không theo học sinh/phụ huynh.**
- Vị trí: `src/packaging/cameraConsent.ts` (đọc lại trong phiên này); `docs/privacy/CHINH_SACH_DU_LIEU.md:34,73`.
- Bằng chứng mới trong phiên: V33 không chạm file nào liên quan đồng ý — lỗ hổng giữ nguyên 100%. Xem §(c) đầy đủ.
- Đề xuất: không đổi (V37 theo Phiên 02 §4: cờ theo phiên + checkbox phụ huynh + i18n + tài liệu giáo viên; S-11 quy trình đổi học sinh là việc "chờ người").

**N-3. (Còn nguyên) Chưa có số đo nào trên tay thật / máy thật / lớp thật.**
- Cập nhật: bảng "chưa đo" tăng 28 → **31 mục** (3 mục mới D-29–D-31 từ V33 §6). Không mục nào đổi trạng thái sau V33 — chưa mục nào đo được.
- Đề xuất: không đổi (1 buổi đo trên máy trường yếu nhất + 5–10 học sinh thật sau merge, trước mọi tuyên bố "đạt"; ưu tiên D-23–D-28 (xoay WF-07) + D-29–D-31 (kệ, mới từ V33) + kiểm N-5b bằng tay thật).

**N-4. (Còn nguyên, đã kiểm lại hằng số trong phiên này) Máy yếu bị loại khỏi đúng tính năng 2 tay làm nên "Iron Man" — cổng 40 ms chưa đo, nấc cuối 15 Hz chưa chứng minh dùng được.**
- Vị trí: `src/hand-tracking/handMath.ts:941,943` (grep trong phiên này — vẫn 40 ms / 5 s); `:1255–1257` (nấc cuối 150 ms / 2 s); `src/i18n/vi.ts:314` (toast "máy yếu" không đổi).
- Thêm lưu ý từ V33: V33 không chạm gì tới cổng 2 tay hay degrade — học sinh máy yếu vẫn không có xoay tay dù A2 đã xong; tuyên bố "V33 xong" phải luôn kèm "trên máy qua cổng 2 tay" khi nói về tay.
- Đề xuất: không đổi (đo và công bố "% máy trường qua cổng 2 tay" sau buổi đo; tài liệu giáo viên ghi rõ máy yếu → chỉ 1 tay + chuột, vẫn học đủ bài).

**N-5. (Chia đôi sau V33 — N-5a ĐÃ ĐÓNG ở tầng logic, N-5b CÒN NGUYÊN) "WF-11 hoàn toàn bằng tay" vẫn chưa đúng: lấy dụng cụ từ kệ xuống bàn và châm lửa đèn cồn vẫn bắt buộc chuột.**
- **N-5a — ĐÃ ĐÓNG (ở tầng logic, chờ kiểm tay thật D-29–D-31):** `src/hand-tracking/handSession.ts:292–335` (`findNearestHandTarget` lọc kệ/ẩn ở `:305–306` và nhánh cầm lại `:325`), `:950–957` (nhánh landed đổi slot qua `commit-slot`), `src/App.tsx:2708` (`case 'commit-slot'`), `:2559` (wrapper `commitHandSlot`); script mới `scripts/verify-vong33-a2-shelf.ts` 73 PASSED. Hành vi mới: pinch gần kệ → toast trung thực "Tay chưa chạm thiết bị nào" thay vì cầm nhầm.
- **N-5b — CÒN NGUYÊN, nay là rào cản tay duy nhất còn lại của WF-11:** `src/three-runtime/LabViewport3D.tsx:16176` (nút DOM `onClick` → `'toggle-burner-flame'`), `src/components/student/StudentBottomPanelsRow.tsx:282, 905, 1135` (`onClick={onQuickIgniteBurner}`), `src/App.tsx:4221` (handler), `:5369` (nhánh action), `:6988` (prop); `src/hand-tracking/handSession.ts:737–762` (tap tay chỉ chọn vật / mở hướng dẫn); grep HandEvent → quick-action = 0 kết quả; grep `quick` trong `src/hand-tracking/` = 0 kết quả.
- Đề xuất: N-5a đóng ở tầng logic, còn lại kiểm tay thật (D-29–D-31); N-5b giữ nguyên backlog #18 (cần thiết kế tap → quick-action trước); **thêm mục mới cử chỉ lấy đồ từ kệ vào backlog ngay sau N-5b** (xem §(a)).

**N-6. (MỚI — Phiên 04) Tap lên vật trên kệ nay im lặng hoàn toàn — học sinh tưởng tap hỏng.**
- Vị trí: `src/hand-tracking/handSession.ts:737–762` (nhánh `tap` gọi `findNearestHandTarget`, đã bị lọc kệ từ V33) — `if (!target) return { state, effects: [] };` (`:749`): không effect nào, không toast nào.
- Hành vi hiện tại: trước V33, tap lên vật kệ chọn được vật đó (rồi tap lần nữa mở hướng dẫn); sau V33, tap lên vật kệ **không làm gì cả** — không chọn, không toast, không mở hướng dẫn. Trong khi pinch (grab) lên cùng vật kệ thì có toast giải thích "Tay chưa chạm thiết bị nào" (`handSession.ts:576`).
- Hành vi đúng: tap lên vật kệ cũng phải có phản hồi nhìn thấy được — tối thiểu là toast giải thích như pinch ("Đồ còn trên kệ — lấy xuống bàn bằng chuột"), hoặc chọn vật kệ để xem tên/hướng dẫn mà không cầm được (phương án này còn là tiền đề cho cử chỉ tap-đúp ở §a3 phương án 2).
- Tác động lớp học: học sinh tò mò tap vật trên kệ để xem đó là gì sẽ thấy tap "hỏng"; giáo viên khó phân biệt "tap hỏng" với "tap cố tình không làm gì". Nhẹ hơn N-5b (không chặn workflow nào — chỉ là phản hồi), nhưng là **hồi quy về mặt giao tiếp do chính V33 gây ra** (trước V33 tap kệ có phản hồi).
- Đề xuất: sửa cùng vòng với cử chỉ lấy đồ từ kệ (§a — mục mới #19) hoặc cùng vòng N-5b, vì cả hai đều cần quyết định "tap lên vật kệ nghĩa là gì". Không tách vòng riêng cho N-6. Nếu Điều hành muốn sửa nhanh: chỉ thêm toast vào nhánh tap khi không có target mà có vật kệ trong tầm (1–2 dòng + test), không đổi nghĩa tap.

### NÊN SỬA

**S-1–S-8. (Còn nguyên từ Phiên 01/02 — tóm tắt, không viết lại)**
| # | Nội dung | Trạng thái sau Vòng 33 |
|---|---|---|
| S-1 | Hiệu chuẩn theo phiên tốn thời gian đầu tiết; tay trẻ em lệch Z nếu bỏ qua | Còn nguyên; V33 không chạm hiệu chuẩn |
| S-2 | HUD `?perf=1` là công cụ dev, không giúp giáo viên chẩn đoán máy yếu | Còn nguyên |
| S-3 | Không có hướng dẫn ánh sáng / đặt máy / tư thế tay trong app | Còn nguyên |
| S-4 | Tay trái / dấu Z / dấu xoay chưa xác minh — học sinh thuận tay trái rủi ro cao nhất | Còn nguyên; nay có thêm D-25 (dấu xoay) + D-29–D-31 (kệ) — vẫn chưa đo |
| S-5 | INT-11 chờ giáo viên duyệt (3/15 NGSS, `gdptCode` trống, không cơ chế duyệt) | Còn nguyên, không có gì mới (V33 không chạm `curriculumMap.ts`) |
| S-6 | Mini preview 96×72 + thẻ hướng dẫn thu thành pill — có thể không thấy tay để sửa tư thế | Còn nguyên |
| S-7 | Chunk chính còn dư ít — trần deploy tới gần | Còn nguyên, số cập nhật: dư **50.936 B** (was 51.512 B; V33 +576 B). Chưa phải blocker, nhưng biên thu hẹp 3 vòng liên tiếp (GĐ5 57.151 → V31 56.462 → V32 51.512 → V33 50.936 B). Plan A/C tách chunk vẫn là dự phòng khi biên < 20 KB. |
| S-8 | Toast "máy yếu" + degrade một chiều làm học sinh bối rối | Còn nguyên; câu toast không đổi (`vi.ts:314`) |

**S-9. (Còn nguyên, nay làm được một nửa — xem §(d)) Chưa có ma trận WF×tay: 13/15 workflow chưa từng rà từng bước bằng tay.**
- Cập nhật sau V33: rà WF-07 ở **tầng logic** vẫn làm được ngay (A2 không chạm đường xoay — `decideRotateTarget` đã lọc kệ từ trước, `handMath.ts:1534`); ma trận phải thêm cột "bước mở bài (lấy đồ từ kệ)" với đáp án sau V33 là **"không làm được bằng tay — cần chuột"** (trước V33 là "cầm nhầm"); WF-11 s1 nay có bằng chứng test khóa (73 check V33 §4). 12 workflow còn lại vẫn chưa rà; WF-11 s1 (V31+V33) và WF-10 s2 (B3) là 2 workflow duy nhất có bằng chứng từng bước.
- Chưa thể chốt ma trận cho WF-07 cho tới khi D-23–D-28 được đo bằng tay thật.

**S-10. (Còn nguyên, cần cập nhật 2 chỗ sau V33 — xem §(d)) Chưa có kịch bản 2 phút đầu tiết + tài liệu giáo viên cho tiết dùng tay.**
- Vị trí: không có file tài liệu giáo viên nào cho tiết tay.
- Cập nhật sau V33: thêm bước lấy đồ bằng chuột + câu giải thích "tay không cầm được đồ trên kệ, pinch gần kệ báo 'chưa chạm thiết bị nào' không phải tay hỏng"; giữ nguyên bước 0 bằng chuột (N-5b còn nguyên) + câu cảnh báo xoay chưa kiểm cảm giác cho tiết WF-07.
- Đề xuất: cập nhật tài liệu giáo viên cùng đợt merge (doc, không code); không cần vòng code riêng.

**S-11. (Còn nguyên — bổ sung cho N-2) Cờ đồng ý theo phiên vẫn để lọt trường hợp đổi học sinh trong cùng tab chưa đóng.**
- Không đổi sau V33. Giữ phạm vi V37 như cũ; quy trình đóng tab/xóa dữ liệu khi đổi học sinh là việc "chờ người", đưa vào tài liệu giáo viên (S-10).

**S-12. (ĐÃ ĐÓNG MỘT PHẦN LỚN nhờ mục doc có tên của V33 — còn lại 2 đuôi nhỏ) Tuyên bố cũ + đặc tả trỏ sai địa chỉ sau refactor.**
- **Đã đóng trong V33** (đã kiểm chứng bằng đọc lại trong phiên này): roadmap `HAND_ROADMAP_IRONMAN.md` §5 dòng 414 nay viết đúng "WF-11 s1 làm được bằng tay khi dụng cụ đã ở trên bàn, đèn đã châm — Vòng 33 đóng N-5a: … lấy đồ từ kệ xuống bàn và châm lửa (N-5b) vẫn cần chuột"; doc V31 §4 đã thêm mục "Giới hạn phạm vi (đính chính ở Vòng 33)"; doc V32 đã bổ sung 2 dòng giới hạn bằng chứng (§6 mục 3), trường ctx thứ 4 `pullRedockVerdict` (§3.3), nhãn "ảnh chụp lúc thiết kế" (doc thiết kế §8); doc V33 §5.1–§5.4 đính chính các địa chỉ chết trong biên bản Phiên 02 §4.
- **Còn lại 2 đuôi nhỏ (không phải vòng code):** (a) câu "hoàn toàn bằng tay" vẫn còn trong MEMORY.md — doc V33 §5.3 ghi rõ MEMORY.md do main quản, ngoài phạm vi V33, parent ghi nhận để sửa khi cập nhật memory (chờ main, không phải vòng hội đồng); (b) vòng doc đầy đủ sau V35 vẫn còn nguyên phạm vi (GOAL.md, PDF v3, space, G8, bảng verdict, số PASS cũ, số dòng GĐ1/GĐ2) — V33 chỉ xử lý phần drift chặn V33, như quyết định Phiên 03 §3 đã chốt.
- Ghi nhận mặt tốt: doc V33 §5.5 làm rõ phạm vi N-5a ngay trong doc vòng (tránh đọc nhầm "A2 mở khóa bước lấy đồ") — thực hành tốt, nên giữ làm chuẩn: mọi doc vòng từ nay phải có mục "làm rõ phạm vi — cái gì KHÔNG làm" như §5.5.

**S-13. (Còn nguyên, nay thêm 3 mục chưa có chủ) Các mục "chưa đo" mới chưa vào checklist buổi đo (GĐ4 §7).**
- Vị trí: `docs/implementation/INTL_VONG33_A2_SHELF.md` §6 (3 mục cảm giác kệ) — chỉ nằm trong doc vòng, chưa được đưa vào checklist đo máy thật (GĐ4 §7) hay bảng "chưa đo" chung.
- Cập nhật phiên này: 3 mục D-29–D-31 đã đưa vào bảng "chưa đo" dưới (tổng 31 mục); còn lại là đưa chúng vào checklist buổi đo sau merge với tiêu chí pass/fail viết trước (vd. "pinch gần kệ 10 lần → 0 lần toast 'Đang cầm…'"; "vật bị đưa lên kệ giữa lúc cầm, buông xuống bàn 5 lần → 5 lần ở lại bàn, tỉ lệ 1:1").
- Đề xuất: Điều hành đưa D-29–D-31 vào checklist buổi đo khi quyết định phiên này (doc, không code); không để chúng chỉ sống trong doc V33 rồi bị quên khi làm V34–V35. Lưu ý: D-21 (WF-11 trọn vẹn bằng tay) nay phải tính cả bước mở bài mới — kỳ vọng sau V33: mở bài lấy đồ bằng chuột, s1 bằng tay, s2–s3 kẹt ở châm lửa (N-5b).

### GHI CHÚ

**G-1–G-5. (Còn nguyên từ Phiên 01)** — Chuột/chạm/bàn phím vẫn làm được mọi workflow (giữ parity); bộ ba an toàn buông nhẹ + grace 300 ms + `findFreeBenchLanding` giữ nguyên; hai tay cùng nhãn + One Euro β = 0 chưa tune (đúng là giữ β = 0 khi chưa đo); hoãn Web Worker là đúng; phân biệt rubric C-20 đã duyệt vs INT-11 chưa duyệt.

**G-6. (Còn nguyên) Vòng 33 không làm khó hơn bằng chuột — đã kiểm.** V33 không sửa đường dock chuột, guard, hay solver; wrapper mới `commitHandSlot` không reconcile (như wrapper góc) và chỉ chạy cho effect tay. Không workflow nào khó hơn bằng chuột sau V33.

**G-7. (Còn nguyên, nay có mẫu mới) Vì sao N-5a nay bị test bắt được: fixture kệ→bàn viết trên reducer thuần.** Bài học Phiên 02–03 đã thành hiện thực: script V33 viết fixture kệ→bàn trên `handSession.ts` (FakeApp mô hình đúng 2 nhánh App liên quan: reconcile kệ + scale-restore) và khóa được cả đối chứng (bỏ qua commit-slot → reconcile kéo về kệ). Mẫu này nên dùng lại cho cử chỉ lấy đồ từ kệ (§a) và N-5b.

**G-8. (Còn nguyên) `place` vs `release` lên lưới: cùng verdict, chỉ khác cảm giác.** Chưa đo (D-19).

**G-9. (Còn nguyên) Cốc thả lệch → modal Socrates HEATER_NO_PROTECTION là hành vi dạy học có chủ ý, không phải bug.** Chưa đo cảm giác học sinh (D-22).

**G-10. (Còn nguyên) V33 giữ nguyên hành vi rơi đồng thời 2 vật (không lơ lửng) — tốt cho lớp học, nhưng là hành vi giữ nguyên, không phải tính năng mới.**
- Vị trí: `src/hand-tracking/handSession.ts` (`drops: Record<string, HandSessionDrop>`), hồi quy V33 §8 (V32 89, V30 256 giữ nguyên số). Không cần tuyên bố gì thêm — chỉ ghi nhận để phiên sau không "sửa" mất.

**G-11. (Còn nguyên) KT-02 đã được kiểm chứng lại — còn nguyên, không tệ hơn, không sửa.**
- Vị trí: doc V33 §2.3 — "KT-02: không sửa — vòng riêng; V33 không làm tệ hơn (drop session vẫn kết thúc lặng lẽ khi instance biến mất, không throw)".
- Ý nghĩa lớp học: không đổi so với Phiên 03. Mục kiểm bằng tay thật cho KT-02 (cầm lại/xóa vật trong lúc rơi) vẫn chờ vòng riêng, không nằm trong bảng 31 mục dưới.

**G-12. (Còn nguyên) Chunk tăng 576 B sau V33 — biên còn 50.936 B, chưa phải blocker nhưng cần theo dõi.**
- Số: 997.064 B (V32) → 997.640 B (V33). Vòng nhỏ mà vẫn tăng ~0,6 KB (2 điều kiện lọc + effect `commit-slot` + wrapper). Nếu V34–V35 mỗi vòng tăng tương tự, biên sẽ xuống dưới 49 KB trước vòng doc — Điều hành nên nhắc parent đo chunk sau mỗi vòng (đã là checkpoint chuẩn) và cân nhắc Plan A/C tách chunk khi biên < 20 KB.

**G-13. (MỚI — Phiên 04) V33 để lại một giới hạn trung thực trong comment code: các tick rơi giữa chừng vẫn chỉ commit-position nên reconcile tạm kéo vị trí logic về kệ.**
- Vị trí: comment trong `src/hand-tracking/handSession.ts` quanh `:939–948` (khối `shelfLanding`): "các tick rơi giữa chừng (chưa landed) vẫn chỉ commit-position nên reconcile tạm kéo vị trí logic về kệ — vô hại (mỗi tick bị supersede bởi tick sau; tầng trực quan theo tay, không đọc vị trí logic; chỉ tick landed mới quyết định trạng thái cuối)".
- Ý nghĩa lớp học: theo doc thì vô hại ở tầng logic, nhưng **tầng trực quan trong lúc rơi có nhấp nháy không thì chưa ai nhìn** — đó chính là D-31 (xem bảng dưới). Ghi nhận để phiên sau không "sửa" vội bằng cách phát commit-slot mỗi tick (sẽ làm to effect stream) khi chưa đo D-31.

---

## Bảng "chưa đo" — cập nhật (31 mục)

28 mục Phiên 03 **đều còn "chưa đo"** — không mục nào đổi trạng thái sau Vòng 33. Thêm 3 mục mới từ V33 §6 (đánh dấu ★). **Tổng: 31 mục, 0 mục đã đo được.**

Lưu ý về trùng lặp một phần: D-29–D-31 làm cụ thể hóa D-21 (Phiên 01, "WF-11 trọn vẹn bằng tay") cho đúng trường hợp V33 vừa sửa — D-21 hỏi chung cả tiết WF-11; D-29–D-31 hỏi riêng từng hành vi kệ sau khi A2 đã đóng ở tầng logic (pinch gần kệ, vật bị đưa lên kệ giữa lúc cầm, thứ tự commit-slot → commit-position). Đếm riêng vì mỗi mục cần một bài test tay thật khác nhau; không gộp để tránh mất dấu khi đo.

| # | Mục | Mục tiêu trên giấy | Trạng thái | Cần làm (sau merge) |
|---|---|---|---|---|
| 1 | Độ trễ tay→vật | < 150 ms GPU / < 250 ms CPU | **Chưa đo** | HUD `?perf=1` trên máy trường |
| 2 | Tracking thành công | ≥ 90% sáng tốt / ≥ 75% sáng lớp | **Chưa đo** | Lớp thật, đủ cỡ tay, tay trái |
| 3 | False grab/release | < 5% / 20 lần thử | **Chưa đo** | 20 lần thử tay thật |
| 4 | Inference / render FPS | ≥ 25 / ≥ 30 fps | **Chưa đo** | Ghi tên máy + bộ số HUD |
| 5 | Ngưỡng degrade 50/100/150 ms | Máy yếu vẫn dùng được | **Chưa đo** | Kích hoạt nấc cuối trên máy yếu thật |
| 6 | Cổng 2 tay 40 ms / 5 s | Biết máy nào bật được 2 tay | **Chưa đo** | Đếm % máy trường qua cổng |
| 7 | Tách trục X / cao / Z, cross-talk | Tay lên = vật lên, không trôi | **Chưa đo** | Tay thật 20 cm mỗi trục |
| 8 | Hiệu chuẩn 0,5 s | Dễ làm, Z chính xác hơn | **Chưa đo** | Học sinh lớp 6 tay nhỏ, tay run |
| 9 | Tay trái/phải, dấu Z, dấu xoay | Không ngược chiều | **Chưa đo** | Giơ tay trái, vặn 2 tay |
| 10 | Cảm giác zoom / cầm 2 tay / xoay / kéo rời | Mượt, tâm đúng, ngưỡng vừa | **Chưa đo** | Tay thật + mắt trên UI thật |
| 11 | Modal đồng ý camera, công tắc giáo viên | Bấm được, hiểu được | **Chưa đo trên UI thật** | Bấm thử vi+en trên màn thật |
| 12 | Mini preview 96×72, pill, HUD, toast "máy yếu" | Đọc được, không che nút | **Chưa đo bằng mắt** | Màn 1366×768 trường |
| 13 | INT-11 | Giáo viên duyệt | **Chưa duyệt** | Giáo viên bộ môn duyệt từng dòng |
| 14 | Chính sách dữ liệu + đồng ý phụ huynh | Nhà trường/pháp chế duyệt | **Chưa duyệt** | Văn bản ngoài app |
| 15 | "80% học sinh xong không cần hỏi GV" | Tiêu chí Vòng 15 | **Chưa đo** | Thử nghiệm lớp thật |
| 16 | Tay giúp học tốt hơn chuột | Giả thuyết Iron Man | **Chưa đo** | Đối chứng tay vs chuột + rubric C-20 |
| 17 | Mỏi tay / 45 phút giơ tay | Dùng được cả tiết | **Chưa đo** | 1 tiết thật, hỏi học sinh |
| 18 | Cảm giác đặt cốc lên lưới bằng tay | Snap 5 cm vừa tay, cốc "dính" đúng tâm lưới | **Chưa đo** | Tay thật, WF-11 trên UI thật (V31 §7) |
| 19 | `place` (nắm tay đặt nhẹ) vs `release` (buông giữ quán tính) lên lưới | Cảm giác khác nhau ra sao | **Chưa đo** | Tay thật, so sánh 2 đường thả (V31 §7) |
| 20 | Snap nhảy lên 0,093 m khi buông thấp hơn mặt lưới | Không giật | **Chưa đo** | Tay thật, buông dưới mặt lưới (V31 §7) |
| 21 | WF-11 trọn vẹn bằng tay trên UI thật | Từ mở bài tới đo xong, không chuột | **Chưa đo** | Tay thật, cả tiết WF-11 — kỳ vọng sau V33: mở bài lấy đồ bằng chuột, s1 bằng tay, s2–s3 kẹt ở châm lửa (N-5b) |
| 22 | Vật đáp cạnh đèn + modal Socrates HEATER_NO_PROTECTION khi thả lệch | Học sinh hiểu, không hoảng | **Chưa đo** | Tay thật, thả lệch cố ý (V31 §7) |
| 23 | Cảm giác vặn vừa xoay vừa di chuyển tay | Yaw không giật/lệch khi rotate + move cùng lúc | **Chưa đo** | Tay thật, vặn 2 tay đồng thời di chuyển tay (V32 §7) |
| 24 | Góc cuối sau khi buông trong lúc xoay | Góc vật giữ khớp góc tay dừng | **Chưa đo** | Tay thật, xoay rồi buông giữa chừng, so góc dừng vs góc giữ (V32 §7) |
| 25 | Dấu chiều xoay (`HAND_ROTATE_SIGN = -1`) | Vặn theo chiều kim đồng hồ → vật xoay cùng chiều | **Chưa đo** | Tay thật, vặn 2 chiều, ghi chiều vật xoay (V32 §7) |
| 26 | SLB xoay + guard WF-07 trên UI thật | Xoay tới 45° ± 2° bằng tay rồi xem guard pass và tia khúc xạ hiển thị đúng | **Chưa đo** | Tay thật, WF-07 trên UI thật (V32 §7); ghi số lần thử tới đúng góc |
| 27 | Xoay vật đang cầm 2 tay (tay 1 cầm, tay 2 chụm xoay) | Vị trí vật theo tay 1 trong lúc xoay | **Chưa đo** | Tay thật, cầm 1 tay + xoay tay 2 (V32 §7) |
| 28 | Chuyển zoom ↔ xoay (2 tay xòe → chụm lại) | Đích xoay đúng vật đang nhìn | **Chưa đo** | Tay thật, zoom rồi chụm xoay ngay (V32 §7) |
| 29 ★ | Pinch gần kệ (V33) | Không toast "Đang cầm…", chỉ toast "Tay chưa chạm thiết bị nào"; pinch vật bàn gần kệ → cầm đúng vật bàn | **Chưa đo** | Tay thật, pinch gần kệ 10 lần + pinch vật bàn gần kệ (V33 §6) |
| 30 ★ | Vật đang cầm bị chuột đưa lên kệ giữa lúc cầm (V33) | Buông xuống bàn → vật ở lại bàn, tỉ lệ 1:1, không bật về kệ | **Chưa đo** | Tay thật + chuột, 5 lần lặp (V33 §6) |
| 31 ★ | Thứ tự commit-slot → commit-position trong cùng tick (V33) | Không nhấp nháy vị trí/tỉ lệ trên viewport thật | **Chưa đo** | Tay thật + mắt trên UI thật, trường hợp D-30 (V33 §6; xem thêm G-13) |

**Ghi chú về phương pháp:** Tôi không bịa bất kỳ số đo nào trong bảng trên. Mọi con số hiệu năng trong báo cáo này đều lấy từ tài liệu (ngân sách thiết kế/mục tiêu) hoặc từ code đã đọc (grep trong phiên này), và được ghi rõ là "chưa đo" khi chưa có số đo thật. Ngoài 31 mục trên, còn 1 mục kiểm bằng tay thật cho KT-02 (cầm lại/xóa vật trong lúc rơi — vòng rơi "ma" có còn dock nhầm không): mục này thuộc vòng riêng KT-02 (backlog Phiên 02 #10), không đếm vào bảng 31 mục cảm giác.

---

## Chờ người / máy / lab — cập nhật (so với Phiên 03 §6)

- **Chờ merge/deploy (thuộc về người dùng, hội đồng không quyết):** không đổi — code Vòng 6–33 + GĐ1–GĐ5 chỉ ở local, web vẫn Batch 1 + Vòng 1–5; đóng PR #3/#4/#5 thừa + 1 PR merge; sau merge chạy checklist đo máy thật (GĐ4 §7 — nay thêm D-29–D-31).
- **Chờ đo máy thật / tay thật / lớp thật (sau merge):** bảng 31 mục "chưa đo" (28 cũ + 3 mới ★). Thêm vào checklist buổi đo: **kiểm N-5a bằng tay thật** (D-29–D-31, kỳ vọng sau V33: không còn cầm nhầm) và **kiểm N-5b bằng tay thật** (châm lửa bằng tay — kỳ vọng: không làm được cho tới khi có đường tay tới quick-action); đo cảm giác xoay sau V32 (D-23–D-28); chạy trọn WF-11 bằng tay trên UI thật (D-21, kỳ vọng mới sau V33 — xem bảng).
- **Chờ giáo viên / nhà trường / pháp chế:** không đổi + bổ sung: (1) duyệt INT-11 (giữ banner chờ duyệt); (2) duyệt chính sách camera bằng văn bản + mẫu đồng ý phụ huynh (N-2); (3) quy trình máy dùng chung — đóng tab/xóa dữ liệu trang web khi đổi học sinh (S-11); (4) kịch bản 2 phút đầu tiết + hướng dẫn ánh sáng/đặt máy (S-10) — nay thêm câu giải thích "tay không cầm được đồ trên kệ" (xem §(d)); (5) **thiết kế cử chỉ lấy đồ từ kệ (§a) và thiết kế tap → quick-action (N-5b)** — hai thiết kế này cần người quyết trước khi code, không phải việc "chờ" mà là việc "quyết".
- **Chờ lab xác nhận (bảng 28 + 1 giả định #29, Phiên 03 §6):** không đổi trong phiên này (Vòng 33 không chạm solver/giả định lab).
- **Backlog dài hạn (không phải vòng tay):** không đổi — B1 (mô hình quang học thấu kính nghiêng, WF-06), B2 (tách nhiệt kế khi bầu vượt miệng bình — chỉ khi giáo viên yêu cầu), B3 (cử chỉ rót nước cho tay, WF-10 s2). Lưu ý: B3 (cử chỉ rót) và cử chỉ lấy đồ từ kệ (§a) nay là 2 cử chỉ tay còn thiếu có tên trong hồ sơ — khi thiết kế cử chỉ kệ, nên xem chung với B3 để quy ước cử chỉ tay nhất quán (không tạo 2 họ cử chỉ khác nhau).

---

## Đề xuất gửi AI Điều hành (xếp hạng theo tác động lớp học)

1. **Thêm mục mới vào backlog ngay sau N-5b: "Cử chỉ tay lấy đồ từ kệ xuống bàn"** (xem §(a) đầy đủ): cần thiết kế trước (chọn phương án 1 "pinch giữ + kéo xuống" hay phương án 2 "tap đúp → vật tự xuống bàn" — Ứng dụng đề xuất thiết kế phương án 2 trước; kèm ngưỡng, quy ước tap, chỗ đáp khi bàn đầy, toast giải thích); làm ở local được (reducer thuần + test kệ→bàn như V33); sửa luôn N-6 (tap lên vật kệ im lặng) trong cùng vòng vì cùng quyết định "tap lên vật kệ nghĩa là gì". Thứ tự N-5b trước, cử chỉ kệ sau — với ghi chú bất đồng có thể có (xem §a4): nếu ưu tiên "số workflow được mở khóa ở bước đầu" thì đổi hai mục này cho nhau cũng hợp lý.
2. **Giữ V34 = WF-04, V35 = WF-05 bước 1 theo quyết định Phiên 03** — không có phát hiện nào trong phiên này leo hạng trên hai mục đó (N-5b và cử chỉ kệ đều cần thiết kế trước, không chen lên trước).
3. **Đưa D-29–D-31 vào checklist buổi đo sau merge (S-13):** viết tiêu chí pass/fail trước cho từng mục (vd. pinch gần kệ 10 lần → 0 lần toast "Đang cầm…"; vật bị đưa lên kệ giữa lúc cầm, buông xuống bàn 5 lần → 5 lần ở lại bàn, tỉ lệ 1:1); ưu tiên đo D-29–D-31 cùng đợt với D-23–D-28 vì chúng cùng quyết định "tay có đáng tin trong tiết thật không".
4. **Bắt đầu S-9 cho WF-07 ngay (không code, tầng logic)** — như Phiên 03 đã quyết; bổ sung cột "bước mở bài (lấy đồ từ kệ)" với đáp án sau V33 là "không làm được bằng tay — cần chuột"; trích 73 check V33 làm bằng chứng cho WF-11 s1. Không chốt tài liệu giáo viên (S-10) cho WF-07 bằng tay cho tới sau buổi đo D-23–D-28.
5. **Cập nhật S-10 (doc, không code):** thêm bước lấy đồ bằng chuột + câu giải thích "tay không cầm được đồ trên kệ" vào kịch bản 2 phút đầu tiết; có thể làm cùng vòng doc đầy đủ sau V35 hoặc cùng S-9.
6. **Sau merge, đo 1 buổi trên máy trường + tay học sinh thật** (N-3; 31 mục "chưa đo", ưu tiên D-23–D-31 mới + kiểm N-5b bằng tay thật) — chặn mọi tuyên bố "đạt". Nhắc lại: không tuyên bố nào về cảm giác kệ/xoay được đưa ra trước buổi đo này, dù V33 đã đóng N-5a ở tầng logic.

*— Hết báo cáo 04-ung-dung. AI Ứng dụng đóng góp, Phiên 04, 2026-11-27. Chỉ đọc + đánh giá; không sửa code, không git/push/merge.*
