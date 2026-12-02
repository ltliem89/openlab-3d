# PHIÊN 16 — BÁO CÁO AI KỸ THUẬT (03-ky-thuat.md)

- Ngày: 2026-12-02.
- Trạng thái hệ thống lúc đánh giá: V53 (con trỏ tay→DOM) + V54 (UX dây nối) đã chốt kiểm định 2026-12-01 ~16:20, local only, chưa đẩy lên GitHub. tsc 0, build 0, chunk chính **1.015.290 B** (`dist/assets/index-B507Of8L.js`, đo lại bằng SIZE lúc đánh giá — khớp), trần cứng 1.048.576 B, báo động 1.030.000 B (còn dư **14.710 B** tới báo động, **33.286 B** tới trần). Không có script nào fail cứng ở 1.030.000 B (grep `1030000` trong `scripts/` không có kết quả — báo động chỉ là mức cảnh báo trong doc); check cứng là chunk < 1.048.576 B.
- Quyết định user đã chốt (chat chính, 2026-12-02 ~08:32, sau test tay thật bản V54 — KHÔNG bàn lại): (1) tay ảo đổi sang **tay robot khớp rõ** (phương án 1): cầu khớp to hơn + vòng phát sáng, đoạn ngón là thanh cứng riêng, khe hở nhỏ ở khớp; giữ mã màu cũ. (2) 3 điểm phản hồi đều thuộc điều khiển di chuyển: ra/vào (chiều sâu) khó; chưa xoay vật bằng tay được; đặt vật lên cân khó. (3) Thứ tự: hình dạng tay robot trước, rồi sửa điều khiển di chuyển (chiều sâu, xoay vật, đặt chính xác lên cân). (4) Thiết kế trước rồi mới code; hội đồng quyết số vòng/phạm vi.
- **Chưa có phiếu test D buổi sáng** (bảng D) — user chưa gửi. Mọi chỗ cần số đo tay thật trong báo cáo này đều ghi "chưa đo" / "chưa có phiếu test D", không bịa số.
- Phạm vi báo cáo này: code, kiến trúc, hiệu năng. Không phán xét nội dung khoa học/sư phạm. Không đề xuất tính năng mới khi còn lỗi cũ chưa sửa.

## §1. Tay ảo hiện tại được vẽ ở đâu — 2 renderer riêng biệt

Hệ thống có **hai** hình vẽ tay, không phải một. Đây là điểm đầu tiên vòng thiết kế phải chốt phạm vi.

### 1.1 Overlay 2D trên khung camera (khung xương chẩn đoán)

`src/components/hand-tracking/HandCameraPanel.tsx`, hàm `draw` (:495–:557), qua `drawThrottled` (:564–:575):

- Vẽ trên canvas 2D phủ lên video camera: nối landmark theo `HAND_LANDMARK_CONNECTIONS` (21 cặp, `src/hand-tracking/handMath.ts`:289–:295), nét 2 px xanh lá `#48D6A0` (tay neo: 3 px cam `#F59E0B`), chấm landmark r=4 vàng `#F5C542`, chấm landmark 9 r=9 (tay dẫn xanh dương `#38BDF8`, tay neo cam).
- Gọi từ 3 chỗ (`:908` mất tay, `:1076` nhánh con trỏ, `:1552` khung + neo) — V28 đã khóa đúng 3 chỗ gọi `drawThrottled` (sửa 2→3 ở V53).
- Đây là **khung xương chẩn đoán** cho người dùng thấy camera nhận tay tới đâu — không phải "tay ảo" trong thế giới mô phỏng.

### 1.2 Tay ảo 3D trong thế giới mô phỏng (đối tượng của quyết định robot)

`src/three-runtime/LabViewport3D.tsx`:

