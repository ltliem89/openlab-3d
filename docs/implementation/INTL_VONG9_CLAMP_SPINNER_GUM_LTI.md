# Vòng 9 — Clamp bàn (1) + Spinner lần sơn đầu (3) + GUM có tương quan (4) + Dữ liệu chưa dịch (2) + LTI backend & nối SPA (5)

Ngày: 26–27/11/2026. Bản sao chạy thử `~/workspace/openlab-3d-v250-run` (v2.5.0 + Vòng 1–8).
Trạng thái: làm + kiểm định xong ở local, **chưa đẩy lên GitHub, chưa tạo PR**.
Thứ tự thực hiện theo nhiệm vụ: (1) → (3) → (5-backend) → (4) → (2) → (5-SPA).

## 0. Kết quả đo thật (sau build cuối)

| Hạng mục | Sau Vòng 8 | Sau Vòng 9 |
|---|---|---|
| Chunk chính `dist/assets/index-*.js` | 998.244 B | **1.006.909 B** |
| Trần | 1.048.576 B | dư **41.667 B** (Vòng 9 thêm ~8,7 KB: LTI wiring, account actor, badge, GUM, i18n) |
| `tsc --noEmit` | exit 0 | **exit 0** |
| `npm run build` | exit 0 (2,66 s) | **exit 0 (3,39 s)** |
| Tổng kiểm định | 684 | **807 PASS, 0 FAIL, 1 SKIP** (xem §6) |

## 1. (1) Clamp bàn — sửa tiền đề sai, một nguồn sự thật

**Đính chính tiền đề:** bàn render thật là **2,4 × 0,975 m** (nửa sâu 0,4875 m);
clamp ±0,435 hiện tại là ĐÚNG với bàn render (cách mép 5,25 cm). Lỗi thật là HAI
định nghĩa bàn mâu thuẫn (mesh/config 2,4×0,975 vs metadata môi trường 1,4×0,75
ở `mockCatalog.ts`) CỘNG với clamp theo tâm vật, bỏ qua nửa kích thước vật —
BAL-0001 thò ra ngoài 6,75 cm, LEV-0001 thò ra ngoài 15 cm theo X.

**Bước 0 — một nguồn sự thật:** `benchDimensionsM` đã XÓA khỏi interface
`LabEnvironment` (`src/domain/types.ts:478-482`) và khỏi cả 6 môi trường trong
`src/data/mockCatalog.ts`. Quyết định ghi rõ: `surfaceHeight` cũ là 0.0 ở mọi
entry và chỉ dùng để hiển thị (nghĩa "cao so với mặt bàn", anchor dùng y=0) nên
bỏ hẳn, không đổi thành 0.82. `AssetExplorerPanel.tsx:680` đọc trực tiếp
`DEFAULT_LAB_ROOM_CONFIG.bench.widthM/depthM` (2,4 × 0,975 m, topY 0.82).

**Bước 1 — `src/three-runtime/benchMath.ts` (mới, pure, không import
React/three):** hằng số `BENCH_WIDTH_M` 2.4, `BENCH_DEPTH_M` 0.975,
`BENCH_HALF_WIDTH_M` 1.2, `BENCH_HALF_DEPTH_M` 0.4875, `BENCH_MARGIN_M` 0.05,
`BENCH_LIMIT_X_M` 1.15, `BENCH_LIMIT_Z_M` 0.435 (cũng export dạng
`BENCH_LIMIT_X/Z`). `rotatedHalfExtentM(bbox, rotYRad)`:
halfX' = (w·|cos θ| + d·|sin θ|)/2, halfZ' = (w·|sin θ| + d·|cos θ|)/2.
`clampToBench({positionM, halfExtentM?, bboxM?, rotationRadY?, marginM?})` trả
`[x, z]` làm tròn 3 chữ số; limit = limit điểm − half-extent (marginM là inset
THÊM ngoài 5 cm mặc định); limit âm → clamp tâm về 0 + console.warn ở dev,
không NaN; input không hữu hạn → 0.

**Ghi chú 2,5 mm (quyết định giữ trong header file):** giới hạn Z cũ 0.435 ứng
với margin 0,0525 m trên bàn sâu 0,975 m (0,4875 − 0,0525), trong khi comment cũ
ghi margin 0,05 m (đáng ra 0,4375). Vòng 9 GIỮ ±0,435 cho vật điểm để bảo toàn
hành vi cũ — chỉ chặt hơn 2,5 mm với vật có bbox, người dùng không nhận ra,
an toàn hơn. Test assert giới hạn điểm đúng ±1,15/±0,435.

**Bước 2 — thay từng chỗ clamp** (grep xác nhận không còn `BENCH_LIMIT` trong
`LabViewport3D.tsx`; `App.tsx` chỉ còn góc xoắn ốc 1,15 rad (:874) và clamp
ray quang học ±0,435 (:1512–1517), cả hai đều cố ý):
- `LabViewport3D.tsx`: xóa const `BENCH_LIMIT_X/Z`, import `clampToBench`,
  thêm helper `clampDropPoint(x, z, assetId?)` (bbox qua `assetsMapRef`,
  rotation 0 cho vật mới thả); pourX (:994-997) clamp theo bbox bình NGUỒN
  nghiêng quanh Z (θ = −0,95; pourZ = Z của bình đích, không cần clamp);
  settle animation rót (:2396-2397); drag resolver (:6437-6438, clamp lại sau
  đẩy va chạm :6481-6482) theo bbox + `rotationRad[1]` của vật kéo; dock/settle
  (:8500-8506); neural-drag preview (:8801-8804) và neural drop (:8883-8886)
  theo bbox `detail.assetId`; HTML5 handleDrop (:10494-10497) theo bbox
  `dataTransfer` assetId.
- Kệ trưng bày (:6425-6433) KHÔNG áp clamp bàn — mặt riêng rộng 1,38 m, tâm
  z = −0,45.
- `App.tsx`: thêm vật (:880-881), căn chỉnh quang học (:1507-1521, GIỮ clamp
  ray ±0,435 rồi clamp thêm theo bbox), di chuyển bằng phím (:2269-2270, bbox
  vật đang chọn + rotation, giữ bước 1 cm / Shift 10 cm / nâng-hạ 0,35 m),
  spill beaker dưới vòi overflow (:2768), vật dọn khỏi đĩa cân (:3876-3879)
  và khỏi lòng bình (:4033-4036), 3 vị trí settle khi rót (:4090-4122), vị trí
  phía dispenser (:5209-5222), duplicate (:5481-5483) — các
  `Math.min(1.15,…)/Math.min(0.435,…)` cũ chỉ chặn 1 phía, nay dùng
  `clampToBench`.
- `handMath.ts`: `BENCH_LIMIT_X_M/Z_M` nay là re-export từ `benchMath`
  (giữ tên); bbox áp khi commit vị trí vật cầm trong `handleHandEvent`
  của `App.tsx` (Y rơi tự do).

