# PHIÊN 14 — BÁO CÁO AI ỨNG DỤNG ĐÓNG GÓP (dùng thật trong lớp học)

**Ngày:** 2026-11-28 · **Vai trò:** Ứng dụng (§1.4 điều lệ) — giáo viên/học sinh dùng thật
được gì, cái gì chỉ đẹp trên giấy, rào cản triển khai.

**Trạng thái hệ thống lúc đánh giá:**
- V44 (PHM) CHỐT KIỂM CHỨNG XONG (parent kiểm chứng độc lập): script
  `verify-vong44-phm.ts` 66/0, V43 chạy lại 85/0, tsc 0, build 0, chunk chính
  1.003.475 B, battery 79/79, i18n 260/0/1, trigger KHÔNG kích hoạt.
  Doc: `docs/implementation/INTL_VONG44_PHM.md`.
- V45 (toast xoay A3 + KT-12-S-1) đã chốt ở Phiên 13 §2.2, chưa triển khai.
- Thiết kế V42 đã có (`docs/implementation/INTL_VONG42_WF05_STEP2_DESIGN.md`,
  678 dòng), V42 đủ điều kiện, quay lại ngay sau V45.
- Phản hồi tay thật ĐẦU TIÊN của user (test bản build V43 trên máy user,
  2026-11-28 ~05:26) + 4 quyết định thiết kế của user (2026-11-28 ~05:31, ĐÃ CHỐT)
  là đầu vào chính của phiên này.
- Bảng "chưa đo": 46/46 "Chưa đo" (0 đã đo). Code Vòng 6–41 + V43–V44 chỉ ở
  local, chưa lên web. Điều kiện dừng "HOÀN THIỆN (local)" CHƯA đạt.

**Phạm vi của báo cáo này:** chỉ đánh giá dùng thật trong lớp sau V44/V45,
phân tích phản hồi tay thật + 4 quyết định thiết kế của user ở góc lớp học,
cho ý kiến Q1–Q5 của thiết kế V42 ở góc lớp học, và kế hoạch đo sau V45.
Không kết luận thay Điều hành. Không bịa kết quả đo trên máy thật/tay thật —
chưa đo thì ghi "chưa đo". Không làm lại chủ đề đánh giá sâu thao tác nhận
diện tay (đã bị chặn bởi runtime).

**Quy ước mức:** **nghiêm trọng** = học sinh không làm được bài thí nghiệm
bằng tay trong tiết học; **nên sửa** = làm được nhưng chậm/khó chịu/dễ hiểu
nhầm, hoặc giáo viên phải cứu bằng lời nói miệng; **ghi chú** = cần ghi lại,
không chặn tiết học.

---

## 1. Rà lại V44 (PHM) ở góc dùng thật trong lớp

V44 không chạm guard/solver/rubric (doc V44 §9) — xác minh từ doc: khối chạm
chỉ là đường nạp thư viện (`HtmlEquipmentModuleRegistry.ts`, fetch index +
từng module) + banner + panel + 1 dòng nối ở `App.tsx:6956`. Vì vậy V44
không làm thay đổi nội dung bài học hay cách chấm điểm nào. Giá trị của V44
trong lớp là: lỗi nạp thư viện trước đây im lặng (học sinh thiếu dụng cụ mà
không biết vì sao) nay hiện ra thấy được.

### 1.1 Banner cảnh báo — đủ rõ cho giáo viên/học sinh không?

Banner `LibraryLoadWarningBanner` (`src/components/student/ExperimentMetaStates.tsx:87–132`,
`role="alert"`, tối đa 5 mục + dòng "…và N mục khác") hiện qua
`StudentGuidedStepPanel.tsx:214–217`, nối ở `App.tsx:6956`.

- **Câu mở đủ rõ:** "Không tải được một phần thư viện dụng cụ — kiểm tra mạng
  rồi tải lại trang" (song ngữ vi+en). Giáo viên đọc một câu là biết việc cần
  làm (kiểm tra mạng, tải lại trang), không cần biết kỹ thuật.
- **Câu trấn an đúng chỗ:** "Các dụng cụ có sẵn trong phòng thí nghiệm vẫn
  dùng được." Đây là câu quan trọng nhất trong lớp: nó cho giáo viên quyết
  định ngay "tiết học tiếp tục được" thay vì dừng tiết để sửa mạng. Khi thư
  viện lỗi thì lớp học còn dạy được không — **còn dạy được với dụng cụ có sẵn
  (built-in), trừ khi bài hôm đó cần đúng module thư viện bị lỗi**. V44 không
  cho giáo viên biết module nào bị lỗi là module bài học cần — xem UD-14-S-2.
- **Giới hạn 5 mục là đủ:** lớp học không đọc danh sách dài; 5 mục + "+N mục
  khác" là đủ để giáo viên biết mức độ (1 module lỗi hay cả thư viện sập).
  Khi `kind: 'index'` lỗi thì có dòng riêng "Danh sách thư viện
  (library-index.json) chưa tải được — các module thư viện chưa có." — rõ.

### Phát hiện

**UD-14-S-1 — nên sửa — Banner liệt kê mã asset (STR, THM…) mà không có tên
tiếng Việt của dụng cụ — giáo viên không trả lời được học sinh hỏi "thiếu cái
gì".**
- Vị trí: `src/components/student/ExperimentMetaStates.tsx:87–132` (dòng liệt
  kê `Module {f.assetId} … chưa tải được`); dữ liệu gốc
  `HtmlLibraryLoadFailure.assetId` (`src/three-runtime/HtmlEquipmentModuleRegistry.ts:14–20`).
- Hành vi hiện tại: banner ghi "Module STR (HTTP 404) chưa tải được."
  Học sinh/giáo viên không biết STR là máy khuấy từ gia nhiệt hay cái gì.
- Hành vi đúng: mỗi mục lỗi ghi tên tiếng Việt của dụng cụ (lấy từ catalog —
  tên đã có sẵn trong thư viện), vd. "Máy khuấy từ gia nhiệt (STR) chưa tải
  được." Giáo viên nhìn là biết bài hôm nay có cần nó không.
- Đề xuất sửa: map `assetId` → tên hiển thị tiếng Việt khi render banner
  (dùng tên catalog đã có, không thêm fetch mới); nếu không map được thì giữ
  mã như hiện tại. Vòng sửa: vòng nhỏ chạm banner, không cần gấp trước V45
  (lỗi thư viện là trường hợp biên, không phải đường tay chính), nhưng nên làm
  trước tiết đầu dùng tay sau merge để giáo viên tự xử lý được.

**UD-14-S-2 — nên sửa — Không có nút "Tải lại" trong banner; giáo viên phải
dặn bằng lời "tải lại trang".**
- Vị trí: `src/components/student/ExperimentMetaStates.tsx:87–132` (doc V44 §1
  ghi rõ "Không có nút thử lại trong vòng này", §9 ghi để vòng sau).
- Hành vi hiện tại: banner chỉ nói "tải lại trang". Học sinh lớp 6–8 không
  phải em nào cũng biết tải lại trang là bấm gì; giáo viên phải đi từng máy
  hoặc nói miệng cả lớp.
