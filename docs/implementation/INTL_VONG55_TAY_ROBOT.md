# Vòng 55 — Tay robot khớp rõ (hình dạng tay ảo)

Ngày: 2026-12-02. Quyết định: user 2026-12-02 ~08:32 (chat chính, sau test tay
thật bản V54) + hội đồng **Phiên 16**
(`docs/implementation/hoi-dong/PHIEN_16/05-dieu-hanh-quyet-dinh.md` §2).
Thiết kế: `docs/implementation/THIET_KE_V55_TAY_ROBOT.md`.
Trạng thái: **đang triển khai — chờ parent pass B điền §7**.
Phiếu test D buổi sáng (bảng D) CHƯA CÓ — V55 không phụ thuộc phiếu D, nghiệm
thu bằng nhìn + harness.

> "Tay đẹp hơn không có nghĩa là điều khiển tốt hơn — M3/M1-Z đo riêng sau
> các vòng điều khiển" (UD-16-G-4).

## §1. Phạm vi (đóng băng theo Phiên 16 §2.2)

- **Visual-only:** chỉ đổi hình dạng tay ảo. Không đổi mapping tay→vật,
  logic chụm/cầm, guard/solver, cursor V53, luật màu, cửa pose P1.
- **Tay 3D** (`src/three-runtime/LabViewport3D.tsx`): cầu khớp to hơn (9 mm,
  trần thiết kế ≤ 12 mm) + vòng phát sáng quanh khớp (torus, chung material
  nên dùng màu trạng thái) + đoạn ngón đổi capsule → cylinder đầu phẳng
  (thanh cứng riêng) + khe hở 2 mm ở khớp (tính từ mặt cầu khớp, giữ tâm).
  Cỡ khớp tỉ lệ với cỡ tay (cùng hệ số `HAND_AVATAR_SCALE_M` = 0,9).
  Hình học dùng chung cho cả 2 tay: sphere + cylinder + torus (3 geometry
  dùng chung, 1 material/tay — xem §6 mục 1 về con số "1–2" trong thiết kế).
- **Overlay 2D** (`src/components/hand-tracking/HandCameraPanel.tsx`): bản
  nhẹ — chấm khớp to hơn (r=6, trước r=4) + vòng viền quanh khớp (r=8, cùng
  màu đoạn) + đoạn nối thành thanh riêng có khe hở 3 px ở 2 đầu. Cùng mã màu
  2D (xanh lá lúc chưa cầm, cam lúc tay neo — không thống nhất ngầm sang
  xanh dương 3D, KT-16-M-4). Panel mini 96×72 giữ nguyên (cùng canvas, hiển
  thị nhỏ + vẽ thưa mỗi 2 khung — chi tiết robot ở cỡ mini là dưới 1 px nên
  mini vẫn đọc như khung xương đơn giản).
- **Kèm theo trong vòng:** dọn tham chiếu số cũ đợt đổi số lần 2 (Phiên 16
  §1.2) + bump khóa chunk V44/V45/V46 + GOAL/roadmap (xem §3).
- **Không đụng:** handMath map (Z, X/Y), handSession/máy ý định, guard/solver,
  cursor V53, luật màu, cửa pose P1, App.tsx.

## §2. Đích (chỉ ghi đích, kết quả thật ở §7)

- Script verify mới `scripts/verify-vong55-tay-robot.ts`: đích 5 nhóm check
  (§1 hằng số hình học, §2 fixture tay mở + tay nhỏ ×0,8, §3 màu đồng bộ +
  M2 spot-check + đọc trạng thái khi tắt màu, §4 tĩnh 3D+2D+không đụng,
  §5 chunk 2 mức + GOAL/roadmap + khóa chunk + dọn số cũ).
- Hồi quy: V53 (§1–§3, bỏ §4+§5 — §5 khóa chunk doc V53 lịch sử, xem §4)
  + V54 (§1–§3+§5, bỏ §4) + 7 script khóa chunk (V44/V45/V46/V49/V50/V51/V52)
  + battery các script chịu ảnh hưởng (xem §4).
- M2 spot-check ≥ 8/10; hồi quy M7 (chấm con trỏ lm9 r=9 vẫn đọc được).
  M7 tay thật vẫn "chưa đo".
