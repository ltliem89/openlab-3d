# BÁO CÁO TỔNG QUAN — HỘI ĐỒNG AI CẢI TIẾN OPENLAB 3D, PHIÊN 05

**Ngày:** 2026-11-27
**Người lập:** AI Tổng quan (theo điều lệ `docs/implementation/HOI_DONG_AI_OPENLAB.md` §1.1)
**Ngôn ngữ:** tiếng Việt

## 0. Trạng thái hệ thống lúc đánh giá

- Bản sao chạy thử `~/workspace/openlab-3d-v250-run` = v2.5.0 + Vòng 1–34 + Iron Man GĐ1–GĐ5.
- Vòng 34 (WF-04 phương án (a) — đổi nhãn + fail-trung-thực + sửa OR + quét dead-asset) đã xong và parent đã kiểm chứng: script mới `scripts/verify-vong34-wf04-honest.ts` **89 PASSED**, tsc 0, build 0, **70/70 script xanh**, chunk chính **997.770 B** (trần 1.048.576 B, dư 50.806 B; +130 B so với Vòng 33).
- Tài liệu đầu vào đã đọc toàn bộ: điều lệ §1.1; biên bản Phiên 04 (`hoi-dong/PHIEN_04/05-dieu-hanh-quyet-dinh.md` — đặc biệt §3 điểm 6 điều kiện kích hoạt vòng doc, §4 backlog, §5.1 bất đồng vòng doc V36/V37); báo cáo Tổng quan Phiên 04 (`hoi-dong/PHIEN_04/01-tong-quan.md`); doc Vòng 34 (`INTL_VONG34_WF04_HONEST.md` toàn bộ); code thật các file V34 chạm (`src/experiments/ExperimentWorkflows.ts` khối WF-04, `src/i18n/vi.ts` / `en.ts`, `src/data/mockCatalog.ts`, `src/hand-tracking/handSession.ts`, `src/App.tsx` vùng reconcile kệ + `handleHandEvent`); roadmap `HAND_ROADMAP_IRONMAN.md` (§1.1, §2.2 G8, §2.3, §3.2, §5, §9); design GĐ5 `HAND_GD5_ROTATE_PULL_DESIGN.md` (§3.2/§3.5); doc V30a `HAND_GD5_PULL_APART.md`; doc V29 `INTL_VONG29_HAND_DROP_LANDING.md`; doc V31 `INTL_VONG31_HAND_GAUZE_DROP.md` §5; `GOAL.md` của goal `openlab-3d-v2-5-0-release-and-vercel-deployment`; PDF lộ trình chuẩn quốc tế v2 (`lo-trinh-chuan-quoc-te-openlab-3d.pdf`, đã đọc §7 + các mục liên quan).
- Số test/chunk trong báo cáo này chỉ lấy từ kết quả parent đã kiểm chứng (Vòng 34) hoặc từ doc vòng ghi kết quả chạy thật; tôi **không chạy lại battery/tsc/build** trong phiên này (nhiệm vụ chỉ đọc + đánh giá). Chỗ nào chưa đo thì ghi rõ "chưa đo".

**Tóm tắt số phát hiện:** 1 nghiêm trọng / 7 nên sửa / 6 ghi chú.
Phát hiện nghiêm trọng nhất: **doc drift còn lại (N-1 Phiên 04) vẫn nguyên vẹn, và phiên này kiểm chứng thêm được 2 điểm drift mới thuộc cùng nhóm** — PDF v2 §7 (giai đoạn chiều sâu + phạm vi tay thứ hai đã lỗi thời sau GĐ2/GĐ3) và range reconcile kệ `:1756` sai ở cả 3 tài liệu (xem S-3, S-5). Ngược lại, **mục doc có tên của V34 đã kiểm chứng ĐẠT ĐỦ với 1 khiếm khuyết duy nhất** (S-3), và **điều kiện trigger kéo vòng doc lên sớm KHÔNG kích hoạt** (xem §4).

---

## 1. Phát hiện mức NGHIÊM TRỌNG

### N-1. Doc drift còn lại vẫn gãy hệ tham chiếu — người làm Vòng 35 đọc sai code nếu chỉ theo tài liệu (kế thừa Phiên 04, còn nguyên + thêm 2 điểm mới)

- **Vị trí:**
  - `docs/implementation/HAND_ROADMAP_IRONMAN.md` §1.1 (dòng ~60–80), §3.2 (dòng ~219–230), §2.2 G8 (dòng 191), §2.3, §5 (dòng 407–424), §9 (dòng 505–540);
  - `docs/implementation/HAND_GD5_ROTATE_PULL_DESIGN.md` §3.2 (bảng kiến trúc), §3.5 (dòng ~305–310);
  - `~/workspace/goals/openlab-3d-v2-5-0-release-and-vercel-deployment/GOAL.md` (toàn file, 19 dòng);
  - PDF lộ trình v2 §7 + §3/§9 (xem S-5 — điểm mới kiểm được trong phiên này).