- Tạo tay (`:4436–:4495`): 1 material chung/tay (`MeshBasicMaterial`, `transparent: true`, `depthWrite: false`, mờ dần khi mất tay), hình học dùng chung 2 tay: `SphereGeometry(0.008, 12, 8)` cho khớp, `CapsuleGeometry(0.006, 1, 4, 8)` cho đoạn ngón. Tay thứ hai (`:4486–:4495`) dùng chung helper, không có bóng đáp riêng.
- `createHandAvatarParts` (`:1092–:1122`): 21 mesh khớp + 21 mesh đoạn (theo `HAND_LANDMARK_CONNECTIONS.length` = 21), tất cả chung 1 material.
- `poseHandAvatar` (`:1124–:1158`): vị trí khớp = landmark × `HAND_AVATAR_SCALE_M` = 0,9 (`handMath.ts`:304), damp λ=20; đoạn nối 2 khớp qua `poseHandAvatarSegment` (`:1063–:1075`, capsule dài 1 đơn vị scale theo độ dài, tâm tại trung điểm — **nối khít, không có khe hở**).
- Cập nhật mỗi khung (`:6396–:6470`): màu qua `handAvatarColorHex(grabbing, pinching)` (`handMath.ts`:532–:536): đang cầm → `0xf59e0b` (cam đặc amber-500), chụm trượt → `0xfcd34d` (cam nhạt amber-300), còn lại → `0x38bdf8` (xanh dương). Opacity damp, ẩn khi < 0,01.
- Bóng đáp (ghost disc + line, `:4448–:4474`): đĩa mờ + kẻ dọc từ vật đang cầm xuống bàn, **chỉ hiện khi đang cầm và cao > 5 cm**; đĩa luôn vẽ ở mặt bàn (`BENCH_SURFACE_Y + 0.003`), không nâng theo mặt dock (xem KT-16-M-3).

**Kết luận §1:** quyết định "tay robot khớp rõ" chạm chủ yếu vào **tay ảo 3D** (`LabViewport3D.tsx` :1063–:1165, :4436–:4495, :6396–:6470). Overlay 2D là renderer khác, giữ nguyên trừ khi vòng thiết kế quyết ngược lại (xem KT-16-M-5).

## §2. Đổi sang tay robot khớp rõ — chạm những gì, tốn bao nhiêu chunk

| Thành phần robot (theo quyết định user) | Chạm code | Ước tính |
|---|---|---|
| Cầu khớp to hơn | `SphereGeometry(0.008, …)` tại `LabViewport3D.tsx`:4443 — đổi 1 hằng số; nếu khớp ngón to hơn khớp cổ tay thì cần scale riêng từng khớp trong `poseHandAvatar` (thêm bảng tỉ lệ 21 khớp) | ~5–15 dòng |
| Vòng phát sáng quanh khớp | Mới: `TorusGeometry` dùng chung + 21 mesh vòng/tay × 2 tay = 42 mesh, thêm mảng `rings` vào `HandAvatarParts` (`:1079–:1090`) + tạo trong `createHandAvatarParts` + đặt tư thế mỗi khung trong `poseHandAvatar` (hướng vòng vuông góc đoạn ngón). Cần material thứ 2/tay (vòng sáng hơn — `MeshBasicMaterial` màu sáng/opacity riêng; nếu muốn "phát sáng" thật thì additive blending) | ~30–60 dòng |
| Đoạn ngón là thanh cứng riêng | Đổi `CapsuleGeometry(0.006, 1, 4, 8)` (`:4444`) sang `CylinderGeometry` (đầu phẳng, trông cơ khí) — 1 dòng hình học | ~1–5 dòng |
| Khe hở nhỏ ở khớp | `poseHandAvatarSegment` (`:1063–:1075`): rút ngắn mỗi đoạn 2×khe hở (giữ tâm), thay vì nối khít khớp–khớp | ~5 dòng |
| Giữ mã màu | Không đổi `handAvatarColorHex` (`handMath.ts`:532–:536) | 0 dòng |

- **Ước tính tăng chunk: ~1,5–3 KB** (minified, ~50–90 dòng mới). An toàn so với dư 14.710 B tới báo động — vòng tay robot **một mình không vượt trần**.
- **Hiệu năng:** +42 mesh tổng (21 vòng/tay × 2 tay), `MeshBasicMaterial` không tính sáng — thêm ~42 draw call/khung khi cả 2 tay hiện. Nhẹ so với scene hiện tại; bậc degrade GĐ4 vẫn còn. Không cần đo lại FPS riêng, nhưng vòng phải chạy lại script V28 (khóa `drawThrottled` — không đổi) và battery để chắc không rớt khung hình trên máy yếu.
- **Rủi ro kiến trúc:** thấp — thay đổi thuần trực quan, không chạm map Z, không chạm máy ý định, không chạm guard/solver. Đây là lý do kỹ thuật để tách vòng tay robot ra riêng (xem §6).

## §3. Chiều sâu ra/vào khó — 3 nguyên nhân gốc trong code

Phản hồi tay thật: ra/vào khó, sau V49 (đã lật dấu theo D0(b)) vẫn chưa mượt. Code cho 3 nguyên nhân độc lập, cả 3 đều còn nguyên:

