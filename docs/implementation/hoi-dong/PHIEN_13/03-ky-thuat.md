# PHIÊN 13 — BÁO CÁO AI KỸ THUẬT

**Ngày:** 2026-11-28 · **Vai:** Kỹ thuật (code, kiến trúc, hiệu năng, test)
**Phạm vi làm việc:** chỉ đọc + chạy kiểm định trong bản sao chạy thử
`~/workspace/openlab-3d-v250-run`. Không sửa code, không sửa script, không
git/push/merge, không chạm `openlab3d-scorm-2.5.0.zip`,
`WF0708_NEW_BLOCK.ts.txt`, `public/hand-tracking/`.

**Tài liệu đã đọc độc lập (toàn bộ):** điều lệ
`docs/implementation/HOI_DONG_AI_OPENLAB.md`; biên bản Phiên 12
`docs/implementation/hoi-dong/PHIEN_12/05-dieu-hanh-quyet-dinh.md`; doc V43
`docs/implementation/INTL_VONG43_SOLVER.md`.

## 0. Trạng thái hệ thống lúc đánh giá + kết quả chạy thật

- V43 (solver) đã CHỐT kiểm chứng (parent kiểm chứng độc lập): script V43
  85/0, tsc 0, build 0, chunk chính 1.002.290 B (95,6% trần 1.048.576 B,
  ngưỡng báo động 1.030.000 B), battery 78/78 script exit 0, i18n 260/0/1,
  trigger KHÔNG kích hoạt.
- **Tôi chạy lại trong phiên này:**
  - `npx tsc --noEmit` → **exit 0** (~7 s).
  - Kiểm tra solver trực tiếp bằng script tạm `/tmp/v43-kt13-check.ts`
    (đã xóa sau khi chạy), 15 trường hợp, **15/15 PASS** — xem §2.1.
  - `npx tsx scripts/verify-vong43-solver.ts` (đầy đủ): đã khởi chạy, sau
    **~8 phút vẫn chưa ra output** (script chạy lồng 5 sub-run, mỗi sub-run
    lại chạy lồng sub-run của nó) nên tôi đã dừng lệnh. **Tôi KHÔNG có số
    chạy lại đầy đủ của script V43 trong phiên này**; số 85/0 dùng ở đây là
    số parent chạy độc lập (ghi trong doc V43 §7 + biên bản giao việc).
    Battery toàn bộ và build cũng không chạy lại trong phiên này (lý do thời
    gian); số battery/build/i18n dưới đây là số của parent, không phải số
    tôi chạy.
  - `ls -l dist/assets/index-*.js` → **1.002.290 B**, khớp số chunk doc V43
    (còn 46.286 B tới trần, 27.710 B tới ngưỡng báo động).
  - Mọi số dòng trong báo cáo này đều grep lại từ code/doc thật trong phiên
    này; chỗ nào chỉ là suy luận thì ghi rõ là suy luận.

## 1. Kết luận chung

- **Code V43 sạch:** switch phân loại bao phủ hết union, tính pH không đổi,
  guard WF-15 không bị chạm theo nghĩa phụ thuộc (không nơi nào ngoài solver
  đọc `phClassificationVi`), reasonVi đúng, 15/15 kiểm tra solver trực tiếp
  pass. Không có phát hiện **nghiêm trọng** nào ở code V43.
- **Harness V43 có 1 lỗ hổng thật (KT-13-S-1):** 1 check khóa trong script
  V43 pass rỗng vì đọc sai file. Kết luận mà check đó khóa thì đúng (tôi đã
  grep lại ở đúng file), nhưng khóa thì không khóa được — nếu ai đó sửa sai
  về sau, script vẫn xanh. Đây là phát hiện quan trọng nhất phiên này.
- **Doc V43 có 3 lệch số đếm nội bộ (KT-13-S-2, KT-13-S-3):** tổng 85 thì
  đúng, nhưng chia theo mục sai, bảng đếm cộng sai, số dòng file lệch.
  Không ảnh hưởng hành vi code, nhưng đây là bản ghi kiểm chứng — sai số
  đếm làm người đọc sau đếm lại sẽ thấy lệch.
- **V42 (WF-05 bước 2) vẫn CHƯA đủ điều kiện kỹ thuật:** không có file
  thiết kế (`find` = 0), 3 câu backbone + 2 câu guard/công thức vẫn mở, các
  địa chỉ đã nêu trong Phiên 12 vẫn đúng y nguyên sau V43.
- **Tổng phát hiện: 0 nghiêm trọng · 6 nên sửa · 5 ghi chú.**

## 2. Phát hiện

### 2.1 Nên sửa

#### KT-13-S-1 — Check khóa union TUB trong script V43 đọc sai file → pass rỗng

- **Vị trí:** `scripts/verify-vong43-solver.ts:189–191` (đọc
  `src/scientific-solvers/types.ts`, dòng 404); doc V43 §1/§2 và header
  script `:11` cũng chỉ ghi mơ hồ `"types.ts:405"`.
