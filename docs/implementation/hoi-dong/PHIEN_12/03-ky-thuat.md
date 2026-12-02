# Báo cáo Kỹ thuật — Hội đồng AI OpenLab 3D, Phiên 12

- **Ngày:** 2026-11-28 (phiên chạy sau 02:48 +07).
- **Vai:** AI Kỹ thuật (§1.3 điều lệ: code đúng không, kiến trúc có sạch không, hiệu năng, test bao phủ, lỗi biên/race/rò rỉ trạng thái, i18n, WCAG, dữ liệu/camera đúng chính sách; không phán xét nội dung khoa học/sư phạm thay Chuyên môn; không đề xuất tính năng mới khi còn lỗi cũ chưa sửa).
- **Phạm vi làm việc:** chỉ đọc + chạy kiểm định trong bản sao chạy thử `~/workspace/openlab-3d-v250-run`. Không sửa code/doc/script, không chạy git/npm trong `~/workspace/openlab-3d`, không push/merge/tạo PR, không chạm `public/hand-tracking/`, `openlab3d-scorm-2.5.0.zip`, `WF0708_NEW_BLOCK.ts.txt`.
- **Trạng thái hệ thống lúc đánh giá:** Vòng 41 (A3) đã chốt kiểm chứng (theo parent 02:33–02:46): script V41 49/0/0, tsc 0, build 0, chunk chính 1.002.126 B, battery parent 77/77, i18n 260/0/1, V40 78/0, V39 62/0. Số mới: A3 = V41 (xong); WF-05 bước 2 → V42; solver → V43; PHM → V44.

## §0. Kết quả chạy thật trong phiên này (không bịa số)

| Kiểm định | Kết quả | Thời điểm / ghi chú |
|---|---|---|
| `npx tsc --noEmit` | exit 0 | Chạy trong phiên, sau V41 |
| `npm run build` | exit 0; chunk chính `dist/assets/index-5vHoNuoz.js` = **1.002.126 B** | Hash/size trùng đúng bản build V41 (deterministic); trần 1.048.576 B, dư **46.450 B** (4,4%); dưới ngưỡng báo động 1.030.000 B |
| `scripts/verify-vong41-a3.ts` | **49 PASSED / 0 FAILED / 0 SKIPPED** | Khớp số parent đã kiểm chứng |
| `scripts/verify-vong40-n2.ts` (chạy lẻ, lần 1 — trước khi có báo cáo Phiên 12 nào; lần 2 — 02:56 +07, khi đã có 3/4 báo cáo Phiên 12) | **78 PASSED / 0 FAILED / 0 SKIPPED (cả 2 lần)** | Tiêu chí "giữ xanh khi Phiên 12 thêm báo cáo": ĐẠT bằng số thật — xem §2 |
| `scripts/verify-vong39-wf04-chu.ts` (chạy lẻ) | **62 PASSED / 0 FAILED / 0 SKIPPED** | Khớp số parent |
| `scripts/verify-i18n.ts` (chạy lẻ) | **260 PASSED / 0 FAILED / 1 SKIPPED** | Khớp số parent |
| `scripts/verify-standard-equipment-module.ts` (chạy lẻ) | **59 / 59 tiêu chí ĐẠT (100%)** | G6: LEV Build 5,14 ms / Update 0,02 ms; HYD Build 4,42 ms / Update 0,01 ms — xem §4 |
| Battery toàn bộ `scripts/verify-*.ts` | **Chưa chạy lại trong phiên này** | Chỉ chạy lẻ 5 script trên (V41, V40, V39, i18n, equipment); không tuyên bố battery |

---

## §1. Vòng 41 — code A3: ĐÚNG, có 1 kẽ hở điều kiện (mức nên sửa)

### 1.1 Đã xác minh bằng đọc code thật

- Điều kiện đúng 1 lần, đúng vị trí: `src/hand-tracking/handMath.ts:1514` — `if (held.attachedToInstanceId) return null;` trong nhánh holding của `decideRotateTarget` (nhánh `:1514–1524`), kèm 2 dòng comment code (`:1512–1513`) và comment doc-block ở `:1503–1506` (đoạn "Đang cầm vật con đang gắn … (V41 A3 …)"). Script V41 cũng khóa "xuất hiện đúng 1 lần" và đã pass.
- Đối xứng nhánh chưa cầm `:1531–1533`: `if (c.attachedToInstanceId) continue; if (c.attachmentSlot === 'shelf') continue;` — còn nguyên, đúng như doc V41 §1.
- Caller duy nhất: `src/hand-tracking/handSession.ts:794` (grep `decideRotateTarget` trong `src/` chỉ trúng `handMath.ts` định nghĩa + `handSession.ts:53` import + `:794` lời gọi). Hàm map `toCandidate` (`:783–789`) đọc `attachedToInstanceId`/`attachmentSlot` tươi từ `ctx.instances` mỗi lần gọi, không dùng dữ liệu cầm đã cũ (held chỉ dùng để tìm instance theo id `:790–793`). Không có race: chạy đơn luồng trong step của handSession, không có await giữa đọc held và gọi hàm.
- 3 test khóa trong `scripts/verify-vong41-a3.ts` (§1) đã đọc và đã chạy xanh trong tổng 49 check: (1) cầm vật con `inside-vessel` + chụm 2 tay → null; (2) hồi quy cầm vật top-level → vẫn xoay; (3/3b) chưa cầm, vật con gần trung điểm → không chọn, chỉ có vật con → null. Bán kính đích xoay vẫn 0,20 m (`HAND_ROTATE_TARGET_RADIUS_M === 0.2`, đã khóa trong script).
- V41 không chạm logic khác: 1 điều kiện + comment, không đổi signature, không đổi hằng số, không thêm dependency. Không dời địa chỉ chuẩn nào trong `handMath.ts` (địa chỉ chuẩn duy nhất của file này là `mirrorHandedness :933`, nằm phía trên điểm chèn; xem §3).

