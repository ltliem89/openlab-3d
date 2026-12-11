# Vòng 53 — Con trỏ-tay→DOM (chế độ riêng, cụm tay)

Phiên 15 §1.2 hàng V53. Tiêu chí: M7 (§6). Thiết kế: NCKH #6 §4
(`NCKH_TAY_DIEU_HUONG_KHONG_GIAN.md`) — map X/Y ảnh → tọa độ màn hình,
dwell/click bằng chụm, vùng chết quanh mép panel, luật vào/ra chế độ.

## §1 Tóm tắt

1. **Hai chế độ, không nhập nhằng (nguyên tắc 0).** `BENCH` (mặc định —
   tay cầm vật trên bàn như hiện tại) ↔ `CURSOR` (tay làm con trỏ bấm
   nút/panel DOM). Chuyển đổi tường minh, luôn biết đang ở chế độ nào.
2. **Vào/ra chế độ.** Cử chỉ tay (đường chính): 1 tay mở, giữ yên ở dải
   trên khung hình (lm9.y < 0,15) liên tục ≥ 800 ms — dải trên hiện là
   dải chết chiều cao (y < 0,30 bão hòa) nên không xung đột với cầm vật.
   Vào bị chặn khi đang cầm vật (M7a: 0 lần vào nhầm) và khi có 2 tay.
   Ra: cùng cử chỉ giữ ở dải trên ≥ 800 ms, hoặc chip "Về bàn", hoặc Esc,
   hoặc mất tay > 2 s (fail-safe — không kẹt ở chế độ con trỏ). Đường vào
   thứ hai: nút DOM "Điều khiển con trỏ" trong panel camera (khóa khi đang
   cầm vật).
3. **Map X/Y ảnh → màn hình.** `screenPointFromHand` (thuần, `handCursor.ts`):
   `x = (1 − lm9.x) × innerWidth`, `y = lm9.y × innerHeight` — toàn cửa
   sổ (không chỉ viewport, vì mục tiêu DOM nằm khắp trang); dấu `(1 − x)`
   là mirror soi gương đã chốt (X bench dùng `(0,5 − lm9.x)` — cùng chiều).
   Không dùng lại `benchPointFromHand` (nó clamp vào bàn). Không hiệu
   chuẩn 4 góc ở V53 (xem §5 mục 2).
4. **Click — 2 cơ chế.** (a) Dwell (chính): giữ con trỏ trên một nút
   ≥ 700 ms → click. (b) Chụm (phụ): chụm giữ 150 ms trên nút → click
   ngay, không chờ dwell. Dwell là chính vì chụm dễ nhầm với cầm vật khi
   vừa chuyển chế độ.
5. **Nam châm + vùng chết.** Trong 24 px quanh tâm nút, con trỏ hút về
   tâm (nút nhỏ ~32 px mới bấm được bằng tay run). Vùng chết vào: trong
   12 px ngoài cùng cửa sổ thì không click. Hysteresis mép panel: rời
   target rồi quay lại trong 150 ms thì giữ dwell cũ (chống highlight
   nhấp nháy khi tay run ở mép).
6. **Làm mượt + tốc độ.** One Euro riêng cho con trỏ (minCutoff 1,0 Hz,
   β = 0) + kẹp tốc độ 1.500 px/s — không dùng lại filter của tay bench.
7. **Phản hồi — 3 lớp (bắt buộc).** (1) Con trỏ riêng: `div` fixed,
   `pointer-events: none`, `z-index: 100` — vòng tròn tím + vòng tiến
   trình dwell (arc 0→100% trong 700 ms); màu tím (chưa dùng: xanh =
   chưa cầm, cam = chụm/cầm theo V46). Vị trí/vòng dwell cập nhật trực
   tiếp qua ref (không setState mỗi khung — như canvas khung xương).
   (2) Chip trong viewport: "Đang điều khiển con trỏ — giơ tay lên cao
   1 giây để về bàn · Về bàn", hiện suốt chế độ `CURSOR` (bấm/chụm-dwell
   vào chip là ra chế độ). (3) Panel camera: dòng trạng thái
   `layout.handCursorMode` + viền panel đổi tím.