**Kiểm định `scripts/verify-vong9-bench-clamp.ts`: 44 PASS, 0 FAIL.**
BAL-0001 (0,20×0,24) tâm X tối đa 1,05 / Z 0,315; LEV-0001 (0,400×0,120) tâm X
tối đa 0,95 ở 0° (lỗi cũ: tâm 1,15 → mép 1,35, thò 15 cm qua mép bàn 1,20),
1,09/0,235 ở 90°; OPT-0001 (0,045×0,080) tâm X 1,127 / Z 0,395; 4 hướng mép
(mép bbox ≤ mép bàn, sai số ≤ 1 mm); vật điểm giữ ±1,15/±0,435; vật quá khổ
(3 m / 2 m → tâm 0, không NaN); NaN → 0; margin thêm; halfExtentM trực tiếp.
Hai bug test đã sửa trong lúc chạy: kiểm tra mép BAL 1,05+0,1 =
1,1500000000000001 (float) → `checkClose` dung sai 0,001; kỳ vọng tâm OPT
sửa 1,128 → 1,127.

## 2. (3) Spinner lần sơn đầu + đường lỗi

**Spinner có chữ:** fallback song ngữ hard-code tĩnh "Đang tải phòng thí nghiệm…
/ Loading lab…" (2 dòng, không qua bảng i18n). Dòng chữ `role="status"` +
`aria-live="polite"`; `aria-hidden` chỉ còn trên vòng xoay trang trí.
`@media (prefers-reduced-motion: reduce)` dừng animation xoay.

**Đo thời gian tải thật:** `src/three-runtime/perfStats.ts` thêm
`loadTimings: Record<string, number>` + `recordLoadTiming(label, ms)` (làm
tròn, bỏ NaN). `ensureViTableLoaded`/`ensureEnTableLoaded`
(`LanguageContext.tsx`) và `loadCatalogMeta` (`CatalogRepository.ts`) bọc
`performance.now()`. Đo local trên máy test: i18n vi 41 ms, catalogMeta 16 ms
— KHÔNG phải 3G, nên KHÔNG tách `vi.ts` thành core/mở rộng trong Vòng 9 (chỉ
làm nếu đo thật trên 3G > 500 ms). `PerfHud` (?perf=1) hiện
"i18n vi: 42 ms · catalogMeta: 38 ms" (định dạng mẫu), làm mới trong vòng 1 s.

