# Vòng 41 — A3 (KT-03): Không xoay vật con đang gắn khi đang cầm

> **Phạm vi đóng băng:** quyết định Hội đồng AI Phiên 11 §3, parent đã xác nhận
> (2026-11-28 ~02:1x) + đánh lại số: **A3 lấy số V41; WF-05 bước 2 → V42;
> solver → V43; PHM → V44**. Mọi tham chiếu "V42 solver" / "V43 A3" trong biên
> bản Phiên 09/10 là theo số cũ; từ phiên này dùng số mới. Local run copy,
> chưa lên GitHub/web. Không chạm: WF-05 b2 (chờ thiết kế), solver, rubric,
> KT-04+KT-05, N-5b, cử chỉ kệ.

## §0. Số thật (điền sau khi kiểm chứng độc lập)

- Script V41: 49 PASSED / 0 FAILED / 0 SKIPPED.
- tsc: 0 · build: 0 · main chunk: 1.002.126 B (trần 1.048.576 B; báo động > 1.030.000 B — dưới ngưỡng; +38 B so với V40).
- Battery: 77/77 scripts exit 0, 0 FAIL.
- i18n: 260/0/1.
- Tổng dòng chạm: 490 dòng, 12 file (xem §5).

## §1. A. Code — 1 điều kiện trong `decideRotateTarget`

**Vấn đề (A3, từ V31):** khi đang cầm một vật con đang gắn (vd. nhiệt kế trong
bình, slot `inside-vessel`) rồi chụm 2 tay, `decideRotateTarget` trả vật đang
cầm làm đích xoay — nhưng góc xoay của vật con bị reconcile nuốt nên không
commit xoay độc lập được (góc commit mỗi 100 ms, `handSession.ts:843`). Học
sinh xoay mà vật không xoay: phản hồi sai sự thật.

**Sửa (1 điều kiện ở :1520, `src/hand-tracking/handMath.ts`, nhánh holding :1517–1530):**

```ts
if (held.attachedToInstanceId) return null;
```

kèm 2 dòng comment giải thích + 4 dòng comment ở khối doc của hàm. Đối xứng
với nhánh chưa cầm (:1539–1540) đã bỏ qua `attachedToInstanceId` và `shelf`.
Không chạm logic khác. `attachedToInstanceId` đủ để phân biệt vật con đang
gắn — phương án dự phòng (§4 của nhiệm vụ) không kích hoạt: không cần kiểm
thêm `attachmentSlot`.

**Test khóa (script mới `scripts/verify-vong41-a3.ts`, §1):**

1. Cầm vật con inside-vessel + chụm 2 tay → `decideRotateTarget` trả null,
   không bắt đầu phiên xoay.
2. Hồi quy: cầm vật top-level + chụm 2 tay → vẫn xoay được vật đó.
3. Hồi quy: chưa cầm, vật top-level gần trung điểm → vẫn xoay được; vật con
   gần trung điểm không được chọn (chỉ có vật con → null).

## §2. B. Harness — sửa check §6 script V40

Check cũ (`scripts/verify-vong40-n2.ts:287–296`) đếm chuỗi đồng ý camera
trong toàn bộ `hoi-dong/` và kỳ vọng đúng 31 — GIÒN theo thời gian: Phiên 11
thêm 4 báo cáo đã làm script V40 thành 77/1, đếm được 63 rồi 69; lỗi harness,
không phải hồi quy V40.

**Sửa (KT-08-S-1):** check neo danh sách file cố định `hoiDongDirs` =
PHIÊN_01–10, không đếm các phiên sau. Tiêu chí nghiệm thu: script V40 về
78/0 VÀ giữ xanh khi Phiên 12 thêm báo cáo (check này không đọc PHIÊN_11
trở đi nữa).

Cùng lúc, theo KT-08-S-1, script V40 được cập nhật theo các sửa chữ của
vòng này: check §5 câu (b) §2.3 theo chữ mới V41 C3; check §6 GOAL.md +
roadmap :13 theo V41; check ma trận :24 + doc V36 :116 theo số mới; ghi chú
đính chính V41 vào header comment của script.

## §3. C. Mục doc (5 sửa + C-bổ sung)