- **Hành vi hiện tại:** file `src/scientific-solvers/types.ts` chỉ có
  **66 dòng** (`wc -l` = 66). `types.split('\n')[404] ?? ''` luôn là `''`,
  nên `check(!tub.includes('vinegar'), ...)` luôn pass dù file đó có nội
  dung gì. Check này không khóa được gì cả.
- **Hành vi đúng:** union TUB thật nằm ở **`src/domain/types.ts:405`**:
  `sampleKind?: 'hcl' | 'water' | 'naoh' | 'ch3cooh'; // TUB-0001: loại mẫu
  đã chọn` — tôi grep trực tiếp và xác nhận **không có `'vinegar'`** trong
  đó, nên kết luận của V43 ("không thêm vinegar vào union TUB") là **đúng**,
  chỉ có check khóa là rỗng.
- **Đề xuất sửa (vòng chạm script V43 gần nhất, không mở vòng riêng):**
  sửa script V43 đọc `src/domain/types.ts`, assert đúng dòng 405 và đúng
  chuỗi union; sửa doc V43 §1 ghi rõ đường dẫn đầy đủ `src/domain/types.ts:405`
  (hiện có 2 file tên `types.ts`, dễ nhầm lần sau); cân nhắc thêm 1 check
  khẳng định union solver `:37` và union TUB là 2 union khác nhau.

#### KT-13-S-2 — Doc V43 §7.1 đếm sai số check theo mục; GOAL.md còn ghi 84 thay vì 85

- **Vị trí:** `docs/implementation/INTL_VONG43_SOLVER.md:118`;
  `~/workspace/goals/openlab-3d-v2-5-0-release-and-vercel-deployment/GOAL.md:16`.
- **Hành vi hiện tại (đếm lại bằng grep theo khoảng dòng trong script):**
  §1 (dòng 51–193) = **28** check; §2 (194–276) = **34** check; §3
  (277–315) = 13 dòng `check(` trong đó 2 dòng nằm trong 2 nhánh try/catch
  của vòng lặp sub-run → runtime **16** (11 check tĩnh + 5 sub-run); §4 =
  **7**. Tổng runtime 28+34+16+7 = **85**, khớp tổng số parent chạy.
  Nhưng doc §7.1 ghi "**§2 doc 33/33; §3 harness 17/17**" — sai cả hai
  (thực tế 34 và 16). Mô tả §1 "7 test khóa + 3 assert hồi quy + vinegar +
  lemon + giới hạn fallback + 12 kiểm tĩnh" cộng lại chỉ 25, không phải 28
  (vì test (1) một mình có 4 check).
- **Hành vi đúng:** §7.1 phải ghi §2 34/34, §3 16/16, và §1 ghi rõ test (1)
  = 4 check.
- **Kèm theo:** GOAL.md:16 vẫn ghi "script verify V43 **84 PASSED** / 0
  FAILED / 0 SKIPPED" trong khi lần chạy cuối (lần 3, sau bổ sung E1) là
  **85/0** (doc V43 §7:111 ghi đúng 85). Không script nào khóa con số 85
  này trong GOAL.md (script V43 §2 chỉ khóa `'78/78'`, `'Vòng 1–41 + V43'`),
  nên số cũ lọt qua.
- **Đề xuất sửa:** đính chính doc V43 §7.1 (§2 34, §3 16; §1 ghi rõ test
  (1) = 4 check) + GOAL.md:16 84 → 85; thêm 1 check khóa số 85 vào script
  V43 §2 (khóa GOAL.md ghi đúng số lần chạy cuối) để lần sau không lệch lại.

#### KT-13-S-3 — Doc V43 §6 bảng đếm cộng sai; số dòng file lệch với thực tế

- **Vị trí:** `docs/implementation/INTL_VONG43_SOLVER.md` §6.
- **Hành vi hiện tại:**
  - Cộng lại các hàng trong chính bảng: 41 + 10 + 328 + 70 + 3 + 10 + 32 +
    5 + 4 (E3: "1 header + 3 script") + 2 + 5 + 131 = **641**, không phải
    **639** như dòng tổng ghi.
  - Script V43 thực tế **330 dòng** (`wc -l
    scripts/verify-vong43-solver.ts` = 330), doc ghi 328 (§2 và §6).
  - Doc V43 thực tế **132 dòng** (`wc -l` = 132), bảng §6 hàng F ghi 131.
- **Hành vi đúng:** tổng bảng = 641 (nếu giữ nguyên từng hàng), hoặc sửa
  lại từng hàng + tổng cho khớp; số dòng file ghi theo `wc -l` (330 / 132).
  Không có quy ước đếm nào được ghi trong doc giải thích được cả 3 lệch
  cùng lúc, nên đây là lệch số, không phải khác quy ước.
