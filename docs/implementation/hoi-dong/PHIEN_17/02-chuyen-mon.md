# Phiên 17 — Báo cáo AI Chuyên môn (02-chuyen-mon.md)

**Ngày:** 2026-12-02 ~13:45 · **Vai trò:** AI Chuyên môn (vật lý / sư phạm /
chương trình) — chỉ đánh giá, không chạm code, không bàn hiệu năng.
**Trạng thái hệ thống lúc đánh giá:** v2.6.0 đã lên main qua PR #8 merge
~13:30; Vercel xác nhận 13:37 web chạy đúng `index-BzJ7_x4t.js` (chunk V55).
V55 tay robot khớp rõ đã lên web. Hàng đợi cũ: V56 chiều sâu, V57 xoay VẬT,
V58 đặt chính xác lên cân, V59–V61 WF-11, V62 WF-01 b.1, V63 KT-04/05,
V64 C-20, V65 guard, V66 S-9/S-10, V67 kệ #19, V68 mô hình nhiệt,
V69–V71 photogate, V72 doc.
**Sự kiện kích hoạt phiên:** user test tay thật trên web v2.6.0 lúc ~13:38,
báo 2 việc (KHÔNG phải do cache — Vercel đã xác nhận bản mới lúc 13:37):
(1) xoay khung nhìn 2 tay không điều khiển được (1 tay đưa ra + 1 tay đưa
vào theo chiều sâu thì khung nhìn phải xoay, nhưng không xoay);
(2) bàn tay V55 vẫn xấu. User lệnh ưu tiên 2 việc này trước hàng đợi cũ.

**Kết luận chính của Chuyên môn:** (a) Cử chỉ xoay khung nhìn đúng về vật lý
và sư phạm theo thiết kế — lỗi nằm ở **điều kiện vào quá chặt trên máy thật
của user**, không nằm ở ý tưởng cử chỉ; 2 nghi phạm có số đo thật khớp đúng
ngưỡng là G12 dừng-xoay-khi-máy-chậm 50 ms (median máy user đo được 54 ms)
và cửa 2 tay 60 ms (median 29/49/54 ms, sát cửa). (b) "Sửa theo số liệu thật"
phải có nghĩa cụ thể: vòng sửa bắt đầu bằng **bảng chẩn đoán hiển thị số
thật trên máy user** (P trực tiếp, trạng thái cổng, khóa nào đang giữ, lý do
chặn), rồi mới đổi ngưỡng/gain theo số đo đó; đổi ngưỡng khi chưa có số đo
là đoán. (c) Tay đẹp hơn phải đạt tiêu chí "đẹp mà vẫn dạy được" (§5) —
V55 chỉ đổi hình học tối thiểu nên trông vẫn như khung xương gắn vòng, không
phải tay máy. (d) Về thứ tự: sửa xoay trước, tay đẹp sau, hai vòng riêng
(§6) — xoay là chức năng hỏng chặn việc dạy, tay đẹp là thẩm mỹ; tay đẹp
thiết kế sau khi xoay chạy được mới biết tay bị nhìn nghiêng bao nhiêu.

---

## §1. Cử chỉ xoay khung nhìn — đúng/sai về vật lý và sư phạm

### CM-17-1.1 — Quy ước hướng xoay (P > 0 → quẹo phải): ĐÚNG, giữ nguyên
- **Mức:** ghi chú.
- **Vị trí:** thiết kế `THIET_KE_XOAY_KHUNG_NHIN_2_TAY.md` §2.6; doc V51
  `INTL_VONG51_XOAY_KHUNG_NHIN.md` §1 (chuỗi dấu đã đo lại: P > 0 → quẹo
  phải = ArrowRight = `rotateCameraOffset` yaw < 0); Phiên 15 Q1 giữ +1.
- **Hành vi hiện tại:** tay phải đi tới + tay trái đi lui → quẹo phải.
  Đây là **quy ước cần dạy + đo**, không phải chân lý vật lý (thiết kế §2.6
  tự ghi: tưởng tượng "đẩy khung cảnh" vs "tự đi vòng quanh bàn" cho dấu
  ngược nhau).
- **Hành vi đúng:** giữ `HAND_VIEWPORT_ROTATE_SIGN = +1`
  (`handMath.ts:2386`) tới khi M5a đo thấy đa số quẹo ngược thì đổi 1 hằng
  số. User báo "không điều khiển được", **không** báo "quay ngược chiều" —
  dấu chiều chưa phải nghi phạm.
- **Đề xuất sửa:** vòng sửa xoay KHÔNG đổi dấu. M5a (≥ 16/20 đúng chiều)
  vẫn là phép đo quyết định dấu, đo sau khi sửa xong (xem §3).

### CM-17-1.2 — Tốc độ/gain gần ngưỡng vào: QUÁ CHẬM để người thử cảm nhận
- **Mức:** nên sửa.
- **Vị trí:** `handMath.ts:2398` (`HAND_VIEWPORT_ROTATE_K_DEG_PER_S = 150`),
  `:2402` (tối đa 60°/s); thiết kế §2.4; doc V51 §3 (P = 0,2 → ~0,74°/khung).
