# PHIÊN 17 — BÁO CÁO AI ỨNG DỤNG ĐÓNG GÓP (dùng thật trong lớp học)

- Ngày: 2026-12-02. Trạng thái hệ thống lúc đánh giá: v2.6.0 đã lên main qua PR #8
  merge ~13:30 (nhánh release/v2.6.0, 6 commit snapshot, 381 file); Vercel xác nhận
  13:37 web chạy đúng bản mới `index-BzJ7_x4t.js` (chunk V55, 1.015.417 B — dư
  14.583 B tới ngưỡng cảnh báo 1.030.000 B, dư 33.159 B tới trần cứng
  1.048.576 B). V55 tay robot khớp rõ đã lên web. Hàng đợi cũ (Phiên 16 §1.2):
  V56 chiều sâu, V57 xoay VẬT, V58 đặt chính xác lên cân, V59–V61 WF-11,
  V62 WF-01 b.1, V63 KT-04/05, V64 C-20, V65 guard, V66 S-9/S-10, V67 kệ #19,
  V68 mô hình nhiệt, V69–V71 photogate, V72 doc.
- Đã đọc: điều lệ hội đồng §1.4/§2/§5; doc V51 (`INTL_VONG51_XOAY_KHUNG_NHIN.md`
  toàn văn + thiết kế `THIET_KE_XOAY_KHUNG_NHIN_2_TAY.md` §6.3–6.4 tiêu chí
  M5); doc V55 (`INTL_VONG55_TAY_ROBOT.md` §1/§3/§5/§6 + thiết kế
  `THIET_KE_V55_TAY_ROBOT.md` §2/§3/§7); `HAND_ROADMAP_IRONMAN.md` (tầm nhìn
  + mã màu); Phiên 16 `04-ung-dung.md` toàn văn; code thật
  `src/hand-tracking/handMath.ts:1503-1507` (cổng 2 tay),
  `:2390-2394` (ngưỡng xoay khung nhìn),
  `src/components/hand-tracking/HandCameraPanel.tsx:405` (tracker viewport),
  `:451-466` (`applyTwoHands`), `:1171-1191` (toast cổng đóng),
  `:1278` (hint máy chậm), `:1610-1625` (callback cổng 2 tay).

## §0. Cơ sở đánh giá — cái gì đã chốt, cái gì chưa có

**Lệnh mới của user (chat chính, 2026-12-02 ~13:38, test tay thật trên web
v2.6.0 — KHÔNG phải do cache, Vercel đã xác nhận bản mới lúc 13:37) — ĐÃ CHỐT,
báo cáo này không bàn lại:**

1. Sửa lỗi xoay khung nhìn 2 tay: user đưa 1 tay ra + 1 tay vào theo chiều sâu
   thì khung nhìn phải xoay để xem góc khác, nhưng hiện tại không điều khiển
   được. M5 chưa từng đo bằng tay thật.
2. Bàn tay máy đẹp hơn: tay robot V55 (khớp 9 mm, vòng torus mặt phẳng XY,
   đoạn cylinder, khe 2 mm) user vẫn chê xấu. Lệ V55: thiết kế 2–3 phương án
   trước, user chọn rồi mới code (tham khảo ảnh tay robot user gửi sáng nay —
   khớp rõ, gọn, phong cách Iron Man).
3. Ưu tiên 2 việc này trước hàng đợi cũ; đo và quyết theo số liệu thật, không
   đoán (vòng xoay); màu tay giữ nguyên quy ước (xanh dương/xanh lá khi chưa
   cầm, cam khi cầm); xoay là xoay khung nhìn, không scale vật.

**CHƯA CÓ — không bịa:** phiếu test D buổi sáng vẫn chưa có. M5 (xoay khung
nhìn) chưa từng đo bằng tay thật — lần đầu thử tay thật trên web (13:34) thì
hỏng. Không có số đo máy trường / tay học sinh nào trong báo cáo này; các con
số ms/mm đều là hằng số code hoặc kết quả harness đã ghi trong doc vòng, không
phải số đo thật. Không có ảnh tay robot user gửi sáng nay trong bản sao chạy
thử nên báo cáo này chỉ nêu hướng phương án ở mức ứng dụng (hình học chi tiết
do Kỹ thuật/parent chốt trong doc thiết kế).