| # | Vị trí | Sửa |
|---|--------|-----|
| C1 | Roadmap `HAND_ROADMAP_IRONMAN.md` :13 + header :3 | "(Vòng 1–39)" → "(Vòng 1–41)" |
| C2 | Doc V39 `INTL_VONG39_WF04_CHU.md` :93 | "thực tế 31 dòng chạm" → "thực tế 32 dòng chạm" (cộng lại bảng §2: 8+2+4+0+1+1+7+2+2+2+1+1+1 = 32; "31" do mục C đếm 0 dòng mới trong khi bảng đếm 1 dòng chạm — Phiên 10 §7.3) |
| C3 | Tài liệu giáo viên §2.3 :28 | "nhà trường đang xem lại cách tính này" → "cách tính này đang chờ xác nhận trước khi WF-04 vào pilot" (bỏ chủ ngữ sai — nhà trường chưa có văn bản nào) |
| C4 | Tài liệu giáo viên §3 | +1 câu: tắt camera rồi bật lại trong cùng tab KHÔNG hỏi lại — muốn hỏi lại khi đổi học sinh thì phải đóng tab |
| C5 | Tài liệu giáo viên §3 | +1 câu cảnh báo: xóa dữ liệu trang web cũng đặt lại công tắc giáo viên — bật lại công tắc sau khi xóa |

**C-bổ sung (hệ quả đánh lại số, chỉ-chữ 1 dòng, doc sống — KHÔNG chạm biên
bản hoi-dong/ lịch sử):**

- Ma trận `MA_TRAN_WF_TAY.md` :24: "Bước 2 (V41)" → "Bước 2 (V42)".
- Doc V36 `INTL_VONG36_KT02_S4.md` :116: "WF-05 bước 2 (V41), A3 (V43)" →
  "WF-05 bước 2 (V42), A3 (V41)".
- Doc V38 `INTL_VONG38_WF15.md` :84: "V42 A3 → V43 PHM" → "V41 A3 → V44 PHM".
- Doc V40 `INTL_VONG40_N2.md` :207–210 (đoạn "Vòng sau" — chỉ câu hướng tới
  tương lai này; ghi chú tường thuật ở :81/:83 giữ nguyên): "V41 WF-05 bước 2"
  → "V42 WF-05 bước 2", "A3 (V43) lên trước" → "A3 (V41) lên trước",
  "Thiết kế V41" → "Thiết kế V42", comment ở `ExperimentWorkflows.ts:575`
  đổi số vòng cũ thành "(V42)".
- Grep thêm doc sống (trừ hoi-dong/) cho tham chiếu "V42 solver" / "A3 (V43)"
  hướng tới tương lai còn sót: **0 điểm** — sạch (chỉ còn 2 dòng tường thuật
  trong doc V40 :81/:83, giữ nguyên theo phạm vi).

## §4. D. Ma trận + kế hoạch đo

**D1. Mục đo mới D-45** (UD-11-S-6, parent chốt số ở Phiên 11 §7.2) thêm vào
ma trận §4: đồng ý camera trên trình duyệt thật — mở modal, tick checkbox
phụ huynh thì nút Đồng ý mở khóa; tắt camera rồi bật lại cùng tab không hỏi
lại; đóng tab thì hỏi lại; công tắc giáo viên vẫn khóa được. Bảng chủ
"chưa đo" lên **45/45** (42 chốt Phiên 07 + D-43 + D-44 + D-45).

**D2. Kế hoạch đo đợt đầu đã sửa:** nhóm mắt-browser + **D-33** (D-32 rời
đợt đầu — s3f là reason guard WF-04 b.3; PILOT_WORKFLOWS chỉ WF-08/WF-01/
WF-12, WF-04 chưa vào pilot; chỉ đo được khi WF-04 vào pilot).

## §5. Bảng đếm dòng chạm

Quy ước đếm (Phiên 10 §7.3, đính chính doc V39 §2): dòng chạm = dòng bị sửa
hoặc thêm, kể cả sửa trong-câu 0 dòng mới.

| Hạng mục | Dòng chạm |
|---|---|
| A. Code `src/hand-tracking/handMath.ts` (1 điều kiện + 2 comment code + 4 comment doc-block: 1 sửa + 3 thêm) | 7 |
| B. `scripts/verify-vong40-n2.ts` (§5: 2; §6 GOAL.md: 6; roadmap: 1; ma trận: 1; doc V36: 1; neo hoi-dong: 9; header comment: 10) | 30 |
| B. `scripts/verify-vong39-wf04-chu.ts` (header: 3; check header bảng chủ: 1; bảng chủ: 3; GOAL.md §3: 3) | 10 |
| C1. Roadmap :13 + header :3 | 2 |
| C2. Doc V39 :93 | 1 |
| C3. Tài liệu giáo viên §2.3 | 1 |
| C4+C5. Tài liệu giáo viên §3 (2 câu thêm trong-câu, 0 dòng mới) | 1 |
| C-bổ sung. Ma trận :24 (1) + doc V36 :116 (1) + doc V38 :84 (1) + doc V40 :207–210 (4) | 7 |
| D1. Ma trận (hàng D-45: 1; header :3: 1; §4 :58: 1) | 3 |
| E. Script mới `scripts/verify-vong41-a3.ts` (file mới) | 244 |
| GOAL.md (chốt vòng: tiêu đề + Vòng 1–41/chunk + backlog + Đẩy Vòng 6–41 + space) | 5 |
| Doc này `INTL_VONG41_A3.md` (file mới) | 179 |
| **Tổng** | **490** |

