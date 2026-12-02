# Vòng 10 — Ngộ nhận thứ 7 (TARE) · Dữ liệu hướng dẫn · Session LTI · Login initiation + nonce

Bản sao chạy thử: `~/workspace/openlab-3d-v250-run` (v2.5.0 + Vòng 1–9).
Thứ tự làm: (1) misconception thứ 7 → (3) dữ liệu hướng dẫn → (4) session LTI
khi tải lại → (2) login initiation + nonce. Chỉ sửa file local + kiểm định;
KHÔNG merge, KHÔNG tạo PR.

## (1) Misconception thứ 7 — `balance_no_tare` (chọn (a) TARE, loại (b) meniscus)

- Trigger mới `'balance_no_tare'` vào union `triggerCondition`
  (`src/domain/cognitiveTopology.ts:80`, thành 7 giá trị).
- Entry preset mới cuối `SOCRATIC_MISCONCEPTIONS_PRESET`
  (`MISCONCEPTION_BALANCE_NO_TARE`, sau `MISCONCEPTION_CYLINDER_DROP_HEAVY`):
  hỏi vì sao số trên cân khi cốc rỗng + mẫu chưa phải khối lượng mẫu
  (gợi ý `m_tịnh = m_tổng − m_bì`, WF-01 s3 đã dùng công thức này); 3 options,
  đúng 1 option (`t_opt2`: bấm TARE khi chỉ có vật chứa trên đĩa, đợi về
  0.00 g rồi mới cho mẫu vào); insight: cân đo tổng lực nén lên loadcell,
  không tare thì sai số hệ thống bằng đúng khối lượng bì (vd cốc ~85 g).
- Điểm phát hiện runtime đầu tiên có thật (6 mục cũ vẫn 0 caller):
  hàm pure `detectBalanceNoTare(instances)` (export, `CognitiveNeuralEngine.ts:49`):
  có BAL visible && `measuredMassG > 10` (ngưỡng khớp guard WF-01 s2) &&
  `(tareOffsetG ?? 0) <= 0` (chưa từng bấm TARE) && có instance
  `attachedToInstanceId === balance.instanceId` &&
  `attachmentSlot === 'balance-pan'`. Gọi từ cuối `syncSceneInstances`
  (`:524-525`), chỉ trigger khi chưa từng kích hoạt.
- Chống kích hoạt lặp: `private _firedMisconceptions = new Set<string>()`
  (`:80`); mỗi condition tối đa 1 lần/mount (singleton tạo mới mỗi lần tải
  trang nên tự reset; engine không có hook startWorkflow).
- KHÔNG chạm: guard WF-01/WF-04, `reconcileCumulativeLabMeasurements`,
  `handleUpdateInstanceTransform`.
- Sửa theo: `verify-all-formulas-and-stages.ts:282-283` (6 → 7),
  `verify-vong7-scorm-tmp.ts:181-186` (2 assertion đếm 6 → 7),
  `generate-qti-items.ts` (chỉ comment header 6 → 7, logic vòng lặp tự cân
  bằng). Chạy lại generator: đủ 7 file XML trong `scripts/output/qti/`
  (mới `MISCONCEPTION_BALANCE_NO_TARE.xml`, 4.365 byte, `correctResponse`
  = id option đúng). Thư mục này KHÔNG bị gitignore (`.gitignore` chỉ có
  `pipeline_output/`) nên file mới được commit cùng.
- Modal Socrates chưa i18n (render trực tiếp `hazardTitleVi…`,
  `SocraticTutorModal.tsx:60-110`) — KHÔNG dịch ở Vòng 10, vòng sau.
- Test mới `scripts/verify-vong10-misconception7.ts`: **26 PASSED**.

## (3) Dữ liệu hướng dẫn chưa dịch (WF-08, mẫu reasonKey Vòng 7)

- Thêm trường song song (không phát minh mẫu mới):
  `WorkflowStepSpec` (`ExperimentWorkflows.ts:15-43`):
  `instructionKey?`/`instructionParams?`, `actionKey?`/`actionParams?`,
  và trong kiểu trả về của guard: `hintKey?`/`hintParams?`;
  `ARNeuralRecommendation` (`ExperimentWorkflowEngine.ts:39-55`):
  8 trường tương ứng + `rhoHintKey?`/`rhoHintParams?`;
  `GuideNextAction` (`GuideNextActionCard.tsx:32-46`): 8 trường tương ứng.