- **Hành vi hiện tại (đã đọc thật trong phiên này, không chép lại Phiên 04):**
  - Roadmap §1.1 vẫn mô tả kiến trúc **trước lộ trình** như trạng thái hiện tại: "Cầm (grab): … (`App.tsx handleHandEvent`, `nearest()`)", "Di chuyển: Commit logic 100 ms/lần qua `handleUpdateInstanceTransform`", "Buông: `vy = 0, vx = vz = 0` — rơi thẳng đứng thuần túy", "Mapping trục: **YẾU — lỗi thiết kế**". Kiểm chứng trong phiên này: `nearest()` **không còn định nghĩa hay lời gọi nào** trong toàn bộ `src/` (chỉ còn nhắc tên trong comment `handMath.ts:1450, 1472, 1504` dạng "luật nearest() GĐ1"); `handleHandEvent` còn tồn tại ở `App.tsx:2782` nhưng nay chỉ là **vỏ mỏng** (build ctx + hỏi verdict rồi gọi reducer ở `handSession.ts`) — người đọc mở `handleHandEvent` sẽ không tìm thấy logic cầm ở đó; `startHandDrop` chỉ còn **2 lần xuất hiện, cả hai đều là comment** (`App.tsx:1479, 2600`), logic rơi nay là `stepHandDrop` ở `handSession.ts:856`.
  - Roadmap §3.2: "Vật dưới con trỏ (nearest, bán kính 20 cm, xét cả cao) | `nearest()` ở `handleHandEvent`" — địa chỉ chết (xác nhận bằng grep ở trên); đúng là `findNearestHandTarget` ở `handSession.ts:292`.
  - Design GĐ5 §3.2: "`src/App.tsx` `startHandDrop` (~:2511)" và "`src/App.tsx` `handleHandEvent` (~:2468)" — `startHandDrop` đã chết (chỉ còn comment), `handleHandEvent` đã dời xuống `:2782` và chỉ còn là vỏ. §3.5: "kênh `openlab:hand-drop-verdict` … chỉ verdict **ống đong**" — sai sau V30a (verdict gắn lại) và V31 (verdict lưới).
  - Roadmap §9: bảng "file sẽ đổi theo phase" không có nhãn thời điểm — đọc như việc sắp làm trong khi GĐ1–GĐ5 đã làm xong; dòng cuối "Không đổi trong toàn lộ trình: guard WF-01–WF-15" **sai** — guard WF-11 s1 đã đổi ở Vòng 13 (3 điều kiện stack s1g–s1k).
  - `GOAL.md` đóng băng ở "Status (2026-11-27 sáng, đã kiểm chứng)": chỉ tới Vòng 17 bước (1), "Vòng 6–16 CHƯA đẩy lên GitHub (đang tạm dừng)"; không một dòng nào về Vòng 18–34 hay GĐ1–GĐ5. Mục "Còn chờ" cũng lỗi thời: "Follow mechanism: chờ user trả lời 6 câu hỏi UX" (đã trả lời, làm ở Vòng 23), "Rubric C-20: chờ user duyệt số" (đã duyệt, Vòng 24).
  - Tiêu đề GĐ1–GĐ4 (roadmap :335, :360, :375, :392) **không có nhãn trạng thái**, trong khi GĐ5 (:407) có "(**ĐÃ LÀM** …)".
  - **Mới trong phiên này (2 điểm):** PDF v2 §7 lỗi thời về giai đoạn chiều sâu + phạm vi tay thứ hai (xem S-5); range reconcile kệ `:1756` sai ở cả 3 tài liệu (xem S-3).
- **Hành vi đúng:** mọi địa chỉ code trong tài liệu hiện hành trỏ đúng file đang chứa code; mọi bảng trạng thái ghi rõ thời điểm chụp + trạng thái hiện tại; GOAL.md phản ánh đúng Vòng 34.
- **Đề xuất sửa (cho vòng doc, không phải vòng code):** vòng doc đầy đủ (V37 theo quyết định Phiên 04, xem §4–§5) xử lý toàn bộ nhóm này theo checklist Phiên 04 §2 #6 — gắn nhãn "ảnh chụp trước lộ trình / lúc thiết kế" cho §1.1, §3.2, §9 và design GĐ5 §3.2/§3.5 (hoặc sửa địa chỉ đúng), thêm nhãn ĐÃ LÀM/CHƯA XONG cho GĐ1–GĐ4, sửa câu "Không đổi … guard WF-01–WF-15", cập nhật GOAL.md tới Vòng 34, sửa PDF v2 §7 + §3/§9 (hoặc ghi rõ cần bản v3), sửa range reconcile thành 1731–1761 (S-3).
- **Vì sao vẫn xếp nghiêm trọng (dù V34 đã chứng minh containment hoạt động):** drift còn lại chặn **người đọc** hiểu sai trạng thái/code — đặc biệt người làm V35/V36 nếu tra roadmap §1.1/§3.2 hay design GĐ5 §3.2 để hiểu đường rơi tay sẽ mở `startHandDrop`/`nearest()` vốn không còn tồn tại (chỉ còn comment). V34 không làm tăng drift ở nhóm này (V34 không chạm các file trên), nhưng cũng không giảm được điểm nào trong nhóm này.

---

## 2. Phát hiện mức NÊN SỬA

### S-1. Roadmap §2.2 G8 (dòng 191): "tay trái giữ, tay phải kéo" vẫn mâu thuẫn với Vòng 30a — còn nguyên