- Hành vi đúng: banner có nút "Tải lại trang" (reload) để học sinh tự bấm;
  nút thử lại chỉ nạp lại thư viện (không reload cả trang) là tốt hơn nhưng
  cần thêm API + khóa chống spam (doc V44 §1 đã nêu) nên để vòng sau.
- Đề xuất sửa: vòng sau chạm banner thì thêm nút reload trang trước (rẻ, đủ
  cho lớp học); nút thử lại chỉ-nạp-lại-thư-viện để sau nữa nếu cần. Không
  chặn V45.

**UD-14-G-1 — ghi chú — Banner gắn vào panel hướng dẫn từng bước
(`StudentGuidedStepPanel.tsx:214–217`, nối ở `App.tsx:6956`).**
- Chưa xác minh trong phiên này: banner có hiện khi học sinh chưa mở workflow
  nào có hướng dẫn từng bước không (vd. vừa mở app, thư viện lỗi ngay từ
  đầu). Nếu panel chỉ hiện trong workflow có hướng dẫn thì lỗi thư viện xảy ra
  trước lúc mở bài sẽ không thấy banner cho tới khi vào bài. Đề xuất: vòng
  nào chạm banner thì kiểm tra 1 lần bằng mắt — mở app chưa vào workflow,
  lỗi thư viện có hiện banner không; nếu không thì dời banner lên vị trí luôn
  hiện. Đây là ghi chú kiểm tra, không phải lỗi đã xác nhận.

**UD-14-G-2 — ghi chú — Trường hợp biên: bài học cần đúng module thư viện
đang lỗi.**
- Câu trấn an "dụng cụ có sẵn vẫn dùng được" đúng cho dụng cụ built-in, nhưng
  nếu bài hôm đó cần đúng module thư viện bị lỗi (vd. một dụng cụ chỉ có trong
  thư viện) thì tiết đó không dạy được bằng tay/chuột với dụng cụ đó. Giáo viên
  cần biết trước bài nào dùng module thư viện nào. Đề xuất: tài liệu giáo viên
  (S-9/S-10) ghi 1 dòng "nếu banner báo thiếu [tên dụng cụ] thì bài [X] đổi
  sang [phương án dự phòng]" — thuộc S-9/S-10, không sửa trong V44/V45.

---

## 2. Vòng 45 (toast xoay A3 + KT-12-S-1) ở góc lớp học

Đặc tả Phiên 13 §2.2: toast giải thích một lần mỗi lần chụm khi vật đang gắn
trong bình (`held.attachedToInstanceId`) chặn đích xoay — cơ chế chống spam
bằng trường state mới, phân biệt lý do chặn trước khi gọi `decideRotateTarget`,
không sửa logic A3 (`handMath.ts:1520` giữ nguyên). D-46 đo sau V45: ≥ 8/10
học sinh nói được vì sao không xoay được (hoặc tự thả vật con ra rồi xoay bình).

### 2.1 Toast này có giúp giáo viên giải thích cho học sinh trong lớp không?

**Có — với 2 điều kiện về nội dung và cách hiện.**

- **Về nội dung:** toast phải nói bằng ngôn ngữ học sinh lớp 6–8 hiểu ngay,
  không nói bằng ngôn ngữ code. Nội dung đúng hướng: "Vật này đang gắn trong
  bình, không xoay được" (Phiên 13 §2.2) — học sinh đọc là hiểu nguyên nhân +
  hiểu cách gỡ (thả vật con ra rồi xoay bình). Nội dung sai hướng cần tránh:
  "A3 chặn xoay", "attachedToInstanceId", "không có đích xoay" — học sinh
  không hiểu, giáo viên phải dịch lại. Đề xuất câu chữ (để V45 chốt):
  "Cốc/nhiệt kế đang gắn trong bình nên không xoay được — thả vật ra rồi xoay
  bình nhé." Kèm tên vật cụ thể đang cầm nếu có (vd. "Nhiệt kế đang gắn trong
  bình…").
- **Về cách hiện:** toast phải hiện đủ lâu và đủ lớn để học sinh đang nhìn tay
  mình kịp đọc. Học sinh lúc chụm 2 tay đang tập trung vào tay, không nhìn
  góc màn hình. Đề xuất: toast hiện ở vị trí trung tâm-phía trên vùng làm
  việc (không phải góc khuất), giữ ít nhất 3–4 giây, và không biến mất ngay
  khi học sinh thả tay. Thời gian giữ + vị trí hiện: **chưa đo** (D-46 sẽ đo
  bằng tiêu chí "≥ 8/10 học sinh nói được vì sao" — đúng tiêu chí, đo hành vi
  hiểu chứ không đo "toast có hiện không").
- **Về chống spam:** cơ chế "một lần mỗi lần chụm" (Phiên 13 §2.2) là đúng
  cho lớp học: học sinh chụm nhiều lần trong tiết, mỗi lần chụm lại được nhắc
  1 lần thì không bị spam; nhưng nếu toast chỉ hiện 1 lần duy nhất rồi không
  bao giờ hiện lại trong tiết thì học sinh quên sẽ không được nhắc — cơ chế
  Phiên 13 (notify lại khi instanceId đổi / sau `rotate-end` / lần chụm mới)
  đã phủ đúng trường hợp này.

### 2.2 Có cần thêm dòng nào trong tài liệu giáo viên §2.2 không, và thuộc vòng nào?

**Có cần — 1–2 dòng về A3 trong §2.2 — và thuộc vòng S-9/S-10, không sửa lẻ
trong V45** (đồng ý với Phiên 13 §2.2).

- Vị trí: `docs/implementation/HUONG_DAN_GIAO_VIEN_TAY.md` §2.2 — hiện chưa
  có dòng nào về A3/chụm 2 tay/vật con (grep `A3|chụm 2 tay|vật con` = 0,
  Phiên 13 §1.2 UD-13-S-4(d) đã xác minh).
- Nội dung cần thêm (đề xuất câu chữ cho S-9/S-10): "Xoay bằng 2 tay: nếu
  học sinh đang cầm vật gắn trong bình (vd. nhiệt kế trong bình) rồi chụm 2
  tay thì app không xoay và hiện dòng giải thích — đó là hành vi đúng, không
  phải tay hỏng. Dặn học sinh thả vật con ra rồi xoay bình."
- Vì sao không sửa lẻ trong V45: V45 chỉ sửa code toast; câu chữ giáo viên
  viết một lần ở S-9/S-10 cho khớp với toàn bộ guide (tránh mỗi vòng sửa guide
  1 câu rồi lệch nhau). Nhưng có 1 ràng buộc thời gian (xem UD-14-S-3 dưới):
  S-9/S-10 phải xong **trước tiết đầu tiên dùng tay sau merge**, không chỉ
  "sau V45" — vì tiết đầu đó học sinh sẽ gặp A3 ngay.

