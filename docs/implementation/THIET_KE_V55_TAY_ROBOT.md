# Thiết kế Vòng 55 — Tay robot khớp rõ (hình dạng tay ảo)

Ngày: 2026-12-02. Trạng thái: **thiết kế, chưa code** (lệnh user 02/12: thiết kế trước rồi mới code).
Quyết định: user 2026-12-02 ~08:32 (chat chính, sau test tay thật bản V54) + hội đồng
**Phiên 16** (`docs/implementation/hoi-dong/PHIEN_16/05-dieu-hanh-quyet-dinh.md`).
Vòng tiếp theo sau V55: V56 chiều sâu → V57 xoay vật → V58 đặt chính xác lên cân.

> **Phiếu test D buổi sáng (bảng D) CHƯA CÓ** — user chưa gửi. V55 không phụ
> thuộc phiếu D (hình dạng do user chốt; nghiệm thu bằng nhìn + harness). Phiếu D
> thu song song / ngay sau V55, **phải có trước V56** (xem §7).

---

## §0. Quyết định đã chốt (không bàn lại trong vòng này)

1. **Hình dạng tay ảo = tay robot khớp rõ (phương án 1):** cầu khớp to hơn +
   vòng phát sáng, đoạn ngón là thanh cứng riêng, khe hở nhỏ ở khớp.
2. **Giữ mã màu cũ:** chưa cầm xanh dương (3D) / xanh lá (2D); chụm-trượt cam
   nhạt (amber-300); đang cầm cam đặc (amber-500). Mọi bộ phận của một tay đổi
   màu đồng bộ theo trạng thái.
3. **Visual-only:** chỉ đổi hình dạng tay ảo, không đổi mapping tay→vật, không
   đổi logic chụm/cầm, không đổi guard/solver, không đổi cursor V53.
4. **Thứ tự cụm tay:** V55 tay robot → V56 chiều sâu → V57 xoay vật → V58 đặt
   chính xác lên cân (Phiên 16 §1.1). Hàng đợi cũ dời +4 (xem §1).

---

## §1. Bảng đổi số đợt 2 (Phiên 16 §1.2) — dọn tham chiếu cũ trong V55

Đổi số so với Phiên 15: cụm tay mới nhận **V55–V58**; hàng đợi cũ dời **+4**.
Thiết kế WF-11 đã validate bởi L5 vẫn dùng được — chỉ dời số, không mất.
Biên bản các phiên cũ trong `hoi-dong/` KHÔNG viết lại.

| Số cũ (Phiên 15) | Số mới (Phiên 16) | Nội dung |
|---|---|---|
| V55 | **V59** | WF11-1 — thống nhất số liệu nhiệt + khóa false-pass s2/s3 |
| V56 | **V60** | WF11-2 — tay đặt vật lên gauze (tái dùng cơ chế đặt chung của V58) |
| V57 | **V61** | WF11-3 — làm hoàn toàn bằng tay (N-5b) |
| V58 | **V62** | WF-01 b.1 (guard bước 1) |
| V59 | **V63** | KT-04 + KT-05 gộp |
| V60 | **V64** | Rubric C-20 + dự phòng S-17 "thử = 28,33" |
| V61 | **V65** | Nhóm guard |
| V62 | **V66** | S-9/S-10 |
| V63 | **V67** | Cử chỉ kệ #19 (double-tap vật trên kệ → rơi xuống bàn) |
| V64 | **V68** | Mô hình nhiệt #20 |
| V65–V67 | **V69–V71** | Photogate P1–P3 |
| V68 | **V72** | Vòng doc đầy đủ |

**Việc dọn trong V55:** grep toàn bộ `docs/` + sửa tham chiếu số vòng cũ theo
bảng trên (GOAL.md dòng 13, roadmap dòng 3–4, doc V37 §1 bảng địa chỉ chuẩn,
các doc vòng, thiết kế WF-11). Quy tắc ghi địa chỉ (Phiên 09 §1.3.5): một địa
chỉ chuẩn chỉ ghi số dòng ở một nơi duy nhất (bảng doc V37 §1); mọi doc khác
nhắc tới thì trích dẫn "xem doc V37 §1".

**Mốc hoàn thành hàng đợi code: ~Vòng 72** (Phiên 15 ước ~Vòng 68 — lệch +4 vì
cụm tay mới). Ước tính, không phải cam kết thời gian.

---

## §2. Trạng thái hiện tại (tay xương) — đọc code thật 02/12

Tay ảo hiện tại có **2 renderer riêng** (KT-16 §2, UD-16-S-4, TQ-16-G-1):