- **Vị trí:** `HAND_ROADMAP_IRONMAN.md:191` — cột GĐ5: "Xoay vật 2 tay / kéo rời bộ phận: tay trái giữ, tay phải kéo". Liên quan: `:409` "2 tay xoay vật, kéo rời linh kiện" (diễn đạt nhập nhằng cùng hướng).
- **Hành vi hiện tại:** kéo rời ở Vòng 30a là **1 tay**. Bằng chứng đọc thật trong phiên này: `HAND_GD5_PULL_APART.md` §0 — "Kéo rời = kéo thường vật con đang gắn, khác ở ngưỡng" (kéo thường = tay đang cầm kéo, không tay thứ hai); `updatePullState` ở `handMath.ts:1381–1385` chỉ nhận `(state, distanceM, canRedock)` — **không có tham số tay thứ hai**; `pullAnchor` = điểm tay lúc chụm của chính tay đang cầm (`handSession.ts:289` comment "chủ ý của Vòng 30a (kéo rời)", đánh giá kéo rời tại điểm tay cuối `:646, :710`). Tay thứ hai chỉ dùng cho xoay GĐ5 (Vòng 30b).
- **Hành vi đúng:** "G8 chụm 2 tay → xoay vật; kéo rời: 1 tay kéo vật con ra khỏi vật cha (Vòng 30a)".
- **Đề xuất sửa:** sửa 1 dòng `:191` + làm rõ `:409` trong vòng doc; đồng thời kiểm tra các chỗ khác còn mô tả kéo rời 2 tay. Ghi nhận thêm (đã grep): doc thiết kế GĐ5 **không** chứa cụm "tay trái giữ, tay phải kéo" — cụm sai chỉ nằm ở roadmap, không lan sang design doc.
- **Lưu ý phạm vi:** đây là mâu thuẫn từ vựng trong tài liệu, không phải lỗi code — code V30a đúng (1 tay), chỉ tài liệu mô tả sai.

### S-2. Doc V31 §5 vẫn trích cách đếm tổng PASS cũ 3.103 — còn nguyên

- **Vị trí:** `INTL_VONG31_HAND_GAUZE_DROP.md:59` — "Toàn bộ battery: 67/67 script verify exit 0, **3.103 PASS**, 0 FAIL, 3 SKIP (3.049 + 54 Vòng 31…)".
- **Hành vi hiện tại:** con số 3.103 theo phép cộng baseline cũ; quyết định Phiên 03 §0 / Phiên 04 §0 đã chốt cách trích chuẩn và "3.049 / 3.103 KHÔNG trích dẫn làm tổng số check PASS trong tài liệu chính thức nữa". Doc V31 có kèm lưu ý về cách đếm (giảm nhẹ), nhưng con số 3.103 vẫn nằm ở vị trí trích dẫn chính của §5. V34 không chạm doc V31 nên điểm này còn nguyên; doc V34 §3 trích đúng chuẩn mới ("70/70 script exit 0, 0 FAIL; tổng chuẩn 3.146 PASSED (50 script định dạng chuẩn…)") nên không có điểm cũ mới nào thêm vào.
- **Hành vi đúng:** §5 chỉ trích "67/67 script exit 0, 0 FAIL" + số check của suite V31 (54), không cộng dồn kiểu cũ.
- **Đề xuất sửa:** vòng doc sửa 1 dòng §5 của doc V31 (giữ nguyên lưu ý về cách đếm như bằng chứng lịch sử).

### S-3. (MỚI) Range reconcile kệ `:1756` là sai — nhánh kệ đóng ở `:1761`, không phải `:1756`; cả 3 tài liệu đều ghi sai đầu cuối

- **Vị trí:** `INTL_VONG33_A2_SHELF.md` (ghi "1730–1756"); `hoi-dong/PHIEN_04/05-dieu-hanh-quyet-dinh.md` §1.2.1 (ghi "đúng là App.tsx:1730–1756"); `INTL_VONG34_WF04_HONEST.md` §2.5 (ghi "Reconcile kệ là App.tsx:1731–1756 … V34 lấy 1731–1756 làm chuẩn").
- **Hành vi hiện tại (đọc code thật):** nhánh kệ trong `App.tsx`: comment mở đầu `:1731` ("0. Nếu thiết bị đang nằm trong Khu trưng bày…"), `if (inst.instanceState.attachmentSlot === 'shelf')` tại `:1732`, object literal đóng `:1760` (`};`), `}` đóng `if` tại **`:1761`**. Dòng `:1756` là `...inst.instanceState,` — **giữa object literal**, bên trong nhánh. Dòng `:1730` là `const arch = instAsset?.geometry.proceduralArchetype;` — không thuộc nhánh kệ. Như vậy cả 3 tài liệu đều sai: V33 + biên bản Phiên 04 sai cả đầu (`:1730`) lẫn cuối (`:1756`); doc V34 sửa đúng đầu (`:1731`) nhưng giữ nguyên cuối sai (`:1756`) rồi tuyên bố đó là "chuẩn".
- **Hành vi đúng:** reconcile kệ = `App.tsx:1731–1761` (comment `:1731`, `if` `:1732`, đóng `:1761`). Khối scale-restore ngay sau là riêng biệt (`:1763–1776`), không gộp vào range này.
- **Đề xuất sửa:** vòng doc sửa range đúng ở cả 3 chỗ (hoặc ít nhất ghi range chuẩn vào tài liệu hiện hành); **quy tắc cho các vòng sau:** mọi range nào tuyên bố là "chuẩn" phải kiểm bằng cách đọc tới dấu `}` đóng, không sao chép range từ doc vòng trước. Mục doc có tên của V35 nếu nhắc reconcile kệ thì phải ghi `1731–1761`, không ghi `1731–1756`.
- **Vì sao đây là khiếm khuyết duy nhất của mục doc V34 nhưng vẫn xếp nên sửa (không phải nghiêm trọng):** đây là lỗi trích dòng trong tài liệu, không ảnh hưởng chức năng code, và phần còn lại của mục doc V34 đã đúng (xem §3). Nhưng nó đã được tuyên bố là "chuẩn" nên vòng sau sẽ sao chép tiếp nếu không sửa — đúng kiểu drift mà cơ chế containment sinh ra để chặn.

