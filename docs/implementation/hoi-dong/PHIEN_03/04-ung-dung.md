# BÁO CÁO 04 — AI ỨNG DỤNG ĐÓNG GÓP (Hội đồng AI OpenLab 3D, Phiên 03)

**Ngày đánh giá:** 2026-11-27 (tối, giờ Việt Nam)
**Vai trò:** AI Ứng dụng đóng góp — điều lệ `docs/implementation/HOI_DONG_AI_OPENLAB.md` §1.4
**Ngôn ngữ:** tiếng Việt. **Phương pháp:** chỉ đọc tài liệu + code thật, không sửa code/script, không chạy git/push/merge, không chạm `public/hand-tracking/`, scorm zip, `WF0708_NEW_BLOCK.ts.txt`. Không bịa số đo tay thật/máy thật — chưa đo thì ghi "chưa đo".

## 0. Trạng thái hệ thống lúc đánh giá (theo bối cảnh parent đã kiểm chứng)

- Bản sao chạy thử `~/workspace/openlab-3d-v250-run` = v2.5.0 + Vòng 1–32 + Iron Man GĐ1–GĐ5.
- Vòng 32 (KT-01 + A4 gộp — sửa race xoay/cầm: yaw logic và yaw trực quan nay cùng tiến đơn điệu theo `accumYawRad`, buông trong lúc xoay giữ góc cuối — **ở TẦNG LOGIC, chưa có tay thật**) đã xong và parent đã kiểm chứng: script mới `verify-vong32-rotate-race.ts` **89 PASSED**, `tsc 0`, `build 0`, **68/68 script verify exit 0, 0 FAIL, 3 SKIP** (KaTeX CSS tsx), chunk chính **997.064 B** (trần 1.048.576 B → còn dư **51.512 B**; +4.950 B so với Vòng 31).
- Cách trích dẫn tổng PASS theo Phiên 02 §0 (đã chốt, không cộng dồn kiểu cũ): chỉ trích "68/68 script exit 0, 0 FAIL". Các số 3.049/3.103 không trích được.
- **Vẫn như Phiên 01 và Phiên 02: toàn bộ Vòng 6–32 + GĐ1–GĐ5 mới chỉ ở bản sao local, CHƯA đẩy lên GitHub; web chính vẫn chạy Batch 1 + Vòng 1–5.** Mọi nhận xét dưới đây về tay/camera là đánh giá **tiềm năng của code local**, không phải thứ học sinh đang dùng được hôm nay.

## Kết luận tóm tắt (1 đoạn)

Vòng 32 sửa đúng race KT-01/A4 và sửa sạch ở tầng logic (89 check mới xanh, hồi quy 10 suite giữ nguyên số, không đổi luật xoay, không đổi guard WF-07, không đổi `HAND_ROTATE_SIGN = -1`). Nhưng **Vòng 32 chưa cho lớp học được thêm gì ngay lúc này**: học sinh/giáo viên vẫn dùng bản web cũ (N-1 còn nguyên), và mọi cảm giác xoay — vừa xoay vừa di chuyển, góc cuối sau buông, dấu xoay, SLB xoay + guard WF-07 trên UI thật, xoay vật đang cầm 2 tay, chuyển zoom ↔ xoay — đều **chưa đo** bằng tay thật (6 mục mới, bảng "chưa đo" tăng 22 → **28 mục**, không mục nào đo được). Kiểm lại bằng code thật sau V32: **N-5a và N-5b còn nguyên 100%** (V32 tách `nearest()` nguyên văn sang `handSession.ts` mà không thêm lọc kệ/ẩn; reconcile kệ và nhánh `landed` không đổi slot; tap tay vẫn chỉ chọn vật/mở hướng dẫn, không có đường nào tới quick-action); **N-2 còn nguyên** (không chạm `cameraConsent.ts`); **N-3/N-4 còn nguyên** (cổng 2 tay 40 ms/5 s, toast "máy yếu", nấc degrade cuối không đổi một dòng). Tuyên bố "WF-11 s1 làm được bằng tay khi dụng cụ đã ở trên bàn, đèn đã châm" **đúng với trạng thái hiện tại** — nhưng tuyên bố cũ "hoàn toàn bằng tay" vẫn còn nguyên trong roadmap (§5, dòng ~414) và doc V31 chưa được sửa (chờ V33 theo quyết định Phiên 02). Về S-9/S-10: sau V32, rà WF-07 bằng tay **đã có ý nghĩa ở tầng logic** (ma trận WF×tay có thể bắt đầu cho WF-07), nhưng **chưa thể chốt** cho tới khi kiểm bằng tay thật — cảm giác vặn tới 45° ± 2° vẫn là câu hỏi mở.

---

## (a) Vòng 32 thay đổi gì cho lớp học — ranh giới "đã sửa ở tầng logic" vs "chưa kiểm cảm giác"

### a1. Cái gì đã sửa thật (bằng chứng kiểm định, không phải cảm giác)

Vòng 32 tách `handleHandEvent` thành module thuần `src/hand-tracking/handSession.ts` (967 dòng) + 3 wrapper commit tách trường (`commitHandPosition` / `commitHandYaw` / `commitHandIncidentAngle`, `App.tsx:2517–2557`). Harness mới khóa được những điều trước đây chỉ là lý thuyết:

- 10 tick rotate +2° rồi move +1 cm X → **yaw +20° không mất độ nào, vị trí +10 cm X**; đảo thứ tự cho cùng kết quả (giao hoán); move-only → yaw bit-identical 0; rotate-only → vị trí bit-identical (V32 §4.1 §2).
- Cầm SLB, xoay 9×3° = 27°, rotate-end + release cùng tick, 30 tick rơi → **yaw giữ 27°, `incidentAngleDeg` 72**, đáp đúng điểm buông (V32 §4.1 §3 — A4 đóng ở tầng logic).
- Hai vật rơi đồng thời đều đáp, không vật nào lơ lửng (V32 §3.3 đính chính 1: `drops` là map theo instanceId, không ép đơn trị).
- SLB/PRM: yaw không kẹp, góc kẹp đúng (SLB 0–85°, PRM 20–70°); guard WF-07 s2 đọc `incidentAngleDeg` mới (pass s2e tại 45°, fail s2d tại 72°) — ở tầng kiểm định thuần.
- Bàn phím trong lúc xoay: vị trí +1 cm, yaw bit-identical (V32 §4.1 §6).

### a2. Học sinh/giáo viên được gì cụ thể từ V32 ngay lúc này (trước merge)?

**Không được thêm gì trên lớp học thật.** Lý do có 3 lớp, xếp theo thứ tự:

