# PHIÊN 15 — BÁO CÁO AI ỨNG DỤNG ĐÓNG GÓP (dùng thật trong lớp học)

**Ngày:** 2026-11-28 · **Vai trò:** Ứng dụng (§1.4 điều lệ) — giáo viên/học sinh dùng thật
được gì, cái gì chỉ đẹp trên giấy, rào cản triển khai.

**Trạng thái hệ thống lúc đánh giá:**
- V45 (toast xoay A3 + KT-12-S-1) CHỐT KIỂM CHỨNG XONG: script 81/0, tsc 0,
  build 0, chunk 1.003.993 B, battery 80/80, i18n 260/0/1. Doc:
  `docs/implementation/INTL_VONG45_ROTATE_TOAST.md`.
- V46 (vòng tay T1) CHỐT KIỂM CHỨNG XONG 2026-11-28 ~17:01 (parent kiểm chứng
  độc lập): script `scripts/verify-vong46-tay-t1.ts` 95/0, battery 81/81,
  tsc 0, build 0, chunk chính 1.004.600 B, i18n 260/0/1, local only, chưa đẩy.
  Doc: `docs/implementation/INTL_VONG46_TAY_T1.md`.
- V42 (WF-05 bước 2) ĐANG triển khai song song — hội đồng KHÔNG đụng phạm vi
  V42, chỉ quyết các vòng SAU V42.
- Thiết kế xoay khung nhìn đã có:
  `docs/implementation/THIET_KE_XOAY_KHUNG_NHIN_2_TAY.md` (671 dòng, chưa
  triển khai, vòng triển khai dự kiến V49).
- Bảng "chưa đo": 46/46 "Chưa đo" (0 đã đo) — doc V46 §7 xác nhận không thêm
  mục đo mới. Code Vòng 6–46 chỉ ở local, chưa lên web. Điều kiện dừng
  "HOÀN THIỆN (local)" CHƯA đạt.

**Đầu vào bổ sung — trạng thái lúc viết báo cáo:**
- **File phân tích nguyên nhân gốc ĐÃ CÓ và ĐÃ ĐỌC TOÀN VĂN:**
  `docs/implementation/PT_NGUYEN_NHAN_TAY_THAT_V46.md` (418 dòng, xong
  2026-11-28 ~17:22, parent đã kiểm tra file). Đây là đầu vào chính của báo
  cáo này (§0).
- **Báo cáo NCKH tổng hợp của đội nghiên cứu cụm tay CHƯA CÓ lúc viết báo
  cáo** (kiểm tra `ls -t docs/implementation/*.md` + tìm file tên chứa NCKH /
  cụm tay lúc ~17:23: file mới nhất là file PT trên; không có file NCKH nào).
  Vì vậy thứ tự vòng sửa tay trong báo cáo này lấy theo phân tích nguyên nhân
  gốc + tác động lớp học, KHÔNG lấy theo báo cáo NCKH. Nếu báo cáo NCKH sau
  này đề xuất thứ tự khác, Điều hành đối chiếu lại với §8 dưới đây — báo cáo
  này ghi rõ lý do từng vị trí để đối chiếu được.
- Hai đáp án đang chờ user (xem §0.3): (a) 4 số HUD `?perf=1` + có hiện
  "2 TAY" không; (b) câu hỏi chiều sâu 30 giây. Báo cáo này KHÔNG quyết thay
  user ở 2 điểm này — chỉ ghi rõ quyết định nào phụ thuộc vào từng đáp án.

**Phạm vi của báo cáo này:** chỉ đánh giá dùng thật trong lớp sau V46, phân
tích 4 điểm tay thật lần 2 + phân tích nguyên nhân gốc ở góc lớp học, kế
hoạch đo thực M1–M6, chế độ con trỏ-tay→DOM, ý kiến Q1–Q5 của thiết kế xoay
khung nhìn, và checklist đủ điều kiện thương mại dưới góc triển khai. Không
kết luận thay Điều hành. Không bịa kết quả đo trên máy thật/tay thật — chưa
đo thì ghi "chưa đo". Không nghiên cứu trùng 8 góc của đội nghiên cứu cụm
tay (chỉ dùng file PT + thiết kế xoay khung nhìn làm đầu vào, rồi đánh giá
tác động lớp học).

**Quy ước mức:** **nghiêm trọng** = học sinh không làm được bài thí nghiệm
bằng tay trong tiết học; **nên sửa** = làm được nhưng chậm/khó chịu/dễ hiểu
nhầm, hoặc giáo viên phải cứu bằng lời nói miệng; **ghi chú** = cần ghi lại,
không chặn tiết học.

---

## 0. File phân tích nguyên nhân gốc — Ứng dụng đồng ý / không đồng ý ở đâu

### 0.1 Tóm tắt kết luận của file PT (đọc toàn văn, không chỉ dùng tóm tắt)

File PT kết luận: **không phải 1 lỗi mà 4 cơ chế khác nhau cùng hỏng**, và
kiểm định tổng hợp của V46 mù đúng 3 chỗ (tự điền sẵn tỉ lệ cỡ tay, tự điền
sẵn tư thế ngón lý tưởng, không bao giờ đo tốc độ/trễ trên máy thật) nên
95/0 vẫn pass trong khi tay thật fail cả 4 điểm. 8 nguyên nhân gốc trong
bảng §5 của file PT:

| # PT | Nguyên nhân gốc | Điểm user | Độ chắc chắn (theo PT) |
|---|---|---|---|
| 1 | Tới kệ cần s/sRef ≤ 0,497 — tay phải xa camera gấp ~2 lần khoảng cách hiệu chuẩn, ngoài tầm với thực tế; dải cao kệ [0,05, 0,25] m kéo ngược tư thế với tay | (1) không lấy được đồ kệ | Cao |
| 2 | Cửa pose 'pinch' bắt 3 ngón giữa/áp út/út xòe — tay thật nhón đồ thì 3 ngón cuộn lại nên 'grab' không bao giờ phát dù điểm tay đã đúng | (1) + cầm nắm khó nói chung | Cao |
| 3 | Cổng 2 tay (trung vị inference < 40 ms trong 5 s) có thể chưa từng mở trên máy user → zoom/xoay 2 tay chết hẳn, không phải yếu; cộng kẹp zoom ±3%/khung vứt bỏ phần lớn cử chỉ nhanh | (4) xoay/phóng to yếu | Cao / Cao |
| 4 | Trễ cộng dồn ~300–500 ms: One Euro X 1,0 Hz / Z 0,5 Hz (beta 0) + kẹp tốc độ tay 1,0 m/s + commit vị trí vật thưa 100 ms (+ inference chưa đo, có thể đã rơi vào nấc 15 Hz) | (2) di chuyển chậm | Cao |
| 5 | Dấu map chiều sâu ngược trực giác user: tay to ra → Z+ (về phía người xem); user nói "đưa vào = đi vào trong (Z−)" | (3) chiều sâu | Trung bình — cần xác nhận 30 giây |
| 6 | Dải Z bị nén: tư thế ngồi thật chỉ cho s/sRef ~[0,86, 1,5] → Z thực tế chỉ ~[−0,10, +0,26] m | (3) di chuyển hẹp | Trung bình (ước lượng, chưa đo) |
| 7 | Xoay khung nhìn = 0 code; xoay vật kẹp ±3°/khung + dấu `HAND_ROTATE_SIGN = -1` chưa xác minh | (4) xoay yếu | Chắc chắn / Trung bình |
| 8 | Chưa có chế độ con trỏ-tay→DOM — nút bấm ngoài tọa độ bàn, không thể tới bằng cách nới clamp | (3) mở rộng ra nút bấm | Chắc chắn |

Bằng chứng PT trích (Ứng dụng kiểm lại 4 điểm bằng grep của mình, còn lại
ghi "theo PT §x" — không nhận là mình grep):
- Grep lại của Ứng dụng: giới hạn tay `HAND_LIMIT_X_M = 1,20` /
  `HAND_LIMIT_Z_M = 0,4875`, `SHELF_Z_M = -0.45`, `SHELF_Y_M = 0.138`
  (`src/three-runtime/benchMath.ts`); điều kiện vùng kệ
  `attachmentSlot === 'shelf' && !inShelfZone → continue`
  (`src/hand-tracking/handSession.ts`, hàm `findNearestHandTarget`);
  `bestD = 0.2` (`src/hand-tracking/handSession.ts`); cổng 2 tay
  `HAND_TWO_HANDS_GATE_MEDIAN_MS = 40`, `HAND_TWO_HANDS_GATE_WINDOW_MS = 5000`
  (`src/hand-tracking/handMath.ts`); grep `rotateViewport` trong `src/` = 0
  trúng (khớp PT §4.4 và thiết kế xoay khung nhìn §1.1).
- Theo PT §1.3: `classifyFingerPose` bắt `pinchRatio < 0,30` VÀ 3 ngón
  giữa/áp út/út xòe; theo PT §2.1: One Euro Z 0,5 Hz, kẹp tốc độ 1,0 m/s,
  commit vị trí vật thưa 100 ms (`src/hand-tracking/handSession.ts`).

### 0.2 Ứng dụng ĐỒNG Ý với file PT — cả 8 nguyên nhân gốc, với 3 bổ sung ở góc lớp học

**Đồng ý toàn bộ 8 nguyên nhân gốc.** Từ góc lớp học, 3 điểm sau làm các
nguyên nhân này nặng hơn trong tiết thật so với trên máy user:

1. **PT #1 + #2 cùng gây ra điểm (1) — và trong lớp học, học sinh lớp 6–8
   còn bất lợi hơn user.** Tay trẻ em ngắn hơn, ngồi xa laptop hơn (bàn học
   sinh sâu hơn bàn làm việc), và khi nhón đồ thì 3 ngón cuộn lại còn rõ hơn
   tay người lớn. Nghĩa là: nếu trên máy user mà cửa kệ + cửa pose đã đóng,
   thì trên tay học sinh lớp 6 các cửa này đóng chặt hơn nữa — **chưa đo**,
   nhưng hướng xấu đi là chắc chắn theo hình học (tay ngắn → s nhỏ hơn →
   s/sRef càng xa ngưỡng 0,497; xem §3 M3 phải đo theo lớp 6/7/8 riêng).
   Vì vậy vòng sửa kệ KHÔNG được nghiệm thu bằng tay user rồi coi là xong
   cho lớp học — phải đo M3 trên tay học sinh thật (xem §3.2).
