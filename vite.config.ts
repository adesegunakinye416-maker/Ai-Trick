import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(({ command }) => {
  const rootDir = import.meta.dirname;
  return {
    define:
      command === 'build'
        ? { 'process.env.NODE_ENV': JSON.stringify('production') }
        : undefined,
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(rootDir, 'dist');
          const srcAssets = path.resolve(rootDir, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      // Emits sanitized public JSON snapshots into dist/static-api/ so static
      // hosts like Netlify (without server.ts) still serve the latest edits.
      {
        name: 'emit-static-site-snapshots',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(rootDir, 'dist');
          const outDir = path.resolve(distDir, 'static-api');
          if (!fs.existsSync(distDir)) return;
          fs.mkdirSync(outDir, { recursive: true });

          const readJson = (fileName: string): Record<string, unknown> | null => {
            const fullPath = path.resolve(rootDir, fileName);
            if (!fs.existsSync(fullPath)) return null;
            try {
              return JSON.parse(fs.readFileSync(fullPath, 'utf8')) as Record<string, unknown>;
            } catch {
              return null;
            }
          };

          const copyJson = (srcFile: string, outFile: string) => {
            const data = readJson(srcFile);
            if (!data) return;
            fs.writeFileSync(path.resolve(outDir, outFile), JSON.stringify(data), 'utf8');
          };

          copyJson('landing-copy-overrides.json', 'landing-copy.json');
          copyJson('page-layout.json', 'page-layout.json');
          copyJson('visual-editor-published.json', 'visual-editor-published.json');

          const section2 = readJson('section2-sales-letter.json');
          if (section2) {
            fs.writeFileSync(
              path.resolve(outDir, 'section2-sales-letter.json'),
              JSON.stringify({ saved: true, document: section2 }),
              'utf8'
            );
          }

          const assignmentsCache = readJson('section-assignments-cache.json');
          if (assignmentsCache && typeof assignmentsCache.assignments === 'object' && assignmentsCache.assignments !== null) {
            const sanitizedAssignments: Record<string, Record<string, unknown>> = {};
            for (const [slotId, rec] of Object.entries(assignmentsCache.assignments as Record<string, unknown>)) {
              if (!rec || typeof rec !== 'object') continue;
              const { updatedByUid: _omitted, ...publicRec } = rec as Record<string, unknown>;
              sanitizedAssignments[slotId] = publicRec;
            }
            fs.writeFileSync(
              path.resolve(outDir, 'section-assignments.json'),
              JSON.stringify({
                assignments: sanitizedAssignments,
                fetchedAt: assignmentsCache.fetchedAt ?? Date.now(),
                deletedSlots: Array.isArray(assignmentsCache.deletedSlots) ? assignmentsCache.deletedSlots : [],
              }),
              'utf8'
            );
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(rootDir, '.'),
      },
    },
    build: {
      target: 'es2020',
      cssCodeSplit: true,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (
              id.includes('/react/') ||
              id.includes('/react-dom/') ||
              id.includes('/scheduler/')
            ) {
              return 'vendor-react';
            }
            if (id.includes('/@firebase/auth') || id.includes('/firebase/auth')) {
              return 'vendor-firebase-auth';
            }
            if (
              id.includes('/@firebase/firestore') ||
              id.includes('/firebase/firestore')
            ) {
              return 'vendor-firebase-firestore';
            }
            if (id.includes('/firebase/') || id.includes('/@firebase/')) {
              return 'vendor-firebase-core';
            }
            if (id.includes('/lucide-react/')) {
              return 'vendor-icons';
            }
            return undefined;
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
