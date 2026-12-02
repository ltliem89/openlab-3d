# BÁO CÁO ĐÁNH GIÁ — AI TỔNG QUAN, PHIÊN 07

**Ngày:** 2026-11-27
**Trạng thái hệ thống lúc đánh giá:** bản sao chạy thử `~/workspace/openlab-3d-v250-run` = v2.5.0 + Vòng 1–36 + Iron Man GĐ1–GĐ5 (sau Vòng 36, chưa có code mới nào sau V36).
**Số kiểm định trong báo cáo này:** lấy từ kết quả parent đã kiểm chứng cho Vòng 36 — script mới `scripts/verify-vong36-kt02-s4.ts` **77 PASSED**, tsc 0, build 0, **72/72 script xanh**, chunk chính **1.001.898 B** (trần 1.048.576 B, dư 46.678 B). Tôi **không chạy lại battery/tsc/build** trong phiên này (nhiệm vụ chỉ đọc + đánh giá); mọi địa chỉ file:dòng dưới đây đều đọc thật từ code/doc trong phiên này, trừ chỗ ghi rõ "chưa kiểm được".
**Lưu ý phương pháp:** Phiên 07 khôi phục đúng điều lệ §2 bước 1 — parent điều phối trực tiếp 4 đánh giá viên độc lập; báo cáo này chỉ là góc Tổng quan, không dùng làm bằng chứng đồng thuận chéo cho các vai khác.

## 0. Kết luận tổng thể

Vòng 36 triển khai đúng quyết định Phiên 06 §3 (KT-02a/b/c + S-4 phương án A), không gây lỗi code mới ở phạm vi Tổng quan rà được, mục doc có tên kèm đủ và **đính chính đúng phần lớn** các điểm bắt buộc (range kệ 1732–1762, comment "vô hại" trong code, cơ chế S-4). Nhưng mục doc V36 có **1 khiếm khuyết mới về trích dẫn** (TQ-07-S-1): §2.6 ghi câu "vô hại" nằm trong doc V33 §2.2 — kiểm lại thì câu đó **không hề có trong doc V33** (grep toàn file = 0 lần "vô hại"); nguồn thật là comment code cũ + header script V33. Nội dung sửa thì đúng, nguồn trích thì sai — đúng kiểu drift mà vòng doc V37 sinh ra để chặn, và lần này chính doc V36 lại tạo ra một điểm drift mới.

Phát hiện nghiêm trọng duy nhất vẫn là doc drift TQ-N-1 — và V36 làm nó nặng thêm theo đúng cơ chế đã cảnh báo ở TQ-06-S-2: V36 chỉ sửa trong 1 file (`handSession.ts`) nhưng chèn dòng làm dời **mọi địa chỉ sau điểm chèn trong file đó**, trong khi trigger kéo vòng doc lên sớm (theo đúng chữ) **không bắt được trường hợp này**. Kẽ hở chữ nay không còn là giả thuyết — V36 chính là ví dụ minh họa (xem TQ-07-S-2).

Thứ tự V37 = vòng doc, V38 = WF-15 **còn đúng** (xem §4). Không có gì chen lên trước vòng doc.

## 1. Phát hiện

### 1.1 Nghiêm trọng (1)