- Chunk: trần cứng < 1.048.576 B; ngưỡng cảnh báo ≤ 1.030.000 B.
  Ước thiết kế +1,5–3 KB.

## §3. Triển khai

### 3.1 Hằng số + hàm thuần (`src/hand-tracking/handMath.ts`, sau `HAND_AVATAR_SCALE_M`)

- `HAND_JOINT_RADIUS_M = 0.009` (9 mm), `HAND_JOINT_RING_RADIUS_M = 0.012`,
  `HAND_JOINT_RING_TUBE_M = 0.0015`, `HAND_JOINT_GAP_M = 0.002`,
  `HAND_SEG_MIN_LEN_M = 0.004`.
- `handAvatarSegmentLen(jointDistM)`: `max(4 mm, len − 2×(9+2) mm)` — rút
  ngắn 2×(bán kính khớp + khe hở) để khe hở nhìn thấy được ở cả 2 đầu, giữ
  tâm; kẹp tối thiểu để đoạn ngắn nhất không biến mất.
- **Chốt số khớp 9 mm (không phải trần 12 mm):** 9 mm là lớn nhất mà khe hở
  vẫn > 0 ở đoạn ngắn nhất (đốt xa ngón út ~28,5 mm, fixture §2) khi tay nhỏ
  ×0,8 với khe hở 2 mm (khe hở còn 0,38 mm ở đoạn giới hạn). Với 10 mm thì
  khe hở ở tay nhỏ ×0,8 âm (−0,6 mm — thanh chìm vào cầu khớp). Nếu phiếu D
  cho thấy tay học sinh lớn hơn ×0,8 thì vòng sau được nới tới trần 12 mm.
  Khớp 9 mm vẫn to rõ hơn đoạn 6 mm (tỉ lệ 1,5×).

### 3.2 Tay 3D (`src/three-runtime/LabViewport3D.tsx`)

- `poseHandAvatarSegment`: `seg.scale.set(1, handAvatarSegmentLen(len), 1)`
  (trước: `len`) — 1 dòng; `poseHandAvatar` không đổi.
- `HandAvatarParts` thêm `rings: THREE.Mesh[]`; `handAvatarRef` thêm `rings`.
- `createHandAvatarParts(material, jointGeo, segGeo, ringGeo)`: 21 vòng torus
  là con của khớp (`joint.add(ring)`, mặt phẳng XY — nhìn thẳng từ góc mặc
  định; xem §6 mục 2 về góc nhìn nghiêng); `joint.scale.setScalar(
  HAND_AVATAR_SCALE_M)` để cỡ khớp tỉ lệ với cỡ tay; vòng dùng chung material
  của tay → đổi màu đồng bộ theo trạng thái (không màu cố định).
- Chỗ tạo avatar: `handJointGeo = SphereGeometry(0.009/0.9, 16, 12)`,
  `handSegGeo = CylinderGeometry(0.006, 0.006, 1, 12)`,
  `handRingGeo = TorusGeometry(0.012/0.9, 0.0015/0.9, 8, 24)`; cả 2 tay
  dùng chung 3 geometry. `CapsuleGeometry` không còn trong file.
- Màu: vẫn 1 material/tay,
  `handAvatar.material.color.setHex(handAvatarColorHex(hc.grabbing, hc.pinching))`
  — khớp + đoạn + vòng đổi màu đồng bộ.

### 3.3 Overlay 2D (`src/components/hand-tracking/HandCameraPanel.tsx`, `drawHand`)

- Đoạn nối rút ngắn 3 px ở cả 2 đầu (`SEG_GAP_PX = 3`, đầu phẳng, không nối
  khít); chấm khớp r=6 (trước r=4) + vòng viền r=8 cùng màu đoạn
  (xanh lá `#48D6A0` / cam `#F59E0B` lúc tay neo).
- Chấm con trỏ lm9 (r=9) vẽ SAU vòng khớp nên vẫn đọc được (M7).

### 3.4 Chunk + dọn số cũ (trong cùng vòng)

- Chunk chính **1.015.417 B** (trước 1.015.290 B): **+127 B** — dưới xa ước
  +1,5–3 KB (code mới gọn; hình học dùng chung, không tạo riêng từng khớp).
  Dư tới ngưỡng cảnh báo 1.030.000 B: 14.583 B; tới trần cứng 1.048.576 B:
  33.159 B. Chunk LabViewport3D (tách riêng): 406.810 B — baseline V54
  không ghi nên delta của chunk này chưa biết (ghi để vòng sau đối chiếu).
