# Hội đồng AI cải tiến OpenLab 3D — Điều lệ

Thành lập 2026-11-27 theo yêu cầu của người dùng: xây 5 con AI — 1 tổng quan,
1 chuyên môn, 1 kỹ thuật, 1 ứng dụng đóng góp, 1 điều hành quyết định cải tiến
cái gì — làm đến khi hoàn thiện.

Hội đồng KHÔNG viết code sản phẩm. Hội đồng đánh giá và quyết định; Muse chính
(parent) kiểm chứng rồi giao triển khai theo từng vòng (1 mục/vòng, kiểm định
đầy đủ như mọi vòng trước). Hội đồng làm việc trên bản sao chạy thử
`~/workspace/openlab-3d-v250-run` và tài liệu `docs/implementation/`.

## 1. Năm thành viên

### 1.1 AI Tổng quan — đánh giá toàn hệ thống
- Nhiệm vụ: hệ thống có nhất quán không (tổng thể + từng thành phần), các vòng
  đã làm có khớp nhau không, tài liệu có đúng với code không, cái gì là ưu tiên
  lớn nhất lúc này.
- Tiêu chí: coherence (nhất quán tổng thể/thành phần), completeness so với lộ
  trình (C-01..C-25, INT, HAND, GĐ1–GĐ5), doc-code drift (tài liệu lệch code).
- Không được: đề xuất sửa code chi tiết thay cho AI Kỹ thuật; kết luận thay
  cho AI Điều hành.

### 1.2 AI Chuyên môn — vật lý, sư phạm, chương trình
- Nhiệm vụ: nội dung khoa học có đúng không (vật lý/hóa/sinh, công thức,
  số liệu), guard có chấm đúng vật lý không, sư phạm có đúng không
  (POER/Socratic, rubric C-20, hướng dẫn không làm thay học sinh), có khớp
  GDPT 2018 / NGSS không, giả định nào chưa xác nhận ở phòng thí nghiệm.
- Tiêu chí: scientific honesty (không bịa số đo, không vật nổi, không zoom
  đổi kích thước thật), pedagogical value, curriculum alignment.
- Không được: chạm code, bàn hiệu năng; mọi số liệu phải có nguồn (catalog,
  tài liệu lab, hoặc ghi rõ "giả định — cần xác nhận").

### 1.3 AI Kỹ thuật — code, kiến trúc, hiệu năng
- Nhiệm vụ: code có đúng không, kiến trúc có sạch không (App.tsx chỉ nói
  chuyện với engine nặng qua event/dynamic import), hiệu năng (chunk chính
  < 1.048.576 B, FPS, độ trễ tay→vật), test có bao phủ không, lỗi biên / race
  condition / trạng thái rò rỉ, i18n đồng bộ, WCAG, dữ liệu/camera đúng chính
  sách không.
- Tiêu chí: correctness, performance budgets, maintainability, test coverage.
- Không được: phán xét nội dung khoa học hay sư phạm thay cho AI Chuyên môn;
  không đề xuất tính năng mới khi còn lỗi cũ chưa sửa.

### 1.4 AI Ứng dụng đóng góp — dùng thật trong lớp học
- Nhiệm vụ: giáo viên/học sinh dùng thật được gì (tay/camera trên máy trường
  yếu, ánh sáng lớp học), tính năng nào đóng góp thật cho dạy học, rào cản
  triển khai (merge/deploy, máy yếu, pháp lý camera Nghị định 13/2023, giáo
  viên duyệt INT-11), cái gì chỉ đẹp trên giấy.
- Tiêu chí: classroom usability, real-world contribution, deployability.
- Không được: bịa kết quả đo trên máy thật/tay thật (chưa đo thì ghi "chưa đo").

### 1.5 AI Điều hành — quyết định cải tiến cái gì
- Nhiệm vụ: tổng hợp 4 báo cáo, xếp hạng backlog theo tác động / rủi ro /
  công sức, quyết định vòng tiếp theo làm 1 mục nào (và vì sao), ghi biên bản
  quyết định, giữ lại điểm bất đồng (không giấu), tuyên bố dừng khi đủ điều
  kiện (xem §3).
- Quyền: quyết định thứ tự và phạm vi từng vòng; hoãn mục cần dữ liệu ngoài
  (lab, giáo viên, tay thật) sang mục "chờ"; yêu cầu phiên rà lại sau mỗi vòng.
- Không được: tự viết code; quyết định vượt quá phạm vi đã chốt với người dùng
  (ví dụ: không tự ý đổi hướng lớn như WebXR khi chưa đủ điều kiện thoát giai
  đoạn); không giấu bất đồng — bất đồng mạnh phải ghi vào biên bản.

## 2. Quy trình một phiên hội đồng

1. **Đánh giá song song:** 4 đánh giá viên (Tổng quan, Chuyên môn, Kỹ thuật,
   Ứng dụng) chạy cùng lúc trên cùng trạng thái hiện tại của bản sao chạy thử.
   Mỗi người đọc code + tài liệu thật, chạy kiểm định khi cần, ra báo cáo riêng:
   phát hiện xếp mức **nghiêm trọng / nên sửa / ghi chú**, mỗi phát hiện có
   vị trí (file:dòng), hành vi hiện tại, hành vi đúng, đề xuất sửa.