- **Hành vi hiện tại:** ở ngưỡng vào P = 0,12 thì ω ≈ 150 × (0,12 − 0,05)
  ≈ **10°/s** — 2 giây chỉ quay ~20°. Người thử lần đầu đẩy tay, thấy khung
  hình gần như đứng yên, sẽ kết luận "không điều khiển được" dù tracker
  đang quay đúng luật. Đây là lỗi **cảm nhận**, không phải lỗi logic: tốc
  độ "chỉnh tinh" ở ngay ngưỡng vào là đúng cho người đã quen, nhưng sai
  cho lần thử đầu — người dùng không có cách nào biết hệ thống đã nhận cử
  chỉ của mình.
- **Hành vi đúng:** người làm cử chỉ phải **thấy ngay trong ~1 s** rằng hệ
  thống đã nhận (khung hình nhúc nhích rõ + chip/dòng trạng thái hiện ngay
  từ lúc vào `intent`, không chờ tới lúc `rotating`). Tốc độ chỉnh tinh vẫn
  giữ cho lúc đã quay ổn định.
- **Đề xuất sửa:** vòng sửa phải có phản hồi nhận-cử-chỉ ngay ở `intent`
  (chip + dòng panel hiện từ khi vào intent, không chỉ khi rotating) và
  xem lại đường cong gain gần ngưỡng (ví dụ: tốc độ tối thiểu cảm nhận
  được ngay sau xác nhận, rồi mới về đường tỉ lệ) — quyết bằng số đo tay
  thật, không đoán số mới (xem §3).

### CM-17-1.3 — Kẹp góc ±120°/phiên: HỢP LÝ về sư phạm, giữ nguyên
- **Mức:** ghi chú.
- **Vị trí:** `handMath.ts:2406` (`HAND_VIEWPORT_ROTATE_MAX_DEG = 120`);
  thiết kế §3.3; Phiên 15 Q2 giữ ±120°.
- **Hành vi hiện tại:** tổng góc lệch so với home phiên kẹp ±120°; vượt thì
  dừng ở biên, quay ngược lại bình thường (E10); thả tay rồi làm phiên mới
  thì quay tiếp được (ratchet Q6).
- **Hành vi đúng:** ±120° đủ để học sinh nhìn bàn từ 2 bên hông + chéo sau
  mà không lộ mặt sau kệ (kệ che hết vật trên bàn, học sinh mất phương
  hướng). Quay 360° không cần cho việc "xem góc khác" trong giờ học.
- **Đề xuất sửa:** không đổi ±120°. Nhưng M5e (ratchet: thả tay rồi quay
  tiếp có được không) vẫn **"chưa đo"** — vòng sửa phải đo M5e trên tay
  thật, vì nếu ratchet không chạy thì ±120°/phiên trở thành trần cứng và
  user sẽ tưởng "xoay hết cỡ rồi, không xoay thêm được".

### CM-17-1.4 — Chỉ yaw, không pitch/dolly/quán tính/snap-back: ĐÚNG, giữ
- **Mức:** ghi chú.
- **Vị trí:** thiết kế §4.3 (bảng chống say); doc V51 §1 (chỉ yaw, pitch = 0).
- **Hành vi hiện tại:** quay quanh tâm bàn, giữ khoảng cách/cao độ, dừng
  là giữ góc, không quán tính, không quay về.
- **Hành vi đúng:** đúng về chống say (quay cả khung hình là cử chỉ dễ gây
  say nhất; dolly + yaw cùng lúc = cảm giác "lao vào" bàn; khung nhìn trôi
  sau khi tay dừng là nguyên nhân say số 1). Không được nới lỏng các giới
  hạn này để "cho quay mạnh hơn" khi sửa gain.
- **Đề xuất sửa:** không đổi. M5d (0 chóng mặt ở tốc độ thường, dừng
  ≤ ~150 ms) vẫn là tiêu chí nghiệm thu sau sửa.

---

## §2. Chẩn đoán "không điều khiển được" — nghi phạm xếp theo bằng chứng thật

Thứ tự dưới đây là thứ tự **xác suất theo số đo thật đã có**, không phải
thứ tự liệt kê trong thiết kế. Cả 5 nghi phạm đầu đều có chung một triệu
chứng từ phía user ("đẩy tay mà khung nhìn không xoay") nên không thể phân
biệt bằng lời kể — chỉ phân biệt được bằng số đo trong lúc làm cử chỉ
(xem §3).

### CM-17-S-1 — G12 dừng-xoay-khi-máy-chậm 50 ms có thể đang giết mọi lần xoay — NGHIÊM TRỌNG
- **Vị trí:** `handMath.ts:2409`
  (`HAND_VIEWPORT_ROTATE_SLOW_MEDIAN_MS = 50`); `HandCameraPanel.tsx:1278`
  (comment G12: median inference > 50 ms trong lúc xoay → dừng xoay + 1
  hint); thiết kế §6.1 E7; doc V51 §1 ("hint máy yếu (median > 50 ms,
  1 lần/phiên)").
- **Hành vi hiện tại:** đang xoay mà median inference vượt 50 ms thì dừng
  xoay + hiện 1 hint "máy đang chậm".
- **Số đo thật:** D0(a) đo trên máy user ngày 2026-11-28: median inference
  **29/49/54 ms** (3 lần đo). Con số 54 ms **vượt ngưỡng 50 ms** của G12.
  Nghĩa là: ngay cả khi user làm đúng cử chỉ và tracker đã vào `rotating`,
  máy user có thể vượt 50 ms giữa chừng → xoay bị dừng ngay + chỉ hiện 1
  hint máy yếu (hiện 1 lần/phiên, dễ bỏ qua). User sẽ thấy "đẩy tay mà
  không xoay" — đúng triệu chứng đã báo.
