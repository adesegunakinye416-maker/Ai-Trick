import crypto from 'node:crypto';

export interface CloudinarySignParams {
  folder?: string;
  public_id?: string;
  timestamp: number;
  upload_preset?: string;
}

export const MAX_PROXY_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB
export const MAX_PROXY_VIDEO_BYTES = 25 * 1024 * 1024; // 25 MB single-shot cap
export const MAX_CHUNK_PROXY_BYTES = 7 * 1024 * 1024; // 7 MB per chunk (safely below Cloud Run 32 MiB limit)
export const MAX_TOTAL_VIDEO_BYTES = 100 * 1024 * 1024; // 100 MB total video size across chunks

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/pjpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
  'image/heic',
  'image/heif',
  'image/bmp',
  'image/x-ms-bmp',
  'image/tiff',
]);

const ALLOWED_VIDEO_MIME_TYPES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/x-m4v',
  'video/ogg',
  'video/x-matroska',
  'video/3gpp',
  'video/3gpp2',
  'video/x-msvideo',
  'video/mpeg',
]);

const IMAGE_EXTENSION_RE = /\.(jpe?g|jfif|png|webp|gif|avif|heic|heif|bmp|tiff?)$/i;
const VIDEO_EXTENSION_RE = /\.(mp4|webm|mov|m4v|ogv|mkv|3gp|avi)$/i;

/**
 * Generates an official Cloudinary SHA-1 upload/destroy signature on the server.
 * Parameters are sorted alphabetically by key, empty values omitted, joined with '&',
 * and concatenated with the server-side API secret.
 */
export function generateCloudinarySignature(
  params: Record<string, string | number | undefined>,
  apiSecret: string
): string {
  if (!apiSecret || typeof apiSecret !== 'string') {
    throw new Error('CLOUDINARY_API_SECRET is required for signing.');
  }

  const serialized = Object.keys(params)
    .filter((key) => {
      const value = params[key];
      return value !== undefined && value !== null && String(value).trim() !== '';
    })
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&');

  return crypto
    .createHash('sha1')
    .update(`${serialized}${apiSecret}`, 'utf8')
    .digest('hex');
}

export function sanitizeUploadFolder(raw?: string): string {
  const cleaned = (typeof raw === 'string' ? raw.trim() : '')
    .replace(/[^a-zA-Z0-9_\-/]/g, '')
    .replace(/^\/+|\/+$/g, '')
    .replace(/\/{2,}/g, '/')
    .slice(0, 100);
  return cleaned || 'weekly_ai_tools';
}

export function sanitizeUploadFilename(raw?: string): string {
  let decoded = typeof raw === 'string' ? raw.trim() : '';
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    // Keep original string if malformed percent-encoding
  }
  const baseName = decoded.split(/[\\/]/).pop() || '';
  const cleaned = baseName.replace(/[^a-zA-Z0-9._\- ]/g, '_').trim().slice(0, 140);
  return cleaned || 'upload.bin';
}

export function sanitizeUniqueUploadId(raw?: string): string {
  const cleaned = (typeof raw === 'string' ? raw.trim() : '')
    .replace(/[^a-zA-Z0-9_\-]/g, '')
    .slice(0, 96);
  return cleaned.length >= 6 ? cleaned : '';
}

export interface ServerProxyUploadValidation {
  valid: boolean;
  resourceType?: 'image' | 'video';
  normalizedMimeType?: string;
  safeFilename?: string;
  error?: string;
}

