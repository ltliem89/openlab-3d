# BÁO CÁO NCKH — Điều khiển vật thể + điều khiển không gian mô phỏng bằng tay

- Ngày: 28/11/2026. Đội: 8 nghiên cứu viên song song + 1 điều phối viên.
- Nền tảng: `PT_NGUYEN_NHAN_TAY_THAT_V46.md` (418 dòng, phân tích nguyên nhân gốc
  sau test tay thật lần 2 trên bản V46) + `HAND_ROADMAP_IRONMAN.md` +
  `INTL_VONG46_TAY_T1.md` + `THIET_KE_XOAY_KHUNG_NHIN_2_TAY.md` + biên bản Phiên 14.
- Phương pháp cả đội: chỉ đọc code/doc thật, trích file:dòng; chỉ viết tài liệu
  mới; không sửa code/script; không chạm V42 đang chạy.
- Tổng: 8 file nghiên cứu, 4.210 dòng, cộng file này.

| # | File nghiên cứu | Dòng | Góc |
|---|-----------------|------|-----|
| 1 | `NCKH_TAY_CAM_NAM.md` | 529 | Cầm nắm: chụm → cầm → giữ → buông |
| 2 | `NCKH_TAY_TOC_DO.md` | 332 | Tốc độ & độ trễ di chuyển |
| 3 | `NCKH_TAY_CHIEU_SAU.md` | 786 | Chiều sâu: map độ to tay → Z |
| 4 | `NCKH_TAY_ZOOM.md` | 564 | Zoom 2 tay |
| 5 | `NCKH_TAY_XOAY_KHONG_GIAN.md` | 857 | Xoay không gian: xoay VẬT vs xoay KHUNG NHÌN |
| 6 | `NCKH_TAY_DIEU_HUONG_KHONG_GIAN.md` | 309 | Điều hướng không gian mô phỏng |
| 7 | `NCKH_TAY_VAT_LY_THOAT_TAC.md` | 226 | Vật lý thao tác vật thể |
| 8 | `NCKH_TAY_DO_THUC.md` | 607 | Đo thực & kiểm chứng tay thật |

## §0. Kết luận ngắn

**Không phải 1 lỗi, mà là 4 cơ chế khác nhau cùng hỏng** (kết luận của file
phân tích nguyên nhân gốc, đội này xác nhận và đào sâu thêm): kiểm định tổng
hợp V46 mù đúng 3 chỗ — tự điền tỉ lệ cỡ tay, tự điền tư thế ngón lý tưởng,
không đo tốc độ/trễ trên máy thật — nên 95/0 vẫn pass trong khi tay thật fail
cả 4 điểm user phản hồi. Đội này tìm thêm **7 cửa/lỗ mới** mà file phân tích
chưa có: tap cướp grab (G9), điểm tay trễ pha tới `findNearest` (G6), vật cầm
bị kẹp Z −0,385 m (G11), vị trí kệ hiển thị lệch logic 0,16 m (G10), tầng
trực quan không dùng `grabAnchor` (vật nhảy tâm 20 cm), zoom mất mát lớn nhất
ở 200 ms chờ xác nhận (không phải kẹp ±3%), và vùng kệ logic không có biên X.

Quy tắc vàng rút ra cho mọi vòng sửa tay sau này: **sửa 1 cửa không đủ** —
điểm (1) "không lấy được đồ kệ" cần sửa cùng lúc cửa pose + đường tới kệ;
điểm (4) "xoay/phóng to yếu" cần đo cổng 2 tay trước rồi mới bàn gain;
điểm (2) "di chuyển chậm" là tổng 4 tầng, không có "một hằng sửa là xong".

---

## §1. 8 phát hiện gốc hàng đầu (xếp theo độ chắc chắn)