2. **PT #4 (trễ ~300–500 ms) — con số này là ƯỚC TÍNH cộng dồn, chưa phải số
   đo.** Ứng dụng đồng ý hướng kết luận (trễ vượt xa mục tiêu < 150 ms) và
   đồng ý "đo trước, tune sau" (PT §2.3 mục 1). Bổ sung ở góc lớp học: trễ
   300–500 ms không chỉ làm tiết học chậm — nó làm học sinh **mất niềm tin
   vào tay mình** (đưa tay rồi mà vật không theo, các em tưởng mình làm sai
   rồi đổi cách cầm liên tục, càng đổi càng trượt). Trong lớp 30 học sinh,
   giáo viên không thể đi từng em để nói "chờ một chút rồi vật sẽ theo".
   Vì vậy M6 phải đo cả **độ trễ cảm nhận bằng câu hỏi học sinh** ("tay có
   theo kịp em không"), không chỉ đo `latencyMs` trên HUD (xem §3.6).
3. **PT #3 (cổng 2 tay có thể chưa từng mở) — nếu đúng thì đây không phải
   lỗi "gain yếu" mà là lỗi "tính năng chết im lặng trên máy yếu".**
   Trong lớp học, chết im lặng là tệ nhất: học sinh xòe 2 tay, không có gì
   xảy ra, không có dòng nào giải thích — các em kết luận "tay em hỏng" hoặc
   "cô dạy sai". Bổ sung của Ứng dụng: vòng sửa zoom (V48) bắt buộc phải có
   **phản hồi nhìn thấy được khi cổng 2 tay đóng** (hint "máy này chưa đủ
   nhanh cho 2 tay — dùng chuột để phóng to", cùng họ toast "máy yếu" GĐ4),
   chứ không chỉ nới cổng/ngưỡng rồi im lặng (xem UD-15-S-5).

### 0.3 Ứng dụng KHÔNG ĐỒNG Ý / CẢNH BÁO về 2 hướng sửa trong file PT

Hai điểm này không phải phản bác kết luận nguyên nhân gốc — mà là cảnh báo
về **cách sửa**, từ góc lớp học:

**UD-15-S-1 — nên sửa (cảnh báo về hướng sửa PT §1.5 mục 1) — Đừng nới đường
tới kệ bằng cách dính kệ theo X + cao mà không có test chống cầm nhầm.**
- PT đề xuất: "dính kệ theo X + cao chứ không chỉ theo Z sâu — tay ở mép sau
  bàn (Z ≤ −0,40) và cao trong dải kệ thì coi như đã ở kệ".
- Rủi ro ở góc lớp học: học sinh với tay tới **mép sau bàn để lấy vật trên
  bàn** (vd. cốc đặt sát mép sau, cao ~0,10–0,20 m — đúng dải cao kệ) sẽ bị
  dính nhầm sang kệ: tay ảo nhảy lên mặt kệ, vật trên bàn bỗng "xa tầm",
  hoặc cầm nhầm vật trên kệ đứng sau vật trên bàn. Học sinh lớp 6–8 không
  phân biệt được "tay em đang ở mặt bàn sau" với "tay em đang ở trên kệ" —
  các em chỉ thấy tay ảo nhảy chỗ.
- Đề xuất của Ứng dụng (không quyết kỹ thuật thay Kỹ thuật): vòng sửa kệ
  phải kèm **test khóa chống cầm nhầm**: tay ở mép sau bàn (Z −0,40, cao
  0,10 m) mà KHÔNG có ý định lên kệ thì không được dính kệ và không được
  cầm vật trên kệ; và đo M3 phải ghi cả **tỉ lệ cầm nhầm** (cầm được vật
  không phải vật định lấy), không chỉ tỉ lệ cầm trượt (xem §3.2). Nới dải
  cao kệ cũng vậy: dải càng rộng thì vùng nhầm giữa "tay trên bàn" và "tay
  trên kệ" càng lớn — phải đo cả hai chiều.
- Vị trí liên quan: `src/hand-tracking/handMath.ts` (hàm `benchPointFromHand`,
  nhánh dính kệ) + `src/hand-tracking/handSession.ts` (hàm
  `findNearestHandTarget`, điều kiện `inShelfZone`).

**UD-15-S-2 — nên sửa (cảnh báo về hướng sửa PT §1.5 mục 2) — Nới cửa pose
'pinch' thì phải giữ được 2 loại trừ: nắm đấm không được cầm, và chụm trượt
vẫn phải báo cam nhạt.**
- PT đã ghi "nắm đấm vẫn phải bị loại" — Ứng dụng đồng ý và nhấn mạnh thêm ở
  góc lớp học: học sinh nhỏ tuổi khi bực/frustrated thường nắm chặt tay;
  nếu nắm đấm mà cầm được vật thì các em sẽ học sai cách cầm ("nắm chặt là
  cầm được"), và vật sẽ bị cầm oan trong lúc các em chỉ đang... nắm tay vì
  mỏi. Nới cửa pose phải kèm test khóa "nắm đấm không phát grab".
- Thứ hai: V46 đã chốt phân biệt chụm-trượt (cam nhạt amber-300) vs cầm
  được (cam đặc amber-500) qua hàm `handAvatarColorHex`
  (`src/hand-tracking/handMath.ts`). Nếu cửa pose nới ra mà pose 'pinch' được
  tính rộng hơn, thì **ngưỡng chụm-trượt cũng đổi theo** — vòng sửa phải kiểm
  lại M2 (học sinh có còn phân biệt được "đang chụm nhưng chưa cầm" không),
  không được coi M2 là "V46 đã khóa xong, khỏi đo lại" (PT §6.6 ghi M2
  không cần đo riêng — Ứng dụng KHÔNG đồng ý điểm này khi cửa pose thay
  đổi; xem §3.2 M2b).
- Vị trí liên quan: `src/hand-tracking/handMath.ts` (hàm `classifyFingerPose`,
  máy ý định tay) + `src/hand-tracking/handMath.ts` (hàm
  `handAvatarColorHex`).

### 0.4 Hai đáp án đang chờ user — quyết định nào phụ thuộc vào từng đáp án

**Đáp án (a) — 4 số HUD `?perf=1` (trung vị inference, delegate, độ phân
giải, `latencyMs` tay→vật) + có hiện "2 TAY" không.**
- **Chưa có lúc viết báo cáo** (PT §2.1 + §6.1: đã nhờ user đọc từ 28/11,
  chưa có số; Phiên 14 §7.4 cũng đang chờ số này).
- Quyết định PHỤ THUỘC vào (a):
  - **V48 (sửa zoom): không được giao sửa tracker/gain trước khi có (a).**
    Nếu cổng 2 tay đang đóng (trung vị ≥ 40 ms) thì V48 phải sửa cổng/trạng
    thái trước (nới ngưỡng, hoặc chế độ "thử" 2 tay, hoặc hint "máy chưa đủ
    nhanh"), không phải sửa gain zoom — mọi bàn về gain zoom đều vô nghĩa
    khi cổng đóng (PT §4.1; Phiên 14 §7.4 đã phán cùng hướng).
  - **V47 (vòng tay T2, §8): phần tốc độ của V47 phụ thuộc (a).** Nếu trung
    vị > 50 ms (nấc bỏ khung 15 Hz) thì ưu tiên giảm tải inference trước,
    không tune One Euro/kẹp tốc độ trước (PT §2.3 mục 1). Nếu `latencyMs`
    đã < 150 ms mà user vẫn thấy chậm thì nguyên nhân không phải trễ đầu–
    cuối mà là kẹp tốc độ/commit — hướng sửa đổi hẳn.
  - **M5/M6 đo trên máy trường:** số (a) trên máy user là mốc so sánh; không
    có (a) thì không biết máy trường chậm hơn máy user bao nhiêu.
- Quyết định KHÔNG phụ thuộc vào (a) (làm được ngay): sửa cửa kệ PT #1/#2
  (hình học + pose — không liên quan inference), câu hỏi chiều sâu (b),
  thiết kế chế độ con trỏ-tay→DOM.

**Đáp án (b) — Câu hỏi chiều sâu 30 giây ("đưa tay lại gần camera, tay ảo
đi về phía bạn hay đi sâu vào trong?").**
- **Chưa có lúc viết báo cáo.** PT §3.2 phán: bắt buộc xác nhận bằng tay
  thật 30 giây trước khi đổi dấu; lật dấu sai còn tệ hơn giữ nguyên.
- **Ứng dụng đồng ý tuyệt đối và KHÔNG đề xuất lật dấu trước khi có đáp án
  này.** Quyết định PHỤ THUỘC vào (b):
  - **Dấu map Z (`HAND_DEPTH_LOG_K` / `depthFromHandSize`,
    `src/hand-tracking/handMath.ts`): chỉ lật sau khi (b) trả lời.** Nếu
    user trả lời "đi sâu vào trong" thì lật dấu; nếu trả lời "đi về phía
    tôi" thì giữ nguyên và ghi rõ vào doc vòng + tài liệu giáo viên là
    "tay lại gần = vật lại gần người xem" (quy ước đã chốt từ GĐ1).
  - **Tài liệu giáo viên + câu dạy về chiều sâu (S-9/S-10):** không được viết
    câu dạy chiều sâu trước khi (b) có đáp án — viết sai dấu thì giáo viên
    dạy sai cả lớp, sửa lại tốn gấp đôi (học sinh đã quen dấu cũ phải học
    lại). Đây là chi phí lớp học của việc lật dấu muộn — xem §2.3.
  - **Mục đo D-7 (tách trục, dấu Z):** giao thức D-7 phải ghi lại đáp án
    (b) làm mốc; nếu (b) lật dấu thì D-7 đo lại từ đầu với dấu mới.
- Quyết định KHÔNG phụ thuộc vào (b): nới dải Z bị nén PT #6 (tăng nhạy ở
  vùng xa / hiệu chuẩn 2 điểm) — dù dấu nào thì dải Z thực tế [−0,10, +0,26]
  m vẫn quá hẹp so với bàn; nhưng lưu ý: nếu lật dấu thì "vùng xa" đổi
  chiều — vòng sửa phải làm (b) trước rồi mới tune dải Z, không tune song
  song rồi lật dấu sau.

---

## 1. Rà lại V46 ở góc dùng thật trong lớp — V46 cho lớp học được gì, và vì sao tay thật vẫn fail

### 1.1 V46 cho lớp học được gì (ghi nhận — không phủ nhận vòng)

- **Tay ảo tới được mép bàn + kệ ở tầng logic** (script 95/0): giới hạn tay
  riêng `HAND_LIMIT_X_M` / `HAND_LIMIT_Z_M`
  (`src/three-runtime/benchMath.ts`) + mặt phẳng kệ `SHELF_Z_M` /
  `SHELF_Y_M`. Ở tầng logic, học sinh không còn bị clamp chặn ở mép bàn —
  đúng điểm (1) phản hồi lần 1.
- **Cam ngay khi chụm** (chụm-trượt cam nhạt, cầm được cam đặc — hàm
  `handAvatarColorHex`, `src/hand-tracking/handMath.ts`): phản hồi trực quan
  tức thì, học sinh thấy ngay "app đã thấy mình chụm". Đây là phần V46 làm
  đúng cho lớp học và **không bị phản hồi lần 2 phủ nhận** (user không phàn
  nàn về màu cam lần 2 — nhưng cũng chưa có đo M2 nào xác nhận học sinh
  phân biệt được nhạt/đặc; xem §3.2).
- **Phản hồi mép khung / ra khỏi khung** (viền amber khi gần mép, viền đỏ +
  1 toast key `layout.handOutOfFrame` khi ra khỏi khung > 500 ms): học sinh
  không còn bị "tay biến mất im lặng". Chưa đo trên tay thật (không có mục
  đo nào cho phản hồi này trong M1–M6 gốc — bổ sung ở §3.1 M1c).

### 1.2 Vì sao 95/0 vẫn fail trên tay thật — bài học lớp học lớn nhất của V46

File PT §1.4 chỉ ra 3 chỗ mù của kiểm định tổng hợp; Ứng dụng dịch ra ngôn
ngữ lớp học:

| Chỗ mù của script V46 | Nghĩa trong lớp học |
|---|---|
| Tự điền s/sRef = 0,49 (đúng ngưỡng kệ) mà không hỏi tay thật có ra được số đó không | Script kiểm "NẾU tay đã ở kệ thì cầm được", không kiểm "tay học sinh CÓ TỚI ĐƯỢC kệ không". Trong lớp, câu thứ hai mới là câu học sinh hỏi. |
| Tự điền sẵn `BenchPoint` ở vùng kệ rồi kiểm vật kệ có được chọn không | Chuỗi "tay thật → điểm tay ở vùng kệ" không được kiểm — đúng chuỗi học sinh đi qua mỗi lần lấy đồ. |
| Không check nào qua `classifyFingerPose` với landmark chụm-thật (3 ngón cuộn) | Script kiểm tư thế ngón lý tưởng (sách vở), học sinh kiểm bằng tay thật (ngón cuộn khi nhón đồ). |

**Bài học cho mọi vòng tay sau V46 (đề xuất ghi vào quy tắc vòng):** script
kiểm định tay phải có ít nhất 1 check "đầu-cuối từ landmark tay thật" — tức
fixture landmark phải lấy từ **dáng tay thật đã ghi lại** (tay vươn xa, ngón
cuộn, tay nhỏ), không chỉ điền số lý tưởng. Nếu không, vòng sau sẽ lại
95/0 mà tay thật vẫn fail. Đây là phát hiện về **phương pháp kiểm định**,
không phải về 1 dòng code — Điều hành nên ghi thành quy tắc cho V47/V48/V49.

### 1.3 Tài liệu giáo viên §2.1 nay SAI theo 2 chiều — phải sửa trước tiết đầu dùng tay

**UD-15-S-3 — nên sửa (tài liệu, không phải code) — §2.1 guide nói ngược cả
với V46 lẫn với tay thật.**
- Vị trí: `docs/implementation/HUONG_DAN_GIAO_VIEN_TAY.md` §2.1 (tiêu đề
  "Lấy đồ bằng chuột + tay không cầm được đồ trên kệ") + bảng §1 ("kéo dụng
  cụ từ kệ xuống bàn bằng chuột").
- Hành vi hiện tại của guide: "Tay **không cầm được đồ trên kệ** (cố tình,
  để khỏi cầm nhầm); pinch gần kệ thì tay báo 'Tay chưa chạm thiết bị nào',
  không phải tay hỏng."
- Sự thật sau V46 + test tay thật lần 2: (i) theo code V46, tay **được**
  cầm đồ trên kệ khi ở vùng kệ (đảo có điều kiện guard kệ A2); (ii) theo
  tay thật, tay **không lấy được** đồ kệ vì 3 cửa PT #1/#2 đóng — nhưng lý
  do không phải "cố tình cấm" nữa mà là "chưa tới được / chưa chụm đúng".
  Guide đang dạy giáo viên **lý do sai** ("cố tình cấm") cho một hành vi
  **đã đổi** (được cầm có điều kiện) mà **thực tế vẫn fail** (vì cửa đóng).
  Giáo viên đọc guide sẽ dặn học sinh "đừng cố lấy đồ kệ bằng tay, app cấm
  đấy" — trong khi vòng sửa sắp tới đang cố cho học sinh lấy được đồ kệ
  bằng tay. Tiết đầu dùng tay sau V47 mà guide vẫn giữ câu này thì giáo viên
  và app nói ngược nhau trước mặt học sinh.
- Hành vi đúng: §2.1 phải viết lại ở vòng S-9/S-10 (không sửa lẻ trong
  V47): "Đồ trên kệ: lấy bằng tay được khi tay đã lên tới vùng kệ (tay phải
  vươn xa + chụm nhón); nếu chụm mà không cầm được thì đưa tay xa thêm /
  chụm lại — không phải tay hỏng. Giáo viên chuẩn bị trước bằng chuột cho
  lớp yếu tay." Câu chữ cuối do S-9/S-10 chốt **sau khi M3 có số** (không
  viết trước khi biết cửa nào đã mở).
- Đề xuất: ghi §2.1 vào danh sách "phải sửa trước tiết đầu dùng tay" cùng
  với dòng A3 (UD-14-S-3). Bảng §1 ("kéo dụng cụ từ kệ xuống bàn bằng
  chuột") vẫn giữ làm **phương án chuẩn bị an toàn** cho tới khi M3 pass —
  không xóa, vì lớp yếu tay vẫn cần giáo viên chuẩn bị trước.

---

## 2. Bốn điểm tay thật lần 2 (2026-11-28 ~17:17, bản V46, máy user) — xếp hạng theo tác động lớp học

Bằng chứng: phản hồi của user sau test tay thật lần 2 trên máy user (1
người, 1 máy, 1 buổi — chưa phải máy trường, chưa phải tay học sinh lớp
6–8). Mọi điểm dưới đây là **định tính, chưa có số đo**; số đo thuộc về
nhóm M1–M6 (§3). File PT đã cho nguyên nhân gốc từng điểm (xem §0.1) —
phần này chỉ xếp hạng **tác động tới tiết học** và thứ tự sửa.

| # | Phản hồi của user | Tác động tới tiết học | Mức | Nguyên nhân gốc (PT) |
|---|---|---|---|---|
| (1) | Tay không lấy được đồ trên kệ | **Chặn bước mở bài của MỌI workflow** (ma trận §1: mọi workflow đều có bước lấy đồ từ kệ; đáp án hiện tại "không làm được bằng tay — cần chuột"). Học sinh chưa vào bài đã phải nhờ chuột/giáo viên | **nghiêm trọng** | PT #1 (s/sRef ≤ 0,497 ngoài tầm với) + PT #2 (cửa pose loại chụm thật) |
| (2) | Di chuyển chậm quá | Mọi thao tác tay đều chậm 300–500 ms (ước tính PT); học sinh mất niềm tin vào tay mình, đổi cách cầm liên tục, tiết học chậm; giáo viên không cứu được từng em | **nghiêm trọng** | PT #4 (trễ cộng dồn 5 tầng) |
| (3) | Tay đưa vào to ra thì tay ảo phải đi vào + di chuyển rộng hơn, mở cả màn hình vào nút bấm | Không tới được vật ở sâu/kệ (dải Z thực tế chỉ ~[−0,10, +0,26] m); không bấm được nút nào bằng tay (đồng hồ WF-04, quick-action WF-05, nút camera) → mọi workflow có nút bấm đều đứt đoạn tay | **nghiêm trọng** (phần Z) / **nên sửa** (phần nút bấm — xem §4) | PT #5 (dấu Z có thể ngược) + PT #6 (dải Z nén) + PT #8 (0 code DOM) |
| (4) | Xoay và phóng to còn yếu | Không xem được chi tiết (đọc góc WF-07, đồng hồ WF-05); không xem được vật từ góc khác. Vẫn làm được bài bằng chuột ở góc mặc định | **nên sửa** | PT #3 (cổng 2 tay có thể chưa mở + kẹp zoom) + PT #7 (xoay khung nhìn 0 code, dấu xoay vật chưa xác minh) |

### 2.1 Thứ tự ưu tiên sửa theo tác động lớp học (đề xuất của Ứng dụng)

**UD-15-S-4 — nghiêm trọng — (1) lấy đồ kệ là điểm chặn tiết học nhất, phải
sửa đầu tiên trong cụm tay.**
- Lý do: (1) chặn **bước mở bài** — bước học sinh làm đầu tiên trong mọi
  tiết. Học sinh chưa cầm được dụng cụ thì chưa có bài để làm; mọi vòng sau
  (zoom, xoay, rubric, guard) đều vô nghĩa với em đó trong tiết đó. Khác
  với (2) chậm (học sinh vẫn làm được, chỉ chậm) và (4) zoom/xoay (có đường
  lui bằng chuột), (1) không có đường lui bằng tay nào — chỉ có đường lui
  "giáo viên chuẩn bị trước bằng chuột" (§1 guide), tức tiết tay biến thành
  tiết chuột ngay từ phút đầu.
- Lưu ý từ PT §5: #1 và #2 cùng gây ra điểm (1) — **sửa chỉ một cửa thì tay
  vẫn không lấy được đồ kệ**. Vòng sửa kệ phải sửa cả hai cửa cùng lúc
  (đường tới kệ + cửa pose), và nghiệm thu bằng M3 trên tay thật, không
  bằng script cũ (§3.2).
- Đề xuất: V47 sửa kệ (cả PT #1 + #2) + đo M3 trước/sau; xem §8.

**UD-15-S-5 — nghiêm trọng — (2) chậm là điểm chặn thứ hai, nhưng KHÔNG
được tune mò trước khi có đáp án (a).**
- Lý do xếp thứ hai: chậm ảnh hưởng **mọi thao tác tay** (không chỉ lấy đồ
  kệ), và làm học sinh mất niềm tin (xem §0.2 mục 2). Nhưng khác (1), (2)
  có 4 tầng gây trễ (PT §2.1) và đáp án (a) quyết định tầng nào sửa trước:
  nếu trung vị inference > 50 ms thì giảm tải inference trước; nếu
  `latencyMs` đã thấp thì kẹp tốc độ/commit mới là phanh chính. Tune One
  Euro beta hay kẹp tốc độ khi chưa có (a) là đoán mò — và tune sai hướng
  trên máy user có thể làm máy trường yếu hơn tệ thêm (vd. nới kẹp tốc độ
  làm tay ảo nhảy trên máy 15 Hz).
- Đề xuất: phần tốc độ của V47 chỉ làm **sau khi có (a)**; nếu (a) chưa về
  kịp thì V47 làm kệ + chiều sâu trước, phần tốc độ tách thành bước sau
  trong cùng vòng hoặc vòng tiếp theo (Điều hành quyết — xem §8).

**UD-15-S-6 — nghiêm trọng (phần Z) — (3) chiều sâu: dấu Z phải chờ đáp án
(b), dải Z nén thì sửa được ngay sau (b).**
- Phần dấu Z: **không đề xuất lật dấu trước khi có (b)** (xem §0.4). Học
  sinh đã quen với quy ước cũ trong 2 buổi test sẽ phải học lại nếu lật
  dấu — chi phí dạy lại là thật, nên (b) phải trả lời trước.
- Phần dải Z nén (PT #6): dù dấu nào thì Z thực tế [−0,10, +0,26] m vẫn
  quá hẹp — học sinh không tới được nửa sau bàn và kệ. Hướng sửa (tăng nhạy
  vùng xa / hiệu chuẩn 2 điểm) làm sau khi (b) chốt dấu, vì "vùng xa" đổi
  chiều khi lật dấu.
- Phần "di chuyển rộng hơn": full-frame đã có từ V46 (tay tới mép bàn ở
  tầng logic); cảm giác "hẹp" trên tay thật tới từ dải Z nén (PT #6), không
  phải từ clamp — đừng sửa clamp nữa, sửa map Z.
- Phần nút bấm DOM: xem §4 — **nên sửa**, xếp sau V48/V49 (có thiết kế
  riêng), không chen vào V47.

**UD-15-S-7 — nên sửa — (4) zoom/xoay yếu: có thể không phải "yếu" mà là
"chết hẳn" — và chết im lặng là tệ nhất trong lớp.**
- Nếu cổng 2 tay chưa mở (PT #3) thì zoom/xoay 2 tay **chưa bao giờ chạy**
  trên máy user — user nói "yếu" là nói nhẹ; thực tế là 0. Trong lớp, 0 mà
  không có giải thích thì học sinh kết luận "tay em hỏng" (xem §0.2 mục 3).
- Đề xuất: V48 bắt buộc có 2 phần — (i) đo cổng trước bằng đáp án (a),
  sửa cổng/trạng thái trước khi bàn gain; (ii) phản hồi nhìn thấy được khi
  cổng đóng (hint "máy này chưa đủ nhanh cho 2 tay") + sửa luật mất mát
  của zoom (tích lũy phần thừa thay vì vứt bỏ — PT §4.5 mục 2; cử chỉ mở
  tay nhanh là cử chỉ tự nhiên của trẻ em, vứt bỏ nó là dạy các em di
  chuyển chậm một cách không tự nhiên).
- Xoay khung nhìn: 0 code (PT #7) — không phải "yếu", mà là chưa tồn tại.
  Triển khai theo thiết kế có sẵn (V49), không sửa tracker zoom/xoay vật
  để "kiêm" thêm (PT §4.5 mục 4).

### 2.2 Điều kiện lớp học có làm 4 điểm này tệ hơn không? CÓ THỂ — CHƯA ĐO

- **Máy trường cấu hình thấp:** test lần 2 trên máy user, không phải máy
  trường. Nếu trung vị inference trên máy user đã ≥ 40 ms (cổng 2 tay
  đóng) thì máy trường yếu hơn còn tệ hơn — zoom/xoay chết hẳn, trễ còn
  cao hơn 300–500 ms. **Chưa đo** (D-1/D-3/D-5 chưa đo; M6 đo trên máy
  trường thật — xem §3.6).
- **Ánh sáng lớp học:** ánh sáng lớp thường kém/nhiễu hơn phòng test; D-2
  (tracking ≥ 75% ánh sáng lớp thường) chưa đo. Ánh sáng kém làm `s` (cỡ
  tay) nhiễu hơn → Z càng nhiễu → cửa kệ PT #1 càng khó qua.
- **Tay trẻ em lớp 6–8:** tay ngắn hơn user (s nhỏ hơn → s/sRef càng xa
  ngưỡng 0,497), ngón cuộn khi nhón đồ rõ hơn (cửa pose PT #2 đóng chặt
  hơn), ngồi xa laptop hơn. Cả 3 cửa kệ đều khó hơn trên tay học sinh —
  **chưa đo**, M3 phải đo theo lớp 6/7/8 riêng (§3.2).
- **Camera laptop nhìn thẳng mặt + ngồi gần:** 2 tay khó mở rộng trong
  khung (ảnh hưởng zoom PT #3 + xoay khung nhìn M5); tay vươn xa về phía
  kệ thì vươn lên cao trong khung (bẫy kép PT §1.2: cao > 0,25 m rớt khỏi
  vùng kệ). Tư thế ngồi là biến số chưa đo — buổi đo phải ghi khoảng cách
  ngồi (§3.1).
- Kết luận: 4 điểm trên máy user đã fail; trên máy trường + ánh sáng lớp +
  tay học sinh lớp 6–8, các điểm này **có thể tệ hơn — chưa đo**, không
  khẳng định mức độ. Vòng sửa tay phải đo lại trên điều kiện gần lớp thật
  nhất có thể, không chỉ đo lại trên máy user.

---

## 3. Kế hoạch đo thực M1–M6 sau cụm tay — buổi đo phải ghi những gì, tiêu chí pass từng điểm

Nhóm M1–M6 đã chốt ở Phiên 14 §6.2 (parent đánh số D chính thức). Báo cáo
này bổ sung **giao thức ghi chép + tiêu chí pass cụ thể** cho từng điểm
(theo yêu cầu nhiệm vụ (b)), cập nhật sau file PT — đặc biệt M3 (kệ) và
M2 (cam khi chụm) phải đo lại sau khi cửa pose thay đổi.

### 3.1 Buổi đo phải ghi những gì (mẫu ghi chép bắt buộc — không ghi thì số đo không tái lập được)

Mỗi buổi đo ghi 1 phiếu chung + 1 dòng mỗi lần thử:

**Phiếu chung (1 phiếu/buổi):**
- Máy: tên máy / CPU / RAM / GPU hay CPU delegate / trình duyệt + phiên bản.
- 4 số HUD `?perf=1` (đáp án (a)): trung vị inference (ms), delegate
  (GPU/CPU), độ phân giải video, `latencyMs` tay→vật (ms) + có hiện "2 TAY"
  không khi giơ 2 tay.
- Ánh sáng: mô tả (vd. "lớp học ban ngày, đèn tuýp, có cửa sổ bên trái") +
  ước lượng (sáng/vừa/tối); có học sinh ngồi sau làm nền không.
- Khoảng cách ngồi: đo bằng thước (~cm, từ mắt tới màn hình laptop).
- Người đo: lớp (6/7/8), số học sinh, tay trái/phải từng em, cỡ tay (ghi
  `sRef` sau hiệu chuẩn nếu HUD hiện — tay lớp 6 nhỏ hơn lớp 8 bao nhiêu là
  số cần có).
- Bản build: số vòng (vd. V47), ngày build; camera: laptop tích hợp hay
  rời; hiệu chuẩn: đã bấm "Hiệu chuẩn tay" chưa (sRef mặc định hay đã hiệu
  chuẩn — PT §1.2: sRef mặc định 0,19 × videoWidth ≈ 121,6 px ở 640 px).

**Mỗi lần thử (1 dòng/lần):** vật đích, cầm được hay trượt, màu tay lúc
chụm (xanh / cam nhạt / cam đặc), tư thế ngón (3 ngón giữa/áp út/út xòe hay
cuộn — quan sát bằng mắt), tay có vươn cao trong khung hình không, s/sRef
lúc ở kệ (nếu HUD hiện), thời gian từ lúc chụm tới lúc cầm được (đếm
nhẩm/giây).

### 3.2 M3 — cầm nắm + lấy đồ kệ (tiêu chí pass cho điểm chặn nhất)

M3 đo **sau V47** (vòng sửa kệ). Giao thức (theo PT §6.2 + bổ sung của Ứng
dụng):

- **Người đo:** 10 học sinh (4 lớp 6 + 3 lớp 7 + 3 lớp 8; trong đó ít nhất
  2 em tay trái). Mỗi em 5 lần lấy 1 vật đặt tên trên kệ (vd. cốc) → kéo
  xuống bàn → buông lên bàn. Tổng 50 lần thử.
- **Ghi mỗi lần:** cầm được hay trượt; lúc trượt thì màu tay (cam nhạt =
  chụm đã nhận nhưng chưa cầm được vật — cửa điểm tay đóng; xanh = chụm
  chưa được nhận — cửa pose đóng); s/sRef lúc tay ở kệ; tay có vươn cao
  trong khung không.
- **Tiêu chí pass (đề xuất — Điều hành chốt):**
  - **≥ 40/50 lần thành công (80%)** — lấy được vật khỏi kệ + đặt xuống
    bàn không rơi giữa đường.
  - **≥ 8/10 em lấy được trong ≤ 3 lần thử đầu** — học sinh mới làm quen
    vẫn lấy được, không cần giáo viên can thiệp từng em.
  - **Tỉ lệ cầm nhầm ≤ 1/50 lần** (cầm được vật không phải vật định lấy —
    chống nới kệ quá tay, xem UD-15-S-1).
  - **Theo lớp:** lớp 6 đạt ≥ 70% (tay ngắn nhất — nếu lớp 6 fail mà lớp 8
    pass thì vòng sửa chưa xong cho cả lớp, phải ghi rõ "chỉ đạt từ lớp 7
    trở lên" chứ không tuyên bố đạt chung).
- **Vòng sửa chỉ được coi là xong khi M3 pass CẢ 4 tiêu chí trên.** Không
  được tuyên bố "kệ xong rồi" bằng script cũ (bài học §1.2).
- **M3a (phụ, đo cùng buổi):** 10 lần cầm vật TRÊN BÀN (không phải kệ) —
  cầm cốc trên bàn → đưa lên lưới → buông. Tiêu chí ≥ 8/10 lần. Phân biệt
  rõ: nếu M3a pass mà M3 fail thì lỗi ở riêng đường tới kệ (PT #1), không
  phải ở cầm nắm chung (PT #2).

### 3.3 M1 — tay ảo tới khắp bàn/kệ/khu điều khiển (full-frame)

- Giao thức: học sinh thật đưa tay tới 4 góc bàn + mép sau bàn + kệ; ghi
  góc nào tay ảo không tới được; ghi Z xa nhất tay ảo tới được (đọc trên
  HUD nếu có).
- Tiêu chí pass: tay ảo tới được cả 4 góc bàn (X ±1,20 / Z ±0,4875) + kệ
  (Z −0,450 m) trong ≥ 8/10 em; **M1c (bổ sung sau V46):** đưa tay ra khỏi
  khung → viền đỏ + toast "Tay bạn đã ra khỏi khung camera" hiện trong
  ≥ 8/10 lần (phản hồi V46 chưa từng được đo).
- Lưu ý sau PT §3.3: M1 phải ghi **Z thực tế tay ảo tới được** (vd. chỉ tới
  −0,10 m dù clamp cho −0,4875 m) — clamp mở không đồng nghĩa tay tới được
  (dải Z nén PT #6).

### 3.4 M2 — cam ngay khi chụm (phân biệt chụm-trượt / cầm được)

- Giao thức gốc (Phiên 14): 10 học sinh chụm không cầm vật → ≥ 8 em nói
  "tay em đang chụm, chưa cầm gì"; chụm trúng vật → ≥ 8 em phân biệt được
  đã cầm.
- **M2b (bổ sung — Ứng dụng không đồng ý PT §6.6 ở điểm này):** đo LẠI M2
  sau khi cửa pose nới ra (V47). Lý do: ngưỡng chụm-trượt đổi theo cửa
  pose — học sinh có thể thấy cam nhạt trong trường hợp trước đây là xanh
  (chưa chụm). Tiêu chí như M2, nhưng ghi thêm: số lần học sinh tưởng "đã
  cầm" trong khi chỉ đang chụm-trượt (nhầm cam nhạt thành cầm được) — phải
  ≤ 2/10 em, nếu không thì phân biệt nhạt/đặc chưa đủ rõ cho lớp học.
- **M2c (nắm đấm):** 10 lần nắm chặt tay → 0 lần cầm được vật (chống nới
  cửa pose quá tay, xem UD-15-S-2). 1 lần nắm đấm cầm được vật là fail.

### 3.5 M4 — zoom 2 tay + M5 — xoay khung nhìn

- **M4 (đo sau V48):** 10 lần: 2 tay xòe hết rồi mở rộng ra → ghi mấy lần
  khung hình phóng to rõ; mấy lần không có gì xảy ra. Ghi trạng thái
  "2 TAY" có hiện không (nếu không hiện thì cổng đóng — xem §0.4 đáp án
  (a)). Tiêu chí pass: ≥ 8/10 lần kích hoạt thành công + học sinh mở tay
  nhanh (1 cử chỉ dứt khoát, không phải mở từ từ trong 1 giây) vẫn phóng
  to đủ (chống luật mất mát PT §4.2 — kẹp ±3%/khung vứt bỏ cử chỉ nhanh).
  Ghi khoảng cách ngồi + span tay theo lớp 6/7/8.
- **M5 (đo sau V49, theo thiết kế xoay khung nhìn §6.3):** M5a đúng chiều
  ≥ 16/20 lần (80%); M5b nhầm với twist = 0 lần trong 20 lần; M5c nhầm với
  zoom ≤ 1/10 lần; M5d dừng đúng lúc 10/10 lần + 0 học sinh báo chóng mặt
  ở tốc độ thường + 0 lần ảo giác vật trôi sau khi đã đọc hint lần đầu;
  M5e dừng đúng biên ±120° + hint biên hiện 1 lần + quay ngược bình thường;
  M5f tay ở vùng kệ: ghi số thật, < 60% thì ghi rõ "xoay khung nhìn khi
  tay ở kệ chưa ổn định" — không tuyên bố đạt khi chưa đo.
- **M5g (bổ sung — dấu xoay vật):** vặn 2 tay theo chiều kim đồng hồ, hỏi
  vật xoay chiều nào — xác minh `HAND_ROTATE_SIGN = -1` (PT §4.3: dấu chưa
  xác minh). Nếu đa số thấy ngược thì đổi 1 hằng số (không đổi cử chỉ).

### 3.6 M6 — độ trễ + độ mượt cảm nhận (đo trên máy trường)

- Giao thức: đo D-1 (`latencyMs` HUD) trên **máy trường thật** (ghi tên
  máy/CPU/RAM), không chỉ máy user; chạy cùng bài M3 trên máy trường, so
  trung vị inference + `latencyMs` với máy user.
- Tiêu chí pass (đề xuất): `latencyMs` < 150 ms trên máy trường (mục tiêu
  lộ trình Iron Man); **cộng thêm tiêu chí cảm nhận:** ≥ 8/10 học sinh trả
  lời "tay theo kịp em" khi làm bài M3a trên máy trường. Nếu HUD < 150 ms
  mà học sinh vẫn nói "không theo kịp" thì trễ cảm nhận còn nằm ở kẹp tốc
  độ/commit — vòng sửa chưa xong (xem §0.2 mục 2).
- **D-15 (One Euro):** đo nhiễu theo trục trên tay thật rồi mới tune beta —
  không tune beta từ suy đoán (ma trận D-15 đã ghi rõ).

### 3.7 Đợt đầu sau merge có còn đúng không? CÒN ĐÚNG, không đổi

Đợt đầu (ma trận §4, V44 E6): nhóm mắt-browser (D-34, D-43, D-44, D-38,
D-39, D-40) + D-33 + D-45; D-32 chờ WF-04 vào pilot (sau vòng rubric
C-20). Phản hồi tay thật lần 2 + file PT không làm thay đổi đợt đầu này
vì nhóm mắt-browser đo hiển thị trên browser thật, không phụ thuộc tay.
Giữ nguyên đợt đầu, không dời mục nào ra. Nhóm M1–M6 đo sau các vòng tay
tương ứng (M3 sau V47, M4 sau V48, M5 sau V49, M6 cùng M3 trên máy trường)
— đo trước khi sửa thì chỉ đo lại điểm hỏng đã biết.

---

## 4. Chế độ con trỏ-tay→DOM ("khu vực điều khiển" = nút/panel DOM)

User nói (lần 2, điểm 3): "có thể mở cả màn hình vào chỉnh các khu vực nút
bấm luôn nếu cần" — chạm chế độ con trỏ-tay→DOM đã chốt thiết kế riêng
(Phiên 14 §7.1: "khu vực điều khiển" = các nút/panel DOM; tay ảo 3D không
"đi vào" được nút DOM).

### 4.1 Từ góc lớp học, việc này cần thiết tới mức nào? CẦN, nhưng không phải việc đầu tiên

**UD-15-S-8 — nên sửa — Chế độ con trỏ-tay→DOM là cần thiết cho tiết tay
trọn vẹn, nhưng xếp sau V47/V48/V49.**
- **Cần thiết vì:** mọi workflow đều có nút bấm DOM mà tay không tới được:
  WF-04 b.2/b.3 bấm Bắt đầu/Dừng/Đặt lại trên đồng hồ (ma trận §1: "bấm nút
  trên đồng hồ chưa có đường tay"); WF-05 học sinh phải tự biết chọn công
  tắc mới thấy nút quick-action "Đóng khóa K" (UD-07-S-5); chọn workflow,
  bật/tắt camera, nút "Xem điểm" (WF-08/WF-12) đều là nút DOM. Không có
  chế độ này, tiết tay **đứt đoạn ở mọi chỗ cần bấm nút** — học sinh phải
  bỏ tay xuống, cầm chuột, bấm nút, rồi giơ tay lên lại. Với lớp 6–8, mỗi
  lần chuyển tay↔chuột là 1 lần mất tập trung + 1 lần giáo viên phải nhắc
  "các em bỏ tay xuống cầm chuột".
- **Nhưng không phải việc đầu tiên vì:** (i) đường tay cơ bản (cầm/di
  chuyển/buông — điểm 1+2) còn chưa xong; chế độ con trỏ là **lớp trên**,
  dựng trên tay đã ổn định — tay còn chậm 300–500 ms thì con trỏ-tay cũng
  chậm theo, bấm nút bằng tay run sẽ bấm nhầm; (ii) đây là tính năng mới
  (0 code — PT #8), cần thiết kế riêng (map X/Y ảnh → tọa độ màn hình,
  dwell/click bằng chụm, vùng chết quanh mép panel) — không thể "mở rộng
  clamp" mà tới được; (iii) có đường lui an toàn: giáo viên chuẩn bị trước
  bằng chuột (§1 guide) + học sinh bấm nút bằng chuột giữa chừng vẫn được
  điểm như nhau (parity chuột–tay).
- **Xếp vào đâu:** **trong cụm tay, sau V49** (xem §8): thiết kế song song
  với V47/V48/V49 (theo tiền lệ thiết kế V42 viết song song với V44, thiết
  kế xoay khung nhìn viết song song với V42/V48), triển khai sau V49. Không
  để sau WF-11 — vì WF-11 s1 cần châm lửa (N-5b) + bấm nút, mà tiết WF-11
  bằng tay trọn vẹn thì không thể thiếu con trỏ-tay→DOM.
- **Yêu cầu tối thiểu cho thiết kế (góc lớp học):** phải có cử chỉ bấm rõ
  ràng (vd. chụm giữ 300 ms = bấm — không phải chạm là bấm, vì tay run sẽ
  bấm nhầm); phải có dấu hiệu nhìn thấy được khi con trỏ đang ở trên nút
  (nút sáng lên); phải có cách thoát nhanh về chế độ tay-3D (vd. mở tay);
  và phải đo trên tay thật: ≥ 8/10 học sinh bấm được nút "Đóng khóa K"
  trong 30 giây mà không hỏi giáo viên (cùng tiêu chí D-38).

### 4.2 "Mở cả màn hình" — hiểu đúng phạm vi

"Mở cả màn hình" của user có 2 lớp nghĩa, cần tách trong thiết kế:
- (a) **Tay ảo 3D đi được hết màn hình mô phỏng** (bàn + kệ + xung quanh):
  V46 đã làm phần này ở tầng logic; phần còn thiếu là map Z (PT #5/#6).
- (b) **Tay điều khiển được nút/panel DOM ngoài khung 3D:** chế độ riêng
  (§4.1), không phải mở rộng clamp.
- Không được gộp (a) + (b) thành 1 vòng — (a) là sửa map, (b) là tính năng
  mới với cử chỉ bấm riêng. Gộp lại sẽ làm vòng to, khó kiểm định, khó đo.

---

## 5. Q1–Q5 thiết kế xoay khung nhìn — ý kiến góc lớp học

Thiết kế `THIET_KE_XOAY_KHUNG_NHIN_2_TAY.md` §8 để Phiên 15 phán (Q1–Q5
của thiết kế này — khác Q1–Q5 của V42 đã quyết ở Phiên 14, không quyết
lại ở đây). Từ góc lớp học:

- **Q1 — Dấu chiều `HAND_VIEWPORT_ROTATE_SIGN` khởi đầu +1 (phải tới/trái
  lui → quẹo phải): GIỮ +1 tới khi M5 chứng minh ngược.** Đồng ý với đề
  xuất của thiết kế (§2.6). Bổ sung góc lớp học: **đừng dạy học sinh bằng
  công thức** ("P > 0 thì quẹo phải") — dạy bằng cảm giác: "đẩy tay phải
  tới, kéo tay trái lui thì khung nhìn quẹo sang phải (như nghiêng người
  nhìn sang phải)". Học sinh lớp 6–8 không nhớ công thức, chỉ nhớ cảm giác
  đẩy. Nếu M5 đo thấy đa số quẹo ngược thì đổi 1 hằng số (không đổi cử
  chỉ) — và **câu dạy trong guide phải đổi theo cùng lúc** (S-9/S-10), nếu
  không giáo viên dạy dấu cũ cho cử chỉ dấu mới.
- **Q2 — Giới hạn góc ±120°/phiên: GIỮ ±120°, không lên 360°.** Đồng ý với
  thiết kế. Bổ sung góc lớp học: 360° sẽ đưa camera ra phía sau kệ — học
  sinh mất phương hướng ("đâu là trước của bàn"), và kệ che hết vật trên
  bàn. ±120° đủ nhìn 2 bên hông + chéo sau. Chỉ xem xét mở rộng nếu M5e +
  giáo viên yêu cầu xem bàn từ phía sau — và khi đó phải có dấu hiệu
  "đang xem từ phía sau" trên màn hình, nếu không học sinh tưởng bàn bị
  lật ngược.
- **Q3 — Tốc độ k = 150°/s/đơn vị P, tối đa 60°/s: GIỮ đề xuất; hiệu chỉnh
  duy nhất bằng M5d (hỏi trực tiếp học sinh có chóng mặt không).** Đồng ý.
  Bổ sung: tốc độ quay khung nhìn gây say nhanh hơn xoay vật (cả khung hình
  chuyển động) — trong lớp, 1 học sinh chóng mặt là cả lớp dừng lại xem.
  M5d phải hỏi **trực tiếp từng em** có chóng mặt không (không hỏi chung cả
  lớp — các em ngại nói trước lớp). Nếu ≥ 2/10 em báo chóng mặt ở tốc độ
  thường thì hạ tốc độ tối đa xuống (kèm ghi rõ số mới vào doc V49).
- **Q4 — Có nên cho xoay khung nhìn khi đang cầm vật bằng 1 tay (tay kia
  mở đẩy/kéo)? KHÔNG.** Đồng ý với thiết kế (giữ luật "đang cầm thì tay
  thứ hai bị bỏ qua", bảng §5 hàng 5). Lý do lớp học: tay đang cầm vật mà
  khung nhìn quay thì học sinh **mất vật đang cầm** (vật trôi khỏi khung
  nhìn trong khi tay vẫn cầm) — các em sẽ tưởng mình làm rơi vật. Đây là
  lỗi sư phạm nặng (vật lơ lửng/mất dấu), không phải tiện ích. Nếu user
  yêu cầu sau này thì thiết kế riêng, không gộp V49.
- **Q5 — Có cần cử chỉ reset góc nhìn về home (vd. 2 tay chụm rồi mở
  nhanh)? KHÔNG làm trong V49.** Đồng ý. Lý do lớp học: cử chỉ chụm-rồi-mở
  nhanh dễ nhầm với tap/cầm (học sinh chụm để cầm, mở ra để buông — đúng
  động tác reset giả); reset nhầm giữa lúc đang cầm vật sẽ làm mất góc nhìn
  các em đang dùng. Reset bằng chuột/phím đã có. Nếu cần thì thiết kế riêng
  sau khi M5 xong, với cử chỉ không trùng cầm/buông (vd. 2 tay mở giữ yên
  2 giây — nhưng cũng cần đo nhầm lẫn trước).

**Bổ sung chung cho Q1–Q5 (UD-15-S-9 — nên sửa): học sinh có phân biệt
được twist-xoay-VẬT vs đẩy/kéo-xoay-KHUNG NHÌN không? CHƯA BIẾT — phải đo,
không được giả định.**
- Thiết kế đã phân biệt bằng cổng vào (twist: 2 tay chụm + đang cầm vật;
  xoay khung nhìn: 2 tay mở + không cầm vật) + khóa cử chỉ confirm trước
  (§3.5, §5). Về mặt logic thì tách bạch. Nhưng về mặt **cảm giác của học
  sinh lớp 6–8**, cả hai đều là "2 tay làm gì đó rồi cái gì đó xoay" — các
  em không nhìn thấy cổng vào, chỉ thấy kết quả xoay. Nguy cơ nhầm cao nhất:
  học sinh đang cầm vật bằng 2 tay rồi vặn (muốn xoay vật) nhưng 1 tay hơi
  mở ra → hệ thống tưởng là đẩy/kéo → khung nhìn quay trong khi các em muốn
  vật quay.
- Đề xuất (đã có trong thiết kế §4.1, Ứng dụng nhấn mạnh là **bắt buộc**,
  không phải "chọn tối thiểu 2 trong 3"): **chip hướng trong viewport
  (mũi tên + số độ) + dòng trạng thái trong panel camera** phải có đủ cả
  hai trong V49 — chip cho học sinh biết "khung đang quay hướng nào, bao
  xa", dòng panel cho giáo viên biết "em này đang xoay khung nhìn, không
  phải xoay vật". Nếu chỉ có 1 trong 2 thì giáo viên không phân biệt được
  học sinh đang làm cử chỉ nào khi đi kiểm tra từng bàn. Viền tay ảo (lớp
  3) là khuyến nghị, làm được thì tốt.
- Đo phân biệt: M5b = 0 lần nhầm trong 20 lần thử (§3.5) là tiêu chí đúng —
  1 lần nhầm cũng phải ghi rõ fixture gây nhầm để sửa ngưỡng/khóa.

---

## 6. Checklist "đủ điều kiện thương mại" dưới góc triển khai

"Thương mại" ở đây nghĩa là: bán/dùng cho trường khác, không phải chỉ chạy
được trên máy user. Checklist dưới đây tách **cái chặn thương mại thật sự**
khỏi **cái chỉ đẹp trên giấy**.

### 6.1 Cái CHẶN thương mại thật sự (chưa xong thì chưa bán được)

| # | Mục | Trạng thái lúc đánh giá | Vì sao chặn |
|---|---|---|---|
| C-1 | **Đo thực lớp thật (M1–M6 + D-23–D-28)** | 46/46 chưa đo; M1–M6 chưa đo lần nào | Không có số đo lớp thật thì mọi tuyên bố "dùng được trong lớp" đều là suy đoán. Trường khác mua về, tay học sinh của họ fail như tay user lần 2 thì không có gì để đối chiếu. |
| C-2 | **Lấy đồ kệ + cầm nắm trên tay thật (M3)** | Fail trên tay user lần 2 (PT #1/#2); chưa đo trên tay học sinh | Bước mở bài của mọi workflow. Bán sản phẩm mà học sinh không lấy được dụng cụ thì tiết đầu tiên đã fail trước mặt giáo viên trường khác. |
| C-3 | **Máy trường yếu (M6 + D-3/D-5)** | Chưa đo máy trường nào; cổng 2 tay có thể chưa mở ngay trên máy user | Trường mua theo cấu hình thấp là đa số. Nếu 2 tay chết trên máy trường thì cả cụm zoom/xoay (tính năng bán hàng chính) không chạy được ở khách hàng thật. |
| C-4 | **Merge/deploy lên web (UD-N-1)** | Vòng 6–46 chỉ ở local; web vẫn chạy Batch 1 + Vòng 1–5 | Không có bản web thì không có gì để trường khác dùng thử. Mọi vòng tay dồn ở local càng lâu thì buổi đo sau merge càng phải đo dồn nhiều thứ cùng lúc. Quyết định merge/deploy là của user, hội đồng không quyết. |
| C-5 | **N-2-approval (nhà trường duyệt văn bản + mẫu đơn phụ huynh)** | Vòng N-2 đã làm xong phần code (đồng ý theo phiên + checkbox phụ huynh); văn bản duyệt + mẫu đơn chưa có | Tiết đầu dùng tay trong lớp vẫn chờ duyệt này. Bán cho trường khác mà chưa có mẫu đồng ý phụ huynh + quy trình duyệt thì trường không dám bật camera cho học sinh. |
| C-6 | **INT-11 (giáo viên duyệt mapping chương trình)** | Chờ giáo viên duyệt; Q1/Q2/Q4 của V42 đang giữ mặc định chờ INT-11 | Không có INT-11 thì không khẳng định được app khớp GDPT 2018 / giáo án KHTN 8 Bài 22 — trường mua vì khớp chương trình, không phải vì tay đẹp. |
| C-7 | **Lab xác nhận bảng giả định** | 33 mục, 0 đã xác nhận | Số liệu vật lý (vd. R bóng 12 Ω, công suất đèn cồn) chưa xác nhận thì dạy sai số liệu — trường phát hiện là mất uy tín ngay tiết đầu. |
| C-8 | **Rubric C-20 (S-17)** | Vẫn mở, chờ user xác nhận biến thể (a); chấm sai 28,33 điểm/bài | Chấm sai điểm thật thì giáo viên trường khác không dám dùng để chấm học sinh của họ. Đây là rủi ro sư phạm lớn nhất về điểm số. |

### 6.2 Cái chỉ "đẹp trên giấy" (có cũng tốt, nhưng không chặn bán)

| # | Mục | Vì sao chỉ đẹp trên giấy lúc này |
|---|---|---|
| P-1 | Lộ trình chuẩn quốc tế PDF (7 trụ cột, 5 giai đoạn) | Tài liệu tốt, nhưng chưa có chứng chỉ quốc tế nào cho virtual lab (doc đã ghi rõ) — bán bằng "sẵn sàng đánh giá độc lập" chứ không phải bằng chứng chỉ. |
| P-2 | V43 solver (đúng ở tầng logic) | 0 nơi hiển thị — học sinh chưa thấy, giáo viên chưa dùng được. Giá trị phòng ngừa, không phải giá trị bán hàng. |
| P-3 | Thiết kế xoay khung nhìn 671 dòng | Thiết kế tốt, nhưng 0 code — chưa bán được cho tới khi V49 triển khai + M5 đo xong. |
| P-4 | Zoom 2 tay GĐ3 (thiết kế có, tay thật không chạy) | Thiết kế có từ GĐ3 mà tay thật 2 lần test đều không chạy — đưa vào tài liệu bán hàng lúc này là nói quá. |
| P-5 | "Đạt chuẩn Iron Man" | Tầm nhìn dài hạn, không phải tiêu chí bán hàng. Bán bằng "học sinh cầm được vật, di chuyển được, đọc được số đo" — 3 việc này còn đang fail/chưa đo. |

### 6.3 Thứ tự gỡ chặn thương mại (góc triển khai)

C-2 (kệ/M3) → C-3 (máy trường/M6) → C-1 (đo lớp thật đủ M1–M6) → C-4
(merge/deploy — user quyết) → C-5 (N-2) + C-6 (INT-11) song song (cả hai
đều "chờ người" ngoài hội đồng) → C-8 (rubric — chờ user) → C-7 (lab).
Lưu ý: C-4 merge càng để lâu thì C-1 càng khó đo (đo dồn); nhưng merge là
quyết định của user — hội đồng chỉ ghi rõ chi phí của việc chờ.

---

## 7. Tổng hợp phát hiện

| Mã | Mức | Nội dung ngắn | Vòng đề xuất |
|---|---|---|---|
| UD-15-S-1 | Nên sửa | Đừng dính kệ theo X + cao mà không có test chống cầm nhầm (cảnh báo hướng sửa PT §1.5) | V47 (kèm test khóa chống cầm nhầm) |
| UD-15-S-2 | Nên sửa | Nới cửa pose thì giữ loại trừ nắm đấm + đo lại M2 (cam nhạt/đặc) | V47 (kèm M2b/M2c) |
| UD-15-S-3 | Nên sửa | Guide §2.1 nay sai 2 chiều (V46 cho cầm kệ có điều kiện; tay thật vẫn fail vì cửa đóng) — sửa trước tiết đầu dùng tay | S-9/S-10 (sau khi M3 có số) |
| UD-15-S-4 | **Nghiêm trọng** | (1) Tay không lấy được đồ kệ — chặn bước mở bài mọi workflow; phải sửa cả 2 cửa PT #1 + #2 cùng lúc | V47 (vòng tay T2) |
| UD-15-S-5 | **Nghiêm trọng** | (2) Di chuyển chậm 300–500 ms (ước tính) — không tune mò trước khi có đáp án (a) HUD | V47 phần tốc độ, sau khi có (a) |
| UD-15-S-6 | **Nghiêm trọng** (phần Z) | (3) Dấu Z chờ đáp án (b) — KHÔNG lật dấu trước; dải Z nén sửa sau (b) | V47 phần chiều sâu, sau khi có (b) |
| UD-15-S-7 | Nên sửa | (4) Zoom/xoay có thể chết hẳn (cổng 2 tay đóng) chứ không chỉ yếu — V48 phải có hint khi cổng đóng + sửa luật mất mát zoom | V48 |
| UD-15-S-8 | Nên sửa | Chế độ con trỏ-tay→DOM cần cho tiết tay trọn vẹn, nhưng sau V49 (thiết kế song song) | Thiết kế song song V47–V49, triển khai sau V49 |
| UD-15-S-9 | Nên sửa | Phân biệt twist-xoay-VẬT vs đẩy/kéo-xoay-KHUNG NHÌN: chip hướng + dòng panel đều bắt buộc trong V49 | V49 |
| UD-15-G-1 | Ghi chú | Bài học phương pháp: script tay phải có check "đầu-cuối từ landmark tay thật" (đề xuất thành quy tắc vòng) | Ghi vào quy tắc vòng (Điều hành) |
| UD-15-G-2 | Ghi chú | Chunk 1.004.600 B — còn ~25.400 B tới ngưỡng báo động 1.030.000 B; cụm tay thêm code (V47/V48/V49) phải đo chunk ngay sau build đầu (KT-14-S-3) | Mọi vòng tay |
| UD-15-G-3 | Ghi chú | "Chưa đạt Iron Man" vẫn là mục tiêu dài hạn, không phải tiêu chí pass/fail của V47/V48/V49 | Không mở vòng riêng |

**Tổng: 3 nghiêm trọng, 6 nên sửa, 3 ghi chú.**

**Thứ tự ưu tiên triển khai từ góc lớp học (đề xuất — xem §8):**
V42 (đang làm, xong rồi chuyển toàn lực sang cụm tay) → V47 (vòng tay T2:
kệ + cửa pose + chiều sâu + tốc độ, đo-trước-sửa-sau, nghiệm thu bằng M3)
→ V48 (sửa zoom 2 tay: cổng trước, gain sau + hint cổng đóng) → V49
(triển khai xoay khung nhìn theo thiết kế có sẵn) → thiết kế + triển khai
chế độ con trỏ-tay→DOM → WF-11 → WF-01 b.1 → KT-04+KT-05 → rubric C-20
→ nhóm guard → S-9/S-10 (guide §2.1 + dòng A3 phải có trước tiết đầu dùng
tay) → N-5b → cử chỉ kệ #19 → mô hình nhiệt #20.

**Cái gì dùng thật được trong lớp ngay sau V46, cái gì vẫn chỉ đẹp trên
giấy:**
- Dùng được ngay: lớp học dạy được bằng dụng cụ có sẵn khi thư viện lỗi
  (V44, có banner + câu trấn an); học sinh hiểu vì sao không xoay VẬT được
  khi cầm vật trong bình (V45, nếu toast đủ 3 phần + đủ lâu — D-46 sẽ đo);
  học sinh thấy tay cam ngay khi chụm (V46 — chưa đo M2, nhưng không bị
  phản hồi lần 2 phủ nhận); tay ra khỏi khung có viền đỏ + toast (V46 —
  chưa đo M1c).
- Vẫn chỉ đẹp trên giấy: lấy đồ kệ bằng tay (V46 khóa ở tầng logic, tay
  thật fail cả 2 lần test); di chuyển nhanh/mượt (trễ ước tính 300–500 ms,
  chưa đo); zoom/xoay 2 tay (có thể chết hẳn vì cổng đóng — chưa có đáp án
  (a)); xoay khung nhìn (0 code); mọi đáp án "làm được bằng tay" trong ma
  trận (46/46 chưa đo).
- Chốt: sau V46, lớp học có thêm "báo lỗi rõ ràng + phản hồi màu rõ ràng",
  nhưng chưa có thêm "làm bài bằng tay được" — phần đó chờ V47 + buổi đo
  M3/M6 trên tay thật.

---

## 8. Đề xuất vòng tiếp theo + thứ tự cụm tay (lấy theo file PT vì báo cáo NCKH chưa có)

**Báo cáo NCKH chưa có lúc viết báo cáo** (§0) nên thứ tự dưới đây lấy
theo **file PT (§5 + §6) + tác động lớp học (§2)**. Nếu báo cáo NCKH sau
này đề xuất thứ tự khác, Điều hành đối chiếu theo lý do từng vị trí dưới
đây — đặc biệt 2 điểm có thể đổi: (i) NCKH có thể xếp tốc độ trước kệ (nếu
đội nghiên cứu góc (2) chứng minh trễ là nguyên nhân chung của cả cầm nắm
lẫn kệ); (ii) NCKH có thể xếp con trỏ-tay→DOM sớm hơn (nếu góc (6) chứng
minh nút bấm chặn nhiều workflow hơn ước tính ở §4). Báo cáo này ghi rõ lý
do để Điều hành phán khi có NCKH.

### 8.1 V47 — vòng tay T2 (ngay sau V42): kệ + cửa pose + chiều sâu + tốc độ

**Phạm vi đề xuất (1 vòng, đo-trước-sửa-sau):**
1. **Đo trước (điều kiện tiên quyết, "chờ người" — không code trước):**
   đáp án (a) 4 số HUD + "2 TAY"; đáp án (b) câu hỏi chiều sâu 30 giây;
   M3 trên máy user (10 lần lấy cốc trên kệ, ghi s/sRef + màu tay + tư thế
   ngón — PT §6.2). **Nếu (a)/(b)/M3 chưa về thì V47 làm phần không phụ
   thuộc trước (cửa kệ hình học + cửa pose), phần tốc độ + dấu Z chờ đáp
   án — không tune mò** (xem §0.4).
2. **Sửa kệ (PT #1 + #2 cùng lúc):** đường tới kệ (dính kệ theo X + cao
   hoặc hạ ngưỡng dính — Kỹ thuật quyết, kèm test chống cầm nhầm
   UD-15-S-1) + nới cửa pose 'pinch' (giữ loại trừ nắm đấm + đo lại M2,
   UD-15-S-2).
3. **Sửa chiều sâu (PT #5 + #6, sau khi có (b)):** lật dấu Z chỉ khi (b)
   trả lời "đi sâu vào trong"; sau đó tăng nhạy vùng xa / hiệu chuẩn 2
   điểm cho dải Z nén.
4. **Sửa tốc độ (PT #4, sau khi có (a)):** theo thứ tự PT §2.3 — giảm tải
   inference trước nếu trung vị > 50 ms; rồi beta One Euro (sau M6), nới
   kẹp tốc độ 1,0 → 1,5–2,0 m/s, rút commit 100 ms → 50 ms (sau khi đo
   thấy ổn).
5. **Test khóa:** script V47 mới — bắt buộc có check "đầu-cuối từ landmark
   tay thật" (fixture tay vươn xa + ngón cuộn + tay nhỏ — UD-15-G-1); khóa
   chống cầm nhầm kệ; khóa nắm đấm không phát grab; khóa M3 bằng tay thật
   sau vòng (không chỉ script).
6. **Nghiệm thu:** M3 pass cả 4 tiêu chí §3.2 + M2/M2b/M2c pass + M6
   `latencyMs` < 150 ms trên máy user (máy trường đo sau, §3.6).
7. **Không chạm:** zoom tracker, twist xoay vật, xoay khung nhìn, guard/
   solver/rubric, tài liệu giáo viên (trừ ghi chú trong doc V47).

### 8.2 Sau V47: V48 → V49 → con trỏ-tay→DOM → hàng đợi cũ

- **V48 — sửa zoom 2 tay:** đo cổng trước bằng (a); sửa cổng/trạng thái
  trước khi bàn gain; sửa luật mất mát zoom (tích lũy phần thừa — PT
  §4.5 mục 2); thêm hint khi cổng đóng (UD-15-S-7) + hint
  spread-while-holding (CM-14-S-5, đã chốt ở Phiên 14). Nghiệm thu bằng
  M4 (§3.5).
- **V49 — triển khai xoay khung nhìn:** theo thiết kế có sẵn (không thiết
  kế lại); chip hướng + dòng panel đều bắt buộc (UD-15-S-9); nghiệm thu
  bằng M5 (§3.5) + M5g (dấu xoay vật).
- **Thiết kế + triển khai chế độ con trỏ-tay→DOM:** thiết kế viết song
  song với V47/V48/V49; triển khai sau V49 (§4.1); nghiệm thu: ≥ 8/10 học
  sinh bấm được nút "Đóng khóa K" trong 30 giây mà không hỏi giáo viên.
- **Sau cụm tay, giữ thứ tự Phiên 14:** WF-11 (3 vòng) → WF-01 b.1 →
  KT-04+KT-05 → rubric C-20 (chờ user xác nhận biến thể (a)) → nhóm guard
  → S-9/S-10 (guide §2.1 + dòng A3 phải có trước tiết đầu dùng tay) →
  N-5b → cử chỉ kệ #19 → mô hình nhiệt #20 — với 1 điều chỉnh: vòng nhỏ
  chạm banner (UD-14-S-1/S-2: tên tiếng Việt + nút "Tải lại") gộp vào vòng
  gần nhất chạm banner/registry sau V49, trước tiết đầu dùng tay sau merge.

### 8.3 Điều kiện dừng/hoãn V47

- Nếu (a) + (b) + M3 đều chưa về sau 1 tuần: V47 vẫn làm được phần cửa kệ
  hình học + cửa pose (không phụ thuộc đáp án), nhưng **không tuyên bố
  "tay xong"** — phần tốc độ + dấu Z để lại bước sau trong cùng vòng hoặc
  vòng tiếp theo, ghi rõ trong doc V47.
- Nếu M3 sau V47 vẫn fail (< 80%): dừng, báo parent, không nới thêm ngưỡng
  để "cho chạy được" (nới mù = cầm nhầm + dạy sai) — cần đo lại xem cửa
  nào còn đóng (ghi s/sRef + pose từng lần trượt) rồi mới sửa tiếp.
- Nếu chunk vượt ngưỡng báo động 1.030.000 B: dừng, báo parent (KT-14-S-3).

---

## 9. Ý kiến về từng mục chương trình nghị sự trong phạm vi vai của Ứng dụng

1. **V45 đã chốt — không ý kiến thêm.** Toast A3 đã có câu đủ 3 phần + TTL
   4 giây (doc V45 §1); D-46 đo sau V45 cùng buổi D-27/D-23–D-28. Lưu ý
   nhỏ cho buổi đo: toast chỉ hiện khi học sinh **chụm 2 tay rồi vặn**
   (doc V45 §1, giới hạn đã biết) — giao thức D-46 phải nói "chụm 2 tay
   rồi vặn", nếu không học sinh chỉ chụm giữ yên sẽ không thấy toast và
   D-46 đo sai.
2. **V46 đã chốt kiểm chứng — đánh giá ở §1.** Cho lớp học được phản hồi
   màu + phản hồi mép khung; chưa cho được lấy đồ kệ trên tay thật (PT #1/
   #2). Không mở lại V46 — sửa ở V47 (§8.1).
3. **V42 đang triển khai — không đụng phạm vi.** Q1–Q5 của V42 đã quyết ở
   Phiên 14 §3 (giữ mặc định thiết kế), không quyết lại. Ghi nhận 1 điểm
   lớp học: V42 sửa chấm điểm WF-05 b.2 — học sinh tới được bước 2 bằng
   tay thì đang bị (1)+(2) chặn; bằng chuột thì V42 vẫn có giá trị. Vì
   vậy V42 xong rồi chuyển toàn lực sang cụm tay là đúng thứ tự (lệnh user
   ~17:18).
4. **Lệnh ưu tiên mới của user (~17:18) — Ứng dụng đồng ý hoàn toàn.**
   Cụm tay lên đầu hàng đợi; WF-11, rubric C-20, nhóm guard, S-9/S-10,
   N-5b, kệ #19, mô hình nhiệt, photogate lùi sau cụm tay. Lý do lớp học:
   tay là đường vào mọi bài; rubric/guard đúng tới đâu cũng không tới được
   học sinh nếu các em không cầm được vật. Một ngoại lệ duy nhất về lịch
   (không phải về thứ tự code): dòng A3 + §2.1 trong guide phải có trước
   tiết đầu dùng tay (UD-14-S-3, UD-15-S-3) — dù S-9/S-10 xếp sau, hạn này
   không được trôi.
5. **Q1–Q5 thiết kế xoay khung nhìn — xem §5.** Giữ +1 (Q1), giữ ±120°
   (Q2), giữ 60°/s + hiệu chỉnh bằng M5d (Q3), không xoay khi đang cầm
   (Q4), không cử chỉ reset trong V49 (Q5).
6. **Nhóm đo M1–M6 — xem §3.** Bổ sung giao thức ghi chép + tiêu chí pass
   cụ thể, đặc biệt M3 (4 tiêu chí) + M2b/M2c (đo lại sau khi cửa pose đổi)
   + M5g (dấu xoay vật). Đợt đầu sau merge giữ nguyên.
7. **Chế độ con trỏ-tay→DOM — xem §4.** Cần cho tiết tay trọn vẹn; xếp sau
   V49, thiết kế song song.
8. **Checklist thương mại — xem §6.** 8 mục chặn thật sự (C-1..C-8), 5 mục
   đẹp trên giấy (P-1..P-5). Chưa đủ điều kiện thương mại — còn xa nhất là
   C-2 (kệ/M3) + C-3 (máy trường) + C-1 (đo lớp thật).
9. **Điều kiện dừng "HOÀN THIỆN (local)" (§3 điều lệ): CHƯA đạt.** Còn 3
   phát hiện nghiêm trọng mới trong phiên này (UD-15-S-4/S-5/S-6) + 2
   nghiêm trọng kế thừa (S-17; UD-N-1 chưa lên web) + backlog V42 → V47 →
   V48 → V49 → … vẫn mở + bảng "chưa đo" 46/46.

---

## Phụ lục NCKH — đọc sau khi báo cáo chính hoàn tất (2026-11-28)

**Phạm vi của phụ lục này:** chỉ bổ sung sau khi báo cáo chính (§0–§9) đã
hoàn tất. Phụ lục này KHÔNG sửa bất kỳ dòng nào của báo cáo chính, KHÔNG
quyết thay Điều hành, KHÔNG gán số vòng mới (chỉ đề xuất và ghi rõ chỗ cần
Điều hành gán số), KHÔNG bịa kết quả đo trên máy thật/tay thật — chưa đo
thì ghi "chưa đo". Mọi số dòng code trích dẫn dưới đây đều đã grep/sed lại
trên bản sao `~/workspace/openlab-3d-v250-run` ngày 2026-11-28 (bản V46
local), không trích từ trí nhớ; chỗ nào chỉ lấy theo file NCKH thì ghi rõ
"tên file + mục" thay vì ghi số dòng code.

### NCKH-0. Xác nhận đã đọc toàn bộ 9 file NCKH + file phân tích nguyên nhân gốc

Báo cáo chính được viết khi báo cáo NCKH chưa có (§0, "Báo cáo NCKH tổng
hợp … CHƯA CÓ lúc viết báo cáo"). Sau đó đội nghiên cứu 8 người đã giao
xong. Ứng dụng đã đọc **toàn văn** cả 10 file dưới đây (tổng 4.350 dòng
NCKH + 418 dòng PT) trước khi viết phụ lục này:

| # | File (trong `docs/implementation/`) | Dòng | Góc |
|---|---|---|---|
| 0 | `PT_NGUYEN_NHAN_TAY_THAT_V46.md` (đã đọc từ trước, đọc lại toàn văn) | 418 | Phân tích nguyên nhân gốc sau test tay thật lần 2 |
| 1 | `BAO_CAO_NCKH_DIEU_KHIEN_VAT_THE_KHONG_GIAN.md` | 140 | Báo cáo tổng hợp + thứ tự vòng sửa đề xuất |
| 2 | `NCKH_TAY_CAM_NAM.md` | 529 | Cầm nắm: chụm → cầm → giữ → buông |
| 3 | `NCKH_TAY_TOC_DO.md` | 332 | Tốc độ & độ trễ di chuyển |
| 4 | `NCKH_TAY_CHIEU_SAU.md` | 786 | Chiều sâu: map độ to tay → Z |
| 5 | `NCKH_TAY_ZOOM.md` | 564 | Zoom 2 tay |
| 6 | `NCKH_TAY_XOAY_KHONG_GIAN.md` | 857 | Xoay không gian: xoay VẬT vs xoay KHUNG NHÌN |
| 7 | `NCKH_TAY_DIEU_HUONG_KHONG_GIAN.md` | 309 | Điều hướng không gian mô phỏng |
| 8 | `NCKH_TAY_VAT_LY_THOAT_TAC.md` | 226 | Vật lý thao tác vật thể |
| 9 | `NCKH_TAY_DO_THUC.md` | 607 | Đo thực & kiểm chứng tay thật |

Đối chiếu số dòng bằng `wc -l`: 140 + 529 + 332 + 786 + 564 + 857 + 309 +
226 + 607 = 4.350 dòng, khớp con số đội nghiên cứu công bố. Báo cáo chính
§0 đã đồng ý toàn bộ 8 nguyên nhân gốc của file PT; phụ lục này chỉ phán
thêm phần **mới** mà đội NCKH đào sâu sau file PT, dưới góc Ứng dụng (dùng
thật trong lớp học).

### NCKH-1. Đồng ý / không đồng ý từng phát hiện gốc hàng đầu — góc Ứng dụng

Bảng tóm tắt trước, chi tiết sau. "Độ chắc chắn" lấy theo báo cáo NCKH
tổng hợp §1; Ứng dụng chỉ phán thêm "đồng ý hay không ở góc lớp học" và
"đổi gì trong đề xuất của báo cáo chính".

| # | Phát hiện gốc (NCKH tổng hợp §1) | Độ chắc chắn (NCKH) | Ứng dụng |
|---|---|---|---|
| 1 | Cửa pose `'pinch'` loại chụm thật (`src/hand-tracking/handMath.ts:463`, `:710`) | Cao | **ĐỒNG Ý** |
| 2 | Tới kệ cần s/sRef ≤ 0,497 — ngoài tầm với thực tế | Cao | **ĐỒNG Ý** |
| 3 | Cổng 2 tay có thể chưa từng mở (vùng chết 40–50 ms) | Cao (cổng đóng) | **ĐỒNG Ý** |
| 4 | Trễ cộng dồn ~300–500 ms, `latencyMs` HUD không đo trễ thật | Cao | **ĐỒNG Ý**, và **ĐIỀU CHỈNH tiêu chí pass M6** của báo cáo chính (§NCKH-3.6) |
| 5 | Zoom mất mát lớn nhất là 200 ms chờ xác nhận, không phải kẹp ±3%/khung | Cao | **ĐỒNG Ý** |
| 6 | Xoay VẬT vứt cử chỉ vặn nhanh (kẹp ±3°/khung), dấu `HAND_ROTATE_SIGN = −1` chưa xác minh | Cao (kẹp) / Trung bình (dấu) | **ĐỒNG Ý phần kẹp; phần dấu: CHƯA QUYẾT, chờ M5g** |
| 7 | Tầng trực quan không dùng `grabAnchor`, vật nhảy tâm tới 20 cm lúc cầm/buông | Cao | **ĐỒNG Ý** — phát hiện mới quan trọng nhất ở góc lớp học |
| 8 | Chuỗi cầm nắm còn 4 cửa phụ G9/G6/G11/G10 (+ vùng kệ không biên X + phản hồi ra-khỏi-khung chết khi đang cầm) | Cao (trừ G10 Trung bình–cao) | **ĐỒNG Ý toàn bộ** |

#### NCKH-1.1 — Cửa pose `'pinch'` loại chụm thật: ĐỒNG Ý

Grep lại: `src/hand-tracking/handMath.ts:463`
(`pinchRatio < PINCH_ON_RATIO && middleExt && ringExt && pinkyExt`) và
`:708–710` (máy ý định chỉ vào `'grab-intent'` khi `pose === 'pinch'` và
tỉ lệ < 0,30). Báo cáo chính §0.2 đã đồng ý với PT #2; NCKH #1 đào sâu
thêm 2 điểm mà Ứng dụng đồng ý cả hai:

- **Phản hồi cũng bị khóa theo, không chỉ logic:** panel tính `pinching`
  theo pose `'pinch'` nên tay nhón thật (3 ngón cuộn) thì tay ảo vẫn xanh
  dù tỉ lệ chụm đã < 0,30 — học sinh không nhận được tín hiệu nào cho biết
  "app đã thấy mình chụm" (NCKH #1 §2.1). Ở góc lớp học, đây là phần tệ
  hơn cả việc không cầm được: học sinh không biết mình sai ở đâu nên đổi
  tư thế lung tung, càng đổi càng trượt (đã nói ở báo cáo chính §0.2 mục
  2 cho trễ — nay đúng cả cho cửa pose).
- **Phương án nới P1 (chỉ cần tỉ lệ < 0,30 VÀ ≥ 1 trong 3 ngón kia xòe VÀ
  không phải nắm đấm), triển khai bằng 1 hàm thuần `isGrabPinch()` dùng
  chung cho máy ý định + panel, KHÔNG sửa `classifyFingerPose` dùng
  chung** (NCKH #1 §2.3): Ứng dụng đồng ý, vì (i) giữ được loại trừ nắm
  đấm — học sinh nhỏ tuổi khi bực thường nắm chặt tay, nếu nắm đấm mà
  cầm được vật thì các em học sai cách cầm (đã nói ở UD-15-S-2); (ii)
  không nới luôn cửa vào xoay vật 2 tay (cùng dùng `'pinch'`); (iii) màu
  cam nhạt/đặc đi cùng 1 vị từ với logic cầm, nên M2 đo lại sau khi nới
  cửa vẫn có nghĩa (UD-15-S-2, M2b). Phương án P2 (chỉ tỉ lệ, bỏ kiểm
  pose) Ứng dụng **không đồng ý làm trước** — veto nắm đấm hiện tại có
  lỗ hổng ngón cái chìa (NCKH #1 §2.2), chưa sửa veto thì P2 mở cửa cho
  grab giả; P2 chỉ làm sau khi veto được siết + đo grab giả (test T-7
  của NCKH #1).

#### NCKH-1.2 — Tới kệ cần s/sRef ≤ 0,497: ĐỒNG Ý

Grep lại: `src/hand-tracking/handMath.ts:344–351`
(`Z = ln(s/sRef) × 0,63`, kẹp ±0,4875), `:367` (`SHELF_SNAP_Z_M = −0,44`),
`:430–433` (dính kệ khi `zDepth ≤ −0,44` và cao trong [0,05, 0,25] m).
Báo cáo chính §0.2 mục 1 đã đồng ý và nhấn mạnh tay học sinh lớp 6–8 còn
bất lợi hơn tay user; NCKH #3 (§2) tính thêm: dải Z thực tế của tư thế
ngồi chỉ 0,352 m / 0,975 m sâu bàn (36%), và **tăng hệ số log toàn cục
không cứu được kệ** (muốn kệ vào tới 70 cm thì cần K ≈ 2,5, lúc đó nhiễu
cỡ tay ±5% thành nhiễu Z ±0,125 m). Ứng dụng đồng ý cả hai kết luận này,
vì chúng khóa chặt một hướng sửa sai: nới gain Z để "cho tới kệ" sẽ làm
tay run ±5% cỡ tay thành vật nhảy ~9–12 cm — trong lớp, học sinh đặt cốc
lên lưới cần tay đứng yên, không cần tay nhạy thêm (cùng nguyên tắc đã
nói ở báo cáo chính §3.6 cho tune β).

Hướng sửa Ứng dụng đồng ý (NCKH #3 §4.3): **dính kệ theo X (gần vật kệ
thật, |x − x_vật_kệ| ≤ 0,20 m) + cao (dải nới [0,03, 0,32] m) thay vì chỉ
theo Z sâu**, kèm **đánh giá 2 ứng viên** (vật kệ chỉ thắng khi gần hơn
hẳn ≥ 0,05 m so với vật bàn tính bằng điểm thô). Đánh giá 2 ứng viên này
trả lời trực tiếp cảnh báo UD-15-S-1 của báo cáo chính (dính kệ theo X +
cao mà không có test chống cầm nhầm): Ứng dụng **giữ UD-15-S-1** (test
khóa chống cầm nhầm + đo tỉ lệ cầm nhầm ≤ 1/50 trong M3) và coi đánh giá
2 ứng viên là phần bắt buộc của hướng sửa, không phải tùy chọn. Dải cao
nới [0,03, 0,32] m là **đề xuất khởi đầu** — biên trên cuối cùng phải lấy
theo `lm9.y` đo thật lúc với kệ trong M3 (NCKH #3 §7.3), không chốt cứng
0,32 m trước khi có số.

#### NCKH-1.3 — Cổng 2 tay có thể chưa từng mở (vùng chết 40–50 ms): ĐỒNG Ý

Grep lại: `src/hand-tracking/handMath.ts:1009`
(`HAND_TWO_HANDS_GATE_MEDIAN_MS = 40`); grep `rotateViewport` và
`elementFromPoint` trong toàn `src/` đều = 0 trúng (khớp PT §4.4 và NCKH
#6 §4.1). Báo cáo chính §0.2 mục 3 + UD-15-S-7 đã đồng ý hướng này; NCKH
#4 (§1) bổ sung 2 chi tiết mà Ứng dụng đồng ý và thấy làm nặng thêm ở
góc lớp học:

- **Vùng chết 40–50 ms:** máy chạy 1 tay hoàn hảo ở 30 fps nhưng bị cấm
  2 tay vĩnh viễn. Trong lớp, đây là trường hợp "máy trường vừa đủ dùng
  cho 1 tay, chết hẳn 2 tay" — đúng cấu hình đa số trường mua.
- **Trung vị đo lúc 1 tay, chi phí trả lúc 2 tay:** sau khi mở cổng,
  inference 2 tay nặng hơn nên trung vị có thể leo lên > 50 ms → rơi vào
  nấc bỏ khung → zoom còn một nửa tốc độ, hoặc > 100 ms → hạ cấp CPU →
  cổng reset → zoom chết **giữa chừng một cử chỉ**. Hệ quả cho đo: D0
  phải ghi trung vị **cả sau khi cổng đã mở** (nếu mở được), không chỉ
  trung vị lúc 1 tay; và M4 phải ghi trạng thái "2 TAY" trước mỗi đợt 10
  lần (NCKH #4 §5), vì cổng có thể đổi giữa chừng.

Về phương án nới cổng, Ứng dụng đồng ý thứ tự của NCKH #4 §1.4: **P6
(toast + số đo khi cổng đóng) làm trước cùng mọi phương án; P2 (hạ ngưỡng
xuống < 60 ms) chỉ sau khi có số trung vị thật** — nếu trung vị máy user
là 41–59 ms thì P2 sửa đúng bệnh, nếu ≥ 80 ms thì P2 vô ích và phải sang
P5 (chế độ thử 320×240 GPU) hoặc chấp nhận 1 tay + báo rõ. Không nới
cổng mù khi chưa có số đo — đúng thứ tự Phiên 14 §4 mục 1 mà báo cáo
chính §0.4 đã ghi.

#### NCKH-1.4 — Trễ cộng dồn ~300–500 ms, `latencyMs` không đo trễ thật: ĐỒNG Ý

Grep lại: `src/hand-tracking/handMath.ts:301–302` (kẹp tốc độ 1,0 m/s),
`src/components/hand-tracking/HandCameraPanel.tsx:164–166` (One Euro X
1,0 Hz / Z 0,5 Hz / H 1,0 Hz, beta = 0), `src/hand-tracking/handSession.ts:671`
(commit vị trí vật thưa 100 ms), `src/three-runtime/LabViewport3D.tsx:6362`
(ghi `latencyMs`). NCKH #2 (§7.1) chỉ ra `latencyMs` chỉ đo từ lúc panel
dispatch sự kiện cursor tới lúc viewport ghi xong Object3D (thường
< 16 ms) — bỏ qua đúng 4 tầng nặng nhất (camera, inference, One Euro,
kẹp tốc độ). Ứng dụng đồng ý hoàn toàn, và rút ra **1 điều chỉnh bắt buộc
đối với chính báo cáo chính**:

- **UD-15-N-1 (điều chỉnh báo cáo chính §3.6 + §8.1 mục 6): tiêu chí
  pass M6 "latencyMs < 150 ms" là SAI phép đo, phải bỏ.** `latencyMs`
  nhỏ không chứng minh tay không chậm, và dùng nó làm tiêu chí pass sẽ
  tuyên bố "đủ nhanh" trong khi học sinh vẫn thấy chậm 300–500 ms. Tiêu
  chí pass M6 thay bằng bộ ba của NCKH #8 §2 M6 (xem §NCKH-3.6): M6-b
  (đếm khung hình trên clip) trung vị ≤ 5 khung (~165 ms) + M6-c − M6-b
  ≤ 3 khung (~100 ms) + cảm nhận "tay theo kịp em" ≥ 8/10. `latencyMs`
  chỉ ghi kèm trong phiếu đo với chú thích đúng nghĩa ("chỉ đo
  dispatch→render"), không dùng làm ngưỡng đạt. Sửa nhãn HUD là việc của
  vòng đo/tune, không phải việc của vòng tốc độ (NCKH #2 §7.1).
- Ứng dụng cũng đồng ý 2 hệ quả khác của NCKH #2: (i) **vật "lết" sau
  tay là do One Euro + damp λ = 14, không phải commit 100 ms** — rút
  commit 100 ms → 50 ms một mình sẽ không hết cảm giác lết; thứ tự sửa
  đúng là β → kẹp 1,5 m/s → damp λ = 20 → commit 50 ms, mỗi bước đo lại
  bằng M6 (§6.2 của NCKH #2); báo cáo chính §8.1 mục 4 đã xếp đúng thứ
  tự này, giữ nguyên; (ii) **cổng Web Worker bị khóa chết bởi lỗi đo**
  (`latencyMs` gần như không bao giờ > 250 ms nên điều kiện mở Worker
  không bao giờ đúng) — không xây Worker trước khi sửa cách đo và cổng
  mở trên máy trường thật; báo cáo chính không đề xuất Worker, giữ
  nguyên (không mở vòng Worker).

Mọi con số ms trong phát hiện này (300–500 ms, τ 0,16–0,32 s, 250–450 ms
máy GPU / 400–700 ms máy hạ cấp) đều là **ngân sách tính từ hằng số
code, chưa phải số đo thật** — xem §NCKH-4.2.

#### NCKH-1.5 — Zoom mất mát lớn nhất là 200 ms chờ xác nhận: ĐỒNG Ý

Grep lại: `src/hand-tracking/handMath.ts:1066` (span đổi > 10%),
`:1068` (`HAND_ZOOM_CONFIRM_MS = 200`), `:1070–1071` (kẹp factor
0,97–1,03). NCKH #4 (§2.2) tính đúng: mở tay nhanh +20% trong 0,2 s thì
giữ được đúng 1,00× (mất toàn bộ) vì `lastSpan` đã cập nhật theo span
thật trong lúc chờ; kẹp ±3% chỉ mất thêm 0,5–17,3%. Ứng dụng đồng ý, vì
ở góc lớp học đây đúng là cử chỉ tự nhiên của trẻ em: các em xòe 2 tay
rồi mở rộng ra **trong 1 nhịp dứt khoát**, không mở từ từ trong 1 giây
như script giả định. Luật hiện tại dạy các em di chuyển chậm một cách
không tự nhiên — và khi mở nhanh mà không có gì xảy ra, các em kết luận
"tay em hỏng" (cùng họ chết im lặng như phát hiện 1.3).

Ứng dụng đồng ý phương án sửa của NCKH #4 (§2.4): **carryover X (tích
lũy phần thừa, trần nợ 15–20%, hủy khi đổi hướng / 1 tay rời / đang cầm)
là sửa #1 của V48; tăng kẹp lên ±6% (phương án Y) KHÔNG sửa được bệnh
chính** (ví dụ A vẫn 1,00×) nên không làm Y một mình. Đồng ý thêm 2 sửa
nhỏ cùng V48: **sửa bất đối xứng thu nhỏ** (đặt `intentDir` theo hướng
đầu tiên — thu nhỏ lần đầu hiện bị phạt 1 nhịp đếm lại) và **nới cửa pose
`'open'` thành 4/5 ngón duỗi + grace 2 khung** (NCKH #4 §3.3, Q2 + Q4) —
vì tay xòe thật hay cuộn ngón út/áp út khi mở rộng, cùng họ lỗi với cửa
pose `'pinch'` ở 1.1. Báo cáo chính UD-15-S-7 + §8.2 đã đề xuất carryover
và hint cổng đóng; phụ lục này giữ nguyên và bổ sung 2 sửa nhỏ trên vào
phạm vi V48.

#### NCKH-1.6 — Xoay VẬT vứt cử chỉ vặn nhanh + dấu chưa xác minh: ĐỒNG Ý phần kẹp, CHƯA QUYẾT phần dấu

Grep lại: `src/hand-tracking/handMath.ts:1507` (vùng chết 1°/khung),
`:1509` (kẹp ±3°/khung), `:1511` (xác nhận 100 ms), `:1517`
(`HAND_ROTATE_SIGN = -1`). NCKH #5 (§1.2) tính đúng: vặn 10°/khung × 6
khung (định quay 60°) chỉ giao 18° (mất 70%); vặn chậm 0,5°/khung
(= 15°/s) mất 100% vì `prevPsi` cập nhật trước vùng chết nên không tích
lũy. Ứng dụng đồng ý phần kẹp, và nhấn mạnh ở góc lớp học: **vặn chậm
mất 100% là tệ hơn vặn nhanh mất 70%** — học sinh xoay vật để đọc góc
chính xác (WF-05/WF-07) thì vặn chậm, tinh chỉnh từng chút; hệ thống trả
về 0 khiến các em tưởng cử chỉ không có tác dụng và vặn mạnh tay hơn,
càng vặn mạnh càng mất nhiều. Đây là lỗi dạy sai, không chỉ lỗi cảm
giác.

Về **dấu `HAND_ROTATE_SIGN = −1` (mức Trung bình)**: Ứng dụng **không
đồng ý lật dấu trước khi đo**, và đồng ý với NCKH #5 (§1.3) rằng có **1
mâu thuẫn quy ước phải tháo trước khi đo**: chuỗi dấu trong code (vặn
chiều kim đồng hồ trên màn hình → `Δψ > 0` → `Δyaw > 0` → vật quay ngược
chiều kim đồng hồ nhìn từ trên xuống theo quy ước `yaw > 0 = ngược chiều
kim đồng hồ` của `rotateCameraOffset`) mâu thuẫn với thiết kế GĐ5 §2.2
("vặn chiều kim đồng hồ nhìn từ trên xuống → vật xoay cùng chiều kim
đồng hồ (yaw tăng)"). Vì vậy M5g phải chốt **1 khung tham chiếu duy
nhất** trước khi đo — đề xuất của NCKH #5 (Q8): "chiều kim đồng hồ nhìn
từ trên xuống, mép trước vật đi sang phải" — và ghi kết quả kèm khung
tham chiếu, không ghi "đúng/ngược" trơn. Nếu đo thấy ngược theo đúng
khung đã chốt thì chỉ đổi 1 hằng số, không đổi cử chỉ. **Dấu twist và
dấu viewport-rotate là 2 hằng số độc lập — đo riêng, đổi riêng.**

NCKH #5 (§1.1) bổ sung 1 nguyên nhân "xoay yếu" mà báo cáo chính chưa
có: **không có đích xoay** — 2 điểm chụm phải trong 0,20 m quanh tâm vật
đang cầm (vật dài cầm ở 1 đầu + tay thứ hai chụm ở đầu kia thì trả `null`,
**im lặng, không có toast nào** — khác trường hợp A3 đã có toast V45),
và **vật trên kệ không bao giờ là đích xoay** ở cả 2 nhánh (dù V46 đã cho
cầm vật kệ). Ứng dụng đồng ý đây là 1 lý do "xoay yếu" thật: học sinh
vặn mà vật không xoay, không có dòng nào giải thích — cùng họ chết im
lặng như 1.3/1.5. Vòng sửa twist phải quyết: cho xoay vật kệ khi đang
cầm trên không, hay giữ lệnh cấm và dạy rõ — và thêm phản hồi khi không
có đích (cùng họ toast A3 của V45).

#### NCKH-1.7 — Tầng trực quan không dùng `grabAnchor`, vật nhảy tâm tới 20 cm: ĐỒNG Ý

Grep lại: `src/hand-tracking/handSession.ts:709–711`
(`applyGrabDelta(grabAnchor.handPoint, grabAnchor.objectPos, …)` — tầng
logic giữ offset lúc chụm) đối chiếu `src/three-runtime/LabViewport3D.tsx:6383–6395`
(tầng trực quan damp tâm vật thẳng về `heldPoint` thô, λ = 14). Đây là
**phát hiện mới quan trọng nhất ở góc lớp học** trong cả 9 file NCKH,
vì nó giải thích đúng thứ học sinh **nhìn thấy**: chụm lệch tâm vật 15 cm
(trong bán kính cầm 20 cm) thì mắt thấy vật nhảy tâm về tay ngay lúc
cầm (tới 15–20 cm), còn logic thì không; lúc buông, vật nhảy trở lại
một bước bằng đúng offset lúc chụm. Script V46 chỉ khóa tầng logic nên
mù hoàn toàn chỗ này — cùng bài học phương pháp như báo cáo chính §1.2
(script kiểm logic sau khi đã có điểm tay đúng).

Ứng dụng đồng ý hướng sửa của NCKH #7 (§7 P1): **tầng trực quan damp vật
đang cầm về `applyGrabDelta(grabAnchor)` thay vì `heldPoint` thô**
(truyền anchor qua event `hand-grab-state`), test khóa T1 (chụm lệch tâm
15 cm thì trực quan và logic chênh < 1 cm suốt lần cầm, buông không nhảy
> 1 cm). Ứng dụng **không đồng ý** hướng sửa ngược (bỏ `grabAnchor` ở
logic để 2 tầng "khớp nhau") — bỏ offset làm vật nhảy tâm ở cả hai tầng,
tệ hơn (NCKH #7 §7 đã ghi rõ). Sửa này xếp vào **vòng trực quan + vật
lý mới sau V49** (xem §NCKH-2), không gộp vào V47 kệ — vì test khóa của
nó cần cầm nắm đã ổn định, và vì nó chạm event/viewport chứ không chạm
cửa pose/vùng kệ.

Cùng file #7, Ứng dụng đồng ý thêm 2 phát hiện vật lý có tác động lớp
học trực tiếp (xếp cùng vòng trực quan + vật lý, theo thứ tự của NCKH #7
§7): **(a) không có luật va chạm nào lúc cầm/lúc rơi** — vật cầm đi
xuyên qua vật khác, thành bình, mặt kệ; mô phỏng đang dạy rằng vật rắn
đi xuyên nhau được, ngược bài học về thể tích/vật rắn. Sửa theo thứ tự
rẻ trước: cảnh báo (bóng đáp đỏ + hint khi chồng vật, dùng lại hàm R10
đã có) rồi mới chặn xuyên kệ/thành bình, va chạm đầy đủ để sau. **(b)
dt rơi kẹp 0,05 s làm vật rơi chậm gấp đôi trên máy 10 fps** — trộn lẫn
với hiệu ứng preset Mặt Trăng (rơi chậm 2,46 lần); học sinh trên máy yếu
có thể "thấy Mặt Trăng" ngay cả khi đang ở Trái Đất. Sửa bằng sub-step
thay vì vứt thời gian thừa (test T5 của NCKH #7). Và **điểm buông lấy ở
ĐẦU cửa sổ xác nhận 100 ms** (NCKH #1 G12 + #7 §4): vật bắt đầu rơi
cách chỗ tay đang ở tới 10 cm khi tay đang di chuyển — sửa rẻ (phát
`'release'` mang điểm hiện tại), gộp cùng vòng.

#### NCKH-1.8 — Chuỗi cầm nắm còn 4 cửa phụ G9/G6/G11/G10: ĐỒNG Ý toàn bộ

Bốn cửa phụ đều do NCKH #1 đào sâu (§1), Ứng dụng đồng ý cả bốn — vì cả
bốn đều đánh trúng hành vi thật của học sinh trong lớp, không phải
trường hợp biên trên giấy:

- **G9 — tap cướp grab (nặng nhất trong 4):** grep lại
  `src/hand-tracking/handMath.ts:203–210` (`isTap`: < 250 ms và < 6 mm)
  và `:741–745` (buông sau tổng < 400 ms tính từ lúc chụm thì phát
  `'tap'` thay vì `'release'`); nhánh `'tap'` của reducer
  (`src/hand-tracking/handSession.ts:783–800`) KHÔNG xóa `state.grab`
  và panel không gọi `endHold()` cho `'tap'` — vật ở trạng thái "dính
  ma": đi theo tay dù tay đã mở, và không cầm lại được nữa. Ở góc lớp
  học, đây đúng là hành vi thử-cầm của học sinh: chụm thử ngắn để kiểm
  tra đã chạm cốc chưa (vì không chắc tay đã tới kệ — xem G6), thấy vật
  "không cầm được" nên buông ra, rồi thấy vật vẫn dính theo tay. Học
  sinh sẽ kết luận "tay em hỏng" hoặc "app bị lỗi" — và không có cách
  thoát nào tự tìm được. Ứng dụng đồng ý phương án sửa (i) của NCKH #1
  §4.1 mục 3: **tap chỉ phát khi chưa từng vào `dragging` trong lần
  chụm này** (chụm < 150 ms rồi buông = tap; chụm ≥ 150 ms đã grab rồi
  buông = release, không bao giờ là tap nữa); không chọn phương án (ii)
  (dọn grab trong nhánh tap) vì giữ lại hành vi "tap trong lúc cầm thì
  chọn vật" là hành vi không ai thiết kế. **UD-15-N-4: G9 phải sửa trong
  V47 vòng kệ (cùng vòng với cửa pose), không để vòng sau** — vì G9
  đánh trúng đúng lần chụm thử đầu tiên trên kệ.
- **G6 — điểm tay trễ pha tới `findNearest`:** tay đã tới kệ nhưng điểm
  qua kẹp tốc độ + One Euro Z 0,5 Hz còn ở ~−0,30 m nên `isShelfZone`
  (đòi Z ≤ −0,40 m, `src/hand-tracking/handMath.ts:372–376`) vẫn đóng
  ~0,3–0,5 s đầu. Học sinh tới kệ rồi chụm ngay thì app bảo "Tay chưa
  chạm thiết bị nào" trong khi mắt các em thấy tay mình "chạm" cốc trên
  màn hình — đúng triệu chứng "app nói ngược mắt em". Ứng dụng đồng ý
  hướng sửa (a) của NCKH #1 §4.1 mục 2: **đánh giá `isShelfZone` cho
  mục đích chọn đích trên điểm thô đã dính kệ** (dùng chính điểm
  `benchPointFromHand` đã dính −0,450 m, không dùng điểm sau One Euro
  cho `findNearest` lúc grab); kèm miễn trừ bước dính/rời kệ khỏi lọc Z
  + kẹp tốc độ (NCKH #3 §3.3 mục 4 — chuyển mặt phẳng rời rạc thì nhảy
  thẳng, không lọc bước nhảy).
- **G11 — vật cầm bị kẹp Z ≈ −0,385 m (cốc sâu 10 cm) trong khi tay ở
  −0,450 m:** grep lại `src/three-runtime/benchMath.ts:40–41`
  (giới hạn tâm vật 1,15/0,435 m) đối chiếu `:53–54` (giới hạn tay
  1,20/0,4875 m). Vật nhảy 6,5 cm lúc cầm/buông — học sinh thấy rõ vật
  "lệch" khỏi tay 6,5 cm ngay từ lúc cầm. Ứng dụng đồng ý hướng sửa:
  cho tâm vật tới `SHELF_Z_M` khi tay đang trong vùng kệ (ngoại lệ kẹp
  theo vùng, như V46 đã làm cho tay), và cho tick rơi giữa chừng của
  `shelfLanding` dùng chung vị trí đáp kệ (không qua `clampToBench`).
  Ghi rõ trong doc vòng vì chạm ranh giới "vật tuân trọng lực + vùng đặt
  hợp lệ" của V46.
- **G10 — vị trí kệ hiển thị lệch logic tới 0,16 m:** grep lại
  `src/App.tsx:1732–1762` (reconcile xếp vật kệ về `slotX`, bước X tối
  đa 0,16 m) đối chiếu `findNearestHandTarget` đo tới `positionM` thô.
  Lấy 1 vật khỏi kệ thì các vật còn lại xếp lại, mỗi ô dịch tới 0,16 m
  — tay tới đúng ô kệ MỚI trên màn hình thì `findNearest` vẫn đo tới vị
  trí thô CŨ. Ở góc lớp học, đây là lỗi "vật thứ hai trở đi khó lấy hơn
  vật đầu tiên" — học sinh lấy được cốc đầu, lấy cốc thứ hai thì trượt,
  tưởng tay mình mỏi. Ứng dụng đồng ý hướng sửa: khi reconcile đổi
  `slotX` thì commit luôn `positionM` thô về `slotX` (1 lần, không mỗi
  render), hoặc `findNearestHandTarget` nhận thêm vị trí kệ đã reconcile.
  **M3 phải ghi số vật trên kệ trước/sau mỗi lần thử** (NCKH #1 §4.3)
  để phân biệt G10 với các cửa khác.

Hai phát hiện kèm theo trong cùng mục 8 của báo cáo tổng hợp, Ứng dụng
cũng đồng ý:

- **Vùng kệ logic không có biên X** (`isShelfZone` chỉ kiểm Z + cao,
  `src/hand-tracking/handMath.ts:372–376`; kệ render chỉ rộng |X| ≤ 0,69 m):
  tay ở X = ±1,20, Z = −0,45 vẫn tính "ở kệ" — cầm nhầm vật kệ ở 2 góc
  sau bàn. Sửa rẻ (thêm `|x| ≤ 0,69` vào `isShelfZone` + nhánh dính kệ),
  gộp vào V47 vòng kệ kèm test khóa (vì `isShelfZone` còn dùng ở đường
  đáp kệ). **UD-15-N-5 (ghi chú, không mở vòng riêng).**
- **Phản hồi ra-khỏi-khung chết khi đang cầm vật:** grep lại khối
  `src/components/hand-tracking/HandCameraPanel.tsx:586–616` — chỉ chạy
  khi cả 2 máy ý định đều `idle` và chưa hiện `lostShown`; đang cầm +
  mất tay thì nhánh trên đã phát `'tracking-lost'` + đặt `lostShown`
  nên viền đỏ + toast `handOutOfFrame` không bao giờ bật. Đây đúng là
  trường hợp cần phản hồi nhất (vật vừa rơi khỏi tay) mà V46 §4 mô tả
  như thể đã đủ bằng dòng `handLost` nhỏ trong panel. Ứng dụng đồng ý
  hướng sửa của NCKH #6 (§2.2): **tách điều kiện — `frameOut`/toast
  `handOutOfFrame` được đặt bất kể đang cầm hay không** (chỉ cần đã từng
  thấy tay + mất dấu > 500 ms), còn dòng chữ thì giữ phân biệt `handLost`
  (đang cầm) vs `handOutOfFrame` (không cầm). **UD-15-N-6: sửa 1 điều
  kiện này trong vòng tay tiếp theo (V47), không mở vòng riêng** — vì
  đây là lỗi an toàn-cảm nhận học sinh gặp ngay trong tiết đầu dùng tay.

Ba cửa phụ khác của NCKH #1 (§1.5, §3) Ứng dụng đồng ý ở mức "ghi nhận,
sửa cùng V47 nếu rẻ, không mở vòng riêng": **G8** (2 đồng hồ 150 ms cùng
reset khi 1 khung nhiễu pose/ratio — ở nấc 15 Hz chỉ còn 2–3 khung cho
150 ms, 1 khung nhiễu cũng đủ làm grab không bao giờ phát; tay xa camera
nhiễu tương đối lớn hơn nên càng dễ gặp trên tay học sinh); **G13** (đáp
kệ chỉ khi điểm BUÔNG còn trong vùng kệ — buông ở mép vùng kệ thì vật
rơi xuống bàn dù user buông "trên kệ"); **G12** (điểm buông lấy ở ĐẦU cửa
sổ xác nhận 100 ms — đã nói ở 1.7). Và 1 đính chính về đồng hồ: **không
có "neo grab 400 ms" dưới dạng hằng có tên cho mất tay** — grep lại
`src/hand-tracking/handSession.ts:679` cho thấy ngưỡng 400 ms là **neo
lại `grabAnchor` khi không có `'move'` nào trong > 400 ms** (luồng move
ngừng im lặng), khác với grace mất tay 300 ms
(`HAND_LOST_GRACE_MS`, `src/hand-tracking/handMath.ts:304`) và mờ trực
quan ~500 ms (`LabViewport3D.tsx:6365`, `seenRecently < 500`). Vòng sau
ghi đúng 2 đồng hồ 300 ms / ~500 ms + ngưỡng neo 400 ms theo đúng nghĩa
từng cái, không dùng "400 ms" trơn (NCKH #6 §2.4).

#### NCKH-1.9 — Phát hiện ngoài 8 mục chính mà Ứng dụng đồng ý (ghi ngắn)

- **Tín hiệu `P` của xoay khung nhìn mang sẵn độ lệch bẩm sinh `P₀`**
  (NCKH #5 G1): `s_ref` dùng chung cho cả 2 tay (chỉ slot A được hiệu
  chuẩn) nên tay phải to hơn tay trái 5–10% bẩm sinh đã tạo `P₀ ≈
  0,05–0,10` — gần bằng ngưỡng vào 0,12 — trước khi user làm gì. Ứng
  dụng đồng ý phương án **zero `P₀` lúc vào intent** (ghi `P₀` lúc 2 tay
  vừa mở đủ điều kiện, tín hiệu dùng là `P − P₀`, neo lại mỗi phiên) cho
  V49 — rẻ, không đổi UI; hiệu chuẩn riêng từng tay để follow-up nếu M5
  thấy `P₀` trôi trong phiên.
- **Luật khóa 3 cử chỉ thiên về zoom** (NCKH #5 G5.1): đồng hồ 200 ms
  của zoom chạy từ lúc 2 tay vừa mở, còn đồng hồ viewport-rotate chỉ
  chạy từ lúc `|P|` vượt 0,12 — zoom gần như luôn confirm trước. Ứng
  dụng đồng ý sửa luật thành **khóa theo thứ tự vượt ngưỡng** (tín hiệu
  nào vượt ngưỡng vào của nó trước thì thắng), test bắt buộc bằng fixture
  chéo F4 — vì nếu không test thì luật ưu tiên chỉ tồn tại trên giấy, và
  học sinh làm cử chỉ chéo (vừa mở rộng vừa lệch sâu) sẽ thấy cử chỉ
  mình muốn luôn thua cử chỉ mình không muốn.
- **Dải chết chiều cao: 65% khung hình không map ra cao** (NCKH #6 N5/D9):
  cao chỉ đổi khi `lm9.y ∈ [0,30, 0,70]`. Tay giơ lên 1/3 trên khung
  hình hoặc hạ xuống 30% dưới khung hình đều không làm vật cao thêm —
  tay ảo "dừng" dù tay thật vẫn di chuyển. Ứng dụng đồng ý đây là 1
  phần của cảm giác "di chuyển hẹp" độc lập với clamp V46, và đồng ý
  hướng sửa rẻ (mở dải Y, vd. [0,15, 0,85] + test khóa) — xếp vào vòng
  tay tiếp theo sau V47, không chen vào V47 kệ.
- **Chế độ con trỏ-tay→DOM = 0 code** (NCKH #6 §4): Ứng dụng đồng ý hoàn
  toàn với bằng chứng 3 lớp (grep `elementFromPoint` = 0,
  `'openlab:hand-cursor'` chỉ 1 listener, `HandCursorDetail` không có
  tọa độ màn hình) và với đề xuất thiết kế riêng (cử chỉ vào bằng tay
  giữ ở dải trên khung ≥ 800 ms, map toàn cửa sổ, dwell 700 ms + chụm,
  nam châm 24 px, vùng chết 12 px, con trỏ tím, allowlist
  `data-hand-clickable`). Các số dwell/nam châm/cử chỉ vào là **số khởi
  đầu, chờ Phiên 15 chốt + đo M7** — không tune mò. Báo cáo chính §4
  đã xếp đúng (thiết kế song song, triển khai sau V49); phụ lục này giữ
  nguyên, chỉ bổ sung M7 (xem §NCKH-3.7).

### NCKH-2. So sánh thứ tự vòng sửa — Ứng dụng GIỮ hay ĐIỀU CHỈNH đề xuất của mình

Báo cáo chính §8 lấy thứ tự theo file PT + tác động lớp học vì NCKH chưa
có, và ghi rõ 2 điểm có thể đổi: (i) NCKH có thể xếp tốc độ trước kệ;
(ii) NCKH có thể xếp con trỏ-tay→DOM sớm hơn. Sau khi đọc NCKH: **cả 2
điểm đều không xảy ra như dự đoán** — NCKH xếp D0 + kệ trước tốc độ, và
giữ con trỏ-tay→DOM ở cuối cụm tay (Vòng 6). Thứ tự NCKH đề xuất (tổng
hợp §2): **Vòng 0 đo chẩn đoán D0 → Vòng 1 cầm-nắm kệ → Vòng 2 tốc độ →
V48 zoom → V49 xoay khung nhìn + sửa xoay VẬT → Vòng 5 trực quan + vật
lý → Vòng 6 con trỏ-tay→DOM**. So sánh từng vị trí:

| Vị trí | Báo cáo chính (§8) | NCKH (tổng hợp §2) | Ứng dụng: GIỮ / ĐIỀU CHỈNH |
|---|---|---|---|
| 0 | Đo trước (a)/(b)/M3 là "điều kiện tiên quyết" trong V47, không có số vòng riêng | **Vòng 0 đo chẩn đoán D0 (không phải vòng code), chặn mọi vòng sửa tay** | **ĐIỀU CHỈNH: thêm Vòng 0 D0.** Báo cáo chính đã coi (a)/(b)/M3 là tiên quyết nhưng để chúng "trong V47"; NCKH tách thành vòng 0 có tên + giao thức (§NCKH-4) làm rõ hơn: không có 4 số HUD thì không phân biệt được cổng đóng / nấc hạ cấp / trễ do code. Ở góc lớp học, D0 còn là buổi đo duy nhất không cần code mới — làm được ngay trong tuần này, trong khi V47 còn chờ V42 xong. |
| 1 | **V47 gộp: kệ + cửa pose + chiều sâu + tốc độ (1 vòng)** | **Vòng 1 cầm-nắm kệ** (pose P1 + dính kệ X + cao + G9/G6/G11/G10 + biên X vùng kệ + phản hồi ra-khỏi-khung khi đang cầm) | **ĐIỀU CHỈNH: tách V47 gộp thành nhiều vòng; V47 = Vòng 1 cầm-nắm kệ.** Lý do lớp học: (1) kệ là điểm chặn bước mở bài (UD-15-S-4) — gộp chung với tốc độ (phần phải chờ đáp án (a)) thì vòng sửa kệ bị kéo dài theo phần chưa đo được; tách ra thì học sinh lấy được đồ kệ sớm hơn 1 vòng. (2) Nghiệm thu khác nhau hẳn: kệ nghiệm thu bằng M3, tốc độ nghiệm thu bằng M6 — gộp 2 bộ nghiệm thu vào 1 vòng thì vòng nào fail cũng giữ cả vòng lại. (3) Báo cáo chính §8.1 mục 1 đã tự ghi "phần tốc độ + dấu Z chờ đáp án — không tune mò": tách vòng là viết lại đúng cấu trúc điều kiện đó thành số vòng, không phải đổi hướng. Chi phí: thêm 1–2 vòng battery — chấp nhận được vì mỗi vòng nhỏ hơn, kiểm định nhanh hơn, và kệ xong sớm hơn. |
| 1b | Chiều sâu (dấu Z + dải Z) nằm trong V47 gộp | Dính kệ theo X + cao nằm trong Vòng 1; **map chiều sâu (hiệu chuẩn 2 điểm + lật dấu) không có vị trí riêng trong bảng §2** — file #3 xếp nó sau dính kệ (§5.4 bước 3–4) | **ĐIỀU CHỈNH: tách map chiều sâu thành bước riêng ngay sau V47 (kệ), trước vòng tốc độ.** Lý do: (i) dính kệ theo X + cao thuộc V47 (đó là đường tới kệ); (ii) hiệu chuẩn 2 điểm đổi UX hiệu chuẩn (2 bước bấm) + mọi số đo Z sau đó đều phụ thuộc map mới — nghiệm thu của nó là M1-Z, khác M3/M6; (iii) lật dấu (nếu thí nghiệm 30 giây quyết) phải đi cùng map mới, không đi cùng tốc độ. **Ghi rõ: báo cáo tổng hợp §2 không gán số cho bước này — Điều hành gán số** (không tự đặt số vòng mới trong phụ lục này). Nếu Điều hành muốn ít vòng thì chỉ được gộp bước này vào vòng tốc độ khi M1-Z được đo riêng — không gộp mù. |
| 2 | Tốc độ nằm trong V47 gộp | **Vòng 2 tốc độ (trễ)** — β One Euro → kẹp 1,0 → 1,5 m/s → damp λ = 14 → 20 → commit 100 → 50 ms; ngưỡng dừng trễ đầu-cuối thật < 150 ms (GPU) / < 250 ms + toast "máy yếu" (CPU hạ cấp) | **ĐIỀU CHỈNH: tách thành vòng riêng sau bước map chiều sâu, trước V48.** Lý do lớp học: trễ ảnh hưởng mọi thao tác tay, nhưng tune tốc độ phải đo M6 trước/sau từng bước (NCKH #2 §6.2) — gộp vào vòng kệ thì đo M6 bị chen giữa đo M3, 2 buổi đo khác nhau (M3 đo cầm, M6 đo trễ) khó làm cùng 1 buổi. **Ghi rõ: vòng này chưa có số — Điều hành gán số** (không phải V48, vì V48 đã là zoom theo Phiên 14). |
| 3 | V48 sửa zoom (cổng trước, gain sau + hint cổng đóng) | **V48 zoom (SỬA, không thiết kế lại)** — đo cổng trước; carryover + sửa bất đối xứng thu nhỏ; nới cửa pose `'open'`; test khóa M4 + cam kết zoom-không-đổi-kích-thước-vật | **GIỮ.** Nội dung trùng khớp với báo cáo chính §8.2 (carryover đã có ở UD-15-S-7); phụ lục bổ sung 2 sửa nhỏ từ NCKH #4 (sửa `intentDir` thu nhỏ + nới `'open'` 4/5 ngón + grace 2 khung — xem §NCKH-1.5) và 1 lưu ý đo (ghi trạng thái "2 TAY" trước mỗi đợt 10 lần — xem §NCKH-1.3). |
| 4 | V49 triển khai xoay khung nhìn theo thiết kế có sẵn | **V49 xoay khung nhìn + sửa xoay VẬT** (kẹp ±5°/khung + xác minh dấu `HAND_ROTATE_SIGN` bằng tay thật; zero `P₀`; khóa chéo theo thứ tự vượt ngưỡng; 12 lỗ hổng G1–G12) | **ĐIỀU CHỈNH: gộp sửa xoay VẬT vào V49 (theo NCKH), có điều kiện.** Lý do lớp học: học sinh không phân biệt "xoay vật yếu" với "xoay khung nhìn chưa có" — cả hai đều là "xoay yếu" trong phản hồi lần 2; cùng cổng 2 tay, cùng buổi đo M5/M5g, cùng họ kẹp/gain 2 tay. Điều kiện: test khóa tách riêng twist (fixture F1/F8 của NCKH #5) — **nếu phần twist fail battery thì tách twist thành vòng riêng ngay sau V49, không giữ V49 lại** (V49 đã lớn: 38 assert + G1–G12). Không gộp pitch/pan/reset vào V49 (NCKH #5 §5 đã ghi rõ). |
| 5 | (Không có vòng này — báo cáo chính không xếp vòng trực quan/vật lý riêng; chip hướng nằm trong V49) | **Vòng 5 trực quan + vật lý thao tác** (damp vật cầm về `applyGrabDelta(grabAnchor)`; biên X vùng kệ; phản hồi ra-khỏi-khung cả khi đang cầm; luật va chạm tối thiểu / R10; A4 còn sót tối đa 9°) | **ĐIỀU CHỈNH: thêm Vòng 5 mới, sau V49, trước con trỏ-tay→DOM.** Lý do lớp học: vật nhảy tâm 20 cm + vật xuyên nhau là lỗi học sinh **nhìn thấy** mỗi tiết (xem §NCKH-1.7) — không thể để sau WF-11 hay sau rubric; nhưng sửa sau V48/V49 là đúng vì test khóa của nó cần cầm/zoom/xoay đã ổn định. Lưu ý: biên X vùng kệ + phản hồi ra-khỏi-khung khi đang cầm đã xếp vào V47 ở trên (vì rẻ + chặn tiết đầu) — **không làm trùng 2 lần**: Vòng 5 chỉ làm phần còn lại (grabAnchor trực quan, va chạm, dt rơi, điểm buông, A4). **Vòng này chưa có số — Điều hành gán số.** |
| 6 | Con trỏ-tay→DOM: thiết kế song song V47–V49, triển khai sau V49 | **Vòng 6 con trỏ-tay→DOM** (thiết kế song song với V48/V49, triển khai sau V49; đo M7 mới) | **GIỮ vị trí.** Trùng khớp với báo cáo chính §4.1/§8.2; chỉ đổi 1 điểm nhỏ: thiết kế song song thì tính từ V48/V49 (theo NCKH) thay vì V47–V49, vì V47 nay đã tách nhỏ — và triển khai sau **Vòng 5** (vừa thêm ở trên), không phải ngay sau V49. |
| Sau cụm tay | WF-11 → WF-01 b.1 → KT-04+KT-05 → rubric C-20 → nhóm guard → S-9/S-10 → N-5b → cử chỉ kệ #19 → mô hình nhiệt #20 | (NCKH không xếp hàng đợi sau cụm tay — thuộc Phiên 14) | **GIỮ nguyên thứ tự báo cáo chính §8.2.** NCKH không đề xuất đổi hàng đợi sau cụm tay; lệnh ưu tiên của user (~17:18) vẫn đứng: cụm tay lên trước mọi vòng không phải tay. |

**Thứ tự cụm tay sau khi điều chỉnh (đề xuất của Ứng dụng — Điều hành
gán số cho các vòng chưa có số):** V42 (đang làm, xong rồi chuyển toàn
lực sang cụm tay) → **Vòng 0 D0** (đo chẩn đoán, không code, chặn mọi
vòng sửa tay) → **V47 vòng tay T2: cầm-nắm kệ** (pose P1 + dính kệ X +
cao + G9/G6/G11/G10 + biên X vùng kệ + phản hồi ra-khỏi-khung khi đang
cầm; nghiệm thu M3) → **bước map chiều sâu** (hiệu chuẩn 2 điểm + lật
dấu sau thí nghiệm 30 giây; nghiệm thu M1-Z + hỏi lại hướng chiều sâu) →
**vòng tốc độ** (β → kẹp 1,5 m/s → damp λ = 20 → commit 50 ms, mỗi bước
đo lại M6) → **V48 zoom** → **V49 xoay khung nhìn + sửa xoay VẬT** →
**Vòng 5 trực quan + vật lý** → **Vòng 6 con trỏ-tay→DOM** (thiết kế song
song V48/V49, triển khai sau Vòng 5) → hàng đợi cũ theo §8.2 báo cáo
chính.

### NCKH-3. Đối chiếu kế hoạch đo M1–M6 + tiêu chí pass M3 của báo cáo chính với tiêu chí đạt của nghiên cứu viên #8

Nghiên cứu viên #8 (NCKH #9) viết rõ: **tiêu chí đạt M1/M3/M4/M5/M6
trong file của họ là đề xuất, chưa phải quyết định hội đồng — trừ M2
(≥ 8/10) đã chốt ở Phiên 14 §6.2**. Vì vậy bảng dưới đây là **đề xuất
gộp của Ứng dụng (chờ Phiên 15 chốt số cuối trước khi đo nghiệm thu)**,
không phải quyết định. Quy ước chung giữ nguyên báo cáo chính §3.1
(phiếu chung buổi đo: máy, ánh sáng, khoảng cách ngồi, lớp/tay, bản
build, hiệu chuẩn).

#### NCKH-3.1 — M1 (full-frame): GIỮ khung chính, ĐIỀU CHỈNH tiêu chí theo #8 + bổ sung M1-Z

| | Báo cáo chính §3.3 | NCKH #8 §2 M1 | Đề xuất gộp (chờ Phiên 15 chốt) |
|---|---|---|---|
| Điểm đo | 4 góc bàn + mép sau + kệ; ghi Z xa nhất tay ảo tới được | 7 điểm (4 góc + giữa bàn + mặt kệ + mép sau), mỗi điểm 2 lần | **7 điểm × 2 lần** (theo #8 — chặt hơn, bắt được "lúc tới lúc không") |
| Tiêu chí | Tay ảo tới được 4 góc + kệ trong ≥ 8/10 em | 7/7 điểm tới được trong cả 2 lần thử; 0 lần mất dấu giữa chừng | **≥ 8/10 em, mỗi em 7/7 điểm trong 2 lần thử; 0 lần mất dấu** (gộp cả hai: tiêu chí theo điểm của #8 + tiêu chí theo em của báo cáo chính) |
| Trường hợp vươn xa | (Chưa có) | "Tới được nhưng phải vươn tay ra xa quá 80 cm" thì ghi **đạt có điều kiện** (ghi khoảng cách ngồi) — vì đó chính là bằng chứng map Z bị nén | **Bổ sung theo #8.** Không tuyên bố "đạt" trơn khi học sinh phải vươn > 80 cm mới tới kệ — đó là fail của map, không phải pass của tay. |
| M1c (ra khỏi khung) | Viền đỏ + toast hiện trong ≥ 8/10 lần | (Không đo riêng) | **Giữ theo báo cáo chính** (NCKH #8 không đo M1c; sau V47 đo lại vì phản hồi ra-khỏi-khung đã sửa — xem §NCKH-1.8). |
| M1-Z (chiều sâu) | Ghi Z thực tế tay ảo tới được | (NCKH #3 §7.4, không phải #8): tay 40–70 cm phủ Z ≥ 0,80 m (từ ≤ −0,30 tới ≥ +0,40); M3-kệ ≥ 8/10 lần trong 1 lần chụm; 0 lần dính kệ nhầm khi tay chỉ định lấy vật bàn ở mép sau | **Bổ sung M1-Z theo NCKH #3 §7.4** (đo cùng buổi M1, giao thức bảng 1 + bảng 2 của NCKH #3 §7). |
| Khu vực điều khiển (DOM) | (Chưa đo được — chờ chế độ con trỏ) | Ghi N/A, đo sau khi chế độ đó có code | **Giữ: N/A, không ghi 0/10** (cả hai file đồng ý). |

#### NCKH-3.2 — M2 (cam khi chụm): GIỮ — đã chốt ở Phiên 14

Cả hai file đồng ý: ≥ 8/10 nói đúng "đang chụm, chưa cầm gì" (phần a) và
≥ 8/10 phân biệt được đã cầm (phần b). NCKH #8 bổ sung 1 bẫy đo mà Ứng
dụng đồng ý: nếu chụm thật bị cửa pose loại thì phần (a) cho tay **xanh**
(không nhận chụm) chứ không phải cam nhạt — ghi đúng màu quan sát được,
đừng ghi "cam nhạt" theo kỳ vọng; xanh ở phần (a) là bằng chứng cho vòng
sửa pose. **Giữ M2b/M2c của báo cáo chính §3.4** (đo LẠI M2 sau khi cửa
pose nới ra; nắm đấm 10 lần → 0 lần cầm được) — NCKH #8 không có 2 mục
này, nhưng cửa pose đổi thì ngưỡng chụm-trượt đổi theo nên phải đo lại
(UD-15-S-2).

#### NCKH-3.3 — M3 (cầm nắm + lấy đồ kệ): ĐIỀU CHỈNH — gộp cả hai, giữ khung theo em của báo cáo chính

Đây là bài đo quan trọng nhất (điểm chặn UD-15-S-4). Hai file khác nhau
ở đơn vị đếm: #8 đếm theo **lần thử của 1 người** (10 lần/bài con), báo
cáo chính đếm theo **em trong lớp** (10 em × 5 lần = 50 lần). Ở góc lớp
học, đơn vị theo em đúng hơn (1 em giỏi không bù được 9 em trượt), nên
**giữ khung 10 em của báo cáo chính, lấy tiêu chí từng bài theo #8**:

| Bài con | Báo cáo chính §3.2 | NCKH #8 §2 M3 | Đề xuất gộp (chờ Phiên 15 chốt) |
|---|---|---|---|
| M3-kệ (chính) | ≥ 40/50 lần thành công (80%); ≥ 8/10 em lấy được trong ≤ 3 lần thử đầu | ≥ 8/10 cầm được ngay lần chụm đầu (không tính lần chụm lại sau khi trượt) | **≥ 40/50 lần (80%) + ≥ 8/10 em lấy được trong ≤ 3 lần thử đầu, tính lần chụm đầu** (gộp: tỉ lệ tổng của báo cáo chính + "lần chụm đầu" của #8 — chụm lại sau trượt không tính vào 40/50, ghi riêng số lần chụm lại) |
| M3-bàn (đối chứng) | M3a (phụ): cầm vật trên bàn → đưa lên lưới → buông, ≥ 8/10 lần | ≥ 9/10 (đối chứng bắt buộc: nếu cả bàn cũng trượt nhiều thì lỗi là cầm-nắm chung, không phải lỗi kệ-riêng) | **Giữ cả hai, tách tên: M3-bàn (đối chứng, ≥ 45/50 lần = 90%) + M3a (đưa lên lưới, ≥ 8/10 lần)** — #8 đúng là cần đối chứng bàn thuần (không lưới) để tách lỗi kệ-riêng khỏi lỗi cầm-chung; báo cáo chính thiếu bài này. |
| M3-đặt-lên-kệ | (Chưa có bài riêng — chỉ nhắc "đặt lên kệ" trong M3) | ≥ 8/10 đáp đúng mặt kệ (y = 0,138 m, không lơ lửng) | **Bổ sung theo #8: ≥ 40/50 lần đáp đúng mặt kệ** (kiểm chiều 2 của V46; ghi thêm vật có nhảy Z/X lúc đáp không — G11/G10). |
| Phân loại trượt | Ghi màu tay lúc trượt (cam nhạt = cửa điểm tay đóng; xanh = cửa pose đóng) | **Trượt do màu xanh (pose không nhận) và trượt do cam nhạt (chụm nhận nhưng không chạm vật) đếm riêng** | **Giữ + làm rõ theo #8: 2 loại trượt đếm riêng trong phiếu** (2 loại sửa bằng 2 vòng khác nhau; gộp chung thì vòng sau không biết sửa cửa nào). |
| Cầm nhầm | Tỉ lệ cầm nhầm ≤ 1/50 lần; theo lớp: lớp 6 ≥ 70% | (Không có) | **Giữ theo báo cáo chính** (chống nới kệ quá tay, UD-15-S-1; lớp 6 tay ngắn nhất — nếu lớp 6 fail mà lớp 8 pass thì ghi rõ "chỉ đạt từ lớp 7 trở lên", không tuyên bố đạt chung). |
| Lơ lửng | (Nằm trong "đặt xuống bàn không rơi giữa đường") | 0 lần vật lơ lửng sau khi buông | **Bổ sung theo #8: 0 lần lơ lửng** (ghi rõ thành tiêu chí riêng, không gộp). |
| Ghi kèm mỗi lần | Màu tay, s/sRef lúc ở kệ, tay có vươn cao không | + tay có vươn xa quá 80 cm không; vật có rơi giữa đường không; **số vật trên kệ trước/sau** (để phân biệt G10) | **Giữ + bổ sung 2 cột của NCKH #1 §4.3 / #8:** (i) số vật trên kệ trước/sau; (ii) vật có nhảy lúc vừa cầm không (giật về phía người ~6 cm → nghi G11); (iii) tay giữ chụm bao lâu trước khi buông (< 0,4 s + vật dính theo tay → nghi G9); (iv) sau khi lấy 1 vật khỏi kệ, lấy vật thứ hai có khó hơn không (→ nghi G10). |

**Vòng sửa kệ chỉ được coi là xong khi M3 pass CẢ các tiêu chí gộp
trên** (giữ nguyên quy tắc báo cáo chính §3.2). Không tuyên bố "kệ xong
rồi" bằng script cũ (bài học §1.2 báo cáo chính).

#### NCKH-3.4 — M4 (zoom 2 tay): GIỮ khung chính, bổ sung tách mở/khép + 0 ngược chiều

| | Báo cáo chính §3.5 | NCKH #8 §2 M4 | Đề xuất gộp |
|---|---|---|---|
| Điều kiện tiên quyết | Ghi trạng thái "2 TAY" có hiện không | Kiểm tra cổng trước; **nếu không hiện "2 TAY": dừng bài M4, ghi 0/10 do cổng đóng, không đo gain** | **Giữ theo #8 (chặt hơn):** cổng đóng thì M4 = 0/10 do cổng, không đo gain — ghi rõ lý do, không đo tiếp cho có. |
| Tiêu chí | ≥ 8/10 lần kích hoạt thành công + mở tay nhanh vẫn phóng to đủ | Cổng mở + ≥ 8/10 lần mở rộng thấy phóng to rõ + ≥ 8/10 lần khép thấy thu nhỏ rõ + 0 lần zoom ngược chiều | **≥ 8/10 mở + ≥ 8/10 khép (đếm riêng) + 0 lần ngược chiều** (theo #8 — tách mở/khép vì bất đối xứng thu nhỏ ở §NCKH-1.5 làm khép yếu hơn mở). |
| Mở nhanh | Mở tay nhanh (1 cử chỉ dứt khoát) vẫn phóng to đủ | Mở tay nhanh (~0,2 s, span tăng ~20%) thì độ phóng to cuối phải đạt gần hết (~1,20×), đo bằng mắt trên clip | **Giữ theo #8 (có số):** mở nhanh ~0,2 s phải đạt gần 1,20× — đây là chỉ tiêu riêng cho carryover (bệnh ví dụ A phải biến mất), không gộp chung với tỉ lệ kích hoạt (NCKH #4 §5). |
| Theo lớp | Ghi khoảng cách ngồi + span tay theo lớp 6/7/8 | Ghi riêng tỉ lệ theo lớp (tay nhỏ → span nhỏ → cùng cử chỉ cho tỉ lệ span đổi khác nhau) | **Giữ cả hai (trùng nhau).** |

#### NCKH-3.5 — M5 (xoay khung nhìn): GIỮ + bổ sung M5h, M5d-ghi-khựng/tự-quay, M5g ≥ 8/10

| | Báo cáo chính §3.5 | NCKH #8 §2 M5 (+ NCKH #5 §4.2) | Đề xuất gộp |
|---|---|---|---|
| M5a đúng chiều | ≥ 16/20 lần (80%) | ≥ 8/10 đúng chiều mỗi hướng | **Giữ (trùng nhau: 16/20 = 8/10 mỗi hướng).** Dưới 80% → đổi `HAND_VIEWPORT_ROTATE_SIGN` (1 hằng số), đo lại 20 lần. |
| M5b nhầm twist | 0 lần trong 20 lần | ≤ 1/10 lần nhầm với twist | **Giữ theo báo cáo chính (0 lần — chặt hơn):** 1 lần nhầm cũng ghi rõ fixture gây nhầm để sửa ngưỡng/khóa. |
| M5c nhầm zoom | ≤ 1/10 lần | ≤ 1/10 lần nhầm với zoom | **Giữ (trùng nhau).** |
| M5d mượt/dừng/say | 10/10 dừng đúng lúc + 0 chóng mặt + 0 ảo giác vật trôi | Như báo cáo chính, **thêm:** số lần khựng giữa chừng do freezeZ (G4); số lần tự quay khi chỉ giơ 2 tay đứng yên (G11) | **Giữ + bổ sung ghi số khựng + số tự quay** (chưa đặt ngưỡng — Phiên 15 chốt sau khi có số, theo NCKH #5 §4.2). |
| M5e biên ±120° | Dừng đúng biên + hint 1 lần + quay ngược bình thường | Như báo cáo chính, **thêm:** thả tay rồi nắm lại quay tiếp có được không (ratchet G7.2) — ghi có/không | **Giữ + bổ sung ghi ratchet** (Phiên 15 quyết Q6: chấp nhận ratchet hay siết thành giới hạn tích lũy — xem NCKH #5 §6 Q6). |
| M5f tay ở kệ | Ghi số thật, < 60% thì ghi rõ "chưa ổn định" | Ghi số thật; < 60% thì ghi rõ "xoay khung nhìn khi tay ở kệ chưa ổn định" | **Giữ (trùng nhau).** |
| M5g dấu xoay VẬT | Vặn 2 tay theo chiều kim đồng hồ, hỏi vật xoay chiều nào (chưa có ngưỡng số) | **Buổi riêng, không gộp M5a:** 10 lần, ≥ 8/10 cùng 1 hướng thì hướng đó là hướng thật của code; nếu ngược với ý định GĐ5 §2.2 thì đổi `HAND_ROTATE_SIGN` | **Bổ sung ngưỡng ≥ 8/10 theo NCKH #5 §4.2** + chốt khung tham chiếu trước khi đo (xem §NCKH-1.6). Đo này **không** suy ra dấu viewport-rotate. |
| M5h hủy phiên khi cầm | (Chưa có — báo cáo chính §5 Q4 chỉ quyết "không xoay khi đang cầm") | (NCKH #5 §4.2, mới): đang xoay khung nhìn, chụm 1 tay để cầm vật → khung nhìn phải dừng ngay, giữ góc; 5/5 lần | **Bổ sung M5h theo NCKH #5: 5/5 lần dừng ngay.** Không dừng → lỗi G6, sửa ở V49 follow-up. |
| Trước V49 | M5 = "chưa đo được", không ghi 0/10 | M5 = "chưa đo được", không ghi 0/10 (chưa có code) | **Giữ (trùng nhau).** |

Chuẩn bị trước buổi M5 (NCKH #5 §4.1 — bổ sung vào giao thức báo cáo
chính): kiểm tra nhãn tay 10 giây (giơ riêng tay phải → xác nhận panel
nhận là tay phải; nếu ngược thì đổi `mirrorHandedness` thành swap trước
khi đo, ghi rõ vào biên bản) + kiểm tra cổng (trung vị + "2 TAY") + chốt
khung tham chiếu dấu ("quẹo phải nghĩa là giống như bấm phím mũi tên
phải").

#### NCKH-3.6 — M6 (trễ + mượt): ĐIỀU CHỈNH QUAN TRỌNG — bỏ `latencyMs` làm tiêu chí pass

| | Báo cáo chính §3.6 | NCKH #8 §2 M6 (+ NCKH #2 §7) | Đề xuất gộp (UD-15-N-1) |
|---|---|---|---|
| Tiêu chí pass | `latencyMs` < 150 ms trên máy trường + ≥ 8/10 học sinh trả lời "tay theo kịp em" | `latencyMs` thường gặp < 150 ms (GPU) / < 250 ms (CPU hạ cấp) **NHƯNG** M6-b trung vị ≤ 5 khung (~165 ms) + M6-c − M6-b ≤ 3 khung (~100 ms) + cảm nhận "theo kịp" ≥ 8/10 lần dừng | **`latencyMs` KHÔNG còn là tiêu chí pass.** Pass = M6-b ≤ 5 khung + M6-c − M6-b ≤ 3 khung + cảm nhận ≥ 8/10. `latencyMs` chỉ ghi kèm (3 giá trị nhỏ/thường/lớn trong 10 s) với chú thích "chỉ đo dispatch→render" — vì nó không gồm inference và không gồm commit logic (xem §NCKH-1.4). |
| M6-a (HUD) | Đọc 4 số HUD trên máy trường | Tay cử động đều ~1 Hz trong 10 s, đọc trung vị inference + `latencyMs` + `droppedFrames` + FPS render; lặp 3 lần, lấy trung vị | **Giữ theo #8 (có giao thức lặp 3 lần).** |
| M6-b (đếm khung) | (Chưa có — báo cáo chính chỉ đo `latencyMs` + cảm nhận) | **Phép đo chính:** quay clip 30 fps (thấy cả tay thật và màn hình); tay đang di chuyển đều thì dừng đột ngột; đếm số khung từ lúc tay thật dừng tới lúc tay ảo dừng hẳn; 10 lần, lấy trung vị | **Bổ sung theo #8.** Đây là số duy nhất chứng minh tune β/kẹp có tác dụng (NCKH #2 §3.4). Sai số ±1 khung (~33 ms), phụ thuộc người đếm — ghi rõ sai số trong phiếu. |
| M6-c (vật cầm) | (Chưa có) | Cầm cốc, di chuyển nhanh rồi dừng đột ngột; đếm khung từ lúc tay dừng tới lúc **vật** dừng hẳn; 10 lần. Chênh lệch M6-c − M6-b ≈ phần trễ do commit logic | **Bổ sung theo #8.** |
| Đo trên máy trường | Đo D-1 trên máy trường thật, so với máy user | Đo máy yếu nhất trước; nếu máy trường ở nấc cuối (240×180 @ 15 Hz) thì ghi rõ "M4/M5 đo ở 15 Hz" — đừng so tỉ lệ M4 máy trường với M4 máy user như cùng điều kiện | **Giữ + bổ sung thứ tự đo trường của #8 (§5):** máy yếu nhất + ánh sáng lớp thật → M6-a trước (xem máy ở nấc nào) → D0 → M3 → M1 → M2 → M4 → M5. **Không đo M4/M5 trước khi biết máy ở nấc nào.** |
| D-15 (One Euro) | Đo nhiễu theo trục trên tay thật rồi mới tune β | M6-a nhiễu lúc dừng (độ lệch chuẩn + biên độ đỉnh-đỉnh theo từng trục X/H/Z, tay yên 5 s); ngưỡng: X/H < 5 mm, Z < 10 mm thì mới được tăng β; M6-d tỉ lệ khung Z đóng băng (> 20% thì β_Z vô nghĩa) | **Bổ sung giao thức M6-a/M6-d theo NCKH #2 §3.4/§7.2** (báo cáo chính chỉ nhắc D-15, chưa có giao thức đo). |

#### NCKH-3.7 — M7 (con trỏ-tay→DOM): GIỮ đề xuất của NCKH #6 (mới, chưa có trong báo cáo chính)

Báo cáo chính §4.1 chỉ nêu 1 tiêu chí (≥ 8/10 học sinh bấm được nút
"Đóng khóa K" trong 30 giây mà không hỏi giáo viên). NCKH #6 §4.4 đề
xuất bộ M7 đầy đủ — Ứng dụng đồng ý lấy làm giao thức đo sau khi chế độ
con trỏ có code (chờ Phiên 15 chốt số dwell/nam châm/cử chỉ vào trước):

| Mục | Giao thức (NCKH #6 §4.4) | Tiêu chí đạt (đề xuất) |
|---|---|---|
| M7a vào/ra chế độ | 10 học sinh vào `CURSOR` bằng cử chỉ rồi ra bằng cử chỉ | ≥ 8/10 vào được trong 3 s; 0 lần vào nhầm khi đang cầm vật |
| M7b bấm nút bằng dwell | 10 học sinh × 5 nút allowlist | ≥ 8/10 bấm đúng mỗi nút; ≤ 1 lần bấm nhầm/50 lần thử |
| M7c vùng chết/nam châm | Bấm nút icon toolbar nhỏ (~32 px) 10 lần, có/không nam châm 24 px (bật/tắt bằng cờ để đo đối chứng) | Có nam châm ≥ 8/10; không nam châm ghi số thật để chứng minh nam châm cần thiết |
| M7d không click nhầm | Di chuyển con trỏ ngang qua 5 nút cấm (xóa/đóng) | 0 lần trong 50 lần đi ngang |
| M7e quay về bàn | Về chế độ bàn rồi cầm vật lại | 10/10 về được; cầm lại được trong 5 s |

### NCKH-4. Quyết định nào còn phụ thuộc đáp án D0 của user + các lưu ý bắt buộc

#### NCKH-4.1 — Vòng 0 đo chẩn đoán D0: nội dung + quyết định nào phụ thuộc vào từng đáp án

D0 đo **trước mọi vòng sửa tay**, trên bản V46 local, máy user, camera
laptop thường dùng, ngồi tư thế bình thường (giao thức đầy đủ: NCKH #8
§1 + NCKH tổng hợp §3; báo cáo chính §0.4 đã liệt kê (a)/(b) — phụ lục
này gộp thành D0 và bổ sung D0-c/D0-d). **Chưa có D0 thì không sửa** —
không phải "làm sau cũng được".

| Đáp án D0 | Nội dung | Quyết định PHỤ THUỘC (chưa được quyết thay user) |
|---|---|---|
| D0-1: 4 số HUD `?perf=1` | Trung vị inference (ms, đủ 30 mẫu chưa) + delegate (GPU/CPU) + độ phân giải video + `latencyMs` (ghi 3 giá trị nhỏ/thường/lớn trong 10 s, kèm chú thích "chỉ đo dispatch→render") + dòng trạng thái panel khi giơ 2 tay ≥ 6 s: có hiện **"2 TAY"** không | **V48:** không được giao sửa tracker/gain zoom trước khi có D0-1 — nếu cổng đóng (trung vị ≥ 40 ms) thì V48 sửa cổng/trạng thái trước (nới ngưỡng P2 < 60 ms, hoặc chế độ thử P5, hoặc hint P6), không sửa gain (báo cáo chính §0.4 đã ghi; NCKH #4 §5 giữ nguyên). **Vòng tốc độ:** nếu trung vị > 50 ms (nấc bỏ khung 15 Hz) thì ưu tiên giảm tải inference trước, không tune One Euro/kẹp tốc độ trước (PT §2.3 mục 1). **M4/M5:** không đo nghiệm thu được khi cổng đóng (ghi 0/10 do cổng — xem §NCKH-3.4/3.5). **M6 trên máy trường:** số D0-1 trên máy user là mốc so sánh. Ghi thêm sau khi cổng đã mở (nếu mở được): trung vị lúc 2 tay (xem §NCKH-1.3). |
| D0-2: thí nghiệm chiều sâu 30 giây | Giữ tay yên giữa khung, đưa tay lại gần camera (to ra): "tay ảo đi về phía bạn hay đi sâu vào trong?" — hỏi kỳ vọng TRƯỚC khi cử động, rồi mới hỏi quan sát, rồi hỏi chiều ngược để kiểm tra nhất quán (giao thức 4 bước của NCKH #3 §1.4, kèm đối chứng X) | **Dấu map Z** (`HAND_DEPTH_LOG_K`, `src/hand-tracking/handMath.ts:295`): chỉ lật sau khi D0-2 trả lời — nếu kỳ vọng "đi sâu vào trong" mà quan sát "về phía bạn" thì lật dấu; nếu kỳ vọng và quan sát cùng "về phía bạn" thì giữ dấu và điểm (3) nằm ở dải nén, không phải dấu. **Tài liệu giáo viên + câu dạy về chiều sâu (S-9/S-10):** không viết câu dạy chiều sâu trước khi D0-2 có đáp án (báo cáo chính §0.4). **Mục đo D-7** (tách trục, dấu Z): ghi lại đáp án D0-2 làm mốc; nếu lật dấu thì D-7 đo lại từ đầu với dấu mới. **Dấu quẹo viewport-rotate (`P`):** V49 không được chốt dấu quẹo trước khi D0-2 ngã ngũ (NCKH #3 §8 mục 4). |
| D0-3: chụm nhón thật (D0-b) | Chụm ngón cái + ngón trỏ để nhón vật nhỏ như nhón đồ thật (không cố xòe 3 ngón kia): 3 ngón giữa/áp út/út có xòe không, hay cuộn lại? Thử thêm 1 lần chụm "cố xòe 3 ngón" để đối chứng | **Có nới cửa pose `'pinch'` (P1) hay không.** Nếu chụm thật luôn cuộn 3 ngón thì cửa hiện tại loại gần như mọi lần nhón — sửa đúng cửa này, không sửa tỉ lệ chụm (NCKH #8 §1.2). Nếu chụm thật thường xòe đủ 3 ngón thì cửa pose không phải nguyên nhân chính của điểm (1) — V47 kệ tập trung vào đường tới kệ (G6/G10/G11) thay vì nới pose. |
| D0-4: 10 lần M3 nền + `s/sRef` + `lm9.y` lúc với tay lên kệ | 10 lần M3-kệ + 10 lần M3-bàn trên bản V46, ghi đúng phiếu M3 (màu tay lúc trượt, `lm9.y`, vươn xa, số vật trên kệ); nếu HUD chưa hiện `s/sRef` thì ghi khoảng cách ngồi (cm) làm số thay thế | **Cách nới đường tới kệ:** mỗi cách sửa cần một dải số thật khác nhau (hạ `SHELF_SNAP_Z_M` / tăng `HAND_DEPTH_LOG_K` vùng xa / dính kệ theo X + cao). **Biên trên dải cao kệ** (đề xuất khởi đầu [0,03, 0,32] m — lấy theo `lm9.y` lớn nhất lúc với kệ). **Số nền để vòng sửa so sánh:** không có số nền thì sau sửa không biết mình cải thiện bao nhiêu (NCKH #8 §4.1). |
| D0-5: tay trái/phải + hiệu chuẩn (D0-c) | Ghi tay nào đang test (trái/phải); đã bấm "Hiệu chuẩn tay" chưa (15 mẫu, chỉ tay chính slot A); khoảng cách ngồi lúc hiệu chuẩn (cm), hoặc ghi rõ "chưa hiệu chuẩn" (`sRef` mặc định `0,19 × videoWidth` ≈ 121,6 px ở 640 px) | **`sRef` là mẫu số của mọi số `s/sRef` trong M1/M3.** Đổi tay hoặc đổi người mà không hiệu chuẩn lại thì mọi số Z lệch hệ thống. Đo M1/M3 phải hiệu chuẩn lại mỗi khi đổi người test (NCKH #8 §1.2). Mỗi học sinh bấm "Hiệu chuẩn tay" 1 lần trước bài đo của mình trong buổi đo lớp (NCKH #8 §5). |

Quyết định KHÔNG phụ thuộc D0 (làm được ngay, không chờ user): sửa cửa
kệ hình học + cửa pose theo hướng đã chốt ở §NCKH-1.1/1.2 (khi D0-3 xác
nhận chụm cuộn thì nới; khi D0-3 chưa về thì làm phần không phụ thuộc
trước — dính kệ theo X + cao, G9, G6, G10, G11, biên X vùng kệ, phản hồi
ra-khỏi-khung khi đang cầm); thiết kế chế độ con trỏ-tay→DOM; viết
fixture chụm-thật/xòe-thật cho script (NCKH #8 §3.3 — fixture phải FAIL
trên code cũ trước, rồi mới sửa code cho PASS; fixture nào PASS ngay trên
code cũ thì vô giá trị với vòng sửa đó).

#### NCKH-4.2 — Lưu ý bắt buộc khi dùng các file NCKH (đọc trước khi xếp vòng)

1. **Mọi con số ms trong các file NCKH là ngân sách tính từ hằng số
   code, KHÔNG phải số đo thật.** Chưa có số đo nào trên máy user hay
   máy trường (PT §6.1 đã nhờ user đọc HUD từ 28/11, vẫn chưa có số).
   Đừng dùng các con số này như số đo nghiệm thu — đặc biệt: trễ
   ~300–500 ms, τ One Euro 0,16/0,32 s, ngân sách 250–450 ms (GPU) /
   400–700 ms (máy hạ cấp), thời gian ổn định 95% ~0,5–1,0 s, trễ đuổi
   theo của kẹp tốc độ ~250 ms, rơi chậm 76% ở 15 Hz. Tất cả đều là
   **chưa đo**.
2. **Dấu map chiều sâu và dấu xoay vật đều ở mức Trung bình — bắt buộc
   xác nhận bằng tay thật trước khi lật dấu; lật dấu sai còn tệ hơn giữ
   nguyên.** Dấu map Z: thí nghiệm 30 giây D0-2 (§NCKH-4.1). Dấu xoay
   vật: M5g với khung tham chiếu đã chốt (§NCKH-1.6). Dấu quẹo viewport-
   rotate: M5a với định nghĩa "giống như bấm phím mũi tên phải"
   (§NCKH-3.5). Ba dấu đo riêng, đổi riêng — không suy từ dấu này sang
   dấu kia. Riêng dấu Z còn lan sang 2 chỗ (hiệu vi phân `P` của xoay
   khung nhìn và `HAND_ROTATE_SIGN`) — vòng lật dấu (nếu có) phải kiểm
   lại cả 2 (NCKH #3 §1.5).
3. **HUD thiếu đúng 3 số mà giao thức đo cần** (NCKH #8 §3.1 mục 4):
   (i) `s/sRef` lúc tay ở kệ; (ii) span 2 tay lúc zoom; (iii) hiệu vi
   phân độ sâu `P` lúc xoay khung nhìn. HUD hiện tại chỉ có inference,
   latency, dropped, delegate, resolution, renderFps. Tới khi HUD bổ
   sung, người đo ghi ước lượng bằng mắt/thước thay vì bịa số — hoặc
   vòng sửa HUD bổ sung 3 số này trước buổi đo nghiệm thu (việc nhỏ,
   giá trị đo lớn; NCKH #8 đề xuất cho Phiên 15 quyết, không bắt buộc
   trong vòng sửa tay nào). NCKH #3 §7.1 đề xuất thêm 1 dòng depth vào
   HUD (`s | sRef | s/sRef | Z_thô | Z_hiển_thị | freezeZ + lý do |
   |n_z| | lm9.y`) — cùng 1 việc, gộp chung khi làm.
4. **Tiêu chí đạt M1/M3/M4/M5/M6 là đề xuất của nghiên cứu viên #8 —
   Phiên 15 chốt số cuối trước khi đo nghiệm thu (trừ M2 ≥ 8/10 đã chốt
   ở Phiên 14 §6.2).** Phụ lục này chỉ đề xuất gộp (§NCKH-3), không chốt
   thay. Đặc biệt: M5d-ghi-khựng/tự-quay chưa có ngưỡng (chờ có số mới
   chốt); M7a–M7e là đề xuất của NCKH #6 (chờ Phiên 15 chốt dwell/nam
   châm/cử chỉ vào trước); M1-Z (Z phủ ≥ 0,80 m) là đề xuất của NCKH #3.
5. **M1 phần khu vực điều khiển và M5 ghi N/A trên bản V46 (chưa có
   code, không ghi 0/10).** 0/10 ám chỉ cử chỉ có mà hỏng, trong khi
   thực tế là chưa có code — ghi 0/10 là sai phép đo (NCKH #8 §2 M1/M5,
   §3.4). Cùng quy tắc cho M4 khi cổng đóng: ghi "0/10 do cổng đóng"
   kèm lý do, không ghi 0/10 trơn (xem §NCKH-3.4).
6. **Đo chẩn đoán (D0) khác đo nghiệm thu (M1–M6): đo chẩn đoán trước
   sửa, đo nghiệm thu sau sửa; không dùng lý do "đo sau" để hoãn đo
   chẩn đoán** (NCKH #8 §4.3 — làm rõ 1 mâu thuẫn tưởng chừng có trong
   biên bản Phiên 14 §6.2). Thứ tự đo sau từng vòng: kệ → M3 + M2;
   tốc độ → M6 + M3; map chiều sâu → M1 + D0-2 lặp lại + M3-kệ; V48 →
   M4; V49 → M5 + đối chứng twist; con trỏ-tay→DOM → M7 + M3 hồi quy.
7. **Máy trường sẽ tệ hơn máy user theo cả 5 trục** (NCKH #8 §5): tay
   học sinh nhỏ hơn, CPU yếu hơn, ánh sáng lớp xấu hơn, khoảng cách ngồi
   không chuẩn, không hiệu chuẩn lại theo từng học sinh. Mọi ngưỡng đạt
   của M1–M6 phải đo lại trên máy trường, không suy từ máy user. Thứ tự
   đo trường: máy yếu nhất + ánh sáng lớp thật → M6-a trước → D0 → M3 →
   M1 → M2 → M4 → M5 (xem §NCKH-3.6).
8. **Một chi tiết trong file #6 dùng số dòng xấp xỉ**
   (`HandCameraPanel.tsx: ~665-675` cho khối `bySide`/slot tay) — các
   phát hiện chính đều có số dòng chính xác đã đọc trực tiếp; phụ lục
   này chỉ trích lại các số dòng đã grep lại (xem đầu phụ lục) và ghi
   "tên file + mục" cho phần còn lại. Các đề xuất dwell/nam châm/cử chỉ
   vào chế độ con trỏ là số khởi đầu, cần Phiên 15 chốt và đo M7 mới
   được đổi (NCKH tổng hợp §5).

### NCKH-5. Mã phát hiện mới trong phụ lục này + những gì phụ lục này KHÔNG làm

| Mã | Mức | Nội dung ngắn | Vòng đề xuất |
|---|---|---|---|
| UD-15-N-1 | **Nghiêm trọng** (về phương pháp đo) | Tiêu chí pass M6 "latencyMs < 150 ms" của báo cáo chính là sai phép đo — thay bằng M6-b ≤ 5 khung + M6-c − M6-b ≤ 3 khung + cảm nhận ≥ 8/10 (§NCKH-1.4, §NCKH-3.6) | Áp dụng ngay cho mọi vòng tốc độ sau này (không mở vòng riêng) |
| UD-15-N-2 | Nên sửa (về thứ tự) | Tách V47 gộp thành V47 kệ + bước map chiều sâu + vòng tốc độ (Điều hành gán số cho 2 vòng chưa có số) (§NCKH-2) | Điều hành gán số |
| UD-15-N-3 | Nên sửa | Thêm Vòng 5 trực quan + vật lý sau V49 (grabAnchor trực quan, va chạm, dt rơi, điểm buông, A4 còn sót) (§NCKH-2) | Vòng 5 (Điều hành gán số) |
| UD-15-N-4 | Nên sửa | G9 tap cướp grab phải sửa trong V47 kệ, không để vòng sau (§NCKH-1.8) | V47 |
| UD-15-N-5 | Ghi chú | Vùng kệ logic không có biên X — thêm `\|x\| ≤ 0,69` vào `isShelfZone` + test khóa (§NCKH-1.8) | V47 |
| UD-15-N-6 | Nên sửa | Phản hồi ra-khỏi-khung (viền đỏ + toast) phải chạy cả khi đang cầm vật — sửa 1 điều kiện `src/components/hand-tracking/HandCameraPanel.tsx:586` (§NCKH-1.8) | V47 |
| UD-15-N-7 | Nên sửa | M5h: đang xoay khung nhìn, chụm 1 tay để cầm vật → khung nhìn phải dừng ngay, giữ góc; 5/5 lần (§NCKH-3.5) | V49 |
| UD-15-N-8 | Ghi chú | M3 đếm riêng trượt xanh/cam nhạt + ghi số vật trên kệ trước/sau + ghi vật có nhảy lúc vừa cầm không (§NCKH-3.3) | Phiếu đo M3 (không mở vòng riêng) |

**Những gì phụ lục này KHÔNG làm:** không sửa báo cáo chính (§0–§9
giữ nguyên từng dòng, trừ 1 điều chỉnh được ghi rõ là điều chỉnh:
UD-15-N-1 thay tiêu chí pass M6); không gán số vòng mới cho các vòng
tách/thêm (Điều hành gán); không chốt số cuối cho tiêu chí M1/M3/M4/M5/M6
(Phiên 15 chốt trước khi đo nghiệm thu); không lật dấu Z, dấu xoay vật
hay dấu quẹo viewport-rotate (chờ D0-2/M5g/M5a); không nới ngưỡng cổng
2 tay, ngưỡng hạ cấp hay bất kỳ hằng số nào (chờ số D0-1); không tuyên
bố vòng nào "xong" khi chưa có số đo tay thật.

**Kết luận 1 dòng của phụ lục:** đội NCKH xác nhận và đào sâu đúng 4 cơ
chế hỏng của file PT, tìm thêm 7 cửa/lỗ mới — và ở góc lớp học, 3 bổ
sung nặng nhất là: (i) tầng trực quan nhảy tâm vật tới 20 cm (học sinh
nhìn thấy mỗi lần cầm/buông); (ii) tap cướp grab làm vật "dính ma"
(học sinh thử-cầm ngắn là gặp); (iii) `latencyMs` không đo trễ thật nên
tiêu chí pass M6 của báo cáo chính phải đổi sang đếm khung hình. Thứ tự
vòng sửa lấy theo NCKH (D0 → kệ → map chiều sâu → tốc độ → V48 → V49 →
trực quan+vật lý → con trỏ-tay→DOM), trừ 2 chỗ ghi rõ ở §NCKH-2 (bước
map chiều sâu tách sau V47; V49 gộp sửa xoay vật có điều kiện tách ra
nếu battery fail).