### S-4. Roadmap §5 vẫn không nhắc `commit-slot` ngoài dòng 414–416 — còn nguyên (S-6 Phiên 04)

- **Vị trí:** `HAND_ROADMAP_IRONMAN.md:407–424` (mục GĐ5).
- **Hành vi hiện tại:** dòng 414–416 đã sửa đúng ở V33 ("WF-11 s1 làm được bằng tay… Vòng 33 đóng N-5a… lấy đồ từ kệ xuống bàn và châm lửa (N-5b) vẫn cần chuột"). Nhưng mục GĐ5 không nhắc **A2/V33** ngoài 3 dòng đó: không nhắc `commit-slot`, không nhắc tap kệ cũng bị chặn — người đọc §5 không biết đường thả tay giờ đổi slot khi buông xuống bàn. V34 không chạm roadmap nên còn nguyên.
- **Hành vi đúng:** §5 ghi đủ: lọc kệ/ẩn ở `findNearestHandTarget` + `commit-slot` khi buông xuống bàn (V33) + range reconcile đúng 1731–1761 (kèm S-3).
- **Đề xuất sửa:** bổ sung 1–2 dòng vào §5 trong vòng doc.

### S-5. (MỚI — kiểm được trong phiên này) PDF v2 §7 + §3/§9 đã lỗi thời ở 2 điểm về tay-camera, và 3 con số trạng thái đã cũ

- **Vị trí:** `~/workspace/goals/openlab-3d-v2-5-0-release-and-vercel-deployment/files/lo-trinh-chuan-quoc-te-openlab-3d/lo-trinh-chuan-quoc-te-openlab-3d.pdf` (v2, 26/11/2026) — §7 "Chuẩn tương tác bằng tay qua camera", §3 bảng hiện trạng, §9 bảng chỉ số.
- **Hành vi hiện tại (đã đọc PDF thật trong phiên này):** phần lớn §7 vẫn đúng như đặc tả chuẩn (pinch vào < 0,30 / ra > 0,45, giữ 150–300 ms; khóa cầm lại 300 ms; đóng băng 200–300 ms khi mất dấu tay rồi buông nhẹ; trọng lực một nguồn). Nhưng 2 điểm đã lỗi thời sau GĐ2/GĐ3:
  1. §7 "Chiều vào-ra: … giai đoạn đầu, vật di chuyển trên mặt phẳng bàn cộng nâng lên-hạ xuống, **chiều sâu cố định tại thời điểm cầm** — đã đủ cho đa số thao tác… Chiều vào-ra tự do chỉ là thử nghiệm ở HAND-02" — GĐ2 đã triển khai chiều sâu tự do qua kích thước bàn tay (không còn "cố định tại thời điểm cầm"). PDF mô tả giai đoạn đã qua như giai đoạn hiện tại.
  2. INT-4 HAND-03: "**Chỉ thêm bàn tay thứ hai ở workflow thật sự cần hai tay**" — GĐ3 đã triển khai zoom 2 tay chung (không giới hạn theo workflow cần), và GĐ5 xoay 2 tay chung cho mọi vật. Phạm vi tay thứ hai trong PDF hẹp hơn thực tế đã làm.
  - Ngoài §7, §3/§9 còn 3 con số trạng thái đã cũ: "40 thiết bị trong catalog" (catalog nay đếm lại **52 assetId** — Phiên 04 G2); §9 "6 / 15 workflow có guard thật" (nay nhiều hơn sau các vòng guard WF-07/08/11…); §3 "Chưa có nút camera trong phòng lab" (camera đã có trong repo từ GĐ1–GĐ5).
- **Hành vi đúng:** PDF v2 §7 phản ánh đúng giai đoạn chiều sâu và phạm vi tay thứ hai hiện tại, hoặc được ghi rõ "cần bản v3"; các con số §3/§9 cập nhật theo trạng thái Vòng 34.
- **Đề xuất sửa:** vòng doc quyết định PDF v2 có cần bản v3 không (2 điểm §7 + 3 con số trên là nội dung v3 tối thiểu), hoặc gắn chú thích đính chính vào mục doc của vòng doc. **Space "Quản lý dự án OpenLab 3D": chưa kiểm được trong phiên này** — không gian quản lý dự án là hệ thống ngoài, phiên này không có đường truy cập từ bản sao chạy thử; ghi rõ để vòng doc mở trực tiếp (xem G-5).

### S-6. Mid-fall: comment khẳng định reconcile "tạm kéo vị trí logic về kệ — vô hại" nhưng không có test nào khóa — còn nguyên (S-4 Phiên 04, chờ Kỹ thuật)