- Bump khóa chunk: **15 chỗ, 7 script** — `1.015.290` → `1.015.417` trong
  V44 (2), V45 (3), V46 (2), V49/V50/V51/V52 (2 mỗi script: dòng code +
  dòng thông báo). Giá trị stale cũ (`1.009.416`, `1.010.349`, `1.013.993`)
  giữ nguyên theo tiền lệ (mỗi script khóa stale của vòng trước nó).
- GOAL.md dòng 13: thêm `+ V55` vào cả 2 danh sách vòng + chunk 1.015.417 B.
  Roadmap dòng 3: thêm `+ V55` + mô tả V55 + chunk 1.015.417 B. Dòng 4
  (ngoặc khóa V44 kiểm tra) KHÔNG đụng.
- Dọn số cũ đợt đổi số lần 2: danh sách "Việc còn lại" trong doc V51/V52/
  V53/V54 nay ghi cụm tay V55–V58 + WF-11 V59–V61 + ... + vòng doc V72
  (theo Phiên 16 §1.2); doc V49 "doc V68" → "doc V72"; doc V50 "V68 vòng
  doc" → "V72 vòng doc"; file thẩm định WF-11 đổi tên
  `WF11_VALIDATION_V55.md` → `WF11_VALIDATION_V59.md` + nội dung V55–V57 →
  V59–V61. Doc V37 §1 + ma trận không có tham chiếu số cũ (grep = 0).
  Biên bản các phiên cũ trong `hoi-dong/` KHÔNG viết lại.
- Lưu ý: doc V53 :138 "(hoặc V54/V55 chạm panel)" giữ nguyên — V55 (tay
  robot) đúng là chạm panel (overlay 2D) nên tham chiếu vẫn đúng.

## §4. Hồi quy (pass A — kết quả thật; parent pass B xác nhận độc lập)

- Script V55 mới: **75/0** — log `hidden_files/v55-passA.log`.
- V53: `V53_SKIP_S4=1 V53_SKIP_S5=1` → **§1–§3: 127/0** (logic con trỏ;
  §4 là chuỗi temp với khóa cũ, §5 khóa chunk doc V53 lịch sử 1.015.290 B
  nên không xanh được sau build mới — parent pass B xử lý bằng cơ chế temp
  như chuỗi v53e/v54d, không phải hồi quy do V55). Log
  `hidden_files/v55-reg-v53.log`.
- V54: `V54_SKIP_S4=1` → **§1–§3+§5: 64/0** (§5 của V54 chỉ kiểm chunk
  động < 1.048.576 B nên xanh với chunk mới; §4 chứng minh bằng sóng riêng).
  Log `hidden_files/v55-reg-v54.log`.
- 7 script khóa chunk sau khi bump: V44 **66/0**, V45 **81/0**, V46 **96/0**
  (chạy trực tiếp); V49 **85/0** + V50 **95/0** (bản TEMP bỏ §4 — §4 của
  V49/V50 là chuỗi sub-run V47/V48, mỗi script > 60 phút, không có cờ
  SKIP_S4; số 85/95 là §1–§3+§5, khớp kỳ vọng chuỗi v53e); V51 **98/0** +
  V52 **83/0** (cờ `V51_SKIP_S4=1` / `V52_SKIP_S4=1`, khớp kỳ vọng sóng
  v54d). Log `hidden_files/v55-reg-chunk-locks.log` (V44–V46) +
  `v55-reg-v51v52.log` + `v55-reg-v49v50-temp.log` (bản TEMP đã xóa sau chạy).
  **Lưu ý:** chuỗi 7 script trực tiếp ban đầu bị restart giết ở phút 89
  trong lúc V49 chạy §4 (sub-run V47) — khôi phục bằng cách chỉ chạy lại
  các script chưa xong (V49/V50 bằng TEMP, V51/V52 bằng SKIP_S4), không
  chạy lại V44–V46 đã xanh.
- Battery V55 `--only` (vong44,vong45,vong46,vong55, checkpoint runner):
  **4/4 PASS, HOÀN TẤT** — state `hidden_files/battery-V55-state.txt`.
  Battery đầy đủ 85 script là việc của parent pass B (tiền lệ V53/V54 dùng
  chuỗi §4 thay cho battery mới); V53 không có trong battery --only (cần cờ
  SKIP + cơ chế temp — parent pass B).
