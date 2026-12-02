# BÁO CÁO TỔNG QUAN — HỘI ĐỒNG AI CẢI TIẾN OPENLAB 3D, PHIÊN 04

**Ngày:** 2026-11-27
**Người lập:** AI Tổng quan (theo điều lệ `docs/implementation/HOI_DONG_AI_OPENLAB.md` §1.1)
**Ngôn ngữ:** tiếng Việt

## 0. Trạng thái hệ thống lúc đánh giá

- Bản sao chạy thử `~/workspace/openlab-3d-v250-run` = v2.5.0 + Vòng 1–33 + Iron Man GĐ1–GĐ5.
- Vòng 33 (A2 + N-5a) đã xong và parent đã kiểm chứng: script mới
  `scripts/verify-vong33-a2-shelf.ts` 73 PASSED, tsc 0, build 0, 69/69 script
  xanh, chunk chính 997.640 B (trần 1.048.576 B, dư 50.936 B).
- Tài liệu đầu vào đã đọc toàn bộ: điều lệ §1.1; biên bản Phiên 03
  (`hoi-dong/PHIEN_03/05-dieu-hanh-quyet-dinh.md` — backlog §2 + bất đồng §5);
  doc Vòng 33 (`INTL_VONG33_A2_SHELF.md` toàn bộ); code thật
  `src/hand-tracking/handSession.ts` (vùng `findNearestHandTarget` :292–335,
  `applySlotPatch` :211, effect `commit-slot` :261, `stepHandDrop` :867–1030),
  `src/App.tsx` (reconcile kệ :1730–1756, wrapper `commitHandSlot` :2559,
  `case 'commit-slot'` :2709, deps :2756, mẫu lọc chuột :1123); roadmap
  `HAND_ROADMAP_IRONMAN.md` (§1.1, §2.2 G8 :191, §2.3, §3.2, §5 :407–424,
  §9 :505–540); doc V31 §4–§5; doc V32 §3.3 + §6 mục 3; doc thiết kế V32 §8;
  design GĐ5 §3.2/§3.5; `GOAL.md` của goal
  `openlab-3d-v2-5-0-release-and-vercel-deployment`.
- Số test/chunk trong báo cáo này chỉ lấy từ kết quả parent đã kiểm chứng
  (Vòng 33) hoặc từ doc vòng ghi kết quả chạy thật; tôi **không chạy lại
  battery** trong phiên này (nhiệm vụ chỉ đọc + đánh giá). Chỗ nào chưa đo
  thì ghi rõ "chưa đo".

**Tóm tắt số phát hiện:** 1 nghiêm trọng / 7 nên sửa / 5 ghi chú.
Phát hiện nghiêm trọng nhất: **doc drift còn lại vẫn đủ lớn để người làm
Vòng 34 đọc sai code** (roadmap §1.1/§3.2 + design GĐ5 §3.2 trỏ địa chỉ đã
chết; GOAL.md đóng băng ở Vòng 17) — dù Vòng 33 đã chứng minh cơ chế mục
doc có tên chặn được phần nguy hiểm nhất và **không làm tăng thêm drift**.

---

## 1. Phát hiện mức NGHIÊM TRỌNG

### N-1. Doc drift còn lại vẫn gãy hệ tham chiếu ở 6+ điểm — người làm Vòng 34 đọc sai code nếu chỉ theo tài liệu

- **Vị trí:**
  - `docs/implementation/HAND_ROADMAP_IRONMAN.md` §1.1 (dòng ~60–80),
    §3.2 (dòng ~219–230), §2.2 G8 (dòng 191), §9 (dòng 505–540);
  - `docs/implementation/HAND_GD5_ROTATE_PULL_DESIGN.md` §3.2 (dòng ~42),
    §3.5 (dòng ~305–310);
  - `~/workspace/goals/openlab-3d-v2-5-0-release-and-vercel-deployment/GOAL.md`
    (toàn file, 19 dòng).