1. **Chưa merge/deploy (N-1):** V32 chỉ ở bản sao local. Học sinh trên web hôm nay vẫn dùng hand-tracking đời đầu Vòng 1–5 (còn lỗi đổi trục tay lên → vật đi xa, chưa có verdict lưới, chưa có xoay 2 tay). V32 không chạm tới một học sinh nào cho tới khi merge.
2. **Chưa kiểm bằng tay thật:** ngay cả sau merge, cảm giác xoay vẫn là câu hỏi mở (xem a3). Một học sinh vặn 2 tay trên lớp có thể vẫn thấy vật xoay ngược chiều (dấu `HAND_ROTATE_SIGN = -1` là ước lượng), vẫn trượt khỏi 45° ± 2°, vẫn mất đích xoay khi chuyển từ zoom sang xoay — tất cả đều chưa đo.
3. **Phạm vi V32 hẹp theo thiết kế:** không đổi luật xoay (vùng chết 1°/khung, kẹp ±3°/khung, damp λ=36), không đổi guard WF-07, không sửa A2/A3/KT-02, không sửa WF-04/WF-05/N-5b. Học sinh làm WF-07 bằng tay sau V32 (giả sử đã merge) vẫn gặp đúng các rào cản cũ trừ một: yaw không còn giật/lệch trong phiên xoay.

**Giá trị thật của V32 đối với lớp học là gián tiếp, nhưng có thật:** nó gỡ bỏ điều kiện tiên quyết mà Phiên 02 đặt ra cho S-9/S-10 ("xoay tay chưa ổn định thì rà WF-07 vô nghĩa") — nay ma trận WF×tay có thể bắt đầu rà WF-07 ở tầng logic (xem §(e)). Và nó làm cho buổi đo tay thật sau merge trở nên có ý nghĩa: trước V32, đo cảm giác xoay sẽ đo cả lỗi race lẫn cảm giác, không tách được; sau V32, số đo cảm giác (nếu lệch) sẽ chỉ còn là luật xoay/dấu/cảm giác, không còn nhiễu race. Đó là đóng góp thật — nhưng là đóng góp cho **quy trình kiểm chứng**, chưa phải cho **tiết học**.

### a3. Ranh giới phải giữ khi nói về V32 (để không ai đọc quá)

| Câu nói | Đúng hay sai | Vì sao |
|---|---|---|
| "Xoay + di chuyển cùng lúc không còn giật/lệch yaw" | **Đúng ở tầng logic, sai nếu hiểu là cảm giác** | Harness khóa yaw logic +20° không mất độ nào; nhưng yaw trực quan trên UI thật (damp λ=36 đuổi target, sync effect) và cảm giác tay vặn chưa từng đo. |
| "Buông trong lúc xoay giữ đúng góc cuối" | **Đúng ở tầng logic** | Test §3: 30 tick rơi giữ 27° + góc 72°. Chưa có tay thật nào buông trong lúc xoay để đối chiếu góc tay dừng vs góc vật giữ. |
| "KT-01/A4 đã đóng" | **Đúng, với hậu tố bắt buộc "(ở tầng logic)"** | Doc V32 §6.3 và roadmap §5 ghi đúng hậu tố này. Bỏ hậu tố là nói quá. |
| "WF-07 xoay bằng tay giờ đáng tin" | **Chưa đúng** | Guard đọc góc mới ở tầng kiểm định thuần; học sinh vặn tới 45° ± 2° bằng tay thật chưa ai thử; dấu xoay chưa xác minh; A3 (vật con `inside-vessel`) không liên quan WF-07 nhưng KT-02 (vòng rơi "ma") vẫn còn. |
| "V32 cho học sinh dùng được ngay" | **Sai** | Chưa merge (N-1). |

Doc V32 §6.3 và roadmap §5 (dòng ~415–417) ghi ranh giới này **đúng**: "(tầng logic; vẫn cần kiểm bằng tay thật sau merge)". Ghi nhận: đây là lần đầu tiên một doc vòng ghi rõ hậu tố "tầng logic" ngay trong câu tuyên bố — thực hành tốt, nên giữ làm chuẩn cho các vòng sau (xem S-12).

---

## (b) Kiểm lại N-5 sau Vòng 32 — còn nguyên cả hai nửa

**Kết quả: N-5a và N-5b CÒN NGUYÊN, không đổi một dòng hành vi nào sau V32.** V32 không chạm cơ chế nào trong hai nửa này; nó chỉ di chuyển code tay sang module mới mà giữ nguyên hành vi.

### N-5a — Lấy đồ từ kệ xuống bàn bằng tay: vẫn kẹt (A2 chưa sửa)

Bằng chứng đọc lại code thật **sau** V32 (không dựa vào trí nhớ Phiên 02):

- `findNearestHandTarget` (`src/hand-tracking/handSession.ts:260–292`) là `nearest()` cũ tách **nguyên văn** (chính doc V32 §3.2 ghi "tách nguyên văn"): vòng lặp duyệt mọi instance trong bán kính 20 cm, chỉ xét khoảng cách + ưu tiên workflow khi hòa < 1 cm + cầm lại < 300 ms. **Không có điều kiện lọc nào** cho `visible === false` hay `attachmentSlot === 'shelf'`. Tay vẫn "cầm" được vật trên kệ như trước.
- Reconcile kệ còn nguyên (`src/App.tsx:1731–1756`): instance có `attachmentSlot === 'shelf'` bị xếp gọn lại trên kệ (Y = 0,138 m, Z = −0,45 m, scale tượng trưng) ở **mọi lần reconcile** — kể cả sau khi tay đã cầm và buông nó xuống bàn.
- Nhánh `landed` trong `stepHandDrop` (`src/hand-tracking/handSession.ts:893–967`): khi rơi không có verdict nào (không ống đong, không gắn lại, không lưới), chỉ push effect `commit-position` — **không có effect `dock`, không đổi `attachmentSlot`**. Vật cầm từ kệ buông xuống bàn giữ nguyên `attachmentSlot === 'shelf'` → reconcile kéo về kệ ở lần render sau. Đúng cơ chế Phiên 02 mô tả; V32 chỉ đổi nơi đặt code (từ `startHandDrop` trong App.tsx sang `stepHandDrop` trong `handSession.ts`), không đổi cơ chế.
- Mở bài WF-11 vẫn xếp dụng cụ gợi ý lên kệ (`src/App.tsx:1350` `populateShelfWithSuggestedAssets`, `:1461`); chuột kéo kệ→bàn vẫn là đường duy nhất đổi được slot (`handleAddAssetToScene` nhánh kệ — V32 không chạm).
- **Hệ quả lớp học không đổi:** học sinh chỉ dùng tay mở bài WF-11 vẫn kẹt ngay bước đầu — cầm được vật trên kệ (toast "Đang cầm …" càng gây hiểu lầm), buông ra vật về lại kệ. Giáo viên vẫn phải kéo đồ xuống bàn bằng chuột trước tiết (bước 0 trong kịch bản §a4 Phiên 02).

