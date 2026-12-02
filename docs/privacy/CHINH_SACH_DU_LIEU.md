# Chính sách dữ liệu — OpenLab 3D

> Văn bản do đội dự án soạn từ hành vi thực tế của mã nguồn (kiểm kê ngày
> 27/11/2026, Vòng 15). Đây KHÔNG phải tư vấn pháp lý. Nhà trường / pháp chế
> cần duyệt trước khi tuyên bố tuân thủ Nghị định 13/2023/NĐ-CP hay bất kỳ
> quy định nào khác.

## 1. Nguyên tắc

- **Mặc định không gửi dữ liệu ra ngoài.** Mọi dữ liệu học tập lưu trên trình
  duyệt của chính học sinh (localStorage / IndexedDB) và chỉ rời khỏi máy khi
  nhà trường đã cấu hình LRS hoặc LMS (mục 3).
- **Không tài khoản, không mật khẩu, không vị trí, không quảng cáo, không
  theo dõi bên thứ ba.** Không dùng sessionStorage; phía client không đọc /
  ghi `document.cookie`.
- **Camera tắt mặc định, xử lý hoàn toàn trên máy** (mục 4).

## 2. Dữ liệu lưu trên máy học sinh (localStorage / IndexedDB — không gửi đi)

| Dữ liệu | Khóa lưu trữ | Mục đích | Giữ bao lâu |
|---|---|---|---|
| Ngôn ngữ giao diện | `ol3d_language_v1` | Nhớ lựa chọn vi/en | Đến khi xóa |
| Tên + email người học (nhập tay trong panel xAPI) | `ol3d_xapi_actor_v1` | Ghi danh người học vào statement xAPI | Đến khi xóa |
| Hàng đợi xAPI chưa gửi (tối đa 500, FIFO) | `ol3d_xapi_outbox_v1`, `ol3d_xapi_pending_v1` | Gửi lại khi có mạng / đã cấu hình LRS | Đến khi gửi xong hoặc xóa |
| URL LRS do giáo viên nhập | `ol3d_xapi_lrs_url_v1` | Biết gửi xAPI đi đâu | Đến khi xóa |
| Cấu hình khởi chạy cmi5 | `ol3d_cmi5_config_v1` | Mở bài học từ LMS theo chuẩn cmi5 | Đến khi xóa |
| Cờ phiên LTI (chỉ `{v, expiresAt}`, không chứa thông tin cá nhân) | `ol3d_lti_session_v1` | Giữ huy hiệu “Đã kết nối LMS” khi tải lại trang | Hết hạn theo phiên (4 giờ) |
| Dự án / bài thí nghiệm đã lưu | `openlab_saved_projects_v1` | Học sinh lưu và mở lại bài làm | Đến khi xóa |
| 5 từ khóa tìm thiết bị gần nhất | `ol3d_recent_equipment_searches_v1` | Gợi ý tìm nhanh | Đến khi xóa |
| Ảnh thật do giáo viên tải lên cho thiết bị (nén ≤ 200 KB) | `ol3d_custom_real_photos_v1` | Hiển thị ảnh thật thay mô hình | Đến khi xóa |
| Cỡ chữ số đo; bật/tắt mạng chỉ dẫn, lớp nhận thức | `ol3d_readout_font_scale_v1`, `openlab_neural_guide_enabled`, `openlab_epistemic_layer_enabled` | Nhớ tùy chọn hiển thị | Đến khi xóa |
| Đường dẫn + đồng bộ thư viện 3D cục bộ (giữa các tab cùng máy qua BroadcastChannel) | `ol3d_library_base_path`, `ol3d_library_path_applied_v1`, `ol3d_library_auto_dl`, `ol3d_library_main_pulse_v1`, `ol3d_library_sync_pulse_v1` | Dùng thư viện 3D tải về | Đến khi xóa |
| Thư viện 3D tải về (IndexedDB, không phải dữ liệu học sinh) | `OpenLab3D_LibrariesDisk_DB_v1` | Chạy ngoại tuyến | Đến khi xóa |
| Đồng ý dùng camera (chỉ `{v, consentedAt}`, không chứa thông tin cá nhân) | `ol3d_camera_consent_v1` | Nhớ đã đồng ý (mục 4) | Đến khi xóa |
| Giáo viên tắt camera cho lớp (trên máy giáo viên) | `ol3d_teacher_camera_disabled_v1` | Khóa camera cho lớp này | Đến khi xóa |

