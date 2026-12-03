# PHIÊN 17 — BÁO CÁO AI TỔNG QUAN

- Ngày: 02/12/2026 ~13:45. Trạng thái hệ thống lúc đánh giá: **v2.6.0 đã lên
  main** qua PR #8 merge 2026-12-02 ~13:30 (nhánh release/v2.6.0 từ main
  2d152fe5, 6 commit snapshot, 381 file); Vercel xác nhận 13:37 web chạy
  đúng bản mới `dist/assets/index-BzJ7_x4t.js` (chunk V55). V55 tay robot
  khớp rõ đã lên web. Chunk chính **1.015.417 B** (dư 14.583 B tới ngưỡng
  cảnh báo 1.030.000 B, dư 33.159 B tới trần cứng 1.048.576 B).
- Lệnh mới của user (chat chính, 13:38, test tay thật trên web v2.6.0):
  (1) sửa lỗi xoay khung nhìn 2 tay — 1 tay ra + 1 tay vào theo chiều sâu
  thì khung nhìn phải xoay, nhưng hiện tại **không điều khiển được**;
  (2) bàn tay máy V55 vẫn xấu, làm đẹp hơn. User chốt đây là **lỗi thật
  trên tay thật, không phải do cache** — ghi đè giả thiết cache trong
  MEMORY.md (xem TQ-17-G-4). Ưu tiên 2 việc này trước hàng đợi cũ.
- Đã đọc: điều lệ hội đồng; doc V51 (`INTL_VONG51_XOAY_KHUNG_NHIN.md`),
  doc V55 (`INTL_VONG55_TAY_ROBOT.md`), thiết kế V55
  (`THIET_KE_V55_TAY_ROBOT.md`), thiết kế xoay khung nhìn
  (`THIET_KE_XOAY_KHUNG_NHIN_2_TAY.md` §§0–7), biên bản Phiên 16 §1–§7;
  code thật: `TwoHandViewportRotateTracker` + `TwoHandGestureArbiter`
  (`src/hand-tracking/handMath.ts` :2386–:2410, :2516–:2700, :2731–:2810),
  cổng 2 tay `TwoHandGate` (`handMath.ts` :1500–:1550), panel
  (`src/components/hand-tracking/HandCameraPanel.tsx` :1001–:1008,
  :1240–:1340, :1610, :1278–:1300). Ảnh tham chiếu tay robot trong media
  library (`~/workspace/user/media_library/image/image-1396de94.png`,
  02/12 01:31 — khớp mô tả "ảnh tay robot user gửi sáng nay"; nếu không
  phải ảnh đó thì vòng thiết kế phải đối chiếu lại ảnh đúng trong chat
  chính).
- Phạm vi vai Tổng quan: nhất quán tổng thể/thành phần, doc-code drift,
  chen hàng đợi, ưu tiên lớn nhất. Không đề xuất sửa code chi tiết thay
  AI Kỹ thuật; không kết luận thay AI Điều hành.

## §0. Tóm tắt ý kiến

1. **Ưu tiên lớn nhất lúc này là vòng sửa xoay khung nhìn** — đây là khả
   năng đã tuyên bố "xong" ở V51 (harness 98/0, M5 harness xanh) nhưng
   lần đo tay thật đầu tiên đã fail hoàn toàn (không xoay được chút nào).
   Một tính năng hỏng hẳn trên tay thật xếp trước mọi việc khác, kể cả
   V56 chiều sâu (theo đúng lý do Phiên 16 §1.1 mục 1 đã dùng cho xoay
   vật: khả năng hỏng hẳn xếp trước thao tác khó).
2. **Vòng tay đẹp là vòng thứ hai, không gộp vào vòng sửa xoay** — một
   vòng là sửa logic cử chỉ (M5), một vòng là visual-only (M2/nhìn) — 2
   họ rủi ro, 2 bộ tiêu chí, tiền lệ Phiên 16 §0.1 (không gộp V55 với
   V56) áp dụng nguyên vẹn. Tay đẹp cần user chọn trong 2–3 phương án
   trước khi code (lệ V55) nên nó có một vòng lặp chờ user — càng không
   được gộp vào vòng sửa xoay vốn cần code ngay.
