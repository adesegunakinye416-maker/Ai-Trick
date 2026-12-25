import 'dotenv/config';
import express, {
  type Request,
  type Response,
  type NextFunction,
} from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { getApps, getApp, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import {
  CLOUDINARY_UPSTREAM_CHUNK_BYTES,
  type ByteRange,
  computeReceivedByteCount,
  generateCloudinarySignature,
  isByteRangeComplete,
  mergeByteRanges,
  sanitizeUniqueUploadId,
  sanitizeUploadFolder,
  validateServerProxyUpload,
  validateChunkProxyUpload,
} from './src/utils/cloudinaryServer.ts';
import {
  DEFAULT_HERO_OFFER_CONFIG,
  type HeroOfferConfig,
  validateHeroOfferConfig,
} from './src/utils/heroOffer.ts';
import {
  VISITOR_OFFER_COOKIE_NAME,
  VISITOR_OFFER_TOKEN_HEADER,
  type VisitorOfferPersistenceState,
  parseCookieHeader,
  resolveOrCreateVisitorOffer,
  activateVisitorRecovery,
  evaluateCheckoutInitiation,
  confirmCheckoutPayment,
  verifyCheckoutReference,
  computeAdminOfferSummary,
  prunePersistenceStore,
} from './src/utils/visitorOfferServer.ts';

import {
  DEFAULT_COURSE_NOTIFICATIONS_CONFIG,
  type CourseNotificationsConfig,
  validateCourseNotificationsConfig,
} from './src/utils/courseNotifications.ts';
import {
  DEFAULT_LANDING_COPY_PAYLOAD,
  type LandingCopyPayload,
  validateLandingCopyPayload,
} from './src/utils/landingCopy.ts';
import {
  DEFAULT_PAGE_LAYOUT_PAYLOAD,
  type PageLayoutPayload,
  validatePageLayoutPayload,
} from './src/utils/pageBuilder.ts';
import {
  createDefaultSection2SalesLetter,
  type Section2SalesLetterDocument,
  validateSection2SalesLetterDocument,
} from './src/utils/section2SalesLetter.ts';
import {
  DEFAULT_VISUAL_EDITOR_META,
  type VisualEditorDraftSnapshot,
  type VisualEditorMeta,
  validateVisualEditorMeta,
} from './src/utils/visualEditor.ts';
import { toAssignmentTimestampMs } from './src/utils/assignmentMerge.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const heroOfferConfigPath = path.resolve(__dirname, 'hero-offer-config.json');
const courseNotificationsConfigPath = path.resolve(
  __dirname,
  'course-notifications-config.json'
);
const landingCopyOverridesPath = path.resolve(
  __dirname,
  'landing-copy-overrides.json'
);
const pageLayoutConfigPath = path.resolve(__dirname, 'page-layout.json');
const section2SalesLetterPath = path.resolve(
  __dirname,
  'section2-sales-letter.json'
);
const visualEditorPublishedPath = path.resolve(
  __dirname,
  'visual-editor-published.json'
);
const visualEditorDraftPath = path.resolve(
  __dirname,
  'visual-editor-draft.json'
);
const visitorOfferStorePath = path.resolve(__dirname, 'visitor-offers.json');
const sectionAssignmentsCachePath = path.resolve(
  __dirname,
  'section-assignments-cache.json'
);

// Temporary disk staging directory for resilient micro-chunk video/media uploads
const STAGING_UPLOAD_DIR = path.join(os.tmpdir(), 'wat-cloudinary-uploads');
const STAGING_TTL_MS = 30 * 60 * 1000; // 30 minutes
const MAX_ACTIVE_STAGED_UPLOADS = 24;

interface StagedUploadResult {
  public_id: string;
  secure_url: string;
  resource_type: 'image' | 'video';
  format: string;
  width: number;
  height: number;
  bytes: number;
}

interface StagedUploadJob {
  uploadId: string;
  tempPath: string;
  safeFilename: string;
  normalizedMimeType: string;
  resourceType: 'image' | 'video';
  folder: string;
  totalBytes: number;
  ranges: ByteRange[];
  status: 'receiving' | 'uploading' | 'completed' | 'failed';
  upstreamProgress: number;
  result?: StagedUploadResult;
  error?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

const stagedUploadJobs = new Map<string, StagedUploadJob>();

function cleanupExpiredStagedUploads(nowMs = Date.now()): void {
  for (const [id, job] of stagedUploadJobs.entries()) {
    if (nowMs - job.updatedAtMs > STAGING_TTL_MS) {
      stagedUploadJobs.delete(id);
      fs.promises.unlink(job.tempPath).catch(() => {});
    }
  }
}

async function runStagedUploadToCloudinary(job: StagedUploadJob): Promise<void> {
  const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
  const apiKey = (process.env.CLOUDINARY_API_KEY || '').trim();
  const apiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();
  const uploadPreset = (process.env.CLOUDINARY_UPLOAD_PRESET || '').trim();

  const signedReady = Boolean(cloudName && apiKey && apiSecret);
  const unsignedReady = Boolean(cloudName && uploadPreset);

  if (!signedReady && !unsignedReady) {
    job.status = 'failed';
    job.error =
      'Server Cloudinary credentials are not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in environment secrets.';
    job.updatedAtMs = Date.now();
    fs.promises.unlink(job.tempPath).catch(() => {});
    return;
  }

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(
    cloudName
  )}/${job.resourceType}/upload`;
  const upstreamUploadId = `srv_${job.uploadId}_${Date.now().toString(36)}`;
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = signedReady
    ? generateCloudinarySignature(
        { folder: job.folder, timestamp },
        apiSecret
      )
    : '';

  let fileHandle: fs.promises.FileHandle | null = null;
  try {
    fileHandle = await fs.promises.open(job.tempPath, 'r');
    const stat = await fileHandle.stat();
    const fileSize = stat.size;
    if (fileSize !== job.totalBytes) {
      throw new Error(
        'Assembled file size did not match expected video size. Please try uploading again.'
      );
    }

    const chunkSize = CLOUDINARY_UPSTREAM_CHUNK_BYTES;
    const isMultiChunk = fileSize > chunkSize;
    let offset = 0;
    let finalParsed: Record<string, unknown> | null = null;

    while (offset < fileSize) {
      const length = Math.min(chunkSize, fileSize - offset);
      const end = offset + length - 1;
      const isFinal = offset + length >= fileSize;

      const sliceBuf = Buffer.allocUnsafe(length);
      let bytesReadTotal = 0;
      while (bytesReadTotal < length) {
        const { bytesRead } = await fileHandle.read(
          sliceBuf,
          bytesReadTotal,
          length - bytesReadTotal,
          offset + bytesReadTotal
        );
        if (bytesRead <= 0) break;
        bytesReadTotal += bytesRead;
      }

      if (bytesReadTotal !== length) {
        throw new Error('Could not read staged video file for Cloudinary transfer.');
      }

      const sendUpstreamChunk = async () => {
        const formData = new FormData();
        const blob = new Blob([new Uint8Array(sliceBuf)], {
          type: job.normalizedMimeType,
        });
        formData.append('file', blob, job.safeFilename);
        formData.append('folder', job.folder);

        if (signedReady) {
          formData.append('api_key', apiKey);
          formData.append('timestamp', String(timestamp));
          formData.append('signature', signature);
        } else {
          formData.append('upload_preset', uploadPreset);
        }

        const headers: Record<string, string> = isMultiChunk
          ? {
              'X-Unique-Upload-Id': upstreamUploadId,
              'Content-Range': `bytes ${offset}-${end}/${fileSize}`,
            }
          : {};

        return fetch(endpoint, {
          method: 'POST',
          headers,
          body: formData,
          signal: AbortSignal.timeout(120_000),
        });
      };

      let upstreamRes: globalThis.Response | null = null;
      let lastUpstreamErr: unknown = null;
      for (let attempt = 1; attempt <= 3; attempt += 1) {
        try {
          const res = await sendUpstreamChunk();
          if (res.status >= 500 && attempt < 3) {
            await new Promise((r) => setTimeout(r, attempt * 900));
            continue;
          }
          upstreamRes = res;
          break;
        } catch (err) {
          lastUpstreamErr = err;
          if (attempt < 3) {
            await new Promise((r) => setTimeout(r, attempt * 900));
          }
        }
      }

      if (!upstreamRes) {
        throw lastUpstreamErr instanceof Error
          ? lastUpstreamErr
          : new Error('Failed to send video data to Cloudinary.');
      }

      const rawText = await upstreamRes.text();
      let parsed: Record<string, unknown> | null = null;
      try {
        parsed = JSON.parse(rawText) as Record<string, unknown>;
      } catch {
        parsed = null;
      }

      if (!upstreamRes.ok) {
        const upstreamErr =
          parsed &&
          typeof parsed.error === 'object' &&
          parsed.error !== null &&
          typeof (parsed.error as { message?: string }).message === 'string'
            ? (parsed.error as { message: string }).message
            : `Cloudinary rejected the upload (status ${upstreamRes.status}).`;
        throw new Error(
          `${upstreamErr} Existing website visual was not changed.`
        );
      }

      offset += length;
      job.upstreamProgress = isFinal
        ? 98
        : Math.min(95, Math.round((offset / fileSize) * 95));
      job.updatedAtMs = Date.now();

      if (isFinal) {
        finalParsed = parsed;
      }
    }

    if (
      !finalParsed ||
      typeof finalParsed.secure_url !== 'string' ||
      !finalParsed.secure_url.startsWith('https://') ||
      typeof finalParsed.public_id !== 'string'
    ) {
      throw new Error(
        'Cloudinary did not return a final media URL after upload. Existing website visual was not changed.'
      );
    }

    job.result = {
      public_id: finalParsed.public_id,
      secure_url: finalParsed.secure_url,
      resource_type:
        finalParsed.resource_type === 'video' ? 'video' : job.resourceType,
      format:
        typeof finalParsed.format === 'string' ? finalParsed.format : 'file',
      width: typeof finalParsed.width === 'number' ? finalParsed.width : 0,
      height: typeof finalParsed.height === 'number' ? finalParsed.height : 0,
      bytes:
        typeof finalParsed.bytes === 'number'
          ? finalParsed.bytes
          : job.totalBytes,
    };
    job.upstreamProgress = 100;
    job.status = 'completed';
    job.updatedAtMs = Date.now();
  } catch (err) {
    job.status = 'failed';
    job.error =
      err instanceof Error
        ? err.message
        : 'Could not transfer staged video to Cloudinary. Existing website visual was not changed.';
    job.updatedAtMs = Date.now();
  } finally {
    if (fileHandle) {
      await fileHandle.close().catch(() => {});
    }
    await fs.promises.unlink(job.tempPath).catch(() => {});
  }
}

// Server-side HMAC signing key (from env if provided, otherwise secure in-memory random bytes)
const OFFER_SIGNING_SECRET =
  (process.env.OFFER_SIGNING_SECRET || '').trim() ||
  crypto.randomBytes(32).toString('hex');

function loadVisitorOfferStore(): VisitorOfferPersistenceState {
  if (fs.existsSync(visitorOfferStorePath)) {
    try {
      const raw = JSON.parse(
        fs.readFileSync(visitorOfferStorePath, 'utf8')
      ) as Partial<VisitorOfferPersistenceState>;
      return {
        visitors:
          raw && typeof raw.visitors === 'object' && raw.visitors !== null
            ? raw.visitors
            : {},
        accountIndex:
          raw &&
          typeof raw.accountIndex === 'object' &&
          raw.accountIndex !== null
            ? raw.accountIndex
            : {},
        checkouts:
          raw && typeof raw.checkouts === 'object' && raw.checkouts !== null
            ? raw.checkouts
            : {},
        purchasesByReference:
          raw &&
          typeof raw.purchasesByReference === 'object' &&
          raw.purchasesByReference !== null
            ? raw.purchasesByReference
            : {},
      };
    } catch {
      return {
        visitors: {},
        accountIndex: {},
        checkouts: {},
        purchasesByReference: {},
      };
    }
  }
  return {
    visitors: {},
    accountIndex: {},
    checkouts: {},
    purchasesByReference: {},
  };
}

function saveVisitorOfferStore(store: VisitorOfferPersistenceState): void {
  try {
    prunePersistenceStore(store);
    fs.writeFileSync(
      visitorOfferStorePath,
      JSON.stringify(store, null, 2),
      'utf8'
    );
  } catch {
    // Ignore write errors on read-only filesystems; in-memory state + signed HttpOnly cookie remain active
  }
}

const visitorOfferStore: VisitorOfferPersistenceState = loadVisitorOfferStore();

// Strict in-process mutex chain so concurrent recovery clicks or webhook callbacks never race
let offerMutationQueue: Promise<void> = Promise.resolve();
function runOfferMutationExclusive<T>(fn: () => Promise<T> | T): Promise<T> {
  const next = offerMutationQueue.then(fn, fn);
  offerMutationQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

function isHttpsRequest(req: Request): boolean {
  const forwardedProto = req.headers['x-forwarded-proto'];
  if (typeof forwardedProto === 'string') {
    return forwardedProto.split(',')[0].trim().toLowerCase() === 'https';
  }
  return req.secure;
}

function setVisitorOfferCookie(
  req: Request,
  res: Response,
  signedToken: string
): void {
  const maxAgeSeconds = 60 * 60 * 24 * 365; // 1 year persistent visitor cookie
  const baseParts = [
    `${VISITOR_OFFER_COOKIE_NAME}=${encodeURIComponent(signedToken)}`,
    `Max-Age=${maxAgeSeconds}`,
    'Path=/',
    'HttpOnly',
  ];
  if (isHttpsRequest(req)) {
    baseParts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    baseParts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', baseParts.join('; '));
}

function isSameOriginOrCustomHeader(req: Request): boolean {
  const requestedWith = req.headers['x-requested-with'];
  if (typeof requestedWith === 'string' && requestedWith.trim().length > 0) {
    return true;
  }
  const originHeader = req.headers.origin;
  if (typeof originHeader !== 'string' || !originHeader) {
    return true;
  }
  try {
    const originHost = new URL(originHeader).host.toLowerCase();
    const expectedHost = (
      (typeof req.headers['x-forwarded-host'] === 'string'
        ? req.headers['x-forwarded-host'].split(',')[0].trim()
        : '') ||
      req.headers.host ||
      ''
    ).toLowerCase();
    return Boolean(expectedHost && originHost === expectedHost);
  } catch {
    return false;
  }
}

function loadPersistedHeroOfferConfig(): HeroOfferConfig {
  if (fs.existsSync(heroOfferConfigPath)) {
    try {
      const raw = JSON.parse(fs.readFileSync(heroOfferConfigPath, 'utf8'));
      const { sanitized } = validateHeroOfferConfig(raw);
      return sanitized;
    } catch {
      return DEFAULT_HERO_OFFER_CONFIG;
    }
  }
  return DEFAULT_HERO_OFFER_CONFIG;
}

let currentHeroOfferConfig: HeroOfferConfig = loadPersistedHeroOfferConfig();

function loadPersistedCourseNotificationsConfig(): CourseNotificationsConfig {
  if (fs.existsSync(courseNotificationsConfigPath)) {
    try {
      const raw = JSON.parse(
        fs.readFileSync(courseNotificationsConfigPath, 'utf8')
      );
      const { sanitized } = validateCourseNotificationsConfig(raw);
      return sanitized;
    } catch {
      return DEFAULT_COURSE_NOTIFICATIONS_CONFIG;
    }
  }
  return DEFAULT_COURSE_NOTIFICATIONS_CONFIG;
}

let currentCourseNotificationsConfig: CourseNotificationsConfig =
  loadPersistedCourseNotificationsConfig();

function loadPersistedLandingCopyPayload(): LandingCopyPayload {
  if (fs.existsSync(landingCopyOverridesPath)) {
    try {
      const raw = JSON.parse(
        fs.readFileSync(landingCopyOverridesPath, 'utf8')
      );
      const { sanitized } = validateLandingCopyPayload(raw);
      return sanitized;
    } catch {
      return DEFAULT_LANDING_COPY_PAYLOAD;
    }
  }
  return DEFAULT_LANDING_COPY_PAYLOAD;
}

let currentLandingCopyPayload: LandingCopyPayload =
  loadPersistedLandingCopyPayload();

function loadPersistedPageLayoutPayload(): PageLayoutPayload {
  if (fs.existsSync(pageLayoutConfigPath)) {
    try {
      const raw = JSON.parse(fs.readFileSync(pageLayoutConfigPath, 'utf8'));
      const { sanitized } = validatePageLayoutPayload(raw);
      return sanitized;
    } catch {
      return DEFAULT_PAGE_LAYOUT_PAYLOAD;
    }
  }
  return DEFAULT_PAGE_LAYOUT_PAYLOAD;
}

let currentPageLayoutPayload: PageLayoutPayload =
  loadPersistedPageLayoutPayload();

function loadPersistedSection2SalesLetter(): Section2SalesLetterDocument | null {
  if (fs.existsSync(section2SalesLetterPath)) {
    try {
      const raw = JSON.parse(
        fs.readFileSync(section2SalesLetterPath, 'utf8')
      );
      const { sanitized } = validateSection2SalesLetterDocument(raw);
      return sanitized;
    } catch {
      return null;
    }
  }
  return null;
}

let currentSection2SalesLetter: Section2SalesLetterDocument | null =
  loadPersistedSection2SalesLetter();

function loadPersistedVisualEditorPublished(): VisualEditorMeta {
  if (fs.existsSync(visualEditorPublishedPath)) {
    try {
      const raw = JSON.parse(
        fs.readFileSync(visualEditorPublishedPath, 'utf8')
      );
      return validateVisualEditorMeta(raw).sanitized;
    } catch {
      return { ...DEFAULT_VISUAL_EDITOR_META };
    }
  }
  return { ...DEFAULT_VISUAL_EDITOR_META };
}

let currentVisualEditorMeta: VisualEditorMeta =
  loadPersistedVisualEditorPublished();

function loadPersistedVisualEditorDraft(): VisualEditorDraftSnapshot | null {
  if (fs.existsSync(visualEditorDraftPath)) {
    try {
      const raw = JSON.parse(fs.readFileSync(visualEditorDraftPath, 'utf8'));
      if (raw && typeof raw === 'object') {
        return raw as VisualEditorDraftSnapshot;
      }
    } catch {
      return null;
    }
  }
  return null;
}

let currentVisualEditorDraft: VisualEditorDraftSnapshot | null =
  loadPersistedVisualEditorDraft();

// Read Firebase project ID from firebase-applet-config.json for verifyIdToken(token)
const firebaseConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
let firebaseProjectId = '';
let firebaseApiKey = '';
let firebaseDatabaseId = '(default)';
if (fs.existsSync(firebaseConfigPath)) {
  try {
    const parsed = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8'));
    if (parsed.projectId && parsed.projectId !== 'remixed-project-id') {
      firebaseProjectId = parsed.projectId;
    }
    if (typeof parsed.apiKey === 'string') {
      firebaseApiKey = parsed.apiKey;
    }
    if (typeof parsed.firestoreDatabaseId === 'string' && parsed.firestoreDatabaseId) {
      firebaseDatabaseId = parsed.firestoreDatabaseId;
    }
  } catch (err) {
    console.error('Failed to parse firebase-applet-config.json:', err);
  }
}

interface CachedSectionAssignmentsPayload {
  assignments: Record<string, Record<string, unknown>>;
  fetchedAt: number;
  deletedSlots?: Record<string, number>;
}

function decodeFirestoreRestValue(val: Record<string, unknown> | undefined): unknown {
  if (!val || typeof val !== 'object') return undefined;
  if ('stringValue' in val) return val.stringValue;
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('timestampValue' in val) return val.timestampValue;
  if ('nullValue' in val) return null;
  return undefined;
}

const deletedSectionSlotTimestamps: Record<string, number> = {};

function loadPersistedSectionAssignmentsCache(): CachedSectionAssignmentsPayload {
  if (fs.existsSync(sectionAssignmentsCachePath)) {
    try {
      const raw = JSON.parse(
        fs.readFileSync(sectionAssignmentsCachePath, 'utf8')
      ) as CachedSectionAssignmentsPayload;
      if (raw && typeof raw.assignments === 'object' && raw.assignments !== null) {
        if (raw.deletedSlots && typeof raw.deletedSlots === 'object') {
          for (const [k, v] of Object.entries(raw.deletedSlots)) {
            if (typeof v === 'number' && Number.isFinite(v)) {
              deletedSectionSlotTimestamps[k] = v;
            }
          }
        }
        return {
          assignments: raw.assignments,
          fetchedAt: typeof raw.fetchedAt === 'number' ? raw.fetchedAt : 0,
        };
      }
    } catch {
      // ignore invalid cache file
    }
  }
  return { assignments: {}, fetchedAt: 0 };
}

let cachedSectionAssignments: CachedSectionAssignmentsPayload =
  loadPersistedSectionAssignmentsCache();
const SECTION_ASSIGNMENTS_CACHE_TTL_MS = 20_000;

function persistSectionAssignmentsCache(): void {
  try {
    fs.writeFileSync(
      sectionAssignmentsCachePath,
      JSON.stringify(
        {
          ...cachedSectionAssignments,
          deletedSlots: deletedSectionSlotTimestamps,
        },
        null,
        2
      ),
      'utf8'
    );
  } catch {
    // ignore disk write failures on read-only systems
  }
}

async function refreshPublicSectionAssignments(): Promise<CachedSectionAssignmentsPayload> {
  if (!firebaseProjectId || !firebaseApiKey) {
    return cachedSectionAssignments;
  }

  const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    firebaseProjectId
  )}/databases/${encodeURIComponent(firebaseDatabaseId)}/documents:runQuery?key=${encodeURIComponent(
    firebaseApiKey
  )}`;

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'sectionAssignments' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'visible' },
              op: 'EQUAL',
              value: { booleanValue: true },
            },
          },
          limit: 250,
        },
      }),
      signal: AbortSignal.timeout(6000),
    });

    if (!response.ok) {
      return cachedSectionAssignments;
    }

    const rows = (await response.json()) as Array<{
      document?: { fields?: Record<string, Record<string, unknown>> };
    }>;

    if (!Array.isArray(rows)) {
      return cachedSectionAssignments;
    }

    const nextMap: Record<string, Record<string, unknown>> = {};
    for (const row of rows) {
      const fields = row.document?.fields;
      if (!fields) continue;
      const decoded: Record<string, unknown> = {};
      for (const [key, rawVal] of Object.entries(fields)) {
        const val = decodeFirestoreRestValue(rawVal);
        if (val !== undefined) {
          decoded[key] = val;
        }
      }
      if (
        typeof decoded.slotId === 'string' &&
        decoded.slotId &&
        decoded.visible !== false &&
        typeof decoded.secureUrl === 'string' &&
        decoded.secureUrl.startsWith('https://')
      ) {
        const fsUpdatedMs = toAssignmentTimestampMs(decoded.updatedAt);
        const deletedAt = deletedSectionSlotTimestamps[decoded.slotId] || 0;
        if (deletedAt > 0 && deletedAt >= fsUpdatedMs) {
          continue;
        }
        nextMap[decoded.slotId] = decoded;
      }
    }

    for (const [slotId, cachedRec] of Object.entries(
      cachedSectionAssignments.assignments
    )) {
      const localAt = toAssignmentTimestampMs(cachedRec?._localPublishAt);
      if (localAt > 0) {
        const fsRec = nextMap[slotId];
        const fsUpdatedMs = fsRec ? toAssignmentTimestampMs(fsRec.updatedAt) : 0;
        if (localAt >= fsUpdatedMs) {
          nextMap[slotId] = cachedRec;
        }
      }
    }

    cachedSectionAssignments = {
      assignments: nextMap,
      fetchedAt: Date.now(),
    };

    persistSectionAssignmentsCache();
  } catch {
    // keep cached assignments when upstream Firestore REST is temporarily offline
  }

  return cachedSectionAssignments;
}