- **Đề xuất sửa:** đính chính 3 số trong doc V43 (tổng 639 → 641, script
  328 → 330, doc vòng 131 → 132) — hoặc ghi rõ quy ước đếm nếu có cách đếm
  khác cho ra 639/328/131. Mức nên sửa (thấp): bảng đếm là bằng chứng kiểm
  chứng của vòng, sai số làm mất khả năng đối chiếu.

#### KT-13-S-4 — Script V43 §3 parse sub-run bằng match ĐẦU TIÊN, lệch quy ước harness

- **Vị trí:** `scripts/verify-vong43-solver.ts:310` và `:314` (`out.match(...)`
  không cờ `/g`); đối chiếu `scripts/verify-vong40-n2.ts:352–357`,
  `verify-vong41-a3.ts:232`, `verify-vong39-wf04-chu.ts:225` (đều dùng
  `matchAll` + lấy **match cuối**, kèm neo cũ `"N PASS, N FAIL"` cho V15).
- **Hành vi hiện tại:** hiện tại **vô hại trong thực tế** — mỗi sub-script
  chỉ in đúng 1 dòng tổng kết (grep `console.log` chứa `PASSED`: V38:195,
  V39:249, V40:382, V41:246, i18n:996 — mỗi file đúng 1 dòng), nên
  first-match = last-match cho cả 5 sub-run. Nhưng giòn: sub-script nào in
  thêm 1 dòng tổng kết (ví dụ i18n in thêm, hoặc 1 script con in tổng kết
  riêng) sẽ parse nhầm; nhánh `catch` cũng dùng first-match trên
  stdout+stderr gộp.
- **Hành vi đúng:** parse theo quy ước đã chốt từ Phiên 08 §1.3.4 /
  KT-09-G-3: `matchAll` + lấy match cuối, kèm neo cũ cho V15.
- **Đề xuất sửa:** đổi 2 chỗ parse trong script V43 §3 sang mẫu của V40
  `:352–357`. Kèm 1 quan sát cùng họ: check script V40 §6 `:288`
  (`!v37.includes('(V40)')`) pass đúng (grep `"(V40)"` trong doc V37 = 0),
  nhưng tên check nói quá — doc V37 `:180` vẫn chứa chuỗi `V40 WF-05 bước
  2` (không ngoặc đơn, đúng ý đồ ảnh chụp) mà check này không khóa nội dung
  đó; lần sau đổi tên check cho đúng thứ nó khóa.

#### KT-13-S-5 — Chặn xoay im lặng: đã xác minh đúng, và đã rõ cơ chế chống spam khả thi

- **Vị trí:** `src/hand-tracking/handSession.ts:801`
  (`if (!target) return { state, effects: [] };`); nhánh `'rotate'` `:771`;
  `decideRotateTarget` ở `src/hand-tracking/handMath.ts:1510`, điều kiện A3
  `:1520`.
- **Hành vi hiện tại (đã đọc code thật):** đang cầm vật con mà chụm 2 tay
  thì `decideRotateTarget` trả null (điều kiện `:1520`
  `if (held.attachedToInstanceId) return null;`) → early-return không toast,
  không đổi panel, không hint. Đúng như CM-12-S-2/UD-12-S-1 mô tả.
- **Hai điểm kỹ thuật mới mà đặc tả Phiên 12 chưa nói rõ:**
  1. **Nguy cơ spam là có thật, và có cách chặn cụ thể.** Nhánh
     `'rotate'` chỉ gọi `decideRotateTarget` khi `!rot` (`:779–783`); nếu
     target null thì `state.rotate` vẫn là null, nên sự kiện `'rotate'`
     khung sau (mỗi khung có `deltaYawRad !== 0`) lại vào đúng nhánh này.
     Notify đặt ngay ở `:801` sẽ bắn **mỗi khung** trong suốt lúc chụm.
     `HandSessionState` (`:134–141`) hiện chỉ có `grab / rotate / drops /
     lastReleased` — **không có trường nào** để nhớ "đã báo chặn xoay".
     Cơ chế khả thi: thêm 1 trường state, ví dụ
     `lastRotateBlockedNotify: { instanceId: string; atMs: number } | null`,
     chỉ notify khi `instanceId` đổi hoặc sau `rotate-end` / lần chụm mới;
     hoặc notify ở tầng App khi nhận diện chuyển đổi pinch → rotate lần
     đầu. Không dùng debounce theo thời gian thuần túy (sẽ làm mất thông
     báo nếu học sinh chụm lại ngay sau khi thả).
  2. **Không phân biệt được lý do chặn nếu chỉ thêm notify tại `:801`.**
     `decideRotateTarget` trả null cho nhiều lý do: không có đích gần,
     vật cầm ở xa tay, vật con đang gắn, vật trên kệ. Muốn toast trung thực
     ("vật này đang gắn trong bình, không xoay được") thì phải phân biệt
     lý do — cách rẻ nhất: kiểm tra `held.attachedToInstanceId` **trước**
     khi gọi `decideRotateTarget` (held đã có sẵn ở `:790–799`), hoặc cho
     hàm trả về lý do thay vì chỉ null. Không cần thêm loại effect:
     union `HandSessionEffect` đã có `{ kind: 'notify'; message; level }`
     (`:277`), App đã xử lý notify.