- **Hành vi đúng:** ngưỡng dừng-vì-máy-chậm phải cao hơn median thật của
  máy user một biên độ an toàn, hoặc chỉ dừng khi median vượt ngưỡng liên
  tục một khoảng (không dừng vì 1 nhịp vượt thoáng qua). Ngưỡng 50 ms đặt
  ra khi chưa có số D0(a) 54 ms trên máy user.
- **Đề xuất sửa:** đây là nghi phạm số 1 để vòng sửa kiểm tra đầu tiên
  bằng số đo trực tiếp trên máy user (median lúc đang xoay là bao nhiêu,
  có vượt 50 ms không, hint máy yếu có hiện không). Nếu đúng, sửa ngưỡng
  hoặc luật dừng theo số đo — và ghi rõ số mới + lý do vào doc vòng sửa.
  **Không** được chỉ tắt G12 đi mà không thay bằng luật khác (máy yếu thật
  thì quay bằng tín hiệu thưa sẽ giật → say).

### CM-17-S-2 — Cửa 2 tay 60 ms sát median máy user → cổng nhấp nháy — NGHIÊM TRỌNG
- **Vị trí:** `HandCameraPanel.tsx:1610` (cổng hiệu năng 2 tay — bật khi
  median < 60 ms trong 5 s); `:29–31` (comment: V50 nới từ 40 ms, D0(a)
  median tay thật 29/49/54 ms); `:1171–1186` (báo 1 lần khi cổng đóng, kèm
  median).
- **Hành vi hiện tại:** chỉ bật chế độ 2 tay khi median inference GPU
  < 60 ms trong 5 giây. D0(a) 54 ms chỉ còn **6 ms biên** dưới cửa 60 ms.
  Median dao động theo ánh sáng/tải máy là chuyện thường — chỉ cần 1 nhịp
  đo vượt 60 ms là cổng đóng lại, 2 tay tắt, mọi tracker 2 tay (zoom,
  twist, viewport-rotate) về idle. Muốn vào lại `intent` phải giữ
  |P| ≥ 0,12 cùng dấu liên tục 200 ms — cổng nhấp nháy làm bộ đếm 200 ms
  không bao giờ đủ.
- **Hành vi đúng:** cổng 2 tay phải **ổn định** trong suốt buổi dùng trên
  máy user (mở thì mở hẳn, đóng thì đóng hẳn kèm lý do rõ), không nhấp
  nháy theo từng nhịp đo. Một cổng nhấp nháy là cổng không dùng được.
- **Đề xuất sửa:** vòng sửa đo median thực tế trên máy user trong lúc làm
  cử chỉ (không phải median lúc đo D0(a) ngày 28/11 — máy/ánh sáng có thể
  đã khác), rồi quyết: nới cửa, thêm hysteresis cho cổng (vào 60 ms / ra
  cao hơn, ví dụ 80 ms — con số do KT quyết theo số đo), hoặc tách cổng
  riêng cho viewport-rotate. Ghi số đo + số mới vào doc vòng sửa.

### CM-17-S-3 — Đua khóa chéo: cử chỉ xoay thật gần như luôn làm tăng span → zoom thắng — NÊN SỬA
- **Vị trí:** thiết kế §3.5 (khóa cử chỉ confirm trước; hòa cùng khung thì
  zoom thắng); doc V51 §1 (khóa chéo `TwoHandGestureArbiter`); §3 fixture
  F4/F5 (P nhanh → viewport confirm trước; span nhanh → zoom confirm
  trước).
- **Hành vi hiện tại:** zoom và xoay khung nhìn cùng cổng vào (2 tay mở +
  không cầm vật); tracker nào confirm trước thì khóa, hòa thì zoom thắng.
  Fixture F4/F5 chứng minh phân biệt được khi 2 tín hiệu tách sạch (P đổi,
  span ≈ const — hoặc ngược lại).
- **Vấn đề sư phạm/vật lý:** trên tay thật, 2 tín hiệu **không tách sạch**.
  Đẩy 1 tay lại gần camera thì tay đó to lên trên ảnh VÀ vị trí ảnh của nó
  dịch ra ngoài theo phối cảnh → span |lm9_A − lm9_B| tăng theo. Nghĩa là
  cử chỉ xoay "chuẩn" của user gần như luôn sinh ra cả tín hiệu zoom. Nếu
  zoom confirm trước (cùng 200 ms), viewport-rotate bị khóa tới khi zoom
  kết thúc VÀ cả 2 tín hiệu về trung tính — user đẩy tay xoay thì khung
  hình **phóng to** thay vì xoay, hoặc không làm gì nếu zoom cũng chưa đủ
  ngưỡng. Từ phía user, đó vẫn là "không điều khiển được".
- **Hành vi đúng:** luật khóa phải phân biệt được cử chỉ xoay thật ngay cả
  khi span tăng kèm theo (ví dụ: xét tỉ lệ P/span thay vì xét ai confirm
  trước, hoặc cho viewport-rotate ưu tiên khi P vượt ngưỡng mạnh trong lúc
  span chỉ tăng nhẹ). Mức ưu tiên nào thì do số đo tay thật quyết.