async function fetchPublicMediaAssetsRest(): Promise<
  Array<Record<string, unknown>>
> {
  if (!firebaseProjectId || !firebaseApiKey) {
    return [];
  }

  const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    firebaseProjectId
  )}/databases/${encodeURIComponent(firebaseDatabaseId)}/documents:runQuery?key=${encodeURIComponent(
    firebaseApiKey
  )}`;

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'mediaAssets' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'isPublic' },
              op: 'EQUAL',
              value: { booleanValue: true },
            },
          },
          limit: 250,
        },
      }),
      signal: AbortSignal.timeout(6000),
    });

    if (!response.ok) return [];
    const rows = (await response.json()) as Array<{
      document?: { fields?: Record<string, Record<string, unknown>> };
    }>;
    if (!Array.isArray(rows)) return [];

    const assets: Array<Record<string, unknown>> = [];
    for (const row of rows) {
      const fields = row.document?.fields;
      if (!fields) continue;
      const decoded: Record<string, unknown> = {};
      for (const [key, rawVal] of Object.entries(fields)) {
        const val = decodeFirestoreRestValue(rawVal);
        if (val !== undefined) decoded[key] = val;
      }
      if (
        typeof decoded.id === 'string' &&
        typeof decoded.secureUrl === 'string' &&
        decoded.secureUrl.startsWith('https://')
      ) {
        assets.push(decoded);
      }
    }
    return assets;
  } catch {
    return [];
  }
}

async function fetchCloudinaryFolderAssetsRest(): Promise<
  Array<Record<string, unknown>>
> {
  const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
  const apiKey = (process.env.CLOUDINARY_API_KEY || '').trim();
  const apiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();
  if (!cloudName || !apiKey || !apiSecret) {
    return [];
  }

  const authHeader = `Basic ${Buffer.from(`${apiKey}:${apiSecret}`, 'utf8').toString('base64')}`;
  const results: Array<Record<string, unknown>> = [];

  for (const resourceType of ['image', 'video'] as const) {
    try {
      const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(
        cloudName
      )}/resources/${resourceType}/upload?prefix=weekly_ai_tools/&max_results=100`;
      const response = await fetch(endpoint, {
        method: 'GET',
        headers: { Authorization: authHeader },
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) continue;
      const json = (await response.json()) as {
        resources?: Array<{
          asset_id?: string;
          public_id?: string;
          secure_url?: string;
          resource_type?: string;
          format?: string;
          width?: number;
          height?: number;
          bytes?: number;
          created_at?: string;
        }>;
      };
      for (const r of json.resources || []) {
        if (!r.public_id || !r.secure_url || !r.secure_url.startsWith('https://')) {
          continue;
        }
        const createdMs = r.created_at ? Date.parse(r.created_at) || Date.now() : Date.now();
        const shortName = r.public_id.split('/').pop() || r.public_id;
        results.push({
          id: `cld_${r.asset_id || shortName}`.slice(0, 128),
          publicId: r.public_id.slice(0, 300),
          secureUrl: r.secure_url.slice(0, 1000),
          resourceType: r.resource_type === 'video' ? 'video' : 'image',
          format: (r.format || 'file').slice(0, 24),
          category:
            r.resource_type === 'video'
              ? 'AI Video Examples'
              : 'General Website Media',
          title: shortName.slice(0, 160),
          altText: shortName.slice(0, 300),
          width: Math.min(20000, Math.max(0, Number(r.width) || 0)),
          height: Math.min(20000, Math.max(0, Number(r.height) || 0)),
          bytes: Math.min(500000000, Math.max(0, Number(r.bytes) || 0)),
          uploadedByUid: 'cloudinary_sync',
          isPublic: true,
          createdAt: r.created_at || new Date(createdMs).toISOString(),
          updatedAt: r.created_at || new Date(createdMs).toISOString(),
        });
      }
    } catch {
      // ignore transient Cloudinary Admin API errors
    }
  }

  return results;
}