### N-5b — Châm lửa đèn cồn bằng tay: vẫn không có đường nào

Bằng chứng đọc lại code thật **sau** V32:

- `toggle-burner-flame` vẫn chỉ là nút DOM `onClick` (`src/three-runtime/LabViewport3D.tsx:16176`); `handleQuickToggleBurnerFlame` vẫn qua prop `onQuickIgniteBurner` (`src/App.tsx:6969`, định nghĩa `:4202`) — đều là bấm chuột. V32 không chạm `LabViewport3D.tsx` một dòng nào (doc V32 §1: "Panel và viewport không đổi một dòng").
- Nhánh `tap` trong reducer (`src/hand-tracking/handSession.ts:699–716`): tap chỉ làm 2 việc — chọn vật (`select-instance`) hoặc mở mạng chỉ dẫn (`dispatch-neural-modal`) khi vật đã được chọn. Không có nhánh nào gọi quick-action.
- Grep toàn `src/` cho HandEvent đi tới quick-action/ignite/burner/flame: **0 kết quả**. Không có loại HandEvent mới nào được thêm trong V32 (doc V32 §4.1 §7 khóa "panel giữ thứ tự rotate-trước-move, không thêm loại HandEvent mới").
- **Hệ quả lớp học không đổi:** tới bước đun (s2–s3), học sinh chỉ dùng tay vẫn không châm được lửa. Giáo viên vẫn phải châm sẵn bằng chuột trước tiết.

### Tuyên bố "WF-11 s1 làm được bằng tay khi dụng cụ đã ở trên bàn, đèn đã châm" — có đúng với trạng thái hiện tại không?

**ĐÚNG, với đúng phạm vi đó — nhưng tuyên bố này chưa hề được viết vào đâu.** Kiểm chứng:

- Phần "s1 làm được bằng tay khi dụng cụ đã ở trên bàn": đúng — verdict lưới Vòng 31 còn nguyên sau V32 (hồi quy V31 54 PASSED giữ nguyên số, V32 §4 §8); `stepHandDrop` vẫn dock `'on-gauze'` khi có verdict lưới (`handSession.ts:943–953`); guard s1k pass ở tầng kiểm định.
- Phần "đèn đã châm": đúng là điều kiện cần — N-5b còn nguyên nên đèn chỉ châm được bằng chuột; s2–s3 (đun, đọc nhiệt) không cần thao tác tay sau khi đèn cháy.
- Phần "dụng cụ đã ở trên bàn": đúng là điều kiện cần — N-5a còn nguyên nên đồ trên kệ phải xuống bàn bằng chuột trước.
- **Nhưng:** câu sửa này theo quyết định Phiên 02 §4 phải được ghi vào doc V31 **gộp trong V33** — V33 chưa làm, nên hiện tại doc V31 và roadmap §5 (dòng ~414: "verdict lưới cho đường thả tay (Vòng 31, WF-11 s1 làm được hoàn toàn bằng tay)") **vẫn mang tuyên bố cũ chưa giới hạn**. Đây không phải lỗi code mới — là drift doc đã biết, chờ V33 (xem S-12). Trong lớp, giáo viên đọc roadmap hôm nay vẫn có thể hiểu lầm là WF-11 trọn vẹn bằng tay từ lúc mở bài.

---

## (c) Kiểm lại N-2 — còn nguyên

**Kết quả: N-2 CÒN NGUYÊN, không đổi một dòng nào sau V32.** V32 chỉ chạm `handSession.ts`, `App.tsx` vùng tay, và script verify — không chạm file đồng ý nào.

Bằng chứng kiểm lại trong phiên này (đọc lại code thật, không dựa vào trí nhớ Phiên 02):

- `src/packaging/cameraConsent.ts` (đọc lại trong phiên): cờ `ol3d_camera_consent_v1 = { v: 1, consentedAt }` — chỉ phiên bản + thời điểm, **không danh tính, không tuổi, không trường nào ghi phụ huynh đã đồng ý**; `hasCameraConsent()` trả true khi cờ hợp lệ, không có hết hạn. Comment trong chính file vẫn thừa nhận giới hạn công tắc giáo viên ("KHÔNG phải chính sách phía máy chủ — học sinh mở trên máy khác vẫn bật được camera").
- `docs/privacy/CHINH_SACH_DU_LIEU.md:34,73` (không đổi): cờ giữ "đến khi xóa"; công tắc giáo viên "chỉ có hiệu lực trên máy giáo viên (localStorage), không phải chính sách phía máy chủ".
- S-11 còn nguyên: cờ theo phiên (phạm vi V34 cũ, nay là V37 theo Phiên 02 §4) vẫn lọt trường hợp đổi học sinh trong cùng tab chưa đóng — phần còn lại vẫn là quy trình giáo viên ("chờ người"), không có cách kỹ thuật nào trong app bịt kín mà không có danh tính theo học sinh.
- Phạm vi sửa N-2 vẫn đúng như Phiên 02 §2 #7: cờ theo phiên + checkbox phụ huynh + i18n + doc giáo viên; phần "nhà trường duyệt bằng văn bản" + quy trình đổi học sinh vẫn là việc "chờ người".

---

## (d) Kiểm lại N-3/N-4 — còn nguyên

**Kết quả: N-3 và N-4 CÒN NGUYÊN. Vòng 32 không đổi bất cứ gì trong các hằng số và cơ chế này.**

Bằng chứng kiểm lại bằng grep trong phiên này:

- **Cổng 2 tay:** `src/hand-tracking/handMath.ts:941` vẫn `HAND_TWO_HANDS_GATE_MEDIAN_MS = 40`, `:943` `HAND_TWO_HANDS_GATE_WINDOW_MS = 5000`, `:945` `HAND_TWO_HANDS_GATE_MIN_SAMPLES = HAND_DEGRADATION_WINDOW`. V32 không chạm `handMath.ts` (doc V32 §1 "Không làm: luật xoay, `HAND_ROTATE_SIGN`, guard WF-07…"). **Không biết máy trường nào qua cổng — chưa đo.**
- **Toast "máy yếu":** `src/i18n/vi.ts:314` vẫn đúng 1 chuỗi cũ: `'Máy yếu — đã giảm chất lượng nhận diện tay (240×180, 15 Hz)'`. Không đổi câu chữ, không đổi logic kích hoạt.
- **Nấc degrade cuối:** `HAND_ULTRA_DEGRADE_MEDIAN_MS = 150`, `HAND_ULTRA_DEGRADE_SUSTAIN_MS = 2000` (`handMath.ts:1255–1257`) không đổi; ngưỡng degrade thường 100 ms (`HAND_DEGRADE_MEDIAN_MS`, `:211`) không đổi. Nấc cuối vẫn chưa từng kích hoạt trên máy thật; 15 Hz vẫn là mức "còn hơn đứng hình", độ trễ cảm nhận vượt mục tiêu 250 ms là gần như chắc chắn trên giấy nhưng **chưa đo** nên không khẳng định.
- **HUD `?perf=1`** vẫn là công cụ dev (S-2 còn nguyên); không có chỉ báo sức khỏe máy bằng tiếng Việt cho giáo viên.
- **N-3 cập nhật số:** bảng "chưa đo" tăng 22 → **28 mục** (6 mục mới từ V32 §7, xem bảng dưới). **Không mục nào trong 22 mục cũ đổi trạng thái** — chưa mục nào đo được, vì chưa merge và chưa có tay thật/máy thật nào được đo. Đây là kết quả kiểm chứng đúng như kỳ vọng của nhiệm vụ, không phải suy đoán: mọi mục đều cần merge + tay thật + máy trường, những thứ chưa xảy ra.