- **Đề xuất sửa:** gộp vào vòng gần nhất chạm nhánh `'rotate'` như Phiên 12
  đã quyết (không mở vòng riêng); đặc tả vòng đó ghi cả 2 điểm trên. D-46
  vẫn đo sau khi fix xong.

#### KT-13-S-6 — KT-12-S-1 (rider bàn quang mồ côi): xác minh đúng, bổ sung 1 chi tiết

- **Vị trí:** `src/App.tsx:5048–5053` (nhánh existing), `:5087–5092`
  (nhánh tạo mới), repair pass `:5098–5115`.
- **Hành vi hiện tại (đã đọc code thật):** cả 2 chỗ tạo đều gán
  `attachmentSlot: spec.dockToBench ? 'optical-bench-rail' : 'bench'` kèm
  `attachedToInstanceId: spec.dockToBench ? benchInstanceId || null : null`
  — slot `'optical-bench-rail'` + attached null tới được khi
  `benchInstanceId` còn rỗng (rider được tạo trước OBN trong danh sách
  spec). Repair pass `:5098–5115` chỉ sửa `attachedToInstanceId` cho đúng
  4 assetId rider (OLP/FOB/OPT/SCR) khi slot là `'optical-bench-rail'`,
  **không sửa `attachmentSlot`** — đúng như Phiên 12 mô tả.
- **Chi tiết bổ sung:** repair pass chỉ bao phủ 4 assetId kể trên. Nếu có
  asset `dockToBench` nào ngoài 4 rider này, nó không được repair pass chạm
  tới — vòng sửa cần liệt kê đầy đủ tập `dockToBench` thay vì giả định chỉ
  có 4 rider.
- **Đề xuất sửa:** phương án (a) như Phiên 12 (nhánh holding thêm điều kiện
  slot, nhánh chưa cầm thêm `c.attachmentSlot !== 'bench'` + 1 test mới
  trong script V41); kèm rà soát tập `dockToBench` đầy đủ. Gộp chung vòng
  với KT-13-S-5 (cùng chạm nhánh xoay); nếu tới V44 vẫn không vòng nào chạm
  thì làm vòng nhỏ sau V44.

### 2.2 Ghi chú

#### KT-13-G-1 — KT-11-S-2 (consent wiring): hạ mức lo — hiện an toàn theo cấu trúc, lỗi chỉ là dây nối ẩn

- **Vị trí:** `src/App.tsx:6751`
  (`recordCameraConsent(window.sessionStorage, { parentConfirmed: true })`);
  `src/components/modals/PrivacyPolicyModal.tsx:26` (kiểu
  `onConsent?: (agreed: boolean) => void`), `:123`
  (`onClick={() => parentConfirmed && onConsent?.(true)}`); call site duy
  nhất `src/App.tsx:6742`.
- **Hành vi hiện tại:** hardcode `true` ở App **hiện an toàn theo cấu trúc**,
  vì modal chỉ gọi `onConsent(true)` khi state nội bộ `parentConfirmed`
  đã true (nút Đồng ý bị khóa tới khi tick checkbox), và App là call site
  duy nhất. `recordCameraConsent` (`src/packaging/cameraConsent.ts:63–72`)
  phòng thủ đúng: `parentConfirmed` false → trả false, không ghi cờ.
- **Vấn đề còn lại (chỉ là dây nối ẩn, không phải lỗi hành vi):** kiểu
  `onConsent` không mang `parentConfirmed`; bảo đảm "chỉ ghi khi có xác
  nhận phụ huynh" đang dựa vào việc App truyền hằng `true` thay vì truyền
  đúng trạng thái modal. Thêm 1 call site khác hoặc đổi gating trong modal
  là bảo đảm vỡ im lặng.
- **Đề xuất sửa:** gộp vào vòng chạm dây nối đồng ý: đổi `onConsent` thành
  `(agreed: boolean, parentConfirmed: boolean)` (hoặc 1 object), App
  truyền đúng giá trị modal; cập nhật comment header modal `:9–10` cho khớp.

#### KT-13-G-2 — KT-11-S-3: cổng G6 vẫn đo wall-clock 1 lần, chưa từng flake nhưng là cổng duy nhất có thể đỏ vì nhiễu môi trường

- **Vị trí:** `src/three-runtime/HtmlEquipmentModuleRegistry.ts:1654–1662`
  (`buildTimeMs` = 1 lần `performance.now()` quanh `buildEquipmentGroup`),
  `:1701` (`updateTimeMs` đo 1 lần quanh `applyEquipmentState`), cổng
  `:1803` (`measuredTriangleCount <= 25000 && buildTimeMs <= 45 &&
  updateTimeMs <= 8`).
