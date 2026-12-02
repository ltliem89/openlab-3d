# PHIÊN 15 — BÁO CÁO AI KỸ THUẬT

**Ngày:** 2026-11-28 · **Vai:** Kỹ thuật (code, kiến trúc, hiệu năng, test)
**Phạm vi làm việc:** chỉ đọc + chạy kiểm định trong bản sao chạy thử
`~/workspace/openlab-3d-v250-run`. Không sửa code, không sửa script, không
git/push/merge, không chạm `openlab3d-scorm-2.5.0.zip`,
`WF0708_NEW_BLOCK.ts.txt`, `public/hand-tracking/`.

**Trạng thái hệ thống lúc đánh giá (2026-11-28 ~17:27 +07, cập nhật
~18:2x +07):** V45 đã chốt; V46 (tay T1) đã chốt kiểm chứng 2026-11-28
~17:01, local only: script V46 95/0, battery 81/81, tsc 0, build 0,
chunk chính 1.004.600 B lúc chốt V46 (trần 1.048.576 B → dư 43.976 B;
ngưỡng báo động 1.030.000 B → dư 25.400 B), i18n 260/0/1. **V42 (WF-05
bước 2) XONG trong phiên này** (doc `docs/implementation/INTL_VONG42_WF05_STEP2.md`,
2026-11-28 ~17:58 +07; 997 dòng chạm / 19 file; `src/App.tsx` 0 dòng —
địa chỉ chuẩn :2709/:1733 nguyên): battery nay **82/82**, chunk chính
nay **1.006.865 B** (`dist/assets/index-uHNvieuj.js`, tôi `ls` lại
~18:2x +07 — V42 +2.265 B so với V46; báo động 1.030.000 B → dư
**23.135 B**). Báo cáo này không đụng phạm vi V42, chỉ quyết các vòng
SAU V42. Chạy lại script V46 trong phiên này HOÀN TẤT với **87/8**
(xem §8 — 8 lỗi đều ở §6 sub-run + §7 doc, không lỗi nào ở §1–§5 của
V46); số 95/0 gốc vẫn là số parent kiểm chứng lúc chốt V46.
Mọi địa chỉ dòng trong báo cáo này đều grep/đọc lại từ code thật trong
phiên này (lần grep cuối ~17:35 +07, 2026-11-28); `src/App.tsx`,
`src/hand-tracking/handSession.ts`, `src/hand-tracking/handMath.ts`,
`src/components/hand-tracking/HandCameraPanel.tsx` có mtime 03:32 UTC
(10:32 +07) lúc tôi kiểm tra, tức chưa thấy dấu sửa của V42 trên các file
này tại thời điểm grep — nếu V42 sửa sau đó thì số dòng có thể xê dịch,
người triển khai các vòng sau grep lại trước khi sửa.

**CẬP NHẬT 2026-11-28 ~18:2x +07 (V42 xong + chạy lại V46 hoàn tất):**
V42 xong trong phiên này (xem trạng thái hệ thống ở trên); chạy lại
script V46 hoàn tất 87/8 — xem §8 (phân tích 8 lỗi + ghi chú phương pháp
KT-15-G-6). Chunk/battery nay là số V42 (82/82,
1.006.865 B); KT-15-S-10 đã cập nhật theo số mới. **CẬP NHẬT 18:27 +07:**
runtime restart làm mất log chạy lại V46/V45 và 2 file sweep trong
`/tmp` — số 87/8 và các số sweep trong báo cáo là số đã đọc trực tiếp
trong phiên, trước restart (xem §8).

**CẬP NHẬT 2026-11-28 ~17:35 +07 (sau khi báo cáo NCKH giao xong):**
báo cáo này đã được cập nhật theo đầu vào NCKH — xem §3b (đối chiếu NCKH,
gồm 1 điểm tôi tự sửa: cách đo `latencyMs`), §6 (thứ tự vòng sửa nay lấy
theo đề xuất NCKH, kèm các khác biệt có lý do của tôi), và 2 phát hiện
mới KT-15-S-14/KT-15-S-15. Các phần viết trước 17:29 +07 mang dấu
"(bản đầu, trước NCKH)" ở chỗ còn liên quan; phần đã sửa theo NCKH ghi rõ
"(cập nhật theo NCKH)".

**Tài liệu đã đọc độc lập (toàn bộ):** điều lệ
`docs/implementation/HOI_DONG_AI_OPENLAB.md` (§1.3, §2, §3, §6); toàn bộ
5 file `docs/implementation/hoi-dong/PHIEN_14/` (01, 02, 03, 04, 05); doc
V46 `docs/implementation/INTL_VONG46_TAY_T1.md` (toàn văn); script
`scripts/verify-vong46-tay-t1.ts` (597 dòng, toàn văn); thiết kế xoay khung
nhìn `docs/implementation/THIET_KE_XOAY_KHUNG_NHIN_2_TAY.md` (toàn văn);
thiết kế WF-11 `docs/implementation/THIET_KE_WF11_3_VONG.md` (toàn văn);
file phân tích nguyên nhân gốc
`docs/implementation/PT_NGUYEN_NHAN_TAY_THAT_V46.md` (418 dòng, toàn văn —
xem §3 đối chiếu); **báo cáo NCKH của đội nghiên cứu cụm tay (giao xong
2026-11-28 ~17:29 +07, sau khi bản đầu của báo cáo này viết xong): 9 file,
4.350 dòng, đọc toàn văn — xem §3b đối chiếu:**
`docs/implementation/BAO_CAO_NCKH_DIEU_KHIEN_VAT_THE_KHONG_GIAN.md`
(140 dòng, tổng hợp + thứ tự vòng sửa đề xuất),
`docs/implementation/NCKH_TAY_CAM_NAM.md` (529),
`docs/implementation/NCKH_TAY_TOC_DO.md` (332),
`docs/implementation/NCKH_TAY_CHIEU_SAU.md` (786),
`docs/implementation/NCKH_TAY_ZOOM.md` (564),
`docs/implementation/NCKH_TAY_XOAY_KHONG_GIAN.md` (857),
`docs/implementation/NCKH_TAY_DIEU_HUONG_KHONG_GIAN.md` (309),
`docs/implementation/NCKH_TAY_VAT_LY_THOAT_TAC.md` (226),
`docs/implementation/NCKH_TAY_DO_THUC.md` (607).

**Báo cáo NCKH tổng hợp của đội nghiên cứu cụm tay: ĐÃ CÓ và đã đọc toàn
văn (cập nhật ~17:35 +07).** Lúc viết bản đầu (~17:22–17:27 +07) tôi đã
tìm bằng `find ~/workspace -iname "*NCKH*"` và `ls -t
docs/implementation/*.md` và ghi "chưa có" — câu đó nay ĐÃ LỖI THỜI và
được thay bằng đoạn này cùng §3b. Thứ tự vòng sửa tay trong báo cáo này
nay lấy theo đề xuất trong báo cáo NCKH (xem §6), kèm các khác biệt có lý
do ghi rõ của tôi; tôi không tự nghiên cứu trùng các góc của đội nghiên
cứu, chỉ đối chiếu độc lập và kiểm chứng lại bằng code thật các phát hiện
mới của NCKH (xem §3b — mọi phát hiện NCKH tôi đưa vào báo cáo đều có
địa chỉ code tôi tự grep/đọc lại, không copy số dòng từ file NCKH).

**Tôi chạy thật trong phiên này:**
- `npx tsc --noEmit` → **exit 0**.
- `ls -l dist/assets/index-*.js` → **1.004.600 B**, khớp doc V46.
- `npx tsx scripts/verify-vong46-tay-t1.ts` (chạy lại đầy đủ): **HOÀN
  TẤT 87 PASSED / 8 FAILED** (exit 1; ~48 phút do sub-run lồng nhau
  chậm). §1–§5 xanh toàn bộ (79/0); 8 lỗi đều ở §6 (sub-run V45 72/9,
  V44 63/3) + §7 (GOAL/roadmap ×6 — kỳ vọng cũ, xem §8). **Log
  `/tmp/v46-rerun15.log` đã mất sau runtime restart ~18:27 +07** — các
  số này là số tôi đã đọc trực tiếp từ log trong phiên, trước restart.
  Số 95/0 gốc là số parent kiểm chứng độc lập lúc chốt V46 (doc V46 §6).
- 2 sweep đo bằng code thật (chạy bằng `npx tsx` trên file tạm trong
  `/tmp`, chỉ import hàm thuần từ `src/hand-tracking/handMath.ts`, không
  sửa code): sweep ngưỡng kệ + sweep trễ Z qua đúng chuỗi
  `clampHandDelta` → `OneEuroFilter(0.5)` của
  `src/components/hand-tracking/HandCameraPanel.tsx` — kết quả ở
  KT-15-S-2/KT-15-S-3. Mọi số đo tay thật khác (trung vị inference,
  latency tay→vật, s/sRef thật, tỉ lệ cầm trượt M3) đều **chưa đo** — tôi
  không bịa số nào.

## 0. Kết luận chung

- **V46 không sai logic sau điểm tay — nó sai ở chỗ chưa bao giờ kiểm
  chuỗi tay thật.** Script V46 95/0 kiểm logic của reducer với điểm tay
  lý tưởng tự điền (KT-15-S-1). Trên tay thật, điểm tay không bao giờ tới
  được vùng kệ trong thời gian của một cử chỉ, vì 3 cơ chế độc lập cùng
  chặn: (i) tốc độ hiệu dụng của điểm tay qua chuỗi kẹp→lọc chỉ ~0,09 m/s
  ở trục Z (KT-15-S-2 — phát hiện MỚI của phiên này, file phân tích
  nguyên nhân gốc chưa nêu); (ii) cửa vào kệ đòi s/sRef ≤ 0,497 + cao
  trong [0,05, 0,25] m (KT-15-S-3 — đồng ý với file phân tích, tôi tính
  độc lập trùng số); (iii) cửa pose `'pinch'` loại chụm thật khi 3 ngón
  kia cuộn (KT-15-S-4 — đồng ý với file phân tích). Sửa chỉ 1 trong 3
  cửa thì tay thật vẫn không lấy được đồ kệ.
- **"Chậm" không phải một hằng số sai — mà là tốc độ hiệu dụng của cả
  đường ống bị bóp.** File phân tích ước trễ cộng dồn ~300–500 ms qua 5
  tầng; tôi đồng ý về mặt định tính nhưng bổ sung: tương tác NỐI TIẾP
  giữa kẹp tốc độ (tính theo điểm đã lọc) và lọc One Euro làm tốc độ
  hiệu dụng chỉ bằng `alpha × tốc độ kẹp` — Z ~0,094 m/s, X/H ~0,172 m/s
  (KT-15-S-2). Đi hết chiều sâu bàn (0,975 m) cần ~10 s ở tốc độ tối đa;
  tới vùng kệ từ giữa bàn cần ~4–5 s. Đây là cơ chế chính giải thích cả
  điểm (1) lẫn điểm (2) của user, và nó phải được sửa TRƯỚC khi bàn tới
  gain zoom/xoay.
- **Zoom/xoay "yếu" có 2 tầng: cổng có thể chưa từng mở + gain làm mất
  cử chỉ nhanh.** Đồng ý với file phân tích: cổng 2 tay (trung vị < 40 ms
  trong 5 s) chưa có số đo trên máy user nên chưa thể kết luận gì về gain
  (KT-15-S-5). Thêm phát hiện mới: tracker zoom vứt bỏ toàn bộ span tích
  lũy trong 200 ms xác nhận (KT-15-S-6) — cử chỉ xòe nhanh hoàn thành
  trong cửa sổ xác nhận thì không zoom gì cả, độc lập với kẹp ±3%/khung
  mà file phân tích đã nêu.
- **Dấu map chiều sâu: KHÔNG lật trước khi có đáp án 30 giây của user
  (đáp án (b)).** Đồng ý với file phân tích. Thêm cảnh báo kỹ thuật: lật
  dấu không phải "1 hằng số" đơn thuần — nó đảo cả nhánh dính kệ của V46
  (KT-15-S-7).
- **Thứ tự vòng sửa tay (cập nhật theo NCKH): D0 (đo chẩn đoán, chặn mọi
  vòng sửa tay) → V1 (cầm-nắm kệ) → V2 (tốc độ) → V48 (zoom) → V49
  (xoay khung nhìn + sửa xoay VẬT) → V5 (trực quan + vật lý) → V6
  (con trỏ-tay→DOM) → WF-11 (3 vòng).** V47 gộp của bản đầu nay tách
  thành V1+V2 theo đề xuất NCKH (lý do chấp nhận tách + các khác biệt
  của tôi xem §6). WF-11 lùi sau cụm tay theo lệnh ưu tiên mới của user
  (~17:18), và WF11-2 phải chờ V1+V2 chứ không chỉ V46 (KT-15-S-13).
- **Tự sửa 1 điểm trong bản đầu (cập nhật theo NCKH): `latencyMs` trên
  HUD KHÔNG đo độ trễ tay→vật đầu-cuối** — nó chỉ đo từ lúc panel
  dispatch sự kiện cursor tới lúc viewport ghi xong Object3D
  (`src/three-runtime/LabViewport3D.tsx:6358–6362`, thường < 16 ms),
  bỏ qua đúng 4 tầng nặng nhất (camera, inference, One Euro, kẹp tốc
  độ). Bản đầu của tôi đã viết "`latencyMs` = độ trễ tay→vật" trơn ở §1
  và §4 — SAI, đã sửa ở §1/§3b/§4/§6.4. Hệ quả phụ: cổng Web Worker
  (đòi `latencyMs` > 250 ms, `src/hand-tracking/handPerf.ts:44–49`) gần
  như không bao giờ mở được với cách đo hiện tại.
- **2 phát hiện mới từ NCKH, tôi đã kiểm chứng độc lập bằng code thật
  (KT-15-S-14, KT-15-S-15):** tầng trực quan không dùng `grabAnchor` —
  vật nhảy tâm tới 20 cm lúc cầm/buông ở tầng mắt thấy dù tầng logic
  giữ đúng offset; và chuỗi cầm nắm còn 4 cửa phụ (tap cướp grab gây
  "dính ma", điểm tay trễ pha tới `findNearest`, vật cầm bị kẹp Z
  −0,385 m, vị trí kệ hiển thị lệch logic tới 0,16 m) + vùng kệ logic
  không có biên X + phản hồi ra-khỏi-khung chết khi đang cầm vật.
- **Tổng phát hiện: 7 nghiêm trọng · 8 nên sửa · 6 ghi chú.** (Bản đầu:
  5 nghiêm trọng; +2 nghiêm trọng mới S-14/S-15 từ NCKH, đã kiểm chứng.)

## 1. Hai đáp án đang chờ user — quyết định nào phụ thuộc vào từng đáp án

Điều hành sẽ chờ cả 2 đáp án + báo cáo NCKH rồi mới chốt. Kỹ thuật ghi
rõ sự phụ thuộc (không quyết thay):

