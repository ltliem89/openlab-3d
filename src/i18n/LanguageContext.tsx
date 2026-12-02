/**
 * Vong 7 (C) — Co che i18n khong thu vien.
 *
 *  - LanguageProvider (React context) boc <App /> o src/main.tsx.
 *  - Ngon ngu luu localStorage key `ol3d_language_v1` (theo quy uoc ol3d_*_v1),
 *    mac dinh 'vi'.
 *  - useLanguage() tra { lang, t, setLang }. Doi ngon ngu re-render ngay,
 *    khong can reload (lang la React state).
 *  - t(key, params): tra key, thieu key thi fallback ve vi + console.warn
 *    o dev, khong bao gio render chuoi rong (thieu ca o vi thi tra chinh key).
 *  - Gia tri dong dung placeholder {name} / {p0}.., khong noi chuoi dich.
 *  - So/ngay dung Intl.NumberFormat('vi-VN' | 'en-US') qua
 *    formatLocalizedNumber (measurementDisplay.ts dung ham nay).
 */
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { STRINGS_VI } from './vi';
// Vòng 9 (3): đo thời gian tải bảng ngôn ngữ ở lần sơn đầu.
import { recordLoadTiming } from '../three-runtime/perfStats';
// Vòng 7 (A) + Vòng 8 (sửa chunk vượt trần): CẢ HAI bảng đều KHÔNG import tĩnh
// — vi.ts (~70 KB) và en.ts chỉ tải bằng dynamic import, để chunk chính
// < 1 MB. Trước Vòng 8 chỉ en lazy; sau khi tách i18n bước (3)–(4), bảng vi
// phình tới 1462 key và đẩy chunk chính vượt trần 29.199 byte nên vi cũng
// phải lazy. LanguageProvider chỉ render children khi bảng của ngôn ngữ hiện
// tại đã tải xong (fallback là spinner không chữ, không flash key thô).
// translate() fallback về vi khi bảng en chưa tải xong (không bao giờ render
// chuỗi rỗng); khi chưa có bảng nào thì trả chính key.

export type Lang = 'vi' | 'en';

export const LANGUAGE_STORAGE_KEY = 'ol3d_language_v1';
export const DEFAULT_LANGUAGE: Lang = 'vi';
export const SUPPORTED_LANGUAGES: readonly Lang[] = ['vi', 'en'];

/** Locale Intl tuong ung moi ngon ngu. */
export const LOCALE_BY_LANG: Record<Lang, string> = {
  vi: 'vi-VN',
  en: 'en-US',
};

export type StringParams = Record<string, number | string | undefined>;
export type TranslateFn = (key: string, params?: StringParams) => string;

type StringsTable = typeof STRINGS_VI;

/** Bảng tiếng Việt / tiếng Anh, tải lười khi cần (xem ghi chú đầu file). */
let viTable: StringsTable | null = null;
let viTablePromise: Promise<StringsTable> | null = null;
let enTable: StringsTable | null = null;
let enTablePromise: Promise<StringsTable> | null = null;

/**
 * Tải bảng tiếng Việt (dynamic import, cache 1 lần). Dùng cho test/script
 * cần translate('vi', ...) đồng bộ sau khi await.
 */
export function ensureViTableLoaded(): Promise<StringsTable> {
  if (viTable) return Promise.resolve(viTable);
  if (!viTablePromise) {
    const start = performance.now();
    viTablePromise = import('./vi').then((m) => {
      viTable = m.STRINGS_VI as unknown as StringsTable;
      // Vòng 9 (3): đo thời gian tải thật (hiện trong PerfHud ?perf=1).
      recordLoadTiming('i18n vi', performance.now() - start);
      return viTable;
    });
  }
  return viTablePromise;
}

/**
 * Vòng 9 (3): reset promise để thử lại sau khi dynamic import lỗi (không xóa
 * bảng đã tải thành công — bảng null thì promise null là đủ để tải lại).
 */
export function resetLanguageTableForRetry(lang: Lang): void {
  if (lang === 'vi') viTablePromise = null;
  else enTablePromise = null;
}

/**
 * Tải bảng tiếng Anh (dynamic import, cache 1 lần). Dùng cho test/script
 * cần translate('en', ...) đồng bộ sau khi await.
 */
