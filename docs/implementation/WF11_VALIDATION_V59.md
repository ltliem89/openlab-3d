# Thẩm định thiết kế WF-11 (3 vòng) — chuẩn bị V59–V61

**Ngày thẩm định:** 2026-12-01 · **Người thẩm định:** L5 (ma trận 10 agent, kế hoạch 5h)
**Đối tượng:** `docs/implementation/THIET_KE_WF11_3_VONG.md` (637 dòng, viết 2026-11-28)
**Phương pháp:** đọc code thật trong run copy `~/workspace/openlab-3d-v250-run` (trạng thái sau
V52, đang kiểm định V53/V54), tính lại mọi con số nhiệt bằng tay, grep lại mọi địa chỉ dòng.
**Phạm vi:** CHỈ thẩm định. Không sửa thiết kế gốc, không sửa `src/`, không sửa `GOAL.md`.

**Kết luận ngắn:** Số nhiệt trong thiết kế **ĐÚNG** (không cần tính lại P). Nhưng thiết kế
**KHÔNG dùng được nguyên vẹn** — 4 điểm bắt buộc phải sửa trước khi giao V59–V61 (địa chỉ
dòng lệch nhiều, số V + thứ tự lỗi thời, quyết định tay→DOM ở WF11-3 đã lỗi thời vì V53
đã làm chế độ con trỏ, dự báo chunk lỗi thời). Chi tiết ở §5.

---

## §1. Tính lại công suất hiệu dụng P từ vòng đun thật

### 1.1 Vòng đun thật trong code (đã đọc)

- Vị trí: `src/App.tsx:4328–4381` — effect "Continuous Thermal Boiling Loop", `setInterval`
  450 ms tại `:4378`.
- Tốc độ: **+1,5 °C/tick, 450 ms/tick**, kẹp ở 100,0 °C (dòng `Math.min(100.0, Number((curT + 1.5).toFixed(1)))`).
- Điều kiện chạy: chỉ cần **1 đèn cồn visible đang cháy** (`isHeating || isFlameLit`) —
  **KHÔNG** đòi cốc trên lưới, **KHÔNG** đòi đèn dưới vòng kiềng, **KHÔNG** đòi cốc gần đèn.
- Khối lượng nước: vòng đun **KHÔNG đọc thể tích** — tăng +1,5 °C/tick bất kể cốc chứa
  bao nhiêu ml. Mọi con số P hiệu dụng dưới đây chỉ đúng với trường hợp chuẩn 100 ml.

### 1.2 Bảng đối chiếu P