- **Vị trí:** `src/hand-tracking/handSession.ts:947–953` (comment trong `stepHandDrop`, trước `shelfLanding`); hành vi liên quan `src/App.tsx:1732` (nhánh kệ).
- **Hành vi hiện tại:** các tick rơi giữa chừng (chưa landed) chỉ phát `commit-position`; nếu vật đang rơi có slot `'shelf'` (bị chuột đưa lên kệ giữa lúc tay đang cầm), reconcile ở `commitHandPosition` sẽ ghi đè vị trí logic về kệ cho tới tick landed mới sửa bằng `commit-slot`. Comment khẳng định "vô hại (mỗi tick bị supersede bởi tick sau; tầng trực quan theo tay, không đọc vị trí logic; chỉ tick landed mới quyết định trạng thái cuối)". Trạng thái cuối đúng (đã khóa bằng test V33 §4), nhưng khẳng định "tầng trực quan theo tay" trong lúc rơi giữa chừng **không có test nào kiểm**. V34 không chạm vùng này nên còn nguyên.
- **Hành vi đúng:** hoặc test khóa hành vi mid-fall (vật rơi giữa chừng không hiển thị ở vị trí kệ), hoặc comment ghi rõ đây là giới hạn chưa kiểm bằng test.
- **Đề xuất sửa:** giao cho AI Kỹ thuật xác nhận trong Phiên 05 (đây là phán đoán kỹ thuật, ngoài phạm vi Tổng quan — Phiên 04 §7.4 đã để lại cho phiên này): nếu trực quan thật sự theo tay thì chỉ cần sửa comment thành "chưa có test hành vi mid-fall"; nếu trực quan đọc vị trí logic thì đây là glitch hiển thị ~200–300 ms trong trường hợp biên và cần vòng sửa riêng. Tôi không đề xuất sửa code chi tiết ở đây.

### S-7. Roadmap §2.3 viết ở thì tương lai cho việc GĐ1 đã làm xong ("khi làm GĐ1 phải xử lý `mirrorHandedness`")

- **Vị trí:** `HAND_ROADMAP_IRONMAN.md` §2.3 — "**Tay trái:** MediaPipe gán trái/phải… — khi làm GĐ1 phải xử lý `mirrorHandedness` (nghiên cứu §1.2)…".
- **Hành vi hiện tại:** `mirrorHandedness` đã tồn tại và đã dùng — `handMath.ts:933` (`export function mirrorHandedness`), `HandCameraPanel.tsx:38` ("Tay trái/phải theo nhãn MediaPipe qua mirrorHandedness"). Câu trong §2.3 đọc như việc sắp làm, trong khi GĐ1 đã xong.
- **Hành vi đúng:** §2.3 ghi ở thì hoàn thành ("GĐ1 đã xử lý `mirrorHandedness` ở `handMath.ts:933`") hoặc gắn nhãn "ảnh chụp trước lộ trình".
- **Đề xuất sửa:** sửa 1 dòng trong vòng doc, cùng nhóm N-1. Mức nhỏ — ghi lại để vòng doc không phải đi tìm lại.

---

## 3. Kiểm chứng tích cực — mục doc có tên của V34 đã làm ĐỦ (trừ S-3)

Đối chiếu quyết định Phiên 04 §3 mục 11 ("V34 bắt buộc kèm 1 mục doc có tên như V33") với file thật. Doc V34 §4 là mục doc có tên đó; kiểm từng mục:

| Mục doc V34 §4 tuyên bố | Kiểm chứng (đọc thật trong phiên này) | Kết quả |
|---|---|---|
| `ExperimentWorkflows.ts` :360–486 — khối WF-04 | Header `:360`, workflow `:368`, guard OR `:397` (`if (!track \|\| gates.length < 2)`), check bi `:450–451` (`=== 'OL3D-EQP-SPH-0001'`), nhánh s3f `:478–481` (return s3f `:480`; lưu ý nhỏ xem G-3), khối đóng `:486` | **Đúng** |
| `src/i18n/vi.ts` :371–381 — wf04 s1a/s1b/s2b/s3d + s3e/s3f | `wf04:` tại `:371`; s3e `:380`, s3f `:381` (đúng nội dung S1/S2) | **Đúng** |
| `src/i18n/en.ts` :365–375 — tương ứng | `wf04:` tại `:365`; s3e `:374`, s3f `:375` (dịch đầy đủ "assumed from the problem statement", "timed by hand") | **Đúng** |
| `mockCatalog.ts` :3020, :643 — STW notes, SPH Ø20 mm | `leastCount` `:3020` đúng notes "Độ phân giải phần cứng thật; độ phân giải trong mô phỏng là 0,45 s/tick"; SPH summary `:643` đúng "đường kính 20 mm" | **Đúng** |
| `handSession.ts` :209, :942 — comment `:1731` → `:1732` | Cả hai chỗ nay ghi `App.tsx:1732`; `if` kệ thật ở `App.tsx:1732` | **Đúng** |
| `scripts/verify-vong34-wf04-honest.ts` mới | File tồn tại (21.653 B); §0 `EXPECTED_DEAD` đúng 15 chuỗi (xem §4); §6 khóa tĩnh `commitSlotLine === 2708` (`:215`); §8 kiểm doc bắt buộc (`:246–247`) | **Đúng** |
| `scripts/verify-vong15-gum-remaining.ts` §A.0/a.1 — fixture gắn bi + 4 check | Fixture SPH `:49–52`; check s3e `:141`, s3f 1 tick `:144–145`, s3f 2 tick `:185–186`; nhãn `(A.0)` `:58`, `(a.1)` `:162` tồn tại | **Đúng** |
| `scripts/verify-i18n.ts` fixture + key count 191 → 193 | Fixture WF-04 s3 gắn bi `:219–220` (0,5 s → s3f; 1,35 s → s3d); assert key count `193` tại `:277` | **Đúng** |
| "Không có địa chỉ cũ nào chết thêm ở V34 ngoài 2 tham chiếu S-5" | Đúng về thực chất (xem §4 điểm b: 0 địa chỉ chết mới). Nhưng có 1 ngoại lệ nhỏ về trích dòng — xem S-3 (range `:1756` sai, đúng `:1761`) và G-3 | **Đúng, trừ S-3/G-3** |