**TQ-07-N-1 — Doc drift TQ-N-1 còn nguyên và nặng thêm sau V36 (kế thừa Phiên 05/06, chưa có vòng nào đóng).**
- `GOAL.md` vẫn đóng băng ở Vòng 17: `~/workspace/goals/openlab-3d-v2-5-0-release-and-vercel-deployment/GOAL.md:13` vẫn chỉ tới "Vòng 1–16 đã làm + Vòng 17 bước (1) đã xong"; không nhắc V18–V36 hay GĐ1–GĐ5. Mục "Còn chờ" vẫn lỗi thời ("Follow mechanism: chờ user trả lời 6 câu hỏi UX" — đã trả lời ở Vòng 23; "Rubric C-20: chờ user duyệt số" — đã duyệt ở Vòng 24).
- Roadmap `HAND_ROADMAP_IRONMAN.md` header `:3–4` nay đã lỗi thời thêm một nấc: vẫn ghi "GĐ1–GĐ5 ĐÃ TRIỂN KHAI + KIỂM ĐỊNH ở local (Vòng 29/30a/30b + Vòng 31 + Vòng 32 KT-01/A4); battery 68/68 script exit 0; chunk chính 997.064 B" — trạng thái thật sau V36 là **Vòng 1–36, 72/72 script, chunk 1.001.898 B**. Header này sai ở cả 3 con số.
- Roadmap §1.1 (`:60–80`), §3.2 (`:219–230`), §9 (`:505–540`) còn nguyên như Phiên 05 mô tả (đã đọc lại trong phiên này): §1.1 vẫn mô tả kiến trúc trước lộ trình ("Cầm (grab): … (`App.tsx handleHandEvent`, `nearest()`)", "Di chuyển: Commit logic 100 ms/lần", "Buông: `vy = 0, vx = vz = 0`", "Mapping trục: YẾU — lỗi thiết kế", "Tay ảo trong sim: CHƯA CÓ", "Cử chỉ 2 tay: CHƯA CÓ"); §3.2 vẫn ghi "`nearest()` ở `handleHandEvent`"; §9 vẫn ghi "Không đổi trong toàn lộ trình: guard WF-01–WF-15" — sai sau V34 (WF-04) và V35 (WF-05), và bảng §9 không có nhãn thời điểm.
- Tiêu đề GĐ1–GĐ4 (roadmap `:335`, `:360`, `:375`, `:392`) **vẫn không có nhãn trạng thái**, trong khi GĐ5 (`:407`) có "(**ĐÃ LÀM** …)".
- Design GĐ5 `HAND_GD5_ROTATE_PULL_DESIGN.md` §3.2 (`:41–42`) vẫn ghi "`src/App.tsx` `handleHandEvent` (~:2468)" và "`src/App.tsx` `startHandDrop` (~:2511)" — `handleHandEvent` thật nay ở `App.tsx:2784` (Phiên 05 ghi `:2782`; +2 tích lũy qua V35+V36), `startHandDrop` đã chết (chỉ còn comment, xem TQ-07-S-4). §3.5 (`:308`) vẫn viết kênh verdict "chỉ verdict **ống đong**" — sai sau V30a (verdict gắn lại) và V31 (verdict lưới); cả §3.5 vẫn diễn đạt ở thì hiện tại cho `startHandDrop` (`:313`, `:339`, `:399`, `:410`, `:415`, `:432`, `:510`, `:631`).
- Doc V31 §5 vẫn trích tổng PASS đã cấm: `INTL_VONG31_HAND_GAUZE_DROP.md:59` trích **3.103 PASS**; `INTL_VONG31_AUDIT_DESIGN.md:18` trích **3.049 PASS** (và `:375` nhắc lại 3.049) — xem TQ-07-S-3 (nhóm này tách riêng vì đã có cách đếm chuẩn).
- **Mới sau V36 — địa chỉ `handSession.ts` dời hàng loạt, chưa được ghi mới ở đâu ngoài doc V36 §2:** `findNearestHandTarget` nay `:294–337` (doc V33 §2.1 ghi `:292–335`); `applySlotPatch` nay `:213` (doc V33 ghi `:211`); `applyHandEvent` `:558`, xóa drop `:613–614` (Phiên 06 §3 ghi nhánh `grab` `:560–607`); `stepHandDrop` nay `:878`, header `:863–876`, kiểm grab `:887–896` (Phiên 06 §3 ghi `:867–1027`); `shelfLanding` nay `:979–984` (Phiên 06 §3 ghi `:950–957`); comment S-4 mới `:959–977` (cũ `:942–948`). Doc V36 §2 chỉ ghi mới các địa chỉ V36 chạm; các địa chỉ trong doc V33/V35 và biên bản Phiên 05/06 nay lệch +2 đến +29 dòng mà không có bảng đối chiếu tập trung nào.
- Mức giữ nghiêm trọng vì drift tích lũy mỗi vòng, đã có tiền lệ tuyên bố "chuẩn" sai (TQ-S-3 Phiên 05), và nay chính vòng có mục doc tốt như V36 vẫn tạo thêm drift mới (TQ-07-S-1).

### 1.2 Nên sửa (5)

