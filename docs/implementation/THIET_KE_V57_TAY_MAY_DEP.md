# THIẾT KẾ V57 — TAY MÁY ĐẸP HƠN (BẢN PHÁC THẢO)

> **BẢN PHÁC THẢO — chỉ chốt sau khi xoay khung nhìn V56 chạy được.**
> Tiêu chí góc nghiêng (CM §5.1 mục 4) phụ thuộc vào việc xoay khung nhìn có
> dùng thường xuyên không (Phiên 17 §3.1). Doc này trình 3 phương án để user
> chọn; **không quyết chọn phương án nào** — user chọn rồi mới code.

- Ngày phác thảo: 02/12/2026. Quyết định: Hội đồng Phiên 17
  (`docs/implementation/hoi-dong/PHIEN_17/05-dieu-hanh-quyet-dinh.md` §3).
- Lệnh user 13:38 (02/12, test tay thật trên web v2.6.0): tay máy V55 vẫn bị
  chê xấu — làm đẹp hơn, thiết kế 2–3 phương án, user chọn rồi mới code,
  đừng chỉnh nhỏ rồi đẩy luôn.
- Thứ tự: V56 sửa xoay khung nhìn 2 tay (đang triển khai) → **V57 tay máy
  đẹp hơn** → V58 chiều sâu → V59 xoay vật → V60 đặt lên cân (đợt đổi số
  lần 3, Phiên 17 §1.2). V57 cũ là "xoay vật" — doc này là V57 mới
  ("tay máy đẹp hơn"), không dùng chữ "xoay" trần cho vòng này.
- Quy tắc đặt tên (TQ-17-S-7): V57 = "tay máy đẹp hơn"; V59 = "xoay vật";
  V56 = "sửa xoay khung nhìn 2 tay".

## §0. Quyết định đã chốt + chẩn đoán vì sao V55 bị chê xấu

### 0.1 Quyết định đã chốt (Phiên 17 §3 — không bàn lại)

1. Thiết kế 2–3 phương án trước, mỗi phương án ghi rõ: đạt 6 tiêu chí
   CM §5.1 ở mức nào + ước chunk + hình minh họa/phác thảo. Ít nhất 1
   phương án bám ảnh tham chiếu (xem §0.3). Trình user chọn rồi mới code.
2. Visual-only như V55; nghiệm thu bằng nhìn + M2/M7 (§5).
3. Trả lời dứt điểm vòng XY mặt phẳng XY (V55 §6.2): billboard, chốt lõm,
   hay bỏ vòng — **không để lại follow-up lần nữa** (khi xoay khung nhìn
   sửa xong, tay bị nhìn nghiêng thường xuyên hơn — TQ-17-G-1).
4. Ngân sách chunk 2 mức (§4.4): tổng V56+V57 ≤ 14.580 B tới ngưỡng cảnh
   báo; vượt thì ghi rõ công khai trong doc vòng (CM-17-G-4).

### 0.2 Ảnh tham chiếu (đã xem trực tiếp)