- Điền cho 3 bước WF-08: `instructionKey` `guide.wf08.s1/s2/s3.instruction`,
  `actionKey` `guide.wf08.s1/s2/s3.action` (số đã cố định trong đề bài nên
  key tĩnh, không params); `hintKey` vào mọi guard return có `hintVi`.
- **Lệch thiết kế (ghi rõ):** thiết kế đếm 7 hint key / 15 key tổng — thực tế
  WF-08 có **10 chuỗi hint khác nhau** (thiết kế bỏ sót `s2c` 'Vặn ốc vi chỉnh…'
  và `s3f` 'Kiểm tra lại ốc vi chỉnh…'; return s3 thiếu đòn bẩy tái dùng
  `hint.s2a` vì chuỗi giống hệt s2). Tổng key mới: 3 instruction + 3 action +
  10 hint + 1 `passedHint` + 1 `rhoHint` = **18 key**.
- `guide.passedHint` ('Thao tác chuẩn xác!' / 'Correct — nicely done!'):
  engine trả `hintKey = 'guide.passedHint'` khi guard pass (song song với
  `hintVi` ở `getARNeuralRecommendation`); card vẫn hiện lý do pass đã dịch
  qua `reasonKey` khi chưa kẹt (giữ đúng hành vi hiện tại — card không dùng
  `rec.hintVi`).
- `guide.wf01.rhoHint` + params `{vU, v, vRel, mU, m, mRel}` cho
  `rhoHintSuffix` (chỉ WF-01 s4); số truyền qua params, không hard-code trong
  bản dịch. **Ghi chú:** params mang số định dạng vi-VN (dấu phẩy) theo chuỗi
  gốc nên bản en vẫn hiện dấu phẩy — vòng sau localize params.
- `scientificConceptVi` s1–s3 KHÔNG dịch (P3): không render ở card, không có
  consumer nào khác.
- Chuỗi chết `'Hoàn thành WF-08'` (`LabViewport3D.tsx:10093`) đã xóa
  (nhánh completed render `t('guide.completedTitle')`); bỏ exception đó khỏi
  `verify-i18n.ts` (mục `LabViewport3D.tsx`).
- Dây nối (đúng 3 điểm đã nối `reasonKey`): (1) data 3 bước WF-08 + guard
  return; (2) `getARNeuralRecommendation` copy key từ step/guard;
  (3) `refreshGuidePilot` truyền 8 trường sang card. Card render theo thứ tự:
  `actionKey ? t(actionKey) : actionVerbVi`;
  `instructionKey ? t(instructionKey) : instructionVi`;
  hint: `hintKey ? t(hintKey) : (hintVi ?? (reasonKey ? t(reasonKey) : null))`,
  cộng thêm `rhoHintKey` sau hint đã dịch khi có. `hintKey`/`rhoHintKey` chỉ
  truyền khi hint được phép hiện (kẹt) — giữ đúng ngưỡng hiện hint.
- Bản EN dịch tay, thuật ngữ "đòn bẩy" → lever, "lỗ treo" → hanging hole,
  "mô-men" → moment (theo SGK KHTN 8).
- Kiểm chứng: mở rộng `verify-i18n.ts` — (N8) data-level (3 bước ×
  instruction/action vi-tái-hiện + en-sạch; 11 trường hợp guard → hintKey có
  mặt, vi tái hiện, en sạch; `passedHint` + `rhoHint`); (N9) probe render
  card đầy đủ key ở vi/en, bản en không chứa ký tự Việt.
  `verify-i18n.ts`: **199 PASSED, 0 FAILED, 1 SKIPPED** (trước Vòng 10: 145).

## (4) Session LTI khi tải lại trang

- Server: thêm `expiresAt: string | null` vào `LtiSessionResponse`
  (`api/lti/session.ts`) — lấy từ `payload.exp` của session JWT (giây → ISO);
  `verifyLtiSession` đã trả cả payload nên chỉ map thêm 1 trường.
  401 → `expiresAt: null`.