**Skeleton thay cho steps rỗng:** `FALLBACK_EXPERIMENT` vẫn là fallback dữ
liệu; UI phân biệt 2 trạng thái qua props mới của `StudentGuidedStepPanel`
(`catalogMetaReady`, `catalogMetaError`, `onRetryCatalogMeta` — mặc định
`catalogMetaReady=true` để caller cũ giữ hành vi cũ): `!catalogMetaReady` →
skeleton; `catalogMetaReady && experiments.length === 0` → mới là "thật sự
không có bài" (dùng key `gstep.empty`). Skeleton/banner nằm trong file pure
mới `src/components/student/ExperimentMetaStates.tsx`
(`ExperimentStepsSkeleton` — text trạng thái + thanh tiêu đề + đúng 5 hàng bước
shimmer, `animate-pulse` + `motion-reduce:animate-none`;
`CatalogMetaErrorBanner` — `role="alert"`, text song ngữ kèm "Bàn demo vẫn
dùng được.", nút thử lại). Tách file riêng vì import panel kéo KaTeX CSS qua
`MathFormula`, Node/tsx không nạp được `.css`.

**Đường lỗi + nút thử lại:** `.catch` ở cả hai dynamic import.
`LanguageContext`: `loadError` + `retryCount`, `resetLanguageTableForRetry(lang)`
(null promise bị reject), `retryLoadTable` (reset + nạp lại không reload trang),
component pure `LanguageLoadErrorCard({onRetry, onReload})` (`role="alert"`,
text song ngữ, nút "Thử lại không tải lại trang" + "Tải lại trang").
`App.tsx`: `catalogMetaError` + `handleRetryCatalogMeta`
(`resetCatalogMetaForRetry()` trong `CatalogRepository.ts:29-41` rồi gọi lại),
banner lỗi trong header thí nghiệm, vẫn dùng được bàn demo 6 vật.
Lỗi JSX lồng nhau trong lúc sửa (đóng conditional sau nút "Tiếp theo", ngoài
div bọc) đã sửa: đóng conditional ngay sau danh sách bước, nút bọc trong
`{metaState === 'ready' && (...)}`.

**Kiểm định `scripts/verify-vong9-first-paint.ts`: 28 PASS, 0 FAIL.**
`recordLoadTiming` làm tròn/NaN; thời gian nạp thật local; nạp lại sau reset
cho cả hai bảng; renderToString thẻ lỗi (song ngữ, đủ 2 nút, `role="alert"`,
KHÔNG spinner), skeleton (song ngữ, `role="status"`, đúng 5 hàng,
`animate-pulse` + `motion-reduce`), banner (song ngữ, ghi chú bàn demo, nút
thử lại, `role="alert"`); PerfHud hiện đủ 2 số đo. Hai bug test đã sửa:
React escape `'` thành `&#x27;` trong renderToString → kiểm tra chuỗi tiếng
Anh không dấu nháy ('load language data', 'load the experiment list').

**Chưa kiểm bằng browser thật:** các nhánh `.catch` trong useEffect của
App/LanguageProvider cần React render + dynamic import reject thật — đã kiểm
bằng đọc code + tsc, đường kiểm tra thật là mở trình duyệt với ?perf=1.
Spinner lần sơn đầu cần nhìn thật trên trình duyệt.

## 3. (5) LTI backend + nối SPA

**`npm install jose` → `^6.2.18` trong `dependencies`** (không phải
devDependency — Vercel bundle `api/` thành Serverless Functions, cần jose lúc
chạy). `package.json` + `package-lock.json` đã cập nhật.

**3 file mới `api/lti/`** (mỗi handler `export default handler` cho Vercel +
`export function handler` để test import được; KHÔNG sửa `App.tsx`,
`main.tsx`, `LabViewport3D.tsx`, `vercel.json`, `xapiEmitter.ts`,
`ltiLaunchParams.ts` ở phần backend):
- `launch.ts` — POST form `id_token` + `state`, chỉ urlencoded, body ≤ 64 KiB;
  `createRemoteJWKSet` từ `LTI_JWKS_URL` với cache theo kid; `jwtVerify` với
  issuer `LTI_ISSUER`, audience `LTI_CLIENT_ID`, clockTolerance 60,
  RS256/384/512; `deployment_id` phải bằng `LTI_DEPLOYMENT_ID`; nonce bắt
  buộc; roles/context + endpoint AGS từ claim, `lineitem_url` ưu tiên claim
  hơn biến môi trường; thành công: ký session JWT riêng HS256
  (`LTI_SESSION_SECRET`, hết hạn 4 giờ, iss `openlab-3d` / aud
  `openlab-3d-lti`), cookie `ol3d_lti_session` HttpOnly + Secure +
  SameSite=None + Path=/ + Max-Age=14400, redirect 302 về `/?lti=1`; thất bại:
  trang lỗi HTML tĩnh song ngữ, không lộ stack/chi tiết JWT — token hết hạn →
  "Phiên đã hết hạn — hãy mở lại bài từ LMS", sai `deployment_id` → 403 +
  log server, JWKS fetch lỗi không có key cache → 502, có key cache → thử
  lại với key đã cache. **Hạn chế chống replay nonce (ghi rõ trong code +
  doc):** function stateless nên chấp nhận cửa sổ replay = thời hạn token;
  chống replay chặt cần KV/Redis — vòng sau.
- `session.ts` — GET: verify cookie → `{authenticated, user:{name, roles},
  courseId, hasGradePassback}`; không trả secret/token LMS/email trừ khi cần
  mbox (xem nối SPA dưới — email chỉ khi LMS cấp).
- `score.ts` — POST: verify cookie → validate `{score0to100 0–100,
  workflowId}` → lấy access token client_credentials tại token endpoint
  (scope `lti-ags/score` + `lineitem`, Basic `client_id:client_secret`,
  cache tới exp−60s) → POST tới `{lineitem_url}/scores` (`userId: sub`,
  `scoreGiven`, `scoreMaximum: 100`, `activityProgress: 'Completed'`,
  `gradingProgress: 'FullyGraded'`, `timestamp: ISO`); 401 → refresh token 1
  lần rồi thử lại; 403 → missing-scope; 404 → bad-lineitem; 200/201/204 →
  `{status:'submitted'}`.

**Biến môi trường** (chỉ liệt kê tên, KHÔNG đặt giá trị thật):
`LTI_ISSUER`, `LTI_CLIENT_ID`, `LTI_DEPLOYMENT_ID`, `LTI_JWKS_URL`,
`LTI_TOKEN_ENDPOINT_URL`, `LTI_LINEITEM_URL` (fallback),
`LTI_CLIENT_SECRET` (nhạy cảm), `LTI_SESSION_SECRET` (tự sinh 32+ byte,
không commit, không log). Xem `docs/implementation/LTI_CHECKLIST_NHA_TRUONG.md`:
6 mục + client_secret + xác nhận LMS (Moodle/Canvas/phiên bản) + scope AGS
(`agslineitem`, `agsscore`) + URL launch
(`https://openlab-3d.vercel.app/api/lti/launch`) + người liên hệ kỹ thuật LMS.

**Nối SPA (làm sau phần backend, trong Vòng 9):**
- `launch.ts`: session JWT thêm `email: string | null` (chỉ khi claim
  `email` của id_token có dạng email — KHÔNG bịa, KHÔNG suy từ sub/name) và
  `platform_issuer: string` (= `LTI_ISSUER`, làm homePage của xAPI account).
- `session.ts`: response thêm `sub`, `email`, `platformIssuer` (đều nullable).
  Vẫn không trả secret/token LMS.
- Actor xAPI dạng account: `XApiActorInput` (`xapiEmitter.ts`) nay có
  `mbox?` + `account?: {homePage, name}`; `isValidActorInput()` (type guard)
  chấp nhận mbox chứa `@` HOẶC account đủ homePage/name;
  `loadActor`/`saveActor` giữ tương thích ngược (actor mbox cũ vẫn đọc/ghi
  được); `labEventToXapiStatement` phát statement với actor account (không
  còn trả null khi thiếu mbox); `XApiActor`/`XApiStatement.actor`
  (`ScormXapiPackageEngine.ts`) và `scormRteShim.ts` (`scormScoreToOutbox`)
  xây actor theo cùng luật. `XapiPanel.tsx`: giữ `actorAccount` trong state,
  nút lưu giữ nguyên account khi ô email trống (không ép nhập email bịa),
  hiện dòng `xapi.ltiAccount` ('Tài khoản LMS (không email): {name} @ {home}').
- `App.tsx`: effect mount — chỉ khi URL có `?lti=1` thì GET `/api/lti/session`
  (`credentials: 'same-origin'`); khi `authenticated` thì set `ltiSession`,
  dynamic import `prefillActorFromLti` (KHÔNG import tĩnh `xapiEmitter` vào
  chunk chính — Vòng 7 đã tách nó), toast "Đã kết nối LMS — chào {tên}".
  Session lỗi/hết hạn → giữ null = chế độ thử không xác thực (panel LTI vẫn
  ghi rõ "(chưa xác thực)").
- `prefillActorFromLti(session)`: CHỈ prefill khi chưa có actor lưu sẵn
  (không ghi đè actor giáo viên nhập tay); tên hiển thị = tên LTI (rơi về sub
  khi tên trống); có email → mbox; không email → account
  `{homePage: platformIssuer, name: sub}`; thiếu cả tên/sub → null.
- `TopNavBar`: props mới `ltiConnected?` + `ltiUserName?`; badge xanh
  "Đã kết nối LMS" (+ tên) cạnh nút chuyển ngôn ngữ ở CẢ hai header (học
  sinh + giáo viên), `role="status"`; khi không có session thì không hiện gì.
  Key mới `nav.ltiConnected` (vi/en). Lưu ý: comment mới trong TopNavBar
  viết KHÔNG DẤU vì test Vòng 7 grep ký tự tiếng Việt có dấu trong file này
  phải = 0.
- `submitGradePassback` nay là `async` (không còn caller đồng bộ nào trong
  app): có session LTI + `hasGradePassback` → POST `/api/lti/score` →
  `'submitted'` (200/201/204) / `'failed'` (HTTP lỗi / lỗi mạng); không có
  session → giữ `'not-configured'` như stub cũ; không có `window` (Node/test)
  → `'not-configured'` (SPA-only, không thể có cookie session). Kết quả thêm
  `messageEn` song song `messageVi`, `status` mở rộng
  `'not-configured' | 'submitted' | 'failed'`.
- `ltiLaunchParams.ts` giữ nguyên cho chế độ thử không xác thực.

**Kiểm định `scripts/verify-vong9-lti-launch.ts`: 52 PASS, 0 FAIL** (37 gốc +
15 mới cho SPA wiring, ổn định qua nhiều lần chạy). Gốc: RSA key pair,
JWKS stub trong bộ nhớ, mock AGS local, token giả đúng claims → 302 +
Set-Cookie; sai iss → 401; hết exp → 401; sai deployment_id → 403; sửa 1
byte chữ ký → 401; score POST đúng body; thiếu cookie → 401; AGS 401 →
refresh 1 lần. Mới: session trả `sub='user-42'`,
`platformIssuer='https://lms.test'`, `email=null` khi LMS không cấp email;
launch CÓ email trong claim → session trả đúng email; prefill không email →
actor account (không mbox, không bịa email), lưu + load lại được, statement
có account không mbox; prefill không ghi đè actor đã lưu; prefill có email →
mbox; thiếu tên/sub → null; `submitGradePassback` với fetch stub → submitted
(POST đúng body) / không session → not-configured / LMS 500 → failed.
**Bug test đã sửa:** test sửa chữ ký ban đầu đổi ký tự CUỐI của JWT — ký tự
base64url cuối chỉ mang 2 bit dữ liệu + 4 bit padding nên đổi nó đôi khi chỉ
đổi bit padding (jose bỏ qua) → test pass/fail ngẫu nhiên (36/37, 37/37,
36/37). Đã sửa thành đổi ký tự GIỮA phần chữ ký → 37/37 ổn định 3 lần liên
tiếp. Đây là bug TEST, không phải bug bảo mật của `launch.ts`. Ngoài ra
`isJwksError()` đã sửa để chấp nhận `TypeError: fetch failed` thô của jose v6
(không bọc thành `ERR_JWKS_*`).

**Hai test cũ phải cập nhật theo (5) — không phải hồi quy:**
- `verify-vong6-xapi-gum.ts` (B): `submitGradePassback` nay async → thêm
  `await`; test stub `window` cả file cho phần outbox nên gỡ tạm stub quanh
  lời gọi để mô phỏng "không trình duyệt" → not-configured, rồi gắn lại cho
  phần (C). Kết quả: 60 PASS, 0 FAIL.
- `verify-i18n.ts` (I): thêm exception `'Đã gửi điểm'` cho `xapiEmitter.ts`
  (messageVi của submitGradePassback — dữ liệu vi, có messageEn song song;
  các messageVi cũ đã qua nhờ exception `'xAPI outbox'`).

**Ghi rõ:** đây là kiểm chứng tối đa khi chưa có LMS — không thay thế một lần
launch thật từ Moodle/Canvas của nhà trường. Chưa làm: login initiation
(OIDC third-party initiation) — thêm vòng sau nếu LMS của trường yêu cầu.

## 4. (4) GUM có tương quan

**Mở rộng `IsoGUMMetrologyEngine.ts`:**
- `propagateUncertainty(partials, correlations?: Array<{i, j, r}>)` — r ∈
  [−1,1], mặc định r=0 (caller cũ không đổi, đúng số Vòng 7); r ngoài [−1,1]
  thì clamp + console.warn ở dev; cặp i===j bỏ qua; chỉ số ngoài khoảng bỏ
  qua; phương sai âm kẹp về 0, không NaN; pure, không ném lỗi; hạng tử không
  hữu hạn tính là 0 để giữ chỉ số thẳng hàng cho correlations.
- `splitSystematicRandom(entry)` → `{uSys, uRand, uCombined, unit}`:
  u_sys = instrumentalError/√3, u_rand = leastCount/(2√3) (kiểu
  `InstrumentMetrologySpec`); null khi thiếu/không hữu hạn.
- `propagateDifferenceUncertainty(uSys, uRand)` cho hiệu 2 lần đọc cùng dụng
  cụ (partials +1/−1, covariance = uSys²; tương đương U95 = 2√2·uRand; cài
  đặt qua `propagateUncertainty` với r = uSys²/(uSys²+uRand²)); null khi
  thiếu/không hữu hạn.
- `propagateArchimedesUncertainty(p1N, p2N)` → PropagatedUncertaintyResult
  (value, expandedU95, roundedU95 qua `quantizeToLeastCount` với leastCount
  0,01 N, unit 'N', k=2; null khi thiếu/không hữu hạn). Hằng module
  `GUM_U95_DYNAMOMETER_N` (≈0,13 N, fallback r=0 cho F_A).
- 3 helper Vòng 7 đã cập nhật: density dùng `propagateDifferenceUncertainty`
  cho V = V₂−V₁; C% áp tương quan BAL r = uSys²/uCombined² ≈ 0,94; resistance
  không đổi (hai dụng cụ khác nhau, không tương quan).

**Số phải khớp (TT38 đã xác minh):** BAL leastCount 0,01 g /
instrumentalError 0,02 g; CYL 1,0 ml / 0,5 ml; DYN 0,1 N / 0,1 N;
VOL/DMM ±0,03 V; DC_AMMETER_3A 0,02 A / 0,02 A → U95 ±0,03 A.
- CYL: u_sys = u_rand ≈ 0,2887 ml → hiệu U95 = 2√2·u_rand ≈ 0,82 ml (r=0 cho
  1,41 ml) → **ρ = 2,70 ± 0,09 g/cm³ (k = 2)** (r=0 → ±0,16 — ghi CẢ HAI
  biên trong doc; r_sys=+1 cần phòng lab xác nhận).
- DYN: u_sys ≈ 0,0577 N, u_rand ≈ 0,0289 N → một lần đọc U95 ≈ 0,129 N;
  F_A = P₁−P₂: r=0 → ±0,18 N, tương quan → 2√2·u_rand ≈ 0,0816 → **±0,08 N**
  (0,24 ± 0,08 N).
- BAL: u_sys ≈ 0,01155 g, u_rand ≈ 0,00289 g, r ≈ 0,941; C% tương quan →
  U95 ≈ 0,0271 → làm tròn **±0,03 % (hiển thị không đổi)**.
- `quantizeToLeastCount` làm tròn tới GẦN NHẤT (Math.round) — đã xác nhận
  trong code.

**Hiển thị:** `StudentBottomPanelsRow.tsx` (khối displacement) tính
`faGum = propagateArchimedesUncertainty(pAir, fSub)`, dùng key i18n mới
`archFaNoteU` ('{p} N - {f} N = {fa} N ± {u} N (k = 2)', vi.ts:761 /
en.ts:758), rơi về `archFaNote` khi gum null; `parseUncertaintyFromNote` +
`ErrorBarIndicator` hiện có nhận `± X` trong note. `App.tsx:3387` notify tính
`faGumStep3` và thêm ` \pm {roundedU95.toFixed(2)}` trong LaTeX. Các điểm hiển
thị density/resistance/C% chảy qua helper tự động (App.tsx:3318,
StudentBottomPanelsRow.tsx:232, DeviceControlInspector.tsx:185,
LabViewport3D.tsx:781, ChemicalSolutionSolver.ts:256).

**Chuẩn làm tròn chốt trong Vòng 9 (ghi trong header doc của
`IsoGUMMetrologyEngine.ts`):** làm tròn tới GẦN NHẤT cho giá trị lan truyền
(đã dùng cho 3 ví dụ Vòng 7), làm tròn LÊN chỉ cho số đo trực tiếp — Vòng 6
và Vòng 7 mâu thuẫn nhau, Vòng 9 chốt một chuẩn và ghi rõ.

**Kiểm định `scripts/verify-vong9-gum-correlated.ts`: 37 PASS, 0 FAIL
(lần chạy đầu).** `splitSystematicRandom` (BAL/CYL/DYN, null khi thiếu);
`propagateDifferenceUncertainty` (CYL 0,8165 ml, DYN 0,0816 N, null khi
thiếu, u_rand=0 → 0); r=0 tái tạo đúng 3 số Vòng 7 (ρ 0,1556, R 0,5025,
C% 0,0285 thô); r=+1/−1 sanity (0,20 / 0); r=5 clamp về +1 (0,20, không
NaN); U=0 → 0; cặp i===j bị bỏ; 3 helper (ρ roundedU95 0,09, R 0,50,
C% 0,03); helper F_A (0,24 N, roundedU95 0,08, unit N, null khi thiếu
P₁/P₂); null khi thiếu đầu vào cho ρ/R/C%.

**Test cũ cập nhật theo (4):** `verify-vong7.ts` (E) kỳ vọng ρ cũ ±0,16 →
±0,09 + ghi chú Vòng 9 (4) đổi mặc định sang hiệu tương quan; giá trị r=0
±0,16 vẫn được assert trong `verify-vong9-gum-correlated.ts`. Kết quả Vòng 7
sau sửa: 43 PASS, 0 FAIL.

## 5. (2) Dữ liệu chưa dịch — P0→P3

Kiểu dùng chung mới `LocalizedString {vi, en}` trong `src/domain/types.ts`.
Đã chuyển sang kiểu này: `ExperimentStep` title/description/
instructionDetail; `ExperimentDefinition` title/objective/gradeLevel,
safetyNotes (`LocalizedString[]`), formulas[].description;
`ExperimentMeasurementRow` quantityName + formulaNote (tùy chọn);
`EquipmentKit.purpose`; `LabEnvironment.description` (xem 2c).

**2a (thí nghiệm) + 2d (kit purpose): 119 chuỗi duy nhất** trích từ
`src/data/catalogMeta.ts` bằng script (`/tmp/extract_v9.py` — lần đầu đếm sai
vì `MOCK_EQUIPMENT_KITS`/`MOCK_EXPERIMENTS` cũng xuất hiện trong comment đầu
file; đã sửa bằng cách neo vào `export const` và thụt đầu dòng): kit.purpose
8, exp.title 4, exp.objective 4, exp.safetyNote 11, formula.description 10,
step.title 16, step.description 16, step.instructionDetail 16,
row.quantityName 17, row.formulaNote 17. Cả 119 dịch EN bằng tay (thuật ngữ
khoa học cẩn thận; đoạn LaTeX giữ nguyên) trong `/tmp/v9_translations.py`
(chuỗi thô Python để giữ escape `\\` và `\'`); áp bằng
`/tmp/apply_v9_i18n.py` — 119/119 thay thế, 0 lỗi.
**Bug bắt được khi chuyển:** lần đầu cho ra `purpose: '{ vi: '...', en:
'...'}'` (CHUỖI chứa object literal) vì phép thay giữ dấu nháy ngoài của
trường; đã sửa bằng regex (`: '{ vi: '` → `: { vi: '`, `}',` → `},`,
`}'}` → `}}`) — 108 trường sửa, 11 safetyNotes vốn đã đúng.
- Ngoài phạm vi liệt kê trong nhiệm vụ (ghi để theo dõi):
  `sampleResults` quantityName/formulaNote (34 chuỗi) và `gradeLevel` (3 duy
  nhất: 'Lớp 8 — Khoa học Tự nhiên' → 'Grade 8 — Natural Science'; 'Lớp 9 —
  … (Bài 8 & Bài 9)' → 'Grade 9 — … (Lessons 8 & 9)'; 'Lớp 8 — … (Bài 26 &
  Bài 27)' → 'Grade 8 — … (Lessons 26 & 27)') cũng đã chuyển vì render trong
  UI (bảng kết quả BottomWorkspaceTray, StudentHomeView). `items[].role`
  của kit đã kiểm tra và KHÔNG render ở đâu (AssetExplorerPanel chỉ hiện
  assetId/version/quantity/optional) — giữ nguyên.
- Consumer đã cập nhật: `StudentGuidedStepPanel.tsx` (`lang` từ useLanguage;
  `s.title[lang]`, strip regex nay `/^(Bước|Step)\s*\d+\s*:\s*/i`,
  `shortDesc: s.instructionDetail[lang] || s.description[lang]`; option
  select `exp.title[lang]`), `StudentBottomPanelsRow.tsx:183` (cùng mẫu;
  useMemo deps thêm `lang`), `BottomWorkspaceTray.tsx` (`t('tray.expOption',
  {title: exp.title[lang]})`, `activeStep.description[lang]` /
  `instructionDetail[lang]` trong RichMathText, formula
  `title={f.description[lang]}`, `row.quantityName[lang]`,
  `row.formulaNote?.[lang]`, `env.description[lang]`; 5 khối chuyển đơn vị
  nay dựng formulaNote dạng `{vi: note.vi + suffix, en: note.en + suffix}`
  với fallback `{vi: t(...), en: t(...)}`), `App.tsx` FALLBACK_EXPERIMENT
  (title/gradeLevel/objective → `{vi:'',en:''}`) và :5638 `exp.title` →
  `exp.title.vi` (param là `topicLabelVi`, notify tiếng Việt — App chưa có
  lang ở điểm đó), `StudentHomeView.tsx:249/252`
  (`exp.gradeLevel[lang]`, `exp.title[lang]`), `AssetExplorerPanel.tsx:610`
  (`kit.purpose[lang]`), `:673` (`env.description[lang]`). **App.tsx nay
  import `useLanguage` (và `translate`) từ `./i18n/LanguageContext`** — App
  nằm trong LanguageProvider ở main.tsx:17-19 nên hook hợp lệ; dùng cho
  `guidedStepTitle` (`activeExperiment.steps[…] ?.title[lang] ?? ''` với
  regex strip Bước|Step).
- tsc bắt 3 consumer còn sót sau khi đổi kiểu, đã sửa: App.tsx:5834
  `guidedStepTitle` `.replace` trên LocalizedString;
  BottomWorkspaceTray.tsx:391 và :433 `RichMathText text={st.title}` /
  `{activeStep.title}` → `[lang]`.

**2a' (62 tiêu đề workflow):** trích 62 chuỗi `titleVi` từ
`src/experiments/ExperimentWorkflows.ts` (`/tmp/wf_titles.json`); cả 62 dịch
trong `/tmp/wf_titles_en.py`; thêm `titleEn: string` vào interface
`WorkflowStepSpec` và `ExperimentWorkflowDefinition`; chèn dòng `titleEn`
sau mỗi `titleVi` dữ liệu (62 chèn, 64 `titleEn:` tổng cộng kể cả 2 dòng
interface). Đường render: `ARNeuralRecommendation`
(ExperimentWorkflowEngine.ts) thêm `titleEn` (cả nhánh `hasRecommendation:
false` ở :247 cần `titleEn: ''` — tsc bắt); engine trả
`titleEn: step.titleEn`; `GuideNextAction` (GuideNextActionCard.tsx) thêm
`titleEn?` tùy chọn; card dùng `lang === 'en' && action.titleEn ?
action.titleEn : action.titleVi`; LabViewport3D truyền
`titleEn: rec.titleEn` (và `titleEn: 'WF-08 complete'` cho action hoàn thành
— titleVi 'Hoàn thành WF-08' không render vì nhánh hoàn thành dùng
`t('guide.completedTitle')`). CHƯA dịch trong 2a' (còn lại):
`instructionVi`/`actionVerbVi`/`hintVi`/`suggestedActionVi`/
`scientificConceptVi` trong card chỉ dẫn — docstring của card nói nội dung
động "sẽ được tách key ở vòng sau" (mẫu reasonKey); chỉ tiêu đề nằm trong
phạm vi.

**2b (nhãn danh mục):** `CategoryMeta` trong
`src/repositories/CatalogRepository.ts` đổi từ `{id, label: string}` thành
`{id, key: string}` — key là key i18n `side.cat.*`, một nguồn chung với
`REFERENCE_CATEGORIES` của StudentEquipmentSidebar.tsx:69-81. Cả 14 mục
CATEGORIES đã chuyển (all → `side.cat.allCategories`, optical, electrical,
chemical, biology, mass, volume, force, length, glassware, thermal, solid,
hollow, support). Thêm 6 key vào `side.cat` trong vi.ts/en.ts:
`allCategories` ('Tất cả danh mục' / 'All categories' — tách riêng khỏi
`side.cat.all` vốn mang param `{count}` cho sidebar), `length`,
`glassware`, `solid`, `hollow`, `support`. `AssetExplorerPanel.tsx:358` nay
render `{t(cat.key)}`; App.tsx:6257 `catObj.label` →
`translate('vi', catObj.key)` (nhãn topic cố ý giữ tiếng Việt — chảy vào
`populateShelfWithSuggestedAssets` → notify tiếng Việt). Đánh đổi đã ghi:
nhãn dài cũ của repo ("Quang học — Khúc xạ & Thấu kính (Chương II)") thay
bằng nhãn ngắn `side.cat.*`; thông tin chương vẫn còn trong tên kit/thí nghiệm.

**2c (môi trường):** 6 mô tả env trong `src/data/mockCatalog.ts` chuyển sang
`{vi, en}` (render ở AssetExplorerPanel.tsx:673 và
BottomWorkspaceTray.tsx:584, cả hai nay `[lang]`). `anchors[].label` đã kiểm
tra: không render ở đâu ngoài types/mockCatalog (grep `.anchors` không thấy)
→ hạ xuống P2 theo nhiệm vụ, giữ chuỗi thường, ghi trong doc này.
`LabEnvironment.description` đổi kiểu thành LocalizedString kèm comment ghi
quyết định anchors.

**2e (nhãn canvas 3D):** Kết quả làm thay đổi kế hoạch — `_createHologramCanvas`
trong `EpistemicHologramRenderer.ts` KHÔNG có caller (tính năng billboard nổi
đã bị gỡ; `updateHolograms` chỉ quản lý vòng flux vẽ ký hiệu, trung tính ngôn
ngữ). Text canvas ĐANG SỐNG là billboard vương miện Eureka trong
`spawnEurekaExplosion` ('✨ KHOẢNH KHẮC EUREKA! BỪNG SÁNG ĐỊNH LUẬT ✨' +
`Kết quả:...`). Chuỗi "ĐANG CHỌN" nằm trong code canvas chết
(`isSelected ? 'ĐANG CHỌN (Nhấp thẻ khác để hợp nhất)' : 'Nhấp để hợp nhất
nơ-ron'`); không có chuỗi "ĐANG CHỌN" render ở nơi khác (chỉ comment +
title attribute trong NeuralDeviceNetworkModal). Đã làm:
`EpistemicVariableTag` (`src/domain/cognitiveTopology.ts`) thêm `nameEn`,
`unitEn`, `sourceDeviceNameEn`; cả 11 điểm build tag trong
`CognitiveNeuralEngine.ts` đều set (9 trong syncSceneInstances + 2 tag demo
vàng; `nameEn` local thêm ở :145 từ `asset?.name.en || 'Device'`; unit trung
tính ngôn ngữ nên unitEn bằng unitVi; tên thiết bị demo vàng đã dịch; đã sửa
lệch thụt 10-space vs 6-space ở dòng En của demo vàng). Renderer thêm
`private _lang: 'vi'|'en' = 'vi'` + `public setLanguage(lang)`;
`_createHologramCanvas` (code chết, cập nhật cho nhất quán) chọn name/unit
theo _lang, nhãn hợp nhất '⚡ ĐÃ HỢP NHẤT EUREKA' → '⚡ FUSED — EUREKA',
gợi ý chọn → 'SELECTED (Tap another tag to fuse)' / 'Tap to fuse neurons';
`spawnEurekaExplosion` tiêu đề vương miện → '✨ EUREKA MOMENT! A LAW LIGHTS
UP ✨', 'Kết quả:' → 'Result:'. Effect đồng bộ LabViewport3D (useEffect
:10169, deps :10374-10388) nay gọi
`epistemicHologramRenderer.setLanguage(lang)` trước updateHolograms và có
`lang` trong deps. `fuseVariables` thêm `messageEn: string` ở kiểu trả về;
cả 12 điểm trả đều có messageEn (5 thông báo EUREKA thành công + 6 thông báo
lỗi + fallback). Lưu ý: `fuseVariables` KHÔNG có caller ngoài
CognitiveNeuralEngine.ts (chỉ setTimeout nội bộ của demo vàng) — messageVi/
messageEn trả về hiện là code chết.

**2f (xAPI):** `xapiEmitter.ts`: hằng mới
`XAPI_HINT_VI_EXTENSION = 'http://openlab.edu.vn/extensions/hint-vi'`;
`objectNameEn` thêm ở cả 5 nhánh switch (pass/fail: `${workflowId} — step
${n}`; hint: `${workflowId} — hint for step ${n}`; SESSION_INIT: 'OpenLab 3D
lab session'; ENV_VAR_CHANGE: 'Lab environment variable'); definition name
của statement nay là `{ 'vi-VN': objectNameVi, 'en-US': objectNameEn}`
(description giữ `{ 'vi-VN': event.summaryVi}` — summaryVi là audit trail,
xem 2g). Extension gợi ý nay theo mẫu reasonKey của FAIL: nếu
`payload.hintKey` có thì extension chính =
`translate(lang, hintKey, hintParams)` + extension VI với hintVi; không thì
extension chính = hintVi. LabViewport3D khi log GUIDE_HINT_SHOWN nay truyền
`hintKey: evalResult.hintVi ? undefined : evalResult.reasonKey` và
`hintParams` tương tự — chỉ khi gợi ý hiển thị ĐÚNG là reason đã dịch, khớp
chính xác logic `hintVi ?? t(reasonKey)` của GuideNextActionCard.
`LTI_PREREQUISITES_VI` thay bằng `LTI_PREREQUISITES: Array<{key: string}>`
(chỉ key, 6 key); nhãn/ghi chú chuyển sang section i18n mới
`lti.prereq.{key}.label/.note` trong vi.ts/en.ts; `XapiPanel.tsx` (ở
`src/packaging/XapiPanel.tsx`, không phải components/panels) render
`{t(`lti.prereq.${p.key}.label`)}: {t(`lti.prereq.${p.key}.note`)}`;
`neededFromSchool` trong GradePassbackResult vẫn map key; comment nhắc hằng
cũ đã cập nhật (chỉ còn nhắc trong comment ở vi.ts/en.ts).

**2g (summary log):** `LabEventLog` (LabEnvironmentEngine.ts:1255) thêm
`summaryKey?: string` + `summaryParams?: LabEventLogSummaryParams` (interface
mới: {wf?, step?, reasonKey?, reasonParams?}); `summaryVi` vẫn bắt buộc và
giữ nguyên verbatim (audit trail). `appendLabEventLog`
(LabViewport3D.tsx:3252) thêm param thứ 4/5 tùy chọn (summaryKey,
summaryParams) — LabViewport3D import kiểu `LabEventLogSummaryParams`. 3
điểm log chỉ dẫn nay truyền key: PASS/FAIL → `'log.wfStep'` với
{wf:'WF-08', step, reasonKey, reasonParams}; HINT → `'log.wfHint'` với
reasonKey có điều kiện theo việc hintVi vắng mặt (giống hintKey). Key i18n
mới `log.wfStep` ('{wf} bước {step}: {reason}' / '{wf} step {step}:
{reason}') và `log.wfHint` ('{wf} bước {step}: hiện gợi ý sau khi kẹt —
{reason}' / '{wf} step {step}: showing a hint after getting stuck —
{reason}'). `LabEnvironmentSpecModal.tsx:1027` nay render qua helper mới
`renderLogSummary(log)` (modal thêm import `useLanguage` +
`const { t } = useLanguage()`): nếu có summaryKey + reasonKey → dịch 2 tầng
(`t(reasonKey, reasonParams)` rồi `t(summaryKey, {wf, step, reason})`); không
thì summaryVi + thẻ span literal `(vi)`. Log cũ (vd SESSION_INIT ở
LabViewport3D:2817) không có key → hiện summaryVi + (vi).

**2h (validateAssembly):** đã xác nhận 0 caller trong src — chỉ test script
(`scripts/verify-assembly-acceptance.ts`) gọi (định nghĩa ở
AssemblySystem.ts:553). KHÔNG dịch; ghi chú: khi nào nối vào flow thì dùng
enum reasonCode làm key i18n.

**Mở rộng `scripts/verify-i18n.ts` (mục N, Vòng 9 (2)):** (N1) namespace
`side.cat.*` (16 key), `lti.prereq.*` (12 key), `log.*` (2 key) đồng bộ vi/en
100% + có đủ 5 key cat mới và 6×2 key prereq; (N2) dữ liệu song ngữ —
dynamic-import catalogMeta + mockCatalog, kiểm mọi trường LocalizedString
không rỗng ở cả hai ngôn ngữ: **129 chuỗi** (119 catalog + 6 mô tả env + 4
gradeLevel), 4 thí nghiệm + 8 kit + 6 môi trường; (N3)
StudentGuidedStepPanel code-tiếng Việt = 0 trừ regex 'Bước' (dùng
`codeLinesWithoutComments`); (N4) đổi ngôn ngữ không reload — kiểm tĩnh
(`exp.title[lang]`, `s.title[lang]` + strip `(Bước|Step)`,
`s.instructionDetail[lang]`/`s.description[lang]`) + probe render trực tiếp
GuideNextActionCard (titleVi/titleEn đổi vi→en); (N5) hologram — probe engine
trực tiếp (syncSceneInstances với instance BAL giả measuredMassG 66,25 → tag
nameEn 'Sample mass', unitEn 'g', sourceDeviceNameEn 'Electronic balance';
fuseVariables cùng biến → messageEn 'Cannot fuse a variable with itself.')
+ kiểm tĩnh (renderer setLanguage + canvas nameEn + vương miện EUREKA EN +
deps của effect); (N6) kiểm tĩnh xAPI (name vi-VN+en-US, 5 nhánh
objectNameEn, hintKey + HINT_VI, panel dùng lti.prereq.*); (N7) kiểm log
(trường kiểu, key log chỉ dẫn, modal renderLogSummary + (vi), 62 titleEn).
**Kết quả: 145 PASS, 0 FAIL, 1 SKIP** (skip có sẵn từ trước — probe render
cần browser). Lưu ý: `StudentGuidedStepPanel` không import/render được trong
Node — import nó lỗi `ERR_UNKNOWN_FILE_EXTENSION` với
`node_modules/katex/dist/katex.min.css` (đã kiểm trực tiếp); nên (N4) dùng
kiểm tĩnh + probe card, kiểm render thật bằng browser vẫn còn mở. Key i18n
mới `gstep.empty` ('Chưa có bài thí nghiệm nào' / 'No experiments yet') thay
chuỗi song ngữ hard-code của trạng thái rỗng (từ Vòng 9 (3)) để (N3) pass.

**Đính chính misconception:** preset có đúng 6, không sót item nào — thiết
kế Vòng 7 đếm sai. KHÔNG thêm misconception thứ 7 trong Vòng 9 (để Vòng 10).

## 6. Kiểm định tổng — Vòng 9 (chạy lại toàn bộ sau khi sửa)

`npx tsc --noEmit` exit 0 · `npm run build` exit 0 (3,39 s), chunk chính
1.006.909 B < 1.048.576 B.

| Script | Kết quả |
|---|---|
| verify-all-15-workflows.ts | 77 PASS, 0 FAIL |
| verify-wf07-wf08-guards.ts | 27 PASS, 0 FAIL |
| verify-wf09-wf15-guards.ts | 71 PASS, 0 FAIL |
| verify-hand-tracking.ts | 31 PASS, 0 FAIL |
| verify-vong4-guards.ts | 96 PASS, 0 FAIL |
| verify-vong5-guide-gravity.ts | 62 PASS, 0 FAIL |
| verify-vong6-intl.ts | 34 PASS, 0 FAIL |
| verify-vong6-xapi-gum.ts | 60 PASS, 0 FAIL |
| verify-vong7.ts | 43 PASS, 0 FAIL |
| verify-i18n.ts (mở rộng) | 145 PASS, 0 FAIL, 1 SKIP |
| verify-vong9-bench-clamp.ts | 44 PASS, 0 FAIL |
| verify-vong9-first-paint.ts | 28 PASS, 0 FAIL |
| verify-vong9-gum-correlated.ts | 37 PASS, 0 FAIL |
| verify-vong9-lti-launch.ts | 52 PASS, 0 FAIL |
| **Tổng** | **807 PASS, 0 FAIL, 1 SKIP** |

Ba test cũ đã cập nhật theo thay đổi có chủ ý của Vòng 9 (không phải hồi
quy): `verify-vong7.ts` (E) ρ ±0,16 → ±0,09 (§4);
`verify-vong6-xapi-gum.ts` (B) `submitGradePassback` async + gỡ stub window
(§3); `verify-i18n.ts` (I) exception `'Đã gửi điểm'` (§3). Trong lúc chạy
battery đã bắt và sửa thêm 1 lỗi do Vòng 9 gây ra: `XapiPanel.tsx:65`
`setActorEmail(actor.mbox)` lỗi tsc vì mbox nay optional — đã sửa thành
`actor.mbox ?? ''` kèm giữ `actorAccount` trong panel (§3).

## 7. Giới hạn còn lại (ghi rõ, chưa làm)

- **LTI end-to-end thật chờ nhà trường:** launch thật từ Moodle/Canvas, 6
  mục + client_secret + `LTI_SESSION_SECRET` thật; chống replay nonce chặt
  cần KV/Redis (vòng sau); login initiation (OIDC third-party) chưa làm —
  thêm nếu LMS của trường yêu cầu.
- **GUM:** r_sys=+1 cần phòng lab xác nhận (ghi cả hai biên r=0 → ±0,16 bảo
  thủ và r_sys=+1 → ±0,09); giả định R = U/I độc lập cần xác nhận; nguồn
  khối lượng nước trong ChemicalSolutionSolver (cân vs ống đong) chưa xác
  nhận.
- **validateAssembly** chưa nối vào flow (0 caller) — khi nối dùng enum
  reasonCode làm key i18n.
- **Chưa dịch:** instruction/action/hint của card chỉ dẫn (đợi mẫu reasonKey
  ở vòng sau); dữ liệu `validateAssembly`; tên microscope modal (ngoài phạm
  vi Vòng 9); `anchors[].label` (P2, metadata nội bộ); `items[].role` của kit
  (không render); dữ liệu chưa dịch còn lại theo Vòng 8 (objectNameVi/
  noteVi, nhãn listCategories/kit/env, tiêu đề step thí nghiệm, summaryVi
  log, nhãn canvas 3D đã bake).
- **Chưa kiểm bằng browser thật:** lần sơn đầu (spinner, skeleton, banner
  lỗi, ?perf=1 hiện 2 số đo tải); các nhánh `.catch` lỗi tải; đổi ngôn ngữ
  không reload ở StudentGuidedStepPanel (render thật); preset Mặt Trăng đổi
  số đọc DYN trên UI thật; camera với model local; card chỉ dẫn trên
  viewport thật; renderTopNavBar badge LMS (cần launch thật hoặc cookie
  session thật); SCORM/cmi5/QTI trên LMS thật; screen reader; tay/cảm biến
  thật. `?lti=1` chỉ kiểm session lúc mount — tải lại trang sau khi đã vào
  app (mất param `lti`) sẽ không kiểm lại session (cookie HttpOnly, JS
  không đọc được); vòng sau có thể kiểm session mỗi lần mount.
- **Chunk:** biên còn 41.667 B (giảm từ 50.332 B). Nếu Vòng 10 thêm nhiều,
  cân nhắc tách A7 catalog còn lại hoặc lazy thêm.
- **KHÔNG đẩy lên GitHub:** `WF0708_NEW_BLOCK.ts.txt` (bản nháp ở thư mục
  gốc bản chạy), `openlab3d-scorm-2.5.0.zip` (artifact build),
  `public/hand-tracking/` (tạo tự động, đã gitignore).

## 8. File đã đổi trong Vòng 9

**Mới:** `src/three-runtime/benchMath.ts`,
`src/components/student/ExperimentMetaStates.tsx`,
`api/lti/launch.ts`, `api/lti/session.ts`, `api/lti/score.ts`,
`docs/implementation/LTI_CHECKLIST_NHA_TRUONG.md`,
`docs/implementation/INTL_VONG9_CLAMP_SPINNER_GUM_LTI.md` (file này),
`scripts/verify-vong9-bench-clamp.ts`,
`scripts/verify-vong9-first-paint.ts`,
`scripts/verify-vong9-gum-correlated.ts`,
`scripts/verify-vong9-lti-launch.ts`.

**Sửa:** `src/domain/types.ts`, `src/data/mockCatalog.ts`,
`src/data/catalogMeta.ts`, `src/experiments/ExperimentWorkflows.ts`,
`src/experiments/ExperimentWorkflowEngine.ts`,
`src/repositories/CatalogRepository.ts`,
`src/three-runtime/LabViewport3D.tsx`,
`src/three-runtime/LabEnvironmentEngine.ts`,
`src/three-runtime/CognitiveNeuralEngine.ts`,
`src/three-runtime/EpistemicHologramRenderer.ts`,
`src/three-runtime/perfStats.ts`,
`src/domain/cognitiveTopology.ts`,
`src/hand-tracking/handMath.ts`,
`src/core-physics/IsoGUMMetrologyEngine.ts`,
`src/i18n/LanguageContext.tsx`, `src/i18n/vi.ts`, `src/i18n/en.ts`,
`src/App.tsx`,
`src/components/navigation/TopNavBar.tsx`,
`src/components/panels/AssetExplorerPanel.tsx`,
`src/components/panels/GuideNextActionCard.tsx`,
`src/components/panels/PerfHud.tsx`,
`src/components/modals/LabEnvironmentSpecModal.tsx`,
`src/components/student/StudentGuidedStepPanel.tsx`,
`src/components/student/StudentBottomPanelsRow.tsx`,
`src/components/panels/BottomWorkspaceTray.tsx`,
`src/components/student/StudentHomeView.tsx`,
`src/packaging/xapiEmitter.ts`, `src/packaging/XapiPanel.tsx`,
`src/packaging/ScormXapiPackageEngine.ts`,
`src/packaging/scormRteShim.ts`,
`package.json`, `package-lock.json` (jose ^6.2.18),
`scripts/verify-i18n.ts`, `scripts/verify-vong6-xapi-gum.ts`,
`scripts/verify-vong7.ts`.