---

## (e) S-9/S-10 sau Vòng 32 — rà WF-07 bằng tay: đã có ý nghĩa hơn, nhưng chưa thể chốt

Câu hỏi của nhiệm vụ: sau V32 (xoay tay đã ổn định ở tầng logic) thì rà WF-07 bằng tay có ý nghĩa hơn chưa, hay vẫn phải chờ kiểm tay thật?

**Trả lời: cả hai — rà ở tầng logic thì nay đã có ý nghĩa; chốt thì vẫn phải chờ tay thật.** Phân biệt hai tầng:

**Tầng 1 — rà logic (làm được ngay, nên làm trong S-9):**
- Trước V32, rà WF-07 bằng tay là vô nghĩa vì yaw logic tự nó đã mất nhất quán: cùng một chuỗi thao tác rotate→move có thể cho 2 kết quả yaw khác nhau tùy thứ tự commit, và buông trong lúc xoay mất góc cuối (lệch tới ~9°). Bất kỳ kết luận nào về "bước nào làm được bằng tay" cũng có thể bị đảo ngược bởi race.
- Sau V32, yaw logic là đơn điệu theo `accumYawRad`, commit tách trường giao hoán, buông giữ góc cuối, SLB/PRM kẹp góc đúng, guard WF-07 s2 đọc `incidentAngleDeg` mới (pass s2e tại 45°, fail s2d tại 72° — ở tầng kiểm định thuần). Nghĩa là ma trận WF×tay cho WF-07 nay có thể trả lời được ở tầng logic: bước nào (đặt SLB, xoay tới góc, đọc tia khúc xạ) có đường tay tới được, bước nào cần nút/slider/chuột, guard đọc đúng trường nào. A3 (vật con `inside-vessel` bị reconcile nuốt yaw) **không chặn WF-07** vì SLB/PRM không phải vật con trong bình.
- **Đề xuất:** S-9 nên bắt đầu ngay từ WF-07 (thay vì chờ thêm vòng nào nữa) — rà từng bước WF-07 đối chiếu code thật như V31 đã làm cho WF-11 s1, ghi rõ cột "tay (logic) / tay (cảm giác — chưa đo) / chuột". Nhưng bảng này phải mang nhãn **"bản nháp tầng logic, chưa kiểm tay thật"** cho tới khi có buổi đo.

**Tầng 2 — rà cảm giác + chốt (vẫn phải chờ tay thật sau merge):**
- Học sinh có vặn 2 tay tới đúng 45° ± 2° được không (dung sai guard ±3° — Chuyên môn Phiên 02 lưu ý đã chật hơn U95)? Vặn theo chiều kim đồng hồ thì vật xoay cùng chiều hay ngược (`HAND_ROTATE_SIGN = -1` chưa xác minh)? Vừa xoay vừa di chuyển tay thì góc có trôi không? Chuyển từ zoom (2 tay xòe) sang xoay (2 tay chụm) thì đích xoay có đúng vật đang nhìn không? Xoay vật đang cầm 2 tay thì vị trí vật có theo tay 1 không? — tất cả là 6 mục mới D-23–D-28, **chưa đo**.
- **KT-02 vẫn còn** (0 lần `cancelAnimationFrame` trong App.tsx; cửa sổ cầm lại 300 ms vẫn chồng thời gian rơi ~270 ms từ 0,35 m — V32 §5 xác nhận): vòng rơi "ma" có thể dock vật lên lưới trong lúc người dùng đang cầm vật. Rà WF-07 ở tầng logic không bị KT-02 chặn trực tiếp (WF-07 không dùng lưới), nhưng bất kỳ kết luận "WF-07 trọn vẹn bằng tay" nào cũng phải ghi chú KT-02 còn mở.
- **Kết luận cho S-9/S-10:** làm S-9 cho WF-07 ngay (tầng logic, không code, rẻ), nhưng **không chốt** tài liệu giáo viên (S-10) cho WF-07 bằng tay cho tới sau buổi đo tay thật. Kịch bản 2 phút đầu tiết (§a4 Phiên 02) vẫn giữ bước 0 bằng chuột (N-5a/N-5b còn nguyên) và vẫn phải ghi rõ "xoay tới góc bằng tay: cảm giác chưa kiểm — giáo viên làm mẫu bằng chuột trước nếu học sinh trượt góc".

---

## Phát hiện xếp mức

### NGHIÊM TRỌNG

**N-1. (Còn nguyên từ Phiên 01) Học sinh chưa dùng được gì của Vòng 6–32 + GĐ1–GĐ5 — code chỉ ở local, web vẫn Batch 1 + Vòng 1–5.**
- Cập nhật số: phạm vi chưa đẩy nay là Vòng 6–32 (thêm Vòng 32) + GĐ1–GĐ5; battery 68/68 script exit 0, 0 FAIL; chunk 997.064 B, dư 51.512 B.
- V32 không làm N-1 nhẹ đi: nó thêm 4.950 B chunk và 1 script mới vào bản local, không thêm một tính năng nào lên web.
- Đề xuất: không đổi (Điều hành đưa "đóng PR #3/#4/#5 thừa + 1 PR merge đã kiểm chứng" vào backlog hạng cao; sau merge chạy ngay checklist đo máy thật — nay là 28 mục — trước khi quảng bá tay).

**N-2. (Còn nguyên, đã kiểm lại code thật trong phiên này) Đồng ý camera ghi theo trình duyệt, không theo học sinh/phụ huynh.**
- Vị trí: `src/packaging/cameraConsent.ts` (đọc lại toàn file trong phiên này); `docs/privacy/CHINH_SACH_DU_LIEU.md:34,73`.
- Bằng chứng mới trong phiên: V32 không chạm file nào liên quan đồng ý — lỗ hổng giữ nguyên 100%. Xem §(c) đầy đủ.
- Đề xuất: không đổi (V37 theo Phiên 02 §4: cờ theo phiên + checkbox phụ huynh + i18n + tài liệu giáo viên; S-11 quy trình đổi học sinh là việc "chờ người").