### 3.1 Lọc Z nặng nhất hệ thống — trễ cảm nhận được

- `HandCameraPanel.tsx`:218: `filterZ: new OneEuroFilter(0.5, 0.5, 1.0, 3)` — minCutoff **0,5 Hz**, β 0,5, trần 3 Hz. X/H là `(1.0, 1.0, 1.0, 4)` (`:216–:217`). Z là trục lọc nặng nhất vì "nhiễu nhất" (`:197–:199`).
- Hệ quả: τ ≈ 1/(2π·0,5) ≈ 0,32 s ở chuyển động chậm — tay đã ra/vào mà tay ảo còn ì lại ~1/3 giây. V48 đã biết cơ chế kẹp-trước-lọc làm tốc độ hiệu dụng chỉ còn alpha × kẹp (KT-15-S-2) — cùng họ vấn đề: Z vừa bị kẹp, vừa bị lọc nặng, vừa là trục nhiễu nhất.
- **Hiện tại:** lọc Z 0,5 Hz giữ nguyên từ GĐ2, không vòng nào sau V48 dám đổi (V52 bác cả 2 ứng viên lọc — xem §3.2).

### 3.2 Nhiễu giữa đoạn map 2 điểm vượt M6-a, cả 2 ứng viên lọc đã bác

- `depthFromHandSizeTwoPoint` (`handMath.ts`:411–:430): tuyến tính theo ln(s) giữa 2 mốc, **KHÔNG có vùng chết** (quyết định có chủ ý sau đo ở V49 — vùng chết biến chuyển động chậm thành cầu thang, mỗi bậc ≈ 0,07 m).
- **Đo thật (harness, đã có số):** jitter 5% → σ Z đã lọc **10–14 mm** (vượt M6-a 10 mm); jitter 10% → 24–30 mm; ở mốc gần chỉ ~1 mm. Ghi trong doc V49 §1 + doc V52 §1.
- **V52 đo lại, bác cả 2 ứng viên** (doc V52 §1): 5% → σ 10,25/13,65/11,10/11,16/12,64 mm (max 13,65); ứng viên lọc mạnh hơn chỉ giảm σ ~10% mà tốn thêm ~6 mm lag → BÁC; ứng viên đổi K_eff → BÁC. **Vòng chiều sâu sau KHÔNG được thử lại 2 ứng viên đã bác** — phải chọn hướng thứ ba (xem §6.2).
- Map 1 điểm (`depthFromHandSize`, `handMath.ts`:373–:381): log, `HAND_DEPTH_LOG_K = 0,63`, vùng chết |ln(s/sRef)| < 0,05, kẹp Z ±0,4875 m.

### 3.3 Hiệu chuẩn 2 điểm chỉ sống trong phiên — không lưu lại

- `depthCal: null as DepthCalibrationTwoPoint | null` (`HandCameraPanel.tsx`:385) là state trong component — **không có `localStorage`/`sessionStorage` nào** trong `HandCameraPanel.tsx` hay `handMath.ts` (grep không có kết quả). Hiệu chuẩn 2 điểm (nút bấm ở `:1877`, `calibrateDepthReference` ở `:617–:640`) phải làm lại **mỗi phiên**.
- Chưa hiệu chuẩn thì dùng map 1 điểm với sRef mặc định `DEFAULT_HAND_SIZE_REF_RATIO = 0,19 × videoWidth` (`handMath.ts`:297–:298) — một hằng số chung cho mọi người, mọi laptop, mọi khoảng cách ngồi. Nếu sRef mặc định lệch khỏi tay/người dùng thật thì toàn bộ dải Z bị nén hoặc lệch — tay phải đưa rất xa mới đi hết bàn, hoặc chạm kệ quá sớm.
- **Chưa có phiếu test D nên không biết buổi sáng user có bấm hiệu chuẩn 2 điểm không** — đây là câu hỏi đầu tiên vòng chiều sâu phải trả lời bằng số đo (phiếu D), không đoán.

## §4. Xoay vật bằng tay chưa được — cổng vào quá nhiều lớp

Code xoay vật đã có từ V51 (`TwoHandRotateTracker`, `handMath.ts`:2228–:2330) nhưng tay thật chưa xoay được. Các lớp cổng xếp chồng:

1. **Cả 2 tay cùng chụm** (`HandCameraPanel.tsx`:1188–:1190): `bothPinching = isGrabPinch(lmA) && isGrabPinch(lmB)` — mỗi tay phải thỏa P1 (tỉ lệ chụm < 0,30 + ≥ 1 trong 3 ngón giữa/áp út/út xòe + không phải nắm đấm). Chỉ một tay flicker tỉ lệ > 0,30 là rớt khỏi `rotating`.
2. **Giữ đủ 100 ms** (`HAND_ROTATE_CONFIRM_MS`, `handMath.ts`:2060) mới vào `rotating`; chưa đủ 100 ms mà 1 tay mở/mất → về `idle` ngay, không grace.
3. **Đích trong 0,20 m** (`decideRotateTarget`, `handMath.ts`:2127–:2162): vật đang cầm phải có `attachmentSlot === 'bench'` và không gắn vật khác (V41/V45); **cả 2 điểm chụm** phải trong 0,20 m (khoảng cách có trọng số, cao ×0,5) quanh tâm vật. Không cầm thì lấy trung điểm 2 chụm, cũng trong 0,20 m quanh vật trên bàn. Tay thật giữ 2 điểm chụm cùng lúc trong hình cầu 20 cm quanh tâm vật — trong khi tay còn phải vặn — là thao tác khó.
4. **Khóa chéo:** twist chỉ chạy khi viewport đang `idle` (`HandCameraPanel.tsx`:1190, G5.3) và `st.twoHandsOn`.
5. **Vùng chết + kẹp:** Δψ < 1°/khung tích vào `psiDebtDeg` (V51 — đã sửa vụ vặn chậm mất 100%); phát kẹp **±5°/khung**, phần vượt kẹp vứt, không dồn (`handMath.ts`:2053–:2058, :2284–:2300).
6. **Dấu chiều CHƯA XÁC MINH bằng tay thật:** `HAND_ROTATE_SIGN = -1` (`handMath.ts`:2066) — ghi rõ "CHỈ đổi khi kiểm tay thật chứng minh ngược lại". Nếu dấu ngược, vật xoay ngược hướng tay — người dùng cảm nhận là "xoay không được" (đúng hướng mới là xoay được). **Vòng xoay vật phải xác minh dấu TRƯỚC khi tune cổng** (tiêu chí M5g đã có cho việc này).

## §5. Đặt vật lên cân khó — dock có sẵn, thiếu tín hiệu nhìn thấy

### 5.1 Cơ chế dock lên cân ĐÃ có, dung sai rộng

- Redock verdict tay (`src/hand-tracking/handRedockCheck.ts`:128): đĩa cân **< 0,165 m từ tâm đĩa** (`HAND_REDOCK_PAN_RADIUS_M = 0.165`, `:105`), tái dùng đúng số dock chuột (`evaluateLabDockingTarget` — bình < 0,105 m, đĩa cân < 0,165 m, móc < 0,105 m). Đĩa cân Ø130 mm (bán kính 0,065 m) — dung sai 0,165 m rộng gấp ~2,5 lần bán kính đĩa. Tâm đĩa lệch khỏi tâm cân 0,02 m theo yaw (`HAND_REDOCK_PAN_OFFSET_M`).
- Đường đi: buông vật → App hỏi verdict (`queryDropVerdicts`, `App.tsx`:2608–:2640) → viewport trả verdict đồng bộ `openlab:hand-redock-check` → `openlab:hand-redock-verdict` (`LabViewport3D.tsx`:10217–:10279) → `stepHandDrop` dock theo verdict (`handSession.ts`:491–:502, :596, :1274), cao độ dock = mặt đĩa (0,068 m, `App.tsx`:3113–:3120).
- **Kết luận 5.1:** dung sai XZ 0,165 m không phải nguyên nhân chính — tay lệch vài cm vẫn dock được. Vòng đặt cân KHÔNG cần nới bán kính dock.

### 5.2 Nguyên nhân khả dĩ (theo code, chưa có phiếu test D để xếp hạng)