Nhật ký hoạt động (LabEventLog: thao tác, bước đạt/chưa đạt) chỉ nằm trong bộ
nhớ của phiên làm việc, mất khi đóng trang; chỉ trở thành statement xAPI khi
đã cấu hình LRS (mục 3).

## 3. Dữ liệu gửi ra ngoài — chỉ khi nhà trường đã cấu hình

- **xAPI → LRS đã cấu hình** (URL trong `ol3d_xapi_lrs_url_v1`): statement ghi
  tên/email người học, bài thí nghiệm, bước đạt/chưa đạt. **Mặc định không có
  LRS** — statement chỉ nằm trong hàng đợi local (mục 2).
- **Điểm số → LMS qua LTI Advantage** (`POST /api/lti/score`, kiểm tra phiên
  `GET /api/lti/session`): chỉ khi học sinh mở bài từ LMS và nhà trường đã
  cấp `client_id`, `deployment_id`, khóa ký và URL điểm số.
- **Cookie phiên LTI** (máy chủ Vercel, HttpOnly, Secure): `ol3d_lti_session`
  (phiên LTI, hết hạn 4 giờ — chứa mã người dùng, tên, email *chỉ khi LMS
  cấp*) và `ol3d_lti_state` (mã đăng nhập dùng một lần, 600 giây, xóa sau khi
  dùng). Học sinh không truy cập trực tiếp được các cookie này từ JavaScript.

## 4. Camera (nhận diện bàn tay)

- **Tắt mặc định.** Lần đầu bật: ứng dụng hỏi đồng ý — cần đồng ý của **học
  sinh và cha mẹ / người giám hộ** theo Nghị định 13/2023/NĐ-CP Điều 20
  (dữ liệu trẻ em; dữ liệu sinh trắc học là dữ liệu nhạy cảm). Không đồng ý
  thì camera giữ tắt, vẫn dùng được chuột / chạm / bàn phím.
- **Xử lý hoàn toàn trên máy:** mô hình MediaPipe chạy trong trình duyệt;
  khung hình và điểm mốc bàn tay **không gửi đi đâu, không lưu lại**.
  Chỉ có một yêu cầu HEAD kiểm tra file mô hình trên máy chủ (không kèm dữ
  liệu người dùng).
- **Giáo viên có thể tắt camera cho lớp** (mục 5) — công tắc chỉ có hiệu lực
  trên máy giáo viên (localStorage), không phải chính sách phía máy chủ.

## 5. Quyền của học sinh / phụ huynh và cách xóa dữ liệu

- **Xem / xóa ngay trong ứng dụng:** panel xAPI có nút xóa toàn bộ dữ liệu
  xAPI đã lưu local (outbox, actor, URL LRS); các tùy chọn khác xóa bằng
  cách xóa dữ liệu trang web trong trình duyệt (localStorage + IndexedDB
  của tên miền ứng dụng).
- **Rút đồng ý camera:** tắt camera; cờ đồng ý `ol3d_camera_consent_v1`
  bị xóa cùng dữ liệu trang web; lần bật sau sẽ hỏi lại.
- **Giáo viên:** trong cửa sổ “Thông số môi trường” có công tắc tắt camera
  cho lớp này; bật công tắc sẽ ẩn nút camera của học sinh trên máy đó.

## 6. Liên hệ và cập nhật

Chính sách này theo dõi đúng hành vi mã nguồn. Mỗi lần thêm một nơi lưu trữ
hoặc một kênh gửi dữ liệu mới, đội dự án cập nhật tài liệu này trước khi phát
hành. Mọi thắc mắc về dữ liệu xin liên hệ nhà trường / đội dự án OpenLab 3D.