- **Hành vi hiện tại (đã đọc thật):**
  - Roadmap §1.1 "Có gì rồi" vẫn mô tả kiến trúc **trước lộ trình** như trạng
    thái hiện tại: "Cầm (grab): … (`App.tsx handleHandEvent`, `nearest()`)",
    "Di chuyển: Commit logic 100 ms/lần qua `handleUpdateInstanceTransform`",
    "Buông: `vy = 0, vx = vz = 0` — rơi thẳng đứng thuần túy", "Mapping trục:
    **YẾU — lỗi thiết kế**". Cả bốn đều đã sai sau GĐ1/GĐ2/Vòng 32
    (`nearest()` chết sau V32, commit đã tách trường, buông có quán tính +
    verdict, mapping đã sửa ở Vòng 26).
  - Roadmap §3.2: "Vật dưới con trỏ (nearest, bán kính 20 cm, xét cả cao) |
    `nearest()` ở `handleHandEvent`" — địa chỉ chết sau V32; đúng là
    `findNearestHandTarget` ở `handSession.ts:292–335`.
  - Design GĐ5 §3.2 (dòng ~42): "`src/App.tsx` `startHandDrop` (~:2511)" —
    `startHandDrop` chết sau V32; đúng là `stepHandDrop` trong
    `handSession.ts`. §3.5 (dòng ~305–310): "Hôm nay kênh
    `openlab:hand-drop-verdict` … chỉ verdict **ống đong**" — sai sau V30a
    (verdict gắn lại) và V31 (verdict lưới).
  - Roadmap §9: bảng "file sẽ đổi theo phase" không có nhãn thời điểm —
    đọc như việc sắp làm, trong khi GĐ1–GĐ5 đã làm xong; dòng cuối "Không đổi
    trong toàn lộ trình: guard WF-01–WF-15" **sai** — guard WF-11 s1 đã đổi
    ở Vòng 13 (3 điều kiện stack s1g–s1k) và Vòng 23/31 không đổi guard
    nhưng V13 đã đổi.
  - `GOAL.md` đóng băng ở "Status (2026-11-27 sáng, đã kiểm chứng)": chỉ tới
    Vòng 17 bước (1), "Vòng 6–16 CHƯA đẩy lên GitHub (đang tạm dừng)";
    không một dòng nào về Vòng 18–33 hay GĐ1–GĐ5. Mục "Còn chờ" cũng lỗi
    thời: "Follow mechanism: chờ user trả lời 6 câu hỏi UX" (đã trả lời,
    làm ở Vòng 23), "Rubric C-20: chờ user duyệt số" (đã duyệt, Vòng 24).
  - Tiêu đề GĐ1–GĐ4 (roadmap :335, :360, :375, :392) **không có nhãn trạng
    thái**, trong khi GĐ5 (:407) có "(**ĐÃ LÀM** …)". Người đọc không phân
    biệt được GĐ1–GĐ3 (đã làm) với GĐ4 (chưa đo thật xong).
- **Hành vi đúng:** mọi địa chỉ code trong tài liệu hiện hành trỏ đúng file
  đang chứa code; mọi bảng trạng thái ghi rõ thời điểm chụp + trạng thái
  hiện tại; GOAL.md phản ánh đúng Vòng 33.
- **Đề xuất sửa (cho vòng doc, không phải vòng code):** vòng doc đầy đủ sau
  V35 xử lý toàn bộ nhóm này theo checklist Phiên 03 §2 #6 — gắn nhãn
  "ảnh chụp trước lộ trình / lúc thiết kế" cho §1.1, §3.2, §9 và design GĐ5
  §3.2/§3.5 (hoặc sửa địa chỉ đúng), thêm nhãn ĐÃ LÀM/CHƯA XONG cho GĐ1–GĐ4,
  sửa câu "Không đổi … guard WF-01–WF-15", cập nhật GOAL.md tới Vòng 33.
  Xem thêm §4 về thời điểm vòng doc.
- **Vì sao vẫn xếp nghiêm trọng (dù V33 đã chặn phần nguy hiểm nhất):**
  drift còn lại không còn chặn **người làm V33** (mục doc có tên đã xử lý
  đúng các file V33 chạm), nhưng vẫn chặn **người làm V34/V35** nếu họ tra
  cứu roadmap §1.1/§3.2 hay design GĐ5 §3.2 để hiểu đường rơi tay — họ sẽ
  mở `App.tsx handleHandEvent` / `startHandDrop` vốn không còn tồn tại.
  Đây đúng là bậc drift "đọc sai code" mà Phiên 03 §1.3.1 đã phân biệt với
  bậc "đọc sai trạng thái".

---

## 2. Phát hiện mức NÊN SỬA

### S-1. Roadmap §2.2 G8 (dòng 191): "tay trái giữ, tay phải kéo" mâu thuẫn với Vòng 30a

- **Vị trí:** `HAND_ROADMAP_IRONMAN.md:191` — cột GĐ5: "Xoay vật 2 tay /
  kéo rời bộ phận: tay trái giữ, tay phải kéo".