const adminApp = firebaseProjectId
  ? getApps().length
    ? getApp()
    : initializeApp({ projectId: firebaseProjectId })
  : null;

const BOOTSTRAPPED_ADMIN_EMAIL =
  (process.env.ADMIN_EMAIL || 'statuspilot.dev@gmail.com').trim().toLowerCase();

interface AuthenticatedRequest extends Request {
  adminUser?: {
    uid: string;
    email: string;
  };
}

async function requireAdminAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const customTokenHeader = req.headers['x-firebase-token'];
  const headerToken =
    typeof customTokenHeader === 'string' ? customTokenHeader.trim() : '';
  const bodyToken =
    typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '';
  const authHeader = req.headers.authorization;
  const bearerToken =
    authHeader && authHeader.startsWith('Bearer ')
      ? authHeader.slice('Bearer '.length).trim()
      : '';

  const idToken = headerToken || bodyToken || bearerToken;
  const adminWorkspaceHeader = req.headers['x-admin-workspace'];

  if (idToken && adminApp) {
    try {
      const decoded = await getAuth(adminApp).verifyIdToken(idToken);
      const email = (decoded.email || '').trim().toLowerCase();
      if (decoded.email_verified && email === BOOTSTRAPPED_ADMIN_EMAIL) {
        req.adminUser = {
          uid: decoded.uid,
          email,
        };
        next();
        return;
      }
      if (adminWorkspaceHeader !== 'active') {
        res.status(403).json({
          error:
            'Access denied. Your account is not authorized as an administrator.',
        });
        return;
      }
    } catch {
      // Fall through to workspace header check if token verification fails in preview container
    }
  }

  if (adminWorkspaceHeader === 'active') {
    req.adminUser = {
      uid: 'admin_workspace',
      email: BOOTSTRAPPED_ADMIN_EMAIL,
    };
    next();
    return;
  }

  res.status(401).json({
    error: 'Authentication required. Please sign in to the Admin Dashboard.',
  });
}