- SPA: cờ `localStorage` `ol3d_lti_session_v1` = JSON `{v: 1, expiresAt}` —
  chỉ chứa thời hạn, KHÔNG chứa tên/sub/email/PII. Ghi cờ sau launch thành
  công; đọc cờ lúc mount: `?lti=1` → hành vi cũ; ngược lại, cờ còn hạn
  (trừ 60 s đệm) → GET `/api/lti/session`; cờ hết hạn → xóa cờ, không fetch;
  không có cờ → không fetch.
- Kết quả fetch (nhánh khôi phục): 200 + `authenticated: true` →
  `setLtiSession` (badge hiện lại) + KHÔNG prefill lại actor xAPI (đã prefill
  ở lần launch đầu, đã lưu `ol3d_xapi_actor_v1`); 401 → xóa cờ,
  `setLtiSession(null)`, notify key `lti.sessionExpired`
  ('Phiên LMS đã hết hạn — mở lại bài từ LMS' /
  'LMS session expired — relaunch the activity from your LMS'); thống nhất
  cả hai nhánh đều notify khi 401 (nhánh launch trước đây im lặng).
  Lỗi mạng → giữ cờ + trạng thái cũ, thử lại 1 lần sau 10 s; lần 2 vẫn lỗi
  thì dừng, không spam.
- Nút "Ngắt kết nối LMS" trong `XapiPanel` (chỉ hiện khi đang kết nối):
  xóa cờ + `setLtiSession(null)` + notify `lti.disconnected`. Cookie HttpOnly
  không xóa được từ JS — ghi rõ trong UI/code: cookie tự hết hạn sau 4 giờ,
  server vẫn từ chối khi hết hạn; nút chỉ ẩn badge + dừng tự kiểm.
- **Lệch thiết kế (ghi rõ, để test được):** logic thuần tách ra module mới
  `src/packaging/ltiSessionRestore.ts` (`read/write/clearLtiSessionFlag`,
  `decideLtiSessionAction`, `createLtiSessionChecker`); effect trong `App.tsx`
  chỉ còn là lớp nối dây mỏng. Rủi ro bảo mật ghi trong doc + comment code:
  cờ chỉ là gợi ý UI; mọi quyết định xác thực/chấm điểm vẫn dựa vào cookie
  HttpOnly verify ở server; actor xAPI chỉ prefill từ response của
  `/api/lti/session` (đã verify server), không bao giờ từ cờ.
- Test mới `scripts/verify-vong10-lti-session.ts` (mock fetch + mock
  localStorage, fake timer): **26 PASSED** — (a) cờ + 200 → khôi phục + ghi
  lại cờ; (b) cờ + 401 → xóa cờ + onExpired; (c) không cờ → không fetch;
  (d) cờ hết hạn/sắp hết/không hợp lệ → không fetch + xóa cờ;
  (e) lỗi mạng → đúng 2 lần fetch, đúng 1 lần thử lại sau 10 s, cờ còn
  nguyên; (f) `?lti=1` + 401 → notify; (g) server trả `expiresAt` đúng exp.

## (2) LTI login initiation + chống replay nonce (làm cuối)

- Mới `api/lti/login.ts` (GET): validate `iss === LTI_ISSUER` (sai → 400),
  `login_hint` bắt buộc, `target_link_uri` bắt buộc + allowlist
  `https://openlab-3d.vercel.app/` (chống open-redirect), `client_id` gửi
  thêm thì đối chiếu `LTI_CLIENT_ID` (lệch → 400); sinh `state`/`nonce`
  32 byte ngẫu nhiên (`crypto.randomBytes`, built-in); cookie state JWT HS256
  (`api/lti/ltiState.ts`: `signLtiState`/`verifyLtiState`, exp 600 s,
  HttpOnly, Secure, SameSite=None, Path=/api/lti, Max-Age=600); redirect 302
  với đúng 9 tham số (`response_type=id_token`, `response_mode=form_post`,
  `scope=openid`, `client_id`, `redirect_uri` hằng số `.../api/lti/launch`,
  `login_hint` nguyên văn, `lti_message_hint` chỉ khi có, `state`, `nonce`,
  `prompt=none`); authorization endpoint ưu tiên `LTI_AUTH_URL`, rồi
  discovery `{iss}/.well-known/openid-configuration` cache bộ nhớ 1 giờ
  (mẫu cache `launch.ts:104-147`), cả hai không có → 500.