8. **An toàn — allowlist, không blocklist.** Giai đoạn 1 chỉ cho click
   các nút an toàn, không phá bài (11 điểm, mỗi tên đúng 1 chỗ trong
   `src/`, grep được): `step-next`, `step-jump`, `guide-show`,
   `guide-hide` (panel hướng dẫn); `camera-minimize`, `camera-expand`
   (panel camera); `explorer-tab-equipment`, `explorer-tab-kits`,
   `explorer-tab-environments` (tab explorer); `tool-select` (chọn dụng
   cụ — click đơn chỉ chọn, thêm vào bàn vẫn cần chuột/double-click);
   `cursor-exit` (chip "Về bàn"). Cấm ở giai đoạn 1: xóa vật, xóa dữ
   liệu, đóng bài/thoát, nút "thử lại" catalog, mọi nút trong modal đồng
   ý/phụ huynh (N-2), nút bật/tắt camera — con trỏ đi qua thì không
   highlight, dwell không click, hiện hint "Nút này cần dùng chuột".
   Nút mới thêm sau này mặc định KHÔNG bấm được bằng tay cho tới khi
   được đưa vào allowlist có chủ ý.
9. **Tương tác với chế độ bàn.** Vào `CURSOR` → buông nhẹ vật đang cầm
   trước (phòng thủ — vào đã bị chặn khi đang cầm; nếu holding bật giữa
   chừng thì phát `release` như buông thường, vật rơi tại chỗ, không mang
   vật sang chế độ con trỏ). Trong `CURSOR`, panel KHÔNG dispatch
   `openlab:hand-cursor` với `BenchPoint` (dispatch `point: null` — tay
   ảo ẩn, `handSession` không nhận `move/grab`); chỉ dispatch vị trí màn
   hình qua kênh mới `'openlab:hand-screen-cursor'` `{clientX, clientY,
   pinching, dwellMs}`. Ra `CURSOR` → tay ảo hiện lại, `BenchPoint`
   tiếp tục. Khối con trỏ chạy TRƯỚC zoom/xoay/máy ý định trong vòng lặp
   khung hình (không zoom/xoay/cầm trong chế độ con trỏ).
10. **Kỹ thuật click.** `document.elementFromPoint(clientX, clientY)` +
    `el.closest('[data-hand-clickable]')` rồi `el.click()` — KHÔNG tự
    dispatch `MouseEvent` tổng hợp (tránh bypass handler React `onClick`
    + tránh click phần tử đã bị `pointer-events: none`).
11. **Không chạm App.tsx / LabViewport3D.** Overlay con trỏ + chip do
    chính `HandCameraPanel` render (panel chỉ hiện khi camera bật — chế
    độ con trỏ vốn cần camera). LabViewport3D là vùng của V54 song song
    (không sửa). App.tsx không đổi (địa chỉ chuẩn `commit-slot`:2709 và
    reconcile kệ :1733 không dời).

## §2 Bảng đếm

- Script `scripts/verify-vong53-con-tro-tay-dom.ts`: **TBD check** — §1
  harness TBD (§1a mapper TBD, §1b chế độ TBD, §1c dwell TBD, §1d luồng
  M7 TBD), §2 hằng số + nối dây TBD, §3 runtime TBD, §4 hồi quy sub-run
  TBD, §5 doc + địa chỉ + chunk TBD.
- i18n: 260/0/1 (không đổi số check — chỉ thêm 6 key `handCursor*` cả
  vi + en; 260 là SỐ CHECK, không đổi).
- V47/V46/V45/V44/V43/V26/V27 giữ tổng (TBD — xem §7); V52 giữ 95,
  V51 giữ 109, V50 giữ 105, V49 giữ 94, V48 giữ 64 (chạy §1–§3+§5 qua
  bản TEMP bỏ §4 / SKIP_S4 — xem §7).
- Battery: KHÔNG chạy (kế hoạch 5h — battery chuỗi lồng mất nhiều giờ);
  §4 chứng minh bằng các sub-run trực tiếp (xem §7).
- Chunk chính: 792.532 B (< 1.048.576 B, báo động 1.030.000 B; đo từ
  dist/assets/index-CNhKuuvl.js, sau code V80 — cập nhật 2026-12-11).

## §3 Runtime (harness — chưa đo bằng tay thật)

- **Mapper:** giữa khung (0,5;0,5) → giữa màn hình; mirror đúng chiều
  (lm9.x=0 → phải màn hình); lm9 null / rộng 0 → null.
- **Chế độ:** giữ 800 ms ở dải trên → vào; chưa đủ 800 ms / ngoài dải
  trên / đang cầm / 2 tay / tay không mở → không vào; trôi > 0,10 thì
  tính lại từ đầu; giữ lại 800 ms → ra; mất tay 2 s → về bàn.