`~/workspace/user/media_library/image/image-1396de94.png` (user gửi sáng
02/12, đã xác minh có trên máy — Phiên 17 §0.3): bàn tay robot đang chụm
giữ chuỗi DNA, phong cách Iron Man (Scantech 3D Vietnam, "BÀN TAY ROBOT
IN 3D"). Các yếu tố hình dạng lấy được từ ảnh:

- **Đoạn ngón là tấm vỏ trắng bóng, loe dần về đầu ngón** (rộng ở gốc,
  hẹp dần về đầu) — không phải trụ đều.
- **Khớp là chốt kim loại tối, lõm giữa 2 tấm vỏ** — khớp đọc bằng chi
  tiết tối lõm, không phải bằng cầu lồi.
- **Lòng bàn tay + cổ tay là khối vỏ liền** — mu bàn tay không phải 5 cầu
  rời.
- **Ánh xanh dương** ở mặt trong tay (điểm nhấn sáng, không phải màu trạng
  thái).
- Ngón cái + ngón trỏ chụm giữ vật — khe chụm đọc được bằng hình dạng.

### 0.3 Chẩn đoán: vì sao V55 bị chê xấu (UD-17-S-6 + CM-17-G-2)

Hình học V55 hiện tại (`INTL_VONG55_TAY_ROBOT.md` §3): cầu khớp r=9 mm +
vòng torus mặt phẳng XY r=12 mm/tube 1,5 mm + đoạn cylinder r=6 mm đầu
phẳng + khe hở danh nghĩa 2 mm; overlay 2D bản nhẹ (chấm r=6 + vòng viền
r=8 + khe 3 px). M2 spot-check 10/10, M7 hồi quy xanh — tay V55 đúng về
chức năng đọc, sai về ngôn ngữ hình dạng. 3 điểm yếu nhìn thấy được từ
góc lớp học:

1. **Vòng torus mặt phẳng XY thành elip khi nhìn nghiêng.** Nguyên nhân
   gốc (đã kiểm chứng code 02/12): vòng là con của joint mesh
   (`LabViewport3D.tsx:1114–1122`, `joint.add(ring)`), mà joint là cầu
   nên **không mang rotation** — chỉ segment mới có quaternion theo trục
   đoạn (`LabViewport3D.tsx:1074`,
   `seg.quaternion.setFromUnitVectors(...)`). Vòng vì thế nằm cố định ở
   mặt phẳng XY thế giới, không liên quan tới hướng ngón: ngón chỉ dọc
   thì vòng tròn, ngón chỉ ngang/sâu thì vòng thành elip/mỏng như "vòng
   méo". Khi xoay khung nhìn sửa xong, tay bị nhìn nghiêng thường xuyên
   hơn nên điểm này càng lộ.
2. **Khe hở 2 mm gần như biến mất ở tay nhỏ.** Đoạn ngắn nhất (đốt xa
   ngón út ~28,5 mm) ở tay nhỏ ×0,8 chỉ còn 22,8 mm; thanh bị kẹp tối
   thiểu 4 mm nên khe thực tế còn **0,38 mm** (V55 §5) — ở khoảng cách xa
   / tay nhỏ, khe không thấy được, ngón trông như đoạn gãy khúc chứ không
   như thanh cơ khí riêng.
3. **Khớp 9 mm / đoạn 6 mm (tỉ lệ 1,5×) nhìn xa giống "chuỗi hạt".**
   Ngôn ngữ hình dạng không đổi so với tay xương cũ (CM-17-G-2): V55 chỉ
   đổi hình học tối thiểu trên khung xương cũ — cầu to hơn + vòng phẳng +
   trụ đầu phẳng. Không có vỏ bọc, không có trục khớp, không có khối lòng
   bàn tay như ảnh tham chiếu — nhìn từ xa tay vẫn là khung xương người
   với các chấm to hơn, không phải tay máy.

### 0.4 Bối cảnh V56 (ghi để khỏi mất mạch — không phải phạm vi V57)

- Lỗi xoay khung nhìn 2 tay là lỗi thật trên tay thật (M5a thực tế = 0
  lúc 13:34, không phải cache).
- **R-6 đã có đáp án (user trả lời 02/12 ~14:15): lúc thử xoay 13:34 user
  tay KHÔNG cầm vật** — luật dừng-khi-cầm G6 KHÔNG giải thích được triệu
  chứng; lỗi nằm trong tracker (kill-switch 50 ms / grace intent / P₀).
  V56 triển khai theo thiết kế đã duyệt, không chờ thêm.
- Phiếu test D buổi sáng vẫn chưa có — cần trước V58 (chiều sâu), không
  phải V57.

---

## §1. Phương án A — Khớp cầu + vòng billboard

**Ý tưởng:** giữ nguyên silhouette V55, sửa đúng 1 điểm yếu — vòng luôn
quay mặt về camera nên nhìn góc nào cũng tròn.

### 1.1 Hình học cụ thể

| Bộ phận | Thiết kế A |
|---|---|
| Cầu khớp | Giữ r=9 mm (trần V55 — xem §4.2) |
| Đoạn ngón | Giữ cylinder r=6 mm, đầu phẳng (như V55) |
| Khe hở | Giữ danh nghĩa 2 mm (khe thực tế ở đoạn ngắn nhất tay nhỏ ×0,8: 0,38 mm — như V55) |
| Vòng | Giữ torus r=12 mm / tube 1,5 mm, **đổi cách định hướng thành billboard**: mỗi khung, `ring.quaternion` = quaternion của camera (vòng luôn quay mặt về camera). Cơ sở code: joint không mang rotation (chỉ segment có quaternion — `LabViewport3D.tsx:1074`), nên quaternion local của vòng = quaternion world của camera nếu group avatar không mang rotation — **xác nhận khi code** (xem §5.3 câu hỏi 2). 21 vòng × 2 tay = 42 lần copy quaternion/khung, không cấp phát mới nếu làm tại chỗ. |
| Mu bàn tay | Giữ như V55 (5 cầu rời, không có khối vỏ) |
| Overlay 2D | Giữ nguyên như V55 (chấm r=6 + vòng viền r=8 + khe 3 px) — canvas 2D vốn đã tròn, không có vấn đề elip |

### 1.2 Lấy yếu tố nào từ ảnh tham chiếu

Khớp là chi tiết cơ khí tròn rõ (vòng = vòng bi/khớp cầu). Mức bám ảnh:
**một phần** — giữ ngôn ngữ "cầu + vòng" của V55, chưa lấy vỏ loe dần,
chốt tối lõm hay khối lòng bàn tay.

### 1.3 Vòng XY: trả lời dứt điểm

**BILLBOARD** — giữ vòng, đổi cách định hướng; không bỏ vòng, không giữ
mặt phẳng XY. Không để follow-up.

### 1.4 Đạt 6 tiêu chí CM §5.1 ở mức nào

| Tiêu chí | Mức đạt (A) |
|---|---|
| (1) Khớp đọc được ngay là khớp cơ khí | **Tốt** — cầu + vòng tròn luôn nhìn thấy, đọc như vòng bi |
| (2) Trạng thái đọc được khi tắt màu | **Tốt (như V55)** — chụm đọc bằng khe đầu ngón cái–trỏ 109,9 → 18,0 mm, chênh 91,9 mm ≥ 25 mm (V55 §5); cầm vs chụm-trượt đọc bằng vật gắn trên tay |
| (3) Gọn, không rối (kể cả mini 96×72) | **Tốt nhất** — thêm 0 chi tiết mới (chỉ đổi hướng vòng); mini giữ khung xương đơn giản |
| (4) Đọc được từ góc nghiêng | **Sửa đúng điểm yếu** — vòng luôn tròn từ mọi góc nhìn |
| (5) Giữ mã màu xanh/cam, không thêm màu thứ tư | **Đạt** — không đổi màu; vòng vẫn dùng màu trạng thái đồng bộ |
| (6) Khớp tỉ lệ cỡ tay (`HAND_AVATAR_SCALE_M`) | **Đạt** — cùng hệ số scale như V55 |

### 1.5 Ước chunk

**+0,5–1 KB** (ước tính, cần đo khi code): chỉ code billboard (copy
quaternion 42 vòng/khung); không geometry mới (tái dùng torus V55), không
material mới. Rẻ nhất trong 3 phương án.

### 1.6 Điểm yếu trung thực (không giấu)

- **KHÔNG sửa "chuỗi hạt":** silhouette cầu 9 mm / đoạn 6 mm (tỉ lệ
  1,5×) giữ nguyên — nếu user chê chính silhouette này thì A không đủ.
- **Không sửa mu bàn tay:** vẫn 5 cầu rời, không có khối vỏ lòng bàn tay
  như ảnh.
- Billboard là yếu tố "nhìn theo camera" — vòng không còn là vật 3D thật
  trong thế giới (khi xoay khung nhìn, vòng không xoay theo tay mà xoay
  theo camera). Về thị giác thì luôn tròn, về vật lý thì hơi "dán" —
  chấp nhận được cho marker khớp (V55 §6 mục 5 đã chốt vòng là marker,
  không phải vật), nhưng cần user xem thử ở góc nghiêng để chốt.

---

## §2. Phương án B — Tay robot liền khối

**Ý tưởng:** đổi hẳn ngôn ngữ hình dạng sang tay máy vỏ liền như ảnh tham
chiếu — đoạn loe dần + chốt tối lõm + khối vỏ lòng bàn tay. Bám ảnh nhất,
code nhiều nhất.

### 2.1 Hình học cụ thể

| Bộ phận | Thiết kế B |
|---|---|
| Đoạn ngón | Cylinder **loe dần (tapered)**: đáy r=7,5 mm → đầu r=5,5 mm (như ảnh: đoạn loe dần về đầu ngón). 1 geometry dùng chung (scale Y theo độ dài như V55 — taper giữ nguyên tỉ lệ khi scale) |
| Cầu khớp | Giữ cầu r=9 mm làm **lõi phồng** của khớp (trần V55 — xem §4.2) |
| Chốt khớp (rãnh tối) | Torus r=10 mm / tube 1 mm, material **tối cố định** (kim loại tối, vd `#2A2F36`), KHÔNG đổi màu theo trạng thái — đọc như chốt kim loại lõm giữa 2 tấm vỏ trong ảnh. **Gắn vào SEGMENT** (segment đã có quaternion theo trục đoạn — `LabViewport3D.tsx:1074`) nên rãnh luôn vuông góc với trục ngón, đọc như đai quanh ngón từ mọi góc — không phải mặt phẳng XY thế giới |
| Khe hở | Giữ danh nghĩa 2 mm (khe thực tế ở đoạn ngắn nhất tay nhỏ ×0,8: 0,38 mm — như V55). Khe không còn là marker chính (rãnh tối mới là marker khớp) nên khe hẹp chấp nhận được |
| Mu bàn tay + cổ tay | **Khối vỏ liền**: ellipsoid dẹt (scaled sphere) đặt tại tâm lòng bàn tay (trung bình lm0/lm5/lm9/lm13/lm17), định hướng theo khung bàn tay; 1 geometry dùng chung. Phần code mới nhất — cần khung bàn tay từ landmark (xem §5.3 câu hỏi 3) |
| Overlay 2D | Đoạn vẽ thành **hình thang loe dần** (canvas trapezoid, đáy dày hơn đầu) + chấm tối nhỏ trong chấm khớp (chốt) + đa giác vỏ lòng bàn tay (nối lm0–lm5–lm9–lm13–lm17). Chi phí chunk ~0 (canvas) |

### 2.2 Lấy yếu tố nào từ ảnh tham chiếu

**Nhiều nhất trong 3 phương án:** đoạn loe dần + chốt kim loại tối lõm +
khối vỏ lòng bàn tay/cổ tay liền. Đây là phương án duy nhất sửa được mu
bàn tay (điểm ảnh có mà V55 không có).

### 2.3 Vòng XY: trả lời dứt điểm

**BỎ vòng XY** — thay bằng rãnh tối quanh trục ngón (gắn vào segment).
Không billboard, không giữ vòng phẳng. Không để follow-up.

### 2.4 Đạt 6 tiêu chí CM §5.1 ở mức nào

| Tiêu chí | Mức đạt (B) |
|---|---|
| (1) Khớp đọc được ngay là khớp cơ khí | **Tốt nhất** — cầu phồng + rãnh tối + vỏ loe = tay máy ngay từ cái nhìn đầu |
| (2) Trạng thái đọc được khi tắt màu | **Tốt** — chụm đọc bằng khe đầu ngón (như V55) + silhouette ngón liền khối gập lại khác rõ hơn khi chụm (ngón dày gập thành khối khác hẳn ngón duỗi) |
| (3) Gọn, không rối (kể cả mini 96×72) | **Tốt** — liền khối, ít chi tiết rời; rủi ro: khối vỏ có thể trông cồng kềnh ở tay nhỏ — kiểm tra fixture ×0,8; mini giữ khung xương đơn giản |
| (4) Đọc được từ góc nghiêng | **Tốt** — không còn mặt phẳng XY; rãnh quanh trục ngón đọc như đai từ mọi góc |
| (5) Giữ mã màu xanh/cam, không thêm màu thứ tư | **Đạt, có lưu ý** — vỏ + cầu đổi màu đồng bộ theo trạng thái; rãnh tối là màu cố định, KHÔNG phải màu trạng thái thứ tư (không đổi theo trạng thái, không mang nghĩa trạng thái) — ghi rõ để không vi phạm tiêu chí 5 |
| (6) Khớp tỉ lệ cỡ tay (`HAND_AVATAR_SCALE_M`) | **Đạt** — cùng hệ số scale như V55 (cả khối vỏ) |

### 2.5 Ước chunk

**+2–3,5 KB** (ước tính, cần đo khi code): geometry tapered mới + geometry
khối vỏ + material tối cố định + code khung bàn tay. Đắt nhất trong 3
phương án nhưng vẫn trong ngân sách (V56 ước ~1 KB + B ~3 KB ≈ 4 KB <
14.580 B — xem §4.4).

### 2.6 Điểm yếu trung thực (không giấu)

- **Code nhiều nhất, rủi ro nhất:** khung bàn tay mới (tâm + hướng lòng
  bàn tay từ landmark) — nếu khối vỏ đặt sai hướng thì tay trông như
  găng tay, tệ hơn V55. Cần kiểm tra kỹ ở tay nhỏ ×0,8 và khi tay xoay
  cạnh (landmark nhiễu → khung bàn tay rung).
- Rãnh tối là material thứ hai trên tay (xem §4.3) — tuy không cần đồng
  bộ màu (màu cố định) nhưng vẫn là 1 material thêm trong scene.

---

## §3. Phương án C — Ngón "xương ngoài"

**Ý tưởng:** ngón thành chuỗi mắt xích giáp dày — đoạn to hơn, khớp đọc
bằng **khe hở** (đường tối giữa các mắt xích) thay vì bằng cầu lồi hay
vòng. Bỏ hẳn vòng torus.

### 3.1 Hình học cụ thể

| Bộ phận | Thiết kế C |
|---|---|
| Đoạn ngón | Cylinder r=6 mm → **r=8 mm** (dày hơn, đọc như mắt xích giáp) |
| Cầu khớp | r=9 mm → **r=8 mm** (NHỎ HƠN V55) + khe danh nghĩa 2 mm → **3 mm**; seg min len 4 mm giữ nguyên |
| Khe hở (toán) | Đoạn ngắn nhất 28,5 mm: thanh = 28,5 − 2×(8+3) = 6,5 mm, khe 3 mm. Tay nhỏ ×0,8 (22,8 mm): thanh = max(4; 22,8 − 22) = 4 mm; **khe thực tế = (22,8 − 4)/2 − 8 = 1,4 mm** — gấp ~3,7× khe V55 (0,38 mm) ở cùng đoạn giới hạn. Đây là phương án duy nhất cải thiện được khe ở đoạn ngắn nhất (vì trần r + khe ≤ 9,4 mm — xem §4.2 — nên muốn khe rộng thì phải thu cầu khớp lại) |
| Tỉ lệ khớp/đoạn | 8/8 = **1,0×** — ngón đọc như chuỗi mắt xích đều, khớp đọc bằng khe tối + độ cong cầu |
| Vòng | **Bỏ hẳn torus** (không còn vòng nào) |
| Mu bàn tay | Giữ như V55 (5 cầu rời, không có khối vỏ) |
| Overlay 2D | Nét vẽ dày hơn, chấm khớp r=7 (trước r=6), khe 4 px (trước 3 px) |

### 3.2 Lấy yếu tố nào từ ảnh tham chiếu

**Ngón của ảnh:** các đốt vỏ trắng liền nhau, khớp là khe tối giữa các
đốt (không phải cầu lồi). Lưu ý trung thực: ảnh có chốt kim loại ở khe;
C không có chốt riêng — khe tối chính là "chốt" (đơn giản hóa).

### 3.3 Vòng XY: trả lời dứt điểm

**BỎ vòng** — khe hở chính là marker khớp; không còn vòng nào để thành
elip. Không để follow-up.

### 3.4 Đạt 6 tiêu chí CM §5.1 ở mức nào

| Tiêu chí | Mức đạt (C) |
|---|---|
| (1) Khớp đọc được ngay là khớp cơ khí | **Trung bình** — đọc như xích giáp, khớp = khe; kém "khớp cầu" hơn A/B (không có chi tiết cầu/vòng nổi bật) |
| (2) Trạng thái đọc được khi tắt màu | **Tốt** — chụm 109,9→18,0 mm + silhouette ngón dày gập lại rất rõ (ngón 8 mm gập thành khối khác hẳn ngón duỗi) |
| (3) Gọn, không rối (kể cả mini 96×72) | **Tốt** — đơn giản nhất (chỉ cầu + trụ, không vòng); rủi ro: ngón 8 mm ở tay nhỏ có thể trông mập — kiểm tra fixture ×0,8; mini giữ khung xương đơn giản |
| (4) Đọc được từ góc nghiêng | **Tốt nhất** — không còn vòng, khe là khe 3D thật, đọc được từ mọi góc |
| (5) Giữ mã màu xanh/cam, không thêm màu thứ tư | **Đạt** — không đổi màu |
| (6) Khớp tỉ lệ cỡ tay (`HAND_AVATAR_SCALE_M`) | **Đạt** — cùng hệ số scale như V55 |

### 3.5 Ước chunk

**~0 đến +0,5 KB** (ước tính, cần đo khi code): chỉ đổi hằng số (bán kính,
khe) + **bỏ** code vòng torus (có thể giảm chunk nhẹ) + dày nét 2D. Rẻ
nhất (cùng hạng với A, rẻ hơn nếu tính phần code vòng bị bỏ).

### 3.6 Điểm yếu trung thực (không giấu)

- **Cầu khớp NHỎ HƠN V55 (8 mm vs 9 mm)** — đi ngược hướng "khớp rõ
  kiểu khớp lồi": nếu user muốn khớp to/lồi như ảnh thì C không đáp ứng
  (C đáp ứng "khe rõ", không đáp ứng "khớp lồi").
- **Khe không đều giữa các ngón:** 3 mm ở đốt dài, 1,4 mm ở đốt ngắn
  nhất (tay nhỏ ×0,8) — như V55 (2 mm vs 0,38 mm) nhưng chênh lệch tuyệt
  đối lớn hơn; mắt xích ở ngón út trông khác mắt xích ở ngón giữa.
- Không sửa mu bàn tay (như A).

---

## §4. Ràng buộc kỹ thuật chung (KT §5 — áp cho mọi phương án)

### 4.1 Geometry dùng chung

- **1 instance/loại cho cả 2 tay** — cấm geometry riêng từng khớp (ràng
  buộc chunk từ V55, `INTL_VONG55_TAY_ROBOT.md` §6 mục 1: ràng buộc thật
  là "dùng chung, không tạo riêng từng khớp" + ngân sách chunk).
- Đếm geometry mỗi phương án (3D): A = 3 (sphere + cylinder + torus —
  như V55); B = 4 (sphere + tapered cylinder + groove torus + palm
  ellipsoid); C = 2 (sphere + cylinder — bỏ torus).
- Đoạn ngón dùng 1 geometry đơn vị (cao 1) scale Y theo độ dài như V55
  (`poseHandAvatarSegment` — `LabViewport3D.tsx:1065`) — taper của B giữ
  nguyên tỉ lệ khi scale Y.

### 4.2 Trần khớp 9 mm vẫn ràng buộc mọi geometry khớp mới

- Trần này từ toán khe trục (V55 §3.1): đoạn ngắn nhất 28,5 mm, tay nhỏ
  ×0,8 → 22,8 mm, seg min len 4 mm → **r_cầu + khe_danh_nghĩa ≤ 9,4 mm**
  thì khe thực tế mới > 0. V55 chốt r=9 mm (khe thực tế 0,38 mm); 10 mm
  làm khe âm −0,6 mm.
- **Lưu ý để không đọc sai trần:** trần ràng buộc **bán kính cầu khớp**
  (vì toán khe trục dùng r_cầu). Vòng/rãnh **quanh** khớp không bị ràng
  buộc bởi toán này (V55 đã có vòng r=12 mm; B có rãnh r=10 mm) — nhưng
  vòng/rãnh vẫn phải kiểm tra ở tay nhỏ ×0,8 (không được nuốt ngón) trong
  script như V55.
- Kiểm chứng bằng fixture tay nhỏ trong script như V55 (xem §5.1).

### 4.3 Màu: 1 material/tay đổi đồng bộ

- Mọi bộ phận của một tay đổi màu **đồng bộ** theo trạng thái qua
  `handAvatarColorHex` (xanh dương/xanh lá chưa cầm, cam khi chụm/cầm) —
  như V55.
- Phương án cần ≥ 2 màu/tay phải tách material riêng cho vòng/rãnh + ghi
  chi phí đồng bộ màu: chỉ **B** có material thứ hai (rãnh tối cố định).
  Chi phí đồng bộ của B = **0** vì material tối không đổi theo trạng
  thái (không cần code đồng bộ) — nhưng vẫn là 1 material thêm trong
  scene (ghi rõ, không giấu).
- Không thêm màu trạng thái thứ tư (tiền lệ V51 §5 mục 3 bỏ viền tím).

### 4.4 Ngân sách chunk 2 mức

- Chunk hiện tại (đo trên đĩa 02/12, `dist/assets/index-CZTYlG3L.js`):
  **1.015.420 B**. Ngưỡng cảnh báo (doc-only) 1.030.000 B — dư **14.580 B**.
  Trần cứng 1.048.576 B — dư **33.156 B**.
- V56 ước +0,5–2 KB → ngân sách còn lại cho V57 ≈ **12,5–14 KB**.
  Tổng V56+V57 ≤ 14.580 B để không chạm cảnh báo; vượt thì ghi rõ công
  khai trong doc vòng (CM-17-G-4).
- Ước từng phương án (ước tính, cần đo khi code): A +0,5–1 KB; B
  +2–3,5 KB; C ~0 đến +0,5 KB. **Cả 3 phương án đều vừa ngân sách**
  (kể cả B đắt nhất: V56 ~2 KB + B ~3,5 KB ≈ 5,5 KB < 14.580 B).
- **Bump khóa chunk V44/V45/V46 + GOAL/roadmap trong cùng vòng** nếu chunk
  đổi (tiền lệ V53/V54/V55).

### 4.5 Overlay 2D theo kịp 3D + mini

- Overlay 2D nhận **bản nhẹ** của cùng ngôn ngữ hình (xem bảng mỗi phương
  án §1.1/§2.1/§3.1) — cùng mã màu, chi phí chunk gần như bằng 0
  (canvas). Địa chỉ 2D hiện tại: `HandCameraPanel.tsx:625` (`SEG_GAP_PX
  = 3`), `:653` (chấm khớp r=6), `:658` (vòng viền r=8), `:666` (chấm con
  trỏ lm9 r=9).
- Panel mini 96×72 giữ khung xương đơn giản như V55 (UD-16-S-7) — không
  ép chi tiết robot vào mini.

### 4.6 Vật liệu bóng (ghi chú chung, không gắn riêng phương án nào)

- Ảnh tham chiếu có **vỏ trắng bóng** — đó là một phần của "đẹp". Đổi
  material tay sang `MeshStandardMaterial` (bóng nhẹ, metalness/
  roughness thấp) tốn **~0 B** bundle (đã có trong bundle: LabViewport3D
  10 chỗ, ProceduralLabModels 151 chỗ — Phiên 17 §3.1).
- **Chưa quyết trong bản phác thảo này:** vật liệu bóng là trục độc lập
  với chọn hình học (gắn được cho cả 3 phương án) — quyết khi code, sau
  kiểm tra hiệu năng render (vật liệu chuẩn đắt shading hơn) và sau khi
  user chọn phương án (xem §5.3 câu hỏi 4).

---

## §5. Visual-only + nghiệm thu + câu hỏi còn mở

### 5.1 Visual-only như V55 (không đụng)

- handMath map (Z, X/Y), handSession/máy ý định, guard/solver, cursor V53,
  luật màu, cửa pose P1, App.tsx.
- Chấm con trỏ lm9 (r=9, V53) vẫn phải đọc được, không bị chi tiết tay
  mới nuốt (hồi quy M7 — xem §5.2).

### 5.2 Nghiệm thu (sau khi user chọn phương án → code)

- **Nhìn + M2 spot-check ≥ 8/10** (như V55 — M2 của V55 là 10/10; M2
  cho phương án mới là "chưa đo").
- **Hồi quy M7** (chấm con trỏ lm9 r=9 vẫn đọc được — UD-17-G-4).
- **Đọc trạng thái khi tắt màu** (mở/chụm phân biệt bằng hình dạng —
  kế thừa V55: khe đầu ngón 109,9 → 18,0 mm).
- **Fixture tay nhỏ ×0,8** (khe hở/khớp đọc được; khối vỏ/rãnh không
  nuốt ngón).
- **Kiểm tra góc nghiêng** (nhìn sau khi xoay khung nhìn V56 — UD-17-S-6;
  chỉ đo đúng sau khi V56 chạy được).
- **Phiếu nhìn của user** (UD-17-S-7): chọn phương án nào + nhìn nghiêng
  có đọc được khớp không + tắt màu có phân biệt chụm/cầm không. User xem
  tay mới trên web (nhiều góc, sau khi xoay khung nhìn) rồi mới chốt
  "đẹp" — không chốt bằng ảnh chụp màn hình tĩnh.
- **Script verify mới** (`scripts/verify-vong57-tay-may-dep.ts`): hình học
  phương án được chọn (số khớp/đoạn, bán kính khớp trong trần, khe hở >
  0, billboard/chốt theo thiết kế); màu đồng bộ 3 trạng thái; kiểm tra
  "đọc trạng thái khi tắt màu"; fixture tay nhỏ; chunk 2 mức.

> "Tay đẹp hơn không có nghĩa là điều khiển tốt hơn — M5 đo riêng ở V56,
> M3/M1-Z đo riêng sau các vòng điều khiển" (tiền lệ UD-16-G-4 ở V55).

### 5.3 Câu hỏi còn mở (ghi rõ cái gì chưa quyết được và cần đo/quyết ở đâu)

1. **Tiêu chí góc nghiêng (CM §5.1 mục 4) chưa chốt được trong bản phác
   thảo này** — chỉ đo đúng sau khi xoay khung nhìn V56 chạy được và dùng
   thường xuyên. Doc này chốt sau V56 (Phiên 17 §3.1).
2. **Billboard (phương án A):** group avatar có mang rotation không?
   Đã kiểm chứng joint không mang rotation (chỉ segment có quaternion —
   `LabViewport3D.tsx:1074`), nhưng chưa kiểm chứng group avatar có
   rotation không — nếu group có rotation thì `ring.quaternion` local ≠
   quaternion camera. **Xác nhận khi code A** (đọc `poseHandAvatar` +
   chỗ tạo group ở `LabViewport3D.tsx:4459–4508`).
3. **Khung bàn tay (phương án B):** cách tính tâm + hướng lòng bàn tay từ
   landmark (trung bình lm0/lm5/lm9/lm13/lm17 + khung từ các landmark
   này) và độ ổn định khi tay xoay cạnh (landmark nhiễu → khung rung →
   khối vỏ rung). **Thiết kế chi tiết khi code B**; nếu khung bàn tay
   không ổn định thì B phải thu hẹp (bỏ khối vỏ, chỉ giữ đoạn loe +
   rãnh tối) và ghi rõ trong doc V57.
4. **Vật liệu bóng (MeshStandardMaterial):** có dùng không, cho phương án
   nào — quyết khi code, sau kiểm tra hiệu năng render; là trục độc lập,
   không ảnh hưởng chọn phương án (§4.6).
5. **M2/M7 cho phương án mới: "chưa đo"** — chỉ có M2 10/10 của V55.
   Đo lại sau khi code phương án được chọn (§5.2).
6. **Ước chunk là ước tính** — đo thật khi code; phương án nào vượt
   ngưỡng cảnh báo 1.030.000 B thì ghi rõ trong doc vòng để user chọn có
   biết (CM-17-G-4).
7. **Phiếu test D vẫn chưa có** — cần trước V58 (chiều sâu), không phải
   V57; không chặn vòng này.
8. **Lựa chọn phương án là của user** — doc này không xếp hạng chung cuộc
   (chỉ ghi mức đạt từng tiêu chí để user so sánh). Trình 3 phương án qua
   chat sau khi V56 xoay chạy được; code chỉ sau khi user chọn.