| Chỗ vẽ | Vị trí code | Cách vẽ hiện tại |
|---|---|---|
| Tay 3D trong mô phỏng | `src/three-runtime/LabViewport3D.tsx` :1092–:1165 (`createHandAvatarParts`), :4436–:4495 (tạo avatar, dùng chung cho tay thứ hai), :6396–:6470 (cập nhật màu/trạng thái) | 21 khớp = cầu nhỏ bán kính **0,008 m** + 21 đoạn = capsule, chung **1 material + 2 geometry** cho cả 2 tay; các đoạn nối khít, **không có khe hở** |
| Overlay 2D trên khung camera | `src/components/hand-tracking/HandCameraPanel.tsx` :495–:557 | Khung xương chẩn đoán: đường nối landmark + chấm khớp radius 4 px |
| Panel mini 96×72 | `HandCameraPanel.tsx` (mini) | Khung xương đơn giản |

- **Màu tay ảo:** `handAvatarColorHex(grabbing, pinching)` (`src/hand-tracking/handMath.ts`:532–:536)
  — cam khi chụm HOẶC cầm; chụm-trượt cam nhạt, cầm được cam đặc; chưa cầm
  xanh dương (3D) / xanh lá (2D — ghi rõ khác màu theo bề mặt, không thống nhất
  ngầm, KT-16-M-4).
- **Tỉ lệ avatar:** `HAND_AVATAR_SCALE_M` = 0,9 (cùng hệ số scale cho cả tay).
- **Drift đã biết (TQ-16-G-1):** roadmap GĐ1 nói "không vẽ đủ 21 khớp" nhưng
  code vẽ đủ 21 khớp + 21 đoạn. Không sửa roadmap §5 (ảnh chụp lịch sử, đã gắn
  nhãn ở V37); doc thiết kế này ghi rõ: "thu gọn" đã được thay bằng "khớp rõ"
  theo quyết định user 02/12.
- **Vòng phát sáng ở khớp là marker khớp**, không phải vòng con trỏ 3D mà
  Q4/§6.10 cấm (TQ-16-G-2) — ghi rõ phân biệt này, không để vòng sau nhầm.

---

## §3. Thiết kế tay robot khớp rõ

### 3.1 Tay 3D (đủ bộ robot)

| Hạng mục | Thiết kế |
|---|---|
| Cầu khớp | To hơn hiện tại (0,008 m). **Trần bán kính ≤ 12 mm** (CM-16-S-7; Kỹ thuật chốt số cuối trong lúc triển khai nếu cần nới — không vượt trần khi chưa có đo tay nhỏ). |
| Vòng phát sáng | Quanh mỗi khớp (marker khớp). **Dùng màu trạng thái** (cùng màu với khớp/đoạn theo `handAvatarColorHex`), không dùng màu cố định — nếu vòng có màu riêng thì trạng thái tay bị đọc sai. |
| Đoạn ngón | Đổi capsule → **cylinder** (thanh cứng, đầu phẳng — đọc được "thanh riêng" thay vì "ống mềm"). |
| Khe hở ở khớp | **Rút ngắn mỗi đoạn 2×khe hở, giữ tâm** (KT §2): khe hở nhỏ, nhìn thấy được giữa đầu đoạn và cầu khớp; tâm đoạn không dời (không đổi mapping tay→vật). |
| Cỡ khớp | **Tỉ lệ với cỡ tay** (cùng hệ số scale với avatar, `HAND_AVATAR_SCALE_M` = 0,9) — khớp cố định sẽ nuốt ngón tay nhỏ (UD-16-G-2). Test harness với fixture tay nhỏ (xem §5). |
| Geometry/material | **Dùng chung tối đa 1–2 geometry + 1 material dùng chung cho cả 2 tay** (như hiện tại: 1 material/tay + 2 geometry dùng chung). Không tạo geometry/material riêng cho từng khớp — chunk sẽ nổ. |
| Màu đồng bộ | Mọi bộ phận của một tay (khớp + đoạn + vòng) đổi màu **đồng bộ** theo trạng thái (TQ-16-G-5). Không để khớp màu cũ trong lúc đoạn đã đổi màu (lỗi đồng bộ là lỗi nghiêm trọng của vòng này). |

### 3.2 Overlay 2D (bản nhẹ — phán quyết Phiên 16 §2.1)

Bất đồng UD/CM (bao cả hai chỗ vẽ) vs KT (chỉ làm 3D, giữ overlay nguyên):
**phán bao cả hai, nhưng không đối xứng.**

- Overlay 2D nhận **bản nhẹ**: chấm khớp to hơn + **vòng viền (stroke)** quanh
  khớp + đoạn nối thành thanh riêng có khe hở nhỏ — cùng mã màu, chi phí chunk
  gần như bằng 0 (canvas).