- **Hành vi hiện tại:** kéo rời ở Vòng 30a là **1 tay** (kéo vật con ra khỏi
  vật cha bằng tay đang cầm; tay thứ hai chỉ dùng cho xoay GĐ5). Câu trong
  bảng từ vựng mô tả kéo rời như thao tác 2 tay.
- **Hành vi đúng:** "G8 chụm 2 tay → xoay vật; kéo rời: 1 tay kéo vật con
  ra khỏi vật cha (Vòng 30a)".
- **Đề xuất sửa:** sửa 1 dòng trong vòng doc (thuộc nhóm "từ vựng G8" của
  backlog Phiên 03 §2 #6); đồng thời kiểm tra các chỗ khác còn mô tả kéo
  rời 2 tay.

### S-2. Doc V31 §5 vẫn trích cách đếm tổng PASS cũ 3.103 (đã bị chốt là không trích được)

- **Vị trí:** `INTL_VONG31_HAND_GAUZE_DROP.md:59` — "Toàn bộ battery: 67/67
  script verify exit 0, **3.103 PASS**, 0 FAIL, 3 SKIP (3.049 + 54 Vòng 31…)".
- **Hành vi hiện tại:** con số 3.103 theo phép cộng baseline cũ; quyết định
  Phiên 03 §0 đã chốt cách trích chuẩn là "68/68 script exit 0, 0 FAIL;
  2.980 PASSED (định dạng chuẩn) + 424 + 4 script không có tổng" và
  "3.049 / 3.103 KHÔNG trích dẫn làm tổng số check PASS trong tài liệu
  chính thức nữa". Doc V31 có kèm lưu ý về cách đếm (giảm nhẹ), nhưng con
  số 3.103 vẫn nằm ở vị trí trích dẫn chính của §5.
- **Hành vi đúng:** §5 chỉ trích "67/67 script exit 0, 0 FAIL" + số check
  của suite V31 (54), không cộng dồn kiểu cũ.
- **Đề xuất sửa:** vòng doc sửa 1 dòng §5 của doc V31 (giữ nguyên lưu ý về
  cách đếm như bằng chứng lịch sử). Lưu ý: doc V32 §6 mục 3 đã trích đúng
  chuẩn — đây là lỗi chỉ còn ở doc V31.

### S-3. Backlog chưa có mục "cử chỉ lấy đồ từ kệ bằng tay" (đề xuất ở doc V33 §5.5)

- **Vị trí:** backlog Phiên 03 §2 (thiếu mục); đề xuất gốc ở
  `INTL_VONG33_A2_SHELF.md` §5.5.
- **Hành vi hiện tại:** sau V33, tay **không** lấy được đồ từ kệ xuống bàn
  — đó là hành vi đúng theo phạm vi A2 (tay báo trung thực "chưa chạm thiết
  bị nào", lấy đồ vẫn cần chuột). Nhưng không có mục backlog nào ghi nhận
  khoảng trống này, nên nó có thể rơi khỏi tầm nhìn: học sinh chỉ dùng tay
  vẫn kẹt ở bước mở bài của mọi workflow có đồ gợi ý trên kệ, dù không còn
  "cầm nhầm" nữa.
- **Hành vi đúng:** backlog có 1 mục có tên (cần thiết kế cử chỉ riêng
  trước, như N-5b), để Điều hành xếp hạng cùng N-5b.
- **Đề xuất sửa:** Điều hành ghi nhận mục mới vào backlog Phiên 04 (không
  phải vòng code ngay — cần thiết kế trước, tránh bấm nhầm như N-5b).
  Không kết luận thay Điều hành về thứ hạng của mục này.

### S-4. Mid-fall: comment trong code khẳng định reconcile "tạm kéo vị trí logic về kệ — vô hại" nhưng không có test nào khóa

- **Vị trí:** `src/hand-tracking/handSession.ts:947–953` (comment trong
  `stepHandDrop`, trước `shelfLanding`); hành vi liên quan
  `src/App.tsx:1732` (nhánh kệ) + `commitHandPosition` `:2518–2530`
  (position patch rồi mới reconcile).
- **Hành vi hiện tại:** các tick rơi giữa chừng (chưa landed) chỉ phát
  `commit-position`; nếu vật đang rơi có slot `'shelf'` (bị chuột đưa lên
  kệ giữa lúc tay đang cầm), reconcile ở `commitHandPosition` sẽ ghi đè vị
  trí logic về kệ cho tới tick landed mới sửa bằng `commit-slot`. Comment
  khẳng định "vô hại (mỗi tick bị supersede bởi tick sau; tầng trực quan
  theo tay, không đọc vị trí logic; chỉ tick landed mới quyết định trạng
  thái cuối)". Trạng thái cuối đúng (đã khóa bằng test V33 §4), nhưng khẳng
  định "tầng trực quan theo tay" trong lúc rơi giữa chừng **không có test
  nào kiểm** — harness V33 §0 mô phỏng reconcile kệ + scale-restore nhưng
  các assert §4 chỉ phủ tick landed.
- **Hành vi đúng:** hoặc test khóa hành vi mid-fall (vật rơi giữa chừng
  không hiển thị ở vị trí kệ), hoặc comment ghi rõ đây là giới hạn chưa
  kiểm bằng test.
- **Đề xuất sửa:** giao cho AI Kỹ thuật xác nhận trong Phiên 04 (đây là
  phán đoán kỹ thuật, ngoài phạm vi Tổng quan): nếu trực quan thật sự theo
  tay thì chỉ cần sửa comment thành "chưa có test hành vi mid-fall"; nếu
  trực quan đọc vị trí logic thì đây là glitch hiển thị ~200–300 ms trong
  trường hợp biên (chuột đưa vật lên kệ giữa lúc tay đang cầm) và cần vòng
  sửa riêng. Tôi không đề xuất sửa code chi tiết ở đây.

### S-5. Doc V33 có 2 tham chiếu dòng lệch 1 dòng (không ảnh hưởng nội dung)

- **Vị trí:** `INTL_VONG33_A2_SHELF.md` §2.2 — "`case 'commit-slot'` trong
  `applyHandSessionEffects` (`:2708`, deps `:2756`)"; và comment code
  `handSession.ts:947` — "nhánh kệ (`App.tsx:1731`)".
- **Hành vi hiện tại:** `case 'commit-slot'` thực tế ở `App.tsx:2709`
  (deps `:2756` đúng); `if` nhánh kệ thực tế ở `App.tsx:1732` (`:1731` là
  dòng comment "0. Nếu thiết bị đang nằm trong Khu trưng bày…").
- **Hành vi đúng:** `:2709` và `:1732`.
- **Đề xuất sửa:** sửa 2 số trong doc V33 + 1 số trong comment code ở vòng
  chạm gần nhất (không cần vòng riêng). Mức độ rất nhỏ — ghi lại để vòng
  doc không phải đi tìm lại.
- **Đính chính (V37, TQ-G-2):** dòng trích `handSession.ts:947` ở trên trỏ nhầm khối comment — text "nhánh kệ (`App.tsx:1731`)" thực tế ở `:942` (khối `:947–953` là comment mid-fall khác); V34 đã sửa đúng 2 chỗ (`:209`, `:942`). Hiện hành: `if` nhánh kệ ở `App.tsx:1733` (comment mở đầu :1732); `case 'commit-slot':` vẫn :2709.

### S-6. Roadmap §5 chỉ sửa đúng 1 dòng tuyên bố; các dòng trạng thái GĐ5 khác chưa đối chiếu lại sau V32/V33

- **Vị trí:** `HAND_ROADMAP_IRONMAN.md:407–424` (mục GĐ5).
- **Hành vi hiện tại:** dòng 414–416 đã sửa đúng (xem §3 mục K-2). Nhưng
  các dòng lân cận vẫn mang diễn đạt cũ: :410 "G8 chụm 2 tay → xoay vật
  quanh trục Y (Vòng 30b)" (đúng, nhưng không nhắc KT-01/A4 đã đóng ở V32
  — thực ra :417–420 đã nhắc, tốt); :419–420 "buông trong lúc xoay giữ đúng
  góc cuối (tầng logic; vẫn cần kiểm bằng tay thật sau merge)" (đúng, có
  hậu tố). Điểm còn thiếu: mục GĐ5 không nhắc **A2/V33** ngoài dòng 414–416
  (không nhắc `commit-slot`, không nhắc tap kệ cũng bị chặn) — người đọc
  §5 không biết đường thả tay giờ đổi slot.
