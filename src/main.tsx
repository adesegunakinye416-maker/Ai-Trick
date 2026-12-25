import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const BOOT_TIMEOUT_MS = 2500;
const BOOT_FILES: Array<{ file: string; storageKey: string; unwrapDocument?: boolean }> = [
  { file: 'landing-copy.json', storageKey: 'weekly_ai_tools_landing_copy_v1' },
  { file: 'page-layout.json', storageKey: 'weekly_ai_tools_page_builder_layout_v1' },
  { file: 'section2-sales-letter.json', storageKey: 'weekly_ai_tools_section2_sales_letter_v1', unwrapDocument: true },
  { file: 'visual-editor-published.json', storageKey: 'weekly_ai_tools_visual_editor_published_v1' },
];

function preloadBootContent(): Promise<void> {
  return new Promise<void>((resolve) => {
    let pending = BOOT_FILES.length;
    if (pending === 0 || typeof window === 'undefined') {
      resolve();
      return;
    }
    let settled = false;
    const finish = () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    };
    const timer = window.setTimeout(finish, BOOT_TIMEOUT_MS);
    BOOT_FILES.forEach(({ file, storageKey, unwrapDocument }) => {
      fetch(`/static-api/${file}`, { cache: 'no-store' })
        .then((res) => {
          if (!res.ok) throw new Error('bad status');
          return res.json();
        })
        .then((payload) => {
          if (unwrapDocument && payload && typeof payload === 'object' && payload.document) {
            payload = payload.document;
          }
          try {
            window.localStorage.setItem(storageKey, JSON.stringify(payload));
          } catch {}
        })
        .catch(() => {})
        .finally(() => {
          pending -= 1;
          if (pending <= 0) {
            window.clearTimeout(timer);
            finish();
          }
        });
    });
  });
}

preloadBootContent().then(() => {
  createRoot(document.getElementById('root')!).render(<App />);
});