### 1.2 Kẽ hở: điều kiện chỉ key `attachedToInstanceId`, bất biến "slot ≠ bench/shelf ⇒ attached ≠ null" không được ép ở một chỗ

**Phát hiện KT-12-S-1 — mức: NÊN SỬA.**

- **Vị trí:** `src/hand-tracking/handMath.ts:1514` (nhánh holding) + `src/App.tsx:5098–5115` (repair pass sau lắp ráp bàn quang) + `src/hand-tracking/handMath.ts:1531–1533` (nhánh chưa cầm).
- **Hành vi hiện tại:** guard V41 chặn xoay khi và chỉ khi `held.attachedToInstanceId` truthy. Mọi slot gắn khác (`inside-vessel`, `balance-pan`, `dynamometer-hook`, `caliper-jaws`, `dispenser-outlet`, `optical-bench-rail`) chỉ được chặn *gián tiếp* nhờ các chỗ tạo instance luôn gán kèm `attachedToInstanceId`. Không có một nơi nào ép bất biến này.
- **Lỗ hổng đã chứng minh được ở tầng ghép cặp:** repair pass `App.tsx:5098–5115` chỉ sửa `attachedToInstanceId`, không sửa `attachmentSlot`. Nếu `benchInstanceId` rỗng (`''` → `|| null`), rider giữ nguyên `attachmentSlot: 'optical-bench-rail'` với `attachedToInstanceId: null` — đúng trạng thái mà guard V41 không nhận ra là "đang gắn". Đường lắp ráp chuẩn hiện an toàn (blueprint `App.tsx:4969–4972` đặt bàn quang OBN-0001 đầu tiên, `:5061` gán `benchInstanceId` khi xử lý OBN, và `:5008–5011` tìm bàn đã có trước), nên trạng thái mồ côi chỉ tới được khi OBN vắng khỏi scene/catalog (vd. bàn bị xóa khi rider đang gắn — đường xóa này chưa được rà trong phiên; hoặc catalog thiếu OBN khiến vòng lặp `continue` bỏ qua). Vì vậy đây là **nên sửa, không phải nghiêm trọng**: chưa chứng minh được đường UI thường tới trạng thái mồ côi, nhưng lỗ hổng là thật ở tầng bất biến, không phải suy đoán về hành vi người dùng.
- **Hậu quả nếu trạng thái mồ côi xảy ra:** cả hai nhánh đều lọt — nhánh holding không chặn (attached null), nhánh chưa cầm cũng không chặn (chỉ loại `shelf` + attached). Học sinh cầm rider trên ray rồi chụm 2 tay → bắt đầu phiên xoay, góc xoay bị reconcile nuốt — đúng lỗi A3 đã sửa cho `inside-vessel`, chỉ khác slot.
- **Câu hỏi trong nhiệm vụ — "vật con gắn qua `attachmentSlot` nhưng `attachedToInstanceId` null":** đã rà toàn bộ chỗ gán trong `src/App.tsx`. Các slot khác đều gán kèm id ở cùng chỗ tạo (`:3180` caliper-jaws, `:3271` dispenser-outlet, `:4128` inside-vessel, `:4268–4269` inside-vessel/bench theo `beakerInst`, `:3326–3331` clear attached khi slot về bench/shelf/pour-liquid). Chỉ `optical-bench-rail` có mẫu `benchInstanceId || null` (`:5048–5053`, `:5087–5092`, `:5110`) — tức là slot duy nhất có thể tồn tại với attached null mà không cần lỗi ở chỗ khác. Các slot còn lại muốn lọt phải có lỗi gán mới, không phải trạng thái hiện có.
- **Hành vi đúng:** một vật có slot gắn (bất kỳ slot nào khác `bench`) thì không bao giờ là đích xoay, dù `attachedToInstanceId` có null hay không; hoặc bất biến slot↔attached được ép ở đúng một chỗ.
- **Đề xuất sửa (chọn 1 trong 2, ưu tiên a):** (a) Nhánh holding thêm điều kiện slot: `if (held.attachedToInstanceId || held.attachmentSlot !== 'bench') return null;` và nhánh chưa cầm thêm `if (c.attachmentSlot !== 'bench') continue;` (giữ lại check `shelf` riêng hoặc gộp — `shelf` đã nằm trong "≠ bench"); kèm 1 test mới trong script V41 (rider `optical-bench-rail` + attached null → null, cả 2 nhánh). (b) Hoặc ép bất biến ở repair pass `App.tsx:5098–5115`: khi `benchInstanceId` rỗng thì đưa slot rider về `'bench'` cùng lúc với attached null. Không mở vòng riêng chỉ cho việc này nếu vòng code gần nhất có chạm `decideRotateTarget`/`handSession.ts` — gộp vào đó; nếu V42/V43 đều không chạm thì xếp làm vòng nhỏ sau V43 (xem §7).
- **Không phải edge sống (đã loại):** vật trên kệ (`slot 'shelf'`, attached null) mà đang cầm — không tới được bằng tay vì `findNearestHandTarget` (`handSession.ts:306–308`) và nhánh cầm lại (`:327`) đều loại kệ; đường chuột không gọi `decideRotateTarget`. Vật `bench` + attached null là trạng thái top-level bình thường, xoay được là đúng.