- **Hành vi hiện tại:** không warm-up, không trung bình, không retry. Dư
  hiện tại ~9× (LEV 5,14 ms / HYD 4,42 ms theo Phiên 12) nên chưa từng
  flake; nhưng trên máy tải nặng / lần chạy đầu (JIT) cổng này có thể đỏ mà
  không phải lỗi code — khác mọi cổng khác trong battery.
- **Đề xuất sửa:** như Phiên 12 (warm-up / trung bình 3 lần / nới ngưỡng)
  khi chạm registry/script equipment. Không mở vòng riêng.

#### KT-13-G-3 — KT-04+KT-05: đếm lại đúng 17, quy tắc toàn cục đã phủ; 5 điểm vẫn chưa đóng

- **Vị trí:** grep `outline-none` trong `src/` = **17 dòng** (danh sách
  khớp Phiên 12); quy tắc toàn cục `src/index.css:36–39`
  (`:focus-visible { outline: 3px solid #38bdf8; outline-offset: 2px; }`,
  nằm ngoài mọi `@layer` — `@layer base` bắt đầu sau đó — nên thắng
  `outline-none` khi focus bàn phím).
- **Hành vi hiện tại:** 4 điểm không có `focus:` —
  `LabVideoRecorderModal.tsx:552`, `NeuralDeviceNetworkModal.tsx:1979`,
  `LabViewport3D.tsx:13901`, `:15415`; `StudentGuidedStepPanel.tsx:236`
  nhánh sáng không có `focus:` (nhánh tối có `focus:border-[#41D9F5]`).
  Các điểm còn lại đều có `focus:outline-none` kèm `focus:border` hoặc
  `focus:ring-2`.
- **Đề xuất sửa:** như Phiên 12 — vòng gộp chỉ chuẩn hóa 4 điểm + nhánh
  sáng `:236`, **không** làm việc focus-visible cho 17 điểm. 5 điểm vẫn
  **CHƯA đóng** cho tới khi kiểm computed-style bằng trình duyệt thật ở cả
  2 theme — phiên này không đo được (subagent không có trình duyệt thật).

#### KT-13-G-4 — Chunk 95,6% trần: vòng sau thêm dependency phải ước lượng trước

- **Vị trí:** `dist/assets/index-*.js` = **1.002.290 B** (tôi `ls` lại trong
  phiên này, khớp doc V43); trần 1.048.576 B → còn **46.286 B**; ngưỡng báo
  động 1.030.000 B → còn **27.710 B**. V43 chỉ +164 B so với V41.
- **Hành vi đúng:** vòng tiếp theo nào thêm dependency/import nặng (đặc
  biệt V42 nếu thêm solver/asset, V44 PHM) phải ước lượng chunk trước khi
  giao, và kiểm tra chunk ngay sau build đầu tiên.
- **Lưu ý trung thực:** tôi không rebuild trong phiên này nên số chunk trên
  là đọc từ file `dist/` hiện có; build exit 0 là số của parent.

#### KT-13-G-5 — Trigger V43: đồng ý KHÔNG kích hoạt; 1 lưu ý về đường dẫn file

- **Địa chỉ chuẩn (bảng doc V37 §1, 12 địa chỉ) — grep lại trong phiên này,
  0 dời:** `case 'commit-slot':` `src/App.tsx:2709` ✓; reconcile `if`
  `:1733` (comment `:1732`) ✓; `stepHandDrop`
  `src/hand-tracking/handSession.ts:879` ✓;
  `findNearestHandTarget` `src/hand-tracking/handSession.ts:294–337`
  (dấu `}` đóng đúng `:337`) ✓. V43 không chạm `App.tsx` /
  `handSession.ts` / `handMath.ts`.
- **Địa chỉ chết mới: 1 nguyên nhân gốc, dưới ngưỡng ≥ 2 — KHÔNG kích
  hoạt.** Doc V41 `:146` + `:160` còn "solver :220–235" (khai báo `:217`);
  nay khối là `:223–259`, khai báo `:220`, switch `:228`. Đồng ý giữ nguyên
  như ảnh chụp kiểm chứng lúc V41 (cùng quy tắc với doc V37 `:180`).
- **Lưu ý đường dẫn:** `handMath.ts` / `handSession.ts` nay ở
  **`src/hand-tracking/`**, không phải `src/three-runtime/` — các biên bản
  cũ viết "handMath.ts:1520" không kèm thư mục vẫn đúng số dòng, nhưng
  người đọc sau dễ tìm sai thư mục (tôi đã mất 1 lượt grep vì đường dẫn
  này). Đề xuất: từ nay ghi đường dẫn đầy đủ khi trích địa chỉ tay.

## 3. V43 rà lại

### 3.1 Code — switch (sampleKind) (đọc code thật + chạy trực tiếp)

