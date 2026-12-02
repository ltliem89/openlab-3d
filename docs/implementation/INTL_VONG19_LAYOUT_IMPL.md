# Vòng 19 — Triển khai: gọn lại chú thích & hướng dẫn che khuất không gian mô phỏng

Theo thiết kế `docs/implementation/INTL_VONG19_LAYOUT_DESIGN.md` (§1–§9).
Ngày: 2026-11-27. Bản sao chạy: `~/workspace/openlab-3d-v250-run` (chỉ local, **chưa push**).

## Tóm tắt

≥ 25 lớp phủ tranh nhau một viewport đã được dồn về một ma trận vùng Z0–Z8 có
ưu tiên rõ ràng: trung tâm Z0 chỉ còn cảnh 3D + tia (≤ 3) + nhãn (≤ 6); các
thông báo tạm thời xếp hàng đợi ở một slot Z2 duy nhất (lỗi > wire > dock >
Eureka > toast); panel mở rộng theo quy tắc "một cột — một panel"; hiện/ẩn
theo trạng thái người dùng (kéo / kẹt / xong bước / rảnh / đọc / đo) dùng
state sẵn có, **không thêm telemetry**.

Không đổi logic guard, khoa học, GUM. Không đổi z-index toàn cục ngoài phạm vi
doc §8–§9. Không thêm telemetry.

## Bước 1 — Nền tảng (overlay state + hàng đợi Z2 + thẻ hướng dẫn thu gọn)

### File mới
- `src/components/layout/OverlayStack.tsx` (306 dòng):
  - `OverlayState` (`idle|dragging|stuck|reading|measuring|done-step`) +
    `deriveOverlayState` — thứ tự ưu tiên reading > measuring > dragging >
    stuck > done-step > idle; ngưỡng kẹt giữ nguyên `guidePilot.ts:40–44`
    (≥ 3 fail liên tiếp HOẶC fail ≥ 30 s); `DONE_STEP_VISIBLE_MS = 6000`;
    nhấp nháy rảnh 5–10 s (IDLE_NUDGE).
  - Hàng đợi Z2: `Z2Priority`, `Z2_PRIORITY_ORDER`, `sortZ2Queue`,
    `pickActiveZ2Pill` (ổn định khi cùng mức).
  - `rankProjectedLabels` — cap `MAX_PROJECTED_LABELS = 6`, thứ tự ưu tiên
    đang chọn > hover > đồng hồ số > gần camera.
  - Toast: `MAX_VISIBLE_TOASTS = 2`, `toastTtlMs` (info/success/warning 4 s,
    error 8 s).
  - `AnnotationPrefs` + `ANNOTATION_PREFS_KEY = 'ol3d_annotations_v1'` +
    `loadAnnotationPrefs`/`saveAnnotationPrefs` (try/catch; mặc định
    annotationsHidden false, guideCollapsed true, xapiOpen false,
    cameraMinimized false).
  - Component `MinimizedModalPill` (khôi phục + đóng, dùng key
    `layout.modalMinimized`).

### i18n (`src/i18n/vi.ts:277`, `src/i18n/en.ts:271` — section `layout` mới, 21 key;
`guide.pillExpand/pillCollapse/doneStepPill` ở `vi.ts:191–193`, `en.ts:188–190`)
- `layout`: hideAnnotations, showAnnotations, minimize, restore, close,
  moreQueued, sheetPeek, sheetHalf, sheetFull, cameraMini, cameraExpand,
  cameraTitle, cameraGrabbingShort, xapiChip, xapiChipFail, modalMinimized,
  modalNeuralTitle, modalLensTitle.
- `guide.doneStepPill`: '✓ Bước {from} xong · Bước {to}: {title}' (placeholder
  khớp vi=en).

### `src/components/panels/GuideNextActionCard.tsx`
- Props mới `GuideNextActionCardProps` (`:72–88`): `collapsed?`,
  `onToggleCollapsed?`, `pulse?`, `doneStep? {from,to,title}`.
- Pill xong bước (`:109–116`, emerald, key `guide.doneStepPill`); pill thu gọn
  1 dòng (`max-w-320px rounded-full`, `guide.stepTitle` hoặc completedTitle,
  `▾` + `guide.pillExpand`, `aria-expanded={false}`, `animate-pulse` khi
  pulse); thẻ đầy đủ + thẻ hoàn thành có nút thu (`▴` + `guide.pillCollapse`).