## §1. Phát hiện (xếp mức)

### Nghiêm trọng

**UD-17-S-1 — Xoay khung nhìn 2 tay không làm được trên tay thật của user
(lỗi thật, đã xác nhận trên web v2.6.0).**

- Vị trí: doc V51 §1 (máy trạng thái `TwoHandViewportRotateTracker`) + §6
  (M5 "chưa đo"); `src/hand-tracking/handMath.ts:2390-2394`
  (`HAND_VIEWPORT_ROTATE_ENTER = 0.12`, `EXIT = 0.06`,
  `CONFIRM_MS = 200`); `HandCameraPanel.tsx:405` (tracker viewport).
- Hành vi hiện tại: user đưa 1 tay ra + 1 tay vào theo chiều sâu (cử chỉ user
  chốt 2026-11-28 ~05:31: tay phải đi tới + tay trái đi lui → quẹo phải) thì
  khung nhìn không xoay. Harness V51 xanh (M5a 20/20, M5b 0/20, M5c 0/10,
  M5h 5/5 — doc V51 §3/§6) nhưng chưa từng đo bằng tay thật; lần đầu thử tay
  thật trên web thì hỏng.
- Hành vi đúng: đẩy/kéo ngược chiều đủ lâu → khung nhìn quay đúng chiều
  (P > 0 → quẹo phải), học sinh xem được góc khác của mô hình (mặt sau thiết
  bị, vạch ở mặt khuất, dây nối phía sau) mà không cần chuột.
- Đề xuất sửa: vòng sửa xoay phải bắt đầu bằng chẩn đoán từ tay thật (không
  đoán số mới): (i) xác định cổng 2 tay có đang đóng trên máy user không
  (UD-17-S-2); (ii) đo P đạt được khi user đẩy tối đa; (iii) đo thời gian vào
  rotating. Chỉ sau khi có 3 số này mới quyết nới ngưỡng / tăng gain / sửa
  cổng. Lệnh user: "đo và quyết theo số liệu thật, không đoán".
- Vì sao nghiêm trọng: đây là cử chỉ điều khiển không gian bằng tay DUY NHẤT
  để đổi góc nhìn (thay chuột orbit) — đúng lệnh ưu tiên 2026-11-28 của user
  ("tập trung tối đa vào điều khiển không gian"). Học sinh mất khả năng xem mô
  hình từ góc khác bằng tay; phải quay lại chuột thì cụm Iron Man GĐ3 mất một
  nửa ý nghĩa.

**UD-17-S-2 — Cổng 2 tay có thể đang đóng trên máy user mà không ai biết —
và nó tắt CẢ 3 cử chỉ 2 tay.**

- Vị trí: `src/hand-tracking/handMath.ts:1503-1507`
  (`HAND_TWO_HANDS_GATE_MEDIAN_MS = 60`, `HAND_TWO_HANDS_GATE_WINDOW_MS =
  5000`); `HandCameraPanel.tsx:451-466` (`applyTwoHands` →
  `controller.setNumHands(1)`); `:1610-1625` (callback cổng);
  `:1171-1191` (toast cổng đóng).
- Hành vi hiện tại: cổng chỉ bật khi median inference < 60 ms liên tục 5 s;
  khi đóng, `applyTwoHands(false)` chuyển model về 1 tay — tay thứ hai không
  còn được nhận diện nữa, nên zoom (V50), xoay khung nhìn (V51) và twist xoay
  vật đều tắt hẳn, không phải chỉ yếu đi. Mở lại cần 5 s liên tục median
  < 60 ms. D0(a): median máy user 29/49/54 ms — lần đo 54 ms đã sát ngưỡng
  60 ms; jitter (ánh sáng lớp, tay run, nhiều người trong khung) có thể đẩy
  median qua 60 ms rồi cổng đóng. Toast "cổng đóng" chỉ hiện sau camera bật
  ≥ 30 s + đã thấy 2 tay + 1 lần/phiên — user thử ngay trong 30 s đầu thì
  KHÔNG có tín hiệu nào: cử chỉ chỉ "im lặng không làm gì", học sinh thử đi
  thử lại rồi bỏ.
- Hành vi đúng: học sinh làm cử chỉ 2 tay thì hệ thống hoặc xoay/phóng to,
  hoặc báo rõ lý do không làm được (máy yếu → chỉ dùng 1 tay) ngay lúc đó.