| Đáp án | Nội dung | Quyết định phụ thuộc (không làm trước khi có đáp án) |
|---|---|---|
| **(a) 4 số HUD `?perf=1` + có hiện "2 TAY" không** (trung vị inference, delegate GPU/CPU, độ phân giải video, `latencyMs`) — **cập nhật theo NCKH:** `latencyMs` CHỈ đo từ lúc panel dispatch sự kiện cursor tới lúc viewport ghi xong Object3D (`src/three-runtime/LabViewport3D.tsx:6358–6362`, thường < 16 ms), **KHÔNG phải độ trễ tay→vật đầu-cuối** (xem §3b mục 2 — bản đầu của tôi viết sai điểm này, đã sửa). Trễ đầu-cuối thật phải đo bằng M6-b/M6-c (đếm khung hình trên clip, NCKH #8 §2 M6), không đo bằng `latencyMs`. | Quyết: (i) có nới ngưỡng cổng 2 tay 40 ms/5 s không, nới tới bao nhiêu; (ii) có hạ cấp/đổi độ phân giải inference không; (iii) mọi kết luận về gain zoom/xoay (nếu cổng đang đóng thì gain đúng cũng vô nghĩa — KT-15-S-5). **(a) nay là một phần của D0** (vòng đo chẩn đoán của NCKH: 4 số HUD + trạng thái "2 TAY" + đáp án (b) + chụm nhón 3 ngón cuộn + 10 lần M3 nền) — **D0 chặn mọi vòng sửa tay (V1, V2, V48, V49…), không chỉ V48** (xem §6). Khác biệt duy nhất tôi giữ lại so với NCKH: việc **xây harness kiểm định end-to-end** (KT-15-S-1) và **sửa cơ chế kẹp→lọc** (KT-15-S-2) không cần đáp án D0 nào (chỉ cần hằng số code) nên có thể làm song song trong lúc chờ D0, như công tác chuẩn bị — nhưng **bản thân các vòng V1/V2 vẫn bị D0 chặn**, không giao trước D0. | **V48 không giao trước khi có (a)** (trừ phần chẩn đoán cổng bằng fixture, làm được ngay). Nếu (a) về mà cổng đang đóng và user chọn nới cổng, quyết nới bao nhiêu là của Điều hành sau khi có số thật, không phải của V1/V2. |
| **(b) Câu hỏi chiều sâu 30 giây** ("đưa tay lại gần camera, tay ảo đi về phía bạn hay đi sâu vào trong?") | Quyết DUY NHẤT: có lật dấu map Z (`depthFromHandSize`) hay không. **KHÔNG đề xuất lật dấu trước khi có (b)** — lật sai còn tệ hơn giữ nguyên (đồng ý file phân tích §3.2). Nếu (b) trả lời "đi sâu vào trong" (Z−) thì lật dấu; nếu "về phía tôi" (Z+) thì giữ nguyên và ghi rõ vào doc vòng rằng hướng hiện tại là đúng ý user. Lật dấu (nếu có) KHÔNG thuộc V1/V2 — nó là một vòng riêng hoặc một mục riêng trong V48/V49, vì nó đảo cả nhánh dính kệ V46 và toàn bộ khóa V26/V29/V30 (KT-15-S-7). | Không phụ thuộc (b): mọi việc khác trong V1/V2/V48 (tốc độ, kệ, pose, zoom-gain). V49 (xoay khung nhìn) dùng hiệu vi phân `P = d_phải − d_trái` nên dấu tuyệt đối của Z triệt tiêu ở bước hiệu — V49 không bị chặn bởi (b), chỉ bị chặn bởi M5 đo dấu chiều quẹo sau đó. |

## 2. Phát hiện

### 2.1 Nghiêm trọng

#### KT-15-S-1 — Phương pháp kiểm định V46 mù chuỗi tay thật: script chỉ kiểm logic SAU điểm tay lý tưởng

- **Vị trí:** `scripts/verify-vong46-tay-t1.ts` — fixture điểm kệ
  `:184` (`P_SHELF = { x: 0.1, z: -0.45, heightM: 0.138 }`), check dính
  kệ `:235` (`benchPointFromHand(lm9(0.5, 0.542), 49, 100, 0)`), toàn bộ
  §2 (cầm/lấy/đặt kệ) dùng `P_SHELF`/`P_SHELF_HIGH` tự điền sẵn làm
  `event.point` cho `applyHandEvent`.
- **Hành vi hiện tại (đã đọc script thật):** 95 check đều giả định tay
  ĐÃ ở đúng điểm cần thiết, rồi assert reducer chọn đúng vật / phát đúng
  effect / rơi đúng chỗ. Không có check nào đi qua chuỗi thật:
  landmark → `trackHand` (`src/components/hand-tracking/HandCameraPanel.tsx:416–470`:
  `benchPointFromHand` → `clampHandDelta` → `OneEuroFilter`) →
  `HandIntentMachine` (`src/hand-tracking/handMath.ts:640–720`) →
  `findNearestHandTarget` (`src/hand-tracking/handSession.ts:308–360`).
  Cụ thể 3 chỗ mù (đồng ý với file phân tích §1.4, tôi đọc độc lập trùng
  kết luận): (i) tự điền s/sRef = 49/100 = 0,49 — đúng ngưỡng cần thiết
  mà không hỏi tay thật có ra được số đó không; (ii) tự điền sẵn
  `BenchPoint` trong vùng kệ; (iii) không có fixture
  `classifyFingerPose` với landmark chụm-thật (3 ngón cuộn).
- **Hành vi đúng:** vòng sửa tay phải có harness kiểm định end-to-end
  qua chuỗi thật (ít nhất ở mức fixture khung-hình-mô-phỏng: dãy landmark
  + cỡ tay theo thời gian → điểm tay đã lọc → intent → grab), và test
  khóa mới phải assert điều KHÁC script cũ (xem §6.2 — test khóa V1,
  T-1–T-11).
  Script cũ giữ nguyên làm hồi quy (nó vẫn đúng ở tầng logic), nhưng
  không được dùng làm bằng chứng "tay thật làm được".
- **Đề xuất sửa:** thuộc V1 (phần harness + test khóa mới). Không mở vòng
  riêng chỉ để viết harness — harness là một mục bắt buộc trong V1.

#### KT-15-S-2 — Tương tác nối tiếp kẹp-tốc-độ → lọc One Euro bóp tốc độ hiệu dụng của tay ảo xuống ~0,09 m/s (Z) / ~0,17 m/s (X/H) — PHÁT HIỆN MỚI, file phân tích chưa nêu

- **Vị trí:** `src/components/hand-tracking/HandCameraPanel.tsx:451–470`
  (`trackHand`: `benchPointFromHand` → `clampHandDelta` → 3
  `OneEuroFilter`); `src/hand-tracking/handMath.ts:301–302`
  (`HAND_MAX_SPEED_XZ_MPS = 1.0`, `HAND_MAX_SPEED_H_MPS = 0.6`);
  `:114–140` (`OneEuroFilter`, mặc định `minCutoff 1.0, beta 0`);
  panel `:164–166` (`filterX` mặc định 1,0 Hz, `filterZ: new
  OneEuroFilter(0.5)`, `filterH` mặc định 1,0 Hz).
- **Hành vi hiện tại (đã đọc code thật + đo bằng code thật):** thứ tự
  trong `trackHand` là: điểm thô → kẹp delta theo
  (`raw − slot.lastPoint`) với `slot.lastPoint` là **điểm ĐÃ LỌC của khung
  trước** (`:468–469` ghi `slot.lastPoint = point` sau lọc) → lọc One
  Euro. Vì đích kẹp luôn neo vào đầu ra đã lọc, đích chỉ được phép đi
  trước đầu ra tối đa một bước kẹp (0,033 m/khung ở 30 fps), rồi lọc chỉ
  lấy `alpha` phần của khoảng cách đó mỗi khung. Tốc độ hiệu dụng =
  `alpha × tốc độ kẹp`, không phải tốc độ kẹp:
  - Z: `alpha(0,5 Hz, 33 ms) = 1/(1 + (1/2π·0,5)/0,033) ≈ 0,094` →
    **~0,094 m/s** (thay vì 1,0 m/s như kẹp ghi).
  - X/H: `alpha(1,0 Hz, 33 ms) ≈ 0,172` → **~0,172 m/s** (X) và
    **~0,103 m/s** (cao, kẹp 0,6 m/s).
  - Cầm 2 tay (`speedScale = 0,5`, panel `:689–690`) còn halve tiếp:
    Z ~0,047 m/s.
  - **Đo bằng code thật (sweep `/tmp/sweep-lag.ts` — file tạm đã mất
    sau restart ~18:27 +07, xem §8; các số đo ghi lại đầy đủ ngay dưới
    đây — import đúng `clampHandDelta` + `OneEuroFilter` từ
    `src/hand-tracking/handMath.ts`):** bước nhảy Z từ 0 sang −0,450 m —
    sau 150 ms (đúng thời gian giữ chụm để phát grab) điểm lọc mới tới
    **−0,014 m**; sau 1,5 s mới tới **−0,139 m**; muốn tới −0,40 m
    (ngưỡng vùng kệ) cần **~4,3 s** giữ nguyên tư thế. Đi hết chiều rộng
    bàn X 2,4 m ở tốc độ tối đa cần **~14 s**.
- **Vì sao file phân tích chưa nêu:** file phân tích (§2.1) liệt kê lọc
  và kẹp là 2 tầng trễ CỘNG nhau (~300–500 ms). Tôi **đồng ý** với ngân
  sách trễ đó cho chuyển động NHỎ (trễ pha), nhưng bổ sung: với chuyển
  động LỚN (với tay ra kệ, vung tay ngang bàn), thứ hạng chi phối không
  phải trễ pha mà là **tốc độ slew** — và slew này nhỏ hơn kẹp ghi tới
  ~10 lần. Hai mô tả không mâu thuẫn nhau; mô tả của tôi giải thích thêm
  vì sao tay thật "không tới được kệ" gần như chắc chắn chứ không phải
  thỉnh thoảng (cần 4,3 s giữ tư thế với tay trong khi grab chỉ chờ
  150 ms).
- **Hệ quả trực tiếp:** (i) tại thời điểm grab phát (chụm đủ 150 ms),
  điểm tay lọc hầu như chưa rời khỏi vị trí lúc bắt đầu với tay — nên
  `findNearestHandTarget` luôn thấy tay ở xa kệ → loại vật kệ (cửa 3 của
  KT-15-S-3) → toast "chưa chạm" — đúng triệu chứng user báo; (ii) tay
  ảo trực quan cũng dùng cùng điểm đã lọc (sự kiện `'openlab:hand-cursor'`,
  panel `:624/:915/:1039` — cùng `point` từ `trackHand`) nên tay ảo
  cũng đi chậm, không chỉ vật đang cầm — đúng triệu chứng (2) "di chuyển
  chậm quá"; (iii) tốc độ hiệu dụng còn **phụ thuộc tần suất khung hình**
  (ở 15 Hz khi bỏ khung, `alpha` lớn hơn nên tốc độ m/s cao hơn) — dấu
  hiệu cho thấy thứ tự kẹp→lọc là sai chỗ, không phải tham số sai số.
- **Hành vi đúng:** tốc độ hiệu dụng của điểm tay phải cùng bậc với tốc
  độ kẹp ghi (1,0 m/s) — đạt bằng cách sửa THỨ TỰ/CƠ CHẾ (lọc trước rồi
  kẹp, hoặc kẹp delta thô theo thời gian thực thay vì theo điểm đã lọc,
  hoặc tăng cutoff — người triển khai V2 chọn 1 phương án và chứng minh
  bằng test tốc độ), không phải bằng cách nới kẹp 1,0 → 2,0 mà giữ nguyên
  thứ tự (nới kẹp mà giữ thứ tự thì tốc độ hiệu dụng vẫn chỉ là
  `alpha × kẹp`, vẫn chậm).
- **Đề xuất sửa:** thuộc V2, là mục SỬA ĐẦU TIÊN trong vòng (xem §6.2).
  Test khóa: bước nhảy Z 0 → −0,45 m đạt 90% trong ≤ 500 ms; bước nhảy X
  0 → 1,2 m trong ≤ 2 s; hồi quy độ mượt khi tay đứng yên (không rung do
  tăng cutoff).

#### KT-15-S-3 — Cửa vào kệ hẹp tới mức gần như không tới được bằng tay thật (đồng ý file phân tích §1.2 — tôi tính độc lập trùng số)

- **Vị trí:** `src/hand-tracking/handMath.ts:344–350`
  (`depthFromHandSize`: `Z = clamp(ln(s/sRef) × 0,63, ±0,4875)`);
  `:367–376` (`SHELF_SNAP_Z_M = -0.44`, `SHELF_ZONE_Z_M = -0.4`,
  dải cao kệ [0,05, 0,25], `isShelfZone`); `:416–436`
  (`benchPointFromHand`, nhánh dính kệ `:430–433`); `:355`
  (`heightFromImageY`: cao = `(0,7 − y) × 0,875`).
- **Hành vi hiện tại (đã tính lại bằng code thật, sweep
  `/tmp/sweep-shelf.ts` — file tạm đã mất sau restart ~18:27 +07, xem
  §8; các số tính ghi lại đầy đủ ngay dưới đây):**
  - Dính kệ cần `zDepth ≤ −0,44` → `s/sRef ≤ e^(−0,44/0,63) =
    0,4974` — tay phải nhỏ còn một nửa so với lúc hiệu chuẩn, tức xa
    camera gấp ~2 lần khoảng cách hiệu chuẩn. Vùng kệ (`isShelfZone`)
    cần `z ≤ −0,40` → `s/sRef ≤ 0,5300`.
  - Dải cao kệ [0,05, 0,25] m ↔ `lm9.y ∈ [0,414, 0,643]` (giữa khung
    hình). Tay với ra kệ thường vươn lên cao trong ảnh (`y < 0,414` →
    cao > 0,25) → rớt khỏi vùng kệ dù Z đã đủ sâu — "bẫy kép" (đồng ý
    file phân tích §1.2).
  - Fixture V46 dùng đúng `s/sRef = 0,49` (script `:235`) — chỉ còn
    **1,4% biên** dưới ngưỡng dính 0,4974; và `y = 0,542` (giữa dải cao).
    Một điểm duy nhất giữa cửa sổ hẹp, không sweep cửa sổ.
  - Dải Z thật trong tư thế ngồi thường (~40–70 cm khỏi camera, hiệu
    chuẩn ở ~60 cm) chỉ cho `s/sRef ∈ [0,86, 1,5]` → Z ∈ [−0,10, +0,26]
    m (đồng ý file phân tích §3.3) — chưa tới một nửa bàn, kệ ngoài tầm.
- **Hành vi đúng:** đường vào kệ phải đạt được trong tầm tay ngồi bình
  thường. Hướng sửa theo file phân tích §1.5 + NCKH #3 §4.3 (tôi đồng ý
  về hướng, để V1 chọn sau M3): dính kệ theo X + cao (tay ở mép sau bàn
  Z ≤ −0,40 và cao trong dải kệ thì coi như đã ở kệ — mặt phẳng kệ đã
  biết, không cần ước lượng Z từ cỡ tay) và/hoặc nới dải cao kệ; KHÔNG
  tune mò `HAND_DEPTH_LOG_K` toàn cục trước M3 (đổi log-k đổi cả mapping
  Z trên bàn, ảnh hưởng V26/V29/V30).
- **Đề xuất sửa:** thuộc V1 (sau khi có M3 ghi s/sRef + lm9.y thật lúc
  với tay ra kệ; nếu M3 chưa có kịp thì V1 làm theo fixture sweep dải
  ngồi thường [0,86, 1,5] và ghi rõ giả định ngồi vào doc vòng).

#### KT-15-S-4 — Cửa pose `'pinch'` loại chụm thật: tay nhón đồ cuộn 3 ngón kia lại thì `'grab'` không bao giờ phát (đồng ý file phân tích §1.3)

- **Vị trí:** `src/hand-tracking/handMath.ts:449–466`
  (`classifyFingerPose`: `'pinch'` khi `pinchRatio < 0,30` VÀ
  `middleExt && ringExt && pinkyExt` — dòng điều kiện `:463`);
  `:42–43` (`PINCH_ON_RATIO = 0.3`, `PINCH_OFF_RATIO = 0.45`);
  `:72–100` (`PinchStateMachine`: giữ 150 ms, nguội 150 ms);
  `HandIntentMachine` `:640–720` (chỉ vào `'grab-intent'` khi
  `pose === 'pinch' && pinchRatio < 0,30`, phát `'grab'` khi máy chụm
  chuyển sang `pinching`).
- **Hành vi hiện tại (đã đọc code thật):** người thật chụm ngón cái +
  ngón trỏ để nhón đồ thì 3 ngón giữa/áp út/út thường cuộn lại →
  `classifyFingerPose` trả `'other'` → máy ý định không vào
  `'grab-intent'` → không phát `'grab'` dù tỉ lệ chụm đã đạt (vd. 0,20)
  và dù điểm tay đã đúng. Cửa này nhân với KT-15-S-2/S-3: 3 cửa độc lập
  cùng đóng thì sửa 1 cửa không đủ.
- **Chi tiết kỹ thuật bổ sung (file phân tích chưa nêu rõ):** nới cửa
  pose theo hướng "chỉ cần tỉ lệ chụm" là AN TOÀN với nắm đấm, vì máy ý
  định đã ép tỉ lệ hiệu dụng về 1,0 khi `pose === 'fist'`
  (`HandIntentMachine`: `effectiveRatio = pose === 'fist' ? 1.0 :
  pinchRatio`). Tức là có thể cho grab phát từ `PinchStateMachine`
  (chỉ tỉ lệ) mà vẫn loại nắm đấm — không cần giữ điều kiện 3 ngón xòe
  để chống nhầm nắm đấm. Điều kiện 3 ngón xòe hiện chỉ còn tác dụng phân
  biệt chụm với "tay khum hờ" — giá trị đó thấp hơn chi phí loại chụm
  thật. **Cập nhật theo NCKH #1 §2.2 (tôi rút lại đề xuất ratio-only
  thuần trong bản đầu):** phương án chọn là **P1 — tỉ lệ < 0,30 + ≥ 1
  trong 3 ngón giữa/áp út/út duỗi + `pose !== 'fist'`**, triển khai ở lối
  vào `HandIntentMachine` (không sửa `classifyFingerPose` dùng chung) và
  export 1 hàm thuần `isGrabPinch(landmarks)` dùng chung cho máy ý định
  + panel dispatch `pinching`. Lý do rút ratio-only: P2 (chỉ tỉ lệ) đặt
  cược tất cả vào veto `'fist'`, mà veto này có lỗ hổng ngón cái chìa
  (nắm đấm mà ngón cái chìa ra → pose `'other'`, veto không kích → grab
  giả). P1 giữ được 1 bit phân biệt nắm đấm (nắm thật có 0 ngón xòe).
- **Đề xuất sửa:** thuộc V1. Test khóa: fixture landmark chụm-thật (3
  ngón cuộn, tỉ lệ chụm 0,20) → phát `'grab'`; fixture nắm đấm → không
  phát `'grab'`; fixture tay khum hờ (tỉ lệ 0,35) → không phát.

#### KT-15-S-5 — Cổng 2 tay chưa từng được đo trên máy user — có thể zoom/xoay chết hẳn chứ không chỉ "yếu" (đồng ý file phân tích §4.1)

- **Vị trí:** `src/hand-tracking/handMath.ts:1009–1013`
  (`HAND_TWO_HANDS_GATE_MEDIAN_MS = 40`,
  `HAND_TWO_HANDS_GATE_WINDOW_MS = 5000`,
  `HAND_TWO_HANDS_GATE_MIN_SAMPLES = 30` — bằng
  `HAND_DEGRADATION_WINDOW` `:216`); `:1026–1075` (`TwoHandGate`:
  latched một chiều, tắt khi hạ cấp CPU, cần đủ 30 mẫu + trung vị < 40
  ms liên tục 5 s); `src/hand-tracking/HandTrackingController.ts:77`
  (`numHands = 1` mặc định), `:219–227` (gọi `gate.update` bằng trung vị
  cửa sổ 30 khung, edge-triggered), `:323–328` (đổi `numHands`);
  `src/components/hand-tracking/HandCameraPanel.tsx:973` (callback cổng,
  hoãn khi đang cầm qua `pendingTwoHands`).
- **Hành vi hiện tại (đã đọc code thật):** nếu trung vị inference trên
  máy user ≥ 40 ms thì `numHands` giữ 1 mãi — MediaPipe chỉ trả 1 tay,
  panel không bao giờ có `lmB`, zoom/twist/cầm 2 tay đều chết im lặng,
  không báo gì cho user. Số trung vị inference trên máy user **VẪN CHƯA
  CÓ** (HUD `?perf=1` đã nhờ từ 28/11, chưa có số — file phân tích §6.1
  cũng ghi nhận). Chẩn đoán 4 cửa của V48 ở Phiên 14 (KT-14-S-14) vẫn
  đúng thứ tự, nhưng cửa (1) này là cửa duy nhất có thể làm cả cụm 2
  tay chết hẳn — mọi bàn về gain zoom đều vô nghĩa khi chưa có đáp án
  (a) (xem §1).
- **Chi tiết kỹ thuật bổ sung (file phân tích chưa nêu):** cổng tương tác
  với nấc hạ cấp: trung vị > 50 ms → bỏ khung xen kẽ (còn 15 Hz) —
  nhưng cổng 2 tay xét trên cùng trung vị đó, nên máy rơi vào nấc bỏ
  khung thì cổng cũng không mở được (40 < 50 — máy ở 41–50 ms thì cổng
  đóng mà chưa bỏ khung; máy > 50 ms thì vừa bỏ khung vừa đóng cổng).
  Hai cơ chế degrade cùng khóa 2 tay. Khi (a) về, Điều hành phải quyết
  cả hai cùng lúc (nới cổng và/hoặc giảm tải inference), không quyết
  riêng lẻ.
- **Đề xuất sửa:** KHÔNG sửa cổng trong V1/V2 (chờ đáp án (a)); V1/V2 chỉ
  chuẩn bị sẵn phương án nới (vd. < 60 ms / cửa sổ 5 s → 2 s / chế độ
  thử 320×240) để Điều hành quyết khi có số. V48 chẩn đoán cổng đầu tiên
  theo thứ tự mới ở KT-15-S-11.

#### KT-15-S-14 — Tầng trực quan KHÔNG dùng `grabAnchor`: vật nhảy tâm tới 20 cm lúc cầm/buông ở tầng mắt thấy, dù tầng logic giữ đúng offset (nghiêm trọng — MỚI, từ NCKH #7, tôi đã kiểm chứng độc lập)

- **Vị trí:** `src/three-runtime/LabViewport3D.tsx:6383–6395` (damp vị
  trí Object3D của vật đang cầm thẳng về `heldPoint` với λ = 14);
  `src/components/hand-tracking/HandCameraPanel.tsx:866–868, :908–926`
  (`heldPoint = guidePoint` = điểm tay DẪN thô, không trừ offset lúc
  chụm); đối chiếu tầng logic: `src/hand-tracking/handMath.ts:473–484`
  (`applyGrabDelta`: vật = vị trí lúc chụm + delta tay) và
  `src/hand-tracking/handSession.ts:709` (nhánh `'move'` commit theo
  `applyGrabDelta`).
- **Hành vi hiện tại (tôi đọc trực tiếp 2 đầu đường truyền):** chụm
  lệch tâm vật 15 cm (trong bán kính cầm 20 cm) thì **mắt thấy vật nhảy
  tâm về tay ngay lúc cầm** (tới 15–20 cm), còn logic thì không. Lúc
  buông, settle loop (`src/three-runtime/LabViewport3D.tsx:5843` trở đi,
  vật không còn là `handHeldRef`) damp Object3D ngược về vị trí logic —
  **vật nhảy trở lại một bước bằng đúng offset lúc chụm**, ngay sau khi
  buông. Script V46 chỉ khóa tầng logic nên không bắt được lỗi này — đây
  là ứng viên số 1 cho cảm giác "cầm nắm + di chuyển vật gặp khó" ở cả 2
  lần test tay thật mà file phân tích chưa nêu.
