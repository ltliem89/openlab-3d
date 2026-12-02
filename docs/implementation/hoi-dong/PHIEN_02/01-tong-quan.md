# BÁO CÁO AI TỔNG QUAN — Hội đồng AI cải tiến OpenLab 3D, Phiên 02

**Ngày đánh giá:** 2026-11-27 (tối, sau Vòng 31)
**Phạm vi:** bản sao chạy thử `~/workspace/openlab-3d-v250-run` (v2.5.0 + Vòng 1–31 + Iron Man GĐ1–GĐ5)
**Trạng thái hệ thống lúc đánh giá (theo parent đã kiểm chứng, tôi không chạy lại battery):** tsc 0, build 0, 67/67 script verify exit 0, battery 3.103 PASS, 0 FAIL, 3 SKIP (KaTeX CSS tsx), chunk chính 992.114 B (trần 1.048.576 B, dư 56.462 B / ~5,4%; +689 B so với GĐ5).
**Lưu ý về con số tổng PASS:** 3.103 là phép cộng baseline (3.049 + 54 Vòng 31) theo doc Vòng 31 §5. Tranh cãi Phiên 01 §6.4 (3.049 vs 2.837 do 19 script dùng định dạng tổng kết khác) **vẫn chưa được chốt** — Vòng 31 chỉ cộng thêm 54 vào con số baseline mà không giải quyết cách đếm. Tôi dùng 67/67 exit 0 làm căn cứ chính, như brief phiên dặn.
**Tài liệu đã đọc:** điều lệ `HOI_DONG_AI_OPENLAB.md` (§1.1), `hoi-dong/PHIEN_01/01-tong-quan.md` (báo cáo của tôi phiên trước — rà lại từ đầu), `hoi-dong/PHIEN_01/05-dieu-hanh-quyet-dinh.md` (§1.1 đồng thuận, §4 backlog, §5 bất đồng, §6 điểm cần xác minh), `INTL_VONG31_HAND_GAUZE_DROP.md`, `INTL_VONG31_AUDIT_DESIGN.md` (§2–§5, §10). Đối chiếu code thật tại mọi điểm nghi ngờ (không đoán từ doc).

**Kết luận tổng thể trước:** Vòng 31 làm đúng và đủ những gì Phiên 01 giao: đường thả tay giờ **đủ 5 tầng verdict, khớp comment trong code**, WF-11 s1 làm được hoàn toàn bằng tay, và tôi **không tìm thấy xung đột mới nào giữa Vòng 31 và Vòng 29/30a/30b**. Lỗ hổng nghiêm trọng duy nhất của Phiên 01 (A1) đã đóng. Nhưng bức tranh tổng thể đổi trọng tâm, không đổi mức độ hoàn thiện: A2/A3/A4 còn nguyên vẹn, và **A4 nay phải đọc gộp với KT-01** (Phiên 01 §5.2 đã quyết) — đường xoay tay mất nhất quán yaw trong **toàn bộ phiên xoay**, không chỉ lúc buông — nên theo tiêu chí nhất quán tổng quan, đây là phát hiện nghiêm trọng nhất còn lại làm được ở local. Song song đó, **doc drift đã đủ lớn để không còn gộp chung được nữa**: đề xuất "gộp cập nhật doc cùng vòng gần nhất" của Phiên 01 đã không xảy ra ở Vòng 31 (vòng gần nhất chỉ sửa đúng comment tại chỗ nó chạm), trong khi số tài liệu lệch tăng thêm sau Vòng 31. Điều kiện dừng §3 của điều lệ **chưa đạt**: còn 01 phát hiện nghiêm trọng làm được ở local (KT-01/A4 gộp) + nhiều mục nên sửa.

---

## NGHIÊM TRỌNG

### 1. Đường xoay tay mất nhất quán yaw trong toàn bộ phiên xoay — KT-01 (bao gồm A4)

- **Vị trí:** `src/App.tsx` — nhánh `'move'` `:3089`, `startHandDrop`/`dropStep` `:2908` (capture `inst` tại `:2705–2707`), `commitHandRotation` `:2968`; `src/three-runtime/LabViewport3D.tsx:10530` (sync trực quan).
- **Bằng chứng code thật (tôi tự đọc lại sau Vòng 31):**
  - Nhánh `'move'` vẫn commit vị trí kèm `inst.transform.rotationRad` cũ từ closure (`:3084–3089`: `handleUpdateInstanceTransform(grab.instanceId, [handX, clampedY, handZ], inst.transform.rotationRad)`), trong đó `inst` là `scene.instances.find(...)` của lần render gần nhất.
  - `commitHandRotation` vẫn commit yaw mới qua `handleUpdateInstanceTransform(..., [inst.transform.rotationRad[0], nextYaw, inst.transform.rotationRad[2]])` (`:2968`) + ghi `incidentAngleDeg` (SLB/PRM) qua `setScene` riêng, bất đồng bộ.
  - `dropStep` vẫn ghi `inst.transform.rotationRad` đã capture lúc bắt đầu rơi (`:2908`), đúng như A4 Phiên 01.
  - Viewport sync trực quan vẫn kéo `group.rotation.y = inst.transform.rotationRad[1]` mỗi khung (`LabViewport3D.tsx:10530`).
  - Vòng 31 **không chạm** 3 chỗ này (doc Vòng 31 §3: chỉ đổi `gauzeSnap.ts` + `startHandDrop` vùng verdict/dockY/landed + 1 check chuỗi script Vòng 16) — nên mọi phân tích KT-01 của Phiên 01 còn nguyên giá trị.