- **Hành vi đúng:** §5 ghi đủ: lọc kệ/ẩn ở `findNearestHandTarget` +
  `commit-slot` khi buông xuống bàn (V33).
- **Đề xuất sửa:** bổ sung 1–2 dòng vào §5 trong vòng doc (hoặc vòng code
  gần nhất chạm roadmap, theo cơ chế checklist Phiên 02 §3).

### S-7. PDF v2 §7 + space quản lý dự án — không kiểm lại được trong phiên này, trạng thái không rõ

- **Vị trí:** PDF lộ trình chuẩn quốc tế v2 §7; space "Quản lý dự án
  OpenLab 3D" (26 items C-01..C-25 + GĐ0).
- **Hành vi hiện tại:** Phiên 03 ghi hai mục này thuộc nhóm drift chưa
  kiểm; phiên này tôi cũng **không mở lại** PDF v2 §7 và space để đối
  chiếu (ngoài phạm vi đọc code/doc trong bản sao chạy thử). Không có bằng
  chứng mới cho thấy chúng đúng hay sai sau V33.
- **Hành vi đúng:** vòng doc phải mở và đối chiếu cả hai (PDF v2 §7 có cần
  bản v3 không; space có phản ánh Vòng 18–33 không).
- **Đề xuất sửa:** đưa vào checklist bắt buộc của vòng doc đầy đủ (sau
  V35); nếu Điều hành kéo vòng doc lên sớm thì đây là 2 trong các mục phải
  kiểm đầu tiên.