3. **Đề xuất chen 2 vòng mới trước V56 chiều sâu, dời hàng đợi +2**
   (xem §4): V56 = sửa xoay khung nhìn 2 tay; V57 = tay máy đẹp hơn;
   V58 = chiều sâu (V56 cũ); V59 = xoay vật (V57 cũ); V60 = đặt lên cân
   (V58 cũ); WF-11 V61–V63; WF-01 b.1 V64; KT-04/05 V65; C-20 V66;
   guard V67; S-9/S-10 V68; kệ #19 V69; mô hình nhiệt V70; photogate
   V71–V73; doc V74. Mốc hoàn thành hàng đợi code ~V74.
4. **Phát hiện quan trọng nhất (TQ-17-S-1):** ngưỡng giết-phiên-khi-máy-
   chậm của xoay khung nhìn (50 ms) **chặt hơn** cổng bật 2 tay (60 ms)
   — máy có median 51–59 ms mở được cổng, zoom được, nhưng mọi phiên
   xoay khung nhìn đều bị giết ngay khi vừa confirm. Đây là ứng viên số
   1 giải thích "không điều khiển được", và nó là **mâu thuẫn nội bộ của
   hệ thống**, không phải lỗi tay user. Vòng sửa xoay phải đo và quyết
   theo số liệu thật (median live lúc làm cử chỉ, hint chậm có hiện
   không), không đoán.

## §1. Phát hiện mức NGHIÊM TRỌNG

### TQ-17-S-1 — Ngưỡng G12 (50 ms) mâu thuẫn cổng 2 tay (60 ms): máy median 51–59 ms mở được cổng nhưng mọi phiên xoay đều bị giết

- **Vị trí:** `src/hand-tracking/handMath.ts` :2409
  (`HAND_VIEWPORT_ROTATE_SLOW_MEDIAN_MS = 50`); `src/components/
  hand-tracking/HandCameraPanel.tsx` :1278–:1300 (đang `rotating` mà
  `inferenceMedianMs > 50` → `st.viewport.reset()` về idle + 1 hint
  `layout.handViewportRotateSlow` mỗi phiên camera); cổng 2 tay
  `handMath.ts` :1500–:1501 (`HAND_TWO_HANDS_GATE_MEDIAN_MS = 60`,
  comment ghi số D0(a): median tay thật **29/49/54 ms**).
- **Hành vi hiện tại:** cổng 2 tay mở khi median < 60 ms duy trì 5 s
  (latched — đã mở thì giữ). Nhưng ngay khi tracker xoay khung nhìn vừa
  confirm (`rotating`), khung nào median > 50 ms cũng ép tracker về
  idle — tức phiên xoay chết ngay trong khung đầu tiên nó tồn tại. Zoom
  **không có** luật giết tương tự (grep `inferenceMedianMs >` trong
  panel chỉ trúng :1285 — đúng chỗ xoay khung nhìn này). Kết quả: trên
  máy có median 51–59 ms, user zoom 2 tay được, twist được, nhưng xoay
  khung nhìn thì **không bao giờ** xoay được — đúng y triệu chứng user
  báo 13:38 ("không điều khiển được", không xoay chút nào, không báo
  lỗi rõ). Median D0(a) đã có 1 mốc 54 ms — **vượt 50 ms**.
- **Hành vi đúng:** các ngưỡng trong cùng một chuỗi cổng phải đơn điệu:
  ngưỡng giết-phiên không được chặt hơn ngưỡng mở-cổng. Hoặc G12 phải
  nới về ≥ 60 ms (bằng cổng), hoặc G12 chỉ giết khi median vượt xa
  (vd. > 70 ms) hoặc khi tần suất cập nhật tay thực sự tụt (< 15 Hz —
  thiết kế §6.1 E7 đã nêu ngưỡng này nhưng code chỉ kiểm median).
- **Đề xuất (cho vòng sửa xoay, không phải cho vòng này):** vòng sửa
  xoay bắt đầu bằng chẩn đoán: đo median live trên máy user lúc làm cử
  chỉ đẩy/kéo + hỏi user hint chậm có hiện không (xem §6). Nếu median
  live 51–59 ms thì G12 là thủ phạm số 1 — sửa G12 trước mọi ngưỡng
  khác. Ghi rõ: đây là **ứng viên có bằng chứng mạnh nhất**, chưa phải
  kết luận đã chứng minh — chứng minh cần số median live, chưa có.
