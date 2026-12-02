# PHIÊN 16 — BÁO CÁO AI ỨNG DỤNG ĐÓNG GÓP (dùng thật trong lớp học)

- Ngày: 2026-12-02. Trạng thái hệ thống lúc đánh giá: V53 (con trỏ tay→DOM) + V54
  (UX dây nối) đã chốt kiểm định 2026-12-01 ~16:20 (local only, chưa đẩy; web vẫn
  Batch 1 + Vòng 1–5). Chunk chính 1.015.290 B (trần 1.048.576 B, ngưỡng báo động
  1.030.000 B — chỉ còn 14.710 B). M7 vẫn "chưa đo" bằng tay thật.
- Đã đọc: điều lệ hội đồng §1.4/§2/§5; `HAND_ROADMAP_IRONMAN.md` §0 (tầm nhìn +
  mã màu); doc V52 §1 (điểm buông), doc V53 §7, Phiên 15 §6 (tiêu chí M1–M7)
  và §7 (chưa hoàn thiện — UD-14-S-4 còn mở); code thật
  `LabViewport3D.tsx:1092-1156` (tay ảo 3D), `HandCameraPanel.tsx:495-571`
  (lớp phủ 2D), `ExperimentWorkflows.ts:122-175` (WF-01).

## §0. Cơ sở đánh giá — cái gì đã chốt, cái gì chưa có

**Quyết định của user (chat chính, 2026-12-02 ~08:32, sau buổi test tay thật bản
V54) — ĐÃ CHỐT, báo cáo này không bàn lại:**

1. Hình dạng tay ảo: tay robot khớp rõ (phương án 1): khớp cơ khí nhìn thấy
   được — cầu khớp to hơn + vòng phát sáng, đoạn ngón là thanh cứng riêng, khe
   hở nhỏ ở khớp; giữ mã màu cũ (xanh dương/xanh lá lúc chưa cầm, cam lúc đang
   cầm, amber nhạt lúc chụm trượt).
2. Phản hồi tay thật, 3 điểm đều thuộc điều khiển di chuyển: (a) ra/vào (chiều
   sâu) khó; (b) chưa xoay vật bằng tay được; (c) MỚI: đặt vật lên cân cũng khó.
3. Hướng: tập trung vào điều khiển di chuyển bàn tay + hình dạng bàn tay.
   Thứ tự: hình dạng tay robot trước, rồi sửa điều khiển di chuyển.
4. Lập kế hoạch vòng tiếp theo: thiết kế trước rồi mới code; hội đồng quyết số
   vòng/phạm vi.

**CHƯA CÓ — không bịa:** phiếu test D buổi sáng (bảng D) user chưa gửi. Mọi chỗ
dưới đây cần số đo tay thật đều ghi rõ "chưa có phiếu test D". Không có số đo
máy trường / tay học sinh nào trong báo cáo này; các con số ms/mm đều là hằng
số code hoặc kết quả harness đã ghi trong doc vòng, không phải số đo thật.

## §1. Phát hiện (xếp mức)

### Nghiêm trọng

**UD-16-S-1 — Đặt vật lên cân (WF-01 bước 2) bị chặn: học sinh không qua được
bài đầu tiên của chương trình đo khối lượng.**

- Vị trí: `src/experiments/ExperimentWorkflows.ts:153-168` (WF01-STEP-02) +
  doc V52 §1 dòng 8-12 (điểm buông).
- Hành vi hiện tại: WF-01 bước 2 yêu cầu đặt cốc đong 250 ml "vào chính tâm
  đĩa cân" để đọc khối lượng bì (m_bì ≈ 85,0 g); guard chỉ pass khi
  `rawMass > 10,0 g` (guard.wf01.s2b: "Chưa đặt cốc đong lên đĩa cân"). User
  test tay thật báo đặt lên cân khó. Cơ chế đặt hiện tại: điểm buông lấy ở CUỐI
  cửa sổ xác nhận 100 ms (V52) — tay trôi trong 100 ms đó thì điểm đáp lệch
  tới ~10 cm; đĩa cân nhỏ và cao hơn mặt bàn; không có cơ chế "dính/đáp" nào
  cho đĩa cân (khác với kệ: V47 có dính kệ theo X + cao, đáp kẹp |x| ≤ 0,69 m).