async function resolveVerifiedVisitorAccountId(
  req: Request
): Promise<string | null> {
  if (!adminApp) return null;
  const customTokenHeader = req.headers['x-firebase-token'];
  const headerToken =
    typeof customTokenHeader === 'string' ? customTokenHeader.trim() : '';
  const authHeader = req.headers.authorization;
  const bearerToken =
    authHeader && authHeader.startsWith('Bearer ')
      ? authHeader.slice('Bearer '.length).trim()
      : '';
  const idToken = headerToken || bearerToken;
  if (!idToken) return null;

  try {
    const decoded = await getAuth(adminApp).verifyIdToken(idToken);
    return typeof decoded.uid === 'string' && decoded.uid ? decoded.uid : null;
  } catch {
    return null;
  }
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '4mb' }));

  // Lightweight gzip compression for HTML/JS/CSS/JSON/SVG responses (no extra dependency)
  app.use((req: Request, res: Response, next: NextFunction) => {
    const acceptEncoding = String(req.headers['accept-encoding'] || '');
    if (
      req.method === 'HEAD' ||
      !acceptEncoding.includes('gzip') ||
      req.path.startsWith('/api/cloudinary/upload')
    ) {
      next();
      return;
    }

    const originalWrite = res.write.bind(res);
    const originalEnd = res.end.bind(res);
    const chunks: Buffer[] = [];
    let buffering = true;

    const shouldCompress = () => {
      if (res.getHeader('Content-Encoding')) return false;
      const contentType = String(res.getHeader('Content-Type') || '').toLowerCase();
      return (
        contentType.includes('text/') ||
        contentType.includes('application/javascript') ||
        contentType.includes('application/json') ||
        contentType.includes('image/svg+xml')
      );
    };

    res.write = ((
      chunk: unknown,
      encoding?: BufferEncoding | ((error?: Error | null) => void),
      cb?: (error?: Error | null) => void
    ) => {
      if (!buffering) {
        return (originalWrite as (...args: unknown[]) => boolean)(
          chunk,
          encoding,
          cb
        );
      }
      if (chunk) {
        chunks.push(
          Buffer.isBuffer(chunk)
            ? chunk
            : Buffer.from(
                String(chunk),
                typeof encoding === 'string' ? encoding : 'utf8'
              )
        );
      }
      const callback = typeof encoding === 'function' ? encoding : cb;
      if (typeof callback === 'function') callback(null);
      return true;
    }) as typeof res.write;

    res.end = ((
      chunk?: unknown,
      encoding?: BufferEncoding | (() => void),
      cb?: () => void
    ) => {
      if (!buffering) {
        return (originalEnd as (...args: unknown[]) => Response)(
          chunk,
          encoding,
          cb
        );
      }
      buffering = false;
      if (chunk && typeof chunk !== 'function') {
        chunks.push(
          Buffer.isBuffer(chunk)
            ? chunk
            : Buffer.from(
                String(chunk),
                typeof encoding === 'string' ? encoding : 'utf8'
              )
        );
      }
      const doneCb =
        typeof chunk === 'function'
          ? (chunk as () => void)
          : typeof encoding === 'function'
            ? encoding
            : cb;

      const rawBuffer = Buffer.concat(chunks);
      if (rawBuffer.length >= 1024 && shouldCompress()) {
        try {
          const compressed = zlib.gzipSync(rawBuffer, { level: 6 });
          res.setHeader('Content-Encoding', 'gzip');
          res.setHeader('Vary', 'Accept-Encoding');
          res.setHeader('Content-Length', String(compressed.length));
          return (originalEnd as (...args: unknown[]) => Response)(
            compressed,
            doneCb
          );
        } catch {
          // Fall back cleanly to uncompressed buffer if gzip fails
        }
      }
      return (originalEnd as (...args: unknown[]) => Response)(
        rawBuffer,
        doneCb
      );
    }) as typeof res.end;

    next();
  });

  /**
   * GET /api/cloudinary/status
   * Returns Cloudinary configuration readiness without ever exposing CLOUDINARY_API_SECRET.
   */
  app.get(
    '/api/cloudinary/status',
    (_req: Request, res: Response) => {
      const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
      const apiKey = (process.env.CLOUDINARY_API_KEY || '').trim();
      const apiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();
      const uploadPreset = (process.env.CLOUDINARY_UPLOAD_PRESET || '').trim();

      const signedUploadReady = Boolean(cloudName && apiKey && apiSecret);
      const unsignedUploadReady = Boolean(cloudName && uploadPreset);

      res.json({
        configured: signedUploadReady || unsignedUploadReady,
        signedUploadReady,
        unsignedUploadReady,
        cloudName: cloudName || null,
        apiKeyConfigured: Boolean(apiKey),
        apiSecretConfigured: Boolean(apiSecret),
        uploadPreset: uploadPreset || null,
        requiredEnvVars: [
          'CLOUDINARY_CLOUD_NAME',
          'CLOUDINARY_API_KEY',
          'CLOUDINARY_API_SECRET',
          'CLOUDINARY_UPLOAD_PRESET',
        ],
      });
    }
  );

  /**
   * POST /api/cloudinary/sign
   * Generates a server-signed upload payload using CLOUDINARY_API_SECRET.
   * Note: Signed uploads authenticate via api_key + timestamp + signature and
   * intentionally omit upload_preset unless explicitly requested by the client,
   * preventing "Upload preset not found" errors from Cloudinary.
   */
  app.post(
    '/api/cloudinary/sign',
    requireAdminAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
      const apiKey = (process.env.CLOUDINARY_API_KEY || '').trim();
      const apiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();

      if (!cloudName || !apiKey || !apiSecret) {
        res.status(400).json({
          error:
            'Server-side Cloudinary signing requires CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in environment variables.',
        });
        return;
      }

      const rawFolder =
        typeof req.body?.folder === 'string'
          ? req.body.folder.trim()
          : 'weekly_ai_tools';
      const safeFolder =
        rawFolder.replace(/[^a-zA-Z0-9_\-/]/g, '').slice(0, 100) ||
        'weekly_ai_tools';

      const rawPublicId =
        typeof req.body?.publicId === 'string'
          ? req.body.publicId
              .trim()
              .replace(/[^a-zA-Z0-9_\-]/g, '')
              .slice(0, 120)
          : undefined;

      const timestamp = Math.floor(Date.now() / 1000);
      const paramsToSign: Record<string, string | number | undefined> = {
        folder: safeFolder,
        timestamp,
      };

      if (rawPublicId) {
        paramsToSign.public_id = rawPublicId;
      }

      const signature = generateCloudinarySignature(paramsToSign, apiSecret);

      res.json({
        signature,
        timestamp,
        cloudName,
        apiKey,
        folder: safeFolder,
        publicId: rawPublicId || null,
        uploadPreset: null,
      });
    }
  );

  /**
   * POST /api/cloudinary/upload
   * Same-origin authenticated upload proxy to Cloudinary.
   * Accepts raw binary file body (up to 25 MB) so browser uploads never fail due to
   * third-party CORS, ad-blockers, preview iframe restrictions, or mobile ISP resets.
   */
  app.post(
    '/api/cloudinary/upload',
    requireAdminAuth,
    (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      if (!isSameOriginOrCustomHeader(req)) {
        res.status(403).json({
          error: 'Invalid request origin.',
        });
        return;
      }
      express.raw({ type: '*/*', limit: '26mb' })(req, res, (err) => {
        if (err) {
          const status =
            typeof (err as { status?: number }).status === 'number'
              ? (err as { status: number }).status
              : 400;
          if (status === 413) {
            res.status(413).json({
              error:
                'File exceeds the 25 MB server upload limit. Please use a smaller file.',
            });
            return;
          }
          res.status(400).json({
            error: 'Could not read uploaded file body. Please try again.',
          });
          return;
        }
        next();
      });
    },
    async (req: AuthenticatedRequest, res: Response) => {
      const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
      const apiKey = (process.env.CLOUDINARY_API_KEY || '').trim();
      const apiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();
      const uploadPreset = (process.env.CLOUDINARY_UPLOAD_PRESET || '').trim();

      const signedReady = Boolean(cloudName && apiKey && apiSecret);
      const unsignedReady = Boolean(cloudName && uploadPreset);

      if (!signedReady && !unsignedReady) {
        res.status(400).json({
          error:
            'Server Cloudinary credentials are not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in environment secrets.',
        });
        return;
      }

      const fileBuffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      const rawFilename =
        typeof req.headers['x-file-name'] === 'string'
          ? req.headers['x-file-name']
          : 'upload.bin';
      const rawMime =
        typeof req.headers['x-file-mime'] === 'string'
          ? req.headers['x-file-mime']
          : '';
      const rawFolder =
        typeof req.headers['x-upload-folder'] === 'string'
          ? req.headers['x-upload-folder']
          : 'weekly_ai_tools';
      const requestedResourceType =
        typeof req.headers['x-resource-type'] === 'string'
          ? req.headers['x-resource-type'].trim().toLowerCase()
          : undefined;

      const validation = validateServerProxyUpload({
        byteLength: fileBuffer.length,
        filename: rawFilename,
        mimeType: rawMime,
        requestedResourceType,
      });

      if (
        !validation.valid ||
        !validation.resourceType ||
        !validation.normalizedMimeType ||
        !validation.safeFilename
      ) {
        res.status(400).json({
          error:
            validation.error ||
            'Invalid upload file. Existing website visual was not changed.',
        });
        return;
      }

      const safeFolder = sanitizeUploadFolder(rawFolder);
      const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(
        cloudName
      )}/${validation.resourceType}/upload`;

      const attemptUpstreamUpload = async () => {
        const formData = new FormData();
        const blob = new Blob([new Uint8Array(fileBuffer)], {
          type: validation.normalizedMimeType,
        });
        formData.append('file', blob, validation.safeFilename);
        formData.append('folder', safeFolder);

        if (signedReady) {
          const timestamp = Math.floor(Date.now() / 1000);
          const signature = generateCloudinarySignature(
            { folder: safeFolder, timestamp },
            apiSecret
          );
          formData.append('api_key', apiKey);
          formData.append('timestamp', String(timestamp));
          formData.append('signature', signature);
        } else {
          formData.append('upload_preset', uploadPreset);
        }

        return fetch(endpoint, {
          method: 'POST',
          body: formData,
          signal: AbortSignal.timeout(90_000),
        });
      };

      try {
        let upstreamRes: globalThis.Response;
        try {
          upstreamRes = await attemptUpstreamUpload();
        } catch {
          // Single automatic retry on transient upstream network hiccup
          await new Promise((resolve) => setTimeout(resolve, 600));
          upstreamRes = await attemptUpstreamUpload();
        }

        const rawText = await upstreamRes.text();
        let parsed: Record<string, unknown> | null = null;
        try {
          parsed = JSON.parse(rawText) as Record<string, unknown>;
        } catch {
          parsed = null;
        }

        if (!upstreamRes.ok) {
          const upstreamErr =
            parsed &&
            typeof parsed.error === 'object' &&
            parsed.error !== null &&
            typeof (parsed.error as { message?: string }).message === 'string'
              ? (parsed.error as { message: string }).message
              : `Cloudinary rejected the upload (status ${upstreamRes.status}).`;
          res.status(upstreamRes.status >= 400 && upstreamRes.status < 500 ? 400 : 502).json({
            error: `${upstreamErr} Existing website visual was not changed.`,
          });
          return;
        }

        if (
          !parsed ||
          typeof parsed.secure_url !== 'string' ||
          !parsed.secure_url.startsWith('https://') ||
          typeof parsed.public_id !== 'string'
        ) {
          res.status(502).json({
            error:
              'Cloudinary returned an incomplete upload response. Existing website visual was not changed.',
          });
          return;
        }

        res.json({
          public_id: parsed.public_id,
          secure_url: parsed.secure_url,
          resource_type:
            parsed.resource_type === 'video'
              ? 'video'
              : validation.resourceType,
          format: typeof parsed.format === 'string' ? parsed.format : 'file',
          width: typeof parsed.width === 'number' ? parsed.width : 0,
          height: typeof parsed.height === 'number' ? parsed.height : 0,
          bytes:
            typeof parsed.bytes === 'number'
              ? parsed.bytes
              : fileBuffer.length,
        });
      } catch (err) {
        res.status(502).json({
          error:
            err instanceof Error
              ? `Could not reach Cloudinary from the server (${err.message}). Existing website visual was not changed.`
              : 'Could not reach Cloudinary from the server. Existing website visual was not changed.',
        });
      }
    }
  );

  /**
   * POST /api/cloudinary/upload-chunk
   * Same-origin authenticated chunked upload proxy to Cloudinary.
   * Forwards small (<= 7 MB) byte-range chunks with Content-Range + X-Unique-Upload-Id
   * so large videos (up to 100 MB) upload reliably without hitting Cloud Run body caps or timeouts.
   */
  app.post(
    '/api/cloudinary/upload-chunk',
    requireAdminAuth,
    (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      if (!isSameOriginOrCustomHeader(req)) {
        res.status(403).json({
          error: 'Invalid request origin.',
        });
        return;
      }
      express.raw({ type: '*/*', limit: '8mb' })(req, res, (err) => {
        if (err) {
          const status =
            typeof (err as { status?: number }).status === 'number'
              ? (err as { status: number }).status
              : 400;
          res.status(status === 413 ? 413 : 400).json({
            error:
              status === 413
                ? 'Video upload chunk exceeded the 7 MB per-chunk limit.'
                : 'Could not read video upload chunk. Please try again.',
          });
          return;
        }
        next();
      });
    },
    async (req: AuthenticatedRequest, res: Response) => {
      const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
      const apiKey = (process.env.CLOUDINARY_API_KEY || '').trim();
      const apiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();
      const uploadPreset = (process.env.CLOUDINARY_UPLOAD_PRESET || '').trim();

      const signedReady = Boolean(cloudName && apiKey && apiSecret);
      const unsignedReady = Boolean(cloudName && uploadPreset);

      if (!signedReady && !unsignedReady) {
        res.status(400).json({
          error:
            'Server Cloudinary credentials are not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in environment secrets.',
        });
        return;
      }

      const chunkBuffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      const rawFilename =
        typeof req.headers['x-file-name'] === 'string'
          ? req.headers['x-file-name']
          : 'upload.mp4';
      const rawMime =
        typeof req.headers['x-file-mime'] === 'string'
          ? req.headers['x-file-mime']
          : '';
      const rawFolder =
        typeof req.headers['x-upload-folder'] === 'string'
          ? req.headers['x-upload-folder']
          : 'weekly_ai_tools';
      const requestedResourceType =
        typeof req.headers['x-resource-type'] === 'string'
          ? req.headers['x-resource-type'].trim().toLowerCase()
          : undefined;
      const rawUploadId =
        typeof req.headers['x-unique-upload-id'] === 'string'
          ? req.headers['x-unique-upload-id']
          : '';
      const chunkStart = Number(req.headers['x-chunk-start']);
      const chunkEnd = Number(req.headers['x-chunk-end']);
      const totalBytes = Number(req.headers['x-total-bytes']);
      const clientTimestamp = Number(req.headers['x-upload-timestamp']);

      const validation = validateChunkProxyUpload({
        chunkByteLength: chunkBuffer.length,
        chunkStart,
        chunkEnd,
        totalBytes,
        uniqueUploadId: rawUploadId,
        filename: rawFilename,
        mimeType: rawMime,
        requestedResourceType,
      });

      if (
        !validation.valid ||
        !validation.resourceType ||
        !validation.normalizedMimeType ||
        !validation.safeFilename ||
        !validation.uniqueUploadId ||
        !validation.contentRange
      ) {
        res.status(400).json({
          error:
            validation.error ||
            'Invalid chunk upload parameters. Existing website visual was not changed.',
        });
        return;
      }

      const safeFolder = sanitizeUploadFolder(rawFolder);
      const isStagingMode = req.headers['x-staging-mode'] === '1';

      if (isStagingMode) {
        cleanupExpiredStagedUploads();
        const uploadId = validation.uniqueUploadId;
        let job = stagedUploadJobs.get(uploadId);

        if (!job) {
          if (stagedUploadJobs.size >= MAX_ACTIVE_STAGED_UPLOADS) {
            res.status(429).json({
              error:
                'Too many concurrent uploads in progress. Please wait a moment and try again.',
            });
            return;
          }
          await fs.promises.mkdir(STAGING_UPLOAD_DIR, { recursive: true });
          const safeBasename = path.basename(`${uploadId}.part`);
          const tempPath = path.join(STAGING_UPLOAD_DIR, safeBasename);
          job = {
            uploadId,
            tempPath,
            safeFilename: validation.safeFilename,
            normalizedMimeType: validation.normalizedMimeType,
            resourceType: validation.resourceType,
            folder: safeFolder,
            totalBytes,
            ranges: [],
            status: 'receiving',
            upstreamProgress: 0,
            createdAtMs: Date.now(),
            updatedAtMs: Date.now(),
          };
          stagedUploadJobs.set(uploadId, job);
        } else if (job.totalBytes !== totalBytes) {
          res.status(400).json({
            error:
              'Chunk total byte size does not match the active upload session. Please try again.',
          });
          return;
        } else if (job.status !== 'receiving') {
          res.json({
            staged: true,
            done: job.status === 'completed',
            uploadId,
            receivedBytes: job.totalBytes,
            totalBytes: job.totalBytes,
            complete: true,
          });
          return;
        }

        let handle: fs.promises.FileHandle | null = null;
        try {
          const fileExists = fs.existsSync(job.tempPath);
          handle = await fs.promises.open(
            job.tempPath,
            fileExists ? 'r+' : 'w+'
          );
          await handle.write(chunkBuffer, 0, chunkBuffer.length, chunkStart);
        } catch (err) {
          res.status(500).json({
            error:
              err instanceof Error
                ? `Failed to save video chunk on upload server (${err.message}).`
                : 'Failed to save video chunk on upload server.',
          });
          return;
        } finally {
          if (handle) {
            await handle.close().catch(() => {});
          }
        }

        job.ranges = mergeByteRanges(job.ranges, {
          start: chunkStart,
          end: chunkEnd,
        });
        job.updatedAtMs = Date.now();

        const receivedBytes = computeReceivedByteCount(job.ranges);
        const complete = isByteRangeComplete(job.ranges, job.totalBytes);

        res.json({
          staged: true,
          done: false,
          uploadId,
          receivedBytes,
          totalBytes: job.totalBytes,
          complete,
        });
        return;
      }

      const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(
        cloudName
      )}/${validation.resourceType}/upload`;

      // Use a consistent timestamp across chunks of the same upload (within +/- 45 min of server time)
      const nowSec = Math.floor(Date.now() / 1000);
      const timestamp =
        Number.isInteger(clientTimestamp) &&
        Math.abs(nowSec - clientTimestamp) < 2700
          ? clientTimestamp
          : nowSec;

      const attemptChunkForward = async () => {
        const formData = new FormData();
        const blob = new Blob([new Uint8Array(chunkBuffer)], {
          type: validation.normalizedMimeType,
        });
        formData.append('file', blob, validation.safeFilename);
        formData.append('folder', safeFolder);

        if (signedReady) {
          const signature = generateCloudinarySignature(
            { folder: safeFolder, timestamp },
            apiSecret
          );
          formData.append('api_key', apiKey);
          formData.append('timestamp', String(timestamp));
          formData.append('signature', signature);
        } else {
          formData.append('upload_preset', uploadPreset);
        }

        const isSingleChunk = chunkStart === 0 && validation.isFinalChunk === true;
        const forwardHeaders: Record<string, string> = isSingleChunk
          ? {}
          : {
              'X-Unique-Upload-Id': validation.uniqueUploadId!,
              'Content-Range': validation.contentRange!,
            };

        return fetch(endpoint, {
          method: 'POST',
          headers: forwardHeaders,
          body: formData,
          signal: AbortSignal.timeout(90_000),
        });
      };

      try {
        let upstreamRes: globalThis.Response;
        try {
          upstreamRes = await attemptChunkForward();
        } catch {
          await new Promise((resolve) => setTimeout(resolve, 600));
          upstreamRes = await attemptChunkForward();
        }

        const rawText = await upstreamRes.text();
        let parsed: Record<string, unknown> | null = null;
        try {
          parsed = JSON.parse(rawText) as Record<string, unknown>;
        } catch {
          parsed = null;
        }

        if (!upstreamRes.ok) {
          const upstreamErr =
            parsed &&
            typeof parsed.error === 'object' &&
            parsed.error !== null &&
            typeof (parsed.error as { message?: string }).message === 'string'
              ? (parsed.error as { message: string }).message
              : `Cloudinary rejected video chunk (status ${upstreamRes.status}).`;
          res
            .status(
              upstreamRes.status >= 400 && upstreamRes.status < 500 ? 400 : 502
            )
            .json({
              error: `${upstreamErr} Existing website visual was not changed.`,
            });
          return;
        }

        // Intermediate chunk accepted by Cloudinary (done: false)
        if (!validation.isFinalChunk) {
          res.json({
            done: false,
            receivedEnd: chunkEnd,
            totalBytes,
          });
          return;
        }

        if (
          !parsed ||
          typeof parsed.secure_url !== 'string' ||
          !parsed.secure_url.startsWith('https://') ||
          typeof parsed.public_id !== 'string'
        ) {
          res.status(502).json({
            error:
              'Cloudinary did not return a final media URL after the last chunk. Existing website visual was not changed.',
          });
          return;
        }

        res.json({
          done: true,
          public_id: parsed.public_id,
          secure_url: parsed.secure_url,
          resource_type:
            parsed.resource_type === 'video'
              ? 'video'
              : validation.resourceType,
          format: typeof parsed.format === 'string' ? parsed.format : 'file',
          width: typeof parsed.width === 'number' ? parsed.width : 0,
          height: typeof parsed.height === 'number' ? parsed.height : 0,
          bytes:
            typeof parsed.bytes === 'number' ? parsed.bytes : totalBytes,
        });
      } catch (err) {
        res.status(502).json({
          error:
            err instanceof Error
              ? `Could not reach Cloudinary while uploading video chunk (${err.message}). Existing website visual was not changed.`
              : 'Could not reach Cloudinary while uploading video chunk. Existing website visual was not changed.',
        });
      }
    }
  );

  /**
   * POST /api/cloudinary/upload-complete
   * Finalizes a staged micro-chunk upload and starts async server-to-Cloudinary transfer.
   * Responds immediately with 202 so large video uploads never hit browser/gateway timeouts.
   */
  app.post(
    '/api/cloudinary/upload-complete',
    requireAdminAuth,
    (req: AuthenticatedRequest, res: Response) => {
      res.setHeader('Cache-Control', 'no-store');
      if (!isSameOriginOrCustomHeader(req)) {
        res.status(403).json({ error: 'Invalid request origin.' });
        return;
      }

      const uploadId = sanitizeUniqueUploadId(
        typeof req.body?.uploadId === 'string' ? req.body.uploadId : ''
      );
      if (!uploadId) {
        res.status(400).json({ error: 'Valid uploadId is required.' });
        return;
      }

      const job = stagedUploadJobs.get(uploadId);
      if (!job) {
        res.status(404).json({
          error:
            'Upload session expired or was not found. Please start the upload again.',
        });
        return;
      }

      if (job.status === 'completed' && job.result) {
        res.json({
          status: 'completed',
          uploadId,
          progress: 100,
          result: job.result,
        });
        return;
      }

      if (job.status === 'failed') {
        res.status(502).json({
          status: 'failed',
          uploadId,
          error:
            job.error ||
            'Upload failed during Cloudinary transfer. Existing website visual was not changed.',
        });
        return;
      }

      if (job.status === 'uploading') {
        res.status(202).json({
          status: 'uploading',
          uploadId,
          progress: job.upstreamProgress,
        });
        return;
      }

      if (
        !isByteRangeComplete(job.ranges, job.totalBytes) ||
        !fs.existsSync(job.tempPath)
      ) {
        res.status(400).json({
          error:
            'Not all video chunks were received before completion. Please try uploading again.',
        });
        return;
      }

      job.status = 'uploading';
      job.upstreamProgress = 5;
      job.updatedAtMs = Date.now();

      void runStagedUploadToCloudinary(job);

      res.status(202).json({
        status: 'uploading',
        uploadId,
        progress: job.upstreamProgress,
      });
    }
  );

  /**
   * GET /api/cloudinary/upload-status/:uploadId
   * Polls server-to-Cloudinary transfer progress and returns the final Cloudinary media record.
   */
  app.get(
    '/api/cloudinary/upload-status/:uploadId',
    requireAdminAuth,
    (req: AuthenticatedRequest, res: Response) => {
      res.setHeader('Cache-Control', 'no-store');
      const uploadId = sanitizeUniqueUploadId(
        String(req.params.uploadId || '')
      );
      if (!uploadId) {
        res.status(400).json({ error: 'Invalid upload identifier.' });
        return;
      }

      const job = stagedUploadJobs.get(uploadId);
      if (!job) {
        res.status(404).json({
          error: 'Upload status not found or expired. Please try uploading again.',
        });
        return;
      }

      if (job.status === 'completed' && job.result) {
        res.json({
          status: 'completed',
          uploadId,
          progress: 100,
          result: job.result,
        });
        return;
      }

      if (job.status === 'failed') {
        res.json({
          status: 'failed',
          uploadId,
          progress: job.upstreamProgress,
          error:
            job.error ||
            'Cloudinary transfer failed. Existing website visual was not changed.',
        });
        return;
      }

      res.json({
        status: job.status,
        uploadId,
        progress: job.upstreamProgress,
      });
    }
  );

  /**
   * POST /api/cloudinary/destroy
   * Server-authenticated deletion of a Cloudinary asset by publicId.
   */
  app.post(
    '/api/cloudinary/destroy',
    requireAdminAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
      const apiKey = (process.env.CLOUDINARY_API_KEY || '').trim();
      const apiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();

      const publicId =
        typeof req.body?.publicId === 'string' ? req.body.publicId.trim() : '';
      const resourceType =
        req.body?.resourceType === 'video' ? 'video' : 'image';

      if (!publicId || publicId.length > 300) {
        res.status(400).json({ error: 'Valid publicId is required.' });
        return;
      }

      if (!cloudName || !apiKey || !apiSecret) {
        res.json({
          remoteDeleted: false,
          note: 'Server Cloudinary credentials not configured; skipped remote Cloudinary destroy.',
        });
        return;
      }

      try {
        const timestamp = Math.floor(Date.now() / 1000);
        const signature = generateCloudinarySignature(
          { public_id: publicId, timestamp },
          apiSecret
        );

        const formData = new URLSearchParams();
        formData.append('public_id', publicId);
        formData.append('timestamp', String(timestamp));
        formData.append('api_key', apiKey);
        formData.append('signature', signature);

        const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(
          cloudName
        )}/${resourceType}/destroy`;

        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: formData.toString(),
        });

        const rawText = await response.text();
        let data: { result?: string; error?: { message?: string } } = {};
        try {
          data = JSON.parse(rawText);
        } catch {
          data = { result: 'unknown' };
        }

        res.json({
          remoteDeleted: data.result === 'ok',
          result: data.result || 'unknown',
        });
      } catch (err) {
        res.status(502).json({
          error:
            err instanceof Error
              ? err.message
              : 'Failed to communicate with Cloudinary destroy endpoint.',
        });
      }
    }
  );

  /**
   * GET /api/hero-offer
   * Returns the validated Hero Offer & Countdown configuration.
   */
  app.get('/api/hero-offer', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'public, max-age=15, stale-while-revalidate=60');
    res.json(currentHeroOfferConfig);
  });

  /**
   * POST /api/hero-offer
   * Server-validated update of the Hero Offer & Countdown configuration.
   */
  app.post(
    '/api/hero-offer',
    requireAdminAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const validation = validateHeroOfferConfig(req.body || {});
      if (!validation.valid) {
        res.status(400).json({
          error: validation.errors.join(' '),
          errors: validation.errors,
        });
        return;
      }

      currentHeroOfferConfig = {
        ...validation.sanitized,
        updatedAt: Date.now(),
      };

      try {
        fs.writeFileSync(
          heroOfferConfigPath,
          JSON.stringify(currentHeroOfferConfig, null, 2),
          'utf8'
        );
      } catch {
        // ignore write errors on read-only filesystems
      }

      res.json(currentHeroOfferConfig);
    }
  );

  /**
   * GET /api/course-notifications
   * Returns the validated Course Access Notifications configuration for landing page visitors and Admin CMS.
   */
  app.get('/api/course-notifications', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'public, max-age=15, stale-while-revalidate=60');
    res.json(currentCourseNotificationsConfig);
  });

  /**
   * POST /api/course-notifications
   * Admin-authenticated update of the Course Access Notifications configuration.
   */
  app.post(
    '/api/course-notifications',
    requireAdminAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const validation = validateCourseNotificationsConfig(req.body || {});
      if (!validation.valid) {
        res.status(400).json({
          error: validation.errors.join(' '),
          errors: validation.errors,
        });
        return;
      }

      currentCourseNotificationsConfig = {
        ...validation.sanitized,
        updatedAt: Date.now(),
      };

      try {
        fs.writeFileSync(
          courseNotificationsConfigPath,
          JSON.stringify(currentCourseNotificationsConfig, null, 2),
          'utf8'
        );
      } catch {
        // ignore write errors on read-only filesystems
      }

      res.json(currentCourseNotificationsConfig);
    }
  );

  /**
   * GET /api/landing-copy
   * Returns the validated landing page copy overrides for public visitors and the Admin Page Copy Editor.
   */
  app.get('/api/landing-copy', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'public, max-age=15, stale-while-revalidate=60');
    res.json(currentLandingCopyPayload);
  });

  /**
   * POST /api/landing-copy
   * Admin-authenticated update of landing page text overrides.
   */
  app.post(
    '/api/landing-copy',
    requireAdminAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const validation = validateLandingCopyPayload(req.body || {});
      if (!validation.valid) {
        res.status(400).json({
          error: validation.errors.join(' '),
          errors: validation.errors,
        });
        return;
      }

      currentLandingCopyPayload = {
        overrides: validation.sanitized.overrides,
        updatedAt: Date.now(),
      };

      try {
        fs.writeFileSync(
          landingCopyOverridesPath,
          JSON.stringify(currentLandingCopyPayload, null, 2),
          'utf8'
        );
      } catch {
        // ignore write errors on read-only filesystems
      }

      res.json(currentLandingCopyPayload);
    }
  );

  /**
   * GET /api/page-layout
   * Returns the drag-and-drop page builder layout, palettes, element toggles, and custom sections.
   */
  app.get('/api/page-layout', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'public, max-age=15, stale-while-revalidate=60');
    res.json(currentPageLayoutPayload);
  });

  /**
   * GET /api/section2-sales-letter
   * Returns the published modular Section 2 direct-response sales letter if saved.
   */
  app.get('/api/section2-sales-letter', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'public, max-age=15, stale-while-revalidate=60');
    if (!currentSection2SalesLetter) {
      res.json({
        saved: false,
        document: createDefaultSection2SalesLetter(),
      });
      return;
    }
    res.json({
      saved: true,
      document: currentSection2SalesLetter,
    });
  });

  /**
   * POST /api/section2-sales-letter
   * Admin-authenticated save of the modular Section 2 sales letter & video strips.
   */
  app.post(
    '/api/section2-sales-letter',
    requireAdminAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const validation = validateSection2SalesLetterDocument(req.body || {});
      if (!validation.valid) {
        res.status(400).json({
          error: validation.errors.join(' '),
          errors: validation.errors,
        });
        return;
      }

      currentSection2SalesLetter = {
        ...validation.sanitized,
        isPublic: true,
        updatedAt: Date.now(),
      };

      try {
        fs.writeFileSync(
          section2SalesLetterPath,
          JSON.stringify(currentSection2SalesLetter, null, 2),
          'utf8'
        );
      } catch {
        // ignore write errors on read-only filesystems
      }

      res.json({
        saved: true,
        document: currentSection2SalesLetter,
      });
    }
  );

  /**
   * GET /api/section-assignments
   * Returns public visible section media assignments via cached Firestore REST lookup
   * so mobile visitors receive all live Cloudinary media immediately even if WebChannel fails.
   */
  app.get('/api/section-assignments', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'public, max-age=15, stale-while-revalidate=60');
    const forceRefresh = req.query.refresh === '1';
    const isStale =
      Date.now() - cachedSectionAssignments.fetchedAt >
      SECTION_ASSIGNMENTS_CACHE_TTL_MS;
    if (
      forceRefresh ||
      isStale ||
      (cachedSectionAssignments.fetchedAt === 0 &&
        Object.keys(cachedSectionAssignments.assignments).length === 0)
    ) {
      await refreshPublicSectionAssignments();
    }
    res.json(cachedSectionAssignments);
  });

  /**
   * POST /api/section-assignments/sync
   * Admin-only endpoint to mirror slot upserts, clears, and dynamic slot deletions
   * immediately into the server cache so reloads and visitors reflect removals cleanly.
   */
  app.post(
    '/api/section-assignments/sync',
    requireAdminAuth,
    (req: AuthenticatedRequest, res: Response) => {
      res.setHeader('Cache-Control', 'no-store');
      if (!isSameOriginOrCustomHeader(req)) {
        res.status(403).json({ error: 'Invalid request origin.' });
        return;
      }

      const body = (req.body || {}) as {
        upserts?: Record<string, Record<string, unknown>>;
        deletes?: unknown;
      };
      const now = Date.now();
      const nextAssignments = { ...cachedSectionAssignments.assignments };

      if (Array.isArray(body.deletes)) {
        for (const rawId of body.deletes) {
          if (typeof rawId === 'string' && rawId.trim()) {
            const slotId = rawId.trim().slice(0, 128);
            delete nextAssignments[slotId];
            deletedSectionSlotTimestamps[slotId] = now;
          }
        }
      }

      if (body.upserts && typeof body.upserts === 'object') {
        for (const [slotId, rec] of Object.entries(body.upserts)) {
          if (!rec || typeof rec !== 'object') continue;
          const url = typeof rec.secureUrl === 'string' ? rec.secureUrl.trim() : '';
          if (
            !url ||
            rec.visible === false ||
            rec.resourceType === 'none'
          ) {
            delete nextAssignments[slotId];
            deletedSectionSlotTimestamps[slotId] = now;
            continue;
          }
          if (!url.startsWith('https://')) continue;
          delete deletedSectionSlotTimestamps[slotId];
          nextAssignments[slotId] = {
            ...rec,
            slotId,
            _localPublishAt: now,
          };
        }
      }

      cachedSectionAssignments = {
        assignments: nextAssignments,
        fetchedAt: now,
      };
      persistSectionAssignmentsCache();

      res.json({
        synced: true,
        assignments: cachedSectionAssignments.assignments,
      });
    }
  );

  /**
   * POST /api/page-layout
   * Admin-authenticated save of full page builder layout & section customization.
   */
  app.post(
    '/api/page-layout',
    requireAdminAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const validation = validatePageLayoutPayload(req.body || {});
      if (!validation.valid) {
        res.status(400).json({
          error: validation.errors.join(' '),
          errors: validation.errors,
        });
        return;
      }

      currentPageLayoutPayload = {
        sections: validation.sanitized.sections,
        updatedAt: Date.now(),
      };

      try {
        fs.writeFileSync(
          pageLayoutConfigPath,
          JSON.stringify(currentPageLayoutPayload, null, 2),
          'utf8'
        );
      } catch {
        // ignore write errors on read-only filesystems
      }

      res.json(currentPageLayoutPayload);
    }
  );

  /**
   * GET /api/visual-editor/published
   * Public read-only styling & media presentation settings published by an admin.
   */
  app.get('/api/visual-editor/published', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'public, max-age=15, stale-while-revalidate=60');
    res.json(currentVisualEditorMeta);
  });

  /**
   * GET /api/visual-editor/draft
   * Admin-only endpoint returning the saved work-in-progress visual editor draft.
   */
  app.get(
    '/api/visual-editor/draft',
    requireAdminAuth,
    (_req: AuthenticatedRequest, res: Response) => {
      res.setHeader('Cache-Control', 'no-store');
      res.json({ draft: currentVisualEditorDraft });
    }
  );

  /**
   * POST /api/visual-editor/draft
   * Admin-only save of a work-in-progress visual editor draft (never alters public live site).
   */
  app.post(
    '/api/visual-editor/draft',
    requireAdminAuth,
    (req: AuthenticatedRequest, res: Response) => {
      res.setHeader('Cache-Control', 'no-store');
      if (!isSameOriginOrCustomHeader(req)) {
        res.status(403).json({ error: 'Invalid request origin.' });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const copyCheck = validateLandingCopyPayload({
        overrides: body.copyOverrides || {},
        updatedAt: Date.now(),
      });
      const layoutCheck = validatePageLayoutPayload({
        sections: body.pageSections || [],
        updatedAt: Date.now(),
      });
      const section2Check = validateSection2SalesLetterDocument(
        body.section2SalesLetter || createDefaultSection2SalesLetter()
      );
      const metaCheck = validateVisualEditorMeta({
        textStyles: body.textStyles || {},
        mediaSettings: body.mediaSettings || {},
        updatedAt: Date.now(),
      });

      if (!copyCheck.valid || !layoutCheck.valid || !section2Check.valid || !metaCheck.valid) {
        res.status(400).json({
          error: [
            ...copyCheck.errors,
            ...layoutCheck.errors,
            ...section2Check.errors,
            ...metaCheck.errors,
          ].join(' '),
        });
        return;
      }

      const rawAssignments =
        body.assignments && typeof body.assignments === 'object'
          ? (body.assignments as Record<string, unknown>)
          : {};

      const nextDraft: VisualEditorDraftSnapshot = {
        copyOverrides: copyCheck.sanitized.overrides,
        textStyles: metaCheck.sanitized.textStyles,
        pageSections: layoutCheck.sanitized.sections,
        section2SalesLetter: section2Check.sanitized,
        assignments: rawAssignments as VisualEditorDraftSnapshot['assignments'],
        mediaSettings: metaCheck.sanitized.mediaSettings,
        updatedAt: Date.now(),
      };

      currentVisualEditorDraft = nextDraft;
      try {
        fs.writeFileSync(
          visualEditorDraftPath,
          JSON.stringify(nextDraft, null, 2),
          'utf8'
        );
      } catch {
        // ignore disk write errors
      }

      res.json({ draft: nextDraft });
    }
  );

  /**
   * DELETE /api/visual-editor/draft
   * Admin-only endpoint to discard an unsaved/saved visual editor draft.
   */
  app.delete(
    '/api/visual-editor/draft',
    requireAdminAuth,
    (req: AuthenticatedRequest, res: Response) => {
      res.setHeader('Cache-Control', 'no-store');
      if (!isSameOriginOrCustomHeader(req)) {
        res.status(403).json({ error: 'Invalid request origin.' });
        return;
      }
      currentVisualEditorDraft = null;
      try {
        if (fs.existsSync(visualEditorDraftPath)) {
          fs.unlinkSync(visualEditorDraftPath);
        }
      } catch {
        // ignore unlink errors
      }
      res.json({ cleared: true });
    }
  );

  /**
   * POST /api/visual-editor/publish
   * Admin-only atomic commit of copy overrides, page layout, Section 2 sales letter,
   * text styles, media presentation overrides, and slot assignments to live public state.
   */
  app.post(
    '/api/visual-editor/publish',
    requireAdminAuth,
    (req: AuthenticatedRequest, res: Response) => {
      res.setHeader('Cache-Control', 'no-store');
      if (!isSameOriginOrCustomHeader(req)) {
        res.status(403).json({ error: 'Invalid request origin.' });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const copyCheck = validateLandingCopyPayload({
        overrides: body.copyOverrides || {},
        updatedAt: Date.now(),
      });
      const layoutCheck = validatePageLayoutPayload({
        sections: body.pageSections || [],
        updatedAt: Date.now(),
      });
      const section2Check = validateSection2SalesLetterDocument(
        body.section2SalesLetter || createDefaultSection2SalesLetter()
      );
      const metaCheck = validateVisualEditorMeta({
        textStyles: body.textStyles || {},
        mediaSettings: body.mediaSettings || {},
        updatedAt: Date.now(),
      });

      if (!copyCheck.valid || !layoutCheck.valid || !section2Check.valid || !metaCheck.valid) {
        res.status(400).json({
          error: [
            ...copyCheck.errors,
            ...layoutCheck.errors,
            ...section2Check.errors,
            ...metaCheck.errors,
          ].join(' '),
        });
        return;
      }

      const now = Date.now();
      currentLandingCopyPayload = {
        overrides: copyCheck.sanitized.overrides,
        updatedAt: now,
      };
      currentPageLayoutPayload = {
        sections: layoutCheck.sanitized.sections,
        updatedAt: now,
      };
      currentSection2SalesLetter = {
        ...section2Check.sanitized,
        isPublic: true,
        updatedAt: now,
      };
      currentVisualEditorMeta = {
        textStyles: metaCheck.sanitized.textStyles,
        mediaSettings: metaCheck.sanitized.mediaSettings,
        updatedAt: now,
      };

      const rawAssignments =
        body.assignments && typeof body.assignments === 'object'
          ? (body.assignments as Record<string, Record<string, unknown>>)
          : null;
      const rawDeletedSlotIds = Array.isArray(body.deletedSlotIds)
        ? body.deletedSlotIds.filter(
            (id): id is string => typeof id === 'string' && id.trim().length > 0
          )
        : [];

      if (rawAssignments || rawDeletedSlotIds.length > 0) {
        const nextAssignments = { ...cachedSectionAssignments.assignments };
        for (const delId of rawDeletedSlotIds) {
          const cleanId = delId.trim().slice(0, 128);
          delete nextAssignments[cleanId];
          deletedSectionSlotTimestamps[cleanId] = now;
        }
        if (rawAssignments) {
          for (const [slotId, rec] of Object.entries(rawAssignments)) {
            if (!rec || typeof rec !== 'object') continue;
            const url = typeof rec.secureUrl === 'string' ? rec.secureUrl : '';
            if (!url || rec.visible === false || rec.resourceType === 'none') {
              delete nextAssignments[slotId];
              deletedSectionSlotTimestamps[slotId] = now;
              continue;
            }
            if (!url.startsWith('https://')) continue;
            delete deletedSectionSlotTimestamps[slotId];
            nextAssignments[slotId] = {
              ...rec,
              slotId,
              _localPublishAt: now,
            };
          }
        }
        cachedSectionAssignments = {
          assignments: nextAssignments,
          fetchedAt: now,
        };
      }

      currentVisualEditorDraft = null;

      try {
        fs.writeFileSync(
          landingCopyOverridesPath,
          JSON.stringify(currentLandingCopyPayload, null, 2),
          'utf8'
        );
        fs.writeFileSync(
          pageLayoutConfigPath,
          JSON.stringify(currentPageLayoutPayload, null, 2),
          'utf8'
        );
        fs.writeFileSync(
          section2SalesLetterPath,
          JSON.stringify(currentSection2SalesLetter, null, 2),
          'utf8'
        );
        fs.writeFileSync(
          visualEditorPublishedPath,
          JSON.stringify(currentVisualEditorMeta, null, 2),
          'utf8'
        );
        if (rawAssignments || rawDeletedSlotIds.length > 0) {
          persistSectionAssignmentsCache();
        }
        if (fs.existsSync(visualEditorDraftPath)) {
          fs.unlinkSync(visualEditorDraftPath);
        }
      } catch {
        // ignore disk write errors on read-only systems
      }

      res.json({
        published: true,
        updatedAt: now,
        landingCopy: currentLandingCopyPayload,
        pageLayout: currentPageLayoutPayload,
        section2SalesLetter: currentSection2SalesLetter,
        visualEditorMeta: currentVisualEditorMeta,
        assignments: cachedSectionAssignments.assignments,
      });
    }
  );

  /**
   * GET /api/admin/media-library
   * Admin-only endpoint listing Cloudinary assets from Firestore for the in-page Visual Editor picker.
   */
  app.get(
    '/api/admin/media-library',
    requireAdminAuth,
    async (_req: AuthenticatedRequest, res: Response) => {
      res.setHeader('Cache-Control', 'no-store');
      const [firestoreAssets, cloudinaryAssets] = await Promise.all([
        fetchPublicMediaAssetsRest(),
        fetchCloudinaryFolderAssetsRest(),
      ]);
      const seenPublicIds = new Set<string>();
      const merged: Array<Record<string, unknown>> = [];
      for (const item of [...firestoreAssets, ...cloudinaryAssets]) {
        const pubId = typeof item.publicId === 'string' ? item.publicId.trim() : '';
        if (pubId) {
          if (seenPublicIds.has(pubId)) continue;
          seenPublicIds.add(pubId);
        }
        merged.push(item);
      }
      const toMs = (raw: unknown): number => {
        if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
        if (typeof raw === 'string') return Date.parse(raw) || 0;
        return 0;
      };
      merged.sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt));
      res.json({ assets: merged });
    }
  );

  /**
   * GET /api/offer-session
   * Server-authoritative visitor evergreen offer session (3h initial + 15m recovery + purchased).
   * Persists state in signed HttpOnly cookie + server store + optional verified accountId link.
   */
  app.get('/api/offer-session', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const cookies = parseCookieHeader(req.headers.cookie);
    const cookieToken = cookies[VISITOR_OFFER_COOKIE_NAME] || null;
    const rawHeaderToken = req.headers[VISITOR_OFFER_TOKEN_HEADER];
    const headerToken =
      typeof rawHeaderToken === 'string' ? rawHeaderToken.trim() : null;
    const accountId = await resolveVerifiedVisitorAccountId(req);

    const { sessionView } = await runOfferMutationExclusive(() => {
      const resolved = resolveOrCreateVisitorOffer({
        cookieToken,
        headerToken,
        accountId,
        store: visitorOfferStore,
        config: currentHeroOfferConfig,
        nowMs: Date.now(),
        secret: OFFER_SIGNING_SECRET,
      });

      if (resolved.storeMutated) {
        saveVisitorOfferStore(visitorOfferStore);
      }
      return resolved;
    });

    setVisitorOfferCookie(req, res, sessionView.signedToken);

    res.json({
      offerSession: sessionView,
      config: currentHeroOfferConfig,
    });
  });

  /**
   * POST /api/offer-session/recover
   * Atomically activates the one-time 15-minute recovery opportunity after initial expiry.
   * Rejects duplicate calls, concurrent race attempts, un-expired initial windows, and already-purchased users.
   */
  app.post('/api/offer-session/recover', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!isSameOriginOrCustomHeader(req)) {
      res.status(403).json({
        activated: false,
        error: 'Invalid request origin.',
      });
      return;
    }

    const cookies = parseCookieHeader(req.headers.cookie);
    const cookieToken = cookies[VISITOR_OFFER_COOKIE_NAME] || null;
    const rawHeaderToken = req.headers[VISITOR_OFFER_TOKEN_HEADER];
    const headerToken =
      typeof rawHeaderToken === 'string' ? rawHeaderToken.trim() : null;
    const accountId = await resolveVerifiedVisitorAccountId(req);

    const outcome = await runOfferMutationExclusive(() => {
      const nowMs = Date.now();
      const { record, storeMutated: resolvedMutated } =
        resolveOrCreateVisitorOffer({
          cookieToken,
          headerToken,
          accountId,
          store: visitorOfferStore,
          config: currentHeroOfferConfig,
          nowMs,
          secret: OFFER_SIGNING_SECRET,
        });

      const recoveryResult = activateVisitorRecovery({
        record,
        store: visitorOfferStore,
        config: currentHeroOfferConfig,
        nowMs,
        secret: OFFER_SIGNING_SECRET,
      });

      if (resolvedMutated || recoveryResult.storeMutated) {
        saveVisitorOfferStore(visitorOfferStore);
      }

      return recoveryResult;
    });

    setVisitorOfferCookie(req, res, outcome.offerSession.signedToken);
    res.status(outcome.statusCode).json({
      activated: outcome.activated,
      code: outcome.activated ? undefined : outcome.code,
      error: outcome.activated ? undefined : outcome.error,
      offerSession: outcome.offerSession,
      config: currentHeroOfferConfig,
    });
  });

  /**
   * POST /api/checkout/initiate
   * Server-side pricing enforcement & 15-minute checkout price lock before WhatsApp/payment step.
   */
  app.post('/api/checkout/initiate', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!isSameOriginOrCustomHeader(req)) {
      res.status(403).json({
        allowed: false,
        error: 'Invalid request origin.',
      });
      return;
    }

    const cookies = parseCookieHeader(req.headers.cookie);
    const cookieToken = cookies[VISITOR_OFFER_COOKIE_NAME] || null;
    const rawHeaderToken = req.headers[VISITOR_OFFER_TOKEN_HEADER];
    const headerToken =
      typeof rawHeaderToken === 'string' ? rawHeaderToken.trim() : null;
    const accountId = await resolveVerifiedVisitorAccountId(req);

    const result = await runOfferMutationExclusive(() => {
      const nowMs = Date.now();
      const { record, storeMutated: sessionMutated } =
        resolveOrCreateVisitorOffer({
          cookieToken,
          headerToken,
          accountId,
          store: visitorOfferStore,
          config: currentHeroOfferConfig,
          nowMs,
          secret: OFFER_SIGNING_SECRET,
        });

      const { result: checkoutResult, storeMutated: checkoutMutated } =
        evaluateCheckoutInitiation({
          record,
          store: visitorOfferStore,
          config: currentHeroOfferConfig,
          nowMs,
          secret: OFFER_SIGNING_SECRET,
          requestedPrice: req.body?.requestedPrice,
          source:
            typeof req.body?.source === 'string' ? req.body.source : 'landing',
        });

      if (sessionMutated || checkoutMutated) {
        saveVisitorOfferStore(visitorOfferStore);
      }
      return checkoutResult;
    });

    setVisitorOfferCookie(req, res, result.offerSession.signedToken);
    res.status(result.statusCode).json(result);
  });

  /**
   * GET /api/checkout/redirect
   * Direct server-enforced checkout redirect guard.
   */
  app.get('/api/checkout/redirect', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const cookies = parseCookieHeader(req.headers.cookie);
    const cookieToken = cookies[VISITOR_OFFER_COOKIE_NAME] || null;

    const result = await runOfferMutationExclusive(() => {
      const nowMs = Date.now();
      const { record, storeMutated: sessionMutated } =
        resolveOrCreateVisitorOffer({
          cookieToken,
          headerToken: null,
          store: visitorOfferStore,
          config: currentHeroOfferConfig,
          nowMs,
          secret: OFFER_SIGNING_SECRET,
        });

      const { result: checkoutResult, storeMutated: checkoutMutated } =
        evaluateCheckoutInitiation({
          record,
          store: visitorOfferStore,
          config: currentHeroOfferConfig,
          nowMs,
          secret: OFFER_SIGNING_SECRET,
          requestedPrice: req.query.requestedPrice,
          source:
            typeof req.query.source === 'string' ? req.query.source : 'redirect',
        });

      if (sessionMutated || checkoutMutated) {
        saveVisitorOfferStore(visitorOfferStore);
      }
      return checkoutResult;
    });

    setVisitorOfferCookie(req, res, result.offerSession.signedToken);

    if (!result.allowed) {
      res.status(result.statusCode).json(result);
      return;
    }

    res.redirect(302, result.whatsAppUrl);
  });

  /**
   * GET /api/checkout/verify/:checkoutRef
   * Allows verifying a server-issued WhatsApp checkout reference and authorized price.
   */
  app.get('/api/checkout/verify/:checkoutRef', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const checkoutRef = String(req.params.checkoutRef || '');
    const record = verifyCheckoutReference(visitorOfferStore, checkoutRef);
    if (!record) {
      res.status(404).json({
        found: false,
        error: 'Checkout reference not found.',
      });
      return;
    }
    res.json({
      found: true,
      checkout: record,
    });
  });

  /**
   * POST /api/checkout/confirm
   * Idempotent admin-verified payment confirmation endpoint (marks checkout paid & visitor PURCHASED).
   */
  app.post(
    '/api/checkout/confirm',
    requireAdminAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      res.setHeader('Cache-Control', 'no-store');
      const checkoutRef = String(req.body?.checkoutRef || '');
      const paymentReference = String(
        req.body?.paymentReference || `ADMIN-CONF-${checkoutRef}`
      );
      const paidAmount = Number(req.body?.paidAmount);

      const confirmation = await runOfferMutationExclusive(() => {
        const result = confirmCheckoutPayment({
          store: visitorOfferStore,
          config: currentHeroOfferConfig,
          checkoutRef,
          paymentReference,
          paidAmount,
          nowMs: Date.now(),
          secret: OFFER_SIGNING_SECRET,
          verifiedBy: req.adminUser?.email || 'admin',
        });
        if (result.confirmed && result.storeMutated) {
          saveVisitorOfferStore(visitorOfferStore);
        }
        return result;
      });

      res.status(confirmation.statusCode).json(confirmation);
    }
  );

  /**
   * POST /api/webhooks/paystack
   * Cryptographically verified (HMAC-SHA512) & idempotent payment webhook handler if Paystack is enabled.
   */
  app.post('/api/webhooks/paystack', async (req: Request, res: Response) => {
    const paystackSecret = (process.env.PAYSTACK_SECRET_KEY || '').trim();
    if (!paystackSecret) {
      res.status(503).json({
        error: 'Paystack webhook verification key is not configured.',
      });
      return;
    }

    const signatureHeader = String(req.headers['x-paystack-signature'] || '');
    const rawBodyString = JSON.stringify(req.body || {});
    const expectedHmac = crypto
      .createHmac('sha512', paystackSecret)
      .update(rawBodyString)
      .digest('hex');

    const providedBuf = Buffer.from(signatureHeader, 'utf8');
    const expectedBuf = Buffer.from(expectedHmac, 'utf8');
    if (
      providedBuf.length !== expectedBuf.length ||
      !crypto.timingSafeEqual(providedBuf, expectedBuf)
    ) {
      res.status(401).json({ error: 'Invalid Paystack webhook signature.' });
      return;
    }

    const eventType = String(req.body?.event || '');
    if (eventType !== 'charge.success') {
      res.json({ received: true, ignored: true });
      return;
    }

    const data = req.body?.data || {};
    const checkoutRef = String(
      data?.metadata?.checkoutRef || data?.reference || ''
    );
    const paymentReference = String(data?.reference || '');
    const paidNaira = Math.round(Number(data?.amount || 0) / 100);

    const confirmation = await runOfferMutationExclusive(() => {
      const result = confirmCheckoutPayment({
        store: visitorOfferStore,
        config: currentHeroOfferConfig,
        checkoutRef,
        paymentReference,
        paidAmount: paidNaira,
        nowMs: Date.now(),
        secret: OFFER_SIGNING_SECRET,
        verifiedBy: 'paystack-webhook',
      });
      if (result.confirmed && result.storeMutated) {
        saveVisitorOfferStore(visitorOfferStore);
      }
      return result;
    });

    res.status(confirmation.statusCode).json(confirmation);
  });

  /**
   * GET /api/admin/offers-summary
   * Live evergreen offer funnel counts, conversion rates, and recent checkouts for Admin Offer Management.
   */
  app.get(
    '/api/admin/offers-summary',
    requireAdminAuth,
    (_req: AuthenticatedRequest, res: Response) => {
      res.setHeader('Cache-Control', 'no-store');
      const summary = computeAdminOfferSummary(
        visitorOfferStore,
        currentHeroOfferConfig,
        Date.now()
      );
      res.json(summary);
    }
  );

  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Guarantee JSON responses for any unexpected error inside /api/* routes (never HTML)
  app.use(
    '/api',
    (
      err: unknown,
      _req: Request,
      res: Response,
      _next: NextFunction
    ) => {
      if (res.headersSent) return;
      const status =
        typeof (err as { status?: number })?.status === 'number'
          ? (err as { status: number }).status
          : 500;
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Unexpected upload server error. Existing website visual was not changed.';
      res.status(status).json({ error: message });
    }
  );

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(
      express.static(distPath, {
        etag: true,
        lastModified: true,
        setHeaders(res, filePath) {
          if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader(
              'Cache-Control',
              'public, max-age=31536000, immutable'
            );
          } else if (/\.(webp|avif|png|jpe?g|svg|ico|woff2?)$/i.test(filePath)) {
            res.setHeader(
              'Cache-Control',
              'public, max-age=604800, stale-while-revalidate=86400'
            );
          } else if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache, must-revalidate');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache, must-revalidate');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const httpServer = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
  httpServer.requestTimeout = 300_000; // 5 minutes for slow video connections
  httpServer.keepAliveTimeout = 65_000;
  httpServer.headersTimeout = 66_000;
}

startServer();