- **Hành vi hiện tại:** yaw của vật xoay tay là kết quả của hai nguồn ghi đè lẫn nhau trong cùng cửa sổ commit 100 ms — nhánh `move`/`dropStep` ghi yaw cũ từ snapshot, nhánh `rotate` ghi yaw mới đã tích lũy; viewport damp theo target đúng nhưng sync lại kéo về yaw cũ. Hệ quả: xoay giật/lệch trong suốt phiên (Kỹ thuật Phiên 01 mô tả chu kỳ ~100 ms), và lúc buông thì góc cuối (residual ≤ ~9°, ước lượng chưa đo) bị mất; với SLB/PRM, `incidentAngleDeg` chốt giá trị mới còn yaw hình quay về cũ → hình/số lệch nhau. Guard WF-07 đọc `incidentAngleDeg` nên vẫn pass đúng (không sai giả) — đây là lỗi nhất quán trực quan + độ tin cậy của GĐ5, không phải lỗi guard.
- **Hành vi đúng:** trong một phiên xoay (và vòng rơi tiếp sau nó), yaw chỉ có **một nguồn sự thật duy nhất**: mọi commit vị trí trong lúc xoay không được ghi đè yaw đã tích lũy, và vật đáp xuống với đúng yaw đã tích lũy tới lúc kết thúc xoay; với SLB/PRM, yaw hình và `incidentAngleDeg` khớp nhau (cùng một ΣΔyaw).
- **Vì sao nghiêm trọng (và vì sao tôi nâng mức so với Phiên 01):** Phiên 01 tôi xếp A4 ở mức **nên sửa** vì chỉ nhìn cửa sổ buông (residual ≤ ~9°). Phiên 01 Kỹ thuật chứng minh phạm vi rộng hơn (KT-01: cả phiên xoay, không chỉ lúc buông) và Điều hành đã quyết **A4 ⊂ KT-01, không còn vòng riêng cho A4** (§5.2). Tôi rà lại và xác nhận các call site gây race vẫn còn nguyên sau Vòng 31 — nên theo tiêu chí nhất quán tổng quan, mục gộp này là **nghiêm trọng**: GĐ5 xoay là tính năng tay duy nhất còn **mất nhất quán trong toàn bộ phiên dùng**, không phải lỗi biên. Đây cũng là mục nghiêm trọng duy nhất còn lại thuộc phạm vi tay sau khi A1 đã đóng.
- **Đề xuất sửa (mức tổng quan, chi tiết để AI Kỹ thuật quyết):** tách nguồn đọc yaw khỏi snapshot closure trong nhánh `move`/`dropStep` khi đang xoay (một nguồn sự thật cho yaw, cùng mẫu ref live đã dùng trong file), kèm harness App-level mô phỏng chuỗi HandEvent rotate→move→release như Kỹ thuật Phiên 01 (KT-06) yêu cầu — vì 256 check verify-vong30 đều kiểm hàm thuần, không bao phủ race tầng App. Không đổi luật xoay (vùng chết 1°/khung, kẹp ±3°/khung, damp λ=36), không đổi guard WF-07.

---

## NÊN SỬA

### 2. A2 còn nguyên — `nearest()` vẫn cầm được vật trên kệ và vật ẩn

- **Vị trí:** `src/App.tsx:2539–2572` (`nearest()` trong `handleHandEvent`).
- **Bằng chứng code thật:** vòng lặp `for (const inst of scene.instances)` (`:2544`) vẫn **không lọc** `inst.visible` và không loại `attachmentSlot === 'shelf'`; nhánh cầm lại vật vừa buông (`handLastReleasedRef`, `:2558–2570`) vẫn trả `lastInst` mà không kiểm tra lại điều kiện (vật có thể đã bị đưa lên kệ bằng chuột sau khi buông). Vòng 31 không chạm hàm này. Mọi hệ quả Phiên 01 nêu vẫn đúng: chụm gần kệ trong bán kính 0,20 m là cầm được vật trên kệ (điểm tay tới Z = −0,435, cao 0,35 m); reconcile nhánh kệ kéo vật về chỗ kệ; buông → `startHandDrop` thả xuống bàn nhưng `attachmentSlot` vẫn `'shelf'` → reconcile kéo về kệ; toast "Đang cầm …" gây hiểu lầm; vật ẩn (`visible === false`) cũng cầm được.
- **Hành vi đúng:** như Phiên 01 — chỉ vật visible trên bàn (kể cả vật con đang gắn, vì kéo rời cần cầm được vật con) mới cầm được; chụm gần vật kệ/vật ẩn → "Tay chưa chạm thiết bị nào".
- **Đề xuất sửa:** 1 điều kiện lọc trong `nearest()` + cùng điều kiện ở nhánh cầm lại, kèm test theo đặc tả Phiên 01. Đây vẫn là mục nhỏ nhất, độc lập với Vòng 31/32.

### 3. A3 còn nguyên — xoay vật con `inside-vessel` đang cầm vẫn bị reconcile nuốt yaw