- M2 spot-check + hồi quy M7: trong script V55 §3/§4 (xem §5).

## §5. Số liệu (pass A — kết quả thật; §7 do parent pass B điền)

- Script V55: **75/0** (5 nhóm: §1 11, §2 10, §3 7, §4 29, §5 18).
- tsc 0, build 0 (build 2026-12-02, `dist/assets/index-BzJ7_x4t.js`).
- Chunk chính 1.015.417 B (+127 B so với 1.015.290 B).
- M2 spot-check: **10/10** (đích ≥ 8/10). M7: hồi quy qua script V55 §4 +
  V53 §1–§3 (127/0) — chấm lm9 r=9 vẽ sau vòng khớp, vẫn đọc được.
- Fixture: đoạn ngắn nhất 28,5 mm → thanh 6,5 mm, khe hở 2,00 mm; tay nhỏ
  ×0,8: đoạn 22,8 mm → thanh 4,0 mm, khe hở 0,38 mm; khe đầu ngón mở→chụm
  109,9 → 18,0 mm (chênh 91,9 mm ≥ 25 mm — đọc được khi tắt màu).

## §6. Ghi chú

1. **3 geometry dùng chung (không phải "1–2" như thiết kế §3.1 ghi):**
   thiết kế đếm khớp + đoạn (2) trước khi chốt vòng là torus riêng. Vòng
   không thể tái dùng geometry cầu/trụ — bắt buộc 1 geometry torus riêng.
   Ràng buộc thật là "dùng chung, không tạo riêng từng khớp" + ngân sách
   chunk — cả 2 đều đạt (chunk +127 B). Ghi rõ để vòng sau không đi tìm
   cách gộp torus vào 2 geometry kia.
2. **Vòng phát sáng ở mặt phẳng XY (nhìn thẳng từ góc mặc định):** khi user
   xoay khung nhìn sang bên, vòng thành elip/mỏng dần (nhìn nghiêng). Đây
   là marker khớp, không phải vòng con trỏ — chấp nhận được ở V55. Nếu
   test tay thật thấy vòng khó đọc khi xoay khung nhìn thì V57 (xoay vật)
   hoặc vòng sau xem xét billboard (xoay vòng theo camera mỗi khung).
3. **"Đọc trạng thái khi tắt màu" (UD-16-G-1):** harness chứng minh chụm
   đọc được bằng hình dạng (khe đầu ngón cái–trỏ thu hẹp ≥ 25 mm). Phân
   biệt cầm vs chụm-trượt KHÔNG đọc được bằng hình dạng tay (tư thế tay
   giống nhau) — đọc bằng vật đang gắn trên tay (có vật = đang cầm). Ghi
   rõ, không giấu: kiểm tra này chứng minh kênh hình dạng cho chụm, không
   chứng minh phân biệt cầm/chụm-trượt bằng tay không.
4. **Khe hở ở tay nhỏ ×0,8:** đoạn giới hạn là đốt xa ngón út (khe hở còn
   0,38 mm). Fixture tay nhỏ ×0,8 là trường hợp ứng suất (tay lớp 6 nhỏ hơn
   tay người lớn ~15–20% + ngồi xa hơn); tay thật của user lớn hơn nên khe
   hở thực tế rộng hơn. Phiếu D sẽ cho cỡ tay thật để hiệu chỉnh ở V56.
5. **Vòng 3D là marker khớp, không phải vòng con trỏ** (TQ-16-G-2): không
   vi phạm Q4/§6.10 (cấm vòng con trỏ 3D). Vòng dùng màu trạng thái, không
   màu cố định — nếu vòng có màu riêng thì trạng thái tay bị đọc sai.

## §7. Kết quả kiểm định (parent pass B — ĐÃ ĐIỀN, 2026-12-02 ~12:05)

**KẾT LUẬN: V55 CHỐT — pass A + pass B đều xanh, không có FAIL.**

### Pass B độc lập (parent chạy lại, không dùng kết quả pass A)