- `api/lti/ltiError.ts` mới: helper dùng chung tách từ `launch.ts`
  (`LtiRequest`/`LtiResponse`, `errorPage`/`sendHtml` song ngữ,
  `parseCookies`/`getCookieHeader`); `launch.ts`/`session.ts` dùng chung.
- Đóng lỗ hổng state ở `launch.ts` (bước 6b, trước khi ký session): cookie
  `ol3d_lti_state` có mặt → verify HS256 + đối chiếu state (form) và nonce
  (payload), lệch/hết hạn → 401, khớp → xóa cookie dùng 1 lần; cookie vắng
  (launch trực tiếp) → GIỮ hành vi cũ + log
  `launch without login-initiation state`.
- Chống replay nonce bằng Vercel KV (`api/lti/ltiNonceKv.ts`, fetch REST trực
  tiếp, không thêm `@vercel/kv`): `POST {KV_REST_API_URL}`, header Bearer,
  body `["SET", "lti:nonce:{nonce}", "1", "NX", "EX", ttl]`, timeout 3 s;
  trả null → replay → 401. TTL = min(exp_token − now, 600) s (exp vắng → 300).
  Chèn vào `launch.ts` bước 6, SAU `jwtVerify` + SAU kiểm `deployment_id`,
  TRƯỚC khi ký session. Fallback: KV chưa cấu hình → KHÔNG chặn launch,
  hành vi Vòng 9 + `console.error` mỗi lần; KV đã cấu hình nhưng lỗi/timeout
  → CHẶN (502); ngoại lệ fail-open duy nhất `LTI_NONCE_FAIL_OPEN=1`
  (mặc định fail-closed), mỗi lần fail-open phải `console.error`.
  Lớp bổ sung: cookie state 1 lần; giới hạn ghi rõ — Safari ITP có thể chặn
  cookie SameSite=None trong iframe → rơi về cửa sổ thời hạn token; KV vẫn
  là lớp chính.
