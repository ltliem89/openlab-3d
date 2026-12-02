# BÁO CÁO AI TỔNG QUAN — Hội đồng AI cải tiến OpenLab 3D, Phiên 03

**Ngày đánh giá:** 2026-11-27 (tối, sau Vòng 32)
**Phạm vi:** bản sao chạy thử `~/workspace/openlab-3d-v250-run` (v2.5.0 + Vòng 1–32 + Iron Man GĐ1–GĐ5)
**Trạng thái hệ thống lúc đánh giá (theo parent đã kiểm chứng, tôi không chạy lại battery):** tsc 0, build 0, 68/68 script verify exit 0, 0 FAIL, 3 SKIP (KaTeX CSS tsx), chunk chính 997.064 B (trần 1.048.576 B, dư 51.512 B / ~4,9%; +4.950 B so với trước V32). Cách trích dẫn tổng PASS theo chốt Phiên 02 §0: chỉ "68/68 script exit 0, 0 FAIL" — **không dùng 3.049/3.103**.
**Tài liệu đã đọc:** điều lệ `HOI_DONG_AI_OPENLAB.md` (§1.1), `hoi-dong/PHIEN_02/05-dieu-hanh-quyet-dinh.md` (toàn bộ), `hoi-dong/PHIEN_02/01-tong-quan.md` (báo cáo của tôi phiên trước — rà lại từ đầu), `INTL_VONG32_KT01_ROTATE_YAW.md`, `INTL_VONG32_ROTATE_RACE_DESIGN.md`. Đối chiếu code thật tại mọi điểm nghi ngờ: `src/hand-tracking/handSession.ts` (đọc toàn bộ 967 dòng), `src/App.tsx` vùng vỏ mỏng `:2502–:2899` + grep toàn file, `src/hand-tracking/handMath.ts` (`decideRotateTarget` `:1505–:1545`, `HAND_ROTATE_SIGN :1449`), `docs/implementation/HAND_ROADMAP_IRONMAN.md` (đọc toàn bộ 521 dòng), `INTL_VONG29_HAND_DROP_LANDING.md`, `HAND_GD5_PULL_APART.md`, `HAND_GD5_ROTATE.md`, `HAND_GD5_ROTATE_PULL_DESIGN.md`, `INTL_VONG31_HAND_GAUZE_DROP.md`, `GOAL.md` (đọc đầu file).

**Kết luận tổng thể trước:** Vòng 32 làm đúng và đủ những gì Phiên 02 giao: race xoay/cầm đã được diệt **theo cấu trúc** ở tầng logic (commit tách trường + reducer thuần), thứ tự đáp tay 5 tầng còn nguyên vẹn sau refactor, và tôi **không tìm thấy lỗi code mới nào do Vòng 32 gây ra**. KT-01 (+ A4 gộp) đã đóng ở tầng logic; A1 vẫn đóng. Nhưng Vòng 32 là refactor lớn nhất từ trước tới nay đối với đường tay (~710 dòng `handleHandEvent` cũ chuyển thành module mới + vỏ mỏng), và nó gây ra **một đợt drift mới ở tầng tài liệu**: mọi doc vòng cũ mô tả logic tay bằng địa chỉ `App.tsx` nay đều trỏ sai — kể cả **đặc tả V33 trong chính biên bản Phiên 02 §4** (trỏ `nearest()` ở `App.tsx:2539–2572`, nay không còn tồn tại). Đây là phát hiện nghiêm trọng nhất của phiên này — nghiêm trọng về nhất quán tài liệu, không phải lỗi code — vì nó đe dọa trực tiếp vòng triển khai kế tiếp. Song song đó, checklist doc §5.4 (cơ chế mới của Phiên 02) chỉ được thực thi **một phần**: roadmap đã cập nhật header/§5/§8.1 nhưng §1.1/§2.3/§3.2/§9 vẫn mô tả kiến trúc cũ như trạng thái hiện tại. Điều kiện dừng §3 của điều lệ **chưa đạt**: còn 01 phát hiện nghiêm trọng (drift do V32, làm được ở local, doc-only) + nhiều mục nên sửa.

---

## NGHIÊM TRỌNG

### 1. Refactor V32 làm lệch toàn bộ hệ địa chỉ file:dòng của logic tay trong doc cũ — kể cả đặc tả V33 trong biên bản Phiên 02 §4

- **Vị trí:** `docs/implementation/INTL_VONG29_HAND_DROP_LANDING.md:32–35`, `HAND_GD5_PULL_APART.md:23,62–65`, `INTL_VONG31_HAND_GAUZE_DROP.md:27`, `HAND_GD5_ROTATE.md:46,182–186`, `HAND_GD5_ROTATE_PULL_DESIGN.md:42,253,305–309,410`, `INTL_VONG32_ROTATE_RACE_DESIGN.md:383` (§8, bảng bản đồ), `hoi-dong/PHIEN_02/05-dieu-hanh-quyet-dinh.md` §4 (đặc tả V33), `HAND_ROADMAP_IRONMAN.md` §1.1/§2.3/§3.2/§9.
- **Bằng chứng code thật (tôi tự grep + đọc lại sau Vòng 32):**
  - `startHandDrop`, `dropStep`, `commitHandRotation`, `evaluatePullTransition`, `handGrabRef`, `handRotateRef`, `handLastReleasedRef` đã **biến mất khỏi `src/App.tsx`** (grep chỉ còn 4 dòng comment nhắc tên: `:327`, `:1478`, `:2541`, `:2584`). Logic nay ở `src/hand-tracking/handSession.ts` (reducer `applyHandEvent`, `stepHandDrop`, `createHandDropSession`, `findNearestHandTarget`, `evaluatePull`) + vỏ mỏng App.tsx `:2502–:2820`.
  - Doc V29 §2.2 (`:32–35`) vẫn viết "`startHandDrop` (`src/App.tsx`)" + thứ tự **3 tầng** "verdict ống đong > R10 > hành vi cũ" — nay code là **5 tầng** (xem Kiểm tra đã đạt dưới).
  - Doc V30a `:23` (bảng file đã đổi) vẫn ghi `handGrabRef` thêm trường `:327–350`, `requestHandRedockVerdict` + `evaluatePullTransition` trong `handleHandEvent` `:2565–2700`, `startHandDrop` `:2735–2880`, nhánh grab `:2888–2920`, move `:2950–2956`, release `:2982–3015`, listener `:3056–3083` — **toàn bộ dãy số này nay trỏ sai chỗ** (vùng đó nay là vỏ mỏng + `handleKeyMove`). §2 `:62–65` vẫn ghi **4 tầng** (thiếu verdict lưới).
  - Doc V31 `:27` (bảng file đã đổi) vẫn mô tả 5 bước sửa trong `startHandDrop` ở App.tsx — hàm đã không còn; logic nay ở `createHandDropSession` (`handSession.ts:419–468`) + `stepHandDrop` (nhánh landed).
  - `HAND_GD5_ROTATE.md:46` vẫn ghi App.tsx import `decideRotateTarget` (`:170`) + `handRotateRef` (`:362–376`) + `commitHandRotation` (`:2900–2943`) + nhánh rotate (`:3085–3178`) — tất cả đã chuyển/gone; `:182–186` ghi reconcile `inside-vessel :2074–2100`, `balance-pan :1997–2031`, `caliper-jaws :2033–2075` — nay reconcile nằm ở `~:1966–2043` (`balance-pan :1966`, `caliper-jaws :1998–2001`, `inside-vessel :2040–2043`), lệch ~30–60 dòng.
  - Thiết kế GĐ5 §3.2 (`:253`) vẫn mô tả dock lại bằng "slot cũ + đích cũ", §3.5 (`:305–309`) vẫn mô tả **một kênh verdict duy nhất** ("mở rộng kênh `openlab:hand-drop-verdict`"), §1.1 (`:42`) vẫn ghi App `startHandDrop` (`~:2511`), §5.2 (`:410`) vẫn ghi "`startHandDrop` là đường rơi của mọi lần buông" — nay có **3 cơ chế verdict** (event ống đong, event gắn lại, gọi trực tiếp hàm thuần lưới trong reducer) + đường rơi là `stepHandDrop` + vỏ rAF `tickHandDrop` (App.tsx `:2746`).
  - Bảng bản đồ §8 của chính doc thiết kế V32 (`INTL_VONG32_ROTATE_RACE_DESIGN.md:383` trở đi) liệt kê `handleHandEvent App.tsx:2533–3237`, `nearest() :2539–2572`, `evaluatePullTransition :2611–2700`, `startHandDrop+dropStep :2702–2951`, `commitHandRotation :2959–2992`, nhánh move `:3044–3090`, nhánh rotate `:3147–3235`, 3 ref `:331–376`, `handleKeyMove :3299–3338` — toàn bộ đã lỗi thời ngay sau khi vòng code xong (doc thiết kế là ảnh chụp lúc thiết kế, nhưng bảng này được ghi là "dùng để đối chiếu lúc code" nên người đọc sau sẽ theo sai).
  - **Nặng nhất:** đặc tả V33 trong biên bản Phiên 02 §4 vẫn viết "Sửa `nearest()` (App.tsx:2539–2572)" và "kiểm tra cơ chế này có sống sót qua reconcile nhánh kệ (`App.tsx:1766–1793`) hay không". Cả hai địa chỉ đều đã chết: `nearest()` nay là `findNearestHandTarget` (`handSession.ts:260–303`), và reconcile nhánh kệ đã dời khỏi `:1766–1793` (App.tsx nay 7.478 dòng, vùng reconcile ở `~:1966–2043`). Người làm V33 mà chỉ theo biên bản sẽ mở sai file/sai dòng.