- **Mức độ:** nghiêm trọng — mâu thuẫn nội bộ giữa 2 hằng số do 2 vòng
  khác nhau đặt (cổng V50, G12 V51), làm một tính năng chết hẳn trên
  một dải máy thật có thật (median 51–59 ms).

### TQ-17-S-2 — Intent không có grace: 1 khung P rớt dưới 0,12 là đồng hồ xác nhận 200 ms reset về 0

- **Vị trí:** `src/hand-tracking/handMath.ts` :2582–:2590 (nhánh
  `intent`: `signalAbs < HAND_VIEWPORT_ROTATE_ENTER` → `reset()` về
  idle ngay, không grace); :2597 (`intent` đủ 200 ms mới → `rotating`).
- **Hành vi hiện tại:** để vào `rotating`, P đã lọc (One Euro 1,0 Hz,
  β = 0) phải giữ ≥ 0,12 **liên tục cùng dấu đủ 200 ms**; bất kỳ khung
  nào rớt dưới 0,12 cũng reset đồng hồ về 0. Trong khi đó nhánh
  `rotating` có grace dừng 100 ms (:2657–:2663) và cửa sổ kết thúc
  100/300 ms — tức hệ thống khoan dung khi **đã** xoay, nhưng không
  khoan dung chút nào khi **đang chờ** xoay. Trên tay thật, `s` nhiễu
  (V49 đã đo: nhiễu giữa đoạn σ 10–14 mm ở jitter ≥ 5%) làm P đã lọc
  lượn quanh ngưỡng; nếu P của user lượn quanh 0,12 thì đồng hồ 200 ms
  có thể không bao giờ đủ — đúng kiểu "đẩy mãi không xoay". Đây là
  cùng họ lỗi với deadlock P₀ ở V51 §5 mục 1 (bộ lọc đuổi theo tín
  hiệu) — bài học đó mới sửa một nửa: P₀ đã về 0, nhưng grace vào
  intent vẫn chưa có.
- **Hành vi đúng:** intent cần một dạng khoan dung (vd. cho phép rớt
  dưới ngưỡng trong vài khung, hoặc đếm tích lũy thay vì liên tục) —
  con số do vòng sửa xoay quyết sau khi đo P thật lúc user đẩy/kéo.
- **Đề xuất:** vòng sửa xoay đo phân bố P đã lọc trong lúc user làm cử
  chỉ (log P theo khung) rồi mới chọn: nới ENTER, thêm grace intent,
  hay tăng gain — **không tune mò** (lệnh user 13:38).
- **Mức độ:** nghiêm trọng — ứng viên số 2 giải thích triệu chứng, và
  là lỗi thiết kế (không phải lỗi code sai chữ): luật "liên tục" quá
  chặt so với nhiễu kênh Z đã biết.

### TQ-17-S-3 — Tay V55 "khớp rõ" nhưng vẫn đọc là khung xương, không phải tay robot: ngôn ngữ hình học sai với ảnh tham chiếu

- **Vị trí:** `src/three-runtime/LabViewport3D.tsx` :4468–:4478
  (`SphereGeometry(HAND_JOINT_RADIUS_M / 0,9, 16, 12)` +
  `CylinderGeometry(0.006, 0.006, 1, 12)` +
  `TorusGeometry(HAND_JOINT_RING_RADIUS_M / 0,9, ...)` — cầu + trụ đều + vòng phẳng);
  `src/hand-tracking/handMath.ts` :318–:322 (hằng số V55); doc V55 §6.2
  (vòng ở mặt phẳng XY, nhìn nghiêng thành elip).