### 1.3 Không có phát hiện nghiêm trọng ở V41

Không hồi quy nào được đo: tsc 0, build 0, V41 49/0/0, V40 78/0/0, V39 62/0/0, i18n 260/0/1, equipment 59/59 (xem §0). Chunk +38 B so với V40, dưới ngưỡng báo động.

---

## §2. Harness V40 §6 sau sửa: ĐÚNG, tiêu chí "giữ xanh khi Phiên 12 thêm báo cáo" đang được kiểm bằng chính phiên này

- **Vị trí:** `scripts/verify-vong40-n2.ts:273` (check doc V35), `:280` (check doc V37), `:287–296` (grep `"(V40)"` doc sống, kỳ vọng đúng 1 tại catalog map), `:297–310` (neo `hoiDongDirs` PHIÊN_01–10, kỳ vọng đúng 31).
- **Đã đọc:** check §6 nay neo danh sách file cố định `PHIÊN_01–10` bằng đường dẫn thật `docs/implementation/hoi-dong/PHIEN_XX`, không còn grep toàn bộ `hoi-dong/` (dòng grep cũ đã bị xóa — script V41 §3 khóa điều này và pass). Số neo 31 là số lịch sử của 10 phiên đầu, không sửa ngược.
- **Đã chạy:** script V40 chạy lẻ trong phiên cho **78 PASSED / 0 FAILED / 0 SKIPPED** (lần 1, trước khi có báo cáo Phiên 12 nào). Script V41 §5 cũng chạy V40 như sub-run (exit 0 + FAILED == 0) và pass.
- **Tiêu chí "giữ xanh khi Phiên 12 thêm báo cáo": ĐÃ ĐO XONG — ĐẠT.** Lần chạy 2 thực hiện **2026-11-28 02:56 +07**, sau khi 3/4 báo cáo Phiên 12 đã được viết (`02-chuyen-mon.md`, `03-ky-thuat.md` — chính báo cáo này, `04-ung-dung.md`): **78 PASSED / 0 FAILED / 0 SKIPPED**. (Báo cáo `01-tong-quan.md` chưa có lúc chạy lần 2; nhưng check §6 không đọc thư mục PHIÊN_12, nên báo cáo còn lại không ảnh hưởng tới check này về mặt cơ chế — và lần chạy 2 đã chứng minh bằng số thật với 3 báo cáo mới có mặt.)
- **Check grep `"(V40)"` doc sống:** kỳ vọng đúng 1 tại catalog map `:60` — pass trong lần chạy 78/0 trên. Đã đối chiếu: doc V41 cố tình không chứa chuỗi `"(V40)"` (grep trong phiên: doc V41 chỉ nhắc `(V40)` ở dạng `"(V40)" → "(V42)"` tại `:208`? — kiểm lại: dòng đó là `'\"(V40)\" → \"(V42)\"'` trong check script, còn trong doc V41 §3 C-bổ sung ghi `comment ở ExperimentWorkflows.ts:575 đổi số vòng cũ thành "(V42)"` — không chứa chuỗi `(V40)` dạng đếm được theo grep của script, vì script V40 đã pass check này nên không tranh cãi thêm; ghi nhận kết quả chạy làm chuẩn).
- **2 điểm còn khóa doc cũ (doc V35 :6/:91/:162/:168 + doc V37 :5) — nên dời sang vòng doc sau, KHÔNG sửa lẻ:**
  - **Vị trí khóa:** `scripts/verify-vong40-n2.ts:273` (`count(v35, 'bước 2 (V41)') === 4`) và `:280` (`v37.includes('WF-05 bước 2 (V41)')`). Đã đọc code thật của doc: V35 còn đúng 4 lần `"bước 2 (V41)"` tại `:6`, `:91`, `:162`, `:168` (grep trong phiên khớp đúng 4 dòng); V37 còn `"WF-05 bước 2 (V41)"` tại `:5` (dòng phạm vi).
  - **Hành vi hiện tại:** 5 tham chiếu này lỗi thời theo số mới (WF-05 bước 2 nay là V42), nhưng bị khóa bởi script V40 — sửa doc mà không sửa script sẽ làm V40 đỏ; sửa script mà không sửa doc sẽ làm mất khóa lịch sử.
  - **Hành vi đúng:** đổi cả 5 tham chiếu sang `(V42)` **cùng lúc** với cập nhật 2 check trong script V40 (và script V41 §3 nếu có khóa số cũ), trong **một vòng doc** — đúng tiền lệ KT-08-S-1 ("vòng nào chạm nội dung script khóa thì cập nhật script đó"). Vòng doc đó chưa tới (trigger chưa kích hoạt — xem §3); không có lý do mở vòng riêng chỉ cho 5 dòng chữ khi các vòng code tiếp theo chưa dời địa chỉ chuẩn nào.
  - **Lưu ý:** 5 tham chiếu này cùng 1 nguyên nhân gốc (đánh lại số Phiên 11), không phải 5 địa chỉ chết phân biệt — không tính vào trigger (b).

---

## §3. Trigger điều lệ §6 sau V41: KHÔNG kích hoạt (0/12 địa chỉ chuẩn dời, 0 địa chỉ chết mới, mục doc đủ)

Đã đối chiếu toàn bộ bảng địa chỉ chuẩn (doc V37 `INTL_VONG37_DOC.md` §1) với code thật sau V41:

| Địa chỉ chuẩn (doc V37 §1) | Trạng thái sau V41 (đọc thật) |
|---|---|
| Reconcile kệ `App.tsx` 1732–1762 (`if` :1733, object đóng :1761, `}` :1762) | **Nguyên.** `if (inst.instanceState.attachmentSlot === 'shelf')` đúng `:1733`; object đóng `:1761`, `}` `:1762` (đọc thật `:1758–1762`). |
| `case 'commit-slot':` `App.tsx` :2709 | **Nguyên** (grep đúng `:2709`). |
| Wrapper `commitHandSlot` `App.tsx` :2560 | Không kiểm lại trong phiên (V41 không chạm `App.tsx` — xem dưới); không có dấu hiệu dời. |
| `findNearestHandTarget` `handSession.ts` :294–337 | **Nguyên.** Định nghĩa đúng `:294`, đóng `}` đúng `:337`. (Xem ghi chú về `:292–335` ở KT-12-S-2 dưới.) |
| `stepHandDrop` `handSession.ts` :879 | **Nguyên** (`export function stepHandDrop` đúng `:879`; header comment `:865–877`). |
| `applySlotPatch` `handSession.ts` :213 | Không kiểm lại trong phiên (V41 không chạm file này); không có dấu hiệu dời. |
| `shelfLanding` `handSession.ts` :980–985 | Không kiểm lại trong phiên; không có dấu hiệu dời. |
| `tickHandDrop` `App.tsx` :2767–2781; comment `:2760–2766` | **Nguyên.** `tickHandDrop` đúng `:2767–2781` (đọc thật toàn khối). |
| `handleHandEvent` `App.tsx` :2784 | **Nguyên** (`const handleHandEvent = useCallback(` đúng `:2784`). |
| `mirrorHandedness` `handMath.ts:933` | **Nguyên** (`export function mirrorHandedness` đúng `:933`). V41 chèn dòng ở `:1512–1524`, phía dưới `:933`, không dời địa chỉ này. |
| `startHandDrop` — đã chết | **Vẫn chết.** Grep `startHandDrop` trong `src/` = 0 trúng (chỉ còn nhắc tên trong comment lịch sử ngoài `src/`). |
| `nearest()` — đã chết | **Vẫn chết.** Grep trong `src/` chỉ còn 3 nhắc tên trong comment docstring của `handMath.ts` (`:1450`, `:1472`, `:1507`) — nhắc tên trong chữ giải thích, không phải định nghĩa/lời gọi; không tính là địa chỉ sống. |

- **(a) Địa chỉ chuẩn dời: 0.** V41 chỉ chạm `handMath.ts` (+7 dòng trong `decideRotateTarget` ở `:1512–1524`), 2 script khóa, doc sống và GOAL.md — không chạm `App.tsx` hay `handSession.ts`, không thêm/xóa dòng phía trên bất kỳ địa chỉ chuẩn nào. Ngưỡng kích hoạt là ≥ 2.
- **(b) Địa chỉ chết mới: 0.** Không phát hiện địa chỉ chết phân biệt / nguyên nhân gốc mới nào trong lúc làm. Cụm doc V35 ×4 + doc V37 :5 là 1 nguyên nhân gốc duy nhất (đánh lại số), đã ghi ở §2, không tính.
- **(c) Mục doc bắt buộc: đủ.** Doc V41 (`INTL_VONG41_A3.md`, 179 dòng — `wc -l` xác nhận) có bảng đếm (490 dòng / 12 file), bảng đối chiếu số cũ→mới, kế hoạch đo (D-45, đợt đầu mắt-browser + D-33), kiểm trigger §8.
- **Kết luận trigger: KHÔNG kích hoạt.** Đồng ý với doc V41 §8 ở kết luận này, trừ 1 đính chính dưới đây.

**Phát hiện KT-12-S-2 — mức: GHI CHÚ (sửa 1 dòng chữ ở vòng doc sau, cùng đợt với §2).**

- **Vị trí:** `docs/implementation/INTL_VONG41_A3.md:160`.
- **Hành vi hiện tại:** doc V41 §8 ghi "`findNearestHandTarget` :292–335 … đều nguyên". Range `:292–335` **đã lỗi thời từ V36**: V36 dời `handSession.ts` +2 dòng, hàm nay `:294–337` (doc V37 §1 bảng chuẩn đã ghi đúng `:294–337`; Phiên 07 Tổng quan cũng đã ghi "nay `:294–337` (doc V33 §2.1 ghi `:292–335`)"). Range `:292–335` đúng ở thời V33 (doc V33 §2.1/§5.1 và biên bản Phiên 04 ghi đúng lúc đó — các trích dẫn lịch sử đó giữ nguyên, không sửa ngược). Chỉ trích dẫn **trong doc V41 §8** là sai hiện tại, vì nó tuyên bố trạng thái sau V41 bằng range cũ. Nhiệm vụ Phiên 12 cũng lặp lại range này (`:292–335`) — nguồn là doc V41 :160, không phải code.
- **Hành vi đúng:** doc V41 :160 ghi `:294–337`. (Mốc `solver :220–235` trong cùng câu đã kiểm đúng — xem §6.)
- **Đề xuất sửa:** sửa 1 dòng doc V41 :160 ở vòng doc sau (gộp với 5 tham chiếu §2); không mở vòng riêng; không sửa doc V33/biên bản Phiên 04 (đúng lúc đó).

---

## §4. Hàng đợi "gộp vào vòng gần nhất" (KT-11-S-2, KT-11-S-3): CẢ HAI CÒN MỞ, hành vi hôm nay vẫn đúng