- **(a) Không có tín hiệu dock cho tay:** vòng snap xanh lá (`snapTargetRing`, `LabViewport3D.tsx`:4497–:4513) chỉ bật trong đường kéo **chuột** (`:8457–:8463`, `:7383` tắt). Đường tay không có vòng/hint nào báo "đang ở trên dock hợp lệ" — người dùng buông mù, chỉ biết kết quả sau khi buông. Đây là thiếu sót trực quan lớn nhất của việc đặt lên cân.
- **(b) Nhắm bằng bóng đáp sai mặt phẳng:** bóng đáp (ghost disc) chỉ hiện khi đang cầm và cao > 5 cm, và luôn vẽ ở **mặt bàn** (`BENCH_SURFACE_Y + 0.003`, `:6462`), không nâng lên mặt đĩa (0,068–0,069 m). Khi vật ở trên đĩa, đĩa bóng vẫn nằm dưới mặt bàn — gây lệch cảm giác cao độ lúc nhắm.
- **(c) Trục Z là trục yếu (kế thừa §3):** đặt lên cân đòi Z chính xác (cân ở một vị trí Z cố định trên bàn); Z nhiễu σ 10–14 mm + lọc 0,5 Hz + hiệu chuẩn theo phiên (§3.1–§3.3) làm tay khó giữ đúng Z của đĩa. **Vòng đặt cân phụ thuộc vòng chiều sâu** — làm đặt cân trước khi sửa chiều sâu thì đo lại sau vẫn lệch.
- **(d) Điểm buông lấy cuối cửa sổ 100 ms (V52):** tay có thể trôi trong cửa sổ xác nhận buông; trôi vài cm thì vẫn trong dung sai 0,165 m — không phải nguyên nhân chính, chỉ là nhiễu nền.

## §6. Đề xuất tách/gộp vòng (kỹ thuật)

Theo tiền lệ Phiên 15 §1.1 (TÁCH khi tiêu chí nghiệm thu khác nhau — một phần fail giữ cả vòng lại):

| Vòng đề xuất | Phạm vi (kỹ thuật) | Nghiệm thu |
|---|---|---|
| **V55 — Tay robot khớp rõ** | Chỉ trực quan 3D (§2): khớp to + vòng sáng + thanh cứng + khe hở; không chạm map Z, máy ý định, guard/solver. Chốt phạm vi overlay 2D (khuyến nghị: giữ nguyên — xem KT-16-M-5). | Nhìn bằng mắt + battery xanh + chunk (bump khóa V44/V45/V46) |
| **V56 — Chiều sâu ra/vào** | Lưu hiệu chuẩn 2 điểm qua phiên (KT-16-S-2) + giảm trễ Z (KT-16-S-1) + hướng thứ ba cho nhiễu giữa đoạn (KT-16-M-2, không thử lại 2 ứng viên đã bác). Cần phiếu test D trước khi chốt hằng số. | M1-Z + M6 (đo bằng tay thật sau vòng) |
| **V57 — Xoay vật bằng tay** | Xác minh dấu `HAND_ROTATE_SIGN` trước (KT-16-G-1), rồi tune cổng vào (KT-16-S-3); kiểm tra xung đột máy ý định tay B lúc twist (KT-16-G-2). | M5g (dấu) + tỉ lệ xoay thành công tay thật |
| **V58 — Đặt chính xác lên cân** | Tín hiệu dock cho tay (vòng snap + hint lúc cầm vật trên dock, KT-16-S-4) + bóng đáp đúng mặt dock (KT-16-M-3); KHÔNG nới bán kính dock (đã đủ rộng). Làm SAU V56 vì phụ thuộc Z. | Tỉ lệ đặt lên cân thành công tay thật (đo sau vòng) |

- **WF-11 (V55–V57 theo Phiên 15) bị dời** bởi quyết định mới của user — việc đánh lại số do Điều hành quyết (không phải Kỹ thuật); ghi chú: doc thiết kế WF-11 + GOAL.md + `HAND_ROADMAP_IRONMAN.md` đang ghi WF-11 = V55–V57, phải sửa theo số mới khi Điều hành chốt (không tự sửa trong phiên này).
- **Ngân sách chunk cả cụm:** V55 ~1,5–3 KB; V56–V58 mỗi vòng thêm code map/gate/UI — ước tổng cả cụm ~6–12 KB. Dư tới báo động 14.710 B là đủ cho cả cụm nếu giữ mỗi vòng gọn; dư tới trần cứng 33.286 B. Quy tắc: mỗi vòng bump khóa chunk V44/V45/V46 + GOAL/roadmap ngay trong vòng (tiền lệ V53/V54: 18 chỗ, 7 script).

## §7. Phát hiện xếp mức

### NGHIÊM TRỌNG