- Đề xuất sửa: vòng sửa xoay phải trả lời trước: cổng có đóng trên máy user
  lúc 13:34 không (hỏi user có thấy toast cổng đóng không + median lúc đó là
  bao nhiêu — HUD hiệu năng có hiện median không; nếu không thì vòng này phải
  thêm cách đọc). Nếu cổng là nguyên nhân thì nới ngưỡng P cũng vô ích — phải
  sửa cổng trước (hạ ngưỡng median / rút ngắn cửa sổ 5 s / cho 2 tay ở chế độ
  "thử" khi median dao động quanh ngưỡng). Máy trường yếu hơn máy user → cổng
  đóng thường xuyên hơn → học sinh lớp 6 gần như không dùng được cử chỉ 2 tay
  nào: đây là lỗi chặn cả cụm GĐ3 ở lớp thật, không chỉ chặn một cử chỉ.
- Vì sao nghiêm trọng: một công tắc hiệu năng âm thầm tắt toàn bộ điều khiển
  2 tay mà người dùng không được báo kịp thời.

### Nên sửa

**UD-17-S-3 — Ngưỡng P vào 0,12 + xác nhận 200 ms có thể quá chặt với tay
thật (chưa đo — không đoán số mới).**

- Vị trí: `handMath.ts:2390-2394`; doc V51 §1 (P = ln(s_phải/s_trái)).
- Hành vi hiện tại: P = 0,12 nghĩa là tay này phải to hơn tay kia ~13%
  (e^0,12 ≈ 1,127) — tức chênh lệch khoảng cách ~13% giữa 2 tay. Giữ liên
  tục ≥ 200 ms trong khi tay run + MediaPipe nhiễu. Với học sinh tay nhỏ +
  ngồi xa, s nhỏ → nhiễu tương đối lớn hơn → P dao động quanh ngưỡng, khó
  giữ 200 ms.
- Hành vi đúng: học sinh đẩy/kéo vừa phải (không cần vươn hết cỡ) thì vào
  rotating trong cảm nhận "ngay lập tức" (dưới ~0,5 s từ lúc bắt đầu cử chỉ).
- Đề xuất sửa: vòng sửa đo P tối đa user đạt được khi đẩy hết cỡ + P lúc nghỉ
  (P₀ bẩm sinh — V51 §5 mục 1 đã biết tay lệch 5–10% cho P₀ ≈ 0,05–0,10, chưa
  trừ). Quyết ngưỡng mới từ 2 số đó, không đoán. Thêm phản hồi trước khi
  confirm (UD-17-S-4).

**UD-17-S-4 — Không có phản hồi nào trước khi cử chỉ vào intent — học sinh
không biết "đã gần đủ chưa".**

- Vị trí: doc V51 §1 (chip hướng + góc + trạng thái biên chỉ hiện KHI đang
  xoay; hint lần đầu + hint biên + hint máy yếu); `HandCameraPanel.tsx:1278`
  (hint máy chậm median > 50 ms, 1 lần/phiên).
- Hành vi hiện tại: chip/dòng panel chỉ xuất hiện sau khi tracker đã confirm
  rotating. Trước đó (idle/intent) không có chỉ báo P đang tăng hay đang ở gần
  ngưỡng. Học sinh đẩy tay mà không thấy gì → không biết là đẩy chưa đủ mạnh,
  giữ chưa đủ lâu, hay cổng đang đóng (UD-17-S-2).
- Hành vi đúng: có phản hồi thấy ngay trong lúc làm cử chỉ — ví dụ chip hiện
  P đang dâng / thanh tiến trình tới ngưỡng / tay ảo đổi sắc nhẹ khi vào
  intent — để học sinh tự điều chỉnh lực và thời gian giữ.
- Đề xuất sửa: vòng sửa xoay thêm phản hồi intent (rẻ, không đổi luật): hiển
  thị trạng thái intent (đang giữ P, còn bao nhiêu ms nữa thì confirm) ngay
  trên chip/panel. Đo lại M5 sau khi có phản hồi.

**UD-17-S-5 — Khóa chéo zoom↔xoay + dừng khi cầm: học sinh cầm vật thì không
xoay góc nhìn được.**