| # | Phát hiện gốc | Điểm user | Độ chắc chắn | Bằng chứng mạnh nhất | Nguồn |
|---|---------------|-----------|--------------|----------------------|-------|
| 1 | **Cửa pose 'pinch' loại chụm thật** — bắt 3 ngón giữa/áp út/út XÒE; tay thật nhón đồ thì 3 ngón cuộn → pose `'other'`, `HandIntentMachine` không bao giờ vào `'grab-intent'` dù tỉ lệ chụm đã đạt 0,20 | (1) không lấy được đồ kệ (+ cầm nắm khó nói chung) | **Cao** | `handMath.ts:463` (`pinchRatio < 0,30 && middleExt && ringExt && pinkyExt`); `handMath.ts:710` đòi `pose === 'pinch'` | PT §1.3 + #1 |
| 2 | **Tới kệ cần s/sRef ≤ 0,497 — ngoài tầm với thực tế** — tay phải xa camera gấp ~2 lần khoảng cách hiệu chuẩn (~121 cm); dải cao kệ [0,05, 0,25] m kéo ngược tư thế với tay; dải Z thực tế của tư thế ngồi chỉ 0,352 m / 0,975 m sâu bàn (36%) | (1) không lấy được đồ kệ + (3) di chuyển hẹp | **Cao** | `handMath.ts:347-350` (`Z = ln(s/sRef)×0,63`); `SHELF_SNAP_Z_M = −0,44`; script V46 tự điền s/sRef = 0,49 (`verify-vong46-tay-t1.ts:235`) | PT §1.2 + #3 |
| 3 | **Cổng 2 tay (trung vị inference < 40 ms trong 5 s) có thể chưa từng mở trên máy user** → zoom + xoay 2 tay chết hẳn, không phải yếu; có vùng chết 40–50 ms: máy chạy 1 tay hoàn hảo ở 30 fps nhưng bị cấm 2 tay vĩnh viễn | (4) xoay/phóng to yếu | **Cao** (cổng đóng) | `handMath.ts`: `TwoHandGate`, `HAND_TWO_HANDS_GATE_MEDIAN_MS = 40`; test lần 1 "không phóng to được bằng 2 tay" khớp cổng đóng | PT §4.1 + #4 |
| 4 | **Trễ cộng dồn ~300–500 ms qua 5 tầng** — One Euro X 1,0 Hz / Z 0,5 Hz (beta = 0) + kẹp tốc độ tay 1,0 m/s + commit vị trí vật thưa 100 ms (+ inference chưa đo, có thể đã rơi nấc 15 Hz); **`latencyMs` trên HUD không đo trễ thật** — chỉ đo dispatch cursor → render tay ảo (thường < 16 ms), bỏ qua đúng 4 tầng nặng nhất | (2) di chuyển chậm | **Cao** | `HandCameraPanel.tsx:164-166` (Z 0,5 Hz); `handMath.ts:301-302` (1,0 m/s); `handSession.ts:671` (commit 100 ms); `LabViewport3D.tsx:6362` (latencyMs chỉ tới render) | PT §2 + #2 + #8 |
| 5 | **Zoom mất mát lớn nhất là 200 ms chờ xác nhận, không phải kẹp ±3%/khung** — mở tay nhanh +20% trong 0,2 s thì giữ được đúng 1,00× (mất toàn bộ) vì `lastSpan` đã cập nhật theo span thật trong lúc chờ; kẹp ±3% chỉ mất thêm 0,5–17,3%; cửa pose `'open'` bắt cả 5 ngón xòe nên tay thật xòe rộng hay cuộn ngón út/áp út là rớt về `'other'`, mất trắng đồng hồ 200 ms | (4) phóng to yếu | **Cao** | `handMath.ts`: `TwoHandZoomTracker`, `HAND_ZOOM_CONFIRM_MS = 200`, kẹp 0,97–1,03; `classifyFingerPose` `:449–467`; script V27 chưa từng kiểm pose xòe-thật, chỉ truyền `bothOpen=true` | #4 |
| 6 | **Xoay VẬT vứt bỏ cử chỉ vặn nhanh + dấu chưa xác minh** — kẹp ±3°/khung: vặn 10°/khung × 6 khung (định quay 60°) chỉ giao 18° (mất 70%); vặn chậm 0,5°/khung mất 100% vì `prevPsi` cập nhật trước vùng chết 1° nên không tích lũy; `HAND_ROTATE_SIGN = −1` là ước lượng, chuỗi dấu trong code mâu thuẫn với thiết kế GĐ5 §2.2 — phải chốt khung tham chiếu trước khi đo | (4) xoay yếu | **Cao** (kẹp) / **Trung bình** (dấu) | `handMath.ts`: `TwoHandRotateTracker`, `HAND_ROTATE_MAX_DEG_PER_FRAME = 3`, `HAND_ROTATE_DEADZONE_DEG = 1`; `HAND_ROTATE_SIGN = −1` + comment "ước lượng ban đầu" | PT §4.3 + #5 |
| 7 | **Tầng trực quan KHÔNG dùng `grabAnchor` — vật nhảy tâm tới 20 cm lúc cầm và nhảy về lúc buông**; script V46 chỉ khóa tầng logic nên mù hoàn toàn chỗ này; **không có luật va chạm nào** lúc cầm/lúc rơi (vật xuyên qua vật khác, thành bình, mặt kệ); dt rơi kẹp 0,05 s làm vật rơi chậm gấp đôi trên máy 10 fps, trộn lẫn với hiệu ứng preset Mặt Trăng | (1) cầm nắm khó + cảm giác vật "nhảy" | **Cao** | `LabViewport3D.tsx:6383–6395` (damp về `heldPoint` thô) vs `applyGrabDelta` (`handMath.ts:473` giữ offset lúc chụm); `handSession.ts:694–708` (mắt thấy rời cha từ 6 mm, logic vẫn gắn tới 3 cm) | #7 |
| 8 | **Chuỗi cầm nắm còn 4 cửa phụ cùng đóng trên tay thật** — **G9 tap cướp grab**: chụm < 400 ms + đứng yên < 6 mm → máy ý định phát `'tap'` thay vì `'release'`, nhánh `'tap'` không xóa `grab`/`holding` nên vật "dính ma" theo tay dù tay đã mở; **G6 điểm tay trễ pha**: tay đã tới kệ nhưng điểm qua kẹp tốc độ + One Euro Z 0,5 Hz còn ở ~−0,30 m nên `isShelfZone` (đòi Z ≤ −0,40 m) vẫn đóng ~0,3–0,5 s đầu; **G11 vật cầm bị kẹp Z ≈ −0,385 m** (cốc sâu 10 cm) trong khi tay ở −0,450 m → vật nhảy 6,5 cm lúc cầm/buông; **G10 vị trí kệ hiển thị lệch logic tới 0,16 m**; cộng thêm **vùng kệ logic không có biên X** (`isShelfZone` chỉ kiểm Z + cao, tay ở X = ±1,20 vẫn tính "ở kệ" dù kệ render chỉ rộng |X| ≤ 0,69 m) và **phản hồi ra-khỏi-khung chết khi đang cầm vật** (khối `!lostShown && idle` ở `HandCameraPanel.tsx:590` chặn viền đỏ + toast) | (1) không lấy được đồ kệ + (3) | **Cao** | `handMath.ts` (máy ý định, `clampToBench`); `App.tsx:1732–1762` (reconcile xếp lại `slotX`); `HandCameraPanel.tsx:590` | #1 + #6 |