- **Vị trí:** `src/hand-tracking/handMath.ts` `decideRotateTarget` nhánh holding (`:1514–1524`); `src/App.tsx:2085–2099` (reconcile nhánh `'inside-vessel'`).
- **Bằng chứng code thật:** nhánh holding vẫn chỉ kiểm 2 điểm chụm < 0,20 m quanh tâm vật cầm (`:1517–1522` `return held;`), **không kiểm `attachedToInstanceId`**; trong khi nhánh bench (`:1533–1534`) vẫn loại rõ vật gắn + vật trên kệ (`if (c.attachedToInstanceId) continue; if (c.attachmentSlot === 'shelf') continue;`) — cùng một quy tắc, hai nơi làm khác nhau, y hệt Phiên 01. Reconcile `'inside-vessel'` vẫn ghi đè `rotationRad: [0, vRotY, 0]` (yaw của cha, `:2098`). Vòng 31 không chạm 2 chỗ này. Hệ quả không đổi: cầm nhiệt kế đang cắm trong cốc + chụm tay 2 → đích xoay là nhiệt kế → viewport damp trực quan theo delta, App commit yaw 100 ms/lần → reconcile ghi đè về yaw cốc → góc không bao giờ chốt, nhiệt kế nhấp nháy mỗi 100 ms; guard không bị ảnh hưởng.
- **Hành vi đúng:** như Phiên 01 — cầm vật con `inside-vessel` + chụm tay 2 → **không bắt đầu xoay** (tracker về idle, không phát `'rotate'`); xoay vật cha thì vật con xoay theo qua reconcile (đã đúng từ Vòng 30b R3). Chỉ loại slot này; `balance-pan`/`caliper-jaws`/`dynamometer-hook` reconcile chỉ ghi đè `positionM`, không chạm `rotationRad`, nên xoay vật trên cân/kẹp/móc vẫn chốt yaw bình thường.
- **Đề xuất sửa:** nhánh holding của `decideRotateTarget` trả `null` khi `held.attachedToInstanceId !== null && held.attachmentSlot === 'inside-vessel'` (ghi chú rõ vì sao chỉ loại slot này), kèm test theo đặc tả Phiên 01. Lưu ý tương tác với phát hiện 1: A3 và KT-01 cùng vùng xoay nhưng khác nguyên nhân (đích xoay sai vs yaw stale) — sửa A3 không sửa KT-01 và ngược lại; không gộp.

### 4. Doc drift đã đủ lớn — đề xuất "gộp cùng vòng gần nhất" của Phiên 01 đã không xảy ra ở Vòng 31, cần một vòng doc riêng (doc-only, không chạm code)

- **Vị trí (đã kiểm lại từng chỗ sau Vòng 31):**
  - `docs/implementation/HAND_ROADMAP_IRONMAN.md` — header dòng 3–4 vẫn "LỘ TRÌNH — chưa viết code" + "(v2.5.0 + Vòng 1–25; battery 2.391 PASS)"; §1.1 dòng 76–78 vẫn "Tay ảo trong sim: CHƯA CÓ", "Cử chỉ 2 tay: CHƯA CÓ", "Suy luận ý định: CHƯA CÓ"; §5 GĐ5 dòng 407–414 vẫn "(chưa thiết kế chi tiết — chỉ khung)" + "Không hứa ngày"; §8.1 dòng 481–482 vẫn chunk "hiện 973.245 B — biên ~75 KB" (nay 992.114 B, dư 56.462 B). Nay còn sai thêm một vòng nữa so với Phiên 01 (Vòng 31 + GĐ5 đã xong).
  - `~/workspace/goals/openlab-3d-v2-5-0-release-and-vercel-deployment/GOAL.md:13,16–19` — dòng 13 vẫn "Vòng 1–16 … tổng 2.041 test xanh, chunk chính 968.197 B"; mục "Còn chờ" vẫn "Đẩy Vòng 6–16 lên GitHub", "Rubric C-20: chờ user duyệt số" (đã duyệt Vòng 24), "Follow mechanism: chờ user trả lời 6 câu hỏi UX" (đã xong Vòng 23). Nay đúng phải là: Vòng 1–31 + GĐ1–GĐ5, 3.103 PASS (theo phép cộng baseline — xem lưu ý đầu báo cáo), chunk 992.114 B, 67/67 script; phạm vi chưa đẩy là Vòng 6–31 + GĐ1–GĐ5.
  - Space "Quản lý dự án OpenLab 3D" — theo V31 §10 (tôi **không tự mở space để kiểm chứng** trong phiên này, ghi theo V31 như Phiên 01): C-20 vẫn `doing`, không có mục nào cho Iron Man GĐ1–GĐ5.
  - PDF lộ trình v2 §7 (`~/workspace/goals/.../files/lo-trinh-chuan-quoc-te-openlab-3d/lo-trinh-chuan-quoc-te-openlab-3d.pdf`, tôi trích text bằng `pdftotext`): HAND-00..HAND-03 vẫn ở dạng kế hoạch (dòng ~263–332 của bản trích: "HAND-00 spike…", "HAND-01 nguyên mẫu…", "HAND-02 làm cứng…", "HAND-03 mở rộng…") — nay GĐ1–GĐ5 đã implement xong; cần bản v3 nếu muốn cập nhật.
  - `docs/implementation/HAND_GD5_ROTATE_PULL_DESIGN.md` §3.5 (dòng 313–316) vẫn ghi 3 tầng "dock verdict > R10 free landing > hành vi cũ"; §3.2 vẫn mô tả dock lại bằng "slot cũ + đích cũ đã lưu trong ref lúc chụm" trong khi Vòng 30a đã làm bằng `checkHandRedock` tại điểm tay (cho phép cắm vào bình khác). Cả hai đều đã có đính chính trong doc vòng làm (Vòng 30a §2.1–2.2, §2.7) nhưng **chưa cập nhật ngược vào doc thiết kế**.
  - Doc vòng làm cũ cũng đã lệch: `INTL_VONG29_HAND_DROP_LANDING.md` §2.2 (dòng 34) vẫn ghi 3 tầng "verdict ống đong > R10 > hành vi cũ"; `HAND_GD5_PULL_APART.md` §2 (dòng 62) vẫn ghi 4 tầng "verdict ống đong > verdict gắn lại > R10 > hành vi cũ" — nay code đã là 5 tầng. Đây là **drift mới do chính Vòng 31 gây ra ở tầng doc**: mỗi vòng chỉ cập nhật doc của mình, doc cũ không ai sửa.
  - Số dòng tham chiếu trong `HAND_GD1_AVATAR_GRAB.md:15` (~:4320/:6211/:2321) và `HAND_GD2_DEPTH.md:106` (`LabViewport3D.tsx:4301`, `:6287–6290`) vẫn là số cũ (xem GHI CHÚ 8).