- Vị trí: doc V51 §1 (`TwoHandGestureArbiter`: confirm trước thì khóa, hòa
  thì zoom thắng; G6/M5h: đang cầm vật thì không xoay khung nhìn — panel
  reset tracker ở nhánh holding + `deliver()` hủy phiên ngay khi nhận 'grab').
- Hành vi hiện tại: học sinh cầm vật lên rồi muốn xoay góc nhìn để xem chỗ
  đặt là thao tác tự nhiên trong lớp thật; hiện tại phải buông vật ra mới xoay
  được, rồi cầm lại.
- Hành vi đúng (cần quyết sư phạm, chưa chốt): hoặc cho xoay khung nhìn trong
  lúc cầm (vật theo tay, góc nhìn quay), hoặc giữ luật dừng nhưng phải báo rõ
  cho học sinh biết vì sao không xoay được lúc đang cầm (hiện tại tracker
  reset im lặng).
- Đề xuất sửa: vòng sửa (hoặc vòng sau) đo M5h bằng tay thật trước khi quyết
  đổi luật; tối thiểu phải có phản hồi "đang cầm nên chưa xoay khung nhìn
  được" thay vì im lặng. Mức "nên sửa" vì có đường lui (buông → xoay → cầm
  lại) và chưa có bước guard nào đòi vừa cầm vừa xoay.

**UD-17-S-6 — Tay robot V55 bị chê xấu: hình dạng hiện tại có 3 điểm yếu nhìn
thấy được từ góc lớp học.**

- Vị trí: doc V55 §3.2/§6 (khớp 9 mm, vòng torus mặt phẳng XY, đoạn cylinder,
  khe hở 2 mm; §6 mục 2: nhìn nghiêng vòng thành elip/mỏng; §6 mục 4: tay nhỏ
  ×0,8 khe hở còn 0,38 mm).
- Hành vi hiện tại: (i) vòng torus nằm mặt phẳng XY — xoay khung nhìn sang
  bên thì vòng thành elip/mỏng dần, nhìn như "vòng méo" chứ không như khớp
  robot; (ii) đoạn cylinder đầu phẳng + khe hở 2 mm — ở tay nhỏ/khoảng cách xa,
  khe hở gần như biến mất, trông như đoạn gãy khúc chứ không như thanh cơ khí;
  (iii) khớp cầu 9 mm so với đoạn 6 mm (tỉ lệ 1,5×) — nhìn từ xa, tay vẫn
  giống "chuỗi hạt" hơn là bàn tay máy (ảnh tay robot user gửi sáng nay: khớp
  rõ, gọn, phong cách Iron Man — có mu bàn + ngón liền khối, khớp là điểm
  nhấn chứ không phải toàn bộ tay).
- Hành vi đúng: học sinh nhìn tay từ mọi góc (kể cả sau khi xoay khung nhìn)
  vẫn nhận ra "bàn tay máy" gọn, khớp rõ, ngón liền mạch; trạng thái cầm/chụm
  vẫn đọc được khi tắt màu (kế thừa UD-16-G-1).
- Đề xuất sửa: vòng tay đẹp thiết kế 2–3 phương án TRƯỚC (lệ V55), user chọn
  rồi mới code. Hướng phương án (góc ứng dụng — hình học chi tiết do Kỹ
  thuật/parent chốt trong doc thiết kế): (A) khớp cầu + vòng billboard (vòng
  luôn quay mặt về camera — nhìn góc nào cũng tròn, sửa đúng điểm yếu elip);
  (B) tay robot liền khối — mu bàn + ngón là khối liền, khớp là gờ/vòng nổi
  trên khối (gọn như ảnh user gửi, ít chi tiết rời rạc); (C) ngón "xương
  ngoài" — đoạn ngón to hơn + khớp cầu lớn hơn + khe hở rộng hơn (đọc được từ
  xa, tay nhỏ vẫn thấy khe). Tiêu chí nghiệm thu (lớp học): nhìn nghiêng vẫn
  đọc được khớp; khe hở thấy được ở tay nhỏ ×0,8; tắt màu vẫn phân biệt
  chụm/cầm; overlay 2D không che video chẩn đoán; chunk vẫn dưới ngưỡng cảnh
  báo 1.030.000 B (dư hiện tại 14.583 B — tay đẹp hơn mà tốn chunk thì phải có
  ngân sách rõ trong doc thiết kế).
