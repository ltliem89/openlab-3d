# PHIÊN 14 — BÁO CÁO AI KỸ THUẬT

**Ngày:** 2026-11-28 · **Vai:** Kỹ thuật (code, kiến trúc, hiệu năng, test)
**Phạm vi làm việc:** chỉ đọc + chạy kiểm định trong bản sao chạy thử
`~/workspace/openlab-3d-v250-run`. Không sửa code, không sửa script, không
git/push/merge, không chạm `openlab3d-scorm-2.5.0.zip`,
`WF0708_NEW_BLOCK.ts.txt`, `public/hand-tracking/`.

**Tài liệu đã đọc độc lập (toàn bộ):** điều lệ
`docs/implementation/HOI_DONG_AI_OPENLAB.md`; doc V44
`docs/implementation/INTL_VONG44_PHM.md`; thiết kế V42
`docs/implementation/INTL_VONG42_WF05_STEP2_DESIGN.md` (678 dòng, toàn văn);
biên bản Phiên 13 `docs/implementation/hoi-dong/PHIEN_13/05-dieu-hanh-quyet-dinh.md`;
báo cáo Kỹ thuật Phiên 13 `docs/implementation/hoi-dong/PHIEN_13/03-ky-thuat.md`;
doc V37 `docs/implementation/INTL_VONG37_DOC.md` §1 (bảng địa chỉ chuẩn).

## 0. Trạng thái hệ thống lúc đánh giá + kết quả chạy thật

- V44 (PHM) đã CHỐT kiểm chứng (parent kiểm chứng độc lập): script V44
  66/0, script V43 chạy lại 85/0, tsc 0, build 0, chunk chính 1.003.475 B,
  battery 79/79 script exit 0, i18n 260/0/1, trigger KHÔNG kích hoạt.
- **Tôi chạy lại trong phiên này:**
  - `npx tsc --noEmit` → **exit 0** (~6 s).
  - `ls -l dist/assets/index-*.js` → **1.003.475 B**, khớp doc V44
    (trần 1.048.576 B → dư **45.101 B**; ngưỡng báo động 1.030.000 B → dư
    **26.525 B**; 95,7% trần).
  - `npx tsx scripts/verify-vong44-phm.ts` (đầy đủ): đã khởi chạy, sau
    **280 s vẫn chưa xong** (timeout 280 s cắt lệnh khi script đang ở §3 —
    sub-run lồng nhau, mỗi sub-run lại chạy lồng sub-run của nó; đúng hiện
    tượng Phiên 13 đã ghi với script V43). Phần output thu được cho thấy
    §2 (11 check UI + GOAL khóa, gồm cả check "App KHÔNG thêm state riêng,
    giữ nguyên địa chỉ chuẩn :2709/:1733" và check subscription bump
    revision) và §3 (KT-13-S-1, KT-13-S-4, union solver/TUB) đều PASS tới
    điểm bị cắt. **Tôi KHÔNG có số chạy lại đầy đủ 66/0 của script V44
    trong phiên này**; số 66/0 dùng ở đây là số parent chạy độc lập (ghi
    trong doc V44 §7). Battery toàn bộ và build cũng không chạy lại trong
    phiên này (lý do thời gian); số battery/build/i18n dưới đây là số của
    parent, không phải số tôi chạy.
  - Mọi số dòng trong báo cáo này đều grep/đọc lại từ code/doc thật trong
    phiên này; chỗ nào chỉ là suy luận thì ghi rõ là suy luận, chỗ nào
    chưa đo thì ghi "chưa đo".

## 1. Kết luận chung

- **Code V44 sạch, đúng phạm vi, trigger KHÔNG kích hoạt** (xác minh lại
  ở §3: 0/12 địa chỉ chuẩn dời — `case 'commit-slot'` vẫn
  `src/App.tsx:2709`, reconcile `if` vẫn `:1733`; 0 địa chỉ chết mới
  phân biệt; doc vòng có tên). Không có phát hiện **nghiêm trọng mới**
  nào do V44 gây ra.
- **V45 khả thi kỹ thuật, đặc tả Phiên 13 §2.2 đứng được** — effect
  `notify` đã có trong union, App đã xử lý, trường state chống spam là
  điểm duy nhất còn thiếu và đã có thiết kế cụ thể (§4). Có 2 caveat nhỏ
  cho người triển khai (reset trường mới ở `rotate-end`; vị trí 2 nhánh
  của KT-12-S-1 cần grep lại trước khi sửa — xem KT-14-S-5).
- **Phản hồi tay thật lần đầu (6 điểm) đều có ứng viên nguyên nhân kỹ
  thuật đọc được từ code** (§5). Mạnh nhất: (4) zoom 2 tay — cổng hiệu
  năng 40 ms/5 s có thể chưa từng mở trên máy user; (1) trục Z/kệ — kệ
  (Z = −0,45 m) nằm ngoài tầm kẹp Z ±0,435 m của mapper tay và vật trên kệ
  bị loại khỏi đích cầm; (5) xoay khung nhìn — chưa từng có code nào làm
  việc này, twist hiện tại chỉ xoay VẬT. Không điểm nào trong 6 điểm là
  do X (chiều ngang) — mapping X đã lấy hết cỡ khung hình.
- **4 quyết định thiết kế đã chốt của user đều khả thi kỹ thuật** (§6),
  với điểm chạm và ước lượng cụ thể. Rủi ro lớn nhất là quyết định (4)
  (push/pull xoay khung nhìn) — nó dựng trên tín hiệu chiều sâu từ cỡ
  tay, đúng kênh nhiễu nhất của hệ thống (chính kênh này mà GĐ2 phải sinh
  ra DepthTrust + đóng băng Z).
- **V42 SẴN SÀNG triển khai với 1 đính chính bắt buộc:** mọi địa chỉ
  `App.tsx` trong thiết kế V42 đều lệch **−10 dòng** so với code hiện tại
  (thiết kế viết lúc `App.tsx` đang +10 dòng ở bản thử đầu của V44).
  Mọi địa chỉ ngoài `App.tsx` đều còn đúng (§7, bảng đối chiếu). Không
  cần viết lại thiết kế; người triển khai dùng bảng địa chỉ đã hiệu
  chỉnh ở §7.
- **Tổng phát hiện: 2 nghiêm trọng (kế thừa, 0 mới) · 11 nên sửa · 6 ghi chú.**

## 2. Phát hiện

### 2.1 Nghiêm trọng (kế thừa — không phải do V44 gây ra)

#### KT-14-S-1 — S-17 (autoGrader / rubric C-20) vẫn MỞ

- **Vị trí:** ràng buộc cho vòng rubric C-20 (xem biên bản Phiên 13 §5.1,
  §6; doc V44 §9).
- **Hành vi hiện tại:** kế thừa từ các phiên trước, không thay đổi sau
  V44. V44 không chạm guard/rubric nên không làm nặng thêm cũng không làm
  nhẹ đi.
- **Hành vi đúng:** vòng rubric C-20 chỉ làm sau khi user xác nhận phương
  án sửa S-17 (biến thể (a)+(c) với chia lại 100/2 — xem Phiên 13 §5.3).
- **Đề xuất sửa:** không thuộc phạm vi kỹ thuật phán xét thêm; ghi nhận
  để Điều hành xếp hàng đợi. Không mở vòng riêng.

#### KT-14-S-2 — UD-N-1: Vòng 6–41 + V43 + V44 + GĐ1–GĐ5 vẫn chỉ ở local, chưa lên web