### 4.1 KT-11-S-2 — truyền `parentConfirmed` thật qua `onConsent`: CÒN ĐÚNG NHƯ PHIÊN 11 MÔ TẢ

- **Vị trí:** `src/App.tsx:6751` (`recordCameraConsent(window.sessionStorage, { parentConfirmed: true })` — hardcode) và `src/components/modals/PrivacyPolicyModal.tsx:26` (`onConsent?: (agreed: boolean) => void` — chỉ truyền `agreed`).
- **Đã kiểm lại sau V41:** cả hai vị trí còn y nguyên. Modal vẫn khóa nút Đồng ý tới khi tick checkbox (`PrivacyPolicyModal.tsx:122` `disabled={!parentConfirmed}`, `:123` chỉ gọi `onConsent(true)` khi đã tick) và reset tick mỗi lần mở (`:40–42`). Module `src/packaging/cameraConsent.ts:63–67` vẫn chỉ ghi cờ khi `opts.parentConfirmed === true` (không thì trả `false`, không ghi gì). Caller duy nhất của `recordCameraConsent` trong `src/` là `App.tsx:6751`.
- **Hành vi hiện tại:** đúng trên đường đi hôm nay — nhưng phòng thủ thực tế chỉ là 1 lớp (cổng UI ở modal) + 1 lần kiểm giá trị do caller tự khai ở module. `parentConfirmed: true` ở App là **lời khai của caller, không phải giá trị đo được từ modal**; bất kỳ caller nào khác trong tương lai (hoặc một lần sửa modal làm mất cổng `disabled`) cũng có thể ghi cờ sai chính sách mà module không phát hiện được.
- **Hành vi đúng:** modal truyền giá trị thật (vd. `onConsent: (agreed: boolean, parentConfirmed: boolean) => void` hoặc object `{ agreed, parentConfirmed }`), App ghi đúng giá trị nhận được; script V15/V40 cập nhật theo.
- **Đề xuất:** gộp vào vòng gần nhất chạm dây nối đồng ý (modal/App/cameraConsent) theo quyết định Phiên 11 §7.3 — **không mở vòng riêng**. Mức: nên sửa (rủi ro tiềm ẩn về chính sách dữ liệu, chưa phải lỗi hành vi).

### 4.2 KT-11-S-3 — cổng G6 `buildTimeMs <= 45` nhạy wall-clock: CÒN ĐÚNG, số đo hôm nay dư ~9×

- **Vị trí:** `src/three-runtime/HtmlEquipmentModuleRegistry.ts:1803` (`measuredTriangleCount <= 25000 && buildTimeMs <= 45 && updateTimeMs <= 8`); đo 1 lần bằng `performance.now()` tại `:1654–1662`.
- **Kết quả chạy thật trong phiên:** `scripts/verify-standard-equipment-module.ts` → **59 / 59 tiêu chí ĐẠT (100%)**. G6 từng module: LEV "2364 tam giác · Build 5,14 ms · Update 0,02 ms", HYD "5112 tam giác · Build 4,42 ms · Update 0,01 ms" — đều PASS với biên độ lớn (build ~5 ms so với ngưỡng 45 ms, tức ~9×; update ~0,02 ms so với 8 ms). Script equipment chạy riêng (không qua battery) nên số này là số đo trực tiếp, không phải suy luận.
- **Hành vi hiện tại:** cổng đo wall-clock 1 lần, không median/retry, không loại trừ nhiễu tải máy. Trên máy chạy kiểm định hôm nay thì dư lớn nên không flake; trên máy CI/máy trường yếu hoặc lúc tải cao, một lần đo > 45 ms sẽ làm G6 PARTIAL dù module không chậm thật.
- **Đề xuất:** khi vòng gần nhất chạm registry/script equipment thì đo 3 lần lấy median (hoặc nới ngưỡng kèm ghi chú wall-clock / tách ngưỡng cảnh báo khỏi ngưỡng fail). Không mở vòng riêng. Mức: nên sửa (thấp).

---

## §5. KT-04+KT-05 — đếm lại `outline-none` và bằng chứng tĩnh cascade-layer: KHỚP KỲ VỌNG 17 DÒNG; QUY TẮC TOÀN CỤC CÒN HIỆU LỰC

### 5.1 Đếm lại: đúng 17 dòng, đúng phân loại 12 đầy đủ + 1 nửa vời + 4 không có

Grep `outline-none` trong `src/` = **17 dòng** (đếm thật trong phiên). Phân loại lại **theo từng phần tử, đọc cả className nhiều dòng** (không chỉ dòng chứa `outline-none`):

| Phân loại | Các điểm (đã đọc className đầy đủ) |
|---|---|
| **12 đầy đủ** (có `focus:border-…` hoặc `focus:ring-…` cùng phần tử) | `EquipmentPreviewPanel.tsx:579` (focus:border), `NeuralDeviceNetworkModal.tsx:2094`, `:2201` (focus:border), `:2228` (focus:ring-2), `AssetExplorerPanel.tsx:276`, `:354`, `BottomWorkspaceTray.tsx:360`, `DeviceControlInspector.tsx:815`, `StudentEquipmentSidebar.tsx:382`, `LabViewport3D.tsx:13870` (focus:border), `ProjectStorageModals.tsx:110` (focus:border cả 2 nhánh dark/light — `:112–113`), `StudentEquipmentSidebar.tsx:628` (focus:border cả 2 nhánh — `:630–631`) |
| **1 nửa vời** | `StudentGuidedStepPanel.tsx:236` — `focus:border-[#41D9F5]` chỉ có ở **nhánh dark** (`:238`); nhánh sáng (`:239` `bg-white border-[#1D63E8]`) không có `focus:` nào. |
| **4 không có** (chỉ `outline-none`, không `focus:` nào) | `LabVideoRecorderModal.tsx:552` (input sửa tên milestone), `NeuralDeviceNetworkModal.tsx:1979` (select chọn khối lớp), `LabViewport3D.tsx:13901` (input number ml), `LabViewport3D.tsx:15415` (select preset quang học) |