- **Hành vi hiện tại:** tay V55 là bộ khung gồm 21 cầu + 21 trụ đều +
  21 vòng phẳng — đọc như **khung xương/bộ xương**, không đọc như tay
  máy. Ảnh tham chiếu của user (media library `image-1396de94.png`):
  tay robot vỏ trắng bóng gồm **tấm giáp phân đoạn** (segment loe dần
  về đầu ngón), **khớp là chốt kim loại tối lõm giữa 2 tấm vỏ**, **lòng
  bàn tay + cổ tay là khối vỏ liền** — không có cầu nổi, không có trụ
  đều, không có vòng phát sáng phẳng. V55 đúng yêu cầu "khớp rõ" theo
  chữ (khớp to + vòng + khe hở) nhưng sai **ngôn ngữ hình học**: cái
  làm tay máy "đẹp" trong ảnh là vỏ + chốt + độ loe, không phải cầu +
  vòng. Thêm nữa: vòng phát sáng dùng chung màu trạng thái (xanh/cam)
  nên đọc như marker trạng thái, không đọc như khớp cơ khí (doc V55
  §6 mục 5 đã ghi vòng là marker khớp — nhưng chính vì thế nó không giúp
  tay "đẹp" kiểu Iron Man).
- **Hành vi đúng:** vòng tay đẹp phải thiết kế lại ngôn ngữ hình học
  (2–3 phương án, user chọn — lệ V55), ít nhất 1 phương án bám ảnh
  tham chiếu: đoạn ngón loe dần (tapered), khớp là chốt tối/lõm thay
  vì cầu + vòng phẳng, có khối vỏ lòng bàn tay. Giữ mã màu trạng thái
  (xanh dương/xanh lá chưa cầm, cam đang cầm) — màu đổi, hình không
  đổi theo trạng thái.
- **Đề xuất:** vòng tay đẹp là vòng thiết kế-trước (doc 2–3 phương án +
  ảnh minh họa/phác thảo) rồi mới code; không chỉnh nhỏ (vd. chỉ tăng
  bán kính khớp lên 12 mm — trần V55 đã chứng minh 10 mm đã âm khe hở
  ở tay nhỏ ×0,8, doc V55 §3.1) rồi đẩy luôn. Vòng XY của V55 (§6.2)
  càng lộ khi xoay khung nhìn hoạt động trở lại (nhìn nghiêng thường
  xuyên hơn) — phương án tay đẹp phải trả lời billboard/lõm-chốt thay
  vòng XY, không để lại follow-up.
- **Mức độ:** nghiêm trọng (về mục tiêu user: "tay đẹp hơn" là 1 trong
  2 việc user lệnh làm ngay) — nhưng là thiếu sót thiết kế, không phải
  lỗi chạy: tay V55 không sai, chỉ chưa đẹp theo chuẩn user đã đưa ra
  bằng ảnh.

## §2. Phát hiện mức NÊN SỬA

### TQ-17-S-4 — Khóa chéo + điều kiện mở khóa "cả 2 tín hiệu về trung tính" có thể kẹt viewport sau một lần zoom vô tình

- **Vị trí:** `src/hand-tracking/handMath.ts` :2754–:2810 (arbiter):
  khóa giữ tới khi cử chỉ đang giữ khóa về idle **VÀ** cả 2 tín hiệu về
  trung tính (`zoomSignal ≤ 0,10` **và** `viewportSignal < 0,06`) hoặc
  tay rời khung; hòa cùng khung thì zoom thắng.
- **Hành vi hiện tại:** nếu user vô tình confirm zoom trước (đẩy/kéo
  theo chiều sâu thường kèm di chuyển ngang/dọc trong mặt phẳng ảnh
  làm span đổi > 10% — động tác thật không bao giờ thuần theo 1 trục),
  viewport bị khóa ngoài cho tới khi **cả 2** tín hiệu về trung tính.
  Nhưng giữ nguyên tư thế đẩy/kéo thì |P| vẫn ≥ 0,12 — trung tính
  không bao giờ tới cho tới khi user buông cả 2 tay hẳn. Tức 1 lần
  zoom vô tình có thể khóa xoay khung nhìn trong suốt đợt thử của user
  — user "đẩy mãi không xoay" mà không biết mình phải buông tay ra
  reset. Thiết kế §3.5 chủ ý luật này (confirm trước thì khóa), nhưng
  chi phí reset trên tay thật chưa từng được đo (M5c harness chỉ đo
  nhầm lẫn, không đo "mất bao lâu để mở khóa lại").