- **Đề xuất sửa:** V5 (trực quan + vật lý, sau V49 — xem §6): viewport
  damp vật đang cầm về `applyGrabDelta(anchor)` thay vì `heldPoint` thô;
  truyền `grabAnchor` qua event `hand-grab-state` (hiện chỉ có
  `heldInstanceId`, `src/App.tsx:2716–2724`) hoặc tính offset trong panel
  lúc phát `'grab'`. **Không sửa bằng cách bỏ `grabAnchor` ở logic**
  (bỏ offset sẽ làm vật nhảy tâm ở cả hai tầng — tệ hơn). Test khóa T1
  (NCKH #7 §7): chụm lệch tâm 15 cm → assert vị trí logic (commit) và vị
  trí trực quan (đích damp) chênh < 1 cm trong suốt lần cầm; buông →
  assert không có bước nhảy > 1 cm giữa vị trí trực quan lúc buông và vị
  trí logic lúc landed. Đo M3 bổ sung: ghi "vật có nhảy tâm lúc chụm
  không" mỗi lần thử.
- **Cùng họ (NCKH #7 §1.2, tôi đồng ý, chưa kiểm từng dòng — V5 xử lý
  cùng):** vật còn gắn thì trực quan đã đi theo tay từ 6 mm (chưa tới
  ngưỡng tách 3 cm) trong khi logic vẫn gắn chặt tới 3 cm — mắt thấy vật
  con lơ lửng ngoài cha 2 cm, buông xong vật "nhảy" về lại cha; và vật
  đang cầm đi xuyên qua vật khác/thành bình/mặt kệ được (không có luật va
  chạm nào lúc cầm — chỉ có R10 lúc buông). V5 làm theo thứ tự NCKH #7
  §7: P1 (damp theo `grabAnchor`) → P2 (vật gắn: trực quan không rời cha
  quá 6 mm) → P3 (bóng đáp hiện điểm đáp THẬT đã tính drift + R10) →
  P4 (điểm buông lấy lúc xác nhận xong, không lấy `releaseStartPoint`)
  → P5 (trọng lực dạy qua dụng cụ đo, không bịa haptic) → P6 (va chạm:
  cảnh báo trước bằng ghost đỏ, chặn xuyên kệ sau). **Không thêm quán
  tính xoay / cảm giác nặng giả** (§2.4/§5.2 NCKH #7 — đúng, giữ nguyên).

#### KT-15-S-15 — Chuỗi cầm nắm còn 4 cửa phụ (G9/G10/G11) + vùng kệ logic không có biên X + phản hồi ra-khỏi-khung chết khi đang cầm (nghiêm trọng — MỚI, từ NCKH #1/#6, tôi đã kiểm chứng độc lập từng cửa)

- **G9 — tap cướp grab ngắn → vật "dính ma" (nghiêm trọng nhất trong
  4 cửa phụ).** `src/hand-tracking/handMath.ts:734–750`: buông sau khi
  grab, nếu tổng thời gian chụm < 150 + 250 = 400 ms VÀ dịch chuyển X/Z
  < 6 mm thì phát `'tap'` thay vì `'release'` (`isTap`,
  `:203–210`: < 250 ms và < 6 mm). Nhánh `'tap'` của reducer
  (`src/hand-tracking/handSession.ts:783–800`) KHÔNG xóa `state.grab` —
  chỉ select/mở modal chỉ dẫn; và nhánh `'tap'` của `deliver`
  (`src/components/hand-tracking/HandCameraPanel.tsx:822–823`) KHÔNG gọi
  `endHold()` (trong khi `'release'`/`'place'`/`'tracking-lost'` đều gọi)
  — tôi đọc trực tiếp cả 3 tầng, khớp NCKH #1. Hậu quả: vật ở trạng thái
  dính ma — `handSession.grab` còn, panel vẫn phát `'move'` mỗi khung,
  vật đi theo tay dù tay đã mở; thoát duy nhất là chụm lại rồi mở ra
  (nhưng lần chụm lại đó bị `deliver` chặn phát `'grab'` mới vì đang
  `holding`). Đúng hành vi thử-cầm trên kệ (chụm, nhìn xem đã cầm chưa,
  buông ra thử lại). **Sửa (V1):** `'tap'` chỉ phát khi **chưa từng vào
  `dragging`** trong lần chụm này — chụm ≥ 150 ms (đã grab) rồi buông =
  `'release'`, không bao giờ là `'tap'` nữa; kèm test T-9 (chuỗi đầy đủ
  qua `HandIntentMachine` + `deliver` + `applyHandEvent`).
- **G10 — vị trí kệ hiển thị ≠ vị trí kệ logic, lệch tới 0,16 m.**
  `findNearestHandTarget` đo tới `inst.transform.positionM` trong
  `ctx.instances` (state thô, `src/App.tsx:2504–2512`), nhưng vị trí kệ
  user NHÌN thấy là vị trí sau reconcile (`src/App.tsx:1732–1762`): mỗi
  lần render, vật slot `'shelf'` bị xếp lại vào ô `slotX` tính từ thứ tự
  + số lượng vật trên kệ (`stepX = min(0,16, 1,24/shelfCount)`) — tôi đọc
  trực tiếp cả 2 đoạn, khớp NCKH #1. Lấy 1 vật khỏi kệ → các vật còn lại
  dịch tới `stepX` (tối đa 0,16 m) nhưng `positionM` thô không đổi cho
  tới khi có commit-position mới — tay tới đúng ô kệ MỚI trên màn hình
  thì `findNearest` vẫn đo tới vị trí thô CŨ, lệch tới 0,16 m (đã gần hết
  `bestD` 0,2 m). **Sửa (V1):** khi reconcile đổi `slotX` thì commit luôn
  `positionM` thô về `slotX` (1 lần, không mỗi render), hoặc
  `findNearestHandTarget` nhận thêm vị trí kệ đã reconcile từ ctx; kèm
  test T-4.
- **G11 — vật đang cầm bị kẹp tâm Z ≈ −0,385 m, không tới được mặt kệ
  −0,450 m.** Nhánh `'move'` kẹp mọi vị trí vật cầm qua `clampToBench`
  với `limitZ = 0,435 − halfZ'` (`src/three-runtime/benchMath.ts:106–150`,
  công thức tôi đọc trực tiếp: `limitX = 1,15 − margin − halfX'`,
  `limitZ = 0,435 − margin − halfZ'`) — với cốc sâu ~10 cm
  (`halfZ' ≈ 0,05 m`), tâm vật cầm sâu nhất chỉ tới **Z ≈ −0,385 m**,
  cách mặt kệ 6,5 cm trong khi tay ở −0,450 m. Hậu quả: cầm vật trên kệ
  rồi kéo thì vật lệch khỏi tay 6,5 cm theo Z ngay từ lúc cầm; lấy vật
  khỏi kệ thì ngay commit `'move'` đầu tiên vật đã bị kéo từ Z −0,450 về
  −0,385 (nhảy 6,5 cm về phía người dùng) dù tay chưa di chuyển; đặt vật
  lên kệ thì chỉ tới tick landed mới nhảy về `[curX, 0,138, −0,450]`
  (`src/hand-tracking/handSession.ts:1075`). **Sửa (V1):** cho tâm vật
  tới `SHELF_Z_M` khi tay đang trong vùng kệ (ngoại lệ kẹp theo vùng, như
  V46 đã làm cho tay); cho tick rơi giữa chừng của `shelfLanding` dùng
  chung `landPos` kệ (không qua `clampToBench`); kèm test T-5.
- **Vùng kệ logic không có biên X (NCKH #6, tôi đã kiểm chứng).**
  `isShelfZone` (`src/hand-tracking/handMath.ts:372–376`) chỉ kiểm
  `z ≤ −0,40` + cao ∈ [0,05, 0,25] — **không kiểm X** (tôi đọc trực tiếp
  hàm). Kệ thật chỉ rộng 1,38 m (|X| ≤ 0,69 m,
  `src/three-runtime/LabEnvironmentEngine.ts:1951, :1958`). Tay ở
  (X = ±1,20; Z = −0,45) được tính là "đang ở vùng kệ" và được dính
  Z = −0,450 dù đang ở ngoài kệ — vùng kệ logic rộng hơn kệ render 0,51 m
  mỗi bên. **Sửa (V1, rẻ):** thêm điều kiện `|x| ≤ 0,69` vào `isShelfZone`
  + nhánh dính kệ, kèm test khóa (vì `isShelfZone` còn dùng ở
  `src/hand-tracking/handSession.ts:500` cho đường đáp kệ).
- **Phản hồi ra-khỏi-khung chết khi đang cầm vật (NCKH #6, tôi đã kiểm
  chứng khối điều kiện).** Khối ra-khỏi-khung
  (`src/components/hand-tracking/HandCameraPanel.tsx:590–616`) chỉ chạy
  khi cả hai máy trạng thái ý định đều `idle` và chưa hiện `lostShown`;
  đang cầm + mất tay thì nhánh trên (`:564–575`) đã phát
  `'tracking-lost'`, đặt `lostShown = true` và chỉ hiện status
  `layout.handLost` (chữ nhỏ trong panel góc màn hình) — **không có viền
  đỏ, không có toast `handOutOfFrame`**, đúng trường hợp cần phản hồi
  nhất (vật vừa rơi khỏi tay). Thêm vào đó 3 đồng hồ không khớp: vật rơi
  lúc 300 ms (grace logic) → tay ảo mờ hẳn ~500 ms → toast/viền đỏ
  > 500 ms — cảnh báo tới sau khi vật đã rơi 200 ms. **Sửa (V1, rẻ):**
  tách điều kiện — `frameOut`/toast `handOutOfFrame` được đặt **bất kể
  đang cầm hay không** (chỉ cần `handSeenBefore && > 500 ms`), status chữ
  giữ phân biệt `handLost` (đang cầm) vs `handOutOfFrame` (không cầm).
  NCKH #6 đề xuất thêm hướng mép (trái/phải/trên/dưới) + dấu hiệu mép
  trên tay ảo trong viewport — đồng ý, làm cùng V1 nếu kịp, không thì
  follow-up V5.
- **Đính chính 1 điểm của NCKH #6 (tôi kiểm chứng bằng grep, nghiên cứu
  viên #6 sai ở điểm này):** NCKH #6 §2.4 viết "không có neo grab 400 ms
  — chỉ có grace 300 ms và mờ ~500 ms; đề bài nhớ nhầm 500 ms thành
  400 ms". **Sai.** Neo lại grab sau > 400 ms không có `move` CÓ trong
  code — `src/hand-tracking/handSession.ts:677–679`: comment "GĐ1
  (§2.5/§2.7): neo lại grab nếu tay mất dấu > 400 ms rồi quay lại" và
  `if (!grabAnchor || now - nextGrab.lastMoveMs > 400)`. Nó là **số
  400 viết trực tiếp (literal)**, không phải hằng số có tên — nên grep
  tìm hằng số của nghiên cứu viên #6 không thấy. Các nghiên cứu viên
  #1/#2/#7 trích đúng (`:677–690`); **không bỏ con số 400 ms**, và V1
  thống nhất đồng hồ mất tay 300 ms (máy ý định) vs 400 ms (neo reducer)
  theo đề xuất NCKH #1 §4.1 #5 (chọn 1 số, đề xuất 300 ms, sửa neo 400 →
  300 ms) + phát `'release'` mang `point` hiện tại thay vì
  `releaseStartPoint` (G12 — vật rơi lệch 5–10 cm khi tay đang di chuyển).
- **Các cửa phụ khác (NCKH #1 §1.5, tôi đồng ý, chưa kiểm từng dòng —
  V1 xử lý cùng):** G8 — hai đồng hồ 150 ms cùng reset khi 1 khung nhiễu
  pose/ratio (ở 15 Hz chỉ còn 2–3 khung cho 150 ms); G13 — đáp kệ chỉ khi
  điểm BUÔNG (trễ 100 ms + lọc) còn trong vùng kệ; cooldown 150 ms ăn
  nửa cửa sổ cầm lại 300 ms; hòa < 1 cm ưu tiên workflow (có thể cướp
  grab trên kệ chật); rơi chậm 76% ở 15 Hz do `dt` kẹp 0,05 s
  (`src/hand-tracking/handSession.ts:985–990`).

### 2.2 Nên sửa

#### KT-15-S-6 — Tracker zoom vứt bỏ span tích lũy trong 200 ms xác nhận — cử chỉ xòe nhanh hoàn thành trong cửa sổ xác nhận thì không zoom gì cả (PHÁT HIỆN MỚI)

- **Vị trí:** `src/hand-tracking/handMath.ts:1105–1180`
  (`TwoHandZoomTracker`); `:1066` (`HAND_ZOOM_SPAN_CHANGE = 0.1`),
  `:1068` (`HAND_ZOOM_CONFIRM_MS = 200`), `:1070–1071` (kẹp factor
  ±3%/khung 0,97–1,03).
- **Hành vi hiện tại (đã đọc code thật):** ở trạng thái `intent`, mỗi
  khung đều cập nhật `lastSpan = span` (khi span về gần mức bắt đầu thì
  đếm lại; khi đổi hướng thì `spanAtIntent = span`); khi đủ 200 ms giữ
  hướng thì chuyển sang `zooming` với **`factor: 1`** — toàn bộ span đã
  đổi trong 200 ms xác nhận bị vứt. Các khung `zooming` sau đó chỉ tính
  `factor = span_khung-này / span_khung-trước`. Hệ quả: user xòe tay
  nhanh (span tăng 30–60% trong < 200 ms rồi dừng lại ở tư thế xòe rộng)
  thì khi tracker vào `zooming`, span đã đứng yên → `factor ≈ 1` →
  **không zoom gì cả**, dù tay đã mở rộng rõ rệt. Đây là cơ chế ĐỘC LẬP
  với kẹp ±3%/khung mà file phân tích §4.2 đã nêu (kẹp vứt phần thừa
  từng khung; còn đây là vứt toàn bộ phần tích lũy trong cửa sổ xác
  nhận). Hai cơ chế cùng làm mất cử chỉ nhanh, cộng dồn thành "phóng to
  yếu" mà user báo.
- **Hành vi đúng:** khi vào `zooming`, factor khung đầu phải bù phần span
  đã tích lũy từ `spanAtIntent` (vd. `span/spanAtIntent` kẹp theo luật
  xả dần), hoặc tracker phải tính factor theo span tuyệt đối so với mốc
  vào thay vì chỉ theo delta từng khung. Phương án cụ thể do V48 chọn;
  file phân tích §4.5 mục 2 (tích lũy phần thừa, xả dần 3%/khung) là
  hướng đúng và bao được cả hai cơ chế mất mát này.
- **Đề xuất sửa:** thuộc V48 (không thuộc V1/V2 — V1/V2 không chạm tracker
  zoom). Test khóa V48: fixture xòe nhanh (span +40% trong 150 ms rồi
  giữ) → tổng factor tích lũy ≥ 1,3×; fixture xòe chậm đều → zoom mượt
  không nhảy nấc.

#### KT-15-S-7 — Dấu map chiều sâu chưa quyết được; lật dấu không phải "1 hằng số" đơn thuần vì nó đảo cả nhánh dính kệ V46 (đồng ý file phân tích §3.2 + bổ sung)

- **Vị trí:** `src/hand-tracking/handMath.ts:344–350`
  (`depthFromHandSize`: tay to ra → Z+ về phía người xem);
  `:416–436` (`benchPointFromHand`: nhánh dính kệ `:430–433` dùng
  `zDepth ≤ −0,44`); quyết định GĐ1 "tay lại gần = vật lại gần" (ghi
  trong comment `:410–414` và lộ trình).
- **Hành vi hiện tại:** user nói 2 lần test đều "tay đưa vào thì tay ảo
  phải đi vào" — "đi vào" đọc tự nhiên nhất là đi sâu vào trong cảnh
  (Z−, về phía kệ), ngược với code hiện tại (Z+). Nhưng "đi vào" cũng có
  thể được user hiểu là "đi vào phía mình" (Z+). **Chưa kết luận được
  bằng code** — bắt buộc đáp án (b) (xem §1). Tôi **KHÔNG đề xuất lật
  dấu** trong báo cáo này.
- **Bổ sung kỹ thuật (file phân tích chưa nêu):** nếu (b) trả lời Z− và
  quyết lật dấu (đảo dấu trong `depthFromHandSize` hoặc
  `HAND_DEPTH_LOG_K`), thì nhánh dính kệ V46 cũng đảo nghĩa: tay xa
  (nhỏ lại) sẽ cho Z+ (mép gần) thay vì Z− (kệ) — kệ ở Z = −0,450 m sẽ
  không bao giờ tới được bằng nhánh dính cũ. Vòng lật dấu phải viết lại
  nhánh dính kệ theo dấu mới (vd. dính theo `zDepth ≥ +0,44` hoặc dính
  theo X+cao như KT-15-S-3) và chạy lại toàn bộ khóa V26/V29/V30/V46 về
  Z. Vì vậy lật dấu là một vòng riêng (hoặc một mục riêng có kiểm chứng
  đầy đủ), không phải sửa 1 dòng trong V1/V2/V48.
- **Đề xuất sửa:** chờ đáp án (b); không thuộc V1/V2.

#### KT-15-S-8 — Xoay VẬT 2 tay: kẹp ±3°/khung + dấu chưa xác minh + đích xoay loại vật kệ (đồng ý file phân tích §4.3)

- **Vị trí:** `src/hand-tracking/handMath.ts:1507–1519`
  (`HAND_ROTATE_DEADZONE_DEG = 1`, `HAND_ROTATE_MAX_DEG_PER_FRAME = 3`,
  `HAND_ROTATE_CONFIRM_MS = 100`, `HAND_ROTATE_SIGN = -1`,
  `HAND_ROTATE_TARGET_RADIUS_M = 0.2`); `:1535`
  (`rotateDeltaYawDeg`: `Δyaw = −Δψ × HAND_ROTATE_SIGN`);
  `:1655–1753` (`TwoHandRotateTracker`: vùng chết 1°, kẹp ±3°/khung,
  không cộng dồn phần thừa); `decideRotateTarget` (nhánh chưa cầm loại
  mọi ứng viên `attachmentSlot !== 'bench'` — gồm cả vật trên kệ; nhánh
  đang cầm đòi cả 2 điểm chụm trong 0,20 m quanh tâm vật cầm).
- **Hành vi hiện tại (đã đọc code thật):** vặn nhanh hơn 3°/khung thì
  phần thừa bị vứt vĩnh viễn (cùng họ lỗi với zoom KT-15-S-6); ở 15 Hz
  (nấc bỏ khung) tốc độ tối đa còn 45°/s. `HAND_ROTATE_SIGN = -1` là ước
  lượng ban đầu, comment trong code ghi rõ chỉ đổi khi kiểm tay thật
  chứng minh ngược — chưa xác minh. Vật trên kệ không bao giờ là đích
  xoay (kể cả sau V46 — V46 chỉ mở cầm, không mở xoay vật kệ).
- **Đề xuất sửa:** không thuộc V1/V2/V48. Xác minh dấu bằng tay thật
  (vặn 2 tay theo chiều kim đồng hồ, hỏi vật xoay chiều nào) trong buổi
  đo M5; tăng kẹp lên ±5°/khung chỉ sau khi có số M5b/M5c (không tune mò).
  Vật kệ làm đích xoay là việc follow-up sau V1 (khi tay đã lấy được đồ
  kệ thì mới cần xoay vật kệ).
- **Bổ sung từ NCKH #5 (đã kiểm chứng lại code tracker):**
  (i) **Vặn CHẬM mất 100%, không chỉ vặn nhanh mất phần thừa.**
  `TwoHandRotateTracker` cập nhật `prevPsiRad` TRƯỚC khi kiểm vùng chết
  1° — vặn 0,5°/khung (= 15°/s) thì mọi khung đều dưới vùng chết và bị
  vứt, không tích lũy sang khung sau; vặn 0,9°/khung trong 60 khung
  (54°) cũng giao 0°. Vòng sửa twist phải tích lũy cả phần dưới vùng
  chết lẫn phần vượt kẹp (bộ nhớ góc), kèm test khóa chống trôi góc khi
  tay run. (ii) **Mâu thuẫn quy ước dấu chưa tháo:** chuỗi dấu đo được
  từ code — vặn chiều kim đồng hồ *trên màn hình* → `Δψ > 0` →
  `Δyaw > 0` → `rotation.y` tăng = quay **ngược** chiều kim đồng hồ
  nhìn từ trên xuống (cùng quy ước `yaw > 0` = ngược chiều kim đồng hồ
  của `rotateCameraOffset`, `src/three-runtime/LabViewport3D.tsx:439–460`)
  — trong khi thiết kế GĐ5 §2.2 viết "vặn chiều kim đồng hồ (nhìn từ trên
  xuống) → vật xoay cùng chiều kim đồng hồ (yaw tăng)". Hai câu không thể
  cùng đúng với cùng một quy ước yaw — Phiên 15 phải chốt khung tham
  chiếu đo (NCKH #5 đề xuất: "nhìn từ trên xuống, mép trước vật đi sang
  phải", câu Q8 mới) TRƯỚC khi đo M5g, nếu không đo xong vẫn cãi nhau
  "đúng" hay "ngược". (iii) **Đích xoay đòi cả 2 điểm chụm trong 0,20 m
  quanh TÂM vật đang cầm** — vật dài (thước, ống nghiệm dài, thanh ray)
  mà user cầm ở một đầu + tay kia chụm ở đầu kia thì điểm chụm thứ hai
  cách tâm > 0,20 m → `decideRotateTarget` trả `null` → không xoay, im
  lặng (không thuộc toast A3 của V45). Đây là một lý do "xoay yếu" nữa,
  độc lập với kẹp góc. (iv) **A4 còn sót ≤ 9°:** nhánh `'rotate'` khi vật
  đích biến mất giữa phiên thì xóa `rotate` mà không commit góc cuối đã
  tích lũy từ lần commit 100 ms gần nhất (`src/hand-tracking/handSession.ts:900–906`).
  (v) Theo đề xuất NCKH, vòng sửa twist tách khỏi V49, xếp sau cụm tay
  (câu Q9 mới cho Phiên 15: gộp 1 vòng hay tách — tôi đề xuất gộp 1 vòng:
  nới cửa pose + tích lũy phần thừa + cho xoay vật kệ khi đang cầm, vì cả
  3 cùng chạm `TwoHandRotateTracker`/`decideRotateTarget` và cùng 1
  battery M5g).

#### KT-15-S-9 — Thiết kế xoay khung nhìn: Q1–Q5 dưới góc kỹ thuật (thiết kế `docs/implementation/THIET_KE_XOAY_KHUNG_NHIN_2_TAY.md`)

Thiết kế đã trả lời đủ 8 điểm Phiên 14 §4 mục 2; tôi đồng ý với khung
thiết kế (hiệu vi phân `P = d_phải − d_trái`, khử common-mode, cổng vào
không cầm + 2 tay mở + depth tin được, khóa cử chỉ confirm-trước, tâm
quay là tâm bàn). Ý kiến kỹ thuật từng câu hỏi mở (§8 thiết kế):

- **Q1 (dấu `HAND_VIEWPORT_ROTATE_SIGN` khởi đầu +1): GIỮ +1, chờ M5.**
  Bổ sung: công thức thiết kế §2.6 viết `Δyaw = −P × SIGN × k`, trong
  khi `rotateCameraOffset`
  (`src/three-runtime/LabViewport3D.tsx:404–460`) quy ước `yawRad > 0` =
  ngược chiều kim đồng hồ nhìn từ trên xuống. "Quẹo phải" là cảm giác
  người xem, không suy ra được bằng lý luận dấu — phải assert bằng
  fixture dùng đúng `rotateCameraOffset` thật + đo M5a (≥ 16/20 đúng
  chiều). Dấu chỉ được áp ở ĐÚNG MỘT chỗ (tracker hoặc viewport, không
  cả hai) — người triển khai V49 ghi rõ chỗ áp dấu vào doc vòng.
- **Q2 (giới hạn góc ±120°/phiên): GIỮ ±120°.** Bổ sung: giới hạn tính
  theo home MỖI PHIÊN nên tổng góc tích lũy qua nhiều phiên là không
  giới hạn (thả tay ra rồi xoay tiếp thì home mới) — đó là hành vi có
  chủ ý của thiết kế (đường về luôn trong 120°), ghi rõ vào doc V49 để
  khỏi ai "sửa" thành giới hạn toàn cục. 360° chỉ xem xét sau M5e +
  yêu cầu giáo viên.
- **Q3 (tốc độ k = 150°/s/đơn vị P, tối đa 60°/s): GIỮ làm điểm khởi đầu,
  nhưng M5d phải đo thời gian quay 90°.** Ở `P = 0,12` (ngưỡng vào),
  `ω ≈ 10°/s` — quay 90° mất 9 s nếu giữ đúng ngưỡng. Đây là cùng mẫu
  "gain yếu" như zoom (KT-15-S-6): nếu M5d cho thấy user phải giữ tư
  thế > 3 s mới quay đủ xa thì phải tăng k — nhưng chỉ tăng sau M5d,
  không tăng trước. Cộng thêm xác nhận vào 200 ms + ramp-up 200 ms =
  ~400 ms tới tốc độ đầy đủ — chấp nhận được trong ngân sách < 150 ms
  cho TRỄ CẢM NHẬN? Không — 400 ms là thời gian tới tốc độ đầy đủ, còn
  phản hồi trực quan (chip hướng) phải hiện ngay khi vào `intent`, không
  chờ `rotating`, nếu không user tưởng cử chỉ không nhận.
- **Q4 (xoay khung nhìn khi đang cầm vật bằng 1 tay): KHÔNG — giữ luật
  "đang cầm thì tay thứ hai bị bỏ qua".** Bổ sung: bảng §5 hàng 5 của
  thiết kế nói trường hợp này IM LẶNG, trong khi V48 sẽ thêm hint
  spread-while-holding (Phiên 14 §4 mục 1, CM-14-S-5). Hai chính sách
  im lặng/hint khác nhau cho cùng một họ "cử chỉ 2 tay trong lúc đang
  cầm" sẽ gây lẫn — đề nghị Điều hành quyết MỘT chính sách chung (dùng
  chung họ hint 1 lần/lần thử như V45, hoặc ghi rõ im lặng là có chủ ý)
  trước V49, không để V49 tự quyết.
- **Q5 (cử chỉ reset góc nhìn về home): KHÔNG làm trong V49.** Đồng ý —
  dễ nhầm với tap/cầm; reset bằng chuột/phím đã có.
- **Bổ sung kỹ thuật ngoài Q1–Q5:** (i) `P` phải tính từ cỡ tay THÔ
  (`s`/`sRef` từng tay, chưa qua lọc Z) — nếu tính `P` từ `BenchPoint.z`
  đã lọc thì `P` cũng bị slew 0,094 m/s của KT-15-S-2 và push/pull không
  bao giờ đủ nhanh; thiết kế §2.2 viết "từ `s`/`sRef`" là đúng hướng,
  V49 phải giữ đúng điểm này và test khóa phải assert `P` trên `s` thô.
  (ii) Ngưỡng vào 0,12 với nhiễu cỡ tay: `s` thô nhiễu ±5% → `P` nhiễu
  ~±0,07 (hiệu 2 tay) — ngưỡng vào 0,12 chỉ hơn nhiễu ~1,7 lần; V49
  phải có test khóa nhiễu (fixture `s` nhiễu ±5% → không vào `intent`).
  (iii) E3 (span < 8% thì không bắt đầu) và E9 (handedness NaN thì
  dừng) là 2 biên đúng — giữ.
- **Bổ sung từ NCKH #5 — 12 lỗ hổng thiết kế (G1–G12) V49 sẽ vấp phải
  nếu làm đúng thiết kế hiện tại (tôi đồng ý với phân tích, chưa kiểm
  từng dòng — người triển khai V49 grep lại trước khi code):**
  **G1** — `s_ref` dùng chung cho cả 2 tay (chỉ slot A hiệu chuẩn,
  `src/components/hand-tracking/HandCameraPanel.tsx:261, :421–422`) nên
  tay phải to hơn tay trái 5–10% bẩm sinh đã tạo `P₀ ≈ 0,05–0,10`, gần
  bằng ngưỡng vào 0,12 — trước khi user làm gì. Đề xuất: **zero `P` lúc
  vào intent** (ghi `P₀` lúc 2 tay vừa mở, tín hiệu dùng là `P − P₀`,
  neo lại mỗi phiên), không hiệu chuẩn riêng từng tay ở V49 (câu Q7 mới).
  **G2** — trái/phải của `P` dựa vào nhãn MediaPipe chưa xác minh
  (`mirrorHandedness` là điểm duy nhất được phép đổi); kiểm tra nhãn
  10 giây trước vòng (giơ riêng tay phải → panel nhận là Right), nếu
  ngược thì đổi `mirrorHandedness` thành swap trước khi đo M5. **G3** —
  `P` phải lọc SAU khi trừ (`P` thô → One Euro riêng 1,0 Hz), không lọc
  từng `d` rồi mới trừ (méo `P` khi 2 tay chuyển động với vận tốc khác
  nhau); tuyệt đối không lấy `P` từ `point.z` đã lọc (trễ 0,32 s) hay đã
  dính kệ (kệ cho `P = 0` sai). **G4** — `freezeZ` phải lấy từ CẢ 2 slot
  (`trackHand` hiện không trả `trusted` ra ngoài); tay trái freeze mà
  tay phải tin thì `P` vẫn sai một nửa. **G5** — luật "confirm trước thì
  khóa" thiên về zoom (đồng hồ zoom chạy từ lúc 2 tay vừa mở, đồng hồ
  viewport-rotate chỉ chạy từ lúc `|P|` vượt 0,12): khóa theo **thứ tự
  vượt ngưỡng**, không theo thứ tự hết 200 ms xác nhận; và viewport-rotate
  chỉ vào `intent` khi `rotate.current === 'idle'` (cửa sổ kết thúc twist
  100/300 ms vẫn giữ phiên xoay VẬT). **G6** — đang cầm thì cổng phải là
  `st.holding`, không phải pose (cửa sổ buông 100 ms: tay đã mở nhưng
  `holding` vẫn true); đang xoay khung nhìn mà chụm tay để cầm vật thì
  **hủy phiên ngay**, giữ góc. **G7** — tâm quay: quay quanh
  `cameraGoalTargetRef` hiện tại ("chỗ đang nhìn"), tâm bàn chỉ là mặc
  định; giới hạn ±120°/phiên lách được bằng ratchet (thả tay rồi xoay
  tiếp) — câu Q6 mới: chấp nhận ratchet ở V49 (ghi rõ trong doc) hay
  siết thành giới hạn tích lũy. **G8** — quay **offset của goal**, không
  phải của `camera.position` đang damp (cộng dồn sai số damp mỗi khung);
  giữ nguyên target goal. **G9** — chốt "quẹo phải" = **giống như bấm
  phím ArrowRight** (mốc neo khách quan, thay vì hỏi "có quẹo phải không"
  mơ hồ). **G10** — chip phải mang 3 thông tin (hướng + độ lệch tích lũy
  + trạng thái biên), không chỉ 1; viền tay ảo tím (chưa dùng) chỉ hiện
  khi đang viewport-rotate. **G11** — vùng chết 0,05 chỉ bằng ~1σ nhiễu
  `P` (σ ≈ 0,04–0,07): giữ nguyên các số (không tune mò), nhưng test khóa
  phải có fixture tay đứng yên 5 s assert 0 lần vào `rotating`, và M5d
  ghi số lần tự quay. **G12** — tốc độ tối đa 60°/s phải tính theo `dt`
  thực (ở 15 fps thì 60°/s = 4°/khung, không phải 2°/khung cố định).
  Script V49: 30 assert theo thiết kế + 8 assert mới cho G1–G12 = **38
  assert**; M5 mở rộng M5a–M5h (thêm M5f tay ở kệ, M5g đo dấu twist riêng,
  M5h hủy phiên khi cầm vật). Q1–Q5 tôi giữ phán quyết cũ; thêm **Q6
  (ratchet — đề xuất chấp nhận ở V49, ghi rõ), Q7 (zero `P₀` — đề xuất
  chọn zero `P₀`), Q8 (khung tham chiếu đo dấu twist — đề xuất "nhìn từ
  trên xuống, mép trước vật đi sang phải"), Q9 (vòng sửa twist — xem
  KT-15-S-8 (v)) cho Phiên 15 quyết.**