function classifyMediaFile(input: {
  filename: string;
  mimeType: string;
  requestedResourceType?: string;
}): ServerProxyUploadValidation {
  let safeFilename = sanitizeUploadFilename(input.filename);
  const normalizedMime = (input.mimeType || '').toLowerCase().split(';')[0].trim();

  const isSvg =
    normalizedMime === 'image/svg+xml' || /\.svg$/i.test(safeFilename);
  if (isSvg) {
    return {
      valid: false,
      error:
        'SVG files are not supported. Upload a JPG, PNG, WEBP, GIF, AVIF, or HEIC image.',
    };
  }

  const isImageByMime =
    ALLOWED_IMAGE_MIME_TYPES.has(normalizedMime) ||
    normalizedMime.startsWith('image/');
  const isVideoByMime =
    ALLOWED_VIDEO_MIME_TYPES.has(normalizedMime) ||
    normalizedMime.startsWith('video/');
  const isImageByExt = IMAGE_EXTENSION_RE.test(safeFilename);
  const isVideoByExt = VIDEO_EXTENSION_RE.test(safeFilename);

  const isImage =
    isImageByMime ||
    ((!normalizedMime || normalizedMime === 'application/octet-stream') && isImageByExt);

  const isVideo =
    !isImage &&
    (isVideoByMime ||
      ((!normalizedMime || normalizedMime === 'application/octet-stream') && isVideoByExt));

  if (!isImage && !isVideo) {
    return {
      valid: false,
      error:
        'Unsupported file format. Upload a JPG, PNG, WEBP, GIF, AVIF, or HEIC image or MP4, WEBM, MOV, MKV, 3GP video.',
    };
  }

  const resourceType: 'image' | 'video' = isVideo ? 'video' : 'image';

  if (
    input.requestedResourceType === 'image' &&
    resourceType !== 'image'
  ) {
    return {
      valid: false,
      error: 'Expected an image file for this upload.',
    };
  }

  if (
    input.requestedResourceType === 'video' &&
    resourceType !== 'video'
  ) {
    return {
      valid: false,
      error: 'Expected a video file for this upload.',
    };
  }

  if (resourceType === 'image' && !isImageByExt) {
    const ext =
      normalizedMime === 'image/png'
        ? 'png'
        : normalizedMime === 'image/webp'
        ? 'webp'
        : normalizedMime === 'image/gif'
        ? 'gif'
        : normalizedMime === 'image/avif'
        ? 'avif'
        : normalizedMime === 'image/heic' || normalizedMime === 'image/heif'
        ? 'heic'
        : 'jpg';
    const base = safeFilename.replace(/\.bin$/i, '') || 'upload';
    safeFilename = `${base}.${ext}`;
  } else if (resourceType === 'video' && !isVideoByExt) {
    const ext =
      normalizedMime === 'video/webm'
        ? 'webm'
        : normalizedMime === 'video/quicktime'
        ? 'mov'
        : 'mp4';
    const base = safeFilename.replace(/\.bin$/i, '') || 'upload';
    safeFilename = `${base}.${ext}`;
  }

  const fallbackMime =
    resourceType === 'video' ? 'video/mp4' : 'image/jpeg';

  return {
    valid: true,
    resourceType,
    normalizedMimeType:
      normalizedMime && normalizedMime !== 'application/octet-stream'
        ? normalizedMime
        : fallbackMime,
    safeFilename,
  };
}

export function validateServerProxyUpload(input: {
  byteLength: number;
  filename: string;
  mimeType: string;
  requestedResourceType?: string;
}): ServerProxyUploadValidation {
  if (!Number.isFinite(input.byteLength) || input.byteLength <= 0) {
    return {
      valid: false,
      error: 'Uploaded file is empty. Please choose a valid image or video.',
    };
  }

  const classified = classifyMediaFile(input);
  if (!classified.valid || !classified.resourceType) {
    return classified;
  }

  if (classified.resourceType === 'image' && input.byteLength > MAX_PROXY_IMAGE_BYTES) {
    return {
      valid: false,
      error: 'Image exceeds the 15 MB maximum upload size.',
    };
  }

  if (classified.resourceType === 'video' && input.byteLength > MAX_PROXY_VIDEO_BYTES) {
    return {
      valid: false,
      error: 'Video exceeds the 25 MB single-request limit. Use chunked upload instead.',
    };
  }

  return classified;
}

export interface ChunkProxyUploadValidation extends ServerProxyUploadValidation {
  contentRange?: string;
  uniqueUploadId?: string;
  isFinalChunk?: boolean;
}

