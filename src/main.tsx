import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const BOOT_TIMEOUT_MS = 2500;
const BOOT_FILES: Array<{ file: string; apiPath: string; storageKey: string; unwrapDocument?: boolean }> = [
  { file: 'landing-copy.json', apiPath: '/api/landing-copy', storageKey: 'weekly_ai_tools_landing_copy_v1' },
  { file: 'page-layout.json', apiPath: '/api/page-layout', storageKey: 'weekly_ai_tools_page_builder_layout_v1' },
  { file: 'section2-sales-letter.json', apiPath: '/api/section2-sales-letter', storageKey: 'weekly_ai_tools_section2_sales_letter_v1', unwrapDocument: true },
  { file: 'visual-editor-published.json', apiPath: '/api/visual-editor/published', storageKey: 'weekly_ai_tools_visual_editor_published_v1' },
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
    const looksLikeJson = (res: Response): boolean => {
      const ct = res.headers.get('content-type') || '';
      return res.ok && ct.includes('json');
    };
    BOOT_FILES.forEach(({ file, apiPath, storageKey, unwrapDocument }) => {
      const stashFor = (payload: unknown) => {
        let finalPayload: unknown = payload;
        if (unwrapDocument && finalPayload && typeof finalPayload === 'object' && (finalPayload as { document?: unknown }).document) {
          finalPayload = (finalPayload as { document: unknown }).document;
        }
        try {
          window.localStorage.setItem(storageKey, JSON.stringify(finalPayload));
        } catch {}
      };
      const fetchJson = (target: string): Promise<void> =>
        fetch(target, { cache: 'no-store' }).then((res) => {
          if (!looksLikeJson(res)) throw new Error('miss');
          return res.json() as Promise<unknown>;
        }).then(stashFor);
      fetchJson(apiPath).catch(() => fetchJson(`/static-api/${file}`).catch(() => {})).finally(() => {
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