**KT-16-S-1 — Lọc Z 0,5 Hz làm ra/vào ì ~0,3 s.**
- Vị trí: `src/components/hand-tracking/HandCameraPanel.tsx`:218 (`filterZ: new OneEuroFilter(0.5, 0.5, 1.0, 3)`); `src/hand-tracking/handMath.ts`:118–:160 (OneEuro).
- Hiện tại: Z lọc nặng nhất hệ thống (minCutoff 0,5 Hz, τ ≈ 0,32 s ở chuyển động chậm); cộng kẹp-trước-lọc (V48) nên tốc độ hiệu dụng còn alpha × kẹp.
- Đúng: tay ra/vào đáp ứng trong ~1 khung cảm nhận được (M6), không ì.
- Đề xuất: vòng V56 đo trễ Z đầu-cuối bằng tay thật (phiếu D) rồi chọn: nâng minCutoff Z khi tay đang di chuyển nhanh (β đã có 0,5 — có thể chưa đủ), hoặc tách lọc Z lúc di chuyển/lúc giữ, hoặc giảm kẹp Z. Không đổi mù khi chưa có số đo.

**KT-16-S-2 — Hiệu chuẩn 2 điểm mất sau mỗi phiên.**
- Vị trí: `src/components/hand-tracking/HandCameraPanel.tsx`:385 (`depthCal` trong state component); không có storage nào trong `HandCameraPanel.tsx`/`handMath.ts`.
- Hiện tại: hiệu chuẩn 2 điểm (nút `:1877`) chỉ sống trong phiên; chưa hiệu chuẩn thì map 1 điểm dùng sRef mặc định 0,19 × videoWidth (`handMath.ts`:297–:298) cho mọi người/mọi laptop.
- Đúng: hiệu chuẩn theo người được lưu lại (ít nhất theo phiên trình duyệt), map 2 điểm là mặc định khi đã hiệu chuẩn.
- Đề xuất: vòng V56 lưu hiệu chuẩn (sessionStorage như cờ camera V40, hoặc localStorage có nút xóa) + nhắc hiệu chuẩn khi sRef mặc định lệch xa. Hỏi user (phiếu D) buổi sáng có bấm hiệu chuẩn không trước khi kết luận đây là nguyên nhân chính.

**KT-16-S-3 — Cổng xoay vật xếp chồng 5 lớp, dấu chưa xác minh.**
- Vị trí: `src/components/hand-tracking/HandCameraPanel.tsx`:1188–:1198 (bothPinching + viewport idle + twoHandsOn); `src/hand-tracking/handMath.ts`:2127–:2162 (`decideRotateTarget`, bán kính 0,20 m + slot 'bench'); `:2060–:2066` (xác nhận 100 ms, `HAND_ROTATE_SIGN = -1`); `:2284–:2300` (vùng chết 1° + kẹp ±5°/khung, phần vượt vứt).
- Hiện tại: cả 2 tay cùng chụm P1 + giữ 100 ms + cả 2 điểm chụm trong 0,20 m quanh tâm vật + vật trên bàn + viewport idle; một tay flicker là rớt về idle; dấu −1 chưa kiểm tay thật.
- Đúng: người dùng xoay được vật bằng 2 tay chụm với tỉ lệ thành công đo được (M5g), đúng chiều.
- Đề xuất: vòng V57 xác minh dấu trước (xoay thử 1 hướng, ghi chiều), rồi mới nới cổng theo thứ tự: bán kính đích → thời gian xác nhận → điều kiện chụm; đo lại sau mỗi bước (như V48 tune theo thứ tự).

**KT-16-S-4 — Tay không có tín hiệu dock nào khi đặt lên cân.**
- Vị trí: `src/three-runtime/LabViewport3D.tsx`:4497–:4513 (vòng snap), `:8457–:8463` (chỉ bật ở đường kéo chuột), `:7383` (tắt); đường tay không có chỗ nào bật `snapTargetRingRef`.
- Hiện tại: chuột kéo vật lên dock thì có vòng xanh lá + hint; tay cầm vật lên đĩa cân thì không có gì — buông mù.
- Đúng: lúc cầm vật bằng tay và điểm tay nằm trong vùng dock hợp lệ thì vòng snap/hint hiện như chuột.
- Đề xuất: vòng V58 nối tín hiệu dock cho tay (tái dùng `evaluateLabDockingTarget`/`checkHandRedock` theo điểm tay đã lọc, cập nhật mỗi khung lúc đang cầm); không nới bán kính dock.

### NÊN SỬA