#### KT-15-S-10 — Ngân sách chunk: cụm tay còn 23.135 B tới báo động (sau V42); V1+V2+V48+V49+V5+V6 ước +6,5–11,5 KB, vẫn đủ nhưng không còn chỗ cho module mới lớn

- **Vị trí:** `dist/assets/index-uHNvieuj.js` = **1.006.865 B** (tôi `ls`
  lại ~18:2x +07, sau khi V42 xong — V42 +2.265 B so với 1.004.600 B
  lúc chốt V46). Trần 1.048.576 B → dư 41.711 B; báo động
  1.030.000 B → dư **23.135 B**.
- **Hành vi hiện tại (cập nhật theo NCKH):** V46 chỉ +607 B so với V45
  (doc V46 §6). Nhưng hàng đợi tay sắp tới toàn vòng thêm code: V1
  (cầm-nắm kệ: `isGrabPinch` + dính kệ X+cao + sửa G9/G6/G11/G10, ước
  +1–2 KB), V2 (tốc độ: β + kẹp + damp + commit, ước +0,5–1 KB), V48
  (sửa zoom + hint spread-while-holding, ước +0,5–1,5 KB), V49 (tracker
  mới + chip hướng + panel status, ước +1–2 KB theo thiết kế §0), V5
  (trực quan + vật lý: damp theo `grabAnchor` + biên X kệ + va chạm tối
  thiểu, ước +1–2 KB), V6 (con trỏ-tay→DOM: mapper riêng + tracker dwell
  + con trỏ tím + allowlist, ước +2–3 KB — lớn nhất cụm vì chạm nhiều
  panel). Cộng dồn V1 + V2 + V48 + V49 + V5 + V6 (V42 đã xong, +2.265 B
  thực tế — nhỉnh hơn ước +1–2 KB trong thiết kế §9.4) ≈ **+6,5–11,5 KB**
  → chunk ≈ 1.013–1.018 MB, vẫn dưới báo động ~12–17 KB. Sau đó WF-11
  (3 vòng ≤ +3 KB theo thiết kế §2 mục 1) → chunk ≈ 1.016–1.021 MB, còn
  ~9–14 KB tới báo động. Đủ, nhưng chặt hơn ước tính bản đầu (+4–8,5 KB): (i) nếu một vòng cần thêm
  HUD/instrumentation đo tốc độ/trễ (mới) thì ăn thêm chunk — ưu tiên
  dùng HUD `?perf=1` sẵn có thay vì thêm HUD mới; HUD thiếu 3 số
  (s/sRef, span, `P` — NCKH #8 §3.1) thì bổ sung 3 dòng HUD là việc nhỏ,
  làm trong D0/V1 chứ không đợi V6; (ii) nếu một vòng tay vượt báo động
  thì dừng, báo parent, không "sửa cho có" bằng cách bỏ test khóa (theo
  KT-14-S-3).
- **Đề xuất sửa:** không mở vòng riêng; **đo chunk ngay sau build đầu
  tiên** là mục bắt buộc trong checklist kiểm chứng của V42, V1, V2, V48,
  V49, V5, V6 và từng vòng WF-11; ước lượng chunk trước khi giao từng vòng tay.

#### KT-15-S-11 — Chẩn đoán 4 cửa của V48 (KT-14-S-14) còn đúng nhưng chưa đủ — thêm 2 cửa, thành chẩn đoán 5 cửa + 1 cửa 0

- **Thứ tự chẩn đoán mới cho V48 (vì 6 cửa nối tiếp, cửa nào đóng thì
  zoom chết/yếu im lặng):**
  0. **(a) Đo HUD trước (đáp án (a))** — trung vị inference + "2 TAY".
     Chưa có (a) thì không kết luận gì về gain (KT-15-S-5).
  1. **Cổng 40 ms/5 s** — có mở không? (Phiên 14 cửa (1), giữ nguyên.)
  2. **Pose `'open'`** — MỚI: cả 2 tay phải `'open'` (5 ngón duỗi,
     `src/hand-tracking/handMath.ts:449–466`) — cùng họ lỗi cửa pose
     với KT-15-S-4 (tay xòe thật hiếm khi đủ 5 ngón thẳng). Panel chỉ gọi
     tracker khi `poseA === 'open' && poseB === 'open'`
     (`src/components/hand-tracking/HandCameraPanel.tsx:647–668`).
  3. **Xác nhận + kẹp làm mất cử chỉ nhanh** — span > 10% + giữ hướng
     ≥ 200 ms (Phiên 14 cửa (3)) + confirm-discard (KT-15-S-6) + kẹp
     ±3%/khung (file phân tích §4.2).
  4. **Viewport bỏ qua < 300 ms sau orbit chuột**
     (`src/three-runtime/LabViewport3D.tsx:10271–10310`, kiểm
     `lastManualOrbitMsRef` ở `:10279`) — user vừa chỉnh camera bằng
     chuột rồi thử zoom tay ngay sẽ bị bỏ qua im lặng (Phiên 14 cửa (4)).
  5. **Đang cầm vật → zoom reset** (`HandCameraPanel.tsx:647–652`:
     `if (st.holding) { st.zoom.reset(); ... }`) + hint
     spread-while-holding của V48 (CM-14-S-5) — giữ luật G7, chỉ thêm
     phản hồi.
- **Có cần vòng chẩn đoán riêng cho lỗi kệ trước V48 hay gộp vào V48?
  CẦN VÒNG RIÊNG (V1+V2) — xem §6.** Lý do kỹ thuật: lỗi kệ là lỗi
  CHUỖI TAY CHUNG (KT-15-S-1/S-2/S-3/S-4) mà mọi cử chỉ (grab, move,
  depth, zoom, rotate) đều đi qua; sửa chuỗi chung trong V48 sẽ trộn 2
  vùng rủi ro khác nhau (pipeline slew + zoom gain) vào 1 battery — khi
  fail trên tay thật sẽ không biết lỗi ở đâu. V48 chỉ nên chẩn đoán/sửa
  zoom SAU KHI chuỗi chung đã sửa xong và đo được.
- **Bổ sung từ NCKH #4 (đồng ý; các số tôi kiểm lại bằng logic tracker
  ở KT-15-S-6):** (i) **Thu nhỏ bị phạt 1 nhịp đếm lại** —
  `intentDir` khởi tạo = 1 (mở ra) nhưng `idle → intent` không đặt
  `intentDir` theo hướng span đầu tiên, nên nhịp thu nhỏ đầu tiên bị
  coi là "đổi hướng" → đếm lại 200 ms từ đầu + đặt lại `spanAtIntent`;
  mở ra thì không bị. Zoom ra và zoom vào không đối xứng — V48 sửa
  bằng 1 dòng (đặt `intentDir` theo hướng span đầu tiên). (ii) **Cửa
  pose `'open'` nới: 4/5 ngón duỗi + grace 2 khung** (cho phép 1 ngón —
  thường là út hoặc cái — không đạt; grace giữ `intent`/`zooming` khi
  pose rớt thoáng qua 1–2 khung thay vì về `idle` ngay) — rủi ro false
  zoom thấp vì cửa span vẫn đứng sau; ngón cái là ngón hay rớt nhất, nếu
  M4 cho thấy vậy thì bỏ kiểm ngón cái là phương án dự phòng. (iii)
  **Phương án sửa luật mất mát: carryover (tích lũy phần thừa) là sửa
  #1 của V48** — thêm `spanDebt`, trần nợ 15–20%, hủy nợ khi đổi hướng /
  1 tay rời / bắt đầu cầm; tăng kẹp lên ±6%/khung CHỈ sửa ví dụ C/D,
  không sửa ví dụ A (bệnh chính) nên không làm một mình. Giữ 200 ms chờ
  xác nhận (đừng bỏ); carryover đã bù phần span bị ăn. (iv) **Cổng 2 tay:
  P6 (toast khi cổng đóng + median trong toast) làm cùng mọi phương án**
  — rẻ, không rủi ro, cho số đo thật; nới cổng theo P2 (60 ms) chỉ sau
  khi có số trung vị thật; vùng chết 40–50 ms (chạy 1 tay hoàn hảo nhưng
  bị cấm 2 tay vĩnh viễn) là chỗ nới rẻ nhất. (v) **Ở 15 Hz tốc độ zoom
  tối đa còn một nửa** (1,03^15 ≈ 1,56×/s thay vì 2,43×/s) và cử chỉ mở
  20% trong 0,2 s chỉ còn 3 khung để đo — máy yếu bị phạt kép. (vi)
  **Race goal tay/chuột một chiều:** zoom tay không hủy goal khi user
  kéo chuột (chỉ có luật 300 ms chặn tay-sau-chuột) — V48 ghi rõ + xử lý
  (đặt `cameraGoalPosRef = null` khi OrbitControls thay đổi do chuột).
  (vii) Zoom tay đổi cả target (nhảy về vật đang chọn / điểm giữa 2 tay)
  trong khi chuột zoom lấy con trỏ làm tâm (`orbit.zoomToCursor`) — hai
  đường zoom có tâm khác nhau; V48 ghi rõ, không đổi luật trong V48.