- **Bằng chứng cho đánh giá "gộp chung không còn đúng":** Phiên 01 backlog #15 + Điều hành §8 quyết "làm chung một lần cùng vòng gần nhất, không tách vòng code riêng". Vòng 31 **là** vòng gần nhất — và nó chỉ sửa đúng comment `App.tsx` tại chỗ nó chạm (xem "KIỂM TRA ĐÃ ĐẠT" dưới), không cập nhật roadmap/GOAL/design doc/PDF nào. Đó không phải lỗi của người làm Vòng 31 (phạm vi vòng là 1 mục code, doc ngoài phạm vi sẽ bị bỏ lại là đúng quy trình) — mà là bằng chứng rằng **cơ chế "gộp chung" không tự xảy ra**: khi vòng nào cũng là 1 mục code thì doc trạng thái không bao giờ tới lượt. Drift nay trải 8+ tài liệu + 1 con số tổng PASS chưa chốt cách đếm, và người mới đọc roadmap sẽ tưởng GĐ1–GĐ5 chưa làm — rủi ro hiểu sai trạng thái đã vượt ngưỡng "sửa ké".
- **Hành vi đúng:** một khối trạng thái ở đầu `HAND_ROADMAP_IRONMAN.md` (ngày cập nhật + GĐ1–GĐ5 đã implement + verify, trỏ sang doc từng GĐ và Vòng 29/30/31) + sửa §5/§8.1 + cập nhật GOAL.md + space + đính chính §3.2/§3.5 của doc thiết kế GĐ5 + ghi 5 tầng vào doc V29/V30a (hoặc ghi rõ "doc vòng làm là ảnh chụp thời điểm, thứ tự hiện tại xem App.tsx") + chốt cách đếm tổng PASS (3.103 baseline vs đếm chuẩn) trước khi trích dẫn. Không viết lại nội dung đánh giá gốc của roadmap (ảnh chụp thời điểm trước khi làm — giá trị lịch sử còn nguyên).
- **Đề xuất (mức tổng quan):** tách thành **một vòng doc riêng, doc-only, không chạm code/script** (không cần battery, chỉ cần đối chiếu lại từng dòng trạng thái với code), thay vì tiếp tục "gộp cùng vòng gần nhất". Nếu Điều hành muốn giữ cơ chế gộp thì ít nhất phải gắn **checklist doc có tên** vào vòng kế tiếp (V32), không để ở dạng "làm chung một lần" không có chủ sở hữu.

### 5. Mâu thuẫn từ vựng còn nguyên trong lộ trình (Phiên 01 phát hiện 9)

- **Vị trí:** `HAND_ROADMAP_IRONMAN.md:191` (G8) và `:411` (§5 GĐ5), đối chiếu `HAND_GD5_ROTATE_PULL_DESIGN.md` D1 (§2) + code.
- **Bằng chứng code thật:** (a) Lộ trình G8 vẫn ghi kéo rời là "tay trái giữ, tay phải kéo" (2 tay), nhưng thiết kế GĐ5 + code Vòng 30a làm kéo rời bằng **1 tay** (kéo vật con đang gắn; ngưỡng 3 cm/1 cm đo theo điểm tay — `handMath.ts:1337–1339` `PULL_DETACH_DISTANCE_M = 0,03`). (b) Lộ trình §5 GĐ5 vẫn ghi xoay là "xoay vật quanh trục giữa 2 tay", nhưng thiết kế D1 chốt "chỉ xoay quanh trục dọc **Y qua tâm vật**" và code thực thi đúng vậy (`TwoHandRotateTracker` + `commitHandRotation` ghi yaw của vật; viewport damp `rotation.y` của đích). Lưu ý phân biệt: thiết kế D2 nói góc xoay lấy từ **vector giữa 2 tay trong mặt phẳng ảnh** — đó là **nguồn đo góc**, không phải trục xoay; câu lộ trình "quanh trục giữa 2 tay" nhập nhằng nguồn đo với trục xoay nên vẫn sai.
- **Hành vi đúng:** lộ trình §2.2 G8 và §5 GĐ5 dùng đúng từ vựng đã chốt ở thiết kế GĐ5 (kéo rời 1 tay; xoay quanh trục Y qua tâm vật; góc lấy từ vector giữa 2 tay).
- **Đề xuất sửa:** sửa 2 câu trong lộ trình khi làm vòng doc (phát hiện 4). Không đổi code, không đổi test.