| # | Số | Thiết kế ghi | Tính lại từ code thật | Kết luận |
|---|---|---|---|---|
| P1 | P_lửa trong bài (bước 2) | 350 W (`mathFormulaLatex`) | `$P_{\text{lua}} \approx 350\text{ W}$` tại `ExperimentWorkflows.ts:1233` | **ĐÚNG giá trị**; địa chỉ thiết kế ghi (`:1099`) SAI — xem §2 |
| P2 | P_tỏa trong toast châm lửa | 250 W (`App.tsx:4188`) | Đúng dòng 4188: `P_{\text{toa}} \approx 250\text{ W}` | **ĐÚNG** (cả giá trị lẫn địa chỉ) |
| P3 | P hiệu dụng từ vòng đun | ≈ 1.395 W (tức 1395 W) | P = m·c·ΔT/Δt = 0,10 × 4184 × 1,5 / 0,45 = **1394,67 W ≈ 1395 W** | **ĐÚNG** — số học của thiết kế chính xác |
| P4 | Tỉ lệ hiệu dụng / ghi trong bài | gấp ~4 lần 350 W | 1394,67 / 350 = **3,99 ≈ 4** | **ĐÚNG** |
| P5 | Tỉ lệ hiệu dụng / toast | (không ghi) | 1394,67 / 250 = **5,58** | Ghi thêm: toast lệch xa hơn bài (5,6× thay vì 4×) |
| P6 | Thời gian đun 25 → 100 °C | ~50 tick ≈ 22,5 s | 75 / 1,5 = 50 tick × 0,45 s = **22,5 s** | **ĐÚNG** |
| P7 | Thời gian tới ngưỡng s3c (99,5 °C) | (không ghi riêng) | (99,5 − 25) / 1,5 = 49,67 → **50 tick = 22,5 s** | Bổ sung cho WF11-1: ngưỡng 99,5 °C đạt ở tick 50, cùng lúc với 100 °C làm tròn |
| P8 | Ngưỡng 18 s vs thời gian đun thật | 18 s < 22,5 s, lệch 4,5 s | 22,5 − 18 = **4,5 s** | **ĐÚNG** — lập luận "18 s không tự gây pass-giả vì T chặn" là đúng |
| P9 | Q trong toast bước 4 | Q = 0,10 · 4184 · (100 − 25) = 31.380 J | 0,10 × 4184 × 75 = **31.380 J** | **ĐÚNG** (toast `App.tsx:~4200`) |
| P10 | ETF: đốt điện 12 V / R = 2 Ω | ~72 W, 150 g nước, hiệu suất 0,88, nhiệt dung cốc 80 J/K | 12²/2 = **72 W** (P Joule toàn phần); P hữu ích = 72 × 0,88 = **63,36 W**; các hằng số đúng tại `MultiPhysicsCouplingBus.ts:152–161` | **ĐÚNG** — ghi chú: 72 W là P Joule trước hiệu suất, P hữu ích ETF là 63,36 W |
| P11 | Khối lượng nước chuẩn | m = 0,10 kg (100 ml) | Preset set `liquidLevelMl ?? 100` (`App.tsx:4092`); toast bước 4 ghi "100 mL nước"; guard bước 1 ghi `m_nước = 0,10 kg` | **ĐÚNG và nhất quán 3 chỗ** — nhưng chỉ là quy ước, vòng đun không khóa thể tích (xem §4 mục 3) |

### 1.3 Kết luận §1

**Không cần tính lại P.** Công suất hiệu dụng **1395 W** (1394,67 W) của thiết kế là đúng
với trường hợp chuẩn 100 ml. Phương án B của thiết kế (§3.3 — giữ tốc độ đun, sửa nhãn
về một số 1395 W + câu công khai "đun nhanh hơn thực tế") vẫn khả thi về mặt số học.
Mọi mâu thuẫn số nhiệt mà thiết kế nêu (350 vs 250 vs 1395 W) đều **có thật trong code**,
không phải do thiết kế đọc sai.

---

## §2. Grep lại mọi địa chỉ dòng trong thiết kế

Quy ước: "ĐÚNG" = địa chỉ trỏ đúng dòng/khối đó hôm nay; "SAI" = lệch, kèm địa chỉ đúng mới.