---

## 3. Kiểm chứng tích cực — cái gì đã đúng sau Vòng 33

### K-1. Mục doc có tên trong V33 đã làm ĐỦ — kiểm bằng đọc thật từng file

Đối chiếu quyết định Phiên 03 §3 mục 4 với file thật:

| Mục quyết định | Kiểm chứng (đọc thật) | Kết quả |
|---|---|---|
| (a) Đính chính địa chỉ các file V33 chạm | Doc V33 §2 + §5.1 ghi `findNearestHandTarget` ở `handSession.ts:292–335`, reconcile kệ `App.tsx:1730–1756` (`if` tại `:1732`, scale-restore ngay sau). Đọc code thật: hàm bắt đầu đúng `:292`; `if` nhánh kệ đúng `:1732`; `applySlotPatch` đúng `:211`; effect `commit-slot` đúng `:261`; `commitHandSlot` đúng `App.tsx:2559`; `case 'commit-slot'` ở `:2709` (lệch 1 dòng so với doc — xem S-5, không đáng kể) | **Đúng** |
| (b) Sửa tuyên bố V31/roadmap | Roadmap §5 dòng 414–416: "WF-11 s1 làm được bằng tay khi dụng cụ đã ở trên bàn, đèn đã châm — Vòng 33 đóng N-5a … lấy đồ từ kệ xuống bàn và châm lửa (N-5b) vẫn cần chuột" — đã sửa đúng câu. Doc V31 §4 (dòng 39–47): thêm mục "Giới hạn phạm vi (đính chính ở Vòng 33…)" — đúng, ghi rõ N-5a đóng / N-5b chưa có | **Đúng** |
| (c) Giới hạn bằng chứng vào doc V32 §6 | `INTL_VONG32_KT01_ROTATE_YAW.md` §6 mục 3 (dòng ~278–280): đã thêm đủ 2 giới hạn — "harness V32 không kiểm được thứ tự batching thật của React, và sync effect viewport chỉ khóa bằng check tĩnh — không có test nào assert Object3D kết thúc ở đúng yaw" — đặt đúng chỗ tuyên bố, kèm ghi chú đính chính tham chiếu "§6.3" không tồn tại | **Đúng** |
| (d) ctx thêm trường thứ 4 | Cùng doc V32 §3.3 "Đính chính 2 — ctx thêm **4** trường" (dòng ~146–153): liệt kê đủ `selectedInstanceId`, `translateFn`, `displayNameOf`, `pullRedockVerdict` + ghi rõ bản V32 ghi "3 trường" là thiếu | **Đúng** |
| (e) Nhãn "ảnh chụp lúc thiết kế" cho doc thiết kế V32 §8 | `INTL_VONG32_ROTATE_RACE_DESIGN.md` §8 (dòng ~380–386): nhãn đã gắn ở đầu bảng, ghi rõ nhiều địa chỉ đã dời sau refactor V32 + "Thứ tự hiện tại xem code, không xem bảng này" | **Đúng** |

### K-2. Bốn đính chính quyết định Phiên 03 (§5 doc V33) đều đúng — không lặp lại lỗi cũ