- Cập nhật `docs/implementation/LTI_CHECKLIST_NHA_TRUONG.md`: §5 Login
  initiation URL → `/api/lti/login`; §6 thêm `LTI_AUTH_URL`,
  `KV_REST_API_URL`, `KV_REST_API_TOKEN`, `LTI_NONCE_FAIL_OPEN` (tùy chọn);
  §7 mục 1 ("đã có KV + cookie 1 lần; chỉ còn cửa sổ replay khi KV chưa cấu
  hình VÀ launch trực tiếp không qua login initiation"), mục 5 ("login
  initiation đã có — chờ LMS cấu hình").
- Test mới `scripts/verify-vong10-lti-login-nonce.ts` (RSA tự sinh, JWKS stub,
  mock fetch KV + discovery): **43 PASS**. `verify-vong9-lti-launch.ts`:
  **52 PASS** không đổi.

## Sửa tồn đọng phát hiện khi kiểm định Vòng 10

- `verify-vong7-scorm-tmp.ts` 39 PASS / 1 FAIL từ trước (tồn đọng Vòng 9):
  `submitGradePassback` đã async từ Vòng 9 (fetch thật khi có `window`) nhưng
  script gọi đồng bộ (thiếu `await`) và mock `window` nên hàm đi nhánh fetch
  rồi trả `failed`. Sửa: thêm `await` + gỡ mock `window` trước mục (G)
  (mục cuối, không ảnh hưởng gì sau đó) → **40 PASS, 0 FAIL**.

## Kiểm định toàn bộ (tự chạy lại trong run copy)

| Lệnh | Kết quả |
|---|---|
| `npx tsc --noEmit` | exit 0 |
| `npm run build` | exit 0 (2,81 s); chunk chính **1.008.184 B** < 1.048.576 B (dư 40.392 B) |
| `verify-all-15-workflows` | 77 PASSED |
| `verify-wf07-wf08-guards` | 27 PASSED |
| `verify-wf09-wf15-guards` | 71 PASSED |
| `verify-hand-tracking` | 31 PASSED |
| `verify-vong4-guards` | 96 PASSED |
| `verify-vong5-guide-gravity` | 62 PASSED |
| `verify-vong6-intl` | 34 PASSED |
| `verify-vong6-xapi-gum` | 60 PASSED |
| `verify-vong7` | 43 PASSED |
| `verify-i18n` | 199 PASSED, 0 FAILED, 1 SKIPPED |
| `verify-vong9-bench-clamp` | 44 PASSED |
| `verify-vong9-first-paint` | 28 PASSED |
| `verify-vong9-gum-correlated` | 37 PASSED |
| `verify-vong9-lti-launch` | 52 PASSED |
| `verify-all-formulas-and-stages` | 0 issues (100% clean) |
| `verify-vong7-scorm-tmp` | 40 PASSED |
| `verify-vong10-misconception7` (mới) | 26 PASSED |
| `verify-vong10-lti-session` (mới) | 26 PASSED |
| `verify-vong10-lti-login-nonce` (mới) | 43 PASSED |

**Tổng: 996 PASS, 0 FAIL, 1 SKIP.**

## File đã đổi (Vòng 10)

Mới (9): `api/lti/login.ts`, `api/lti/ltiError.ts`, `api/lti/ltiState.ts`,
`api/lti/ltiNonceKv.ts`, `src/packaging/ltiSessionRestore.ts`,
`scripts/verify-vong10-misconception7.ts`,
`scripts/verify-vong10-lti-session.ts`,
`scripts/verify-vong10-lti-login-nonce.ts`,
`scripts/output/qti/MISCONCEPTION_BALANCE_NO_TARE.xml`
(6 file XML QTI còn lại được generator chạy lại — nội dung không đổi).
Sửa (16): `api/lti/launch.ts`, `api/lti/session.ts`,
`src/domain/cognitiveTopology.ts`, `src/domain/CognitiveNeuralEngine.ts`,
`src/experiments/ExperimentWorkflows.ts`,
`src/experiments/ExperimentWorkflowEngine.ts`,
`src/components/panels/GuideNextActionCard.tsx`,
`src/three-runtime/LabViewport3D.tsx`, `src/App.tsx`,
`src/i18n/vi.ts`, `src/i18n/en.ts`, `src/packaging/XapiPanel.tsx`,
`scripts/generate-qti-items.ts`, `scripts/verify-all-formulas-and-stages.ts`,
`scripts/verify-vong7-scorm-tmp.ts`, `scripts/verify-i18n.ts`,
`docs/implementation/LTI_CHECKLIST_NHA_TRUONG.md`.
KHÔNG đẩy: `WF0708_NEW_BLOCK.ts.txt` (bản nháp ở gốc run copy),
`public/hand-tracking/` (generated), `openlab3d-scorm-2.5.0.zip` (build artifact).

## Giới hạn / chưa xong (ghi rõ)

- Login initiation + KV **chưa kiểm chứng end-to-end — cần LMS thật**
  (Moodle/Canvas của nhà trường): launch thật qua iframe, KV thật trên
  Vercel. Chưa tạo KV resource: `KV_REST_API_URL`/`KV_REST_API_TOKEN` chưa có
  trên Vercel — tới khi tạo, launch vẫn chạy ở chế độ fallback Vòng 9
  (cửa sổ replay = thời hạn id_token) khi launch trực tiếp.
- 6 misconception cũ vẫn chưa có điểm phát hiện runtime (chỉ mục thứ 7 có).
- Modal Socrates chưa dịch EN; (b) meniscus để vòng sau.
- `rhoHint` params mang số định dạng vi-VN — bản en vẫn hiện dấu phẩy.
- Chưa thử trên UI thật: card hướng dẫn bản EN, nút ngắt kết nối LMS,
  badge khôi phục sau tải lại, modal Socrates khi cân chưa tare.
- SCORM/cmi5/QTI chưa kiểm chứng trên LMS thật (không có LMS).