- Hành vi đúng: học sinh giữ cốc trên đĩa cân rồi buông thì cốc đáp lên đĩa
  (không rơi lệch ra ngoài, không rơi xuyên xuống bàn), guard bước 2 pass,
  rồi mới tới TARE (bước 3) và đọc khối lượng tịnh (bước 4).
- Đề xuất sửa: vòng "đặt chính xác" phải có cơ chế đáp cho đĩa cân (dính/đáp
  tương tự kệ, hoặc dung sai đáp cho mặt đĩa) + tiêu chí nghiệm thu mới
  (M3-cân — chưa có trong Phiên 15 §6; chỉ có M3-đặt-lên-kệ ≥ 40/50 ở
  y = 0,138 m). Kỹ thuật cần xác minh trước khi thiết kế: khi buông vật ở trên
  đĩa cân thì vật đáp lên mặt đĩa hay rơi xuyên xuống bàn (hành vi rơi hiện
  tại trên đích cao chưa được khóa bằng test nào).
- Vì sao nghiêm trọng: WF-01 là bài KHTN 6 Bài 4 "Đo khối lượng" và là cửa vào
  KHTN 8 Bài 14 "Đo khối lượng riêng" (`ExperimentWorkflows.ts:126`). Bước 2
  không pass thì bước 3 (TARE) và bước 4 (đọc khối lượng tịnh) không tới được
  — cả bài đo khối lượng tắc ở bước đầu tiên, không phải ở bước khó. Đây là
  bài học sinh gặp ĐẦU TIÊN khi học đo lường; tắc ở đây thì học sinh chưa học
  được gì đã phải dừng.

**UD-16-S-2 — Ra/vào (chiều sâu) khó: chặn mọi thao tác tới đích, và học sinh
nhỏ tay sẽ khó hơn người test.**

- Vị trí: `src/hand-tracking/handMath.ts:304` (`HAND_AVATAR_SCALE_M = 0,9`) +
  doc V49/V52 (nhiễu giữa đoạn); Phiên 15 §6 (M1-Z).
- Hành vi hiện tại: chiều sâu ước lượng từ cỡ tay (s/sRef), V49 đã lật dấu
  (tay lại gần → đi sâu) + hiệu chuẩn 2 điểm; nhưng nhiễu giữa đoạn σ 10–14 mm
  ở jitter ≥ 5% đã được đo lại ở V49/V52 và cả 2 ứng viên lọc đều bị bác
  (ghi trong doc, chưa sửa). User test tay thật vẫn báo ra/vào khó.
- Hành vi đúng: tay ở khoảng cách 40–70 cm phải phủ được Z ≥ 0,80 m
  (M1-Z, Phiên 15 §6: từ ≤ −0,30 m tới ≥ +0,40 m) — và phải đúng với tay học
  sinh lớp 6 (tay nhỏ, tay ngắn), không chỉ tay người lớn test.
- Đề xuất sửa: vòng chiều sâu đi TRƯỚC vòng đặt lên cân (phụ thuộc: muốn đặt
  lên đĩa cân thì trước hết phải tới được đĩa cân theo Z và giữ được cao Y).
  Phiếu test D phải ghi cỡ tay (khối lớp), khoảng cách ngồi, và độ phủ Z ở
  40/50/60/70 cm — không có 3 số này thì vòng chiều sâu không có đích đo.
- Vì sao nghiêm trọng: chiều sâu là tiền đề của MỌI đích (kệ, cân, gauze, khu
  vực điều khiển). Học sinh tay nhỏ có s nhỏ hơn → ước lượng Z nhiễu hơn tay
  người lớn; tay ngắn hơn → dải Z với tới hẹp hơn. Khó với người test thì gần
  như chắc chắn khó hơn với học sinh lớp 6 — đây không phải lỗi chỉ-người-test.

### Nên sửa