- **Hành vi đúng:** điều kiện mở khóa phải trả lời được: user đang giữ
  tư thế xoay thì khóa zoom có nhả không, và sau bao lâu. Đây là câu
  hỏi cho doc thiết kế vòng sửa xoay (đo trên tay thật + fixture chéo),
  không phải kết luận ở đây.
- **Đề xuất:** vòng sửa xoay đo fixture chéo (đẩy/kéo kèm span đổi)
  rồi quyết: giữ luật cũ, nới điều kiện mở khóa (vd. chỉ cần tín hiệu
  của cử chỉ đang giữ khóa về trung tính), hay cho viewport intent
  trong lúc zoom mới ở intent (chưa confirm). Không đổi arbiter mù.

### TQ-17-S-5 — Điều kiện "trusted" cả 2 tay + freezeZ có thể tự kích hoạt bởi chính động tác đẩy/kéo — và ranh giới với V58-chiều sâu (V56 cũ)

- **Vị trí:** `src/components/hand-tracking/HandCameraPanel.tsx` :1255
  (`viewportTrusted = resA.trusted && resB.trusted` — cả 2 tay phải
  tin); `src/hand-tracking/handMath.ts` :2578–:2581 (intent: `!trusted`
  → reset ngay, không grace); :2620–:2640 (rotating: `!trusted` → cửa
  sổ kết thúc 100/300 ms rồi idle). Điều kiện freeze của DepthTrust:
  thiết kế §6.1 E4 (s nhảy > 25%/khung, lòng bàn tay xoay cạnh
  |n_z| < 0,5, tay ra khỏi khung, s/s_ref ngoài [0,4, 2,5]).
- **Hành vi hiện tại:** một cú đẩy nhanh làm `s` đổi nhanh; nếu
  `s` nhảy > 25% trong 1 khung thì DepthTrust đóng băng đúng lúc user
  đang làm cử chỉ — tracker về idle (intent) hoặc hết grace rồi idle
  (rotating). `s` nhảy bao nhiêu %/khung trong một cú đẩy thật là
  **chưa đo** — không thể kết luận đây có phải thủ phạm không, nhưng
  đây là ứng viên số 3 cần đo (log `s`/khung + lý do freeze trong lúc
  user đẩy/kéo).
- **Ranh giới (quan trọng):** DepthTrust, filterZ và hiệu chuẩn 2 điểm
  thuộc phạm vi V58-chiều sâu (V56 cũ, Phiên 16 §1.2). Vòng sửa xoay
  **không được** âm thầm nới điều kiện freeze hay đổi filterZ để "cho
  xoay được" — đó là đổi map Z, thuộc V58. Nếu chẩn đoán chứng minh
  freeze là thủ phạm, vòng sửa xoay ghi số đo + bàn giao cho V58, hoặc
  chỉ sửa phần thuộc tracker (grace intent) mà không đụng DepthTrust.
- **Đề xuất:** doc thiết kế V56 ghi rõ ranh giới này; tiêu chí nghiệm
  thu V56 bao gồm "log lý do freeze trong 20 lần đẩy/kéo thật".

### TQ-17-S-6 — M5 đo tay thật lần đầu đã fail: V51 chỉ "xong harness", và vòng sửa xoay cần một kênh đo live, không chỉ harness

- **Vị trí:** doc V51 §6 ("M5 (harness — chưa đo bằng tay thật)");
  doc V51 §3 (M5a harness 20/20, M5b 0/20, M5c 0/10, M5h 5/5).
- **Hành vi hiện tại:** V51 chốt với M5 hoàn toàn bằng harness; buổi
  test tay thật đầu tiên (user, 13:38, web v2.6.0) cho kết quả M5a
  thực tế = 0 (không xoay được). Khoảng trống không phải ở code V51 —
  mà ở chỗ **không có kênh nào đo được P / trạng thái tracker / median
  trên tay thật**: lần test này chỉ cho ra câu "không điều khiển được",
  không cho ra số nào để sửa. Phiếu D vẫn chưa có (Phiên 16 §0.4), và
  vòng sửa xoay không được chờ phiếu D (user lệnh làm ngay).
