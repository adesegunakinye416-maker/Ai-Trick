import assert from 'node:assert/strict';
import test from 'node:test';
import { fetchContentJsonWithStaticFallback } from './staticContentFallback';

function makeResponse(body: string, status: number, contentType: string): Response {
  return new Response(body, {
    status,
    headers: { 'content-type': contentType },
  });
}

test('fetchContentJsonWithStaticFallback returns live API JSON when available', async () => {
  const calls: string[] = [];
  const data = await fetchContentJsonWithStaticFallback<{ ok: boolean; source: string }>(
    '/api/landing-copy',
    '/static-api/landing-copy.json',
    undefined,
    async (input) => {
      calls.push(String(input));
      return makeResponse(JSON.stringify({ ok: true, source: 'api' }), 200, 'application/json');
    }
  );
  assert.deepEqual(data, { ok: true, source: 'api' });
  assert.deepEqual(calls, ['/api/landing-copy']);
});

test('fetchContentJsonWithStaticFallback falls back on HTTP 404 from static host', async () => {
  const calls: string[] = [];
  const data = await fetchContentJsonWithStaticFallback<{ source: string }>(
    '/api/page-layout',
    '/static-api/page-layout.json',
    undefined,
    async (input) => {
      const url = String(input);
      calls.push(url);
      if (url.startsWith('/api/')) {
        return makeResponse('Not Found', 404, 'text/plain');
      }
      return makeResponse(JSON.stringify({ source: 'static' }), 200, 'application/json; charset=utf-8');
    }
  );
  assert.deepEqual(data, { source: 'static' });
  assert.deepEqual(calls, ['/api/page-layout', '/static-api/page-layout.json']);
});

test('fetchContentJsonWithStaticFallback falls back when Netlify SPA redirect returns HTTP 200 HTML', async () => {
  const calls: string[] = [];
  const data = await fetchContentJsonWithStaticFallback<{ saved: boolean }>(
    '/api/section2-sales-letter',
    '/static-api/section2-sales-letter.json',
    undefined,
    async (input) => {
      const url = String(input);
      calls.push(url);
      if (url.startsWith('/api/')) {
        return makeResponse('<!doctype html><html></html>', 200, 'text/html; charset=utf-8');
      }
      return makeResponse(JSON.stringify({ saved: true }), 200, 'application/json');
    }
  );
  assert.deepEqual(data, { saved: true });
  assert.deepEqual(calls, ['/api/section2-sales-letter', '/static-api/section2-sales-letter.json']);
});

test('fetchContentJsonWithStaticFallback returns null when both endpoints fail or return HTML', async () => {
  const data = await fetchContentJsonWithStaticFallback(
    '/api/visual-editor/published',
    '/static-api/visual-editor-published.json',
    undefined,
    async () => makeResponse('<!doctype html><html></html>', 200, 'text/html')
  );
  assert.equal(data, null);
});