**UD-14-S-3 — nên sửa (ràng buộc lịch, không phải code) — Dòng A3 trong
guide (§2.2) phải có trước tiết đầu dùng tay, không được để S-9/S-10 trôi
sau buổi đo.**
- Hành vi hiện tại: Phiên 13 chốt "tài liệu giáo viên §2.2 (1–2 dòng về A3)
  để vòng S-9/S-10, không sửa guide lẻ trong V45" — đúng về phân công, nhưng
  không chốt hạn. S-9/S-10 đang xếp sau nhóm guard trong backlog (§6 dưới),
  tức sau V42 + WF-11 + WF-01 b.1 + KT-04+KT-05 + rubric C-20. Nếu merge
  xong trước khi S-9/S-10 làm thì tiết đầu dùng tay sẽ không có dòng A3 nào
  trong guide, giáo viên phải tự giải thích bằng miệng — đúng việc toast sinh
  ra để đỡ.
- Hành vi đúng: hoặc S-9/S-10 lên trước tiết đầu dùng tay sau merge, hoặc
  V45 kèm 1 dòng ghi chú trong doc vòng để giáo viên đọc trước tiết đầu
  (không sửa file guide, chỉ ghi trong doc V45 "giáo viên dặn miệng câu này
  trong tiết đầu").
- Đề xuất: Điều hành ghi rõ trong biên bản Phiên 14: dòng A3 (§2.2) là
  "phải có trước tiết đầu dùng tay", và nếu S-9/S-10 chưa tới kịp thì doc V45
  mang câu dặn miệng đó. Không mở vòng riêng chỉ vì 1–2 dòng chữ.

---

## 3. Phản hồi tay thật đầu tiên của user (test bản build V43, 2026-11-28 ~05:26)

Camera nhận diện được tay — đây là tin tốt nhất của buổi test: tầng nhận diện
(MediaPipe, camera laptop) hoạt động trên máy thật. Nhưng 6 điểm sau là bằng
chứng tay thật đầu tiên; các mục đo D-23–D-28/D-33/D-45/D-46 đều đang
"chưa đo" nên 6 điểm này chưa có số đo đi kèm — phân loại dưới đây là phân
loại theo tác động tới tiết học, không phải theo số đo.

| # | Phản hồi của user | Tác động tới tiết học | Mức |
|---|---|---|---|
| (1) | Tay ảo không di chuyển được khắp bàn | Học sinh không đưa được vật tới chỗ cần đặt (lưới, kệ, khu điều khiển) → không làm xong bài bằng tay | **nghiêm trọng** |
| (2) | Tay đưa vào thì tay ảo phải đưa vào theo và mượt hơn nữa | Tay ảo trễ/lệch so với tay thật → học sinh phải chờ, căn lại, dễ nản; chưa rõ trễ bao nhiêu (chưa đo) | **nên sửa** |
| (3) | Cầm nắm + di chuyển vật gặp khó | Học sinh không cầm được vật / cầm rồi rơi giữa đường → không làm xong bài bằng tay (WF-11 s1 đặt cốc/nhiệt kế) | **nghiêm trọng** |
| (4) | Không phóng to không gian bằng 2 tay | Học sinh không xem được chi tiết (đọc góc WF-07, đọc đồng hồ WF-05) → làm bài chậm, đọc sai số; vẫn làm được bằng chuột (nếu có zoom chuột) | **nên sửa** |
| (5) | Không xoay không gian mô phỏng khi xoay tay | Chưa có trong thiết kế (xoay vật bằng twist 2 tay thì có; xoay khung nhìn/quay camera thì chưa) — học sinh không xem được vật từ góc khác bằng tay | **nên sửa** (tính năng mới, xem §4.4) |
| (6) | Chưa đạt thao tác như Iron Man | Mục tiêu dài hạn, không phải tiêu chí chặn một tiết học cụ thể | **ghi chú** |

### 3.1 Phân tích từng điểm ở góc lớp học

**UD-14-S-4 — nghiêm trọng — (1) + (3): tay không tới khắp bàn + cầm nắm khó
= học sinh không làm được bài thí nghiệm bằng tay.**
- Vị trí liên quan: tầng tay GĐ1–GĐ3 (mapping tay→vật, grab); ma trận
  `MA_TRAN_WF_TAY.md` §1 (WF-11 s1 "Làm được khi dụng cụ đã ở trên bàn" —
  đáp án này nay bị phản hồi tay thật đặt dấu hỏi: "làm được" ở tầng logic
  chưa chắc làm được trên tay thật).
- Hành vi hiện tại (tay thật, máy user, build V43): tay ảo không di chuyển
  được khắp bàn; cầm nắm + di chuyển vật gặp khó. Chưa đo được: tay ảo dừng
  ở biên nào (mép bàn? mép khung camera?), tỉ lệ cầm trượt bao nhiêu lần
  trong 10 lần thử, vật rơi ở đoạn nào (lúc cầm? lúc di chuyển? lúc buông?).
- Hành vi đúng: học sinh lớp 6–8 cầm được vật trên bàn, đưa tới lưới/kệ/khu
  điều khiển, buông xuống đúng chỗ — trong thời gian của một tiết học, không
  cần giáo viên can thiệp từng em.
- Tác động lớp học: đây là đường tay chính. Mọi workflow dùng tay đều đi qua
  "cầm → di chuyển → buông". (1)+(3) hỏng thì tiết dùng tay không chạy được,
  dù guard/solver/rubric có đúng tới đâu. Tiết học không tắc hoàn toàn vì
  chuột vẫn làm được (parity chuột–tay giữ nguyên, guide §1) — giáo viên có
  đường lui "dùng chuột làm tiếp vẫn được điểm như nhau" — nhưng tiết đó
  không còn là tiết dùng tay nữa.
- Đề xuất: vòng sửa tay (xem §4.5 thứ tự ưu tiên) phải chẩn đoán trước bằng
  tay thật: tay ảo dừng ở đâu, cầm trượt khi nào; đo lại sau sửa bằng nhóm đo
  tay mới (§7). Không sửa mò bằng suy đoán từ code.

**UD-14-S-5 — nên sửa — (2): tay ảo chưa theo kịp tay thật, chưa đủ mượt.**
- Chưa đo: độ trễ tay→vật trên máy user là bao nhiêu (mục tiêu < 150 ms,
  D-1 chưa đo); độ trễ cảm nhận ~120–200 ms ở đánh giá Iron Man 2026-11-27
  là ước tính tầng logic, không phải số đo tay thật lần này.
- Tác động lớp học: trễ/lệch làm học sinh phải di chuyển chậm lại, căn lại
  vị trí tay — tiết học chậm, học sinh nhỏ tuổi dễ nản và đổ lỗi cho "tay em
  hỏng". Nhưng khác (1)/(3): học sinh vẫn làm được bài nếu kiên nhẫn, chỉ
  chậm hơn. Vì vậy mức "nên sửa", không phải "nghiêm trọng".
- Đề xuất: đo D-1 (độ trễ) + D-15 (One Euro) trên tay thật sau vòng sửa tay;
  không tune thông số mượt từ suy đoán khi chưa có số đo (D-15 ghi rõ "đo
  nhiễu theo trục trên tay thật rồi mới tune").

**UD-14-S-6 — nên sửa — (4): zoom 2 tay không hoạt động trên tay thật dù đã
có thiết kế GĐ3.**
- Vị trí: thiết kế GĐ3 (`docs/implementation/HAND_GD3_TWO_HANDS.md` §6.7):
  2 tay mở, span landmark 9–9 đổi > 10% giữ ≥ 200 ms → zoom camera (dolly,
  không scale vật); tâm zoom tại vật đang chọn hoặc điểm giữa 2 tay; 1 tay
  rời → zoom dừng. Thiết kế có, code GĐ3 đã triển khai + kiểm chứng ở tầng
  logic — nhưng trên tay thật user mở/khép 2 tay mà không phóng to được.
- Hành vi đúng: học sinh mở 2 tay ra → khung nhìn phóng to; khép vào → thu
  nhỏ; tâm zoom đúng vật đang nhìn.
- Tác động lớp học: không xem được chi tiết thì học sinh đọc sai số đo (góc
  WF-07, vạch đồng hồ WF-05) hoặc phải cúi sát màn hình. Vẫn làm được bài
  bằng chuột nếu chuột có zoom khung nhìn — cần xác nhận đường chuột này có
  sẵn không (ghi chú kiểm tra, xem UD-14-G-3). Mức "nên sửa" vì không chặn
  toàn bộ bài, chỉ chặn việc đọc chi tiết.
- Đề xuất: **sửa, không thiết kế lại** (theo quyết định user §4.3 dưới) —
  chẩn đoán vì sao không kích hoạt trên tay thật: ngưỡng span 10% có quá cao
  với tay trẻ em/khung hình hẹp không? điều kiện "2 tay mở" có bị rớt khi 1
  tay hơi chụm không? đo lại bằng D-11/D-28 sau sửa.

**UD-14-S-7 — nên sửa — (5): không xoay không gian mô phỏng khi xoay tay —
là tính năng chưa có, không phải hồi quy.**
- Cần phân biệt rõ (để khỏi nhầm trong lớp): **xoay VẬT** (twist 2 tay, vặn
  vật đang cầm — đã có thiết kế, `HAND_ROTATE_SIGN = -1` chỉ là ước lượng,
  D-10/D-25 chưa đo) khác **xoay KHÔNG GIAN** (quay camera quanh bàn để xem
  vật từ góc khác — chưa có trong thiết kế). User nói "xoay không gian mô
  phỏng khi xoay tay" — tức là xoay không gian. Quyết định thiết kế mới của
  user (§4.4) trả lời đúng điểm này bằng cử chỉ đẩy/kéo theo chiều sâu.
- Tác động lớp học: không xem được góc khác thì học sinh khó quan sát vật
  3D (vd. tia khúc xạ WF-07 từ phía sau, mặt sau của mạch WF-05). Nhưng học
  sinh vẫn làm được bài ở góc nhìn mặc định, nên mức "nên sửa".
- Đề xuất: triển khai theo quyết định user §4.4, sau khi đường tay cơ bản
  (1)(2)(3) đã sửa xong (xem §4.5).

**UD-14-G-3 — ghi chú — (6): "chưa đạt thao tác như Iron Man" là mục tiêu
dài hạn, không phải tiêu chí chặn.**
- Iron Man là tầm nhìn (tay thao tác trực tiếp mô hình 3D, AI hiểu ý định,
  mượt + nhanh + ít tốn CPU), không phải checklist của một tiết học. Không
  dùng (6) làm tiêu chí pass/fail cho vòng tay sắp tới. Tiêu chí pass/fail
  cho vòng tay là 6 điểm cụ thể (1)–(5) + nhóm đo tay mới (§7).

### 3.2 Điều kiện lớp học có làm phản hồi tay thật tệ hơn không?

- **Máy trường cấu hình thấp:** user test trên máy của user (build V43),
  không phải máy trường. Máy trường yếu hơn thì inference + render chậm hơn,
  trễ (2) tệ hơn, rớt tay nhiều hơn. **Chưa đo** trên máy trường (D-1/D-3/D-4
  chưa đo; GĐ4 máy yếu chưa đo thật). Không bịa: không khẳng định "máy trường
  sẽ tệ hơn bao nhiêu", chỉ ghi rủi ro này cần đo D-1/D-3 trên máy trường thật.
- **Ánh sáng lớp học:** ánh sáng lớp thường kém/nhiễu hơn ánh sáng phòng
  test; tracking có thể rớt (D-2: ≥ 75% ánh sáng lớp thường — chưa đo).
  Tay trẻ em nhỏ, da tay khác nhau, tay trái — D-2/D-8/D-9 đều chưa đo.
- **Camera laptop nhìn thẳng mặt:** tay đưa vào khung từ phía dưới/mép; khi
  học sinh ngồi gần, 2 tay khó mở rộng trong khung (ảnh hưởng trực tiếp điểm
  (4) zoom 2 tay và cử chỉ mới §4.4). Tư thế ngồi (khoảng cách tới laptop)
  là biến số chưa đo — buổi đo tay mới phải ghi lại khoảng cách ngồi.
- Kết luận: phản hồi tay thật trên máy user đã có 6 điểm chưa đạt; trên máy
  trường + ánh sáng lớp + tay học sinh lớp 6–8, các điểm này **có thể tệ
  hơn — chưa đo**, không khẳng định. Vì vậy vòng sửa tay phải đo lại trên
  điều kiện gần lớp thật nhất có thể, không chỉ đo lại trên máy user.

---

## 4. Bốn quyết định thiết kế của user (2026-11-28 ~05:31, ĐÃ CHỐT) — đánh giá ở góc lớp học

Hội đồng XẾP VÒNG triển khai, KHÔNG quyết lại cử chỉ. Dưới đây chỉ là đánh
giá tác động lớp học + thứ tự ưu tiên của từng ý.

### 4.1 (1) Khung camera lấy HẾT cỡ của cam — tay ảo di chuyển hết không gian camera

**Đánh giá: giúp học sinh rõ rệt, nhưng phải kèm phản hồi khi tay ra khỏi khung.**

- **Giúp học sinh với tay ngắn/vị trí ngồi khác nhau: có.** Học sinh lớp 6
  tay ngắn, ngồi lệch trái/phải, ngồi xa/gần khác nhau. Khung camera hẹp
  (chỉ lấy vùng giữa) thì tay ngắn không với tới mép bàn/kệ/khu điều khiển
  trong mô phỏng — đúng điểm (1) ở §3. Lấy hết cỡ cam thì vùng tay dùng được
  rộng nhất có thể, học sinh ngồi lệch vẫn điều khiển được hết (trên bàn,
  xung quanh, lên kệ, vào khu vực điều khiển — theo quyết định user).
- **Rủi ro — tay ra khỏi khung camera thì mất tay, học sinh có hiểu không:
  đây là điểm cần xử lý kèm.** Với full-frame, biên của không gian tay trùng
  biên khung camera. Học sinh đưa tay quá biên thì tay ảo biến mất đột ngột —
  học sinh lớp 6–8 sẽ nghĩ "tay em hỏng" hoặc "app treo". Hành vi đúng: khi
  tay tới gần mép khung thì tay ảo có dấu hiệu báo trước (vd. mờ dần/đổi màu
  ở mép), và khi tay ra khỏi khung thì có dòng nhắc "tay bạn đã ra khỏi khung
  camera — đưa tay vào lại" thay vì im lặng biến mất. Chưa xác minh trong
  phiên này app hiện có báo gì khi tay ra khỏi khung không — đề xuất vòng
  triển khai kiểm tra 1 lần và bổ sung nếu chưa có.
- **Rủi ro phụ — nhiễu nền lớp học:** full-frame lấy cả nền phía sau học sinh
  (bạn ngồi sau, bảng, cửa sổ). Tay giả/phông nền có thể gây nhận diện nhầm.
  **Chưa đo** trong lớp thật — buổi đo tay mới phải thử trong lớp có học sinh
  ngồi sau.
- Đề xuất triển khai: ý (1) làm đầu tiên trong vòng sửa tay (xem §4.5), kèm
  phản hồi mép khung/ra khỏi khung ngay trong cùng vòng (không để vòng sau,
  vì học sinh sẽ gặp ngay trong tiết đầu).

### 4.2 (2) Chụm → tay ảo CAM ngay, đang cầm nắm → CAM

**Đánh giá: phản hồi trực quan tức thì — học sinh thấy rõ "mình đang chụm".**

- **Hiện tại (trước quyết định):** chỉ cam khi đã cầm được vật; chụm mà chưa
  cầm được thì không thấy cam — học sinh không biết app có nhận ra mình đang
  chụm không, cứ chụm mạnh hơn/nhiều lần.
- **Sau quyết định:** chụm → cam ngay. Học sinh thấy ngay "app đã thấy mình
  chụm" — phản hồi tức thì, đúng nguyên tắc dạy học: mọi thao tác đều có phản
  hồi thấy được. Đặc biệt quan trọng với học sinh nhỏ tuổi: các em không đọc
  log, chỉ nhìn màu tay.
- **Điểm cần phân biệt (để khỏi hiểu nhầm mới):** cam-khi-chụm và cam-khi-cầm
  là 2 trạng thái khác nhau nhưng cùng 1 màu thì học sinh có thể tưởng "cam =
  đã cầm được" trong khi tay chưa cầm gì. Đề xuất: giữ màu cam cho cả hai
  (theo quyết định user) nhưng phân biệt bằng dấu hiệu phụ — vd. chụm-chưa-cầm
  thì tay cam nhạt/viền cam, cầm-được thì cam đậm + vật sáng lên/đi theo tay;
  hoặc thêm dòng nhắc nhỏ khi chụm trượt ("chưa chạm vật nào — đưa tay tới
  gần vật hơn"). Dấu hiệu phụ này nên có ngay trong vòng triển khai ý (2),
  vì không có nó thì ý (2) chữa được "không biết mình có đang chụm không"
  nhưng sinh ra "tưởng đã cầm mà chưa cầm".
- Đề xuất triển khai: ý (2) làm cùng vòng với ý (1) — cả hai đều là phản hồi
  trực quan cơ bản, rẻ, tác động mọi tiết dùng tay.

### 4.3 (3) 2 tay mở ra → phóng to, khép vào → thu nhỏ (đã có thiết kế GĐ3 mà không hoạt động trên tay thật — SỬA, không thiết kế lại)

**Đánh giá: cử chỉ đúng hướng cho lớp học, nhưng khung hình laptop hẹp là
rào cản thực tế cần đo.**

- **Học sinh lớp 6–8 có làm được cử chỉ mở/khép 2 tay trước camera laptop
  không:** về nguyên tắc có — mở/khép 2 tay là cử chỉ tự nhiên, dễ dạy ("mở
  tay ra để phóng to, khép lại để thu nhỏ", giống điện thoại). Nhưng có 2 rào
  cản thực tế: (a) **khoảng cách tay:** mở rộng 2 tay cần span đủ lớn để vượt
  ngưỡng; tay trẻ em ngắn + ngồi gần laptop thì 2 tay mở hết cỡ vẫn có thể
  không vượt ngưỡng span 10% (thiết kế GĐ3 §6.7) hoặc 1 tay ra khỏi khung;
  (b) **khung hình hẹp:** camera laptop nhìn thẳng, góc hẹp; 2 tay mở rộng
  dễ chạm mép khung — ý (1) full-frame giúp phần này, nhưng không giải quyết
  hết nếu học sinh ngồi quá gần.
- **Chưa đo:** ngưỡng span bao nhiêu thì học sinh lớp 6–8 làm được thoải mái;
  khoảng cách ngồi bao nhiêu thì 2 tay còn trong khung. Buổi đo tay mới phải
  ghi: tay học sinh lớp 6/7/8, khoảng cách ngồi, tỉ lệ kích hoạt zoom thành
  công trong 10 lần thử (đề xuất mục đo mới, §7).
- **Vì sao không hoạt động trên tay thật (chưa chẩn đoán):** có thể do ngưỡng
  span, điều kiện "2 tay mở", hoặc tay thứ hai bị bỏ qua khi đang cầm (luật
  tay đầu tiên thắng, GĐ3 §6.7: "tay thứ hai xuất hiện khi đang cầm thì bị bỏ
  qua"). Vòng sửa phải chẩn đoán bằng tay thật trước khi sửa — không đổi
  ngưỡng mò.
- Đề xuất triển khai: ý (3) làm sau ý (1)+(2) (vì cần full-frame xong mới đo
  span chính xác), nhưng trước V42 (xem §4.5).

### 4.4 (4) MỚI — 2 tay đẩy/kéo theo chiều sâu để xoay khung nhìn: tay phải đi tới + tay trái đi lui → quẹo phải; tay trái đi tới + tay phải đi lui → quẹo trái

**Đánh giá: ý tưởng đúng (trả lời điểm (5) ở §3), nhưng là cử chỉ khó dạy
nhất trong 4 ý — cần tách khỏi cử chỉ xoay vật và chỉ làm sau khi đường tay
cơ bản đã ổn.**

- **Có dễ dạy, dễ nhớ không (quy tắc phải-tiến/trái-lùi):** quy tắc này
  không tự nhiên như "xoay tay thì khung xoay". Học sinh phải nhớ 2 vế
  (phải-tiến/trái-lùi = phải; trái-tiến/phải-lùi = trái) — với lớp 6–8, quy
  tắc 2 vế dễ nhớ nhầm chiều, nhất là khi đang nhìn màn hình (trái/phải trên
  màn hình có thể ngược với trái/phải của tay nếu mirror). Cách dạy gợi ý
  (cho S-9/S-10): "đẩy tay phải ra xa để nhìn sang phải" — gắn với cảm giác
  đẩy, không gắn với ghi nhớ vế. Nhưng dù dạy thế nào thì đây vẫn là cử chỉ
  phải học thuộc, không phải cử chỉ tự phát — cần thời gian làm quen trong
  tiết đầu, không nên đưa vào bài kiểm tra ngay.
- **Nguy cơ nhầm với twist xoay vật: CÓ, và cao.** Cả hai đều là cử chỉ 2
  tay, đều liên quan tới xoay. Học sinh đang cầm vật bằng 2 tay rồi vặn
  (twist xoay vật) rất dễ vô tình tạo ra chuyển động đẩy/kéo theo chiều sâu
  — app sẽ xoay khung nhìn trong khi học sinh muốn xoay vật, hoặc ngược lại.
  Đề xuất phân biệt bắt buộc (để vòng triển khai chốt): xoay khung nhìn chỉ
  kích hoạt khi **không cầm vật nào + 2 tay đều mở** (không chụm); twist xoay
  vật chỉ kích hoạt khi **đang cầm vật** (1 tay cầm + tay 2 chụm xoay, theo
  D-27). Hai điều kiện này loại nhau nên không kích hoạt nhầm. Ngoài ra cần
  chỉ báo trên màn hình khi đang xoay khung nhìn (vd. dòng nhỏ "đang xoay
  khung nhìn sang phải") để học sinh biết app đang làm gì — nếu không, học
  sinh thấy khung hình quay mà không hiểu vì sao.
- **Độ sâu trước camera laptop:** đẩy/kéo theo chiều sâu (tay đi tới/lui)
  là chuyển động khó nhận diện chính xác bằng camera 2D nhìn thẳng — tay đi
  tới thì nhỏ lại trong ảnh, dễ nhầm với tay ra xa/khó đo Z. **Chưa đo** độ
  chính xác Z trên tay thật (D-7 tách trục chưa đo). Vòng triển khai phải đo
  tỉ lệ nhận đúng chiều quẹo trong 10 lần thử, và có ngưỡng chết (dead-zone)
  để tay run không làm khung quay liên tục.
- Đề xuất triển khai: ý (4) làm **sau cùng** trong nhóm tay (sau (1)(2)(3)
  và sau V42 — xem §4.5), kèm dòng hướng dẫn trong guide (S-9/S-10) và chỉ
  báo trên màn hình. Không đưa vào tiết đầu dùng tay.

### 4.5 Thứ tự ưu tiên triển khai từ góc lớp học (đề xuất của Ứng dụng — Điều hành quyết)

1. **V45 (đã chốt)** — toast xoay A3 + KT-12-S-1. Nhỏ, đã có đặc tả, mở đường
   cho D-46 đo được đúng nghĩa.
2. **Vòng tay T1 — full-frame (1) + cam khi chụm (2) + phản hồi mép khung/ra
   khỏi khung + phân biệt chụm-trượt/cầm-được.** Đường tay cơ bản, tác động
   mọi tiết dùng tay. Làm trước V42.
3. **Vòng tay T2 — sửa zoom 2 tay (3).** Chẩn đoán bằng tay thật rồi sửa
   (không thiết kế lại). Làm sau T1 (cần full-frame xong mới đo span), trước
   V42.
4. **V42 — WF-05 bước 2** (đã có thiết kế). Làm sau T1/T2.
5. **Xoay khung nhìn (4)** — vòng riêng, sau V42, kèm chỉ báo trên màn hình
   + dòng guide. Không chen trước đường tay cơ bản.
6. Sau đó giữ thứ tự backlog Phiên 13: WF-11 (3 vòng) → WF-01 b.1 →
   KT-04+KT-05 → rubric C-20 → nhóm guard → S-9/S-10 → N-5b → cử chỉ kệ
   #19 → mô hình nhiệt #20 — với 1 điều chỉnh ở §2.2: dòng A3 trong guide
   phải có trước tiết đầu dùng tay (xem UD-14-S-3).

**Phản hồi tay thật có làm thay đổi thứ tự ưu tiên (vòng tay chen lên trước
V42) không — từ góc lớp học: CÓ.** Lý do: (1)+(3) chặn mọi tiết dùng tay,
còn V42 chỉ sửa chấm điểm 1 bước của 1 workflow (WF-05 b.2) mà học sinh vẫn
làm được bằng chuột. V42 có thiết kế sẵn là lợi thế về "làm được ngay",
nhưng giá trị lớp học của V42 chỉ tới được học sinh khi các em tới được bước
2 — bằng tay thì đang bị (1)+(3) chặn, bằng chuột thì V42 vẫn có giá trị.
Vì vậy: vòng tay T1/T2 chen lên trước V42, nhưng V42 không bị hoãn lâu (T1/T2
là vòng sửa, không phải vòng thiết kế mới; V42 vẫn ngay sau T2). Bất đồng
tiềm ẩn với quan điểm "V42 lên trước vì thiết kế đã sẵn" — ghi rõ để Điều
hành phán: Ứng dụng xếp theo tác động lớp học (tay chặn mọi bài > V42 chặn
1 bước), không xếp theo mức sẵn sàng.

---

## 5. Thiết kế V42 — ý kiến góc lớp học về 5 câu hỏi mở Q1–Q5 (§13)

Thiết kế `INTL_VONG42_WF05_STEP2_DESIGN.md` §13 để Phiên 14 phán. Từ góc
lớp học (không quyết chuyên môn/kỹ thuật thay Chuyên môn/Kỹ thuật):

- **Q1 — Chiều cực tính ampe kế (cắm ngược COM/10A có fail không):** từ góc
  lớp học, nếu chương trình KHTN 8 không dạy/chấm cực tính thì đừng fail học
  sinh vì cắm ngược — fail oan gây ức chế, học sinh không hiểu mình sai gì
  (số đo vẫn đúng vì solver dùng |ΔV|). Nếu chương trình có dạy cực tính thì
  mới chấm. **Không rõ chương trình quy định thế nào — cần giáo viên xác nhận
  (INT-11).** Đề xuất: thiết kế giữ phương án "không chấm cực tính" cho tới
  khi INT-11 xác nhận ngược lại.
- **Q2 — Nấc điện áp PSU (chấp nhận mọi nấc 3/6/9/12 V):** từ góc lớp học,
  chấp nhận mọi nấc linh hoạt hơn cho giáo viên (mỗi trường có nguồn khác
  nhau; giáo án có thể dùng nấc khác nhau theo lớp). Nhưng nếu giáo án KHTN 8
  Bài 22 quy định một nấc cố định thì guard chấp nhận mọi nấc sẽ cho pass bài
  làm sai giáo án. **Không rõ giáo án quy định nấc nào — cần giáo viên xác
  nhận (INT-11).** Đề xuất: giữ "chấp nhận mọi nấc" làm mặc định; nếu INT-11
  xác nhận có nấc cố định thì khóa nấc đó trong guard (thiết kế đã nêu hướng
  này). Không nên tự khóa 1 nấc khi chưa có xác nhận.
- **Q3 — Nối tắt qua K có fail cứng không (s4f):** từ góc lớp học, **ủng hộ
  fail cứng (s4f)**. Nối tắt là lỗi an toàn thật, không phải lỗi vặt; học sinh
  lớp 8 hiểu được "nối tắt nguy hiểm". Chỉ cảnh báo (pass kèm lưu ý) thì học
  sinh không học được hậu quả. Điều kiện kèm: hint phải giải thích rõ vì sao
  fail ("nối tắt qua K — K không điều khiển được mạch, nguy hiểm") chứ không
  chỉ ghi "sai". Lưu ý: quyết này ảnh hưởng rubric C-20 (Q3 ghi rõ trong
  thiết kế) — Điều hành/Chuyên môn phán chung với rubric.
- **Q4 — Thứ tự đoạn thiếu (PSU → K → AMP → SOC theo instruction):** từ góc
  lớp học, thứ tự báo lỗi nên theo đúng thứ tự học sinh mắc mạch trong SGK;
  nếu thứ tự trong app khác thứ tự trong sách thì học sinh bối rối ("cô dạy
  mắc A trước, app báo thiếu B trước"). **Không rõ SGK dạy thứ tự nào — cần
  giáo viên xác nhận (INT-11).** Đề xuất: giữ thứ tự instruction hiện tại cho
  tới khi INT-11 xác nhận; nếu giáo án khác thì đổi thứ tự nhãn theo giáo án
  (thiết kế đã nêu hướng này).
- **Q5 — Thang Ω của đồng hồ (fail s2c/s3c khi không ở thang A/V):** từ góc
  lớp học, fail khi sai thang là đúng (dạy học sinh đọc/chọn thang đo — kỹ
  năng thật của bài đo điện). Điều kiện kèm: hint phải nói rõ hành động sửa
  ("chuyển đồng hồ sang thang A/V") — học sinh lớp 8 hay quên chuyển thang,
  hint chung chung "sai thang" không đủ để các em tự sửa.

Lưu ý cho V42 (không phải ý kiến lớp học, ghi để khỏi mất): doc thiết kế
V42 được viết lúc `App.tsx` đang ở trạng thái +10 dòng (bản thử đầu của V44)
— các số dòng `App.tsx` trong doc đó cần grep lại sau V44 trước khi triển
khai V42 (doc V44 §9 đã nêu).

---

## 6. Backlog sau V42 + rào cản triển khai (góc lớp học)

Thứ tự sau V42 giữ theo Phiên 13 §7 (WF-11 (3 vòng) → WF-01 b.1 → KT-04+KT-05
→ rubric C-20 (cần user xác nhận phương án sửa S-17 trước) → nhóm guard
(gồm vòng nối solver vào hiển thị/chấm WF-15) → S-9/S-10 → N-5b → cử chỉ kệ
#19 → mô hình nhiệt #20), với 2 điều chỉnh từ báo cáo này:

1. **Vòng tay T1/T2 chen lên trước V42** (xem §4.5) và **xoay khung nhìn (4)
   xếp sau V42** — vì đường tay cơ bản chặn mọi tiết dùng tay.
2. **Dòng A3 trong guide (§2.2) phải có trước tiết đầu dùng tay** (xem
   UD-14-S-3) — dù S-9/S-10 xếp sau nhóm guard, hạn này không được trôi.

**Rào cản triển khai còn lại (góc lớp học):**

- **Chưa lên web (UD-N-1, nghiêm trọng kế thừa):** code Vòng 6–41 + V43–V44
  chỉ ở local. Học sinh/giáo viên chưa thấy gì trên web — mọi cải tiến trên
  (V44, V45, T1/T2, V42) đều chưa tới được lớp học. Quyết định merge/deploy
  là của user, hội đồng không quyết. Từ góc lớp học: càng nhiều vòng tay
  dồn ở local mà chưa merge thì buổi đo tay thật sau merge càng phải đo lại
  nhiều thứ cùng lúc (rủi ro đo dồn).
- **Đo D-23–D-28/D-33/D-45/D-46 chưa đo (46/46):** mọi đáp án "làm được bằng
  tay" trong ma trận vẫn là đáp án tầng logic. Phản hồi tay thật §3 cho thấy
  đáp án tầng logic và tay thật lệch nhau (zoom GĐ3 là ví dụ) — không được
  chốt tài liệu giáo viên (S-10) cho tới sau buổi đo.
- **INT-11 chờ giáo viên duyệt:** Q1/Q2/Q4 của V42 + bảng đối chiếu chương
  trình đều chờ INT-11. Không có INT-11 thì V42 phải làm với phương án mặc
  định (không chấm cực tính, chấp nhận mọi nấc, thứ tự instruction) và ghi rõ
  "chờ INT-11 xác nhận" — không tự quyết thay giáo viên.
- **Máy yếu thật chưa đo (GĐ4):** D-1/D-3/D-4 chưa đo; phản hồi tay thật lần
  này trên máy user, chưa phải máy trường. Vòng tay T1/T2 phải đo trên máy
  trường thật trước khi chốt.
- **S-17 (rubric C-20) vẫn mở:** chấm sai điểm thật — học sinh làm đúng
  hướng dẫn vẫn mất điểm (WF-04 b.1). Từ góc lớp học đây vẫn là rủi ro sư
  phạm lớn nhất về điểm số, nhưng đang bị chặn bởi user xác nhận phương án
  sửa — không mở được vòng hôm nay (đồng ý với phán Phiên 13 §1.3.2).
- **N-2-approval chờ nhà trường:** văn bản duyệt + mẫu đơn phụ huynh chưa
  có — V40 đã làm xong phần code (đồng ý theo phiên + checkbox phụ huynh)
  nhưng tiết đầu dùng tay trong lớp vẫn chờ duyệt này.

**Điều kiện dừng "HOÀN THIỆN (local)" (§3 điều lệ): CHƯA đạt.** Còn phát
hiện mức nghiêm trọng mới trong phiên này (UD-14-S-4: tay không tới khắp bàn
+ cầm nắm khó — làm được ở local, cần vòng sửa tay) + 2 nghiêm trọng kế thừa
(S-17; UD-N-1 chưa lên web) + backlog V45 → T1/T2 → V42 → … vẫn mở.

---

## 7. Kế hoạch đo sau V45 — đợt đầu có còn đúng không, và nhóm đo tay mới

### 7.1 Đợt đầu sau merge có còn đúng không? CÒN ĐÚNG, không đổi.

Đợt đầu (ma trận §4, V44 E6): nhóm mắt-browser (D-34, D-43, D-44, D-38,
D-39, D-40) + D-33 + D-45; D-32 chờ WF-04 vào pilot (sau vòng rubric C-20).
Phản hồi tay thật không làm thay đổi đợt đầu này vì: (a) nhóm mắt-browser đo
hiển thị trên browser thật, không phụ thuộc tay; (b) D-33 (WF-04 b.1 trên UI
thật) và D-45 (đồng ý camera trên browser thật) cũng không phụ thuộc tay.
Giữ nguyên đợt đầu, không dời mục nào ra.

### 7.2 Cần bổ sung nhóm đo tay mới — đo lại 6 điểm phản hồi của user

Đợt đầu hiện tại không có mục nào đo trực tiếp 6 điểm phản hồi §3 (D-23–D-28
đo xoay, D-11 đo zoom cảm giác, D-1/D-15 đo trễ/mượt — nhưng không có mục nào
đo "tay ảo có tới khắp bàn không", "cầm nắm có khó không", "cam khi chụm có
thấy không", "xoay khung nhìn có đúng chiều không"). Đề xuất bổ sung nhóm đo
tay mới sau V45 + T1/T2 (Điều hành đánh số D mới; không tự đánh số D trong
báo cáo này):

| # | Đề xuất mục đo mới | Đo thế nào (gợi ý) | Liên quan |
|---|---|---|---|
| M1 | Tay ảo tới khắp bàn/kệ/khu điều khiển (full-frame) | Học sinh thật đưa tay tới 4 góc bàn + kệ + khu điều khiển; ghi góc nào tay ảo không tới được | Phản hồi (1); quyết định (1) |
| M2 | Cam ngay khi chụm — học sinh có thấy mình đang chụm không | 10 học sinh chụm không cầm vật → ≥ 8 em nói "tay em đang chụm, chưa cầm gì"; chụm trúng vật → ≥ 8 em phân biệt được đã cầm | Quyết định (2) |
| M3 | Cầm nắm + di chuyển vật trên tay thật | 10 học sinh cầm cốc → đưa lên lưới → buông; ghi tỉ lệ cầm trượt / rơi giữa đường trong 10 lần thử | Phản hồi (3) |
| M4 | Zoom 2 tay trên tay thật (mở/khép) | Học sinh lớp 6/7/8 mở/khép 2 tay, ghi khoảng cách ngồi + tỉ lệ kích hoạt thành công trong 10 lần thử; ghi span tay | Phản hồi (4); quyết định (3); D-11/D-28 |
| M5 | Xoay khung nhìn bằng đẩy/kéo chiều sâu | 10 lần thử mỗi chiều (quẹo phải/trái); ghi tỉ lệ đúng chiều + tỉ lệ nhầm với twist xoay vật | Quyết định (4); phản hồi (5) |
| M6 | Độ trễ + độ mượt cảm nhận trên máy trường | Đo D-1 trên máy trường thật (không chỉ máy user); học sinh đánh giá "tay theo kịp không" | Phản hồi (2); D-1/D-3/D-15 |

Ghi chú đo: buổi đo tay mới phải ghi lại máy (tên máy/CPU/RAM), ánh sáng lớp,
khoảng cách ngồi, cỡ tay (lớp 6/7/8), tay trái/phải — nếu không ghi thì số đo
không tái lập được. D-46 đo cùng buổi D-27/D-23–D-28 sau V45 như đã chốt
(Phiên 13 §2.2); nhóm M1–M6 đo sau T1/T2 (vì đo trước khi sửa thì chỉ đo lại
điểm hỏng đã biết).

---

## 8. Tổng hợp phát hiện

| Mã | Mức | Nội dung ngắn | Vòng đề xuất |
|---|---|---|---|
| UD-14-S-1 | Nên sửa | Banner liệt kê mã asset (STR…) không có tên tiếng Việt | Vòng nhỏ chạm banner, trước tiết đầu dùng tay |
| UD-14-S-2 | Nên sửa | Không có nút "Tải lại" trong banner V44 | Vòng sau chạm banner |
| UD-14-S-3 | Nên sửa | Dòng A3 trong guide §2.2 phải có trước tiết đầu dùng tay (hạn, không phải phân công) | S-9/S-10, hoặc câu dặn miệng trong doc V45 |
| UD-14-S-4 | **Nghiêm trọng** | Tay ảo không tới khắp bàn + cầm nắm/di chuyển khó → học sinh không làm được bài bằng tay | Vòng tay T1 (chẩn đoán tay thật + sửa) |
| UD-14-S-5 | Nên sửa | Tay ảo chưa theo kịp tay thật, chưa đủ mượt (trễ chưa đo) | Đo D-1/D-15 sau T1; tune sau khi có số |
| UD-14-S-6 | Nên sửa | Zoom 2 tay không hoạt động trên tay thật dù có thiết kế GĐ3 — sửa, không thiết kế lại | Vòng tay T2 (chẩn đoán + sửa) |
| UD-14-S-7 | Nên sửa | Không xoay không gian khi xoay tay — tính năng chưa có (khác xoay vật) | Vòng xoay khung nhìn (4), sau V42 |
| UD-14-G-1 | Ghi chú | Chưa xác minh banner có hiện khi chưa mở workflow có hướng dẫn không | Kiểm tra bằng mắt ở vòng chạm banner |
| UD-14-G-2 | Ghi chú | Bài cần đúng module thư viện đang lỗi thì tiết đó không dạy được với dụng cụ đó | S-9/S-10: 1 dòng phương án dự phòng |
| UD-14-G-3 | Ghi chú | "Chưa đạt Iron Man" là mục tiêu dài hạn, không phải tiêu chí pass/fail | Không mở vòng riêng |

**Tổng: 1 nghiêm trọng, 6 nên sửa, 3 ghi chú.**

**Thứ tự ưu tiên triển khai từ góc lớp học (đề xuất):**
V45 (toast A3, đã chốt) → vòng tay T1 (full-frame + cam khi chụm + phản hồi
mép khung + phân biệt chụm-trượt/cầm-được) → vòng tay T2 (sửa zoom 2 tay) →
V42 (WF-05 b.2) → xoay khung nhìn (4, vòng riêng) → WF-11 → WF-01 b.1 →
KT-04+KT-05 → rubric C-20 → nhóm guard → S-9/S-10 (dòng A3 phải có trước
tiết đầu dùng tay) → N-5b → cử chỉ kệ #19 → mô hình nhiệt #20.

**Cái gì dùng thật được trong lớp ngay sau V44/V45, cái gì vẫn chỉ đẹp trên
giấy:**
- Dùng được ngay: lớp học dạy được bằng dụng cụ có sẵn khi thư viện lỗi
  (V44, có banner + câu trấn an); học sinh hiểu vì sao không xoay được khi
  cầm vật trong bình (V45, nếu toast đúng câu chữ + đủ lâu — D-46 sẽ đo).
- Vẫn chỉ đẹp trên giấy: mọi đáp án "làm được bằng tay" trong ma trận
  (chưa đo tay thật sau merge); zoom 2 tay GĐ3 (thiết kế có, tay thật không
  chạy); tay ảo di chuyển/cầm nắm (tầng logic xong, tay thật chưa đạt);
  V43 solver (đúng ở tầng logic, 0 nơi hiển thị, học sinh chưa thấy).
- Chốt: sau V44/V45, lớp học có thêm "báo lỗi rõ ràng + giải thích rõ ràng",
  nhưng chưa có thêm "làm bài bằng tay được" — phần đó chờ vòng tay T1/T2
  và buổi đo tay mới.