### `src/three-runtime/LabViewport3D.tsx`
- Import OverlayStack helpers + `MinimizedModalPill` (`:83–93`); props
  `toasts?`/`onDismissToast?` (type cấu trúc `{id,message,tone}` — ToastNotification
  là interface local của App.tsx nên không import để tránh import vòng).
- State `annotationPrefs` (lazy `loadAnnotationPrefs()`), `guidePulse`,
  `lastStepAdvance`, `gradeMinimized`; refs `lastActivityRef`,
  `idlePulseShownAtRef`, `prevOverlayStateRef`, `prevGuideStepRef`,
  `overlayUiRef`, `hoveredEquipmentRef`, `magnifierOpenRef`.
- Effects: lưu prefs; phím `H` ẩn/hiện tất cả (bỏ qua INPUT/TEXTAREA/SELECT/
  contentEditable); mirror refs; theo dõi chuyển bước + timer xóa 6,1 s;
  kính lúp mở → `setIsSceneSummaryVisible(false)`; beams group
  `visible = !annotationsHidden`; interval 1 s nhấp nháy rảnh (đọc
  `overlayUiRef`).
- `overlayState` suy ra tại render (`:10993`); `guideForceCollapsed`
  (dragging/reading/measuring/Neural mở) + `guideCollapsedEffective` +
  `doneStepPill`; effect tự mở hint chỉ khi **chuyển vào** trạng thái 'stuck'
  (không chống lại thao tác thu tay của người dùng).
- `updateProjectedOverlays` (`:4011`): kính lúp mở → chỉ giữ nhãn của vật đang
  đo; gắn `distanceM`/`isHovered`; cap 6 qua `rankProjectedLabels`.
  Lưu ý: hàm này return sớm khi đang kéo (`if (dragStateRef.current.isDragging)
  return;`) nên tia mờ được điều khiển từ handler kéo + helper module-level,
  không phải từ đây. Bộ lọc render nhãn (chỉ hiện nhãn đang chọn/hover/kéo)
  giữ nguyên; cap 6 áp lên danh sách đã tính.
- `setBeamGroupDimmed` (`:1025`, module-level): duyệt group, chỉ vật liệu
  transparent, opacity gốc trong `userData.baseOpacity`, × 0,5 khi mờ (vật
  liệu photon không transparent nên không bị chạm); `syncBeamDimming`
  (`:4057`); gọi mờ tại bắt đầu kéo (`:7939`) và tắt mờ tại kết thúc kéo
  (`:6924`, `:9094`) + effect rebuild beam (`:11427`).
- Slot Z2 duy nhất (`:11637–11638`, render `:12687`): `z2Sorted =
  sortZ2Queue(z2Items)`, `z2Active`, badge `layout.moreQueued` khi có hàng
  chờ; pill toast tái dùng markup của App (RichMathText + nút đóng + thanh
  đếm ngược `toastCountdown ${toastTtlMs(tone)}ms`). Bốn khối dock-hint /
  wire-banner / error-banner / micro-HUD rời ở top-2/top-10/top-14 đã gộp
  thành slot này.
- Vùng thẻ hướng dẫn dùng props mới + gate `!annotationsHidden`; nút điểm
  giữ nguyên; `GradeReportModal` có `onMinimize` + `MinimizedModalPill`.
- Nhãn render gate `!annotationsHidden` + `opacity-60` khi kéo; hover tooltip
  gate `!annotationsHidden`; nút ẩn tất cả ở toolbar dọc phải (Eye/EyeOff,
  `aria-pressed`, `t('layout.hideAnnotations'/'showAnnotations')`).

**Checkpoint Bước 1: `npx tsc --noEmit` exit 0; `npm run build` exit 0; chunk
chính 969.909 B (không đổi).**

## Bước 2 — Dọn các góc (toast, xAPI, camera, một cột — một panel)

### `src/App.tsx`
- Import `MAX_VISIBLE_TOASTS`, `toastTtlMs`, `MinimizedModalPill` (`:165–167`).
- Toast: state đơn `toast` → mảng `toasts` (`:749` prepend +
  `slice(0, MAX_VISIBLE_TOASTS)`); effect tự tắt theo tone (`:785`);
  khối render toast cố định góc dưới-phải **đã xóa**; các import không còn
  dùng (`RichMathText`, `CheckCircle2`, `AlertTriangle`, `Info`) đã gỡ.
- `toasts` + `onDismissToast` truyền xuống cả hai vị trí LabViewport3D
  (student `:6603`, teacher `:6843`).