| # | Địa chỉ thiết kế ghi | Nội dung | Trạng thái | Địa chỉ đúng hôm nay (01/12) |
|---|---|---|---|---|
| A1 | `ExperimentWorkflows.ts:1073–1195` (§1: "WF-11 có 3 bước") | Khối WF-11 | **SAI** — 1073–1195 là WF-10 (NaCl) + đầu comment WF-11 | **1168–1291** (`'WF-11':` tại 1168; STEP-01 :1180, STEP-02 :1228, STEP-03 :1247; `'WF-12':` tại 1292). Lệch +95 dòng (file dài thêm qua các vòng V42–V52) |
| A2 | `ExperimentWorkflows.ts:1099` (§1.5: 350 W) | `mathFormulaLatex` bước 2 | **SAI** | **:1233** (`$P_{\text{lua}} \approx 350\text{ W}$`). Lệch +134 dòng. BANG #11 cũng trích :1099 — sửa cùng lúc |
| A3 | `ExperimentWorkflows.ts:1154` (§1.2: guard bước 2) | Guard s2 | **SAI** | **~:1236–1243** (s2a :1240, s2b/s2c :1242). Lệch +~86 dòng. Nội dung guard thì đúng (xem §3) |
| A4 | `App.tsx:4227` (§1.2: toggle `isFlameLit`) | Nút châm lửa DOM | **ĐÚNG** | 4227 đúng từng dòng (`const nextLit = !Boolean(...)`) |
| A5 | `App.tsx:4188` (§1.2 + §1.5: toast 250 W) | Toast châm lửa | **ĐÚNG** | 4188 đúng từng dòng (`P_{\text{toa}} \approx 250\text{ W}`) |
| A6 | `App.tsx:5372` (§1.2: toggle nhiệt) | Handler `toggle-burner-flame` | **ĐÚNG ±1** | `if (action === 'toggle-burner-flame' ...)` tại **5371**; khối 5371–5383. :5372 là dòng `const nextHeat` trong khối |
| A7 | `App.tsx:4064–4200` (§1.3: preset `placeThermalBenchIfOnShelf`) | Preset chuyển bước | **ĐÚNG** | Hàm bắt đầu **4064** đúng từng dòng; khối preset + chuyển bước tới ~4203 |
| A8 | `App.tsx:4300–4380` (§1.5 + §3.2(a): khối vòng đun) | Vòng đun | **ĐÚNG KHOẢNG, SAI ĐẦU** | Effect bắt đầu **4328** (comment), `setInterval` **4378**, kết thúc 4381. :4300 là hàm làm nguội phía trên. Ghi lại thành **4328–4381** |
| A9 | `MultiPhysicsCouplingBus.ts:152–161` (§1.5: ETF) | Hằng số ETF | **ĐÚNG** | 152–161 đúng từng dòng (12 V :152, R = 2 Ω ~72 W :154, hiệu suất 0,88 :155, 150 g :157, nhiệt dung cốc 80 J/K :158). BANG #29 còn trích `:383–410` (đạo hàm nhiệt) — **ĐÚNG** (khối đạo hàm có P = U²/R, Newton cooling, C_total, sôi 100 °C) |
| A10 | `handSession.ts:304` (§1.4: `bestD = 0.2`) | Bán kính cầm lại 20 cm | **SAI** | :304 là type union `dock`/`notify`. Thực tế: `bestShelfD = 0.2` **:395**, `bestBenchD = 0.2` **:397**, `dLast < 0.2` **:435**. Lệch +~91 dòng |
| A11 | `MA_TRAN_WF_TAY.md:19` (§1.1: giới hạn bước 1) | Dòng WF-11 s1 | **ĐÚNG** | Dòng 19 đúng là hàng WF-11 s1 ("Làm được khi dụng cụ đã ở trên bàn, đèn đã châm") |
| A12 | `App.tsx:983, :2146, :2264, :2271, :4084, :4227, :4244, :4281, :4312, :4335` (§3.2(d): chỗ đọc `isFlameLit`/`isHeating`) | Danh sách read site | **ĐÚNG** (10/10) | Tất cả đúng: 983 (helper), 2146/2264/2271 (detector), 4084 (preset set), 4227 (toggle), 4244 (set), 4281 (âm thanh), 4312 (làm nguội), 4335 (vòng đun) |
| A13 | `App.tsx:4186–4188` (trong danh sách §3.2(d)) | Đọc `isFlameLit`/`isHeating` | **SAI** | 4186–4188 là `notify()` toast 250 W — **không đọc** `isFlameLit`/`isHeating`. Bỏ khỏi danh sách audit (d) |
| A14 | (thiếu trong §3.2(d)) | Đọc `isFlameLit` | **THIẾU** | **`App.tsx:7034`** — `isFlameLit={isLiveFlameLit}` truyền vào viewport. Thêm vào danh sách (d) |
| A15 | `gauzeSnap.ts` (§1.1: snap `on-gauze`, y = 0,093 m, XZ < 0,05 m) | Snap lưới | **ĐÚNG** | `GAUZE_SURFACE_Y_M = 0.093` :46, `GAUZE_SNAP_XZ_THRESHOLD_M = 0.05` :48, `resolveHandGauzeDrop` :395; BKR + FLK :49–52 |
| A16 | Ngưỡng guard s1 (§1.1 bảng): y ∈ [0,085, 0,100]; XZ(BKR,GRD) < 0,05; XZ(ALC,GRD) < 0,08 | Guard bước 1 | **ĐÚNG** | s1h `bkrY < 0.085 || bkrY > 0.1` :1209; s1i `distBkrGrd >= 0.05` :1215; s1j `distAlcGrd >= 0.08` :1221; keys s1a–s1k tại :1195–1223 đúng như bảng |
| A17 | Ngưỡng guard s3 (§1.3): T ≥ 99,5 °C (s3c), đồng hồ ≥ 18 s (s3d) | Guard bước 3 | **ĐÚNG** | s3c `temp < 99.5` :1274; s3d `t < 18` :1278; s3e :1280. Comment guard :1259–1261 cũng ghi "25→100 °C cần 50 tick ≈ 22,5 s" — khớp thiết kế |
| A18 | V46 clamp (§4.2): X ±1,20 m, Z ±0,4875 m; kệ Z = −0,450 m, Y = 0,138 m | Clamp tay V46 | **ĐÚNG** | `HAND_LIMIT_X_M = 1.20`, `HAND_LIMIT_Z_M = 0.4875` (`handMath.ts:14`); `SHELF_Z_M = -0.45`, `SHELF_Y_M = 0.138` (`benchMath.ts:60–61`) |
| A19 | V36 (§1.4): slot `'bench'` chốt từ tick rơi đầu tiên | Rơi tay | **ĐÚNG** | `handSession.ts:147` (comment: "đã phát commit-slot 'bench' ở tick rơi đầu tiên") |
| A20 | Script V31 (§1.1): `verify-vong31-hand-gauze-drop.ts`, 54 check | Script hồi quy | **ĐÚNG** | File tồn tại (26.916 B); 55 dòng chứa `check(` trừ 1 dòng định nghĩa hàm = **54 check** |
| A21 | Chunk V44 (§2): 1.003.475 B | Chunk chốt V44 | **ĐÚNG** | Xác nhận trong biên bản Phiên 14 (`02-chuyen-mon.md:3`, `04-ung-dung.md:9`) |

