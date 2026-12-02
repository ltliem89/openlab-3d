# PHIÊN 15 — BÁO CÁO AI TỔNG QUAN

**Ngày:** 2026-11-28 · **Sau Vòng 46 (tay T1, đã chốt kiểm chứng) · Vòng 42 (WF-05 bước 2) đang triển khai song song**
**Trạng thái hệ thống lúc đánh giá:** bản sao local `~/workspace/openlab-3d-v250-run`
(v2.5.0 + Vòng 1–41 + V43 + V44 + V45 + V46, V42 chưa triển khai, GĐ1–GĐ5 đã triển
khai local, local only, chưa push). Số kiểm chứng lấy từ parent kiểm chứng độc lập
V46 (script V46 95/0, battery 81/81, tsc 0, build 0, chunk 1.004.600 B, i18n
260/0/1); mọi số khác trong báo cáo này là do tôi tự grep/đọc thật trong phiên
này, hoặc ghi rõ "chưa đo" / "ước lượng". FPS/độ trễ tay→vật trên tay thật/máy
thật: **chưa đo**.

**Đầu vào của phiên này (ghi rõ để Điều hành đối chiếu):**
- Điều lệ `docs/implementation/HOI_DONG_AI_OPENLAB.md` (§1.1 vai Tổng quan, §2, §3, §6 trigger) — đã đọc.
- Toàn bộ 5 file `docs/implementation/hoi-dong/PHIEN_14/` — đã đọc (đặc biệt biên bản `05-dieu-hanh-quyet-dinh.md`).
- Doc V46 `docs/implementation/INTL_VONG46_TAY_T1.md` — đã đọc.
- Thiết kế xoay khung nhìn `docs/implementation/THIET_KE_XOAY_KHUNG_NHIN_2_TAY.md` — đã đọc.
- Thiết kế WF-11 `docs/implementation/THIET_KE_WF11_3_VONG.md` — đã đọc.
- Thiết kế photogate `docs/implementation/THIET_KE_WF04_B1_PHOTOGATE.md` — đã đọc.
- **File phân tích nguyên nhân gốc `docs/implementation/PT_NGUYEN_NHAN_TAY_THAT_V46.md`
  (418 dòng) — ĐÃ ĐỌC TOÀN VĂN trong phiên này, và tôi đã tự grep xác minh lại
  các hằng số chính của file đó (xem §3.2). Đây là đầu vào quan trọng nhất của
  phiên này.**
- **Báo cáo NCKH tổng hợp của đội nghiên cứu 8 người: CHƯA CÓ lúc viết báo cáo
  này** (tìm trong `docs/implementation/` bằng `ls -t` + tìm tên chứa NCKH/cụm
  tay + grep "NCKH" toàn thư mục — 0 trúng; file mới nhất trong thư mục vẫn là
  file PT). Thứ tự vòng sửa tay trong báo cáo này lấy theo logic của file PT;
  khi báo cáo NCKH giao xong, Điều hành đối chiếu lại thứ tự trước khi giao
  V47 — nếu NCKH đề xuất khác, ghi rõ điểm khác vào biên bản Phiên 15, không
  tự ý sửa thứ tự trong lúc triển khai.

**Hai đáp án đang chờ user (Điều hành chờ cả 2 + báo cáo NCKH rồi mới chốt —
tôi ghi rõ quyết định nào phụ thuộc vào từng đáp án, không quyết thay):**
- **(a) 4 số HUD `?perf=1`** (trung vị inference, delegate, độ phân giải video,
  `latencyMs` tay→vật) + có hiện "2 TAY" không. Phụ thuộc vào (a): chẩn đoán
  cổng 2 tay của V48 (TQ-15-S-3), mọi bàn về gain zoom (TQ-15-S-6), vòng tốc
  độ V51 (TQ-15-S-5), và khả năng V49 hoạt động được trên máy user (cổng 2 tay
  cũng là cổng vào của xoay khung nhìn — xem §4.3). Nếu cổng đang đóng thì mọi
  bàn về gain zoom đều vô nghĩa.
- **(b) Câu hỏi chiều sâu 30 giây** ("đưa tay lại gần camera, tay ảo đi về
  phía bạn hay đi sâu vào trong?"). Phụ thuộc vào (b): có lật dấu map Z hay
  không (TQ-15-S-4), toàn bộ vòng chiều sâu V52 (TQ-15-S-7), và hướng thiết kế
  lại dính kệ theo X + cao. **Tôi KHÔNG đề xuất lật dấu trước khi có đáp án
  này — lật sai còn tệ hơn giữ nguyên.**

**Phạm vi báo cáo:** nhất quán tổng thể + từng thành phần, V46 có khớp các vòng
trước không, doc có đúng code không (tự kiểm trigger §6), cụm tay có nhất quán
với GĐ1–GĐ5 và lộ trình không sau 4 điểm tay thật lần 2 + file PT, xếp lại hàng
đợi theo lệnh ưu tiên mới của user, gán số vòng WF-11, checklist đủ điều kiện
thương mại. Tôi KHÔNG kết luận thay Điều hành (không quyết vòng tiếp theo),
chỉ xếp ưu tiên và đề xuất. Tôi KHÔNG đụng phạm vi V42 (đang triển khai song
song), chỉ ghi nhận V42 đang làm. Tôi KHÔNG nghiên cứu trùng 8 góc của đội
nghiên cứu cụm tay — chỉ dùng file PT + thiết kế đã có làm đầu vào và đối
chiếu nhất quán.

## 0. Kết luận trước (đọc 1 phút)

1. **V46 triển khai đúng đặc tả Phiên 14 §2.3, code khớp doc, trigger KHÔNG
   kích hoạt — tôi xác minh lại độc lập, không chỉ tin doc V46.** Địa chỉ
   chuẩn còn nguyên (`case 'commit-slot'` vẫn `src/App.tsx:2709`, reconcile
   `if` vẫn `:1733` — grep lại trong phiên này); các cơ chế V46 (giới hạn tay
   riêng, dính kệ, cam khi chụm, phản hồi mép khung) đều có trong code đúng
   như doc mô tả (§2).
2. **Phát hiện mới quan trọng nhất phiên này không phải một lỗi code, mà là
   một lỗi PHƯƠNG PHÁP kiểm định (TQ-15-S-1).** Script V46 95/0 nhưng tay thật
   fail cả 4 điểm, vì kiểm định tổng hợp mù đúng 3 chỗ: tự điền tỉ lệ cỡ tay,
   tự điền tư thế ngón lý tưởng, không đo tốc độ/trễ trên máy thật. File PT
   chứng minh cả 3 chỗ mù bằng code thật; tôi grep xác minh lại các hằng số
   chính của PT và đồng ý với cơ chế của cả 8 nguyên nhân gốc trong bảng PT
   §5 (xem §3.2 — đồng ý về cơ chế, giữ các con số ước lượng của PT ở dạng
   "ước lượng, chưa đo" cho tới khi có số M3/M6/HUD).
3. **Không phải 1 lỗi mà 4 cơ chế khác nhau cùng hỏng** (theo PT, tôi xác minh
   lại): (i) tới kệ cần s/sRef ≤ 0,497 — ngoài tầm với thực tế; (ii) cửa pose
   'pinch' loại chụm thật; (iii) trễ cộng dồn ~300–500 ms qua 5 tầng;
   (iv) cổng 2 tay có thể chưa từng mở + kẹp zoom vứt cử chỉ nhanh + xoay
   khung nhìn 0 dòng code. Sửa chỉ một cơ chế thì tay vẫn hỏng ở các cơ chế
   còn lại — vì vậy cụm tay phải làm thành chuỗi vòng có đo trước/sau, không
   phải một vòng sửa duy nhất.
4. **Cần một vòng CHẨN ĐOÁN RIÊNG (V47) trước mọi vòng sửa tay** — đo thực
   M3 + ghi log quỹ đạo tay thật + replay quỹ đạo qua code tay, không sửa
   ngưỡng nào. Lý do: cả 4 cơ chế hỏng đều là "chưa có số đo thật", không phải
   "đã biết số đúng mà code sai". Sửa ngưỡng trước khi đo là tune mò — đúng
   điều Phiên 14 đã cấm (KT-14-S-6).
5. **Thứ tự vòng sửa tay đề xuất (lấy theo logic file PT; NCKH chưa có nên
   chưa đối chiếu): V47 chẩn đoán → V48 zoom → V49 xoay khung nhìn → V50 lấy
   đồ kệ + cửa pose → V51 tốc độ/mượt → V52 chiều sâu.** V48/V49 giữ số Phiên
   14. WF-11 = V53/V54/V55 theo thứ tự này (xem §7 — kèm quy tắc dịch số nếu
   Điều hành gộp/bỏ vòng).
6. **Điều kiện dừng §3: CHƯA đạt "HOÀN THIỆN (local)".** Thêm 4 phát hiện
   nghiêm trọng mới (§6.1, trong đó TQ-15-S-1 là phương pháp) + 2 nghiêm trọng
   kế thừa vẫn mở (S-17, UD-N-1) + backlog dài thêm (cụm tay 6 vòng thay vì 2
   vòng như Phiên 14 dự tính).

## 1. Nhất quán tổng thể

- **Đánh số vòng nhất quán.** GOAL.md (file
  `~/workspace/goals/openlab-3d-v2-5-0-release-and-vercel-deployment/GOAL.md`
  :13) ghi "Vòng 1–41 + V43 + V44 + V45 + V46 (V42 có thiết kế, triển khai sau
  V46)" — đúng, không viết "Vòng 1–46" trơn. Roadmap
  `docs/implementation/HAND_ROADMAP_IRONMAN.md` đã lên số V46 (battery 81/81,
  chunk 1.004.600 B — doc V46 §6). Không có vòng nào bị đánh số trùng hay bỏ
  sót trong chuỗi V42–V46.
- **Ma trận "chưa đo" giữ 46/46, 0 đã đo.** Grep `Chưa đo` trong
  `docs/implementation/MA_TRAN_WF_TAY.md` = 46 trúng. D-46 vẫn "Chưa đo" —
  đúng (V45 đã xong nhưng buổi đo D-46 chưa diễn ra; V45 chỉ làm cho D-46
  "đo được", không tự biến nó thành "đã đo"). Nhóm M1–M6 vẫn là đề xuất, chưa
  có mục đo nào trong nhóm này được đo — nay file PT §6 đã viết giao thức đo
  chi tiết cho M3/M4/M5/M6, nhưng giao thức không phải là số đo.
- **Bảng tổng giả định lab giữ 33 mục, 0 đã xác nhận** (không thay đổi trong
  phiên này — V46 không chạm giả định lab nào; file PT thêm 2 giả định cần ghi
  vào bảng khi có vòng triển khai: hệ số lăn 5/7 đã có trong thiết kế
  photogate, còn các giả định tay mới — xem TQ-15-G-9).
- **Chunk: 1.004.600 B = 95,8% trần.** Trần 1.048.576 B (dư 43.976 B); ngưỡng
  báo động 1.030.000 B (dư 25.400 B). V45 → V46 chỉ +607 B (1.003.993 →
  1.004.600 B) — đúng ước tính Phiên 14 (V46 +1–3 KB). Cộng dồn ước tính tới
  WF-11: V42 (+1–2 KB) + V47 (~+1 KB, logging) + V48 (~+0,5–1 KB) + V49
  (+1–2 KB) + V50 (+1–2 KB) + V51 (~+0,5 KB) + V52 (+1–2 KB) ≈ +6,5–11,5 KB
  → lúc tới WF-11 chunk ≈ 1.011–1.016 MB, còn ~14–19 KB tới báo động. WF-11
  3 vòng ≤ +3 KB theo thiết kế của nó → ~1.014–1.019 MB. Vẫn dưới báo động,
  nhưng **cụm photogate P1 (2 model procedural mới) là rủi ro chunk lớn nhất
  sau WF-11** — phải đo chunk ngay sau build đầu mỗi vòng (KT-14-S-3), không
  đổi; nếu một vòng vượt báo động thì dừng, báo parent.
- **Không có mâu thuẫn mới giữa các vòng về mặt code:** V46 chỉ chạm tầng tay
  + 1 dòng `src/App.tsx` tại chỗ (`commitHandSlot`, net 0 dòng trước :2784)
  + i18n 1 key + script. V45 (toast xoay vật) và V46 (tay T1) không chạm nhau:
  nhánh `'rotate'` và nhánh `'grab'`/`'tap'` là hai nhánh khác nhau trong
  `src/hand-tracking/handSession.ts`. V43 (solver) vẫn 0 consumer hiển thị —
  vòng nối solver vào WF-15 vẫn là việc tương lai, đã xếp vào nhóm guard.
- **Nút thắt hàng đợi đã đổi lần thứ hai trong 1 ngày:** Phiên 14 xếp
  V46 → V42 → V48 → V49 → WF-11. Lệnh ưu tiên mới của user (~17:18) + phản
  hồi tay thật lần 2 + file PT đổi thứ tự thành: V42 (đang làm, xong rồi
  chuyển) → cụm tay 6 vòng (V47–V52) → WF-11 → phần còn lại (xem §5).
  Đây không phải là "đổi ý" của hội đồng — đây là bằng chứng mới (tay thật
  lần 2 + file PT) làm thay đổi thứ tự.

## 2. Rà lại Vòng 46 (tay T1) từ đầu — tự kiểm, không chỉ tin doc