- Mức "nên sửa" (không phải nghiêm trọng): tay xấu không chặn bài học nào —
  M2 10/10, M7 hồi quy xanh; đây là chất lượng trải nghiệm + quyết định thẩm
  mỹ của user, không phải lỗi chặn guard.

**UD-17-S-7 — Phiếu đo cho 2 vòng: vòng xoay cần phiếu R mới (khác phiếu D),
vòng tay đẹp cần phiếu nhìn.**

- Vị trí: doc `THIET_KE_V55_TAY_ROBOT.md` §7 (phiếu D: 5 mục — hiệu chuẩn
  2 điểm, trễ Z, cử chỉ xoay đã thử, tỉ lệ đặt cân, cỡ tay + độ phủ Z).
- Hành vi hiện tại: phiếu D vẫn chưa có. Vòng sửa xoay cần thêm phiếu R (xoay
  khung nhìn): (i) user có thấy toast "cổng đóng" lúc 13:34 không, sau bao
  lâu; (ii) median inference trên máy user lúc thử (HUD hiệu năng có hiện
  không); (iii) P đạt được khi đẩy 2 tay ra/vào tối đa (cần cách đọc P — HUD
  debug tạm hoặc log); (iv) số lần thử / thời gian để vào rotating lần đầu;
  (v) hướng quẹo có đúng ý không (M5a 10 lần/chiều). Không có 5 số này thì
  vòng sửa không phân biệt được "cổng đóng" vs "P không đủ" vs "giữ không đủ
  200 ms" — sẽ sửa sai chỗ.
- Vòng tay đẹp cần phiếu nhìn: user chọn phương án nào trong 2–3 phương án +
  nhìn từ góc nghiêng có đọc được khớp không + tắt màu có phân biệt chụm/cầm
  không.
- Đề xuất sửa: thu phiếu R song song với vòng sửa xoay (vòng này PHẢI có chẩn
  đoán từ tay thật trước khi đổi ngưỡng — lệnh user "đo và quyết theo số liệu
  thật, không đoán"). Phiếu D cũ vẫn cần trước V56 chiều sâu (không thay
  đổi).

### Ghi chú

**UD-17-G-1 — Xoay khung nhìn hỏng không chặn bài học khoa học nào — chuột
orbit vẫn là đường lui.**

- Học sinh vẫn xem được góc khác bằng chuột (orbit/wheel). Không có
  guard/workflow nào đòi xoay khung nhìn bằng tay. Mức nghiêm trọng của
  UD-17-S-1 là về "mất điều khiển không gian bằng tay" (lệnh ưu tiên 28/11 +
  tầm nhìn Iron Man), không phải vì chặn nội dung. Ghi rõ để Điều hành không
  xếp nó trên các vòng chặn guard (như đặt lên cân chặn WF-01) — nhưng user
  đã lệnh ưu tiên 2 việc này trước, nên thứ tự vẫn theo lệnh user.

**UD-17-G-2 — Tay nhỏ lớp 6 khó hơn tay user ở cả 2 việc.**

- Xoay: s nhỏ → P nhiễu tương đối lớn hơn; tay ngắn → dải đẩy ra/vào hẹp →
  P tối đa nhỏ hơn. Ngưỡng/gain chốt theo tay user phải kiểm lại với fixture
  tay nhỏ (×0,8 như V55) trước khi coi là xong.
- Tay đẹp: khe hở/khớp phải đọc được ở tay nhỏ ×0,8 (kế thừa UD-16-G-2);
  panel mini 96×72 giữ khung xương đơn giản (UD-16-S-7).

**UD-17-G-3 — Ánh sáng lớp học + mất dấu thoáng qua.**

- Đèn huỳnh quang + cửa sổ ngược sáng làm MediaPipe mất dấu tay thoáng qua;
  grace của tracker (buông 100 ms / mất dấu 300 ms, doc V51 §1) có thể không
  đủ khi mất dấu dài hơn → P rớt → về idle. Chưa đo. Vòng sửa cần ghi nhận
  trường hợp này trong phiếu R (mất dấu có thường xuyên không) thay vì chỉ đo
  P.

**UD-17-G-4 — Tay đẹp không được làm vỡ M2/M7 (kế thừa UD-16-S-6).**