### Tóm tắt §2

- **Đúng:** 15/21 mục (A4–A9, A11–A12, A15–A21, một phần A6/A8).
- **Sai:** 5 mục — A1 (khối WF-11, +95 dòng), A2 (350 W, +134 dòng), A3 (guard s2, +86 dòng),
  A10 (`bestD`, +91 dòng), A13 (:4186–4188 không phải read site); thiếu A14 (:7034).
- **Nguyên nhân chung:** file dài thêm ~90–135 dòng qua các vòng V42–V52 (V46/V47/V48/V49/V50/
  V51/V52 đều chạm `App.tsx`/`ExperimentWorkflows.ts`/`handSession.ts`). Thiết kế đã tự cảnh
  báo ở §0 ("grep lại trước khi sửa") — cảnh báo này là đúng và bắt buộc phải làm theo.

---

## §3. Trả lời audit (a)–(d) ở thiết kế §3.2 — đã đọc code thay cho người triển khai

### (a) Vòng đun — ĐÃ TRẢ LỜI ĐẦY ĐỦ

- Điều kiện T tăng: **chỉ cần đèn cháy** (1 đèn cồn visible có `isHeating || isFlameLit`).
  **Không** đòi cốc trên lưới, **không** đòi đèn dưới vòng, **không** đòi cốc gần đèn.