### 2.1 Code khớp doc (các mục tôi tự grep/đọc thật trong phiên này)

| Hạng mục doc V46 | Kiểm lại trong phiên này | Kết quả |
|---|---|---|
| Giới hạn tay riêng `HAND_LIMIT_X_M = 1,20` / `HAND_LIMIT_Z_M = 0,4875` | `src/three-runtime/benchMath.ts:53–54` | Đúng |
| `SHELF_Z_M = -0.45`, `SHELF_Y_M = 0.138` | `src/three-runtime/benchMath.ts:60–61` | Đúng |
| `SHELF_SNAP_Z_M = -0.44`, `SHELF_ZONE_Z_M = -0.4`, dải cao kệ [0,05, 0,25] | `src/hand-tracking/handMath.ts:367–372` | Đúng |
| `isShelfZone` (Z ≤ −0,40 VÀ cao trong dải) | `src/hand-tracking/handMath.ts:372–378` | Đúng |
| `benchPointFromHand`: X kẹp ±`HAND_LIMIT_X_M`; nhánh dính kệ trên độ sâu THÔ, bất chấp `freezeZ` | `src/hand-tracking/handMath.ts:419–438` (X ở :423, `zDepth` + `onShelf` ở :430–433) | Đúng |
| `findNearestHandTarget`: vật slot `'shelf'` chỉ bị loại khi tay KHÔNG ở vùng kệ | `src/hand-tracking/handSession.ts:319–328` (`inShelfZone` ở :324, loại ở :328) | Đúng |
| Nhánh `'grab'`: vật kệ → phát `commit-slot 'bench'` NGAY lúc cầm, trước mọi commit-position | `src/hand-tracking/handSession.ts:640–660` (effect `commit-slot` đầu tiên khi slot là `'shelf'`) | Đúng |
| `bestD = 0.2` (không nới) | `src/hand-tracking/handSession.ts:318` | Đúng |
| `case 'commit-slot'` vẫn `:2709`, reconcile `if` vẫn `:1733` | grep `src/App.tsx` | Đúng — địa chỉ chuẩn không dời |
| `handAvatarColorHex`: cầm → cam đặc 0xf59e0b, chụm-trượt → cam nhạt 0xfcd34d, chưa chụm → xanh 0x38bdf8 | `src/hand-tracking/handMath.ts:398–402` | Đúng |
| Cổng 2 tay: trung vị < 40 ms duy trì 5 s, đủ 30 mẫu, một chiều (latched) | `src/hand-tracking/handMath.ts:1009–1011` (`HAND_TWO_HANDS_GATE_MEDIAN_MS = 40`, `HAND_TWO_HANDS_GATE_WINDOW_MS = 5000`) | Đúng |
| Kẹp zoom ±3%/khung | `src/hand-tracking/handMath.ts:1070–1071` (`HAND_ZOOM_FRAME_FACTOR_MIN/MAX = 0.97/1.03`) | Đúng |
| Xoay khung nhìn: không có code | grep `rotateViewport` trong toàn bộ `src/` = 0 trúng; grep `viewport-rotate` = 0 trúng | Đúng — 0 dòng code |
| Chunk sau V46 | `dist/assets/index-CSCWA7tk.js` = 1.004.600 B (đọc thật bằng `ls -la`) | Đúng số doc V46 §6 |

### 2.2 Script V46 — đếm lại + fixture kệ (bằng chứng cho TQ-15-S-1)

- File `scripts/verify-vong46-tay-t1.ts`: `wc -l` = **597 dòng** (doc V46 §6
  ghi đúng 597; nhưng bảng §2 của chính doc V46 ghi "589 mới" — lệch 8 dòng
  đếm, xem TQ-15-G-2, không ảnh hưởng kết quả kiểm định).
- Đếm tĩnh: 94 lần xuất hiện `check(`; tổng runtime 95 (parent chạy, log
  v46-run4). Chênh đúng 1, khớp mẫu có 1 check trong thân vòng lặp sub-run —
  cùng mẫu V44 (tĩnh 65 → runtime 66), **không phải lỗi**.
- **Fixture kệ tự điền giá trị ở đúng tâm cửa sổ chấp nhận** (đọc thật
  `scripts/verify-vong46-tay-t1.ts:184`, `:235`, `:283`):
  - `:235`: `benchPointFromHand(lm9(0.5, 0.542), 49, 100, 0)` — s/sRef =
    0,49, trong khi ngưỡng cần là ≤ 0,497 (tính từ `SHELF_SNAP_Z_M = -0,44`
    và `HAND_DEPTH_LOG_K = 0,63`: ln(s/sRef) ≤ −0,44/0,63 = −0,698 →
    s/sRef ≤ e^(−0,698) ≈ 0,497). Fixture pass với biên chỉ **1,5%**
    (0,49 so với 0,497) — và không bao giờ hỏi tay thật có ra được tỉ lệ đó
    không trong khi vẫn giữ lm9.y = 0,542.
  - `:184`: `P_SHELF = {x: 0.1, z: -0.45, heightM: 0.138}` — tự điền sẵn
    điểm tay ĐÃ ở vùng kệ (đúng tâm dải cao [0,05, 0,25]), rồi kiểm vật kệ
    có được chọn không. Chuỗi "tay thật → điểm tay ở vùng kệ" không được
    kiểm.
  - Không có check nào qua `classifyFingerPose` với landmark chụm-thật
    (3 ngón cuộn) — fixture dùng tư thế lý tưởng nên cửa pose luôn mở.
- Kết luận §2.2: **script V46 kiểm chứng logic SAU KHI đã có điểm tay đúng,
  không kiểm điểm tay thật có tới được vùng kệ hay không và chụm thật có qua
  được máy trạng thái hay không.** Đây là nội dung của TQ-15-S-1 (file PT
  §1.4 nói cùng điều này; tôi xác minh lại bằng đọc thật script).

### 2.3 Doc V46 — kiểm trigger §6 (tự kiểm lại)

- **(a) Địa chỉ chuẩn dời: 0.** `case 'commit-slot'` vẫn `src/App.tsx:2709`,
  reconcile `if` vẫn `:1733` (grep lại trong phiên này). `src/App.tsx` chỉ
  sửa 1 dòng tại chỗ (`commitHandSlot`, net 0 dòng). **Không kích hoạt (a).**
- **(b) Địa chỉ chết mới: 0 nguyên nhân gốc.** V46 không phát hiện địa chỉ
  chết mới. Các doc sống được chạm (GOAL, roadmap) chỉ cập nhật số
  vòng/chunk/luật màu. **Không kích hoạt (b).**
- **(c) Mục doc có tên: có** — doc `INTL_VONG46_TAY_T1.md` §0–§7 đầy đủ
  (bảng đếm, trigger, ranh giới tay/vật, lý do biên an toàn, các điểm lệch
  khỏi đặc tả §5). **Không kích hoạt (c).**