- **Bao phủ union:** union `sampleKind`
  (`ChemicalSolutionSolver.ts:37`) có 9 thành viên: water, hcl, naoh,
  ch3cooh, vinegar, lemon, soap, limewater, custom. Switch `:228–259` xử lý
  hết: hcl → `acid_strong`; ch3cooh/vinegar/lemon → `acid_weak`;
  naoh/limewater → `base_strong`; soap → `base_weak`; water/custom/default
  → fallback theo pH như trước V43. **Không có thành viên nào rơi vào
  default sai.** Chuỗi lạ (không thuộc union) cũng rơi vào default fallback
  — đã kiểm trực tiếp: `sampleKind: 'axit-la', phSetting: 5` →
  `acid_weak`, pH 5,00 (đúng ngữ nghĩa fallback, đã ghi trong doc).
- **reasonVi `:299`:** đã kiểm trực tiếp: CH₃COOH 0,1 M →
  `"Mẫu dung dịch: CH3COOH -> pH = 2.88 (acid_weak), giấy quỳ chuyển màu
  Đỏ."` — chứa `'acid_weak'`, **không** chứa `'acid_strong'`. Màu quỳ vẫn
  theo pH thật (đỏ) — đúng.
- **Không đổi cách tính pH:** nhánh tính `[H+]` `:178–213` giữ nguyên, chỉ
  thêm comment CM-12-S-1 `:193–195` (giấm pha loãng 0,1 M). Kẹp NaOH
  `Math.max(1e-5, ...)` `:185` đã kiểm trực tiếp: qua `concentrationM`
  chỉ xuống tới pH 9,00 (cM = 1e-5 → [H+] = 1e-9) — đúng như đặc tả Phiên
  12 §3.B, nên test NaOH pH 8 **phải** dựng qua override `:173–176`
  (`phSetting = 8`), và test đó trong script V43 làm đúng như vậy.
- **Consumer ngoài solver: 0.** Grep `phClassificationVi` ngoài
  `ChemicalSolutionSolver.ts` = **0 trúng**; không nơi nào đọc
  `derived.phClassificationVi` hay `derived.reasonVi` của solver. Nơi duy
  nhất chạm solver từ UI là `src/App.tsx:2425`, chỉ gọi
  `getUniversalIndicatorHex(tubePh)` (màu chỉ thị theo pH, không dùng phân
  loại). `reasonVi` mà `GuideNextActionCard` / guard đọc là `reasonVi` của
  guard workflow — trường khác, không liên quan. Xác nhận lại kết luận
  Phiên 12 (0 display consumer của đầu ra phân loại).
- **Không chạm guard WF-15 / union TUB:** grep `phClassificationVi` ngoài
  solver = 0 nên guard không thể phụ thuộc phân loại mới; guard WF-15
  (`ExperimentWorkflows.ts:1583+`) vẫn chấm theo ngưỡng pH như cũ. Union
  TUB `src/domain/types.ts:405` không có `'vinegar'` (xem KT-13-S-1 — check
  khóa thì rỗng, nhưng sự thật đã grep lại đúng). Lưu ý trung thực: bản sao
  chạy thử không có baseline git nên "không chạm" ở đây được xác minh bằng
  grep + đọc code, không phải bằng diff.
- **Kiểm tra solver trực tiếp (tôi chạy, 15/15 PASS):** ch3cooh 0,1 M →
  acid_weak pH 2,878; ch3cooh 1 M → acid_weak pH 2,378; hcl 1e-4 M →
  acid_strong pH 4,000; naoh phSetting 8 → base_strong pH 8,000; naoh
  concentrationM 1e-5 (kẹp) → base_strong pH 9,000; hcl 0,1 M → acid_strong
  pH 1,000; naoh 0,1 M → base_strong pH 13,000; water → neutral pH 7,000;
  soap → base_weak pH 9,500; limewater → base_strong pH 12,000; vinegar mặc
  định → acid_weak pH 2,878; lemon → acid_weak pH 2,400; water phSetting 2
  (fallback) → acid_strong pH 2,000; custom phSetting 12 (fallback) →
  base_strong pH 12,000; sampleKind lạ phSetting 5 → acid_weak pH 5,000.

### 3.2 Test khóa — script V43

- **Đủ 7 test + 3 assert hồi quy + 1 test vinegar + lemon/fallback:**
  đếm trong script — §1 có 28 check: test (1) = 4 check (phân loại + quỳ
  đỏ + assert phủ định reasonVi + giữ từ "giấy quỳ"), test (2)–(7) mỗi test
  1 check, 3 assert hồi quy (soap/limewater/custom), vinegar 1, lemon 1,
  fallback 1, 12 kiểm tĩnh (union `:37`, khai báo `:220`, switch `:228`,
  reasonVi `:299`, 3 chuỗi case, quỳ theo pH, không còn khối cũ, comment
  fallback, vá CM-12-S-1, check TUB). Test NaOH pH 8 dựng qua override
  đúng (xem §3.1).
- **Check function đúng quy ước:** `function check(ok: boolean, name:
  string, extra?: string)` (`verify-vong43-solver.ts:32`) — thứ tự (boolean,
  string) giống V41 (`:47`) và V40 (`:82`), không có lỗi đổi thứ tự tham số
  kiểu V40. Tên tham số khác nhau giữa các script (`ok/name` vs `cond/msg`
  ở V15 `:39`) nhưng vị trí thì khớp — doc V43 gọi là "quy ước (cond, msg)
  như V41" là lệch tên gọi, không lệch hành vi.