| Hạng mục | Kết quả pass B | Log |
|---|---|---|
| Script V55 mới | **75 PASSED / 0 FAILED, EXIT=0** (khớp pass A 75/0; §1 11, §2 10, §3 7, §4 29, §5 18 theo log pass A) | `hidden_files/v55-passB.log` |
| tsc | **0 lỗi** (chạy lại độc lập) | — |
| build | **0 lỗi**, chunk byte-identical `dist/assets/index-BzJ7_x4t.js` = **1.015.417 B** (cùng hash với build pass A — code không đổi sau pass A) | — |
| V53 (§1–§3, `V53_SKIP_S4=1 V53_SKIP_S5=1`) | **127/0** (khớp pass A) | `hidden_files/v55-passB-v53.log` |
| V54 (§1–§3+§5, `V54_SKIP_S4=1`) | **64/0** (khớp pass A) | `hidden_files/v55-passB-v54.log` |
| V44 | **66/0** | `/tmp/passB-verify-vong44-phm.log` |
| V45 | **81/0** | `/tmp/passB-verify-vong45-rotate-toast.log` |
| V46 | **96/0** | `/tmp/passB-verify-vong46-tay-t1.log` |
| V51 (`V51_SKIP_S4=1`) | **98/0** | `/tmp/passB-v51.log` |
| V52 (`V52_SKIP_S4=1`) | **83/0** | `/tmp/passB-v52.log` |
| M2 spot-check | **10/10** (đích ≥ 8/10 — check trong script V55 §3, log pass B xác nhận) | `v55-passB.log` |
| M7 hồi quy | Chấm con trỏ lm9 r=9 vẫn đọc được (script V55 §4 + V53 §1–§3 127/0). M7 tay thật vẫn **"chưa đo"** | — |

### Chấp nhận từ pass A (không chạy lại độc lập — ghi rõ lý do)

- **V49 TEMP 85/0 + V50 TEMP 95/0** (§1–§3+§5): pass A chạy bản TEMP (bỏ §4 — §4 của V49/V50 là chuỗi sub-run V47/V48, mỗi script > 60 phút). V55 visual-only, không đụng logic của V49/V50; lần bump khóa chunk trong 2 script này chỉ đổi chuỗi `1.015.290` → `1.015.417` (2 chỗ mỗi script). Chấp nhận số pass A; log `hidden_files/v55-reg-v49v50-temp.log`.
- **Battery đầy đủ 85 script KHÔNG chạy lại:** V53 §5 khóa chunk lịch sử trong doc V53 (1.015.290 B) — chạy battery thẳng sẽ ghi FAIL giả cho V53, không phải hồi quy do V55. Tiền lệ chốt V53/V54 cũng dùng chuỗi §4 thay cho battery mới. Battery V55 `--only` (vong44,vong45,vong46,vong55) đứng ở **4/4 PASS** (`hidden_files/battery-V55-state.txt`).

### Chunk (kết quả thật)

- Chunk chính **1.015.417 B** (+127 B so với 1.015.290 B — dưới xa ước thiết kế +1,5–3 KB).
- Dưới ngưỡng cảnh báo 1.030.000 B (dư 14.583 B) và dưới trần cứng 1.048.576 B (dư 33.159 B).
- Code mới đã xác nhận có trong bundle (pass A: literal `.022`/`.004`/`0.01` trong chunk LabViewport3D; chunk LabViewport3D tách riêng 406.810 B).

### Ghi chú chốt

- Lệch khỏi thiết kế (đã ghi §6): 3 geometry dùng chung (không phải "1–2"); vòng 3D ở mặt phẳng XY (xoay khung nhìn sang bên thì vòng thành elip — chấp nhận ở V55, xem xét billboard ở V57/vòng sau nếu test tay thật thấy khó đọc); "đọc trạng thái khi tắt màu" chứng minh được chụm bằng hình dạng, không phân biệt được cầm vs chụm-trượt bằng tay không (đọc bằng vật đang gắn trên tay).
- Phiếu test D buổi sáng **vẫn chưa có** — V55 không phụ thuộc phiếu D; phiếu D phải có trước V56.
- **Vòng tiếp theo: V56 chiều sâu** (theo Phiên 16 §1.2). Đẩy V6–V55 lên GitHub theo chỉ đạo user 10:15/10:17 (phiên bản mới + zip thay đổi + file .bat 1 nhấn — xem MEMORY.md).