---

## GHI CHÚ

### 6. Ba giới hạn B1–B3 từ V31 §6 còn nguyên — tôi đồng thuận, không rà lại code guard trong phiên này

- **B1 — WF-06: xoay thấu kính/màn 90° vẫn pass s3 (guard không đọc yaw).** Ghi theo V31 §6 + thiết kế GĐ5 §2.7 ("cần mô hình quang học nghiêng — ngoài phạm vi phase cử chỉ"). Backlog dài hạn.
- **B2 — Kéo rời 3 cm lật guard khi bầu nhiệt kế vẫn ngập nước.** Ghi theo thiết kế GĐ5 §3.2 + `HAND_GD5_PULL_APART.md` §3: guard lật theo **trạng thái gắn (ý định lấy ra)**, không theo vị trí bầu; đã chấp nhận, chỉ làm phương án chính xác (tách khi bầu vượt miệng bình) nếu giáo viên yêu cầu.
- **B3 — Tay không rót nước → WF-10 s2 không làm được hoàn toàn bằng tay.** Ghi theo V31 §6: không có cử chỉ pour cho tay; dock vòi bình cấp +25 ml/lần sẽ vượt 92 ml nên cũng không giải quyết s2. Cần thiết kế cử chỉ rót riêng — backlog.

### 7. Vòng 31 dùng cơ chế verdict thứ ba (gọi trực tiếp hàm thuần) khác 2 verdict trước (event đồng bộ qua viewport) — khác biệt có lý do, nhưng chưa ghi thành quy ước

- **Vị trí:** `src/App.tsx:2777–2801` (`resolveHandGauzeDrop` gọi trực tiếp) đối chiếu verdict ống đong (`:2721–2753`, dispatch `'openlab:cylinder-drop-check'`) và verdict gắn lại (`:2755–2765`, `requestHandRedockVerdict` dispatch `'openlab:hand-redock-check'`).
- **Bằng chứng:** 2 verdict trước phải đi qua event vì logic check sống trong `LabViewport3D` (chunk lazy); verdict lưới gọi trực tiếp được vì `computeGauzeSnapTarget`/`resolveHandGauzeDrop` đã nằm ngoài chunk lazy (App đã import `resolveHandDropLanding` từ cùng file `gauzeSnap.ts`). Lý do đã ghi rõ trong doc Vòng 31 §2 — **đây là khác biệt có lý do, không phải drift lặng**. Nhưng doc thiết kế GĐ5 §3.5 vẫn mô tả một kênh verdict duy nhất ("mở rộng kênh `openlab:hand-drop-verdict`"), nên người làm verdict thứ tư sau này sẽ không biết chọn cơ chế nào.
- **Đề xuất:** khi làm vòng doc (phát hiện 4), ghi thêm một bảng nhỏ ở §3.5: 3 verdict hiện tại dùng cơ chế nào + tiêu chí chọn (check sống ở chunk lazy → event đồng bộ; hàm thuần đã ngoài chunk lazy → gọi trực tiếp). Không đổi code.

### 8. Số dòng tham chiếu trong doc GĐ1/GĐ2 vẫn trôi (như Phiên 01)

- `HAND_GD1_AVATAR_GRAB.md:15` vẫn ghi tạo avatar "sau selectionRing (~:4320)", khối per-frame "(~:6211)", refs "(~:2321)"; `HAND_GD2_DEPTH.md:106` vẫn ghi bóng đáp tạo tại `LabViewport3D.tsx:4301`, đặt tại `:6287–6290`. File `LabViewport3D.tsx` nay 17.859 dòng; theo doc GĐ3 thì tay ảo nay ở ~:4375/:4422, khối per-frame ở ~:6317+, `ghostDisc`/`ghostLine` tạo tại :4436–4437. Chỉ làm chậm người đọc theo doc; sửa theo quy ước symbol/hàm khi làm vòng doc (phát hiện 4).

### 9. Đính chính s1h/s1i trong doc Vòng 31 §4 — tôi tự kiểm chứng guard, cách diễn đạt của Vòng 31 là đúng

- **Vị trí:** `src/experiments/ExperimentWorkflows.ts:1075` (s1h) và `:1081` (s1i).
- **Bằng chứng:** s1h: "Đáy cốc đang ở … cm so với mặt bàn — chưa đặt lên mặt lưới (mặt lưới cao 9,3 cm)" — fail theo **y**; s1i: "Cốc đang lệch khỏi tâm lưới … cm" — fail theo **XZ khi đã ở cao độ lưới**. Đúng như doc Vòng 31 §4: cốc thả lệch ≥ 5 cm → không dock → R10 đáp xuống bàn y = 0 → fail **s1h** (giống hệt chuột); s1i chỉ sinh ra khi cốc đã ở cao độ lưới nhưng lệch tâm — trạng thái không sinh ra từ một lần thả nào. Ghi lại để phiên sau khỏi "sửa" nhầm brief cũ.

