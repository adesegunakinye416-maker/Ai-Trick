import { getStore } from '@netlify/blobs';

export const config = { path: '/api/*' };

const STORE_NAME = 'site-content';

function jsonRes(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...extra },
  });
}

function notFound(message = 'Not available on this host.') {
  return jsonRes({ error: message }, 404);
}

function denied() {
  return jsonRes({ error: 'Invalid request origin.' }, 403);
}

function authRequired() {
  return jsonRes(
    { error: 'Authentication required. Please sign in to the Admin Dashboard.' },
    401
  );
}

function sameOriginOrCustom(request, url) {
  const requestedWith = request.headers.get('x-requested-with');
  if (requestedWith && requestedWith.trim().length > 0) return true;
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const forwarded = (request.headers.get('x-forwarded-host') || '')
      .split(',')[0]
      .trim();
    const expectedHost = (forwarded || url.host || '').toLowerCase();
    return Boolean(expectedHost && originHost === expectedHost);
  } catch {
    return false;
  }
}

function isAdminWorkspace(request) {
  const header = request.headers.get('x-admin-workspace');
  return typeof header === 'string' && header.trim() === 'active';
}

function guardAdmin(request, url) {
  return isAdminWorkspace(request) && sameOriginOrCustom(request, url);
}

async function readStore(key) {
  try {
    const store = getStore({ name: STORE_NAME });
    return (await store.get(key, { type: 'json' })) ?? null;
  } catch {
    return null;
  }
}

async function writeStore(key, value) {
  const store = getStore({ name: STORE_NAME });
  await store.setJSON(key, value);
}

async function deleteStore(key) {
  try {
    const store = getStore({ name: STORE_NAME });
    await store.delete(key);
  } catch {}
}