- **Dwell/chụm:** dwell 700 ms → click 1 lần (không click lặp khi giữ
  nguyên chỗ); rời > 150 ms rồi vào lại → click lần 2; chụm 150 ms →
  click ngay; chụm 100 ms → chưa click; nam châm 24 px hút về tâm;
  ngoài 24 px không hút; mép 12 px không click; rời 100 ms quay lại →
  dwell giữ; rời 250 ms quay lại → dwell tính lại; không ở trên nút nào
  2 s → không click; kẹp tốc độ 1.500 px/s.
- **M7 (harness — chưa đo bằng tay thật):** M7a vào trong 3 s, 0 lần
  vào nhầm khi đang cầm; M7b dwell click nút; M7c nam châm bấm được nút
  cách tâm 20 px; M7d đi qua vùng cấm 50 lần → 0 click; M7e ra chế độ
  bằng cử chỉ → về bàn. **Đo bằng tay thật vẫn "chưa đo"** — script chỉ
  khóa harness; buổi đo tay thật với học sinh ở nghiệm thu mới chốt M7.

## §4 Trigger điều lệ §6

**KHÔNG kích hoạt trigger.** Vòng này không đổi phạm vi đóng băng
(Phiên 15 §1.2 hàng V53), không đổi rubric/guard/solver, không thêm
quyết định cần hội đồng duyệt lại. Mọi số dwell/nam châm/cử chỉ vào đều
là số khởi đầu theo thiết kế NCKH #6 §4 (ghi rõ ở §1 + §5) — chỉ đo M7
mới được đổi, không tự tune. Allowlist giai đoạn 1 là tập nút an toàn
đã liệt kê trong thiết kế; nút cấm (xóa/đóng/modal N-2/camera) không
được thêm vào allowlist ở vòng này.

## §5 Lệch khỏi thiết kế

1. **Số khởi đầu chưa được Phiên 15 chốt riêng.** Thiết kế NCKH #6 §4.2
   nói các số dwell 700 ms, nam châm 24 px, vùng chết 12 px, cử chỉ vào
   giữ dải trên ≥ 800 ms là "đề xuất — cần Phiên 15 chốt + đo M7 mới
   được đổi". Biên bản Phiên 15 §1.2 hàng V53 chỉ ghi "dwell/click bằng
   chụm, vùng chết quanh mép panel, luật vào/ra chế độ" mà không chốt
   số. V53 giữ đúng số đề xuất (không tự bịa số khác) và ghi rõ ở đây:
   các số này là giả định khởi đầu, chỉ đo M7 mới được hiệu chỉnh.
2. **Không hiệu chuẩn 4 góc ở V53.** Thiết kế đề xuất lần đầu vào chế
   độ thì hiện khung "đưa tay tới 4 góc màn hình" 1 lần để đo biên thực
   (tay mỗi người với tới đâu) rồi map tuyến tính theo biên đó. V53 bỏ
   qua (map tuyến tính toàn khung hình) để kịp kế hoạch 5h — tay
   nhỏ/trẻ em có thể không với tới nút ở góc xa. Ghi follow-up: vòng
   sau (hoặc V54/V55 chạm panel) thêm hiệu chuẩn 4 góc nếu M7 đo thấy
   học sinh không với tới góc.
3. **Hysteresis áp cho nút, không cho panel.** Thiết kế nói "giữ 'đang
   ở panel đó' thêm 150 ms" khi rời khỏi một panel. V53 triển khai ở
   mức nút (targetKey): rời nút rồi quay lại trong 150 ms thì giữ dwell
   cũ; sang nút khác thì dwell mới ngay. Tương đương về hiệu ứng chống
   nhấp nháy ở mép; khác ở chỗ rời panel sang nút khác panel thì không
   giữ highlight panel cũ. Ghi rõ, không giấu.
4. **Nút "Điều khiển con trỏ" không có trong allowlist.** Nút này nằm
   trong panel camera và chỉ dùng được bằng chuột (ở chế độ bàn thì chưa
   có con trỏ tay để bấm nó). Không gắn `data-hand-clickable` — đúng
   luật allowlist (chỉ gắn nút nào tay bấm được trong chế độ con trỏ).
5. **Vòng dwell hiển thị tiến trình, không đếm ngược.** Vòng arc quanh
   con trỏ đầy dần 0→100% trong 700 ms; không hiện số ms còn lại (tránh
   thêm nhãn — tối đa 3 nhãn). Nhãn con trỏ chỉ hiện tên nút / hint nút
   cấm, không hiện thêm dòng giải thích.