- **Kết luận: trigger KHÔNG kích hoạt — đồng ý với doc V46 §4.**
- **Ghi nhận thêm (cùng họ phương pháp với TQ-15-S-1):** doc V46 §5.2 kể
  sự cố i18n 260/261 — 5 script khóa đếm đã bị sửa 260 → 261 theo giả định
  "thêm 1 key → 261 check" TRƯỚC KHI chạy `verify-i18n.ts`, gây fail dây
  chuyền V32→V45, rồi mới revert về 260. Đây là lần thứ hai trong cùng một
  vòng mà "sửa theo giả định trước khi đo" gây hậu quả dây chuyền (lần đầu
  là chính fixture kệ). Bài học kép của V46 §5.2 ("chạy script trực tiếp
  trước khi sửa bất kỳ khóa đếm nào") và bài học của TQ-15-S-1 ("đo tay thật
  trước khi sửa ngưỡng nào") là **cùng một bài học ở hai tầng khác nhau**:
  kiểm định của chúng ta tin giả định hơn tin số đo. V47 phải là vòng đầu
  tiên áp dụng bài học này một cách có hệ thống (xem §5.1).

## 3. Bằng chứng tay thật lần 2 + file PT — tôi đồng ý/không đồng ý ở đâu

### 3.1 Bốn điểm phản hồi tay thật lần 2 (2026-11-28 ~17:17, bản build V46 local)

| Điểm user nêu | Trạng thái sau V46 (theo code + PT) |
|---|---|
| (1) Tay không lấy được đồ trên kệ | Script 95/0 nhưng tay thật fail — 2 cơ chế cùng hỏng (TQ-15-S-1, TQ-15-S-2) |
| (2) Di chuyển chậm quá | Trễ cộng dồn ~300–500 ms qua 5 tầng (TQ-15-S-5) — ước lượng, chưa đo |
| (3) Tay đưa vào to ra thì tay ảo phải đi vào; di chuyển rộng hơn; mở cả màn hình vào chỉnh nút bấm | Dấu map Z chưa chốt (TQ-15-S-4, chờ đáp án (b)); dải Z bị nén (TQ-15-S-7); con trỏ-tay→DOM 0 dòng code (TQ-15-S-8) |
| (4) Xoay và phóng to còn yếu quá | Cổng 2 tay có thể chưa từng mở (TQ-15-S-3, chờ đáp án (a)); kẹp zoom vứt cử chỉ nhanh (TQ-15-S-6); xoay khung nhìn 0 dòng code |

### 3.2 Đối chiếu file PT — tôi đồng ý về cơ chế cả 8 nguyên nhân gốc (đã tự grep xác minh)

File PT §5 liệt kê 8 nguyên nhân gốc. Tôi đã tự grep/đọc lại từng hằng số
chính của PT trong phiên này (không chỉ tin file PT). Kết quả đối chiếu:

| # PT | Nguyên nhân gốc (tóm tắt) | Tôi xác minh bằng grep/đọc thật | Ý kiến của tôi |
|---|---|---|---|
| 1 | Tới kệ cần s/sRef ≤ 0,497 — tay xa camera gấp ~2 lần khoảng cách hiệu chuẩn | `src/hand-tracking/handMath.ts:295` (`HAND_DEPTH_LOG_K = 0.63`), `:347–350` (`depthFromHandSize`), `:367` (`SHELF_SNAP_Z_M = -0.44`); tính lại: ln(s/sRef) ≤ −0,44/0,63 = −0,698 → s/sRef ≤ 0,497 — **khớp** | **ĐỒNG Ý.** Đây là bằng chứng tính được, không phải ước lượng. Cộng thêm: fixture V46 `:235` dùng đúng 0,49 — pass với biên 1,5% (xem §2.2). |
| 2 | Cửa pose 'pinch' bắt 3 ngón kia xòe; tay thật nhón đồ cuộn 3 ngón → 'grab' không phát | `src/hand-tracking/handMath.ts:42` (`PINCH_ON_RATIO = 0.3`), `:449–466` (`classifyFingerPose`: `pinchRatio < PINCH_ON_RATIO && middleExt && ringExt && pinkyExt` → `'pinch'`), `:708–710` (`HandIntentMachine` đòi `pose === 'pinch'`) — **khớp** | **ĐỒNG Ý.** Đây là cửa chặn thứ hai của điểm (1), độc lập với cửa kệ. Sửa chỉ một cửa thì tay vẫn không lấy được đồ kệ (PT §5 lưu ý đúng). |
| 3 | Cổng 2 tay (trung vị < 40 ms trong 5 s) có thể chưa từng mở → zoom/xoay 2 tay chết hẳn, không chỉ yếu; + kẹp zoom ±3%/khung vứt cử chỉ nhanh | `src/hand-tracking/handMath.ts:1009–1011` (cổng 40 ms/5 s, đủ 30 mẫu), `:1066–1071` (`HAND_ZOOM_SPAN_CHANGE = 0.1`, `HAND_ZOOM_CONFIRM_MS = 200`, kẹp 0,97–1,03) — **khớp** | **ĐỒNG Ý.** Bổ sung của tôi: cổng là một chiều (latched) và máy hạ cấp CPU thì tắt + đếm lại — nên trên máy yếu cổng có thể "mở rồi đóng" mà không ai hay; V47 phải log trạng thái cổng theo thời gian, không chỉ đọc 1 số trung vị (xem §5.1). |
| 4 | Trễ cộng dồn ~300–500 ms qua 5 tầng (One Euro, kẹp tốc độ, commit 100 ms, inference chưa đo) | `src/components/hand-tracking/HandCameraPanel.tsx:165` (`filterZ: new OneEuroFilter(0.5)`), `src/hand-tracking/handMath.ts:301–302` (kẹp tốc độ 1,0 m/s XZ / 0,6 m/s cao), `:306` (`HAND_RELEASE_CONFIRM_MS = 100`), `:77` (`holdMs = 150`), `src/hand-tracking/handSession.ts:671` (commit thưa 100 ms) — **khớp** | **ĐỒNG Ý về cơ chế; GIỮ con số 300–500 ms ở dạng ƯỚC LƯỢNG, chưa đo.** PT tự ghi "ước tính, chưa đo" (§2.1) — tôi nhấn mạnh lại vì con số này sẽ bị trích dẫn như số đo nếu không ghi rõ. Cần `latencyMs` từ đáp án (a) + M6 mới chốt được ngân sách trễ thật. |
| 5 | Dấu map Z ngược trực giác user (tay to ra → Z+ về phía người xem; user nói "đi vào" = Z− sâu vào trong) | `src/hand-tracking/handMath.ts:347–350` (tay to ra → Z+) — **khớp** | **ĐỒNG Ý là ứng viên số 1, KHÔNG đồng ý kết luận vội.** PT tự xếp độ chắc chắn "Trung bình" và yêu cầu xác nhận 30 giây — tôi đồng ý hoàn toàn với sự thận trọng này. Quyết định lật dấu phụ thuộc đáp án (b) (TQ-15-S-4). |
| 6 | Dải Z bị nén: toàn bộ sâu bàn cần s/sRef ∈ [0,46, 2,17]; tư thế ngồi thật chỉ cho ~[0,86, 1,5] → Z thực tế chỉ ~[−0,10, +0,26] m | Cùng công thức `depthFromHandSize` đã xác minh; khoảng [0,86, 1,5] là ước lượng từ khoảng cách ngồi — **cơ chế khớp, số là ước lượng** | **ĐỒNG Ý về cơ chế; GIỮ khoảng s/sRef và Z thực tế ở dạng ước lượng cho tới khi M1 đo.** V52 sửa map Z phải dùng số M1, không dùng số ước lượng này để tính hằng số mới. |
| 7 | Xoay khung nhìn = 0 code; xoay vật kẹp ±3°/khung + dấu `HAND_ROTATE_SIGN = -1` chưa xác minh | grep `rotateViewport` = 0 trúng (toàn `src/`); `src/hand-tracking/handMath.ts:1507–1517` (`HAND_ROTATE_DEADZONE_DEG = 1`, `HAND_ROTATE_MAX_DEG_PER_FRAME = 3`, `HAND_ROTATE_CONFIRM_MS = 100`, `HAND_ROTATE_SIGN = -1`) — **khớp** | **ĐỒNG Ý.** Bổ sung của tôi: xác minh dấu/kẹp twist nên gộp vào V49 (test phân biệt 3 cử chỉ đã có trong thiết kế xoay khung nhìn §6.2), không mở vòng riêng — xem §4.3. |
| 8 | Chưa có chế độ con trỏ-tay→DOM — nút bấm ngoài tọa độ bàn, không tới được bằng nới clamp | `src/three-runtime/LabViewport3D.tsx:10257` là listener duy nhất của `'openlab:hand-cursor'` (grep toàn `src/` chỉ có 1 `addEventListener` cho sự kiện này, 3 điểm dispatch đều ở `src/components/hand-tracking/HandCameraPanel.tsx`) — **khớp** | **ĐỒNG Ý.** Đây là tính năng chưa tồn tại, không phải lỗi. Cần thiết kế + vòng riêng (TQ-15-S-8). |

**Hai điểm tôi bổ sung thêm so với PT (không phải bất đồng, mà là phần PT
chưa nói tới):**
- **PT chưa nói tới sự cố i18n 260/261 của V46 §5.2** — cùng họ lỗi phương
  pháp với TQ-15-S-1 (sửa theo giả định trước khi đo). Tôi đưa vào §2.3 để
  Điều hành thấy lỗi phương pháp đã xảy ra 2 lần trong 1 vòng, không phải 1
  lần.
- **PT §6.6 nói M1 "chỉ cần khi nghi clamp sai" — tôi không đồng ý hoàn
  toàn.** M1 vẫn nên chạy trong cùng buổi đo với M3 (rẻ, cùng setup máy +
  camera): nó xác nhận `HAND_LIMIT` trên tay thật ở mép khung — đúng nơi
  V46 vừa nới clamp. Mức ưu tiên thấp, nhưng không nên bỏ hẳn. Nếu M1 cho
  thấy tay ảo không tới mép bàn trên tay thật (do landmark 9 không bao giờ
  tới 0/1 khi tay ở mép khung), thì clamp V46 đúng về mặt số nhưng sai về
  mặt cảm giác — và đó là thông tin V52 cần.

## 4. Cụm tay có nhất quán với GĐ1–GĐ5 và lộ trình không?

### 4.1 Nhất quán với lộ trình Iron Man — CÒN nhất quán, nhưng 3 giả định của lộ trình đã bị tay thật bác bỏ một phần

| Giả định trong lộ trình / GĐ | Trạng thái sau tay thật lần 2 + PT |
|---|---|
| GĐ1: mapping tay 1:1, tay lại gần = vật lại gần (Z+) | **Bị nghi ngờ trực tiếp** (TQ-15-S-4): user 2 lần test đều nói "đưa vào". Quyết định GĐ1 về dấu Z có thể đã chốt ngược với trực giác user. Không phải lỗi code — là lỗi giả định thiết kế. Chờ đáp án (b). |
| GĐ2: chiều sâu từ cỡ tay log, 1 điểm hiệu chuẩn sRef | **Bị nghi ngờ về dải làm việc** (TQ-15-S-7): 1 điểm sRef nén toàn bộ bàn vào dải cỡ tay hẹp; kệ đòi s/sRef ≤ 0,497 ngoài tầm với. Lộ trình không sai về công thức, nhưng sai về giả định "tay thật đi hết dải cỡ tay đó". V52 phải xem lại (map phi tuyến / hiệu chuẩn 2 điểm — theo PT §3.3, chưa chốt phương án). |
| GĐ3: cổng 2 tay 40 ms/5 s + tracker zoom/twist | **Chưa từng được chứng minh là mở trên máy thật** (TQ-15-S-3): cổng có thể đóng vĩnh viễn trên máy user. Thiết kế GĐ3 đúng, nhưng cổng vào của nó là giả định về máy (median < 40 ms) chưa ai đo. V48 phải đo cổng trước (đáp án (a)). |
| GĐ4: độ trễ < 150 ms, One Euro beta = 0, commit 100 ms/lần | **Mục tiêu < 150 ms chưa từng đo; ngân sách trễ ước tính 300–500 ms vượt mục tiêu 2–3 lần** (TQ-15-S-5). GĐ4 chưa làm xong (đúng như Phiên 14 đã ghi) — nay có bằng chứng tay thật xác nhận nó là nút thắt thật, không phải nút thắt lý thuyết. V51 là vòng GĐ4. |
| GĐ5: twist xoay vật, kéo rời 2 tay | Twist có code nhưng kẹp ±3°/khung + dấu chưa xác minh (TQ-15-S-6); kéo rời (G9) chưa được user test tới. Không có mâu thuẫn mới với GĐ5 — chỉ là GĐ5 chưa được đo (M5). |

**Kết luận §4.1:** lộ trình không cần viết lại. Cái cần sửa là 3 giả định
đo lường của lộ trình (dấu Z, dải cỡ tay, median inference) — cả 3 đều là
"giả định chưa đo", không phải "thiết kế sai". Đây là ranh giới quan trọng:
**không thiết kế lại cụm tay, chỉ đo rồi hiệu chỉnh số** — đúng như user dặn
ở lần test đầu ("cần sửa, không thiết kế lại" cho zoom) và đúng tinh thần
file PT.

### 4.2 Nhất quán trong cụm tay (V46 → các vòng sửa tay → V48/V49)

- **V46 → V47 (chẩn đoán): nhất quán.** V46 khóa cơ chế bằng fixture tổng
  hợp; V47 đo cơ chế đó bằng tay thật. V47 không sửa code V46 — nó đo xem
  code V46 có gặp được tay thật không. Không có xung đột phạm vi.
- **V47 → V48/V49: nhất quán, nhưng có phụ thuộc một chiều.** V48 (zoom)
  cần đáp án (a) để biết cổng có mở không; V49 (xoay khung nhìn) cũng cần
  đáp án (a) vì cổng 2 tay là cổng vào chung (thiết kế xoay khung nhìn §6.1
  E7 đã ghi cổng GĐ3 áp dụng nguyên vẹn). Nếu (a) cho thấy median ≥ 40 ms,
  V48 và V49 đều phải quyết ngưỡng cổng TRƯỚC KHI sửa gain/tracker — nếu
  không, cả hai vòng sẽ sửa gain cho một cụm cử chỉ chưa bao giờ được bật.
  Đây là phụ thuộc quan trọng nhất trong cụm tay mà Phiên 14 chưa thấy rõ
  (Phiên 14 chỉ nói V48 "cần số đo", chưa nói V49 cũng bị chặn bởi cùng một
  số đo).
- **V48 ↔ V49: nhất quán qua bảng phân xử 3 cử chỉ.** Thiết kế xoay khung
  nhìn §5 đã có bảng 9 hàng phân xử zoom/twist/viewport-rotate (khóa cử chỉ
  confirm trước; hòa cùng khung thì zoom thắng). V48 sửa zoom KHÔNG được
  đổi luật khóa chéo này; V49 implement đúng bảng. Nếu V48 đổi ngưỡng vào
  zoom (span > 10%, giữ ≥ 200 ms) thì phải kiểm lại bảng phân xử còn đứng
  không — ghi rõ vào doc V48.
- **V50 (kệ + pose) ↔ V46: nhất quán, là follow-up có điều kiện.** V46 đã
  chốt kiểm chứng thì cơ chế của nó là "đúng" cho tới khi có bằng chứng
  ngược — nay bằng chứng ngược đã có (tay thật lần 2 + PT), nên V50 được mở
  theo đúng quy tắc thiết kế WF-11 §7 ("báo parent, không sửa chui; bằng
  chứng ghi vào doc vòng và xếp vòng sửa follow-up"). V50 sửa đúng 2 cửa
  (đường tới kệ + cửa pose), không sửa lại toàn bộ V46.
- **V51 (tốc độ) ↔ V46/V48/V49: nhất quán, nhưng là vòng chạm nhiều tầng
  nhất.** One Euro beta, kẹp tốc độ, commit 100 ms đều là hằng số dùng chung
  cho mọi cử chỉ tay — V51 đổi chúng sẽ ảnh hưởng V46/V48/V49 đã chốt. Vì
  vậy V51 PHẢI chạy lại battery đầy đủ + đo lại M3/M4/M5 sau vòng (không chỉ
  chạy script V51 mới). Ghi rõ điều này khi giao V51.
- **V52 (chiều sâu) ↔ V50: nhất quán, nhưng thứ tự quan trọng.** V50 sửa
  đường tới kệ theo X + cao (không phụ thuộc dấu Z) nên làm TRƯỚC V52; V52
  sửa map Z (phụ thuộc đáp án (b)) nên làm SAU. Nếu đảo thứ tự, V52 lật dấu
  Z sẽ đổi luôn điều kiện vào kệ của V50 và phải làm lại V50.

### 4.3 Thiết kế xoay khung nhìn — còn nhất quán sau tay thật lần 2 không?

- **Còn nhất quán, với 2 đính chính.** Thiết kế
  `docs/implementation/THIET_KE_XOAY_KHUNG_NHIN_2_TAY.md` (671 dòng) đã trả
  lời đủ 8 câu hỏi Phiên 14 §4 mục 2 (phân biệt twist/viewport-rotate, tâm
  quay là tâm bàn, giới hạn ±120°, hành vi khi đang cầm, vùng chết, điều kiện
  freezeZ, dấu hiệu nhìn thấy được, D-46 tách riêng M5). Không cần viết lại.
- **Đính chính 1:** thiết kế §0 ghi "chunk V44 đang 1.003.475 B" — nay đã là
  1.004.600 B (V46). Khi giao V49 phải dùng số mới (headroom còn 25.400 B
  tới báo động) — xem TQ-15-G-3.
- **Đính chính 2:** thiết kế §6.1 E7 đã ghi cổng 2 tay áp dụng cho xoay
  khung nhìn, nhưng chưa nói rõ "nếu cổng chưa từng mở trên máy user thì V49
  cũng chết" — nay file PT §4.1 làm rõ điểm này. V49 phải có bước chẩn đoán
  cổng trong kiểm chứng vòng (đo "2 TAY" có hiện không trước khi assert
  tracker quay đúng).
- **Xác minh dấu/kẹp twist (G8) gộp vào V49**, không mở vòng riêng: thiết kế
  xoay khung nhìn §6.2 đã yêu cầu test khóa phân biệt 3 cử chỉ trên cùng
  fixture — thêm 2 assert (dấu `HAND_ROTATE_SIGN` đúng chiều vặn tay thật;
  kẹp ±3°/khung có đủ cho vặn nhanh không) vào cùng nhóm test đó. Twist là
  cử chỉ cũ đã kiểm định; chỉ xác minh lại dấu/gain bằng tay thật (M5b), không
  sửa tracker twist trong V49 trừ khi M5b chứng minh dấu ngược (lúc đó đổi 1
  hằng số, ghi rõ vào doc V49).

## 5. Hàng đợi xếp lại theo lệnh ưu tiên mới + thứ tự vòng sửa tay

### 5.1 Vì sao cần vòng chẩn đoán riêng (V47) thay vì gộp vào V48

Câu hỏi của nhiệm vụ: có cần vòng chẩn đoán riêng cho lỗi kệ trước V48 hay
gộp vào V48? **Trả lời: CẦN VÒNG RIÊNG (V47), không gộp.** 4 lý do:

1. **Lỗi kệ là lỗi đo, không phải lỗi sửa.** File PT chứng minh 2 cửa chặn
   (tỉ lệ cỡ tay + cửa pose) bằng tính toán từ code, nhưng chưa có số đo thật
   nào cho biết cửa nào đóng nhiều nhất trên tay thật (PT §1.5.3 nói rõ "đo
   thực M3 trước khi sửa xong"). Gộp chẩn đoán vào V48 (vòng sửa zoom) sẽ
   trộn 2 loại rủi ro (đo kệ + sửa zoom) vào 1 battery — khi fail không biết
   lỗi ở đâu, đúng kiểu vòng "quá tải" mà các phiên trước đã nhiều lần yêu
   cầu tách (thiết kế photogate §4.1 nói cùng nguyên tắc này).
2. **V47 đo cho cả cụm tay, không chỉ cho kệ.** Cùng một lần đo (HUD + M3 +
   log quỹ đạo), V47 cung cấp số cho V48 (cổng có mở không), V50 (cửa nào
   đóng nhiều nhất), V51 (latencyMs thật), V52 (dải s/sRef thật). Gộp vào
   V48 thì V50/V51/V52 vẫn phải đo lại — tốn hơn, không tiết kiệm hơn.
3. **V47 không sửa ngưỡng nào nên không thể fail theo kiểu "sửa sai".**
   Phạm vi của nó là đo + ghi log + replay — nếu đo cho thấy giả định PT sai
   (vd. s/sRef thật ra được 0,45), thì đó là kết quả tốt (rẻ hơn một vòng sửa
   sai hướng). Một vòng sửa gộp chẩn đoán không có tính chất này.
4. **Tiền lệ:** Phiên 14 đã tách "thiết kế xoay khung nhìn" khỏi "triển khai
   V49" vì cùng lý do (cần trả lời câu hỏi trước khi code). V47 là phiên bản
   đo lường của cùng nguyên tắc đó.

**Phạm vi đóng băng đề xuất cho V47 (để Điều hành chốt):**
- (a) Ghi log quỹ đạo tay thật trong panel: mỗi khung ghi landmark 9 (x/y),
  s/sRef, điểm bench tính được (x/z/cao), `isShelfZone`, `freezeZ`, trạng
  thái cổng 2 tay, pose — xuất được file JSON để replay (không gửi dữ liệu
  đi đâu, chỉ lưu local để đo).
- (b) Harness replay trong script mới: đưa quỹ đạo đã ghi qua
  `benchPointFromHand` + `findNearestHandTarget` + `classifyFingerPose` +
  `HandIntentMachine`, đếm tỉ lệ khung đạt từng cửa (kệ/pose/grab) — lần đầu
  tiên kiểm định của chúng ta chạy trên dữ liệu tay thật thay vì fixture tự
  điền.
- (c) Giao thức đo M3 (+ M1 chạy cùng buổi, rẻ — xem §3.2) và checklist HUD
  đáp án (a) — V47 thu thập đáp án (a) nếu user chưa gửi; nếu user đã gửi
  trước V47 thì V47 dùng luôn.
- (d) KHÔNG sửa ngưỡng/hằng số nào (không nới `SHELF_SNAP_Z_M`, không nới
  cửa pose, không đổi cổng 2 tay, không tune One Euro). KHÔNG chạm V42.
- Kiểm chứng V47: script mới (log + replay + đếm tỉ lệ cửa) + battery + tsc
  + build + chunk + i18n như mọi vòng. Số đo M3 thật ghi vào doc V47 (không
  phải "chưa đo" nữa — đây là vòng đầu tiên làm giảm con số 46 "chưa đo").

### 5.2 Thứ tự vòng sửa tay đề xuất (lấy theo logic file PT)

| Thứ tự | Vòng | Nội dung (1 mục) | Phụ thuộc / điều kiện vào |
|---|---|---|---|
| 0 | **V42** (đang làm) | WF-05 bước 2 — giữ số, giữ phạm vi Phiên 14 §2.4 | Đang triển khai song song; xong rồi chuyển toàn lực sang cụm tay |
| 1 | **V47** (mới) | Chẩn đoán tay thật: log quỹ đạo + replay + M3/M1 + thu thập đáp án (a) | Không phụ thuộc đáp án nào (chính nó đi thu thập đáp án (a)); không sửa ngưỡng |
| 2 | **V48** (giữ số Phiên 14) | Sửa zoom 2 tay: chẩn đoán cổng TRƯỚC (theo đáp án (a)), rồi sửa luật mất mát zoom (tích lũy phần thừa thay vì vứt — theo PT §4.5.2) + hint spread-while-holding (CM-14-S-5, đã chốt Phiên 14) | Đáp án (a): nếu cổng đóng (median ≥ 40 ms) thì quyết ngưỡng cổng trước khi sửa gain; nếu không có (a) thì V48 hoãn phần gain, chỉ làm phần chẩn đoán + hint |
| 3 | **V49** (giữ số Phiên 14) | Xoay khung nhìn theo thiết kế đã có (671 dòng) + xác minh dấu/kẹp twist trong test phân biệt 3 cử chỉ (xem §4.3) | Đáp án (a) (cổng 2 tay là cổng vào chung); thiết kế đã có, không thiết kế lại |
| 4 | **V50** (mới) | Lấy đồ kệ + cửa pose: dính kệ theo X + cao (theo PT §1.5.1) + nới dải cao kệ theo số M3 + nới cửa pose 'pinch' (theo PT §1.5.2, giữ loại nắm đấm) | Số M3 từ V47 (biết cửa nào đóng nhiều nhất); KHÔNG phụ thuộc đáp án (b) (dính kệ theo X + cao không dùng dấu Z) |
| 5 | **V51** (mới) | Tốc độ/mượt (GĐ4): One Euro beta > 0 + nới kẹp tốc độ tay + rút commit 100 ms → 50 ms (theo PT §2.3, chỉ sau khi có số đo) | Đáp án (a) (`latencyMs` + trung vị inference) + M6; chạy lại battery đầy đủ + đo lại M3/M4/M5 sau vòng (vì đổi hằng dùng chung) |
| 6 | **V52** (mới) | Chiều sâu: dấu map Z + dải Z (LOG_K / map phi tuyến / hiệu chuẩn 2 điểm — phương án chốt theo số M1) + nới dải cao kệ nếu M3 yêu cầu | **Đáp án (b) BẮT BUỘC** (không lật dấu trước khi có (b)); số M1 từ V47 |

**Quy tắc điều kiện (để Điều hành áp dụng nếu đáp án về muộn):**
- Nếu (a) về và cho thấy median ≥ 50 ms (máy đã rơi vào nấc bỏ khung 15 Hz):
  V51 (tốc độ) đổi chỗ lên trước V50 — vì máy ở nấc 15 Hz thì mọi vòng tay
  đều chậm, sửa kệ trước cũng không cảm nhận được. Điều hành quyết khi có số.
- Nếu (b) về và nói "tay ảo đi sâu vào trong" (Z−): V52 lật dấu; nếu (b) nói
  "đi về phía tôi" (Z+): V52 giữ dấu, chỉ sửa dải Z. Cả hai trường hợp V52
  vẫn làm (dải Z nén là vấn đề độc lập với dấu).
- Nếu báo cáo NCKH giao xong và đề xuất thứ tự khác: Điều hành đối chiếu với
  bảng này, ghi rõ điểm khác + lý do chọn thứ tự cuối vào biên bản Phiên 15
  — không tự ý sửa thứ tự trong lúc triển khai V47.

### 5.3 Hàng đợi sau cụm tay (giữ thứ tự tương đối của Phiên 14, lùi sau cụm tay theo lệnh user)

V53/V54/V55 = WF-11 (xem §7) → WF-01 b.1 → KT-04+KT-05 → rubric C-20
(chờ user xác nhận biến thể (a)+(c) — Phiên 14 §7.2) → cụm photogate P1–P3
(xem §5.4) → nhóm guard (vòng nối solver vào WF-15) → S-9/S-10 (tài liệu giáo
viên; hạn bắt buộc: dòng A3 + các dòng phục vụ tiết đầu dùng tay phải có TRƯỚC
tiết đầu tiên dùng tay sau merge — doc V45 đã mang câu dặn miệng tạm thời) →
N-5b (châm đèn bằng tay) → cử chỉ kệ #19 → mô hình nhiệt #20 → vòng doc đầy
đủ (khi đủ trigger §6).

**Thiết kế con trỏ-tay→DOM (chế độ chung, theo điểm (3) của user):** viết song
song với V47–V49 (như tiền lệ thiết kế V42 viết song song với V44, thiết kế
xoay khung nhìn viết song song với V46); vòng triển khai xếp SAU WF-11 (số V
do Điều hành gán sau, không gán trước để khỏi xê dịch số WF-11). Lý do: WF11-3
đã có quyết định thu hẹp tay→DOM của riêng nó (2 cử chỉ: chụm-giữ 500 ms châm
lửa + tap/giữ đồng hồ — thiết kế WF-11 §5.3 §0), đủ cho WF-11; chế độ con trỏ
chung là hệ thống mới lớn hơn, không phải tiền đề của WF-11. Không để WF-11
chờ chế độ con trỏ chung.

### 5.4 Cụm photogate — vị trí trong hàng đợi (đề xuất của tôi, khác một phần với thiết kế photogate)

Thiết kế photogate §4.2 đề xuất cụm P1–P3 "sau vòng C-20, xen trước nhóm guard
sau rubric nếu hội đồng chốt — vì WF-04 là workflow duy nhất còn bước chết".
Tôi **đồng ý đặt sau C-20 và trước nhóm guard** (theo đề xuất đó), với 2 lý do
bổ sung: (i) phương án dự phòng §5 của thiết kế (thử = 28,33 điểm) áp dụng
trong vòng C-20 làm cầu tạm — cụm photogate là đáp án thật cho cùng vấn đề,
nên đi ngay sau C-20 để cầu tạm tồn tại ngắn nhất; (ii) cụm photogate cần câu
trả lời Q1/Q4 từ phòng lab — xếp sau C-20 cho lab thời gian trả lời trong lúc
C-20 chạy. **Bất đồng nhỏ với thiết kế photogate:** thiết kế nói "không chặn
P1" nếu chưa có Q1/Q4 (làm với giá trị mặc định + `reported`). Tôi đồng ý cho
P1, nhưng P2 (guard + GUM) không nên chốt số `PHOTOGATE_TIMER` khi chưa có
Q1 — P2 có thể hoãn 1 nhịp nếu Q1 chưa về, không "sửa cho có" bằng số mặc
định. Điều hành phán điểm này khi giao P2.

## 6. Phát hiện xếp mức

### 6.1 Nghiêm trọng

- **TQ-15-S-1 — Phương pháp kiểm định mù 3 chỗ: script xanh mà tay thật lỗi.**
  Vị trí: `scripts/verify-vong46-tay-t1.ts:184` (tự điền `P_SHELF`), `:235`
  (tự điền s/sRef = 0,49), `:283` (tự điền BenchPoint kệ); không có check nào
  qua `classifyFingerPose` với chụm thật, không có check nào đo trễ.
  Hành vi hiện tại: script 95/0 nhưng tay thật không lấy được đồ kệ — kiểm
  định chứng minh "logic đúng khi đầu vào đã đúng", không chứng minh "đầu vào
  thật có đạt được không". Hành vi đúng: kiểm định chạy trên dữ liệu tay thật
  (replay quỹ đạo đã ghi) + đo trễ trên máy thật. Bằng chứng tính được:
  ngưỡng kệ cần s/sRef ≤ 0,497, fixture dùng 0,49 — pass với biên 1,5%.
  Đề xuất: vòng chẩn đoán riêng V47 (§5.1), không gộp vào V48; không sửa
  ngưỡng nào trước khi V47 có số. Đây là phát hiện nghiêm trọng nhất phiên
  này vì nó làm mất giá trị của mọi script xanh sau này nếu không sửa phương
  pháp.
- **TQ-15-S-2 — Cửa pose 'pinch' loại chụm thật, 'grab' không bao giờ phát.**
  Vị trí: `src/hand-tracking/handMath.ts:463` (`pinchRatio < PINCH_ON_RATIO
  && middleExt && ringExt && pinkyExt` → `'pinch'`), `:708–710`
  (`HandIntentMachine` đòi `pose === 'pinch'`), `:42` (`PINCH_ON_RATIO =
  0.3`). Hành vi hiện tại: tay thật nhón đồ (3 ngón giữa/áp út/út cuộn) →
  pose `'other'` → không vào `'grab-intent'` dù tỉ lệ chụm đã đạt 0,20.
  Hành vi đúng: 'pinch' chỉ cần tỉ lệ chụm (+ điều kiện chống nắm đấm còn
  lại: tỉ lệ hiệu dụng = 1,0 khi pose `'fist'` — theo PT §1.5.2). Đề xuất:
  sửa trong V50 (cùng vòng với đường tới kệ, vì cả hai cùng chặn điểm (1));
  không sửa trong V47 (V47 chỉ đo).
- **TQ-15-S-3 — Cổng 2 tay có thể chưa từng mở trên máy user → zoom/xoay 2
  tay chết hẳn, không chỉ yếu.**
  Vị trí: `src/hand-tracking/handMath.ts:1009–1011`
  (`HAND_TWO_HANDS_GATE_MEDIAN_MS = 40`, `HAND_TWO_HANDS_GATE_WINDOW_MS =
  5000`, cần đủ 30 mẫu; một chiều, máy hạ cấp CPU thì tắt + đếm lại).
  Hành vi hiện tại: nếu trung vị inference trên máy user ≥ 40 ms thì
  `numHands` giữ 1 — không có tay thứ hai, zoom/xoay vật 2 tay/cầm 2 tay đều
  chết. Triệu chứng test lần 1 ("không phóng to được bằng 2 tay") khớp cổng
  đóng. Hành vi đúng: biết cổng có mở không TRƯỚC KHI bàn gain (đáp án (a)).
  Đề xuất: V47 log trạng thái cổng theo thời gian + thu thập đáp án (a); V48
  chẩn đoán cổng trước, rồi mới sửa gain. Phụ thuộc đáp án (a).
- **TQ-15-S-4 — Dấu map Z chưa chốt; KHÔNG lật dấu trước đáp án (b).**
  Vị trí: `src/hand-tracking/handMath.ts:347–350` (`depthFromHandSize`:
  tay to ra → Z+ về phía người xem). Hành vi hiện tại: tay tiến lại gần
  camera → tay ảo đi về phía người xem (mép trước bàn). Lời user (2 lần
  test): "tay đưa vào thì tay ảo phải đi vào" — đọc tự nhiên nhất là Z−
  (sâu vào trong, về phía kệ). Hành vi đúng: chưa biết — cần đáp án (b).
  Đề xuất: **không đề xuất lật dấu trong báo cáo này**; V52 quyết theo đáp
  án (b). Lật sai còn tệ hơn giữ nguyên (PT §3.2). Phụ thuộc đáp án (b).

### 6.2 Nên sửa

- **TQ-15-S-5 — Trễ cộng dồn ~300–500 ms qua 5 tầng, vượt mục tiêu < 150 ms
  của lộ trình 2–3 lần (ước lượng, chưa đo).**
  Vị trí: `src/components/hand-tracking/HandCameraPanel.tsx:165` (One Euro Z
  0,5 Hz); `src/hand-tracking/handMath.ts:301–302` (kẹp tốc độ 1,0 m/s XZ /
  0,6 m/s cao); `src/hand-tracking/handSession.ts:671` (commit vị trí vật
  thưa 100 ms); `src/hand-tracking/handMath.ts:77` (giữ chụm 150 ms mới
  cầm), `:306` (xác nhận buông 100 ms); inference chưa đo (đáp án (a)).
  Hành vi hiện tại: tay ảo mượt nhưng trễ pha — user cảm thấy "chậm" chứ
  không phải "giật" (đúng như PT §2.2 phân tích: mọi tầng đều làm mượt bằng
  cách đi chậm lại). Hành vi đúng: ngân sách trễ đo được ≤ 150 ms (M6 +
  `latencyMs`). Đề xuất: V51 sau khi có đáp án (a) + M6 — tăng beta One Euro,
  nới kẹp tốc độ, rút commit 100 ms → 50 ms (theo PT §2.3, thứ tự: đo trước,
  tune sau; người triển khai V51 grep khóa liên quan tới 100 ms trước khi
  đổi, vì có thể script cũ khóa hành vi commit thưa). Phụ thuộc đáp án (a).
- **TQ-15-S-6 — Gain zoom vứt bỏ phần lớn cử chỉ nhanh; kẹp/dấu twist chưa
  xác minh.**
  Vị trí: `src/hand-tracking/handMath.ts:1070–1071` (kẹp zoom 0,97–1,03/khung
  + `lastSpan = span` thật — phần span đổi vượt 3%/khung bị vứt vĩnh viễn);
  `:1507–1517` (twist: vùng chết 1°, kẹp ±3°/khung, xác nhận 100 ms,
  `HAND_ROTATE_SIGN = -1` là ước lượng ban đầu). Hành vi hiện tại: user mở
  tay nhanh 20% trong 0,2 s chỉ giữ được ~1,19×; vặn nhanh bị cắt ngọn; dấu
  xoay vật chưa xác minh. Hành vi đúng: zoom tích lũy phần thừa rồi xả dần
  (theo PT §4.5.2) hoặc tăng kẹp khi span đổi nhanh; twist xác minh dấu bằng
  tay thật. Đề xuất: zoom sửa trong V48; twist xác minh trong V49 (test phân
  biệt 3 cử chỉ — xem §4.3). Lưu ý: sửa gain zoom phải kiểm lại bảng phân xử
  3 cử chỉ (thiết kế xoay khung nhìn §5) còn đứng không.
- **TQ-15-S-7 — Dải Z bị nén: toàn bộ sâu bàn cần s/sRef ∈ [0,46, 2,17],
  tư thế ngồi thật chỉ cho ~[0,86, 1,5].**
  Vị trí: cùng công thức `src/hand-tracking/handMath.ts:347–350` (LOG_K =
  0,63). Hành vi hiện tại: Z thực tế chỉ chạy ~[−0,10, +0,26] m — chưa tới
  một nửa bàn — nên user cảm thấy "di chuyển hẹp" dù clamp tay V46 đã mở tới
  mép bàn. Hành vi đúng: map Z phủ hết bàn trong dải cỡ tay tay thật đi được
  (map phi tuyến / hiệu chuẩn 2 điểm — phương án chốt theo số M1, chưa chốt
  trong phiên này). Đề xuất: V52, sau đáp án (b). Các số [0,86, 1,5] và
  [−0,10, +0,26] là ước lượng của PT — giữ ở dạng ước lượng tới khi M1 đo.
- **TQ-15-S-8 — Chưa có chế độ con trỏ-tay→DOM (0 dòng code).**
  Vị trí: `'openlab:hand-cursor'` chỉ có 1 listener
  (`src/three-runtime/LabViewport3D.tsx:10257`); tay ảo chỉ sống trong tọa
  độ bàn (`src/three-runtime/benchMath.ts:53–54`, X ±1,20 / Z ±0,4875).
  Hành vi hiện tại: không có đường nào từ tay tới nút/panel DOM. Hành vi
  đúng: chế độ con trỏ-tay→DOM riêng (map X/Y ảnh → tọa độ màn hình,
  dwell/click bằng chụm — theo PT §3.4). Đề xuất: thiết kế viết song song
  V47–V49; vòng triển khai sau WF-11 (xem §5.3). User lần 2 đã mở cửa phạm
  vi này ("có thể mở cả màn hình vào chỉnh các khu vực nút bấm luôn nếu
  cần") — nhưng đây vẫn là tính năng mới, không phải lỗi, nên không chen
  trước cụm tay sửa lỗi.
- **TQ-15-S-9 — Thiết kế photogate §2.2 mang lý do đã lỗi thời sau V46.**
  Vị trí: `docs/implementation/THIET_KE_WF04_B1_PHOTOGATE.md` §2.2 ("kệ Z =
  −0,450 m đã ngoài clamp tay ±0,435 m" — và bảng §1/§2.1 ghi giới hạn đặt
  vật ±0,435 m). Hành vi hiện tại: sau V46, giới hạn TAY là ±0,4875 m
  (`src/three-runtime/benchMath.ts:54`) — kệ đã trong tầm tay; câu "kệ ngoài
  clamp tay" sai. (Giới hạn TÂM VẬT ±0,435 m vẫn đúng — chỉ giới hạn tay đổi.)
  Hành vi đúng: sửa câu đó thành "máng đặt trên bàn vì thao tác thả bi cần
  không gian bàn" (lý do còn lại, vẫn đứng). Đề xuất: sửa khi giao cụm
  photogate, không chờ vòng doc; không sửa lẻ lúc này vì cụm chưa tới lượt.
  Đây là drift do V46 gây ra mà doc V46 §5 không liệt kê (doc V46 chỉ liệt
  kê doc sống nó chạm: GOAL + roadmap).
- **TQ-15-S-10 — Thiết kế V42: toàn bộ địa chỉ `App.tsx` lệch +10 dòng — vẫn
  mở (kế thừa Phiên 14 TQ-14-S-1).**
  Vị trí: `docs/implementation/INTL_VONG42_WF05_STEP2_DESIGN.md` (PSU `:1274`
  thật `:1264`, K `:1293` thật `:1283`, solver `:1600` thật `:1590`,
  `multimeterValue` `:2343–2385` thật `:2333–2375`, `toggle-switch` `:5409`
  thật `:5399`). V42 đang triển khai song song — người triển khai phải áp
  bảng hiệu chỉnh (trừ 10 cho mọi địa chỉ `App.tsx`) và grep lại biên range
  đường đọc Ω trước khi sửa. Hội đồng không đụng phạm vi V42 trong phiên này.
- **TQ-15-S-11 — Số đo trung vị inference trên máy user vẫn chưa có (đáp án
  (a) đang chờ) — chặn chẩn đoán cổng V48.**
  Vị trí: đã nhờ user đọc HUD `?perf=1` từ 28/11, chưa có số (file PT §2.1
  + §6.1). Hành vi đúng: 4 số HUD + "2 TAY" có hiện không — thu thập trong
  V47 nếu user chưa gửi. Không có số này thì V48 không được sửa gain (chỉ làm
  phần chẩn đoán + hint). Phụ thuộc đáp án (a).

### 6.3 Ghi chú

- **TQ-15-G-1 — Báo cáo NCKH chưa có lúc viết báo cáo** (tìm bằng `ls -t` +
  tìm tên chứa NCKH/cụm tay + grep "NCKH" toàn `docs/implementation/` — 0
  trúng). Thứ tự vòng sửa tay trong báo cáo này lấy theo logic file PT; Điều
  hành đối chiếu lại khi NCKH giao xong (xem §5.2).
- **TQ-15-G-2 — Doc V46 §2 ghi script "589 mới" nhưng `wc -l` = 597 dòng**
  (doc V46 §6 ghi đúng 597). Lệch 8 dòng đếm — không ảnh hưởng kết quả kiểm
  định (95/0). Ghi để vòng sau khỏi sao chép số 589.
- **TQ-15-G-3 — Thiết kế xoay khung nhìn §0 ghi chunk V44 1.003.475 B (ảnh
  chụp lúc viết); nay 1.004.600 B.** Khi giao V49 dùng số mới; headroom còn
  25.400 B tới báo động. Không cần sửa thiết kế (nó ghi đúng số lúc viết).
- **TQ-15-G-4 — V46 trigger §6: tự kiểm lại, KHÔNG kích hoạt** (xem §2.3).
  Không kéo vòng doc lên sớm.
- **TQ-15-G-5 — Các con số ước lượng của PT phải giữ ở dạng ước lượng:**
  s/sRef thật ~0,70–0,78 ở 60 cm (PT §1.2), trễ ~300–500 ms (PT §2.1), dải
  s/sRef ngồi thật ~[0,86, 1,5] (PT §3.3). Tôi đồng ý cơ chế, nhưng các số
  này chưa đo — không dùng chúng để tính hằng số mới trong V50/V51/V52.
- **TQ-15-G-6 — Script V46 đếm tĩnh 94 `check(` vs runtime 95:** chênh đúng
  1, khớp mẫu có 1 check trong thân vòng lặp sub-run (cùng mẫu V44). Không
  phải lỗi.
- **TQ-15-G-7 — Kế thừa, không thay đổi:** S-17 (rubric C-20) vẫn MỞ, chờ
  user xác nhận biến thể (a)+(c); UD-N-1 (Vòng 6–46 chưa lên web) vẫn MỞ;
  Q1–Q5 của V42 giữ mặc định Phiên 14; D-46 vẫn "chưa đo"; catalog map 6
  hàng lỗi thời (CM-12-S-4) vẫn để vòng doc đầy đủ; KT-11-S-2/KT-11-S-3,
  CM-13-G-3 vẫn chờ vòng chạm dây nối đó.
- **TQ-15-G-8 — V45 đã chốt:** script 81/0, chunk 1.003.993 B
  (`docs/implementation/INTL_VONG45_ROTATE_TOAST.md` §7); GOAL.md đã lên số
  V46 đúng mẫu (không viết "Vòng 1–46" trơn).
- **TQ-15-G-9 — File PT thêm giả định tay cần ghi vào bảng tổng khi có vòng
  triển khai:** (i) sRef mặc định 0,19 × videoWidth (PT §1.2 — tôi chưa tự
  xác minh dòng code này, ghi theo PT); (ii) dải s/sRef ngồi thật; (iii) tỉ lệ
  chụm thật khi nhón đồ. Không ghi vội vào bảng trong phiên này — vòng V47
  đo xong mới ghi số đo thật, tránh thêm giả định mới trong lúc đang dọn giả
  định cũ.

## 7. Gán số vòng chính thức cho 3 vòng WF-11 (đề xuất)

**Đề xuất: WF11-1 = V53, WF11-2 = V54, WF11-3 = V55** — theo thứ tự triển
khai trong thiết kế WF-11 §6 (WF11-1 → WF11-2 → WF11-3), ngay sau cụm tay
V47–V52 và sau V42. Cơ sở đếm: V42 (đang làm) → V47 chẩn đoán → V48 zoom →
V49 xoay khung nhìn → V50 kệ + pose → V51 tốc độ → V52 chiều sâu → **V53/V54/
V55 WF-11** → WF-01 b.1 → KT-04+KT-05 → C-20 → photogate P1–P3 → nhóm guard
→ S-9/S-10 → N-5b → kệ #19 → nhiệt #20.

**Quy tắc dịch số (để Điều hành áp dụng nếu thứ tự cụm tay đổi):** WF-11
luôn là 3 số liên tiếp ngay sau vòng cuối cùng của cụm tay. Nếu Điều hành bỏ
V47 (không chẩn đoán riêng) thì WF-11 = V52/V53/V54; nếu gộp V50+V51 thành
một vòng thì WF-11 = V52/V53/V54; nếu tách thêm vòng (vd. con trỏ-tay→DOM
chen trước WF-11) thì WF-11 dịch lên tương ứng. Trong mọi trường hợp, doc mỗi
vòng WF-11 ghi cả hai tên ("Vòng WF11-1 (số V chính thức: V53)") theo đúng
quy ước thiết kế WF-11 §0.

**Kiểm tra nhất quán của việc gán số này với thiết kế WF-11:**
- Thiết kế WF-11 §9 mục 1 đã dặn hội đồng phiên giao vòng gán số chính thức —
  nay gán V53/V54/V55, đúng nhiệm vụ của phiên này.
- Thiết kế WF-11 §2 ước chunk lúc tới WF-11 ≈ 1.009–1.012 MB (tính từ V44);
  ước tính mới của tôi (§1) là 1.011–1.016 MB — cao hơn một chút vì cụm tay
  nay là 6 vòng thay vì 2 (V48/V49) như Phiên 14 dự tính. Cả hai ước tính đều
  dưới báo động 1.030.000 B; quy tắc "3 vòng WF-11 cộng lại ≤ +3 KB, vượt thì
  dừng" (thiết kế WF-11 §2 mục 1) vẫn đứng.
- Thiết kế WF-11 §4.2 nói WF11-2 phụ thuộc V46 — nay V46 đã xong, cộng thêm
  V50 (kệ + pose) xong trước WF-11 thì WF11-2 càng vững (đường lấy cốc từ kệ
  lên lưới là đúng phần V50 sửa). Không có phụ thuộc mới nào chặn WF-11.
- Thiết kế WF-11 §5.2: WF11-3 cần quyết định tay→DOM thu hẹp (§0) trước khi
  viết code — quyết định đó đã có trong thiết kế; không chờ chế độ con trỏ
  chung (§5.3).

## 8. Checklist "đủ điều kiện thương mại"

"Thương mại" ở đây nghĩa là: xong hết hàng đợi code + 4 việc ngoài code, rồi
mới nói tới phát hành cho lớp thật dùng. Chưa đạt — còn xa.

### 8.1 Vòng code còn lại (ước tính, chưa phải số hội đồng chốt)

| Nhóm | Vòng | Trạng thái |
|---|---|---|
| Đang làm | V42 (WF-05 bước 2) | Đang triển khai song song |
| Cụm tay | V47 chẩn đoán, V48 zoom, V49 xoay khung nhìn, V50 kệ + pose, V51 tốc độ, V52 chiều sâu | Chưa làm (V47–V52 là vòng mới từ tay thật lần 2 + PT) |
| WF-11 | V53/V54/V55 | Thiết kế đã có, chưa triển khai |
| Workflow/guard | WF-01 b.1, KT-04+KT-05, rubric C-20 (chờ user), nhóm guard (nối solver WF-15) | Chưa làm |
| Thiết bị/vật lý | Cụm photogate P1–P3 (sau C-20), N-5b, cử chỉ kệ #19, mô hình nhiệt #20 | Chưa làm (photogate có thiết kế; N-5b cần thiết kế) |
| Tài liệu | S-9/S-10 (tài liệu giáo viên), vòng doc đầy đủ (khi đủ trigger) | Chưa làm |
| Con trỏ-tay→DOM | Thiết kế (song song V47–V49) + vòng triển khai (sau WF-11, chưa gán số) | Chưa làm |

**Tổng: ~22 vòng code còn lại** (1 V42 + 6 cụm tay + 3 WF-11 + 4
workflow/guard + 4 thiết bị/vật lý + 2 tài liệu/doc + 1 con trỏ-tay→DOM +
1 vòng triển khai con trỏ — tùy cách đếm nhóm guard/S-9/S-10). **Mốc ước tính:
~Vòng 68** (từ V47). Phiên 14 ước ~Vòng 65 — nay +3 vì cụm tay nở từ 2 vòng
(V48/V49) thành 6 vòng (V47–V52) sau tay thật lần 2. Đây là ước tính từ
phép đếm hàng đợi hiện tại, không phải cam kết thời gian; hội đồng chưa gán
số chính thức cho các vòng sau WF-11 (trừ photogate P1–P3 đã có tên gọi tạm
trong thiết kế của nó).

### 8.2 Bốn việc ngoài code (chưa việc nào xong)

1. **Đo thực M1–M6 / lớp thật — 46 mục "chưa đo", 0 đã đo.** Grep
   `docs/implementation/MA_TRAN_WF_TAY.md` = 46 trúng "Chưa đo". Nay đã có
   giao thức đo chi tiết (file PT §6 cho M3/M4/M5/M6 + Phiên 14 §6.2 cho
   M1–M6) và V47 sẽ đo đợt đầu (M1/M3 + HUD) — nhưng giao thức không phải là
   số đo. Chưa đo được mục nào thì chưa thể tuyên bố cụm tay "đạt" — chỉ
   tuyên bố "đã sửa theo fixture".
2. **Lab xác nhận 33 giả định — 0 đã xác nhận.** Bảng
   `docs/implementation/BANG_TONG_GIA_DINH_LAB.md` giữ 33 mục, 0 đã xác nhận
   (không đổi trong phiên này). Trong đó #11/#12 (số nhiệt WF-11) và #23
   (máng + cổng quang) sẽ được WF-11/photogate xử lý ở tầng code, nhưng
   "xác nhận lab" vẫn cần biên bản đo thật — code không tự xác nhận được.
3. **Nhà trường duyệt INT-11 + mẫu đồng ý phụ huynh (N-2-approval).**
   INT-11 quyết Q2 (khóa nấc PSU) và Q4 (thứ tự đoạn thiếu) của V42 nếu giáo
   án quy định khác; N-2-approval là điều kiện tiết đầu dùng tay trong lớp
   (code V40 đã xong phần kỹ thuật, văn bản + mẫu đơn vẫn chờ duyệt). Cả hai
   đều ngoài tầm hội đồng.
4. **LTI thật trên LMS + kiểm tra live-site sau đẩy.** Chưa có LTI thật; web
   vẫn chạy Batch 1 + Vòng 1–5 (UD-N-1: Vòng 6–46 chưa lên web). Sau khi đẩy,
   phải kiểm tra live-site (D-33/D-45 và nhóm mắt-browser D-34/D-38/D-39/D-40)
   mới biết web thật chạy đúng không — local xanh không thay thế được bước
   này.

### 8.3 Điều kiện dừng §3 — CHƯA đạt "HOÀN THIỆN (local)"

- Còn 4 phát hiện nghiêm trọng MỚI trong phiên này (TQ-15-S-1…S-4).
- Còn 2 nghiêm trọng kế thừa MỞ: S-17 (rubric C-20) và UD-N-1 (chưa lên web).
- Còn 7 phát hiện nên sửa mới/còn mở (§6.2) + backlog ~22 vòng (§8.1).
- Bảng "chưa đo" 46/46, 0 đã đo — nay đã có bằng chứng tay thật định tính lần
  2 + file PT phân tích nguyên nhân, nhưng chưa thay thế được mục đo nào.
- Chunk 1.004.600 B = 95,8% trần; dư 43.976 B tới trần, 25.400 B tới ngưỡng
  báo động.

## 9. Ý kiến về từng mục chương trình nghị sự (trong phạm vi vai Tổng quan)

1. **(a) Xếp lại hàng đợi Phiên 14 §4 theo lệnh ưu tiên mới + 4 điểm tay
   thật — XEM §5.** Đề xuất: V42 (đang làm) → V47 chẩn đoán → V48 zoom →
   V49 xoay khung nhìn → V50 kệ + pose → V51 tốc độ → V52 chiều sâu → WF-11
   (V53–V55) → phần còn lại giữ thứ tự tương đối Phiên 14. Cần vòng chẩn
   đoán riêng V47, không gộp vào V48 (§5.1).
2. **(b) Tính nhất quán của cụm tay (V46 → vòng sửa tay → V48/V49) với
   GĐ1–GĐ5 và lộ trình — XEM §4.** Còn nhất quán; 3 giả định đo lường của lộ
   trình (dấu Z, dải cỡ tay, median inference) bị tay thật nghi ngờ — sửa
   bằng đo + hiệu chỉnh số, không thiết kế lại. V48/V49 cùng bị chặn bởi đáp
   án (a) (cổng 2 tay là cổng vào chung) — điểm Phiên 14 chưa thấy rõ.
3. **(c) Doc-code drift V46 để lại (kể cả vấn đề phương pháp kiểm định) —
   XEM §2 + §6.** Drift lớn nhất không phải số dòng lệch mà là phương pháp:
   script xanh mà tay thật lỗi (TQ-15-S-1) + sự cố i18n 260/261 cùng họ lỗi
   (§2.3). Drift chữ: thiết kế photogate §2.2 (TQ-15-S-9), doc V46 §2 "589
   mới" vs 597 dòng (TQ-15-G-2), thiết kế xoay khung nhìn ghi chunk V44
   (TQ-15-G-3). V46 trigger §6 KHÔNG kích hoạt (§2.3).
4. **(d) Gán số vòng chính thức cho 3 vòng WF-11 — XEM §7.** Đề xuất V53/V54/
   V55, kèm quy tắc dịch số nếu cụm tay đổi.
5. **(e) Checklist "đủ điều kiện thương mại" — XEM §8.** ~22 vòng code còn
   lại (mốc ước tính ~Vòng 68) + 4 việc ngoài code (46 mục chưa đo; 33 giả
   định lab 0 xác nhận; INT-11 + N-2-approval; LTI thật + kiểm tra live-site).
6. **Hai đáp án chờ user — XEM đầu báo cáo + §5.2.** (a) 4 số HUD + "2 TAY":
   chặn V48 (cổng/gain), V49 (cổng vào chung), V51 (ngân sách trễ). (b) Câu
   hỏi chiều sâu 30 giây: chặn V52 (lật dấu Z hay không). Tôi không quyết
   thay user ở cả hai đáp án.
7. **Báo cáo NCKH — CHƯA CÓ lúc viết báo cáo (TQ-15-G-1).** Thứ tự vòng sửa
   tay trong báo cáo này lấy theo logic file PT. Điều hành đối chiếu lại khi
   NCKH giao xong; nếu khác, ghi rõ điểm khác vào biên bản Phiên 15.
8. **File PT — ĐÃ ĐỌC TOÀN VĂN + tự xác minh (§3.2).** Đồng ý về cơ chế cả 8
   nguyên nhân gốc; giữ các con số ước lượng của PT ở dạng ước lượng; 2 bổ
   sung (sự cố i18n cùng họ lỗi; M1 vẫn nên chạy cùng buổi M3).

## 10. Điều kiện dừng (§3 điều lệ) — nhắc lại

**CHƯA đạt "HOÀN THIỆN (local)".** Còn 4 nghiêm trọng mới (TQ-15-S-1…S-4) +
2 nghiêm trọng kế thừa mở (S-17, UD-N-1) + 7 nên sửa (§6.2) + backlog ~22
vòng + bảng "chưa đo" 46/46. Mọi mục còn lại thuộc loại "chỉ kiểm được bằng
tay thật / máy thật / giáo viên / lab sau merge" vẫn liệt kê trong bảng "chưa
đo" — nay đã có bằng chứng tay thật định tính lần 2 + file PT phân tích
nguyên nhân, nhưng chưa thay thế được mục đo nào. Vòng tiếp theo đề xuất:
**V47 — chẩn đoán tay thật** (sau khi V42 xong), theo phạm vi §5.1.

## Phụ lục NCKH — đọc sau khi báo cáo chính hoàn tất (2026-11-28)

> Phụ lục này CHỈ THÊM vào cuối báo cáo, không sửa bất kỳ dòng nào của nội
> dung báo cáo chính đã có. Khi phụ lục này mâu thuẫn với một đề xuất trong
> báo cáo chính (đặc biệt §5.2 và §7 về số vòng), thì **đề xuất trong phụ lục
> này là đề xuất mới nhất của vai Tổng quan**, và Điều hành chốt số cuối
> trong biên bản Phiên 15. Nội dung báo cáo chính giữ nguyên để đối chiếu.

### P1. Xác nhận đã đọc toàn bộ 9 file NCKH + file phân tích nguyên nhân gốc

Tôi đã đọc toàn văn 10 file sau trong `docs/implementation/` (số dòng đếm
lại bằng `wc -l` trong phiên này, khớp với số ghi trong các file):

| File | Dòng | Vai trò |
|---|---|---|
| `docs/implementation/BAO_CAO_NCKH_DIEU_KHIEN_VAT_THE_KHONG_GIAN.md` | 140 | Báo cáo tổng hợp + thứ tự vòng sửa đề xuất |
| `docs/implementation/NCKH_TAY_CAM_NAM.md` | 529 | Nghiên cứu viên #1 — cầm nắm |
| `docs/implementation/NCKH_TAY_TOC_DO.md` | 332 | Nghiên cứu viên #2 — tốc độ & độ trễ |
| `docs/implementation/NCKH_TAY_CHIEU_SAU.md` | 786 | Nghiên cứu viên #3 — chiều sâu |
| `docs/implementation/NCKH_TAY_ZOOM.md` | 564 | Nghiên cứu viên #4 — zoom 2 tay |
| `docs/implementation/NCKH_TAY_XOAY_KHONG_GIAN.md` | 857 | Nghiên cứu viên #5 — xoay không gian |
| `docs/implementation/NCKH_TAY_DIEU_HUONG_KHONG_GIAN.md` | 309 | Nghiên cứu viên #6 — điều hướng không gian |
| `docs/implementation/NCKH_TAY_VAT_LY_THOAT_TAC.md` | 226 | Nghiên cứu viên #7 — vật lý thao tác |
| `docs/implementation/NCKH_TAY_DO_THUC.md` | 607 | Nghiên cứu viên #8 — đo thực & kiểm chứng |
| `docs/implementation/PT_NGUYEN_NHAN_TAY_THAT_V46.md` | 418 | Phân tích nguyên nhân gốc (đã đọc từ báo cáo chính) |

Tổng đội NCKH: 8 file nghiên cứu 4.210 dòng + báo cáo tổng hợp 140 dòng =
**4.350 dòng**. Các địa chỉ code trích trong phụ lục này đều do tôi grep/đọc
lại trong phiên viết phụ lục, không trích từ trí nhớ; những địa chỉ chỉ có
trong file NCKH mà tôi chưa tự grep thì tôi ghi rõ "theo file NCKH" thay vì
trình bày như đã tự xác minh.

### P2. Đối chiếu 8 phát hiện gốc hàng đầu của NCKH — góc Tổng quan

Góc đánh giá của tôi ở đây là nhất quán hệ thống (một sửa đổi có lan sang
cử chỉ/vòng khác không) và doc-code drift (thiết kế/doc có đúng code không).
Kết quả: **đồng ý về cơ chế cả 8 phát hiện**; 3 phát hiện làm rõ thêm hoặc
đính chính trọng tâm của báo cáo chính (ghi rõ ở từng mục).

| # | Phát hiện gốc (NCKH §1) | Ý kiến Tổng quan |
|---|---|---|
| 1 | Cửa pose `'pinch'` loại chụm thật — `src/hand-tracking/handMath.ts:463` (`pinchRatio < PINCH_ON_RATIO && middleExt && ringExt && pinkyExt`), `src/hand-tracking/handMath.ts:708–710` (`HandIntentMachine` đòi `pose === 'pinch'`) | **ĐỒNG Ý.** Khớp TQ-15-S-2 trong báo cáo chính (tôi đã tự grep lại `src/hand-tracking/handMath.ts:42` `PINCH_ON_RATIO = 0.3` và `:449–467` `classifyFingerPose`). **Bổ sung quan trọng của NCKH mà báo cáo chính chưa nói:** chỗ sửa phải là lối vào `HandIntentMachine` bằng 1 hàm thuần dùng chung (đề xuất `isGrabPinch`), KHÔNG sửa `classifyFingerPose` dùng chung — vì sửa hàm dùng chung sẽ nới luôn cửa vào xoay vật 2 tay (cùng dùng `'pinch'`), tức sửa cầm nắm sẽ làm lỏng xoay vật. Đây là điểm nhất quán hệ thống, tôi chấp nhận phương án P1 của nghiên cứu viên #1. |
| 2 | Tới kệ cần s/sRef ≤ 0,497 — ngoài tầm với thực tế | **ĐỒNG Ý.** Đã xác minh ở báo cáo chính §3.2 (PT #1): `src/hand-tracking/handMath.ts:295` (`HAND_DEPTH_LOG_K = 0.63`), `:347–350` (`depthFromHandSize`), `:367` (`SHELF_SNAP_Z_M = -0.44`). **Bổ sung của NCKH:** tăng gain toàn cục không cứu được kệ (muốn kệ vào tới 70 cm thì cần K ≈ 2,5, nhiễu Z lúc đó ±0,125 m); đường cứu kệ là dính kệ theo X + cao, không phải gain. Tôi đồng ý — điều này củng cố quyết định "V50 dính kệ theo X + cao, không phụ thuộc dấu Z" trong báo cáo chính §4.2. |
| 3 | Cổng 2 tay (trung vị inference < 40 ms trong 5 s) có thể chưa từng mở trên máy user — vùng chết 40–50 ms | **ĐỒNG Ý.** Khớp TQ-15-S-3 (tôi đã grep lại `src/hand-tracking/handMath.ts:1009` `HAND_TWO_HANDS_GATE_MEDIAN_MS = 40`, `:1011` cửa sổ 5 s, `:1013` đủ 30 mẫu). **Bổ sung mới:** vùng chết 40–50 ms — máy chạy 1 tay hoàn hảo ở 30 fps nhưng bị cấm 2 tay vĩnh viễn; và trung vị đo lúc 1 tay, chi phí trả lúc 2 tay (median 2 tay cao hơn median đã mở cổng, có thể rơi vào nấc bỏ khung rồi hạ cấp CPU → cổng reset giữa chừng). Tôi đồng ý thứ tự xử lý của NCKH: toast báo cổng đóng (P6) làm trước với mọi phương án; nới cổng lên < 60 ms (P2) chỉ sau khi có số trung vị thật. |
| 4 | Trễ cộng dồn ~300–500 ms qua 5 tầng; `latencyMs` trên HUD không đo trễ thật | **ĐỒNG Ý về cơ chế; GIỮ con số 300–500 ms ở dạng ƯỚC LƯỢNG, chưa đo.** Tôi đã grep lại `src/components/hand-tracking/HandCameraPanel.tsx:165` (`filterZ: new OneEuroFilter(0.5)`), `src/hand-tracking/handMath.ts:301–302` (kẹp tốc độ 1,0 m/s), `src/hand-tracking/handSession.ts:671` (commit thưa 100 ms). **Hai đính chính trọng tâm của NCKH mà báo cáo chính chưa có:** (a) `latencyMs` chỉ đo từ lúc panel dispatch sự kiện tới lúc viewport ghi xong Object3D (`src/three-runtime/LabViewport3D.tsx:6358–6362`) — tức đo đúng 1/6 chuỗi, tầng nhẹ nhất; nó còn khóa chết cổng Web Worker (đòi `latencyMs` > 250 ms nên gần như không bao giờ mở) — đây là drift đo lường, không chỉ là số đo thiếu; (b) cảm giác "vật lết sau tay" là do One Euro + damp vật cầm λ = 14 (`src/three-runtime/LabViewport3D.tsx:6383–6395` damp về `heldPoint`), KHÔNG phải do commit 100 ms — nên thứ tự tune trong V51 phải là β → kẹp tốc độ → damp λ = 20 → commit 50 ms, và rút commit một mình sẽ không hết cảm giác này. Tôi chấp nhận đính chính (b): nó sửa trọng tâm của TQ-15-S-5, không sửa kết luận "cần V51 sau khi có số đo". |
| 5 | Zoom mất mát lớn nhất là 200 ms chờ xác nhận, không phải kẹp ±3%/khung | **ĐỒNG Ý — và đây là đính chính trọng tâm của TQ-15-S-6.** Báo cáo chính quy mất mát zoom chủ yếu cho kẹp ±3%/khung (`src/hand-tracking/handMath.ts:1070–1071`, kẹp 0,97–1,03). NCKH chứng minh bằng số học: mở tay nhanh +20% trong 0,2 s thì giữ được đúng 1,00× (mất toàn bộ) vì `lastSpan` đã cập nhật theo span thật trong lúc chờ xác nhận 200 ms (`src/hand-tracking/handMath.ts:1068` `HAND_ZOOM_CONFIRM_MS = 200`, kiểm tra tại `:1148`); kẹp ±3% chỉ mất thêm 0,5–17,3%. Vì vậy V48 bắt buộc phải làm tích lũy phần thừa (carryover, trần nợ 15–20%, hủy khi đổi hướng); chỉ tăng kẹp lên ±6% thì không sửa được bệnh chính. **Đồng ý thêm:** thu nhỏ bị phạt 1 nhịp đếm lại do `intentDir` khởi tạo = 1 — sửa bằng cách đặt `intentDir` theo hướng span đầu tiên. |
| 6 | Xoay vật vứt cử chỉ vặn nhanh (kẹp ±3°/khung), dấu `HAND_ROTATE_SIGN = -1` chưa xác minh | **ĐỒNG Ý.** Tôi đã grep lại `src/hand-tracking/handMath.ts:1507` (vùng chết 1°), `:1509` (kẹp ±3°/khung), `:1511` (xác nhận 100 ms), `:1517` (`HAND_ROTATE_SIGN = -1`), `:1535` (công thức đổi dấu), `:1717` và `:1721` (`prevPsi` cập nhật TRƯỚC khi kiểm vùng chết, rồi mới kẹp). **Hai bổ sung mới của NCKH:** (a) vặn chậm 0,5°/khung mất 100% vì phần dưới vùng chết không được tích lũy — sửa twist đúng phải tích lũy cả phần dưới vùng chết lẫn phần vượt kẹp, không chỉ tăng kẹp; (b) có mâu thuẫn quy ước cần tháo trước khi đo: chuỗi dấu trong code cho vặn chiều kim đồng hồ trên màn hình → vật quay ngược chiều kim đồng hồ nhìn từ trên xuống, trong khi thiết kế GĐ5 §2.2 viết vật xoay cùng chiều kim đồng hồ khi yaw tăng — phải chốt khung tham chiếu (M5g: "nhìn từ trên xuống, mép trước vật đi sang phải") trước khi đo, nếu không đo xong vẫn cãi nhau là "đúng" hay "ngược". Đây là drift thiết kế–code mà báo cáo chính §3.2 (PT #7) chưa phát hiện; tôi ghi nhận. |
| 7 | Tầng trực quan KHÔNG dùng `grabAnchor` — vật nhảy tâm tới 20 cm lúc cầm và nhảy về lúc buông | **ĐỒNG Ý — phát hiện mới, báo cáo chính chưa có.** Tôi đã đọc lại `src/three-runtime/LabViewport3D.tsx:6383–6395` (damp tâm vật đang cầm thẳng về `heldPoint` thô) đối chiếu `src/hand-tracking/handMath.ts:473–484` (`applyGrabDelta` giữ offset lúc chụm). Chụm lệch tâm 15 cm thì mắt thấy vật nhảy tâm về tay ngay lúc cầm, logic thì không; lúc buông vật nhảy trở lại một bước bằng đúng offset. Điều này giải thích vì sao script V46 95/0 (chỉ khóa tầng logic) mà tay thật vẫn thấy "cầm nắm gặp khó". **Đồng ý thêm:** không có luật va chạm nào lúc cầm/lúc rơi (vật xuyên qua vật khác, thành bình, mặt kệ) và `dt` rơi kẹp 0,05 s làm vật rơi chậm gấp đôi trên máy 10 fps, trộn lẫn với hiệu ứng preset Mặt Trăng — hai điểm này thuộc vòng trực quan + vật lý (xem P3), không gộp vào vòng cầm nắm. |
| 8 | Chuỗi cầm nắm còn 4 cửa phụ G9/G6/G11/G10 | **ĐỒNG Ý cả 4 (phát hiện mới, báo cáo chính chưa có).** G9 tap cướp grab (chụm < 400 ms + đứng yên < 6 mm → phát `'tap'` thay vì `'release'`, nhánh `'tap'` không xóa `grab`/`holding` nên vật "dính ma") là nghiêm trọng nhất trong 4 vì nó đánh trúng đúng hành vi thử-cầm trên kệ; G6 điểm tay trễ pha (One Euro Z 0,5 Hz + kẹp 1,0 m/s: tay tới kệ rồi, điểm lọc còn ở ~−0,30 m nên `isShelfZone` vẫn đóng ~0,3–0,5 s đầu); G11 vật cầm bị kẹp Z ≈ −0,385 m trong khi tay ở −0,450 m (nhảy 6,5 cm với cốc sâu 10 cm); G10 vị trí kệ hiển thị lệch logic tới 0,16 m do reconcile xếp lại `slotX` (tôi đã grep thấy `slotX` tại `src/App.tsx:1740` và `:1752`, trong vùng reconcile). **Đồng ý thêm 2 phát hiện cùng họ:** vùng kệ logic không có biên X (`isShelfZone` tại `src/hand-tracking/handMath.ts:372–376` chỉ kiểm Z + cao; kệ render chỉ rộng |X| ≤ 0,69 m) và phản hồi ra-khỏi-khung chết khi đang cầm vật (khối `!lostShown && idle` tại `src/components/hand-tracking/HandCameraPanel.tsx:586–596` chặn viền đỏ + toast). Cả 6 mục này đều thuộc vòng cầm-nắm kệ (V48 mới, xem P3). |

**Một đính chính nhỏ về con số "400 ms" (để vòng sau khỏi trích sai):**
file điều hướng nói "không có neo grab 400 ms" — đúng ở nghĩa không có hằng
đặt tên nào bằng 400 ms; nhưng code có ngưỡng 400 ms viết trực tiếp tại
`src/hand-tracking/handSession.ts:677–679` (neo lại grab khi mất `move`
> 400 ms). Ba đồng hồ phải viết tách bạch trong doc sau này: grace mất tay
300 ms (`src/hand-tracking/handMath.ts:304`), tay ảo mờ hẳn sau ~500 ms
(`src/three-runtime/LabViewport3D.tsx:6365`, `seenRecently < 500`), và neo
lại grab > 400 ms (`src/hand-tracking/handSession.ts:677–679`). Không dùng
"400 ms" trơn cho cả ba.

**Điểm NCKH tự mâu thuẫn nội bộ, ghi rõ để Điều hành quyết:** báo cáo tổng
hợp xếp "sửa xoay vật" vào Vòng 4 (cùng vòng với xoay khung nhìn), nhưng
nghiên cứu viên #5 (§6 Q9) đề xuất tách vòng sửa twist riêng, xếp sau cụm
tay. Tôi quyết theo hướng giữa (xem P3): V52 chỉ gồm tăng kẹp xoay vật lên
±5°/khung + xác minh dấu bằng tay thật (M5g) — tức phần nhỏ, chung họ kẹp/
gain 2 tay; phần sửa lớn (tích lũy phần dưới vùng chết/vượt kẹp, nới cửa
pose cho twist, cho xoay vật kệ khi đang cầm) tách thành vòng riêng sau cụm
tay, Điều hành gán số sau.

### P3. So sánh thứ tự vòng sửa — TÔI ĐIỀU CHỈNH đề xuất của mình theo NCKH

Thứ tự báo cáo chính đã đề xuất (§0 mục 5, §5.2, §7):

> V47 chẩn đoán → V48 zoom → V49 xoay khung nhìn → V50 lấy đồ kệ + cửa
> pose → V51 tốc độ/mượt → V52 chiều sâu; WF-11 = V53/V54/V55.

Thứ tự NCKH đề xuất (báo cáo tổng hợp §2):

> Vòng 0 đo chẩn đoán D0 → Vòng 1 cầm-nắm kệ → Vòng 2 tốc độ → Vòng 3
> V48 zoom → Vòng 4 V49 xoay khung nhìn + sửa xoay vật → Vòng 5 trực quan
> + vật lý → Vòng 6 con trỏ-tay→DOM (thiết kế trước, triển khai sau V49).

**Quyết định của tôi: ĐIỀU CHỈNH — lấy thứ tự NCKH làm thứ tự mới, với 3
điểm ghi rõ dưới đây.** Lý do điều chỉnh, theo đúng logic NCKH mà báo cáo
chính chưa thấy đủ rõ: (i) không cầm được vật thì đo zoom/xoay trên tay
không cầm vật cũng vô nghĩa — cầm nắm phải đi trước zoom/xoay, không phải
sau; (ii) chưa sửa tốc độ thì mọi số đo M4/M5 đều nhiễu trễ — tốc độ phải
đi trước zoom/xoay; (iii) dấu map Z lan sang tín hiệu `P` của xoay khung
nhìn và dấu xoay vật — chiều sâu phải chốt trước vòng xoay, không phải sau
vòng tốc độ rồi mới tới (báo cáo chính đặt V52 chiều sâu cuối cụm tay là
đặt sai chỗ cho quyết định dấu).

Thứ tự điều chỉnh (số vòng mới — các số V48/V49 của Phiên 14 đổi theo thứ
tự, áp dụng đúng quy tắc dịch số §7 của báo cáo chính):

| Thứ tự | Vòng mới | Nội dung | Gốc |
|---|---|---|---|
| 0 | **V47** (giữ số, giữ phạm vi §5.1) | Chẩn đoán tay thật D0: log quỹ đạo + replay + M3/M1 + thu thập đáp án (a); không sửa ngưỡng | NCKH Vòng 0 = V47 báo cáo chính |
| 1 | **V48** (đổi số; báo cáo chính gọi V50) | Cầm-nắm kệ + cửa pose: `isGrabPinch` dùng chung (P1), dính kệ theo X + cao, dải cao kệ [0,03, 0,32] m, sửa G9/G6/G11/G10, thêm biên X cho vùng kệ, cho phản hồi ra-khỏi-khung chạy cả khi đang cầm | NCKH Vòng 1 |
| 2 | **V49** (đổi số; báo cáo chính gọi V51) | Tốc độ/trễ: β One Euro → kẹp tốc độ 1,5 m/s → damp vật cầm λ = 20 → commit 50 ms (chỉ trên máy còn 30 Hz); mỗi bước đo lại bằng M6 | NCKH Vòng 2 |
| 3 | **V50** (đổi số; báo cáo chính gọi V52) | Chiều sâu: hiệu chuẩn 2 điểm + lật dấu Z nếu đáp án (b) quyết; đặt trước zoom/xoay vì dấu Z lan sang `P` và dấu xoay vật | File chiều sâu §5.4 (NCKH không gán số riêng — tôi gộp thành 1 vòng riêng vì nó đổi hằng dùng chung + test khóa dấu; không nhét vào V49 hay V52) |
| 4 | **V51** (đổi số; Phiên 14 gọi V48) | Zoom 2 tay: chẩn đoán cổng trước, carryover + sửa bất đối xứng thu nhỏ, nới cửa pose `'open'`, hint spread-while-holding | NCKH Vòng 3 |
| 5 | **V52** (đổi số; Phiên 14 gọi V49) | Xoay khung nhìn + sửa xoay vật (phần nhỏ): tracker mới theo thiết kế đã có, zero `P₀`, khóa chéo theo thứ tự vượt ngưỡng, tăng kẹp xoay vật lên ±5°/khung + xác minh dấu bằng M5g | NCKH Vòng 4 |
| 6 | **V53** (mới; báo cáo chính chưa có vòng này) | Trực quan + vật lý thao tác: tầng trực quan damp về `applyGrabDelta(grabAnchor)`, bóng đáp hiện điểm đáp thật, điểm buông lấy lúc xác nhận xong, cảnh báo va chạm (ghost đỏ) | NCKH Vòng 5 |
| — | **WF-11 = V54/V55/V56** (dịch +1 theo quy tắc §7) | Không đổi nội dung §7; chỉ dịch số vì cụm tay nay là 7 vòng (V47–V53) thay vì 6 vòng | Quy tắc dịch số §7 |
| — | Con trỏ-tay→DOM | **GIỮ vị trí báo cáo chính §5.3** (thiết kế song song, triển khai sau WF-11), KHÔNG theo NCKH Vòng 6 (triển khai sau V49) — xem lý do dưới | Lệch khỏi NCKH, có lý do ghi rõ |

**Hệ quả số học:** cụm tay nay 7 vòng (V47–V53); WF-11 dịch thành
V54/V55/V56; mốc ước tính toàn bộ hàng đợi ~Vòng 68 → **~Vòng 69**; tổng
vòng code còn lại ~22 → **~23 vòng**. Đây vẫn là ước tính đếm hàng đợi,
không phải cam kết thời gian.

**Điểm lệch duy nhất khỏi NCKH (ghi rõ lý do):** NCKH xếp triển khai chế
độ con trỏ-tay→DOM ngay sau V49 (xoay khung nhìn). Tôi GIỮ vị trí báo cáo
chính §5.3 — triển khai sau WF-11 — vì NCKH không bàn tới phạm vi thu hẹp
tay→DOM của riêng WF-11 (2 cử chỉ đã chốt trong thiết kế WF-11 §5.3 §0,
đủ cho WF-11) và vì chế độ con trỏ chung chạm App-level (state chế độ,
allowlist khắp các panel, kênh sự kiện mới) với blast radius lớn hơn V52;
không để WF-11 — vòng đã có thiết kế sẵn — chờ một hệ thống mới chưa thiết
kế. Thiết kế con trỏ vẫn viết song song với V47–V52 như báo cáo chính §5.3.

**Quy tắc điều kiện §5.2 của báo cáo chính, cập nhật theo số mới:** nếu
đáp án (a) cho thấy trung vị inference ≥ 50 ms (máy đã rơi vào nấc bỏ
khung 15 Hz) thì không cần đổi chỗ nữa — V49 tốc độ đã đứng ngay sau V48
trong thứ tự mới; Điều hành chỉ cần quyết có rút bớt phạm vi V48 (đo kệ
trên máy 15 Hz vẫn có nghĩa, vì cửa pose/vùng kệ không phụ thuộc fps)
hay giữ nguyên. Nếu đáp án (b) nói "tay ảo đi sâu vào trong" (Z−) thì
V50 lật dấu; nếu nói "đi về phía tôi" (Z+) thì V50 giữ dấu, chỉ sửa dải
Z — cả hai trường hợp V50 vẫn làm.

### P4. Quyết định còn phụ thuộc đáp án D0 của user + lưu ý bắt buộc

**Đáp án D0 đang chờ (chưa có số nào — ghi "chưa đo" cho tới khi user gửi):**

| Đáp án | Nội dung | Quyết định nào phụ thuộc vào nó (không quyết thay) |
|---|---|---|
| (a) 4 số HUD `?perf=1` + trạng thái "2 TAY" | Trung vị inference, delegate + độ phân giải video, `latencyMs`, có hiện "2 TAY" không | V51 zoom: nới cổng lên < 60 ms (P2) hay chế độ thử 320×240 GPU (P5) hay chỉ toast báo (P6); V52 xoay khung nhìn: cổng 2 tay là cổng vào chung, cùng chặn như zoom; V49 tốc độ: máy đang ở chế độ nào (GPU 30 Hz hay đã hạ cấp) và ngân sách trễ thật; V48: log trạng thái cổng theo thời gian trong lúc chẩn đoán |
| (b) Thí nghiệm chiều sâu 30 giây | Đưa tay lại gần camera: tay ảo đi về phía bạn hay đi sâu vào trong? (hỏi kỳ vọng TRƯỚC khi cử động, rồi mới hỏi quan sát — theo giao thức file chiều sâu §1.4) | V50: có lật dấu map Z hay không; V52: dấu `P` của xoay khung nhìn (đo dấu riêng bằng M5a, không suy từ dấu Z); hướng thiết kế lại dính kệ theo X + cao không phụ thuộc (b) — đã quyết trong V48 |
| (c) Chụm nhón thật + 10 lần M3 nền | 3 ngón giữa/áp út/út xòe hay cuộn khi nhón đồ; tỉ lệ trượt M3-kệ/M3-bàn theo từng loại (xanh/cam nhạt) | V48: nới cửa pose theo P1 (≥ 1 ngón xòe) hay giữ nguyên; số nền để V48 chứng minh cải thiện sau sửa |
| (d) Hiệu chuẩn / tay trái-phải | Đã bấm "Hiệu chuẩn tay" chưa, khoảng cách lúc hiệu chuẩn, tay nào đang test | Mọi số s/sRef trong M1/M3: đổi tay hoặc đổi người mà không hiệu chuẩn lại thì mọi số Z lệch hệ thống |

**Lưu ý bắt buộc khi dùng các file NCKH (đọc trước khi giao vòng):**

1. **Mọi con số ms trong các file NCKH là ngân sách tính từ hằng số code,
   KHÔNG phải số đo thật.** Bao gồm: trễ ~300–500 ms, τ One Euro 0,16 s /
   0,32 s, đuôi ổn định 0,5–1,0 s, ví dụ số học zoom (mở +20% trong 0,2 s
   → 1,00×), vặn 10°/khung × 6 khung → 18°, vùng chết 40–50 ms (đây là
   khoảng giữa hai ngưỡng code, không phải số đo). Chưa có số đo nào trên
   máy user hay máy trường. Không dùng các con số này như số đo nghiệm thu
   và không dùng chúng để tính hằng số mới trong V48–V53.
2. **Dấu map chiều sâu và dấu xoay vật đều ở mức Trung bình — bắt buộc xác
   nhận bằng tay thật trước khi lật dấu.** Dấu Z: thí nghiệm 30 giây (b)
   + M1; dấu xoay vật: M5g với khung tham chiếu đã chốt ("nhìn từ trên
   xuống, mép trước vật đi sang phải"); dấu xoay khung nhìn: M5a với neo
   "quẹo phải = giống bấm phím ArrowRight". Ba dấu đo riêng, đổi riêng (3
   hằng số độc lập); lật dấu sai còn tệ hơn giữ nguyên.
3. **HUD thiếu đúng 3 số mà giao thức đo cần** (nghiên cứu viên #8 §3.1):
   s/sRef lúc tay ở kệ, span 2 tay lúc zoom, hiệu vi phân độ sâu `P` lúc
   xoay khung nhìn. Bổ sung 3 dòng này vào HUD `?perf=1` trong V47 (việc
   nhỏ, chỉ cho dev, không hiện với học sinh); tới khi có thì người đo ghi
   ước lượng bằng mắt/thước và ghi rõ "không có số" thay vì bịa số.
4. **Tiêu chí đạt M1/M3/M4/M5/M6 là đề xuất của nghiên cứu viên #8 — Phiên
   15 chốt số cuối trước khi đo nghiệm thu (trừ M2 ≥ 8/10 đã chốt ở Phiên
   14).** Đề xuất hiện có: M1 7/7 điểm × 2 lần; M3-kệ ≥ 8/10, M3-bàn
   ≥ 9/10, M3-đặt-lên-kệ ≥ 8/10; M4 ≥ 8/10 mỗi chiều + 0 lần "mở nhanh 1
   nhịp mà zoom = 0"; M5 ≥ 8/10 đúng chiều mỗi hướng (M5a ≥ 16/20) +
   ≤ 1/10 nhầm twist/zoom; M6-b trung vị ≤ 5 khung (~165 ms), M6-c − M6-b
   ≤ 3 khung. M5 ghi N/A trên bản hiện tại (chưa có code xoay khung nhìn,
   không ghi 0/10); M1 phần khu vực điều khiển ghi N/A (chưa có chế độ con
   trỏ-tay→DOM). Mọi mục "chưa đo" vẫn giữ "chưa đo" — giao thức đo và
   bằng chứng tay thật định tính không thay thế được mục đo nào.
5. **Máy trường sẽ tệ hơn máy user theo cả 5 trục** (tay học sinh nhỏ hơn,
   CPU yếu hơn, ánh sáng lớp xấu hơn, khoảng cách ngồi không chuẩn, không
   hiệu chuẩn lại theo từng học sinh) — đo M1–M6 phải đo lại trên máy
   trường, không suy từ máy user; đo máy yếu nhất trước, không đo máy tốt
   nhất.