- Lý do: học sinh nhìn panel camera rồi nhìn scene phải nhận ra cùng một bàn
  tay (UD/CM đúng về nhất quán); nhưng overlay vẫn phải giữ chức năng chẩn
  đoán — không được che video bằng chi tiết thừa (KT đúng về chức năng).
- **Cho phép thu hẹp khi viết code:** nếu bản 2D nhẹ vẫn che video chẩn đoán
  thì được thu hẹp về "chỉ chấm khớp to hơn, không vòng viền" — nhưng không
  được bỏ 2D hoàn toàn mà không ghi lý do trong doc V55.

### 3.3 Panel mini 96×72

Giữ khung xương đơn giản như hiện tại (UD-16-S-7). Không ép chi tiết robot
vào mini — mini là để nhìn nhanh, không phải để đọc khớp.

### 3.4 Không đụng (ranh giới cứng — Phiên 16 §2.2)

- handMath map (Z, X/Y), handSession / máy ý định, guard/solver.
- Cursor V53 (chế độ con trỏ): chấm con trỏ lm9 (radius 9) vẫn phải đọc được,
  không bị vòng phát sáng ở khớp 9 nuốt mất (UD-16-S-6, CM-16-G-2) — hồi quy
  M7 trong §5.
- Luật màu, cửa pose P1, `isGrabPinch`, `classifyFingerPose`.

---

## §4. Ngân sách chunk (2 mức — Phiên 16 §0.2)

**Đính chính quan trọng (Phiên 16 §0.2, parent kiểm chứng 02/12 bằng grep):**
ngưỡng báo động **1.030.000 B KHÔNG khóa trong script** — grep `1030000` /
`1.030.000` trong `scripts/` = **0 kết quả**. Ngưỡng này chỉ có trong doc V53
§2 và doc V54 §2 (mức cảnh báo từ review L5, P0-4). Check cứng trong script là
chunk < **1.048.576 B**.

| Mức | Giá trị | Dư hiện tại (chunk 1.015.290 B, đo lại trên đĩa 02/12) |
|---|---|---|
| Trần cứng (script fail nếu vượt) | < 1.048.576 B | **33.286 B** |
| Ngưỡng cảnh báo (doc V53/V54 §2) | 1.030.000 B | **14.710 B** |

- **Ước V55: +1,5–3 KB** (KT §2) — vừa dưới ngưỡng cảnh báo, an toàn cả 2 mức.
- Ước tổng cả cụm V55–V58 ~6–12 KB: đủ dư tới trần cứng, sát ngưỡng cảnh báo
  — mỗi vòng phải ghi ngân sách chunk trong doc thiết kế.
- **Nếu V55 vượt ngưỡng cảnh báo:** phải có biện pháp giảm chunk trong cùng
  vòng (không đẩy sang vòng sau) — ví dụ: thay vòng torus bằng cầu lớn hơn /
  sprite phẳng (UD-16-S-5), hoặc giảm chi tiết 2D.
- **Bump khóa chunk trong cùng vòng** (tiền lệ V53/V54: 18 chỗ, 7 script):
  V44/V45/V46 (lệnh `1.014.702 B` → số mới) + GOAL.md dòng 13 + roadmap dòng 3.
  Chỉ bump khi chunk thật đổi; nếu chunk không đổi thì không bump.

---

## §5. Nghiệm thu V55

### 5.1 Script verify mới (`scripts/verify-vong55-tay-robot.ts`)

| Nhóm check | Nội dung |
|---|---|
| Hình học avatar 3D | 21 khớp + 21 đoạn; bán kính khớp trong trần ≤ 12 mm; vòng phát sáng hiện diện ở khớp; khe hở > 0 (đoạn ngắn hơn khoảng cách 2 khớp); đoạn là cylinder (không phải capsule) |
| Hình học overlay 2D | Chấm khớp to hơn + vòng viền + đoạn có khe hở; cùng mã màu với 3D |
| Màu đồng bộ 3 trạng thái | Chưa cầm / chụm-trượt / đang cầm: mọi bộ phận (khớp + đoạn + vòng) cùng màu theo `handAvatarColorHex` — check bằng harness đổi trạng thái, đọc màu từng bộ phận |
| **Đọc trạng thái khi tắt màu** (UD-16-G-1) | Render xám (bỏ màu): chụm/cầm vẫn phân biệt được bằng hình dạng (góc khớp + khe hở). Đây là kiểm tra sư phạm thật: trạng thái tay hiện chỉ báo bằng màu (mù màu, đèn huỳnh quang làm amber nhạt khó phân biệt với cam) — tay robot phải sửa được điểm này |
| Fixture tay nhỏ | Avatar ở scale tay nhỏ: khớp không nuốt ngón (bán kính khớp < bề rộng đoạn × hệ số); chụm vẫn đọc được |
| Chunk 2 mức | chunk < 1.048.576 B (cứng) + ghi rõ có vượt 1.030.000 B không (cảnh báo) |