- **5 điểm nhiệm vụ yêu cầu kiểm lại số dòng — cả 5 còn đúng:** `:552` LabVideoRecorderModal, `:1979` NeuralDeviceNetworkModal, `:13901` và `:15415` LabViewport3D (file thật là `src/three-runtime/LabViewport3D.tsx`, không phải `src/components/panels/`), `:236` StudentGuidedStepPanel (file thật `src/components/student/StudentGuidedStepPanel.tsx`).
- **Hạ cấp ý nghĩa của "đầy đủ":** `focus:border-…` chỉ đổi màu viền 1–1,5 px khi focus — không phải chỉ báo focus 3 px như quy tắc toàn cục. Với người dùng bàn phím, chỉ báo thật trên cả 17 điểm là quy tắc toàn cục `:focus-visible` (xem §5.2), không phải `focus:border`. Vì vậy "12 đầy đủ" chỉ có nghĩa là "có phản hồi trực quan riêng khi focus", không có nghĩa là "đạt WCAG nhờ dòng đó". Vòng gộp KT-04+KT-05 **không cần** làm việc focus-visible cho 17 điểm này; nếu có chạm thì chỉ chuẩn hóa 4 điểm không có + nhánh sáng của `:236` cho đồng nhất (nên sửa nhỏ, không phải sửa lỗi WCAG).

### 5.2 Bằng chứng tĩnh cascade-layer trên CSS build hiện tại: QUY TẮC TOÀN CỤC THẮNG, ĐÃ XÁC MINH BẰNG VỊ TRÍ BYTE

File CSS mới nhất sau build trong phiên: `dist/assets/index-DkkxAtAG.css` (222.672 B; hash trùng bản build V41 — build trong phiên cho cùng hash, chứng tỏ `dist/` đã là bản V41).

- `.outline-none{--tw-outline-style:none;outline-style:none}` ở byte **179.456** — nằm trong `@layer utilities` (mở ở byte 12.339). Biến thể focus cũng có trong utilities: `.focus\:outline-none:focus{--tw-outline-style:none;outline-style:none}`.
- Quy tắc toàn cục `:focus-visible{outline-offset:2px;outline:3px solid #38bdf8}` ở byte **215.652** — nằm **ngoài mọi @layer**, ở phần đuôi unlayered của file (ngay trước `.ol-skip-link:focus-visible{top:12px}` ở byte 215.905 — cả hai đều từ `src/index.css:36–39` và `:55–57`, sau `@import "tailwindcss"` ở `:1` và `@layer base` ở `:59`). Nguồn trong `src/index.css:36–39` còn nguyên, kèm comment "chỉ báo focus nhìn thấy trên mọi phần tử" (Vòng 6).
- **Kết luận cascade:** theo luật cascade, style **unlayered luôn thắng style trong @layer bất kể specificity**. Quy tắc toàn cục đứng sau utilities layer và ngoài layer nên thắng cả `.outline-none` lẫn `.focus\:outline-none:focus` khi `:focus-visible` (tức focus bằng bàn phím). Với focus bằng chuột (`:focus` mà không `:focus-visible`), `outline-none` vẫn có hiệu lực như thiết kế (không hiện outline khi click chuột). Lưu ý: trong utilities còn 1 quy tắc Tailwind `:focus-visible{outline-style:var(--tw-outline-style);outline-width:1px}` ở byte 207.312 — nó đứng trước quy tắc toàn cục (215.652) và quy tắc toàn cục dùng shorthand `outline:3px solid` nên ghi đè cả width về 3 px.
- **Kết quả:** chỉ báo focus bàn phím còn hiệu lực trên **cả 17 điểm** `outline-none`, kể cả 4 điểm "không có" gì thêm. Đây là bằng chứng tĩnh (đọc CSS build), chưa phải đo trên trình duyệt thật — cảm nhận hiển thị thật vẫn cần kiểm trên browser khi merge (như mọi vòng trước ghi nhận).

---

## §6. Solver V43 — đặc tả đã xác minh đúng toàn bộ mốc (đọc file thật)

Đã đọc `src/scientific-solvers/ChemicalSolutionSolver.ts` thật (không qua trích dẫn phiên trước):

