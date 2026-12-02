# Checklist LTI 1.3 Advantage — Những gì nhà trường (quản trị LMS) cần cung cấp

> OpenLab 3D — Vòng 9 (5) + Vòng 10 (2): LTI backend (`api/lti/launch.ts`,
> `api/lti/login.ts`, `api/lti/session.ts`, `api/lti/score.ts` + helper dùng
> chung `api/lti/ltiError.ts`, `api/lti/ltiState.ts`, `api/lti/ltiNonceKv.ts`). Tài liệu này là danh sách duy nhất nhà trường cần điền đủ
> trước khi bật launch thật. Không có giá trị thật nào được ghi trong repo.

## 1. Thông tin LMS — xác nhận trước

| # | Mục | Ghi chú |
|---|-----|---------|
| 1 | **Tên LMS + phiên bản** | Moodle (vd 4.x) / Canvas / khác + phiên bản cụ thể. LTI 1.3 Advantage yêu cầu LMS hỗ trợ LTI 1.3 (Moodle ≥ 3.10, Canvas hiện hành). |
| 2 | **Người liên hệ kỹ thuật LMS** | Họ tên, email, số điện thoại — người có quyền đăng ký External Tool / LTI Advantage trên LMS và cấp client_secret. |

## 2. 6 mục bắt buộc (đăng ký tool trên LMS)

| # | Biến môi trường | Nhà trường cung cấp | Ví dụ dạng |
|---|-----------------|---------------------|------------|
| 1 | `LTI_ISSUER` | Issuer (iss) của LMS | `https://lms.truong.edu.vn` |
| 2 | `LTI_CLIENT_ID` | Client ID của OpenLab 3D đã đăng ký trên LMS | chuỗi do LMS cấp |
| 3 | `LTI_DEPLOYMENT_ID` | Deployment ID gắn tool với khóa học/lớp | chuỗi do LMS cấp |
| 4 | `LTI_JWKS_URL` | URL public keyset (JWKS) của LMS | `https://lms.truong.edu.vn/mod/lti/certs.php` (Moodle) |
| 5 | `LTI_LINEITEM_URL` (fallback) | URL Assignment and Grade Services (lineitem) | URL do LMS cấp trong launch; mục này chỉ là fallback khi claim launch không có lineitem |
| 6 | `LTI_TOKEN_ENDPOINT_URL` | URL token endpoint OAuth2 (client credentials) của LMS | `https://lms.truong.edu.vn/mod/lti/token.php` (Moodle) |

**Lưu ý lineitem_url:** backend ưu tiên lấy `lineitem_url` từ claim
`https://purl.imsglobal.org/spec/lti-ags/claim/endpoint` trong id_token của từng
lần launch; `LTI_LINEITEM_URL` chỉ là fallback khi claim không có. Nhà trường
vẫn cần cung cấp để dự phòng.

## 3. Secret — nhạy cảm, KHÔNG gửi qua chat/email thường

| Biến | Yêu cầu |
|------|---------|
| `LTI_CLIENT_SECRET` | Secret OAuth2 client credentials do LMS cấp. **Nhạy cảm**: chỉ nhập trực tiếp vào Environment Variables trên Vercel (Project Settings → Environment Variables), không commit, không log, không gửi kèm tài liệu này. |
| `LTI_SESSION_SECRET` | **Tự sinh**, không phải do LMS cấp: chuỗi ngẫu nhiên 32+ byte (vd `openssl rand -base64 48`), nhập vào Vercel như trên. Dùng để ký session JWT HS256 của OpenLab 3D (exp 4 giờ). Lộ secret này = kẻ khác có thể giả session — phải xoay (rotate) ngay nếu nghi lộ. |

## 4. Quyền AGS (Assignment and Grade Services) — phải bật trên LMS

Khi đăng ký tool, bật đủ scope:

- [ ] `https://purl.imsglobal.org/spec/lti-ags/scope/lineitem` — đọc lineitem
  (tên đầy đủ trong LMS có thể hiển thị là `agslineitem`)
- [ ] `https://purl.imsglobal.org/spec/lti-ags/scope/score` — ghi điểm
  (tên đầy đủ trong LMS có thể hiển thị là `agsscore`)

Nếu thiếu scope score: ghi điểm trả về `403 missing-scope` (xem `api/lti/score.ts`).
Nếu lineitem sai: trả về `404 bad-lineitem`.

## 5. URL launch của tool (cấu hình trên LMS)

| Mục | Giá trị |
|-----|---------|
| Tool URL / Launch URL | `https://openlab-3d.vercel.app/api/lti/launch` |
| Login initiation URL (OIDC, nếu LMS hỏi) | `https://openlab-3d.vercel.app/api/lti/login` (Vòng 10 (2): endpoint GET riêng — nhận `iss`, `login_hint`, `target_link_uri`, sinh `state`/`nonce`, redirect 302 tới authorization endpoint của LMS) |
| Redirect URI (nếu LMS hỏi) | `https://openlab-3d.vercel.app/api/lti/launch` |
| Public keyset URL của tool (nếu LMS hỏi) | Chưa có — OpenLab 3D hiện chỉ xác thực chiều LMS → tool (JWKS của LMS); tool chưa ký launch đi (không cần keypair của tool ở vòng này). |