async function readBody(request) {
  try {
    const text = await request.text();
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}

function normalizeEndpoint(pathname) {
  let p = pathname || '/';
  const fnPrefix = '/.netlify/functions/api';
  if (p.startsWith(fnPrefix)) p = p.slice(fnPrefix.length);
  if (p.startsWith('/api')) p = p.slice('/api'.length);
  p = p.split('?')[0];
  p = p.replace(/\/+$/, '');
  return p || '/';
}

const PUBLIC_CACHE = {
  'Cache-Control': 'public, max-age=15, stale-while-revalidate=60',
};
const NO_STORE = { 'Cache-Control': 'no-store' };

async function getSimple(key, requiredKeys) {
  const rec = await readStore(key);
  if (!rec || typeof rec !== 'object') return notFound('No content saved yet.');
  for (const k of requiredKeys) {
    if (!(k in rec)) return notFound('No content saved yet.');
  }
  return jsonRes(rec, 200, PUBLIC_CACHE);
}

async function postSimple(request, url, key, requiredKeys, build) {
  if (!guardAdmin(request, url)) return denied();
  const body = await readBody(request);
  if (!body || typeof body !== 'object') {
    return jsonRes({ error: 'Invalid payload.' }, 400);
  }
  for (const k of requiredKeys) {
    if (!(k in body)) return jsonRes({ error: 'Missing field: ' + k }, 400);
  }
  const now = Date.now();
  const saved = build(body, now);
  await writeStore(key, saved);
  return jsonRes(saved, 200);
}

function mergeAssignments(existing, rawAssignments, deletedSlotIds, now) {
  let assignments = {};
  if (existing && existing.assignments && typeof existing.assignments === 'object') {
    assignments = { ...existing.assignments };
  }
  const deleted = Array.isArray(deletedSlotIds) ? deletedSlotIds : [];
  for (const rawId of deleted) {
    if (typeof rawId === 'string' && rawId.trim()) {
      const cleanId = rawId.trim().slice(0, 128);
      delete assignments[cleanId];
    }
  }
  if (rawAssignments && typeof rawAssignments === 'object') {
    for (const [slotId, rec] of Object.entries(rawAssignments)) {
      if (!rec || typeof rec !== 'object') continue;
      const urlStr = typeof rec.secureUrl === 'string' ? rec.secureUrl : '';
      if (!urlStr || rec.visible === false || rec.resourceType === 'none') {
        delete assignments[slotId];
        continue;
      }
      if (!urlStr.startsWith('https://')) continue;
      assignments[slotId] = { ...rec, slotId, _localPublishAt: now };
    }
  }
  return assignments;
}

async function syncAssignments(request, url) {
  if (!guardAdmin(request, url)) return denied();
  const body = await readBody(request);
  if (!body || typeof body !== 'object') {
    return jsonRes({ error: 'Invalid payload.' }, 400);
  }
  const now = Date.now();
  const existing = await readStore('section-assignments');
  const assignments = mergeAssignments(
    existing,
    body.upserts && typeof body.upserts === 'object' ? body.upserts : null,
    Array.isArray(body.deletes) ? body.deletes : [],
    now
  );
  await writeStore('section-assignments', { assignments, fetchedAt: now });
  return jsonRes({ synced: true, assignments });
}

async function publish(request, url) {
  if (!guardAdmin(request, url)) return denied();
  const body = await readBody(request);
  if (!body || typeof body !== 'object') {
    return jsonRes({ error: 'Invalid payload.' }, 400);
  }
  const now = Date.now();
  const landingCopy = {
    overrides:
      body.copyOverrides && typeof body.copyOverrides === 'object'
        ? body.copyOverrides
        : {},
    updatedAt: now,
  };
  const pageLayout = {
    sections: Array.isArray(body.pageSections) ? body.pageSections : [],
    updatedAt: now,
  };
  const section2 =
    body.section2SalesLetter && typeof body.section2SalesLetter === 'object'
      ? { ...body.section2SalesLetter, isPublic: true, updatedAt: now }
      : null;
  const visualEditorMeta = {
    textStyles:
      body.textStyles && typeof body.textStyles === 'object'
        ? body.textStyles
        : {},
    mediaSettings:
      body.mediaSettings && typeof body.mediaSettings === 'object'
        ? body.mediaSettings
        : {},
    updatedAt: now,
  };

  const existing = await readStore('section-assignments');
  const assignments = mergeAssignments(
    existing,
    body.assignments,
    body.deletedSlotIds,
    now
  );

  await writeStore('landing-copy', landingCopy);
  await writeStore('page-layout', pageLayout);
  if (section2) await writeStore('section2-sales-letter', section2);
  await writeStore('visual-editor-published', visualEditorMeta);
  await writeStore('section-assignments', { assignments, fetchedAt: now });
  await deleteStore('visual-editor-draft');

  return jsonRes({
    published: true,
    updatedAt: now,
    landingCopy,
    pageLayout,
    section2SalesLetter: section2,
    visualEditorMeta,
    assignments,
  });
}

export default async (request) => {
  const url = new URL(request.url);
  const endpoint = normalizeEndpoint(url.pathname);
  const method = request.method.toUpperCase();
  const route = `${method} ${endpoint}`;

  try {
    switch (route) {
      case 'GET /landing-copy':
        return await getSimple('landing-copy', ['overrides']);
      case 'POST /landing-copy':
        return await postSimple(
          request,
          url,
          'landing-copy',
          ['overrides'],
          (b, now) => ({ overrides: b.overrides, updatedAt: now })
        );
      case 'GET /page-layout':
        return await getSimple('page-layout', ['sections']);
      case 'POST /page-layout':
        return await postSimple(
          request,
          url,
          'page-layout',
          ['sections'],
          (b, now) => ({ sections: b.sections, updatedAt: now })
        );
      case 'GET /section2-sales-letter': {
        const doc = await readStore('section2-sales-letter');
        if (!doc || typeof doc !== 'object') {
          return jsonRes({ saved: false, document: null }, 200, PUBLIC_CACHE);
        }
        return jsonRes({ saved: true, document: doc }, 200, PUBLIC_CACHE);
      }
      case 'POST /section2-sales-letter':
        return await postSimple(
          request,
          url,
          'section2-sales-letter',
          [],
          (b, now) => ({ ...b, isPublic: true, updatedAt: now })
        );
      case 'GET /section-assignments': {
        const rec = await readStore('section-assignments');
        if (!rec || !rec.assignments) {
          return notFound('No assignments published yet.');
        }
        return jsonRes(rec, 200, PUBLIC_CACHE);
      }
      case 'POST /section-assignments/sync':
        return await syncAssignments(request, url);
      case 'GET /visual-editor/published': {
        const meta = await readStore('visual-editor-published');
        if (!meta || typeof meta !== 'object') {
          return notFound('Nothing published yet.');
        }
        return jsonRes(meta, 200, PUBLIC_CACHE);
      }
      case 'GET /visual-editor/draft': {
        if (!isAdminWorkspace(request)) return authRequired();
        const draft = await readStore('visual-editor-draft');
        return jsonRes({ draft }, 200, NO_STORE);
      }
      case 'POST /visual-editor/draft': {
        if (!guardAdmin(request, url)) return denied();
        const body = await readBody(request);
        if (!body || typeof body !== 'object') {
          return jsonRes({ error: 'Invalid payload.' }, 400);
        }
        const now = Date.now();
        const draft = { ...body, updatedAt: now };
        await writeStore('visual-editor-draft', draft);
        return jsonRes({ draft }, 200, NO_STORE);
      }
      case 'DELETE /visual-editor/draft': {
        if (!guardAdmin(request, url)) return denied();
        await deleteStore('visual-editor-draft');
        return jsonRes({ cleared: true }, 200, NO_STORE);
      }
      case 'POST /visual-editor/publish':
        return await publish(request, url);
      case 'GET /cloudinary/status':
        return jsonRes(
          {
            configured: false,
            signedUploadReady: false,
            unsignedUploadReady: false,
            cloudName: null,
            apiKeyConfigured: false,
            apiSecretConfigured: false,
            uploadPreset: null,
            requiredEnvVars: [
              'CLOUDINARY_CLOUD_NAME',
              'CLOUDINARY_API_KEY',
              'CLOUDINARY_API_SECRET',
              'CLOUDINARY_UPLOAD_PRESET',
            ],
          },
          200,
          { 'Cache-Control': 'no-store' }
        );
      case 'GET /admin/media-library': {
        if (!isAdminWorkspace(request)) return authRequired();
        return jsonRes({ assets: [] }, 200, NO_STORE);
      }
      default:
        return notFound();
    }
  } catch (err) {
    return jsonRes(
      {
        error:
          'Server error: ' +
          (err && err.message ? err.message : 'unknown'),
      },
      500
    );
  }
};