**TQ-07-S-1 — MỚI: Doc V36 §2.6 ghi sai nguồn của câu "vô hại" — đính chính đúng nội dung, sai trích dẫn.**
- **Vị trí:** `INTL_VONG36_KT02_S4.md:81–83` (§2.6): "Câu 'vô hại — tầng trực quan theo tay, không đọc vị trí logic' mà Phiên 05 §1.3.1 trích từ doc V33 §2.2 là **sai ở tầng trực quan**…".
- **Hành vi hiện tại (đọc thật):** grep "vô hại" trong toàn bộ `INTL_VONG33_A2_SHELF.md` = **0 lần** — câu đó không nằm trong doc V33, càng không nằm ở §2.2. §2.2 của doc V33 chỉ nói về lọc kệ + `commit-slot` khi landed, không hề khẳng định gì là "vô hại". Nguồn thật của câu chữ đó là hai chỗ khác nhau: (a) comment code cũ trong `handSession.ts:942–948` (trước V36) — theo trích nguyên văn của Kỹ thuật Phiên 06 (`03-ky-thuat.md` KT-06-S-2): "Giới hạn trung thực: các tick rơi giữa chừng… (vô hại: mỗi tick bị supersede bởi tick sau; tầng trực quan theo tay, không đọc vị trí logic; chỉ tick landed mới quyết định trạng thái cuối)"; (b) header script V33 (`scripts/verify-vong33-a2-shelf.ts:34–36`) chỉ chứa **một nửa** câu: "(vô hại: mỗi tick bị supersede; chỉ tick landed mới quyết định trạng thái cuối)" — không có cụm "tầng trực quan theo tay, không đọc vị trí logic". Như vậy câu trích đầy đủ trong doc V36 §2.6 chưa từng tồn tại nguyên văn ở bất kỳ chỗ nào nó chỉ tới.
- **Gốc của sai sót:** cách trích này kế thừa từ Phiên 05 — biên bản Phiên 05 §1.3.1 đã viết "câu … trong doc V33 §2.2 là sai ở tầng trực quan" và quyết định Phiên 05/06 giao V36 "đính chính doc V33 §2.2". V36 làm theo giao việc mà không kiểm lại nguồn trích. Đây là lần thứ hai cơ chế "đính chính theo giao việc" sao chép một trích dẫn sai mà không xác minh (tiền lệ: TQ-S-3 range `:1756`).
- **Hành vi đúng:** doc V36 §2.6 phải ghi: câu "vô hại…" nằm trong **comment code `handSession.ts:942–948` (cũ)** và một phần trong **header script V33 `:34–36`**, không nằm trong doc V33 §2.2; phần đính chính đúng của §2.2 chỉ là **range reconcile `1730–1756` sai cả hai đầu** (điểm này doc V36 §2.6 bảng đã làm đúng).
- **Đề xuất sửa:** V37 đính chính lại chính §2.6 của doc V36 (ghi đúng nguồn 2 chỗ trên); đồng thời ghi vào quy tắc vòng doc: mọi đính chính "câu X trong doc Y §Z" phải grep xác minh câu đó có thật trong doc Y trước khi viết, không sao chép trích dẫn từ biên bản phiên trước.
- **Mức:** nên sửa, không phải nghiêm trọng — nội dung sửa (comment code `:958–977` + cơ chế S-4 phương án A) đã đúng và đã kiểm chứng; chỉ trích dẫn nguồn sai. Nhưng đây là khiếm khuyết duy nhất của mục doc V36, nên mục doc V36 kết luận **ĐẠT ĐỦ với 1 khiếm khuyết** (xem §2).

**TQ-07-S-2 — Kẽ hở chữ TQ-06-S-2 nay đã thành ví dụ thật: V36 dời số dòng nhưng trigger (a) không kích hoạt.**
- **Vị trí:** điều kiện trigger Phiên 05 §3 mục 11 (giữ nguyên ở Phiên 06 §3 mục 11): "(a) dời code sang file khác".
- **Hành vi hiện tại:** V36 không dời code sang file khác (chỉ sửa `handSession.ts` + 1 comment `App.tsx` tại chỗ) nên trigger không kích hoạt theo đúng chữ — doc V36 §2.7 kết luận đúng theo chữ. Nhưng V36 chèn dòng trong `handSession.ts` làm dời mọi địa chỉ sau điểm chèn (xem danh sách ở TQ-07-N-1: +2 đến +29 dòng), và chèn/xóa dòng trong comment `App.tsx:2760–2766` cũng góp phần dời `handleHandEvent` từ `:2782` (Phiên 05) xuống `:2784`. Đúng cái bẫy TQ-S-3 cảnh báo. Containment lần này giữ được một phần nhờ doc V36 §2 ghi mới các địa chỉ V36 chạm — nhưng **chỉ** các địa chỉ đó; các địa chỉ `handSession.ts` trong doc V33/V35 và biên bản Phiên 05/06 không được ghi mới ở đâu.
- **Hành vi đúng:** trigger (a) bao phủ cả "thêm/xóa dòng phía trên một range/địa chỉ đã tuyên bố là chuẩn trong bất kỳ doc vòng hay biên bản nào" — và vòng gây dời dòng phải ghi lại toàn bộ địa chỉ bị dời trong mục doc có tên của mình (không chỉ địa chỉ mình chạm), hoặc vòng doc kéo lên sớm nếu số địa chỉ chuẩn bị dời ≥ 2.
- **Đề xuất sửa (chỉ đề xuất, không sửa — cho V37 quyết):** V37 làm rõ trigger (a) theo hướng trên; đồng thời lập **một bảng "địa chỉ chuẩn hiện hành" duy nhất** (reconcile kệ, `commit-slot`, `findNearestHandTarget`, `stepHandDrop`, `handleHandEvent`, …) để các vòng sau tra cứu thay vì sao chép range từ doc vòng trước. Ghi rõ ngưỡng: dời ≥ 2 địa chỉ chuẩn = kích hoạt kéo vòng doc lên sớm (tương xứng với điều kiện (b) hiện tại).
- **Mức:** nên sửa — chưa gây hậu quả lần này (V37 đã là vòng kế tiếp), nhưng nếu V37 không làm rõ thì vòng code sau V37 sẽ lặp lại đúng mẫu này.