- **Hành vi đúng:** vòng sửa xoay phải kèm một kênh đo live tối thiểu
  (vd. 1 dòng HUD/debug tạm thời hiện P đã lọc, trạng thái tracker,
  median inference, trạng thái cổng — hiện trong lúc test rồi quyết
  giữ hay gỡ sau vòng) để lần test tay thật tiếp theo cho ra số:
  median lúc đẩy/kéo, P đạt bao nhiêu, tracker dừng ở trạng thái nào,
  hint chậm có hiện không. Tiêu chí nghiệm thu vòng sửa xoay phải có
  **M5-tay-thật** (vd. M5a ≥ 16/20 trên máy user), không chỉ harness.
- **Đề xuất:** ghi yêu cầu kênh đo live vào doc thiết kế V56; nếu HUD
  tạm thời chạm code hiển thị thì vòng sau dọn (không để debug readout
  thành tính năng vĩnh viễn nếu user không cần).

### TQ-17-S-7 — Tên vòng: V57 (Phiên 16) là xoay VẬT, vòng sửa này là xoay KHUNG NHÌN — không được gộp, phải phân biệt rõ trong mọi doc/toast

- **Vị trí:** Phiên 16 §1.2 (V57 = xoay vật bằng tay); quy tắc
  TQ-14-S-2 (phân biệt "xoay VẬT" vs "xoay KHUNG NHÌN", không viết
  "xoay" trơn — doc V51 §1 mục 4).
- **Hành vi hiện tại:** chưa có vòng sửa xoay khung nhìn; nguy cơ
  nhầm lẫn đã có tiền lệ (thiết kế §1.2: user từng nhầm twist xoay
  vật với xoay khung nhìn — chính vì thế mới có thiết kế này).
- **Đề xuất:** vòng sửa xoay đặt tên đầy đủ "sửa xoay khung nhìn 2
  tay" trong mọi doc/commit/toast; không dùng "V56 sửa xoay" trơn.
  V59-xoay-vật (V57 cũ) giữ nguyên phạm vi nhánh A/B theo Phiên 16
  §1.1 mục 4 (chờ phiếu D), không bị vòng sửa xoay khung nhìn lấn.

## §3. Ghi chú

### TQ-17-G-1 — Vòng phát sáng mặt phẳng XY (V55 §6.2) sẽ lộ nhiều hơn khi xoay khung nhìn hoạt động trở lại

Doc V55 §6.2 đã chấp nhận vòng XY "nhìn nghiêng thành elip" với
follow-up billboard "ở V57/vòng sau nếu test tay thật thấy khó đọc".
Khi xoay khung nhìn sửa xong, user sẽ nhìn tay từ góc nghiêng thường
xuyên hơn — vòng XY khó đọc sẽ xuất hiện nhiều hơn. Không phải lỗi
của vòng sửa xoay; nhưng vòng tay đẹp (V57 mới) phải trả lời dứt
điểm: billboard, chốt lõm, hay bỏ vòng — không để lại follow-up lần
nữa.

### TQ-17-G-2 — Ngân sách chunk cho 2 vòng mới

Chunk hiện 1.015.417 B; dư tới ngưỡng cảnh báo 1.030.000 B chỉ
14.583 B, tới trần cứng 33.159 B (Phiên 16 §0.2: 2 mức). Vòng sửa
xoay chủ yếu đổi hằng số/luật (rẻ), nhưng kênh đo live (§2, TQ-17-S-6)
và vòng tay đẹp (geometry mới: đoạn loe + vỏ lòng bàn tay + chốt —
mỗi geometry dùng chung là code + đỉnh mới, không còn +127 B như V55)
đều tốn chunk. Cả 2 doc thiết kế phải ghi ngân sách chunk 2 mức
trước khi code (tiền lệ Phiên 16 §0.2), và vòng nào chạm chunk phải
bump khóa chunk V44/V45/V46 + GOAL/roadmap trong cùng vòng.

### TQ-17-G-3 — Drift nhỏ: thiết kế xoay khung nhìn vẫn ghi "Vòng triển khai: Vòng 49" + "chưa triển khai"