### 5.2 Hồi quy

- **V53/V54** (con trỏ + UX dây nối) xanh — tay robot không được vỡ cursor
  (M7) hay wireUnplug.
- **Battery** đủ các vòng tay liên quan xanh.
- **M2 spot-check ≥ 8/10** (CM-16-G-1, UD-16-S-6): luật màu không đổi nhưng
  kênh hình dạng đổi nên không giả định M2 tự đúng — đo lại nhanh bằng harness
  (không cần buổi tay thật đầy đủ).
- **Hồi quy M7** (UD-16-S-6, CM-16-G-2): chấm con trỏ lm9 (radius 9, V53) vẫn
  đọc được, không bị vòng phát sáng ở khớp 9 nuốt mất.
- **M7 tay thật vẫn "chưa đo"** (như mọi vòng trước).

### 5.3 Ghi rõ trong doc V55

> "Tay đẹp hơn không có nghĩa là điều khiển tốt hơn — M3/M1-Z đo riêng sau
> các vòng điều khiển" (UD-16-G-4).

---

## §6. Quy trình triển khai (theo nếp các vòng trước)

1. **Thiết kế này** (doc hiện tại) — parent kiểm chứng rồi giao code.
2. Code V55 theo §3 + §4 (chỉ chạm `createHandAvatarParts` + chỗ tạo avatar
   + overlay 2D + mini giữ nguyên).
3. Viết script `verify-vong55-tay-robot.ts` (§5.1) + chạy hồi quy (§5.2).
4. tsc 0, build 0, chunk 2 mức (§4) → điền §7 doc V55 → cập nhật GOAL.md
   dòng 13 + roadmap dòng 3–4 + MEMORY.md + flip task trên space.
5. Phiên 17 rà lại từ đầu sau V55 (điều lệ §2 bước 4).

---

## §7. Thu phiếu test D (song song / ngay sau V55, phải có trước V56)

Phiếu D cần trả lời thêm (Phiên 16 §3.1):

1. Buổi sáng user có bấm hiệu chuẩn 2 điểm không (KT-16-S-2)?
2. Trễ Z cảm nhận bao nhiêu lúc ra/vào (KT-16-S-1)?
3. Cử chỉ xoay đã thử + chiều quan sát được (CM-16-G-5, UD-16-G-6)? — 1 tay
   đang cầm hay twist 2 tay? twist-intent có vào không? mép trước vật đi sang
   trái hay phải (khung M5g)?
4. Tỉ lệ đặt đúng đĩa trong 10 lần + lần trượt rơi đi đâu (UD-16-S-8)?
5. Cỡ tay (khối lớp) + khoảng cách ngồi + độ phủ Z ở 40/50/60/70 cm
   (UD-16-S-2)?

---

## §8. Xem trước V56–V58 (không phải phạm vi V55 — chỉ để khỏi mất mạch)

- **V56 chiều sâu:** bắt đầu bằng mục "Chẩn đoán từ phiếu D" bắt buộc; lưu
  hiệu chuẩn 2 điểm qua phiên (KT-16-S-2) + giảm trễ Z (KT-16-S-1) + hướng
  thứ ba cho nhiễu giữa đoạn (không thử lại 2 ứng viên V52 đã bác) + **nâng
  đĩa ma lên cao độ điểm đáp** (CM-16-S-1 — đĩa ma là phản hồi chiều sâu).
  Nghiệm thu: M1-Z ≥ 0,80 m + σ giữa đoạn ≤ 10 mm (M6-a).
- **V57 xoay vật:** bắt đầu bằng 3 câu chẩn đoán từ phiếu D, chọn **1 nhánh
  duy nhất**: A sửa twist 2 tay (xác minh dấu `HAND_ROTATE_SIGN` trước, rồi
  nới cổng theo thứ tự) hoặc B thiết kế cử chỉ xoay 1 tay mới. Người quyết
  nhánh: parent ở bước thiết kế V57.
- **V58 đặt chính xác lên cân:** cơ chế phản hồi đặt **chung** (tín hiệu dock
  cho tay + hint giữ-yên-lúc-buông), thiết kế để dùng lại cho gauze (WF11-2
  nay V60); sửa guard WF-01 bước 1 + bước 2 (bước 2 kiểm tra cốc dock trên đĩa
  trước khi xét khối lượng; bước 1 chỉ chấp nhận `BAL`). Nghiệm thu:
  **M3-đặt-lên-cân ≥ 40/50** (đặt đúng đĩa cân y = 0,068 m trong 50 lần thử).
