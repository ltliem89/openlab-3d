# VÒNG 37 — VÒNG DOC (+ NGOẠI LỆ RENDER S-18 ĐÃ CHẤP NHẬN)

> **Trạng thái:** đã triển khai + kiểm định ở bản sao chạy thử local (`~/workspace/openlab-3d-v250-run`), **CHƯA đẩy lên GitHub**. Quyết định gốc: Hội đồng Phiên 07 `hoi-dong/PHIEN_07/05-dieu-hanh-quyet-dinh.md` §3 (danh sách 18 mục + mục 19/20/21 + ngoại lệ S-18) và 2 quyết định mới của parent (sửa 6 comment `startHandDrop`; header script V33 gắn nhãn "ảnh chụp lúc V33", không sửa ngược lịch sử).
>
> **Phạm vi:** chỉ doc + chữ hiển thị WF-04 + render S-18 display-only. KHÔNG đổi guard/logic/số/điểm; không WF-15 (V38), N-2 (V39), WF-05 bước 2 (V42), A3, KT-04/KT-05, phần code UD-07-S-1; không chạm `public/hand-tracking/`, scorm zip, `WF0708_NEW_BLOCK.ts.txt`; không git/push/merge.

## 0. Kết quả kiểm định (số thật, chạy ở bản sao local)

| Kiểm tra | Kết quả |
|---|---|
| `npx tsc --noEmit` | exit 0 |
| `npm run build` | exit 0; chunk chính `dist/assets/index-*.js` = **1.001.898 B** (bằng đúng sau V36; trần 1.048.576 B, dư 46.678 B) — S-18 chỉ thêm 1 import đã có sẵn trong chunk KaTeX riêng, không tăng chunk chính |
| Battery `scripts/verify-*.ts` | **73/73 script exit 0, 0 FAIL** (gồm script V37 mới; baseline V36 là 72/72) — xem §8. Lưu ý: giữa vòng có 6 script fail tạm thời do import CSS KaTeX của S-18, đã sửa gốc ở §7.3 và chạy lại toàn bộ battery |
| Script V37 `scripts/verify-vong37-doc-s18.ts` | **46 PASSED, 0 FAILED, 0 SKIPPED** |
| `verify-i18n` | exit 0 (260 PASSED, 0 FAILED, 1 SKIPPED) |
| `verify-vong34-wf04-honest` (hồi quy chữ WF-04) | exit 0 (89 PASSED, 0 FAILED) |

## 1. Bảng "địa chỉ chuẩn hiện hành" (duy nhất — các vòng sau tra cứu ở đây, không sao chép range từ doc vòng trước)

Quy tắc **TQ-S-3**: mọi range tuyên bố là "chuẩn" phải đọc tới dấu `}` đóng của khối, KHÔNG ghi số dòng theo trí nhớ. Mọi trích dẫn "câu X trong doc Y §Z" phải grep xác minh trước (bài học TQ-07-S-1). Tổng PASS tuyệt đối (vd 3.103/3.049) không trích dẫn nữa — chỉ trích "N/N script exit 0, 0 FAIL" + số check suite.

| Địa chỉ | Giá trị hiện hành (đọc thật 2026-11-27) |
|---|---|
| Reconcile kệ (`App.tsx`) | **1732–1762** (comment `:1732`, `if` `:1733`, object đóng `:1761`, `}` `:1762`) |
| `case 'commit-slot':` (`App.tsx`) | **:2709** |
| Wrapper `commitHandSlot` (`App.tsx`) | :2560 |
| `findNearestHandTarget` (`handSession.ts`) | **:294–337** |
| `stepHandDrop` (`handSession.ts`) | **:879** |
| `applySlotPatch` (`handSession.ts`) | :213 |
| `shelfLanding` (`handSession.ts`) | :980–985 |
| `tickHandDrop` (`App.tsx`) | **:2767–2781**; khối comment phía trên **:2760–2766** |
| `handleHandEvent` (`App.tsx`) | **:2784** (vỏ mỏng ủy thác sang `handSession.ts`) |
| `mirrorHandedness` | `handMath.ts:933`, dùng ở `HandTrackingController.ts:290` (import `:23`; `HandCameraPanel.tsx:38` chỉ là comment) |
| `startHandDrop` | **đã chết** — không còn định nghĩa/lời gọi nào trong `src/` (chỉ còn 6 comment, đã sửa ở V37 — xem §7.2) |
| `nearest()` | **đã chết** — không còn định nghĩa/lời gọi nào trong toàn bộ `src/` |

## 2. Đối chiếu 18 mục Tổng quan Phiên 07 §5 (+ mục 19/20/21)