- **Hành vi hiện tại:** code đúng, doc sai — hệ thống tham chiếu (file:dòng) mà mọi doc tay dùng để dẫn nhau đã gãy ở đúng subsystem vừa refactor. Người đọc doc cũ tưởng logic còn ở App.tsx; người làm V33 theo biên bản Phiên 02 sẽ tìm `nearest()` ở chỗ không còn tồn tại.
- **Hành vi đúng:** mỗi doc vòng cũ hoặc được cập nhật ngược địa chỉ mới, hoặc ghi rõ một dòng "doc này là ảnh chụp thời điểm — logic tay nay ở `src/hand-tracking/handSession.ts`, thứ tự/trạng thái hiện tại xem code" (đúng quy ước mà doc V32 §6.2 đã tự áp dụng cho chính nó). Đặc tả V33 trong biên bản Phiên 02 cần được đính chính địa chỉ trước khi giao V33.
- **Vì sao nghiêm trọng (theo tiêu chí nhất quán tổng quan):** đây không còn là "vài dòng trạng thái lỗi thời" như drift Phiên 02 — đây là **gãy hệ tham chiếu** của cả cụm tài liệu tay (6+ doc + 1 biên bản quyết định), xảy ra đúng lúc vòng kế tiếp (V33) phụ thuộc vào các tham chiếu đó. Mức độ làm được ở local: doc-only, nhỏ, không cần battery — tức đủ điều kiện dừng §3 vẫn chặn ở mục này. Tôi xếp nghiêm trọng vì (a) phạm vi ảnh hưởng là toàn bộ cụm doc tay, (b) rủi ro cụ thể, không trừu tượng: V33 có thể triển khai sai chỗ nếu theo biên bản cũ, (c) sửa được hoàn toàn ở local mà không cần tay thật/lab/người ngoài.
- **Đề xuất sửa (mức tổng quan, chi tiết để vòng doc làm):** một vòng doc riêng ngay sau V32 (xem ý kiến vòng doc ở cuối báo cáo): cập nhật ngược địa chỉ vào doc V29/V30a/V31/GĐ5 design/HAND_GD5_ROTATE + ghi dòng "ảnh chụp thời điểm" vào doc thiết kế V32 §8 + đính chính địa chỉ V33 trong biên bản Phiên 02 (hoặc trong biên bản Phiên 03). Không đổi code, không đổi test.

---

## NÊN SỬA

### 2. Checklist doc §5.4 của V32 chỉ được thực thi một phần — cơ chế "checklist có tên" tốt hơn "gộp chung" nhưng vẫn thiếu chủ sở hữu cho doc cũ

- **Vị trí:** `docs/implementation/HAND_ROADMAP_IRONMAN.md` (§1.1, §2.3, §3.2, §9 chưa sửa) đối chiếu `INTL_VONG32_KT01_ROTATE_YAW.md` §6.1 (checklist).
- **Bằng chứng:** checklist §5.4 mục 1 yêu cầu "cập nhật đúng các dòng trạng thái nó chạm trong `HAND_ROADMAP_IRONMAN.md`". Đã làm đúng: header dòng 3–4 (GĐ1–GĐ5 đã triển khai + Vòng 29/30a/30b/31/32, battery 68/68, chunk 997.064 B), §5 GĐ5 (KT-01/A4 đóng ở V32), §8.1 (chunk 997.064 B, biên 51.512 B), hàng R10 ("Đã nối ở Vòng 29"), hàng G8 ("GĐ5 — đã làm"). **Chưa làm:** §1.1 (bảng hiện trạng) vẫn ghi "Tay ảo trong sim: **CHƯA CÓ**", "Cử chỉ 2 tay: **CHƯA CÓ**", "Suy luận ý định: **CHƯA CÓ**"; hàng "Cầm (grab)" vẫn ghi "`nearest()` ở `handleHandEvent`", hàng "Di chuyển" vẫn ghi "Commit logic 100 ms/lần qua `handleUpdateInstanceTransform`", hàng "Mất tay giữa lúc cầm" vẫn ghi "`handGrabRef` giữ nguyên"; §2.3 vẫn ghi "`nearest()` ở `handleHandEvent`" + "`handGrabRef`"; §3.2 vẫn ghi "`nearest()` … `handGrabRef`"; §9 hàng GĐ1 vẫn ghi "`src/App.tsx` — `handGrabRef` + grab anchor". Tất cả các tên này đã không còn tồn tại sau V32 (xem phát hiện 1). §1.1 vốn là "đánh giá trước khi làm" nhưng không ghi nhãn ảnh chụp thời điểm, lại nằm dưới header đã cập nhật — người đọc mới sẽ đọc header "đã triển khai" rồi đọc §1.1 "CHƯA CÓ" và không biết tin dòng nào.
- **Hành vi đúng:** hoặc gắn nhãn ngày/ảnh chụp vào §1.1/§2.3/§3.2/§9 ("đánh giá trước GĐ1 — trạng thái hiện tại xem header"), hoặc sửa các tên hàm/ref thành vị trí mới. Checklist vòng sau cần ghi rõ: "cập nhật cả các dòng **tham chiếu tới** code vòng này chạm, không chỉ các dòng trạng thái".
- **Đề xuất sửa:** gộp vào vòng doc riêng (phát hiện 1). Bài học quy trình cho Điều hành: checklist §5.4 chỉ bao được "dòng trạng thái nó chạm", không bao được "dòng tham chiếu tới code nó dời" — vòng doc riêng vẫn cần, checklist chỉ làm chậm tốc độ drift chứ không thay được vòng doc.