- Địa chỉ `nearest()` `App.tsx:2539–2572` và reconcile `App.tsx:1766–1793`
  trong biên bản Phiên 02 §4 đều đã chết — doc V33 §5.1 ghi đúng, và code
  thật xác nhận địa chỉ mới (`handSession.ts:292–335`, `App.tsx:1730–1756`).
- "2 đính chính nhỏ của doc V32" thực ra là 3 mục (4c, 4d, 4e) — doc V33
  §5.2 ghi đúng, đã làm đủ cả 3 (xem K-1).
- Câu "hoàn toàn bằng tay" KHÔNG nằm trong doc V31 — kiểm bằng grep toàn
  bộ `docs/implementation/`: câu đó không còn trong doc V31 hay roadmap §5
  hay `MEMORY.md` (parent đã sửa MEMORY.md). Các lần xuất hiện còn lại đều
  **không phải tuyên bố hiện hành**: hồ sơ phiên cũ Phiên 01/02 (ảnh chụp
  lịch sử, đúng là để nguyên) và `INTL_VONG31_AUDIT_DESIGN.md:33` về
  **WF-10 s2** (thiếu cử chỉ pour — phạm vi khác, vẫn đúng).
- Tham chiếu "doc V32 §6.3" không tồn tại — doc V33 §5.4 ghi đúng; tuyên bố
  nằm ở §6 mục 3 và đã sửa tại đó (K-1 mục c).
- Làm rõ phạm vi N-5a (doc V33 §5.5): "A2 mở khóa bước lấy đồ" được đính
  chính đúng — A2 chỉ đóng cầm nhầm, không cho tay lấy đồ từ kệ. Đây là
  đính chính quan trọng nhất về mặt trung thực tuyên bố.

### K-3. Nhất quán tổng thể sau V33: refactor V32 + lọc A2 + effect `commit-slot` không làm lệch code/doc

- **Lọc A2 đúng mẫu có sẵn:** 2 điều kiện `continue` ở
  `handSession.ts:305–306` (`!visible`, slot `'shelf'`) khớp đúng mẫu lọc
  chuột `App.tsx:1123` (`.filter((i) => i.visible &&
  i.instanceState.attachmentSlot !== 'shelf')`) — tay và chuột nay cùng
  một luật "vật nào cầm được". Nhánh cầm lại < 300 ms (`:325`) có guard
  tương đương — không có đường nào lọt vật kệ/vật ẩn.
- **Không lọc quá tay:** `inside-vessel` / `balance-pan` vẫn cầm được —
  kéo rời Vòng 30a giữ nguyên. `tap` dùng chung hàm nên tap kệ cũng không
  chọn gì — nhất quán, không tạo ngoại lệ tap-vs-grab.
- **Effect `commit-slot` theo đúng mẫu V32:** reducer thuần phát effect,
  App áp effect qua wrapper không reconcile (`commitHandSlot` `:2559`,
  deps `:2756` gồm đủ `commitHandSlot`), thứ tự `commit-slot` trước
  `commit-position` trong cùng tick (handSession.ts `:956–961`). Ranh giới
  "có verdict thì không đổi slot" đúng: dock effect đã đặt slot dock.
- **Thứ tự đáp tay 5 tầng còn nguyên vẹn:** trong `stepHandDrop`, chuỗi
  tâm dock `handVerdict > handRedock > handGauze > curX` (R10 lái /
  quán tính cũ) tại `:933–940` và chuỗi dock khi landed `handVerdict
  (inside-vessel) > handRedock > handGauze` tại `:980–1024` khớp đúng thứ
  tự ống đong > gắn lại > lưới > R10 > cũ của doc V31 §3. V33 không đổi
  một dòng nào trong chuỗi này — chỉ chèn `commit-slot` trước
  `commit-position` khi landed không verdict.
- **Vòng 33 không phá vòng cũ:** hồi quy trong script V33 §8 (V32 89, V31
  54, V30 256, V26 126, V27 114, V28 66, V29 92, hand-tracking 31, V16
  cylinder-drop 50, V16 hand-hardening 30, i18n 256) + checkpoint đầy đủ
  (tsc 0, build 0, 69/69 script xanh, chunk 997.640 B, +576 B so với V32)
  — theo parent kiểm chứng. Không có lỗi code mới do V33 gây ra ở tầng
  tôi rà được.
- **Toast thất bại trung thực:** pinch gần kệ không còn toast "Đang cầm…"
  giả; toast "Tay chưa chạm thiết bị nào — đưa tay tới gần một thiết bị rồi
  chụm lại" đúng ở `handSession.ts:576`.