Sau launch thành công, tool redirect về `https://openlab-3d.vercel.app/?lti=1`
và set cookie session `ol3d_lti_session` (HttpOnly, Secure, SameSite=None,
Max-Age 4 giờ).

## 6. Danh sách đầy đủ biến môi trường trên Vercel

```
LTI_ISSUER=
LTI_CLIENT_ID=
LTI_DEPLOYMENT_ID=
LTI_JWKS_URL=
LTI_TOKEN_ENDPOINT_URL=
LTI_LINEITEM_URL=            # fallback
LTI_CLIENT_SECRET=           # NHẠY CẢM — chỉ nhập trên Vercel
LTI_SESSION_SECRET=          # tự sinh 32+ byte — chỉ nhập trên Vercel
LTI_AUTH_URL=                # Vòng 10 (2): authorization endpoint của LMS cho login initiation (vd https://lms.truong.edu.vn/mod/lti/auth.php); nếu để trống, tool tự discovery {LTI_ISSUER}/.well-known/openid-configuration
KV_REST_API_URL=             # Vòng 10 (2): URL REST của Vercel KV (Upstash Redis) — chống replay nonce; chưa có thì launch vẫn chạy nhưng cửa sổ replay = thời hạn id_token (xem mục 7.1)
KV_REST_API_TOKEN=           # Vòng 10 (2): token REST của Vercel KV — NHẠY CẢM, chỉ nhập trên Vercel
LTI_NONCE_FAIL_OPEN=         # Vòng 10 (2, tùy chọn): chỉ đặt =1 tạm thời khi KV sự cố kéo dài (mặc định vắng = fail-closed, KV lỗi thì chặn launch 502)
```

## 7. Hạn chế đã biết (đọc trước khi nghiệm thu)

1. **Chống replay nonce — đã có KV + cookie 1 lần (Vòng 10 (2)):** nonce
   được ghi vào Vercel KV bằng `SET NX EX` (ghi lần 2 → replay → 401) và
   cookie `ol3d_lti_state` dùng một lần đối chiếu state/nonce khi launch đi
   qua login initiation. Chỉ còn cửa sổ replay khi KV chưa cấu hình VÀ
   launch trực tiếp không qua login initiation — khi đó cửa sổ replay =
   thời hạn của id_token (thường vài phút). Tạo KV resource trên Vercel và
   nhập `KV_REST_API_URL` / `KV_REST_API_TOKEN` để đóng nốt cửa sổ này.
   Giới hạn: Safari ITP có thể chặn cookie SameSite=None trong iframe →
   rơi về cửa sổ thời hạn token; KV vẫn là lớp chống replay chính.
2. **Chưa kiểm chứng với LMS thật:** kiểm chứng hiện tại chỉ là test với JWKS
   stub + token giả trong `scripts/verify-vong9-lti-launch.ts` (xem mục 8).
   Cần một lần launch thật từ Moodle/Canvas của nhà trường để xác nhận issuer,
   claim `deployment_id`, claim roles/context và AGS endpoint thực tế.
3. **Chỉ hỗ trợ chữ ký RS256/RS384/RS512** cho id_token (chuẩn LTI 1.3).
4. **Grade passback frontend chưa nối:** stub `submitGradePassback` trong
   `src/packaging/xapiEmitter.ts` vẫn trả `not-configured`; việc nối nó sang
   `POST /api/lti/score` do người khác làm sau (không thuộc vòng này).
5. **Login initiation (OIDC third-party initiation) — đã có (Vòng 10 (2)),
   chờ LMS cấu hình:** endpoint `GET /api/lti/login` nhận `iss`,
   `login_hint`, `target_link_uri`, sinh `state`/`nonce` ngẫu nhiên, set
   cookie `ol3d_lti_state` dùng một lần rồi redirect 302 tới authorization
   endpoint của LMS (ưu tiên `LTI_AUTH_URL`, nếu không có thì discovery
   `{iss}/.well-known/openid-configuration`). Nhà trường nhập Login
   initiation URL ở mục 5 và `LTI_AUTH_URL` (mục 6) trên Vercel.

## 8. Kiểm chứng đã chạy (chưa có LMS thật)

```bash
npx tsx scripts/verify-vong9-lti-launch.ts
npx tsx scripts/verify-vong10-lti-login-nonce.ts
```

Test sinh cặp khóa RSA, JWKS stub trong bộ nhớ, ký token giả đúng claims rồi
gọi trực tiếp handler launch/score (không cần server, không cần LMS):
302 + Set-Cookie khi đúng; 401 khi sai iss / hết exp / sửa chữ ký;
403 khi sai deployment_id; 502 khi JWKS chết và chưa có key cache;
score POST đúng body AGS khi có cookie; 401 khi thiếu cookie.
Đây là kiểm chứng tối đa khi chưa có LMS — không thay thế một lần launch thật.
