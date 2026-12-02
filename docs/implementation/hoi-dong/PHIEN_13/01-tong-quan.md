# PHIÊN 13 — AI TỔNG QUAN

**Ngày:** 2026-11-28 · **Vai trò:** Tổng quan — nhất quán tổng thể/thành phần, doc-code drift, ưu tiên lớn nhất
**Trạng thái hệ thống lúc đánh giá (2026-11-28 ~04:43–05:15):** Vòng 43 (solver: phân loại độ mạnh axit/bazơ theo bản chất) vừa CHỐT kiểm chứng (parent kiểm chứng độc lập): script V43 85/0, tsc 0, build 0, chunk chính 1.002.290 B (95,6% trần 1.048.576 B, ngưỡng báo động 1.030.000 B), battery 78/78 script exit 0, i18n 260/0/1, trigger KHÔNG kích hoạt. Doc V43: `docs/implementation/INTL_VONG43_SOLVER.md`. GOAL.md ghi "Vòng 1–41 + V43 (V42 đang chờ thiết kế)". V42 (WF-05 bước 2) giữ nguyên số, chờ thiết kế. Bảng tổng giả định lab **33 mục** (không phải 34 — đính chính đếm trùng #32); bảng "chưa đo" 46/46 (D-46 mới, A3 trên tay thật).

**Phạm vi làm việc:** chỉ đọc và đánh giá trong bản sao chạy thử `~/workspace/openlab-3d-v250-run`; KHÔNG sửa code, KHÔNG sửa script, KHÔNG git/push/merge, KHÔNG chạm `openlab3d-scorm-2.5.0.zip`, `WF0708_NEW_BLOCK.ts.txt`, `public/hand-tracking/`. Hội đồng chỉ đánh giá, không viết code, không quyết chuyện đẩy GitHub.

**Cách kiểm chứng:** đọc độc lập toàn văn điều lệ, biên bản Phiên 12 `05-dieu-hanh-quyet-dinh.md` và doc V43; mọi range/số dòng trong báo cáo này đều grep/đọc lại từ code/doc thật trong phiên này (bài học TQ-12-S-4), không sao chép trích dẫn từ biên bản cũ mà không kiểm lại. Số test/chunk chỉ lấy từ kết quả chạy thật đã ghi hoặc ghi rõ "chưa đo" / "chưa chạy lại".

## Kết luận chung

- **V43 SẠCH, không hồi quy đo được, trigger KHÔNG kích hoạt** (xem mục "V43 rà lại"). Phạm vi A–G theo Phiên 12 §3 đều có mặt và khớp code/doc thật, trừ 5 điểm chữ/số đếm mức "nên sửa" dưới đây — tất cả đều là lỗi ghi chép trong doc/GOAL/roadmap, không phải lỗi code, không ảnh hưởng hành vi app.
- **V42 CHƯA đủ điều kiện:** vẫn 0 file thiết kế WF-05 bước 2 trong toàn bản sao.
- **Không có phát hiện mức nghiêm trọng mới.** Các mục nghiêm trọng kế thừa (S-17; UD-N-1 — Vòng 6–41 + V43 + GĐ1–GĐ5 chưa lên web) vẫn mở, không phải do V43 gây ra.
- **Tổng phát hiện mới trong phiên này: 0 nghiêm trọng / 5 nên sửa / 4 ghi chú.**

## Phát hiện

### Mức "nên sửa"

#### TQ-13-S-1 — Doc V43 §6: tổng bảng đếm sai số học (639 ≠ 641) và "13 file" ≠ 17 file phân biệt

- **Vị trí:** `docs/implementation/INTL_VONG43_SOLVER.md` §6 (bảng đếm dòng chạm).
- **Hành vi hiện tại:** bảng ghi "**Tổng | 13 file | 639**", nhưng cộng lại các hàng trong chính bảng đó: 41 + 10 + 328 + 70 + 3 + 10 + 32 + 5 + 4 (E3: 1+3) + 2 + 5 + 131 = **641**, không phải 639. Đếm file phân biệt liệt kê trong bảng: `ChemicalSolutionSolver.ts`, `verify-vong38-wf15.ts`, `verify-vong43-solver.ts`, `BANG_TONG_GIA_DINH_LAB.md`, `MA_TRAN_WF_TAY.md`, doc V35, doc V37, doc V38, roadmap, script V40, script V39, script V41, script V35, doc V41, tài liệu giáo viên, GOAL.md, doc V43 = **17 file**, không phải 13. Chênh lệch đúng bằng 4 script cập nhật theo KT-08-S-1 ở hàng E1 (V40/V39/V41/V35) — có tên trong bảng nhưng dường như không được đếm vào tổng số file. (Quy ước đếm file phân biệt lấy theo doc V41 §5: "Số file chạm… + GOAL.md = 10; file mới: 2".)
- **Hành vi đúng:** tổng = 641 (theo các hàng đã ghi); tổng số file = 17.
- **Đề xuất sửa:** đính chính 2 số trong bảng §6 ở vòng doc gần nhất chạm doc V43; không cần chạy lại test. Ghi thêm: đếm bằng `wc -l` lúc rà lại, script V43 thực tế **330 dòng** (không phải 328) và doc V43 **132 dòng** (không phải 131) — hai lệch này có thể do sửa thêm sau khi bảng được viết, nhưng tổng 639 vẫn sai ngay cả với số 328/131 trong bảng, nên lỗi số học là độc lập với drift sau đó.

#### TQ-13-S-2 — Doc V43 §7.1: phân bổ số check theo mục sai (bù trừ nhau; tổng 85 vẫn đúng)

- **Vị trí:** `docs/implementation/INTL_VONG43_SOLVER.md` §7.1 (dòng :118) và `scripts/verify-vong43-solver.ts`.
- **Hành vi hiện tại:** §7.1 ghi "§1 solver 28/28 … §2 doc 33/33; §3 harness 17/17 (12 khóa script V40/V41/V39 + 5 sub-run); §4 doc V43 7/7". Đếm tĩnh trực tiếp số lần gọi `check(` trong script (mọi mục đều thẳng dòng, §1 không có vòng lặp — đã grep `for (`/`forEach`/`while (` trong :51–193 = 0):
  - §1 (:51–193): **28** check — khớp.
  - §2 (:194–276): **34** check — doc ghi 33, thừa 1.
  - §3 (:277–315): **11** check tĩnh (V40: 5, V41: 3, V39: 3 — các dòng :281–285, :287–289, :291–293) + **5** sub-run (vòng lặp :300–313, mỗi lần chạy 1 check) = **16** — doc ghi 17 (12+5), thừa 1 ở số check tĩnh.
  - §4 (:316–327): **7** check — khớp.
  - Tổng đếm tĩnh: 28 + 34 + 16 + 7 = **85**, khớp số "85 PASSED" đã chạy. Hai sai lệch bù trừ nhau nên tổng không đổi.
  - Nguyên nhân có thể xác định: check bổ sung E1 ("để V42", script :232) nằm trong **§2**, không phải §3 như §7.1 viết ("thêm 1 check khóa vào §3"). §7.1 đã tính check đó vào §3 (12 khóa) mà quên cộng vào §2 (33 thay vì 34).
- **Hành vi đúng:** §1 28, §2 34, §3 16, §4 7 — tổng 85.
- **Đề xuất sửa:** đính chính §7.1 (phân bổ + vị trí check bổ sung E1) ở vòng doc gần nhất chạm doc V43; không cần chạy lại test vì tổng số check và kết quả PASS không đổi. Lưu ý: lần chạy lại script V43 của riêng phiên này chưa xong trước lúc chốt báo cáo (script sub-run 5 script con, mỗi lần khởi động tsx chậm; sau ~5 phút vẫn chưa có output) nên con số 85/0 ở đây dựa trên parent kiểm chứng + đếm tĩnh độc lập trên, không phải lần chạy lại của tôi — ghi rõ để Điều hành khỏi hiểu nhầm là tôi đã chạy lại.

#### TQ-13-S-3 — GOAL.md :16 ghi script V43 "84 PASSED", lần chốt là 85/0

- **Vị trí:** `~/workspace/goals/openlab-3d-v2-5-0-release-and-vercel-deployment/GOAL.md` :16.
- **Hành vi hiện tại:** "script verify V43 **84 PASSED** / 0 FAILED / 0 SKIPPED". 84 là kết quả lần chạy 2 (doc V43 §7.1), trước khi bổ sung E1 thêm 1 check và chạy lần 3 đạt **85/0**.
- **Hành vi đúng:** "85 PASSED / 0 FAILED / 0 SKIPPED".
- **Đề xuất sửa:** sửa 1 số ở GOAL.md trong vòng gần nhất chạm GOAL.md (cùng đợt với các sửa chữ nhỏ khác, không mở vòng riêng). Các số khác ở GOAL.md đã đúng: :13 "78/78", "chunk chính 1.002.290 B"; :16 "33 mục", "46 mục"; tiêu đề "Vòng 1–41 + V43 (V42 đang chờ thiết kế)".

#### TQ-13-S-4 — Roadmap :3 còn battery/chunk thời V41; :4 thiếu "+V43" trong dòng bản sao làm việc

- **Vị trí:** `docs/implementation/HAND_ROADMAP_IRONMAN.md` :3–:4.
- **Hành vi hiện tại:** :3 "…(Vòng 1–41; cập nhật ở Vòng 41 — A3…); **battery 77/77** script exit 0; **chunk chính 1.002.126 B**." :4 "Bản sao làm việc: `~/workspace/openlab-3d-v250-run` (v2.5.0 + **Vòng 1–41** + GĐ1–GĐ5, local only, chưa push)."
- **Hành vi đúng:** battery nay là **78/78**, chunk chính **1.002.290 B** (số parent kiểm chứng ở V43); bản sao làm việc nay là v2.5.0 + Vòng 1–41 **+ V43** + GĐ1–GĐ5 (chính doc V43 mở đầu cũng viết theo mẫu này).
- **Đề xuất sửa:** sửa 2 dòng ở vòng gần nhất chạm roadmap. Phân biệt rõ để khỏi tranh cãi lại: phần "Vòng 1–41" ở :3/:13 với nghĩa **trạng thái tầng tay GĐ1–GĐ5** vẫn đúng như doc V43 §5 đã phán (V43 không chạm tầng tay) — điểm này KHÔNG sửa; chỉ battery/chunk là số **toàn hệ thống** nên đã cũ, và :4 mô tả **bản sao làm việc** (đã chứa V43) nên thiếu +V43. Xem thêm mục "Bất đồng".

#### TQ-13-S-5 — Doc V43 §1 + §6 ghi comment giấm ":193–195", thực tế là :192–194

- **Vị trí:** `docs/implementation/INTL_VONG43_SOLVER.md` §1 ("comment giấm :193–195") và §6 hàng A ("comment giấm :193–195: 3 thêm"); code `src/scientific-solvers/ChemicalSolutionSolver.ts` :192–195.
- **Hành vi hiện tại:** doc ghi range :193–195. Đọc thật code: :192 `// V43 (CM-12-S-1): 'vinegar' = giấm PHA LOÃNG 0,1 M (pH ≈ 2,88),`, :193 `// "giả định — cần xác nhận". Giấm chai ~0,83 M cho pH ≈ 2,42 —`, :194 `// lệch 0,46 so với dung sai ±0,05 nên KHÔNG dùng nồng độ chai.`, :195 là code `const cM = Math.max(1e-5, Number(state.concentrationM ?? 0.10));`. Comment thật là **:192–194**.
- **Hành vi đúng:** range :192–194; số dòng vẫn đúng là 3, nên không ảnh hưởng đếm dòng chạm (hàng A §6 vẫn 41).
- **Đề xuất sửa:** đính chính range ở 2 chỗ trong doc V43 ở vòng doc gần nhất. Đây đúng là mẫu lỗi TQ-12-S-4 (ghi range không grep lại sau khi chèn dòng) lặp lại ở vòng mới — nhắc lại quy tắc: mọi range trong doc vòng phải đọc lại bằng grep sau khi code đã chèn dòng xong.

### Mức "ghi chú"

#### TQ-13-G-1 — V43 sạch về phạm vi, không hồi quy đo được (kết luận rà lại, xem mục dưới)

- Không có phát hiện code nào mới ở V43. Các địa chỉ chuẩn đều nguyên (xem mục "V43 rà lại").

#### TQ-13-G-2 — Chunk còn 27.710 B tới ngưỡng báo động

- Chunk chính 1.002.290 B = 95,6% trần 1.048.576 B; còn **27.710 B** tới ngưỡng báo động 1.030.000 B và **46.286 B** tới trần. V43 chỉ tăng +164 B so với V41, nhưng V42/V44 phải giữ lean như mọi vòng (kiểm chunk trong kiểm chứng vòng, báo động nếu > 1.030.000 B theo Phiên 12 §3).

#### TQ-13-G-3 — Các mục kế thừa vẫn mở — ghi để phiên sau khỏi gắn cờ lại như mới

- Chặn xoay im lặng (CM-12-S-2/UD-12-S-1): `src/hand-tracking/handSession.ts:801` vẫn `if (!target) return { state, effects: [] };` — đọc lại trong phiên này, chưa sửa (đúng kế hoạch: chờ vòng gần nhất chạm nhánh `'rotate'`).
- KT-12-S-1 (attachmentSlot): `App.tsx:5098–5115` repair pass vẫn chỉ sửa `attachedToInstanceId` (đọc lại Phiên 12, không kiểm lại code chi tiết trong phiên này — thuộc AI Kỹ thuật).
- KT-11-S-2: `src/App.tsx:6751` vẫn hardcode `{ parentConfirmed: true }` (grep trong phiên này = 1 trúng).
- UD-12-S-4: grep "đợt đầu" trong `MA_TRAN_WF_TAY.md` = 0 trúng — kế hoạch đo đợt đầu vẫn chỉ sống trong doc V41 §4 + biên bản, chưa ghi vào ma trận.
- CM-12-S-4: catalog map 6 hàng lỗi thời (`:162/:163/:174/:175/:176/:177`) vẫn để vòng doc đầy đủ.
- S-17 (rubric) và UD-N-1 (chưa lên web) vẫn mở — xem điều kiện dừng.

#### TQ-13-G-4 — "34 mục" nay chỉ còn trong biên bản lịch sử và câu đính chính — đúng quy tắc, không còn cụm live

- Grep "34 mục"/"34 giả định" trong `docs/implementation/*.md`: chỉ còn `BANG_TONG_GIA_DINH_LAB.md:7` và `INTL_VONG43_SOLVER.md:53` (cả hai đều là **câu đính chính** giải thích 34 = đếm trùng #32) và các biên bản Phiên 12 trong `hoi-dong/` (lịch sử, giữ nguyên theo quyết định). Mọi trích dẫn live đã dùng **33**.
- Đếm lại độc lập trong phiên này: bảng Phiên 05 §9 (`hoi-dong/PHIEN_05/02-chuyen-mon.md` :248 trở đi) có đúng **32 hàng** `#1–#32` (grep `^| [0-9]` = 32); V38 thêm #33; không vòng nào từ V36 tới V42 thêm giả định mới. BANG có đủ 33 hàng #1–#33 (grep `^| [0-9]` = 33), hàng #33 là "Nồng độ mẫu WF-15 0,1 M". Đính chính 34 → 33 của parent/V43 là đúng, đã kiểm chứng độc lập.

## V43 rà lại (sau V43 — đúng phạm vi A–G Phiên 12 §3? có hồi quy? trigger?)

**Kết luận: V43 đúng phạm vi, sạch, không hồi quy đo được, trigger KHÔNG kích hoạt.**

### A. Code solver — đúng

- Union `sampleKind` ở `ChemicalSolutionSolver.ts:37` có `'vinegar'` (đọc thật :37). Union TUB ở `src/domain/types.ts:405` (`sampleKind?: 'hcl' | 'water' | 'naoh' | 'ch3cooh'`) **không** có vinegar — đúng như đặc tả (không thêm vào UI).
- Khối phân loại: khai báo `let phClassificationVi` ở **:220** ✓; `switch (sampleKind)` ở **:228** ✓; khối :223–259 = 37 dòng (comment V43 :223–227 + switch :228–256 + litmus :257–259) thay 16 dòng cũ :220–235 ✓; map hcl → `acid_strong`, ch3cooh/vinegar/lemon → `acid_weak`, naoh/limewater → `base_strong`, soap → `base_weak`, water/custom → fallback theo pH ✓ (đọc :228–259).
- `reasonVi`: dòng gán mẫu ở **:299** ✓ (khai báo `let reasonVi` ở :274 — trích dẫn ":299" trong doc V43/V38 là dòng gán theo quy ước trích dẫn của V38, không phải lỗi; dời :275 → :299 = +24 = +3 comment giấm +21 khối mới, số học khớp).
- Comment giấm 3 dòng, nội dung đúng (giấm pha loãng 0,1 M, pH ≈ 2,88, nhãn "giả định — cần xác nhận") — chỉ sai range ghi trong doc (:193–195 thay vì :192–194, xem TQ-13-S-5).
- Không đổi cách tính pH, không đổi guard WF-15 (không thấy chạm guard trong phạm vi rà tổng quan; xác nhận chi tiết thuộc AI Kỹ thuật).

### B. Test khóa — đúng (trừ phân bổ số ở §7.1, xem TQ-13-S-2)

- Script mới `scripts/verify-vong43-solver.ts` (330 dòng theo `wc -l`; doc ghi 328 — xem TQ-13-S-1). Bảng 7 test + 3 assert hồi quy + vinegar + lemon + giới hạn fallback khớp nội dung script §1 (đếm tĩnh 28 check).
- Tripwire "giấy quỳ" script V38 đã thành assert phủ định; doc V38 §2 :47 nay ghi `reasonVi` **:299** ✓ (đọc thật; không còn chuỗi `:275` nào cho reasonVi trong doc sống — grep = 0).

### C. Bảng tổng giả định lab — đúng

- File riêng `BANG_TONG_GIA_DINH_LAB.md` (70 dòng, khớp doc): đủ 33 hàng #1–#33, 0 đã xác nhận; giới hạn fallback water/custom ghi rõ (§1); nhãn "giả định — cần xác nhận" cho 4 preset (lemon 2,40; soap 9,50; limewater 12,00; vinegar 0,1 M) + ghi chú limewater thấp hơn ~12,66 (§2) ✓. Đính chính đếm 34 → 33 đã kiểm lại độc lập (xem TQ-13-G-4).

### D. Ma trận + D-46 — đúng

- `MA_TRAN_WF_TAY.md`: header :3 "bảng 'chưa đo' **46 mục**" ✓; §4 :58 "**46/46** 'chưa đo'" ✓; hàng D-46 ở :109 đúng nội dung (cầm nhiệt kế trong bình rồi chụm 2 tay, app không xoay **và có phản hồi giải thích**, ≥ 8/10 học sinh nói được vì sao) ✓. Ma trận có 109 dòng tổng.

### E1. Dọn cụm số cũ — đúng, hết cụm

- Doc V35: grep "V40" = **0** ✓ (3 dòng "để V40" :13/:164/:167 đã thành "để V42"); "bước 2 (V42)" ×4 ✓ (theo check script).
- Doc V37 :5 "WF-05 bước 2 (V42)" ✓; doc V38 :83 "V42 — WF-05 bước 2" ✓; roadmap :4 "Vòng 1–41" ✓ (xem TQ-13-S-4 về :3/:4).
- Doc V37 :180 giữ nguyên số cũ — đúng, là ảnh chụp quyết định Phiên 07 (không sửa).
- Grep các số vòng cũ còn lại trong doc sống (`Vòng 1–40`, `bước 2 (V41)`, `WF-05 bước 2 (V41)`, `V41 — WF-05`, `để V40`, `để V41 xử lý`): chỉ còn (a) tường thuật lịch sử trong doc V40 :146 ("Vòng 1–40" — ảnh chụp phạm vi của chính V40) và doc V41 §6 :77/:128–130 (ghi lại trạng thái trước E1, đúng lúc V41 viết), và (b) bản ghi trước→sau trong chính doc V43. **Không còn câu hướng dẫn live nào dùng số cũ; không còn cụm ≥ 5 tham chiếu** theo quy tắc Phiên 09 §1.3.6.

### E2. Đính chính doc V41 — đúng

- Đọc thật doc V41 sau sửa: :26 "nhánh holding :1517–1530", điều kiện ":1520"; :33 "nhánh chưa cầm (:1539–1540)"; :158–159 "1 dòng code + 6 dòng comment"; :160 "`findNearestHandTarget` :294–337". Tất cả khớp code thật: hàm `decideRotateTarget` ở `handMath.ts:1510`, nhánh holding :1517–1530, điều kiện A3 :1520, check chưa cầm :1539–1540, `findNearestHandTarget` ở `handSession.ts:294–337` (mở :294, `return best;` :336, đóng :337) ✓.

### E3. Tài liệu giáo viên — đúng

- Header :3 "Vòng cập nhật:** V41" ✓ (đọc thật `HUONG_DAN_GIAO_VIEN_TAY.md` :3).

### F/G. Doc vòng + GOAL.md — đúng, trừ 1 số

- Doc V43 đầy đủ (mục doc bắt buộc có); GOAL.md đúng tiêu đề/trạng thái/backlog, trừ "84 PASSED" (xem TQ-13-S-3).

### Hồi quy — không thấy

- Các địa chỉ chuẩn trong bảng doc V37 §1 đọc lại đều nguyên: `case 'commit-slot':` ở `App.tsx:2709` ✓; reconcile kệ `if` ở `App.tsx:1733` (trong range :1732–1762) ✓; `stepHandDrop` ở `handSession.ts:879` ✓; `findNearestHandTarget` :294–337 ✓; điều kiện A3 :1520 ✓.

### Trigger (điều lệ §6) — KHÔNG kích hoạt

- **(a) Địa chỉ chuẩn dời: 0.** Bảng doc V37 §1 (12 địa chỉ) không chứa khối solver; V43 không chạm `App.tsx`/`handSession.ts`/`handMath.ts`. Khối solver :220–235 → :223–259 và `reasonVi` :275 → :299 **không phải địa chỉ chuẩn** nên không kích hoạt (a). Đồng ý với doc V43 §8.
- **(b) Địa chỉ chết mới: 1 nguyên nhân gốc, dưới ngưỡng ≥ 2 — KHÔNG kích hoạt.** Hai dòng doc V41 :146 ("khối phân loại là if/else :220–235, khai báo :217") và :160 ("solver :220–235 đều nguyên") nay trỏ tới range cũ — nhưng cả hai đều là **ảnh chụp kiểm chứng lúc V41 (đúng lúc viết)**, không phải câu hướng dẫn live; giữ nguyên theo cùng quy tắc với doc V37 :180. Đây là 2 lần nhắc của **1 nguyên nhân gốc duy nhất**, không phải 2 địa chỉ chết phân biệt. Không có địa chỉ chết live nào khác (doc V38 §2 đã sửa → :299; grep "220–235" trong doc sống chỉ còn 2 dòng V41 đó).
- **(c) Mục doc bắt buộc của vòng: có** — bảng tổng giả định lab (mục C, file riêng).
- **Kết luận: trigger KHÔNG kích hoạt. Không cần kéo vòng doc lên sớm.**

## V42 đủ điều kiện chưa?

**CHƯA.** Tìm `*STEP2*` / `*V42*` / `*BACKBONE*` trong toàn bản sao: **0 file thiết kế** (chỉ có `docs/implementation/INTL_VONG35_WF05_STEP1.md` — thiết kế bước 1 — và script V35). Trong `docs/implementation/` vẫn chỉ có file bước 1. Điều kiện tiên quyết ở Phiên 12 §2.2 vẫn chưa thỏa: thiết kế phải trả lời 3 câu backbone (SOC `socketEdges`, SWT có phải cạnh BFS, thứ tự kiểm tra/cổng vào) + công thức b.4 (:569, K đóng là điều kiện cần không đủ) + công thức b.2/b.3 dùng "⟹" ngược chiều + lỗi chính tả b.1 :508 "ho mach" + guard b.4 kiểm bóng bằng `lamp` đã tìm ở :577 + sửa comment "(V40)"→"(V42)" ở `ExperimentWorkflows.ts:575`. (Các mốc code guard này kế thừa Phiên 12, không kiểm lại code guard chi tiết trong phiên này — thuộc phạm vi AI Chuyên môn/Kỹ thuật khi thiết kế được viết.)

## Ưu tiên lớn nhất lúc này (xếp hạng đề xuất — không kết luận thay Điều hành)

Thứ tự backlog kế thừa Phiên 12 §2 vẫn giữ: V42 → V44 PHM → WF-11 (3 vòng) → WF-01 b.1 → KT-04+KT-05 gộp → rubric C-20 → nhóm guard → S-9/S-10 → N-5b → cử chỉ kệ #19 → mô hình nhiệt #20. Đánh giá của Tổng quan về **nút thắt**:

1. **Lớn nhất: viết thiết kế WF-05 bước 2 (tiền điều kiện của V42).** V42 đứng đầu backlog nhưng không giao được vì thiếu thiết kế; mọi vòng sau xếp sau nó. Đây không phải việc code mà là việc viết thiết kế — nếu không có người viết, hàng đợi sẽ đứng yên ở V42. Đề nghị Điều hành ghi rõ trong biên bản: ai viết thiết kế, và tới phiên nào thì fallback Phiên 12 §7.4 (xem xét PHM V44 lên trước, không nới điều kiện) được kích hoạt, thay vì để V42 chặn vô thời hạn.
2. **V44 PHM** — vòng tiếp theo nếu V42 tiếp tục thiếu thiết kế (fallback đã chốt), hoặc vòng sau V42 nếu thiết kế có.
3. **WF-11 (3 vòng) → WF-01 b.1** — tiếp theo trong hàng đợi, không bị chặn bởi điều kiện tiên quyết nào đã biết.
4. **KT-04+KT-05 gộp → rubric C-20** — rubric vẫn chờ user xác nhận phương án (a)+(c) với chia lại trọng số 100/2 (S-17 vẫn mở); không giao vòng C-20 trước khi có xác nhận đó.
5. **Nhóm guard → S-9/S-10** — trong đó có các sửa chữ nhỏ của phiên này (TQ-13-S-3/S-4/S-5): gộp vào vòng doc/vòng gần nhất chạm file đó, **không mở vòng riêng** chỉ vì chữ.
6. **Hàng đợi gộp (không mở vòng riêng):** chặn xoay im lặng + KT-12-S-1 vào vòng gần nhất chạm nhánh `'rotate'` (`handSession.ts`/`decideRotateTarget`); nếu tới V44 vẫn không vòng nào chạm thì làm vòng nhỏ sau V44 (kế thừa Phiên 12 §2.5). KT-11-S-2/KT-11-S-3 gộp vào vòng chạm dây nối/registry tương ứng.
7. **N-5b (cần thiết kế) → cử chỉ kệ #19 → mô hình nhiệt #20** — cuối hàng đợi; thứ tự N-5b vs #19 có thể đổi cho nhau (dissent kế thừa).

**Căn cứ xếp hạng:** V42 là đầu hàng đợi nhưng bị chặn bởi điều kiện tiên quyết (thiếu thiết kế), không phải bởi công sức code — nên việc gỡ nút thắt thiết kế có tác động lớn nhất tới toàn bộ hàng đợi; các vòng sau V42 không bị chặn nhưng đứng sau nó theo quyết định Phiên 12; các sửa chữ nhỏ (S-1–S-5) có tác động thấp, làm được ở local, nên gộp vào vòng doc gần nhất thay vì mở vòng riêng.

## Bất đồng (ghi rõ, không giấu)

1. **Đồng ý với Phiên 12 về đính chính 34 → 33.** Đã đếm lại độc lập từ bảng nguồn (Phiên 05 §9 = 32 hàng + #33 = 33; BANG đủ 33 hàng). Không có bất đồng ở điểm này.
2. **Bổ sung (không phải bác bỏ) phán quyết của doc V43 §5 về roadmap :3/:13.** Tôi đồng ý "Vòng 1–41" ở :3/:13 là đúng với nghĩa trạng thái tầng tay GĐ1–GĐ5. Nhưng :3 còn mang battery/chunk **toàn hệ thống** nay đã cũ (77/77 → 78/78; 1.002.126 B → 1.002.290 B), và :4 mô tả **bản sao làm việc** nay thiếu "+V43" (xem TQ-13-S-4). Đây là điểm doc V43 §5 chưa nhắc tới; tôi ghi lại để vòng chạm roadmap gần nhất sửa, không coi là V43 làm sai phạm vi.
3. **Đồng ý trigger KHÔNG kích hoạt và giữ nhãn V43** (không đánh lại số) theo Phiên 12 §7.1 — quy tắc "vòng bị chặn bởi điều kiện tiên quyết thì giữ số" vẫn đứng vững sau V43, vì không phát sinh thêm đợt tham chiếu lỗi thời nào từ V43 (E1 đã dọn hết cụm; chỉ còn ảnh chụp lịch sử).
4. **Không có bất đồng thực chất nào khác với Phiên 12.** Các điểm kế thừa (thời điểm vòng doc, xếp hạng xuyên phạm vi, thứ tự N-5b vs cử chỉ kệ) vẫn giữ nguyên như biên bản Phiên 12 §5.

## Điều kiện dừng (§3 điều lệ)

**CHƯA đạt "HOÀN THIỆN (local)"**: còn 2 nghiêm trọng kế thừa mở (S-17; UD-N-1 — Vòng 6–41 + V43 + GĐ1–GĐ5 chưa lên web) + backlog V42–V44 và các mục sau vẫn mở + 5 điểm nên sửa mới trong phiên này (đều là chữ/số đếm, làm được ở local, gộp vào vòng doc gần nhất). Mọi mục còn lại vẫn thuộc loại "chỉ kiểm được bằng tay thật / máy thật / giáo viên / lab sau merge" như các phiên trước (bảng "chưa đo" 46/46, 0 đã đo).