- **V33 không làm tăng drift:** V33 không dời code sang file khác ngoài
  việc thêm `applySlotPatch` + effect `commit-slot` trong cùng 2 file đã
  ghi địa chỉ (handSession.ts, App.tsx); 5 chỗ quyết định Phiên 03 sai đã
  được đính chính ngay trong doc V33 thay vì để lại cho vòng sau.

### K-4. Các vòng đã làm vẫn khớp nhau (đối chiếu chéo)

- V23 (follow) + V25 (chỗ đáp trống) + V29 (R10) + V30a (gắn lại) + V31
  (verdict lưới) + V32 (tách module) + V33 (lọc kệ + đổi slot): đường thả
  tay là một chuỗi duy nhất, mỗi vòng chỉ thêm 1 tầng mà không viết lại
  tầng cũ — bằng chứng là thứ tự 5 tầng còn nguyên (K-3) và hồi quy V33
  §8 xanh toàn bộ các suite tay từ V26 tới V32.
- Tuyên bố "WF-11 s1 làm được bằng tay khi dụng cụ đã ở trên bàn, đèn đã
  châm" nay **khớp code**: lọc kệ (V33) + verdict lưới (V31) + R10 (V29) +
  guard s1k (V13) — không còn khoảng trống nào giữa tuyên bố và code ở
  bước s1.

---

## 4. Ghi chú

### G-1. Vòng doc đầy đủ vẫn sau V35 — còn đúng không sau V33?

**Ý kiến của tôi: còn đúng, KHÔNG kéo vòng doc lên sớm hơn — với 3 lý do
cụ thể + 1 điều kiện kích hoạt.**

1. **V33 chứng minh cơ chế containment hoạt động:** mục doc có tên đã chặn
   đúng phần nguy hiểm nhất của drift (địa chỉ file V33 chạm + tuyên bố
   V31/roadmap + 3 đính chính doc V32) và đã kiểm chứng đủ (K-1). Phần
   drift còn lại (N-1) chặn người **đọc** hiểu sai trạng thái/code, không
   chặn người **làm** V34/V35 nếu mỗi vòng đó cũng kèm mục doc có tên như
   V33.