- Khối lượng nước trong vòng đun: **không dùng** — vòng đun không đọc `liquidLevelMl`.
- P hiệu dụng (100 ml): **1394,67 W ≈ 1395 W** (công thức §1.2).
- Hệ quả cho WF11-1: ngưỡng s3d suy từ tốc độ đun là đúng hướng; nhưng ngưỡng này
  **chỉ có nghĩa khi đi kèm kiểm stack** (s2d/s2e/s3f) — vì vòng đun tăng T cả khi cốc
  đã dời khỏi lưới.

### (b) Preset `'boiling'` — ĐÃ TRẢ LỜI, ĐIỂM MỞ 1 ĐÓNG MỘT NỬA

Preset `placeThermalBenchIfOnShelf` (`App.tsx:4064–4160`) với mode `'boiling'` set:

| Trường | Giá trị sau preset | Ghi chú |
|---|---|---|
| Đèn cồn `isFlameLit` / `isHeating` | `true` | Cháy |
| Cốc `temperatureC` | 100,0 | Set thẳng |
| Nhiệt kế `temperatureC` | 100,0 | Set thẳng; nhiệt kế được gắn `inside-vessel` vào cốc |
| Nhiệt kế `attachedToInstanceId` | = cốc | Preset tự cắm nhiệt kế |
| Cốc `liquidLevelMl` / `baseLiquidLevelMl` | `?? 100` | Giữ thể tích cũ nếu đã có, mặc định 100 ml |
| Cốc vị trí | `[0.13, 0, 0.08]` | **y = 0 — ở mặt bàn, KHÔNG trên lưới (lưới y = 0,093)** |
| Đèn vị trí | `[0.0, 0, 0.08]` | Dưới vị trí lưới (nhưng cốc không trên lưới) |
| Đồng hồ `isTimerRunning` / `recordedTimeS` | **KHÔNG set** khi đồng hồ đã ở trên bàn; **reset về 0 + dừng** khi đồng hồ đang trên kệ | Vòng 15 (A.0) đã sửa: trước đây preset tự bật đồng hồ |

**Kết luận audit (b):** preset một mình **KHÔNG pass được guard s3** — vì `recordedTimeS = 0
< 18` (khi đồng hồ trên kệ) hoặc giữ nguyên giá trị cũ (khi đã ở trên bàn). Câu "preset
chuyển bước còn tự bật đồng hồ" trong doc V15 là **mô tả quá khứ, đã được sửa ở V15 (A.0)** —
thiết kế (viết 28/11) chưa đọc đủ khối preset nên nêu thành "điểm mở" cần audit; nay audit
xong: điểm mở này **đã đóng một nửa**.

**Lỗ hổng còn lại (ghi cho WF11-1):** học sinh tự bấm Bắt đầu trên đồng hồ (đồng hồ đã ở
trên bàn, đang chạy) rồi nhảy bước 4 → preset set T = 100, đồng hồ tiếp tục chạy từ giá trị
cũ → sau 18 s đồng hồ, s3 pass mà không đun thật. Cách sửa (i) của thiết kế ("preset không
set `isTimerRunning` và reset `recordedTimeS = 0`") hiện mới làm được **một nửa** (chỉ khi
đồng hồ trên kệ). WF11-1 cần **mở rộng reset cho cả trường hợp đồng hồ đã ở trên bàn**,
hoặc guard s3 thêm điều kiện đồng hồ bắt đầu chạy sau khi châm lửa. Không cần audit lại (b).

**Lưu ý thêm:** sau preset `'boiling'`, cốc ở y = 0 (không trên lưới) — nên kiểm stack s3f
mà thiết kế đề xuất (§3.3 mục 2) sẽ **chặn luôn đường preset**, không chỉ chặn đường dời đồ.

### (c) Đường bấm đồng hồ — ĐÃ XÁC NHẬN

- `isTimerRunning` / `recordedTimeS` chỉ đổi khi học sinh bấm Bắt đầu/Dừng/Đặt lại trên
  đồng hồ (effect `App.tsx:4393–4423`, +0,45 s/tick 450 ms khi `isTimerRunning === true`).