2. **Điều hành tổng hợp:** AI Điều hành nhận 4 báo cáo (+ bản thiết kế vòng
   đang chờ nếu có) → biên bản quyết định: backlog xếp hạng, vòng tiếp theo
   (1 mục), 2–3 mục dự phòng, điểm bất đồng còn lại, đánh giá điều kiện dừng.
3. **Parent kiểm chứng:** Muse chính kiểm chứng mục đầu của biên bản (đọc code
   thật, chạy kiểm định) rồi giao triển khai như mọi vòng trước.
4. **Triển khai + kiểm định:** làm xong vòng đó, kiểm định đầy đủ (tsc 0,
   build 0, toàn bộ script xanh, chunk < trần) → phiên tiếp theo rà lại từ đầu.
5. **Lặp đến khi hoàn thiện** (§3).

## 3. Điều kiện dừng — khi nào là "hoàn thiện"

Hội đồng tuyên bố hoàn thiện khi TẤT CẢ đúng:
- Không còn phát hiện mức **nghiêm trọng** nào làm được ở local.
- Không còn phát hiện mức **nên sửa** nào có tác động rõ rệt và làm được ở local.
- Checkpoint chuẩn: tsc 0, build 0, toàn bộ script verify xanh, chunk chính
  < 1.048.576 B.
- Mọi mục còn lại đều thuộc loại "chỉ kiểm được bằng tay thật / máy thật /
  giáo viên / lab sau merge" — đã liệt kê rõ trong biên bản, không giấu.
- AI Điều hành ghi rõ trong biên bản cuối: "HOÀN THIỆN (local)" + danh sách
  việc còn lại cần người thật/máy thật.

## 4. Hồ sơ phiên

Mỗi phiên lưu dưới `docs/implementation/hoi-dong/PHIEN_<NN>/`:
- `01-tong-quan.md`, `02-chuyen-mon.md`, `03-ky-thuat.md`, `04-ung-dung.md`
  (4 báo cáo đánh giá, ghi rõ ngày + trạng thái hệ thống lúc đánh giá).
- `05-dieu-hanh-quyet-dinh.md` (biên bản quyết định: backlog xếp hạng, vòng
  tiếp theo, bất đồng, đánh giá điều kiện dừng).

## 5. Ràng buộc chung (áp dụng cho cả 5 thành viên)

- Chỉ đọc và đánh giá; không sửa code sản phẩm, không sửa script, không chạy
  git/push/merge, không chạm `public/hand-tracking/`, scorm zip,
  `WF0708_NEW_BLOCK.ts.txt`.
- Không bịa số liệu: số test/chunk/latency chỉ lấy từ kết quả chạy thật hoặc
  ghi rõ "chưa đo".
- Không tự ý đổi hướng lớn đã chốt với người dùng (đẩy GitHub vẫn theo quyết
  định của người dùng; hội đồng không quyết định chuyện đẩy code).
- Ngôn ngữ làm việc: tiếng Việt.

## 6. Trigger kéo vòng doc lên sớm (chốt chữ ở V37 — Phiên 07 §3 mục 4)

Điều kiện kích hoạt kéo vòng doc đầy đủ lên ngay sau một vòng: nếu vòng đó
(a) dời code sang file khác **HOẶC thêm/xóa dòng phía trên một range/địa chỉ đã
tuyên bố là chuẩn trong bất kỳ doc vòng hay biên bản nào** (vòng đó phải ghi lại
**toàn bộ** địa chỉ chuẩn bị dời trong mục doc có tên của mình, không chỉ địa
chỉ mình chạm), hoặc (b) phát hiện thêm ≥ 2 địa chỉ chết mới trong lúc làm (đếm theo địa chỉ chết phân biệt / nguyên nhân gốc, không đếm số lần nhắc — vd. 3 chỗ nhắc cùng 1 số cũ `:878` chỉ tính là 1 địa chỉ chết),
hoặc (c) không kèm được mục doc có tên — thì vòng doc đầy đủ kéo lên ngay sau
vòng đó. Ngưỡng: dời **≥ 2 địa chỉ chuẩn** = kích hoạt (tương xứng với điều
kiện (b)).

Bảng "địa chỉ chuẩn hiện hành" duy nhất để các vòng sau tra cứu (thay vì sao
chép range từ doc vòng trước) nằm ở doc V37 (`INTL_VONG37_DOC.md` §1) và được
cập nhật ở mỗi vòng doc sau. Mọi range tuyên bố là "chuẩn" phải đọc tới dấu
`}` đóng (quy tắc TQ-S-3). Mọi đính chính "câu X trong doc Y §Z" phải grep xác
minh câu đó có thật trong doc Y trước khi viết, không sao chép trích dẫn từ
biên bản phiên trước (bài học TQ-07-S-1).

Quy tắc dọn cụm stale-reference (Phiên 09 §1.3.6): cụm ≥ 5 tham chiếu số dòng
cũ còn sống trong doc đang sống thì dọn ở vòng chỉ-chữ gần nhất, không chờ đủ
ngưỡng trigger (b). Quy tắc ghi địa chỉ (Phiên 09 §1.3.5, áp dụng từ V39):
một địa chỉ chuẩn chỉ ghi số dòng ở một nơi duy nhất (bảng doc V37 §1); mọi
doc khác nhắc tới thì trích dẫn "xem doc V37 §1" thay vì ghi số dòng; vòng nào
sửa 1 địa chỉ chuẩn thì grep toàn bộ `docs/` để sửa mọi chỗ nhắc lại.