**TQ-07-S-3 — Doc V35 §2 "(88 check)" ≠ 93 PASSED (kế thừa TQ-06-S-1, chưa sửa).**
- **Vị trí:** `INTL_VONG35_WF05_STEP1.md:107` (bảng §2) ghi script V35 "(88 check)"; cùng tài liệu `:83` và `:115` ghi **93 PASSED**; parent chạy thật: 93 PASSED, 0 FAILED. Ba con số 88 / 93 / 83 (đếm tĩnh `grep -c "check("` = 83, gồm cả helper) không khớp nhau.
- **Hành vi đúng:** ghi 1 con số duy nhất là số runtime thật (93 PASSED) ở mọi chỗ trong doc V35, hoặc ghi rõ 88 là gì nếu 88 có nghĩa khác.
- **Đề xuất sửa:** sửa 1 dòng `:107` trong V37 (đếm lại số check thật trong script nếu cần).

**TQ-07-S-4 — 6 comment nhắc `startHandDrop` đã xóa vẫn còn nguyên + doc V29/V30a/V31 mô tả kiến trúc tiền-V32 như hiện tại.**
- **Vị trí (đã đọc thật trong phiên này):** `src/three-runtime/gauzeSnap.ts:353, 387` (cả hai đều là comment doc: "điểm nối mới cho đường rơi tay (startHandDrop, App.tsx)" và "caller (startHandDrop, App.tsx) rơi tiếp…"); `src/App.tsx:1480, 2601` (comment nhắc `startHandDrop`); `src/hand-tracking/handSession.ts:111, 433` (comment: `:111` "toàn bộ biến cục bộ của startHandDrop/dropStep hôm nay"; `:433` "startHandDrop hôm nay (App.tsx:2702-2846)" — range `:2702–2846` cũng đã chết). Cả 6 đều là comment, không phải code — hàm `startHandDrop` không còn tồn tại (chỉ còn các comment này + nhắc tên trong doc).
- **Liên quan:** doc V29 (`INTL_VONG29_HAND_DROP_LANDING.md:13, 32, 61, 112, 136`), doc V30a (`HAND_GD5_PULL_APART.md:23, 28, 64, 82, 146` — trong đó `:23` trích `handGrabRef (:327–350)`, `handleHandEvent (:2565–2700)`, `startHandDrop (:2735–2880)` — tất cả đã lệch sau refactor V32 + V35 + V36), doc V31 (`INTL_VONG31_HAND_GAUZE_DROP.md:6, 27, 35`) đều mô tả đường rơi tay qua `startHandDrop` ở `App.tsx` như kiến trúc hiện tại; thực tế đường rơi nay là `stepHandDrop` ở `handSession.ts:878`.
- **Hành vi đúng:** 6 comment được cập nhật sang `stepHandDrop` (hoặc xóa nếu thừa) + doc V29/V30a/V31 được gắn nhãn "ảnh chụp trước refactor V32" ở đầu (không sửa ngược nội dung lịch sử từng dòng, chỉ gắn nhãn + bảng địa chỉ mới).
- **Đề xuất sửa:** V37 xử lý theo checklist Phiên 05 §4 (đã giao 6 comment này cho V37); riêng việc sửa comment code là sửa code (dù chỉ comment) — parent quyết có cho V37 chạm 6 comment này không, hay để vòng code gần nhất chạm `handSession.ts`/`gauzeSnap.ts`/`App.tsx` sửa cùng.

