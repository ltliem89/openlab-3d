# BÁO CÁO ĐÁNH GIÁ CHUYÊN MÔN — HỘI ĐỒNG AI OPENLAB 3D, PHIÊN 11

**Ngày đánh giá:** 2026-11-28 (sau Vòng 40)
**Người lập:** AI Chuyên môn (theo điều lệ `docs/implementation/HOI_DONG_AI_OPENLAB.md` §1.2)
**Ngôn ngữ:** tiếng Việt

## 0. Trạng thái hệ thống lúc đánh giá + phương pháp

- Bản sao chạy thử `~/workspace/openlab-3d-v250-run` = v2.5.0 + Vòng 1–40 + Iron Man GĐ1–GĐ5, local only, chưa đẩy GitHub.
- Vòng 40 (N-2: đồng ý camera theo phiên + checkbox phụ huynh) **ĐÃ XONG**, parent kiểm chứng độc lập: script V40 **78 PASSED / 0 FAILED / 0 SKIPPED**, tsc 0, build 0, chunk chính **1.002.088 B**, battery **76/76 script exit 0, 0 FAIL**, i18n **260/0/1**.
- **Phương pháp:** đọc trực tiếp code + doc thật tại bản sao chạy thử, không sao chép số dòng từ bản tóm tắt hay biên bản cũ mà chưa đối chiếu. Đã đọc toàn văn biên bản Phiên 10 `05-dieu-hanh-quyet-dinh.md` (§1.3.4 đặc tả V42 đã vá, §2 #8/#15 backlog, §3 phạm vi V40), báo cáo Chuyên môn Phiên 10, doc V40 `INTL_VONG40_N2.md`, tài liệu giáo viên `HUONG_DAN_GIAO_VIEN_TAY.md`, ma trận `MA_TRAN_WF_TAY.md`. Mọi số vật lý/hóa học dưới đây đều tính lại tay (bằng `python3`, xem số liệu ở từng mục); mọi số liệu không tính được đều ghi rõ "giả định — cần xác nhận". Không sửa code/doc/script; không git/push/merge; không chạm `public/hand-tracking/`, scorm zip, `WF0708_NEW_BLOCK.ts.txt`.
- **Kết luận chung:** V40 triển khai đúng phạm vi đã chốt và tài liệu giáo viên sau V40 trung thực ở mọi điểm đã kiểm. Không phát hiện nghiêm trọng **mới**. S-17 vẫn MỞ (kế thừa, mức nghiêm trọng tiềm ẩn) với 1 đính chính số học quan trọng cho vòng rubric C-20 (xem CM-11-N-1). Đặc tả V42 đã vá về hóa học là đủ và 7 test khóa tính lại đều đúng — nhưng biên bản Phiên 10 trích **sai địa chỉ union** cần đính chính trước khi giao V42 (xem CM-11-S-1). **V41 CHƯA đủ điều kiện giao** — vẫn không có file thiết kế, và phiên này xác nhận thêm 1 lý do độc lập khiến mạch WF-05 fail backbone (xem CM-11-S-3). Điểm quyết định của phiên: **không giao V41; nếu tới lượt chưa có thiết kế thì A3 (V43) lên trước** theo phương án dự phòng Phiên 10 §4.

**Bảng tổng hợp phát hiện Phiên 11 (Chuyên môn): 1 nghiêm trọng (kế thừa S-17) / 4 nên sửa / 9 ghi chú.**

| Mức | Mã | Tóm tắt |
|---|---|---|
| Nghiêm trọng | CM-11-N-1 | S-17 vẫn MỞ (kế thừa CM-10-N-1) + đính chính: phương án (b) một mình còn chênh **11,67** điểm (16,67 vs 28,33), không phải 16,67; phương án (a) cần quy định chia lại trọng số |
| Nên sửa | CM-11-S-1 | Biên bản Phiên 10 trích sai địa chỉ union solver (":41" — :41 là `phClassificationVi`; union `sampleKind` là **:37**) — đính chính trước khi giao V42 |
| Nên sửa | CM-11-S-2 | Solver vẫn phân loại sai (kế thừa CM-10-S-1) — tính lại tay đủ 7 test khóa, đều đúng số; lỗi vẫn đang ngủ (0 consumer) |
| Nên sửa | CM-11-S-3 | V41 CHƯA đủ điều kiện giao: không có file thiết kế (kế thừa CM-10-S-3) + chi tiết mới: `existsBackbonePath` fail ngay ở cổng vào vì thiếu RHE/RES |
| Nên sửa | CM-11-S-4 | WF-15 b.3 "~ 11" vẫn lệch 0,5 so với preset 11,50 (kế thừa CM-09-S-3 / CM-10-S-2) |
| Ghi chú | CM-11-G-1…G-9 | Xem §5–§6 |

**Điều kiện dừng (§3 điều lệ): CHƯA đủ "HOÀN THIỆN (local)"** — S-17 vẫn mở; V41/V42 và các mục backlog sau vẫn còn.

---

## 1. NGHIÊM TRỌNG

### CM-11-N-1 — S-17 vẫn MỞ: bước chưa thử = 0 điểm bất chấp sàn 50%; trường `passed` ghi mà không dùng trong tính điểm; học sinh làm theo hướng dẫn bị phạt nặng hơn học sinh thử rồi fail (kế thừa CM-10-N-1, xác nhận lại độc lập + 2 đính chính số học)

- **Vị trí:** `src/packaging/autoGrader.ts:175–177` (bước chưa thử → 0 điểm), sàn 50% ở `:179–185`; trường `passed` ở `:69` (khai báo), `:137` (khởi tạo `false`), `:157` (gán `true` khi PASS); header comment ghi rõ quy tắc ở `:17–20`; rubric đã duyệt `AUTO_GRADER_RUBRIC.status: 'approved'`, `:52–62`. V40 không chạm file này (bảng file doc V40 không có `autoGrader.ts`) nên cơ chế y nguyên Phiên 10.
- **Bằng chứng code thật (đọc lại trong phiên này, khớp đúng số dòng Phiên 10):**
  ```ts
  // :175–177
  if (!row.attempted) {
    row.score = 0;
    continue;
  }
  // :179–185 — sàn chỉ áp khi đã thử:
  const floor = AUTO_GRADER_RUBRIC.stepFloorFraction * row.weight;
  row.score = Math.max(floor, row.weight - AUTO_GRADER_RUBRIC.failReasonDeduction * row.failReasons.length);
  ```
  Grep `passed` trong toàn file chỉ trúng đúng 3 dòng `:69/:137/:157` — không có dòng nào đọc `row.passed` để tính điểm. `attempted` được định nghĩa bằng "có log PASS/FAIL" (`:155`), không phải "đã cố gắng".
- **Tính lại tay chi tiết CM-10-N-1 (khớp, với 1 đính chính về khoảng chênh):** WF-04 có 3 bước, trọng số bước w = 100/3 = **33,33**; sàn 50% = **16,67**; 1 lý do FAIL trừ 5 điểm.
  - Học sinh A làm **đúng theo hướng dẫn trong app** ("Bỏ qua bước này — sang bước 2", `ExperimentWorkflows.ts:389`) và theo tài liệu giáo viên §2.3: không bao giờ kích hoạt guard b.1 → không có log nào cho b.1 → `attempted = false` → b.1 = **0 điểm, mất trọn 33,33**.
  - Học sinh B tò mò bấm kiểm tra b.1 một lần: guard fail trung thực (`guard.wf04.s1a`, `:397`) → 1 log FAIL → `attempted = true`, 1 lý do FAIL → max(16,67; 33,33 − 5) = **28,33 điểm, chỉ mất 5**.
  - Chênh lệch A–B = **28,33 điểm** cho cùng một kết cục sư phạm (b.1 không làm được). Khớp Phiên 10.
  - **Đính chính 1 — phương án (b) một mình còn chênh bao nhiêu:** phương án (b) (tính bước chưa thử như đã thử, hưởng sàn 50%) cho A = 16,67, B = 28,33. Hai giá trị là **16,67 vs 28,33**; **khoảng chênh còn lại là 28,33 − 16,67 = 11,67 điểm** — không phải 16,67. Cách viết "còn chênh 16,67 vs 28,33" trong biên bản Phiên 10 §2 #15 và MEMORY.md liệt kê hai giá trị, không phải khoảng chênh; vòng C-20 phải ghi khoảng chênh đúng là **11,67** thì mới đánh giá đúng mức độ oan còn lại của (b).
  - **Đính chính 2 — phương án (a) cần quy định chia lại trọng số:** chỉ phương án (a) (loại bước không bao giờ pass được khỏi mẫu số) mới xóa hẳn hình phạt oan — **với điều kiện** phải quy định rõ cách chia lại: WF-04 còn 2 bước tính điểm thì trọng số mỗi bước thành 100/2 = 50, A và B bằng điểm nhau (với cùng b.2/b.3). Nếu chỉ "bỏ bước khỏi tử số" mà không chia lại mẫu số thì trần điểm WF-04 chỉ còn 66,67 — học sinh làm đúng hết b.2/b.3 vẫn không bao giờ đạt 100, tức là tạo ra một hình phạt oan mới ở dạng khác. Vòng C-20 phải khóa cả hai vế: (i) loại khỏi mẫu số, (ii) chia lại trọng số trên số bước còn lại.
  - Phương án (c) một mình (đánh dấu "không tính điểm" hiển thị rõ) chỉ là hiển thị, không sửa số học — A vẫn 0, B vẫn 28,33. Kết hợp (a)+(c) như parent đã nghiêng thì (a) sửa số, (c) giải thích số cho học sinh/giáo viên thấy.
- **Kiểm lại trong phiên này — phạm vi ảnh hưởng thật (rà lại cả 3 pilot):** pilot hiện tại vẫn đúng 3 workflow (`src/components/panels/guidePilotConfig.ts:24–33` — WF-08, WF-01, WF-12, không đổi sau V40). Đã đọc lại guard của cả 3 pilot:
  - WF-01 b.1–b.4 (`ExperimentWorkflows.ts:133–216`): mọi bước đều có đường `isPassed: true` tới được bằng thao tác (b.2/b.3/b.4 đọc khối lượng/tare đúng; b.1 thậm chí quá dễ pass — xem CM-11-G-4). Không có bước không-bao-giờ-pass.
  - WF-08 b.1–b.3 (`:785–868`): b.1 presence LEV-0001; b.2 trạng thái không tải + |θ| ≤ 1°; b.3 cân bằng mô-men (dung sai 5%). Mọi bước đều có đường pass bằng thao tác.
  - WF-12 b.1–b.3 (`:1211–1337`): b.1 backbone kín + ampe kế nối tiếp + PSU bật; b.2 vôn kế song song qua RES + số đọc khớp ±0,1 V; b.3 đã vặn biến trở + I đo khớp I tính. Mọi bước đều có đường `isPassed: true` tới được bằng nối dây/bật nguồn thật.
  - **Kết luận: WF-04 b.1 (`WF04-STEP-01`, guard `:394–399`, comment "không bao giờ pass trong app hiện tại") vẫn là bước duy nhất trong toàn bộ 15 workflow không bao giờ pass được bằng bất kỳ thao tác nào (chuột hay tay).** Bằng chứng phụ: grep "không bao giờ pass" trong toàn `src/` chỉ trúng WF-04 (`ExperimentWorkflows.ts:387/:394`, và `:415` nói về s3 cũ đã sửa ở V34); catalog map sau V40 ghi đúng "1 bước: WF-04 bước 1" (`WORKFLOW_CATALOG_MAP.md:59`). WF-04 không phải pilot nên lỗi **vẫn đang ngủ** — nhưng cơ chế mất 1/3 điểm đã nằm sẵn trong code và kích hoạt ngay ngày WF-04 vào pilot.
- **Ràng buộc cho vòng rubric C-20 (giữ nguyên + tinh chỉnh theo 2 đính chính trên):** vòng C-20 phải kèm **quyết định sửa đổi rubric đã duyệt** (1 trong 3 phương án Phiên 07) — parent nghiêng phương án (a)+(c) kết hợp, **quyết cuối cần user xác nhận** trước vòng C-20, vì rubric đã được user duyệt ở Vòng 24 và quy tắc "bước chưa làm = 0 điểm" nằm trong header comment chính file (`:17–20`). Hội đồng **KHÔNG quyết rubric ở phiên này**. Vòng C-20 phải có thêm (i) test khóa "bỏ qua b.1 → không mất trọn 33,33" và "bỏ qua = thử rồi fail" nếu chọn (a), kèm khóa "trần điểm WF-04 vẫn là 100 sau khi chia lại trọng số"; (ii) áp dụng cho mọi bước fail-trung-thực trong mọi workflow pilot tương lai (CM-07-S-4). Tài liệu giáo viên §2.3 đã trình bày trung thực điểm này ("điểm bước 1 tính thế nào thì chờ xác nhận — giáo viên đừng hứa trước"), nên không có giáo viên/học sinh nào đang bị hứa sai hôm nay.

---

## 2. NÊN SỬA

### CM-11-S-1 — Biên bản Phiên 10 trích SAI địa chỉ union solver trong đặc tả V42 (":41" — :41 là `phClassificationVi`, union `sampleKind` là :37) — đính chính trước khi giao V42 (mới)

- **Vị trí:** `src/scientific-solvers/ChemicalSolutionSolver.ts:37` (union `sampleKind`) và `:41` (union `phClassificationVi`); biên bản Phiên 10 §1.3.4 (a) và §2 #8 mới.
- **Bằng chứng code thật (đọc lại trong phiên này):**
  ```ts
  // :37 — union sampleKind (THIẾU 'vinegar'):
  sampleKind: 'water' | 'hcl' | 'naoh' | 'ch3cooh' | 'lemon' | 'soap' | 'limewater' | 'custom';
  // :41 — union phClassificationVi (KHÔNG phải sampleKind):
  phClassificationVi: 'acid_strong' | 'acid_weak' | 'neutral' | 'base_weak' | 'base_strong';
  ```
- **Hành vi hiện tại:** biên bản Phiên 10 §1.3.4 (a) viết "union `sampleKind` của solver (`:41`)" và §2 #8 mới viết "Thêm `'vinegar'` vào union solver (`:41`)" — **cả hai đều sai địa chỉ**. Lời cảnh báo trong nhiệm vụ giao phiên này là đúng: :41 là union `phClassificationVi`, không phải union `sampleKind`. Đây không phải lỗi code (code solver không đổi sau V40) mà là lỗi trích dẫn trong hồ sơ quyết định — nhưng là lỗi có hậu quả thật: người triển khai V42 làm theo đúng chữ ":41" sẽ thêm `'vinegar'` vào union phân loại (kiểu của *kết quả*), vừa là lỗi kiểu vô nghĩa vừa bỏ sót chỗ cần sửa thật (:37). Ngoài ra `sampleKind` lúc trả về còn bị ép `as any` (`:300`), nên TypeScript hôm nay không bắt được nhánh `'vinegar'` chạy ngoài union — càng cần sửa đúng địa chỉ.
- **Hành vi đúng:** đặc tả V42 phải ghi "thêm `'vinegar'` vào union `sampleKind` ở `ChemicalSolutionSolver.ts:37`". **Không** thêm `'vinegar'` vào union ống TUB-0001 ở `src/domain/types.ts:405` (`'hcl' | 'water' | 'naoh' | 'ch3cooh'`) — đó là union các nút chọn mẫu trên UI (chỉ 3 nút ở `LabViewport3D.tsx:16077/:16090/:16103`), thêm vào đó sẽ ngụ ý có một nút chọn giấm không tồn tại. Nhánh `'vinegar'` chỉ sống trong solver (`:191`, xem CM-11-S-2) và trong test.
- **Đề xuất:** đính chính 2 chỗ trong biên bản Phiên 10 (§1.3.4 (a), §2 #8 mới) bằng ghi chú của phiên này trước khi giao V42; người triển khai V42 đối chiếu lại :37 bằng đọc code, không làm theo số dòng trong biên bản cũ. Không sửa code ở phiên này.

### CM-11-S-2 — Solver vẫn phân loại CH₃COOH 0,1 M là `acid_strong` (kế thừa CM-10-S-1) — tính lại tay đủ 7 test khóa, đều đúng số; lỗi vẫn đang ngủ (0 consumer)

- **Vị trí:** `src/scientific-solvers/ChemicalSolutionSolver.ts:217–235` (logic phân loại — xem đính chính địa chỉ ở CM-11-G-2: `let` ở :217, chuỗi if/else thật ở **:220–234**), `:275` (chuỗi `reasonVi` mang nhãn sai); kiểu trường `:37` (xem CM-11-S-1); nhánh tính pH `ch3cooh`/`vinegar` `:190–196`; kẹp nồng độ `:180/:185/:194`.
- **Hành vi hiện tại (đọc code thật, không đổi sau V40):** phân loại chỉ nhìn giá trị pH đã tính, hoàn toàn bỏ qua `sampleKind` và Ka — y như Phiên 10 mô tả. Tính lại tay trong phiên này (Ka CH₃COOH = 1,75×10⁻⁵, pKa = 4,76; giải đúng phương trình bậc hai x²/(C−x) = Ka):
  | Test khóa (đặc tả V42 đã vá) | Tính lại | Solver hôm nay gán | Đúng phải là |
  |---|---|---|---|
  | `ch3cooh` 0,1 M | [H⁺] ≈ 1,314×10⁻³ M → **pH ≈ 2,88** | `acid_strong` (2,88 < 3,5) | `acid_weak` |
  | `ch3cooh` 1 M | [H⁺] ≈ 4,175×10⁻³ M → **pH ≈ 2,38** | `acid_strong` | `acid_weak` |
  | `hcl` 10⁻⁴ M | phân li hoàn toàn → **pH = 4,00** | `acid_weak` (4,00 ≥ 3,5) | `acid_strong` |
  | `naoh` loãng pH 8 | [OH⁻] = 10⁻⁶ M → **pH = 8,00** | `base_weak` (8,00 ≤ 11,0) | `base_strong` |
  | `hcl` 0,1 M (hồi quy) | **pH = 1,00** | `acid_strong` (đúng do trùng ngưỡng) | `acid_strong` |
  | `naoh` 0,1 M (biên, mới) | [H⁺] = 10⁻¹⁴/0,1 = 10⁻¹³ → **pH = 13,00** | `base_strong` (đúng do trùng ngưỡng) | `base_strong` |
  | Nước cất pH 7,00 (biên, mới) | [H⁺] = 10⁻⁷ → **pH = 7,00** | `neutral` (6,8–7,2) | `neutral` |
  - Cả 7 số pH trong đặc tả đều đúng (sai số xấp xỉ √(Ka·C) so với nghiệm bậc hai đúng ≤ 0,003, không đáng kể ở 2 chữ số thập phân). Chuỗi `reasonVi` `:275` vẫn ghi `CH3COOH -> pH = 2.88 (acid_strong), giấy quỳ chuyển màu Đỏ` — số pH đúng, nhãn sai, màu quỳ đúng.
  - **Kiểm đường dựng từng test (đặc tả đã vá còn đủ):** nhánh `naoh` kẹp `cM = Math.max(1e-5, ...)` (`:185`) nên đường `concentrationM` chỉ xuống tới **pH 9,0** ([H⁺] = 10⁻¹⁴/10⁻⁵ = 10⁻⁹) — test NaOH pH 8 **bắt buộc** dựng qua `phSetting = 8` hoặc `hydrogenIonM = 1e-8`, hai đường override có thật ở `:173–176` (`hydrogenIonM` ưu tiên trước, `phSetting` sau). Test HCl 10⁻⁴ M dựng được qua `concentrationM` vì 10⁻⁴ > kẹp tối thiểu 10⁻⁵. Test `ch3cooh` 1 M dựng được qua `concentrationM` (kẹp chỉ chặn dưới, không chặn trên). Test nước cất dựng qua `sampleKind = 'water'` mặc định → nhánh `default` `:207–210` cho pH 7,00.
  - **Kiểm `'vinegar'`:** grep toàn `src/` chỉ trúng đúng 1 lần — `ChemicalSolutionSolver.ts:191` (`case 'vinegar'` chung nhánh `ch3cooh`, `:190–196`). Không có trong union nào (`:37` solver, `types.ts:405` TUB) và không mặt UI nào đặt `sampleKind = 'vinegar'` (3 nút ống ở `LabViewport3D.tsx:16077/:16090/:16103` chỉ đặt `ch3cooh`/`water`/`naoh`). Gán `vinegar` → `acid_weak` trong đặc tả là đúng hóa học (giấm là axit axetic loãng) — chỉ cần ghi rõ nhánh này hôm nay không tới được từ UI (xem CM-11-S-1).
  - **Kiểm giới hạn fallback `water`/`custom`:** đặc tả giữ fallback theo pH như hiện tại (trung tính khi 6,8–7,2) — chấp nhận được chỉ vì `custom` không có bản chất chất để tra; phải ghi rõ giới hạn đó trong doc V42 (vd. nước có `phSetting = 2` sẽ bị gán `acid_strong`). Lưu ý thêm: đường override `:173–176` chạy **trước** switch theo `sampleKind`, nên fallback sai nhãn còn xảy ra với mọi `sampleKind` khi test truyền `phSetting`/`hydrogenIonM` lạ — V42 ghi rõ ranh giới này trong doc (xem CM-11-G-1).
- **Ảnh hưởng thật hôm nay:** `phClassificationVi` vẫn có **0 nơi đọc** ngoài file solver (grep toàn `src/` không trúng consumer nào). Guard WF-15 b.1/b.3 chỉ kiểm số pH, không đọc phân loại. **Lỗi vẫn đang ngủ, mức nên sửa, không leo nghiêm trọng** — nhưng là "mìn" cho mọi mặt hiển thị tương lai (inspector, nhật ký, module PHM).
- **Đề xuất:** giữ vòng solver riêng V42 sau V41 như Phiên 10 đã quyết (không chen trước V41 — lỗi đang ngủ). Phạm vi V42 = sửa switch `:220–234` theo `sampleKind` (`hcl` → `acid_strong`; `ch3cooh`/`vinegar`/`lemon` → `acid_weak`; `naoh`/`limewater` → `base_strong`; `soap` → `base_weak`; `water`/`custom` → theo pH như hiện tại) + thêm `'vinegar'` vào union **:37** (xem CM-11-S-1) + 7 test khóa trên + chuyển tripwire "giấy quỳ" trong script V38 thành assert phủ định + lập bảng tổng giả định lab 34 mục + ghi nhãn "giả định — cần xác nhận" cho 4 preset pH cố định (xem CM-11-G-6). Không đổi công thức tính pH (đã đúng) và không đổi guard WF-15.

### CM-11-S-3 — V41 (WF-05 bước 2) CHƯA đủ điều kiện giao vòng: không có file thiết kế (kế thừa CM-10-S-3) + chi tiết mới về cổng vào của backbone (mới)

- **Vị trí:** backlog #8 (Phiên 10 §2); `docs/implementation/`; `ExperimentWorkflows.ts:508/:532/:552/:569/:575/:577–582`; `AssemblySystem.ts:1107–1108`, `:1195–1203`, `:1203–1236`, `:1384`.
- **Kiểm trong phiên này — tìm thật trong thư mục:** tìm file thiết kế WF-05 bước 2 trong `docs/implementation/` — **vẫn không có**. Chỉ có `INTL_VONG35_WF05_STEP1.md` (bước 1 — đã đọc phần đầu: doc này tự ghi "V35 không chấm đúng mạch — b.2/b.3/b.4 mới chỉ kiểm tra hiện diện + trạng thái khóa; chấm đúng cách mắc dây/thang đo/U/I là bước 2 (V41)") và các biên bản hội đồng nhắc tới V41. Điều kiện tiên quyết Phiên 08 §1.3.7 ("phải có bản thiết kế trước khi giao vòng") **chưa thỏa**. **Quyết định của phiên này (điểm quyết định): không giao V41; nếu tới lượt chưa có thiết kế thì A3 (V43) lên trước** theo phương án dự phòng Phiên 10 §4 (UD-10-G-3: A3 lên trước thì lớp học không ảnh hưởng gì).
- **Chi tiết MỚI — mạch WF-05 fail backbone ngay ở cổng vào, trước cả khi xét SOC:** `existsBackbonePath` (`AssemblySystem.ts:1203–1236`) mở đầu bằng `if (!psuPos || !psuNeg || !rheEdge || !resEdge) return false;` (`:1204`). Mạch WF-05 không có RHE/RES nên `rheEdge`/`resEdge` là `null` → hàm trả `false` ngay, **chưa bao giờ chạy tới BFS**. Đây là lý do fail thứ nhất, độc lập với lý do thứ hai đã biết (Phiên 10): `socketEdges` đã dựng (`:1195–1202`, cạnh từng bóng R > 0) nhưng mảng `steps` trong hàm (`:1212–1216`) chỉ gồm RHE, RES và đồng hồ nối tiếp — **không có `socketEdges`**, và cũng không có SWT (trạng thái đóng/mở của khóa chỉ được guard b.4 đọc riêng qua `sw.instanceState.isClosed`). Nói cách khác, mạch WF-05 đúng kiểu PSU→SWT→SOC→PSU fail backbone tới **hai lần độc lập** (cổng vào thiếu RHE/RES + SOC/SWT không phải cạnh traversable) — sửa một trong hai vẫn chưa đủ. Thiết kế V41 phải quyết cả hai: tổng quát hóa backbone (bỏ cổng bắt buộc RHE/RES? SOC thành cạnh có R? SWT thành cạnh có điều kiện đóng?) hoặc định nghĩa kiểm mạch kín riêng cho WF-05 (đồ thị dây thực tế qua SWT/AMP/SOC).
- **Các điểm để lại còn nguyên như Phiên 10 mô tả (đọc lại code thật, khớp trừ số dòng công thức — xem CM-11-G-2):**
  - (1) Công thức b.4 `:569` vẫn `'$K\\ \\text{dong} \\implies \\text{mach kin}$'` — "K đóng ⟹ mạch kín" là khẳng định sai (K đóng là điều kiện cần, không đủ: thiếu bóng/dây/hở mạch thì K đóng cũng không kín). Chiều ngược lại mới đúng: K mở ⟹ mạch hở (guard b.4 `:581` viết đúng chiều này: "Khóa K đang mở — mạch chưa kín"). Ngoài ra instruction b.4 `:567` ("Đóng khóa K, quan sát bóng đèn phát sáng…") mặc định bóng sẽ sáng khi đóng K — sai khi bóng chưa được nối dây hoặc chưa có trên bàn.
  - (2) Guard b.4 vẫn tìm `lamp` ở `:577` rồi không dùng trong bất kỳ điều kiện nào: chỉ cần `sw` tồn tại và `isClosed === true` (`:579–582`) là pass — mạch không có bóng vẫn pass (CM-07-S-2 còn nguyên). Reason pass `:582` ("Khóa K đã đóng — U/I chưa đo ở bước này") thì trung thực, đúng như V35 đã chốt wording.
  - (3) Backbone solver vẫn hardcode "PSU+→RHE→RES→PSU−" (`AssemblySystem.ts:1107–1108`, "Đường đi bắt buộc qua CẢ RHE lẫn RES"); `isCircuitClosed = backboneClosed && psuOn && !isShortCircuit` (`:1384`) nên với mạch WF-05 (không có RHE/RES) backbone không bao giờ kín. Guard WF-05 b.4 không đọc `isCircuitClosed` — đúng vì đọc nó sẽ fail vĩnh viễn — nhưng đó chính là lý do b.4 hôm nay chỉ là kiểm trạng thái khóa.
  - (4) Comment trong guard b.4 `:575` vẫn viết "U/I để bước 2 (V40)" — **còn đó, chưa sửa** (grep `(V40)` trong `ExperimentWorkflows.ts` chỉ trúng đúng dòng này). V40 nay là N-2, WF-05 bước 2 là V41. Sửa 1 từ "(V40)" → "(V41)" trong vòng V41, không sửa lẻ lúc này.
- **Đề xuất:** giữ điều kiện tiên quyết — không giao V41 khi chưa có thiết kế; thiết kế phải trả lời: hướng tổng quát hóa solver hay kiểm riêng cho WF-05 (kèm xử lý cả hai lý do fail backbone ở trên), SOC/SWT vào đồ thị ra sao, công thức b.4 viết lại thế nào, và guard b.4 kiểm bóng bằng cách nào (dùng `lamp` đã tìm ở `:577` hay kiểm qua solver). Lưu ý cho người viết thiết kế: doc V35 §0 mục 4 đã ghi "Terminal cho khóa K: để V40 (bước 2)" — nay bước 2 là V41, terminal cho khóa K vẫn nằm trong phạm vi thiết kế V41.

### CM-11-S-4 — WF-15 b.3: "Bazơ pH ~ 11" lệch 0,5 so với preset 11,50 (kế thừa CM-09-S-3 / CM-10-S-2, chưa sửa)

- **Vị trí:** `src/experiments/ExperimentWorkflows.ts:1641` (instructionVi b.3): `'Đối chiếu màu sắc của giấy pH với dải màu chuẩn: Đỏ cam (Axit pH 2,90), Xanh thẫm (Bazơ pH ~ 11), Vàng lục (Nước cất pH = 7).'` — không đổi sau V40 (V40 cố tình không chạm WF-15, đúng phạm vi).
- **Hành vi hiện tại:** cùng một dòng viết pH axit chính xác tới 2 chữ số (2,90) nhưng pH bazơ chỉ "~ 11", trong khi preset/guard/công thức đều là **11,50** (`:1643` công thức `pH_bazo = 11.5`, `:1658` preset `11.5`, dung sai ±0,05). Lệch 0,5 = **gấp 10 lần dung sai guard**; ngay trong cùng bước b.1 (`:1586`) đã viết chính xác "Kiềm NaOH (pH 11,50)". Dấu "~" làm câu này không dạy sai hẳn (11,50 ≈ 11 ở mức 1 chữ số) nên không gấp.
- **Đề xuất:** sửa "~ 11" → "~ 11,5" (1 dòng, không mở vòng riêng — gộp vào vòng nào chạm WF-15 tiếp theo, hoặc vòng doc sau; giữ phán xử Phiên 10). Cùng vòng đó sửa luôn hint b.3 viết "Axit CH₃COOH" cho nhất quán (UD-09-G-6 — hint hiện tại ở `:1655` dùng nhãn "Axit" chung, đối chiếu label ở `:1660`).

---

## 3. TÀI LIỆU GIÁO VIÊN SAU V40 — KIỂM LẠI (nhiệm vụ 4 — kết quả: ĐẠT, 1 điểm mềm)

Đã đối chiếu toàn bộ 4 sửa V40 trong `HUONG_DAN_GIAO_VIEN_TAY.md` với code thật (xem CM-11-G-7). Kết luận: **nội dung trung thực ở mọi điểm đã kiểm**; tài liệu dùng được làm **bản nháp chuẩn bị tiết** sau V40, vẫn phải kiểm lại bằng tay thật sau merge trước tiết đầu tiên dùng tay — đúng như chính header file đã ghi.

- **Tiêu đề `:3`:** nay ghi "Ngày: 2026-11-28 · Vòng cập nhật: V40 (Vòng 40, quyết định Hội đồng Phiên 10 §3)" — đúng (CM-10-S-4 đã đóng).
- **§2.3 (dòng :28):** đủ 2 câu mới theo Phiên 10 §3 mục C.2 ("Nói trước cả lớp trước khi bấm giờ — đừng chờ thấy từng em bấm Δt nhỏ mới nói"; câu trả lời chuẩn về điểm bước 1) + đính chính chữ theo CM-10-G-3 ("Cảnh báo Δt ≤ 0,90 s hiện không hiện ở card hướng dẫn — giáo viên nói miệng khi thấy học sinh bấm Δt nhỏ (cảnh báo chỉ nằm trong nhật ký sự kiện nếu mở ra xem)"). Đối chiếu code: cảnh báo s3f thật ở `ExperimentWorkflows.ts:480` (reason pass kèm cảnh báo Δt ≤ 0,90 s, độ không đảm bảo ≥ ~29%); nhật ký sự kiện thật sự hiện reason qua `reasonKey` cho cả event PASS (`LabEnvironmentSpecModal.tsx:119–137`, `renderLogSummary`) — câu đính chính nay chính xác. Câu trả lời chuẩn ("bước chưa làm được tính 0 điểm — tức 1/3 điểm bài này") đúng rubric hiện tại (33,33 điểm/bước, xem CM-11-N-1). Điểm mềm duy nhất: "nhà trường đang xem lại cách tính này" — xem CM-11-G-7.
- **§2.4 (dòng :30):** đủ nửa câu mới theo Phiên 10 §3 mục C.3 ("buông rồi chụm ở 0,29–0,30 s vẫn trượt vì vật đã rơi ngoài tầm 20 cm (khoảng cách app tính đã nén chiều cao một nửa, nên 0,44 m rơi thật chỉ còn ~0,22 m hiệu dụng — vẫn ngoài 20 cm)"). Tính lại: rơi tự do 0,300 s → ½·9,81·0,09 = **0,441 m ≈ 0,44 m** ✓; buông từ 50 cm chạm đất sau ≈ 0,319 s, ở mốc 300 ms còn cách bàn ~6 cm ✓; khoảng cách hiệu dụng trong code `dy = (positionM[1] - heightM) * 0.5` (`handSession.ts:310`) nên 0,44 m thật → 0,22 m hiệu dụng so với bán kính cầm 0,20 m (`handSession.ts:304`) — biên chỉ 0,02 m ✓; vật thoát tầm hiệu dụng sau √(2·0,40/9,81) ≈ **0,286 s**, nên chụm ở 0,29–0,30 s trượt thật ✓; cửa sổ cầm lại `HAND_REGRAB_WINDOW_MS = 300` (`handMath.ts:301`) và nhánh cầm lại kiểm `dLast < 0.2` (`handSession.ts:322–335`) khớp đúng số 300 ms / 20 cm trong tài liệu ✓.
- **§3 (dòng :36–39):** biện pháp tạm đổi học sinh viết lại có bước cụ thể (đóng tab; xóa dữ liệu trang web nếu máy không có tài khoản riêng từng em; học sinh sau được hỏi lại từ đầu) + thêm địa chỉ INT-11 ("xem bảng INT-11 trong doc V16 §4 / lộ trình chuẩn quốc tế") — địa chỉ có thật (`INTL_VONG16_HAND_DROP_SNELL_GRADING_CURRICULUM.md` §4, `:338`). N-2 nay ghi đúng code V40: cờ theo phiên (đóng tab là hỏi lại — `cameraConsent.ts:11`, `App.tsx:6584` đọc `window.sessionStorage`) và checkbox xác nhận phụ huynh trong modal (`PrivacyPolicyModal.tsx:93`, key `privacy.parentConfirmLabel` ở `vi.ts:1301`/`en.ts:1295`: "Tôi là cha/mẹ/người giám hộ của học sinh và đồng ý cho em dùng camera để nhận diện bàn tay."). Phần "chờ người" ghi rõ: nhà trường vẫn chưa duyệt bằng văn bản, chưa có mẫu đơn phụ huynh — V40 không tuyên bố "xong N-2" ✓ (khớp doc V40 §2 mục B).
- **Không có drift mới do V40 gây ra trong file này:** §1, §2.1, §2.2, §4 giữ nguyên nội dung đã kiểm ở Phiên 10 (ghi chú §4 "Nếu V37 lại bị dời…" vẫn lỗi thời nhưng vô hại — CM-10-G-10, để vòng doc sau).

---

## 4. GHI CHÚ

### CM-11-G-1 — Lưu ý xây dựng test cho V42 (mới — đặc tả đã vá còn đủ, nhưng người viết test cần biết 3 điểm này)

1. **Đừng truyền cả `hydrogenIonM` và `phSetting` trong cùng một test:** override `:173–174` (`hydrogenIonM`) chạy trước `:175–176` (`phSetting`) — truyền cả hai thì `hydrogenIonM` thắng âm thầm. Test NaOH pH 8 chọn **một** đường duy nhất (`phSetting = 8` hoặc `hydrogenIonM = 1e-8`), ghi rõ đường đã chọn trong tên test.
2. **Phạm vi của nhãn sau sửa:** sau V42, nhãn đúng theo bản chất chỉ áp cho 6 `sampleKind` có bản chất (`hcl`, `ch3cooh`, `vinegar`, `lemon`, `naoh`, `limewater`, `soap` — 7 kind, xem bảng CM-11-S-2). Với `water`/`custom`, và với mọi kind khi test truyền `phSetting`/`hydrogenIonM` lạ (đường override `:173–176` chạy trước switch), nhãn fallback theo pH vẫn giữ nguyên giới hạn khái niệm cũ — doc V42 phải ghi rõ ranh giới này, không trình bày nhãn fallback như "độ mạnh của chất".
3. **Bốn kind đổi nhãn sau sửa, ba kind không đổi trong trường hợp thường:** đổi nhãn là `ch3cooh`/`vinegar` (2,88: mạnh→yếu), `lemon` (2,40: mạnh→yếu), `hcl` loãng (pH 4: yếu→mạnh), `naoh` loãng (pH 8: yếu→mạnh). Không đổi trong trường hợp thường: `soap` (pH 9,50 vốn đã `base_weak`), `limewater` (pH 12,00 vốn đã `base_strong`), `water` (pH 7,00 vốn đã `neutral`). Test khóa nên assert cả 3 trường hợp không đổi này để khóa hồi quy ngược (đặc biệt `limewater`: pH 12,00 > 11,0 nên cả trước và sau sửa đều `base_strong` — test này khóa ngưỡng, không khóa bản chất).

### CM-11-G-2 — Đính chính số dòng trích dẫn của Phiên 10 (mới — code không đổi, chỉ trích dẫn cũ lệch)

Đối chiếu lại bằng đọc file thật, các trích dẫn sau của Phiên 10 **không khớp** với file hiện tại (V40 không chạm các file này, nên lệch này có từ trước Phiên 11, không phải do V40 gây ra):

| Trích dẫn Phiên 10 | Đo lại trong phiên này | Ghi chú |
|---|---|---|
| Union `sampleKind` của solver "`:41`" (§1.3.4 (a), §2 #8 mới) | **`:37`**; `:41` là union `phClassificationVi` | Xem CM-11-S-1 — đính chính bắt buộc trước V42 |
| Switch phân loại solver "`:217–235`" | `let` ở `:217`; chuỗi if/else thật ở **`:220–234`** | Sửa thành ":220–234" trong đặc tả V42 |
| Đường override pH "`:176–179`" | `hydrogenIonM` `:173–174`, `phSetting` `:175–176` | Sửa thành ":173–176" |
| WF-01 b.1 "`:145–148`" | `find` ở **`:144`**, kiểm `isPoweredOn` `:147–148` | Lệch 1 dòng |
| WF-05 b.1 "ho mach" "`:520`" | **`:508`** (`:520` là dòng `if (!sw)` trong guard b.1) | Lệch 12 dòng |
| WF-05 b.2 "⟹" "`:540`" | **`:532`** | Lệch 8 dòng |
| WF-05 b.3 "⟹" "`:559`" | **`:552`** | Lệch 7 dòng |
| WF-05 b.4 `:569`, comment "(V40)" `:575` | **Khớp** `:569` / `:575` | Không lệch |
| `socketEdges` `:1196–1204`, `existsBackbonePath` `:1207–1236` | Khai báo `:1195`, vòng lặp `:1196–1202`; hàm `:1203–1236` | Lệch 1–4 dòng, nội dung khớp |
| `autoGrader.ts:175–177`, `passed` `:69/:137/:157`; WF-04 b.1 `:394–399`; WF-15 b.3 `:1641`; WF-04 description `:375`; `handSession.ts:310` | **Khớp toàn bộ** | Không lệch |

Bài học cho phiên sau (kế thừa TQ-07-S-1 / Phiên 10 §7.11): đối chiếu vị trí trích dẫn bằng đọc file thật trước khi ghi vào nhiệm vụ giao phiên — đặc biệt với số dòng trong đặc tả vòng sắp giao.

### CM-11-G-3 — Chữ WF-04 sau V40: sạch, chỉ còn 1 điểm mềm ở description `:375` (kế thừa CM-10-G-1, chưa sửa)

Description `:375` mở đầu "Dùng đồng hồ bấm giây để đo khoảng thời gian viên bi đi qua quãng đường $s$ (giả định theo đề bài, s = 0,50 m)" — động từ "đi qua" vẫn gợi chuyển động thật của viên bi qua quãng đường, trong khi app không có chuyển động nào (bi đặt yên trên bàn, Δt bấm tay). Câu đính chính ngay trong cùng câu ("Δt là thời gian bấm tay, chưa phải thời gian đo bằng cổng quang") cứu nghĩa, nên không tính là dạy sai. Nếu vòng nào chạm description WF-04 thì viết lại mở đầu thành "đo khoảng thời gian bấm tay Δt (giả định ứng với quãng đường s = 0,50 m theo đề bài)" cho sạch hẳn. Không mở vòng riêng.

### CM-11-G-4 — Chiều ngược của S-17: hai bước pilot pass được mà không cần thao tác (kế thừa CM-10-G-7, xác nhận lại)

- WF-08 b.2 (`ExperimentWorkflows.ts:804–828`): guard chỉ kiểm "đòn không tải + |θ| ≤ 1°". Đòn sinh ra với `incidentAngleDeg: 0` (`App.tsx:1265`, `:1416`) nên bước này **pass ngay khi đặt đòn lên bàn mà học sinh chưa vặn ốc nào** — comment guard tự ghi rõ "panel không có nút trim... chỉ kiểm tra trạng thái không tải — ghi rõ, không bịa 'đã vặn ốc'". Đây là thiết kế đã biết (C-17), không phải lỗi mới.
- WF-01 b.1 (`:144–148`): `find(i => i.assetId.includes('BAL') || i.instanceState.isPoweredOn !== undefined)` rồi `isPoweredOn !== false` → pass — mệnh đề OR thứ hai có thể bắt nhầm instance khác có trường `isPoweredOn`, và `undefined !== false` là `true`. Đây là backlog #13 đã biết ("cân chưa bật vẫn pass được nếu có thiết bị khác đã bật đứng trước").
- Hệ quả cho chấm điểm: grader không phân biệt "pass do làm" với "pass do trạng thái ban đầu" — trường `passed` (đã ghi mà không dùng, xem CM-11-N-1) cũng không cứu được vì nó chỉ ghi có log PASS hay không. Vòng C-20 nên biết: ngoài bước không-bao-giờ-pass, còn có chiều ngược lại là bước pass-không-cần-làm. Không đề xuất sửa guard ở đây (WF-01 b.1 đã có backlog #13 riêng; WF-08 b.2 là thiết kế đã chốt ở C-17).

### CM-11-G-5 — Công thức WF-05 b.2/b.3 dùng "⟹" ngược chiều sư phạm; b.1 có lỗi chính tả không dấu (kế thừa CM-10-G-9, để V41 sửa)

- b.2 `:532`: `'$R_A \\approx 0\\,\\Omega \\implies \\text{Mac noi tiep}$'` — đọc như "R_A ≈ 0 ⟹ mắc nối tiếp", trong khi quan hệ đúng là ngược lại: **vì** ampe kế có R ≈ 0 nên **phải** mắc nối tiếp (mắc song song sẽ đoản mạch). "⟹" ở đây là quy tắc thiết kế, không phải suy luận — học sinh đọc theo chiều mũi tên sẽ học ngược nhân quả.
- b.3 `:552`: `'$R_V \\to \\infty \\implies \\text{Mac song song}$'` — cùng mẫu: vì vôn kế có R rất lớn nên phải mắc song song (mắc nối tiếp sẽ chặn dòng).
- b.1 `:508`: `'$I_{\\text{ho mach}} = 0\\text{ A}$'` — "ho mach" là "hở mạch" viết không dấu (lỗi chính tả mức hiển thị).
- Cả ba đều nằm trong phạm vi viết lại công thức b.2/b.3/b.4 của V41 (backlog #4 đã liệt kê). Không mở vòng riêng, không sửa lẻ. (Số dòng đã đính chính so với Phiên 10 — xem CM-11-G-2.)

### CM-11-G-6 — Các preset pH cố định của solver chưa có nguồn trích dẫn — ghi rõ "giả định — cần xác nhận" nếu V42 chạm tới (kế thừa CM-10-G-8, tính lại)

- `lemon` → [H⁺] = 3,98×10⁻³ M, pH ≈ 2,40 (`:199–200`): nước chanh thật pH ~2–3 — preset hợp lý, chưa có nguồn đo lab. **Giả định.**
- `soap` → [H⁺] = 3,16×10⁻¹⁰ M, pH ≈ 9,50 (`:201–202`): dung dịch xà phòng thường pH ~9–10 — preset hợp lý, chưa có nguồn đo lab. **Giả định.** Gán `base_weak` cho soap trong đề xuất V42 là chấp nhận được ở trình độ KHTN 8 (xà phòng là muối của axit yếu, thủy phân cho môi trường kiềm yếu).
- `limewater` → [H⁺] = 10⁻¹² M, pH = 12,00 (`:203–204`): nước vôi trong bão hòa ở ~25 °C có pH ≈ 12,4–12,7 theo các nguồn tra cứu thường ghi. Tính lại từ độ tan Ca(OH)₂ ~1,7 g/L: 1,7/74,09 ≈ 0,0229 mol/L → [OH⁻] ≈ 0,0459 M → pH ≈ **12,66** (chưa kể hệ số hoạt độ và CO₂ hòa tan làm giảm pH thực tế). Preset 12,0 thấp hơn ~0,4–0,7. **Giả định — cần xác nhận**, nhưng limewater không dùng trong WF-15 nên không gấp; nếu V42 chạm tới thì ghi nguồn hoặc ghi "giả định".
- `vinegar` dùng chung nhánh CH₃COOH với nồng độ mặc định 0,10 M → pH 2,88 (`:190–196`): giấm ăn thật ~5% axit axetic (~0,83 M) → pH ≈ 2,42 (tính lại: √(1,75×10⁻⁵·0,83) ≈ 3,80×10⁻³ M → pH ≈ 2,42). Solver hôm nay gọi "vinegar 0,1 M" — tức là giấm pha loãng, không phải giấm chai thường. Ghi nhận cho V42 (xem CM-11-S-2).
- Đối chứng đã đúng: NaOH 0,1 M → pH 13,00; preset kiềm WF-15 11,50 tương ứng [OH⁻] ≈ 3,16×10⁻³ M — vẫn chưa gắn nồng độ nào (kế thừa CM-09-G-2, không đề xuất suy ra lại preset).

### CM-11-G-7 — Tài liệu giáo viên §2.3: 1 điểm mềm về chủ thể "nhà trường đang xem lại" (mới)

Câu trả lời chuẩn ở §2.3 viết: "nhà trường đang xem lại cách tính này trước khi WF-04 vào pilot". Nội dung "đang xem lại, chưa quyết, trước pilot" là đúng; chủ thể thì chưa chính xác: việc xem lại hiện do Hội đồng AI + parent + user thực hiện (parent nghiêng (a)+(c), quyết cuối cần user xác nhận — Phiên 10 §7.7), **chưa có văn bản hay quyết định nào của nhà trường** về rubric. Viết "nhà trường đang xem lại" có thể khiến giáo viên tưởng đã có quy trình chính thức ở trường. Đề xuất (sửa chữ 1 cụm, gộp vào vòng doc gần nhất chạm §2.3): viết "cách tính này đang được xem lại trước khi WF-04 vào pilot" — bỏ chủ thể, giữ nguyên ý. Không gấp, không mở vòng riêng.

### CM-11-G-8 — Bảng giả định lab 34 mục vẫn chưa có file chủ duy nhất; #33 vẫn mở; bảng "chưa đo" 44 mục, 0 đã đo (kế thừa CM-10-G-5, kiểm lại sau V40)

- **#33 vẫn mở:** nồng độ mẫu WF-15 0,1 M — doc V40 §6 ghi rõ "Giả định lab **#33 vẫn mở** (nồng độ mẫu WF-15 0,1 M — cần lab xác nhận). V40 không thêm giả định lab mới, không đổi số preset nào." Chuỗi "0,1 M" chưa từng xuất hiện trong code/UI trước V38; V38 ghi vào theo tính toán từ Ka (pH tính lại 2,87–2,88, preset 2,90 trong dung sai guard ±0,05), không phải số đo lab.
- **Bảng tổng vẫn thiếu:** không có file nào trong `docs/implementation/` liệt kê đủ 34 mục giả định lab. Phần này vẫn thuộc mục doc của vòng solver V42 theo quyết định Phiên 10 §2 #8 mới.
- **Bảng "chưa đo":** đếm lại trong phiên này — ma trận §4 có **44 hàng** `| D-*`, 44/44 "Chưa đo", header "44 mục" đúng; D-44 (nút chọn mẫu CH₃COOH trên UI thật) vẫn "chưa đo", chặn ở merge. V40 không thêm mục mới, không mục nào đo được ở local trong V40.
- **Khớp chương trình tổng thể (không phát hiện lệch chuẩn mới):** WF-04 ↔ KHTN 7 Bài 9 "Đo tốc độ" ✓; WF-15 ↔ KHTN 8 Bài 10 "Thang pH và chỉ thị axit - bazơ" ✓ (sau V38); WF-05 ↔ KHTN 8 Bài 22 "Mạch điện đơn giản" ✓. NGSS Practice 5 (dùng toán/tính toán) đòi nhãn phân loại phải đúng khái niệm, không chỉ số đúng — đúng là lý do cần V42 (CM-11-S-2).

### CM-11-G-9 — Catalog map: dòng tổng kết đã sửa ở V40, nhưng các hàng chi tiết vẫn ghi phân tích cũ (mới — hậu V40)

- **Đã đóng (CM-10-S-5):** dòng tổng kết `WORKFLOW_CATALOG_MAP.md:59` nay ghi "1 bước: WF-04 bước 1" + ghi chú `:60` "Đã lỗi thời từ V34/V35: b.2/b.3 WF-04 và b.2/b.3 WF-05 nay pass được — xem doc V34/V35" — đúng quyết định Phiên 10 §3 mục D.5.
- **Còn lại:** các hàng chi tiết `:161` (WF-04 b.1 — đúng, vẫn không pass), `:162` (WF-04 b.2 — vẫn ghi "không bao giờ pass" theo guard cũ tìm `'TMR'/'TIM'`), `:175` (WF-05 b.2) và `:176` (WF-05 b.3 — vẫn ghi "không bao giờ pass" theo guard cũ) **chưa sửa** — mâu thuẫn trực tiếp với dòng tổng kết `:59` vừa sửa và với kết luận S-17 (b.2/b.3 nay pass được: WF-04 b.2 tìm STW-0001 `:412–423`, b.3 tìm SPH-0001 + `recordedTimeS` `:437–483`; WF-05 b.2 chỉ cần AMP+SOC trên bàn `:541–542`, b.3 chỉ cần VOL trên bàn `:558–559`). Đây đúng là phần Phiên 10 đã dặn "không sửa các bảng chi tiết bên trong file trong cùng lần này (cần rà lại toàn bộ 38 dòng đối chiếu — để vòng doc đầy đủ sau)". Ghi nhận để vòng doc đầy đủ sau rà lại toàn bộ file, không sửa lẻ 3 hàng lúc này (sửa lẻ 3 hàng mà không rà 35 hàng còn lại sẽ tạo cảm giác file đã sạch trong khi chưa sạch).

---

## 5. BẢNG GIẢ ĐỊNH LAB & BẢNG "CHƯA ĐO" SAU V40 (CHUYÊN MÔN CHỐT)

- **Bảng giả định lab: 32 + #32 + #33 = 34 mục, 0 mục đã xác nhận.** #33 mới nhất là nồng độ mẫu WF-15 0,1 M ("còn mở — cần lab xác nhận"). V40 không khẳng định giả định nào thành sự thật và không thêm mục mới. **Vẫn chưa có file bảng tổng duy nhất** để đếm lại 34 mục — để mục doc của vòng solver V42 lập (Phiên 10 §2 #8 mới).
- **Bảng "chưa đo": 44 mục (D-1..D-44), 0 đã đo.** Ma trận §4 là file chủ duy nhất — đếm lại trong phiên này: 44 hàng, khớp. D-43 (kiểm bằng mắt render KaTeX trong card trên browser thật sau merge) và D-44 (nút chọn mẫu CH₃COOH trên UI thật) vẫn "chưa đo", cả hai đều chặn ở merge. Gán D-23..D-28: chỉ D-25 xác nhận là dấu chiều xoay; 5 số còn lại gán theo thứ tự doc V32 §7, đã ghi rõ không chắc chắn trong bảng (xem CM-10-G-4 — không kiểm lại trong phiên này, không có bằng chứng mới làm đổi kết luận đó).
- **LIT-0001 xác nhận lại (không đổi):** catalog `mockCatalog.ts:4181–4186` ghi asset là giấy chỉ thị pH vạn năng; việc V38 bỏ "giấy quỳ" khỏi instruction WF-15 b.3 là đúng; việc solver giữ từ "giấy quỳ" trong `reasonVi` là đúng ở tầng khái niệm (xem CM-11-S-2).

---

## 6. CHỈ 1 NGUỒN THẤY (phát hiện mới của phiên này, không có trong Phiên 10)

1. **Đính chính khoảng chênh của phương án (b) (CM-11-N-1):** (b) một mình còn chênh **11,67 điểm** (16,67 vs 28,33) — cách viết "chênh 16,67 vs 28,33" liệt kê hai giá trị, khoảng chênh thật là hiệu của chúng.
2. **Phương án (a) cần quy định chia lại trọng số (CM-11-N-1):** loại khỏi mẫu số mà không chia lại thì trần WF-04 chỉ còn 66,67 — vòng C-20 phải khóa cả hai vế.
3. **Biên bản Phiên 10 trích sai địa chỉ union solver (CM-11-S-1):** ":41" là `phClassificationVi`; union `sampleKind` là **:37** — đính chính bắt buộc trước khi giao V42; không thêm `'vinegar'` vào union ống TUB `types.ts:405`.
4. **Mạch WF-05 fail backbone ngay ở cổng vào (CM-11-S-3):** `existsBackbonePath` trả `false` ngay vì thiếu RHE/RES (`:1204`), chưa bao giờ chạy tới BFS — lý do fail thứ nhất, độc lập với SOC/SWT không phải cạnh.
5. **Catalog map: dòng tổng kết đã sửa nhưng hàng chi tiết còn cũ (CM-11-G-9):** `:162/:175/:176` vẫn ghi "không bao giờ pass" theo guard cũ, mâu thuẫn dòng `:59` vừa sửa ở V40.
6. **Đính chính loạt số dòng trích dẫn của Phiên 10 (CM-11-G-2):** switch solver `:220–234` (không phải `:217–235`), override `:173–176` (không phải `:176–179`), WF-05 công thức `:508/:532/:552` (không phải `:520/:540/:559`), WF-01 b.1 `:144` (không phải `:145`).
7. **Lưu ý xây dựng test V42 (CM-11-G-1):** đừng truyền cả `hydrogenIonM` và `phSetting` (cái trước thắng âm thầm); 4 kind đổi nhãn / 3 kind không đổi sau sửa; ghi rõ ranh giới fallback.
8. **Tài liệu giáo viên §2.3: chủ thể "nhà trường đang xem lại" chưa chính xác (CM-11-G-7):** việc xem lại do Hội đồng/parent/user thực hiện, chưa có văn bản nhà trường — đề xuất bỏ chủ thể.
9. **Xác nhận độc lập: V40 không để lại drift số liệu mới.** Doc V40 §0 khớp số parent kiểm chứng (78 PASSED, 76/76, chunk 1.002.088 B); tài liệu giáo viên sau V40 trung thực ở mọi điểm đã kiểm (§3); catalog map dòng tổng kết đã sửa đúng; comment "(V40)" ở `ExperimentWorkflows.ts:575` còn đó có chủ ý để V41 sửa (không phải sót — doc V40 §3 mục D.3 đã ghi rõ phạm vi grep chỉ là doc sống, code comment để V41).