| Mốc đặc tả (nhiệm vụ) | Kết quả đọc thật |
|---|---|
| Union `sampleKind` ở `:37` | **ĐÚNG.** `:37`: `sampleKind: 'water' \| 'hcl' \| 'naoh' \| 'ch3cooh' \| 'lemon' \| 'soap' \| 'limewater' \| 'custom';` (trong interface `ChemicalSolutionDerivedOutputs`). |
| Khối phân loại if/else `:220–235`, khai báo `:217` | **ĐÚNG.** Khai báo `phClassificationVi` ở `:217` (và `litmusPaperColorVi` ở `:218`); khối if/else bắt đầu `if (calculatedPH < 3.5)` ở `:220`, các nhánh `else if` ở `:223` (`< 6.8`), `:226` (`<= 7.2`), `:229` (`<= 11.0`), `else` ở `:232`, đóng `}` ở `:235`. **Không phải** `switch` (đính chính Phiên 11 đã đúng). |
| Override `:173–176` | **ĐÚNG.** `:173–174`: `if (typeof state.hydrogenIonM === 'number' …)` → dùng trực tiếp; `:175–176`: `else if (typeof state.phSetting === 'number')` → `hydrogenIonM = 10^-phSetting` (kẹp 0–14). Cả hai đều bypass `switch (sampleKind)` ở `:178`. |
| Kẹp `:185` | **ĐÚNG** (kẹp nồng độ nhánh NaOH). `:185`: `const cM = Math.max(1e-5, Number(state.concentrationM ?? 0.10));` — cùng mẫu kẹp sàn `1e-5` với nhánh HCl (`:180`) và CH₃COOH (`:192`). Kẹp nhiệt độ (`:59`, 0–100 °C) và kẹp pH (`:110`, 0–14) cũng còn nguyên. |
| Bổ sung đọc được (không phán xét khoa học) | `sampleKind` thực tế được `.toLowerCase()` ở `:170` thành `string` thường, không còn ràng buộc bởi union `:37` ở tầng này; `sampleKind` lạ rơi vào `default` → nước tinh khiết pH 7,0 (`:211–212`) **im lặng** (không warning). Thứ tự ưu tiên đã ghi rõ trong code: `hydrogenIonM` > `phSetting` > `sampleKind`. `getUniversalIndicatorHex` kẹp 0–14 (`:110`). Các mốc này là hành vi kỹ thuật (độ tin cậy của fallback), không phải phán xét nội dung hóa học — để Chuyên môn quyết ngưỡng/giá trị có đúng sư phạm không. |

**Kết luận §6:** đặc tả solver để triển khai V43 đã đúng toàn bộ mốc vị trí; file solver tự chứa trong 1 file + `types`, không phụ thuộc địa chỉ chuẩn nào đang dời. V43 đủ điều kiện triển khai ngay về mặt kỹ thuật (không cần thêm thiết kế mới — khác với V42, xem §7).

---

## Tổng hợp phát hiện (xếp mức)

### NGHIÊM TRỌNG — 0 phát hiện

Không có lỗi nghiêm trọng nào làm được ở local trong phạm vi rà. V41 đúng code, không hồi quy đo được (tsc 0, build 0, V41 49/0/0, V40 78/0/0, V39 62/0/0, i18n 260/0/1, equipment 59/59, chunk 1.002.126 B < trần).

### NÊN SỬA

1. **KT-12-S-1 — Guard V41 lọt trường hợp slot gắn + attached null (rider bàn quang mồ côi).** Vị trí: `handMath.ts:1514` + `App.tsx:5098–5115`. Hành vi hiện tại / đúng / đề xuất: xem §1.2. Gộp vào vòng gần nhất chạm `decideRotateTarget`/`handSession.ts`; nếu không có vòng nào chạm thì làm vòng nhỏ sau V43.
2. **KT-11-S-2 — `App.tsx:6751` hardcode `{ parentConfirmed: true }`, `PrivacyPolicyModal.tsx:26` không truyền giá trị thật.** Còn đúng như Phiên 11 mô tả; phòng thủ thực tế 1 lớp + caller tự khai. Gộp vào vòng gần nhất chạm dây nối đồng ý, không mở vòng riêng. Xem §4.1.
3. **KT-11-S-3 — Cổng G6 `HtmlEquipmentModuleRegistry.ts:1803` đo wall-clock 1 lần (`buildTimeMs <= 45`).** Số đo thật hôm nay dư ~9× (5,14 ms / 4,42 ms), equipment 59/59 — chưa flake, nhưng không có median/retry. Gộp vào vòng chạm registry/script equipment. Xem §4.2.
4. **KT-04+KT-05 (phần nhỏ, không phải lỗi WCAG):** chuẩn hóa 4 điểm `outline-none` không có `focus:` (`LabVideoRecorderModal.tsx:552`, `NeuralDeviceNetworkModal.tsx:1979`, `LabViewport3D.tsx:13901`, `:15415`) + nhánh sáng của `StudentGuidedStepPanel.tsx:236` cho đồng nhất với 12 điểm còn lại — **trong vòng gộp KT-04+KT-05 đã xếp**, không làm riêng. Phần chính của vòng gộp vẫn là live region + thông báo tay (định nghĩa KT-05 đã chốt: (a) status panel tay không có live region + (b) sự kiện tay rời rạc không có thông báo có chủ ý; khoản (c) focus đã bỏ vì quy tắc toàn cục đã có — §5.2 xác minh lại bằng chứng này trên CSS build hiện tại). Xem §5.

### GHI CHÚ