- **Đề xuất sửa:** vòng sửa đo trên tay thật: khi user làm cử chỉ xoay,
  span thay đổi bao nhiêu % đồng thời với P? Nếu span tăng > 10% trong đa
  số lần thử thì luật khóa hiện tại sai với tay thật (dù đúng trên
  fixture), phải sửa luật — không được sửa bằng cách bắt user "đẩy tay
  thẳng hơn" (dạy học sinh sửa động tác để vừa luật máy là dạy sai).

### CM-17-S-4 — Ngưỡng vào |P| ≥ 0,12 ≈ chênh lệch cỡ tay 13% là ước lượng chưa đo — NÊN SỬA
- **Vị trí:** `handMath.ts:2390` (`HAND_VIEWPORT_ROTATE_ENTER = 0,12`);
  thiết kế §2.3 (bảng ngưỡng: "≈ chênh lệch cỡ tay ~13%… tương đương một
  tay tiến ~7 cm + một tay lùi ~7 cm ở khoảng cách ngồi thường — **con số
  cm này là ước lượng, phải đo lại bằng tay thật**").
- **Hành vi hiện tại:** phải giữ |P| ≥ 0,12 cùng dấu liên tục 200 ms mới
  bắt đầu quay. P = ln(s_phải/s_trái) — s_ref chung triệt tiêu nên hiệu
  chuẩn không ảnh hưởng P, nhưng **biên độ đẩy tay** thì ảnh hưởng trực
  tiếp: user đẩy mỗi tay ~3–4 cm thì P chỉ ≈ 0,05–0,06, dưới ngưỡng vào,
  tracker không bao giờ rời idle.
- **Hành vi đúng:** ngưỡng vào phải nằm trong tầm đẩy tay tự nhiên của
  user (đẩy vừa phải, không phải rướn hết cỡ), với biên độ dự phòng cho
  tay nhỏ/ngồi xa (học sinh lớp 6 tay nhỏ hơn, ngồi xa hơn → cùng độ đẩy
  cm cho P nhỏ hơn).
- **Đề xuất sửa:** vòng sửa đo P_max user đạt được khi làm cử chỉ tự nhiên
  (không rướn), rồi đặt ngưỡng vào dưới P_max đó một biên độ an toàn.
  Nếu P_max tự nhiên < 0,12 thì ngưỡng 0,12 sai với tay thật và phải hạ —
  ghi số đo + số mới vào doc vòng sửa. Tuyệt đối không hạ ngưỡng chỉ để
  "cho chạy được" mà không đo (thiết kế §7.3 đã cấm: hạ ngưỡng = quay sai
  hướng = dạy sai + gây say).

### CM-17-S-5 — Tay không mở đủ thì hệ thống im lặng, user tưởng lỗi — NÊN SỬA
- **Vị trí:** `handMath.ts:754` (`isZoomOpenPose` — ≥ 4/5 ngón xòe, không
  chụm); `:2420` (cả 2 tay đều mở mới vào intent viewport-rotate);
  doc V51 §1 (idle → intent khi "2 tay mở + …").
- **Hành vi hiện tại:** cử chỉ xoay đòi cả 2 tay **mở**. Nếu user làm cử
  chỉ đẩy/kéo với tay hơi khum (ngón chưa duỗi hết — rất thường gặp khi
  người ta "đẩy" bằng cả bàn tay), `isZoomOpenPose` sai → tracker không
  vào intent, hệ thống **im lặng hoàn toàn** (không hint, không chip).
- **Hành vi đúng:** khi user giơ 2 tay và di chuyển theo chiều sâu nhưng
  pose chưa đạt, hệ thống phải nói rõ "mở hết 2 bàn tay ra rồi đẩy/kéo"
  thay vì im lặng. Im lặng là phản hồi tệ nhất trong dạy học: học sinh
  không biết mình sai ở đâu.
- **Đề xuất sửa:** vòng sửa thêm phản hồi "tay chưa mở đủ" (hint 1 lần +
  dòng panel) khi phát hiện 2 tay đang di chuyển sâu ngược nhau nhưng pose
  chưa mở. Không nới pose (nới pose = lẫn với chụm/cầm) khi chưa có số đo.

### CM-17-S-6 — P₀ trôi tự nhiên (tay phải to hơn tay trái 5–10%) — GHI CHÚ
- **Vị trí:** doc V51 §5 mục 1 (hệ quả chấp nhận theo Q7: độ lệch bẩm sinh
  2 tay không được trừ; tay lệch ≥ 13% có thể tự vào intent khi đứng yên);
  `handMath.ts:2483` (tín hiệu = P đã lọc, P₀ = 0).
- **Hành vi hiện tại:** P₀ = 0, không trừ độ lệch bẩm sinh. Tay phải to
  hơn tay trái 5–10% là bình thường → P₀ ≈ 0,05–0,10 ngay khi đứng yên.
  Nếu P₀ của user là +0,08 thì user chỉ cần đẩy thêm ~0,04 nữa là tới
  ngưỡng vào (dễ quẹo phải, khó quẹo trái); nếu P₀ = −0,08 thì ngược lại.
  Quay 1 chiều dễ, chiều kia khó — user có thể tưởng "chiều này hỏng".
- **Hành vi đúng:** đo P₀ lúc đứng yên của user; nếu |P₀| lớn thì hiệu
  chuẩn riêng từng tay (follow-up đã ghi ở V51 §6, NCKH option (a)).
- **Đề xuất sửa:** vòng sửa đo P₀ đứng yên trong bảng chẩn đoán (§3). Nếu
  |P₀| ≥ 0,05 thì ghi rõ vào doc vòng sửa và xếp hiệu chuẩn riêng từng tay
  vào vòng sau (V56 chiều sâu đã có hiệu chuẩn 2 điểm — xem xét gộp).

### CM-17-S-7 — "Dừng khi cầm" là đúng thiết kế, không phải bug — GHI CHÚ
- **Vị trí:** doc V51 §1 (G6/M5h: đang cầm vật thì không xoay khung nhìn);
  §3 (M5h 5/5); thiết kế §5 hàng 5 (2 tay mở, |P| ≥ 0,12, đang cầm →
  **không cử chỉ nào**).
- **Hành vi hiện tại:** đang cầm vật thì xoay khung nhìn bị chặn im lặng
  (panel reset tracker ở nhánh holding).
- **Hành vi đúng:** đúng thiết kế — twist xoay VẬT dùng chung kênh 2 tay,
  nên cầm vật + xoay khung nhìn cùng lúc sẽ nhập nhằng ý định. Nhưng từ
  phía user, "cầm vật rồi xoay khung nhìn xem góc khác" là nhu cầu tự
  nhiên; nếu user vô tình đang cầm vật mà thử xoay khung nhìn thì hệ thống
  im lặng và user kết luận "xoay hỏng".
- **Đề xuất sửa:** vòng sửa KHÔNG bỏ luật dừng-khi-cầm. Nhưng bảng chẩn
  đoán (§3) phải hiện rõ lý do "đang cầm vật nên khung nhìn đứng yên"
  khi rơi vào trường hợp này — phân biệt **bug** với **đúng thiết kế nhưng
  user không biết**. Nếu đo thấy đa số lần thử của user rơi vào trường hợp
  này thì đó là vấn đề dạy (hướng dẫn chưa nói rõ), không phải vấn đề code.

### CM-17-S-8 — freezeZ: Z là kênh nhiễu nhất, dễ chặn xoay khi tay ở xa — GHI CHÚ
- **Vị trí:** thiết kế §6.1 E4 (freezeZ 1 tay → không bắt đầu / dừng phiên);
  doc V51 §1 (điều kiện vào: "chiều sâu tin được"); V49/V52: nhiễu giữa
  đoạn hiệu chuẩn 2 điểm σ 10–14 mm ở jitter ≥ 5%, vượt M6-a 10 mm.
- **Hành vi hiện tại:** chiều sâu 1 tay không tin (s nhảy > 25%/khung,
  lòng bàn tay xoay cạnh, s/s_ref ngoài [0,4, 2,5]) thì không xoay.
- **Hành vi đúng:** đúng về an toàn (quay bằng tín hiệu nhiễu = quay giật
  = say). Nhưng tay user ở xa (vươn tới kệ) thì s nhỏ, s/s_ref gần biên
  0,4, càng dễ freeze — M5f (xoay khi tay ở kệ) vẫn **"chưa đo"**.
- **Đề xuất sửa:** vòng sửa ghi số lần freezeZ trong lúc user thử xoay
  (bảng chẩn đoán §3). Nếu freezeZ là lý do chặn chính thì việc sửa thuộc
  về kênh Z (V56 chiều sâu), không phải tracker xoay — Điều hành xếp thứ
  tự theo kết quả này.

---

## §3. "Sửa theo số liệu thật" — định nghĩa cụ thể cho vòng sửa xoay

Lệnh của user (13:38) nói "đo và quyết theo số liệu thật, không đoán".
Chuyên môn định nghĩa cụ thể như sau — vòng sửa xoay **không được** đổi
bất kỳ ngưỡng/gain nào khi chưa có 3 loại số sau, đo trên **máy và tay thật
của user** (không phải fixture, không phải máy dev):

1. **Bảng chẩn đoán hiển thị trong lúc thử (phần bắt buộc của vòng sửa,
   làm TRƯỚC khi đổi ngưỡng):** một bảng đọc số trực tiếp trên màn hình
   user trong lúc làm cử chỉ, gồm: P trực tiếp (và P_max đạt được mỗi lần
   thử); trạng thái cổng 2 tay (mở/đóng) + median inference hiện tại; khóa
   nào đang giữ (zoom / viewport / không khóa); lý do chặn nếu không xoay
   (đang cầm / freezeZ tay nào / tay chưa mở đủ / máy chậm > 50 ms / P
   chưa tới ngưỡng). User đọc số trong lúc đẩy tay; vòng sửa ghi lại các
   số này làm bằng chứng quyết định. Không có bảng này thì mọi lần thử
   sau đều là "thử mù" như lần 13:38 vừa rồi.
2. **Số đo quyết định ngưỡng/gain:** P_max khi đẩy tự nhiên (không rướn)
   mỗi chiều; P₀ lúc đứng yên; median inference lúc đang xoay (có vượt
   50 ms không, bao nhiêu lần); span thay đổi % khi làm cử chỉ xoay;
   số lần zoom thắng / số lần freezeZ / số lần cổng đóng trong 10 lần thử.
   Ngưỡng vào, gain, ngưỡng máy-chậm, luật khóa chỉ được đổi theo các số
   này, mỗi số đổi ghi rõ "số cũ → số mới, vì số đo X".
3. **Đo lại M5 trên tay thật sau sửa (nghiệm thu vòng, không phải việc
   thêm):** M5a ≥ 16/20 đúng chiều; M5c ≤ 1/10 nhầm với zoom; M5h 5/5
   dừng-khi-cầm; M5d dừng ≤ ~150 ms + 0 chóng mặt; M5e ratchet (thả tay
   rồi quay tiếp được không). M5 toàn bộ hiện **"chưa đo"** (doc V51 §6) —
   vòng này chốt vòng sửa xoay bằng M5 thật, không bằng harness.
   Phiếu test D buổi sáng vẫn chưa có; vòng sửa không đợi phiếu D mới làm
   (user lệnh làm ngay), nhưng số chẩn đoán trong chính vòng sửa thay cho
   phiếu D ở phần này.

---

## §4. Ảnh hưởng của việc sửa xoay tới guard / workflow / các vòng khác

- **Guard/solver/workflow: KHÔNG ảnh hưởng.** Xoay khung nhìn chỉ đổi góc
  camera (thiết kế §1.1, §3.4; doc V51 §1): vị trí/góc vật, số đo,
  guard, solver giữ nguyên. Không workflow nào chấm góc nhìn.
- **Ảnh hưởng gián tiếp duy nhất — tay V55 nhìn từ góc nghiêng:**
  doc V55 §6 mục 2: vòng torus ở mặt phẳng XY thành elip/mỏng dần khi
  khung nhìn xoay sang bên. Khi xoay khung nhìn sửa xong và được dùng
  thường xuyên, tay ảo sẽ bị nhìn từ góc nghiêng **nhiều hơn** — vòng tay
  đẹp (§5) phải xử lý điểm này (billboard cho vòng theo camera, hoặc vòng
  3D thật), nếu không tay đẹp lúc nhìn thẳng sẽ xấu lúc nhìn nghiêng.
- **Cửa 2 tay là tài nguyên chung:** nới cửa 60 ms hay đổi luật khóa chéo
  đều ảnh hưởng zoom (M4) và twist (M5g) — cùng cổng 2 tay. Hồi quy bắt
  buộc sau vòng sửa: fixture zoom (M4) + twist (M5g) + V50/V51/V52 script
  xanh; nếu zoom/twist hỏng vì sửa xoay thì vòng sửa chưa xong.
- **V56 chiều sâu:** nếu chẩn đoán (§2, CM-17-S-8) cho thấy freezeZ là lý
  do chặn chính thì việc sửa thuộc về kênh Z — Điều hành cân nhắc gộp phần
  đó vào V56 thay vì sửa trong vòng xoay.

---

## §5. Tay máy đẹp hơn — tiêu chí "đẹp mà vẫn dạy được"

### CM-17-G-1 — Tiêu chí đẹp (bắt buộc cho mọi phương án, không chỉ "trông hay") — NÊN SỬA
Một phương án tay máy chỉ được coi là "đẹp hơn" nếu đạt **cả 6 tiêu chí**
sau — đẹp mà mất 1 tiêu chí thì không dạy được:
1. **Khớp đọc được ngay là khớp cơ khí:** nhìn lần đầu đã thấy đây là tay
   máy (khớp to, rõ trục xoay, đoạn thẳng cứng) — không phải khung xương
   người gắn thêm chi tiết.
2. **Trạng thái đọc được khi TẮT MÀU:** chụm đọc được bằng hình dạng (khe
   ngón cái–trỏ thu hẹp — V55 đã chứng minh 109,9 → 18,0 mm, chênh
   91,9 mm ≥ 25 mm, doc V55 §5). Mở/chụm phải khác nhau rõ bằng hình dạng,
   không chỉ bằng màu (UD-16-G-1: mù màu / ánh sáng huỳnh quang làm cam
   nhạt lẫn cam đậm). Cầm vs chụm-trượt đọc bằng vật gắn trên tay (V55 §6
   mục 3 đã chốt — không bắt tay tự phân biệt).
3. **Gọn, không rối:** chi tiết không được rối khi nhìn từ xa, tay nhỏ,
   hoặc ở mini 96×72 (V55 §1: chi tiết robot ở cỡ mini dưới 1 px — phương
   án mới phải kiểm tra ở cỡ mini, không chỉ ở cỡ lớn).
4. **Đọc được từ góc nghiêng:** vòng/khớp không được biến mất hay thành
   đường mỏng khi khung nhìn xoay sang bên (V55 §6 mục 2 — vòng XY thành
   elip). Phương án phải có cách xử lý góc nghiêng (billboard, vòng 3D,
   hoặc khớp cầu đủ to để không cần vòng).
5. **Giữ quy ước màu:** xanh dương/xanh lá khi chưa cầm, cam khi cầm
   (quyết định user 2026-11-27 ~13:46 + 2026-11-28 ~05:31 — chụm → cam
   ngay). Không đổi màu nền tay, không thêm màu thứ tư làm trạng thái thứ
   tư (V51 §5 mục 3 đã bỏ viền tím vì lý do này — chỉ dùng tím cho phản
   hồi xoay, không dùng cho trạng thái tay).
6. **Khớp tỉ lệ cỡ tay:** khớp to theo tay (cùng hệ số `HAND_AVATAR_SCALE_M`
   như V55 §3.1) — tay học sinh nhỏ không được thành tay máy kềnh càng.

### CM-17-G-2 — Vì sao V55 bị chê xấu (chẩn đoán, không phải chê lại) — GHI CHÚ
- **Vị trí:** doc V55 §1, §3.2–§3.3, §6 mục 2.
- **Hành vi hiện tại:** V55 chỉ đổi hình học tối thiểu trên khung xương cũ:
  cầu khớp to hơn (9 mm) + vòng torus phẳng + đoạn cylinder đầu phẳng.
  Nhìn từ xa, tay vẫn là khung xương người với các chấm to hơn — **ngôn ngữ
  hình dạng không đổi** (xương + chấm), chỉ thêm chi tiết. Vòng torus nằm
  phẳng XY nên nhìn nghiêng thành elip; cylinder đầu phẳng không có cảm
  giác "thanh máy" (không có vỏ bọc, không có trục khớp, không có chi tiết
  cơ khí).
- **Hành vi đúng:** phương án mới phải đổi hẳn ngôn ngữ hình dạng (ví dụ:
  khớp có trục + vỏ bọc, đoạn có dạng thanh máy, bàn tay có khối) chứ không
  chỉnh nhỏ kích thước vòng/cầu rồi đẩy luôn — đúng lệnh user 13:38 ("đừng
  chỉ chỉnh nhỏ rồi đẩy luôn").
- **Đề xuất sửa:** thiết kế 2–3 phương án theo lệ V55 (thiết kế trước, user
  chọn rồi mới code), mỗi phương án ghi rõ đạt 6 tiêu chí §5.1 ở mức nào
  và tốn bao nhiêu chunk (xem CM-17-G-4).

### CM-17-G-3 — Ảnh tay robot user gửi sáng 02/12 là mốc tham khảo bắt buộc — GHI CHÚ
- Ảnh user gửi sáng nay (khớp rõ, gọn, Iron Man) là mốc "đẹp" mà user đã
  chọn bằng mắt. Tôi (AI Chuyên môn) **không xem được ảnh đó trong báo cáo
  này** nên không mô tả chi tiết ảnh — người viết thiết kế phương án phải
  đối chiếu trực tiếp ảnh đó và ghi rõ mỗi phương án lấy yếu tố nào từ ảnh
  (dạng khớp, độ gọn, chi tiết cơ khí). Không được thiết kế phương án mà
  không nhìn ảnh.

### CM-17-G-4 — Ngân sách chunk cho tay đẹp: chỉ còn 14.583 B tới ngưỡng cảnh báo — NÊN SỬA
- **Vị trí:** doc V55 §7 (chunk 1.015.417 B; dư 14.583 B tới ngưỡng cảnh báo
  1.030.000 B, dư 33.159 B tới trần cứng 1.048.576 B).
- **Hành vi hiện tại:** V55 chỉ tốn +127 B vì dùng chung 3 geometry. Tay
  đẹp hơn với nhiều chi tiết (vỏ bọc, trục khớp, nhiều geometry hơn) sẽ tốn
  nhiều hơn — dễ vượt ngưỡng cảnh báo.
- **Hành vi đúng:** ngưỡng 1.030.000 B chỉ có trong doc (không khóa trong
  script — Phiên 16 đính chính), nên vượt ngưỡng không làm fail script;
  nhưng vượt thì phải **ghi rõ và được chấp nhận công khai** trong doc vòng
  (bao nhiêu B, vì chi tiết nào), không lén vượt. Trần cứng 1.048.576 B
  thì không được vượt.
- **Đề xuất sửa:** mỗi phương án tay đẹp ghi kèm ước chunk; phương án nào
  vượt ngưỡng cảnh báo thì ghi rõ trong đề xuất trình user (để user chọn
  có biết).

---

## §6. Thứ tự 2 việc (khuyến nghị chuyên môn — Điều hành quyết số vòng)

1. **Sửa xoay khung nhìn TRƯỚC, tay đẹp SAU, hai vòng riêng, không gộp.**
   Lý do chuyên môn: (a) xoay là **chức năng hỏng** — học sinh không xem
   được góc khác, chặn việc dạy; tay đẹp là thẩm mỹ, không chặn dạy.
   (b) Tay đẹp thiết kế sau khi xoay chạy được thì mới biết tay bị nhìn từ
   góc nghiêng bao nhiêu (tiêu chí §5.1 mục 4 — billboard có cần không phụ
   thuộc vào việc xoay có dùng thường xuyên không). Thiết kế tay trước khi
   xoay chạy có nguy cơ làm lại. (c) Tay đẹp cần user chọn phương án trước
   khi code — trong lúc chờ user chọn, vòng sửa xoay code được ngay, không
   phải đợi.
2. **Không gộp 2 việc vào 1 vòng:** tiêu chí nghiệm thu khác nhau (xoay:
   M5 tay thật; tay đẹp: nhìn + M2/M7), rủi ro khác nhau (xoay chạm tracker
   logic + cổng chung; tay visual-only). Gộp thì 1 vòng mang 2 họ rủi ro,
   battery lẫn lộn, khó chốt.
3. **V56 chiều sâu dời sau cả 2 việc** (theo lệnh user 13:38: ưu tiên 2
   việc này trước hàng đợi cũ). Nhưng nếu chẩn đoán vòng sửa xoay cho thấy
   freezeZ là lý do chặn chính (CM-17-S-8) thì phần sửa kênh Z có thể gộp
   vào V56 — Điều hành quyết theo kết quả chẩn đoán.

---

## §7. Giả định chưa xác nhận liên quan tới 2 việc này (ghi rõ, không giấu)

| # | Giả định / số chưa xác nhận | Nguồn | Cần làm gì |
|---|---|---|---|
| D-1 | M5 toàn bộ (M5a/M5b/M5c/M5d/M5e/M5f/M5g/M5h) **"chưa đo"** trên tay thật | Doc V51 §6 | Đo lại sau vòng sửa xoay (§3 mục 3) |
| D-2 | Median inference máy user 29/49/54 ms — đo ngày 28/11, có thể đã khác (ánh sáng/tải máy) | D0(a), 2026-11-28 | Đo lại median lúc thử xoay trong vòng sửa (§3 mục 1) |
| D-3 | P₀ trôi tự nhiên 0,05–0,10 (tay phải to hơn tay trái 5–10%) | Doc V51 §5 mục 1 (G1) | Đo P₀ đứng yên của user trong vòng sửa |
| D-4 | Ngưỡng vào 0,12 ≈ 1 tay tiến ~7 cm + 1 tay lùi ~7 cm — **ước lượng, chưa đo** | Thiết kế §2.3 | Đo P_max tự nhiên trong vòng sửa (§3 mục 2) |
| D-5 | Hiệu chuẩn 2 điểm mất mỗi phiên (sRef mặc định 0,19 × videoWidth) — ảnh hưởng Z/freezeZ, không ảnh hưởng P (s_ref chung triệt tiêu) | KT-16-S-2, HandCameraPanel.tsx:385 | Ghi rõ trong vòng sửa nếu freezeZ là lý do chặn chính |
| D-6 | Nhiễu Z giữa đoạn σ 10–14 mm ở jitter ≥ 5% (vượt M6-a 10 mm) | V49/V52 | V56 chiều sâu (hướng thứ ba, không thử lại 2 ứng viên V52 đã bác) |
| D-7 | Phiếu test D buổi sáng **vẫn chưa có** (cỡ tay, khoảng cách ngồi, độ phủ Z thật) | Phiên 16 | Vòng sửa thu số chẩn đoán thay cho phiếu D ở phần xoay (§3); phiếu D vẫn cần trước V56 |
| D-8 | Ảnh tay robot user gửi sáng 02/12 — tôi không xem được trong báo cáo này | Lệnh user 13:38 | Người thiết kế phương án tay đẹp đối chiếu trực tiếp ảnh (CM-17-G-3) |

---

## §8. Đề xuất sửa tóm tắt (cho Điều hành)

**Vòng sửa xoay khung nhìn (làm trước):**
1. Bước chẩn đoán bằng số thật trên máy + tay user (bảng hiển thị P/cổng/
   khóa/lý do chặn — §3 mục 1) — làm TRƯỚC khi đổi ngưỡng.
2. Sửa theo số đo, thứ tự ưu tiên nghi phạm: (1) G12 ngưỡng máy-chậm 50 ms
   (CM-17-S-1); (2) cửa 2 tay 60 ms nhấp nháy (CM-17-S-2); (3) luật khóa
   chéo zoom↔xoay khi span tăng kèm (CM-17-S-3); (4) ngưỡng vào 0,12 theo
   P_max tự nhiên (CM-17-S-4); (5) phản hồi "tay chưa mở đủ" + phản hồi
   nhận-cử-chỉ ngay ở intent (CM-17-S-5, CM-17-1.2).
3. Phản hồi thấy ngay: chip + dòng panel từ lúc vào intent; làm nốt viền
   tay ảo lúc xoay (G10 — V51 §5 mục 3 bỏ dở) nếu kịp, không thì ghi
   follow-up.
4. Nghiệm thu bằng M5 tay thật (§3 mục 3) + hồi quy M4/M5g (cổng chung).

**Vòng tay máy đẹp hơn (làm sau, sau khi user chọn phương án):**
1. Thiết kế 2–3 phương án theo 6 tiêu chí §5.1, đối chiếu ảnh user gửi
   (CM-17-G-3), kèm ước chunk (CM-17-G-4).
2. Trình user chọn rồi mới code (lệ V55). Visual-only như V55; nghiệm thu
   bằng nhìn + M2/M7 (M2 ≥ 8/10, đọc trạng thái khi tắt màu).
3. Xử lý góc nghiêng (tiêu chí §5.1 mục 4) vì xoay khung nhìn nay dùng
   thường xuyên.

**Không làm trong 2 vòng này:** đổi dấu `HAND_VIEWPORT_ROTATE_SIGN` (chờ
M5a); đổi ±120° (chờ M5e); nới pitch/dolly/quán tính (chống say, §1.4);
bỏ luật dừng-khi-cầm (chờ M5h + dạy, CM-17-S-7); sửa kênh Z (thuộc V56,
trừ khi chẩn đoán chỉ ra freezeZ là lý do chặn chính).