2. **V33 không làm tăng drift (0 địa chỉ mới chết):** điều kiện mà Phiên 03
   §5.1 đặt ra để xem xét kéo vòng doc lên sớm ("nếu drift tiếp tục tăng
   nhanh ở V34–V35") **chưa xảy ra** ở V33. Kéo doc lên ngay bây giờ sẽ trì
   hoãn WF-04 (workflow không thể bắt đầu trong app thật — Chuyên môn xếp
   #1) mà không mở khóa thêm thao tác nào cho lớp học.
3. **V34/V35 đã có phạm vi code chốt và nhỏ:** WF-04 (đổi nhãn + fail
   trung thực + sửa OR + quét dead-asset) và WF-05 bước 1 (asset công tắc
   + guard + test) đều không dời module tay; rủi ro drift mới từ 2 vòng
   này thấp hơn hẳn V32 (refactor lớn).
4. **Điều kiện kích hoạt kéo lên sớm (đề xuất ghi vào biên bản Phiên 04):**
   nếu V34 hoặc V35 (a) dời code sang file khác, hoặc (b) phát hiện thêm
   ≥ 2 địa chỉ chết mới trong lúc làm, hoặc (c) không kèm được mục doc có
   tên như V33 — thì vòng doc đầy đủ kéo lên ngay sau vòng đó, trước vòng
   kế tiếp. Ngược lại, giữ vòng doc sau V35 như đã quyết (V36 theo backlog
   Phiên 03 §4).

**Yêu cầu kèm theo (để quyết định "sau V35" không rỗng):** V34 và V35 mỗi
vòng **bắt buộc** kèm 1 mục doc có tên như V33 (cập nhật địa chỉ đúng các
file vòng đó chạm + sửa tuyên bố vòng đó chạm + ghi rõ địa chỉ cũ nào đã
chết nếu có). Đây là bài học trực tiếp từ V32→V33, đã ghi trong biên bản
Phiên 03 §3 checklist — cần thực thi, không chỉ ghi nhận.

### G-2. Cách trích tổng PASS đã ổn định — không còn là điểm drift mới

Doc V32 §6 mục 3 đã trích đúng chuẩn Phiên 03 §0 ("68/68 script exit 0, 0
FAIL"); doc V33 §3 trích "69/69 script exit 0, 0 FAIL" + số check từng
suite, không cộng dồn kiểu cũ. Chỉ còn doc V31 §5 là điểm cũ (S-2). Vòng
doc chỉ cần sửa 1 dòng đó, không cần tranh luận lại cách đếm.

### G-3. Chunk chính còn dư 50.936 B — không phải vấn đề của phiên này, nhưng biên đang thu hẹp đều

997.640 B sau V33 (+576 B so với V32; V32 tăng 4.950 B so với V31). Mức
tăng V33 nhỏ và đúng tính chất vòng nhỏ. Ghi chú để Kỹ thuật/Ứng dụng theo
dõi: nếu V34/V35 tăng mạnh trở lại thì trần chunk có thể thành điểm chặn
trước khi vòng doc tới.

### G-4. Bảng "chưa đo" — không có mục nào đổi trạng thái sau V33 (ghi theo Ứng dụng Phiên 03)

V33 không thêm mục đo mới nào có thể đo ở local (cảm giác pinch gần kệ,
vật ở lại bàn sau khi buông, không nhấp nháy vị trí/tỉ lệ — doc V33 §6 —
đều "chỉ kiểm được bằng tay thật sau merge"). Số mục "chưa đo" giữ nguyên
28 theo Phiên 03; tôi không đếm lại độc lập trong phiên này vì đó là phạm
vi của AI Ứng dụng.

### G-5. Giới hạn của phiên rà này

- Tôi không chạy lại battery/tsc/build (nhiệm vụ chỉ đọc + đánh giá); mọi
  số kiểm định lấy từ parent kiểm chứng V33 và doc vòng.
- Tôi không rà lại nội dung khoa học của guard (phạm vi Chuyên môn), hiệu
  năng/FPS/trễ tay (phạm vi Kỹ thuật), hay khả năng dùng thật trên máy
  trường (phạm vi Ứng dụng).
- Tôi không mở lại PDF v2 §7 và space (S-7) — hai mục này cần vòng doc mở
  trực tiếp.

---

## 5. Kết luận — ưu tiên đề xuất (không kết luận thay Điều hành)

Theo góc nhìn tổng thể, sau Vòng 33:

1. **Ưu tiên đề xuất #1: giữ thứ tự V34 = WF-04, V35 = WF-05 bước 1,
   vòng doc đầy đủ sau V35 (V36)** — vì V33 đã đóng A2/N-5a ở tầng logic,
   không làm tăng drift, và WF-04/WF-05 là hai workflow chặn thật trong
   app (không thể bắt đầu / không bao giờ pass) trong khi drift còn lại
   đã có cơ chế containment (mục doc có tên mỗi vòng).
2. **Điều kiện kèm không thể thiếu:** V34 và V35 mỗi vòng bắt buộc kèm mục
   doc có tên như V33; nếu vòng nào vi phạm điều kiện kích hoạt ở G-1 mục
   4 thì kéo vòng doc lên ngay sau vòng đó.
3. **Ưu tiên đề xuất #2 (cho vòng doc V36):** xử lý nhóm N-1 trước tiên —
   roadmap §1.1/§3.2/§9, design GĐ5 §3.2/§3.5, GOAL.md, G8 (S-1), số PASS
   doc V31 (S-2) — vì đó là nhóm "đọc sai code", nặng hơn nhóm "đọc sai
   trạng thái" (PDF v2 §7, space, số dòng GĐ1/GĐ2).
4. **Mục backlog mới đề xuất ghi nhận:** "cử chỉ lấy đồ từ kệ bằng tay"
   (S-3) — cần thiết kế trước như N-5b; thứ hạng do Điều hành quyết.

**Điều kiện dừng (§3 điều lệ): CHƯA đủ "HOÀN THIỆN (local)".**
Còn phát hiện nghiêm trọng làm được ở local (N-1 — vòng doc; WF-04, WF-05,
WF-11, WF-15, N-2, N-5b theo backlog Phiên 03) và nhiều mục nên sửa. Vòng
33 đã đóng đúng 1 mục nghiêm trọng (A2/N-5a) ở tầng logic và đính chính đủ
mục doc có tên — nhưng học sinh vẫn chưa dùng được gì của Vòng 6–33 trên
web (chưa merge/push), và phần kiểm bằng tay thật/máy thật vẫn hoàn toàn
chưa đo.