### 10. Các mục chỉ kiểm được bằng tay thật / máy thật / lab / người ngoài — còn nguyên, cộng thêm 4 mục Vòng 31 §7

- Danh sách Phiên 01 GHI CHÚ 12 còn nguyên: dấu Z tay ảo; dấu `n_z` (luật đóng băng chỉ dùng `|n_z|` nên hành vi không bị ảnh hưởng); dấu chiều xoay `HAND_ROTATE_SIGN = -1` (`handMath.ts:1449`); hằng số mapping chưa hiệu chỉnh bằng tay thật (log 0,63; vùng chết 0,05; nhảy cỡ 25%; `|n_z| ≥ 0,5`; dải tỉ lệ [0,4, 2,5]; ổn định hiệu chuẩn 5%; 3 khung mở lại Z); hiệu chuẩn tay 2 dùng chung `s_ref`; cổng 2 tay 40 ms/5 s; cảm giác zoom/kéo/xoay/trượt lúc đáp; β One Euro = 0 chưa tune (`handMath.ts:111`); cổng Web Worker `shouldTryWebWorker`; đo máy trường yếu thật theo checklist GĐ4 §7; lab xác nhận (SOC 12 Ω, khối lượng/kích thước 10 asset mới, module PHM orphan); C-24/C-25 (WebXR/AR, Giai đoạn 4); INT-40/INT-41, INT-11 chờ người ngoài.
- Thêm từ Vòng 31 §7 (chưa kiểm được ở local): cảm giác đặt cốc lên lưới bằng tay (snap 5 cm có vừa tay không); vật đáp cạnh đèn + modal Socrates khi thả lệch (HEATER_NO_PROTECTION); `place` vs `release` lên lưới khác nhau ra sao; buông cốc ở độ cao thấp hơn mặt lưới (snap nhảy lên 0,093 m) có giật không; WF-11 trọn vẹn bằng tay trên UI thật.

---

## KIỂM TRA ĐÃ ĐẠT (nhất quán — ghi để khỏi làm lại)

**Thứ tự ưu tiên lúc đáp tay giờ đủ 5 tầng — code + comment đều đúng:**
`src/App.tsx` `startHandDrop` thực thi đúng thứ tự **verdict ống đong (Vòng 16) > verdict gắn lại (Vòng 30a) > verdict lưới (Vòng 31) > R10 (Vòng 29) > hành vi cũ**:
- Verdict ống đong `:2721–2753` (chỉ khi `kind === 'specimen'`); verdict gắn lại `:2755–2765` (`if (!handVerdict)`); verdict lưới `:2777–2801` (`if (!handVerdict && !handRedock)`, qua helper thuần mới `resolveHandGauzeDrop`); R10 `:2813–2822` (`if (!handVerdict && !handRedock && !handGauze)`); cao độ đáp chung `dockY = handGauze ? GAUZE_SURFACE_Y_M : redockDockY` (`:2836`, 0,093 m khi có verdict lưới); tâm rơi thêm mắt xích `handGauze?.pos` (`:2896–2901`); nhánh `landed` mới `else if (handGauze)` (`:2937–2946`) → `handlePhysicalDockInteraction` slot `'on-gauze'` tại `[pos, 0,093, pos]`.
- **Comment đã sửa đúng 5 tầng** (`:2803–2810`): "Thứ tự ưu tiên lúc đáp: verdict dock ống đong (Vòng 16) > verdict gắn lại (Vòng 30a) > verdict lưới (Vòng 31) > R10 free landing > hành vi cũ" — phát hiện 5 của Phiên 01 (comment ghi sai 3 thay vì 4 tầng) **đã xong**, đúng như doc Vòng 31 §3 nói.
- Điểm đáp dự đoán tính **1 lần** (`releaseDrift`, `:2783–2792`) dùng chung cho verdict lưới và R10 — nhất quán; khi có verdict ống đong thì drift giữ 0 nhưng `handFreeLanding` cũng null nên không ảnh hưởng — không xung đột.
- `resolveHandGauzeDrop` (`src/three-runtime/gauzeSnap.ts:395–422`): tìm lưới GRD đầu tiên còn trên bàn (visible, không trên kệ, archetype `wire-gauze`), gọi `computeGauzeSnapTarget` (XZ < 0,05 m → y = 0,093). Đường chuột `evaluateLabDockingTarget` (`LabViewport3D.tsx:7155–7163`) cũng dùng `find` lưới đầu tiên + cùng `computeGauzeSnapTarget` — **parity tay–chuột là chính xác, kể cả trường hợp có 2 lưới** (cả hai đều lấy lưới đầu tiên trong `instances`, không lấy lưới gần nhất). Không có xung đột V31 vs V29/30: `computeGauzeSnapTarget`/`findFreeBenchLanding`/`invalidateGauzeAttachments` không sửa; verdict gắn lại, R10, kéo rời, xoay đều không chạm; áp dụng cho cả 3 đường thả (`release`/`place`/`tracking-lost` đều qua `startHandDrop`, `:3110/:3132`).

