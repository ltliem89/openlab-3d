# VÒNG 40 — N-2: ĐỒNG Ý CAMERA THEO PHIÊN + CHECKBOX PHỤ HUYNH

**Quyết định:** Hội đồng AI Phiên 10 §3 (parent đã xác nhận phạm vi 2026-11-28).
**Ngày:** 2026-11-28 · **Trạng thái:** local only, chưa đẩy GitHub; web vẫn Batch 1 + Vòng 1–5.

## 0. Số thật (sau battery cuối của V40)

- Script V40: 78 PASSED / 0 FAILED / 0 SKIPPED.
- tsc: 0; build: 0; chunk chính: 1.002.088 B (trần 1.048.576 B, dư 46.488 B).
- Battery: 76/76 script verify exit 0, 0 FAIL.
- verify-i18n: 260 PASSED / 0 FAILED / 1 SKIPPED.

## 1. Phạm vi đóng băng (Phiên 10 §3) + bảng đếm dòng chạm

Quy ước đếm (theo đính chính doc V39 §2 ở V40): dòng chạm = dòng bị sửa hoặc
thêm, kể cả sửa trong-câu 0 dòng mới; file viết lại toàn bộ đếm theo diff
(số dòng `>` — dòng mới/thay đổi trong file mới).

| Mục | Dòng chạm | File |
|---|---|---|
| A1 cameraConsent.ts (viết lại: header + flag + has + record + clearLegacy) | 55 (diff `>`, 71 → 117 dòng) | `src/packaging/cameraConsent.ts` |
| A2 PrivacyPolicyModal.tsx (checkbox phụ huynh + khóa nút Đồng ý) | 25 | `src/components/modals/PrivacyPolicyModal.tsx` |
| A3 App.tsx (sessionStorage + xóa cờ cũ) | 9 | `src/App.tsx` |
| A4 i18n key parentConfirmLabel | 2 + 2 | `src/i18n/vi.ts`, `src/i18n/en.ts` |
| A5 cập nhật script V15 (KT-08-S-1: V40 chạm nội dung script khóa) | 36 | `scripts/verify-vong15-data-policy.ts` |
| A6 cập nhật script V39 (KT-08-S-1: 2 check GOAL.md) | 5 | `scripts/verify-vong39-wf04-chu.ts` |
| C1 tiêu đề tài liệu giáo viên | 1 | `HUONG_DAN_GIAO_VIEN_TAY.md` |
| C2 §2.3 (+2 câu + đính chính Δt) | 1 | `HUONG_DAN_GIAO_VIEN_TAY.md` |
| C3 §2.4 (+nửa câu biên ~285 ms) | 1 | `HUONG_DAN_GIAO_VIEN_TAY.md` |
| C4 §3 (biện pháp tạm + INT-11 + tiền đề N-2) | 3 | `HUONG_DAN_GIAO_VIEN_TAY.md` |
| D1 GOAL.md (lên Vòng 39, chốt vòng lên Vòng 40 — cùng 4 dòng sửa 2 lượt) | 4 | `GOAL.md` (ngoài repo) |
| D2 roadmap :13 | 1 | `HAND_ROADMAP_IRONMAN.md` |
| D3 grep "(V40)" doc sống | 7 | doc V35 ×4, doc V36 ×1, doc V37 ×1, ma trận ×1 |
| D4 đính chính doc V39 §2 (31→32) | 2 | `INTL_VONG39_WF04_CHU.md` |
| D5 catalog map :59 + ghi chú :60 | 2 | `WORKFLOW_CATALOG_MAP.md` |
| **Tổng** | **156 dòng chạm, 16 file** (+ 2 file mới: doc V40, script V40) | |

GOAL.md đã cập nhật.

## 2. V40-code — sửa hành vi đồng ý camera (mục A)

### A1. Cờ theo phiên (`cameraConsent.ts`)

- Cờ `ol3d_camera_consent_v1` nay ghi vào **sessionStorage** (App truyền
  `window.sessionStorage`), không còn localStorage. Đóng tab / hết phiên →
  cờ mất → lần bật sau hỏi lại; đổi học sinh trên máy dùng chung thì đóng
  tab là hỏi lại (cùng một lỗ hổng máy dùng chung).
- Cờ cũ ở localStorage (trước V40) **không còn được đọc**; khi ghi cờ mới,
  App gọi `clearLegacyCameraConsent(window.localStorage)` để xóa cờ cũ —
  không còn bản ghi đồng ý vĩnh viễn nào sót lại trên máy.