**UD-16-S-3 — Xoay vật một tay chưa có cử chỉ: V51 chỉ có xoay 2 tay.**

- Vị trí: doc V51 (xoay khung nhìn + sửa xoay vật, twist 2 tay) + Phiên 15 §6
  (M5g ≥ 8/10, M5b 0/20).
- Hành vi hiện tại: xoay vật bằng twist 2 tay (góc vector giữa 2 tay, G8) và
  xoay khung nhìn 2 tay; không có cử chỉ xoay vật bằng một tay đang cầm vật.
  User báo "chưa xoay vật bằng tay được" — chưa có phiếu test D nên chưa rõ
  user đã thử twist 2 tay (thì V51 hỏng trên tay thật) hay thử xoay một tay
  (thì đây là cử chỉ chưa tồn tại). Hai trường hợp này là hai bài toán khác
  nhau.
- Hành vi đúng: học sinh cầm vật bằng một tay rồi xoay vật (đổi hướng vật để
  đọc vạch, quay đèn, đặt vật đúng chiều) mà không phải buông ra cầm lại.
- Đề xuất sửa: vòng xoay vật đi SAU chiều sâu + đặt lên cân (xem §2b — không
  có bước guard nào hôm nay đòi xoay một tay, nên tác động lớp học thấp hơn
  hai mục trên). Thiết kế vòng này phải trả lời trước: cử chỉ là gì (xoay cổ
  tay trong lúc chụm? vặn 2 tay rồi chuyển sang 1 tay?), và phiếu test D phải
  ghi rõ user đã thử cử chỉ nào.
- Mức "nên sửa" chứ không phải "nghiêm trọng": vì hôm nay chưa có bước workflow
  nào bị chặn chỉ vì thiếu xoay một tay (khác với đặt lên cân chặn WF-01 bước 2
  và chiều sâu chặn mọi đích).

**UD-16-S-4 — Tay robot: phạm vi phải bao cả HAI chỗ vẽ tay, không chỉ một.**