- **Format tổng kết:** dòng cuối
  `` `${passed} PASSED, ${failed} FAILED, 0 SKIPPED` `` — đúng neo mới;
  script có kèm neo cũ `"N PASS, N FAIL"` cho V15 trong parse sub-run.
  **Không có check nào pass rỗng trong §1/§2/§4** theo cách đếm của tôi —
  ngoại trừ đúng 1 check rỗng ở §1: check TUB (KT-13-S-1). Check "không còn
  khối phân loại cũ theo ngưỡng pH" (`!src.includes("if (calculatedPH <
  3.5) {\n      phClassificationVi = 'acid_strong';")`) là check yếu (chỉ
  loại đúng dạng có dấu `{` xuống dòng) nhưng không rỗng: fallback hiện tại
  vẫn dùng ngưỡng ở dạng 1 dòng không `{`, nên check phân biệt được khối cũ
  với fallback — chấp nhận được, ghi chú để vòng sau khỏi siết nhầm.
- **Cập nhật script khóa theo KT-08-S-1 — đúng quy tắc, đã grep lại:**
  script V40 §6 đếm `"bước 2 (V42)"` ×4 + check doc V37 `(V42)` + GOAL
  `78/78` + `"để V42 xử lý"` + header guide V41; script V41 §2 check ma
  trận 46/46 + header 46 mục + GOAL `78/78`; script V39 §2 check bảng chủ
  46 hàng + 46/46; script V35 `:291/:11/:41` đã cập nhật (`'V40' → 'V42'`,
  doc V35 nay grep `"V40"` = **0**); script V38 tripwire "giấy quỳ"
  (`:137–143`) đã thành assert phủ định và pass theo logic (reasonVi chứa
  `acid_weak`, không chứa `acid_strong` — tôi kiểm trực tiếp ở §3.1).
- **Lệch duy nhất ở harness:** parse sub-run dùng match đầu tiên thay vì
  match cuối (KT-13-S-4); hiện vô hại, cần sửa để khỏi giòn.

### 3.3 Trigger — đồng ý KHÔNG kích hoạt (xem KT-13-G-5)

- (a) 0/12 địa chỉ chuẩn dời (đã grep lại 4 mốc hay dời nhất). Khối solver
  `:220–235 → :223–259` và `reasonVi` `:275 → :299` **không phải** địa chỉ
  chuẩn (không có trong bảng doc V37 §1) nên không kích hoạt (a).
- (b) 1 nguyên nhân gốc địa chỉ chết (doc V41 `:146`/`:160`), dưới ngưỡng
  ≥ 2; giữ nguyên như ảnh chụp lúc V41.
- (c) Mục doc bắt buộc của vòng có (bảng tổng giả định lab, file riêng).
- **Kết luận: trigger KHÔNG kích hoạt.** Không cần kéo vòng doc lên sớm.

## 4. Các mục kỹ thuật đang chờ (rà lại)

| Mục | Trạng thái sau rà Phiên 13 |
|---|---|
| Chặn xoay im lặng (CM-12-S-2/UD-12-S-1) | Vẫn mở. Đã xác minh đúng + đã rõ cơ chế chống spam (KT-13-S-5). Gộp vào vòng gần nhất chạm nhánh `'rotate'`; D-46 đo sau khi fix xong. |
| KT-12-S-1 (attachmentSlot rider mồ côi) | Vẫn mở. Đã xác minh đúng + bổ sung tập `dockToBench` ngoài 4 rider (KT-13-S-6). Gộp chung vòng với mục trên. |
| KT-11-S-2 (consent wiring) | Vẫn mở nhưng **hạ mức lo**: hiện an toàn theo cấu trúc (KT-13-G-1). Gộp vào vòng chạm dây nối đồng ý. |
| KT-11-S-3 (cổng G6 wall-clock) | Vẫn mở (KT-13-G-2). Gộp vào vòng chạm registry/script equipment. |
| KT-04+KT-05 (outline-none) | Vẫn mở, đếm lại đúng 17 (KT-13-G-3). Vòng gộp chỉ chuẩn hóa 4 điểm + nhánh sáng `:236`; 5 điểm chưa đóng tới khi kiểm computed-style bằng trình duyệt thật ở cả 2 theme. |
| Chunk 95,6% trần | Cảnh báo thường trực (KT-13-G-4): còn 46.286 B tới trần, 27.710 B tới ngưỡng báo động. Vòng sau thêm dependency phải ước lượng trước. |
| S-17 (rubric C-20) | Vẫn mở, chờ user xác nhận — không thuộc phạm vi kỹ thuật phán xét thêm; ghi nhận để Điều hành xếp hàng đợi. |

## 5. V42 (WF-05 bước 2) — kỹ thuật