**Đính chính Phiên 04 (§5 doc V34) — kiểm lại trong phiên này:**

| Đính chính | Kiểm chứng | Kết quả |
|---|---|---|
| §5.1: tên file doc là HONEST (theo brief parent), không phải TRUTHFUL (theo biên bản Phiên 04 §3) | `INTL_VONG34_WF04_HONEST.md` tồn tại; `INTL_VONG34_WF04_TRUTHFUL.md` **không tồn tại** (ls xác nhận) | **Đúng — V34 làm theo brief** |
| §5.2: số check `===` là 29, không phải 28 | Đếm lại trong phiên này: `grep -o "=== 'OL3D-…'" | sort -u` = **29** (28 cũ + 1 check SPH-0001 mới ở `:450`) | **Đúng** |
| §5.3 / §2.5 claim 1 (S-5 sai): `case 'commit-slot'` ở `:2708`, không phải `:2709` | `App.tsx:2708` đúng là `case 'commit-slot':`; doc V33 ghi đúng `:2708` nên không sửa doc | **Đúng — S-5 sai ở claim này** |
| §5.3 / §2.5 claim 2 (S-5 đúng): comment ghi `:1731` sai, `if` kệ ở `:1732` | Comment `:209` + `:942` đã sửa thành `:1732`; `if` thật ở `:1732` | **Đúng — đã sửa đủ 2 chỗ** |

**Kết luận kiểm chứng mục doc V34: ĐẠT ĐỦ, với 1 khiếm khuyết (S-3).** Cả 8 địa chỉ §4 đều đúng; cả 3 đính chính §5 đều đúng. Khiếm khuyết duy nhất là range reconcile `:1756` (đúng `:1761`) — V34 sửa đúng đầu range nhưng giữ nguyên cuối sai rồi tuyên bố làm "chuẩn". Cơ chế containment vẫn hoạt động: V34 không dời code, không tạo địa chỉ chết mới (xem §4), và mục doc có tên đã ghi đúng mọi file V34 chạm.

---

## 4. Điều kiện trigger kéo vòng doc lên sớm — KHÔNG kích hoạt (kiểm từng điểm bằng bằng chứng)

Điều kiện Phiên 04 §3 điểm 6: nếu V34 hoặc V35 (a) dời code sang file khác, hoặc (b) phát hiện thêm ≥ 2 địa chỉ chết mới trong lúc làm, hoặc (c) không kèm được mục doc có tên như V33 — thì vòng doc đầy đủ kéo lên ngay sau vòng đó, trước vòng kế tiếp.

### (a) Dời code sang file khác — KHÔNG

- Bằng chứng: danh sách file sửa trong khung giờ V34 (12:00–13:00 ngày 27/11, theo mtime) trong `src/` + `scripts/` đúng 8 file doc V34 §4 liệt kê (`mockCatalog.ts`, `ExperimentWorkflows.ts`, `handSession.ts`, `vi.ts`, `en.ts`, `verify-i18n.ts`, `verify-vong15-gum-remaining.ts`, `verify-vong34-wf04-honest.ts` mới) — **tất cả đều là file đã tồn tại**, không có module nào được tách/dời sang file mới. File mới duy nhất là script verify (file kiểm định, không phải code sản phẩm được dời đi). Không có thay đổi import nào trỏ sang file khác. V34 chỉ sửa trong các file cũ + thêm 1 script test.

### (b) Phát hiện thêm ≥ 2 địa chỉ chết mới — KHÔNG (0 địa chỉ mới)

- Bằng chứng: 15 chuỗi dead-asset trong script V34 §0 (`EXPECTED_DEAD`, `verify-vong34-wf04-honest.ts:93`: AMM, BAT, GAT, KEY, LMP, MET, OVR, PHO, RAL, SPG, SWT, TIM, TMR, TRK, VMT) **trùng khớp từng chuỗi** với danh sách Chuyên môn Phiên 04 đã liệt kê (`hoi-dong/PHIEN_04/02-chuyen-mon.md:167` — "Danh sách 15 chuỗi `includes()` dead **không đổi**"). V34 không phát hiện thêm chuỗi nào — nó chỉ **khóa danh sách đã biết** thành test hồi quy (đúng mục đích của checklist Phiên 04 §3 mục 10). 2 tham chiếu dòng lệch 1 dòng (S-5) cũng đã biết từ Phiên 04, không phải phát hiện mới của V34.
- Lưu ý trung thực (không làm đổi kết luận trigger): V34 **có tạo ra 1 lỗi trích dòng mới** — range reconcile `:1756` tuyên bố làm "chuẩn" (S-3). Nhưng đó là **1** lỗi trích dòng trong tài liệu (không phải ≥ 2, và không phải "địa chỉ chết" theo nghĩa điều kiện (b) đặt ra — code ở `:1756` vẫn tồn tại, chỉ là range ghi sai). Vì vậy (b) vẫn KHÔNG kích hoạt, nhưng S-3 là bằng chứng cho thấy bước "tuyên bố chuẩn" cần thêm kiểm chứng (xem đề xuất ở S-3).