Lưu ý chéo giữa các phát hiện: #1 và #2 cùng gây điểm (1) — sửa chỉ một cửa
thì tay vẫn không lấy được đồ kệ. #3 và #6 cùng gây điểm (4) — phải đo cổng
trước rồi mới bàn gain. #4 là nguyên nhân duy nhất của điểm (2) nhưng là tổng
của 4 tầng. #5 (dấu map chiều sâu ngược trực giác user: tay to ra → Z+ về phía
người xem, user nói "đưa vào = đi sâu Z−") ở mức **Trung bình** — cần thí
nghiệm 30 giây xác nhận trước khi lật dấu, và lật dấu một mình chỉ đổi đầu
kẹt chứ không mở dải (xem #3). Xoay khung nhìn = **0 code** (chưa có
`rotateViewport`) — không phải "yếu", và chế độ con trỏ-tay→DOM cũng = **0
code** (grep `elementFromPoint` = 0; `'openlab:hand-cursor'` chỉ 1 listener).

## §2. Thứ tự vòng sửa đề xuất (Phiên 15 gán số)

V42 đang làm cứ chạy xong vòng này rồi chuyển toàn lực sang cụm tay theo thứ
tự dưới đây. Thứ tự này khác thứ tự cũ (V48 → V49) ở chỗ: **đo chẩn đoán và
vòng cầm-nắm kệ phải đi trước V48/V49**, vì không cầm được vật thì zoom/xoay
đo trên tay không cầm vật cũng vô nghĩa, và không có số đo cổng/trễ thì mọi
tune gain đều đoán mò.

