# Thiết kế WF-11 — 3 vòng tiếp theo

**Ngày:** 2026-11-28 · **Trạng thái:** thiết kế (chưa triển khai) · **Nguồn giao việc:**
biên bản Hội đồng AI Phiên 14 §2 (thứ tự chung) + §4 mục 4 ("WF-11 (3 vòng) — rủi ro
trung bình-cao") · **Phạm vi của file này:** CHỈ thiết kế. Không sửa code, không sửa
script kiểm định, không chạm file khác.

**Quy ước đọc:** mọi địa chỉ dòng trong file này là địa chỉ đọc được ngày 2026-11-28
trong bản sao `~/workspace/openlab-3d-v250-run`. Người triển khai **grep lại trước khi
sửa** (bài học V44 §9: địa chỉ `App.tsx` đã từng lệch −10 dòng sau một lần sửa thử).
Địa chỉ nào sai khi triển khai thì ghi đính chính vào doc vòng đó, không sửa thiết kế
này.

**Quy ước đánh số:** 3 vòng dưới đây gọi tạm là **WF11-1 / WF11-2 / WF11-3**. Số V
chính thức (V50, V51, V52 hay khác) do Hội đồng phiên tiếp theo gán theo thứ tự triển
khai thực tế — vì V48/V49 còn ở giữa hàng đợi và số V có thể xê dịch. Trong doc mỗi
vòng, ghi rõ cả hai tên ("Vòng WF11-1 (số V chính thức: …)").

---

## 1. Trạng thái WF-11 hiện tại (đọc code thật ngày 2026-11-28)

WF-11 "Thí nghiệm đo nhiệt dung và khảo sát quá trình đun sôi bằng đèn cồn"
(KHTN 8 · Bài 26) có 3 bước trong `src/experiments/ExperimentWorkflows.ts:1073–1195`.
Chuột làm được cả 3 bước. Tay chỉ làm được một phần bước 1, có điều kiện.

### 1.1 Bước 1 (WF11-STEP-01) — làm được bằng chuột, làm được bằng tay CÓ ĐIỀU KIỆN

Guard bước 1 (Vòng 13 (2b), phương án A do user chọn 27/11/2026 ~04:50: WF-11
**dùng lưới**) đòi đủ stack 3 điều kiện, mỗi điều kiện thiếu fail với key riêng:

| Điều kiện | Key fail | Ngưỡng trong code |
|---|---|---|
| Cốc BKR-0001 có trên bàn; nhiệt kế THM-0001 cắm trong cốc (`attachedToInstanceId`, slot `'inside-vessel'`) | `s1a` / `s1b` / `s1c` | — |
| Đèn cồn ALC-0001 có trên bàn | `s1d` | — |
| Kiềng + lưới GRD-0001 có trên bàn (visible, không trên kệ) | `s1g` | — |
| Đáy cốc ở cao độ mặt lưới | `s1h` | y ∈ [0,085, 0,100] m (mặt lưới y = 0,093 m) |
| Cốc đúng tâm lưới | `s1i` | XZ(BKR, GRD) < 0,05 m |
| Đèn dưới vòng kiềng | `s1j` | XZ(ALC, GRD) < 0,08 m |
| Đủ stack | `s1k` (pass) | — |

Snap `'on-gauze'` (Vòng 14 §3, `src/three-runtime/gauzeSnap.ts`): kéo cốc tới gần
lưới (XZ < 0,05 m) thì tự khớp lên mặt lưới y = 0,093 m; áp dụng cho BKR-0001
(`beaker-250`) **và** FLK-0001 (`erlenmeyer-flask`). WF-11 chỉ dùng BKR-0001;
FLK chỉ giữ hồi quy, không thêm yêu cầu mới.

**Phát hiện A1 (Vòng 31, quyết định Hội đồng Phiên 01):** trước V31, `startHandDrop`
chưa hỏi verdict lưới — R10 coi GRD là vật cản nên cốc buông tay trượt sang bên thay
vì lên lưới; **WF-11 bước 1 không làm được bằng tay** (chỉ làm được bằng chuột).
V31 thêm verdict lưới vào đường thả tay (thứ tự: ống đong > gắn lại > **lưới** > R10 >
hành vi cũ; `resolveHandGauzeDrop` trong `gauzeSnap.ts`; script
`verify-vong31-hand-gauze-drop.ts`, 54 check). Sau V31, bước 1 làm được bằng tay
**khi dụng cụ đã ở trên bàn và đèn đã châm** (đính chính V33, Phiên 03 §3 mục 4b).

**Giới hạn còn lại của bước 1 (ghi trong ma trận `MA_TRAN_WF_TAY.md:19`):**

- Lấy dụng cụ từ kệ xuống bàn vẫn cần chuột (cử chỉ kệ backlog #19, xếp sau N-5b).
- Châm lửa đèn cồn vẫn cần chuột (N-5b, cần thiết kế riêng trước khi làm — Phiên 14
  §4 mục 10).
- V31 chỉ mở khóa ở **tầng logic** (fixture thuần). Cảm giác thật chưa đo: D-18
  (snap 5 cm có vừa tay không), D-19 (`place` đặt nhẹ vs `release` buông giữ quán
  tính lên lưới), D-20 (buông thấp hơn mặt lưới thì snap "nhảy lên" 0,093 m có giật
  không) — cả 3 đều "Chưa đo" (46/46).

### 1.2 Bước 2 (WF11-STEP-02) — guard mỏng, có lỗ hổng pass-giả tiềm ẩn

Guard bước 2 (`ExperimentWorkflows.ts:1154` khoảng) chỉ kiểm: ALC-0001 có trên bàn
(`s2a`) + `isFlameLit === true || isHeating === true` (`s2b`/`s2c`). Nó **không kiểm
lại stack bước 1**: học sinh qua được bước 1 rồi dời đèn ra khỏi vòng kiềng (hoặc dời
cốc khỏi lưới) rồi châm lửa thì bước 2 vẫn pass. Đây chưa phải là lỗi đã chứng minh
bằng test (chưa có test nào di chuyển đồ giữa bước 1 và bước 2), mà là **lỗ hổng cần
khóa** — xem WF11-1 §3.3.

Nút châm lửa hiện tại là nút DOM/quick-action trên đèn (`App.tsx:4227` toggle
`isFlameLit`, `:4188` toast châm lửa, `:5372` toggle nhiệt). Tay chưa có đường nào tới
nút này — đó chính là N-5b (xem §1.4).

### 1.3 Bước 3 (WF11-STEP-03) — guard đã chặn pass-giả một phần, còn 2 điểm mở

Guard bước 3 (viết lại ở Vòng 3, C-11/C-17) đòi đủ 4 điều kiện: nhiệt kế cắm trong
cốc + đèn đang cháy (`s3a`) + T ≥ 99,5 °C (`s3c`) + đồng hồ đã chạy ≥ 18 s thật
(`s3d`, key pass `s3e`). Điều kiện đồng hồ sinh ra để chặn pass-giả cũ: preset chuyển
bước (`placeThermalBenchIfOnShelf(..., 'boiling')`, `App.tsx:4064–4200`) set thẳng
T = 100 °C nên guard cũ chỉ đọc T đã pass giả.

**Điểm mở 1 — preset 'boiling' chưa được audit tới cùng.** Guard s3 chặn được preset
**chỉ khi** preset không đồng thời làm đồng hồ chạy đủ 18 s. Nhưng doc Vòng 15 ghi rõ:
"preset chuyển bước còn tự bật đồng hồ". Người viết thiết kế này **chưa đọc đủ khối
preset** (`App.tsx:4064–4200`) để khẳng định preset có set `recordedTimeS` /
`isTimerRunning` hay không. Đây là việc audit bắt buộc đầu WF11-1 (§3.2): nếu preset
vừa set T = 100 vừa bật đồng hồ thì guard s3 hiện tại vẫn pass-giả sau ~18 s chờ —
lỗ hổng chưa đóng.

**Điểm mở 2 — ngưỡng 18 s không khớp với tốc độ đun của chính app.** Vòng đun
(`App.tsx`, nhịp 450 ms/tick, +1,5 °C/tick — xem §1.5): đun từ 25 °C lên 99,5 °C cần
~50 tick ≈ 22,5 s. Ngưỡng 18 s nhỏ hơn thời gian đun thật tối thiểu ~4,5 s. Với
T ≥ 99,5 đi kèm thì 18 s không tự nó gây pass-giả (chưa đủ nóng thì T đã chặn), nhưng
con số 18 s không có cơ sở suy ra từ mô hình đun — nó là hằng số "đủ chặn preset",
không phải "thời gian đun tối thiểu". WF11-1 phải suy ngưỡng lại từ tốc độ đun đã
chốt (§3.4).

**Điểm mở 3 — bước 3 không kiểm lại cốc còn trên lưới.** Như bước 2: dời cốc khỏi
lưới giữa lúc đun (vòng đun có còn tăng T không khi cốc không còn trên lưới? — chưa
đọc khối vòng đun đủ kỹ để khẳng định) thì guard bước 3 vẫn có thể pass trên T cũ.
Audit cùng WF11-1 §3.2.

### 1.4 Các phát hiện liên quan từ Vòng 31 và các vòng tay

- **A1 (V31):** đã sửa ở tầng logic (verdict lưới cho đường thả tay). **Không làm lại
  A1.** Việc còn lại là cảm giác tay thật (D-18/D-19/D-20) + các vòng tay chặn trước
  nó — xem WF11-2.
- **A2/V33:** tay không cầm vật trên kệ / vật ẩn nữa (không còn cầm nhầm rồi bị
  reconcile kéo về kệ). Hệ quả cho WF-11: bước mở bài (lấy GRD/BKR/THM/ALC từ kệ)
  **không làm được bằng tay** — ma trận ghi "cần chuột". Không phải lỗi của WF-11,
  mà là cử chỉ kệ #19 chưa có.
- **V36:** slot `'bench'` chốt từ tick rơi đầu tiên (không trượt về phía kệ trong lúc
  rơi); buông → chụm lại < 300 ms thì vật ở yên trong tay. Giới hạn kèm theo
  (UD-07-S-1, ma trận §2a): cầm lại bị chặn bởi bán kính 20 cm quanh vật đang rơi
  (`handSession.ts:304` `bestD = 0.2`); buông cốc từ cao trên lưới rồi chụm lại mà
  cốc đã rơi ngoài 20 cm thì không cầm lại được, không có toast giải thích. WF11-2
  phải tính tới giới hạn này khi test thả cốc lên lưới từ cao.
- **Phản hồi tay thật đầu tiên của user (28/11/2026 ~05:26, bản build V43):**
  (1) tay ảo không di chuyển được khắp bàn; (3) cầm nắm + di chuyển vật gặp khó —
  cả hai trực tiếp chặn WF-11 bước 1 bằng tay trên máy thật, dù tầng logic đã pass.
  V46 (vòng tay T1, ngay sau V45) xử lý (1) + (3) ở tầng mapping/clamp chung; WF11-2
  xử lý phần riêng của WF-11 trên nền V46 đó (xem §7).
- **D-21** (WF-11 trọn vẹn bằng tay, không chuột — tính N-5 kệ + châm lửa) và **D-22**
  (thả lệch cố ý → modal Socrates `HEATER_NO_PROTECTION`, học sinh hiểu không hoảng)
  đều "Chưa đo". D-21 **không thể đo xong sau 3 vòng này** vì còn phụ thuộc cử chỉ kệ
  #19 (xếp sau N-5b, sau WF-11 trong hàng đợi Phiên 14) — xem §5.4 và §8.

### 1.5 Mâu thuẫn số nhiệt — vấn đề lớn nhất của WF-11 (lý do WF11-1 đứng đầu)

Ba con số công suất cho cùng một ngọn lửa đèn cồn đang cùng tồn tại trong code:

| Số | Nguồn | Giá trị |
|---|---|---|
| Công suất ghi trong bài | `ExperimentWorkflows.ts:1099` (`mathFormulaLatex` bước 2) | P_lửa ≈ **350 W** |
| Công suất ghi trong toast châm lửa | `App.tsx:4188` | P_tỏa ≈ **250 W** |
| Công suất hiệu dụng suy ra từ vòng đun | Vòng đun +1,5 °C / 0,45 s cho 100 ml nước (m = 0,10 kg, c = 4184 J/(kg·K)): P = 0,10 × 4184 × 1,5 / 0,45 ≈ **1.395 W** | ≈ **1.395 W** (gấp ~4 lần số ghi 350 W) |

Bảng giả định lab (`BANG_TONG_GIA_DINH_LAB.md`) đã ghi cả hai mục này là **chưa xác
nhận, mức Cao**: #11 (350 W mâu thuẫn với tốc độ đun sim) và #12 (tốc độ đun
+1,5 °C/0,45 s; sôi ở đúng 100 °C). Hội đồng Phiên 14 §4 mục 4 phán: "Vòng WF-11
phải thống nhất trước khi dạy".

**Lưu ý kiểm chứng cho người triển khai:** con số "1.395 W hiệu dụng" ở bảng #11
trong file tổng được ghi là "~1,395 W" — người triển khai phải tự tính lại từ vòng
đun thật (`App.tsx`, khối vòng đun quanh `:4300–4380`) và từ khối lượng nước thật
trong cốc (guard bước 1 ghi m_nước = 0,10 kg) rồi ghi con số tự tính vào doc vòng,
không copy số trong thiết kế này hay trong bảng tổng. Nếu khối lượng nước trong vòng
đun khác 0,10 kg thì P hiệu dụng đổi theo — đó cũng là một điểm cần thống nhất.

**Bộ giả định thứ hai cho cùng hiện tượng "đun nước" (#29):** mô hình nhiệt ETF
trong `MultiPhysicsCouplingBus.ts:152–161` (đốt điện 12 V / R = 2 Ω ~72 W, 150 g
nước, hiệu suất 0,88, nhiệt dung cốc 80 J/K) — **không** phải mô hình của WF-11
(guard WF-11 đọc vòng đun `App.tsx`, không đọc ETF). Phiên 14 §4 mục 4 + mục 12
quyết: hướng thống nhất mô hình nhiệt (#20) được quyết **ở vòng WF-11**, nhưng việc
thống nhất ETF với WF-11 thuộc **mô hình nhiệt #20, sau WF-11** — không làm trong
3 vòng này (xem §8). WF11-1 chỉ thống nhất **bên trong WF-11** (guard + vòng đun +
toast + instruction) và ghi rõ ETF là mô hình khác, chưa thống nhất.

---

## 2. Nguyên tắc chung cho cả 3 vòng

1. **Một vòng = một script kiểm định mới + chạy lại battery đầy đủ** (tsc 0, build 0,
   chunk chính < 1.048.576 B, báo động nếu > 1.030.000 B — đo chunk ngay sau build đầu
   tiên của mỗi vòng, theo KT-14-S-3). Chunk lúc V44 chốt: 1.003.475 B; cộng dồn ước
   tính V45+V46+V42+V48+V49 ≈ +5–8,5 KB → lúc tới WF-11 chunk ≈ 1.009–1.012 MB,
   còn ~18–21 KB tới ngưỡng báo động. **Cả 3 vòng WF-11 cộng lại không vượt +3 KB
   chunk chính.** Nếu một vòng vượt, dừng và báo parent — không "sửa cho có" bằng
   cách bỏ test khóa.
2. **Không đổi số đo đã chốt của vòng khác:** không chạm guard WF-01–WF-10,
   WF-12–WF-15; không chạm solver dây/mạch, solver axit/bazơ (V43), rubric C-20,
   i18n ngoài key WF-11 mới; không chạm `public/hand-tracking/`, scorm zip,
   `WF0708_NEW_BLOCK.ts.txt`; không git/push/merge.
3. **Mọi ngưỡng mới phải suy ra từ một con số đã chốt trong code, ghi công thức suy
   ra trong doc vòng.** Không tune mò ngưỡng (KT-14-S-6: không nới/tune mò bất kỳ
   ngưỡng nào mà không có test khóa bằng fixture + xác nhận tay thật sau vòng).
4. **Phân biệt rõ 3 tầng bằng chứng trong doc mỗi vòng:** (a) fixture thuần (script
   mới) — làm được ngay; (b) tay thật trên UI thật — chỉ đo được sau merge, ghi vào
   nhóm M/D tương ứng, không tuyên bố "xong" khi chưa đo; (c) lab xác nhận (#11/#12/
   #29) — không thuộc vòng code, chỉ cập nhật trạng thái bảng khi có biên bản đo.
5. **Thứ tự triển khai 3 vòng là WF11-1 → WF11-2 → WF11-3** (lý do ở §6). Không gộp
   3 vòng thành 1: WF11-1 khóa số mà WF11-2/WF11-3 assert theo; WF11-2 cần V46 xong
   trước; WF11-3 cần quyết định thiết kế tay→DOM (N-5b + đồng hồ) mà WF11-2 không
   cần.

---

## 3. Vòng WF11-1 — Thống nhất số nhiệt + khóa pass-giả bước 2/3

### 3.1 Mục tiêu

Sau vòng này, WF-11 có **đúng một bộ số nhiệt tự nhất quán** (công suất ghi trong
bài = công suất toast = công suất hiệu dụng suy ra từ tốc độ đun, trong sai số làm
tròn đã ghi rõ), và **không còn đường nào pass bước 2/3 mà không đun thật**:
preset 'boiling' không cho pass, dời đồ giữa các bước không cho pass, ngưỡng thời
gian suy ra từ tốc độ đun.

### 3.2 Phạm vi đóng băng (đọc trước, sửa sau — audit là một phần của vòng)

**Audit bắt buộc trước khi sửa (ghi kết quả audit vào doc vòng, §1):**

- (a) Đọc khối vòng đun `App.tsx` (~`:4300–4380`, nhịp 450 ms): điều kiện nào thì
  T tăng (+1,5 °C/tick)? Có đòi cốc trên lưới + đèn dưới vòng + đèn cháy không, hay
  chỉ đòi đèn cháy? Khối lượng nước dùng trong vòng đun là bao nhiêu (0,10 kg như
  guard bước 1 ghi, hay khác)? Từ đó tính P hiệu dụng và ghi công thức.
- (b) Đọc khối preset `placeThermalBenchIfOnShelf` (`App.tsx:4064–4200`, cả 3 mode
  `'ambient' | 'heating' | 'boiling'`): mode `'boiling'` set những trường nào?
  Có set `temperatureC`, `recordedTimeS`, `isTimerRunning` không? Ghi bảng trường
  preset chạm tới.
- (c) Đọc đường bấm đồng hồ: nút Bắt đầu/Dừng trên đồng hồ ghi `isTimerRunning` /
  `recordedTimeS` ra sao; preset chuyển bước có tự bật đồng hồ không (doc V15 nói
  có — xác nhận lại bằng code).
- (d) Grep toàn bộ chỗ đọc `isFlameLit`/`isHeating` của ALC (`App.tsx:983, :2146,
  :2264, :2271, :4084, :4186–4188, :4227, :4244, :4281, :4312, :4335, :5372–5383`):
  chỗ nào là "đèn cháy" (trạng thái), chỗ nào là "đang truyền nhiệt vào cốc"
  (hiệu ứng)? Ghi rõ để guard bước 2/3 đọc đúng trường.

**File/hàm chạm tới (ước lượng):**

| File | Thay đổi | Ước lượng |
|---|---|---|
| `src/experiments/ExperimentWorkflows.ts` (WF-11 s2/s3) | Guard s2 thêm kiểm stack; guard s3 thêm kiểm stack + ngưỡng thời gian suy lại; `mathFormulaLatex` s2 + `instructionVi`/`suggestedActionVi` s2/s3 viết lại theo số đã thống nhất | ~40–60 dòng |
| `src/App.tsx` (vòng đun + toast châm lửa + preset) | Chỉnh hằng số tốc độ đun **hoặc** giữ tốc độ và sửa nhãn (quyết ở §3.4); toast `:4188` sửa 250 W → số đã thống nhất; preset `'boiling'` không cho pass-giả (cách làm theo kết quả audit (b)) | ~15–30 dòng |
| `src/i18n/vi.ts`, `src/i18n/en.ts` | Key guard mới `guard.wf11.s2d/s2e` (đèn/cốc lệch stack ở bước 2), `guard.wf11.s3f` (cốc lệch lưới ở bước 3) + sửa câu có số W cũ; vi + en đồng bộ | ~10–15 dòng |
| `docs/implementation/BANG_TONG_GIA_DINH_LAB.md` | Cập nhật #11/#12: ghi số đã thống nhất + công thức suy ra + trạng thái vẫn "chưa xác nhận lab" (chỉ đổi nội dung giả định, không tự tuyên bố đã xác nhận) | ~4–6 dòng |
| `scripts/verify-wf11-nhiet-thong-nhat.ts` | **Mới** — xem §3.5 | ~300–350 dòng, ~38–42 assert |
| `scripts/verify-wf09-wf15-guards.ts` | Fixture WF-11 s2/s3 viết lại theo guard mới (giữ nguyên tổng check của file, như tiền lệ V13) | ~10–15 dòng |

### 3.3 Thay đổi guard/logic cụ thể

**Quyết định số nhiệt (§3.4 — người triển khai chốt 1 trong 2 phương án sau khi
audit (a), ghi rõ lựa chọn + lý do vào doc vòng; hội đồng phiên sau xác nhận):**

- **Phương án B (khuyến nghị): giữ tốc độ đun hiện tại, sửa nhãn cho trung thực.**
  Vòng đun giữ +1,5 °C/0,45 s (≈22,5 s từ 25 °C lên 100 °C — vừa một tiết học,
  học sinh không phải chờ ~90 s nhìn nước nóng dần). Đổi toàn bộ nhãn về **một**
  con số: công suất hiệu dụng tính được (~1.395 W theo công thức §1.5, con số cuối
  do người triển khai tính lại), và thêm **1 câu công khai trong instruction bước 2**
  (vi + en): "Mô phỏng đun nhanh hơn thực tế để vừa tiết học — thời gian sôi trong
  app không phải thời gian sôi thật của 100 ml nước bằng đèn cồn." Không dạy số
  350 W như số đo của app nữa; 350 W (nếu giữ) chỉ được nhắc là "công suất danh
  nghĩa của đèn cồn thật" kèm câu phân biệt danh nghĩa/hiệu dụng. Toast `:4188`
  sửa 250 W → số đã thống nhất.
- **Phương án A (chỉ chọn nếu giáo viên/INT-11 yêu cầu số thật): đun đúng 350 W.**
  Tốc độ đun đổi thành +0,38 °C/tick (≈90 s lên 100 °C), nhãn giữ 350 W, toast sửa
  250 → 350 W. Đánh đổi: tiết học chậm hẳn; guard s3 ngưỡng thời gian đổi theo
  (~85 s). Chỉ chọn phương án này khi có yêu cầu bằng văn bản từ giáo viên, vì nó
  đổi cảm giác tiết học.

**Khóa pass-giả (làm trong cả 2 phương án):**

1. **Guard s2 thêm kiểm stack (key mới `s2d`/`s2e`):** trước khi kiểm lửa, kiểm lại
   XZ(ALC, GRD) < 0,08 m và cốc còn trên lưới (y ∈ [0,085, 0,100] và XZ(BKR, GRD)
   < 0,05 m). Đèn cháy nhưng đã dời khỏi vòng kiềng → fail `s2d` ("Đèn đã dời khỏi
   vòng kiềng — đặt lại đèn dưới vòng kiềng rồi châm lửa lại"); cốc đã dời khỏi lưới
   → fail `s2e`. Thứ tự kiểm: stack trước, lửa sau (học sinh thấy lỗi sắp xếp trước
   lỗi châm lửa — đúng nguyên tắc "một hành động tiếp theo tại một thời điểm").
2. **Guard s3 thêm kiểm stack (key mới `s3f`):** kiểm lại cốc còn trên lưới trước
   khi kiểm T (cùng ngưỡng s1h/s1i). Lý do: T có thể là T cũ còn lưu sau khi cốc bị
   dời khỏi lưới.
3. **Preset 'boiling' không cho pass s3 (theo kết quả audit (b)/(c)):** phương án
   sửa do người triển khai chọn trong các cách sau (ghi rõ cách đã chọn):
   - (i) preset `'boiling'` không set `isTimerRunning` và reset `recordedTimeS = 0`
     (đồng hồ chỉ chạy khi học sinh tự bấm Bắt đầu — đúng Vòng 15 A.0);
   - (ii) hoặc guard s3 thêm điều kiện "T phải tăng dần qua các tick đun" (cần
     trường đếm tick đun — chỉ chọn nếu (i) không đủ, vì thêm trường state là thay
     đổi lớn hơn).
   Cách (i) là mặc định. **Cấm** cách "tăng ngưỡng thời gian lên cao để preset không
   kịp pass" — đó là vá ngưỡng, không phải sửa gốc.
4. **Ngưỡng thời gian s3d suy lại từ tốc độ đun:** ngưỡng mới = thời gian tối thiểu
   đun từ 25 °C lên 99,5 °C theo tốc độ đã chốt, làm tròn xuống tới 0,5 s gần nhất
   (vd. phương án B: 22,5 s → ngưỡng 22 s). Ghi công thức trong comment guard và
   trong doc vòng. Hint `s3d` cập nhật số giây mới. Nếu audit (a) cho thấy vòng đun
   không đòi cốc trên lưới (chỉ đòi đèn cháy) thì ngưỡng này phải đi kèm kiểm stack
   ở mục 2 mới có nghĩa — ghi rõ điều kiện kèm trong doc.
5. **Không đổi:** công thức `m_nước = 0,10 kg, c = 4184 J/(kg·K)` ở bước 1; detector
   `detectHeaterNoProtection` (đọc stack đã reconcile — không sửa luật); vòng đun
   nhịp 450 ms (chỉ đổi °C/tick nếu chọn phương án A).

### 3.4 Tiêu chí nghiệm thu WF11-1

- [ ] Đúng một bộ số nhiệt trong toàn bộ WF-11: grep `350 W`, `250 W`, `1.395` trong
  `src/` (trừ test + doc lịch sử) chỉ còn số đã thống nhất + câu phân biệt danh
  nghĩa/hiệu dụng (nếu giữ 350 W ở phương án B).
- [ ] Script mới `verify-wf11-nhiet-thong-nhat.ts` **38–42 assert, 0 FAIL**, gồm:
  audit preset (preset 'boiling' → guard s3 fail khi đồng hồ chưa chạy / mới chạy
  < ngưỡng), dời đèn sau bước 1 → s2 fail `s2d`, dời cốc khỏi lưới sau bước 1 → s2
  fail `s2e` / s3 fail `s3f`, đường đun thật 25 → 100 °C pass s3e với thời gian ≥
  ngưỡng mới, T = 99,4 °C fail `s3c`, đồng hồ 21,5 s (dưới ngưỡng phương án B) +
  T = 100 °C fail `s3d`.
- [ ] Fixture WF-11 trong `verify-wf09-wf15-guards.ts` chạy lại đúng tổng check cũ.
- [ ] tsc 0, build 0, chunk < 1.048.576 B (báo động > 1.030.000 B), battery toàn bộ
  script exit 0, i18n 0 fail (số key guard cập nhật trong script i18n).
- [ ] Doc vòng mới `INTL_VONGWF11_1_NHIET.md` (theo quy tắc vòng từ V32) ghi: kết
  quả audit (a)–(d), phương án số đã chọn + công thức P hiệu dụng tự tính, ngưỡng
  s3d mới + công thức suy ra, cách khóa preset đã chọn. BANG #11/#12 cập nhật.
- [ ] **Không tuyên bố:** D-18–D-22 vẫn "Chưa đo"; #11/#12 vẫn "chưa xác nhận lab"
  (chỉ thống nhất nội bộ app, chưa phải số đo thật).

---

## 4. Vòng WF11-2 — Tay đặt bình lên lưới đúng nghĩa (trên nền V46)

### 4.1 Mục tiêu

Sau V46, tay ảo đã tới được khắp bàn + kệ. WF11-2 làm cho **thao tác WF-11 bước 1
bằng tay** (cầm cốc → đưa lên lưới → buông → cốc dock `'on-gauze'` → cắm nhiệt kế)
trở thành thao tác làm được **đáng tin cậy bằng fixture**, với phản hồi rõ ràng khi
trượt — để D-18/D-19/D-20 đo được đúng nghĩa sau merge (đo tay thật thuộc về buổi
đo, không thuộc vòng này).

**Không phải làm lại A1:** verdict lưới V31 đã đúng ở tầng logic. WF11-2 xử lý
phần V31 không bao phủ: cảm giác + phản hồi + các trường hợp biên của đường thả tay
lên lưới (buông từ cao, buông thấp hơn mặt lưới, `place` vs `release`, chụm trượt).

### 4.2 Phụ thuộc bắt buộc: V46 phải xong trước

WF11-2 **không triển khai trước V46**, vì:

- Clamp tay V46 (X ±1,20 m, Z ±0,4875 m, nhánh kệ Z = −0,450 m / Y = 0,138 m) là
  điều kiện để tay tới được vị trí lưới trên bàn. Trước V46, clamp hẹp
  (X ±1,15 m, Z ±0,435 m) đã chặn tay ở mép bàn (KT-14-S-6 đã chứng minh bằng code).
- GRD/BKR/THM/ALC lúc mở bài nằm trên kệ — tay lấy được vật khỏi kệ chỉ sau khi
  V46 bỏ loại `attachmentSlot === 'shelf'` trong `findNearestHandTarget` và thiết
  kế reconcile kệ 2 chiều. WF11-2 test "cầm cốc trên kệ → đưa lên lưới" trên nền đó.
- Cam-khi-chụm của V46 (phân biệt chụm-trượt vs đã cầm) là tín hiệu học sinh cần
  để biết mình đã cầm được cốc chưa trước khi đưa lên lưới.

Nếu V46 bị hoãn hoặc đổi phạm vi, WF11-2 hoãn theo — ghi rõ trong biên bản phiên
giao vòng, không triển khai WF11-2 trên nền clamp cũ.

### 4.3 Phạm vi đóng băng (file/hàm chạm tới, số dòng ước lượng)

| File | Thay đổi | Ước lượng |
|---|---|---|
| `src/hand-tracking/handSession.ts` (đường thả tay: `startHandDrop`/`stepHandDrop` + nhánh `'grab'`/`'tap'`/`'place'`) | Chỉ thêm **phản hồi** (hint/toast) cho các trường hợp trượt lưới, và — chỉ khi fixture chứng minh cần — điều chỉnh **điểm đáp dự đoán** cho cốc thả lên lưới (xem §4.4). **Không đổi thứ tự verdict 5 tầng V31, không đổi ngưỡng snap 0,05 m / y = 0,093 m** (ngưỡng đã khóa V14/V31; đổi ngưỡng là vòng riêng, cần hội đồng) | ~30–50 dòng |
| `src/three-runtime/gauzeSnap.ts` | Không sửa `computeGauzeSnapTarget` / `resolveHandGauzeDrop` trừ khi fixture §4.4 chứng minh predicate thiếu trường hợp (vd. cốc đang ở dưới mặt lưới — đã xử lý ở V31 §4; ghi "không cần sửa" vào doc nếu đúng vậy) | 0 dòng (mặc định) |
| `src/App.tsx` (khối `startHandDrop` + reconcile kệ/lưới) | Chỉ thêm nhánh hint khi verdict lưới trượt do lệch XZ (cốc đáp xuống bàn thay vì lưới) — dùng hàm `notify()` sẵn có, cùng cơ chế chống spam như V45 (1 lần mỗi lần buông, không spam mỗi khung) | ~15–25 dòng |
| `src/i18n/vi.ts`, `src/i18n/en.ts` | Key hint mới: trượt lưới (`guard.wf11.handMissGauze` hoặc key `vp.*` theo quy ước hiện hành — người triển khai chọn họ key, ghi rõ), vi + en đồng bộ | ~5–10 dòng |
| `scripts/verify-wf11-tay-luoi.ts` | **Mới** — xem §4.5 | ~280–320 dòng, ~28–32 assert |
| Doc vòng `INTL_VONGWF11_2_TAY_LUOI.md` | Ghi rõ kết quả fixture từng trường hợp biên + giới hạn còn lại cho buổi đo | — |

**Thuộc V46, không thuộc vòng này (xem §7):** clamp full-frame, bỏ loại slot
`'shelf'`, cam-khi-chụm, phản hồi mép khung/ra khỏi khung, reconcile kệ 2 chiều.
WF11-2 chỉ **dùng** các cơ chế đó, không sửa chúng. Nếu test WF11-2 phát hiện lỗi
trong cơ chế V46 thì **báo parent, không sửa chui trong vòng này** (sửa chui làm
mất dấu kiểm chứng V46).

### 4.4 Thay đổi logic cụ thể

1. **Hint khi thả trượt lưới (mới, phần chính của vòng):** khi tay buông cốc mà
   điểm đáp dự đoán lệch tâm lưới ≥ 0,05 m (verdict lưới không kích hoạt, cốc đáp
   xuống bàn → guard fail `s1h`), hiện 1 hint (1 lần mỗi lần buông): "Cốc trượt
   khỏi lưới — kéo cốc vào đúng trên lưới (trong 5 cm)". Hint phải phân biệt được
   với hint chụm-trượt của V46 ("Chưa chạm vật nào") — hai hint khác nhau về thời
   điểm (buông vs chụm) và nội dung (đặt sai chỗ vs chưa cầm được). Không hiện hint
   khi cốc đáp đúng lưới. Không spam: cùng cơ chế chống spam 1 lần/lần buông như
   V45 (trường state + reset khi buông lần sau).
2. **Kiểm lại 3 trường hợp biên bằng fixture (không sửa code nếu fixture pass):**
   - (a) **Buông từ cao trên lưới:** cốc buông từ y cao (vd. 0,30 m) với XZ trong
     5 cm → dock `'on-gauze'` ở y = 0,093 m, không trượt về kệ (V36 đã chốt slot
     `'bench'` từ tick đầu — assert lại trong bối cảnh lưới). **Bẫy đã biết:**
     buông từ cao rồi chụm lại < 300 ms mà cốc đã rơi ngoài bán kính 20 cm
     (`bestD = 0.2`, UD-07-S-1) → không cầm lại được, không toast — fixture phải
     assert hành vi này là **đúng như thiết kế hiện tại** (ghi giới hạn vào doc),
     không "sửa" bằng cách nới `bestD` trong vòng này (nới `bestD` là quyết định
     riêng, cần hội đồng — V46 đã phán "không nới bừa").
   - (b) **Buông thấp hơn mặt lưới:** cốc đang ở y < 0,093 m, XZ trong 5 cm → snap
     lên mặt lưới như chuột (V31 §4 đã ghi hành vi này) — fixture assert không
     rơi xuyên lưới, không kẹt ở y thấp. Nếu fixture thấy giật/kẹt thì ghi rõ
     hiện tượng vào doc vòng, xếp vòng sửa cảm giác sau (không sửa mò trong vòng
     này).
   - (c) **`place` (nắm tay đặt nhẹ) vs `release` (buông giữ quán tính) lên lưới:**
     cả 2 đường đều qua `startHandDrop` (V31 §4) — fixture assert cả 2 đều dock
     `'on-gauze'` khi XZ trong 5 cm; `release` có `releaseDrift` thì điểm đáp dự
     đoán = điểm buông + drift (V31) — assert drift không đẩy cốc ra khỏi 5 cm
     trong trường hợp buông nhẹ sát lưới. Cảm giác khác nhau giữa 2 đường (D-19)
     chỉ đo được bằng tay thật — vòng này chỉ khóa hành vi logic.
3. **Cắm nhiệt kế bằng tay (assert, không thêm code nếu đã làm được):** fixture
   tay cầm THM-0001 → thả vào BKR-0001 đã trên lưới → `attachedToInstanceId` +
   slot `'inside-vessel'` (guard s1c pass). Nếu đường tay cắm nhiệt kế chưa làm
   được (vd. `findNearestHandTarget` không trả vật con trong bình, hoặc A3 chặn
   sai), ghi rõ vào doc vòng và xếp vòng sửa — không mở rộng phạm vi WF11-2 để
   sửa cơ chế gắn vật con (cơ chế đó thuộc GĐ5/nhóm guard, không thuộc WF-11).
4. **Không đổi:** ngưỡng snap 0,05 m; y = 0,093 m; thứ tự verdict 5 tầng; luật
   trọng lực/rơi; `bestD` 0,2 m; luật G7 (zoom chỉ khi không cầm gì).

### 4.5 Tiêu chí nghiệm thu WF11-2

- [ ] Script mới `verify-wf11-tay-luoi.ts` **28–32 assert, 0 FAIL**, gồm: thả tay
  XZ trong 5 cm → dock `'on-gauze'` y = 0,093 m (cả `release` lẫn `place`, cả
  buông cao lẫn buông thấp hơn mặt lưới); thả lệch ≥ 5 cm → đáp bàn y = 0 +
  đúng 1 hint trượt lưới (không spam qua nhiều khung; buông lần 2 → hint lại);
  thả đúng → không hint; cầm nhiệt kế bằng tay → slot `'inside-vessel'` (hoặc
  ghi rõ "chưa làm được" + vòng follow-up nếu fail); hồi quy V31 (verdict lưới
  vẫn đứng sau verdict gắn lại, trước R10) + hồi quy V36 (slot `'bench'` từ tick
  đầu, không trượt về kệ).
- [ ] tsc 0, build 0, chunk < 1.048.576 B (báo động > 1.030.000 B), battery toàn bộ
  script exit 0 (chạy lại script V46 + V31 + V14-gauze-snap), i18n 0 fail.
- [ ] Doc vòng mới ghi: bảng 3 trường hợp biên (a)/(b)/(c) pass/fail, giới hạn
  `bestD` 20 cm còn mở, và **D-18/D-19/D-20 nay "đo được"** (chưa đo — đo sau
  merge, cùng buổi đo M1–M3).
- [ ] **Không tuyên bố:** WF-11 làm được trọn vẹn bằng tay (còn N-5b + kệ #19);
  không tuyên bố snap 5 cm "vừa tay" (chỉ tay thật mới kết luận).

---

## 5. Vòng WF11-3 — Trọn vẹn tiết WF-11 bằng tay (N-5b + đồng hồ + detector)

### 5.1 Mục tiêu

Sau vòng này, học sinh làm được **toàn bộ WF-11 bằng tay với điều kiện dụng cụ đã
ở trên bàn** (bước mở bài lấy đồ từ kệ vẫn cần chuột — xem §5.4): châm lửa bằng tay,
bấm đồng hồ bằng tay, đun + đọc sôi, và thả lệch thì detector an toàn phản hồi đúng.
Đây là vòng đóng "đường tay" của WF-11; sau nó, đáp án ma trận cho WF-11 s1–s3
đổi từ "làm được khi đèn đã châm" thành "làm được bằng tay (khi đồ đã ở trên bàn)".

### 5.2 Phụ thuộc bắt buộc

1. **WF11-1 xong** (guard s2/s3 mới là thứ WF11-3 assert theo; châm lửa bằng tay
   phải pass guard s2 mới, không phải guard cũ chỉ kiểm lửa).
2. **WF11-2 xong** (đường thả tay lên lưới là nền cho thao tác đun bằng tay).
3. **Quyết định thiết kế tay→DOM (§5.3 mục 0) phải có trước khi viết code.**
   Châm lửa và bấm đồng hồ hiện đều là **nút DOM** (panel/quick-action), mà tay ảo
   3D không có đường nào tới nút DOM — đây chính là "khu vực điều khiển" mà Phiên
   14 §7.1 phán là **chưa định nghĩa** và V46 **không làm**. WF11-3 không thể code
   khi chưa có quyết định này. Nếu tới lượt WF11-3 mà quyết định vẫn chưa có,
   **vòng này hoãn, báo parent** — không tự bịa chế độ con trỏ-tay→DOM trong lúc
   triển khai.

### 5.3 Phạm vi đóng băng

**§0 — Thiết kế tay→DOM (viết ngay đầu vòng, trước code; ~1–2 trang trong doc
vòng, không cần file thiết kế riêng):** quyết 4 điểm, theo thứ tự ưu tiên dưới đây
(đề xuất của thiết kế này — người triển khai + hội đồng phiên giao vòng xác nhận,
ghi quyết định cuối vào doc vòng):

1. **Cơ chế chung:** tay→DOM dùng **chế độ con trỏ-tay** (tay ảo đóng vai con trỏ,
   di chuột ảo tới nút DOM rồi chụm để "bấm") hay **cử chỉ riêng từng nút** (vd.
   chụm-giữ trên vật = bật/tắt vật đó)? Đề xuất: **cử chỉ riêng từng vật** cho 2
   nút của WF-11 (châm lửa, bấm giờ) — vì chỉ có 2 nút, làm chế độ con trỏ chung
   là hệ thống mới lớn, vượt phạm vi 1 vòng WF-11. Chế độ con trỏ chung (nếu cần)
   là thiết kế riêng sau WF-11, không làm ở đây.
2. **Cử chỉ châm lửa (N-5b):** đề xuất **chụm-giữ 500 ms trên đèn cồn** (tay đang
   cầm đèn thì không châm được — phải buông đèn ra, tay không, rồi chụm-giữ trên
   đèn). 500 ms đủ dài để tránh châm nhầm khi cầm đèn đi qua; đủ ngắn để không
   mỏi. Có toast xác nhận "Đã châm lửa" + lửa hiện. Tắt lửa: chụm-giữ 500 ms lần
   nữa trên đèn đang cháy. **An toàn:** châm lửa chỉ có hiệu lực khi đèn đang ở
   trên bàn (visible, không trên kệ); nếu đèn đang ở gần cốc/bình không có lưới
   bảo vệ thì detector `HEATER_NO_PROTECTION` vẫn trigger như cũ (không tắt
   detector để "tiện" châm lửa).
3. **Cử chỉ bấm đồng hồ:** đề xuất **chụm nhanh (tap) trên đồng hồ** = Bắt đầu/Dừng
   (đổi trạng thái `isTimerRunning`); **chụm-giữ 500 ms** = Đặt lại
   (`recordedTimeS = 0`, dừng chạy). Phân biệt tap/giữ bằng cùng máy trạng thái
   `PinchStateMachine` đã có — không xây máy mới.
4. **Phản hồi khi bấm trượt:** chụm-giữ trên đèn nhưng tay không đủ gần (ngoài
   `bestD`) → không làm gì, không toast (giữ im lặng như các trường hợp chặn khác
   — tránh spam); chụm-giữ trên đèn đang ở trên kệ → hint 1 lần "Lấy đèn xuống
   bàn trước" (vì V46 đã cho tay lấy đồ trên kệ, trường hợp này có thể xảy ra).

**File/hàm chạm tới (ước lượng):**

| File | Thay đổi | Ước lượng |
|---|---|---|
| `src/hand-tracking/handSession.ts` (nhánh `'tap'` + máy chụm-giữ) | Thêm 2 action tay mới: châm/tắt lửa (N-5b) + bấm/đặt lại đồng hồ, theo §0; ghi effect qua kênh hiện có (không thêm loại effect mới nếu `notify`/cập nhật state đã đủ) | ~80–120 dòng |
| `src/App.tsx` (handler châm lửa `:4227` + handler đồng hồ) | Tách handler hiện tại (nút DOM) thành hàm thuần có thể gọi từ cả nút DOM lẫn action tay (dual-write giống tiền lệ migrate OLP V14 (1g): 1 nguồn sự thật, 2 đường gọi) | ~30–50 dòng |
| `src/three-runtime/LabViewport3D.tsx` (panel đèn/đồng hồ) | Chỉ cập nhật hiển thị trạng thái nếu cần (đèn cháy thì nút hiện "Tắt lửa" dù châm bằng tay hay nút — trạng thái đã reconcile là nguồn sự thật duy nhất) | ~10–20 dòng |
| `src/i18n/vi.ts`, `src/i18n/en.ts` | Key toast/hint mới: đã châm lửa bằng tay, đã tắt lửa, đồng hồ bắt đầu/dừng/đặt lại, hint lấy đèn xuống bàn; vi + en đồng bộ | ~10–15 dòng |
| `scripts/verify-wf11-tron-ven-tay.ts` | **Mới** — xem §5.5 | ~280–320 dòng, ~28–32 assert |
| `scripts/verify-vong31-hand-gauze-drop.ts`, `scripts/verify-wf09-wf15-guards.ts` | Chạy lại (hồi quy), không sửa trừ khi guard s2/s3 mới đổi fixture (đã sửa ở WF11-1) | 0 dòng (mặc định) |

### 5.4 Thay đổi logic cụ thể

1. **N-5b — châm/tắt lửa bằng tay (theo §0 mục 2):** action tay chụm-giữ 500 ms
   trên ALC-0001 → gọi chung handler châm lửa với nút DOM (dual-write: cùng 1 hàm
   set `isFlameLit`, cùng toast, cùng âm thanh `burner-ignite` nếu có). Điều kiện:
   đèn trên bàn (visible, slot không phải `'shelf'`); tay không đang cầm vật khác
   (tránh châm nhầm khi đang cầm cốc đi qua đèn — kiểm `held == null`). Sau khi
   châm, guard s2 mới (WF11-1) phải pass khi stack đủ — assert trong test.
2. **Bấm đồng hồ bằng tay (theo §0 mục 3):** tap trên STW-0001 → toggle
   `isTimerRunning`; chụm-giữ 500 ms → reset `recordedTimeS = 0` + dừng. Đồng hồ
   chỉ bấm được khi đang trên bàn (không trên kệ). Sau khi bấm Bắt đầu lúc châm
   lửa, đun đủ thời gian thì guard s3 mới pass — assert end-to-end trong test
   (đây là lần đầu WF-11 s3 được assert bằng đường tay hoàn toàn).
3. **Detector `HEATER_NO_PROTECTION` trên đường tay (D-22, assert không thêm
   code nếu đã đúng):** fixture tay thả BKR lệch lưới (XZ ≥ 5 cm) cạnh đèn đang
   cháy → detector trigger 1 lần/mount (đã có từ V13 (2c), đọc trạng thái đã
   reconcile — không sửa luật). Nếu fixture thấy detector không trigger trên
   đường tay (vd. do thứ tự reconcile/drop khác đường chuột), ghi rõ vào doc và
   sửa trong vòng này (phạm vi cho phép: chỉ sửa điểm nối detector, không sửa
   luật trigger).
4. **Không đổi:** luật châm lửa bằng nút DOM (đường cũ giữ nguyên, song song với
   đường tay); nhịp vòng đun; guard s1 (WF11-1 không sửa s1, WF11-2 không sửa s1);
   cử chỉ kệ #19 (không làm trong vòng này).

### 5.5 Tiêu chí nghiệm thu WF11-3

- [ ] Script mới `verify-wf11-tron-ven-tay.ts` **28–32 assert, 0 FAIL**, gồm:
  chụm-giữ 500 ms trên đèn (tay không, đèn trên bàn) → `isFlameLit = true` +
  guard s2 mới pass (stack đủ); chụm-giữ lần nữa → tắt lửa, s2 fail `s2c`;
  chụm-giữ khi đang cầm cốc → không châm (không đổi trạng thái); chụm-giữ trên
  đèn trên kệ → không châm + hint 1 lần; tap đồng hồ → `isTimerRunning` toggle;
  giữ 500 ms → `recordedTimeS = 0`; **end-to-end bằng tay**: s1 (tay đặt cốc lên
  lưới + cắm nhiệt kế) → s2 (châm lửa bằng tay) → bấm giờ bằng tay → đun đủ
  ngưỡng WF11-1 → s3 pass `s3e`; thả lệch cạnh đèn cháy → detector
  `HEATER_NO_PROTECTION` trigger đúng 1 lần.
- [ ] Đường nút DOM cũ hồi quy: bấm nút châm lửa / nút đồng hồ vẫn làm việc như cũ
  (assert trong cùng script hoặc script cũ chạy lại).
- [ ] tsc 0, build 0, chunk < 1.048.576 B (báo động > 1.030.000 B), battery toàn bộ
  script exit 0, i18n 0 fail.
- [ ] Doc vòng mới `INTL_VONGWF11_3_TRON_VEN_TAY.md` ghi: quyết định §0 cuối cùng
  (cơ chế tay→DOM đã chọn + 4 điểm), bảng end-to-end, và **D-21 vẫn "Chưa đo"**
  (chưa xong — còn kệ #19) nhưng nay **"đo được phần không-kệ"** (ghi rõ vào ma
  trận: WF-11 s1–s3 làm được bằng tay khi đồ đã ở trên bàn).
- [ ] **Không tuyên bố:** D-21 xong (còn #19); N-5b "an toàn tuyệt đối" (chỉ khóa
  được điều kiện code; an toàn lửa trong lớp thật thuộc về giáo viên + N-2).

---

## 6. Thứ tự 3 vòng và phụ thuộc

```
V45 (toast xoay) → V46 (tay T1) → V42 → V48 (zoom) → V49 (xoay khung nhìn)
        → WF11-1 (số nhiệt + khóa pass-giả) → WF11-2 (tay lên lưới) → WF11-3 (trọn vẹn tay)
```

| Vòng | Làm trước vì | Phụ thuộc vào | Không phụ thuộc vào |
|---|---|---|---|
| **WF11-1** | Khóa số mà WF11-2/WF11-3 assert theo; không cần tay, làm được ngay sau V49 | Không có (chỉ cần code hiện tại) | V46, V48, V49 (không chạm tay) |
| **WF11-2** | Cần clamp + kệ + cam-khi-chụm của V46; cần guard s1 ổn định (WF11-1 không sửa s1 nên thực ra không bị chặn bởi WF11-1 — nhưng xếp sau để số nhiệt trong hint/toast đã thống nhất) | **V46** (bắt buộc); WF11-1 (mềm — chỉ để nhất quán câu chữ) | V42, V48, V49 |
| **WF11-3** | Cần WF11-2 (đường thả tay) + guard s2/s3 mới (WF11-1) + quyết định tay→DOM (§0) | **WF11-1, WF11-2, quyết định tay→DOM** | V42, V48, V49, cử chỉ kệ #19 (D-21 trọn vẹn vẫn chờ #19 sau vòng này) |

**Vì sao không gộp:**

- **WF11-1 tách riêng:** là vòng logic/guard thuần, không chạm tay. Gộp vào WF11-2
  sẽ trộn 2 loại rủi ro (số nhiệt sai + cảm giác tay sai) vào 1 battery, khi fail
  không biết lỗi ở đâu. Hơn nữa WF11-1 làm được ngay cả khi V46 bị hoãn — gộp sẽ
  làm nó bị hoãn theo.
- **WF11-2 tách khỏi WF11-3:** WF11-2 chỉ cần V46; WF11-3 cần thêm quyết định
  tay→DOM chưa có. Gộp sẽ làm WF11-2 (đã đủ điều kiện) phải chờ quyết định chưa có
  của WF11-3. Ngoài ra WF11-3 thêm action tay mới (châm lửa — liên quan an toàn
  lửa), cần kiểm định riêng, không nên chung script với WF11-2.
- **Không gộp WF11-2 vào V46:** V46 là vòng tay chung (clamp/kệ/cam) cho mọi
  workflow; WF11-2 là vòng riêng của WF-11 (hint trượt lưới, `place` vs `release`
  lên lưới, nhiệt kế). Gộp sẽ làm V46 phình to (V46 đã ước +1–3 KB, đã gồm 4 mục
  A.1–A.4) và làm mất ranh giới "tay chung vs workflow riêng" mà Phiên 14 đã chốt.

---

## 7. Liên hệ với Vòng 46 (tay T1) — phần nào thuộc V46, phần nào thuộc WF-11

WF-11 cần tay đặt bình lên lưới. Ranh giới chia việc (theo Phiên 14 §2.3):

| Việc | Thuộc V46 (làm trước) | Thuộc 3 vòng WF-11 này |
|---|---|---|
| Tay tới được khắp bàn (clamp X ±1,20 m, Z ±0,4875 m) | ✅ V46 §2.3 A.1 | — (chỉ dùng) |
| Tay lên kệ (Z = −0,450 m, Y = 0,138 m) + lấy/đặt vật trên kệ, reconcile kệ 2 chiều | ✅ V46 §2.3 A.1–A.2 | — (chỉ dùng; WF11-2 test trên nền đó) |
| Cam ngay khi chụm + phân biệt chụm-trượt vs đã cầm | ✅ V46 §2.3 A.3 | — (chỉ dùng; WF11-2 assert hint trượt **lưới** khác hint chụm-trượt) |
| Phản hồi mép khung / ra khỏi khung | ✅ V46 §2.3 A.4 | — |
| Xem lại `DepthTrust`/`freezeZ` cho vùng kệ | ✅ V46 §2.3 A.5 | — |
| "Khu vực điều khiển" (tay→nút DOM) | ❌ V46 không làm (chờ định nghĩa, Phiên 14 §7.1) | ⚠️ **WF11-3 §0 quyết phiên bản thu hẹp** (chỉ 2 cử chỉ cho WF-11), không làm chế độ con trỏ chung |
| Hint trượt lưới khi buông cốc lệch tâm | — | ✅ **WF11-2 §4.4 mục 1** |
| `place` vs `release` lên lưới, buông cao/thấp, `bestD` 20 cm | — | ✅ **WF11-2 §4.4 mục 2** (fixture + ghi giới hạn) |
| Cắm nhiệt kế bằng tay vào cốc trên lưới | — | ✅ **WF11-2 §4.4 mục 3** (assert; sửa cơ chế gắn vật con thì xếp vòng sau) |
| Châm lửa bằng tay (N-5b) | — (V46 không chạm) | ✅ **WF11-3 §5.4 mục 1** |
| Bấm đồng hồ bằng tay | — | ✅ **WF11-3 §5.4 mục 2** |
| Detector `HEATER_NO_PROTECTION` trên đường tay | — | ✅ **WF11-3 §5.4 mục 3** (assert; sửa điểm nối nếu cần) |
| Số nhiệt thống nhất (350/250/1.395 W) | — | ✅ **WF11-1** |
| Guard s2/s3 kiểm lại stack + ngưỡng thời gian suy lại | — | ✅ **WF11-1 §3.3** |

**Quy tắc khi test WF11-2/WF11-3 phát hiện lỗi thuộc V46:** báo parent, không sửa
chui. V46 đã chốt kiểm chứng thì cơ chế của nó là "đúng" cho tới khi có bằng chứng
ngược — bằng chứng đó được ghi vào doc vòng WF-11 và xếp vòng sửa V46-follow-up,
không vá trong vòng WF-11.

---

## 8. Rủi ro và việc KHÔNG làm trong 3 vòng này

### 8.1 Rủi ro

| # | Rủi ro | Mức | Giảm thiểu |
|---|---|---|---|
| R1 | Audit preset 'boiling' phát hiện pass-giả sâu hơn tưởng (vd. preset set cả đồng hồ + T, hoặc vòng đun không đòi stack) → WF11-1 phình to | Trung bình | Audit (a)–(d) là việc đầu tiên của WF11-1; nếu phát hiện vượt phạm vi (vd. phải viết lại vòng đun) thì dừng, báo parent, tách vòng sửa vòng đun riêng |
| R2 | Phương án A/B về số nhiệt cần quyết định ngoài vòng (INT-11/giáo viên) → WF11-1 kẹt ở §3.4 | Thấp–trung bình | Mặc định phương án B (khuyến nghị) nếu không có yêu cầu bằng văn bản trước khi vòng bắt đầu; ghi rõ điều kiện chọn A trong doc |
| R3 | V46 đổi phạm vi/hoãn → WF11-2 hoãn theo | Trung bình | WF11-1 làm được độc lập, không bị chặn; WF11-2 hoãn thì báo parent, không triển khai trên clamp cũ |
| R4 | Quyết định tay→DOM (§0 WF11-3) chưa có tới lượt WF11-3 → WF11-3 hoãn | Trung bình | Quyết định này cần parent/user trước khi giao WF11-3 (ghi vào §7 phiên giao vòng); không tự bịa trong lúc triển khai |
| R5 | Ngưỡng snap 5 cm quá chặt cho tay thật (tay run, cỡ tay lớp 6 nhỏ) → D-18 fail sau merge dù fixture pass | Trung bình | WF11-2 không đổi ngưỡng; ghi rõ D-18 là phép đo quyết định — nếu D-18 fail thì vòng follow-up mới xem lại ngưỡng (cần hội đồng, vì ngưỡng đã khóa V14/V31) |
| R6 | Chunk vượt ngưỡng báo động 1.030.000 B do cộng dồn V45–V49 | Thấp–trung bình | Đo chunk sau build đầu mỗi vòng; tổng 3 vòng WF-11 ≤ +3 KB; nếu vượt thì dừng, báo parent (không bỏ test khóa) |
| R7 | Châm lửa bằng tay bị châm nhầm (tay cầm cốc đi qua đèn) | Thấp (đã có điều kiện tay không + giữ 500 ms) | Điều kiện `held == null` + giữ 500 ms + test khóa "đang cầm cốc → không châm"; an toàn lửa lớp thật vẫn thuộc giáo viên + N-2 |

### 8.2 Việc KHÔNG làm trong 3 vòng này

- **Không thống nhất mô hình nhiệt ETF (#29) với WF-11** — thuộc mô hình nhiệt #20,
  sau WF-11 (Phiên 14 §4 mục 12). WF11-1 chỉ thống nhất bên trong WF-11 và ghi rõ
  ETF là mô hình khác.
- **Không làm cử chỉ kệ #19** (lấy đồ từ kệ bằng tay — sau N-5b trong hàng đợi).
  Hệ quả: D-21 vẫn chưa xong sau 3 vòng này; bước mở bài WF-11 vẫn cần chuột.
- **Không làm chế độ con trỏ-tay→DOM chung** — WF11-3 chỉ làm 2 cử chỉ riêng cho
  WF-11 (§0). "Khu vực điều khiển" đầy đủ vẫn chờ định nghĩa (Phiên 14 §7.1).
- **Không đổi ngưỡng snap 0,05 m / y = 0,093 m / `bestD` 0,2 m / nhịp đun 450 ms.**
- **Không sửa rubric C-20, WF-04 b.1, WF-01 b.1, KT-04+KT-05, nhóm guard WF-15,
  tài liệu giáo viên (S-9/S-10), mô hình nhiệt #20.**
- **Không đo tay thật / không tuyên bố D-18–D-22 "đã đo".** Các vòng này chỉ làm cho
  các mục đó **đo được**; đo thuộc về buổi đo sau merge (nhóm M1–M6, D-23–D-28).
- **Không sửa doc/ma trận của vòng khác** (trừ cập nhật đúng 2 chỗ: BANG #11/#12
  ở WF11-1 và dòng WF-11 trong `MA_TRAN_WF_TAY.md` ở WF11-3 — ghi "làm được bằng
  tay khi đồ đã ở trên bàn", kèm ngày + số vòng; không sửa bảng "chưa đo" 46 mục
  — bảng đó chỉ đổi khi đo thật).
- **Không merge/deploy, không git/push.** Cả 3 vòng làm local trong bản sao run,
  như mọi vòng trước.

---

## 9. Bàn giao cho Hội đồng phiên giao vòng

Khi giao 3 vòng này cho triển khai, hội đồng phiên sau cần:

1. Gán số V chính thức cho WF11-1/2/3 (xem §0) và ghi vào GOAL.md theo quy tắc
   "không viết Vòng 1–N trơn khi còn vòng chưa triển khai xen giữa".
2. Xác nhận phương án số nhiệt mặc định là **B** (giữ tốc độ đun, sửa nhãn) trừ khi
   có yêu cầu bằng văn bản chọn A trước khi giao WF11-1.
3. Xác nhận V46 đã chốt kiểm chứng trước khi giao WF11-2 (nếu V46 chưa xong thì
   WF11-2 hoãn, WF11-1 vẫn giao được).
4. Quyết 4 điểm §0 của WF11-3 (tay→DOM thu hẹp) trước khi giao WF11-3 — hoặc ghi
   rõ "WF11-3 hoãn chờ quyết định này".
5. Ghi vào biên bản: D-21 vẫn mở sau 3 vòng này (chờ cử chỉ kệ #19); D-18/D-19/D-20
   đo cùng buổi M1–M3 sau merge.

---

*— Hết thiết kế. File này chỉ là thiết kế; mọi con số dòng code và ngưỡng trong này
phải được người triển khai grep/đọc lại trước khi sửa (xem §0).*