**N-3. (Còn nguyên) Chưa có số đo nào trên tay thật / máy thật / lớp thật.**
- Cập nhật: bảng "chưa đo" tăng 22 → **28 mục** (6 mục mới từ V32 §7). Không mục nào đổi trạng thái sau V32 — chưa mục nào đo được.
- Đề xuất: không đổi (1 buổi đo trên máy trường yếu nhất + 5–10 học sinh thật sau merge, trước mọi tuyên bố "đạt"; ưu tiên D-23–D-28 mới vì chúng quyết định WF-07 bằng tay có dùng được không).

**N-4. (Còn nguyên, đã kiểm lại hằng số trong phiên này) Máy yếu bị loại khỏi đúng tính năng 2 tay làm nên "Iron Man" — cổng 40 ms chưa đo, nấc cuối 15 Hz chưa chứng minh dùng được.**
- Vị trí: `src/hand-tracking/handMath.ts:941,943` (grep trong phiên này — vẫn 40 ms / 5 s); `:1255–1257` (nấc cuối 150 ms / 2 s); `src/i18n/vi.ts:314` (toast "máy yếu" không đổi).
- Thêm lưu ý từ V32: xoay 2 tay là tính năng GĐ5 — máy không qua cổng 40 ms thì **không có xoay tay** dù V32 đã sửa race xoay. Học sinh máy yếu vẫn xoay bằng chuột; tuyên bố "xoay tay đã sửa" phải luôn kèm "trên máy qua cổng 2 tay".
- Đề xuất: không đổi (đo và công bố "% máy trường qua cổng 2 tay" sau buổi đo; tài liệu giáo viên ghi rõ máy yếu → chỉ 1 tay + chuột, vẫn học đủ bài).