6. **§4 chạy trước build (2 pass).** Các script cũ §5 khóa chunk hiện
   tại (dist ↔ GOAL đồng bộ) nên §4 chỉ xanh khi dist còn build V52.
   V53 chạy pass A (`V53_SKIP_S5=1`: §1–§3+§4, trước build) rồi build,
   rồi pass B (`V53_SKIP_S4=1`: §1–§3+§5, sau build). Tổng check =
   §1+§2+§3+§4(pass A)+§5(pass B) — ghi rõ, không gộp 2 pass thành 1
   lần chạy duy nhất.

## §6 Nghiệm thu M7 + việc còn lại

- **M7 (harness — chưa đo bằng tay thật):** M7a/M7b/M7c/M7d/M7e qua
  §1d (xem §3). **Đo bằng tay thật vẫn "chưa đo"** — script chỉ khóa
  harness; buổi đo tay thật với học sinh ở nghiệm thu (cùng buổi D-46)
  mới chốt M7. Riêng M7c có đối chứng không-nam-châm trong thiết kế
  (bật/tắt bằng cờ để đo) — V53 chưa có cờ bật/tắt nam châm (nam châm
  luôn bật); vòng đo M7 thêm cờ nếu cần đối chứng.
- **Việc còn lại:** V54 UX dây nối (song song) → V55 tay robot khớp rõ →
  V56 chiều sâu → V57 xoay vật → V58 đặt chính xác lên cân → V62–V64 WF-11
  → V62 WF-01 b.1 → V63 KT-04+KT-05 → V64 C-20 → V65 nhóm guard → V66
  S-9/S-10 → V67 cử chỉ kệ #19 → V68 mô hình nhiệt → V69–V71 photogate
  → V78 vòng doc (theo Phiên 16 §1.2). Kế hoạch 5h: sau V53+V54 thì
  tích hợp + chuẩn bị đẩy (parent).
- **Follow-up ghi trong §5:** hiệu chuẩn 4 góc (mục 2); cờ bật/tắt nam
  châm cho đối chứng M7c (mục §6); allowlist giai đoạn 2 (mở rộng sang
  nút WF-04/WF-05 sau khi M7 đo xong — cần hội đồng/council quyết tập
  nút, không tự thêm).

## §7 Kết quả kiểm chứng

- **Build cuối (01/12 ~11:55, sau V53+V54):** tsc 0 lỗi, build 0 lỗi, chunk chính **1.015.290 B** (dist/assets/index-B507Of8L.js, byte-identical với build V54; trần 1.048.576 B; i18n 260/0/1).
- **§4 hồi quy sub-run (chuỗi v53e, chạy lại sạch sau khi sửa check V28 2→3 + cập nhật chunk):** V45 temp 81/0, V44 66/0, V43 temp 85/0, V46 96/0, V47 162/0, V32 89/0, V33 77/0, V26 126/0, V27 114/0, i18n 260/0/1 — tổng 1.156 check, 0 FAIL. (Log `v53e-s4-*.log`.)
- **§1–§3+§5 (pass B, `V53_SKIP_S4=1`):** §1 80/0 (§1a 6, §1b 55, §1c 13, §1d 6), §2 37/0, §3 10/0, §5 9/0 — §1–§3 = 127, §5 = 9, tổng 136/0. (Log `v53-passB.log`, EXIT=0.)
- **Sửa trong vòng (không phải hồi quy do V53):** check V28 2→3 chỗ gọi `drawThrottled` (V53 thêm nhánh con trỏ; V28 chạy lại 69/0); kỳ vọng §4 script V53 sửa V45 80→81, V43 84→85 (tổng thật của temp bằng tổng gốc vì gen không cắt khối); khóa chunk '1.014.702' bump lên '1.015.290' trong 7 script (V44/V45/V46/V49/V50/V51/V52, giữ tổng).
- **M7 vẫn "chưa đo" bằng tay thật** (xem §6).
- **Re-baseline chunk 12/12/2026 (chốt cuối sáng: sai số dụng cụ 0,01–0,2% + vá kẹp tổng ≤0,2% + buông vật rơi + vá 3 đường hở):** build tươi tsc sạch, chunk chính **805.852 B**, tổng JS 3.924.197 B, trần cứng 1.048.576 B (dư 243.486 B); địa chỉ chuẩn App.tsx commit-slot :2832, reconcile kệ :1812.
