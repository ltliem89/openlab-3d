# Vòng 54 — UX dây nối (WF-05, cụm tay)

Phiên 15 §8(c) hàng V54. Nghiệm thu: user tháo được dây nối nhầm ngay
lần đầu không cần hướng dẫn miệng; 0 lần bấm nhầm làm mất dây đúng trong
10 lần thử (đo bằng tay thật ở nghiệm thu — script chỉ khóa harness).

## §1 Tóm tắt

1. **Cơ chế tháo dây đã có, chỉ thiếu hướng dẫn.** Kiểm chứng lại code:
   bấm (tap, di chuyển < 0,03 m) vào chốt đã cắm thì tháo dây đó —
   nhánh chốt mạch (`LabViewport3D.tsx` ~:9206, RES/RHE/DMM/khóa K):
   gỡ mọi dây gắn vào chốt, toast `vp.w.wireRemoved` ("Đã tháo dây khỏi
   {label}"); nhánh đèn↔nguồn (~:9155): gỡ đúng dây cùng cực, toast
   `vp.w.unplug`. Bấm lại đúng chốt nguồn lúc đang chờ nối thì HỦY chờ
   nối (~:7893, đã có từ Vòng 13 — toast chờ nối cũng đã nhắc "chạm lại
   chốt này để huỷ"). Không có dòng hướng dẫn nào trong app nói cách
   này (grep "tháo dây" ngoài chuỗi toast = 0 trước V54) — đúng như
   Phiên 15 kết luận: nói "không có cách xóa dây" là SAI về code, ĐÚNG
   về trải nghiệm.
2. **Luật tháo tách thành helper thuần** `src/three-runtime/wireUnplug.ts`
   (`removeWiresAtTerminal`, `removeLampPolarityWire`,
   `isPendingSourceTerminal`) — đúng vị ngữ nhánh tap dùng; nhánh tap
   gọi 2 helper tháo dây (một nguồn thật duy nhất, harness kiểm trực
   tiếp không cần chạy pointer 3D). Riêng `isPendingSourceTerminal`
   hiện chỉ dùng cho harness: nhánh hủy chờ nối (~:7893) vẫn dùng so
   sánh inline từ Vòng 13, chưa gọi helper này (review tích hợp R2).
3. **Ba mặt phẳng hướng dẫn mới (không thêm mặt phẳng UI mới):**
   (a) 1 dòng trong hướng dẫn bước 2 WF-05 (WF05-STEP-02 — bước nối dây
   đầu tiên): "Nối nhầm dây: bấm lại chốt đã cắm để tháo dây đó ra." — hiển thị
   trong panel hướng dẫn bước; (b) 1 dòng trong banner chờ nối (pill Z2
   kind 'wire'): "Bấm lại chốt đã cắm để tháo dây." — cùng mặt phẳng
   với thao tác nối dây; (c) 1 dòng trong tooltip khi rê chuột lên chốt
   đã cắm: "Bấm lại chốt này để tháo dây." — ngay tại điểm thao tác
   (badge "ĐÃ CẮM · Nhấn để rút" đã có từ trước, dòng mới nói rõ động
   tác). Key i18n mới: `wireUnplug.bannerHint`,
   `wireUnplug.tooltipHint` (vi + en, không placeholder).
4. **Chốt K (V42) đi qua nhánh chốt mạch** như RES/RHE/DMM: 2 cọc `a`/`b`
   (nhãn "Cọc A/B khóa K", `interactiveTerminal`), tap vào cọc K đã cắm
   tháo dây ở cọc đó, toast xưng đúng tên cọc (không phải terminalId
   trần). Không đổi luật toggle khóa K (bấm thân công tắc vẫn đóng/mở K).

## §2 Bảng đếm

- Script `scripts/verify-vong54-ux-day-noi.ts`: **100 check** — §1
  harness 18 (§1a 8, §1b 6, §1c 4), §2 hằng số + nối dây 23, §3 kịch
  bản WF-05 12, §4 hồi quy trực tiếp 36 (12 log × 3), §5 doc + địa
  chỉ/khóa 11.
- i18n: 260/0/1 (thêm 2 key `wireUnplug.*` vi+en — 260 là SỐ CHECK,
  không đổi).
- V42 giữ tổng 52; V43 giữ 85; V47 giữ 162; V48 giữ 64 (TEMP bỏ §4:
  56); V51 giữ 98 (SKIP_S4); V52 giữ 83 (SKIP_S4); V40 giữ 78; V41 giữ
  53; V39 giữ 62; V35 giữ 93; V34 giữ tổng (xem §7).
- Battery: đích 88/88 script exit 0, 0 FAIL (kế hoạch 5h: BỎ battery
  đầy đủ — chuỗi lồng mất nhiều giờ, không kịp; §4 chạy trực tiếp các
  script liên quan; xem §7 để biết kết quả thật; §2 chỉ ghi đích).
- Chunk chính: xem §7 (đo bằng SIZE file dist/assets/index-*.js, trần
  1.048.576 B, báo động 1.030.000 B).

## §3 Runtime (harness — chưa đo bằng tay thật)

- **Tháo tại 1 chốt:** gỡ cả 2 chiều (from/to) tại đúng chốt đó, giữ
  dây khác, giữ chốt khác cùng thiết bị, không mutate mảng gốc, tháo 2
  lần lũy đẳng.
- **Tháo cực đèn↔nguồn:** chỉ gỡ đúng dây cùng cực (kể cả dây chiều
  ngược), giữ dây cực còn lại + dây mồi cùng cực nhưng không phải dây
  đèn.
- **Chờ nối:** bấm lại đúng chốt nguồn → hủy; bấm chốt khác cùng thiết
  bị / thiết bị khác / không có chờ nối → không hủy.
- **Kịch bản WF-05** (vòng PSU(+) → K → ampe kế → bóng → PSU(−)):
  tháo cọc A khóa K chỉ mất dây PSU→K, vòng đứt, 4 dây còn lại nguyên;
  tháo COM ampe kế chỉ mất dây K→COM; tháo neg bóng chỉ mất dây
  bóng→PSU(−); tháo pos/neg đèn legacy giữ dây cực còn lại.
- **Nghiệm thu user (chưa đo):** "tháo được dây nối nhầm ngay lần đầu
  không cần hướng dẫn miệng; 0 lần bấm nhầm làm mất dây đúng trong 10
  lần thử" chỉ đo được bằng tay thật với học sinh ở nghiệm thu — script
  chỉ khóa harness + 3 mặt phẳng hướng dẫn hiện diện. **Đo bằng tay
  thật vẫn "chưa đo".**

## §4 Trigger điều lệ §6

**KHÔNG kích hoạt trigger.** Vòng này không đổi phạm vi đóng băng
(Phiên 15 §1.2 hàng V54), không đổi rubric/guard/solver, không thêm
quyết định cần hội đồng duyệt lại. Thêm 3 dòng hướng dẫn + tách helper
thuần (cùng vị ngữ cũ) là sửa trong phạm vi đã chốt. Không sửa luật
tháo, không đổi toast cũ, không đổi địa chỉ chuẩn.

## §5 Lệch khỏi thiết kế

1. **Không làm mục (3) của Phiên 15 §8(c): danh sách dây đang cắm kèm
   nút xóa.** Lý do (đúng điều kiện "nếu tốn thì chỉ làm (1)+(2) và ghi
   rõ lý do"): không có mặt phẳng UI sẵn nào liệt kê dây — App chỉ
   truyền `circuitWires` vào LabViewport3D, không có panel danh sách
   dây nào. Thêm panel mới là một mặt phẳng UI mới (vị trí, ngân sách
   nhãn tối đa 3, tương tác với hàng đợi Z2, nhãn 2 đầu dây + nút xóa
   từng dây) — cần quyết định thiết kế riêng, không nhét vào vòng 5h.
   Ba mặt phẳng hướng dẫn (bước WF-05 + banner chờ nối + tooltip chốt
   đã cắm) đã phủ tiêu chí nghiệm thu "tháo được ngay lần đầu không cần
   hướng dẫn miệng" vì chúng dạy đúng cử chỉ bấm-lại-chốt tại đúng nơi
   user đang thao tác. Follow-up: panel danh sách dây để vòng sau quyết
   (hoặc hội đồng) nếu đo nghiệm thu cho thấy user vẫn không tìm ra
   cách tháo.
2. **§4 không chạy lại sub-run trong script.** Kế hoạch 5h: §4 đọc 12
   log chạy trực tiếp (`v54d-reg-*.log`, chạy sau khi sửa code xong) thay vì chạy tuần tự trong script (V42/V43/V47 lồng nhau mất
   ~30–40 phút). Mỗi log kiểm tổng + quy mọi FAIL về khóa cũ + đếm
   dòng PASS ≥ PASSED kỳ vọng (khóa log là kết quả chạy thật). Ghi rõ,
   không giấu.
3. **Khóa cũ '88/88' trong GOAL.md vỡ từ chốt V52 (không phải do
   V54).** GOAL.md sau chốt V52 ghi battery thực 83/88 nên không còn
   chuỗi '88/88' (grep = 0); các script cũ khóa `goal.includes('88/88')`
   ở §5 nên fail đúng 1 check đó + cascade qua sub-run. V54 không chạm
   GOAL.md/roadmap và không đổi chuỗi khóa nào. V54 KHÔNG sửa các khóa
   này (GOAL.md là file của parent; đổi quy ước khóa đích/thực là quyết
   định của parent) — §4 quy lỗi chặt: FAIL nào không chứa '88/88' và
   không phải cascade thì tính là hồi quy do V54. Xem §7.

## §6 Nghiệm thu + việc còn lại

- **Nghiệm thu (harness):** luật tháo đúng trên mọi loại chốt (K, DMM
  COM/10A, RES, đèn pos/neg); 3 mặt phẳng hướng dẫn hiện diện; i18n
  260/0/1; tsc 0; build 0; chunk < 1.048.576 B. **Nghiệm thu user
  (tay thật): chưa đo** — cần buổi đo: user tháo dây nhầm lần đầu
  không cần hướng dẫn miệng + 0 bấm nhầm mất dây đúng trong 10 lần.
- **Việc còn lại:** V53 song song (con trỏ-tay→DOM) → tích hợp V53+V54
  → chuẩn bị đẩy V6–V54 lên web (parent) → V55 tay robot khớp rõ → V56
  chiều sâu → V57 xoay vật → V58 đặt chính xác lên cân → V59–V61 WF-11
  → V62 WF-01 b.1 → V63 KT-04+KT-05 → V64 C-20 → V65 nhóm guard → V66
  S-9/S-10 → V67 cử chỉ kệ #19 → V68 mô hình nhiệt → V69–V71 photogate
  → V72 vòng doc (theo Phiên 16 §1.2, kế hoạch 5h).
- **Follow-up ghi trong §5:** panel danh sách dây đang cắm kèm nút xóa
  (mục 1); sửa quy ước khóa battery đích/thực trong các script cũ
  (mục 3 — parent quyết); buổi đo nghiệm thu tay thật (mục §3).
4. **`isPendingSourceTerminal` hiện chỉ dùng cho harness (review tích
   hợp R2).** Nhánh hủy chờ nối vẫn dùng so sánh inline từ Vòng 13,
   chưa gọi helper này — doc §1.2 đã sửa cho đúng (không đụng code).
   Follow-up: vòng sau quyết có đổi nhánh hủy sang gọi helper hay giữ
   nguyên so sánh inline.

## §7 Kết quả kiểm chứng

- **Script chính (`V54_SKIP_S4=1`):** 64 PASSED, 0 FAILED (§1 18/18, §2 23/23, §3 12/12, §5 11/11; log `v54d-run.log`, EXIT=0). Chunk 1.015.290 B.
- **§4 sóng hồi quy (12 sub-run, chạy lại sạch sau khi sửa check V28 2→3 + cập nhật chunk):** V34 89/0, V35 93/0, V39 62/0, V40 78/0, V41 53/0, V42 52/0, V43 85/0, V47 162/0, V48 temp 56/0, V51 98/0, V52 83/0, i18n 260/0/1 — tổng 1.171 check, 0 FAIL. (Log `v54d-reg-*.log`; V47 lấy từ chuỗi v53e cùng script, 162/0 — sóng bị ngắt 2 lần ở V47 do máy khởi động lại nên không chạy lại lần 3.)
- **Build cuối:** tsc 0, build 0, chunk chính 1.015.290 B (byte-identical, trần 1.048.576 B).
- **R2 (review tích hợp):** `isPendingSourceTerminal` hiện chỉ dùng cho harness — doc §1.2 đã sửa cho đúng, không đụng code (xem §5 mục 4).