- State thu nhỏ `curriculumMinimized`, `neuralModalMinimized`, `lensMinimized`;
  3 modal (Curriculum `:6391`, Neural, MicroMacro) gate `!minimized` +
  `onMinimize` + `onClose` reset cờ; cụm pill (`fixed top-16 right-3 z-40
  flex flex-col gap-2 items-end`, `:7159–7164`) với 3 `MinimizedModalPill`
  (`curriculum.title`, `layout.modalNeuralTitle`, `layout.modalLensTitle`).

### `src/packaging/XapiPanel.tsx`
- `isOpen` khởi tạo từ `loadAnnotationPrefs().xapiOpen` + effect lưu
  (load+merge+save). Khi đóng: chip 32 px (`h-8 px-2.5 rounded-full`,
  `:200–201`) — chấm trạng thái rose (lỗi > 0) / amber (chờ > 0) / emerald,
  key `layout.xapiChip` (`● xAPI · {q} chờ · {s} đã gửi`) + `layout.xapiChipFail`.

### `src/components/hand-tracking/HandCameraPanel.tsx`
- `minimized` (khởi tạo từ prefs) + effect lưu; `handSeen` + `handSeenRef`
  (đặt khi có frame / xóa khi `!frame`).
- Thu nhỏ: mini preview 96 px (`w-[96px]`, `:222`), video `h-[72px]`, chấm
  trạng thái (đang cầm amber / thấy tay emerald / không slate), badge
  `layout.cameraGrabbingShort`, nút mở `layout.cameraExpand`.
- Panel đầy đủ thêm hàng tiêu đề (`layout.cameraTitle` + nút thu nhỏ
  `layout.minimize`). Hai chuỗi cứng cũ ("CẦM", "📷 Camera tay") đã chuyển
  thành key i18n (`layout.cameraGrabbingShort`, `layout.cameraTitle`).

### 4 modal có nút thu nhỏ thành pill
- `GradeReportModal.tsx`, `CurriculumMapModal.tsx`,
  `NeuralDeviceNetworkModal.tsx`, `MicroMacroLensModal.tsx`: prop tùy chọn
  `onMinimize?: () => void` + nút "—" ở header (`t('layout.minimize')`).
  MicroMacro + Neural trước đây không có `useLanguage` — đã thêm.

### Quy tắc một cột — một panel
- Mở panel Neural (`isNeuralSynapseIntroOpen`) → `guideForceCollapsed = true`
  → thẻ hướng dẫn tự thu thành pill (LabViewport3D `:11012`, `:11045`).

**Checkpoint Bước 2: `npx tsc --noEmit` exit 0 (hai lỗi tsc trong quá trình làm
đã sửa: `RankableLabel.isDigitalScale` thành optional vì
`ProjectedLabel.isDigitalScale` là `boolean|undefined`; `GradeReportModal`
thiếu `onMinimize`); build chưa chạy riêng ở bước này (chạy ở Bước 3).**

## Bước 3 — Nhãn + mobile + kiểm định

### `src/components/student/StudentGuidedStepPanel.tsx`
- Import `useState`; state `sheetSnap: 'peek'|'half'|'full'` mặc định `'half'`
  (`:81`), `cycleSheetSnap` (`:82`), nhãn nút theo nấc kế tiếp (`:85–88`).
- Aside: bỏ `top-[56px]`, chiều cao theo nấc — `h-12` (48 px) / `h-[45dvh]` /
  `h-[85dvh]` (`:159`); desktop giữ `lg:static lg:w-[305px] lg:h-full`.
- Tay cầm bottom sheet (chỉ mobile, `lg:hidden`): thanh grip 40×6 px, bấm để
  đổi nấc 45% → 85% → 48 px → 45%, `aria-label`/`title` theo nấc kế tiếp
  (`layout.sheetHalf/sheetFull/sheetPeek`).
- Nấc peek: nội dung + nút "Tiếp theo" ẩn trên mobile (`max-lg:hidden`),
  chỉ còn tay cầm — phòng thí nghiệm luôn thấy được phía trên.
- Chuỗi mới đều qua `t()` (verify-i18n (N3) chỉ cho phép 'Bước' trong file này).

### Script kiểm định mới `scripts/verify-vong19-layout.ts` (302 dòng)
- (A) Logic thuần OverlayStack (57 check): chuyển trạng thái (mặc định/kéo/
  nối dây/kẹt 3 fail/kẹt 30 s/đọc/đo/xong bước + hết hạn 6 s + thứ tự ưu tiên
  reading > measuring > dragging > stuck > done-step); hàng đợi Z2 (thứ tự
  đầy đủ lỗi>wire>dock>Eureka>toast-success>toast-info, ổn định cùng mức,
  rỗng → null); cap 6 nhãn (11 → 6, chọn/hover/đồng hồ số luôn giữ, gần
  camera giữ — xa cắt, thứ tự chọn đầu/hover hai); toast TTL (4 s/8 s) +
  tối đa 2; prefs round-trip + JSON hỏng → mặc định + storage null + ghi
  lỗi không throw.