| # | Việc | Đã làm ở V37 |
|---|---|---|
| 1 | Roadmap §1.1/§3.2/§9: sửa câu "Không đổi… guard WF-01–WF-15" + gắn nhãn ảnh chụp | **Xong.** `HAND_ROADMAP_IRONMAN.md` §9 ghi rõ WF-04 đổi ở V34, WF-05 đổi ở V35; nhãn ảnh chụp ở đầu file + dưới các heading §1.1, §3.2, §9. |
| 2 | Header roadmap + nhãn ĐÃ LÀM GĐ1–GĐ4 | **Xong.** Header `:3–4`: Vòng 1–36, 72/72 script, chunk 1.001.898 B; nhãn ĐÃ LÀM cho GĐ1–GĐ4 (kèm tên file `HAND_GD1..4`). GĐ1–GĐ5 đều đã làm ở tầng logic, chưa lên web. |
| 3 | Đính chính doc V36 §2.6 về nguồn câu "vô hại" + range comment App `:2760–2766` | **Xong.** `INTL_VONG36_KT02_S4.md` §2.6: câu "vô hại" KHÔNG nằm trong doc V33 §2.2 (grep = 0 lần) — nguồn thật là comment code cũ `handSession.ts:942–948` + một nửa câu ở header script V33 `:39–40` (dời +5 dòng do nhãn V37 gắn ở header); §2.3 sửa range rAF `:2766–2780` → `:2767–2781`, comment `:2760–2765` → `:2760–2766`. |
| 4 | Bảng "địa chỉ chuẩn hiện hành" + làm rõ trigger (a) | **Xong.** Bảng ở §1 trên; chữ trigger mới ở §3 dưới; điều lệ `HOI_DONG_AI_OPENLAB.md` đã thêm §6 chữ trigger mới (ngưỡng ≥ 2 địa chỉ chuẩn; quy tắc đọc tới `}` đóng; quy tắc grep xác minh trích dẫn). |
| 5 | Đính chính biên bản Phiên 06: S-17 chưa đóng | **Xong.** `hoi-dong/PHIEN_06/05-dieu-hanh-quyet-dinh.md`: ghi chú đính chính **S-17 MỞ (nghiêm trọng tiềm ẩn, ràng buộc bắt buộc cho vòng rubric C-20)** sau kết luận §1.2.1 + tại §2 #3 và #15. Diễn đạt "S-17 vẫn đóng" ở UD-07-G-3 là **sai** (đã phán xử theo parent + Chuyên môn Phiên 07). |
| 6 | Sửa range reconcile còn ghi sai + số PASS doc V31 | **Xong.** Doc V33 (4 chỗ: `:12`, §3 header, §4.1, §5.1): 1730–1756 → **1732–1762** kèm marker "(đính chính V37, lúc V33 là …)", `if` `:1732` → `:1733`; biên bản Phiên 04 §1.2.1: range → 1732–1762, `if` `:1733`; doc V34 §2.5: range 1731–1756 → 1732–1762, Claim 1 giữ nguyên tuyên bố lúc V34 (`:2708`) + ghi chú V37 (nay `:2709`); doc V31 `INTL_VONG31_HAND_GAUZE_DROP.md:59` + `INTL_VONG31_AUDIT_DESIGN.md:18, :375`: thêm ghi chú V37 — tổng PASS 3.103/3.049 không trích dẫn nữa, chỉ trích "67/67 (hoặc 66/66) script exit 0, 0 FAIL" + 54 check suite V31; số cũ giữ nguyên làm lịch sử. |
| 7 | Design GĐ5 §3.2/§3.5: địa chỉ chết + "chỉ verdict ống đong" | **Xong.** `HAND_GD5_ROTATE_PULL_DESIGN.md`: ghi chú V37 dưới §1.1 (bảng là ảnh chụp lúc thiết kế; mọi `startHandDrop`/`nearest()` = tiền-V32) + sửa 2 hàng `:41–42` (`handleHandEvent` `:2784`; `stepHandDrop` `:879`); ghi chú V37 dưới §3.5 (verdict 5 tầng: ống đong V16 > gắn lại V30a > lưới V31 > R10 V29 > cũ). |
| 8 | G8 "tay trái giữ, tay phải kéo" + `:409` nhập nhằng | **Xong.** Roadmap `:202` (hàng G8 — xoay vật 2 tay V30b; kéo rời là 1 tay V30a; điểm neo 2 tay ở `:193`) và §5 GĐ5 `:421` (2 tay xoay + kéo rời 1 tay). (Đính chính V38: `:191`/`:409` cũ đã trôi sau khi V37 sửa roadmap.) |
| 9 | Roadmap §5: bổ sung `commit-slot` + A2/V33 ngoài dòng 414–416 | **Xong.** Roadmap §5 GĐ5 `:421` + bổ sung A2/`commit-slot` (`:431`)/V36 vào phạm vi GĐ5. (Đính chính V38: `:409` cũ đã trôi.) |
| 10 | Roadmap §2.3 thì tương lai → thì hoàn thành | **Xong (đính chính V39: chỉ xong ở điểm đổi thì tương lai → hoàn thành; CHƯA xong ở điểm địa chỉ — `HandCameraPanel.tsx:38` chỉ là comment, chỗ dùng thật là `HandTrackingController.ts:290`).** `mirrorHandedness` đã có và đã dùng (`handMath.ts:933`, `HandTrackingController.ts:290`). |
| 11 | 6 comment `startHandDrop` + nhãn ảnh chụp doc V29/V30a/V31 | **Xong** (theo quyết định 1 của parent — chỉ sửa comment, không đổi logic). `gauzeSnap.ts:353, 387`; `App.tsx:1480, 2601`; `handSession.ts:111, 433` — trỏ sang `stepHandDrop`/`handSession.ts`. Grep `startHandDrop` trong `src/` = 0. Nhãn "Ảnh chụp trước refactor V32" cho doc V29, `HAND_GD5_PULL_APART.md`, V31. |
| 12 | Sửa "(88 check)" ≠ 93 PASSED ở doc V35 | **Xong.** `INTL_VONG35_WF05_STEP1.md:107`: "(88 check)" → "93 PASSED runtime" (đếm tĩnh `grep -c "check("` = 83 gồm helper — không dùng con số đó). |
| 13 | Cập nhật GOAL.md tới Vòng 36 | **Xong.** Xem §5. |
| 14 | PDF v2 §7 + §3/§9: quyết định có cần bản v3 không | **Chưa làm trong V37 — chờ parent, làm PDF v3 nếu cần** (cần artifact tool, ngoài phạm vi subagent). Nội dung lỗi thời đã biết: §7 (2 điểm sau GĐ2/GĐ3) + §3/§9 (catalog 40 → 53 assetId; "6/15 workflow có guard thật"; "chưa có nút camera"). |
| 15 | Mở và đối chiếu space "Quản lý dự án OpenLab 3D" | **Chưa làm được — không tìm thấy công cụ cập nhật space.** Nội dung cần đổi chính xác ghi ở §6 (không bịa trạng thái space). |
| 16 | Sửa chữ WF-04 (CM-S4/CM-S6/UD-S-14/S-15) + render S-18 | **Xong.** Xem §7.1 (chữ WF-04) và §7.2 (S-18). |
| 17 | S-10 (3 chỗ + chỗ thứ 4: giới hạn cầm lại UD-07-S-1) + file ma trận WF×tay (S-9) | **Xong.** `docs/implementation/MA_TRAN_WF_TAY.md` (mới) + `docs/implementation/HUONG_DAN_GIAO_VIEN_TAY.md` (mới). Xem §4. |
| 18 | Đính chính TQ-G-2 (`:947` → `:942`), TQ-G-3 (range s3f `:478–482` thừa 1 dòng) + tên file doc V34 HONEST | **Xong.** Biên bản Phiên 04 `01-tong-quan.md`: ghi chú TQ-G-2 (`:947` trỏ nhầm khối comment — text thật ở `:942`; `if` nay `:1733`; `commit-slot` vẫn `:2709`). Doc V34 §2.1: range s3f `:478–482` → `:478–481` (TQ-G-3: `:482` là return s3d). Tên chuẩn: `INTL_VONG34_WF04_HONEST.md` (không phải TRUTHFUL). |
| **mục 19** | **(MỚI, Kỹ thuật) Đính chính định nghĩa KT-05** | **Xong (đã sửa theo Bổ sung 3).** Biên bản Phiên 06: ghi chú định nghĩa lại KT-05 dưới §1.3.2 — "Trạng thái tay chưa được thông báo đầy đủ và có chủ ý cho screen reader"; phạm vi chỉ (a) status panel tay không có live region + (b) sự kiện tay rời rạc không có thông báo có chủ ý; **gộp KT-04+KT-05 thành 1 vòng ở backlog #14**. **Đính chính (V37, Bổ sung 3 — parent kiểm chứng): khoản (c) "nút panel thiếu chỉ báo focus" trong định nghĩa chốt Phiên 07 §1.3.3 là SAI — quy tắc toàn cục đã có từ Vòng 6 (`src/index.css:36–39`: `:focus-visible { outline: 3px solid #38bdf8; outline-offset: 2px; }`, comment "chỉ báo focus nhìn thấy trên mọi phần tử"; `main.tsx:3` import `./index.css`; grep `outline: none` toàn `src/` = 0) — nút panel ĐÃ có chỉ báo focus. Vòng gộp KT-04+KT-05 (#14) KHÔNG làm việc focus-visible. Định nghĩa này thay cho dòng "0 lần `aria-live`" của Phiên 05 và dòng đính chính chưa kết luận của Phiên 06 §1.3.2. |
| **mục 20** | **(MỚI, Kỹ thuật) Câu "vô hại" sót ở header script V33 `:34`** | **Xong** (theo quyết định 2 của parent). Header `scripts/verify-vong33-a2-shelf.ts`: thêm nhãn **"[Ảnh chụp lúc V33 — nhãn gắn ở V37]"** + địa chỉ hiện hành; câu "(vô hại…" lịch sử **giữ nguyên**, không sửa ngược nội dung — theo tiền lệ roadmap §8. |
| **mục 21** | **(MỚI, Ứng dụng) 3 drift nhỏ UD-07-G-4** | **Xong.** (a) Doc V36 §2.3: range rAF thật `App.tsx:2767–2781`, comment `:2760–2766` (đã sửa ở mục 3 trên). (b) Doc V36 **không có §6** — các mục tay thật nằm ở **§4**, không phải §6; §6 của script verify V36 là bảng hồi quy — ghi rõ để vòng sau khỏi đi tìm §6 không tồn tại. (c) Grep "V36" trúng `vi.ts:1410` ("Vòng 360°") là **dương tính giả** — V36 chỉ chạm `handSession.ts` + 1 comment `App.tsx`. |