**KT-16-M-1 — Tay robot: khớp/vòng/thanh/khe hở chạm 3 chỗ trong `LabViewport3D.tsx`.**
- Vị trí: `:4443–:4444` (hình học khớp/đoạn), `:1092–:1122` (`createHandAvatarParts`), `:1063–:1075` (`poseHandAvatarSegment`), `:1079–:1090` (`HandAvatarParts`).
- Hiện tại: 21 khớp chung 1 `SphereGeometry(0.008)`, 21 đoạn chung 1 `CapsuleGeometry(0.006)`, chung 1 material/tay, nối khít không khe hở.
- Đúng: khớp to + vòng sáng + thanh cứng riêng + khe hở nhỏ, giữ mã màu (`handMath.ts`:532–:536).
- Đề xuất: vòng V55 làm đúng bảng §2; ước +1,5–3 KB chunk; bump khóa chunk V44/V45/V46 + GOAL/roadmap trong cùng vòng.

**KT-16-M-2 — Nhiễu giữa đoạn 2 điểm vượt M6-a, không thử lại ứng viên đã bác.**
- Vị trí: `src/hand-tracking/handMath.ts`:411–:430 (map 2 điểm, không vùng chết); doc V52 §1 (số đo lại: 5% → σ max 13,65 mm; bác 2 ứng viên).
- Hiện tại: σ 10–14 mm ở giữa đoạn, vượt M6-a 10 mm; 2 ứng viên (lọc mạnh hơn, đổi K_eff) đã bác có số.
- Đúng: σ giữa đoạn ≤ 10 mm (M6-a) mà không thêm lag cảm nhận được.
- Đề xuất: vòng V56 chọn hướng thứ ba — ví dụ: mốc hiệu chuẩn xa hơn để K_eff ≤ ~1,5 (đã nêu trong doc V49 §1), hoặc vùng chết Z tỉ lệ với |dZ/dt|, hoặc lọc riêng cho Z lúc giữ/lúc di chuyển. Đo lại bằng harness trước khi chốt.

**KT-16-M-3 — Bóng đáp vẽ sai mặt phẳng khi vật ở trên dock.**
- Vị trí: `src/three-runtime/LabViewport3D.tsx`:4448–:4474 (tạo đĩa/kẻ), `:6396–:6470` (cập nhật mỗi khung; đĩa ở `BENCH_SURFACE_Y + 0.003`).
- Hiện tại: đĩa bóng luôn ở mặt bàn, kể cả khi vật đang ở trên đĩa cân (mặt đĩa 0,068–0,069 m).
- Đúng: bóng đáp nằm trên mặt dock đang nhắm tới (đĩa cân/lưới/kệ) khi có verdict dock.
- Đề xuất: vòng V58 nâng đĩa bóng theo cao độ dock khi `checkHandRedock` có verdict; giữ nguyên khi không có verdict.

**KT-16-M-4 — Lệch màu "xanh lá" giữa 2 renderer.**
- Vị trí: `src/hand-tracking/handMath.ts`:532–:536 (3D: chưa cầm = xanh dương `0x38bdf8`, không có xanh lá); `src/components/hand-tracking/HandCameraPanel.tsx`:522 (2D: tay thường = xanh lá `#48D6A0`).
- Hiện tại: quyết định user nói "xanh dương/xanh lá lúc chưa cầm" — 3D chỉ có xanh dương, 2D chỉ có xanh lá.
- Đúng: vòng thiết kế ghi rõ màu từng bề mặt, không đổi ngầm.
- Đề xuất: vòng V55 ghi vào doc thiết kế: 3D giữ xanh dương lúc chưa cầm (như hiện tại), 2D giữ xanh lá (như hiện tại) — hoặc thống nhất nếu user muốn; không tự đổi màu trong lúc làm khớp robot.

**KT-16-M-5 — Phạm vi tay robot: 3D hay cả overlay 2D?**
- Vị trí: `src/components/hand-tracking/HandCameraPanel.tsx`:495–:557 (vẽ 2D) vs `src/three-runtime/LabViewport3D.tsx`:1092–:1165 (tay 3D).
- Hiện tại: quyết định user nói "hình dạng tay ảo" — tay ảo là tay 3D trong mô phỏng; overlay 2D là khung xương chẩn đoán camera.
- Đúng: phạm vi ghi rõ trong doc thiết kế vòng V55 trước khi code.
- Đề xuất (kỹ thuật): chỉ làm 3D; overlay 2D giữ nguyên (chấm to hơn sẽ che video, mất tác dụng chẩn đoán). Nếu user muốn cả 2D thì đó là ~10 dòng canvas thêm — rẻ, nhưng phải quyết trước khi code.