- Chấm con trỏ lm9 r=9 (V53) vẫn phải đọc được, không bị chi tiết tay mới
  nuốt; trạng thái cầm/chụm vẫn đọc được khi tắt màu. Nghiệm thu vòng tay đẹp
  phải có đo lại M2 + hồi quy M7 như V55.

**UD-17-G-5 — Rủi ro triển khai: mỗi vòng xong user phải thử lại tay thật trên
web.**

- Vòng xoay: sau khi deploy, user thử lại cử chỉ đẩy/kéo 2 tay trên web
  (phiên bản mới) + điền phiếu R lần 2 để chốt M5a (≥ 16/20). Nếu vẫn không
  xoay được thì phiếu R lần 2 phải cho biết cổng hay P — vòng sau sửa tiếp,
  không đoán.
- Vòng tay đẹp: user xem tay mới trên web (nhiều góc, sau khi xoay khung
  nhìn) rồi mới chốt "đẹp" — không chốt bằng ảnh chụp màn hình tĩnh của
  parent.

## §2. Trả lời câu hỏi của phiên

**(a) Xoay khung nhìn không làm được thì học sinh mất gì?**

Mất khả năng xem mô hình từ góc khác bằng tay (mặt sau thiết bị, vạch ở mặt
khuất, dây nối phía sau) — xem UD-17-S-1. Không mất nội dung khoa học (chuột
orbit vẫn xem được — UD-17-G-1), mất trải nghiệm điều khiển không gian bằng
tay, đúng thứ user lệnh ưu tiên từ 28/11.

**(b) Cử chỉ này có dễ dạy/dễ nhớ cho học sinh lớp 6–8 không (so với xoay
bằng chuột)?**

Khó hơn chuột. Cử chỉ 2 tay đẩy/kéo theo chiều sâu là trục Z — trục học sinh
KHÔNG thấy trên màn hình 2D (chỉ thấy tay to/nhỏ dần), nên khó dạy hơn kéo
chuột ngang (trực quan 1:1). Học sinh phải học 2 thứ cùng lúc: (i) tay nào
ra/tay nào vào thì quẹo hướng nào (quy ước phải dạy, M5a đo 80%), (ii) giữ đủ
200 ms mà không có phản hồi (UD-17-S-4). Chuột orbit: kéo → quay ngay, phản
hồi tức thì. Vì vậy vòng sửa phải thêm phản hồi intent (UD-17-S-4) thì cử chỉ
mới dạy được cho lớp 6–8; nếu không, giáo viên sẽ dạy học sinh dùng chuột cho
nhanh và cử chỉ tay thành "trình diễn" chứ không phải công cụ học.

**(c) Rào cản máy trường yếu / camera lớp học?**

Rào cản lớn nhất là cổng 2 tay (UD-17-S-2): máy trường yếu hơn máy user → cổng
đóng thường xuyên hơn → GĐ3 gần như không dùng được ở lớp thật nếu không sửa
cổng. Tiếp theo là tay nhỏ (UD-17-G-2: s nhỏ → P nhiễu hơn, dải đẩy hẹp hơn)
và ánh sáng lớp học (UD-17-G-3: mất dấu thoáng qua → P rớt → về idle). Cả ba
đều làm cử chỉ 2 tay khó hơn trên máy user — vòng sửa phải đo/đặt ngưỡng theo
tay học sinh, không chỉ tay user.

**(d) Tay máy đẹp hơn thì đóng góp thật gì cho dạy học?**

Đóng góp thật (xem UD-17-S-6): (i) học sinh nhận ra tay nhanh hơn khi nhìn
lướt (khớp rõ = điểm mốc thị giác); (ii) trạng thái cầm/chụm đọc được khi tắt
màu (mù màu/đèn huỳnh quang). Chỉ đẹp trên giấy: chi tiết chỉ thấy khi zoom
gần/ảnh tĩnh (vòng torus nhìn thẳng thì đẹp, nhìn nghiêng thành elip — chính
là điểm V55 đang bị chê). Tiêu chí: đẹp phải đọc được từ góc làm việc thật
(sau khi xoay khung nhìn), không phải từ góc mặc định.

**(e) Rủi ro triển khai 2 vòng này?**