## 3. Làm rõ chữ trigger kéo vòng doc lên sớm (mục 4 — chữ mới V37 chốt)

> Điều kiện kích hoạt kéo vòng doc lên sớm: nếu một vòng (a) dời code sang file khác **HOẶC thêm/xóa dòng phía trên một range/địa chỉ đã tuyên bố là chuẩn trong bất kỳ doc vòng hay biên bản nào** (vòng đó phải ghi lại **toàn bộ** địa chỉ chuẩn bị dời trong mục doc có tên của mình, không chỉ địa chỉ mình chạm), hoặc (b) phát hiện thêm ≥ 2 địa chỉ chết mới trong lúc làm, hoặc (c) không kèm được mục doc có tên — thì vòng doc đầy đủ kéo lên ngay sau vòng đó. Ngưỡng: dời **≥ 2 địa chỉ chuẩn** = kích hoạt (tương xứng với điều kiện (b)). Bảng "địa chỉ chuẩn hiện hành" duy nhất (§1 trên) là nơi các vòng sau tra cứu thay vì sao chép range từ doc vòng trước; mọi range tuyên bố là "chuẩn" phải đọc tới dấu `}` đóng (quy tắc TQ-S-3).
>
> Lưu ý: trigger này **không** áp dụng ngược để đảo thứ tự V37 — V37 đã là vòng kế tiếp; nó chỉ có ý nghĩa cho các vòng sau V37. (Kẽ hở chữ TQ-06-S-2 — thêm/xóa dòng phía trên range chuẩn — nay đã được bao phủ bởi trigger (a) mới; V36 chèn dòng làm dời địa chỉ trong `handSession.ts` là ví dụ kích hoạt theo chữ mới, nhưng đã ghi địa chỉ mới ở doc V36 §2.)