- **Vị trí:** toàn bộ bản sao chạy thử (GOAL.md đã ghi rõ "CHƯA đẩy lên
  GitHub (local only; web vẫn Batch 1 + Vòng 1–5)").
- **Hành vi hiện tại:** kế thừa, không thay đổi sau V44. Mọi kết luận tay
  thật trong §5 đều đánh giá trên bản build V43 local trên máy user, không
  phải trên web.
- **Đề xuất sửa:** chờ quyết định merge/deploy của user (đã đưa vào báo
  cáo sáng 28/11 theo Phiên 13 §7.6); hội đồng không quyết chuyện đẩy code.

### 2.2 Nên sửa

#### KT-14-S-3 — Chunk 95,7% trần: 4 quyết định tay + V42 + WF-11 sẽ ăn tiếp vào 26.525 B còn lại tới ngưỡng báo động

- **Vị trí:** `dist/assets/index-*.js` = **1.003.475 B** (tôi `ls` lại
  trong phiên này, khớp doc V44). Trần 1.048.576 B → dư 45.101 B; ngưỡng
  báo động 1.030.000 B → dư **26.525 B**.
- **Hành vi hiện tại:** V44 chỉ +1.185 B so với V43. Nhưng hàng đợi sắp
  tới toàn vòng thêm code: V45 (~0,5 KB — 1 trường state + notify + test
  mới không vào chunk), V42 (+1–2 KB theo thiết kế §9.4), 4 quyết định
  tay (§6: ước tổng +3–6 KB), rồi WF-11 (3 vòng), WF-01 b.1, KT-04+KT-05,
  rubric, nhóm guard. Cộng dồn V45+V42+4 quyết định ≈ **+5–8,5 KB** →
  chunk ≈ 1.009–1.012 MB, vẫn dưới ngưỡng báo động ~18 KB, nhưng sau đó
  mỗi vòng thêm đều phải đo ngay sau build đầu tiên.
- **Hành vi đúng:** mọi vòng từ nay ước lượng chunk trước khi giao (như
  KT-13-G-4 đã nêu) và kiểm chunk ngay sau build đầu tiên; ưu tiên sửa
  trong code hiện có thay vì thêm module/tracker mới khi có thể (đặc biệt
  quyết định (4) — tracker mới là phần tốn chunk nhất trong 4 quyết định).
- **Đề xuất sửa:** không mở vòng riêng; đưa "đo chunk sau build đầu"
  thành mục bắt buộc trong checklist kiểm chứng của V45, V42 và từng vòng
  tay. Nếu một vòng tay vượt ngưỡng báo động thì dừng, báo parent, không
  "sửa cho có" bằng cách bỏ test khóa.

#### KT-14-S-4 — V44 rà lại: code đúng, trigger KHÔNG kích hoạt (xác minh độc lập)

- **Vị trí:** `src/three-runtime/HtmlEquipmentModuleRegistry.ts`
  (type `:14–20`, API `:610/:616/:621/:629–632`, khối fetch `:751–842`),
  `src/components/student/ExperimentMetaStates.tsx:87–132` (banner),
  `src/components/student/StudentGuidedStepPanel.tsx:29/:69/:215–216`,
  `src/App.tsx:6956`.
- **Hành vi hiện tại (đã đọc code thật):** mỗi nhánh lỗi fetch nay đều
  ghi `recordLibraryLoadFailure` với đúng kind (`index` ở `:763/:771`,
  `module` ở `:793/:802`, parse `.html` lỗi ghi đúng kind `'module'` ở
  `:818`, catch ngoài ghi kind `'index'` ở `:836`); danh sách reset ở đầu
  mỗi lần nạp (`:756`); `recordLibraryLoadFailure` gọi `emitChange()`
  (`:629–632`) nên App render lại; banner `role="alert"`, tối đa 5 mục +
  dòng "…và N mục khác", có câu trấn an; App đọc trực tiếp registry lúc
  render (`:6956`, không thêm state riêng — đúng bài học §9 của doc V44);
  subscription `moduleRegistryRevision` (`src/App.tsx:300`, dùng làm dep
  ở `:959/:1059/:1076`) vẫn còn nguyên.
- **Trigger cuối V44 (điều lệ §6, tôi grep lại):** (a) **0/12 địa chỉ
  chuẩn dời** — `case 'commit-slot':` vẫn `src/App.tsx:2709`,
  reconcile `if (inst.instanceState.attachmentSlot === 'shelf')` vẫn
  `:1733` (bảng doc V37 §1); (b) **0 địa chỉ chết mới phân biệt** — V44
  không đổi địa chỉ nào trong code cũ ngoài khối fetch registry (không
  phải địa chỉ chuẩn); (c) mục doc có tên có
  (`docs/implementation/INTL_VONG44_PHM.md`, 95 dòng).
  **Kết luận: trigger KHÔNG kích hoạt — đồng ý với doc V44 §8.**
- **Đề xuất sửa:** không có. Ghi chú kèm theo xem KT-14-G-1, KT-14-G-2.

#### KT-14-S-5 — V45 khả thi, đặc tả Phiên 13 §2.2 đứng được — 2 caveat cho người triển khai

- **Vị trí:** `src/hand-tracking/handSession.ts` nhánh `'rotate'`
  (`:771–803`, early-return `:801`); `HandSessionState` `:134–141`;
  union `HandSessionEffect` (có `notify`); `src/App.tsx:2751`
  (`case 'notify': notify(fx.message, fx.level);`).
- **Đã xác minh từ code thật:**
  1. **Effect đã có, App đã xử lý.** Union `HandSessionEffect` đã có
     `{ kind: 'notify'; message; level }`; App xử lý `notify` ở `:2751`
     qua hàm `notify()` sẵn có. Không cần thêm loại effect — đúng như
     Phiên 13 §2.2 viết.
  2. **Trường state chống spam là điểm duy nhất còn thiếu — đã xác minh.**
     `HandSessionState` (`:134–141`) chỉ có `grab / rotate / drops /
     lastReleased` — **không có trường nào** nhớ "đã báo chặn xoay".
     Nhánh `'rotate'` chỉ gọi `decideRotateTarget` khi `!rot` (`:779–783`);
     target null → `state.rotate` vẫn null → sự kiện `'rotate'` khung sau
     lại vào đúng nhánh này. Notify đặt ở `:801` sẽ bắn **mỗi khung**
     trong suốt lúc chụm. Cơ chế Phiên 13 đề xuất (thêm
     `lastRotateBlockedNotify: { instanceId: string; atMs: number } | null`,
     chỉ notify khi instanceId đổi hoặc sau `rotate-end` / lần chụm mới,
     không dùng debounce thuần theo thời gian) là **đủ** — vì trong một
     lần chụm thì `held` (vật đang cầm) không đổi instanceId, và mỗi lần
     chụm mới đều đi qua nhánh `!rot` này.
  3. **Phân biệt lý do chặn TRƯỚC khi gọi `decideRotateTarget` là làm
     được với dữ liệu sẵn có.** `heldInst` đã được tính ở `:790–799`
     (trước lời gọi `:793–799`); kiểm `heldInst.instanceState
     .attachedToInstanceId` ngay tại đó là đủ để toast đúng lý do A3
     ("vật này đang gắn trong bình, không xoay được") mà không cần đổi
     chữ ký `decideRotateTarget`. Các lý do chặn khác (không có đích gần,
     điểm chụm xa vật) vẫn trả null từ hàm — V45 chỉ cần toast đúng
     trường hợp A3, các trường hợp còn lại giữ im lặng như cũ (không
     toast sai lý do).
  4. **Không đổi logic A3.** `src/hand-tracking/handMath.ts:1520`
     (`if (held.attachedToInstanceId) return null;`) giữ nguyên — V45 chỉ
     thêm notify, không sửa điều kiện này.
- **Caveat 1 — trường mới phải được reset ở nhánh `rotate-end`.**
  Nhánh kết thúc xoay (sau `:803`) xóa `state.rotate` về null; nếu trường
  `lastRotateBlockedNotify` không được xóa cùng lúc (hoặc không được
  khóa theo phiên chụm), lần chụm sau vào cùng vật sẽ bị chặn notify sai
  (tưởng "đã báo rồi"). Người triển khai phải reset trường này ở cả
  `rotate-end` lẫn khi `rotate` bị xóa do đích biến mất (`:815–820` khu
  vực đó — đích không còn tồn tại).
- **Caveat 2 — vị trí 2 nhánh của KT-12-S-1 chưa xác định được chính xác
  trong phiên này, người triển khai phải grep lại trước khi sửa.** Đặc tả
  Phiên 13 §2.2 nói "nhánh holding thêm điều kiện slot, nhánh chưa cầm
  thêm `c.attachmentSlot !== 'bench'`". Tôi đã đọc: nhánh `'grab'`
  (`src/hand-tracking/handSession.ts:564–609`) đã có điều kiện slot ở
  `:587–590` (`isAttachedAtGrab` yêu cầu `attachedParentId !== null &&
  attachedSlot !== 'bench' && attachedSlot !== 'shelf'`); nhánh `'tap'`
  (`:747–766`) gọi `findNearestHandTarget` nhưng không có kiểm slot nào
  sau đó. Trường hợp mồ côi KT-12-S-1 (slot `'optical-bench-rail'` +
  `attachedToInstanceId` null — rider tạo trước OBN) rơi qua
  `isAttachedAtGrab` thành "free" (vì `attachedParentId` null) nên bị cầm
  như vật tự do. Tập `dockToBench` đúng chỉ 4 rider
  (`src/App.tsx:4960–5005`: OLP/FOB/OPT/SCR = true; OBN/PSU/LBX = false)
  và repair pass chỉ sửa `attachedToInstanceId` cho đúng 4 assetId đó
  (`src/App.tsx:5099–5116`, comment "Ensure all riders reference the
  resolved benchInstanceId") — đã xác minh khớp Phiên 13. V45 khi sửa
  phải chỉ rõ 2 nhánh đó nằm ở hàm nào (không được sửa theo trí nhớ từ
  biên bản), và test mới trong script V41 phải cover cả 2 nhánh
  (rider `optical-bench-rail` + attached null → null).
- **Đề xuất sửa:** giao V45 theo đặc tả Phiên 13 §2.2 + 2 caveat trên;
  script khóa mới `scripts/verify-vong45-rotate-toast.ts` (hoặc mở rộng
  script V41 theo KT-08-S-1 — Phiên 14 không quyết thay Điều hành, chỉ
  ghi nhận cả 2 phương án đều làm được: script mới thì sạch, mở rộng V41
  thì khỏi tăng số script trong battery).

#### KT-14-S-6 — Tay thật (1): tay ảo không di chuyển được khắp bàn — nguyên nhân ở trục Z + kệ, KHÔNG phải trục X

- **Vị trí:** `src/hand-tracking/handMath.ts:356–368`
  (`benchPointFromHand`), `:335–339` (`depthFromHandSize`), `:343–345`
  (`heightFromImageY`), `:728–733` + `:850–880` (`DepthTrustTracker`);
  `src/hand-tracking/handSession.ts:294–337` (`findNearestHandTarget`,
  loại kệ ở `:302`); `src/App.tsx:1732–1762` (reconcile kệ, Z = −0,450 m),
  `:1370` (slotY = 0,138).
- **Hành vi hiện tại (đã đọc code thật):**
  - **Trục X đã lấy hết cỡ khung hình.** `x = clamp((0.5 − lm9.x) × 2 ×
    1,15, ±1,15)` — landmark 9 đi từ mép trái tới mép phải của ảnh thì tay
    ảo đi hết chiều rộng bàn (±1,15 m). X **không phải** nguyên nhân.
  - **Trục Z (chiều sâu) là trục yếu nhất.** `z` không lấy từ vị trí ảnh
    mà từ **cỡ tay** (log tỉ lệ `s/sRef`, hệ số 0,63, kẹp ±0,435 m, vùng
    chết 0,05). Tay đưa vào/ra chỉ đổi cỡ tay một khoảng nhỏ, lại bị nén
    log; đã vậy `DepthTrustTracker` còn **đóng băng Z** (giữ Z cũ) khi:
    cỡ tay nhảy > 25%/khung, tỉ lệ `s/sRef` ngoài [0,4; 2,5], pháp tuyến
    lòng bàn tay |nz| < 0,5, hoặc landmark lòng bàn tay ra ngoài lề 0,05
    — tức đúng những lúc user vươn tay mạnh thì Z có khả năng bị đóng
    băng nhất. Mở lại cần 3 khung liên tiếp đạt mọi điều kiện.
  - **Chiều cao bão hòa sớm.** `heightM = clamp((0,7 − y) × 0,875, 0,
    0,35)` — tay lên quá y = 0,30 (trên 30% khung hình) thì cao kẹt ở
    0,35 m; tay xuống dưới y = 0,70 thì cao kẹt ở 0 m.
  - **Kệ nằm ngoài tầm mapper.** Kệ ở Z = −0,450 m, Y = 0,138 m
    (`src/App.tsx:1732`, `:1370`) trong khi `benchPoint.z` kẹp ở
    ±0,435 m — **tay ảo không bao giờ chạm tới Z của kệ** qua mapping
    hiện tại. Đã vậy `findNearestHandTarget` loại vật có
    `attachmentSlot === 'shelf'` (`:302`) nên tay không cầm được vật
    đang trên kệ.
  - **"Khu vực điều khiển" không có trong hệ tọa độ bench.**
    `BenchPoint` chỉ có x/z/heightM trên bàn; các điều khiển (nút bấm,
    panel) là UI DOM/React, không có tọa độ bench để map tới.
  - **Mép khung hình:** tay ra ngoài khung → MediaPipe mất landmark →
    grace 300 ms rồi `tracking-lost`; tay ở mép mà landmark còn nhưng
    méo thì `DepthTrust` loại (lề 0,05).
- **Kết luận mức tin cậy:** **đã rõ nguyên nhân từ code** đối với phần
  Z/kệ/khu điều khiển; phần X **đã loại trừ bằng code**. Cần tay thật
  xác nhận xem Z bị đóng băng (do `DepthTrust`) hay bị nén log mới là thủ
  phạm chính — code không trả lời được, phải đo (D-23–D-28).
- **Đề xuất sửa:** thuộc quyết định (1) của user (§6.1) — không sửa lẻ ở
  đây; V45/V42 không chạm mapping này.

#### KT-14-S-7 — Tay thật (2): tay ảo phải đi theo tay thật và mượt hơn — nghi ngờ mạnh nhất là commit logic 100 ms/lần + One Euro beta = 0

- **Vị trí:** `src/hand-tracking/handSession.ts:630–635` (nhánh `'move'`,
  `if (now − grab.lastCommitMs < 100) return`); nhánh `'rotate'`
  (commit thưa 100 ms, góc cuối commit ở `'rotate-end'`);
  `src/hand-tracking/handMath.ts:105–140` (`OneEuroFilter`, mặc định
  `minCutoff 1,0 Hz, beta 0, dCutoff 1,0 Hz`);
  `src/hand-tracking/handMath.ts:440–470` (`clampHandDelta`: X/Z 1,0 m/s,
  cao 0,6 m/s);
  `src/components/hand-tracking/HandCameraPanel.tsx:390–470`
  (`trackHand`: lọc One Euro theo khung hình);
  `src/three-runtime/LabViewport3D.tsx:10196–10245`
  (`handleHandCursor`: tầng trực quan theo khung hình).
- **Hành vi hiện tại (đã đọc code thật):**
  - **Tay ảo (visual) thì theo khung hình**, qua `openlab:hand-cursor`
    mỗi khung + `requestRender()` — tầng này không bị 100 ms chặn.
  - **Vật đang cầm thì chỉ commit 100 ms/lần** (10 Hz): giữa 2 commit,
    vật đứng yên trong khi tay ảo đã đi tiếp → cảm giác "tay đi trước,
    vật đi sau, giật cục". Đây là nghi ngờ mạnh nhất cho điểm (2) — và
    nó giải thích vì sao user thấy tay ảo "phải mượt hơn nữa" dù tầng
    trực quan đã theo khung hình.
  - **One Euro `beta = 0`** nghĩa là cutoff không tăng theo vận tốc tay:
    lọc mượt khi tay chậm nhưng **trễ pha khi tay nhanh** (đúng lúc user
    đưa tay vào nhanh). Đây là nghi ngờ thứ hai.
  - **Kẹp tốc độ** X/Z 1,0 m/s, cao 0,6 m/s (`clampHandDelta`): tay đưa
    nhanh hơn tốc độ kẹp thì tay ảo bị "kéo lê" sau tay thật.
  - **Pinch có độ trễ vào:** `PinchStateMachine` giữ tỉ lệ < 0,30 liên
    tục **150 ms** mới chuyển sang `pinching` (`handMath.ts:62–100`),
    rồi nguội 150 ms sau buông mới cầm lại được.
- **Kết luận mức tin cậy:** **nghi ngờ từ code, cần tay thật xác nhận**
  (chưa đo D-1 độ trễ tay→vật; HUD GĐ4 có mốc đo `frameAtMs` ở
  `HandCameraPanel.tsx:99–112` nhưng chưa ai đo trên máy user).
- **Đề xuất sửa:** không sửa lẻ ở đây; GĐ4 (mượt + máy yếu) là nơi đúng
  để chỉnh 3 tham số này (commit thưa hơn/nhanh hơn, beta One Euro,
  kẹp tốc độ) — nhưng GĐ4 đã triển khai ở tầng logic; cần đo D-1 trước
  rồi mới chỉnh số, không chỉnh mò.

#### KT-14-S-8 — Tay thật (3): cầm nắm + di chuyển vật gặp khó — 3 lớp cửa hẹp chồng nhau

- **Vị trí:** `src/hand-tracking/handMath.ts:370–400`
  (`classifyFingerPose`), `:62–100` (`PinchStateMachine`),
  `src/hand-tracking/handSession.ts:294–337`
  (`findNearestHandTarget`, `bestD = 0,2` ở `:304`, `dy × 0,5` ở
  `:310`), `:630–653` (neo lại grab nếu mất dấu > 400 ms).
- **Hành vi hiện tại (đã đọc code thật):** để cầm được 1 vật, user phải
  qua cả 3 cửa cùng lúc: (a) tư thế **đúng `pinch`** — tỉ lệ chụm < 0,30
  **VÀ** 3 ngón giữa/áp út/út đều duỗi (không thì phân loại thành
  `'other'`, không cầm); (b) giữ tư thế đó liên tục **150 ms**; (c) con
  trỏ tay phải nằm trong **bán kính 0,20 m** quanh tâm vật (cao tính
  0,5×, hòa < 1 cm ưu tiên vật workflow). Buông rồi chụm lại trong
  150 ms nguội thì không cầm lại được; tay mất dấu > 400 ms thì neo
  grab bị đặt lại, vật "nhảy" về vị trí tay lúc quay lại.
- **Kết luận mức tin cậy:** **nghi ngờ từ code, cần tay thật xác nhận**
  — chưa đo nên không biết trong 3 cửa thì cửa nào là thủ phạm chính
  trên tay user (tư thế 3 ngón? 150 ms? bán kính 0,2 m?). `bestD = 0,2 m`
  là ứng viên số 1 vì nó hẹp hơn nhiều so với kích thước bàn (rộng
  2,3 m) và với sai số mapping Z đã nêu ở KT-14-S-6.
- **Đề xuất sửa:** không nới lẻ ở đây; cần đo D-23–D-28 (tỉ lệ cầm
  trượt, lý do trượt) rồi mới quyết nới cửa nào, nới bao nhiêu. Nới
  `bestD` bừa sẽ cầm nhầm vật bên cạnh (hòa < 1 cm đã phải ưu tiên
  workflow để chống nhầm).

#### KT-14-S-9 — Tay thật (4): không phóng to không gian bằng 2 tay — nghi ngờ mạnh nhất là cổng hiệu năng 40 ms/5 s chưa từng mở

- **Vị trí:** `src/hand-tracking/handMath.ts:940–997` (`TwoHandGate`:
  trung vị inference GPU < 40 ms duy trì 5 s, đủ 30 mẫu, latched, tắt
  khi hạ cấp CPU); `src/hand-tracking/HandTrackingController.ts:77`
  (`numHands = 1` mặc định), `:113` / `:323–347` (đổi `numHands`),
  `:225–228` (callback cổng, edge-triggered);
  `src/components/hand-tracking/HandCameraPanel.tsx:201` (`twoHands`
  state), `:647–668` (zoom chỉ khi KHÔNG cầm + đủ 2 tay cùng mở);
  `src/hand-tracking/handMath.ts:998–1000` (span đổi > 10%, giữ hướng
  ≥ 200 ms), `:1010–1093` (`TwoHandZoomTracker`, factor kẹp ±3%/khung);
  `src/three-runtime/LabViewport3D.tsx:10253–10292`
  (`handleHandZoom`: dolly, kẹp factor 0,9–1,1, bỏ qua < 300 ms sau
  orbit chuột).
- **Hành vi hiện tại (đã đọc code thật):** zoom 2 tay có **4 cửa nối
  tiếp**, cửa nào đóng thì zoom chết im lặng, không báo gì cho user:
  (1) cổng hiệu năng phải mở — trung vị inference GPU < 40 ms **liên
  tục 5 s** và đủ 30 mẫu; chưa mở thì `numHands` vẫn = 1, MediaPipe chỉ
  trả 1 tay, panel không bao giờ có `lmB`; (2) cả 2 tay phải ở tư thế
  `'open'` (5 ngón duỗi); (3) span 2 lòng bàn tay phải đổi **> 10% theo
  cùng một hướng liên tục ≥ 200 ms**; (4) không được đang cầm vật
  (`st.holding` → zoom reset). Ngay cả khi qua hết, mỗi khung chỉ zoom
  tối đa ±3% (cần ~24 khung ≈ 0,8 s ở 30 fps để phóng 2×).
- **Kết luận mức tin cậy:** **nghi ngờ mạnh nhất từ code là cửa (1)**
  — máy user chưa từng đo trung vị inference (D-3 "chưa đo"), và cổng
  này **không có phản hồi nào** cho user khi chưa mở (không toast, không
  chỉ báo). Nếu máy user chạy GPU ~50–100 ms/khung thì zoom 2 tay sẽ
  **không bao giờ** hoạt động dù tracker zoom đúng hoàn toàn. Các cửa
  (2)–(4) là nghi ngờ thứ yếu, chỉ kiểm được sau khi cửa (1) đã mở.
- **Đề xuất sửa:** thuộc quyết định (3) của user (§6.3) — vòng sửa zoom
  phải **chẩn đoán cửa (1) trước**: đo trung vị inference trên máy user
  (HUD GĐ4 đã có số đo tay) rồi mới quyết nới cổng hay sửa tracker; nếu
  nới cổng thì phải cân đối hiệu năng (máy yếu + 2 tay = inference nhân
  đôi, đúng lý do cổng này tồn tại).

#### KT-14-S-10 — Tay thật (5): không xoay không gian mô phỏng khi xoay tay — đã rõ từ code: chưa từng có chức năng này

- **Vị trí:** `src/hand-tracking/handMath.ts:1442–1451`
  (`HAND_ROTATE_CONFIRM_MS = 100`, `HAND_ROTATE_SIGN = -1`,
  `HAND_ROTATE_TARGET_RADIUS_M = 0,2`), `:1501–1560`
  (`decideRotateTarget`); `src/components/hand-tracking/HandCameraPanel.tsx:672–700`
  (tracker xoay 2 tay); `src/hand-tracking/handSession.ts:771–803`
  (nhánh `'rotate'`).
- **Hành vi hiện tại (đã đọc code thật):** cử chỉ xoay duy nhất trong
  code là **xoay VẬT** (twist 2 tay, GĐ5b): cả 2 tay chụm ổn định 100 ms,
  cả 2 điểm chụm trong 0,20 m quanh tâm vật, vật con đang gắn thì trả
  null; `HAND_ROTATE_SIGN = -1` được ghi rõ trong code là "giá trị khởi
  đầu … CHỈ đổi khi kiểm tay thật chứng minh ngược lại" — tức **chưa
  xác minh tay thật**. **Không có một dòng code nào** xoay khung nhìn /
  camera / orbit quanh bàn bằng tay. Phản hồi (5) của user vì vậy không
  phải "twist bị lỗi" mà là **yêu cầu một chức năng chưa từng có** — và
  user đã chốt hướng giải quyết ở quyết định (4) (§6.4), không phải sửa
  twist.
- **Kết luận mức tin cậy:** **đã rõ nguyên nhân từ code.**
- **Đề xuất sửa:** không sửa twist ở đây; xoay khung nhìn làm theo quyết
  định (4). Lưu ý phân biệt cho Điều hành: đừng xếp phản hồi (5) vào
  "sửa twist" — twist và xoay khung nhìn là 2 chức năng khác nhau, sửa
  nhầm sẽ làm hỏng cả hai.

#### KT-14-S-11 — Tay thật (6): chưa đạt thao tác như Iron Man — hệ quả gộp của (1)–(5), không phải một lỗi đơn

- **Hành vi hiện tại:** 5 điểm trên đều là rào cản độc lập (Z/kệ, commit
  100 ms + One Euro beta 0, 3 cửa cầm hẹp, cổng zoom 40 ms, thiếu xoay
  khung nhìn). Không có một "lỗi Iron Man" duy nhất để sửa một lần là xong.
- **Đề xuất sửa:** xếp vòng theo thứ tự §6 (sửa zoom (3) trước để mở
  đường 2 tay, rồi push/pull (4); full-frame (1) và cam-khi-chụm (2) là
  vòng nhỏ độc lập), mỗi vòng đo lại trên tay thật trước khi chốt —
  không sửa mò 5 điểm cùng lúc.

#### KT-14-S-12 — Quyết định (1) full-frame: khả thi, nhưng "khu vực điều khiển" cần định nghĩa trước khi giao vòng

- **Điểm chạm (đã đọc code thật):**
  - `benchPointFromHand` (`src/hand-tracking/handMath.ts:356–368`):
    X đã full-frame; Z kẹp ±0,435 m và cao kẹp [0; 0,35] m phải nới hoặc
    thêm nhánh riêng cho kệ (Z = −0,450 m, Y = 0,138 m).
  - `findNearestHandTarget`
    (`src/hand-tracking/handSession.ts:294–337`): bỏ loại
    `attachmentSlot === 'shelf'` ở `:302` (hoặc chỉ bỏ khi tay đang ở
    vùng kệ) thì tay mới cầm được vật trên kệ; đồng thời phải quyết vật
    trên kệ buông xuống thì slot nào (reconcile kệ `src/App.tsx:1732–1762`
    hiện kéo vật slot `'shelf'` về kệ — tay đặt vật lên kệ và tay lấy vật
    khỏi kệ là 2 chiều ngược nhau, phải thiết kế cả hai).
  - `DepthTrustTracker` + `freezeZ`: tay vươn tới kệ (xa camera, tay
    nhỏ lại) dễ rơi vào vùng không tin (tỉ lệ `s/sRef` < 0,4) → Z đóng
    băng đúng lúc cần Z nhất; luật tin cậy phải xem lại cho vùng kệ.
  - **"Khu vực điều khiển": không có điểm chạm trong code bench.**
    Nếu "khu điều khiển" = các nút/panel DOM (chọn workflow, bật/tắt
    camera, thang đo…) thì tay ảo trong không gian 3D không "đi vào"
    được — cần một chế độ con trỏ-tay→DOM riêng, hoặc định nghĩa lại
    "khu điều khiển" là một vùng trên bàn. **Đây là điểm mù của quyết
    định (1): phải làm rõ với user trước khi giao vòng, không thì vòng
    triển khai sẽ làm xong 3/4 ý mà vẫn thiếu ý thứ tư.**
- **Ước lượng:** 3–5 file (`handMath.ts`, `handSession.ts`, `App.tsx`
  vùng reconcile kệ, `HandCameraPanel.tsx`, có thể thêm test script),
  chunk +1–3 KB, rủi ro trung bình (chạm đích cầm + reconcile kệ — 2
  nơi nhạy cảm nhất của tầng tay).
- **Đề xuất sửa:** giao sau V45/V42; đặc tả vòng phải ghi rõ định nghĩa
  "khu vực điều khiển" và 2 chiều kệ (lấy xuống + đặt lên) trước khi code.

#### KT-14-S-13 — Quyết định (2) cam ngay khi chụm: khả thi, vòng nhỏ, 1 caveat về ngữ nghĩa màu

- **Điểm chạm (đã đọc code thật):**
  - Trạng thái chụm đã có sẵn: `classifyFingerPose` trả `'pinch'`
    (`src/hand-tracking/handMath.ts:370–400`), `PinchStateMachine`
    (`:62–100`) giữ trạng thái `pinching` sau 150 ms.
  - **Khoảng trống duy nhất:** `HandCursorDetail`
    (`src/components/hand-tracking/HandCameraPanel.tsx:99–112`) chỉ có
    `grabbing`/`grabbing2` (đúng khi **đã cầm được vật**), không có trường
    chụm. Panel dispatch `grabbingA/B = isHolding && …` (`:851–854` khu
    vực đó) nên avatar 3D đổi cam ở
    `src/three-runtime/LabViewport3D.tsx:6369` và `:6422`
    (`hc.grabbing ? 0xf59e0b : 0x38bdf8`) **chỉ khi đã cầm được vật** —
    đúng y như user mô tả ("chụm mà chưa cầm được thì không thấy cam").
  - Sửa: thêm `pinching`/`pinching2` vào `HandCursorDetail` + panel
    dispatch theo pose/`PinchStateMachine` + viewport đổi cam khi
    `pinching || grabbing`. Overlay 2D trong panel (`drawHand`) đã tô cam
    cho tay neo — không cần sửa, chỉ cần khớp ngữ nghĩa với avatar 3D.
- **Ước lượng:** 3 file (`HandCameraPanel.tsx`, `LabViewport3D.tsx`,
  type `HandCursorDetail` cùng file panel), chunk +~0,3 KB, rủi ro thấp.
- **Caveat (không phải lỗi kỹ thuật, để Điều hành quyết):** cam-khi-chụm
  nhưng chưa cầm được vật có thể khiến học sinh tưởng "đã cầm" trong khi
  vật chưa theo tay (vì còn cửa `bestD` 0,2 m + 150 ms). Nếu Điều hành
  muốn giữ cam = "đã cầm", phương án thay thế là dùng một màu/sắc thái
  khác cho "đang chụm nhưng chưa cầm được" — kỹ thuật chỉ nêu rủi ro,
  không quyết ngữ nghĩa màu.

#### KT-14-S-14 — Quyết định (3) sửa zoom: khả thi, nhưng phải chẩn đoán cổng trước khi sửa tracker

- **Điểm chạm (đã đọc code thật):** `TwoHandGate`
  (`src/hand-tracking/handMath.ts:940–997`), `TwoHandZoomTracker`
  (`:998–1093`), panel `:647–668`, viewport `handleHandZoom`
  (`src/three-runtime/LabViewport3D.tsx:10253–10292`).
- **Thứ tự chẩn đoán bắt buộc (vì 4 cửa nối tiếp, xem KT-14-S-9):**
  1. Đo trung vị inference trên máy user (HUD GĐ4) — cổng 40 ms/5 s có
     mở không? Nếu chưa mở: quyết nới cổng (ví dụ trung vị < 60 ms,
     hoặc cửa sổ 5 s → 2 s) kèm đánh đổi hiệu năng, hoặc thêm toast báo
     "máy chưa đủ nhanh cho 2 tay" để user biết zoom không phải bị hỏng.
  2. Nếu cổng đã mở mà zoom vẫn không chạy: kiểm tracker (span > 10% +
     giữ hướng ≥ 200 ms + cả 2 tay `'open'`) và viewport (bỏ qua < 300 ms
     sau orbit chuột — user vừa chỉnh camera bằng chuột rồi thử zoom tay
     ngay sẽ bị bỏ qua im lặng).
- **Ước lượng:** nhỏ nếu chỉ nới cổng/ngưỡng (~0,5 KB, 2–3 file);
  trung bình nếu phải thêm chẩn đoán/toast cổng. Rủi ro: nới cổng làm
  máy yếu chậm thêm (đúng lý do cổng tồn tại) — phải đo lại D-3 sau khi
  nới.
- **Đề xuất sửa:** làm ngay sau V45 (cùng tầng 2 tay với V45, mở đường
  cho quyết định (4)); không thiết kế lại zoom — chỉ sửa/chẩn đoán theo
  thứ tự trên.

#### KT-14-S-15 — Quyết định (4) push/pull xoay khung nhìn: khả thi, nhưng là vòng rủi ro cao nhất trong 4 quyết định

- **Tín hiệu chiều sâu hiện có (đã đọc code thật):**
  - Mỗi tay có `point.z` riêng theo khung hình (`trackHand` tính
    `benchPointFromHand` cho từng slot A/B,
    `src/components/hand-tracking/HandCameraPanel.tsx:390–470`);
    `sRef` hiệu chuẩn 1 chạm (15 mẫu, trung vị + MAD < 5%,
    `src/hand-tracking/handMath.ts:761–783`); `DepthTrustTracker`
    (`:850–880`) với pháp tuyến lòng bàn tay, lề khung, nhảy cỡ tay,
    dải tỉ lệ [0,4; 2,5].
  - **Chưa có:** vận tốc Z theo từng tay — `HandVelocityTracker`
    (`src/hand-tracking/handMath.ts:448–480`) hiện chỉ theo điểm tay
    DẪN (`st.velocity.add(movePoint)`, panel `:813–816`), không theo
    từng tay riêng; tracker push/pull phải tự tính `dz/dt` 2 tay hoặc
    mở rộng tracker vận tốc.
- **Thiết kế tracker mới (đề xuất kỹ thuật, không phải quyết định cử
  chỉ):** tương tự `TwoHandZoomTracker` — trạng thái
  `idle → intent → active`, confirm ~100–200 ms giữ cùng hướng, vùng
  chết (deadzone) trên `dz`, chỉ chạy khi cả 2 tay đều `trusted`
  (không chạy khi `freezeZ` đang đóng băng — Z lúc đó là Z cũ, tín hiệu
  giả). Tay phải tới + tay trái lui → quẹo phải; ngược lại → quẹo trái
  (theo đúng quyết định đã chốt của user). Viewport: orbit camera quanh
  bàn theo yaw (dùng chung cơ chế goal/damp với `handleHandZoom`).
- **Xung đột 3 cử chỉ 2 tay — điều kiện phân biệt (đã đọc code thật):**
  | Cử chỉ | Pose 2 tay | Tín hiệu chính | Đã có trong code |
  |---|---|---|---|
  | Spread zoom | cả 2 `'open'` | span đổi > 10% | `TwoHandZoomTracker` |
  | Twist xoay VẬT | cả 2 `'pinch'` | góc ψ đổi | tracker xoay GĐ5b |
  | Push/pull xoay KHUNG NHÌN | cả 2 `'open'` | cỡ tay đổi ngược chiều (dz_A ≈ −dz_B) | **chưa có** |
  Pose tách twist khỏi 2 cử chỉ còn lại; span-change tách zoom khỏi
  push/pull; nhưng tay di chuyển chéo sẽ đổi **cả span lẫn cỡ tay**
  cùng lúc → cần thứ tự ưu tiên (đề xuất: twist > push/pull > zoom,
  hoặc khóa cử chỉ đầu tiên đã confirm cho tới khi 1 tay rời — Điều
  hành chốt thứ tự, kỹ thuật chỉ nêu yêu cầu). Ngoài ra push/pull và
  zoom đều cần cổng 2 tay mở — quyết định (3) phải xong trước (4) thì
  (4) mới đo được.
- **Ước lượng:** 3–4 file (`handMath.ts` tracker mới, `HandCameraPanel.tsx`
  wiring, `LabViewport3D.tsx` orbit handler, có thể `App.tsx` nếu cần
  state), chunk +1–2 KB, **rủi ro trung bình-cao** — vì nó dựng trên
  tín hiệu Z từ cỡ tay, đúng kênh nhiễu nhất (lý do GĐ2 sinh ra
  DepthTrust + đóng băng Z). Bắt buộc test tay thật sau vòng này.
- **Đề xuất sửa:** giao sau quyết định (3); đặc tả vòng phải ghi thứ tự
  ưu tiên 3 cử chỉ và điều kiện "không chạy khi depth không tin cậy".

### 2.3 Ghi chú

#### KT-14-G-1 — V44: 2 chế độ lỗi vẫn chỉ `console.warn`, ngoài phạm vi PHM (đã ghi trong doc V44 §9)

- **Vị trí:** `src/three-runtime/HtmlEquipmentModuleRegistry.ts:1045`
  (quét thư mục libraries3DLab), `:1168` (JSON trong file `.html`),
  `:1399` (biên dịch script module 3D) — tôi grep lại, đúng là còn
  `console.warn`.
- **Hành vi hiện tại:** đường nạp ổ đĩa cục bộ / parse module vẫn im lặng
  với user (chỉ log console), khác đường fetch web nay đã có banner.
- **Đề xuất sửa:** không mở vòng riêng; vòng nào chạm registry thì cân
  nhắc đưa 3 điểm này vào cùng cơ chế `libraryLoadFailures` (hoặc ghi rõ
  trong doc là cố tình để ngoài).

#### KT-14-G-2 — V44: banner không có nút thử lại; prop panel lược bớt `url`/`reason`

- **Vị trí:** `src/components/student/ExperimentMetaStates.tsx:87–132`
  (không có nút thử lại — doc V44 §1 đã ghi là chủ ý, cần thêm API gọi
  lại `restoreFromLocalDiskLibrary()` + khóa chống spam);
  `src/components/student/StudentGuidedStepPanel.tsx:29` (prop type chỉ
  có `kind`/`assetId`/`status`, lược `url`/`reason` của
  `HtmlLibraryLoadFailure`).
- **Hành vi hiện tại:** đúng như thiết kế V44; lược trường không ảnh hưởng
  hiển thị (banner chỉ dùng kind/assetId/status).
- **Đề xuất sửa:** nút thử lại để vòng sau nếu cần; không sửa type prop
  (giữ panel pure, render thử được bằng tsx như comment ở banner).

#### KT-14-G-3 — KT-11-S-3 (cổng G6 nhạy wall-clock): vẫn mở, địa chỉ đã dời theo V44

- **Vị trí:** `src/three-runtime/HtmlEquipmentModuleRegistry.ts:1899`
  (cổng `measuredTriangleCount <= 25000 && buildTimeMs <= 45 &&
  updateTimeMs <= 8`) — Phiên 13 ghi `:1803`; nay là `:1899` do V44
  thêm ~96 dòng vào file registry (type + API + khối fetch viết lại).
  Đây là dời do thêm dòng trong cùng file, **không phải** địa chỉ chuẩn
  (không có trong bảng doc V37 §1) nên không kích hoạt trigger.
- **Hành vi hiện tại:** không thay đổi — vẫn đo 1 lần `performance.now()`,
  không warm-up/trung bình/retry; dư hiện tại ~9× nên chưa từng flake.
- **Đề xuất sửa:** như Phiên 12/13 — gộp vào vòng chạm registry/script
  equipment (warm-up / trung bình 3 lần / nới ngưỡng). Không mở vòng riêng.

#### KT-14-G-4 — KT-04+KT-05: vẫn mở, 5 điểm chưa đóng, chưa đo được bằng trình duyệt thật

- **Vị trí:** kế thừa Phiên 13 (KT-13-G-3): 17 dòng `outline-none`,
  4 điểm không có `focus:` + nhánh sáng
  `src/components/student/StudentGuidedStepPanel.tsx:236`; quy tắc toàn
  cục `src/index.css:36–39` đã phủ focus-visible.
- **Hành vi hiện tại:** không thay đổi sau V44 (V44 không chạm các file
  này). 5 điểm vẫn CHƯA đóng tới khi kiểm computed-style bằng trình
  duyệt thật ở cả 2 theme — phiên này không đo được (subagent không có
  trình duyệt thật).
- **Đề xuất sửa:** giữ nguyên phạm vi vòng gộp đã chốt ở Phiên 13 §2
  (chỉ chuẩn hóa 4 điểm + nhánh sáng `:236`, không làm focus-visible
  cho 17 điểm).

#### KT-14-G-5 — KT-11-S-2 (consent wiring): vẫn mở, mức lo thấp như Phiên 13

- **Vị trí:** `src/App.tsx:6751` (hardcode `{ parentConfirmed: true }`),
  `src/components/modals/PrivacyPolicyModal.tsx:26/:123`.
- **Hành vi hiện tại:** không thay đổi sau V44; vẫn an toàn theo cấu trúc
  nhờ gating trong modal (Phiên 13 KT-13-G-1).
- **Đề xuất sửa:** gộp vào vòng chạm dây nối đồng ý (đổi `onConsent`
  thành `(agreed, parentConfirmed)` hoặc 1 object). Không mở vòng riêng.

#### KT-14-G-6 — S-17 / rubric: kỹ thuật không phán xét thêm; Q1–Q5 của V42 chờ Điều hành + Chuyên môn

- Xem §7.3 và §9. Kỹ thuật chỉ giữ mặc định của thiết kế V42 cho Q1–Q5;
  Q1 (cực tính ampe kế) và Q3 (nối tắt qua K fail cứng hay cảnh báo) ảnh
  hưởng rubric C-20 nên cần Điều hành + Chuyên môn phán cuối, không phải
  kỹ thuật tự quyết.

## 3. V44 rà lại (chi tiết — xem thêm KT-14-S-4)

- **Đường thành công không đổi:** fetch ok → parse + `registerModule(…,
  { skipDiskSave: true })`, `restoredCount` như cũ; `restoredCount > 0 →
  emitChange()` giữ nguyên (đọc khối `:751–842`).
- **Verdict STR:** cùng đường nạp, cùng cảnh báo bao phủ — vòng lặp fetch
  là chung (`lib.assetId`, không nhánh riêng cho STR); runtime S1 trong
  script V44 chứng minh STR fetch 404 → đúng 1 lỗi kind `'module'` đúng
  assetId (theo doc V44 §1/§9; tôi không chạy lại runtime S1 độc lập
  trong phiên này — số này là số parent/doc, không phải số tôi chạy).
- **Harness gộp KT-13-S-1/S-4/S-2:** script V43 nay đọc đúng
  `src/domain/types.ts` (kiểm trong output chạy lại §3 của tôi: check
  KT-13-S-1 PASS); parse sub-run `matchAll` (check KT-13-S-4 PASS trong
  cùng lần chạy). Không có phát hiện mới ở harness.
- **Số đếm doc V44:** bảng §6 cộng 791 dòng (tôi không cộng lại độc lập
  từng hàng trong phiên này — ghi nhận theo doc; 2 con số đã tự kiểm:
  doc V44 đúng 95 dòng `wc -l`, script V44 đúng 486 dòng `wc -l`).

## 4. V45 — đánh giá khả thi (chi tiết — xem thêm KT-14-S-5)

- **Phạm vi code:** 1 file chính
  (`src/hand-tracking/handSession.ts` nhánh `'rotate'` + 1 trường state
  mới) + 1 test (script mới hoặc mở rộng script V41) + doc vòng mới.
  Không chạm logic xoay, guard, solver, rubric.
- **Test khóa cần có (theo đặc tả Phiên 13 §2.2):** chụm khi đang cầm
  vật con → đúng 1 notify, không spam qua nhiều khung; thả rồi chụm lại
  → notify lại; đổi vật đang cầm → notify lại với instanceId mới; các
  trường hợp chặn khác (không có đích gần) không bị nhầm lý do A3.
- **Race cần lưu ý:** sự kiện `'rotate'` tới mỗi khung trong lúc chụm;
  notify chỉ được phát từ reducer (nơi giữ state) chứ không phải từ App
  (App không có state phiên chụm); `rotate-end` phải reset trường mới
  (caveat 1). Không có race khác: `held` không đổi trong một lần chụm,
  `decideRotateTarget` là hàm thuần.
- **KT-12-S-1 gộp cùng vòng:** tập `dockToBench` đã xác minh đúng chỉ 4
  rider (KT-14-S-5 caveat 2); người triển khai grep lại 2 nhánh trước
  khi sửa.

## 5. Phản hồi tay thật — bảng nguyên nhân kỹ thuật (tóm tắt §2.2)

| # | Phản hồi user (2026-11-28 ~05:26, bản build V43) | Nguyên nhân kỹ thuật khả dĩ nhất | Mức tin cậy |
|---|---|---|---|
| (1) | Tay ảo không di chuyển được khắp bàn | Trục Z từ cỡ tay (log nén + `DepthTrust` đóng băng) + kệ Z = −0,45 m ngoài tầm kẹp ±0,435 m + vật trên kệ bị loại khỏi đích cầm + khu điều khiển không có tọa độ bench. Trục X đã full-frame, loại trừ. | Đã rõ từ code (Z/kệ); cần tay thật xác nhận thủ phạm chính trong các ứng viên Z |
| (2) | Tay đưa vào thì tay ảo phải đưa vào theo và mượt hơn nữa | Commit vị trí vật 100 ms/lần (10 Hz) trong khi tay ảo theo khung hình; One Euro `beta = 0` trễ pha khi tay nhanh; kẹp tốc độ 1,0/0,6 m/s; pinch giữ 150 ms mới vào. | Nghi ngờ từ code, cần đo D-1 |
| (3) | Cầm nắm + di chuyển vật gặp khó | 3 cửa chồng nhau: tư thế `pinch` (tỉ lệ < 0,30 VÀ 3 ngón duỗi) + giữ 150 ms + bán kính cầm 0,20 m; nguội 150 ms sau buông; mất dấu > 400 ms thì neo lại. | Nghi ngờ từ code, cần đo D-23–D-28 (ứng viên số 1: `bestD` 0,2 m) |
| (4) | Không phóng to không gian bằng 2 tay | Cổng hiệu năng 40 ms/5 s chưa mở → `numHands` vẫn = 1 → không có tay 2, chết im lặng không báo. Sau đó mới tới span > 10% + giữ hướng ≥ 200 ms + cả 2 tay `'open'` + không đang cầm. | Nghi ngờ mạnh nhất từ code là cổng 40 ms; cần đo trung vị inference trên máy user |
| (5) | Không xoay không gian mô phỏng khi xoay tay | Chưa từng có code xoay khung nhìn; twist hiện tại chỉ xoay VẬT, `HAND_ROTATE_SIGN = -1` là ước lượng chưa xác minh tay thật. | Đã rõ từ code |
| (6) | Chưa đạt thao tác như Iron Man | Hệ quả gộp của (1)–(5), không phải một lỗi đơn. | Tổng hợp |

Ghi chú chung cho §5: các mục đo D-23–D-28 / D-33 / D-45 / D-46 đều
đang **"chưa đo"** (ma trận 46/46 "chưa đo", đã kiểm lại
`docs/implementation/MA_TRAN_WF_TAY.md:58`); không có số đo tay thật
nào trong báo cáo này ngoài phản hồi định tính của user ngày 2026-11-28.

## 6. 4 quyết định thiết kế đã chốt của user (2026-11-28 ~05:31) — khả thi + ước lượng

Hội đồng XẾP VÒNG triển khai, KHÔNG quyết lại cử chỉ. Tóm tắt: (1)
full-frame — xem KT-14-S-12; (2) cam ngay khi chụm — xem KT-14-S-13;
(3) sửa zoom — xem KT-14-S-14; (4) push/pull xoay khung nhìn — xem
KT-14-S-15. Thứ tự triển khai đề xuất từ góc kỹ thuật: (2) → (3) → (4)
→ (1) (vòng nhỏ trước; (3) mở đường 2 tay cho (4); (1) chạm reconcile
kệ nên làm sau cùng trong nhóm tay). Điều hành quyết thứ tự cuối cùng.

## 7. V42 (WF-05 bước 2) — sẵn sàng triển khai với đính chính địa chỉ App.tsx

### 7.1 Bảng đối chiếu địa chỉ App.tsx trong thiết kế V42 (thiết kế viết lúc App.tsx đang +10 dòng)

| Địa chỉ trong thiết kế | Thực tế hiện tại (đã grep/đọc lại) | Kết luận |
|---|---|---|
| PSU `isPoweredOn: false` init — `App.tsx:1274` | `:1264` (`isPoweredOn: false, // Mặc định tắt nguồn khi mới đưa thiết bị ra bàn (ICR-03)`) | **Lệch −10** |
| K `isClosed: false` init — `App.tsx:1293` | `:1283` (`if (asset.assetId === 'OL3D-EQP-SWT-0001') assetInitState.isClosed = false;`) | **Lệch −10** |
| Reconcile gọi solver — `App.tsx:1600` | `:1590–1592` (`const wiredState = solveWiredCircuit(rawInstances, circuitWiresRef.current, …`) | **Lệch −10** |
| Ghi `multimeterValue` — `App.tsx:2343–2385` | `:2333–2375` (`let val = …` ở `:2333`, ghi `multimeterValue: val` ở `:2375`) | **Lệch −10** |
| Đường đọc Ω — `App.tsx:2338–2372` | Lệch −10 tương ứng (nhánh `mode === 'OHM'` nằm trong khối `:2333–2375` đã xác minh) — người triển khai grep lại biên chính xác trước khi sửa | **Lệch −10** |
| Handler `toggle-switch` — `App.tsx:5409` | `:5399` (`if (action === 'toggle-switch' && inst && asset) {`) | **Lệch −10** |

Quy luật: **mọi địa chỉ `App.tsx` trong thiết kế V42 đều lệch đúng −10
dòng** (khớp đúng bản thử đầu của V44 đã +10 dòng rồi hoàn về net +1 ở
`:6956`, sau mọi địa chỉ chuẩn). Người triển khai chỉ cần trừ 10 cho
mọi địa chỉ `App.tsx` trong thiết kế là dùng được — không cần viết lại
thiết kế.

### 7.2 Các địa chỉ ngoài App.tsx — còn đúng

Đã grep/đọc lại toàn bộ trong phiên này, **đều còn đúng**:
`AssemblySystem.ts` — terminal `:802`, map archetype `:835`, R_A `:847`,
`WiredCircuitState` bắt đầu `:920`, `solveWiredCircuit` `:968`,
`connectedVia` `:1134`, `meterEdges` `:1181`, `socketEdges` `:1195`,
`existsBackbonePath` `:1203–1236`, cổng `:1204`, `steps` `:1209–1213`,
`missingBackboneSegment` `:1240`, `isShortCircuit` bắt đầu `:1262`,
`isCircuitClosed` `:1384`, `connEdges` `:1404`, `classifyEdgeTopology`
`:1451`, `meterReadings` `:1512`, `branchReadings` `:1585`,
`stampWiredCircuitReadings` `:1764`, ghi PSU `:1803`;
`ExperimentWorkflows.ts` — công thức `:508/:532/:552/:569`, guard
`:517–522/:539–542/:557–559/:576–582`, comment `:573–575` (vẫn ghi
"U/I để bước 2 (V40)" — V42 sửa trong cùng vòng), `lamp` `:577` tìm rồi
không dùng; WF-12 bắt đầu `:1199`, s1 `:1229`, s2 `:1262`, s3 `:1300`;
`ProceduralLabModels.ts` — builder công tắc bắt đầu `:5885`, mũ cầu
y = 0,024 ở `:5905–5911`, cọc đồng **không** có `userData.terminalId`
(xác minh lại: cọc chỉ `bodyGroup.add(post/cap)` trần);
`LabViewport3D.tsx` — chọn nấc PSU `:9349`, quick-action K chứa
`'toggle-switch'` ở `:16202` (trong range thiết kế `:16193–16212`),
`collectInstanceTerminals` `:2293`, `getTerminalLabelFromGroup` `:2321`;
i18n `guard.wf05` vi bắt đầu `:383`, en bắt đầu `:377`.

### 7.3 Q1–Q5 (§13 thiết kế) — kỹ thuật giữ mặc định của thiết kế

- **Q1 (cực tính ampe kế):** giữ mặc định — KHÔNG chấm chiều cực (solver
  tính dòng bằng |ΔV| nên số đo không đổi; chấm cực cần solver xuất dấu
  ΔV — chưa có). Nếu chương trình yêu cầu thì cần thêm trường solver, để
  Chuyên môn quyết.
- **Q2 (nấc PSU):** giữ mặc định — chấp nhận mọi nấc 3/6/9/12 V, tính kỳ
  vọng từ U thật. Khóa nấc cố định (nếu giáo án quy định) chờ xác nhận
  giáo viên (INT-11).
- **Q3 (nối tắt qua K):** giữ mặc định — fail cứng s4f. Đổi thành cảnh
  báo không chặn điểm sẽ ảnh hưởng rubric C-20 → Điều hành + Chuyên môn
  phán cuối.
- **Q4 (thứ tự đoạn thiếu):** giữ mặc định — theo đúng thứ tự instruction
  (PSU → K → AMP → SOC). Đổi theo giáo án khác chờ xác nhận giáo viên
  (INT-11).
- **Q5 (thang Ω):** giữ mặc định — thang Ω không chấm ở WF-05 bước 2;
  đồng hồ để thang Ω thì fail s2c/s3c với hint chọn lại thang A/V.
- **Kết luận V42:** **SẴN SÀNG triển khai** ngay sau V45 (theo backlog
  Phiên 13 §7), với điều kiện người triển khai dùng bảng địa chỉ đã hiệu
  chỉnh ở §7.1 và trả lời Q1–Q5 theo mặc định trên (trừ Q1/Q3 chờ phán
  cuối ở §7.3). Nội dung thiết kế (predicate vòng đèn riêng, K là nối
  0 Ω có điều kiện, terminal 2 tầng, guard b.4 cây 10 nhánh, kế hoạch
  test 29 assert) là đúng với code đã đọc — không cần thiết kế lại.

## 8. Các mục kỹ thuật còn mở (rà lại sau V44)

| Mục | Trạng thái sau rà Phiên 14 |
|---|---|
| S-17 (rubric C-20) | Vẫn MỞ (KT-14-S-1). Chờ user xác nhận phương án sửa. |
| UD-N-1 (chưa lên web) | Vẫn MỞ (KT-14-S-2). Chờ user quyết merge/deploy. |
| Chặn xoay im lặng (CM-12-S-2/UD-12-S-1) | Sắp đóng — giao V45 (KT-14-S-5). D-46 đo sau V45. |
| KT-12-S-1 (rider bàn quang mồ côi) | Sắp đóng — gộp vào V45 (KT-14-S-5 caveat 2). |
| KT-11-S-2 (consent wiring) | Vẫn mở, mức lo thấp (KT-14-G-5). Gộp vào vòng chạm dây nối đồng ý. |
| KT-11-S-3 (cổng G6 wall-clock) | Vẫn mở (KT-14-G-3); cổng nay ở registry `:1899` (dời do V44 thêm dòng, không phải địa chỉ chuẩn). |
| KT-04+KT-05 (outline-none) | Vẫn mở, 5 điểm chưa đóng (KT-14-G-4). Cần trình duyệt thật để kiểm computed-style. |
| Chunk 95,7% trần | Cảnh báo thường trực (KT-14-S-3): dư 45.101 B tới trần, 26.525 B tới ngưỡng báo động. |
| V42 (WF-05 bước 2) | Đủ điều kiện — SẴN SÀNG sau V45, với đính chính địa chỉ App −10 (§7). |
| Solver chưa tới UI (CM-13-S-3/UD-13-S-2) | Vẫn mở — vòng nối solver vào hiển thị/chấm WF-15, sau rubric C-20 (theo Phiên 13 §2.5). Kỹ thuật ghi nhận, không phán xét thêm. |

## 9. Bất đồng / giới hạn của báo cáo này

- **Không có bất đồng thực chất với Phiên 13** về hướng đi (V44 lên
  trước V42 theo fallback đã kích hoạt; V45 ngay sau V44; V42 quay lại
  sau V45).
- **2 điểm tôi hiệu chỉnh / bổ sung so với Phiên 13 và doc V44** (đều có
  bằng chứng grep/đọc ở trên, không phải ý kiến):
  1. Mọi địa chỉ `App.tsx` trong thiết kế V42 đều lệch **−10 dòng**
     (thiết kế viết lúc `App.tsx` đang +10 dòng ở bản thử đầu của V44)
     — Phiên 13 và doc V44 §9 đã cảnh báo phải grep lại, phiên này đã
     grep lại và lập bảng hiệu chỉnh (§7.1). Đây là đính chính bắt buộc
     trước khi triển khai V42, không phải lỗi thiết kế.
  2. Cổng G6 (KT-11-S-3) nay ở registry `:1899`, không còn `:1803` như
     Phiên 13 ghi — do V44 thêm ~96 dòng vào file registry; không phải
     địa chỉ chuẩn nên không kích hoạt trigger.
- **Giới hạn:** tôi không chạy lại đầy đủ script V44 (280 s chưa xong
  do sub-run lồng nhau — xem §0), không chạy battery/build đầy đủ trong
  phiên này; số 66/0, 79/79, build 0, i18n 260/0/1 là số parent kiểm
  chứng độc lập. Tôi không đo gì bằng tay thật / máy thật / trình duyệt
  thật; mọi nguyên nhân tay thật ở §5 đều ghi rõ mức tin cậy
  ("đã rõ từ code" / "nghi ngờ từ code, cần tay thật xác nhận").
- **Không phán xét nội dung khoa học hay sư phạm** thay cho AI Chuyên
  môn; không đề xuất tính năng mới khi còn lỗi cũ chưa sửa — ngoại trừ 4
  quyết định ở §6, đó là quyết định **đã chốt của user** (hội đồng chỉ
  xếp vòng triển khai, không quyết lại cử chỉ), đúng như nhiệm vụ giao.
- **Không kết luận thay Điều hành.** Báo cáo này chỉ là đầu vào kỹ thuật
  cho biên bản Phiên 14.