export function ensureEnTableLoaded(): Promise<StringsTable> {
  if (enTable) return Promise.resolve(enTable);
  if (!enTablePromise) {
    const start = performance.now();
    enTablePromise = import('./en').then((m) => {
      enTable = m.STRINGS_EN as unknown as StringsTable;
      // Vòng 9 (3): đo thời gian tải thật (hiện trong PerfHud ?perf=1).
      recordLoadTiming('i18n en', performance.now() - start);
      return enTable;
    });
  }
  return enTablePromise;
}

function lookupIn(table: StringsTable, key: string): string | undefined {
  let node: unknown = table;
  for (const part of key.split('.')) {
    if (node === null || typeof node !== 'object') return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === 'string' ? node : undefined;
}

function isDevEnvironment(): boolean {
  try {
    const meta = import.meta as unknown as { env?: { DEV?: boolean } };
    return meta.env?.DEV === true;
  } catch {
    return false;
  }
}

/** Ham dich thuan (khong React) — dung duoc trong script kiem dinh. */
export function translate(lang: Lang, key: string, params?: StringParams): string {
  const table = lang === 'en' ? (enTable ?? viTable) : viTable;
  let value = table ? lookupIn(table as StringsTable, key) : undefined;
  if (value === undefined && lang !== 'vi' && viTable) {
    if (isDevEnvironment()) {
      console.warn(`[i18n] missing key "${key}" for lang "${lang}", falling back to vi`);
    }
    value = lookupIn(viTable, key);
  }
  if (value === undefined) {
    if (isDevEnvironment()) {
      console.warn(`[i18n] missing key "${key}" in all languages, rendering the key itself`);
    }
    return key;
  }
  if (!params) return value;
  return value.replace(/\{(\w+)\}/g, (match, name: string) => {
    const v = params[name];
    if (v === undefined) return match;
    // Vòng 11 (d): param số được format theo locale của ngôn ngữ đang
    // hiển thị (vi-VN: 24,5 / en-US: 24.5). useGrouping: false là BẮT
    // BUỘC — không có nó, param nguyên 1450/2026 sẽ render "1.450"/
    // "2.026" (vi) là sai. minimumFractionDigits: 0 để 1 → "1", 800 →
    // "800". Giới hạn: param cần > 2 chữ số thập phân thì tiếp tục
    // truyền chuỗi định dạng sẵn (escape hatch hiện tại, không phá).
    if (typeof v === 'number') {
      return new Intl.NumberFormat(LOCALE_BY_LANG[lang], {
        useGrouping: false,
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      }).format(v);
    }
    return String(v);
  });
}

/** Dinh dang so theo locale, du `decimals` chu so thap phan. */
export function formatLocalizedNumber(
  value: number,
  decimals: number,
  lang: Lang = 'vi',
): string {
  return new Intl.NumberFormat(LOCALE_BY_LANG[lang], {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export interface LanguageContextValue {
  lang: Lang;
  t: TranslateFn;
  setLang: (lang: Lang) => void;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({
  children,
  initialLang,
}: {
  children: React.ReactNode;
  /** Chi dung cho test: uu tien hon localStorage. */
  initialLang?: Lang;
}) {
  const [lang, setLangState] = useState<Lang>(() => {
    if (initialLang && SUPPORTED_LANGUAGES.includes(initialLang)) return initialLang;
    try {
      const saved =
        typeof window !== 'undefined'
          ? window.localStorage.getItem(LANGUAGE_STORAGE_KEY)
          : null;
      if (saved === 'vi' || saved === 'en') return saved;
    } catch {
      // localStorage khong dung duoc (vd SSR/test): dung mac dinh.
    }
    return DEFAULT_LANGUAGE;
  });
  // Vòng 7 (A) + Vòng 8: đếm phiên bản bảng ngôn ngữ — tăng khi dynamic import
  // xong để re-render (t() khi đó mới đọc được chuỗi đích thay vì fallback).
  const [tablesVersion, setTablesVersion] = useState(0);
  // Vòng 9 (3): lỗi tải bảng ngôn ngữ — hiện thẻ lỗi + nút thử lại thay vì
  // spinner vô hạn. retryCount để effect chạy lại khi bấm "Thử lại".
  const [loadError, setLoadError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  useEffect(() => {
    const ready = lang === 'en' ? enTable !== null : viTable !== null;
    if (ready) return;
    let cancelled = false;
    const load =
      lang === 'en' ? ensureEnTableLoaded() : ensureViTableLoaded();
    load
      .then(() => {
        if (!cancelled) setTablesVersion((v) => v + 1);
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [lang, retryCount]);

  // Vòng 9 (3): thử lại không tải lại trang — reset promise bị reject rồi tải lại.
  const retryLoadTable = useCallback(() => {
    resetLanguageTableForRetry(lang);
    setLoadError(false);
    setRetryCount((c) => c + 1);
  }, [lang]);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, next);
    } catch {
      // Bo qua khi khong ghi duoc localStorage.
    }
  }, []);

  const t = useCallback<TranslateFn>(
    (key, params) => translate(lang, key, params),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lang, tablesVersion],
  );

  const value = useMemo<LanguageContextValue>(
    () => ({ lang, t, setLang }),
    [lang, t, setLang],
  );

  // Vòng 8: chưa có bảng của ngôn ngữ hiện tại thì chưa render children
  // (tránh flash key thô như 'nav.section.labRoom' ở lần sơn đầu).
  // Vòng 9 (3): spinner CÓ chữ song ngữ (hard-code tĩnh — bảng i18n chưa tải
  // nên không dùng t()), role="status" + aria-live để trình đọc màn hình đọc
  // được; aria-hidden chỉ đặt trên vòng xoay trang trí. prefers-reduced-motion
  // thì dừng animation xoay. Lỗi tải → thẻ lỗi + nút thử lại (không spinner
  // vô hạn).
  const tableReady = lang === 'en' ? enTable !== null : viTable !== null;
  if (!tableReady) {
    if (loadError) {
      return (
        <LanguageLoadErrorCard
          onRetry={retryLoadTable}
          onReload={() => window.location.reload()}
        />
      );
    }
    return (
      <div
        role="status"
        aria-live="polite"
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 16,
          minHeight: '100vh',
          background: '#0B1930',
          color: '#E8F2FF',
          fontFamily: 'system-ui, sans-serif',
          textAlign: 'center',
          padding: 24,
        }}
      >
        <div
          aria-hidden="true"
          className="ol3d-spinner"
          style={{
            width: 36,
            height: 36,
            borderRadius: '50%',
            border: '3px solid #38BDF8',
            borderTopColor: 'transparent',
            animation: 'ol3d-spin 0.8s linear infinite',
          }}
        />
        <p style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>
          Đang tải phòng thí nghiệm…
        </p>
        <p style={{ margin: 0, fontSize: 13, color: '#94A3B8' }}>
          Loading lab…
        </p>
        <style>{`@keyframes ol3d-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .ol3d-spinner { animation: none !important; } }`}</style>
      </div>
    );
  }

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

/**
 * Vòng 9 (3) — Thẻ lỗi tải bảng ngôn ngữ (pure, không dùng t() vì bảng chưa
 * có). Chuỗi song ngữ hard-code tĩnh. Export để script kiểm định render thử.
 */
export function LanguageLoadErrorCard({
  onRetry,
  onReload,
}: {
  onRetry: () => void;
  onReload: () => void;
}) {
  const btn: React.CSSProperties = {
    padding: '10px 18px',
    borderRadius: 8,
    border: '1px solid #38BDF8',
    background: '#1D63E8',
    color: '#fff',
    fontSize: 14,
    fontWeight: 700,
    cursor: 'pointer',
  };
  const btnGhost: React.CSSProperties = { ...btn, background: 'transparent' };
  return (
    <div
      role="alert"
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
        minHeight: '100vh',
        background: '#0B1930',
        color: '#E8F2FF',
        fontFamily: 'system-ui, sans-serif',
        textAlign: 'center',
        padding: 24,
      }}
    >
      <p style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>
        Không tải được dữ liệu ngôn ngữ — kiểm tra mạng rồi thử lại
      </p>
      <p style={{ margin: 0, fontSize: 13, color: '#94A3B8' }}>
        Couldn&apos;t load language data — check your connection and try again
      </p>
      <div style={{ display: 'flex', gap: 12, marginTop: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
        <button type="button" onClick={onRetry} style={btn}>
          Thử lại không tải lại trang
        </button>
        <button type="button" onClick={onReload} style={btnGhost}>
          Tải lại trang
        </button>
      </div>
    </div>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used inside <LanguageProvider>');
  }
  return ctx;
}