| Thứ tự | Vòng | Nội dung (tóm tắt — chi tiết trong file nghiên cứu tương ứng) | Vì sao ở vị trí này |
|--------|------|---------------------------------------------------------------|---------------------|
| 0 | **Đo chẩn đoán D0 (không phải vòng code)** | 4 số HUD `?perf=1` (trung vị inference, delegate + độ phân giải, `latencyMs`, trạng thái "2 TAY") + thí nghiệm chiều sâu 30 giây (đưa tay lại gần camera, tay ảo đi về phía bạn hay đi sâu vào trong?) + chụm nhón 3 ngón cuộn + 10 lần M3 nền | Không có 4 số này thì không phân biệt được cổng 2 tay đóng / nấc hạ cấp / trễ do code — mọi tune sau đó đều đoán mò (#8). D0 chặn mọi vòng sửa tay, không phải việc "làm sau cũng được" |
| 1 | **Vòng cầm-nắm kệ** | Nới cửa pose tại đúng lối vào `HandIntentMachine` bằng 1 hàm thuần `isGrabPinch()` dùng chung (tỉ lệ chụm < 0,30 VÀ ≥ 1 trong 3 ngón giữa/áp út/út xòe VÀ không phải nắm đấm) — không sửa `classifyFingerPose` dùng chung để khỏi nới luôn cửa xoay 2 tay; dính kệ theo X (tay trong 0,20 m X của một vật kệ thật — X là trục tin cậy nhất) + cao nới [0,05, 0,25] → [0,03, 0,32] m; miễn trừ bước dính/rời kệ khỏi lọc Z + kẹp tốc độ; sửa G9 (tap cướp grab), G6/G11/G10; test khóa T-1–T-11 với fixture chụm-thật (3 ngón cuộn) | Chặn nhất: học sinh không cầm được vật thì mọi vòng khác vô nghĩa; #1 + #2 cùng gây điểm (1) nên phải sửa cùng một vòng, tách ra sẽ tốn thêm một vòng battery mà vẫn fail |
| 2 | **Vòng tốc độ (trễ)** | Đo trước bằng HUD + M6, rồi tune theo thứ tự: β One Euro (X/H = 1,0, Z = 0,5, kèm trần cutoff 4/3 Hz) → kẹp tốc độ 1,0 → 1,5 m/s → damp vật λ = 14 → 20 → commit 100 → 50 ms; mỗi bước đo lại; ngưỡng dừng: trễ đầu-cuối thật < 150 ms (GPU) / < 250 ms + toast "máy yếu" (CPU hạ cấp) | #4 là tổng 4 tầng — tune phải theo thứ tự đo được, không tune mò; xong vòng này thì cảm giác "chậm" hết trước khi đo zoom/xoay (nếu không, số đo M4/M5 sẽ nhiễu trễ) |
| 3 | **V48 — zoom 2 tay (SỬA, không thiết kế lại)** | Đo cổng trước bằng `?perf=1`; nếu cổng đóng thì nới cổng (đề xuất < 60 ms) + toast báo máy chưa đủ nhanh; nếu cổng mở thì sửa luật mất mát bằng tích lũy phần thừa (carryover, trần nợ 15–20%, hủy khi đổi hướng) kèm sửa bất đối xứng thu nhỏ (đặt `intentDir` theo hướng đầu tiên); nới cửa pose `'open'`; không tăng kẹp lên ±6% một mình (không sửa được bệnh mở-nhanh-1-nhịp); test khóa M4 + cam kết "zoom không đổi kích thước thật của vật" đo bằng solver/guard trước–sau | Phiên 14 đã chốt V48 sau V42; thứ tự chẩn đoán bắt buộc (cổng → tracker → viewport) vẫn đứng; đi sau vòng 1–2 vì zoom đo trên tay đã cầm được vật và đã đủ nhanh mới có nghĩa |
| 4 | **V49 — xoay khung nhìn + sửa xoay VẬT** | Triển khai xoay khung nhìn theo thiết kế có sẵn (671 dòng): zero `P` lúc vào intent (ghi `P₀` khi 2 tay vừa mở đủ điều kiện, dùng `P − P₀`), tính `P` từ cỡ tay thô `s` của cả 2 tay (lọc One Euro riêng trên `P` đã trừ, không dùng `point.z` đã qua lọc 0,5 Hz hay dính kệ), khóa chéo theo thứ tự vượt ngưỡng thay vì thứ tự hết 200 ms xác nhận; sửa xoay vật: tăng kẹp lên ±5°/khung + xác minh dấu `HAND_ROTATE_SIGN` bằng tay thật (chốt khung tham chiếu trước khi đo M5g); test khóa phân biệt 3 cử chỉ (F1–F10) + giao thức M5 siết lại (M5a–M5h) | Thiết kế xoay khung nhìn đã có sẵn, chỉ việc làm; nhưng 3 lỗ hổng (P₀, khóa chéo, ratchet ±120°/phiên) phải sửa ngay trong lúc triển khai, không thì mọi số đo M5 về chiều và ưu tiên đều nhiễu; xoay vật sửa cùng vòng vì cùng họ kẹp/gain 2 tay |
| 5 | **Vòng trực quan + vật lý thao tác** | Tầng trực quan damp vật đang cầm về `applyGrabDelta(grabAnchor)` thay vì `heldPoint` thô (truyền anchor qua event `hand-grab-state`), test khóa T1 (chụm lệch tâm 15 cm thì trực quan và logic chênh < 1 cm suốt lần cầm, buông không nhảy > 1 cm); thêm biên X cho vùng kệ; sửa phản hồi ra-khỏi-khung chạy cả khi đang cầm vật (`HandCameraPanel.tsx:590`); luật va chạm tối thiểu / R10; A4 còn sót tối đa 9° khi đích xoay biến mất | Sửa sau vòng 1–4 vì đây là lớp "đúng" trên nền cầm/zoom/xoay đã chạy được; làm trước cũng được nhưng test khóa của nó cần cầm nắm đã ổn định |
| 6 | **Vòng con trỏ-tay→DOM (thiết kế trước, triển khai sau V49)** | Thiết kế song song với V48/V49 (không gộp vào V49): cử chỉ vào bằng tay giữ ở dải trên khung ≥ 800 ms, map toàn cửa sổ, dwell 700 ms + chụm, nam châm 24 px, vùng chết 12 px, con trỏ tím, allowlist `data-hand-clickable`; triển khai sau V49; đo M7 mới | Tính năng chưa tồn tại (0 code) — không thể "mở rộng clamp" mà tới được nút bấm; cần thiết kế riêng rồi mới làm, và cần Phiên 15 chốt các số khởi đầu (dwell/nam châm/cử chỉ vào) trước khi triển khai |

## §3. Cái gì cần đo thực TRƯỚC khi sửa (chặn mọi vòng sửa tay)

Lấy từ `NCKH_TAY_DO_THUC.md` §1–§4 + PT §6 (giao thức D0 + M1–M6):

1. **D0 — đo chẩn đoán, bắt buộc trước mọi vòng sửa:** 4 số HUD `?perf=1`
   (trung vị inference, delegate + độ phân giải video, `latencyMs`, trạng
   thái panel có hiện "2 TAY" không) + 3 xác nhận 30 giây (hướng chiều sâu:
   đưa tay lại gần camera thì tay ảo đi về phía bạn hay đi sâu vào trong?
   chụm nhón đồ: 3 ngón giữa/áp út/út xòe hay cuộn? 10 lần M3 nền).
   **Chưa có 4 số này thì không phân biệt được cổng đóng / nấc hạ cấp /
   trễ do code.**
2. **HUD thiếu đúng 3 số mà giao thức đo cần** (ghi ước lượng bằng mắt tạm
   thời, bổ sung HUD trong vòng sửa gần nhất): `s/sRef` lúc ở kệ, span 2 tay
   lúc zoom, hiệu vi phân độ sâu `P` lúc xoay khung nhìn.
3. **M1–M6 đo sau vòng sửa tương ứng** (M1 full-frame, M2 cam khi chụm, M3
   cầm nắm + di chuyển, M4 zoom, M5 xoay khung nhìn, M6 trễ + mượt trên máy
   trường). Tiêu chí đạt M1/M3/M4/M5/M6 trong file #8 là đề xuất — **cần
   Phiên 15 chốt số cuối trước khi đo nghiệm thu** (trừ M2 ≥ 8/10 đã chốt ở
   Phiên 14 §6.2). M1 phần khu vực điều khiển và M5 ghi N/A trên bản V46
   (chưa có code, không ghi 0/10).
4. **Đo trên máy trường** khác máy user: ánh sáng lớp, tay học sinh lớp 6–8,
   máy cấu hình thấp — điểm hỏng có thể tệ hơn, không khẳng định từ số máy
   user. Buổi đo phải ghi: máy (tên/CPU/RAM), ánh sáng lớp, khoảng cách ngồi,
   cỡ tay (lớp 6/7/8), tay trái/phải — nếu không ghi thì số đo không tái lập
   được.

## §4. Cái gì đã có thiết kế sẵn (chỉ việc làm, không thiết kế lại)

- **Xoay khung nhìn (V49):** `THIET_KE_XOAY_KHUNG_NHIN_2_TAY.md` (671 dòng)
  — hiệu vi phân độ sâu 2 tay, ngưỡng vào 0,12 / ra 0,06, tối đa 60°/s, bảng
  phân xử twist/zoom/viewport-rotate 9 hàng. Nghiên cứu viên #5 bổ sung 12 lỗ
  hổng còn thiếu (G1–G12) — đọc kèm trước khi triển khai.
- **Zoom 2 tay (V48):** thiết kế GĐ3 còn đúng — SỬA, không thiết kế lại
  (Phiên 14 §4 mục 1). Nghiên cứu viên #4 bổ sung luật mất mát carryover +
  sửa bất đối xứng thu nhỏ.
- **V42 (WF-05 bước 2):** thiết kế 678 dòng đã có, đang triển khai.
- **WF-11 (3 vòng), WF-04 b.1 (photogate), runbook đẩy Vòng 6–45:** thiết kế
  đã có từ đội tăng tốc sáng 28/11 — thuộc hàng đợi sau cụm tay, không nằm
  trong báo cáo này.
- **Chưa có thiết kế, cần vòng thiết kế trước:** con trỏ-tay→DOM (vòng 6
  trong §2); vòng cầm-nắm kệ và vòng tốc độ **không cần vòng thiết kế riêng**
  — triển khai trực tiếp từ file phân tích nguyên nhân gốc + 8 file nghiên
  cứu này (hằng/hàm/test khóa đã ghi rõ).

## §5. Lưu ý & giới hạn (đọc trước khi dùng báo cáo này để xếp vòng)

- Mọi con số ms trong các file nghiên cứu là **ngân sách tính từ hằng số
  code, không phải số đo thật** — chưa có số đo nào trên máy user hay máy
  trường (PT §6.1 đã nhờ user đọc HUD từ 28/11, vẫn chưa có số). Đừng dùng
  các con số này như số đo nghiệm thu.
- Một chi tiết trong file #6 dùng số dòng xấp xỉ (`HandCameraPanel.tsx:
  ~665-675` cho khối `bySide`/slot tay) — các phát hiện chính đều có số dòng
  chính xác đã đọc trực tiếp; các đề xuất dwell/nam châm/cử chỉ vào chế độ
  con trỏ là số khởi đầu, cần Phiên 15 chốt và đo M7 mới được đổi.
- Dấu map chiều sâu và dấu xoay vật đều ở mức **Trung bình** — bắt buộc xác
  nhận bằng tay thật trước khi lật dấu; lật dấu sai còn tệ hơn giữ nguyên.
- 8 file nghiên cứu có thể trùng nhau ở phần nền tảng (cùng đọc PT + Phiên
  14) — đó là cố ý để mỗi file tự đứng được; phần mới của mỗi file là đào sâu
  góc riêng + test khóa riêng, không trùng.
