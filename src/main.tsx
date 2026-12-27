import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
// Đợt 3A: CSS KaTeX nạp lười cùng KaTeX trong MathFormula.
import { LanguageProvider } from './i18n/LanguageContext.tsx';

// Vòng 7 (D): nối shim SCORM RTE — chỉ kích hoạt khi chạy trong LMS thật
// (window.API_1484_11); không có API thì trả { installed: false }, không làm gì.
// Import động để shim không nằm trong chunk chính (chỉ cần khi có LMS).
import('./packaging/scormRteShim')
  .then((m) => m.installScormRteShim())
  .catch(() => {
    /* Shim là tính năng tùy chọn — lỗi tải không được vỡ app. */
  });

createRoot(document.getElementById('root')!).render(
  <LanguageProvider>
    <App />
  </LanguageProvider>,
);