`THIET_KE_XOAY_KHUNG_NHIN_2_TAY.md` dòng đầu ghi vòng triển khai là
Vòng 49 và trạng thái "THIẾT KẾ — chưa triển khai", trong khi nội
dung đã triển khai ở V51. Đây là ảnh chụp lịch sử (như drift roadmap
GĐ1 ở Phiên 16 §5 mục 5) — không sửa thiết kế cũ; vòng sửa xoay ghi
rõ trong doc của mình rằng thiết kế này đã triển khai ở V51, không
trích số vòng 49 nữa.

### TQ-17-G-4 — MEMORY.md còn một dòng đã lỗi thời về lần test 13:34

Dòng "Vercel ĐÃ triển khai v2.6.0 — … Chưa rõ user thử trên web hay
bản local V54 … khả năng cao … cache" đã bị lệnh user 13:38 ghi đè
(lỗi thật trên tay thật, không phải cache). Parent sửa dòng đó khi
ghi biên bản phiên này (TQ không sửa MEMORY.md).

### TQ-17-G-5 — Không có drift doc-code ở các hằng số chính đã kiểm tra

Đã đối chiếu: ENTER 0,12 / EXIT 0,06 / CONFIRM 200 ms / STOP 100 ms /
k 150°/s / tối đa 60°/s / kẹp ±120° (`handMath.ts` :2386–:2410) khớp
doc V51 §1; P₀ = 0 khớp Q7 (code :2557–:2562 + comment deadlock);
arbiter khớp thiết kế §3.5; cổng 60 ms khớp V50 (code :1500–:1501).
Không phát hiện doc-code drift ở luật xoay khung nhìn.

## §4. Ý kiến về hàng đợi (đề xuất cho Điều hành — không phải quyết định)

**Đề xuất chen 2 vòng mới trước V56 chiều sâu, dời hàng đợi +2 (đợt
sắp xếp lại lần 3 — theo Phiên 15 §1.2 dòng 168, cần Điều hành tuyên
bố):**

| Vòng mới | Nội dung | Vì sao tách riêng, vì sao thứ tự này |
|---|---|---|
| **V56** | **Sửa xoay khung nhìn 2 tay** (chẩn đoán từ số liệu thật rồi sửa: G12 50 ms, grace intent, khóa chéo, kênh đo live; nghiệm thu M5-tay-thật) | Khả năng hỏng hẳn trên tay thật — xếp trước mọi việc khác (lý do Phiên 16 §1.1 mục 1). Không chờ phiếu D (user lệnh làm ngay); chẩn đoán bằng số live + 1–2 câu hỏi user (xem §6). |
| **V57** | **Tay máy đẹp hơn** (doc 2–3 phương án theo ảnh tham chiếu → user chọn → code; giữ mã màu; trả lời billboard/chốt) | Visual-only, khác họ rủi ro với V56; cần vòng lặp chờ user chọn nên đi sau vòng sửa xoay (code ngay được). |
| V58 | Chiều sâu (V56 cũ — giữ nguyên phạm vi Phiên 16 §1.2, kể cả ranh giới TQ-17-S-5) | Tiền đề của V60-đặt-lên-cân; cần phiếu D. |
| V59 | Xoay vật (V57 cũ — giữ nhánh A/B + quy tắc chọn nhánh Phiên 16 §1.1 mục 4) | Độc lập với V60. |
| V60 | Đặt chính xác lên cân (V58 cũ — giữ M3-đặt-lên-cân ≥ 40/50) | Phụ thuộc V58-chiều sâu. |
| V61–V63 | WF-11 (V59–V61 cũ) | — |
| V64 | WF-01 b.1 (V62 cũ) | — |
| V65 | KT-04/05 (V63 cũ) | — |
| V66 | C-20 (V64 cũ) | — |
| V67 | Nhóm guard (V65 cũ) | — |
| V68 | S-9/S-10 (V66 cũ) | — |
| V69 | Kệ #19 (V67 cũ) | — |
| V70 | Mô hình nhiệt (V68 cũ) | — |
| V71–V73 | Photogate (V69–V71 cũ) | — |
| V74 | Vòng doc (V72 cũ) | Dọn tham chiếu số cũ đợt đổi số lần 3 (grep `docs/` theo bảng này) — giao cho V56 như V55 đã làm ở đợt 2. |