### 3. Tuyên bố "không còn giật/lệch yaw" trong doc V32 §6.3 không nhắc lại hai giới hạn của bằng chứng — tầng trực quan chưa có test hành vi nào, harness chỉ mô hình hóa batching của React

- **Vị trí:** `docs/implementation/INTL_VONG32_KT01_ROTATE_YAW.md:268` (§6.3) + `:190–196` (§4.1 §2), đối chiếu `INTL_VONG32_ROTATE_RACE_DESIGN.md` §3.2 (giới hạn harness).
- **Bằng chứng:** §6.3 viết: "xoay + di chuyển cùng lúc không còn giật/lệch yaw (KT-01 đã đóng ở tầng logic); buông trong lúc xoay giữ đúng góc cuối (A4 đã đóng ở tầng logic) — cả hai vẫn cần kiểm bằng tay thật sau merge (§7)". Cách viết này **đúng và có đủ qualifier** ("ở tầng logic" + "vẫn cần kiểm bằng tay thật") — tôi không nói doc V32 nói sai. Nhưng hai giới hạn quan trọng chỉ nằm trong doc **thiết kế**, không nhắc lại ở doc **triển khai** nơi tuyên bố được đưa ra: (a) thiết kế §3.2 thừa nhận harness "KHÔNG kiểm được thứ tự batching thật của React (tin vào ngữ nghĩa functional update… thứ tự áp dụng = thứ tự gọi)" — §4.1 §2 của doc triển khai chỉ viết "fake-App mô phỏng đúng ngữ nghĩa functional-update batching" mà không nhắc đây là giả định, không phải đo; (b) thiết kế §3.2 (c) thừa nhận sync effect viewport "khóa bằng check tĩnh" — tức **không có test nào assert Object3D kết thúc ở đúng yaw**; §3.1 của doc triển khai suy luận "khi yaw logic đúng, sync effect đặt đúng giá trị, giật biến mất" — đó là suy luận, không phải đo. Một người chỉ đọc doc triển khai (doc chính thức của vòng) sẽ tưởng "không còn giật" đã được chứng minh đầu-cuối, trong khi nửa trực quan của câu đó (sync effect `:10530` + damp λ=36) chưa từng được chạy.
- **Hành vi đúng:** thêm một dòng giới hạn ngay tại §6.3 (hoặc §4.1): "Chứng minh ở tầng quyết định + ngữ nghĩa commit; batching thật của React và sync/damp ở viewport chỉ được khóa bằng check tĩnh, chưa có test hành vi — kiểm bằng tay thật sau merge mới kết luận được cảm giác giật/lệch".
- **Đề xuất sửa:** sửa 1–2 dòng trong doc V32 (doc-only, gộp vào vòng doc). Không đổi code, không đổi test — harness đã đủ cho tầng nó khóa; đây là sửa **độ chính xác của tuyên bố**, không phải sửa bằng chứng.

### 4. A2 còn nguyên ở vị trí mới — `findNearestHandTarget` vẫn cầm được vật trên kệ/vật ẩn; đặc tả V33 cần cập nhật địa chỉ trước khi làm

- **Vị trí:** `src/hand-tracking/handSession.ts:260–303` (`findNearestHandTarget`, gồm nhánh cầm lại vật vừa buông `:288–300`); `src/App.tsx` không còn `nearest()`.
- **Bằng chứng code thật (tôi đọc toàn bộ hàm):** vòng lặp `for (const inst of instances)` (`:273`) vẫn **không lọc** `inst.visible` và không loại `attachmentSlot === 'shelf'`; nhánh cầm lại (`:288–300`) vẫn trả `lastInst` mà không kiểm tra lại điều kiện (vật có thể đã bị đưa lên kệ bằng chuột sau khi buông). Vòng 32 tách hàm **nguyên văn** từ `nearest()` cũ nên A2 chuyển nhà nguyên vẹn sang file mới — đúng như thiết kế (tách nguyên văn, không sửa luật), nhưng cũng có nghĩa là chưa có gì thay đổi về A2. Mọi hệ quả Phiên 02 nêu vẫn đúng (chụm gần kệ trong 0,20 m là cầm được vật trên kệ; toast "Đang cầm …" gây hiểu lầm; N-5a vẫn chặn bước lấy đồ từ kệ).
- **Hành vi đúng:** như Phiên 02 — chỉ vật visible trên bàn mới cầm được; chụm gần vật kệ/vật ẩn → "Tay chưa chạm thiết bị nào". Vị trí sửa nay là `handSession.ts:260–303` (cả hai nhánh), không phải App.tsx.
- **Đề xuất sửa:** giữ V33 = A2 (+ N-5a, sửa tuyên bố V31) như quyết định Phiên 02 §4, nhưng **cập nhật địa chỉ trong đặc tả V33** trước khi giao (xem phát hiện 1): `findNearestHandTarget` ở `handSession.ts`, nhánh cầm lại cùng hàm, và phần đổi slot kệ→bàn nay sống ở `stepHandDrop` (dock effect) + vỏ mỏng App.tsx, không còn ở `startHandDrop`. Kèm test fixture kệ→bàn bằng tay như Phiên 02 đã yêu cầu (bài học G-7).

### 5. Roadmap §5 GĐ5 vẫn giữ tuyên bố "WF-11 s1 làm được hoàn toàn bằng tay" — sai theo N-5, chờ V33 sửa nhưng nay càng dễ bị đọc là trạng thái hiện tại

- **Vị trí:** `docs/implementation/HAND_ROADMAP_IRONMAN.md` §5 GĐ5 (dòng "verdict lưới cho đường thả tay (Vòng 31, WF-11 s1 làm được hoàn toàn bằng tay)").
- **Bằng chứng:** Phiên 02 §1.3.4 đã kết luận câu này chỉ đúng ở mức "guard s1 + đường thả, với dụng cụ đã ở trên bàn và đèn đã châm" (lấy đồ từ kệ + châm lửa vẫn bắt buộc chuột — N-5a/N-5b), và quyết định sửa thành "WF-11 s1 làm được bằng tay khi dụng cụ đã ở trên bàn, đèn đã châm" gộp vào V33. Vòng 32 cập nhật đúng §5 GĐ5 để thêm "KT-01/A4 đóng ở Vòng 32" nhưng **không sửa câu này** — vì ngoài phạm vi checklist của nó. Nay header roadmap đã ghi "đã triển khai + kiểm định", câu "hoàn toàn bằng tay" trong cùng file càng dễ bị trích dẫn sai.
- **Hành vi đúng:** câu sửa theo Phiên 02 §1.3.4, gộp vào V33 như đã quyết (không tách vòng riêng). Nếu vòng doc làm trước V33 (xem ý kiến cuối báo cáo) thì sửa luôn câu này trong vòng doc vì nó là sửa tuyên bố, không phải sửa code.
- **Đề xuất sửa:** gộp vào V33 (hoặc vòng doc nếu làm trước). Không đổi code.

### 6. GOAL.md và các con số 3.049/3.103 trong doc cũ vẫn chưa đính chính — V32 chỉ đính chính trong doc của chính nó