**Các quyết định đã chốt — vẫn nhất quán (tôi tự grep lại sau Vòng 31):**
- Zoom = zoom khung nhìn, không scale vật; mirror identity có chủ đích; calibration session-only; cổng 2 tay 40 ms/5 s; ngưỡng kéo rời 3 cm/1 cm; `HAND_ROTATE_SIGN = -1` (`handMath.ts:1449`); ngưỡng degrade 50/100/150 ms — tất cả còn nguyên như Phiên 01 đã kiểm (Vòng 31 không chạm `handMath.ts`, `HandCameraPanel.tsx`, `LabViewport3D.tsx`).
- WF-11 s1 giờ làm được hoàn toàn bằng tay: cốc dock tay lên lưới (y = 0,093, `'on-gauze'`) → guard đọc trạng thái đã dock, pass s1k khi đủ stack (nhiệt kế trong cốc + đèn dưới vòng); cơ chế follow Vòng 23/25 áp dụng như cũ vì trạng thái `'on-gauze'` đã đúng. Script mới `scripts/verify-vong31-hand-gauze-drop.ts` 54 checks (529 dòng) theo parent/doc đã kiểm chứng.

**Completeness so với lộ trình (đánh giá tổng quan):**
- HAND GĐ1–GĐ5: **hoàn tất về mặt code** (nay cộng thêm Vòng 31 verdict lưới). Vòng 31 là vòng tay cuối cùng trong backlog Phiên 01 §4 còn thiếu ở tầng chức năng tay–chuột parity; các mục tay còn lại (KT-01/A4, A2, A3) là lỗi nhất quán, không phải thiếu chức năng.
- C-01..C-25 / INT-0..INT-4: tôi **không rà lại toàn bộ** trong phiên này (như Phiên 01); những mục còn lại mà tôi thấy rõ từ doc vẫn như Phiên 01: C-24/C-25 hoãn tới Giai đoạn 4; INT-40/INT-41 cần người ngoài; INT-11 chờ giáo viên duyệt; PDF lộ trình v2 §7 nay lỗi thời sau GĐ1–GĐ5 (xem phát hiện 4).

---

## BẢNG ĐỐI CHIẾU PHÁT HIỆN PHIÊN 01 → SAU VÒNG 31

| # | Phát hiện Phiên 01 | Trạng thái sau Vòng 31 |
|---|---|---|
| 1 | **A1 — Tay không đặt được cốc lên lưới (nghiêm trọng)** | **Đã xong.** Verdict lưới đã thêm (`App.tsx:2777–2801`, `gauzeSnap.ts:395–422`); 5 tầng đáp đủ; WF-11 s1 làm được bằng tay; script verify-vong31 54 checks. |
| 2 | **A2 — `nearest()` cầm được vật kệ/vật ẩn (nên sửa)** | **Còn đúng, nguyên vẹn.** `App.tsx:2539–2572` không đổi; Vòng 31 không chạm. |
| 3 | **A3 — Xoay vật con `inside-vessel` bị reconcile nuốt (nên sửa)** | **Còn đúng, nguyên vẹn.** `handMath.ts:1514–1524` + `App.tsx:2085–2099` không đổi; Vòng 31 không chạm. |
| 4 | **A4 — Buông trong lúc xoay mất góc cuối (nên sửa)** | **Còn đúng; ĐỔI MỨC khi đọc gộp với KT-01 → nghiêm trọng** (xem phát hiện 1). `dropStep :2908` + nhánh `move :3089` vẫn ghi yaw cũ từ snapshot; Vòng 31 không chạm. Theo quyết định Phiên 01 §5.2, không còn vòng riêng cho A4. |
| 5 | **Comment thứ tự đáp ghi sai 3 thay vì 4 tầng (nên sửa)** | **Đã xong.** `App.tsx:2803–2810` nay ghi đúng 5 tầng. (Nhưng doc thiết kế GĐ5 §3.5 + doc V29/V30a vẫn ghi 3–4 tầng — xem phát hiện 4.) |
| 6 | **`HAND_ROADMAP_IRONMAN.md` lỗi thời toàn diện (nên sửa)** | **Còn đúng, nặng hơn.** Thêm Vòng 31 vào khoảng lệch (header vẫn Vòng 1–25 / 2.391 PASS; §8.1 vẫn chunk 973.245 B). |
| 7 | **Số dòng tham chiếu doc GĐ1/GĐ2 đã trôi (ghi chú)** | **Còn đúng.** `HAND_GD1:15`, `HAND_GD2:106` chưa sửa. |
| 8 | **Thiết kế GĐ5 §3.2 về dock lại bị Vòng 30a thay bằng cơ chế khác (ghi chú)** | **Còn đúng.** §3.2 + §3.5 chưa cập nhật ngược; nay §3.5 còn lệch thêm 2 tầng. |
| 9 | **Mâu thuẫn từ vựng G8 / trục xoay (ghi chú → nên sửa)** | **Còn đúng, cả 2 chỗ.** Roadmap `:191` (kéo rời 2 tay) và `:411` ("quanh trục giữa 2 tay") chưa sửa. Tôi nâng lên **nên sửa** (gộp vào vòng doc, phát hiện 4) vì từ vựng sai ở tài liệu gốc của lộ trình, không phải doc vòng làm. |
| 10 | **B1/B2/B3 — giới hạn đã biết (ghi chú)** | **Còn đúng.** Không rà lại code guard phiên này; ghi theo V31 §6. |
| 11 | **`GOAL.md` + space lỗi thời (ghi chú)** | **Còn đúng, nặng hơn.** GOAL.md:13,16–19 vẫn Vòng 1–16 / 2.041 test / 968.197 B; space C-20 vẫn `doing` (theo V31 §10, tôi không tự mở space). |
| 12 | **Chỉ kiểm được bằng tay thật/máy thật/lab/người ngoài (ghi chú)** | **Còn đúng, cộng thêm 4 mục** từ Vòng 31 §7 (cảm giác đặt cốc lên lưới, modal khi thả lệch, `place` vs `release` lên lưới, snap nhảy lên từ dưới mặt lưới). |