**Vì sao không gộp vòng sửa xoay vào V58-chiều sâu:** cùng kênh Z
nhưng khác họ rủi ro (cổng/ngưỡng/khóa chéo vs hiệu chuẩn/trễ/nhiễu),
khác tiêu chí nghiệm thu (M5-tay-thật vs M1-Z/M6-a), và gộp sẽ giấu
lỗi hỏng-hẳn sau công việc hiệu chuẩn dài hơi. Tiền lệ Phiên 15 §1.1
(tách V47) và Phiên 16 §0.1 (không gộp V55 với V56) đều chống gộp.
**Vì sao tay đẹp sau xoay, không trước:** user liệt kê xoay trước,
tay sau (lệnh 13:38); và vòng tay đẹp có bước chờ user chọn — để nó
trước sẽ chặn vòng sửa xoay (việc cần code ngay) sau một bước chờ
người.

## §5. Điều kiện dừng (§3 điều lệ) — CHƯA ĐẠT

- Còn phát hiện mức **nghiêm trọng** làm được ở local: TQ-17-S-1
  (G12 50 ms vs cổng 60 ms), TQ-17-S-2 (intent không grace), TQ-17-S-3
  (tay V55 chưa đẹp theo ảnh tham chiếu).
- Còn phát hiện mức **nên sửa** có tác động rõ rệt và làm được ở
  local: TQ-17-S-4 (mở khóa arbiter), TQ-17-S-5 (freezeZ tự kích hoạt),
  TQ-17-S-6 (thiếu kênh đo live), TQ-17-S-7 (phân biệt tên vòng).
- Checkpoint chuẩn vẫn giữ sau mỗi vòng: tsc 0, build 0, toàn bộ
  script verify xanh, chunk < 1.048.576 B.
- Mọi mục còn lại thuộc loại "chỉ kiểm được bằng tay thật / máy thật /
  giáo viên / lab sau merge" đã liệt kê rõ: M5-tay-thật "chưa đo"
  (nay có 1 điểm dữ liệu: fail hoàn toàn 13:38); phiếu test D chưa có;
  D0-3/D0-4/D0-5 vẫn mở; 46 mục "chưa đo" + 33 giả định lab chưa xác
  nhận từ các phiên trước.
- **Không tuyên bố "HOÀN THIỆN (local)".** Tiếp tục vòng lặp: V56 sửa
  xoay khung nhìn → phiên 18 rà lại từ đầu.

## §6. Câu hỏi cho doc thiết kế V56 (chẩn đoán trước khi chọn biện pháp sửa)

Doc thiết kế V56 phải trả lời **trước** khi chốt hằng số mới (theo
lệnh user "đo và quyết theo số liệu thật, không đoán"):

1. Median inference **live** trên máy user lúc làm cử chỉ đẩy/kéo là
   bao nhiêu (log theo khung)? Hint `handViewportRotateSlow` có hiện
   không? (Phân biệt TQ-17-S-1 với các ứng viên khác.)
2. Zoom 2 tay trên máy user có hoạt động không? (Nếu zoom được mà xoay
   không được → cổng 2 tay đang mở, loại trừ nghi phạm cổng; nếu zoom
   cũng không được → nghi phạm cổng/máy.)
3. P đã lọc đạt bao nhiêu trong lúc user đẩy/kéo (log P theo khung)?
   Tracker dừng ở trạng thái nào (idle/intent/rotating)? Có lần nào
   vào `rotating` rồi bị reset không? (Phân biệt TQ-17-S-2 với S-1.)
4. Lý do freeze (nếu có) trong 20 lần đẩy/kéo thật là gì? `s` nhảy
   bao nhiêu %/khung? (TQ-17-S-5.)
5. Trong fixture chéo (đẩy/kéo kèm span đổi), zoom có confirm trước
   và khóa viewport không? Mở khóa lại mất bao lâu? (TQ-17-S-4.)
6. Kênh đo live (HUD/debug) đặt ở đâu, hiện những gì, giữ hay gỡ sau
   vòng? Tiêu chí M5-tay-thật cho V56 là gì (đề xuất: M5a ≥ 16/20 trên
   máy user, đo sau vòng như M5 gốc)?