## 4. S-9 / S-10 — ma trận WF×tay + hướng dẫn giáo viên (mục 17)

- **Mới: `docs/implementation/MA_TRAN_WF_TAY.md`** (S-9): ma trận WF×tay; cột "bước mở bài (lấy đồ từ kệ)" = "không làm được bằng tay — cần chuột" cho mọi workflow. WF-04 3 dòng (b.1 không làm được cả tay lẫn chuột; b.2/b.3 chưa rà — nút bấm trên vật chưa có đường tay); WF-11 s1 làm được khi đồ đã ở trên bàn + đèn đã châm; WF-07 đã rà tầng logic, chưa chốt (D-23–D-28); 13/15 workflow chưa rà xong. Ghi **2 đáp án V36 đổi**: (a) buông → chụm lại < 300 ms nay là "vật ở yên trong tay, 0 commit/dock/slot sau lúc cầm lại" **kèm giới hạn bán kính 20 cm (UD-07-S-1)**; (b) vật slot kệ buông xuống bàn nay là "không trượt về phía kệ trong lúc rơi, slot 'bench' từ tick đầu". Ghi giới hạn **UD-07-S-1**: bán kính cầm lại 20 cm; buông từ cao 300 ms vật rơi ≈ 0,44 m, hiệu dụng ≈ 0,22 m > 0,2 m → không cầm lại được, không toast (phần code mở rộng bán kính/toast để vòng code sau).
- **Mới: `docs/implementation/HUONG_DAN_GIAO_VIEN_TAY.md`** (S-10): kịch bản 2 phút đầu tiết (gốc Phiên 02 §a4, giữ nguyên bảng) + 4 cập nhật (2.1 kệ/chuột; 2.2 bước 0 chuột N-5b + cảnh báo xoay WF-07; 2.3 WF-04 b.1 + S-17 đừng hứa điểm trước; 2.4 giới hạn cầm lại UD-07-S-1 — **chỗ thứ 4 mới**) + việc chờ người (S-11 máy dùng chung, N-2/V39, INT-11). **Chưa chốt tới sau buổi đo D-23–D-28.**

## 5. GOAL.md (mục 13)