### (c) Không kèm được mục doc có tên — KHÔNG

- Bằng chứng: doc V34 §4 tồn tại và đã kiểm chứng ĐẠT ĐỦ (§3 trên) — cập nhật địa chỉ đúng các file V34 chạm + sửa tuyên bố V34 chạm (đính chính §5) + ghi rõ địa chỉ cũ nào đã chết (0 địa chỉ chết mới, §4 cuối). Khiếm khuyết S-3 không làm mất tư cách "đã kèm mục doc có tên".

**Kết luận trigger: cả 3 điểm đều KHÔNG kích hoạt → vòng doc đầy đủ KHÔNG kéo lên sớm; giữ sau V35 như quyết định Phiên 04 (xem §5).**

---

## 5. Kết luận — ưu tiên đề xuất (không kết luận thay Điều hành)

### 5.1. Vòng doc làm V36 hay V37 — lập trường của Tổng quan sau V34

**Lập trường của tôi: không đổi về nguyên tắc, chấp nhận V37 trong thực tế.**

- Phiên 04: tôi muốn vòng doc làm V36 (giữ quyết định Phiên 02/03: doc sau V35); Điều hành quyết KT-02 làm V36, vòng doc dời sang V37 — tôi chưa đồng thuận với việc dời này (§5.1 biên bản Phiên 04).
- Sau V34, **không có gì đổi về hướng ưu tiên của tôi**: drift (N-1) vẫn là phát hiện nghiêm trọng duy nhất của Tổng quan, và nó vẫn chặn người đọc hiểu sai code. Tôi vẫn cho rằng vòng doc càng sớm càng tốt.
- Nhưng **không có cơ sở mới để đòi kéo doc lên V36 thay KT-02**: trigger kéo sớm KHÔNG kích hoạt (§4); V34 chứng minh containment vẫn hoạt động (mục doc V34 đạt đủ trừ 1 lỗi dòng nhỏ); KT-02 là vòng nhỏ, là tiền đề cho mọi vòng rơi tay sau này, và V33 đã mở thêm bề mặt cho nó (lý do Phiên 04 §3 điểm 7 vẫn đứng). Đổi thứ tự lúc này chỉ vì "tôi vẫn muốn doc sớm" mà không có bằng chứng mới sẽ là đổi quyết định không có căn cứ.
- **Điểm bất đồng còn lại (giữ lại như Phiên 04):** vòng doc đã bị dời 3 lần (Phiên 02 → 03 → 04: V36 → V37). Nếu V35 kích hoạt trigger (§4) thì doc phải nhảy lên trước KT-02 theo điều kiện đảo ngược Phiên 04 §3 điểm 7 — van an toàn đó vẫn phải giữ. Và S-3 cho thấy ngay cả vòng có mục doc tốt như V34 vẫn lọt 1 lỗi trích dòng khi tuyên bố "chuẩn" — vòng doc V37 phải có bước kiểm lại mọi range đã tuyên bố là chuẩn, không chỉ sửa các điểm đã liệt kê.

### 5.2. Thứ tự đề xuất

1. **Giữ V35 = WF-05 bước 1** (asset công tắc kèm cơ chế đóng/mở + `isClosed: false` + sửa guard + test với assetId thật + mục doc có tên như V34). Không có phát hiện nào trong phiên này leo hạng trên WF-05 bước 1: drift N-1 đã có containment, KT-02 đã có vị trí V36, các mục nên sửa còn lại đều thuộc vòng doc hoặc cần thiết kế trước (N-5b, cử chỉ kệ).
2. **Giữ V36 = KT-02, V37 = vòng doc** (theo quyết định Phiên 04), với điều kiện đảo ngược: nếu V35 kích hoạt trigger (§4) thì vòng doc nhảy lên trước KT-02.
3. **Ưu tiên đề xuất #1 cho vòng doc V37:** xử lý nhóm N-1 trước tiên — roadmap §1.1/§3.2/§9, design GĐ5 §3.2/§3.5, GOAL.md, G8 (S-1), số PASS doc V31 (S-2), range reconcile 1731–1761 (S-3), roadmap §5 `commit-slot` (S-4), PDF v2 §7 + §3/§9 (S-5), §2.3 (S-7) — vì đó là nhóm "đọc sai code", nặng hơn nhóm "đọc sai trạng thái" (space, số dòng GĐ1/GĐ2).
4. **Yêu cầu kèm theo cho V35 (để quyết định "doc sau V35" không rỗng):** V35 bắt buộc kèm mục doc có tên như V34, và mục đó **không được trích lại range reconcile `1731–1756`** — nếu nhắc reconcile kệ thì ghi `1731–1761` (S-3); đồng thời ghi rõ địa chỉ cũ nào chết nếu có, như cơ chế V33/V34.