- **File thiết kế: không có.** `find docs/implementation/ -iname
  "*STEP2*" -o -iname "*V42*" -o -iname "*BACKBONE*"` = **0 kết quả**.
  V42 vẫn CHƯA đủ điều kiện giao.
- **3 câu backbone SOC — các địa chỉ vẫn đúng y nguyên sau V43
  (đã grep lại):**
  - (a) `socketEdges` `src/three-runtime/AssemblySystem.ts:1195–1202`
    **không nằm trong** `steps` `:1209–1213` của `existsBackbonePath`
    `:1203–1236` — grep `socketEdges` trong khoảng `:1203–1236` = **0
    trúng**. Socket chỉ được dùng ở `:1297` (cạnh trở cho phân tích nút)
    và `:1409` (cạnh nối cho phân tích khác) — tức bóng đèn **có** trong
    tính U/I nhưng **không** trong kiểm tra backbone. Thiết kế phải trả lời
    đưa socket vào backbone như thế nào.
  - (b) **SWT không phải cạnh BFS, và trạng thái đóng/mở không ảnh hưởng
    backbone.** Grep `swt|switchEdge|isClosed` trong toàn bộ
    `AssemblySystem.ts` chỉ trúng đúng 1 dòng `:1803`
    (`isClosed: wired.isCircuitClosed` — trường đã tính sẵn từ nơi khác,
    không phải đọc trạng thái công tắc). `existsBackbonePath` là kiểm tra
    topo dây thuần túy. Thiết kế phải trả lời SWT có phải cạnh BFS không và
    trạng thái K ảnh hưởng ra sao.
  - (c) Cổng vào `:1204` (`if (!psuPos || !psuNeg || !rheEdge || !resEdge)
    return false;`) trả false trước BFS — đúng như Phiên 12 mô tả. Thứ tự
    kiểm tra và thông báo cho học sinh khi từng đoạn thiếu (kể cả
    `missingBackboneSegment` `:1240+`, hiện chỉ phân biệt PSU/RHE/RES,
    không nhắc SWT hay bóng) vẫn là câu hỏi thiết kế mở.
  - **Quan sát thêm (câu hỏi thiết kế, không phải lỗi):** `meterEdges`
    **có** trong `steps` (`:1212`, với `rhe: false, res: false`) — đồng hồ
    được coi như cạnh nối trong BFS. Vôn kế mắc song song 2 net có tạo
    đường tắt BFS không? Thiết kế V42 nên trả lời rõ.
- **Guard/công thức b.1–b.4 — vẫn nguyên như Phiên 12 mô tả (đã đọc lại):**
  b.1 `:508` công thức `$I_{\text{ho mach}} = 0\text{ A}$` (lỗi chính tả
  "ho mach"); b.2 `:532` và b.3 `:552` dùng `⟹` ngược chiều sư phạm; b.4
  `:569` công thức `$K\ \text{dong} \implies \text{mach kin}$` (K đóng là
  điều kiện cần, không đủ); guard b.4 `:577` tìm `lamp` rồi **không dùng**
  (chỉ kiểm `sw` → s4a/s4c, không bóng vẫn pass s4c); comment
  `ExperimentWorkflows.ts:575` vẫn ghi "U/I để bước 2 (V40)" — để V42 sửa
  thành (V42) trong cùng vòng.
- **Kết luận V42:** chưa đủ điều kiện kỹ thuật. Nếu tới lượt vẫn chưa có
  thiết kế thì giữ nguyên điều kiện tiên quyết, xem xét PHM (V44) lên trước
  theo fallback Phiên 12 §7.4 — không nới điều kiện.

## 6. Bất đồng

- **Không có bất đồng thực chất với Phiên 12** về hướng đi (V43 lên trước,
  giữ nhãn V43, V42 chờ thiết kế, fallback PHM).
- **3 điểm tôi hiệu chỉnh / bổ sung so với Phiên 12 và doc V43** (đều có
  bằng chứng grep/chạy ở trên, không phải ý kiến):
  1. Check khóa union TUB của script V43 là **pass rỗng** (đọc sai file) —
     Phiên 12 và doc V43 đều coi check này là khóa hợp lệ (KT-13-S-1).
  2. Doc V43 §7.1 chia số check theo mục sai (§2 34 không phải 33, §3 16
     không phải 17) và GOAL.md còn ghi 84 thay vì 85 (KT-13-S-2); bảng đếm
     §6 cộng sai 639 ≠ 641 (KT-13-S-3).
  3. KT-11-S-2: tôi **hạ mức lo** so với cách ghi "còn mở" — hardcode ở
     App hiện an toàn theo cấu trúc nhờ gating trong modal; phần cần sửa
     chỉ là dây nối ẩn (KT-13-G-1).
- **Không phán xét nội dung khoa học hay sư phạm** thay cho AI Chuyên môn;
  không đề xuất tính năng mới khi còn lỗi cũ chưa sửa (mọi đề xuất trên đều
  là sửa lỗi / khóa test / đính chính doc đã có).