**Tổng kết đếm (phiên này):** nghiêm trọng **1** (KT-01/A4 gộp — A1 đã đóng nên không còn nghiêm trọng nào khác thuộc phạm vi tổng quan), nên sửa **4** (A2, A3, doc drift, từ vựng), ghi chú **5** (B1–B3, cơ chế verdict thứ ba, số dòng GĐ1/GĐ2, đính chính s1h/s1i, chỉ-kiểm-bằng-tay-thật). Không có phát hiện nghiêm trọng mới nào do Vòng 31 gây ra.

---

## ƯU TIÊN LỚN NHẤT LÚC NÀY (góc tổng quan — không kết luận thay Điều hành)

**KT-01 (+ A4 gộp) — sửa race xoay/cầm làm yaw mất nhất quán (Vòng 32 theo quyết định Phiên 01 §4).**

Vì, theo tiêu chí của tôi (nhất quán tổng thể/thành phần, rồi tới completeness):
1. **A1 đã đóng** — không còn lỗ hổng chức năng nào chặn cả một workflow ở tầng tay. KT-01 nay là mục duy nhất còn lại làm **một tính năng tay mất nhất quán trong toàn bộ phiên dùng** (mọi phiên xoay đều giật/lệch, không chỉ lúc buông), trong khi A2/A3 chỉ là lỗi biên/trực quan (cầm nhầm vật kệ, xoay vật con vô ích) và không khóa workflow nào.
2. **Phạm vi đã được Kỹ thuật Phiên 01 mô tả đầy đủ** (cùng gốc stale closure; sửa đúng KT-01 thì A4 biến mất) và **kiểm định được ở local** nếu có harness App-level (KT-06) — điều kiện tiên quyết mà Phiên 01 §3.4 đã nêu; làm A1 trước không cản trở việc này vì khác nhánh code (verdict đáp vs commit xoay).
3. **Doc drift tuy lớn nhưng không chặn học tập** — nó làm chậm người làm vòng sau và gây hiểu sai trạng thái, nhưng không làm học sinh fail bài hay làm sai khoa học. Vì vậy tôi xếp vòng doc riêng **ngay sau V32** (hoặc gắn checklist doc có tên vào V32 nếu Điều hành muốn giữ 1 vòng), không xếp trước KT-01.
4. Sau KT-01, thứ tự theo góc tổng quan: **A2 → A3 → vòng doc riêng →** các mục guard/pháp lý thuộc phạm vi Chuyên môn/Ứng dụng (WF-05, N-2…) theo xếp hạng của Điều hành Phiên 01 §4 (V33/V34) — tôi không xếp lại các mục ngoài phạm vi tổng quan.

**Điểm bất đồng / lưu ý cho AI Điều hành:** tôi **đồng thuận** với quyết định Phiên 01 §4 (V32 = KT-01+A4, V33 = WF-05 sau xác minh solver, V34 = N-2) và không có bất đồng mới với V31. Điểm duy nhất tôi **đổi so với Phiên 01**: (a) A4 từ **nên sửa** lên **nghiêm trọng** khi đọc gộp với KT-01 (lý do ở phát hiện 1 — phạm vi là toàn phiên xoay, không chỉ lúc buông); (b) cập nhật doc từ "gộp cùng vòng gần nhất" thành **cần vòng doc riêng** (lý do ở phát hiện 4 — cơ chế gộp đã không xảy ra ở Vòng 31). Cả hai đều là thay đổi đánh giá của riêng AI Tổng quan, trình Điều hành quyết. Ngoài ra tôi không đề xuất sửa code chi tiết (phần của AI Kỹ thuật) và không kết luận thay Điều hành — báo cáo này chỉ là đánh giá tổng quan.

**Giới hạn của báo cáo này (nói thẳng):** tôi không tự chạy tsc/build/battery (dùng số parent đã kiểm chứng: 67/67 script, chunk 992.114 B); tôi không rà lại toàn bộ C-01..C-25 từng hạng mục; B1/B2/B3 và space quản lý dự án tôi ghi theo V31 §6/§10, chưa tự kiểm chứng độc lập trong phiên này; mọi số test/chunk trong báo cáo đều lấy từ kết quả chạy thật đã ghi trong doc/parent, các số còn lại (vd residual ≤ ~9° ở A4) đã ghi rõ là ước lượng chưa đo.

— AI Tổng quan, Hội đồng AI OpenLab 3D, Phiên 02, 2026-11-27. Chỉ đọc + đánh giá; không sửa code, không git/push/merge.
