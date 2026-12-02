# BÁO CÁO TỔNG QUAN — HỘI ĐỒNG AI CẢI TIẾN OPENLAB 3D, PHIÊN 11

**Ngày:** 2026-11-28
**Người lập:** AI Tổng quan (theo điều lệ `docs/implementation/HOI_DONG_AI_OPENLAB.md` §1.1)
**Ngôn ngữ:** tiếng Việt

## 0. Trạng thái hệ thống lúc đánh giá + tổng số phát hiện

- Bản sao chạy thử `~/workspace/openlab-3d-v250-run` = v2.5.0 + Vòng 1–40 + Iron Man GĐ1–GĐ5 (sau Vòng 40, chưa có code mới nào sau V40).
- Vòng 40 (N-2) đã xong và **parent đã kiểm chứng độc lập 01:18–01:29 ngày 2026-11-28**: script V40 **78 PASSED / 0 FAILED / 0 SKIPPED**, tsc 0, build 0, chunk chính **1.002.088 B**, battery **76/76 script exit 0, 0 FAIL**, i18n **260/0/1**. V40 local only, chưa đẩy GitHub; web hiện tại vẫn Batch 1 + Vòng 1–5 (PR #7 đã merge).
- **Kiểm định chạy lại thật trong phiên này:** Tổng quan chạy lại script V40 **2 lần với 2 kết quả khác nhau — đã tìm ra nguyên nhân** (xem §1.5 + TQ-11-S-4): lần 1 (trước khi có file Phiên 11) **78 PASSED / 0 FAILED / 0 SKIPPED**, khớp đúng số parent; lần 2 (sau khi 4 báo cáo Phiên 11 được viết) **77 PASSED / 1 FAILED** — 1 fail duy nhất là check đếm "(V40)" trong `hoi-dong/` của script V40 §6, vỡ do chính các báo cáo Phiên 11 (không phải hồi quy V40). Chạy lại `npx tsc --noEmit` (exit 0); kiểm file chunk build `dist/assets/index-Ck4EJOlS.js` = **1.002.088 B** (khớp đúng số parent); đếm `scripts/verify-*.ts` = **76 file** (khớp số battery); kiểm lại toàn bộ bảng "địa chỉ chuẩn hiện hành" (12/12 đúng — xem §2); chạy lại toàn bộ battery trong phiên (76 script, 2 fail — cả 2 đều đã giải thích, xem §1.5 + TQ-11-G-7).

**Tổng số phát hiện Phiên 11 (vai Tổng quan): 2 nghiêm trọng (đều kế thừa, 0 mới) / 4 nên sửa (mới) / 7 ghi chú (mới).**

| Mức | Mới | Kế thừa | Nhãn |
|---|---|---|---|
| Nghiêm trọng | 0 | 2 | S-17, UD-N-1 |
| Nên sửa | 4 | 0 | TQ-11-S-1, TQ-11-S-2, TQ-11-S-3, TQ-11-S-4 |
| Ghi chú | 7 | 0 | TQ-11-G-1 … TQ-11-G-7 |

**Quy ước nhãn:** nhãn mới của phiên này có hậu tố `-11-` (vd. TQ-11-S-1); nhãn kế thừa giữ nguyên tên cũ. Không viết "N-1" trần — **TQ-N-1** (doc drift) khác **UD-N-1** (chưa lên web).

**Kết quả lớn nhất của phiên:** V40 triển khai đúng phạm vi đóng băng Phiên 10 §3 (A + B + C + D — xem §1), không hồi quy đo được ở tầng sản phẩm, không dời địa chỉ chuẩn nào, không gây drift mới ở tầng code; toàn bộ drift còn lại đều ở tầng doc và đều nhỏ (1 cụm từ roadmap, 1 dòng doc V39). Điểm mới quan trọng nhất: **check khóa D3 của script V40 (§6) đếm tuyệt đối "(V40)" trên toàn `hoi-dong/` nên vỡ ngay khi Phiên 11 viết báo cáo (TQ-11-S-4) — battery sẽ đỏ ở mọi phiên sau cho tới khi check đó được giới hạn phạm vi; đây là lỗi harness giòn (họ KT-08-S-1), không phải hồi quy V40.** Điểm mới thứ hai: **V41 vẫn chưa đủ điều kiện giao** — không có file thiết kế WF-05 bước 2 (TQ-11-S-3) — nên theo phương án dự phòng Phiên 10 §4, **A3 là vòng code tiếp theo làm được ngay**.

---

## 1. V40 triển khai đúng phạm vi Phiên 10 §3 không

### 1.1 Mục A — V40-code (N-2, phần code)

| Hạng mục Phiên 10 §3 | Bằng chứng gốc đã đọc | Kết luận |
|---|---|---|
| A1. Cờ theo phiên (thay cờ vĩnh viễn) | `src/packaging/cameraConsent.ts` toàn văn (117 dòng): header :1–24 ghi rõ "THEO PHIÊN (V40): cờ ghi vào sessionStorage, KHÔNG còn localStorage"; module thuần nhận storage làm tham số (không tự chọn storage); `src/App.tsx:6584` đọc cờ bằng `hasCameraConsent(window.sessionStorage)`; `src/App.tsx:6751` ghi cờ bằng `recordCameraConsent(window.sessionStorage, { parentConfirmed: true })`; `src/App.tsx:6752` gọi `clearLegacyCameraConsent(window.localStorage)` khi ghi cờ mới | **Đúng.** Cờ cũ localStorage không còn được đọc ở đâu (grep `localStorage` quanh cổng đồng ý chỉ còn dòng xóa cờ cũ :6752 + công tắc giáo viên — xem A3). |
| A2. Checkbox/xác nhận riêng của phụ huynh trước khi ghi cờ | `src/components/modals/PrivacyPolicyModal.tsx`: state `parentConfirmed` :39 (reset mỗi lần mở — xem dưới); checkbox `checked={parentConfirmed}` :89 + nhãn `t('privacy.parentConfirmLabel')` :93; nút Đồng ý `disabled={!parentConfirmed}` :122 + handler `parentConfirmed && onConsent?.(true)` :123; module `recordCameraConsent` chỉ ghi khi `opts.parentConfirmed === true` (`cameraConsent.ts:66–68`, không có thì trả `false`, không ghi gì); `hasCameraConsent` chỉ công nhận cờ có `parentConfirmed === true` (`cameraConsent.ts:40–50` — cờ cũ trước V40 không có trường này → không được công nhận → hỏi lại) | **Đúng, phòng thủ 2 lớp như phạm vi yêu cầu.** Chữ modal không sửa (chữ đã đúng luật — `vi.ts:1299–1300` vẫn đòi đồng ý của học sinh + cha mẹ/người giám hộ theo NĐ 13/2023 Điều 20). Key `privacy.parentConfirmLabel` có ở cả 2 ngôn ngữ (`src/i18n/vi.ts:1301`, `src/i18n/en.ts:1295`, mỗi file 2 dòng key + value — khớp A4 "2 + 2"); đếm khối `privacy:` trong `vi.ts` = **24 key** (khớp doc V40 "23 → 24 key"). |
| A3. Công tắc giáo viên giữ nguyên giới hạn đã biết | `cameraConsent.ts:100–117`: `isTeacherCameraDisabled` / `setTeacherCameraDisabled` vẫn localStorage máy giáo viên; comment :21–24 vẫn ghi rõ giới hạn "KHÔNG phải chính sách phía máy chủ" | **Đúng.** Không tuyên bố công tắc là chính sách máy chủ. |
| A4. Script verify mới + cập nhật script khóa (KT-08-S-1) | `scripts/verify-vong40-n2.ts` tồn tại, chạy lại **78/0/0** (xem §1.5); `scripts/verify-vong15-data-policy.ts` đã cập nhật: header :8–9 ghi sessionStorage + parentConfirmed, check từ chối ghi khi `parentConfirmed: false` (:80), check cờ cũ không được công nhận (:84), check `clearLegacyCameraConsent` xóa cờ cũ (:87–88); `scripts/verify-vong39-wf04-chu.ts:200–201` check GOAL.md "cập nhật tới Vòng 40" + space "Vòng 33–40" | **Đúng.** Sub-run khóa trong script V40 §7 (i18n, V15, V37, V39) đều exit 0 + FAILED == 0 ở lần chạy lại của phiên này. |

Chi tiết cần ghi rõ (đã đọc code, không suy đoán): checkbox reset mỗi lần mở modal bằng `useEffect` theo `isOpen` (`PrivacyPolicyModal.tsx:40–42`: `if (isOpen) setParentConfirmed(false)`), để học sinh sau (máy dùng chung) không thừa hưởng tick của người trước. Tên khóa `ol3d_camera_consent_v1` giữ nguyên (`cameraConsent.ts:26`) — đúng phạm vi (không đổi key).

### 1.2 Mục B — N-2-approval (phần chờ người, KHÔNG làm ở local)

Doc V40 §3 ghi đủ 3 điểm: nhà trường duyệt văn bản + mẫu đơn phụ huynh **chưa có gì**; quy trình máy dùng chung chính thức **chờ duyệt**; **"V40 KHÔNG tuyên bố 'xong N-2'"** — và script V40 §8 khóa đúng 2 câu này (đều PASS ở lần chạy lại). **Đúng — không có tuyên bố vượt phạm vi.**

### 1.3 Mục C — Tài liệu giáo viên (4 sửa, cùng file `HUONG_DAN_GIAO_VIEN_TAY.md`)

| Sửa Phiên 10 §3 | Bằng chứng gốc đã đọc | Kết luận |
|---|---|---|
| C1. Tiêu đề :3 "Vòng cập nhật: V37" → "V40" | `HUONG_DAN_GIAO_VIEN_TAY.md:3`: "**Vòng cập nhật:** V40 (Vòng 40, quyết định Hội đồng Phiên 10 §3)", ngày 2026-11-28 | **Đúng.** |
| C2. §2.3 +2 câu + đính chính Δt (UD-10-S-2 + CM-10-G-3) | `:28`: có câu "Nói trước cả lớp trước khi bấm giờ — đừng chờ thấy từng em bấm Δt nhỏ mới nói"; có câu trả lời chuẩn về điểm bước 1 ("theo rubric đã duyệt, bước chưa làm được tính 0 điểm — tức 1/3 điểm bài này; nhà trường đang xem lại cách tính này trước khi WF-04 vào pilot"); có đính chính "Cảnh báo Δt ≤ 0,90 s hiện không hiện ở card hướng dẫn — giáo viên nói miệng khi thấy học sinh bấm Δt nhỏ (cảnh báo chỉ nằm trong nhật ký sự kiện nếu mở ra xem)" | **Đúng cả 3 ý.** |
| C3. §2.4 +nửa câu biên ~285 ms (UD-10-S-3 + CM-10-G-2) | `:32`: "Chụm lại **ngay** khi vừa buông — đừng đợi gần hết 300 ms: buông rồi chụm ở 0,29–0,30 s vẫn trượt vì vật đã rơi ngoài tầm 20 cm (khoảng cách app tính đã nén chiều cao một nửa, nên 0,44 m rơi thật chỉ còn ~0,22 m hiệu dụng — vẫn ngoài 20 cm)." Số 300 ms / 20 cm / 0,44 m giữ nguyên | **Đúng.** |
| C4. §3 viết lại quy trình đổi học sinh + địa chỉ INT-11 (UD-10-S-4 + CM-10-G-10) | `:36`: "**Máy dùng chung (S-11) — biện pháp tạm (chưa duyệt chính thức):** khi đổi học sinh trên máy dùng chung, giáo viên đóng tab OpenLab 3D; nếu máy không có tài khoản riêng từng em, xóa dữ liệu trang web của trình duyệt đó rồi mở lại — học sinh sau sẽ được hỏi đồng ý camera lại từ đầu (đó là hành vi đúng, không phải lỗi). Quy trình chính thức chờ nhà trường duyệt."; `:39`: "xem bảng INT-11 trong doc V16 §4 / lộ trình chuẩn quốc tế"; `:37` bullet N-2 sửa tiền đề thành "đồng ý camera nay theo phiên (đóng tab là hỏi lại) và có checkbox xác nhận phụ huynh trong modal — nhưng nhà trường vẫn chưa duyệt bằng văn bản và chưa có mẫu đơn phụ huynh" | **Đúng cả 3 ý** (biện pháp tạm có bước cụ thể + địa chỉ INT-11 + tiền đề N-2 mới). |

### 1.4 Mục D — Dọn drift đánh số (5 nhóm)

| Nhóm Phiên 10 §3 | Bằng chứng gốc đã đọc | Kết luận |
|---|---|---|
| D1. GOAL.md 4 dòng lên Vòng 39 rồi chốt Vòng 40 | `GOAL.md:9` "cập nhật tới Vòng 40"; `:13` "Vòng 1–40", "76/76", "Vòng 6–40"; `:20` "Đẩy Vòng 6–40"; `:21` space "Vòng 33–40" (xem §5) | **Đúng đủ 4 dòng, đúng số hậu-V40.** |
| D2. Roadmap :13 "Vòng 1–38" → "Vòng 1–39" | `HAND_ROADMAP_IRONMAN.md:13` nay ghi "(Vòng 1–39, chưa lên web)" | **Đúng theo chữ quyết định — nhưng nay lại lệch 1 vòng** (xem TQ-11-S-1 §5: sau khi V40 xong, hộp này phải là Vòng 1–40 mới đúng trạng thái hiện hành). Đây là drift mới do cách đóng băng số tuyệt đối, không phải lỗi thực thi V40. |
| D3. Grep "(V40)" doc sống — 7 điểm, không sửa `hoi-dong/` | Xem §4: 7/7 điểm đã đổi sang "(V41)"; `hoi-dong/` còn đủ **31 điểm**; doc sống (trừ `hoi-dong/` + chính doc V40) chỉ còn **1 điểm** — ghi chú "(V40)" ở catalog map :60 | **Đúng đủ.** |
| D4. Đính chính doc V39 §2: tổng "31" → "32" + quy ước đếm | `INTL_VONG39_WF04_CHU.md:67` nay ghi "**32 dòng chạm** + 1 bảng chủ + 1 ghi chú đính chính, 12 file"; `:69` ghi chú đính chính đầy đủ ("tổng đúng là **32 dòng chạm** (cộng lại các hàng trong bảng: 8+2+4+0+1+1+7+2+2+2+1+1+1 = 32); '31' sai vì mục C đếm 0 dòng mới trong khi bảng đếm 1 dòng chạm" + quy ước đếm) | **Đúng ở §2 — nhưng còn sót 1 chỗ** (xem TQ-11-S-2 §5: doc V39 :93 vẫn ghi "thực tế 31 dòng chạm"). |
| D5. Catalog map :59 "5 bước" → "1 bước" + ghi chú :60 | `WORKFLOW_CATALOG_MAP.md:59`: "**1** bước: WF-04 bước 1"; `:60`: ghi chú "(V40)" đúng nội dung "Đã lỗi thời từ V34/V35: b.2/b.3 WF-04 và b.2/b.3 WF-05 nay pass được — xem doc V34/V35" | **Đúng.** Các bảng chi tiết bên trong file không sửa trong V40 — đúng phạm vi (để vòng doc đầy đủ sau). |

Sửa kề bên ghi trong doc V40 §2 (không giấu): doc V36 :116 "A3 (V41)" → "A3 (V43)" — đã kiểm: `INTL_VONG36_KT02_S4.md:116` nay ghi "WF-15 (V38), N-2 (V39), WF-05 bước 2 (V41), A3 (V43), KT-04/KT-05: không làm." — **đúng, dòng không còn tự mâu thuẫn.**

**KHÔNG làm trong V40** (theo phạm vi): CM-09-S-3 (WF-15 b.3 "~ 11" → "~ 11,5") — đã kiểm `src/experiments/ExperimentWorkflows.ts` vẫn giữ "~ 11" ở b.3 (không chạm — đúng); công thức WF-05 b.2/b.3/b.4 + guard b.4 + comment "(V40)" ở `:575` — vẫn nguyên (xem §9); 5 nhóm nội dung tài liệu giáo viên còn thiếu (UD-10-S-1) — chưa bổ sung (đúng, thuộc vòng S-9/S-10); không sửa chữ modal đồng ý; không đổi guard/logic/số nào ngoài phạm vi A. **Kết luận §1: V40 triển khai đúng phạm vi đóng băng Phiên 10 §3 (A + B + C + D).**

### 1.5 Kiểm định chạy lại trong phiên này

- Script V40 — **chạy 2 lần, 2 kết quả khác nhau, đã tìm ra nguyên nhân (xem TQ-11-S-4):**
  - Lần 1 (`npx tsx scripts/verify-vong40-n2.ts`, chạy trước khi có file Phiên 11 nào): **78 PASSED, 0 FAILED, 0 SKIPPED**, exit 0 — **khớp đúng số parent (78/0/0)**. Sub-run §7 trong cùng lần chạy: verify-i18n, V15 (58 PASS), V37 (46/0), V39 (62/0) — đều exit 0 + FAILED == 0.
  - Lần 2 (chạy sau khi 4 báo cáo Phiên 11 được viết vào `hoi-dong/PHIEN_11/`): **77 PASSED, 1 FAILED, 0 SKIPPED**, exit 1 — 1 fail duy nhất là check §6 "hoi-dong/ giữ nguyên 31 điểm '(V40)' lịch sử (không sửa) — đếm được 57". Đây là **lỗi check đếm tuyệt đối của script, không phải hồi quy V40** (xem TQ-11-S-4).
- `npx tsc --noEmit`: **exit 0** (chạy lại trong phiên này).
- Chunk chính: file `dist/assets/index-Ck4EJOlS.js` = **1.002.088 B** (đọc kích thước file thật; khớp đúng số parent; dư 46.488 B so với trần 1.048.576 B). Build không chạy lại trong phiên này (chỉ đọc artifact build hậu-V40; build 0 đã có trong kiểm chứng của parent).
- Battery toàn bộ (vòng lặp bắt exit code từng script, chạy trong phiên này): **76 script, 2 fail** — `scripts/verify-standard-equipment-module.ts` (exit 1) và `scripts/verify-vong40-n2.ts` (exit 1). Cả 2 đều đã giải thích, không phải hồi quy V40: V40 fail do check đếm TQ-11-S-4 (chứng minh ở trên); equipment-module chạy lẻ lại ngay sau đó **59/59 tiêu chí đạt (100%), exit 0** (xem TQ-11-G-7). Nói cách khác: **battery của parent (76/76) vẫn đúng tại thời điểm parent kiểm chứng** (trước khi có file Phiên 11, máy idle); battery chạy lại trong phiên này đỏ 2 script vì (a) 1 check đếm giòn vỡ do file mới của chính phiên này, (b) 1 fail thoáng qua do tải máy.

---

## 2. Bảng "địa chỉ chuẩn hiện hành" (doc V37 §1) — kiểm lại toàn bộ bằng đọc code thật

Kết quả: **12/12 địa chỉ đúng hết sau V40** (kể cả 2 địa chỉ V40 từng làm lệch +1 dòng giữa vòng do thêm import ở `App.tsx` rồi gộp lại — xem TQ-11-G-1).

| Địa chỉ (doc V37 §1) | Giá trị hiện hành đọc thật 2026-11-28 | Kết luận |
|---|---|---|
| Reconcile kệ (`App.tsx`) | **1732–1762**: comment `:1732`, `if (inst.instanceState.attachmentSlot === 'shelf')` `:1733`, object đóng `:1761`, `}` `:1762` | Đúng |
| `case 'commit-slot':` (`App.tsx`) | **:2709** | Đúng (đã về lại :2709 sau khi gộp import) |
| Wrapper `commitHandSlot` (`App.tsx`) | **:2560** | Đúng |
| `findNearestHandTarget` (`handSession.ts`) | **:294–337** (`export function` :294, `}` đóng :337) | Đúng |
| `stepHandDrop` (`handSession.ts`) | **:879** (`export function stepHandDrop` :879) | Đúng |
| `applySlotPatch` (`handSession.ts`) | **:213** | Đúng |
| `shelfLanding` (`handSession.ts`) | **:980–985** (`const shelfLanding =` :980 … `attachmentSlot === 'shelf'` :985; `if (shelfLanding)` :986) | Đúng |
| `tickHandDrop` (`App.tsx`) | **:2767–2781** (`const tickHandDrop = useCallback` :2767, đóng `}, [...]` :2781) | Đúng |
| `handleHandEvent` (`App.tsx`) | **:2784** | Đúng |
| `mirrorHandedness` | Định nghĩa `handMath.ts:933`; chỗ dùng thật `HandTrackingController.ts:290` (`handedness: mirrorHandedness(...)`); `HandCameraPanel.tsx:38` chỉ là comment | Đúng |
| `startHandDrop` | **Đã chết** — grep `startHandDrop` trong `src/` = **0** | Đúng |
| `nearest()` | **Đã chết** — không còn định nghĩa/lời gọi nào trong `src/`; grep `nearest()` = 4 trúng, tất cả đều là **comment nhắc tên cũ** (`handMath.ts:1450/:1472/:1504`, `handSession.ts:285`) — không phải định nghĩa hay lời gọi | Đúng (ghi rõ: 4 trúng đều là comment, không tính là địa chỉ sống) |

**Không có địa chỉ chuẩn nào bị dời bởi V40 ở trạng thái cuối.** V40 chỉ chạm `App.tsx` ở vùng cổng đồng ý (`:156–157` import, `:6581–6584`, `:6748–6752`) — xa các range chuẩn và không chèn/xóa dòng phía trên chúng ở trạng thái cuối (xem TQ-11-G-1 về lần lệch tạm thời giữa vòng).

---

## 3. Bảng đếm dòng chạm trong doc V40 §1 — cộng lại

Cộng lại các hàng trong bảng doc V40 (`INTL_VONG40_N2.md` §1): 55 (A1) + 25 (A2) + 9 (A3) + 4 (A4: 2+2) + 36 (A5) + 5 (A6) + 1 (C1) + 1 (C2) + 1 (C3) + 3 (C4) + 4 (D1) + 1 (D2) + 7 (D3) + 2 (D4) + 2 (D5) = **156**. **Tổng "156 dòng chạm, 16 file" trong doc V40 là đúng số học.**

Đếm file phân biệt trong bảng: `cameraConsent.ts`, `PrivacyPolicyModal.tsx`, `App.tsx`, `vi.ts`, `en.ts`, `verify-vong15-data-policy.ts`, `verify-vong39-wf04-chu.ts`, `HUONG_DAN_GIAO_VIEN_TAY.md`, `GOAL.md`, `HAND_ROADMAP_IRONMAN.md`, doc V35, doc V36, doc V37, `MA_TRAN_WF_TAY.md`, doc V39, `WORKFLOW_CATALOG_MAP.md` = **16 file** — **đúng**. Cộng 2 file mới (doc V40, script V40) như doc ghi.

Kiểm độc lập được từng dòng chạm (không chỉ cộng bảng):
- A1: `cameraConsent.ts` nay **117 dòng** (khớp doc V40 "71 → 117 dòng"); A4: key `parentConfirmLabel` 2 dòng/file ở cả `vi.ts:1301–1302` và `en.ts:1295–1296`, khối `privacy:` trong `vi.ts` đếm được **24 key** (khớp "23 → 24 key").
- Hạn chế phương pháp (ghi rõ, không giấu): bản sao chạy thử **không còn `.git`** nên không có baseline pre-V40 để chạy diff kiểm từng con số A2 (25), A3 (9), A5 (36), A6 (5); các số này chỉ kiểm được bằng **trạng thái cuối + cộng lại bảng**, không kiểm được bằng diff. Không có bằng chứng nào cho thấy chúng sai (mọi nội dung tương ứng đều có mặt đúng vị trí — xem §1.1–§1.4), nhưng Điều hành/parent lưu ý: vòng sau muốn khóa số dòng chạm bằng diff thì cần giữ baseline hoặc ghi diff ngay lúc làm vòng.

---

## 4. Phạm vi grep "(V40)" ở mục D.3 — kiểm lại bằng grep thật

- **Doc sống (trừ `hoi-dong/`):** grep `"(V40)"` trong `docs/implementation/` (trừ `hoi-dong/`) chỉ còn **2 nhóm trúng**: chính doc V40 (`INTL_VONG40_N2.md` — tự nhắc mình, đúng) và **1 điểm duy nhất** ở doc sống khác — `WORKFLOW_CATALOG_MAP.md:60` (ghi chú "(V40)" tự ghi vòng này, đúng như doc V40 §5 D3 ghi). **Khớp đúng tuyên bố của doc V40.**
- **7 điểm đã sửa (đối chiếu từng điểm):** doc V35 `:6`, `:91`, `:162`, `:168` — cả 4 nay ghi "bước 2 (V41)"; doc V36 `:116` — nay ghi "WF-05 bước 2 (V41), A3 (V43)"; doc V37 `:5` — nay ghi "WF-05 bước 2 (V41)"; ma trận `:24` — nay ghi "Bước 2 (V41)". **7/7 đúng.**
- **`hoi-dong/` còn đủ 31 điểm (tính trên các file tới Phiên 10):** grep `"(V40)"` trong `docs/implementation/hoi-dong/` = **31 trúng** (Phiên 04: 1; Phiên 05: 5; Phiên 06: 2; Phiên 07: 2; Phiên 08: 2; Phiên 09: 1; Phiên 10: 18) — **khớp đúng số parent xác nhận (31), không điểm nào bị sửa.** Biên bản lịch sử được giữ nguyên, đúng nguyên tắc. **Lưu ý đọc kèm TQ-11-S-4:** con số 31 này đo trên các file tới Phiên 10 (đo trước khi có file Phiên 11); sau khi 4 báo cáo Phiên 11 được viết, tổng toàn `hoi-dong/` là 56 dòng — phần tăng thêm hoàn toàn nằm trong file mới Phiên 11, các file cũ vẫn đúng 31 dòng.
- Trong `src/`, "(V40)" còn 3 trúng: `src/experiments/ExperimentWorkflows.ts:575` (comment guard b.4 "U/I để bước 2 (V40)" — **đã biết, để V41 sửa** thành "(V41)" theo Phiên 10 §2 #8) và `src/packaging/cameraConsent.ts:11/:16` (comment tự ghi thay đổi V40 — đúng, không phải drift). Xem TQ-11-G-4.

### TQ-11-S-4 — Check khóa D3 của script V40 đếm tuyệt đối "(V40)" trên toàn `hoi-dong/` nên vỡ ngay khi Phiên 11 viết báo cáo (nên sửa — harness giòn, không phải hồi quy V40)

- **Vị trí:** `scripts/verify-vong40-n2.ts:287–296` (§6, check D3).
- **Hành vi hiện tại:** check chạy `grep -rn --include='*.md' '(V40)' docs/implementation/hoi-dong | wc -l` và assert **bằng đúng 31** (`check(n === 31, 'hoi-dong/ giữ nguyên 31 điểm "(V40)" lịch sử (không sửa)', ...)`). Con số 31 chỉ đúng tại thời điểm V40 chốt (khi `hoi-dong/` dừng ở Phiên 10). **Bất kỳ báo cáo hội đồng nào sau V40 nhắc "(V40)" cũng làm check này fail** — và Phiên 11 đã làm đúng điều đó: 4 báo cáo Phiên 11 thêm 25 dòng chứa "(V40)" (01-tong-quan: 13, 02-chuyen-mon: 3, 03-ky-thuat: 8, 04-ung-dung: 1) → tổng đếm được **56 dòng** lúc kiểm cuối phiên (57 dòng tại lúc script chạy lại — 1 dòng trong file đồng nghiệp còn đang sửa), script V40 báo **77 PASSED, 1 FAILED** với đúng check này.
- **Bằng chứng loại trừ hồi quy (đã kiểm 3 chiều):** (1) script V40 chạy lại lần 1 **trước khi có file Phiên 11: 78/0/0, exit 0** — khớp đúng số parent; (2) grep lại riêng các file **tiền-Phiên-11** trong `hoi-dong/`: vẫn đúng **31 dòng** — không file lịch sử nào bị sửa; (3) toàn bộ 25 dòng tăng thêm đều nằm trong 4 file mới `hoi-dong/PHIEN_11/` — đúng nơi báo cáo phiên mới phải nằm. **V40 không hồi quy; file lịch sử không bị đụng; chỉ check đếm viết theo số tuyệt đối trên một thư mục còn mọc thêm file.**
- **Hành vi đúng:** check phải khóa đúng ý đồ ("không sửa 31 điểm lịch sử trong các file tới Phiên 10"), không khóa tổng số tuyệt đối trên toàn thư mục. Ví dụ: giới hạn grep ở `PHIEN_01`…`PHIEN_10` (hoặc danh sách file cố định tới V40), hoặc đếm theo file (mỗi file cũ giữ nguyên số dòng của nó).
- **Đề xuất sửa:** vòng nào chạm script V40 tiếp theo thì sửa check này theo quy tắc KT-08-S-1 (vòng chạm script nào thì sửa script đó) — 1 check, đổi phạm vi grep, giữ nguyên số 31 cho các file cũ + ghi chú vì sao (check tuyệt đối trên thư mục mọc thêm file là giòn). Tổng quan **không tự sửa script** (ngoài vai trò rà lại). Sửa xong chạy lại script V40 phải về 78/0/0 ngay cả khi đã có file Phiên 11.
- **Phạm vi ảnh hưởng:** battery sẽ **đỏ 1 script (V40) ở mọi phiên sau** cho tới khi sửa — không chặn code sản phẩm, không chặn người dùng, nhưng chặn "battery xanh" làm điều kiện chốt vòng. Đây là cùng họ lỗi harness giòn đã ghi ở KT-08-S-1 (assert số tuyệt đối) — bài học: check đếm lịch sử phải ghi rõ **phạm vi file** ngay trong check, không đếm toàn thư mục sống. Mức: **nên sửa** (ưu tiên cao nhất trong nhóm nên sửa — xem §8).

---

## 5. GOAL.md + roadmap header sau V40

- **GOAL.md — đúng đủ số hậu-V40:** tiêu đề `:9` "cập nhật tới Vòng 40"; `:13` "Vòng 1–40", "76/76 script verify exit 0", chunk "1.002.088 B", "**Vòng 6–40** + GĐ1–GĐ5 CHƯA đẩy lên GitHub"; `:20` "Đẩy Vòng 6–40 lên GitHub"; `:21` space "Vòng 33–40". Không còn "Vòng 38/39", "74/74", "75/75", "Vòng 6–38/39", "Vòng 33–38/39" ở các dòng trạng thái này. (Lưu ý: `:18` vẫn nhắc "Vòng 33–38→33–39→33–40" trong câu lịch sử về backlog Phiên 09 — đó là diễn biến lịch sử, đúng, không phải drift.)
- **Roadmap header — đúng số hậu-V40:** `HAND_ROADMAP_IRONMAN.md:3` "GĐ1–GĐ5 ĐÃ TRIỂN KHAI + KIỂM ĐỊNH ở local (Vòng 1–40; cập nhật ở Vòng 40 — đồng ý camera theo phiên + checkbox phụ huynh); battery 76/76 script exit 0; chunk chính 1.002.088 B."; `:4` "v2.5.0 + Vòng 1–40 + GĐ1–GĐ5, local only, chưa push". **Đúng.**

### TQ-11-S-1 — Roadmap :13 "(Vòng 1–39)" lại lệch 1 vòng sau V40 (nên sửa)

- **Vị trí:** `docs/implementation/HAND_ROADMAP_IRONMAN.md:13–14` (hộp "Ảnh chụp lúc thiết kế — nhãn gắn ở V37").
- **Hành vi hiện tại:** hộp ghi "Trạng thái hiện hành: GĐ1–GĐ5 đã làm ở tầng logic (Vòng 1–39, chưa lên web)" — trong khi header cùng file `:3` đã ghi "Vòng 1–40" và V40 đã xong. Hộp tự mâu thuẫn với header của chính nó.
- **Hành vi đúng:** hộp phải ghi "(Vòng 1–40, chưa lên web)" (hoặc bỏ số tuyệt đối, ghi "tới vòng vừa xong").
- **Đề xuất sửa:** gộp 1 cụm từ vào mục doc của vòng sau (V41 hoặc A3 — vòng nào chạm roadmap/doc trước): `:13` "Vòng 1–39" → "Vòng 1–40". Không mở vòng riêng.
- **Nguyên nhân gốc (bài học chưa được áp dụng):** quyết định Phiên 10 §3 D2 đóng băng "Vòng 1–38 → Vòng 1–39" — đúng lúc quyết định (V39 là vòng vừa xong lúc đó), nhưng V40 triển khai theo đúng chữ đó nên hộp dừng ở V39 và nay lệch 1 vòng. Đây là **đúng mẫu lỗi Phiên 10 §1.3.3 đã phân tích cho GOAL.md ở V39** (đóng băng số tuyệt đối từ trước khi vòng chạy → lệch 1 vòng lúc chốt vòng). Bài học cho Điều hành phiên sau: quyết định vòng sau ghi cập nhật roadmap/GOAL.md theo dạng **"tới vòng vừa xong (V<N>)"** thay vì đóng băng số tuyệt đối — và kiểm tra cả hộp snapshot `:13` khi chốt vòng, không chỉ header `:3`.
- **Phạm vi ảnh hưởng:** 1 cụm từ trong 1 câu trạng thái; không ảnh hưởng code, guard hay số liệu nào. Mức: **nên sửa**.
- **Đã loại trừ:** "Vòng 1–39" còn xuất hiện ở `INTL_VONG40_N2.md:143/:148` — đó là mô tả lịch sử của chính thay đổi D1/D2 (đúng, không phải drift). Grep toàn `docs/implementation/` (trừ `hoi-dong/`) chỉ còn 2 file nhắc "Vòng 1–39": roadmap :13 (sai) + doc V40 (đúng lịch sử). Không còn điểm nào khác.

### TQ-11-S-2 — Doc V39 :93 vẫn ghi "thực tế 31 dòng chạm", mâu thuẫn với tổng đã đính chính là 32 (nên sửa)

- **Vị trí:** `docs/implementation/INTL_VONG39_WF04_CHU.md:93` (§5, gạch "Đếm của quyết định Phiên 09 §3").
- **Hành vi hiện tại:** ":93" ghi "(xem bảng đếm §2: thực tế 31 dòng chạm, 12 file)" — trong khi chính §2 của cùng file đã được V40 đính chính thành **32 dòng chạm** (`:67` + ghi chú `:69`). Cùng một file nay tự mâu thuẫn: §2 nói 32, §5 nói 31.
- **Hành vi đúng:** :93 phải ghi "thực tế 32 dòng chạm, 12 file" (hoặc gắn ghi chú đính chính như §2).
- **Đề xuất sửa:** gộp 1 dòng vào mục doc của vòng sau (cùng đợt với TQ-11-S-1): sửa :93 "31" → "32" + ghi chú "(đính chính — xem §2)". Không sửa ngược nội dung khác của doc V39.
- **Nguyên nhân gốc:** D4 của V40 chỉ đính chính §2 (đúng phạm vi đóng băng "ghi chú đính chính doc V39 §2"), nhưng "31 dòng chạm" còn xuất hiện **lần thứ hai** trong cùng file ở §5 — V40 không grep toàn file cho "31 dòng" nên bỏ sót. Grep của phiên này: "31 dòng" trong doc V39 nay chỉ còn đúng 1 trúng (:93) — không còn chỗ nào khác.
- **Phạm vi ảnh hưởng:** 1 dòng trong 1 doc lịch sử vòng; không ảnh hưởng code hay số liệu kiểm định. Mức: **nên sửa**.
- **Đã loại trừ:** không phải lỗi đếm mới — tổng đúng vẫn là 32 (đã cộng lại ở Phiên 10 §1.3.2 và §3 phiên này); chỉ là 1 lần nhắc cũ chưa được cập nhật theo đính chính.

### TQ-11-S-3 — V41 vẫn chưa đủ điều kiện giao: không có file thiết kế WF-05 bước 2 (nên sửa — chặn vòng kế tiếp)

- **Vị trí:** toàn bộ `docs/implementation/` (đã tìm: không có file `*V41*`, `*WF05*STEP2*`, `*BACKBONE*`; chỉ có `INTL_VONG35_WF05_STEP1.md` là doc WF-05 duy nhất).
- **Hành vi hiện tại:** V41 (WF-05 bước 2) vẫn chỉ tồn tại dưới dạng nhắc trong doc V35 (§ "bước 2 (V41)"), doc V38/V40 và biên bản hội đồng — **không có file thiết kế nào** trả lời 2 câu hỏi bắt buộc theo Phiên 10 §2 #8 + §7.9: (a) tổng quát hóa backbone thế nào khi `socketEdges` đã dựng (`AssemblySystem.ts:1196–1204`) nhưng `existsBackbonePath` (`:1207–1236`) không đưa SOC vào `steps` (mạch WF-05 fail backbone tới hai lần); (b) SWT có thành cạnh có điều kiện đóng hay không. File mới nhất trong `docs/implementation/` vẫn là doc V40 (không có file thiết kế nào được thêm sau Phiên 10).
- **Hành vi đúng (theo điều kiện tiên quyết Phiên 08 §1.3.7, giữ nguyên ở Phiên 10 §2 #8):** có bản thiết kế trước khi giao V41; nếu tới lượt chưa có thiết kế thì **không giao V41 bằng "viết lại guard" suông**.
- **Đề xuất sửa:** áp dụng phương án dự phòng Phiên 10 §4 — **A3 lên trước làm vòng code tiếp theo** (thiết kế đã rõ: 1 điều kiện trong `decideRotateTarget`, nhánh holding; không đụng modal đồng ý; không cần chờ thiết kế V41 hay quyết chính sách N-2). Việc "có/không có thiết kế V41" và "A3 lấy số vòng nào (giữ V43 hay lấy slot V41)" là quyết định của Điều hành/parent — Tổng quan chỉ nêu sự thật: **thiết kế V41 chưa tồn tại**.
- **Phạm vi ảnh hưởng:** chặn đúng 1 vòng (V41 như đã định nghĩa); không chặn A3, V42, hay các vòng sau. Mức: **nên sửa** (chặn vòng kế tiếp, nhưng có phương án dự phòng sẵn và không ảnh hưởng lớp học — UD-10-G-3: WF-05 bước 2 không chặn tiết nào đang dạy).
- **Đã loại trừ:** không phải do V40 gây ra — V40 không chạm WF-05 (đúng phạm vi); tình trạng "chưa có thiết kế" đã được ghi từ Phiên 10 và vẫn nguyên sau V40.

---

## 6. Trigger kéo vòng doc (điều lệ §6) — V40 có kích hoạt không

Chữ trigger (điều lệ §6, chốt ở V37): vòng doc đầy đủ kéo lên ngay sau một vòng nếu vòng đó (a) dời **≥ 2 địa chỉ chuẩn**, hoặc (b) phát hiện thêm **≥ 2 địa chỉ chết mới** (đếm theo địa chỉ chết phân biệt/nguyên nhân gốc), hoặc (c) không kèm được mục doc có tên.

| Điều kiện | Kiểm tra ở V40 | Kết luận |
|---|---|---|
| (a) Dời ≥ 2 địa chỉ chuẩn | Trạng thái cuối: **0 địa chỉ chuẩn bị dời** (12/12 đúng như §2). Giữa vòng có lần lệch tạm thời +1 dòng (commit-slot :2709→:2710, reconcile if :1733→:1734 do thêm import ở `App.tsx`) — đã được **gộp import về đúng 6 dòng cũ** thay vì sửa ngược script/bảng (doc V40 §8) — xem TQ-11-G-1. Lệch tạm thời không tính vào trigger (trigger xét trạng thái cuối + mục doc của vòng; V40 đã ghi lại toàn bộ sự việc trong doc của mình). | **Không kích hoạt** |
| (b) ≥ 2 địa chỉ chết mới | V40 không phát hiện địa chỉ chết mới nào. `startHandDrop`/`nearest()` đã chết từ V32/V37 (không phải phát hiện mới của V40). | **Không kích hoạt** |
| (c) Không kèm được mục doc có tên | Doc V40 (`INTL_VONG40_N2.md`) tồn tại, đủ các mục A–D, bảng đếm dòng chạm, tách 2 phần V40-code / N-2-approval, ghi giả định lab #33 vẫn mở, ghi kế hoạch đo sau merge (script V40 §8 khóa cả 6 điểm này, đều PASS ở lần chạy lại). | **Không kích hoạt** |

**Kết luận §6: KHÔNG kéo vòng doc riêng sau V40.** Hai drift nhỏ còn lại (TQ-11-S-1 roadmap :13, TQ-11-S-2 doc V39 :93) đều là sửa 1 dòng/cụm từ, không dời địa chỉ chuẩn, không tạo địa chỉ chết — gộp vào mục doc của vòng code tiếp theo (V41 hoặc A3) theo tiền lệ V37/V38/V39/V40, không chờ vòng doc riêng. Quy tắc dọn cụm stale-reference (Phiên 09 §1.3.6, cụm ≥ 5 tham chiếu) cũng không kích hoạt: chỉ còn 2 điểm lẻ, không thành cụm. TQ-11-S-4 (check đếm giòn của script V40) cũng **không** phải trigger kéo vòng doc — đó là 1 check harness cần giới hạn phạm vi, sửa theo quy tắc KT-08-S-1 ở vòng chạm script V40 tiếp theo.

---

## 7. Bảng chủ "chưa đo" trong ma trận §4 — đếm lại

- **44 hàng D-1..D-44:** grep `^| D-` trong `MA_TRAN_WF_TAY.md` = **44 hàng** (D-1 ở `:64` … D-44 ở `:107`); grep "Chưa đo" = **44 trúng**. Header §4 `:58` ghi "**44/44 'chưa đo'** (42 chốt Phiên 07 + D-43 + D-44, cả hai đã được parent xác nhận)" — **đúng đủ, không còn "42/43 mục" hay "13/15" ở đâu trong bảng.**
- **Ghi chú gán D-23..D-28:** có ở **cả 2 nơi đúng** — doc V39 §1 mục L (`INTL_VONG39_WF04_CHU.md:43`: "Lưu ý về D-23..D-28: 6 hành vi xoay sau V32 là chắc chắn theo tập (doc V32 §7 + Phiên 03:129/:228); cách gán từng hành vi vào từng số D-23..D-28 không khôi phục được chắc chắn từ hồ sơ (chỉ D-25 đã xác nhận là dấu chiều xoay — Phiên 03:171). Bảng gán theo thứ tự doc V32 §7, điều chỉnh để D-25 là dấu xoay; nếu buổi đo phát hiện gán sai số, sửa bảng này (không đổi số D).") và ma trận §4 `:60` (cùng nội dung). **Trích dẫn "doc V39 §5 mục 3b" KHÔNG được dùng lại trong phiên này** — trích dẫn đó không tồn tại (doc V39 §5 chỉ có 4 gạch đầu dòng; ghi chú thật ở §1 mục L + ma trận §4 :60 — đã đính chính ở Phiên 10 §1.3.6). Không có mục nào đã đo (0/44 đã đo) — đúng, V40 không đo được gì ở local.
- **Nhất quán với doc V40 §6:** kế hoạch đo 4 nhóm + đợt đầu (nhóm mắt-browser + D-32/D-33) trong doc V40 khớp với Phiên 10 §6 (UD-10-G-2); không có nhóm đo mới phát sinh ở V40.

---

## 8. Ưu tiên lớn nhất lúc này là gì (tiêu chí Phiên 05)

Xếp theo tiêu chí Phiên 05 (chặn workflow thật / phạm vi chắc chắn + kiểm định được ở local / rủi ro khoa học-pháp lý / chặn vòng kế tiếp / containment doc):

1. **A3 lên trước làm vòng code tiếp theo (thay V41 như đã định nghĩa).** Lý do: V41 bị chặn ở điều kiện tiên quyết (không có thiết kế — TQ-11-S-3); A3 là việc duy nhất trong backlog vừa **sẵn sàng giao ngay** (thiết kế rõ: 1 điều kiện trong `decideRotateTarget`, nhánh holding + test), vừa **kiểm định được ở local**, vừa không đụng chính sách N-2 hay modal đồng ý. Không làm A3 trước mà chờ thiết kế V41 thì hệ thống đứng yên trong khi có việc sẵn sàng — đúng điều Phiên 10 §4 đã dự phòng. Quyết định "A3 lấy số vòng nào" thuộc về Điều hành/parent.
2. **V42 vòng solver riêng (ngay sau A3/V41).** Lỗi phân loại độ mạnh axit vẫn đang ngủ nhưng đặc tả đã vá đầy đủ (7 test — xem §9); phạm vi chắc chắn, kiểm định được ở local, không cần người khác quyết. Không chen trước A3 vì A3 nhỏ hơn và đã sẵn sàng; không để sau WF-11 vì lỗi solver là lỗi khoa học (dạy sai khái niệm) dù đang ngủ.
3. **Sửa check đếm giòn của script V40 (TQ-11-S-4) — gộp vào vòng code tiếp theo chạm script V40 (A3 hoặc V41/V42).** Lý do: battery đang đỏ 1 script (V40: 77/1) ở mọi lần chạy sau Phiên 11, và sẽ đỏ mãi cho tới khi check được giới hạn phạm vi — đây là việc nhỏ (1 check, đổi phạm vi grep sang các file tới Phiên 10), làm được ở local, kiểm định được ngay (chạy lại script V40 phải về 78/0/0). Không mở vòng riêng; làm cùng vòng code tiếp theo theo quy tắc KT-08-S-1. Tổng quan không tự sửa script.
4. **Hai quyết định cần user (không phải vòng code — parent đưa cho user trong báo cáo sáng 28/11, theo Phiên 10 §7.7–§7.8):** (a) rubric C-20 — phương án (a)+(c) cho S-17 (parent đã nghiêng; quyết cuối cần user xác nhận trước vòng C-20); (b) merge/deploy Vòng 6–40 lên GitHub (UD-N-1). Cả hai đều không giải quyết được bằng vòng code local.
5. **V41 WF-05 bước 2 — chỉ sau khi có thiết kế.** Thiết kế phải trả lời câu hỏi backbone SOC + SWT (TQ-11-S-3) và sửa comment "(V40)" → "(V41)" ở `ExperimentWorkflows.ts:575` trong cùng vòng. Không giao bằng "viết lại guard" suông.
6. **Containment doc (gộp vào vòng code tiếp theo, không vòng riêng):** TQ-11-S-1 (roadmap :13) + TQ-11-S-2 (doc V39 :93) — 2 sửa 1 dòng, xem §5–§6.

**Không ưu tiên lúc này:** WF-11 (3 vòng, sau V42–V44 theo backlog); KT-04+KT-05 gộp (sau WF-01 b.1; vẫn cần kiểm computed-style bằng trình duyệt thật — chưa làm được ở local); S-9/S-10 (cần số đo D-2/D-8 và buổi đo D-23–D-28 sau merge); N-5b và cử chỉ kệ #19 (cần thiết kế trước); mô hình nhiệt #20 (sau WF-11).

---

## 9. Trạng thái các mục kế thừa (rà lại nhanh bằng đọc code/doc thật)

- **S-17 — vẫn MỞ (nghiêm trọng kế thừa).** `src/packaging/autoGrader.ts:175–177`: bước chưa thử (`!row.attempted`) → `score = 0` — vẫn nguyên sau V40 (V40 không chạm grader). Phán xử Phiên 07/08/09/10 giữ nguyên: ràng buộc bắt buộc cho vòng rubric C-20; chỉ phương án (a) (loại khỏi mẫu số) mới xóa hẳn hình phạt oan (bỏ qua b.1 = 0 điểm vs thử rồi fail = 28,33 — CM-10-N-1). Quyết cuối cần user xác nhận (Phiên 10 §7.7).
- **UD-N-1 — vẫn MỞ (nghiêm trọng kế thừa).** Code Vòng 6–40 + GĐ1–GĐ5 vẫn chỉ ở local; web vẫn Batch 1 + Vòng 1–5. Merge/deploy thuộc về user (Phiên 10 §7.8). Hội đồng không quyết.
- **Lỗi solver phân loại độ mạnh axit — vẫn đang ngủ, đặc tả V42 vẫn đúng.** Kiểm lại bằng đọc code thật sau V40 (V40 không chạm solver): union `sampleKind` ở `ChemicalSolutionSolver.ts:37` vẫn **không có `'vinegar'`**; `'vinegar'` chỉ xuất hiện đúng **1 lần** trong toàn `src/` (`:191`, trong switch tính pH); switch phân loại `:220–235` vẫn chỉ theo ngưỡng pH (`pH < 3,5 → acid_strong`); nhánh `naoh` vẫn kẹp `Math.max(1e-5, ...)` ở `:185` (chỉ xuống tới pH 9,0). Đặc tả V42 đã vá ở Phiên 10 §1.3.4 (thêm `'vinegar'` vào union + map `acid_weak`; test NaOH pH 8 dựng qua `phSetting`/`hydrogenIonM`; +2 test biên NaOH 0,1 M → `base_strong` pH 13,00 và nước cất → `neutral`; tổng 7 test) **vẫn còn đúng nguyên, không cần vá thêm**. Lưu ý đã ghi ở Phiên 10 §1.3.4 (union ở `:37`, không phải `:41` như biên bản Phiên 10 §7.6 ghi — Tổng quan xác nhận lại: union `sampleKind` ở `:37`, `:41` là dòng `phClassificationVi`).
- **Guard WF-05 b.4 — vẫn nguyên, chờ V41.** `src/experiments/ExperimentWorkflows.ts:573–577`: comment b.4 vẫn ghi "U/I để bước 2 (V40)" ở `:575` (để V41 sửa thành "(V41)"); `lamp` vẫn được `find` ở `:577` rồi không dùng (CM-10-S-3 — để thiết kế V41 trả lời cùng câu hỏi backbone SOC).
- **KT-04+KT-05 gộp — vẫn mở, phạm vi không đổi.** Không rà lại trong phiên này (không thuộc phạm vi rà lại sau V40); số đếm đã đính chính ở Phiên 10 (12/17 đầy đủ + 1 nửa vời + 4 không có) vẫn giữ nguyên; vẫn cần kiểm computed-style bằng trình duyệt thật ở 5 điểm.
- **WF-04 "tới đích" — phán xử (b) vẫn giữ.** Grep "tới đích" trong `MA_TRAN_WF_TAY.md` = **đúng 1 lần**, tại `:18`, trong câu phủ định "Không có máng/vạch đích nên không có thao tác 'thả bi tới đích'" — đúng đặc tả đã chuẩn hóa ở Phiên 10 §1.3.1. Grep "thả viên bi"/"Thả viên bi" trong toàn `src/` = **0**.
- **Giả định lab #33 — vẫn mở.** Nồng độ mẫu WF-15 0,1 M chưa có xác nhận lab; V40 không thêm giả định mới, không đổi số preset nào (doc V40 §7 — đúng).

---

## 10. Ghi chú còn lại (mức ghi chú)

### TQ-11-G-1 — V40 từng làm lệch +1 dòng 2 địa chỉ chuẩn giữa vòng, đã gộp lại đúng (ghi chú — xử lý đúng, không còn drift)

- **Vị trí:** `src/App.tsx` (vùng import) → `case 'commit-slot':` (`:2709`) + reconcile `if` (`:1733`).
- **Hành vi lúc đó / hiện tại:** giữa vòng V40, thêm 1 dòng import ở `App.tsx` làm 2 địa chỉ chuẩn lệch +1 (commit-slot 2709→2710, reconcile if 1733→1734) khiến script V34 fail 2 check; V40 đã **gộp import về đúng 6 dòng cũ** (không lệch địa chỉ chuẩn) thay vì sửa ngược script V34 + bảng địa chỉ chuẩn (doc V40 §8 mục (2)). Trạng thái cuối đã kiểm ở §2: commit-slot **:2709**, reconcile if **:1733** — đúng.
- **Hành vi đúng:** đúng như V40 đã làm (giữ địa chỉ chuẩn ổn định, sửa nguyên nhân lệch thay vì sửa khóa kiểm). Ghi nhận để phiên sau biết: trigger (a) nhạy với cả việc thêm 1 dòng import phía trên range chuẩn — vòng nào chạm `App.tsx` phía trên `:1733` phải kiểm lại bảng địa chỉ chuẩn trước khi chốt vòng.
- **Đề xuất:** không cần sửa gì thêm. Chỉ ghi vào bài học: khi chạm `App.tsx`, chạy script V34 (khóa commit-slot/reconcile) ngay sau sửa đầu tiên, đừng đợi cuối vòng.

### TQ-11-G-2 — "Tới đích" đúng 1 lần, "thả viên bi" = 0 (ghi chú — phán xử (b) vẫn giữ)

Xem §9. Không cần sửa gì. Script V39 `:121–125` kiểm theo ý đồ (đúng 1 lần trong câu phủ định) vẫn là đặc tả chuẩn.

### TQ-11-G-3 — Chunk 1.002.088 B = 95,6% trần, vẫn dưới ngưỡng báo động (ghi chú)

- **Vị trí:** `dist/assets/index-Ck4EJOlS.js` = **1.002.088 B** (đọc kích thước file thật); trần 1.048.576 B, dư **46.488 B** (4,4%); +190 B so với V39.
- **Hành vi đúng:** ngưỡng báo động 1.030.000 B (KT-10-G-4) chưa chạm — còn dư 27.912 B tới ngưỡng. A3 (1 điều kiện + test) và V42 (switch + test) đều thêm ít, không thêm dependency — không cần ước lượng chunk trước cho 2 vòng này; vòng nào thêm dependency vẫn phải ước lượng trước (quy tắc Phiên 10 §2).
- **Đề xuất:** không cần sửa gì. Ghi nhận con số để vòng sau đối chiếu.

### TQ-11-G-4 — "(V40)" còn trong `src/`: 1 điểm đã biết + 2 comment tự ghi (ghi chú — không phải drift)

- `src/experiments/ExperimentWorkflows.ts:575` — comment guard b.4 "(V40)": **đã biết, để V41 sửa** thành "(V41)" (Phiên 10 §2 #8; doc V40 §9 ghi rõ).
- `src/packaging/cameraConsent.ts:11/:16` — comment "THEO PHIÊN (V40)" / "XÁC NHẬN PHỤ HUYNH (V40)": **đúng** — tự ghi thay đổi của chính V40, không phải tham chiếu số vòng cũ.
- **Đề xuất:** không cần sửa gì trong phiên này.

### TQ-11-G-5 — Đặc tả V42 đã vá vẫn còn đúng nguyên sau V40 (ghi chú — không cần vá thêm)

Xem §9 (đã kiểm lại union `:37`, `'vinegar'` 1 trúng `:191`, switch `:220–235`, kẹp NaOH `:185`). Không cần sửa gì.

### TQ-11-G-6 — Ghi chú D-23..D-28 đã đúng vị trí, trích dẫn sai không lặp lại (ghi chú)

Xem §7: ghi chú thật ở doc V39 §1 mục L (`:43`) + ma trận §4 `:60`; trích dẫn "doc V39 §5 mục 3b" không xuất hiện trong báo cáo này hay doc V40. Không cần sửa gì.

### TQ-11-G-7 — Battery chạy lại trong phiên: 2 fail, cả 2 đều đã giải thích — không phải hồi quy V40 (ghi chú — harness + tải máy)

- **Sự việc (số thật):** battery chạy lại toàn bộ 76 script trong phiên này (vòng lặp bắt exit code từng script): **74/76 exit 0, 2 fail** — `scripts/verify-standard-equipment-module.ts` (exit 1) và `scripts/verify-vong40-n2.ts` (exit 1).
- **Fail 1 — V40:** đã giải thích đầy đủ ở TQ-11-S-4 (check đếm tuyệt đối "(V40)" trên toàn `hoi-dong/` vỡ do 4 báo cáo Phiên 11; file lịch sử vẫn đúng 31 dòng; script V40 chạy trước khi có file Phiên 11 vẫn 78/0/0). **Không phải hồi quy sản phẩm.**
- **Fail 2 — equipment-module:** script này không liên quan V40 (kiểm định module thiết bị chuẩn, không chạm camera/đồng ý) và fail **trước khi báo cáo Phiên 11 tồn tại** (đã xuất hiện ở lần poll đầu tiên của battery, ~30 giây sau khi bắt đầu). **Chạy lẻ lại ngay sau đó: 59/59 tiêu chí đạt (100%), exit 0** (chạy lại thật trong phiên này, máy đã rảnh hơn). Nghi là fail thoáng qua do tải máy: script có cổng hiệu năng G6 dùng ngưỡng mili-giây wall-clock (lần chạy lẻ ghi "Build 6.78 ms") — dưới tải (battery chạy dồn + các lệnh kiểm tra khác chạy song song) ngưỡng này có thể vượt. **Chưa chứng minh chắc chắn** — chỉ là giả thuyết phù hợp nhất với bằng chứng (fail 1 lần duy nhất dưới tải, pass ngay khi chạy lẻ). Không đổi kết luận "V40 không hồi quy".
- **Đề xuất:** (a) nếu Kỹ thuật gặp lại fail thoáng qua ở script này trong battery sau, ghi nhận là flakiness của harness (họ KT-08-S-1: vòng nào chạm script đó thì xem xét ngưỡng hiệu năng theo tải máy / chạy lại để xác nhận) thay vì mở điều tra hồi quy; (b) chạy lại battery khi máy rảnh để lấy số xanh sạch trước khi chốt vòng sau — battery "74/76 + 2 fail đã giải thích" **không** thay thế được battery xanh của parent (76/76 lúc 01:18–01:29, trước file Phiên 11, máy idle). Không cần sửa gì trong phiên này.

---

## Phụ lục — Phương pháp + giới hạn

- Mọi số dòng/file trong báo cáo này đều đọc từ file thật bằng `grep`/`sed`/`awk`/đọc toàn văn trong phiên này (2026-11-28), không sao chép từ bản tóm tắt hay biên bản cũ mà chưa đối chiếu. Các file đã đọc toàn văn: biên bản Phiên 10 `05-dieu-hanh-quyet-dinh.md`, doc V40 `INTL_VONG40_N2.md`, doc V37 `INTL_VONG37_DOC.md` (§1 + các mục liên quan), `src/packaging/cameraConsent.ts` (toàn văn), `GOAL.md` (phần trạng thái), `HAND_ROADMAP_IRONMAN.md` (header + hộp snapshot), `MA_TRAN_WF_TAY.md` (§4), `HUONG_DAN_GIAO_VIEN_TAY.md` (§2.3/§2.4/§3), doc V39 `INTL_VONG39_WF04_CHU.md` (§1 L, §2, §5), điều lệ `HOI_DONG_AI_OPENLAB.md` §6.
- Đã chạy lại thật trong phiên này: script V40 (78/0/0), `npx tsc --noEmit` (exit 0), đếm file verify (76), đọc kích thước chunk build (1.002.088 B), battery toàn bộ (xem §1.5 + TQ-11-G-7). Build không chạy lại (chỉ đọc artifact hậu-V40; build 0 đã có trong kiểm chứng của parent).
- Giới hạn: (1) bản sao không còn `.git` nên số dòng chạm A2/A3/A5/A6 trong doc V40 §1 chỉ kiểm được bằng trạng thái cuối + cộng bảng, không kiểm bằng diff (xem §3); (2) không kiểm bằng trình duyệt thật / tay thật / lớp thật (D-1..D-44 đều chưa đo — xem §7); (3) không kiểm computed-style 5 điểm outline-none (thuộc vòng gộp KT-04+KT-05); (4) Tổng quan không đề xuất sửa code chi tiết thay cho AI Kỹ thuật và không kết luận thay cho AI Điều hành — các mục "đề xuất sửa" trên là hướng sửa ở tầng doc/quy trình, quyết định cuối thuộc về Điều hành/parent.