- **Vị trí:** `~/workspace/goals/openlab-3d-v2-5-0-release-and-vercel-deployment/GOAL.md:13,16–19`; `docs/implementation/HAND_GD5_ROTATE.md:285`, `INTL_VONG31_AUDIT_DESIGN.md:18,375`, `INTL_VONG31_HAND_GAUZE_DROP.md:48`.
- **Bằng chứng:** GOAL.md vẫn ghi "Vòng 1–16 … tổng 2.041 test xanh, chunk chính 968.197 B", mục "Còn chờ" vẫn "Đẩy Vòng 6–16 lên GitHub", "Follow mechanism: chờ user trả lời 6 câu hỏi UX" (đã xong Vòng 23), "Rubric C-20: chờ user duyệt số" (đã duyệt Vòng 24). Nay đúng phải là: Vòng 1–32 + GĐ1–GĐ5, 68/68 script exit 0, chunk 997.064 B; phạm vi chưa đẩy là Vòng 6–32 + GĐ1–GĐ5. Các doc cũ vẫn trích "3.049 PASS" / "3.103 PASS" (doc V31 §5: "67/67 script verify exit 0, 3.103 PASS") — Phiên 02 §0 đã chốt hai số này **không tái lập được, không trích dẫn**. Doc V32 §4/§6.3 đã làm đúng (chỉ trích 68/68, ghi rõ 3.049/3.103 không trích được), nhưng các doc cũ chưa ai đính chính — đúng như backlog Phiên 02 #6 đã dự liệu ("doc Vòng 31 §5 và MEMORY ghi 3.103 cần được đính chính khi làm vòng doc").
- **Hành vi đúng:** GOAL.md cập nhật trạng thái + phạm vi chưa đẩy; doc V31 §5 + doc GĐ5 + audit design đính chính số (hoặc ghi dòng "số tổng PASS cũ không tái lập được — xem Phiên 02 §0").
- **Đề xuất sửa:** gộp vào vòng doc riêng (phát hiện 1). Không chạm code.

### 7. Mâu thuẫn từ vựng G8 còn nguyên — V32 chỉ thêm "(GĐ5 — đã làm…)" vào cột điều kiện, không sửa nội dung "tay trái giữ, tay phải kéo" cho kéo rời

- **Vị trí:** `docs/implementation/HAND_ROADMAP_IRONMAN.md` §2.2 hàng G8 (đối chiếu `HAND_GD5_ROTATE_PULL_DESIGN.md` D1 + code Vòng 30a).
- **Bằng chứng:** hàng G8 vẫn ghi kéo rời là "tay trái giữ, tay phải kéo" (2 tay), trong khi code Vòng 30a làm kéo rời bằng **1 tay** (kéo vật con đang gắn; ngưỡng 3 cm/1 cm đo theo điểm tay — `handMath.ts` `PULL_DETACH_DISTANCE_M = 0,03`). V32 đã cập nhật cột điều kiện của hàng này thành "GĐ5 — đã làm (Vòng 29/30a/30b; KT-01/A4 đóng ở Vòng 32)" — tức hàng này **đã được chạm** trong checklist V32 nhưng nội dung sai vẫn ở lại. Lưu ý phân biệt (như Phiên 02): xoay quanh trục Y qua tâm vật đã được sửa đúng ở §5 GĐ5 ("xoay vật quanh trục Y (Vòng 30b)") — chỉ còn kéo rời là sai.
- **Hành vi đúng:** hàng G8 ghi kéo rời 1 tay (tay đang cầm kéo vật con ra khỏi vật cha; ngưỡng 3 cm/1 cm); xoay 2 tay giữ nguyên.
- **Đề xuất sửa:** sửa 1 câu trong lộ trình khi làm vòng doc (phát hiện 1). Không đổi code, không đổi test.

### 8. A3 còn nguyên — nhánh holding của `decideRotateTarget` vẫn không kiểm `attachedToInstanceId`, trong khi nhánh bench loại rõ

