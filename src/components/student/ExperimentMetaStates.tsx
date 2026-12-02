/**
 * Vòng 9 (3) — Trạng thái lần sơn đầu của header thí nghiệm (pure, không phụ
 * thuộc bảng i18n hay KaTeX — file này KHÔNG import MathFormula để script
 * kiểm định render thử được bằng tsx trong Node).
 */
import React from 'react';

/**
 * Skeleton lần sơn đầu: khung tiêu đề + 5 hàng bước mờ nhấp nháy, thay cho
 * select + danh sách bước khi catalogMeta chưa tải xong. Chuỗi song ngữ
 * hard-code tĩnh. animate-pulse tắt khi prefers-reduced-motion.
 */
export function ExperimentStepsSkeleton({ isDarkMode = false }: { isDarkMode?: boolean }) {
  const bar = isDarkMode ? 'bg-[#10223D]' : 'bg-[#CFE2FA]';
  return (
    <div role="status" aria-live="polite" className="py-2.5 space-y-2.5">
      <p className={`text-[13px] font-bold ${isDarkMode ? 'text-[#A8BCD5]' : 'text-[#152E4D]'}`}>
        Đang tải bài thí nghiệm… / Loading experiment…
      </p>
      <div aria-hidden="true" className="space-y-2">
        <div className={`h-9 rounded-[8px] animate-pulse motion-reduce:animate-none ${bar}`} />
        {[1, 2, 3, 4, 5].map((n) => (
          <div
            key={n}
            className={`w-full p-2.5 rounded-[10px] flex items-start gap-2.5 border-[1.5px] animate-pulse motion-reduce:animate-none ${
              isDarkMode ? 'bg-[#050B18]/75 border-[#41D9F5]/20' : 'bg-white border-[#9BBBE0]'
            }`}
          >
            <span className={`w-6.5 h-6.5 rounded-full shrink-0 mt-0.5 ${bar}`} />
            <span className="min-w-0 flex-1 space-y-2 py-1">
              <span className={`block h-3.5 rounded w-3/4 ${bar}`} />
              <span className={`block h-3 rounded w-full ${bar}`} />
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Banner lỗi tải catalogMeta (pure, song ngữ hard-code tĩnh).
 * Bàn demo 6 vật vẫn dùng được — chỉ danh sách bài là chưa tải xong.
 */
export function CatalogMetaErrorBanner({
  isDarkMode = false,
  onRetry,
}: {
  isDarkMode?: boolean;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className={`py-2.5 space-y-2 rounded-[10px] border-[1.5px] p-3 ${
        isDarkMode ? 'bg-[#050B18]/75 border-[#F87171]/60 text-[#E8F2FF]' : 'bg-white border-[#DC2626]/50 text-[#051630]'
      }`}
    >
      <p className="text-[13.5px] font-extrabold leading-snug">
        Không tải được danh sách bài thí nghiệm — kiểm tra mạng rồi thử lại
      </p>
      <p className={`text-[12.5px] leading-snug ${isDarkMode ? 'text-[#A8BCD5]' : 'text-[#152E4D]'}`}>
        Couldn&apos;t load the experiment list — check your connection and try again. Bàn demo vẫn dùng được.
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-1 py-2 px-4 rounded-[8px] bg-[#1D63E8] hover:bg-[#1552C7] text-white font-extrabold text-[13.5px] cursor-pointer"
        >
          Thử lại / Retry
        </button>
      )}
    </div>
  );
}

/**
 * Vòng 44 (PHM) — Banner cảnh báo khi nạp thư viện dụng cụ lỗi (pure, song
 * ngữ hard-code tĩnh, cùng quy ước với CatalogMetaErrorBanner ở trên).
 * Nhận đúng hình dạng `HtmlLibraryLoadFailure` (khai báo ở
 * `HtmlEquipmentModuleRegistry.ts`) nhưng KHÔNG import type từ đó để file
 * này giữ tính pure, render thử được bằng tsx trong Node. Hiển thị tối đa
 * 5 mục lỗi + dòng "+N mục khác". Không có nút thử lại trong vòng này
 * (xem doc V44 §5).
 */
export function LibraryLoadWarningBanner({
  failures,
  isDarkMode = false,
}: {
  failures: Array<{ kind: 'index' | 'module'; assetId?: string; status?: number }>;
  isDarkMode?: boolean;
}) {
  if (failures.length === 0) return null;
  const shown = failures.slice(0, 5);
  const rest = failures.length - shown.length;
  const indexFailed = failures.some((f) => f.kind === 'index');
  return (
    <div
      role="alert"
      className={`py-2.5 space-y-2 rounded-[10px] border-[1.5px] p-3 ${
        isDarkMode ? 'bg-[#050B18]/75 border-[#F59E0B]/60 text-[#E8F2FF]' : 'bg-white border-[#D97706]/50 text-[#051630]'
      }`}
    >
      <p className="text-[13.5px] font-extrabold leading-snug">
        Không tải được một phần thư viện dụng cụ — kiểm tra mạng rồi tải lại trang
      </p>
      <p className={`text-[12.5px] leading-snug ${isDarkMode ? 'text-[#A8BCD5]' : 'text-[#152E4D]'}`}>
        Couldn&apos;t load part of the equipment library — check your connection and reload the page.
      </p>
      <ul className={`text-[12.5px] leading-snug space-y-0.5 list-disc pl-4 ${isDarkMode ? 'text-[#A8BCD5]' : 'text-[#152E4D]'}`}>
        {indexFailed && (
          <li>
            Danh sách thư viện (library-index.json) chưa tải được — các module thư viện chưa có.
          </li>
        )}
        {shown
          .filter((f) => f.kind === 'module')
          .map((f) => (
            <li key={f.assetId ?? 'module'}>
              Module {f.assetId ?? 'không rõ mã'}
              {typeof f.status === 'number' ? ` (HTTP ${f.status})` : ''} chưa tải được.
            </li>
          ))}
        {rest > 0 && <li>…và {rest} mục khác chưa tải được.</li>}
      </ul>
      <p className={`text-[12.5px] leading-snug ${isDarkMode ? 'text-[#A8BCD5]' : 'text-[#152E4D]'}`}>
        Các dụng cụ có sẵn trong phòng thí nghiệm vẫn dùng được. / The built-in lab equipment still works.
      </p>
    </div>
  );
}