- Preset chuyển bước **không tự bật đồng hồ** (V15 A.0; comment `App.tsx:4387–4392`).
- Doc V15 nói "preset còn tự bật đồng hồ" là mô tả lỗi cũ đã sửa, không phải trạng thái hiện tại.

### (d) Chỗ đọc `isFlameLit`/`isHeating` — ĐÃ RÀ LẠI

Danh sách thiết kế đúng 10/12 điểm (xem A12–A14): bỏ `:4186–4188` (toast, không phải read
site), thêm `:7034` (`isFlameLit={isLiveFlameLit}`). Ngoài ra `:4084` là **ghi** (preset set),
không phải đọc — giữ trong danh sách audit nhưng ghi rõ là điểm ghi. Kết luận cho guard s2/s3:
cả hai guard đọc đúng trường trạng thái (`isFlameLit === true || isHeating === true`); không
có chỗ nào đọc nhầm "đang truyền nhiệt" thành "đèn cháy" — vì **không có trường nào trong code
biểu diễn "đang truyền nhiệt"** (vòng đun không ghi trường riêng; nó chỉ tăng T). Guard s2/s3
vì vậy chỉ có thể đọc trạng thái đèn — thiết kế phân biệt "trạng thái vs hiệu ứng" ở (d) là
đúng hướng nhưng trong code hiện tại **không tồn tại trường "hiệu ứng"** để đọc nhầm.

---

## §4. Phát hiện thêm trong lúc thẩm định (không có trong thiết kế)

1. **Vòng đun đun cả vật không liên quan.** Vòng đun tăng +1,5 °C/tick cho **mọi**
   `beaker-250`, `thermometer`, `porcelain-dish` trong scene — không kiểm `visible`,
   không kiểm vị trí. Cốc đang nằm trên kệ cũng nóng lên; nhiệt kế đang nằm trên bàn
   (không cắm trong cốc) cũng nóng lên theo. Guard s3 chặn pass-giả qua đường này
   (đòi nhiệt kế cắm trong cốc, s1c), nhưng mô hình thì không trung thực. Ghi vào doc
   WF11-1, **không sửa trong 3 vòng** trừ khi guard cần (sửa vòng đun là R1 trong thiết kế).
2. **`distillation-flask` được tính là đèn.** Điều kiện vòng đun chấp nhận cả archetype
   `distillation-flask` có `isFlameLit` — quirk nhỏ, thực tế không xảy ra (bình chưng
   không bao giờ được set `isFlameLit`). Ghi chú, không chặn.
3. **P hiệu dụng tỉ lệ nghịch với thể tích.** Vì vòng đun không đọc thể tích nên với cùng
   tốc độ +1,5 °C/tick: 50 ml → ~697 W, 100 ml → 1395 W, 200 ml → ~2790 W. Thiết kế §1.5
   đã ghi caveat này ("nếu khối lượng khác 0,10 kg thì P đổi theo") — caveat là **đúng và
   phải giữ** trong doc WF11-1. Trong luồng WF-11 chuẩn, thể tích luôn 100 ml (preset +
   toast + guard đều ghi 100 ml) nên P = 1395 W đứng vững cho WF-11.
4. **Điểm mở 3 là lỗ hổng thật (đã khẳng định).** Thiết kế hỏi "vòng đun có còn tăng T không
   khi cốc không còn trên lưới?" — Trả lời: **CÓ, vẫn tăng** (vòng đun không kiểm vị trí cốc).
   Kiểm stack s3f là **bắt buộc**, không phải tùy chọn.
5. **Điểm mở 2 đúng như thiết kế phân tích.** 18 s < 22,5 s; ở 18 s (40 tick) T mới 85 °C
   nên T chặn pass-giả. Không cần sửa thêm ngoài việc suy lại ngưỡng theo §3.3 mục 4.