- **Vị trí:** `src/hand-tracking/handMath.ts:1514–1524` (nhánh holding) đối chiếu `:1533–1534` (nhánh bench).
- **Bằng chứng code thật (tôi đọc lại sau Vòng 32):** nhánh holding vẫn chỉ kiểm 2 điểm chụm < 0,20 m quanh tâm vật cầm (`:1517–1522` `return held;`), **không kiểm `attachedToInstanceId`**; nhánh bench vẫn loại rõ vật gắn + vật trên kệ (`if (c.attachedToInstanceId) continue; if (c.attachmentSlot === 'shelf') continue;`) — cùng một quy tắc, hai nơi làm khác nhau, y hệt Phiên 02. Vòng 32 không chạm `handMath.ts` (reducer chỉ **gọi** `decideRotateTarget`, không sửa nó), nên A3 còn nguyên vẹn. Hệ quả không đổi: cầm nhiệt kế đang cắm trong cốc + chụm tay 2 → đích xoay là nhiệt kế → reconcile ghi đè yaw về yaw cốc → nhiệt kế nhấp nháy mỗi 100 ms; guard không bị ảnh hưởng.
- **Hành vi đúng:** như Phiên 02 — cầm vật con `inside-vessel` + chụm tay 2 → **không bắt đầu xoay**; xoay vật cha thì vật con xoay theo qua reconcile (đã đúng từ Vòng 30b R3).
- **Đề xuất sửa:** 1 điều kiện trong nhánh holding + test, vòng riêng sau (backlog Phiên 02 #9). Không gộp với A2 (khác nguyên nhân, khác test).

### 9. KT-02 còn nguyên — 0 lần `cancelAnimationFrame`, vòng rơi "ma" vẫn có thể dock trong lúc đang cầm; V32 không thu hẹp cũng không mở rộng

- **Vị trí:** `src/App.tsx` (grep toàn file: 0 lần `cancelAnimationFrame`); `src/App.tsx:2746–2762` (`tickHandDrop`) + `src/hand-tracking/handSession.ts` (`stepHandDrop`).
- **Bằng chứng:** V32 doc §5 đã tự kiểm chứng đúng: toàn App.tsx vẫn 0 lần `cancelAnimationFrame`; `handDropRafRef` vẫn là một ref đơn; chốt mới `handDropLoopActiveRef` chỉ chặn schedule 2 vòng lặp, không phải cancel, không hủy vòng đang chạy; cửa sổ cầm lại 300 ms vẫn chồng thời gian rơi ~270 ms từ 0,35 m; `stepHandDrop` kết thúc lặng lẽ khi instance đã xóa (hệ quả của tính thuần, không phải sửa KT-02). Có một thay đổi về **hình dạng** của KT-02 đáng ghi nhận: trước V32 mỗi vòng rơi có rAF id riêng (bị ghi đè khi rơi lần 2); nay **một vòng lặp duy nhất tick tất cả drop** trong `state.drops` — diện "vòng rơi ma dock nhầm" không đổi (V31 đã mở rộng lên 3 đường dock, V32 giữ nguyên), nhưng vòng riêng sửa KT-02 nay phải làm việc với map + vòng lặp chung thay vì từng closure `dropStep` — đặc tả vòng KT-02 cần cập nhật địa chỉ này (xem phát hiện 1).
- **Hành vi đúng:** như Phiên 02 backlog #10 — rAF theo instanceId (Map) + cancel khi grab/rơi mới + kiểm tra trước mỗi ghi/dock.
- **Đề xuất sửa:** vòng riêng sau (backlog Phiên 02 #10), với đặc tả cập nhật theo cấu trúc mới (`drops` map + `tickHandDrop`). Không tính V32 là đã sửa KT-02.

---

## GHI CHÚ

### 10. Đính chính 2 của V32 chưa đủ — ctx còn thêm trường thứ tư `pullRedockVerdict` ngoài 3 trường đã liệt kê

- **Vị trí:** `src/hand-tracking/handSession.ts:228–252` (`HandSessionContext`: `pullRedockVerdict?` ở dòng ~240) đối chiếu `INTL_VONG32_KT01_ROTATE_YAW.md` §3.3 đính chính 2.
- **Bằng chứng:** doc §3.3 đính chính 2 liệt kê đúng 3 trường ctx thêm ngoài thiết kế (`selectedInstanceId`, `translateFn`, `displayNameOf`). Nhưng code ctx còn có trường thứ tư ngoài thiết kế: `pullRedockVerdict?: HandRedockVerdict | null` — verdict gắn lại cho kéo rời do App hỏi trước (`App.tsx:2631–2650` `queryPullRedockIfNeeded`). Đây là thiếu sót ghi chép nhỏ, không phải lỗi code (trường này là cần thiết: reducer không chạm window nên App phải hỏi verdict rồi đưa vào ctx — đúng ranh giới thiết kế §2.3).
- **Đề xuất:** thêm 1 dòng vào đính chính 2 trong doc V32 khi làm vòng doc. Không đổi code.

### 11. Bảng chọn cơ chế verdict (ghi chú 7 Phiên 02) nay càng cần — cơ chế thứ ba đã dời chỗ lần nữa trong V32

- **Vị trí:** `docs/implementation/HAND_GD5_ROTATE_PULL_DESIGN.md` §3.5 (`:305–309`) đối chiếu `src/hand-tracking/handSession.ts:434–452` + `src/App.tsx:2587–2629`.
- **Bằng chứng:** Phiên 02 ghi chú 7 đã đề xuất ghi bảng chọn cơ chế vào §3.5 khi làm vòng doc (verdict ống đong/gắn lại đi qua event đồng bộ vì logic check sống trong viewport chunk lazy; verdict lưới gọi trực tiếp hàm thuần vì đã ngoài chunk lazy). Sau V32, bức tranh đổi thêm một lần: verdict ống đong/gắn lại nay được hỏi ở **vỏ mỏng App** (`queryDropVerdicts`) rồi đưa vào ctx; verdict lưới nay được hỏi **trong reducer** (`createHandDropSession` gọi `resolveHandGauzeDrop`); R10 cũng trong reducer. Thiết kế GĐ5 §3.5 vẫn mô tả một kênh duy nhất — nay sai ở cả số lượng cơ chế lẫn vị trí hỏi.
- **Đề xuất:** khi làm vòng doc, ghi bảng 3 verdict + tiêu chí chọn vào §3.5 (check sống ở chunk lazy → event đồng bộ qua App shell; hàm thuần đã ngoài chunk lazy → gọi trực tiếp trong reducer). Không đổi code.

### 12. Số dòng tham chiếu trong doc GĐ1/GĐ2 vẫn trôi (như Phiên 01, Phiên 02)

- **Vị trí:** `HAND_GD1_AVATAR_GRAB.md:15` (tạo avatar "sau selectionRing (~:4320)", khối per-frame "(~:6211)", refs "(~:2321)"); `HAND_GD2_DEPTH.md:106` (bóng đáp tạo tại `LabViewport3D.tsx:4301`, đặt tại `:6287–6290`).
- **Bằng chứng:** các số này đã trôi từ Phiên 01; V32 không chạm `LabViewport3D.tsx` nên không trôi thêm, nhưng cũng không sửa. Chỉ làm chậm người đọc theo doc; sửa theo quy ước symbol/hàm khi làm vòng doc (phát hiện 1).

### 13. Doc thiết kế V32 §8 (bảng bản đồ file:dòng) nay trỏ sai toàn bộ — cần nhãn "ảnh chụp lúc thiết kế"

- **Vị trí:** `docs/implementation/INTL_VONG32_ROTATE_RACE_DESIGN.md` §8 (bảng bản đồ) + §0/§1 (mọi file:dòng App.tsx cũ).
- **Bằng chứng:** xem phát hiện 1 — bảng §8 liệt kê `handleHandEvent App.tsx:2533–3237` v.v., tất cả đã lỗi thời sau khi vòng code xong. Đây là **bản chất của doc thiết kế** (ảnh chụp trước khi code), không phải lỗi của người viết thiết kế. Nhưng vì bảng này được ghi là "đã đọc, dùng để đối chiếu lúc code", người đọc sau không có cách nào biết nó đã hết hạn nếu không có nhãn.
- **Đề xuất:** thêm 1 dòng đầu §8 (hoặc đầu doc): "Bản đồ này là trạng thái lúc thiết kế (trước V32) — sau refactor, logic tay ở `src/hand-tracking/handSession.ts`, xem doc triển khai V32 §2". Gộp vào vòng doc.

### 14. Đính chính số liệu trong doc V32 §2.2/§4 đã kiểm chứng là chính xác — ghi để khỏi kiểm lại

- **Bằng chứng (tôi tự grep, không tin theo doc):** `handSession.ts` đúng 967 dòng; script mới `verify-vong32-rotate-race.ts` đúng 546 dòng; App.tsx: `handSessionRef :332`, `handDropLoopActiveRef :337`, `sceneInstancesRef :2506–2510`, `commitHandPosition :2517`, `commitHandYaw :2529`, `commitHandIncidentAngle :2543`, `queryDropVerdicts :2587`, `queryPullRedockIfNeeded :2631`, `buildCtx :2652`, `applyHandSessionEffects :2679`, `tickHandDrop :2746`, `handleHandEvent :2763`, `handleKeyMove :2860` — **tất cả khớp doc V32 §2.2 từng dòng**. `handleUpdateInstanceTransform` nay chỉ còn định nghĩa (`:2462`) + 4 chỗ gọi ngoài đường tay (`:5713`, `:6858`, `:7098`, `:7204` — chuột/dock) đúng như doc §2.2 nói ("~4 chỗ gọi"). Doc V32 là doc vòng làm chính xác nhất về file:dòng kể từ đầu lộ trình tay.
- **Đề xuất:** không làm gì; ghi nhận làm chuẩn cho vòng sau (mọi doc vòng làm nên có bảng file:dòng kiểm chứng được như vậy).

### 15. Chunk chính còn dư 51.512 B — V32 tăng 4.950 B, đúng như thiết kế dự báo ("tăng nhỏ"), chưa tới ngưỡng phải tách chunk

- **Vị trí:** `INTL_VONG32_KT01_ROTATE_YAW.md` §4 (997.064 B, +4.950 B so với 992.114 B).
- **Bằng chứng:** con số lấy từ kết quả build thật theo parent kiểm chứng; thiết kế §5.2 đặt ngưỡng "nếu tăng > ~10 kB thì ghi rõ lý do" — V32 tăng 4.950 B nên không cần. Biên còn lại ~4,9% — vẫn đủ cho V33 (A2, nhỏ) và V34 (WF-04, nhỏ–trung bình); riêng WF-05 bước 1 (V35, asset mới) nên đo lại chunk sau vòng vì asset có thể nặng hơn dự tính.
- **Đề xuất:** không làm gì ở vòng này; nhắc V35 đo lại chunk.

### 16. Các mục chỉ kiểm được bằng tay thật / máy thật / lab / người ngoài — còn nguyên, cộng thêm 2 mục từ V32 §7

- Danh sách Phiên 02 GHI CHÚ 10 còn nguyên (dấu Z, dấu `n_z`, dấu xoay `HAND_ROTATE_SIGN = -1` (`handMath.ts:1449`, tôi xác nhận vẫn −1), hằng số mapping chưa hiệu chỉnh, hiệu chuẩn tay 2 chung `s_ref`, cổng 2 tay 40 ms/5 s, cảm giác zoom/cầm 2 tay/xoay/kéo rời/đặt cốc lên lưới, β One Euro = 0, cổng Web Worker, đo máy trường yếu, lab xác nhận, C-24/C-25, INT-40/INT-41, INT-11).
- Thêm từ V32 §7 (chưa kiểm được ở local): cảm giác **vừa xoay vừa di chuyển tay** — đúng trường hợp lỗi cũ, yaw còn giật/lệch không; góc cuối sau khi buông có khớp góc tay dừng không; SLB xoay + guard WF-07 trên UI thật; xoay vật đang cầm 2 tay (tay 1 cầm, tay 2 chụm xoay); chuyển zoom ↔ xoay (đích xoay có đúng vật đang nhìn không). Hai mục đầu là **bằng chứng trực tiếp** cho tuyên bố §6.3 — tới khi chưa đo, tuyên bố đó vẫn chỉ đúng ở tầng logic (xem phát hiện 3).

### 17. PDF lộ trình v2 §7 và space "Quản lý dự án OpenLab 3D" — không kiểm lại trong phiên này

- Tôi **không** trích lại text PDF v2 và **không** mở space trong phiên này, nên giữ nguyên kết luận Phiên 02 (PDF §7 vẫn ở dạng kế hoạch HAND-00..HAND-03; space C-20 vẫn `doing`, không có mục Iron Man GĐ1–GĐ5) mà không khẳng định lại bằng bằng chứng mới. Ghi rõ để phiên sau khỏi tưởng tôi đã kiểm.
- Đề xuất: vòng doc kiểm lại cả hai (PDF cần bản v3 nếu muốn cập nhật; space cần mục GĐ1–GĐ5 + Vòng 29–32).

---

## KIỂM TRA ĐÃ ĐẠT (nhất quán — ghi để khỏi làm lại)

**Thứ tự đáp tay 5 tầng còn nguyên vẹn sau refactor — code + thứ tự hỏi đều đúng:**
Tôi đọc toàn bộ `handSession.ts` + vỏ mỏng App.tsx và đối chiếu từng tầng với doc V31 §3 (thứ tự đã đúng trước V32):
- Vỏ mỏng hỏi **ống đong trước** (`App.tsx:2587–2629` `queryDropVerdicts`: chỉ khi specimen có `referenceMass` thật), rồi **gắn lại** (`if (!cylinder)`, qua `requestHandRedockVerdict`) — đúng thứ tự cũ trong `startHandDrop`.
- Reducer hỏi **lưới** (`handSession.ts:434–452` `createHandDropSession`: chỉ khi `!handVerdict && !handRedock`, qua `resolveHandGauzeDrop` với điểm đáp dự đoán = điểm buông + `releaseDrift` tính 1 lần) rồi **R10** (`:455–465`: chỉ khi `!handVerdict && !handRedock && !handGauze`, qua `resolveHandDropLanding`).
- Nhánh landed trong `stepHandDrop`: ống đong → gắn lại → lưới (dock `inside-vessel` / slot redock / `on-gauze` y = 0,093 m); không có verdict nào thì không dock mà chỉ commit vị trí đã lái R10 — đúng ngữ nghĩa cũ (R10 chưa bao giờ dock, chỉ lái điểm đáp).
- Cao độ đáp chung `dockY = handGauze ? GAUZE_SURFACE_Y_M : redockDockY` (`:466–474`, 0,093 m khi có verdict lưới) giữ nguyên; `driftX/driftZ` giữ 0 khi có verdict ống đong (dock theo tâm verdict, không ảnh hưởng) — nhất quán với V31.
- Ba đường thả (`release`/`place`/`tracking-lost`) đều qua cùng `createHandDropSession` (`handSession.ts:656–700`); đánh giá kéo rời tại điểm tay cuối trước khi thả vẫn chạy trước khi tạo drop — đúng thứ tự V30a.
- Comment thứ tự 5 tầng nay sống trong code mới (`handSession.ts` header `createHandDropSession` + comment nhánh landed: "ống đong > gắn lại > lưới > R10 > cũ") — không còn comment 5 tầng nào ở App.tsx cũ để lệch nữa.

**Refactor diệt race theo cấu trúc — tôi xác minh độc lập, không chỉ tin doc V32:**
- Nhánh `move` (`handSession.ts:608–654`) chỉ phát `commit-position`; yaw chỉ dùng để **kẹp** (`yawForClamp`, lấy từ phiên xoay nếu đang xoay cùng vật, nếu không lấy từ ctx — không ghi vào commit). Nhánh `rotate`/`rotate-end` chỉ phát `commit-rotation` (+ `commit-incident-angle` khi SLB/PRM) qua `commitRotationEffects` (`:478–500`); `stepHandDrop` chỉ phát `commit-position` (+ dock khi landed), **không bao giờ** phát `commit-rotation` — A4 biến mất theo cấu trúc đúng như thiết kế §2.1.
- 3 wrapper App.tsx (`:2517–2557`) đều là functional `setScene` đọc trường còn lại từ `prev`; `commitHandIncidentAngle` không reconcile (giữ hành vi `commitHandRotation` cũ); `handleHandEvent` mới (`:2763–2794`) không còn deps `scene.instances` (deps chỉ còn 5 callback), ctx lấy instances từ mirror ref (`:2506–2510`); bàn phím dùng `commitHandPosition` (`:2895`).
- 3 đính chính so với thiết kế (doc V32 §3.3) đều có thật trong code đúng như mô tả: `state.drops` là map theo instanceId (`handSession.ts:132–143`, tick tất cả trong `stepHandDrop`); ctx có đủ 3 trường thêm (`:240–252`, xem ghi chú 10 về trường thứ tư); effect `dispatch-neural-modal` tồn tại (`:232` + nhánh tap).
- **Không có lỗi code mới nào do V32 gây ra mà tôi tìm thấy** ở tầng logic tay (phạm vi Tổng quan: nhất quán tổng thể/thành phần, doc-code drift — lỗi code chi tiết thuộc AI Kỹ thuật).

**Các quyết định đã chốt — vẫn nhất quán (tôi tự grep lại sau Vòng 32):**
- Zoom = zoom khung nhìn, không scale vật; mirror identity có chủ đích; calibration session-only; cổng 2 tay 40 ms/5 s; ngưỡng kéo rời 3 cm/1 cm; `HAND_ROTATE_SIGN = -1` (`handMath.ts:1449`); ngưỡng degrade 50/100/150 ms; `HAND_ROTATE_DEADZONE_DEG = 1`, kẹp ±3°/khung, damp λ=36 — tất cả còn nguyên (V32 không chạm `handMath.ts`, `HandCameraPanel.tsx`, `LabViewport3D.tsx`).

**Completeness so với lộ trình (đánh giá tổng quan):**
- HAND GĐ1–GĐ5: **hoàn tất về mặt code** (nay cộng thêm Vòng 32 diệt race xoay/cầm). Không còn mục tay nào thiếu chức năng; các mục tay còn lại (A2, A3, KT-02) là lỗi nhất quán, không phải thiếu chức năng.
- C-01..C-25 / INT-0..INT-4: tôi **không rà lại toàn bộ** trong phiên này (như Phiên 01, Phiên 02); những mục còn lại mà tôi thấy rõ từ doc vẫn như Phiên 02: C-24/C-25 hoãn tới Giai đoạn 4; INT-40/INT-41 cần người ngoài; INT-11 chờ giáo viên duyệt; PDF lộ trình v2 §7 nay lỗi thời sau GĐ1–GĐ5 (xem ghi chú 17).

---

## BẢNG ĐỐI CHIẾU PHÁT HIỆN PHIÊN 02 → SAU VÒNG 32

| # | Phát hiện Phiên 02 | Trạng thái sau Vòng 32 |
|---|---|---|
| 1 | **KT-01 (+ A4 gộp) — race xoay/cầm (nghiêm trọng)** | **Đã đóng ở tầng logic.** Refactor `handleHandEvent` → `handSession.ts` + commit tách trường; tôi xác minh độc lập: move chỉ commit vị trí, rotate chỉ commit yaw/góc, rơi position-only; 89 check harness mới + hồi quy giữ nguyên số (theo doc V32 §4, parent kiểm chứng 68/68). Còn lại phần kiểm bằng tay thật (phát hiện 3, ghi chú 16). |
| 2 | **A1 — Tay không đặt được cốc lên lưới (nghiêm trọng, đã đóng ở V31)** | **Vẫn đóng.** Thứ tự 5 tầng còn nguyên sau refactor (xem Kiểm tra đã đạt). |
| 3 | **A2 — `nearest()` cầm được vật kệ/vật ẩn (nên sửa)** | **Còn đúng, nguyên vẹn — đã chuyển nhà.** Nay là `findNearestHandTarget` (`handSession.ts:260–303`), vẫn không lọc visible/shelf. Đặc tả V33 trong biên bản Phiên 02 §4 trỏ sai địa chỉ (phát hiện 4). |
| 4 | **A3 — Xoay vật con `inside-vessel` bị reconcile nuốt (nên sửa)** | **Còn đúng, nguyên vẹn.** `handMath.ts:1514–1524` vs `:1533–1534` không đổi; V32 không chạm `handMath.ts`. |
| 5 | **Doc drift 8+ tài liệu (nên sửa)** | **Còn đúng, NẶNG HƠN — thêm một đợt drift mới do chính V32 gây ra.** 6+ doc tay nay trỏ sai địa chỉ (phát hiện 1); checklist §5.4 chỉ thực thi một phần (phát hiện 2); GOAL.md + số 3.049/3.103 chưa đính chính (phát hiện 6). |
| 6 | **Mâu thuẫn từ vựng G8 / trục xoay (nên sửa)** | **Còn đúng, 1/2 chỗ đã sửa.** §5 GĐ5 nay ghi đúng "xoay vật quanh trục Y"; hàng G8 §2.2 vẫn ghi kéo rời 2 tay "tay trái giữ, tay phải kéo" (phát hiện 7). |
| 7 | **Cơ chế verdict thứ ba chưa ghi thành quy ước (ghi chú)** | **Còn đúng, NẶNG HƠN.** Nay là 3 cơ chế ở 2 vị trí hỏi khác nhau (shell App + reducer), thiết kế GĐ5 §3.5 vẫn mô tả 1 kênh (ghi chú 11). |
| 8 | **Số dòng tham chiếu doc GĐ1/GĐ2 đã trôi (ghi chú)** | **Còn đúng.** `HAND_GD1:15`, `HAND_GD2:106` chưa sửa (ghi chú 12). |
| 9 | **Thiết kế GĐ5 §3.2 về dock lại bị Vòng 30a thay bằng cơ chế khác (ghi chú)** | **Còn đúng.** §3.2 + §3.5 chưa cập nhật ngược; nay §3.5 còn lệch thêm (3 cơ chế thay vì 1). |
| 10 | **B1/B2/B3 — giới hạn đã biết (ghi chú)** | **Còn đúng.** Không rà lại code guard phiên này; ghi theo V31 §6 + Phiên 02. |
| 11 | **`GOAL.md` + space lỗi thời (ghi chú)** | **Còn đúng, nặng hơn.** GOAL.md vẫn Vòng 1–16 / 2.041 test / 968.197 B; phạm vi chưa đẩy nay là Vòng 6–32 + GĐ1–GĐ5 (phát hiện 6). Space không kiểm lại phiên này (ghi chú 17). |
| 12 | **KT-02 — vòng rơi không hủy (nên sửa, chỉ kiểm chứng đọc code cùng V32)** | **Còn đúng, đã kiểm chứng xong như quyết định.** V32 §5 xác nhận 0 `cancelAnimationFrame`, không tệ hơn; tôi grep lại độc lập: 0 lần trong toàn App.tsx. Sửa ở vòng riêng (phát hiện 9). |
| 13 | **Số PASS 3.049/3.103 (đã chốt: không trích dẫn)** | **Đã chốt, nhưng doc cũ chưa đính chính.** Doc V32 đã làm đúng (chỉ trích 68/68); doc V31 §5, doc GĐ5, audit design vẫn ghi 3.049/3.103 (phát hiện 6). |
| 14 | **Chỉ kiểm được bằng tay thật/máy thật/lab/người ngoài (ghi chú)** | **Còn đúng, cộng thêm 2 mục** từ V32 §7 (cảm giác xoay+di chuyển cùng lúc; góc cuối sau buông) (ghi chú 16). |

**Tổng kết đếm (phiên này):** nghiêm trọng **1** (drift do V32 gãy hệ địa chỉ doc tay — không có phát hiện nghiêm trọng mới nào về code), nên sửa **8** (checklist doc thực thi một phần; tuyên bố V32 thiếu giới hạn bằng chứng; A2; tuyên bố "hoàn toàn bằng tay"; GOAL.md + số 3.049/3.103; từ vựng G8; A3; KT-02), ghi chú **8** (ctx thiếu trường thứ tư; bảng cơ chế verdict; số dòng GĐ1/GĐ2; doc thiết kế V32 §8; doc V32 chính xác về file:dòng; chunk còn dư 51.512 B; chỉ-kiểm-bằng-tay-thật +2 mục; PDF/space không kiểm lại). Không có phát hiện nghiêm trọng mới nào về code do Vòng 32 gây ra.

---

## Ý KIẾN VỀ VÒNG DOC RIÊNG: LÀM NGAY SAU V32 (TRƯỚC V33) — KHÔNG CHỜ SAU V35

Phiên 02 §2 #6 xếp vòng doc sau V35 để "gom drift của V32–V35 một lần", bù bằng checklist doc gắn vào từng vòng từ V32; Tổng quan Phiên 02 đã không hoàn toàn đồng thuận (biên bản §5.7). Sau V32, tôi đổi ý kiến từ "đồng ý có điều kiện" thành **đề xuất làm ngay sau V32**, vì 3 bằng chứng mới:

1. **Checklist đã chứng minh chỉ bao được một phần.** V32 là vòng đầu tiên mang checklist §5.4 — kết quả: roadmap cập nhật đúng 5/9 nhóm dòng nó chạm (header, §5, §8.1, R10, G8), còn §1.1/§2.3/§3.2/§9 + 0% doc vòng cũ được chạm. Cơ chế này làm chậm drift, không thay được vòng doc — đúng như Phiên 02 Tổng quan đã cảnh báo ("gộp chung không tự xảy ra"). Dựa vào nó thêm 3 vòng code nữa (V33–V35) sẽ tích lũy 3 đợt drift thay vì 1.
2. **V32 không chỉ thêm drift — nó gãy hệ tham chiếu.** Drift trước V32 là "dòng trạng thái lỗi thời" (đọc sai trạng thái). Drift sau V32 là "địa chỉ trỏ sai" (đọc sai code) — nặng hơn một bậc, vì người làm vòng sau dùng địa chỉ đó để tìm code mà sửa. Đặc biệt, **đặc tả V33 trong chính biên bản Phiên 02 đã trỏ sai** (phát hiện 1, 4) — vòng doc làm ngay sẽ đính chính đúng chỗ V33 cần đọc nhất.
3. **Vòng doc là doc-only, nhỏ, không cần battery, không chiếm vòng code theo nghĩa làm chậm code.** Nó không sửa code/script nên không tạo hồi quy; làm xong trong một lượt đối chiếu. Chi phí trì hoãn A2 một vòng (nếu đếm vòng doc là V33) nhỏ hơn chi phí làm A2 từ đặc tả trỏ sai chỗ — và nếu Điều hành muốn giữ A2 làm V33 thì vẫn có phương án trung gian (xem dưới).

**Phương án trung gian nếu Điều hành giữ A2 làm V33:** bắt buộc kèm vào phạm vi V33 một mục doc có tên — cập nhật địa chỉ cho đúng các file V33 chạm (`findNearestHandTarget` ở `handSession.ts`, `stepHandDrop`/dock effect, reconcile nhánh kệ) + sửa tuyên bố V31 — và ghi rõ trong doc V33 rằng các địa chỉ cũ trong biên bản Phiên 02 §4 đã chết. Không để V33 triển khai mà không sửa địa chỉ của chính nó. Vòng doc đầy đủ vẫn làm sau V35 để gom phần còn lại (GOAL.md, PDF v3, space, số PASS cũ).

**Phạm vi vòng doc riêng (đề xuất, doc-only):** (a) cập nhật ngược địa chỉ logic tay vào doc V29/V30a/V31/GĐ5 design/HAND_GD5_ROTATE + nhãn "ảnh chụp thời điểm" vào doc thiết kế V32 §8; (b) gắn nhãn ngày/ảnh chụp hoặc sửa tên hàm/ref ở roadmap §1.1/§2.3/§3.2/§9; (c) sửa câu "hoàn toàn bằng tay" (N-5) + hàng G8 kéo rời 1 tay; (d) cập nhật GOAL.md + đính chính số 3.049/3.103 trong doc cũ; (e) bảng cơ chế verdict vào thiết kế GĐ5 §3.5; (f) 1–2 dòng giới hạn bằng chứng vào doc V32 §6.3 (phát hiện 3) + đính chính 2 bổ sung trường `pullRedockVerdict` (ghi chú 10); (g) kiểm lại PDF v2 §7 + space. Không viết lại nội dung đánh giá gốc của roadmap (ảnh chụp thời điểm trước khi làm — giá trị lịch sử còn nguyên).

---

## ƯU TIÊN LỚN NHẤT LÚC NÀY (góc tổng quan — không kết luận thay Điều hành)

**Vòng doc riêng ngay sau V32, rồi A2 → WF-04 → WF-05 bước 1.**

Vì, theo tiêu chí của tôi (nhất quán tổng thể/thành phần trước, rồi tới completeness, rồi tới tác động chặn workflow):
1. **KT-01/A4 đã đóng, A1 đã đóng** — không còn mục nghiêm trọng nào về code tay. Mục nghiêm trọng duy nhất còn lại là drift do V32 (phát hiện 1), và nó là **doc-only, làm được ngay, không cần tay thật/lab/người ngoài** — tức là mục rẻ nhất trong backlog mà lại chặn vòng kế tiếp. Sửa nó trước là đúng thứ tự "dọn đường cho vòng sau".
2. **A2 (+ N-5a) là mục code tiếp theo** (V33 theo quyết định Phiên 02): tay "cầm" được vật trên kệ + chặn bước lấy đồ từ kệ ở mọi workflow có đồ gợi ý trên kệ — là lỗi nhất quán còn lại có tác động rộng nhất ở tầng tay sau khi KT-01 đóng. WF-04/WF-05 chặn cả workflow trong app thật (nặng hơn về "không thể làm"), nhưng vẫn cần quyết định phạm vi trước khi code (Phiên 02 §3 điểm 4) — A2 thì phạm vi đã chắc chắn (2 điều kiện lọc + chuyển slot + test kệ→bàn), chỉ cần cập nhật địa chỉ mới.
3. **WF-04 (V34) rồi WF-05 bước 1 (V35)** giữ nguyên thứ tự Phiên 02: WF-04 nay là "không bao giờ pass" (không chỉ "chấm sai"); WF-05 tách 2 bước như đã quyết. V32 không chạm guard nào nên không có lý do gì đổi thứ tự hai mục này vì V32.
4. Sau đó theo backlog Phiên 02: vòng doc đầy đủ (nếu vòng doc ngay sau V32 chỉ làm phần tay thì phần còn lại gom sau V35), N-2, WF-05 bước 2, WF-15, A3, KT-02, PHM follow-up, WF-11 (3 vòng nhỏ), WF-01 b.1, KT-04/KT-05, rubric C-20, nhóm guard, S-9/S-10, N-5b. Tôi không xếp lại các mục ngoài phạm vi tổng quan.

**Điểm bất đồng / lưu ý cho AI Điều hành:** tôi **đồng thuận** với quyết định Phiên 02 §3 (V32 = KT-01+A4 — nay đã xong đúng) và §4 (V33 = A2, V34 = WF-04) về **thứ tự các mục code**. Điểm duy nhất tôi **đổi so với Phiên 02**: vòng doc riêng từ "sau V35" lên **"ngay sau V32, trước V33"** (lý do ở mục ý kiến trên — bằng chứng mới là checklist §5.4 chỉ thực thi một phần + V32 gãy hệ địa chỉ). Nếu Điều hành giữ A2 làm V33 thì tôi đề xuất phương án trung gian (kèm mục doc có tên vào V33, xem trên) thay vì bỏ qua vòng doc. Ngoài ra tôi không đề xuất sửa code chi tiết (phần của AI Kỹ thuật) và không kết luận thay Điều hành — báo cáo này chỉ là đánh giá tổng quan.

**Giới hạn của báo cáo này (nói thẳng):** tôi không tự chạy tsc/build/battery (dùng số parent đã kiểm chứng: 68/68 script, chunk 997.064 B); tôi không rà lại toàn bộ C-01..C-25 từng hạng mục; B1/B2/B3, PDF v2 §7 và space tôi ghi theo Phiên 02, chưa tự kiểm chứng độc lập trong phiên này (ghi chú 17); mọi số test/chunk trong báo cáo đều lấy từ kết quả chạy thật đã ghi trong doc/parent, các số còn lại (vd thời gian rơi ~270 ms từ 0,35 m) đã ghi rõ là tính từ công thức, không phải số đo.

— AI Tổng quan, Hội đồng AI OpenLab 3D, Phiên 03, 2026-11-27. Chỉ đọc + đánh giá; không sửa code, không git/push/merge.