export function validateChunkProxyUpload(input: {
  chunkByteLength: number;
  chunkStart: number;
  chunkEnd: number;
  totalBytes: number;
  uniqueUploadId: string;
  filename: string;
  mimeType: string;
  requestedResourceType?: string;
}): ChunkProxyUploadValidation {
  if (!Number.isFinite(input.chunkByteLength) || input.chunkByteLength <= 0) {
    return {
      valid: false,
      error: 'Upload chunk is empty. Please try uploading again.',
    };
  }

  if (input.chunkByteLength > MAX_CHUNK_PROXY_BYTES) {
    return {
      valid: false,
      error: 'Upload chunk exceeds the 7 MB per-chunk server limit.',
    };
  }

  const safeUploadId = sanitizeUniqueUploadId(input.uniqueUploadId);
  if (!safeUploadId) {
    return {
      valid: false,
      error: 'Missing or invalid chunk upload identifier.',
    };
  }

  if (
    !Number.isInteger(input.chunkStart) ||
    !Number.isInteger(input.chunkEnd) ||
    !Number.isInteger(input.totalBytes) ||
    input.chunkStart < 0 ||
    input.chunkEnd < input.chunkStart ||
    input.chunkEnd >= input.totalBytes ||
    input.chunkEnd - input.chunkStart + 1 !== input.chunkByteLength
  ) {
    return {
      valid: false,
      error: 'Invalid byte range for chunked upload.',
    };
  }

  const classified = classifyMediaFile(input);
  if (!classified.valid || !classified.resourceType) {
    return classified;
  }

  if (
    classified.resourceType === 'image' &&
    input.totalBytes > MAX_PROXY_IMAGE_BYTES
  ) {
    return {
      valid: false,
      error: 'Image exceeds the 15 MB maximum upload size.',
    };
  }

  if (
    classified.resourceType === 'video' &&
    input.totalBytes > MAX_TOTAL_VIDEO_BYTES
  ) {
    return {
      valid: false,
      error: 'Video exceeds the 100 MB maximum upload size. Please choose a smaller video.',
    };
  }

  return {
    ...classified,
    uniqueUploadId: safeUploadId,
    contentRange: `bytes ${input.chunkStart}-${input.chunkEnd}/${input.totalBytes}`,
    isFinalChunk: input.chunkEnd + 1 === input.totalBytes,
  };
}

// Browser -> App Server micro-chunk sizes (safely under 1 MiB proxy limits & resilient on mobile uplinks)
export const SERVER_PROXY_CHUNK_SIZE_BYTES = 768 * 1024; // 768 KiB
export const SERVER_PROXY_FALLBACK_CHUNK_SIZE_BYTES = 256 * 1024; // 256 KiB adaptive fallback
// App Server -> Cloudinary chunk size (Cloudinary requires >= 5,000,000 bytes for non-final chunks)
export const CLOUDINARY_UPSTREAM_CHUNK_BYTES = 6_000_000; // 6 MB

export interface ByteRange {
  start: number;
  end: number; // inclusive
}

/**
 * Merges an incoming inclusive byte range into a sorted list of non-overlapping byte ranges.
 * Supports duplicate/retried chunks and adaptively downsized sub-chunks without corrupting coverage.
 */
export function mergeByteRanges(
  existing: ByteRange[],
  incoming: ByteRange
): ByteRange[] {
  if (
    !Number.isInteger(incoming.start) ||
    !Number.isInteger(incoming.end) ||
    incoming.start < 0 ||
    incoming.end < incoming.start
  ) {
    return existing.slice();
  }

  const all = [...existing, { start: incoming.start, end: incoming.end }].sort(
    (a, b) => a.start - b.start || a.end - b.end
  );

  const merged: ByteRange[] = [];
  for (const range of all) {
    if (merged.length === 0) {
      merged.push({ ...range });
      continue;
    }
    const last = merged[merged.length - 1];
    if (range.start <= last.end + 1) {
      if (range.end > last.end) {
        last.end = range.end;
      }
    } else {
      merged.push({ ...range });
    }
  }
  return merged;
}

export function computeReceivedByteCount(ranges: ByteRange[]): number {
  let total = 0;
  for (const r of ranges) {
    if (r.end >= r.start) {
      total += r.end - r.start + 1;
    }
  }
  return total;
}

export function isByteRangeComplete(
  ranges: ByteRange[],
  totalBytes: number
): boolean {
  if (!Number.isInteger(totalBytes) || totalBytes <= 0) return false;
  return (
    ranges.length === 1 &&
    ranges[0].start === 0 &&
    ranges[0].end === totalBytes - 1
  );
}