- (B) Nối dây tĩnh (31 check): OverlayStack tồn tại, card pill/done-step,
  slot Z2 duy nhất, cap nhãn, kính lúp chỉ giữ nhãn vật đo, nhãn mờ khi kéo,
  tia mờ khi kéo (mở/tắt), nút ẩn tất cả + phím H, guide collapsed theo
  trạng thái, Neural mở → pill, kính lúp mở → scene summary thu, modal điểm
  thu nhỏ, viewport nhận toasts, App hàng đợi toast + tự tắt + không còn
  toast góc dưới-phải + truyền toasts + 3 modal onMinimize, chip xAPI,
  mini camera 96×72, bottom sheet 45%/85%/48 px + không còn `top-[56px]`,
  4 modal có `onMinimize`.
- (C) i18n (16 check): 21 key `layout.*` + 3 key `guide.pill*` có ở cả vi+en;
  placeholder khớp (`moreQueued {n}`, `xapiChip {q,s}`, `xapiChipFail {f}`,
  `modalMinimized {title}`, `doneStepPill {from,to,title}`).

### Sửa script cũ do dời vị trí (không đổi hành vi)
- `scripts/verify-vong6-intl.ts`: check "toast có role=status + aria-live=
  polite" đổi từ `App.tsx` sang `LabViewport3D.tsx` — toast vẫn giữ nguyên
  thuộc tính WCAG, chỉ đổi file render (theo §8 acceptance). Kết quả 33
  PASSED + 1 FAILED → **34 PASSED, 0 FAILED**.

## Checkpoint cuối (2026-11-27)
- `npx tsc --noEmit`: **exit 0**.
- `npm run build`: **exit 0** (built 2,96 s).
- Toàn bộ script verify: **57/57 exit 0** (56 cũ + `verify-vong19-layout.ts`
  mới: **104 PASSED, 0 FAILED**).
- Battery: **2.195 PASS, 0 FAIL** (mốc Vòng 18: 2.090 + 104 script mới + 1
  check Vòng 6 từ FAIL → PASS; verify-i18n giữ nguyên 256 PASSED / 2 SKIPPED).
- Chunk chính: `dist/assets/index-CFMhJEz1.js` = **971.285 B** (trần 1.048.576 B;
  biên **77.291 B**; +1.376 B so với Vòng 18).

## Phần chỉ kiểm được bằng mắt sau merge (chưa kiểm bằng tool)
- Độ gọn thực tế trên màn hình thật: pill hướng dẫn 1 dòng có che mất nút
  nào ở cột trái không; slot Z2 có bị tràn khi lỗi + wire + dock cùng chờ;
  chip xAPI 32 px có đủ đọc ở zoom thường; mini preview camera 96×72 có
  đủ thấy tay không.
- Bottom sheet mobile: cảm giác kéo/bấm đổi nấc trên màn hình cảm ứng thật;
  nấc 48 px có đủ cao để bấm lại không; nội dung panel ở 45% có cuộn được
  hết 5 bước không.
- Hành vi nhấp nháy rảnh (1 lần sau 5–10 s) và pill "✓ Bước k xong" tự ẩn
  sau 6 s — đúng nhịp, không gây khó chịu.
- Tia neural mờ 50% khi kéo: có đủ thấy để định hướng nhưng không át vật
  đang kéo.
- Trạng thái `annotationsHidden` (phím H): nhãn/tia ẩn hết, không còn sót
  nhãn nào ở góc khuất.

## Lưu ý đã biết
- Hai nơi ghi `ol3d_annotations_v1` (LabViewport3D lưu toàn bộ object prefs;
  XapiPanel/HandCameraPanel load+merge+save) có thể ghi đè lẫn nhau nếu
  bật/tắt đồng thời — chấp nhận, hiếm gặp trong thực tế.
- Vùng trung tâm Z0: không panel/pill/banner/toast nào được vào giữa — đã
  kiểm bằng nối dây tĩnh (slot Z2 + pill đều ở biên), cần soi lại bằng mắt
  trên màn hình thật sau merge.
- Không chạm `public/hand-tracking/`, `openlab3d-scorm-2.5.0.zip`,
  `WF0708_NEW_BLOCK.ts.txt`; không chạy git/push/merge (Vòng 19 chỉ local).