- Tên khóa `ol3d_camera_consent_v1` giữ nguyên (không đổi key).

### A2. Checkbox xác nhận phụ huynh (UD-10-S-5)

- Vấn đề gốc: chữ modal đòi đồng ý của học sinh + cha mẹ/người giám hộ
  (NĐ 13/2023 Điều 20) nhưng hành vi ghi cờ chỉ cần 1 cú nhấp của chính
  học sinh.
- Sửa ở tầng hành vi, **không sửa chữ modal** (chữ đã đúng luật):
  `PrivacyPolicyModal` variant `consent` thêm checkbox
  `privacy.parentConfirmLabel` ("Tôi là cha/mẹ/người giám hộ của học sinh
  và đồng ý cho em dùng camera để nhận diện bàn tay."); nút "Tôi đồng ý"
  bị khóa (`disabled={!parentConfirmed}`) cho tới khi tick checkbox; handler
  còn chặn thêm (`parentConfirmed && onConsent?.(true)`).
- Checkbox reset mỗi lần mở modal (`useEffect` theo `isOpen`) để học sinh
  sau (máy dùng chung) không thừa hưởng tick của người trước.
- Phòng thủ 2 lớp: module `recordCameraConsent` CHỈ ghi cờ khi
  `opts.parentConfirmed === true` (không có thì trả `false`, không ghi gì);
  `hasCameraConsent` CHỈ công nhận cờ có `parentConfirmed === true` — cờ
  cũ trước V40 (không có trường này) không được công nhận → hỏi lại.
- Cờ mới: `{ v: 1, consentedAt: <ISO>, parentConfirmed: true }` (không PII).

### A3. Công tắc giáo viên — giữ nguyên

- `isTeacherCameraDisabled` / `setTeacherCameraDisabled` không đổi (vẫn
  localStorage trên máy giáo viên); giới hạn đã biết giữ nguyên (chỉ khóa
  máy giáo viên, KHÔNG phải chính sách phía máy chủ). App vẫn chặn bằng
  công tắc trước cổng đồng ý.

### Sửa kề bên (ghi rõ, không giấu)

- **Doc V36 :116 "A3 (V41)" → "A3 (V43)":** 1 từ trong cùng dòng D.3.
  Lý do: sau khi D.3 đổi "WF-05 bước 2 (V40)" → "(V41)" trong dòng này,
  dòng đó liệt kê 2 vòng khác nhau cùng số V41. A3 nay là V43 (Phiên 09
  chèn vòng solver V42; backlog Phiên 10 §2: V43 A3). Không phải điểm mở —
  chỉ sửa để dòng không tự mâu thuẫn.
- **Tài liệu giáo viên §3, bullet N-2 — sửa tiền đề (1 dòng, trong C.4):**
  bullet cũ viết "đồng ý camera hiện theo máy, không theo phiên, chưa có
  checkbox phụ huynh" — tiền đề này SAI ngay sau khi code V40 đổi hành vi
  (A1/A2). Sửa thành "đồng ý camera nay theo phiên (đóng tab là hỏi lại)
  và có checkbox xác nhận phụ huynh trong modal — nhưng nhà trường vẫn chưa
  duyệt bằng văn bản và chưa có mẫu đơn phụ huynh, nên chờ duyệt trước tiết
  đầu tiên dùng tay trong lớp." Ý của bullet (chờ duyệt) giữ nguyên.

### Cập nhật script khóa theo KT-08-S-1 (vòng chạm nội dung script khóa thì sửa script đó)

- `scripts/verify-vong15-data-policy.ts`: `recordCameraConsent` nay nhận
  opts `{ nowIso?, parentConfirmed }`; App đọc/ghi cờ ở sessionStorage;
  thêm key `privacy.parentConfirmLabel` (23 → 24 key); thêm check checkbox
  + nút Đồng ý bị khóa khi chưa tick (render thật) và check xóa cờ cũ.
- `scripts/verify-vong39-wf04-chu.ts` §3: 2 check GOAL.md cập nhật theo
  D.1 ("cập nhật tới Vòng 39", space "Vòng 33–39").

## 3. N-2-approval — phần CHỜ NGƯỜI (mục B, KHÔNG làm ở local)

- Nhà trường duyệt chính sách camera bằng văn bản + mẫu đơn đồng ý phụ
  huynh: **chưa có gì** — không mẫu đơn, không văn bản duyệt, không quy
  trình chính thức.
- Quy trình máy dùng chung chính thức: **chờ nhà trường duyệt**. V40 chỉ
  viết lại dòng tài liệu giáo viên §3 thành biện pháp tạm có bước cụ thể
  (xem §4); quy trình chính thức vẫn chờ duyệt.
- **V40 KHÔNG tuyên bố "xong N-2"** nếu thiếu phần duyệt. Vòng này chỉ
  xong phần **V40-code** (làm được ở local); phần **N-2-approval** vẫn mở
  và chờ người.

## 4. Tài liệu giáo viên (mục C)

- **C1 — tiêu đề :3:** "Vòng cập nhật: V37" → "Vòng cập nhật: V40",
  ngày → 2026-11-28.
- **C2 — §2.3:** +2 câu (UD-10-S-2): (a) "Nói trước cả lớp trước khi bấm
  giờ — đừng chờ thấy từng em bấm Δt nhỏ mới nói"; (b) câu trả lời chuẩn
  về điểm bước 1 ("theo rubric đã duyệt, bước chưa làm được tính 0 điểm
  — tức 1/3 điểm bài này; nhà trường đang xem lại cách tính này trước khi
  WF-04 vào pilot") — kèm đính chính chữ (CM-10-G-3): "Cảnh báo Δt ≤ 0,90 s
  hiện không hiện ở card hướng dẫn — giáo viên nói miệng khi thấy học sinh
  bấm Δt nhỏ (cảnh báo chỉ nằm trong nhật ký sự kiện nếu mở ra xem)".
- **C3 — §2.4:** +nửa câu (UD-10-S-3 + CM-10-G-2): "Chụm lại **ngay** khi
  vừa buông — đừng đợi gần hết 300 ms: buông rồi chụm ở 0,29–0,30 s vẫn
  trượt vì vật đã rơi ngoài tầm 20 cm (khoảng cách app tính đã nén chiều
  cao một nửa, nên 0,44 m rơi thật chỉ còn ~0,22 m hiệu dụng — vẫn ngoài
  20 cm)." Không đổi số 300 ms / 20 cm / 0,44 m (số code thật, không sai).
- **C4 — §3:** viết lại dòng quy trình đổi học sinh thành biện pháp tạm có
  bước cụ thể (đóng tab OpenLab 3D; nếu máy không có tài khoản riêng từng
  em, xóa dữ liệu trang web của trình duyệt đó rồi mở lại — học sinh sau
  sẽ được hỏi đồng ý camera lại từ đầu, đó là hành vi đúng, không phải
  lỗi; quy trình chính thức chờ nhà trường duyệt) + thêm địa chỉ INT-11
  ("xem bảng INT-11 trong doc V16 §4 / lộ trình chuẩn quốc tế") + sửa
  tiền đề bullet N-2 (xem §2 "Sửa kề bên").

## 5. Dọn drift đánh số (mục D)

- **D1 — GOAL.md 4 dòng (sửa 2 lượt trên cùng 4 dòng):** lượt D.1: tiêu đề
  "cập nhật tới Vòng 38" → "cập nhật tới Vòng 39"; :13 "Vòng 1–38" →
  "Vòng 1–39", "74/74" → "75/75", "Vòng 6–38" → "Vòng 6–39"; :20 "Đẩy
  Vòng 6–38" → "Đẩy Vòng 6–39"; :21 space "Vòng 33–38" → "Vòng 33–39".
  Lượt chốt vòng (theo tiền lệ): lên Vòng 40 — tiêu đề "cập nhật tới
  Vòng 40", "Vòng 1–40", "76/76", "Đẩy Vòng 6–40", space "Vòng 33–40".
  Bảng đếm đếm 4 dòng phân biệt (không đếm trùng lượt sửa thứ hai).
- **D2 — roadmap :13:** "Vòng 1–38" → "Vòng 1–39" (hộp này là văn bản
  sống, không phải ảnh chụp đóng băng — V39 đã sửa `:879` trong chính hộp đó).
- **D3 — grep "(V40)" doc sống:** ma trận :24 "Bước 2 (V40)" →
  "Bước 2 (V41)" + sửa 7 điểm: 4 trong doc V35 (:6, :91, :162, :168),
  1 trong doc V36 (:116), 1 trong doc V37 (:5), 1 trong ma trận (:24).
  **KHÔNG sửa 31 điểm trong `hoi-dong/`** — biên bản lịch sử, đúng lúc
  viết (cùng nguyên tắc như 3 chỗ `:878` giữ nguyên ở V39). Sau V40, grep
  "(V40)" ở doc sống (trừ `hoi-dong/` + doc V40 này) chỉ còn đúng 1 điểm
  — dòng ghi chú "(V40)" ở catalog map :60 (tự ghi chú vòng này, đúng).
- **D4 — đính chính doc V39 §2:** tổng "31 dòng chạm" → "32 dòng chạm" +
  1 câu quy ước đếm ("dòng chạm = dòng bị sửa hoặc thêm, kể cả sửa
  trong-câu 0 dòng mới") — ghi chú, không sửa ngược nội dung khác của
  doc V39.
- **D5 — catalog map :59:** dòng tổng kết "5 bước: WF-04 bước 1–3, WF-05
  bước 2–3" → "1 bước: WF-04 bước 1" + 1 dòng ghi chú "đã lỗi thời từ
  V34/V35: b.2/b.3 WF-04 và b.2/b.3 WF-05 nay pass được — xem doc V34/V35".
  Không sửa các bảng chi tiết bên trong file trong vòng này.

## 6. Kế hoạch đo sau merge (UD-10-G-2, Phiên 10 §6)

4 nhóm đo sau merge: (1) mắt-browser: D-34, D-43, D-44, D-38, D-39, D-40;
(2) tay thật: D-1–D-13, D-18–D-31, D-41, D-42; (3) lớp thật: D-14, D-17,
D-32/D-33; (4) lab xác nhận: D-35–D-37 + giả định #33. **Đợt đầu = nhóm
(1) + D-32/D-33** (số đo D-32/D-33 mở khóa WF-04 vào pilot, không cần chờ
lớp thật đầy đủ). Không đo được ở local trong V40.

## 7. Giả định lab

- Giả định lab **#33 vẫn mở** (nồng độ mẫu WF-15 0,1 M — cần lab xác nhận).
  V40 không thêm giả định lab mới, không đổi số preset nào.

## 8. Kiểm chứng

- Script mới `scripts/verify-vong40-n2.ts` (§1 module runtime, §2 dây nối
  App, §3 modal render + tĩnh, §4 i18n, §5 tài liệu giáo viên, §6 drift,
  §7 sub-run theo quy tắc harness Phiên 08, §8 doc V40).
  Kết quả: 78 PASSED / 0 FAILED / 0 SKIPPED; tsc 0; build 0; chunk chính
  1.002.088 B (dư 46.488 B so với trần; +190 B so với V39, dưới ngưỡng báo
  động 1.030.000 B); battery 76/76 script verify exit 0, 0 FAIL;
  verify-i18n 260/0/1.
- Sub-run khóa trong script V40 §7: verify-i18n, V15 (58 PASS, 0 FAIL),
  V37 (46/0), V39 (62/0) — đều exit 0 + FAILED == 0.
- Sửa lỗi phát hiện lúc kiểm chứng (ghi rõ): (1) check function của script
  V40 viết sai thứ tự tham số ở lần chạy đầu (hiện "PASS: true" — mọi check
  §1–§6 pass rỗng); đã sửa về quy ước (cond, msg) và chạy lại 78/0.
  (2) Thêm import ở App.tsx làm lệch +1 dòng các địa chỉ chuẩn (commit-slot
  2709→2710, reconcile if 1733→1734) khiến script V34 fail 2 check; đã gộp
  import về đúng 6 dòng cũ (không lệch địa chỉ chuẩn) thay vì sửa ngược
  script V34 + bảng địa chỉ chuẩn. (3) Script V15 dùng định dạng tổng kết
  cũ "N PASS, N FAIL" nên §7 của script V40 parse thêm neo đó.

## 9. KHÔNG làm trong V40 + vòng sau

- **KHÔNG làm:** CM-09-S-3 (WF-15 b.3 :1641 "~ 11" → "~ 11,5"); công thức
  WF-05 b.2/b.3/b.4 + guard b.4 + comment "(V40)" ở
  `ExperimentWorkflows.ts:575` (để V41 — vòng chạm WF-05); 5 nhóm nội dung
  tài liệu giáo viên còn thiếu (UD-10-S-1 — vòng S-9/S-10); sửa chữ modal
  đồng ý (chữ đã đúng luật — chỉ sửa hành vi); bất kỳ guard/logic/số nào
  ngoài phạm vi A.
- **Vòng sau:** V42 WF-05 bước 2 — điều kiện tiên quyết: có bản thiết kế
  trước khi giao; nếu tới lượt chưa có thiết kế thì A3 (V41) lên trước.
  Thiết kế V42 phải trả lời câu hỏi backbone SOC (CM-10-S-3) + sửa comment
  "(V40)" → "(V42)" ở `ExperimentWorkflows.ts:575` trong cùng vòng.