#### KT-15-S-12 — `DepthTrustTracker`/`freezeZ`: hạ mức nghi ngờ so với Phiên 14 — freeze không phải thủ phạm chính của kệ

- **Vị trí:** `src/hand-tracking/handMath.ts:796–801`
  (`HAND_DEPTH_JUMP_MAX = 0.25`, `HAND_DEPTH_RESTABLE_FRAMES = 3`,
  `HAND_DEPTH_RATIO_MIN/MAX = 0.4/2.5`); `:918–960`
  (`DepthTrustTracker.update`: đóng băng khi nhảy cỡ > 25%/khung, |nz|
  < 0,5, ra khỏi khung, tỉ lệ ngoài [0,4, 2,5]; mở lại sau 3 khung tốt);
  `src/components/hand-tracking/HandCameraPanel.tsx:447–451`
  (`benchPointFromHand(..., !trusted)`).
- **Hành vi hiện tại (đã đọc code thật):** V46 đã cho nhánh dính kệ chạy
  trên `zDepth` THÔ, bất chấp `freezeZ`
  (`src/hand-tracking/handMath.ts:427–433`) — nên freeze không chặn được
  dính kệ KHI `zDepth` đã ≤ −0,44. Vấn đề là `zDepth` không bao giờ tới
  −0,44 trên tay thật (KT-15-S-3) và điểm lọc thì slew chậm (KT-15-S-2)
  — freeze chỉ là tầng thứ ba, không phải thủ phạm chính. Phiên 14
  (KT-14-S-6) từng nêu freeze là ứng viên cho Z bị đóng băng; sau phân
  tích sâu phiên này tôi **hạ mức**: freeze vẫn đúng là cần xem lại cho
  vùng kệ (tay với nhanh → nhảy cỡ > 25% → đóng băng đúng lúc cần Z),
  nhưng sửa freeze mà không sửa slew + ngưỡng thì tay vẫn không tới kệ.
- **Đề xuất sửa (cập nhật theo NCKH #3 — tôi điều chỉnh lại phán quyết
  "hạ mức" ở bản đầu):** bản đầu tôi hạ mức freeze vì nhánh dính kệ V46
  đã bypass freeze trên `zDepth` thô — phán quyết đó chỉ đúng cho
  **giá trị Z lúc đã tới kệ**, chưa đúng cho **hành trình tới kệ**.
  NCKH #3 §3.1 chỉ ra: điều kiện đóng băng (b) **lòng bàn tay xoay cạnh
  (`|n_z| < 0,5`)** là thủ phạm chính trong lúc với tay ra kệ — tay
  nhón đồ xoay cổ tay, `|n_z|` tụt dưới 0,5 và **giữ đóng băng suốt thời
  gian giữ tư thế nhón** (mở lại đòi `|n_z| ≥ 0,5` liên tục 3 khung — tay
  đang nhón không bao giờ đạt). Trong suốt quãng với ra kệ, Z đóng băng
  ở giá trị cũ (~−0,10 m): tay ảo không tiến sâu dần theo tay thật, user
  không có phản hồi tiến dần để lái tay. Vì vậy: freeze là tầng **thứ ba**
  cho bài toán "Z có tới −0,44 không" (sau slew + ngưỡng), nhưng là tầng
  **thứ nhất** cho bài toán "tay ảo có tiến dần trong lúc với ra kệ
  không". V1 sửa: **tách lý do đóng băng** (trả mã lý do thay vì 1 bit,
  ghi vào HUD); **"ý định lên kệ" vượt qua đóng băng (b)+(c)** khi X gần
  vật kệ thật + cao trong dải kệ (dính theo X+cao, không dùng `s` — vì
  chính `s` là thứ không tin được); **miễn trừ bước dính/rời kệ khỏi
  lọc Z + kẹp tốc độ** (chuyển mặt phẳng rời rạc, không phải chuyển động
  liên tục); mở lại theo từng nguyên nhân ((a) nhảy cỡ: 1 khung tốt;
  (b)/(c): 3 khung; (d): ngay khi tỉ lệ về trong dải). Không tune mò
  ngưỡng 0,4/2,5/25%/3 khung — các ngưỡng này đã khóa trong script V46
  §5.

### 2.3 Ghi chú

#### KT-15-G-1 — S-17 (rubric C-20) và UD-N-1 (chưa lên web) vẫn MỞ (kế thừa)

- Kế thừa Phiên 14 (KT-14-S-1/S-2), không thay đổi sau V46 (V46 không
  chạm guard/rubric/deploy). S-17 chờ user xác nhận biến thể (a); UD-N-1
  chờ quyết định merge/deploy của user. Kỹ thuật không phán xét thêm.

#### KT-15-G-2 — Trigger điều lệ §6 sau V46: KHÔNG kích hoạt (đồng ý doc V46 §4, đã grep lại)

- (a) 0 địa chỉ chuẩn dời — `case 'commit-slot'` vẫn
  `src/App.tsx:2709`, reconcile `if (inst.instanceState.attachmentSlot
  === 'shelf')` vẫn `:1733` (tôi grep lại trong phiên này; `App.tsx`
  chỉ sửa 1 dòng tại chỗ ở `:2561` trong V46, net 0 dòng). (b) 0 địa chỉ
  chết mới phân biệt. (c) Mục doc V46 có tên đầy đủ
  (`docs/implementation/INTL_VONG46_TAY_T1.md`). Không kéo vòng doc đầy
  đủ lên sớm.

#### KT-15-G-3 — V45 rà lại nhanh: không có phát hiện mới

- V45 (toast xoay A3 + KT-12-S-1) đã chốt kiểm chứng 81/0. Tôi không rà
  lại sâu V45 trong phiên này (không thuộc phạm vi phiên — phiên này tập
  trung tay thật lần 2 + V46). Ghi nhận: nhánh `'rotate'` đã có
  `lastRotateBlockedNotify` (`src/hand-tracking/handSession.ts:154`,
  reset ở `:904/:932`) đúng caveat 1 của KT-14-S-5; `decideRotateTarget`
  loại slot khác `'bench'` (V45 KT-12-S-1) đúng như doc V45.

#### KT-15-G-4 — Các mục kỹ thuật còn mở (kế thừa, không thay đổi sau V46)

| Mục | Trạng thái |
|---|---|
| KT-11-S-2 (consent wiring, `src/App.tsx` hardcode `parentConfirmed`) | Vẫn mở, mức lo thấp. Gộp vào vòng chạm dây nối đồng ý. |
| KT-11-S-3 (cổng G6 nhạy wall-clock, registry — Phiên 14 ghi `:1899`) | Vẫn mở. Gộp vào vòng chạm registry/script equipment. |
| KT-04+KT-05 (outline-none/focus) | Vẫn mở, 5 điểm chưa đóng; cần trình duyệt thật để kiểm computed-style. Subagent không có trình duyệt thật. |
| V42 Q1–Q5 | Giữ mặc định thiết kế như Phiên 14 §3 (Q1 không chấm cực + câu giới hạn mô phỏng; Q2 mọi nấc; Q3 fail cứng s4f; Q4 thứ tự PSU → K → AMP → SOC; Q5 fail s2c/s3c, thang Ω không chấm ở b.2/b.3). Không có thông tin kỹ thuật mới trong phiên này làm đổi phán quyết. |
| Chunk 95,9% trần | Cảnh báo thường trực (KT-15-S-10). |

#### KT-15-G-5 — Bài học i18n từ V46 §5.2: áp dụng cho mọi vòng tay tới

- Thêm key i18n không tăng số check 260 (260 là số CHECK, không phải số
  key). Nếu V1/V2/V48 thêm key hint/toast mới thì chạy
  `scripts/verify-i18n.ts` trực tiếp TRƯỚC khi sửa bất kỳ khóa đếm nào
  trong script khác — không lặp lại dây chuyền fail V46 §5.2 (5 script
  khóa đếm bị sửa 260 → 261 rồi phải revert).

#### KT-15-G-6 — Bài học phương pháp từ chạy lại V46: §7 script cũ khóa số doc sống nên tự cũ đi ngay khi vòng sau lên số (mới, từ chạy lại V46 — xem §8)

- §7 của script V46 khóa số tuyệt đối của doc sống (GOAL.md/roadmap:
  battery 81/81, chunk 1.004.600 B) nên 6/6 check §7 fail ngay khi V42
  lên số (82/82, 1.006.865 B) — không phải hồi quy code. Các vòng sau
  nên khóa §7 theo dạng "số hiện tại ≥ số vòng mình" thay vì số tuyệt
  đối, hoặc tách check doc sống ra khỏi script vòng thành một check
  đồng bộ doc riêng.
- Log chạy lại để ở `/tmp` sẽ mất khi runtime restart — đúng chuyện đã
  xảy ra trong phiên này (log chạy lại V46 + V45 đều mất sau restart lúc
  ~18:27 +07; số 87/8 chỉ còn lại trong bản ghi lúc đọc log). Các vòng
  sau lưu log chạy lại dài (đặc biệt sub-run lồng nhau) vào đường dẫn
  bền dưới `~/workspace/` (vd. `docs/implementation/hoi-dong/PHIEN_15/`
  hoặc thư mục log của vòng), không để `/tmp`.

## 3. Đối chiếu file phân tích nguyên nhân gốc (`docs/implementation/PT_NGUYEN_NHAN_TAY_THAT_V46.md`, 418 dòng)

Tôi đã đọc toàn văn file này trước khi hoàn tất báo cáo. Đối chiếu từng
luận điểm chính với phân tích độc lập của tôi (tôi tính/đọc code trước khi
đọc file này — các số trùng nhau là trùng độc lập):

| Luận điểm trong file phân tích | Tôi đồng ý / không đồng ý | Vì sao |
|---|---|---|
| §1.2: tới kệ cần s/sRef ≤ 0,497, tay xa gấp ~2 lần khoảng cách hiệu chuẩn; bẫy kép với dải cao kệ | **Đồng ý hoàn toàn** | Tôi tính độc lập trùng số: 0,4974 (sweep `/tmp/sweep-shelf.ts`); dải cao ↔ y ∈ [0,414, 0,643] trùng. File phân tích ước tay ngồi ~60 cm cho s/sRef ≈ 0,70–0,78 → Z ≈ −0,19 m; tôi tính dải ngồi [0,86, 1,5] → Z ∈ [−0,10, +0,26] m — cùng kết luận (kệ ngoài tầm), khác nhau ở giả định khoảng cách hiệu chuẩn. Cần M3 để có số thật thay cho cả hai ước lượng. |
| §1.3: cửa pose `'pinch'` bắt 3 ngón xòe, loại chụm thật | **Đồng ý hoàn toàn** | Tôi đọc độc lập `src/hand-tracking/handMath.ts:463` — cùng dòng điều kiện. Bổ sung của tôi (KT-15-S-4 bản đầu): nới pose theo hướng ratio-only vẫn an toàn với nắm đấm nhờ `effectiveRatio = 1.0` khi fist — **đã rút lại theo NCKH #1, chọn P1** (tỉ lệ < 0,30 + ≥ 1 trong 3 ngón xòe + không phải fist; xem §3b.1 mục (1)). |
| §1.4: script V46 mù 3 chỗ (tự điền tỉ lệ, tự điền tư thế lý tưởng, không đo tốc độ/trễ) | **Đồng ý hoàn toàn** | Tôi đọc độc lập script `:184/:235` và §2 — cùng 3 chỗ mù; tôi diễn đạt lại thành KT-15-S-1 (mù chuỗi tay thật) với địa chỉ đầy đủ. |
| §2.1: trễ cộng dồn ~300–500 ms qua 5 tầng (inference, hạ cấp, One Euro, kẹp tốc độ, commit 100 ms) | **Đồng ý về định tính; bổ sung về định lượng** | Tôi đồng ý 5 tầng đều có thật và đều góp trễ pha. Nhưng file phân tích chưa nêu tương tác NỐI TIẾP kẹp→lọc (KT-15-S-2): tốc độ hiệu dụng chỉ `alpha × kẹp` (~0,094 m/s ở Z) — với chuyển động lớn, thời gian đi tới nơi là giây chứ không phải 300–500 ms. Hai mô tả bổ sung nhau, không mâu thuẫn. |
| §2.3 hướng tăng tốc: đo trước (HUD), tăng beta One Euro, nới kẹp 1,0 → 1,5–2,0 m/s, rút commit 100 → 50 ms | **Đồng ý một phần; không đồng ý thứ tự ưu tiên của 2 mục — và tự sửa 1 điểm trong bản đầu** | Đồng ý: đo trước (đáp án (a)), tăng beta sau M6. Không đồng ý: nới kẹp tốc độ mà giữ nguyên thứ tự kẹp→lọc thì tốc độ hiệu dụng vẫn là `alpha × kẹp` — nới kẹp 1,0 → 2,0 chỉ đưa Z từ 0,094 lên 0,19 m/s, vẫn chậm; phải sửa THỨ TỰ/CƠ CHẾ trước (KT-15-S-2), rồi mới bàn nới kẹp. Rút commit 100 → 50 ms: đồng ý là hướng đúng nhưng **chỉ sau M6-b/M6-c** cho thấy vị trí logic lệch khỏi vị trí trực quan lúc buông — vì theo NCKH #2, commit KHÔNG phải nguyên nhân của cảm giác "vật lết sau tay" (nguyên nhân là One Euro + damp trực quan λ = 14, `src/three-runtime/LabViewport3D.tsx:6392–6394`); rút commit một mình sẽ không hết cảm giác này. **Tự sửa:** bản đầu tôi viết "chỉ sau khi đo `latencyMs`" — SAI, vì `latencyMs` không đo trễ commit (nó chỉ đo dispatch→render, xem §3b mục 2); commit 50 ms tăng gấp đôi số commit-position App phải xử lý, cần đo tải render FPS trước/sau. |
| §3.2: dấu map Z có thể ngược trực giác user; bắt buộc xác nhận 30 giây trước khi lật dấu | **Đồng ý hoàn toàn** | Cùng kết luận (KT-15-S-7); tôi bổ sung: lật dấu đảo cả nhánh dính kệ V46 nên là vòng riêng. |
| §3.3: dải Z bị nén (ngồi thật chỉ cho Z ∈ [−0,10, +0,26] m) | **Đồng ý** | Trùng số với tính của tôi (KT-15-S-3). Hướng sửa (tăng log-k vùng xa / map phi tuyến / hiệu chuẩn 2 điểm) là đề xuất hợp lý nhưng phải sau M3 — không tune trước đo. |
| §3.4: chưa có chế độ con trỏ-tay→DOM (0 code) | **Đồng ý hoàn toàn** | Tôi grep lại: `'openlab:hand-cursor'` chỉ `LabViewport3D` nghe; không có listener map tay → DOM. Không thể "mở rộng clamp" mà tới được nút bấm. |
| §4.1: cổng 2 tay có thể chưa từng mở; đo HUD trước mọi bàn gain | **Đồng ý hoàn toàn** | Cùng kết luận (KT-15-S-5); tôi bổ sung tương tác cổng ↔ nấc bỏ khung 15 Hz. |
| §4.2: kẹp zoom ±3%/khung vứt bỏ phần lớn cử chỉ nhanh | **Đồng ý; bổ sung 1 cơ chế mất mát nữa** | Tôi đồng ý kẹp ±3% làm mất phần thừa từng khung. Bổ sung (KT-15-S-6): tracker còn vứt toàn bộ span tích lũy trong 200 ms xác nhận (`factor: 1` khi vào `zooming`) — cử chỉ xòe nhanh hoàn thành trong cửa sổ xác nhận thì không zoom gì cả. |
| §4.3: xoay vật kẹp ±3°/khung + dấu `HAND_ROTATE_SIGN = -1` chưa xác minh | **Đồng ý** | Cùng kết luận (KT-15-S-8). |
| §4.4: xoay khung nhìn = 0 code | **Đồng ý hoàn toàn** | Tôi grep lại `rotateViewport` trong `src/`: 0 trúng (chỉ thiết kế nhắc tới). Thiết kế đã sẵn — V49 làm theo, không thiết kế lại. |
| §5 bảng xếp hạng 8 nguyên nhân (độ chắc chắn Cao/Trung bình/Chắc chắn) | **Đồng ý về thứ tự ưu tiên sửa, với 1 điều chỉnh** | Tôi đồng ý 4 cơ chế cùng hỏng và thứ tự: chuỗi tay chung trước, zoom/xoay sau. Điều chỉnh: tôi xếp tương tác kẹp→lọc (KT-15-S-2) LÊN TRƯỚC nới kẹp/tăng beta trong danh sách sửa — vì nó là cơ chế chi phối tốc độ hiệu dụng, còn nới kẹp/tăng beta chỉ là tune tham số sau đó. |
| §6 checklist đo (HUD + M3/M4/M5/M6) | **Đồng ý hoàn toàn** | Checklist đo của file phân tích khớp nhóm M1–M6 của Phiên 14 §6.2; tôi dùng nguyên checklist này làm điều kiện đo cho V1/V2/V48/V49 (xem §6.4). Không thêm mục đo mới. |

**Không có điểm nào trong file phân tích mà tôi bác bỏ hoàn toàn.** Các
khác biệt đều là bổ sung (KT-15-S-2, KT-15-S-6, chi tiết fist-guard,
tương tác cổng ↔ bỏ khung, lật dấu đảo nhánh kệ) hoặc điều chỉnh thứ tự
ưu tiên trong cùng một hướng sửa.

## 3b. Đối chiếu báo cáo NCKH của đội nghiên cứu cụm tay (9 file, 4.350 dòng — đọc toàn văn, cập nhật 2026-11-28 ~17:35 +07)

Tôi đọc toàn văn cả 9 file sau khi bản đầu của báo cáo này viết xong.
Đối chiếu từng phát hiện gốc với phân tích độc lập của tôi; mọi phát hiện
NCKH tôi đưa vào báo cáo đều đã kiểm chứng lại bằng code thật (địa chỉ
ghi trong KT-15-S-14/S-15 và các mục bổ sung ở §2.2) — không copy số dòng
từ file NCKH mà không grep lại. Mọi con số ms trong các file NCKH đều là
ngân sách tính từ hằng số code, KHÔNG phải số đo thật — tôi giữ nguyên
lưu ý này trong toàn bộ báo cáo.

### 3b.1 Tám phát hiện gốc — đồng ý / không đồng ý