- Vị trí: `src/three-runtime/LabViewport3D.tsx:1092-1123`
  (`createHandAvatarParts`: 21 khớp cầu + 21 capsule, MỘT material chung cho
  cả tay) và `src/components/hand-tracking/HandCameraPanel.tsx:516-549`
  (`drawHand`: đường xương lineWidth 2–3 + chấm khớp radius 4 màu vàng
  #F5C542 + chấm con trỏ radius 9 ở landmark 9).
- Hành vi hiện tại: tay ảo 3D trong scene và tay xương 2D trên panel camera là
  hai đường code riêng, cùng một "hình dạng" (21 landmark nối capsule/đường
  thẳng, khớp là cầu/chấm nhỏ giống nhau, một màu duy nhất theo trạng thái).
- Hành vi đúng (theo quyết định user): cầu khớp to hơn + vòng phát sáng, đoạn
  ngón là thanh cứng riêng, khe hở nhỏ ở khớp — ở CẢ hai chỗ, cùng mã màu.
- Đề xuất sửa: doc thiết kế vòng tay robot phải liệt kê cả hai file và tiêu chí
  nghiệm thu phải có "nhất quán hình dạng panel ↔ scene" (học sinh nhìn panel
  camera rồi nhìn scene phải nhận ra cùng một bàn tay). Nếu vòng này chỉ sửa
  một chỗ thì tay sẽ trông khác nhau ở hai nơi — học sinh phải học hai hình
  dạng tay.

**UD-16-S-5 — Ngân sách chunk: tay robot ăn vào đúng 14.710 B còn lại.**

- Vị trí: doc V54 §7 dòng 139-141 (chunk 1.015.290 B, trần 1.048.576 B).
- Hành vi hiện tại: chunk chính 1.015.290 B, ngưỡng báo động 1.030.000 B —
  chỉ còn 14.710 B. Vòng tay robot thêm hình học (vòng — TorusGeometry) và có
  thể thêm material (vòng mang màu trạng thái).
- Hành vi đúng: vòng tay robot xong mà chunk vẫn dưới ngưỡng báo động.
- Đề xuất sửa: doc thiết kế phải ghi ngân sách chunk cho vòng này (ví dụ tối
  đa +X B) và phương án dự phòng nếu vượt: dùng hình học/material dùng chung
  (shared geometry/material như avatar hiện tại đã làm), hoặc thay vòng torus
  bằng cầu hơi lớn hơn / sprite phẳng. Phần đổi lớp phủ 2D (canvas) gần như
  không tốn chunk — phần tốn là avatar 3D.

**UD-16-S-6 — Đo lại M2 sau vòng tay robot; chấm con trỏ M7 phải giữ rõ.**

- Vị trí: Phiên 15 §6 (M2 ≥ 8/10; UD-15-S-2: đo lại M2 sau mọi vòng đổi cửa
  pose / luật màu) + `HandCameraPanel.tsx:540-548` (chấm con trỏ ở landmark 9,
  radius 9).
- Hành vi hiện tại: luật màu không đổi (quyết định user: giữ mã màu cũ), nhưng
  hình dạng vẽ đổi — tín hiệu chụm/cầm từ nay có hai kênh (màu + hình dạng).
  Chấm con trỏ M7 (V53) vẽ đè lên khớp landmark 9.
- Hành vi đúng: sau vòng tay robot, M2 (cam ngay khi chụm) vẫn ≥ 8/10 và chấm
  con trỏ vẫn đọc được, không bị vòng phát sáng ở khớp 9 nuốt mất.
- Đề xuất sửa: nghiệm thu vòng tay robot phải có đo lại M2 (không được giả
  định "luật màu không đổi thì M2 tự đúng") + hồi quy M7 (chế độ con trỏ vẫn
  vào/bấm được).

**UD-16-S-7 — Panel thu nhỏ (mini 96×72): tay robot chi tiết sẽ không đọc
được.**

- Vị trí: `HandCameraPanel.tsx:564-571` (`drawThrottled`: panel thu nhỏ thì vẽ
  khung xương tối đa mỗi 2 khung).
- Hành vi hiện tại: ở mini, khung xương thưa vẫn đủ thấy tay đang cầm hay
  không (chấm trạng thái vẫn cập nhật).
- Hành vi đúng: ở mini, học sinh vẫn đọc được trạng thái cầm/chụm (dù không
  đọc được từng khớp).
- Đề xuất sửa: doc thiết kế ghi rõ cách vẽ ở mini (giữ khung xương đơn giản,
  hoặc tay robot rút gọn) — không ép chi tiết robot vào 96×72.

**UD-16-S-8 — Phiếu test D: không chặn vòng tay robot, nhưng PHẢI có trước
vòng chiều sâu.**

- Vị trí: quyết định user 02/12 (phiếu test D buổi sáng chưa gửi).
- Hành vi hiện tại: chưa có phiếu test D — không có số đo tay thật nào cho
  chiều sâu, đặt lên cân, xoay vật.
- Hành vi đúng: vòng tay robot code được ngay (hình dạng do user chốt; nghiệm
  thu của nó là nhìn + harness, không cần số đo tay thật trước). Vòng chiều
  sâu thì KHÔNG có đích đo nếu thiếu phiếu D (cần cỡ tay, khoảng cách ngồi,
  độ phủ Z thật).
- Đề xuất sửa: thu phiếu D song song / ngay sau vòng tay robot, trước vòng
  chiều sâu. Thêm vào phiếu D các mục: (i) tay robot — học sinh có đọc được
  chụm/cầm chỉ bằng hình dạng (che màu) không, ngón nào đang gập; (ii) chiều
  sâu — độ phủ Z ở 40/50/60/70 cm, tay nhỏ (khối lớp) khác tay người lớn ra
  sao; (iii) đặt lên cân — tỉ lệ đặt đúng đĩa trong 10 lần, lần trượt rơi đi
  đâu (lệch bên / xuyên xuống bàn / thiếu cao); (iv) xoay vật — user đã thử cử
  chỉ nào (một tay đang cầm, hay twist 2 tay), chuyện gì xảy ra.

### Ghi chú

**UD-16-G-1 — Tay robot sửa luôn một lỗi tiếp cận: trạng thái tay hiện chỉ
báo bằng màu.**

- Vị trí: `src/hand-tracking/handMath.ts:532` (`handAvatarColorHex`: cam khi
  chụm HOẶC cầm; chụm-trượt = cam nhạt) + roadmap §0 (mã màu).
- Hiện tại: học sinh chỉ biết tay đang chụm/cầm nhờ màu (xanh ↔ cam ↔ amber
  nhạt). Dưới đèn huỳnh quang lớp học, amber nhạt và cam đặc khó phân biệt;
  học sinh mù màu càng không phân biệt được.
- Tay robot làm cho chụm nhìn thấy được bằng HÌNH DẠNG (hai đoạn ngón khép
  lại, khớp chạm nhau) — không chỉ bằng màu. Đây là lợi ích sư phạm thật,
  không phải chỉ đẹp: trạng thái tay không còn phụ thuộc duy nhất vào màu.
- Đề xuất: nghiệm thu vòng tay robot có một kiểm tra "đọc trạng thái khi tắt
  màu" (harness: render xám, chụm có đọc được bằng hình dạng không). Không
  đổi luật màu (user đã chốt giữ mã màu cũ) — chỉ thêm kênh hình dạng.

**UD-16-G-2 — Tay nhỏ (lớp 6): cỡ khớp robot phải tỉ lệ với cỡ tay, không cố
định.**

- Vị trí: `src/hand-tracking/handMath.ts:304` (`HAND_AVATAR_SCALE_M = 0,9`).
- Hiện tại avatar đã tỉ lệ theo landmark (scale 0,9). Nếu cầu khớp robot có
  bán kính cố định thì tay nhỏ (landmark gần nhau) sẽ bị khớp to nuốt mất
  ngón — không đọc được ngón nào đang gập.
- Đề xuất: cỡ khớp/vòng tỉ lệ với khoảng cách landmark (cùng hệ số scale với
  avatar), có test harness với fixture tay nhỏ.

**UD-16-G-3 — Đẩy/merge lên web là trực giao, không chặn cụm tay mới.**

- Vị trí: trạng thái hệ thống (V6–54 local only; user tự đẩy từ máy mình).
- Các vòng tay mới triển khai + kiểm định trong bản sao chạy thử (local) như
  mọi vòng trước; không phụ thuộc việc đẩy V6–54. Không nên giữ việc đẩy lại
  để chờ cụm tay mới xong — đẩy V6–54 theo kế hoạch đã chốt, cụm tay lên web
  ở lần đẩy sau. Hội đồng không quyết chuyện đẩy (điều lệ §5).

**UD-16-G-4 — Tay đẹp hơn không có nghĩa là điều khiển tốt hơn — không được
gộp hai thứ trong một tiêu chí.**

- Vòng tay robot chỉ đổi HÌNH DẠNG. M3/M1-Z phải đo riêng sau các vòng điều
  khiển. Doc vòng tay robot phải ghi rõ câu này, để không ai đọc "tay nhìn rõ
  hơn" thành "tay điều khiển tốt hơn".

**UD-16-G-5 — Vòng đặt lên cân và WF-11 V56 (đặt vật lên gauze) cùng họ "đặt
chính xác" — thiết kế một lần, dùng hai nơi.**

- Vị trí: Phiên 15 §1.2 (V56: WF11-2 — tay đặt vật lên gauze, KHÔNG đổi ngưỡng
  snap 5 cm).
- Cơ chế đáp (dính/đáp/dung sai) làm cho đĩa cân nên thiết kế để dùng lại được
  cho gauze ở V56, nếu không hai vòng sẽ ra hai cơ chế đặt khác nhau và học
  sinh phải học lại. Ghi chú cho Điều hành/Kỹ thuật khi xếp hàng đợi: nếu vòng
  đặt lên cân đi trước V56 thì doc của nó nên ghi rõ phần nào dùng lại cho
  gauze.

**UD-16-G-6 — Câu hỏi cho phiếu test D: user đã thử xoay vật bằng cử chỉ nào?**

- Nếu user thử twist 2 tay mà không xoay được → V51 hỏng trên tay thật (lỗi
  hồi quy của vòng đã xong). Nếu user thử xoay một tay đang cầm → cử chỉ chưa
  tồn tại (tính năng mới). Hai trường hợp này khác nhau hoàn toàn về phạm vi
  vòng xoay vật. Phiếu D phải ghi rõ cử chỉ đã thử — không được giả định.

## §2. Trả lời 4 câu hỏi của phiên

**(a) Tay robot khớp rõ — giúp học sinh hay chỉ nặng thêm render?**

Giúp thật, với 2 điều kiện. Giúp ở: (i) đọc trạng thái không còn phụ thuộc duy
nhất vào màu (UD-16-G-1 — mù màu, đèn lớp); (ii) đọc được ngón nào đang gập
và chụm đã chạm chưa bằng hình dạng, trong khi tay xương hiện tại (21 chấm
vàng giống nhau + đường thẳng) không cho biết ngón nào là ngón nào. Rủi ro máy
yếu: avatar 3D hiện đã có 21 cầu + 21 capsule; thêm vòng mỗi khớp mà làm na ná
(+21 mesh/tay × 2 tay, material riêng) thì draw call tăng rõ trên máy trường
yếu — phải dùng hình học/material dùng chung (UD-16-S-5). Lớp phủ 2D gần như
không tốn gì. Rủi ro khác: tay nhỏ thì khớp to cố định sẽ nuốt ngón
(UD-16-G-2); panel mini thì chi tiết robot không đọc được (UD-16-S-7). Kết
luận: làm, nhưng ngân sách chunk + tỉ lệ theo cỡ tay + cách vẽ mini phải có
trong doc thiết kế, không để tới lúc code mới tính.

**(b) Ba điểm điều khiển — điểm nào chặn học sinh nhất trong lớp thật?**

Không có điểm nào là "chỉ khó với người test". Cả ba đều khó hơn với học sinh
lớp 6 (tay nhỏ hơn, tay ngắn hơn, khéo tay kém hơn người lớn). Xếp theo mức
chặn bài học:

1. **Chiều sâu (ra/vào) — chặn nhất.** Tiền đề của mọi đích (kệ, cân, gauze,
   khu vực điều khiển). Không tới được đích thì không có thao tác nào sau đó.
2. **Đặt vật lên cân — chặn bài đầu tiên.** WF-01 bước 2 không pass thì cả bài
   đo khối lượng (KHTN 6 Bài 4) và bài khối lượng riêng (KHTN 8 Bài 14) tắc ở
   bước đầu. Đích nhỏ + cao + không có cơ chế đáp (UD-16-S-1).
3. **Xoay vật một tay — chặn ít nhất hôm nay.** Chưa có bước guard nào đòi xoay
   một tay (UD-16-S-3). Học sinh vẫn làm được hầu hết các bước (cầm/di/chuyển/
   đặt/nối dây) mà không cần xoay vật; xoay chỉ cần khi đổi hướng vật để đọc
   hoặc đặt đúng chiều.

Thứ tự sửa có lợi nhất cho lớp học (đề xuất cho Điều hành): **chiều sâu →
đặt lên cân → xoay vật**. Lý do phụ thêm: đặt lên cân PHỤ THUỘC chiều sâu
(phải tới được đĩa cân theo Z rồi mới đặt), nên chiều sâu phải trước; xoay vật
độc lập với hai mục kia nên để sau cùng. Lưu ý: thứ tự này khác thứ tự liệt kê
trong giao việc ("chiều sâu, xoay vật, đặt chính xác lên cân") ở hai mục sau —
Điều hành quyết định cuối; lý do khác là đặt lên cân chặn một bài học cụ thể
(WF-01) còn xoay vật hiện chưa chặn bước guard nào.

**(c) "Đặt vật lên cân" là bài nào, chặn ra sao?**

WF-01 "Đo khối lượng và thực hành trừ bì (TARE) bằng cân điện tử"
(`ExperimentWorkflows.ts:122-126`): KHTN 6 Bài 4, KHTN 8 Bài 14. Bước 2 đặt
cốc đong 250 ml lên chính tâm đĩa cân để đọc khối lượng bì (≈ 85,0 g); bước 3
bấm TARE trừ bì về 0,00 g; bước 4 rót nước và đọc khối lượng tịnh
(m_tịnh = m_tổng − m_bì). Nếu bước 2 không qua được (guard.wf01.s2b), học sinh
không học được TARE, không đo được khối lượng tịnh, và bài khối lượng riêng
lớp 8 (cần khối lượng) cũng tắc theo. Đích đặt là đĩa cân — nhỏ, cao hơn mặt
bàn, không có cơ chế đáp như kệ (V47). Đây là bài học sinh gặp đầu tiên trong
chương đo lường, nên tắc ở đây là tắc ngay cửa vào, không phải tắc ở phần nâng
cao.

**(d) Rào cản triển khai — đẩy/merge và phiếu test D trước hay sau?**

- Đẩy/merge: không phụ thuộc lẫn nhau (UD-16-G-3). Cụm tay mới làm trong bản
  sao chạy thử như mọi vòng; đẩy V6–54 theo kế hoạch đã chốt, cụm tay lên web
  ở lần đẩy sau. Không giữ việc đẩy lại để chờ cụm tay.
- Phiếu test D: **không chặn vòng tay robot** (hình dạng do user chốt; nghiệm
  thu là nhìn + harness), nhưng **PHẢI có trước vòng chiều sâu** (vòng đó cần
  cỡ tay, khoảng cách ngồi, độ phủ Z thật làm đích đo). Thu phiếu D song song
  hoặc ngay sau vòng tay robot. Các mục cần thêm vào phiếu D: xem UD-16-S-8.

## §3. Đề xuất cho Điều hành (xếp hàng đợi)

Thứ tự đề xuất (số vòng do Điều hành chốt — hàng đợi Phiên 15 dịch lùi tương
ứng, WF-11 V55–V57 và các vòng sau dời xuống):

1. **Vòng tay robot khớp rõ** (đã chốt): cả 2 chỗ vẽ (UD-16-S-4), giữ mã màu,
   ngân sách chunk (UD-16-S-5), đo lại M2 + hồi quy M7 (UD-16-S-6), cách vẽ
   mini (UD-16-S-7), kiểm tra đọc trạng thái khi tắt màu (UD-16-G-1), cỡ khớp
   tỉ lệ với cỡ tay (UD-16-G-2).
2. **Vòng chiều sâu**: đích M1-Z với tay nhỏ; số đo từ phiếu test D (UD-16-S-8);
   xử lý nhiễu giữa đoạn (V49/V52 đã ghi là chưa sửa — vòng này phải trả lời).
3. **Vòng đặt chính xác lên cân**: cơ chế đáp cho đĩa cân (dùng lại được cho
   gauze V56 — UD-16-G-5) + tiêu chí M3-cân mới; Kỹ thuật xác minh trước hành
   vi rơi trên đích cao (UD-16-S-1).
4. **Vòng xoay vật một tay**: thiết kế cử chỉ mới (chưa tồn tại); phiếu D phải
   ghi rõ user đã thử cử chỉ nào (UD-16-G-6).

Điểm bất đồng ghi lại (không giấu): thứ tự (b) của báo cáo này — chiều sâu →
đặt lên cân → xoay vật — khác thứ tự liệt kê trong giao việc (chiều sâu, xoay
vật, đặt lên cân). Lý do: đặt lên cân chặn WF-01 (bài đầu tiên), xoay vật chưa
chặn bước guard nào. Điều hành phán quyết cuối.

Điều kiện dừng (§3 điều lệ): CHƯA ĐẠT — UD-14-S-4 (Phiên 15 §7) còn mở; thêm
UD-16-S-1/S-2 là nghiêm trọng mới làm được ở local; 46 mục "chưa đo" vẫn 0 đã
đo; phiếu test D chưa có.