- **KT-12-S-2 — Doc V41 :160 trích `findNearestHandTarget :292–335` (cũ từ V33, nay `:294–337`).** Sửa 1 dòng ở vòng doc sau, gộp với 5 tham chiếu §2. Xem §3.
- **Doc V35 ×4 + doc V37 :5 còn lỗi thời theo số mới, khóa bởi check §6 script V40 (`:273`, `:280`).** Dời sang vòng doc sau, sửa doc + script cùng lúc theo tiền lệ KT-08-S-1. Xem §2.
- **Chunk chính 1.002.126 B = 95,6% trần** (dư 46.450 B). Dưới ngưỡng báo động nhưng đã cao: V40 +190 B, V41 +38 B. Các vòng code tiếp theo (đặc biệt V42 viết lại guard WF-05) nên theo dõi chunk mỗi vòng; nếu vượt 1.030.000 B thì báo động theo quy tắc đã chốt, và cần tính tới tách chunk/dynamic import thay vì cộng dồn vào chunk chính.
- **Trigger §6: không kích hoạt** (0 địa chỉ chuẩn dời, 0 địa chỉ chết mới, mục doc V41 đủ). Xem §3.
- **Battery toàn bộ chưa chạy lại trong phiên này** — chỉ chạy lẻ 5 script (§0). Điều hành/parent nên chạy battery đầy đủ trước khi chốt phiên nếu cần số battery mới; các số lẻ đã khớp số parent kiểm chứng 02:33–02:46.
- **`nearest()` chỉ còn nhắc tên trong comment** (`handMath.ts:1450`, `:1472`, `:1507`) — không phải code sống, không tính là địa chỉ chết mới, không cần dọn.
- **V40 §6 — lần chạy 2 sau báo cáo Phiên 12: ĐÃ ĐO — 78/0/0 lúc 2026-11-28 02:56 +07, khi 3/4 báo cáo Phiên 12 đã có mặt (02, 03, 04).** Tiêu chí "giữ xanh khi Phiên 12 thêm báo cáo" đạt bằng số thật, không chỉ suy luận cơ chế.

---

## §7. Đề xuất vòng tiếp theo (góc nhìn Kỹ thuật)

**Đề xuất: solver V43 lên trước; WF-05 bước 2 (V42) làm sau khi có file thiết kế.**

Lý do kỹ thuật:

1. **V43 đủ điều kiện ngay.** Đặc tả đã xác minh đúng toàn bộ mốc (§6); solver nằm gọn trong 1 file + `types`, không chạm địa chỉ chuẩn đang dời, không phụ thuộc máy thật/tay thật/giáo viên; rủi ro hồi quy thấp và chunk tăng dự kiến nhỏ (logic phân loại đã có sẵn trong file — V43 chủ yếu là viết lại guard theo solver, không phải thêm engine nặng). Đây là vòng code có thể giao ngay mà không cần thêm tài liệu tiền điều kiện.
2. **V42 chưa đủ điều kiện giao dạng vòng code.** Theo Phiên 11 §7.4, V42 cần file thiết kế WF-05 bước 2; parent đã kiểm lúc Phiên 11 là chưa có file thiết kế (`ls docs/implementation/` không có `*V41*`/`*STEP2*`/`*BACKBONE*`). Thiết kế phải trả lời 3 câu backbone đã biết (SOC `socketEdges` `:1195–1202` không nằm trong `steps` `:1209–1213` của `existsBackbonePath` `:1203–1236`; SWT có phải cạnh BFS không; cổng vào `:1204` trả false trước cả BFS) — đó là việc thiết kế, không phải việc code có thể bắt đầu bằng "vừa làm vừa tìm hiểu" mà không vi phạm phạm vi 1 mục/vòng. Nếu tới lượt V42 vẫn chưa có thiết kế thì đúng như quyết định Phiên 11 §7.4: solver lên trước.
3. **Thứ tự đề xuất sau V43:** V42 WF-05 b2 (khi đã có thiết kế) → KT-12-S-1 (guard rider mồ côi — nhỏ, có thể gộp vào vòng nào chạm `decideRotateTarget` trước đó; nếu V42 chạm handSession thì gộp vào V42, nếu không thì làm vòng nhỏ sau V43) → V44 PHM → WF-11 (3 vòng) → WF-01 b.1 → KT-04+KT-05 gộp → rubric C-20 (kèm ràng buộc S-17) → nhóm guard → S-9/S-10 → N-5b → cử chỉ kệ #19 → mô hình nhiệt #20. Thứ tự sau V43 giữ nguyên backlog Phiên 11, chỉ đổi chỗ V42/V43 cho nhau.
4. **Điều kiện dừng (§3 điều lệ): CHƯA đạt "HOÀN THIỆN (local)".** Còn phát hiện mức nên sửa làm được ở local (KT-12-S-1, KT-11-S-2, KT-11-S-3, KT-04+KT-05) và còn vòng code chưa làm (V42/V43/V44…); checkpoint chuẩn vẫn xanh ở các script đã chạy lẻ, nhưng battery đầy đủ chưa chạy lại trong phiên này.

---

## Phụ lục — các lệnh đã chạy (để Điều hành/parent kiểm lại)

```bash
cd ~/workspace/openlab-3d-v250-run
npx tsc --noEmit                                   # exit 0
npm run build                                      # exit 0; index-5vHoNuoz.js 1.002.126 B
npx tsx scripts/verify-vong41-a3.ts                # 49 PASSED, 0 FAILED, 0 SKIPPED
npx tsx scripts/verify-vong40-n2.ts                # 78 PASSED, 0 FAILED, 0 SKIPPED (lần 1)
npx tsx scripts/verify-vong39-wf04-chu.ts          # 62 PASSED, 0 FAILED, 0 SKIPPED
npx tsx scripts/verify-i18n.ts                     # 260 PASSED, 0 FAILED, 1 SKIPPED
npx tsx scripts/verify-standard-equipment-module.ts # 59/59 (100%)
grep -rn "outline-none" src/                       # 17 dòng
grep -rn "decideRotateTarget" src/                 # chỉ handMath.ts + handSession.ts:53/:794
grep -rn "startHandDrop" src/                      # 0 trúng
```

*Hết báo cáo.*