**N-5. (Còn nguyên, đã kiểm lại code thật sau V32 — xem §(b) đầy đủ) "WF-11 hoàn toàn bằng tay" chưa đúng từ lúc mở bài: lấy dụng cụ từ kệ xuống bàn và châm lửa đèn cồn vẫn bắt buộc chuột.**
- Vị trí (cập nhật sau refactor V32 — địa chỉ cũ App.tsx đã đổi): (a) `src/hand-tracking/handSession.ts:260–292` (`findNearestHandTarget` — `nearest()` cũ tách nguyên văn, không lọc kệ/ẩn), `:893–967` (nhánh `landed` trong `stepHandDrop` — rơi thường chỉ `commit-position`, không đổi `attachmentSlot`), `src/App.tsx:1731–1756` (reconcile kéo vật `'shelf'` về kệ), `:1350`/` :1461` (mở bài xếp đồ gợi ý lên kệ); (b) `src/three-runtime/LabViewport3D.tsx:16176` (nút DOM `onClick` → `'toggle-burner-flame'`), `src/App.tsx:6969` (`onQuickIgniteBurner`), `src/hand-tracking/handSession.ts:699–716` (tap tay chỉ chọn vật / mở hướng dẫn); grep HandEvent → quick-action = 0 kết quả.
- Tác động lớp học: không đổi — học sinh chỉ dùng tay mở bài WF-11 kẹt ngay bước đầu (N-5a) và kẹt tiếp ở bước đun (N-5b); giáo viên phải làm 2 thao tác đó bằng chuột trước tiết.
- Đề xuất: không đổi (A2 làm V33 ngay sau V32 theo quyết định Phiên 02 — kèm sửa tuyên bố doc V31 + roadmap §5; N-5b là thiết kế mới, backlog dài hạn #18, tới lúc đó tài liệu giáo viên ghi rõ "châm lửa làm bằng chuột").

### NÊN SỬA

**S-1–S-8. (Còn nguyên từ Phiên 01/02 — tóm tắt, không viết lại)**
| # | Nội dung | Trạng thái sau Vòng 32 |
|---|---|---|
| S-1 | Hiệu chuẩn theo phiên tốn thời gian đầu tiết; tay trẻ em lệch Z nếu bỏ qua | Còn nguyên; V32 không chạm hiệu chuẩn |
| S-2 | HUD `?perf=1` là công cụ dev, không giúp giáo viên chẩn đoán máy yếu | Còn nguyên |
| S-3 | Không có hướng dẫn ánh sáng / đặt máy / tư thế tay trong app | Còn nguyên |
| S-4 | Tay trái / dấu Z / dấu xoay chưa xác minh — học sinh thuận tay trái rủi ro cao nhất | Còn nguyên; nay có thêm D-25 (dấu xoay sau V32) — vẫn chưa đo |
| S-5 | INT-11 chờ giáo viên duyệt (3/15 NGSS, `gdptCode` trống, không cơ chế duyệt) | Còn nguyên, không có gì mới (V32 không chạm `curriculumMap.ts`) |
| S-6 | Mini preview 96×72 + thẻ hướng dẫn thu thành pill — có thể không thấy tay để sửa tư thế | Còn nguyên |
| S-7 | Chunk chính còn dư ít — trần deploy tới gần | Còn nguyên, số cập nhật: dư **51.512 B** (was 56.462 B; V32 +4.950 B). Chưa phải blocker, nhưng biên thu hẹp 2 vòng liên tiếp (GĐ5 57.151 → V31 56.462 → V32 51.512 B). Plan A/C tách chunk vẫn là dự phòng khi biên < 20 KB. |
| S-8 | Toast "máy yếu" + degrade một chiều làm học sinh bối rối | Còn nguyên; câu toast không đổi (`vi.ts:314`) |

**S-9. (Còn nguyên, nay làm được một nửa — xem §(e)) Chưa có ma trận WF×tay: 13/15 workflow chưa từng rà từng bước bằng tay.**
- Cập nhật sau V32: rà WF-07 ở **tầng logic** nay đã có ý nghĩa (yaw ổn định, guard đọc góc mới ở tầng kiểm định) — nên bắt đầu từ WF-07 ngay, ghi rõ cột "tay (logic) / tay (cảm giác — chưa đo) / chuột", nhãn "bản nháp tầng logic". 12 workflow còn lại vẫn chưa rà; WF-11 s1 (V31) và WF-10 s2 (B3) là 2 workflow duy nhất có bằng chứng từng bước.
- Chưa thể chốt ma trận cho WF-07 cho tới khi D-23–D-28 được đo bằng tay thật.

**S-10. (Còn nguyên) Chưa có kịch bản 2 phút đầu tiết + tài liệu giáo viên cho tiết dùng tay (nay phải gồm bước 0 bằng chuột + cảnh báo xoay chưa kiểm cảm giác).**
- Vị trí: không có file tài liệu giáo viên nào cho tiết tay.
- Cập nhật sau V32: kịch bản §a4 Phiên 02 giữ nguyên bước 0 bằng chuột (N-5a/N-5b còn nguyên); bổ sung 1 câu làm mẫu cho tiết WF-07: "xoay tới góc bằng tay: cảm giác chưa kiểm — giáo viên làm mẫu bằng chuột trước nếu học sinh trượt góc" (D-23–D-28 chưa đo).
- Đề xuất: viết tài liệu giáo viên cùng đợt merge, trước tiết đầu tiên dùng tay thật; không cần vòng code riêng.

**S-11. (Còn nguyên — bổ sung cho N-2) Cờ đồng ý theo phiên vẫn để lọt trường hợp đổi học sinh trong cùng tab chưa đóng.**
- Không đổi sau V32. Giữ phạm vi V37 như cũ; quy trình đóng tab/xóa dữ liệu khi đổi học sinh là việc "chờ người", đưa vào tài liệu giáo viên (S-10).

**S-12. (MỚI — Phiên 03) Tuyên bố V32 ghi đúng ranh giới "tầng logic" trong doc V32 + roadmap, nhưng tuyên bố cũ "WF-11 hoàn toàn bằng tay" vẫn còn trong roadmap và đặc tả V33 trỏ sai địa chỉ sau refactor.**
- Vị trí: (a) `docs/implementation/HAND_ROADMAP_IRONMAN.md:414` — vẫn viết "WF-11 s1 làm được hoàn toàn bằng tay" (không kèm điều kiện "dụng cụ đã ở trên bàn, đèn đã châm"); (b) Phiên 02 §4 đặc tả V33 trỏ `nearest()` ở `App.tsx:2539–2572` và `startHandDrop` — sau V32 cả hai đã chuyển sang `src/hand-tracking/handSession.ts` (`findNearestHandTarget` :260, `stepHandDrop` :893) và App.tsx chỉ còn vỏ mỏng; đặc tả V33 cần cập nhật địa chỉ trước khi giao code, nếu không người làm V33 sẽ sửa nhầm chỗ cũ.
- Hành vi đúng: (a) roadmap §5 ghi "WF-11 s1 làm được bằng tay khi dụng cụ đã ở trên bàn, đèn đã châm (N-5a/N-5b còn mở)"; (b) đặc tả V33 trỏ đúng `handSession.ts`.
- Đề xuất: sửa (a) + (b) gộp vào V33 (doc, không tách vòng riêng) — đúng cơ chế Phiên 02 đã quyết cho tuyên bố V31. Ghi nhận mặt tốt: doc V32 §6.3 và roadmap §5 dòng ~415–417 ghi ranh giới "tầng logic; vẫn cần kiểm bằng tay thật sau merge" **đúng** — giữ cách viết này làm chuẩn cho các vòng sau (mọi tuyên bố về tay phải kèm hậu tố tầng logic / chưa đo).

**S-13. (MỚI — Phiên 03) 6 mục "chưa đo" mới từ V32 §7 chưa có chủ + chưa vào checklist buổi đo (GĐ4 §7).**
- Vị trí: `docs/implementation/INTL_VONG32_KT01_ROTATE_YAW.md` §7 (6 mục cảm giác xoay) — chỉ nằm trong doc vòng, chưa được đưa vào checklist đo máy thật (GĐ4 §7) hay bảng "chưa đo" chung.
- Hành vi đúng: 6 mục D-23–D-28 (xem bảng dưới) được đưa vào checklist buổi đo sau merge, với tiêu chí pass/fail viết trước (vd. "vặn tới 45° ± 2° trong ≤ 3 lần thử", "chiều xoay đúng ≥ 9/10 lần").
- Đề xuất: Điều hành đưa 6 mục này vào checklist buổi đo khi quyết định phiên này (doc, không code); không để chúng chỉ sống trong doc V32 rồi bị quên khi làm V33–V35.

### GHI CHÚ

**G-1–G-5. (Còn nguyên từ Phiên 01)** — Chuột/chạm/bàn phím vẫn làm được mọi workflow (giữ parity); bộ ba an toàn buông nhẹ + grace 300 ms + `findFreeBenchLanding` giữ nguyên; hai tay cùng nhãn + One Euro β = 0 chưa tune (đúng là giữ β = 0 khi chưa đo); hoãn Web Worker là đúng; phân biệt rubric C-20 đã duyệt vs INT-11 chưa duyệt.

**G-6. (Còn nguyên) Vòng 32 không làm khó hơn bằng chuột — đã kiểm.** V32 không sửa đường dock chuột, guard, hay solver; bàn phím nay dùng `commitHandPosition` (cùng API, cùng test — V32 §1). Không workflow nào khó hơn bằng chuột sau V32.

**G-7. (Còn nguyên, nay có địa chỉ mới) Vì sao N-5 không bị test bắt: fixture đặt vật sẵn trên bàn.** Bài học Phiên 02 vẫn đúng; cập nhật: sau V32, fixture kệ→bàn cho V33 phải viết trên `handSession.ts` (reducer thuần) thay vì App.tsx cũ — harness V32 đã chứng minh mẫu này làm được (fake-App + reducer).

**G-8. (Còn nguyên) `place` vs `release` lên lưới: cùng verdict, chỉ khác cảm giác.** Chưa đo (D-19).

**G-9. (Còn nguyên) Cốc thả lệch → modal Socrates HEATER_NO_PROTECTION là hành vi dạy học có chủ ý, không phải bug.** Chưa đo cảm giác học sinh (D-22).

**G-10. (MỚI) V32 giữ nguyên hành vi rơi đồng thời 2 vật (không lơ lửng) — tốt cho lớp học, nhưng là hành vi giữ nguyên, không phải tính năng mới.**
- Vị trí: `src/hand-tracking/handSession.ts:112` (`drops: Record<string, HandSessionDrop>`), V32 §3.3 đính chính 1, test §4.
- Ý nghĩa lớp học: học sinh buông nhanh 2 vật liên tiếp (vd. đặt cốc rồi đặt nhiệt kế) không làm vật đầu lơ lửng giữa không trung. Không cần tuyên bố gì thêm — chỉ ghi nhận để phiên sau không "sửa" mất.

**G-11. (MỚI) KT-02 đã được kiểm chứng lại bằng đọc code cùng V32 — còn nguyên, không tệ hơn, không sửa.**
- Vị trí: V32 §5 — toàn App.tsx vẫn **0 lần `cancelAnimationFrame`**; `handDropLoopActiveRef` mới chỉ chặn schedule 2 vòng lặp, không phải cancel; cửa sổ cầm lại 300 ms (`handMath.ts:301`) vẫn chồng thời gian rơi ~270 ms từ 0,35 m; vòng rơi "ma" vẫn có thể dock vật lên lưới trong lúc người dùng đang cầm vật.
- Ý nghĩa lớp học: rủi ro trạng thái scene sai lặng lẽ, khó tái hiện — giáo viên khó chẩn đoán khi học sinh báo "cốc tự nhảy lên lưới". V32 không được tính là đã sửa KT-02 (vòng riêng, backlog Phiên 02 #10). Mục kiểm bằng tay thật cho KT-02 (cầm lại/xóa vật trong lúc rơi) vẫn chờ vòng riêng, không nằm trong bảng 28 mục dưới.

**G-12. (MỚI) Chunk tăng 4.950 B sau V32 — biên còn 51.512 B, chưa phải blocker nhưng cần theo dõi.**
- Số: 992.114 B (V31) → 997.064 B (V32). Refactor thuần logic mà vẫn tăng ~5 KB (module thuần 967 dòng + harness không vào chunk — tăng chủ yếu từ wrapper/effect trong App.tsx). Nếu V33–V35 mỗi vòng tăng tương tự, biên sẽ xuống dưới 40 KB trước vòng doc — Điều hành nên nhắc parent đo chunk sau mỗi vòng (đã là checkpoint chuẩn) và cân nhắc Plan A/C tách chunk khi biên < 20 KB.

---

## Bảng "chưa đo" — cập nhật (28 mục)

22 mục Phiên 02 **đều còn "chưa đo"** — không mục nào đổi trạng thái sau Vòng 32. Thêm 6 mục mới từ V32 §7 (đánh dấu ★). **Tổng: 28 mục, 0 mục đã đo được.**

Lưu ý về trùng lặp một phần: D-23–D-28 làm cụ thể hóa D-9/D-10 (Phiên 01) cho đúng trường hợp V32 vừa sửa — D-9/D-10 hỏi chung "dấu xoay / cảm giác xoay" từ thời GĐ5 còn race; D-23–D-28 hỏi riêng từng hành vi sau khi race đã đóng ở tầng logic (vừa xoay vừa di chuyển, góc cuối sau buông, SLB + guard, xoay vật đang cầm 2 tay, chuyển zoom ↔ xoay). Đếm riêng vì mỗi mục cần một bài test tay thật khác nhau; không gộp để tránh mất dấu khi đo.

| # | Mục | Mục tiêu trên giấy | Trạng thái | Cần làm (sau merge) |
|---|---|---|---|---|
| 1 | Độ trễ tay→vật | < 150 ms GPU / < 250 ms CPU | **Chưa đo** | HUD `?perf=1` trên máy trường |
| 2 | Tracking thành công | ≥ 90% sáng tốt / ≥ 75% sáng lớp | **Chưa đo** | Lớp thật, đủ cỡ tay, tay trái |
| 3 | False grab/release | < 5% / 20 lần thử | **Chưa đo** | 20 lần thử tay thật |
| 4 | Inference / render FPS | ≥ 25 / ≥ 30 fps | **Chưa đo** | Ghi tên máy + bộ số HUD |
| 5 | Ngưỡng degrade 50/100/150 ms | Máy yếu vẫn dùng được | **Chưa đo** | Kích hoạt nấc cuối trên máy yếu thật |
| 6 | Cổng 2 tay 40 ms / 5 s | Biết máy nào bật được 2 tay | **Chưa đo** | Đếm % máy trường qua cổng |
| 7 | Tách trục X / cao / Z, cross-talk | Tay lên = vật lên, không trôi | **Chưa đo** | Tay thật 20 cm mỗi trục |
| 8 | Hiệu chuẩn 0,5 s | Dễ làm, Z chính xác hơn | **Chưa đo** | Học sinh lớp 6 tay nhỏ, tay run |
| 9 | Tay trái/phải, dấu Z, dấu xoay | Không ngược chiều | **Chưa đo** | Giơ tay trái, vặn 2 tay |
| 10 | Cảm giác zoom / cầm 2 tay / xoay / kéo rời | Mượt, tâm đúng, ngưỡng vừa | **Chưa đo** | Tay thật + mắt trên UI thật |
| 11 | Modal đồng ý camera, công tắc giáo viên | Bấm được, hiểu được | **Chưa đo trên UI thật** | Bấm thử vi+en trên màn thật |
| 12 | Mini preview 96×72, pill, HUD, toast "máy yếu" | Đọc được, không che nút | **Chưa đo bằng mắt** | Màn 1366×768 trường |
| 13 | INT-11 | Giáo viên duyệt | **Chưa duyệt** | Giáo viên bộ môn duyệt từng dòng |
| 14 | Chính sách dữ liệu + đồng ý phụ huynh | Nhà trường/pháp chế duyệt | **Chưa duyệt** | Văn bản ngoài app |
| 15 | "80% học sinh xong không cần hỏi GV" | Tiêu chí Vòng 15 | **Chưa đo** | Thử nghiệm lớp thật |
| 16 | Tay giúp học tốt hơn chuột | Giả thuyết Iron Man | **Chưa đo** | Đối chứng tay vs chuột + rubric C-20 |
| 17 | Mỏi tay / 45 phút giơ tay | Dùng được cả tiết | **Chưa đo** | 1 tiết thật, hỏi học sinh |
| 18 | Cảm giác đặt cốc lên lưới bằng tay | Snap 5 cm vừa tay, cốc "dính" đúng tâm lưới | **Chưa đo** | Tay thật, WF-11 trên UI thật (V31 §7) |
| 19 | `place` (nắm tay đặt nhẹ) vs `release` (buông giữ quán tính) lên lưới | Cảm giác khác nhau ra sao | **Chưa đo** | Tay thật, so sánh 2 đường thả (V31 §7) |
| 20 | Snap nhảy lên 0,093 m khi buông thấp hơn mặt lưới | Không giật | **Chưa đo** | Tay thật, buông dưới mặt lưới (V31 §7) |
| 21 | WF-11 trọn vẹn bằng tay trên UI thật | Từ mở bài tới đo xong, không chuột | **Chưa đo** | Tay thật, cả tiết WF-11 (V31 §7) — và phải tính N-5 (kệ + châm lửa) |
| 22 | Vật đáp cạnh đèn + modal Socrates HEATER_NO_PROTECTION khi thả lệch | Học sinh hiểu, không hoảng | **Chưa đo** | Tay thật, thả lệch cố ý (V31 §7) |
| 23 ★ | Cảm giác vặn vừa xoay vừa di chuyển tay | Yaw không giật/lệch khi rotate + move cùng lúc | **Chưa đo** | Tay thật, vặn 2 tay đồng thời di chuyển tay (V32 §7) — đúng trường hợp lỗi cũ KT-01 |
| 24 ★ | Góc cuối sau khi buông trong lúc xoay | Góc vật giữ khớp góc tay dừng | **Chưa đo** | Tay thật, xoay rồi buông giữa chừng, so góc dừng vs góc giữ (V32 §7 — A4 ở tầng cảm giác) |
| 25 ★ | Dấu chiều xoay (`HAND_ROTATE_SIGN = -1`) | Vặn theo chiều kim đồng hồ → vật xoay cùng chiều | **Chưa đo** | Tay thật, vặn 2 chiều, ghi chiều vật xoay (V32 §7; nếu ngược chỉ đổi 1 hằng số + cập nhật test V30b §8b) |
| 26 ★ | SLB xoay + guard WF-07 trên UI thật | Xoay tới 45° ± 2° bằng tay rồi xem guard pass và tia khúc xạ hiển thị đúng | **Chưa đo** | Tay thật, WF-07 trên UI thật (V32 §7); ghi số lần thử tới đúng góc |
| 27 ★ | Xoay vật đang cầm 2 tay (tay 1 cầm, tay 2 chụm xoay) | Vị trí vật theo tay 1 trong lúc xoay | **Chưa đo** | Tay thật, cầm 1 tay + xoay tay 2 (V32 §7) |
| 28 ★ | Chuyển zoom ↔ xoay (2 tay xòe → chụm lại) | Đích xoay đúng vật đang nhìn | **Chưa đo** | Tay thật, zoom rồi chụm xoay ngay (V32 §7) |

**Ghi chú về phương pháp:** Tôi không bịa bất kỳ số đo nào trong bảng trên. Mọi con số hiệu năng trong báo cáo này đều lấy từ tài liệu (ngân sách thiết kế/mục tiêu) hoặc từ code đã đọc (grep trong phiên này), và được ghi rõ là "chưa đo" khi chưa có số đo thật. Ngoài 28 mục trên, V32 §7 còn 1 mục kiểm bằng tay thật cho KT-02 (cầm lại/xóa vật trong lúc rơi — vòng rơi "ma" có còn dock nhầm không): mục này thuộc vòng riêng KT-02 (backlog Phiên 02 #10), không đếm vào bảng 28 mục cảm giác xoay.

---

## Chờ người / máy / lab — cập nhật (so với Phiên 02 §7)

- **Chờ merge/deploy (thuộc về người dùng, hội đồng không quyết):** không đổi — code Vòng 6–32 + GĐ1–GĐ5 chỉ ở local, web vẫn Batch 1 + Vòng 1–5; đóng PR #3/#4/#5 thừa + 1 PR merge; sau merge chạy checklist đo máy thật (GĐ4 §7 — nay thêm D-23–D-28).
- **Chờ đo máy thật / tay thật / lớp thật (sau merge):** bảng 28 mục "chưa đo" (22 cũ + 6 mới ★). Thêm vào checklist buổi đo: **kiểm N-5 bằng tay thật** — lấy đồ từ kệ xuống bàn bằng tay (kỳ vọng: kẹt cho tới khi A2 sửa ở V33) và châm lửa bằng tay (kỳ vọng: không làm được cho tới khi có đường tay tới quick-action); đo cảm giác xoay sau V32 (D-23–D-28); chạy trọn WF-11 bằng tay trên UI thật (D-21).
- **Chờ giáo viên / nhà trường / pháp chế:** không đổi + bổ sung: (1) duyệt INT-11 (giữ banner chờ duyệt); (2) duyệt chính sách camera bằng văn bản + mẫu đồng ý phụ huynh (N-2); (3) quy trình máy dùng chung — đóng tab/xóa dữ liệu trang web khi đổi học sinh (S-11); (4) kịch bản 2 phút đầu tiết + hướng dẫn ánh sáng/đặt máy (S-10) — giáo viên duyệt trước tiết đầu tiên dùng tay; nay thêm câu cảnh báo xoay chưa kiểm cảm giác cho tiết WF-07.
- **Chờ lab xác nhận (bảng 22 giả định + 6 mới #23–#28, Phiên 02 §6):** không đổi trong phiên này (Vòng 32 không chạm solver/giả định lab).
- **Backlog dài hạn (không phải vòng tay):** không đổi — B1 (mô hình quang học thấu kính nghiêng, WF-06), B2 (tách nhiệt kế khi bầu vượt miệng bình — chỉ khi giáo viên yêu cầu), B3 (cử chỉ rót nước cho tay, WF-10 s2).

---

## Đề xuất gửi AI Điều hành (xếp hạng theo tác động lớp học)

1. **Giữ V33 = A2 (+ N-5a, sửa tuyên bố V31 + roadmap §5) theo quyết định Phiên 02 — với 2 cập nhật địa chỉ:** sửa `findNearestHandTarget` trong `src/hand-tracking/handSession.ts:260–292` (không phải `App.tsx:2539–2572` cũ) + cho `stepHandDrop` đổi `attachmentSlot` `'shelf'`→`'bench'` khi buông xuống bàn (hoặc verdict "lấy từ kệ" riêng), kèm test fixture **kệ→bàn bằng tay** viết trên reducer thuần (mẫu harness V32). Sửa tuyên bố trong doc V31 **và** roadmap §5 dòng ~414 thành "WF-11 s1 làm được bằng tay khi dụng cụ đã ở trên bàn, đèn đã châm" (doc, gộp vào V33).
2. **Bắt đầu S-9 cho WF-07 ngay (không code, tầng logic):** lập ma trận WF×tay cho WF-07 đối chiếu code thật, ghi rõ cột "tay (logic) / tay (cảm giác — chưa đo) / chuột", nhãn "bản nháp tầng logic". Không chốt tài liệu giáo viên cho WF-07 bằng tay cho tới sau buổi đo D-23–D-28.
3. **Đưa 6 mục D-23–D-28 vào checklist buổi đo sau merge (S-13):** viết tiêu chí pass/fail trước cho từng mục (vd. vặn tới 45° ± 2° trong ≤ 3 lần thử; chiều xoay đúng ≥ 9/10 lần); ưu tiên đo D-23/D-25/D-26 vì chúng quyết định WF-07 bằng tay có dùng được không.
4. **V37 (N-2) giữ nguyên phạm vi** — cờ theo phiên + checkbox phụ huynh + i18n + tài liệu giáo viên; quy trình đổi học sinh (S-11) là việc "chờ người", không phình phạm vi code.
5. **Sau merge, đo 1 buổi trên máy trường + tay học sinh thật** (N-3; 28 mục "chưa đo", ưu tiên D-23–D-28 mới + kiểm N-5 bằng tay thật) — chặn mọi tuyên bố "đạt". Nhắc lại: không tuyên bố nào về cảm giác xoay được đưa ra trước buổi đo này, dù V32 đã đóng KT-01 ở tầng logic.

*— Hết báo cáo 04-ung-dung. AI Ứng dụng đóng góp, Phiên 03, 2026-11-27. Chỉ đọc + đánh giá; không sửa code, không git/push/merge.*