Đã cập nhật `~/workspace/goals/openlab-3d-v2-5-0-release-and-vercel-deployment/GOAL.md`: trạng thái Vòng 1–37 + GĐ1–GĐ5 (local, chưa đẩy; 73/73 script, chunk 1.001.898 B); backlog Phiên 07 (V38 WF-15 → V39 N-2 → V40 WF-05 bước 2 → V41 A3 → V42 PHM → WF-11 → WF-01 b.1 → KT-04+KT-05 gộp 1 vòng → rubric C-20 kèm ràng buộc S-17 → nhóm guard → S-9/S-10 → N-5b → cử chỉ kệ #19 → mô hình nhiệt #20). Đã bỏ các dòng lỗi thời: "Vòng 1–16… 2.041 test, chunk 968.197 B"; "chờ user trả lời 6 câu hỏi UX" (đã trả lời ở V23); "Rubric C-20: chờ user duyệt số" (đã duyệt ở V24).

## 6. Space "Quản lý dự án OpenLab 3D" (mục 15) — nội dung cần đổi, parent áp dụng sau

V37 **không cập nhật được space** (đã tìm skill/connector: không có công cụ phù hợp). Nội dung cần đổi chính xác, không bịa trạng thái space:

1. Item **C-20**: trạng thái `doing` → **`done`** (rubric đã chốt ở Vòng 24; user duyệt 2026-11-27 ~11:59 "Duyệt rubric như đề xuất").
2. Thêm trạng thái **GĐ1–GĐ5** (Iron Man tay ảo): GĐ1–GĐ5 đều xong ở tầng logic (local, chưa lên web); GĐ4/GĐ5 hoàn thiện sau Vòng 31–36.
3. Thêm trạng thái **Vòng 33–36**: V33 (A2 + N-5a, lọc kệ/ẩn + `commit-slot`), V34 (WF-04 trung thực), V35 (WF-05 bước 1), V36 (KT-02 + S-4 mid-fall) — tất cả xong local, chưa đẩy; V37 (vòng doc + S-18) xong local.
4. Ghi chú: Vòng 6–37 + GĐ1–GĐ5 vẫn ở bản sao local, chưa đẩy lên GitHub; web hiện tại vẫn Batch 1 + Vòng 1–5 (PR #7 đã merge).

## 7. Ngoại lệ S-18 + sửa chữ WF-04 (mục 16)

### 7.1 Chữ WF-04 (CM-S4/CM-S6/UD-S-14/S-15 — không đổi guard/số)

**Trạng thái hiện tại (kiểm bằng grep 2026-11-27, theo đính chính S-3 của parent):**

- "tới đích" = 0 trúng trong toàn bộ `src/`; "quãng đường dài hơn" = 0 trúng trong `ExperimentWorkflows.ts` + `vi.ts` + `en.ts`.
- s3d/s3f ghi "(chưa kể sai số phản ứng bấm tay)" (inline `:480`/`:482` + `vi.ts:379`/`381`); s3f có "bấm lại ngay tại chỗ: đặt lại đồng hồ rồi thả lại viên bi và bấm giờ lại"; cảnh báo s3f đứng trước số liệu.
- Tiêu đề b.1: "(chưa có trong app)" đứng trước tên thiết bị (viết thường để lock V34 kiểm `includes('chưa')` phân biệt hoa/thường vẫn xanh — xem §7.4).
- concept b.2 / instruction b.3 / hint s3b ghi "tự quy ước mốc"; suggestedAction b.1 = "Bỏ qua bước này — sang bước 2".
- Các check "không còn ..." trong script V37 §3 khóa trạng thái hiện tại này; **không tính là sửa mới của V37** (theo đính chính S-3).

**Sửa mới thật của V37 trong mục 16 (13 dòng — xem bảng đếm dưới; vượt cap 6 dòng, parent chấp nhận làm ngoại lệ ghi sổ ở V38):**

| File | Dòng | Sửa |
|---|---|---|
| `ExperimentWorkflows.ts` | :381 title b.1 vi | "(Chưa…" → "(chưa…" (sửa case, §7.4) |
|  | :432 concept b.2 vi | bỏ chuyện "thả viên bi… tới đích" → "s = 0,50 m là giả định theo đề bài (chưa có máng để đo khoảng cách thật)" |
|  | :431 instruction b.3 vi | bỏ "thả viên bi… tới đích" → "Tự quy ước mốc bắt đầu/kết thúc… (luyện bấm giờ — chưa đo chuyển động thật của viên bi)" |
|  | :429 title b.3 vi | bỏ "Thả viên bi" → "Bấm giờ bằng tay và ghi nhận khoảng thời gian $\Delta t$" |
|  | :430 title b.3 en | như title vi, bằng tiếng Anh |
|  | :435 suggestedAction b.3 vi | "Bỏ qua việc thả bi — chỉ bấm giờ bằng tay trên đồng hồ bấm giây" |
|  | :455 hint s3b | "khi viên bi tới đích" → "ở mốc kết thúc do em tự quy ước" (còn "thả viên bi" → V39 dọn) |
|  | :480 reason s3f | bỏ "nên đo lại với quãng đường dài hơn" → "bấm lại ngay tại chỗ…"; thêm "(chưa kể sai số phản ứng bấm tay)" |
|  | :482 reason s3d | thêm "(chưa kể sai số phản ứng bấm tay)" |
| `vi.ts` | :379 s3d, :381 s3f | mirror của :482/:480 |
| `en.ts` | :373 s3d, :375 s3f | mirror của :482/:480 |

Tổng: 9 dòng workflow + 2 vi + 2 en = **13 dòng** (12 nếu không tính sửa case ở title b.1).

**Quy kết S-3 (parent quyết cuối 2026-11-27, theo TQ-08-N-1 — thay cho dòng "không quy kết" trước đây):** các cụm WF-04 do **V37 sửa, KHÔNG phải V34**. Đính chính gốc của parent (~21:49) là SAI — parent grep lúc 21:49 khi V37 (bắt đầu ~21:20) đã sửa xong chuỗi WF-04, tưởng trạng thái đó là công V34. Bằng chứng: Phiên 05 S4/S6 + Ứng dụng a3 trích nguyên văn các cụm còn tồn tại SAU V34; doc V34 (`INTL_VONG34_WF04_HONEST.md`) grep 3 cụm = 0 + title b.3 vẫn "Thả viên bi và bấm giờ…"; V35/V36 không chạm WF-04.

### 7.2 Render S-18 (display-only, giới hạn chặt)

- `src/components/panels/GuideNextActionCard.tsx`: **+1 import** `RichMathText` từ `../common/MathFormula` (`:21–23`) + bọc `{instruction}` (`:230`) và `{hintText}` (`:237`). KHÔNG đổi logic. Probe render thật trước sửa đã xác nhận bug còn sống (HTML chứa `$...$` nguyên mã, không có KaTeX).
- Script khóa: `scripts/verify-vong37-doc-s18.ts` — §1 khóa tĩnh (card import + dùng RichMathText cho cả 2 chỗ; RichMathText tách `$...$`/`$$...$$` rồi render bằng KaTeX; MathFormula không còn import CSS KaTeX + `main.tsx` vẫn nạp toàn cục), §2a probe render thật bằng `katex` trực tiếp + regex tách đọc từ chính `MathFormula.tsx` trên chuỗi s3f vi thật, §2b probe render card đầy đủ bằng `renderToString` (nay PASS sau sửa §7.3 — trước đó SKIP vì CSS), §3 khóa chữ WF-04, §4 khóa doc V37, §5 nhãn V33, §6 comment `startHandDrop`. **46 PASSED, 0 FAILED, 0 SKIPPED.**

### 7.3 Sửa gốc bắt buộc do S-18: bỏ import CSS KaTeX thừa khỏi `MathFormula.tsx`

S-18 kéo theo chuỗi import mới `GuideNextActionCard → MathFormula → 'katex/dist/katex.min.css'`. Node/tsx không nạp được `.css` nên **6 script verify đang xanh bỗng exit 1**: `verify-i18n`, `verify-vong15-guide-expand`, `verify-vong32-rotate-race` (fail dây chuyền qua sub-run i18n), `verify-vong33-a2-shelf` (fail dây chuyền qua sub-run i18n/V32), `verify-vong34-wf04-honest` (fail dây chuyền qua sub-run), `verify-standard-equipment-module` (xem §8).

Sửa gốc (1 dòng + comment giải thích, không đổi hành vi browser): **bỏ `import 'katex/dist/katex.min.css';` khỏi `src/components/common/MathFormula.tsx`** — vì `src/main.tsx:4` (entry duy nhất của app) **đã import CSS KaTeX toàn cục**, nên import này là thừa cho trình duyệt. Sau sửa: cả 6 script trên exit 0 trở lại; build vẫn chứa CSS KaTeX (đã kiểm `dist/` sau build — CSS KaTeX vẫn được bundle qua `main.tsx`); chunk chính không đổi (1.001.898 B). Script V37 §1 khóa: MathFormula không còn dòng import CSS đó + `main.tsx` vẫn nạp CSS toàn cục.

### 7.4 Lỗi lock V34 do chữ tiêu đề (đã sửa)

Sau khi đổi title b.1, `verify-vong34-wf04-honest` fail 1 check: mọi lần nhắc "cổng quang" phải gắn với "chưa"/"không phải" — check này phân biệt hoa/thường, mà tiêu đề mới viết "(Chưa có trong app)" (hoa C) nên không khớp. Đã sửa titleVi thành **"(chưa có trong app)"** (viết thường, đúng phong cách chuỗi reason hiện có); V34 hồi quy xanh (89 PASSED, 0 FAILED).

### 7.5 Kỳ vọng số liệu i18n cũ trong 3 script hồi quy (đã sửa)

Sau sửa §7.3, `verify-i18n` báo **260 PASSED, 0 FAILED, 1 SKIPPED** (probe N9 render card nay chạy thật: +4 PASS; chỉ còn N10 skip vì modal cần `window` — giới hạn đã biết), nhưng 3 script hồi quy còn kỳ vọng số liệu cũ **256/0/2** (thời N9 skip): `verify-vong32-rotate-race.ts:536–541`, `verify-vong33-a2-shelf.ts:559–564`, `verify-vong34-wf04-honest.ts:244–246`. Đã sửa cả 3 về **260/0/1** kèm chú thích V37 (không đổi logic test khác). Hệ quả dây chuyền trước khi sửa: V32 báo 88 PASSED/1 FAILED, V33 báo 71/2, V34 báo 86/3 — đều chỉ do 1 kỳ vọng số liệu này (đã kiểm: chạy lẻ `verify-i18n` luôn 260/0/1, chạy lẻ V34 vẫn 86/3 cho tới khi sửa kỳ vọng).

**Câu hỏi mở (không bịa đáp án):** vì sao probe N9 skip ở V36 — khi card chưa import `RichMathText` và import tĩnh card trong script V15 vẫn nạp được? Bằng chứng hiện có: Kỹ thuật Phiên 07 ghi "i18n 256 PASS" + check V34 cũ kỳ vọng 256/0/2 và battery V36 xanh 72/72 (nên N9 skip ở V36 là thật); độ lệch đúng bằng 4 check N9; log battery V36 đã bị ghi đè nên không còn lý do skip gốc để đối chiếu. Ghi nhận để parent/Phiên 08 đối chiếu nếu cần — không ảnh hưởng kết quả V37 (N9 nay pass thật, đã kiểm trong log).

### 7.6 Đính chính S-3 của parent + sửa thật còn lại (tiêu đề b.3)

**Đính chính S-3 — đã quyết cuối ở V38 (xem §7.1):** các cụm WF-04 do V37 sửa, KHÔNG phải V34. Đoạn đính chính gốc của parent (~21:49, ghi dưới đây) là SAI về quy kết — giữ nguyên làm lịch sử, không xóa: parent kiểm chứng độc lập CM-07-S-3 (~21:49) và cho rằng 3 luận cứ của CM-07-S-3 không còn đúng với code hiện tại — (1) s3d/s3f đã ghi "(chưa kể sai số phản ứng bấm tay)" + s3f đã có hướng dẫn bấm lại ngay tại chỗ; (2) "quãng đường dài hơn" / "tới đích" không tồn tại trong toàn bộ `src/`; (3) phủ định "(chưa có trong app)" đã đứng trước tên thiết bị ở tiêu đề b.1. Sai ở chỗ quy kết: các trạng thái đó là do V37 sửa (V37 bắt đầu ~21:20, đã sửa xong chuỗi WF-04 lúc parent grep ~21:49), không phải V34 — xem bằng chứng ở §7.1.

Phần chữ WF-04 còn thật để sửa: cụm "Thả viên bi" ở tiêu đề b.3 (`ExperimentWorkflows.ts:429`) + suggestedAction (`:435`) — viên bi SPH-0001 là instance tĩnh đặt trên bàn, không có máng để thả lăn, không có vạch đích; tiêu đề cũ kể chuyện một sự kiện không tồn tại. Đã sửa (13 dòng — xem bảng đếm §7.1; vượt cap 6 dòng, parent chấp nhận làm ngoại lệ ghi sổ ở V38): titleVi → 'Bước 3: Bấm giờ bằng tay và ghi nhận khoảng thời gian $\Delta t$'; titleEn → 'Step 3: Time the interval $\Delta t$ by hand'; suggestedActionVi → 'Bỏ qua việc thả bi — chỉ bấm giờ bằng tay trên đồng hồ bấm giây'; instruction b.3 (`:431`), concept (`:432`), hint s3b (`:455`), reason s3f (`:480`)/s3d (`:482`) + mirror vi/en. Script V37 §3 khóa trạng thái sau sửa.

Còn sót (để parent/Phiên 08 quyết, không tự mở rộng phạm vi): hint s3b (`:455`) vẫn còn "...rồi thả viên bi, bấm Dừng ở mốc kết thúc do em tự quy ước".

### 7.7 Bổ sung 3 của parent (KT-05 khoản (c) sai + chữ doc V36 tự mâu thuẫn)

**(1) KT-05 khoản (c) SAI — đã bỏ.** Định nghĩa KT-05 "CHỐT" ở Phiên 07 §1.3.3 có 1 khoản sai: (c) "nút panel thiếu chỉ báo focus". Parent grep xác nhận (đã kiểm lại): quy tắc toàn cục đã có từ Vòng 6 — `src/index.css:36–39` (`:focus-visible { outline: 3px solid #38bdf8; outline-offset: 2px; }`, comment "chỉ báo focus nhìn thấy trên mọi phần tử"), `main.tsx:3` import `./index.css`, grep `outline: none` toàn `src/` = 0. Nút panel ĐÃ có chỉ báo focus. KT-05 chỉ còn (a) status panel tay không có live region + (b) sự kiện tay rời rạc không có thông báo có chủ ý. Đã sửa: doc V37 §2 mục 19 (bỏ khoản (c), ghi đính chính kèm bằng chứng) + ghi chú đính chính bổ sung ở biên bản Phiên 06 §1.3.2 và biên bản Phiên 07 §1.3.3 (ghi chú, không sửa ngược nội dung gốc). Vòng gộp KT-04+KT-05 (#14) KHÔNG làm việc focus-visible.

**(2) Doc V36 tự mâu thuẫn về range cũ — đã sửa chữ.** Doc V36 nhắc range cũ `1730–1756` đúng 2 lần: `:75` (bảng, tự ghi "1 lần duy nhất") và `:79` (đoạn đính chính, cũng nhắc range này) — bảng tự mâu thuẫn; `:79` còn ghi header script V33 là "`:34–36`" (đúng là `:39–40` sau khi V37 thêm nhãn ảnh chụp vào header). Đã sửa chữ trong doc V36 cho khớp thực tế: `:75` → "nhắc ở đây 2 lần (bảng này + §2.6 dưới đây), cả 2 với tư cách là cái sai"; `:79` → "`:39–40`". Cùng sửa 3 tham chiếu "`:34`" còn sót trong báo cáo Kỹ thuật Phiên 07 (`03-ky-thuat.md:62, :64, :144`) thành "`:39–40`" (theo Phụ lục ĐÍNH CHÍNH 3). Không xóa nội dung đính chính. Check §7 script V36 vẫn kỳ vọng đúng 2 lần (xem §7.5) — khớp với doc sau sửa.

## 8. Battery toàn bộ (sau sửa §7.3/§7.4/§7.5)

Chạy lại toàn bộ `scripts/verify-*.ts` sau khi sửa: **73/73 script exit 0, 0 FAIL** (kỳ vọng 72–73; 73 gồm script V37 mới). Các script từng fail tạm thời trong vòng và nguyên nhân:

| Script | Fail tạm thời | Nguyên nhân / cách sửa |
|---|---|---|
| `verify-i18n` | exit 1 — `ERR_UNKNOWN_FILE_EXTENSION ".css"` (katex.min.css) | Import CSS thừa ở MathFormula (§7.3); đã bỏ |
| `verify-vong15-guide-expand` | exit 1 — cùng lỗi CSS (static import card `:25`) | Cùng sửa §7.3 |
| `verify-vong32-rotate-race` | exit 1 — fail dây chuyền qua sub-run `verify-i18n` | Kỳ vọng số liệu i18n cũ 256/0/2 trong script (§7.5); đã sửa thành 260/0/1 |
| `verify-vong33-a2-shelf` | exit 1 — fail dây chuyền qua sub-run V32/i18n | Cùng sửa §7.5 |
| `verify-vong34-wf04-honest` | 4 FAILED — 3 sub-run dây chuyền + 1 lock "cổng quang" | §7.5 (3 fail) + §7.4 (1 fail) |
| `verify-standard-equipment-module` | exit 1 | Cùng lỗi CSS qua chuỗi import card (LabViewport3D → card); đã xanh sau §7.3 |
| `verify-vong35-wf05-step1` | 92 PASSED, 1 FAILED — kỳ vọng i18n cũ 256/2 | Bổ sung 2 của parent (21:49): sửa kỳ vọng thành 260/1 theo mẫu V34 (§7.5) |
| `verify-vong36-kt02-s4` | 2 check lỗi thời — kỳ vọng i18n cũ 256/2 + check "doc nhắc range cũ đúng 1 lần" đếm được 2 | Bổ sung 2 của parent: sửa kỳ vọng i18n thành 260/1; check mentions thành đúng 2 lần (lần thứ 2 ở doc V36 `:79` là ghi chú đính chính do V37 thêm — hợp lệ, không xóa nội dung doc để vừa con số) |

**Lưu ý về fail "script cũ exit != 0" trong script V36 lúc 21:37:** parent chạy lại V32/V33/V34/V35 lúc 21:49 cho thấy chỉ còn V35 fail 1 (kỳ vọng i18n cũ) — các fail còn lại phần lớn là do chạy đúng lúc V37 đang sửa file giữa chừng (transient), không phải hồi quy sản phẩm; 71 check lõi KT-02/S-4 vẫn pass, tsc 0. Battery toàn bộ đã chạy lại từ đầu sau các sửa bổ sung A+B — xem kết quả cuối ở §0 (cập nhật sau khi battery chạy xong).

3 SKIP đã biết từ trước (KaTeX CSS trong tsx) nay không còn phát sinh thêm — script V37 §2b render card đầy đủ đã PASS thay vì SKIP sau sửa §7.3.

## 9. Việc chưa làm / việc còn lại cho parent

1. **Space "Quản lý dự án OpenLab 3D"** — nội dung cần đổi ở §6; parent áp dụng bằng công cụ của parent (V37 không có công cụ cập nhật space).
2. **PDF roadmap v2 §7** — **chờ parent, làm PDF v3 nếu cần** (cần artifact tool; nội dung lỗi thời đã liệt kê ở mục 14, §2).
3. **Cap 6 dòng chữ WF-04** — thực tế 13 dòng (9 workflow + 2 vi + 2 en — xem bảng đếm §7.1; 12 nếu không tính sửa case ở title b.1); parent CHẤP NHẬN vượt cap làm ngoại lệ ghi sổ (quyết ở V38, theo TQ-08-S-1 — nội dung chữ đúng, hoàn tác sẽ đưa lỗi dạy sai trở lại).
4. **Kiểm tay trên browser thật** — render S-18 qua `RichMathText` đã khóa bằng probe tsx (§2a/§2b của script V37), nhưng cảm nhận hiển thị thật (font KaTeX trong card) cần kiểm trên browser khi merge; tương tự chữ WF-04 mới trên UI thật.
5. **Phần code UD-07-S-1** (mở rộng bán kính cầm lại 20 cm / toast) — để vòng code sau, theo quyết định Phiên 07.
6. **Backlog tiếp theo** (Phiên 07 §2): V38 WF-15 → V39 N-2 → V40 WF-05 bước 2 → V41 A3 → V42 PHM → WF-11 (3 vòng) → WF-01 b.1 → KT-04+KT-05 gộp 1 vòng → rubric C-20 kèm ràng buộc S-17 → nhóm guard → S-9/S-10 → N-5b → cử chỉ kệ #19 → mô hình nhiệt #20.

## 10. Đính chính khác ghi nhận trong V37 (không thuộc 18 mục nhưng ảnh hưởng vòng sau)

- **Phiên 06 sai về key `phHcl`** (ghi "không thấy" — thực tế có 4 trúng: `vi.ts:1609`, `en.ts:1604`, `LabViewport3D.tsx:16078/:16083`): thuộc V38, chỉ ghi nhận ở đây, V38 phải đổi key.
- **UD-07-G-3 diễn đạt sai** ("S-17 vẫn đóng") — đã phán xử: S-17 MỞ (xem mục 5, §2).
- **Trùng nhãn N-1**: áp dụng quy ước tiền tố từ biên bản Phiên 07 (TQ-N-1 vs UD-N-1).
- **KT-02 + S-4 ĐÃ ĐÓNG ở tầng logic** (V36); **KT-05 định nghĩa lại, GỘP với KT-04** thành 1 vòng ở backlog #14.
- **UD-07-S-1** ghi vào tài liệu V37 trước (phần code để vòng code sau chạm nhánh grab quyết, chưa xếp số vòng).
- **S-18 phần 2** đã được kiểm độc lập 2 phiên; S-18 trong V37 là ngoại lệ đã chấp nhận ở Phiên 06, giới hạn chặt 1 import + 2 chỗ JSX display-only.