**TQ-07-S-5 — Biên bản Phiên 06 §1.2.1 + §2 #3/#15 ghi "UD-S-17 ĐÃ ĐÓNG" — parent đã kiểm chứng là chưa đóng (đính chính hồ sơ hội đồng).**
- **Vị trí:** `hoi-dong/PHIEN_06/05-dieu-hanh-quyet-dinh.md` §1.2.1 ("S-17 ĐÃ XÁC MINH XONG, ĐÓNG") và §2 #3/#15 ("UD-S-17 ĐÃ ĐÓNG… xóa khỏi mục này"); `hoi-dong/PHIEN_06/01-tong-quan.md` §1.1 (kết quả lớn nhất (2)).
- **Hành vi hiện tại:** parent kiểm chứng sau Phiên 06 (ghi trong MEMORY.md): Phiên 06 chỉ xét trường hợp "thử rồi fail" (mất 5 điểm) mà bỏ qua trường hợp "bỏ qua b.1 theo chính hướng dẫn V34" (mất đúng 1/3 điểm WF-04, vì bước chưa từng thử được 0 điểm — `autoGrader.ts:174–182`). S-17 là **nghiêm trọng tiềm ẩn**, ràng buộc cho vòng rubric C-20 vẫn đứng. Như vậy kết luận "ĐÃ ĐÓNG" trong biên bản Phiên 06 là **sai**, và backlog Phiên 06 đã xóa S-17 khỏi mục chờ dựa trên kết luận sai đó.
- **Hành vi đúng:** biên bản Phiên 06 được đính chính (ghi chú đính chính, không sửa ngược nội dung gốc): S-17 chưa đóng; khôi phục ràng buộc S-17 vào backlog mục rubric C-20 (#15) cho Phiên 07.
- **Đề xuất sửa:** V37 (vòng doc) ghi đính chính này vào hồ sơ hội đồng (đây là drift trong chính tài liệu hội đồng, thuộc phạm vi Tổng quan); Điều hành Phiên 07 khôi phục S-17 vào backlog. Đây không phải lỗi code — không cần vòng code riêng.
- **Ghi chú phạm vi:** tôi không rà lại cơ chế tính điểm (phạm vi Chuyên môn/Ứng dụng) — chỉ ghi nhận đính chính của parent về kết luận của Phiên 06.

### 1.3 Ghi chú (5)

**TQ-07-G-1 — Range reconcile kệ 1732–1762 + `commit-slot` :2709 đã xác minh ĐÚNG (đọc tới dấu `}` đóng).**
- `App.tsx`: comment mở đầu `:1732`, `if (inst.instanceState.attachmentSlot === 'shelf')` tại `:1733`, object literal đóng `:1761` (`};`), `}` đóng `if` tại **`:1762`**. Khối scale-restore ngay sau (`:1764` trở đi) là riêng biệt, không gộp. `case 'commit-slot':` tại `:2709`. Khớp doc V36 §2.6 bảng + script V36 §7. Range `1731–1761` của Phiên 05 đúng ở thời điểm đó, nay lỗi thời sau V35 (không phải Phiên 05 sai lúc viết).

**TQ-07-G-2 — Mục doc có tên của V36 ĐẠT ĐỦ với 1 khiếm khuyết (TQ-07-S-1) + 1 lệch dòng nhỏ.**
- Đã đối chiếu từng mục doc V36 §2 với file thật: §2.1 nhánh `grab` `applyHandEvent` `:558`, xóa drop `:613–614` (trong range `:610–615` doc ghi) ✓; §2.2 `stepHandDrop` `:878`, kiểm grab `:887–896` (comment `:887–889` + `if` `:890–896`) ✓; §2.3 vòng rAF tự dừng — `App.tsx:2767–2780` (`tickHandDrop` kiểm `Object.keys(s.drops).length === 0`) ✓; §2.4 `shelfLanding` `:979–984`, cờ `shelfSlotFlipped` trong `HandSessionDrop` `:131`, khởi tạo `false` `:511`, mang theo `:1005` ✓; §2.5 comment mới `:959–977` ghi đúng glitch ~200–300 ms + câu "vô hại" cũ SAI ở tầng trực quan ✓ (grep: chuỗi "mỗi tick bị supersede" không còn trong `handSession.ts` ngoài câu mới phủ định nó); §2.6 bảng range đúng (xem G-1) ✓ trừ trích dẫn nguồn câu "vô hại" (S-1); §3 bảng kiểm định cộng đủ 3+10+6+9+16+20+5+8 = **77** ✓ (số parent đã kiểm chứng, tôi không chạy lại); §5 mục "làm rõ phạm vi — cái gì KHÔNG làm" có đủ ✓.
- Lệch dòng nhỏ (không ảnh hưởng nội dung): §2.3 ghi comment `App.tsx` ở "`:2760–2765`" — khối comment thật là **`:2760–2766`** (7 dòng, dòng `:2766` là "rAF tự dừng khi map rỗng)."). Sửa cùng V37 nếu chạm gần.

**TQ-07-G-3 — Chunk tăng chậm, không chặn V37/V38.**
- 1.001.703 B (V35) → **1.001.898 B** (V36): **+195 B (+0,02%)**, dư 46.678 B (4,45%). V37 là vòng doc (+ ngoại lệ display-only S-18 nếu parent chấp nhận) nên tăng chunk không đáng kể; V38 (WF-15, ~10 dòng) cũng nhỏ. Trần chunk không phải điểm chặn trước mắt.

**TQ-07-G-4 — Space quản lý dự án chưa kiểm được trong phiên này (kế thừa TQ-G-5 Phiên 05, TQ-06-G-4).**
- Không có công cụ truy cập space "Quản lý dự án OpenLab 3D" trong phiên này. Không có bằng chứng mới cho thấy space đúng hay sai sau V36. Để V37 mở và đối chiếu trực tiếp như Phiên 05 đã giao (space có phản ánh Vòng 18–36 không; 26 items C-01..C-25 + GĐ0 có cập nhật trạng thái V35/V36 không).

**TQ-07-G-5 — Script V33 cũ vẫn trích range cũ + câu "vô hại" trong comment (tài liệu lịch sử, không sửa ngược).**
- `scripts/verify-vong33-a2-shelf.ts:7, 27, 154, 208, 374` trích range `1731–1756` (sai cả hai đầu so với hiện hành 1732–1762); header `:34–36` còn câu "(vô hại: mỗi tick bị supersede; chỉ tick landed mới quyết định trạng thái cuối)". Doc V36 §2.6 đã ghi nhận đúng đây là tài liệu lịch sử, không sửa ngược. V37 quyết: gắn nhãn "ảnh chụp lúc V33" ở header script (chỉ sửa comment, không đổi logic test) hay để nguyên và chỉ ghi vào bảng drift — parent quyết, vì header script là code dù chỉ là comment.

## 2. Kiểm chứng mục doc có tên của V36 — kết luận

**ĐẠT ĐỦ với 1 khiếm khuyết (TQ-07-S-1) + 1 lệch dòng nhỏ (TQ-07-G-2).** Cả 6 mục §2 đều đối chiếu đúng với file thật (bảng ở G-2); khiếm khuyết duy nhất có trọng lượng là §2.6 ghi sai nguồn câu "vô hại" (không nằm trong doc V33 §2.2). Cơ chế containment vẫn hoạt động: V36 không dời code sang file khác, không phát hiện thêm ≥ 2 địa chỉ chết mới, và mục doc có tên đã ghi mới các địa chỉ V36 chạm — nhưng containment chỉ bao phủ địa chỉ V36 chạm, không bao phủ địa chỉ bị dời ké (xem TQ-07-S-2).

## 3. Điều kiện trigger kéo vòng doc lên sớm — kết luận

Kiểm từng điểm theo đúng chữ (Phiên 05 §3 mục 11, giữ nguyên ở Phiên 06 §3 mục 11):
- (a) V36 **không** dời code sang file khác — chỉ sửa `handSession.ts` + 1 comment `App.tsx` tại chỗ. → KHÔNG kích hoạt theo đúng chữ.
- (b) **0 địa chỉ chết mới** được phát hiện trong lúc làm V36 — các địa chỉ `handSession.ts` dời là do chính V36 chèn dòng (đã ghi mới ở doc V36 §2 cho các mục chạm), không phải địa chỉ chết phát hiện thêm. → KHÔNG kích hoạt theo đúng chữ.
- (c) Mục doc có tên đã kèm đủ (xem §2). → KHÔNG kích hoạt.

**Kết luận: trigger KHÔNG kích hoạt.** Nhưng V36 chính là bằng chứng sống cho kẽ hở TQ-06-S-2 (xem TQ-07-S-2): trigger (a) không bao phủ "dời số dòng". Vì V37 **đã là vòng kế tiếp theo kế hoạch**, trigger lúc này không còn ý nghĩa quyết định thứ tự nữa — ý nghĩa còn lại của nó là: (i) V37 phải làm rõ chữ của trigger để các vòng sau dùng được; (ii) V37 phải kiểm lại **mọi** range đã tuyên bố là "chuẩn" (không chỉ các điểm đã liệt kê), vì dời dòng đã xảy ra mà trigger không bắt được.

## 4. Vòng doc V37 có còn đúng thứ tự không — lập trường của Tổng quan

**Giữ V37 = vòng doc, V38 = WF-15 (theo quyết định Phiên 06 §4). Không có gì chen lên trước vòng doc.**

- Không có cơ sở mới để đảo lại: trigger không kích hoạt (§3); KT-02/S-4 đã đóng ở V36; WF-15 (~10 dòng, lỗi nội dung hóa học, không chặn workflow nào) không có lý do mới để chen lên trước; N-2/N-5b cần thiết kế/chờ người, không làm ngay được.
- **Lập trường về việc dời vòng doc (giữ lại như Phiên 04/05/06):** vòng doc đã bị dời 4 lần (Phiên 02 → 03 → 04 → 05/06: V36 → V37). Tôi không đổi về nguyên tắc — drift (TQ-07-N-1) vẫn là phát hiện nghiêm trọng duy nhất của Tổng quan và vẫn chặn người đọc hiểu sai code — nhưng chấp nhận V37 trong thực tế vì không có cơ sở mới để đòi kéo doc lên thay KT-02/S-4, và V37 nay đã là vòng kế tiếp. Bất đồng này giữ nguyên trong biên bản; nếu V37 lại bị dời thì cần lý do mới bằng bằng chứng, không phải chỉ vì "vòng code nhỏ chen lên".
- Điều kiện kèm theo cho V37 (để vòng doc không rỗng như các lần dời trước): xử lý theo danh sách §5 dưới đây, theo đúng thứ tự ưu tiên; kiểm lại mọi range đã tuyên bố là "chuẩn" bằng cách đọc tới dấu `}` đóng (quy tắc TQ-S-3).

## 5. Danh sách việc cho vòng doc V37 (xếp thứ tự ưu tiên)

Ưu tiên theo tiêu chí: nhóm "đọc sai code" trước, nhóm "đọc sai trạng thái" sau; trong mỗi nhóm, sửa tuyên bố sai trước, gắn nhãn ảnh chụp sau.

| # | Việc | Vị trí | Trạng thái đúng hiện tại |
|---|---|---|---|
| 1 | Sửa câu "Không đổi… guard WF-01–WF-15" + gắn nhãn ảnh chụp trước lộ trình cho §1.1/§3.2/§9 | Roadmap `:60–80`, `:219–230`, `:505–540` | §1.1 mô tả kiến trúc tiền-lộ trình; guard WF-04 (V34) + WF-05 (V35) đã đổi; `nearest()`/`startHandDrop` đã chết |
| 2 | Cập nhật header roadmap (Vòng, battery, chunk) + thêm nhãn ĐÃ LÀM cho GĐ1–GĐ4 | Roadmap `:3–4`, `:335`, `:360`, `:375`, `:392` | Vòng 1–36, 72/72 script, chunk 1.001.898 B; GĐ1–GĐ5 đều đã làm (ở tầng logic, chưa lên web) |
| 3 | Đính chính doc V36 §2.6: nguồn câu "vô hại" (TQ-07-S-1) + range comment App `:2760–2766` (G-2) | `INTL_VONG36_KT02_S4.md:81–83`, §2.3 | Câu "vô hại" ở comment code cũ `:942–948` + header script V33 `:34–36`, KHÔNG ở doc V33 §2.2 |
| 4 | Lập bảng "địa chỉ chuẩn hiện hành" duy nhất + làm rõ trigger (a) (TQ-07-S-2) | Điều lệ / doc V37 | Reconcile kệ 1732–1762; `commit-slot` :2709; `findNearestHandTarget` :294–337; `stepHandDrop` :878; `handleHandEvent` :2784; trigger (a) bao phủ dời số dòng, ngưỡng ≥ 2 địa chỉ chuẩn |
| 5 | Đính chính biên bản Phiên 06: S-17 chưa đóng (TQ-07-S-5) | `hoi-dong/PHIEN_06/05-dieu-hanh-quyet-dinh.md` §1.2.1, §2 #3/#15 | S-17 là nghiêm trọng tiềm ẩn, ràng buộc vòng rubric C-20 |
| 6 | Sửa range reconcile ở các chỗ còn ghi sai + số PASS doc V31 | Doc V33 §2.2 (1730–1756), biên bản Phiên 04 §1.2.1, doc V34 §2.5, `INTL_VONG31_HAND_GAUZE_DROP.md:59` (3.103), `INTL_VONG31_AUDIT_DESIGN.md:18, :375` (3.049) | Range chuẩn 1732–1762; chỉ trích "67/67 script exit 0, 0 FAIL" + 54 check suite V31 |
| 7 | Design GĐ5 §3.2/§3.5: địa chỉ chết + "chỉ verdict ống đong" | `HAND_GD5_ROTATE_PULL_DESIGN.md:41–42, :61–62, :170, :251, :285, :308, :313, :339, :399, :410, :415, :432, :510, :631` | `handleHandEvent` :2784 (vỏ mỏng); đường rơi `stepHandDrop`; verdict 5 tầng (ống đong + gắn lại + lưới + …) |
| 8 | G8 "tay trái giữ, tay phải kéo" + `:409` nhập nhằng | Roadmap `:191`, `:409` | Kéo rời V30a là 1 tay; G8 chụm 2 tay → xoay vật (V30b) |
| 9 | Roadmap §5: bổ sung `commit-slot` + A2/V33 ngoài dòng 414–416 | Roadmap `:407–424` | Lọc kệ/ẩn ở `findNearestHandTarget` + `commit-slot` khi buông xuống bàn (V33) + range 1732–1762 |
| 10 | Roadmap §2.3 thì tương lai → thì hoàn thành | Roadmap §2.3 | `mirrorHandedness` đã có và đã dùng (`handMath.ts:933`, `HandCameraPanel.tsx:38`) |
| 11 | 6 comment `startHandDrop` + nhãn ảnh chụp cho doc V29/V30a/V31 (TQ-07-S-4) | `gauzeSnap.ts:353, 387`; `App.tsx:1480, 2601`; `handSession.ts:111, 433`; doc V29/V30a/V31 | Đường rơi nay là `stepHandDrop` (`handSession.ts:878`); parent quyết có cho V37 chạm comment code không |
| 12 | Sửa "(88 check)" ≠ 93 PASSED (TQ-07-S-3) | `INTL_VONG35_WF05_STEP1.md:107` | 93 PASSED runtime |
| 13 | Cập nhật GOAL.md tới Vòng 36 | `GOAL.md` (toàn file, 19 dòng) | Vòng 1–36 local, chưa push; GĐ1–GĐ5 xong ở tầng logic; rubric C-20 đã duyệt (V24); 6 câu hỏi UX đã trả lời (V23) |
| 14 | PDF v2 §7 + §3/§9: quyết định có cần bản v3 không | PDF v2 §7, §3, §9 | Kế thừa Phiên 05 S-5 (2 điểm §7 lỗi thời sau GĐ2/GĐ3 + 3 con số §3/§9 cũ: catalog 40 → 53 assetId, "6/15 workflow có guard thật", "chưa có nút camera"); tôi chỉ đọc lại trang 7 trong phiên này, chưa đọc lại toàn bộ §7 |
| 15 | Mở và đối chiếu space "Quản lý dự án OpenLab 3D" | Space ngoài (26 items) | Chưa kiểm được trong Phiên 05/06/07 — V37 mở trực tiếp |
| 16 | Sửa chữ WF-04 (CM-S4/CM-S6/UD-S-14/S-15, tối đa 6 dòng) + render S-18 nếu parent chấp nhận mở rộng ngoại lệ | Theo Phiên 06 §3 mục 10 | Chỉ đổi chữ hiển thị + i18n vi/en, không đổi guard/số/logic; render S-18: 1 import + 2 chỗ JSX display-only trong `GuideNextActionCard` |
| 17 | Cập nhật S-10 (3 chỗ tài liệu giáo viên) + tạo file ma trận WF×tay độc lập (S-9, thêm cột "bước mở bài (lấy đồ từ kệ)") | Theo Phiên 05 §4 / Phiên 06 §4 | WF-04 cần 3 dòng (một dòng mỗi bước); không chốt S-10 cho tới sau buổi đo D-23–D-28 |
| 18 | Đính chính TQ-G-2 (`:947` → `:942`) và TQ-G-3 (range s3f `:478–482` thừa 1 dòng) + tên file doc V34 HONEST (không phải TRUTHFUL) | Theo Phiên 05 §6 G-2/G-3, doc V34 §5.1 | Đã ghi nhận trong doc V34; vòng doc ghi rõ tên chuẩn để phiên sau khỏi tìm file TRUTHFUL |

**Ngoài danh sách trên (không thuộc V37):** kiểm lại mọi range đã tuyên bố là "chuẩn" bằng đọc tới dấu `}` đóng (quy tắc TQ-S-3) — đây là bước kiểm bắt buộc của V37, không phải một mục riêng.

## 6. Tổng số phát hiện

| Mức | Số | Nhãn |
|---|---|---|
| Nghiêm trọng | 1 | TQ-07-N-1 (doc drift, kế thừa + nặng thêm sau V36) |
| Nên sửa | 5 | TQ-07-S-1 (doc V36 §2.6 sai nguồn câu "vô hại" — mới), TQ-07-S-2 (kẽ hở trigger nay thành ví dụ thật), TQ-07-S-3 (doc V35 "88 check"), TQ-07-S-4 (6 comment `startHandDrop` + doc V29/V30a/V31), TQ-07-S-5 (biên bản Phiên 06 ghi S-17 đã đóng — sai) |
| Ghi chú | 5 | TQ-07-G-1 (range 1732–1762 đúng), TQ-07-G-2 (mục doc V36 đạt đủ trừ S-1 + lệch `:2760–2766`), TQ-07-G-3 (chunk), TQ-07-G-4 (space chưa kiểm), TQ-07-G-5 (script V33 cũ — tài liệu lịch sử) |

**Điều kiện dừng (§3 điều lệ): CHƯA đủ "HOÀN THIỆN (local)".** Còn phát hiện nghiêm trọng làm được ở local (TQ-07-N-1 — vòng doc V37) và các mục nên sửa trong backlog Phiên 06 (WF-15 → V38, N-2 → V39, WF-05 bước 2 → V40, A3 → V41, …). Mọi tuyên bố về V36 phải kèm hậu tố "(ở tầng logic, chưa lên web)".

— AI Tổng quan, Hội đồng AI OpenLab 3D, Phiên 07, 2026-11-27. Chỉ đọc + đánh giá; không sửa code/script/doc, không git/push/merge.