6. **§4.2 diễn đạt chưa chính xác về V46.** Thiết kế viết "V46 bỏ loại `attachmentSlot ===
   'shelf'` trong `findNearestHandTarget`". Thực tế (`handSession.ts:333–400`): V46 cho cầm
   vật kệ **chỉ khi tay ở vùng kệ** (`isShelfZone`); ngoài vùng kệ vẫn loại vật kệ (V33 A2
   giữ nguyên). Không phải bỏ hẳn điều kiện loại. Sửa diễn đạt khi giao WF11-2.

---

## §5. Kết luận — thiết kế dùng được hay phải sửa

### Phán quyết: DÙNG ĐƯỢC SAU KHI SỬA — không viết lại thiết kế

Số nhiệt và logic guard trong thiết kế đều đúng; các lỗi nằm ở **địa chỉ dòng, thông tin
lỗi thời theo thời gian, và một quyết định thiết kế đã bị V53 vượt qua**. Sửa theo thứ tự
ưu tiên dưới đây (người giao vòng V59–V61 đối chiếu bảng này, không cần thẩm định lại):

### Bắt buộc — sửa trước khi giao V59 (WF11-1)

| Ưu tiên | Việc sửa | Căn cứ |
|---|---|---|
| **P0-1** | **Quyết lại tay→DOM cho WF11-3 (§5.3).** Thiết kế đề xuất "cử chỉ riêng từng vật" (chụm-giữ 500 ms trên đèn/đồng hồ) vì cho rằng "chưa có chế độ con trỏ-tay→DOM". **V53 đã làm chế độ con trỏ-tay→DOM** (`handCursor.ts`: dwell 700 ms, nam châm 24 px, vùng chết 12 px; đã nối vào `HandCameraPanel`, đang kiểm định, hạn 5h hôm nay). WF11-3 nên **dùng chế độ con trỏ V53 để bấm nút DOM châm lửa + nút đồng hồ có sẵn**, thay vì bịa 2 cử chỉ mới. Cần quyết định của parent/hội đồng trước khi giao V61 — **không tự quyết trong lúc triển khai**. Đây là điểm lỗi thời lớn nhất của thiết kế | §5.3 thiết kế vs `handCursor.ts` + `HandCameraPanel.tsx:89–95` |
| **P0-2** | **Sửa mọi địa chỉ dòng đã lệch** theo bảng §2 (A1, A2, A3, A10, A13; thêm A14). Đặc biệt: khối WF-11 là **1168–1291** (không phải 1073–1195); 350 W tại **:1233** (không phải :1099); guard s2 tại **~:1238–1243** (không phải :1154); `bestD` tại **handSession :395/:397/:435** (không phải :304); vòng đun **App 4328–4381** (không phải ~4300). Đồng thời sửa **BANG #11** (đang trích :1099) | §2 |
| **P0-3** | **Cập nhật §0 + §6: gán số V chính thức V59/V60/V61** (Phiên 16 §1.2 đã gán lại) và sửa thứ tự: V50/V51/V52 đã xong, V53/V54 đang làm — thứ tự "V45 → V46 → V42 → V48 → V49 → WF11-1" trong thiết kế đã lỗi thời. Ghi chú §0 "số V chính thức (V50, V51, V52 hay khác)" nay đã có đáp án | Phiên 15 §1.2; ma trận 10 agent |
| **P0-4** | **Cập nhật §2 chunk:** thực tế hiện tại **1.015.290 B** (`dist/assets/index-B507Of8L.js`), còn **14.710 B** tới ngưỡng báo động 1.030.000 B (không phải 18–21 KB như thiết kế dự báo). Ngân sách **+3 KB cho 3 vòng vẫn vừa** nhưng chật hơn — giữ quy tắc đo chunk sau build đầu mỗi vòng | §2; dist hiện tại |

### Nên sửa — trong lúc làm WF11-1 (V59)

| Ưu tiên | Việc sửa | Căn cứ |
|---|---|---|
| P1-1 | **Mở rộng cách sửa (i) cho preset:** reset `recordedTimeS = 0` **mọi trường hợp** khi nhảy bước bằng preset (kể cả đồng hồ đã ở trên bàn), không chỉ khi đồng hồ trên kệ — để đóng nốt lỗ hổng "đồng hồ chạy từ trước + nhảy bước 4". Audit (b) đã làm xong, không audit lại | §3(b) |
| P1-2 | **Khẳng định s3f là bắt buộc** (không phải tùy chọn): vòng đun tăng T cả khi cốc đã dời khỏi lưới — kiểm lại stack ở bước 3 là rào chắn duy nhất. s3f đồng thời chặn đường preset (cốc sau preset ở y = 0, không trên lưới) | §3(a); §4 mục 4 |
| P1-3 | **Sửa mâu thuẫn nội bộ §3.3 mục 4:** quy tắc "làm tròn xuống tới 0,5 s gần nhất" cho ra 22,5 s, nhưng ví dụ ghi "22,5 s → ngưỡng 22 s" (làm tròn xuống tới giây nguyên). Chốt một quy tắc duy nhất (khuyến nghị: làm tròn xuống tới giây nguyên → **ngưỡng 22 s**) và sửa câu chữ cho khớp | §3.3 thiết kế |
| P1-4 | **Sửa diễn đạt §4.2 về V46:** V46 cho cầm vật kệ **chỉ khi tay ở vùng kệ** (`isShelfZone`), không phải "bỏ loại shelf" | §4 mục 6 |

### Không cần sửa

- **Mọi con số nhiệt:** 350 W, 250 W, 1395 W, 22,5 s, 18 s, Q = 31.380 J, ETF 72 W/150 g/
  0,88/80 J/K — tất cả đúng (xem §1). Phương án B (giữ tốc độ đun, sửa nhãn về 1395 W +
  câu công khai "đun nhanh hơn thực tế") vẫn là lựa chọn mặc định hợp lệ.
- **Ngưỡng guard s1/s3, snap 0,05 m / y = 0,093 m, `bestD` 0,2 m, nhịp đun 450 ms** — đúng
  như thiết kế ghi; không đổi.
- **Thứ tự WF11-1 → WF11-2 → WF11-3 và lý do tách 3 vòng** (§6) — vẫn đúng; chỉ cập nhật
  số V và trạng thái V50–V54.
- **Phạm vi KHÔNG làm (§8.2)** — vẫn đúng (ETF #20 sau WF-11, kệ #19 sau N-5b, không chế độ
  con trỏ chung trong WF-11 — lưu ý: "không làm chế độ con trỏ chung" nay đã được V53 làm
  ở vòng khác, WF11-3 chỉ **dùng** nó, không làm lại).

---

## §6. Việc còn lại (cho parent / người giao V59–V61)

1. Parent/hội đồng quyết **P0-1** (dùng chế độ con trỏ V53 cho WF11-3 hay giữ cử chỉ riêng
   từng vật như thiết kế) **trước khi giao V61** — V59/V60 không bị chặn bởi quyết định này.
2. Người giao V59 đối chiếu bảng §2 + §5 khi viết brief V59 (đính chính địa chỉ ngay trong
   brief, đừng để agent triển khai tự mò lại).
3. Sau V59: cập nhật BANG #11 (địa chỉ :1233) + #12 theo số đã thống nhất — thiết kế đã ghi
   việc này trong bảng file chạm tới (§3.2); thẩm định này xác nhận BANG #11 hiện trích sai
   địa chỉ nên càng phải sửa.
4. Thẩm định này **không** kiểm lại: nội dung doc V31/V33/V36 (chỉ kiểm địa chỉ/ngưỡng được
   trích), số check của script V46/V47/V48 (ngoài phạm vi WF-11), cảm giác tay thật D-18–D-22
   (thuộc buổi đo sau merge).
5. Log tiến độ: `hidden_files/wf11-validation-tien-do.log`. File này:
   `docs/implementation/WF11_VALIDATION_V59.md`. Thiết kế gốc không sửa.