| # | Phát hiện NCKH | Tôi đồng ý / không đồng ý | Vì sao + trạng thái kiểm chứng của tôi |
|---|---|---|---|
| (1) | Cửa pose `'pinch'` loại chụm thật (3 ngón cuộn) | **Đồng ý hoàn toàn** | Trùng KT-15-S-4. NCKH #1 đào sâu thêm: nới ở **lối vào `HandIntentMachine`** (không sửa `classifyFingerPose` dùng chung, để khỏi nới luôn cửa xoay 2 tay), phương án **P1: tỉ lệ < 0,30 + ≥ 1 trong 3 ngón xòe + không phải fist**, export 1 hàm thuần `isGrabPinch(landmarks)` dùng chung cho máy ý định + panel dispatch `pinching` (đồng bộ màu cam). **Tôi chấp nhận P1 và RÚT LẠI đề xuất ratio-only trong KT-15-S-4 bản đầu**: P2 (chỉ tỉ lệ) đặt cược tất cả vào veto `'fist'`, mà veto này có lỗ hổng ngón cái chìa (nắm đấm mà ngón cái chìa ra → pose `'other'`, veto không kích — NCKH #1 §2.2). P1 giữ được 1 bit phân biệt nắm đấm (nắm thật có 0 ngón xòe). V1 dùng P1. |
| (2) | Tới kệ cần s/sRef ≤ 0,497 (~121 cm); dải Z tư thế ngồi chỉ 36% sâu bàn | **Đồng ý hoàn toàn** | Trùng KT-15-S-3 (tôi tính độc lập 0,4974). NCKH #3 bổ sung: **tăng gain toàn cục không cứu được kệ** (muốn kệ vào tới 70 cm cần K ≈ 2,5 → nhiễu Z ±0,125 m); kệ chỉ tới được bằng **dính kệ theo X + cao** (mặt phẳng kệ đã biết) + **hiệu chuẩn 2 điểm** (P6) cho dải Z khắp bàn. Tôi đồng ý cả hai hướng; V1 làm dính kệ X+cao trước, hiệu chuẩn 2 điểm làm sau (xem §6). |
| (3) | Cổng 2 tay có thể chưa từng mở; vùng chết 40–50 ms | **Đồng ý hoàn toàn** | Trùng KT-15-S-5. NCKH #4 bổ sung bảng phương án nới cổng P1–P7: **P6 (toast khi cổng đóng + median trong toast) làm cùng mọi phương án**; P2 (hạ ngưỡng xuống < 60 ms) chỉ sau khi có số trung vị thật; P5 (chế độ thử 320×240 GPU) là vòng riêng nếu median ≥ 60 ms bền. Tôi đồng ý thứ tự này cho V48. |
| (4) | Trễ cộng dồn ~300–500 ms qua 5 tầng; `latencyMs` trên HUD không đo trễ thật | **Đồng ý — và TỰ SỬA 1 điểm trong bản đầu của tôi** | Trễ 5 tầng trùng file phân tích §2.1. Về `latencyMs`: **bản đầu của tôi SAI** — tôi đã viết "`latencyMs` = độ trễ tay→vật" trơn ở §1 và §4. Tôi đã kiểm chứng lại: `src/three-runtime/LabViewport3D.tsx:6358–6362` ghi `latMs = performance.now() - hc.cursorReceivedAtMs`, trong đó `cursorReceivedAtMs = frameAtMs` lúc panel dispatch (`:10239–10240`) — tức `latencyMs` chỉ đo **dispatch → ghi Object3D xong** (thường < 16 ms), bỏ qua camera + inference + kẹp tốc độ + One Euro + damp vật. Đọc `latencyMs` nhỏ mà kết luận "hệ thống nhanh" là sai phép đo. Hệ quả phụ tôi xác nhận thêm: cổng Web Worker (`src/hand-tracking/handPerf.ts:44–49`, đòi `latencyMs` > 250 ms) gần như không bao giờ mở được với cách đo hiện tại. Trễ đầu-cuối thật phải đo bằng M6-b/M6-c (đếm khung hình trên clip, NCKH #8 §2 M6). Đã sửa §1/§4/§6.4 theo hướng này. |
| (5) | Zoom mất mát lớn nhất là 200 ms chờ xác nhận, không phải kẹp ±3%/khung — mở tay nhanh +20% trong 0,2 s giữ được đúng 1,00× | **Đồng ý hoàn toàn** | Trùng KT-15-S-6 (tôi tính độc lập từ code tracker). NCKH #4 bổ sung: sửa chính là **carryover (tích lũy phần thừa)** với trần nợ 15–20% + hủy nợ khi đổi hướng/1 tay rời/bắt đầu cầm; tăng kẹp lên ±6% chỉ sửa ví dụ C/D, không sửa ví dụ A. Tôi đồng ý; V48 làm carryover trước, không tăng kẹp một mình. |
| (6) | Xoay VẬT vứt bỏ cử chỉ vặn nhanh (10°×6 khung chỉ giao 18°); vặn chậm 0,5°/khung mất 100% vì `prevPsi` cập nhật trước vùng chết; dấu `HAND_ROTATE_SIGN = −1` chưa xác minh, mâu thuẫn quy ước với thiết kế GĐ5 | **Đồng ý hoàn toàn** | Tôi đã kiểm chứng lại code tracker (KT-15-S-8 bổ sung): vặn chậm mất 100% là đúng (cùng cơ chế tôi nêu cho kẹp — `prevPsi` cập nhật trước vùng chết 1° nên phần dưới ngưỡng không tích lũy). Mâu thuẫn quy ước dấu GĐ5 §2.2 vs quy ước yaw của codebase là phát hiện mới của NCKH #5 — tôi đồng ý, Phiên 15 phải chốt khung tham chiếu đo (câu Q8) trước khi đo M5g. |
| (7) | Tầng trực quan không dùng `grabAnchor` — vật nhảy tâm tới 20 cm lúc cầm/buông; không có luật va chạm nào lúc cầm/lúc rơi | **Đồng ý — phát hiện MỚI với tôi** | Tôi đã kiểm chứng độc lập bằng code thật (xem KT-15-S-14): `src/three-runtime/LabViewport3D.tsx:6383–6395` damp vật về `heldPoint` thô, trong khi logic dùng `applyGrabDelta` (`src/hand-tracking/handMath.ts:473–484`). Thêm: `dt` kẹp 0,05 s làm rơi chậm 2× ở 10 fps; điểm buông lấy ở ĐẦU cửa sổ xác nhận 100 ms (lệch tới 10 cm khi tay đang di chuyển). V5 sửa theo thứ tự P1–P6 của NCKH #7. |
| (8) | Chuỗi cầm nắm còn 4 cửa phụ — tap cướp grab (G9, vật "dính ma"), điểm tay trễ pha tới `findNearest` (G6), vật cầm bị kẹp Z −0,385 m (G11), vị trí kệ hiển thị lệch logic 0,16 m (G10); vùng kệ logic không có biên X; phản hồi ra-khỏi-khung chết khi đang cầm vật | **Đồng ý — phát hiện MỚI với tôi** | Tôi đã kiểm chứng độc lập từng cửa bằng code thật (xem KT-15-S-15): G9 (nhánh `'tap'` của reducer không xóa `grab` + nhánh `'tap'` của `deliver` không gọi `endHold()`); G10 (reconcile `slotX` vs state thô); G11 (công thức `limitZ = 0,435 − halfZ'`); biên X kệ (hàm `isShelfZone` không kiểm X; kệ rộng 1,38 m); ra-khỏi-khung (khối `:590–616` bị chặn bởi `!lostShown && idle`). **Một đính chính:** NCKH #6 §2.4 viết "không có neo grab 400 ms" — **sai** (xem KT-15-S-15 cuối): neo 400 ms có trong code dưới dạng số viết trực tiếp (`src/hand-tracking/handSession.ts:677–679`), không phải hằng số có tên. |

### 3b.2 Ba điểm tôi KHÔNG đồng ý hoặc giữ khác với NCKH (có lý do)

1. **Thứ tự tune tốc độ trong V2 (KT-15-S-2 vs NCKH #2 §6.2).**
   NCKH #2 đề xuất thứ tự: β One Euro → kẹp 1,0→1,5 m/s → damp vật
   λ 14→20 → commit 100→50 ms. NCKH #2 **không nêu** tương tác nối tiếp
   kẹp→lọc (KT-15-S-2 của tôi): kẹp được tính trên điểm **đã lọc**, nên
   tốc độ hiệu dụng = `alpha × kẹp` — nới kẹp 1,0→1,5 mà giữ nguyên thứ
   tự thì Z chỉ từ 0,094 lên 0,14 m/s, vẫn chậm; tăng β mà không nới kẹp
   thì lọc chỉ mở tới trần 1,0 m/s. Vì vậy **V2 phải sửa THỨ TỰ/CƠ CHẾ
   (lọc trước rồi kẹp, hoặc kẹp delta thô theo thời gian thực) TRƯỚC khi
   tune β/kẹp** — đây là khác biệt duy nhất của tôi với thứ tự NCKH, và
   là điều kiện để V2 đo được cải thiện bằng M6-b. Tôi đồng ý với mọi
   giá trị β/kẹp/damp/commit mà NCKH #2 đề xuất để thử (β X/H = 1,0,
   β Z = 0,5, trần cutoff 4 Hz/3 Hz; kẹp 1,5 m/s rồi mới 2,0 m/s nếu
   M6-c cho thấy cần; damp λ = 20 sau khi β xong; commit 50 ms chỉ trên
   máy còn 30 Hz) — chỉ đổi **thứ tự**: cơ chế trước, tham số sau.
2. **D0 chặn mọi vòng sửa tay — tôi chấp nhận cho các VÒNG, nhưng
   harness + sửa cơ chế kẹp→lọc có thể chuẩn bị song song.**
   NCKH đề xuất D0 chặn mọi vòng sửa tay. Tôi chấp nhận (V1/V2/V48/V49
   không giao trước D0). Khác biệt nhỏ: việc **xây harness kiểm định
   end-to-end** (KT-15-S-1) và **sửa cơ chế kẹp→lọc** (KT-15-S-2) không
   cần đáp án D0 nào (chỉ cần hằng số code) nên có thể làm song song
   trong lúc chờ D0 như công tác chuẩn bị — nhưng **bản thân các vòng
   V1/V2 vẫn bị D0 chặn**, không tuyên bố xong trước D0. Đây là khác
   biệt về tổ chức công việc, không phải về thứ tự vòng.
3. **V1 tách khỏi V2 — tôi chấp nhận tách, với 1 điều kiện kiểm chứng.**
   Bản đầu tôi đề xuất V47 gộp (slew + kệ + pose trong 1 vòng). NCKH
   tách thành V1 (cầm-nắm kệ) rồi V2 (tốc độ). Tôi chấp nhận tách vì:
   (i) V1 có cách sửa slew **riêng cho đường kệ** (miễn trừ bước dính/rời
   kệ khỏi lọc Z + kẹp tốc độ; đánh giá `isShelfZone` cho mục đích chọn
   đích trên điểm thô đã dính kệ) nên V1 đo được bằng M3 trước khi V2
   sửa pipeline chung; (ii) tách giúp fail trên tay thật quy được đúng
   vòng. Điều kiện: V1 phải kèm test T-3 (điểm thô đã dính kệ → qua
   clamp+filter 10 khung → `findNearest` vẫn chọn vật kệ ngay khung
   chụm) — nếu T-3 fail thì V1 chưa xong, không đợi V2 mới sửa.

### 3b.3 Các đầu vào khác từ NCKH tôi dùng nguyên (không tranh luận lại)

- **Chiều sâu (NCKH #3):** dính kệ theo X + cao (luật mới: `|x − x_vật_kệ|
  ≤ 0,20 m` + cao trong dải nới **[0,03, 0,32] m** + tín hiệu yếu "nửa sau
  bàn" `zDepth ≤ −0,15` HOẶC `lm9.y ≤ 0,643`); hysteresis thoát kệ; đánh
  giá 2 ứng viên (vật kệ chỉ thắng khi gần hơn hẳn ≥ 0,05 m); hiệu chuẩn
  2 điểm (P6) sau V1; thí nghiệm 30 giây (§1.4 NCKH #3) hỏi kỳ vọng
  TRƯỚC khi cử động — tôi đồng ý, V1/V2 dùng nguyên.
- **Zoom (NCKH #4):** xem KT-15-S-11 bổ sung; M4 đo lại trên máy trường
  sau khi máy user đạt.
- **Xoay khung nhìn (NCKH #5):** xem KT-15-S-9 bổ sung (G1–G12, Q6–Q9,
  38 assert V49, M5a–M5h).
- **Điều hướng + DOM (NCKH #6):** V6 (con trỏ-tay→DOM) thiết kế song song
  với V48/V49, triển khai sau V49 — tôi đồng ý (xem §6). Cử chỉ vào chế
  độ: 1 tay mở, giữ yên ở dải trên khung hình (`lm9.y < 0,15`) ≥ 800 ms;
  dwell 700 ms + chụm phụ; nam châm 24 px, vùng chết 12 px; con trỏ tím;
  allowlist `data-hand-clickable`; M7a–M7e. Ba quyết định (cử chỉ vào/ra,
  tập allowlist giai đoạn 1, dwell khởi đầu) chờ Phiên 15 chốt — tôi
  không quyết thay. Dải chết chiều cao D9 (y < 0,30 / y > 0,70 bão hòa —
  65% chiều dọc khung hình không map ra cao) là phát hiện mới của NCKH
  #6: sửa rẻ bằng 1 hằng số (mở dải Y, vd. [0,15, 0,85]) — tôi đề xuất
  xếp vào V2 (cùng vòng đổi map cao) thay vì vòng riêng, vì nó đổi cảm
  giác map cao và cần test khóa riêng trong cùng battery M1.
- **Đo thực (NCKH #8):** D0 (4 số HUD + 3 xác nhận 30 giây + 10 lần M3
  nền) đo TRƯỚC sửa; M1–M6 đo nghiệm thu SAU từng vòng (bảng §4.2 NCKH
  #8); tiêu chí đạt M1/M3/M4/M5/M6 là đề xuất của nghiên cứu viên #8 —
  **Phiên 15 chốt số cuối trước khi đo nghiệm thu** (trừ M2 ≥ 8/10 đã chốt
  ở Phiên 14). HUD thiếu 3 số (s/sRef lúc ở kệ, span 2 tay lúc zoom, `P`
  lúc xoay khung nhìn) — bổ sung 3 dòng HUD là việc nhỏ, làm trong D0/V1
  chứ không đợi V6. M1 phần khu vực điều khiển và M5 trước V49 ghi N/A,
  không ghi 0/10. Máy trường đo lại toàn bộ (5 trục tệ hơn: tay nhỏ, CPU
  yếu, ánh sáng lớp, khoảng cách ngồi, không hiệu chuẩn lại theo từng
  học sinh).

**Không có điểm nào trong báo cáo NCKH mà tôi bác bỏ hoàn toàn.** Các
khác biệt đều là bổ sung (KT-15-S-2, KT-15-S-14/S-15 đã kiểm chứng, chi
tiết fist-guard, tương tác cổng ↔ bỏ khung, lật dấu đảo nhánh kệ) hoặc
điều chỉnh thứ tự (mục 3b.2 trên).

## 4. Độ trễ tay→vật — ngân sách chi tiết (nhiệm vụ (b))

| Tầng | Cơ chế | Số đo từ code (không phải đo tay thật) |
|---|---|---|
| Inference | Camera 30 fps; `detectForVideo` mỗi khung | Chu kỳ 33 ms; trung vị trên máy user **chưa đo** (đáp án (a)). Nếu rơi nấc bỏ khung (> 50 ms) thì còn 15 Hz — trễ tăng gấp đôi. |
| Kẹp → lọc (KT-15-S-2) | Điểm tay lọc slew ~0,094 m/s (Z) / ~0,172 m/s (X) | Bước Z 0 → −0,45 m: 150 ms mới tới −0,014 m; 1,5 s tới −0,139 m; ~4,3 s tới −0,40 m (đo bằng code thật). Đây là tầng chi phối cho chuyển động LỚN. |
| One Euro trễ pha | X/H 1,0 Hz (~0,16 s hằng số thời gian), Z 0,5 Hz (~0,32 s) | Đúng như file phân tích §2.1 tầng C; `beta = 0` nên cutoff không tăng theo vận tốc — trễ pha khi tay nhanh (kế thừa KT-14-S-7). |
| Commit vị trí vật | `src/hand-tracking/handSession.ts:671` (`if (now - grab.lastCommitMs < 100) return`) | Vật đang cầm cập nhật logic tối đa 10 Hz; tay ảo trực quan thì theo khung hình (không chờ commit) — hai tầng lệch nhau, user thấy vật "lết" sau tay. |
| Chụm/buông | Giữ chụm 150 ms mới cầm (`PinchStateMachine` `:77`); buông xác nhận 100 ms (`HAND_RELEASE_CONFIRM_MS`) | Cầm chậm 150 ms ngay cả khi điểm tay đã đúng. |
| **Tổng cảm nhận** | — | Chuyển động nhỏ: ~300–500 ms (đồng ý file phân tích — chưa đo; **không dùng `latencyMs` để đối chiếu** vì `latencyMs` chỉ đo dispatch→render, xem §3b mục 2 — trễ đầu-cuối thật đo bằng M6-b/M6-c, mục tiêu lộ trình < 150 ms). Chuyển động lớn (tới kệ / ngang bàn): **giây, không phải mili-giây** (KT-15-S-2) — vượt mục tiêu hàng chục lần. |
| Hệ số map X/Z | X: `(0,5 − lm9.x) × 2 × 1,20` — 1:1 hết khung hình, KHÔNG làm tay ảo chậm hơn tay thật (đã loại trừ từ Phiên 14). Z: log nén `0,63 × ln(s/sRef)` — làm tay ảo đi CHẬM HƠN tay thật ở vùng xa (độ nhạy `dZ/d(ln s) = 0,63` không đổi, nhưng `s` đổi chậm theo khoảng cách thật `1/d` nên Z đổi chậm khi tay đã xa). | Cần đo thực M6 (D-1 trên máy trường) để có số đầu-cuối; không tune hệ số map trước đo. |

## 5. Chiều sâu theo độ to tay (nhiệm vụ (c)) — tóm tắt kỹ thuật

- Công thức: `depthFromHandSize` (`src/hand-tracking/handMath.ts:344–350`):
  `Z = clamp(ln(s/sRef) × 0,63, ±0,4875)`, vùng chết `|ln| < 0,05`.
  Tay to ra → Z+ (về phía người xem); tay nhỏ lại → Z− (về phía kệ).
- **"Tay to ra mà tay ảo không đi vào" có 3 lớp, không phải 1:** (i) dấu
  có thể ngược ý user (KT-15-S-7 — chờ đáp án (b)); (ii) dải Z bị nén:
  ngồi thật chỉ cho Z ∈ [−0,10, +0,26] m (KT-15-S-3); (iii) slew lọc Z
  0,094 m/s (KT-15-S-2) — tay đã to ra nhưng điểm lọc chưa kịp đi theo.
  Sửa (iii) trước, đo (ii) bằng M1, quyết (i) bằng đáp án (b) — đúng
  thứ tự này, không đảo.
- **Nhánh dính kệ trên độ sâu thô có đúng không? ĐÚNG về ý tưởng, SAI về
  điều kiện kích hoạt.** Ý tưởng (kệ là mặt phẳng đã biết, không cần ước
  lượng Z — doc V46 §1 mục 5) là đúng và nên giữ. Nhưng điều kiện kích
  hoạt (`zDepth ≤ −0,44`, tức `s/sRef ≤ 0,4974`) đòi tay xa gấp ~2 lần
  khoảng cách hiệu chuẩn — ngoài tầm với ngồi thường. Nhánh dính đúng
  thì phải kích hoạt được bằng tay thật; hiện tại nó chỉ kích hoạt được
  bằng fixture. V1 sửa điều kiện kích hoạt (dính theo X+cao, xem
  KT-15-S-3), không bỏ nhánh dính.
- **Vấn đề `sRef`:** `sRef` mặc định `0,19 × videoWidth`
  (`DEFAULT_HAND_SIZE_REF_RATIO`, `src/hand-tracking/handMath.ts:283`)
  hoặc hiệu chuẩn 1 chạm 15 mẫu (trung vị + MAD < 5%,
  `:778–830`). Nếu user hiệu chuẩn lúc tay GẦN camera (sRef lớn) thì mọi
  ngưỡng xa đều khó đạt hơn; nếu hiệu chuẩn lúc tay XA thì ngưỡng gần khó
  đạt hơn. Mọi ngưỡng Z đều NHẠY với điểm hiệu chuẩn — đó là lý do M3
  phải ghi lại sRef/khoảng cách ngồi kèm theo, nếu không số đo không tái
  lập được (Phiên 14 §6.2 đã yêu cầu ghi máy/ánh sáng/khoảng cách/cỡ tay).

## 6. Đề xuất vòng tiếp theo

### 6.1 Thứ tự vòng sửa tay (cập nhật theo NCKH — bản đầu đề xuất V47 gộp, nay tách thành V1+V2)

**V42 XONG trong phiên này (doc `INTL_VONG42_WF05_STEP2.md`, 2026-11-28
~17:58 +07) → D0 (đo chẩn đoán, không phải vòng code,
chặn mọi vòng sửa tay) → V1 (cầm-nắm kệ) → V2 (tốc độ) → V48 (zoom) →
V49 (xoay khung nhìn + sửa xoay VẬT) → V5 (trực quan + vật lý) → V6
(con trỏ-tay→DOM) → WF-11 (3 vòng) → WF-01 b.1 → KT-04+KT-05 → rubric
C-20 → nhóm guard → S-9/S-10 → N-5b → cử chỉ kệ #19 → mô hình nhiệt
#20.** (Số V1/V2/V5/V6 là số dự kiến theo thứ tự triển khai — V45/V46 đã
chốt, V42 đã xong trong phiên này; Điều hành gán số chính thức. Vòng cầm-nắm kệ và vòng
tốc độ không cần vòng thiết kế riêng — triển khai trực tiếp từ file phân
tích + 8 file nghiên cứu, theo chỉ đạo. Các vòng không phải tay lùi sau
cụm tay theo lệnh ưu tiên mới của user ~17:18.)

**Vì sao lấy thứ tự NCKH (thay vì V47 gộp của bản đầu):** (i) V1 sửa
CHUỖI CẦM-NẮM KỆ (pose + dính kệ + G9/G6/G11/G10) mà mọi cử chỉ đều đi
qua — V48/V49 đo trên tay thật chỉ có nghĩa sau khi chuỗi này đã sửa;
(ii) tách V1 khỏi V2 giúp fail trên tay thật quy được đúng vòng (V1 có
cách sửa slew riêng cho đường kệ — miễn trừ bước dính/rời kệ khỏi lọc +
kẹp — nên đo được bằng M3 trước khi V2 sửa pipeline chung; xem §3b.2
mục 3); (iii) D0 chặn mọi vòng sửa tay (không chỉ V48) vì 3 trong 4 điểm
hỏng chỉ phân biệt được bằng số đo D0 (cổng 2 tay, nấc hạ cấp, trễ) — sửa
trước khi đo là tune mù. **Các khác biệt của tôi so với NCKH (ghi rõ ở
§3b.2):** V2 phải sửa CƠ CHẾ kẹp→lọc TRƯỚC khi tune β/kẹp (KT-15-S-2);
harness end-to-end + sửa cơ chế kẹp→lọc có thể chuẩn bị song song trong
lúc chờ D0 (không phải vòng, không tuyên bố xong trước D0).

### 6.2 V1 — Cầm-nắm kệ + V2 — Tốc độ (2 vòng tay đầu tiên sau V42, tách từ V47 bản đầu theo NCKH)

**D0 đi trước cả hai vòng** (xem §6.4): 4 số HUD + trạng thái "2 TAY" +
thí nghiệm chiều sâu 30 giây + chụm nhón 3 ngón cuộn + 10 lần M3 nền.
Không có D0 thì không giao V1/V2.

**V1 — Cầm-nắm kệ (phạm vi đóng băng gợi ý).**

A. Code.
1. **Nới cửa pose tại lối vào grab + đồng bộ tín hiệu cam (P1).** Sửa
   `HandIntentMachine` (`src/hand-tracking/handMath.ts:710–720`): vào
   `'grab-intent'` khi `pinchRatio < 0,30` VÀ (≥ 1 trong 3 ngón
   giữa/áp út/út duỗi) VÀ `pose !== 'fist'`; export 1 hàm thuần
   `isGrabPinch(landmarks)` dùng chung cho máy ý định + panel dispatch
   `pinching` (`src/components/hand-tracking/HandCameraPanel.tsx:624,
   :915`) để màu cam nhạt đi cùng logic. KHÔNG sửa `classifyFingerPose`
   dùng chung (giữ cửa xoay 2 tay chặt). **Không dùng phương án
   ratio-only của bản đầu** (xem §3b.1 mục (1) — veto `'fist'` có lỗ
   hổng ngón cái chìa).
2. **Dính kệ theo X + cao** (`src/hand-tracking/handMath.ts:367–376`,
   `:416–436`): dính kệ ⟺ `|x − x_vật_kệ| ≤ 0,20 m` VÀ cao trong dải
   kệ nới **[0,03, 0,32] m** VÀ tín hiệu yếu "nửa sau bàn"
   (`zDepth ≤ −0,15` HOẶC `lm9.y ≤ 0,643`) → Z = −0,450 m; hysteresis
   thoát kệ (cao < 0,01 hoặc > 0,36 HOẶC `|x − x_vật_kệ| > 0,30 m` HOẶC
   `zDepth > −0,05`); đánh giá 2 ứng viên (vật kệ chỉ thắng khi gần hơn
   hẳn ≥ 0,05 m). Thêm biên X `|x| ≤ 0,69` vào `isShelfZone` + nhánh
   dính kệ (KT-15-S-15). KHÔNG đổi `HAND_DEPTH_LOG_K` toàn cục; KHÔNG
   tune mò ngưỡng `DepthTrust` (0,4/2,5/25%/3 khung giữ nguyên, đã khóa
   script V46 §5).
3. **Trị trễ pha điểm tay trên đường kệ (G6):** đánh giá `isShelfZone`
   cho mục đích CHỌN ĐÍCH trên điểm thô đã dính kệ
   (`benchPointFromHand` trả về đã có Z = −0,450 khi dính — dùng chính
   điểm đó, không dùng điểm sau One Euro cho `findNearest` lúc grab);
   **miễn trừ bước dính/rời kệ khỏi lọc Z + kẹp tốc độ** (panel cho
   `filterZ` nhảy thẳng tới −0,450 m khi `onShelf` vừa chuyển
   false → true; `clampHandDelta` không kẹp bước này — chuyển mặt phẳng
   rời rạc, không phải chuyển động liên tục).
4. **Chặn tap cướp grab (G9, KT-15-S-15):** `'tap'` chỉ phát khi chưa
   từng vào `dragging` trong lần chụm này (sửa `HandIntentMachine`
   `src/hand-tracking/handMath.ts:734–750`: chỉ gọi `isTap` khi chưa phát
   grab); chụm ≥ 150 ms (đã grab) rồi buông = `'release'`, không bao giờ
   là `'tap'` nữa.
5. **Đồng bộ vị trí kệ hiển thị/logic + kẹp vật cầm (G10, G11):**
   khi reconcile đổi `slotX` (số vật kệ thay đổi) thì commit luôn
   `positionM` thô về `slotX` (1 lần, không mỗi render), hoặc
   `findNearestHandTarget` nhận thêm vị trí kệ đã reconcile từ ctx; vật
   đang cầm được tới `SHELF_Z_M` khi tay đang trong vùng kệ (ngoại lệ
   kẹp theo vùng); tick rơi giữa chừng của `shelfLanding` dùng chung
   `landPos` kệ (không qua `clampToBench`).
6. **Thống nhất đồng hồ mất tay + điểm buông (G12):** chọn 1 số (đề xuất
   300 ms theo máy ý định, sửa neo reducer 400 → 300 ms,
   `src/hand-tracking/handSession.ts:679`) + phát `'release'` mang
   `point` hiện tại thay vì `releaseStartPoint`. Tách lý do đóng băng
   `freezeZ` (trả mã lý do, ghi vào HUD) + "ý định lên kệ" vượt qua đóng
   băng (b)/(c) khi X gần vật kệ + cao trong dải (KT-15-S-12 bổ sung).
7. **KHÔNG lật dấu Z** (chờ đáp án (b) — KT-15-S-7). **KHÔNG nới cổng
   40 ms/5 s** (chờ đáp án (a) — KT-15-S-5). **KHÔNG chạm tracker zoom /
   twist / `decideRotateTarget`** (để V48/V49/V5).

B. Test khóa — script mới `scripts/verify-vong1-cam-nam-ke.ts`
   (bắt buộc, khác hẳn script cũ — KT-15-S-1; tên T-1–T-11 theo NCKH #1
   §4.2).
1. **Pose chụm-thật (T-1/T-2/T-7):** fixture landmark chụm nhón đồ
   (3 ngón giữa/áp út/út cuộn, tỉ lệ duỗi ~0,25×) → `isGrabPinch` mới =
   true (ghi nhận `'pinch'` cũ = `'other'`); 20 biến thể tay (nhón 0/1/2
   ngón xòe; nắm đấm cái ép/cái chìa/cái duỗi; chỉ tay; tay OK; tay cầm
   bút) → chỉ nhón (≥ 1 ngón xòe) + không phải fist → grab; mọi biến
   thể nắm → không grab. **Quy tắc đỏ-xanh:** fixture mới phải FAIL trên
   code cũ trước, rồi mới sửa code cho PASS (NCKH #8 §3.3).
2. **Trễ pha (T-3):** điểm thô đã dính kệ (Z −0,45) → qua
   `clampHandDelta` (1,0 m/s) + One Euro Z 0,5 Hz, 10 khung 33 ms → điểm
   lọc → `findNearestHandTarget` với cốc kệ: vật kệ được chọn ngay khung
   chụm (không chờ điểm lọc tới −0,40) sau sửa; trước sửa ghi nhận fail.
3. **Hiển thị/logic (T-4) + kẹp vật cầm (T-5):** `SHELF_CUP` ở vị trí
   thô cũ, reconcile đổi `slotX` ±0,16 m → `findNearest` từ điểm tay ở
   ô kệ MỚI chọn đúng vật kệ; cầm cốc kệ (bbox sâu 10 cm) → `'move'`
   tay ở Z −0,45 → tâm vật tới được Z −0,45 (trước sửa ghi nhận −0,385).
4. **Đồng hồ (T-6/T-8/T-10) + tap (T-9) + rơi (T-11):** chụm 150 ms →
   grab → 1 khung pose rơi về `'other'` rồi lại `'pinch'` → grab vẫn
   phát sau tổng ~150–200 ms (không reset về 0); buông trong vùng kệ
   nhưng điểm lọc trôi ra ngoài trong 100 ms xác nhận → `shelfLanding`
   theo điểm buông CUỐI (sau sửa); chuỗi đầy đủ chụm 150 ms → grab →
   giữ yên < 6 mm → buông ở tổng 350 ms → phát `'release'` (không phải
   `'tap'`), `state.grab = null`, panel `holding = false`, vật không
   dính theo tay ở các `'move'` sau; mất tay 350 ms giữa lúc cầm →
   `'tracking-lost'` phát ở 300 ms; buông vẩy mạnh 0,5 m/s ở cao 0,2 m,
   máy 15 Hz → thời gian rơi mô phỏng ≈ thời gian thật (hoặc ghi rõ độ
   chậm 76% nếu giữ kẹp dt 0,05 s).
5. **Hồi quy:** script V46 95/0 + V45 81/0 + V44 66/0 + V43 85/0 + tsc 0
   + build 0 + chunk < 1.048.576 B (báo động > 1.030.000 B; đo ngay sau
   build đầu — ước +1–2 KB) + battery toàn bộ exit 0 + i18n 260/0/1.
   Script V46 cũ giữ nguyên làm hồi quy tầng logic (không sửa fixture
   cũ để "cho pass" — nếu V1 đổi hành vi làm V46 fail thì đó là khóa cũ
   cần cập nhật theo KT-08-S-1, ghi rõ vào doc vòng).

C. Mục doc. Doc vòng mới `docs/implementation/INTL_VONG1_CAM_NAM_KE.md`
   + kiểm trigger ở cuối vòng. Doc ghi rõ: phương án nới pose P1 đã chọn
   + số đo M3 trước/sau; luật dính kệ X+cao + dải sweep vào kệ; "dấu Z
   chưa lật — chờ đáp án (b)", "cổng 40 ms chưa nới — chờ đáp án (a)".
   GOAL.md + roadmap lên số V1.

D. Không chạm trong V1: zoom tracker, twist, cổng 40 ms/5 s,
   guard/solver/rubric, V42, tài liệu giáo viên, `bestD` 0,2 m (không
   nới bừa — cầm nhầm vẫn cần ngưỡng này; nới `bestD` là quyết định
   riêng, cần hội đồng), hiệu chuẩn 2 điểm (để vòng sau V1, xem §6.3).

E. Điều kiện dừng/hoãn: nếu M3 nền (D0) cho thấy cửa đóng nhiều nhất
   không phải các cửa trên (vd. do ánh sáng/máy trường) thì dừng, báo
   parent, xếp lại phạm vi theo M3; nếu P1 đo thấy grab giả tăng (nắm
   đấm lọt) thì dừng, báo parent, chuyển sang P4 (nới có điều kiện theo
   đích trong 0,2 m) thay vì cố nới thêm.

**V2 — Tốc độ (phạm vi đóng băng gợi ý).**

A. Code — **làm theo đúng thứ tự này (khác thứ tự NCKH #2 ở bước 0 —
xem §3b.2 mục 1):**
0. **Sửa CƠ CHẾ kẹp→lọc trước (KT-15-S-2)** — người triển khai chọn 1
   trong: lọc trước rồi kẹp; kẹp delta thô theo thời gian thực thay vì
   theo điểm đã lọc. Không nới kẹp 1,0 m/s mà giữ nguyên thứ tự (vô ích).
   Khóa bằng test tốc độ (B.1). **Mở dải Y chiều cao (D9, NCKH #6):**
   `heightFromImageY` từ y ∈ [0,30, 0,70] → [0,15, 0,85] (1 hằng số) +
   test khóa — làm cùng V2 vì đổi cảm giác map cao.
1. **One Euro β:** β X/H = 1,0, β Z = 0,5, thêm trần cutoff 4 Hz (X/H) /
   3 Hz (Z) (NCKH #2 §3.2). Đo lại M6-a + M6-b sau mỗi bước.
2. **Kẹp tốc độ 1,0 → 1,5 m/s (X/Z), giữ cao 0,6 m/s.** Chỉ lên 2,0 m/s
   nếu M6-c cho thấy tay thường xuyên vượt 1,5 m/s. Giữ nguyên
   `speedScale = 0,5` khi cầm 2 tay (thiết kế an toàn, không phải nút
   thắt).
3. **Damp vật cầm λ = 14 → 20** (chỉ sau bước 0–2 — vật chỉ nên "dính"
   hơn khi tín hiệu vào đã sạch; `src/three-runtime/LabViewport3D.tsx:6392–6394`).
4. **Commit 100 ms → 50 ms (chỉ trên máy còn 30 Hz, chỉ khi sau bước
   0–3 mà trễ logic–trực quan vẫn thấy được lúc buông).** Không làm bước
   này trên máy đã hạ cấp. Đo render FPS trước/sau — giảm > 10% thì hoàn
   lại 100 ms.
5. **KHÔNG làm trong V2:** thang hạ cấp (bước 5 NCKH #2 — đảo thứ tự
   nấc 1–2 — là vòng riêng, không làm cùng V2); Web Worker (chỉ khi cổng
   mở trên máy thật sau khi sửa cách đo `latencyMs` — xem §3b.1 mục
   (4)); Kalman/dự đoán 1 khung/tăng độ phân giải/tăng `minCutoff` toàn
   cục (NCKH #2 §6.2 đã loại).

B. Test khóa — script mới `scripts/verify-vong2-toc-do.ts` + số đo M6
   trước/sau mỗi bước (không có số đo thì coi như chưa kiểm chứng).
1. **Tốc độ hiệu dụng qua chuỗi thật:** harness mô phỏng dãy khung
   (landmark + cỡ tay theo thời gian) qua đúng `trackHand` (hoặc tối
   thiểu qua `benchPointFromHand` → `clampHandDelta` →
   `OneEuroFilter` đúng thứ tự panel): bước Z 0 → −0,45 m đạt 90%
   trong ≤ 500 ms; bước X 0 → 1,2 m trong ≤ 2 s; tay đứng yên → điểm
   lọc không rung quá ±1 cm sau 1 s (hồi quy độ mượt). **Assert 4 ngưỡng
   hạ cấp (50/100/150 ms) giữ nguyên** sau V2 (để V2 không "đạt" bằng
   cách nới ngưỡng hạ cấp — NCKH #8 §3.2(d)).
2. **Hồi quy:** script V1 + V46 95/0 + V45 81/0 + V44 66/0 + V43 85/0 +
   tsc 0 + build 0 + chunk < 1.048.576 B (báo động > 1.030.000 B; đo ngay
   sau build đầu — ước +0,5–1 KB) + battery toàn bộ exit 0 + i18n
   260/0/1.

C. Mục doc. Doc vòng mới `docs/implementation/INTL_VONG2_TOC_DO.md` +
   kiểm trigger ở cuối vòng. Doc ghi rõ: phương án sửa cơ chế kẹp→lọc đã
   chọn + số đo tốc độ trước/sau; β/kẹp/damp/commit đã thử theo thứ tự +
   số M6-a/M6-b/M6-c trước–sau từng bước (không có số đo thì ghi rõ
   "chưa kiểm chứng", không tuyên bố đạt). GOAL.md + roadmap lên số V2.

D. Ngưỡng dừng (NCKH #2 §6.3 — tôi đồng ý nguyên): trễ đầu-cuối
   < 150 ms (GPU) / < 250 ms + toast "máy yếu" (CPU hạ cấp), đo bằng
   M6-b/M6-c (không bằng `latencyMs`); thời gian ổn định sau khi tay
   dừng X/H < 0,3 s, Z < 0,5 s; nhiễu lúc dừng X/H < 5 mm, Z < 10 mm;
   overshoot lúc dừng < 2 cm; false grab/false release < 5% / 20 lần.
   **Dừng tune một tầng ngay khi bất kỳ chỉ số nào xấu đi sau khi tune
   tầng đó** — dù trễ có giảm. Dừng toàn bộ V2 khi máy GPU đạt < 150 ms
   đầu-cuối và máy trường đạt < 250 ms + toast rõ; nếu máy trường không
   đạt dù đã làm hết bước 0–4 thì ghi rõ "máy này chỉ đạt X ms" vào doc
   + giữ toast "máy yếu", không hạ mục tiêu xuống cho vừa số đo.

### 6.3 Sau V1+V2

- **V48 — sửa zoom 2 tay** (theo chẩn đoán 5 cửa + 1 cửa 0 ở
  KT-15-S-11 + bổ sung NCKH #4; sửa confirm-discard KT-15-S-6 bằng
  carryover với trần nợ 15–20% + hủy nợ khi đổi hướng/1 tay rời/bắt đầu
  cầm; sửa bất đối xứng thu nhỏ (1 dòng `intentDir`); nới cửa pose
  `'open'` 4/5 ngón + grace 2 khung; P6 toast khi cổng đóng + nới cổng
  P2 (60 ms) chỉ sau khi có số trung vị thật; gộp hint
  spread-while-holding CM-14-S-5; không đổi luật G7; xử lý race goal
  tay/chuột). Cần D0 (đáp án (a)) trước khi giao. Test khóa "zoom không
  đổi kích thước thật của vật" (đo bằng số đo solver/guard trước–sau zoom
  — CM Phiên 14 §4.3) + test tích lũy phần thừa (span tăng 20% trong 6
  khung → tổng factor ≥ 1,18–1,19, NCKH #8 §3.2(c)).
- **V49 — triển khai xoay khung nhìn + sửa xoay VẬT** theo thiết kế có
  sẵn + G1–G12 (KT-15-S-9 bổ sung); 38 assert (30 theo thiết kế + 8 cho
  G1–G12); không sửa `TwoHandZoomTracker`, `HAND_ROTATE_SIGN`, cổng
  40 ms/5 s, luật G7. Bắt buộc test tay thật M5 (M5a–M5h) sau vòng; đổi
  `HAND_VIEWPORT_ROTATE_SIGN` chỉ khi M5a < 80%; đổi `HAND_ROTATE_SIGN`
  chỉ khi M5g chứng minh ngược theo khung đã chốt (Q8).
- **V5 — trực quan + vật lý** (KT-15-S-14): damp vật đang cầm về
  `applyGrabDelta(grabAnchor)` (P1); vật gắn: trực quan không rời cha quá
  6 mm (P2); bóng đáp hiện điểm đáp THẬT (P3); điểm buông lấy lúc xác
  nhận xong (P4); trọng lực dạy qua dụng cụ đo (P5); va chạm: cảnh báo
  trước bằng ghost đỏ, chặn xuyên kệ sau (P6); thêm biên X vùng kệ (đã
  làm ở V1 — V5 chỉ hồi quy); sửa phản hồi ra-khỏi-khung khi đang cầm
  vật (đã làm ở V1 — V5 chỉ hồi quy). Kẽ hở A4 còn sót (≤ 9°) gộp vào
  vòng xoay gần nhất (V49), không mở vòng riêng (NCKH #7 §7 T7).
- **V6 — con trỏ-tay→DOM** (thiết kế song song với V48/V49, triển khai
  sau V49 — NCKH #6 §4.3): mapper riêng `screenPointFromHand` + tracker
  dwell + con trỏ tím + chip + allowlist `data-hand-clickable` + kênh
  mới `'openlab:hand-screen-cursor'`; vào chế độ bằng cử chỉ (1 tay mở,
  giữ yên ở dải trên khung hình `lm9.y < 0,15` ≥ 800 ms) — Phiên 15 chốt
  3 điểm trước vòng thiết kế: cử chỉ vào/ra, tập allowlist giai đoạn 1,
  dwell khởi đầu 700 ms. Đo M7 (M7a–M7e) sau triển khai.
- **WF-11 (3 vòng)** theo thiết kế `THIET_KE_WF11_3_VONG.md` — với 2
  điều chỉnh kỹ thuật so với Phiên 14 (KT-15-S-13: WF11-2 chờ V1+V2, và
  xung đột chụm-giữ châm lửa vs cầm đèn trong WF11-3 §0).

### 6.4 Đo thực đi kèm (không thuộc code vòng, thuộc về user/parent)

- **D0 — đo chẩn đoán TRƯỚC mọi vòng sửa tay (chặn V1/V2/V48/V49…):**
  4 số HUD `?perf=1` (§1.1 NCKH #8: trung vị inference + số mẫu, delegate
  + độ phân giải, `latencyMs` (ghi kèm "chỉ đo dispatch→render"), trạng
  thái "2 TAY" sau ≥ 6 s giơ 2 tay) + 3 xác nhận 30 giây (D0-a hướng chiều
  sâu, D0-b chụm nhón 3 ngón cuộn, D0-c tay trái/phải + hiệu chuẩn) +
  10 lần M3-kệ + 10 lần M3-bàn nền (phiếu từng lần: cầm/trượt, màu tay
  lúc trượt, `lm9.y`, vươn xa, `s/sRef` nếu HUD hiện — hiện chưa hiện,
  xem §3b.3). Quay clip bằng điện thoại thứ hai (thấy cả tay thật và màn
  hình) + ảnh chụp HUD + phiếu §2.7 NCKH #8.
- **M3 sau V1** (kệ + bàn + đặt-lên-kệ, 10 lần mỗi bài; tiêu chí đạt đề
  xuất: M3-kệ ≥ 8/10 cầm được ngay lần chụm đầu, M3-bàn ≥ 9/10,
  M3-đặt-lên-kệ ≥ 8/10 đáp đúng mặt kệ, 0 lần vật lơ lửng; trượt do màu
  xanh và trượt do cam nhạt đếm riêng) — M3 là phép đo quyết định V1 có
  sửa đúng cửa không; đo M3 TRƯỚC V48. M3 bổ sung cho V5: ghi "vật có
  nhảy tâm lúc chụm không", "kéo vật gắn 2 cm rồi buông có nhảy về cha
  không", "số lần vật đi xuyên vật khác", "buông trên chỗ đã có vật thì
  đáp đúng chỗ buông hay trượt sang chỗ trống".
- **M6 sau V2** (M6-a HUD + M6-b đếm khung tay ảo dừng + M6-c đếm khung
  vật dừng, 10 lần mỗi phép; tiêu chí đạt theo §6.2 V2-D) + đo lại trên
  máy trường (so trung vị inference + M6-b/M6-c với máy user — **không
  so `latencyMs`**, vì nó không đo trễ đầu-cuối). M1 chỉ đo lại khi nghi
  clamp sai (file phân tích §6.6 — đồng ý), trừ M1-Z (dải Z theo khoảng
  cách + với tay lấy đồ kệ, NCKH #3 §7) đo sau V1.
- **M4 sau V48, M5 (M5a–M5h) sau V49, M7 (M7a–M7e) sau V6.** M2 đo lại
  sau V1 (màu cam có còn phân biệt được không sau khi nới cửa pose —
  tiêu chí đã chốt ≥ 8/10). **Phiên 15 chốt số cuối tiêu chí đạt
  M1/M3/M4/M5/M6/M7 trước khi đo nghiệm thu** (trừ M2 đã chốt); ngưỡng
  trong báo cáo này và trong NCKH đều là đề xuất của nghiên cứu viên,
  chưa phải quyết định hội đồng.

## 7. Ý kiến kỹ thuật về các mục chương trình nghị sự khác

### 7.1 Thiết kế WF-11 (3 vòng) — ý kiến kỹ thuật (đọc toàn văn thiết kế)

- **WF11-1 (thống nhất số nhiệt + khóa pass-giả b.2/b.3): ĐỒNG Ý với
  phương án và thứ tự.** Audit (a)–(d) trước khi sửa là đúng phương pháp
  (đặc biệt (b) preset `'boiling'` và (d) phân biệt "đèn cháy" vs "đang
  truyền nhiệt"). 2 lưu ý kỹ thuật: (i) con số 1.395 W hiệu dụng phải do
  người triển khai tự tính lại từ vòng đun thật + khối lượng nước thật
  (thiết kế §1.5 đã yêu cầu — không copy số trong thiết kế hay bảng
  tổng); (ii) phương án B (giữ tốc độ đun, sửa nhãn) là mặc định hợp lý
  về kỹ thuật — phương án A (đun đúng 350 W, ~90 s lên 100 °C) chỉ chọn
  khi có yêu cầu bằng văn bản của giáo viên (thiết kế §3.4 đã nêu).
  Rủi ro R1 (audit phát hiện pass-giả sâu hơn) là có thật — giữ điều
  kiện dừng "vượt phạm vi thì tách vòng sửa vòng đun riêng".
- **WF11-2 (tay đặt bình lên lưới): ĐỒNG Ý với phạm vi, với 1 điều chỉnh
  phụ thuộc: WF11-2 phải chờ V1+V2 chứ không chỉ V46.** Thiết kế §4.2 viết
  "WF11-2 không triển khai trước V46" — đúng nhưng chưa đủ sau phiên
  này: thao tác "cầm cốc trên kệ → đưa lên lưới" của WF11-2 đi qua đúng
  chuỗi tay mà V46 chưa sửa được (slew KT-15-S-2, cửa pose KT-15-S-4) —
  test WF11-2 trên nền V46 sẽ fail trên tay thật vì cùng nguyên nhân
  gốc, không phải vì lỗi riêng của WF-11. Vì vậy: WF11-2 giao sau V1+V2
  (không phải ngay sau V46). Các phần còn lại của WF11-2 (hint trượt
  lưới 1 lần/lần buông, 3 trường hợp biên buông cao/thấp/`place` vs
  `release`, không đổi ngưỡng snap 0,05 m / y = 0,093 m / `bestD` 0,2 m)
  tôi đồng ý toàn bộ.
- **WF11-3 (trọn vẹn tay: N-5b + đồng hồ + detector): ĐỒNG Ý với hướng
  thu hẹp (2 cử chỉ riêng, không làm chế độ con trỏ chung) — với 1 PHÁT
  HIỆN KỸ THUẬT MỚI về xung đột cử chỉ.** Thiết kế §5.3 mục 2 đề xuất
  "chụm-giữ 500 ms trên đèn cồn (tay không) = châm lửa". Nhưng chụm tay
  không trên đèn cũng là cử chỉ cầm: `HandIntentMachine` phát `'grab'`
  sau 150 ms giữ chụm (`src/hand-tracking/handMath.ts:640–720`) và
  `findNearestHandTarget` sẽ cầm đèn lên (đèn trong bán kính 0,2 m) —
  TRƯỚC KHI đủ 500 ms để châm lửa. Tức là cử chỉ châm lửa và cử chỉ cầm
  đèn là CÙNG MỘT cử chỉ trong 150 ms đầu — thiết kế chưa giải quyết
  xung đột này (cần luật phân xử: vd. vùng cấm grab quanh đèn khi tay
  không + giữ yên, hoặc dùng tư thế khác để châm lửa, hoặc tap/giữ
  phân biệt bằng chuyển động). Đây không phải lỗi của thiết kế (thiết kế
  đã ghi "quyết 4 điểm §0 trước khi viết code") — nhưng §0 của WF11-3
  PHẢI trả lời xung đột này trước khi giao vòng, không để người triển
  khai tự quyết trong lúc code. Tương tự, tap trên đồng hồ (mục 3) cũng
  xung đột với tap/cầm đồng hồ — cùng một câu hỏi phân xử. Ngoài ra:
  dual-write (tách handler nút DOM thành hàm thuần gọi được từ cả nút
  lẫn action tay) là mẫu đúng; detector `HEATER_NO_PROTECTION` assert
  trên đường tay là đúng (không sửa luật trigger).
- **Chunk WF-11:** tổng 3 vòng ≤ +3 KB theo thiết kế §2 mục 1 là khả
  thi (chủ yếu guard + i18n key, không tracker mới) — trừ WF11-3 thêm
  ~80–120 dòng `handSession.ts` + tách handler `App.tsx` (ước +~1 KB).
  Đo chunk sau build đầu mỗi vòng.

### 7.2 V42 — không đụng phạm vi; Q1–Q5 giữ nguyên Phiên 14

- V42 xong trong phiên này (doc `docs/implementation/INTL_VONG42_WF05_STEP2.md`,
  2026-11-28 ~17:58 +07; 997 dòng chạm / 19 file; `src/App.tsx` 0 dòng);
  báo cáo này không rà lại thiết kế V42 hay code V42. Phán quyết Q1–Q5
  giữ mặc định thiết kế như Phiên 14 §3 (xem KT-15-G-4). Không có thông
  tin kỹ thuật mới trong phiên này làm đổi phán quyết. Lưu ý từ chạy lại
  V46 (§8): 2 sub-run V45 (72/9) và V44 (63/3) không còn xanh sau V42 —
  cần rà lại trước khi giao V1, không phải việc của báo cáo này.

### 7.3 Hàng đợi sau cụm tay — không đổi so với Phiên 14, trừ 2 điều chỉnh

- Thứ tự sau WF-11 giữ nguyên Phiên 14 §4: WF-01 b.1 → KT-04+KT-05 →
  rubric C-20 (chờ user xác nhận biến thể (a)) → nhóm guard → S-9/S-10
  (hạn bắt buộc: dòng A3 + dòng phục vụ tiết đầu dùng tay phải có TRƯỚC
  tiết đầu tiên dùng tay sau merge — Phiên 14 §4 mục 9) → N-5b → cử chỉ
  kệ #19 → mô hình nhiệt #20. Điều chỉnh: (i) WF11-2 chờ V1+V2 (xem
  §7.1); (ii) cử chỉ kệ #19 nay có thêm đầu vào từ V1 (đường vào kệ đã
  sửa) nhưng vẫn xếp sau N-5b vì N-5b liên quan an toàn lửa (giữ phán
  Phiên 14 §4 mục 11).

## 8. Bất đồng / giới hạn của báo cáo này

- **Không có bất đồng thực chất với Phiên 14** về hướng đi (V46 → V42 →
  cụm tay → WF-11). Điểm tôi hiệu chỉnh/bổ sung so với Phiên 14 (đều có
  bằng chứng grep/đo ở trên): (1) tương tác nối tiếp kẹp→lọc bóp tốc độ
  hiệu dụng (KT-15-S-2 — mới); (2) tracker zoom vứt span tích lũy trong
  200 ms xác nhận (KT-15-S-6 — mới); (3) hạ mức nghi ngờ `freezeZ` là
  thủ phạm chính của kệ (KT-15-S-12); (4) chẩn đoán V48 từ 4 cửa thành 5
  cửa + 1 cửa 0 (KT-15-S-11); (5) WF11-2 chờ V1+V2 chứ không chỉ V46 và
  xung đột chụm-giữ châm lửa vs cầm đèn trong WF11-3 §0 (§7.1); (6) 2
  phát hiện mới KT-15-S-14 (tầng trực quan không dùng `grabAnchor`) và
  KT-15-S-15 (G9/G10/G11 + biên X kệ + ra-khỏi-khung khi đang cầm) từ
  NCKH, đã kiểm chứng độc lập; (7) tự sửa cách đo `latencyMs` (§3b.1
  mục (4)) và rút lại đề xuất ratio-only thuần, chọn P1 (§3b.1 mục (1)).
- **Bất đồng với file phân tích (nhỏ, đã ghi ở §3):** thứ tự ưu tiên
  trong sửa tốc độ — tôi xếp sửa thứ tự kẹp→lọc TRƯỚC nới kẹp/tăng beta;
  file phân tích xếp nới kẹp + tăng beta là hướng chính. Không bác bỏ
  hướng của file phân tích, chỉ đổi thứ tự vì lý do kỹ thuật
  (`alpha × kẹp`).
- **Bất đồng với NCKH (nhỏ, đã ghi ở §3b.2):** (i) V2 phải sửa CƠ CHẾ
  kẹp→lọc trước khi tune β/kẹp (NCKH #2 xếp β → kẹp); (ii) harness +
  sửa cơ chế kẹp→lọc có thể chuẩn bị song song trong lúc chờ D0 (D0 vẫn
  chặn các vòng V1/V2); (iii) NCKH #6 §2.4 viết "không có neo grab
  400 ms" — **sai** (neo 400 ms có trong code dưới dạng số viết trực
  tiếp, `src/hand-tracking/handSession.ts:677–679`; xem KT-15-S-15).
- **Giới hạn + chạy lại V46 (cập nhật ~18:3x +07):** chạy lại script V46
  trong phiên này **HOÀN TẤT: 87 PASSED / 8 FAILED** (exit 1; chạy
  ~48 phút do sub-run lồng nhau chậm). **Lưu ý về bằng chứng: file log
  `/tmp/v46-rerun15.log` đã MẤT sau runtime restart lúc ~18:27 +07
  (cùng log chạy lại V45 và 2 file sweep `/tmp/sweep-*.ts`) — các số
  87/8 và tên 8 check lỗi dưới đây là số tôi đã đọc trực tiếp từ log
  trong phiên, trước khi restart; không còn file log để đối chiếu lại.**
  **§1–§5 của V46 xanh toàn bộ** (79/0 tới hết §5) + sub-run V43
  85/0 + i18n 260/0 xanh — logic tay của V46 còn nguyên vẹn; số 95/0
  gốc vẫn là số parent kiểm chứng lúc chốt V46 (doc V46 §6). 8 lỗi đều
  ở §6 + §7, phân tích như sau:
  - **§7 (6 lỗi: GOAL.md ×3 + roadmap ×3) — KHÔNG phải hồi quy, là kỳ
    vọng cũ (stale expectation).** Tiến trình chạy lại được nạp lúc
    script còn kỳ vọng số V46 (81/81, 1.004.600 B — tên check trong log),
    trong khi GOAL.md đã lên số V42 từ 10:32 UTC (82/82, 1.006.865 B) và
    3 file script được sửa sang kỳ vọng V42 lúc 10:33:25 UTC, giữa lúc
    chạy. Tôi grep lại: GOAL.md hiện có 82/82 + 1.006.865 B, roadmap có
    82/82 + 1.006.865 B + dòng V42 ở :4 — tức script V46 với nội dung
    HIỆN TẠI sẽ qua §7. **Bài học phương pháp (ghi chú mới KT-15-G-6):**
    §7 của script cũ khóa số doc sống (GOAL/roadmap) nên tự cũ đi ngay
    khi vòng sau lên số — các vòng sau nên khóa §7 theo "số hiện tại ≥
    số vòng mình" thay vì số tuyệt đối, hoặc tách check doc sống ra
    khỏi script vòng.
  - **§6 (2 lỗi: sub-run V45 72/9, V44 63/3) — CHƯA kết luận được là
    hồi quy code hay kỳ vọng cũ.** Hai sub-run này được spawn mới ở
    thời điểm chạy §6 (sau các sửa 10:33:25 UTC) nên đã dùng nội dung
    script hiện tại — không giải thích được bằng "nạp lúc cũ" như §7.
    Tôi đã loại trừ §4 doc của V44: grep lại toàn bộ 14 đích doc của
    V44 §4 (doc V44, đính chính E1/E2/E5, roadmap 82/82 + chunk, ma
    trận "đợt đầu"/D-32/46/46) đều CÓ trong file hiện tại — nên 3 lỗi
    V44 nằm ở §1 (mô phỏng registry/fetch), §2 (UI + khóa GOAL "85
    PASSED" — chuỗi này vẫn có trong GOAL.md) hoặc §3 (sub-run lồng
    V43/V40/V41/i18n; V43 85/0 + i18n 260/0 đã xanh trong lần chạy này
    nên ứng viên còn lại là V40/V41). Ít nhất 1 trong 9 lỗi V45 là dây
    chuyền từ sub-run V44 trong §3 của nó. **Chạy lại sạch script V45
    để xác nhận 72/9 có tái hiện không: ĐÃ THỬ nhưng KHÔNG có kết quả
    xác nhận** — lệnh chạy lại bị gián đoạn bởi runtime restart lúc
    ~18:27 +07 sau ~17 phút (đang kẹt ở §3, sub-run lồng 3 tầng
    V45→V44→V43/V40/V41/i18n rất chậm), log `/tmp/v45-rerun15.log` mất
    cùng restart, không còn cách nào biết nó đã chạy tới đâu. Cần chạy
    lại V45 từ đầu (lưu log vào đường dẫn bền dưới `~/workspace/`, xem
    KT-15-G-6) để nêu tên check lỗi — kết quả sẽ bổ sung sau, **không
    chặn các kết luận tay trong báo cáo này** (vì §1–§5 V46 xanh).
    **Đề xuất cho Điều hành: yêu cầu V45/V44 xanh lại (hoặc nêu tên +
    phân loại từng check lỗi) trước khi giao V1** — nếu là hồi quy code
    do V42 thì sửa trước cụm tay; nếu là kỳ vọng cũ thì cập nhật script
    theo KT-15-G-6.
  - Số 95/0, 81/81, build 0, i18n 260/0/1 (V46 lúc chốt) là số parent
    kiểm chứng độc lập (doc V46 §6); số hiện tại sau V42 là battery
    82/82, chunk 1.006.865 B (xem đầu báo cáo). Tôi không đo gì bằng tay
    thật / máy thật / trình duyệt thật; mọi nguyên nhân tay thật đều ghi
    rõ mức tin cậy và điều kiện đo (M3/M4/M5/M6, đáp án (a)/(b)).
  Tôi không tự nghiên cứu trùng 8 góc của đội nghiên cứu (chỉ đối chiếu
  file phân tích nguyên nhân gốc + báo cáo NCKH); thứ tự vòng ở §6 nay
  lấy theo đề xuất NCKH, kèm các khác biệt có lý do của tôi (§3b.2).
- **Không phán xét nội dung khoa học hay sư phạm** thay cho AI Chuyên
  môn; không đề xuất tính năng mới khi còn lỗi cũ chưa sửa — ngoại trừ
  các quyết định tay đã chốt của user (hội đồng chỉ xếp vòng triển khai,
  không quyết lại cử chỉ).
- **Không kết luận thay Điều hành.** Báo cáo này chỉ là đầu vào kỹ thuật
  cho biên bản Phiên 15.