Xem UD-17-S-7 + UD-17-G-5: vòng xoay cần phiếu R (5 số) để phân biệt cổng vs
P vs thời gian giữ — không có thì sửa sai chỗ; vòng tay đẹp cần phiếu nhìn
(chọn phương án + nhìn nghiêng + tắt màu). Mỗi vòng xong user phải thử lại tay
thật trên web rồi mới chốt.

## §3. Đề xuất cho Điều hành (xếp hàng đợi)

Thứ tự đề xuất:

1. **Vòng sửa xoay khung nhìn 2 tay** — TRƯỚC (UD-17-S-1/S-2 nghiêm trọng,
   lỗi thật đã xác nhận trên web v2.6.0, user lệnh ưu tiên). Phạm vi: chẩn
   đoán từ tay thật trước (phiếu R + cách đọc P/median/cổng), rồi sửa theo số
   liệu (cổng → ngưỡng/gain → phản hồi intent → khóa chéo/cầm). Nghiệm thu:
   M5a ≥ 16/20 bằng TAY THẬT (lần đầu M5 đo thật, không chỉ harness) + hồi
   quy V50/V51/V53.
2. **Vòng tay máy đẹp hơn** — SAU vòng xoay, TRƯỚC V56 chiều sâu. Phạm vi:
   thiết kế 2–3 phương án → user chọn → code visual-only (như V55) + đo lại
   M2 + hồi quy M7. Không gộp vào vòng xoay (2 bài toán khác nhau; gộp thì
   1 vòng 2 mục, trái điều lệ "1 mục/vòng").
3. V56 chiều sâu, V57 xoay VẬT, V58 đặt lên cân — dời sau 2 vòng mới.

Số vòng đề xuất (Điều hành chốt cuối): chen 2 vòng mới trước V56 → vòng xoay
= **V56**, vòng tay đẹp = **V57**, chiều sâu → **V58**, xoay vật → **V59**,
đặt lên cân → **V60**, hàng đợi cũ dời **+2** (WF-11 V61–V63, WF-01 b.1 V64,
KT-04/05 V65, C-20 V66, guard V67, S-9/S-10 V68, kệ #19 V69, mô hình nhiệt
V70, photogate V71–V73, doc V74; mốc hoàn thành ~V74). Đổi số lần 3 — cần Điều
hành tuyên bố đợt sắp xếp lại mới theo Phiên 15 §1.2 (như Phiên 16 đã làm).
Lưu ý rủi ro nhầm tên: V57 cũ là "xoay vật", V57 mới là "tay đẹp" — doc các
vòng phải ghi rõ "xoay KHUNG NHÌN" vs "xoay VẬT" vs "tay đẹp" theo TQ-14-S-2,
không dùng chữ "xoay" trần.

Phương án thay thế đã cân nhắc và bác: gộp vòng sửa xoay vào V56 chiều sâu
(tiết kiệm 1 số vòng) — bác vì 2 bài toán khác nhau (xoay = cổng 2 tay +
ngưỡng P + phản hồi; chiều sâu = map Z + nhiễu giữa đoạn + hiệu chuẩn 2
điểm), nghiệm thu khác nhau (M5 vs M1-Z), gộp thì 1 vòng làm 2 mục, rủi ro 1
mục hỏng kéo cả vòng lại. Điều lệ: 1 mục/vòng.

Điểm bất đồng ghi lại (không giấu): thứ tự vòng xoay trước vòng tay đẹp khác
thứ tự liệt kê trong lệnh user ("sửa lỗi xoay + đổi tay máy đẹp hơn" — liệt kê
xoay trước, nhưng cả 2 đều "làm ngay"). Báo cáo này xếp xoay trước vì
UD-17-S-1/S-2 nghiêm trọng (chặn điều khiển), tay đẹp không chặn bài học nào
(UD-17-S-6). Nếu Điều hành xếp tay đẹp trước (vì thiết kế phương án tay cần
thời gian user chọn, làm song song được) thì cũng chấp nhận được — nhưng code
tay đẹp vẫn phải sau khi user chọn phương án, không code trước.

Điều kiện dừng (§3 điều lệ): CHƯA ĐẠT — UD-17-S-1/S-2 là nghiêm trọng mới làm
được ở local; M5/M1-Z/M3 vẫn "chưa đo" bằng tay thật; phiếu D + phiếu R chưa
có.