### GHI CHÚ

**KT-16-G-1 — `HAND_ROTATE_SIGN = -1` là giá trị khởi đầu, chưa phải sự thật đo được.**
- Vị trí: `src/hand-tracking/handMath.ts`:2066–:2070. Vòng V57 phải có bước xác minh dấu bằng tay thật (M5g) trước mọi tune cổng.

**KT-16-G-2 — Máy ý định tay B có thể tranh với twist.**
- Vị trí: `src/components/hand-tracking/HandCameraPanel.tsx`:1188–:1210 (twist) — tay B chụm trong lúc tay A đang cầm; máy ý định riêng của tay B vẫn chạy và có thể phát 'grab' cho vật gần đó. Chưa đọc tới chỗ chặn — vòng V57 kiểm tra đường đi này (nếu có tranh chấp thì ghi thành phát hiện mức nên sửa, không đoán trước).

**KT-16-G-3 — Twist và xoay khung nhìn dùng chung kênh 2 tay.**
- Vị trí: `HandCameraPanel.tsx`:1180–:1190 (G5.3: twist chỉ khi viewport idle) + `:1210–:1330` (xoay khung nhìn 2 tay đẩy/kéo chiều sâu). Khóa chéo đã đúng; người dùng phải học 2 cử chỉ 2 tay khác nhau — ghi chú sư phạm cho Chuyên môn/Ứng dụng, không phải lỗi code.

**KT-16-G-4 — Khóa chunk phải bump trong vòng đầu tiên đổi chunk.**
- Vị trí: `scripts/verify-vong44-phm.ts` (2 chỗ), `verify-vong45-rotate-toast.ts` (4), `verify-vong46-tay-t1.ts` (4) khóa literal '1.015.290 B'; V49–V52 có freshChunk filter; GOAL.md dòng 13 + `HAND_ROADMAP_IRONMAN.md` dòng 3 ghi chunk. Tiền lệ V53/V54: 18 chỗ, 7 script. Vòng V55 (vòng đầu đổi chunk) phải bump tất cả trong cùng vòng, giữ tổng check.

**KT-16-G-5 — Hàng đợi Phiên 15 (WF-11 = V55–V57) bị dời.**
- Quyết định mới của user đặt cụm tay lên trước WF-11. Điều hành quyết số mới; Kỹ thuật chỉ ghi: doc thiết kế WF-11 (`THIET_KE_WF11_3_VONG.md`), GOAL.md, roadmap đang ghi WF-11 = V55–V57 — phải sửa theo số mới khi Điều hành chốt. V55–V68 chưa tạo task trên space (đã HOÃN, không tạo task) nên không cần sửa space cho WF-11.

## §8. Điều kiện dừng (§3 điều lệ) — chưa đạt

- Còn 4 phát hiện mức nghiêm trọng (KT-16-S-1 → S-4) làm được ở local → **chưa "HOÀN THIỆN (local)"**.
- Việc còn lại cần tay thật/máy thật: xác minh dấu xoay (G-1), đo trễ Z đầu-cuối (S-1), tỉ lệ đặt cân/xoay thành công sau các vòng (S-3/S-4), phiếu test D buổi sáng (chưa có).
- Checkpoint chuẩn vẫn giữ: tsc 0, build 0, toàn bộ script verify xanh, chunk < 1.048.576 B sau mỗi vòng.

## §9. Tóm tắt cho Điều hành

1. **Vòng tiếp theo nên là V55 tay robot khớp rõ** — rủi ro thấp nhất (chỉ trực quan, §2), đã chốt với user, +1,5–3 KB chunk, không chạm map/gate/guard.
2. **Thứ tự sau đó: V56 chiều sâu → V57 xoay vật → V58 đặt cân** — V58 phụ thuộc V56 (cùng trục Z); V57 độc lập với V56 nhưng cần phiếu D để xác minh dấu trước.
3. **Cần phiếu test D trước V56** — để biết buổi sáng user có hiệu chuẩn 2 điểm không (S-2) và trễ Z cảm nhận bao nhiêu (S-1). Không có phiếu thì V56 vẫn làm được phần lưu hiệu chuẩn + tín hiệu dock, nhưng không chốt được hằng số lọc.
4. **WF-11 dời khỏi V55–V57** — Điều hành đánh lại số và ghi vào biên bản.