**Điều kiện dừng (§3 điều lệ): CHƯA đủ "HOÀN THIỆN (local)".**
Còn phát hiện nghiêm trọng làm được ở local (N-1 — vòng doc; WF-05, WF-15, N-2, N-5b theo backlog Phiên 04) và 7 mục nên sửa. Vòng 34 đã đóng đúng WF-04 phương án (a) ở tầng trung thực (không mở khóa workflow — doc V34 §0 ghi rõ) và kèm mục doc có tên đạt đủ trừ 1 lỗi dòng — nhưng học sinh vẫn chưa dùng được gì của Vòng 6–34 trên web (chưa merge/push), và phần kiểm bằng tay thật/máy thật vẫn hoàn toàn chưa đo.

---

## 6. Ghi chú

### G-1. Bảng kiểm chứng mục doc V34 đã đầy đủ ở §3 — không lặp lại ở đây

Mọi địa chỉ §4 của doc V34 đã đối chiếu từng file thật trong phiên này (bảng §3). Không có địa chỉ nào trong §4 sai ngoài S-3 (range cuối `:1756`).

### G-2. S-5 claim 2: dòng trích `:947` của Phiên 04 trỏ nhầm khối comment — nhưng V34 sửa đúng chỗ nên kết quả cuối đúng

- **Vị trí:** `hoi-dong/PHIEN_04/01-tong-quan.md` S-5 ("comment code `handSession.ts:947` — 'nhánh kệ (`App.tsx:1731`)'") vs code thật.
- **Hành vi hiện tại:** dòng chứa text "nhánh kệ (`App.tsx:1731`)" thực tế ở `handSession.ts:942` (nay đã sửa thành `:1732`); khối `:947–953` là **comment khác** — khối mid-fall ("Giới hạn trung thực: các tick rơi giữa chừng…", xem S-6). S-5 đúng về nội dung (comment ghi sai `:1731`) nhưng sai về dòng trích (`:947` thay vì `:942`). V34 đã sửa đúng 2 chỗ chứa text sai (`:209` và `:942`) nên kết quả cuối cùng đúng; chỉ ghi nhận để Phiên 06 khỏi đi tìm lại `:947` khi đối chiếu S-5.

### G-3. Doc V34 §2.1 trích nhánh s3f ":478–482" — thừa 1 dòng ở cuối (rất nhỏ)

- **Vị trí:** `INTL_VONG34_WF04_HONEST.md` §2.1 ("cảnh báo Δt ≤ 0,90 s … qua key riêng **s3f** (`:478–482`)") vs `src/experiments/ExperimentWorkflows.ts`.
- **Hành vi hiện tại:** `const lowTick` `:478`, `if (lowTick)` `:479`, return s3f `:480`, `}` `:481` — còn `:482` là return **s3d** (không cảnh báo). Range `:478–482` bao đúng khối s3f nhưng thừa 1 dòng s3d ở cuối. Mức rất nhỏ — không ảnh hưởng nội dung; ghi lại để vòng doc sửa cùng S-3 nếu chạm gần.

### G-4. Chunk chính còn dư 50.806 B — biên thu hẹp chậm, chưa thành điểm chặn

997.770 B sau V34 (+130 B so với V33; V33 tăng 576 B so với V32). Mức tăng V34 nhỏ và đúng tính chất vòng nhỏ. Ghi chú để Kỹ thuật/Ứng dụng theo dõi: nếu V35 (asset công tắc + cơ chế đóng/mở) tăng mạnh trở lại thì trần chunk có thể thành điểm chặn trước khi vòng doc tới.

### G-5. Space "Quản lý dự án OpenLab 3D" — chưa kiểm được trong phiên này, trạng thái không rõ

- **Vị trí:** space quản lý dự án (26 items C-01..C-25 + GĐ0) — hệ thống ngoài, không truy cập được từ bản sao chạy thử trong phiên này.
- **Hành vi hiện tại:** Phiên 03/04 ghi mục này thuộc nhóm drift chưa kiểm; phiên này tôi đã kiểm được PDF v2 §7 (S-5) nhưng **không mở được space** để đối chiếu (không có connector/đường truy cập từ phiên rà này). Không có bằng chứng mới cho thấy space đúng hay sai sau V34.
- **Đề xuất:** vòng doc V37 phải mở và đối chiếu trực tiếp (space có phản ánh Vòng 18–34 không); nếu Điều hành kéo vòng doc lên sớm thì đây là 1 trong các mục phải kiểm đầu tiên cùng PDF v2 §7.

### G-6. Giới hạn của phiên rà này

- Tôi không chạy lại battery/tsc/build (nhiệm vụ chỉ đọc + đánh giá); mọi số kiểm định lấy từ parent kiểm chứng V34 và doc vòng.
- Tôi không rà lại nội dung khoa học của guard (phạm vi Chuyên môn), hiệu năng/FPS/trễ tay (phạm vi Kỹ thuật), hay khả năng dùng thật trên máy trường (phạm vi Ứng dụng).
- Tôi không mở lại toàn bộ doc V29/V30a/V31 để rà drift từng dòng — chỉ đối chiếu các điểm Phiên 04 đã liệt kê + các điểm V34 chạm; vòng doc V37 phải rà toàn bộ nhóm này theo checklist Phiên 04 §2 #6.