Số file chạm (không tính file mới): 9 (handMath.ts, 2 script khóa, roadmap,
doc V39, tài liệu giáo viên, ma trận, doc V36, doc V38, doc V40) + GOAL.md
= 10; file mới: 2 (script V41 + doc V41).

## §6. Còn lại có chủ ý (không sửa ở V41)

Doc V35 ("bước 2 (V41)" ×4 tại :6, :91, :162, :168) và doc V37 :5
("WF-05 bước 2 (V41)") nay đã lỗi thời theo số mới nhưng KHÔNG đổi ở V41 —
còn khóa bởi check §6 script V40 (check đếm đúng 4 lần "bước 2 (V41)" trong
doc V35 và check doc V37 §2). Vòng doc sau xử lý cùng lúc với check, theo
tiền lệ KT-08-S-1 (vòng nào chạm nội dung script khóa thì cập nhật script
đó). Ghi ở đây để phiên sau khỏi gắn cờ lại.

## §7. Bảng đối chiếu số cũ → mới (đánh lại số, parent xác nhận Phiên 11 §7.1)

| Hạng mục | Số cũ (Phiên 09/10) | Số mới |
|---|---|---|
| A3 (KT-03) | V43 | **V41** |
| WF-05 bước 2 | V41 | **V42** |
| Solver (phân loại độ mạnh axit/bazơ) | V42 | **V43** |
| PHM | V44 | V44 (giữ nguyên) |

Backlog mới: V41 A3 → V42 WF-05 b2 (điều kiện tiên quyết: có thiết kế; nếu
chưa có thì solver lên trước) → V43 solver (đặc tả đã vá + 2 đính chính vị
trí: khối phân loại là if/else :220–235, khai báo :217; union sampleKind
của solver ở :37) → V44 PHM → WF-11 (3 vòng) → WF-01 b.1 → KT-04+KT-05 →
rubric C-20 → nhóm guard → S-9/S-10 → N-5b → cử chỉ kệ #19 → mô hình
nhiệt #20.

## §8. Kiểm trigger cuối vòng

Trigger (điều lệ §6, đã đính chính Phiên 09): kéo doc vòng sớm hơn nếu một
vòng (a) dời địa chỉ chuẩn, (b) ≥ 2 địa chỉ chết phân biệt / nguyên nhân gốc
mới, hoặc (c) không đưa được mục doc bắt buộc vào vòng.

- (a) Địa chỉ chuẩn dời: 0 — V41 chỉ thêm 7 dòng trong
  `decideRotateTarget` (1 dòng code + 6 dòng comment); không dời địa chỉ chuẩn nào
  (commit-slot :2709, reconcile if :1733, `stepHandDrop` :879,
  `findNearestHandTarget` :294–337, solver :220–235 đều nguyên).
- (b) Địa chỉ chết mới: 0 — các sửa chữ ở doc sống đều là cập nhật số vòng /
  số đếm, không tạo địa chỉ chết; 2 điểm lỗi thời còn lại (doc V35 ×4, doc
  V37 :5) là 1 nguyên nhân gốc duy nhất (đánh lại số) và đã ghi ở §6.
- (c) Mục doc bắt buộc: đủ — doc này (A–D + bảng đếm + bảng đối chiếu +
  trigger check).

**Kết luận: trigger KHÔNG kích hoạt ở V41.**

## §9. Kiểm chứng (điền sau khi chạy)

- Script V41: 49 PASSED / 0 FAILED / 0 SKIPPED.
- tsc: 0 · build: 0 · main chunk: 1.002.126 B.
- Battery: 77/77 scripts exit 0, 0 FAIL (log: `hidden_files/battery-v41-run.log`).
  Lưu ý: battery lần đầu bị runtime restart cắt ở script V40 (63/77 OK, 0 FAIL);
  14 script còn lại chạy nốt vào cùng log, tổng 77/77.
- i18n: 260 PASSED / 0 FAILED / 1 SKIP.
- V40 sau sửa §6: 78 PASSED / 0 FAILED / 0 SKIPPED (về 78/0; check §6 neo
  PHIÊN_01–10 nên giữ xanh khi Phiên 12 thêm báo cáo).
- V39 sau sửa §2/§3: 62 PASSED / 0 FAILED / 0 SKIPPED.
