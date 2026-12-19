export interface CloudinaryUploadSuccessPayload {
  public_id: string;
  secure_url: string;
  resource_type: 'image' | 'video';
  format: string;
  width?: number;
  height?: number;
  bytes?: number;
}

export interface CloudinaryUploadStatusHint {
  configured?: boolean;
  signedUploadReady?: boolean;
  unsignedUploadReady?: boolean;
  cloudName?: string | null;
  uploadPreset?: string | null;
}

export interface UploadMediaToCloudinaryOptions {
  file: File;
  resourceType: 'image' | 'video';
  folder?: string;
  idToken?: string;
  cloudinaryStatus?: CloudinaryUploadStatusHint | null;
  publicCloudNameOverride?: string;
  unsignedPresetOverride?: string;
  onProgress?: (percent: number) => void;
}

export interface UploadChunkPlan {
  index: number;
  start: number;
  end: number;
  totalBytes: number;
  isFinal: boolean;
  isMultiChunk: boolean;
}

interface UploadError extends Error {
  status?: number;
  isNetworkError?: boolean;
  isValidationOrAuth?: boolean;
  isNonJsonResponse?: boolean;
  isFileReadError?: boolean;
}

// Cloudinary requires non-final chunks in direct Content-Range uploads to be >= 5,000,000 bytes (5 MB).
export const CLOUDINARY_CHUNK_SIZE_BYTES = 5_500_000;

// Browser -> App Server micro-chunk size: safely under 1 MiB proxy limits and resilient on mobile networks.
export const SERVER_PROXY_CHUNK_SIZE_BYTES = 768 * 1024; // 768 KiB
export const SERVER_PROXY_FALLBACK_CHUNK_SIZE_BYTES = 256 * 1024; // 256 KiB adaptive fallback

// Tiny images <= 768 KiB can use the fast single-shot same-origin proxy first.
const SMALL_IMAGE_PROXY_MAX_BYTES = SERVER_PROXY_CHUNK_SIZE_BYTES;

// Chunk size used when snapshotting a picked OS/mobile-gallery File into a stable browser-owned File.
const FILE_SNAPSHOT_CHUNK_BYTES = 2 * 1024 * 1024; // 2 MiB

export function computeUploadChunks(
  totalBytes: number,
  chunkSizeBytes = CLOUDINARY_CHUNK_SIZE_BYTES
): UploadChunkPlan[] {
  if (!Number.isFinite(totalBytes) || totalBytes <= 0) {
    return [];
  }

  const safeChunkSize = Math.max(1, Math.floor(chunkSizeBytes));
  if (totalBytes <= safeChunkSize) {
    return [
      {
        index: 0,
        start: 0,
        end: totalBytes - 1,
        totalBytes,
        isFinal: true,
        isMultiChunk: false,
      },
    ];
  }

  const chunks: UploadChunkPlan[] = [];
  let start = 0;
  let index = 0;
  while (start < totalBytes) {
    const end = Math.min(totalBytes - 1, start + safeChunkSize - 1);
    chunks.push({
      index,
      start,
      end,
      totalBytes,
      isFinal: end + 1 >= totalBytes,
      isMultiChunk: true,
    });
    start = end + 1;
    index += 1;
  }

  return chunks;
}

export function createUniqueUploadId(): string {
  const timePart = Date.now().toString(36);
  let randomPart = '';
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.getRandomValues === 'function'
  ) {
    const bytes = new Uint8Array(8);
    crypto.getRandomValues(bytes);
    randomPart = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join(
      ''
    );
  } else {
    randomPart = Math.random().toString(36).slice(2, 12);
  }
  return `wat_${timePart}_${randomPart}`;
}

function createUploadError(
  message: string,
  meta?: Partial<
    Pick<
      UploadError,
      | 'status'
      | 'isNetworkError'
      | 'isValidationOrAuth'
      | 'isNonJsonResponse'
      | 'isFileReadError'
    >
  >
): UploadError {
  const err = new Error(message) as UploadError;
  if (meta?.status !== undefined) err.status = meta.status;
  if (meta?.isNetworkError) err.isNetworkError = true;
  if (meta?.isValidationOrAuth) err.isValidationOrAuth = true;
  if (meta?.isNonJsonResponse) err.isNonJsonResponse = true;
  if (meta?.isFileReadError) err.isFileReadError = true;
  return err;
}

export function isFileReadPermissionError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const candidate = err as {
    name?: string;
    message?: string;
    isFileReadError?: boolean;
  };
  if (candidate.isFileReadError) return true;
  if (candidate.name === 'NotReadableError') return true;
  const msg = (candidate.message || '').toLowerCase();
  return (
    msg.includes('could not be read') ||
    msg.includes('permission problems') ||
    msg.includes('reference to a file was acquired') ||
    msg.includes('notreadableerror')
  );
}

function createFriendlyFileReadError(): UploadError {
  return createUploadError(
    'Your browser lost permission to read the selected file from device storage. Please choose the video again and wait for it to finish preparing before saving.',
    { status: 400, isValidationOrAuth: true, isFileReadError: true }
  );
}

function readBlobWithFileReader(blob: Blob): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    if (typeof FileReader === 'undefined') {
      reject(createFriendlyFileReadError());
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(reader.result);
      } else {
        reject(createFriendlyFileReadError());
      }
    };
    reader.onerror = () => {
      reject(reader.error || createFriendlyFileReadError());
    };
    reader.readAsArrayBuffer(blob);
  });
}

export async function readBlobSliceAsArrayBuffer(
  blob: Blob
): Promise<ArrayBuffer> {
  try {
    if (typeof blob.arrayBuffer === 'function') {
      return await blob.arrayBuffer();
    }
  } catch (err) {
    // Try FileReader fallback before giving up (handles some WebView/mobile edge cases)
    if (typeof FileReader !== 'undefined') {
      try {
        return await readBlobWithFileReader(blob);
      } catch (readerErr) {
        if (
          isFileReadPermissionError(readerErr) ||
          isFileReadPermissionError(err)
        ) {
          throw createFriendlyFileReadError();
        }
        throw readerErr;
      }
    }
    if (isFileReadPermissionError(err)) {
      throw createFriendlyFileReadError();
    }
    throw err;
  }

  try {
    return await readBlobWithFileReader(blob);
  } catch (err) {
    if (isFileReadPermissionError(err)) {
      throw createFriendlyFileReadError();
    }
    throw err;
  }
}

/**
 * Copies a user-selected File immediately into a browser-owned in-memory File
 * (built from 2 MiB owned Uint8Array chunks) while the OS/Android gallery URI
 * permission is freshly granted. Prevents Chromium/Android NotReadableError
 * when uploading or previewing seconds later or across multiple chunks.
 */
export async function snapshotBrowserFile(file: File): Promise<File> {
  if (!file || file.size <= 0) {
    return file;
  }

  const ownedChunks: BlobPart[] = [];

  // Prefer streaming read (single sequential OS file open, lowest peak contiguous RAM)
  let streamedSuccessfully = false;
  if (typeof file.stream === 'function') {
    try {
      const reader = file.stream().getReader();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value && value.byteLength > 0) {
            // Clone into an owned Uint8Array so Chromium detaches from the OS stream buffer
            ownedChunks.push(new Uint8Array(value));
          }
        }
        streamedSuccessfully = ownedChunks.length > 0;
      } finally {
        reader.releaseLock();
      }
    } catch {
      ownedChunks.length = 0;
      streamedSuccessfully = false;
    }
  }

  if (!streamedSuccessfully) {
    let offset = 0;
    while (offset < file.size) {
      const end = Math.min(file.size, offset + FILE_SNAPSHOT_CHUNK_BYTES);
      const buf = await readBlobSliceAsArrayBuffer(file.slice(offset, end));
      ownedChunks.push(new Uint8Array(buf));
      offset = end;
    }
  }

  const safeType = file.type || 'application/octet-stream';
  if (typeof File !== 'undefined') {
    return new File(ownedChunks, file.name, {
      type: safeType,
      lastModified: file.lastModified || Date.now(),
    });
  }

  // Fallback for minimal runtimes without File constructor
  const blob = new Blob(ownedChunks, { type: safeType }) as File;
  return blob;
}

function isStrictValidationOrAuthError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const candidate = err as UploadError;
  if (candidate.isValidationOrAuth || candidate.isFileReadError) return true;
  if (isFileReadPermissionError(err)) return true;
  if (
    typeof candidate.status === 'number' &&
    (candidate.status === 400 ||
      candidate.status === 401 ||
      candidate.status === 403)
  ) {
    return true;
  }
  return false;
}

function validateCloudinaryPayload(
  parsed: unknown
): CloudinaryUploadSuccessPayload | null {
  if (!parsed || typeof parsed !== 'object') return null;
  const candidate = parsed as Record<string, unknown>;
  if (
    typeof candidate.secure_url !== 'string' ||
    !candidate.secure_url.startsWith('https://') ||
    typeof candidate.public_id !== 'string' ||
    candidate.public_id.trim().length === 0
  ) {
    return null;
  }
  return {
    public_id: candidate.public_id,
    secure_url: candidate.secure_url,
    resource_type: candidate.resource_type === 'video' ? 'video' : 'image',
    format: typeof candidate.format === 'string' ? candidate.format : 'file',
    width: typeof candidate.width === 'number' ? candidate.width : undefined,
    height: typeof candidate.height === 'number' ? candidate.height : undefined,
    bytes: typeof candidate.bytes === 'number' ? candidate.bytes : undefined,
  };
}

function parseErrorMessage(rawText: string, fallback: string): string {
  const trimmed = (rawText || '').trim();
  if (!trimmed) return fallback;

  try {
    const parsed = JSON.parse(trimmed) as {
      error?: string | { message?: string };
    };
    if (typeof parsed?.error === 'string' && parsed.error.trim()) {
      return parsed.error.trim();
    }
    if (
      parsed?.error &&
      typeof parsed.error === 'object' &&
      typeof parsed.error.message === 'string' &&
      parsed.error.message.trim()
    ) {
      return parsed.error.message.trim();
    }
  } catch {
    // Non-JSON error body (e.g., proxy HTML page)
  }

  return fallback;
}

function describeNonJsonResponse(
  rawText: string,
  sourceLabel: string
): string {
  const trimmed = (rawText || '').trim().toLowerCase();
  if (!trimmed) {
    return `The connection to ${sourceLabel} closed before returning an upload confirmation. Please try again. Existing website visual was not changed.`;
  }
  if (trimmed.startsWith('<!doctype') || trimmed.startsWith('<html')) {
    return `The upload gateway interrupted the request while sending to ${sourceLabel}. Please try again. Existing website visual was not changed.`;
  }
  return `Unexpected response format from ${sourceLabel}. Please try again. Existing website visual was not changed.`;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runWithChunkRetries<T>(
  operation: () => Promise<T>,
  maxAttempts = 3
): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await operation();
    } catch (err) {
      lastErr = err;
      if (isStrictValidationOrAuthError(err) || attempt === maxAttempts) {
        throw err;
      }
      await delay(attempt * 800);
    }
  }
  throw lastErr;
}

interface SignedUploadCredentials {
  cloudName: string;
  apiKey?: string;
  timestamp?: number;
  signature?: string;
  folder: string;
  uploadPreset?: string;
  usedSignedUpload: boolean;
}

async function resolveDirectUploadCredentials(
  options: UploadMediaToCloudinaryOptions
): Promise<SignedUploadCredentials> {
  const {
    resourceType,
    folder = 'weekly_ai_tools',
    idToken,
    cloudinaryStatus,
    publicCloudNameOverride = '',
    unsignedPresetOverride = '',
  } = options;

  const cloudName =
    cloudinaryStatus?.cloudName || publicCloudNameOverride.trim();

  if (cloudinaryStatus?.signedUploadReady !== false) {
    const signHeaders: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      'X-Admin-Workspace': 'active',
    };
    if (idToken) {
      signHeaders['X-Firebase-Token'] = idToken;
    }

    const fetchSignature = async (): Promise<SignedUploadCredentials | null> => {
      const signRes = await fetch('/api/cloudinary/sign', {
        method: 'POST',
        credentials: 'include',
        headers: signHeaders,
        body: JSON.stringify({
          folder,
          resourceType,
        }),
      });

      const rawSignText = await signRes.text();
      let parsedSignBody: {
        signature?: string;
        timestamp?: number;
        cloudName?: string;
        apiKey?: string;
        folder?: string;
        error?: string;
      } | null = null;
      try {
        parsedSignBody = JSON.parse(rawSignText);
      } catch {
        parsedSignBody = null;
      }

      if (
        signRes.ok &&
        parsedSignBody &&
        parsedSignBody.signature &&
        parsedSignBody.apiKey &&
        parsedSignBody.cloudName &&
        parsedSignBody.timestamp
      ) {
        return {
          cloudName: parsedSignBody.cloudName,
          apiKey: parsedSignBody.apiKey,
          timestamp: parsedSignBody.timestamp,
          signature: parsedSignBody.signature,
          folder: parsedSignBody.folder || folder,
          usedSignedUpload: true,
        };
      }

      if (signRes.status === 401 || signRes.status === 403) {
        throw createUploadError(
          parsedSignBody?.error ||
            'Admin session expired. Please sign in to the Admin Dashboard and try again.',
          { status: signRes.status, isValidationOrAuth: true }
        );
      }

      if (!cloudinaryStatus?.unsignedUploadReady) {
        throw createUploadError(
          parsedSignBody?.error ||
            (parsedSignBody === null
              ? describeNonJsonResponse(rawSignText, 'the upload signing service')
              : `Server upload signing failed (status ${signRes.status}). Existing website visual was not changed.`),
          {
            status: signRes.status,
            isNonJsonResponse: parsedSignBody === null,
          }
        );
      }

      return null;
    };

    const signed = await runWithChunkRetries(fetchSignature, 2);
    if (signed) {
      return signed;
    }
  }

  const preset =
    cloudinaryStatus?.uploadPreset || unsignedPresetOverride.trim();
  if (!cloudName || !preset) {
    throw createUploadError(
      'Cloudinary upload is not configured yet. Verify Cloudinary Settings before uploading.',
      { status: 400, isValidationOrAuth: true }
    );
  }

  return {
    cloudName,
    folder,
    uploadPreset: preset,
    usedSignedUpload: false,
  };
}

function sendDirectCloudinaryChunk(params: {
  uploadUrl: string;
  chunkBlob: Blob;
  filename: string;
  credentials: SignedUploadCredentials;
  chunk: UploadChunkPlan;
  uniqueUploadId: string;
  onChunkLoaded: (loadedBytes: number) => void;
}): Promise<CloudinaryUploadSuccessPayload | null> {
  const {
    uploadUrl,
    chunkBlob,
    filename,
    credentials,
    chunk,
    uniqueUploadId,
    onChunkLoaded,
  } = params;

  const formData = new FormData();
  formData.append('file', chunkBlob, filename);
  formData.append('folder', credentials.folder);

  if (
    credentials.usedSignedUpload &&
    credentials.apiKey &&
    credentials.timestamp &&
    credentials.signature
  ) {
    formData.append('api_key', credentials.apiKey);
    formData.append('timestamp', String(credentials.timestamp));
    formData.append('signature', credentials.signature);
  } else if (credentials.uploadPreset) {
    formData.append('upload_preset', credentials.uploadPreset);
  }

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', uploadUrl);
    xhr.timeout = 180_000;

    if (chunk.isMultiChunk) {
      xhr.setRequestHeader('X-Unique-Upload-Id', uniqueUploadId);
      xhr.setRequestHeader(
        'Content-Range',
        `bytes ${chunk.start}-${chunk.end}/${chunk.totalBytes}`
      );
    }

    xhr.upload.onprogress = (progressEvent) => {
      if (progressEvent.lengthComputable) {
        const chunkLen = chunk.end - chunk.start + 1;
        const clampedLoaded = Math.min(
          chunkLen,
          Math.round((progressEvent.loaded / progressEvent.total) * chunkLen)
        );
        onChunkLoaded(clampedLoaded);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        if (!chunk.isFinal) {
          onChunkLoaded(chunk.end - chunk.start + 1);
          resolve(null);
          return;
        }

        try {
          const parsed = validateCloudinaryPayload(JSON.parse(xhr.responseText));
          if (!parsed) {
            reject(
              createUploadError(
                'Cloudinary returned an incomplete response. Existing website visual was not changed.',
                { status: 502 }
              )
            );
            return;
          }
          resolve(parsed);
        } catch {
          reject(
            createUploadError(
              describeNonJsonResponse(xhr.responseText, 'Cloudinary'),
              { isNonJsonResponse: true }
            )
          );
        }
      } else {
        const msg = parseErrorMessage(
          xhr.responseText,
          `Cloudinary upload failed (status ${xhr.status}). Existing website visual was not changed.`
        );
        reject(
          createUploadError(msg, {
            status: xhr.status,
            isValidationOrAuth:
              xhr.status === 400 || xhr.status === 401 || xhr.status === 403,
          })
        );
      }
    };

    xhr.onerror = () => {
      reject(
        createUploadError(
          'Network error during direct upload to Cloudinary.',
          { isNetworkError: true }
        )
      );
    };

    xhr.ontimeout = () => {
      reject(
        createUploadError(
          'Direct upload to Cloudinary timed out before completing.',
          { isNetworkError: true }
        )
      );
    };

    xhr.send(formData);
  });
}

async function uploadDirectChunkedToCloudinary(
  options: UploadMediaToCloudinaryOptions
): Promise<CloudinaryUploadSuccessPayload> {
  const { file, resourceType, onProgress } = options;
  const credentials = await resolveDirectUploadCredentials(options);

  const uploadUrl = `https://api.cloudinary.com/v1_1/${encodeURIComponent(
    credentials.cloudName
  )}/${resourceType}/upload`;

  const chunks = computeUploadChunks(file.size, CLOUDINARY_CHUNK_SIZE_BYTES);
  const uniqueUploadId = createUniqueUploadId();

  let finalPayload: CloudinaryUploadSuccessPayload | null = null;

  for (const chunk of chunks) {
    const rawSlice = chunk.isMultiChunk
      ? file.slice(chunk.start, chunk.end + 1)
      : file;
    // Materialize bytes before XHR send so mobile gallery file handles never drop mid-upload
    const bytes = await readBlobSliceAsArrayBuffer(rawSlice);
    const materializedBlob = new Blob([bytes], {
      type: file.type || 'application/octet-stream',
    });

    finalPayload = await runWithChunkRetries(
      () =>
        sendDirectCloudinaryChunk({
          uploadUrl,
          chunkBlob: materializedBlob,
          filename: file.name,
          credentials,
          chunk,
          uniqueUploadId,
          onChunkLoaded: (loadedInChunk) => {
            if (!onProgress) return;
            const totalUploaded = chunk.start + loadedInChunk;
            const pct = Math.min(
              94,
              Math.max(1, Math.round((totalUploaded / chunk.totalBytes) * 94))
            );
            onProgress(pct);
          },
        }),
      3
    );
  }

  if (!finalPayload) {
    throw createUploadError(
      'Cloudinary did not confirm the final video chunk. Existing website visual was not changed.',
      { status: 502 }
    );
  }

  return finalPayload;
}

interface StagedChunkRequestParams {
  chunkBytes: ArrayBuffer;
  file: File;
  resourceType: 'image' | 'video';
  folder: string;
  idToken?: string;
  chunkStart: number;
  chunkEnd: number;
  totalBytes: number;
  uniqueUploadId: string;
  uploadTimestamp: number;
  onChunkLoaded: (loadedBytes: number) => void;
}

function buildStagedChunkHeaders(
  params: StagedChunkRequestParams
): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/octet-stream',
    'X-Requested-With': 'XMLHttpRequest',
    'X-Admin-Workspace': 'active',
    'X-Staging-Mode': '1',
    'X-File-Name': encodeURIComponent(params.file.name),
    'X-File-Mime': params.file.type || 'application/octet-stream',
    'X-Upload-Folder': params.folder,
    'X-Resource-Type': params.resourceType,
    'X-Unique-Upload-Id': params.uniqueUploadId,
    'X-Chunk-Start': String(params.chunkStart),
    'X-Chunk-End': String(params.chunkEnd),
    'X-Total-Bytes': String(params.totalBytes),
    'X-Upload-Timestamp': String(params.uploadTimestamp),
  };
  if (params.idToken) {
    headers['X-Firebase-Token'] = params.idToken;
  }
  return headers;
}

function sendStagedChunkViaXhr(
  params: StagedChunkRequestParams
): Promise<void> {
  const chunkLen = params.chunkEnd - params.chunkStart + 1;
  const headers = buildStagedChunkHeaders(params);

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/cloudinary/upload-chunk');
    xhr.withCredentials = true;
    xhr.timeout = 60_000;

    for (const [key, value] of Object.entries(headers)) {
      xhr.setRequestHeader(key, value);
    }

    xhr.upload.onprogress = (progressEvent) => {
      if (progressEvent.lengthComputable) {
        const loaded = Math.min(
          chunkLen,
          Math.round((progressEvent.loaded / progressEvent.total) * chunkLen)
        );
        params.onChunkLoaded(loaded);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        let parsedJson: Record<string, unknown>;
        try {
          parsedJson = JSON.parse(xhr.responseText) as Record<string, unknown>;
        } catch {
          reject(
            createUploadError(
              describeNonJsonResponse(xhr.responseText, 'the upload server'),
              { isNonJsonResponse: true }
            )
          );
          return;
        }
        if (parsedJson.staged === true) {
          params.onChunkLoaded(chunkLen);
          resolve();
          return;
        }
        reject(
          createUploadError(
            'Upload server did not confirm receipt of the file chunk. Please try again.',
            { status: 502 }
          )
        );
      } else {
        const msg = parseErrorMessage(
          xhr.responseText,
          `Upload chunk failed (status ${xhr.status}). Existing website visual was not changed.`
        );
        reject(
          createUploadError(msg, {
            status: xhr.status,
            isValidationOrAuth:
              xhr.status === 400 || xhr.status === 401 || xhr.status === 403,
          })
        );
      }
    };

    xhr.onerror = () => {
      reject(
        createUploadError(
          'Network error while sending file chunk to the upload server.',
          { isNetworkError: true }
        )
      );
    };

    xhr.ontimeout = () => {
      reject(
        createUploadError(
          'Upload chunk timed out before completing. Please try again with a stable connection.',
          { isNetworkError: true }
        )
      );
    };

    xhr.send(new Uint8Array(params.chunkBytes));
  });
}

async function sendStagedChunkViaFetch(
  params: StagedChunkRequestParams
): Promise<void> {
  const chunkLen = params.chunkEnd - params.chunkStart + 1;
  const headers = buildStagedChunkHeaders(params);
  const controller = new AbortController();
  const timeoutHandle = setTimeout(() => controller.abort(), 60_000);

  try {
    const res = await fetch('/api/cloudinary/upload-chunk', {
      method: 'POST',
      credentials: 'same-origin',
      headers,
      body: new Uint8Array(params.chunkBytes),
      signal: controller.signal,
    });

    const rawText = await res.text();
    if (!res.ok) {
      const msg = parseErrorMessage(
        rawText,
        `Upload chunk failed (status ${res.status}). Existing website visual was not changed.`
      );
      throw createUploadError(msg, {
        status: res.status,
        isValidationOrAuth:
          res.status === 400 || res.status === 401 || res.status === 403,
      });
    }

    let parsedJson: Record<string, unknown>;
    try {
      parsedJson = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      throw createUploadError(
        describeNonJsonResponse(rawText, 'the upload server'),
        { isNonJsonResponse: true }
      );
    }

    if (parsedJson.staged !== true) {
      throw createUploadError(
        'Upload server did not confirm receipt of the file chunk. Please try again.',
        { status: 502 }
      );
    }

    params.onChunkLoaded(chunkLen);
  } catch (err) {
    if (err instanceof Error && 'isValidationOrAuth' in err) {
      throw err;
    }
    if (err instanceof Error && 'status' in err) {
      throw err;
    }
    if (err instanceof Error && err.name === 'AbortError') {
      throw createUploadError(
        'Upload chunk timed out before completing. Please try again with a stable connection.',
        { isNetworkError: true }
      );
    }
    throw createUploadError(
      'Network error while sending file chunk to the upload server.',
      { isNetworkError: true }
    );
  } finally {
    clearTimeout(timeoutHandle);
  }
}

async function finalizeAndPollStagedUpload(params: {
  uploadId: string;
  idToken?: string;
  onProgress?: (percent: number) => void;
}): Promise<CloudinaryUploadSuccessPayload> {
  const { uploadId, idToken, onProgress } = params;
  const authHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
    'X-Admin-Workspace': 'active',
  };
  if (idToken) {
    authHeaders['X-Firebase-Token'] = idToken;
  }

  const triggerComplete = async (): Promise<
    | { done: true; result: CloudinaryUploadSuccessPayload }
    | { done: false; progress: number }
  > => {
    const res = await fetch('/api/cloudinary/upload-complete', {
      method: 'POST',
      credentials: 'same-origin',
      headers: authHeaders,
      body: JSON.stringify({ uploadId }),
    });
    const rawText = await res.text();
    let parsed: Record<string, unknown> | null = null;
    try {
      parsed = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      parsed = null;
    }

    if (!res.ok) {
      const msg = parseErrorMessage(
        rawText,
        `Could not finalize media upload (status ${res.status}). Existing website visual was not changed.`
      );
      throw createUploadError(msg, {
        status: res.status,
        isValidationOrAuth:
          res.status === 400 || res.status === 401 || res.status === 403,
      });
    }

    if (!parsed) {
      throw createUploadError(
        describeNonJsonResponse(rawText, 'the upload server'),
        { isNonJsonResponse: true }
      );
    }

    if (parsed.status === 'completed') {
      const valid = validateCloudinaryPayload(parsed.result);
      if (!valid) {
        throw createUploadError(
          'Upload server returned an incomplete Cloudinary response. Existing website visual was not changed.',
          { status: 502 }
        );
      }
      return { done: true, result: valid };
    }

    return {
      done: false,
      progress: typeof parsed.progress === 'number' ? parsed.progress : 5,
    };
  };

  const initial = await runWithChunkRetries(triggerComplete, 3);
  if (initial.done) {
    if (onProgress) onProgress(98);
    return initial.result;
  }

  const maxPollDeadline = Date.now() + 240_000; // up to 4 minutes for large video processing
  let consecutivePollErrors = 0;

  while (Date.now() < maxPollDeadline) {
    await delay(900);
    try {
      const pollHeaders: Record<string, string> = {
        'X-Admin-Workspace': 'active',
      };
      if (idToken) {
        pollHeaders['X-Firebase-Token'] = idToken;
      }
      const res = await fetch(
        `/api/cloudinary/upload-status/${encodeURIComponent(uploadId)}`,
        {
          method: 'GET',
          credentials: 'same-origin',
          cache: 'no-store',
          headers: pollHeaders,
        }
      );
      const rawText = await res.text();
      let parsed: Record<string, unknown> | null = null;
      try {
        parsed = JSON.parse(rawText) as Record<string, unknown>;
      } catch {
        parsed = null;
      }

      if (!res.ok) {
        if (res.status === 401 || res.status === 403 || res.status === 404) {
          throw createUploadError(
            parseErrorMessage(
              rawText,
              'Upload session expired before completing. Please try again.'
            ),
            { status: res.status, isValidationOrAuth: res.status !== 404 }
          );
        }
        consecutivePollErrors += 1;
        if (consecutivePollErrors >= 6) {
          throw createUploadError(
            parseErrorMessage(
              rawText,
              'Lost connection while checking video upload status. Please try again.'
            ),
            { status: res.status }
          );
        }
        continue;
      }

      consecutivePollErrors = 0;
      if (!parsed) continue;

      if (parsed.status === 'completed') {
        const valid = validateCloudinaryPayload(parsed.result);
        if (!valid) {
          throw createUploadError(
            'Upload server returned an incomplete Cloudinary response. Existing website visual was not changed.',
            { status: 502 }
          );
        }
        if (onProgress) onProgress(98);
        return valid;
      }

      if (parsed.status === 'failed') {
        throw createUploadError(
          typeof parsed.error === 'string' && parsed.error.trim()
            ? parsed.error.trim()
            : 'Cloudinary transfer failed. Existing website visual was not changed.',
          { status: 502 }
        );
      }

      if (onProgress) {
        const upstreamPct =
          typeof parsed.progress === 'number' ? parsed.progress : 10;
        const overallPct = Math.min(
          97,
          Math.max(74, Math.round(74 + (upstreamPct / 100) * 23))
        );
        onProgress(overallPct);
      }
    } catch (err) {
      if (isStrictValidationOrAuthError(err)) {
        throw err;
      }
      if (
        err instanceof Error &&
        'status' in err &&
        (err as UploadError).status === 502
      ) {
        throw err;
      }
      consecutivePollErrors += 1;
      if (consecutivePollErrors >= 6) {
        throw err instanceof Error
          ? err
          : createUploadError(
              'Network error while finalizing video upload. Please try again.',
              { isNetworkError: true }
            );
      }
    }
  }

  throw createUploadError(
    'Video upload took longer than expected to finalize on Cloudinary. Please try again.',
    { isNetworkError: true }
  );
}

/**
 * Resilient same-origin staged micro-chunk uploader:
 * - Reads each <= 768 KiB slice into an ArrayBuffer so mobile gallery handles never drop.
 * - Alternates XHR and Fetch across retries, and adaptively downsizes chunks to 256 KiB
 *   if a mobile network or reverse proxy drops larger requests.
 * - Finalizes asynchronously on the server and polls status so large videos never hit gateway timeouts.
 */
async function uploadViaStagedServerProxy(
  options: UploadMediaToCloudinaryOptions
): Promise<CloudinaryUploadSuccessPayload> {
  const {
    file,
    resourceType,
    folder = 'weekly_ai_tools',
    idToken,
    onProgress,
  } = options;

  const uniqueUploadId = createUniqueUploadId();
  const uploadTimestamp = Math.floor(Date.now() / 1000);
  let currentChunkSize = SERVER_PROXY_CHUNK_SIZE_BYTES;
  let offset = 0;

  while (offset < file.size) {
    const chunkEnd = Math.min(file.size - 1, offset + currentChunkSize - 1);
    const chunkBytes = await readBlobSliceAsArrayBuffer(
      file.slice(offset, chunkEnd + 1)
    );

    const chunkParams: StagedChunkRequestParams = {
      chunkBytes,
      file,
      resourceType,
      folder,
      idToken,
      chunkStart: offset,
      chunkEnd,
      totalBytes: file.size,
      uniqueUploadId,
      uploadTimestamp,
      onChunkLoaded: (loadedInChunk) => {
        if (!onProgress) return;
        const totalUploaded = offset + loadedInChunk;
        const pct = Math.min(
          73,
          Math.max(1, Math.round((totalUploaded / file.size) * 73))
        );
        onProgress(pct);
      },
    };

    let chunkSent = false;
    let lastChunkErr: unknown = null;
    let downsizeAndRetry = false;

    for (let attempt = 1; attempt <= 4; attempt += 1) {
      try {
        if (attempt % 2 === 1) {
          await sendStagedChunkViaXhr(chunkParams);
        } else {
          await sendStagedChunkViaFetch(chunkParams);
        }
        chunkSent = true;
        break;
      } catch (err) {
        lastChunkErr = err;
        if (isStrictValidationOrAuthError(err)) {
          throw err;
        }

        // If 768 KiB failed on both XHR and Fetch, adaptively shrink to 256 KiB micro-chunks
        if (
          attempt === 2 &&
          currentChunkSize > SERVER_PROXY_FALLBACK_CHUNK_SIZE_BYTES
        ) {
          currentChunkSize = SERVER_PROXY_FALLBACK_CHUNK_SIZE_BYTES;
          downsizeAndRetry = true;
          await delay(500);
          break;
        }

        if (attempt < 4) {
          await delay(attempt * 700);
        }
      }
    }

    if (downsizeAndRetry) {
      continue;
    }

    if (!chunkSent) {
      throw lastChunkErr instanceof Error
        ? lastChunkErr
        : createUploadError(
            'Network error while sending file chunk to the upload server.',
            { isNetworkError: true }
          );
    }

    offset = chunkEnd + 1;
  }

  if (onProgress) {
    onProgress(74);
  }

  return finalizeAndPollStagedUpload({
    uploadId: uniqueUploadId,
    idToken,
    onProgress,
  });
}

async function uploadViaServerProxy(
  options: UploadMediaToCloudinaryOptions
): Promise<CloudinaryUploadSuccessPayload> {
  const { file, resourceType, folder = 'weekly_ai_tools', idToken, onProgress } =
    options;
  const fileBytes = await readBlobSliceAsArrayBuffer(file);

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/cloudinary/upload');
    xhr.withCredentials = true;
    xhr.timeout = 90_000;

    xhr.setRequestHeader('Content-Type', 'application/octet-stream');
    xhr.setRequestHeader('X-Requested-With', 'XMLHttpRequest');
    xhr.setRequestHeader('X-Admin-Workspace', 'active');
    xhr.setRequestHeader('X-File-Name', encodeURIComponent(file.name));
    xhr.setRequestHeader(
      'X-File-Mime',
      file.type || 'application/octet-stream'
    );
    xhr.setRequestHeader('X-Upload-Folder', folder);
    xhr.setRequestHeader('X-Resource-Type', resourceType);
    if (idToken) {
      xhr.setRequestHeader('X-Firebase-Token', idToken);
    }

    xhr.upload.onprogress = (progressEvent) => {
      if (progressEvent.lengthComputable && onProgress) {
        const pct = Math.min(
          82,
          Math.max(
            1,
            Math.round((progressEvent.loaded / progressEvent.total) * 82)
          )
        );
        onProgress(pct);
      }
    };

    xhr.upload.onload = () => {
      if (onProgress) {
        onProgress(88);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const parsed = validateCloudinaryPayload(JSON.parse(xhr.responseText));
          if (!parsed) {
            reject(
              createUploadError(
                'Upload server returned an incomplete Cloudinary response. Existing website visual was not changed.',
                { status: 502 }
              )
            );
            return;
          }
          resolve(parsed);
        } catch {
          reject(
            createUploadError(
              describeNonJsonResponse(xhr.responseText, 'the upload server'),
              { isNonJsonResponse: true }
            )
          );
        }
      } else {
        const msg = parseErrorMessage(
          xhr.responseText,
          `Upload failed (status ${xhr.status}). Existing website visual was not changed.`
        );
        reject(
          createUploadError(msg, {
            status: xhr.status,
            isValidationOrAuth:
              xhr.status === 400 || xhr.status === 401 || xhr.status === 403,
          })
        );
      }
    };

    xhr.onerror = () => {
      reject(
        createUploadError(
          'Network error while sending file to the upload server.',
          { isNetworkError: true }
        )
      );
    };

    xhr.ontimeout = () => {
      reject(
        createUploadError(
          'Upload timed out before completing. Please try again with a stable connection.',
          { isNetworkError: true }
        )
      );
    };

    xhr.send(new Uint8Array(fileBytes));
  });
}

function chooseMostInformativeError(
  primaryErr: unknown,
  fallbackErr: unknown
): Error {
  const primary: UploadError =
    primaryErr instanceof Error
      ? (primaryErr as UploadError)
      : createUploadError('Upload failed.');
  const fallback: UploadError =
    fallbackErr instanceof Error
      ? (fallbackErr as UploadError)
      : createUploadError('Upload failed.');

  // Prefer a concrete validation/auth/server message over a generic network/HTML gateway failure
  if (fallback.isValidationOrAuth) return fallback;
  if (primary.isValidationOrAuth) return primary;
  if (primary.isNonJsonResponse && !fallback.isNonJsonResponse) return fallback;
  if (primary.isNetworkError && !fallback.isNetworkError) return fallback;
  return primary.message ? primary : fallback;
}

// Cloudinary free/standard image limit is 10,485,760 bytes (10 MB).
// Compress oversized photos (> 9 MB) and BMP/TIFF/JFIF captures cleanly on-device when possible.
const CLOUDINARY_SAFE_IMAGE_TARGET_BYTES = 9 * 1024 * 1024;
const CLOUDINARY_MAX_IMAGE_DIMENSION = 2400;

function encodeCanvasBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), mimeType, quality);
    } catch {
      resolve(null);
    }
  });
}

function loadFileAsImageElement(file: File): Promise<HTMLImageElement | null> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(null);
    };
    img.src = objectUrl;
  });
}

export async function prepareImageFileForCloudinaryUpload(
  file: File
): Promise<File> {
  if (!file || typeof document === 'undefined') return file;
  const normalizedMime = (file.type || '').toLowerCase();
  const isAnimatedGif =
    normalizedMime === 'image/gif' || /\.gif$/i.test(file.name);
  if (isAnimatedGif) return file;

  const needsFormatNormalization =
    normalizedMime === 'image/bmp' ||
    normalizedMime === 'image/x-ms-bmp' ||
    normalizedMime === 'image/tiff' ||
    /\.(bmp|tiff?|jfif)$/i.test(file.name);
  const needsSizeCompression = file.size > CLOUDINARY_SAFE_IMAGE_TARGET_BYTES;

  if (!needsFormatNormalization && !needsSizeCompression) {
    return file;
  }

  try {
    const img = await loadFileAsImageElement(file);
    if (!img || !img.naturalWidth || !img.naturalHeight) {
      return file;
    }

    const scale = Math.min(
      1,
      CLOUDINARY_MAX_IMAGE_DIMENSION /
        Math.max(img.naturalWidth, img.naturalHeight)
    );
    const targetW = Math.max(1, Math.round(img.naturalWidth * scale));
    const targetH = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, targetW, targetH);

    for (const mime of ['image/webp', 'image/jpeg'] as const) {
      for (const quality of [0.9, 0.8, 0.68]) {
        const blob = await encodeCanvasBlob(canvas, mime, quality);
        if (
          blob &&
          blob.size > 0 &&
          blob.size <= CLOUDINARY_SAFE_IMAGE_TARGET_BYTES
        ) {
          const ext = mime === 'image/webp' ? 'webp' : 'jpg';
          const baseName =
            file.name.replace(/\.[^/.]+$/, '').trim() || 'upload';
          return new File([blob], `${baseName}.${ext}`, {
            type: mime,
            lastModified: file.lastModified || Date.now(),
          });
        }
      }
    }
  } catch {
    // Fall back safely to original file if browser canvas cannot decode format (e.g. HEIC)
  }
  return file;
}

/**
 * Dual-path resilient Cloudinary uploader:
 * - For videos (up to 100 MB) and images > 768 KiB:
 *   1) Uploads in resilient 768 KiB (adaptively shrinking to 256 KiB) same-origin micro-chunks
 *      staged on the app server and finalized asynchronously to Cloudinary.
 *   2) Automatically falls back to direct signed chunked upload to Cloudinary if the server proxy path fails.
 * - For small images (<= 768 KiB):
 *   1) Fast single-shot same-origin proxy (`POST /api/cloudinary/upload`).
 *   2) Automatic fallback to staged micro-chunk proxy, then direct signed upload.
 */
export async function uploadMediaToCloudinary(
  options: UploadMediaToCloudinaryOptions
): Promise<CloudinaryUploadSuccessPayload> {
  const preparedFile =
    options.resourceType === 'image'
      ? await prepareImageFileForCloudinaryUpload(options.file)
      : options.file;

  const effectiveOptions: UploadMediaToCloudinaryOptions =
    preparedFile === options.file
      ? options
      : { ...options, file: preparedFile };

  const {
    file,
    resourceType,
    cloudinaryStatus,
    publicCloudNameOverride,
    unsignedPresetOverride,
    onProgress,
  } = effectiveOptions;

  if (!file || file.size <= 0) {
    throw createUploadError(
      'Selected file is empty. Please choose a valid image or video.',
      { status: 400, isValidationOrAuth: true }
    );
  }

  const hasCustomClientUnsignedOnly =
    cloudinaryStatus?.configured === false &&
    Boolean(publicCloudNameOverride?.trim() && unsignedPresetOverride?.trim());

  if (hasCustomClientUnsignedOnly) {
    return uploadDirectChunkedToCloudinary(effectiveOptions);
  }

  // Videos and files > 768 KiB: Staged Micro-Chunk Server Proxy -> Direct Signed Chunked Fallback
  if (resourceType === 'video' || file.size > SMALL_IMAGE_PROXY_MAX_BYTES) {
    try {
      return await uploadViaStagedServerProxy(effectiveOptions);
    } catch (stagedErr) {
      if (isStrictValidationOrAuthError(stagedErr)) {
        throw stagedErr;
      }

      if (onProgress) {
        onProgress(5);
      }

      try {
        return await uploadDirectChunkedToCloudinary(effectiveOptions);
      } catch (directErr) {
        throw chooseMostInformativeError(stagedErr, directErr);
      }
    }
  }

  // Small images (<= 768 KiB): Single-shot Server Proxy -> Staged Micro-Chunk -> Direct Signed Fallback
  try {
    return await uploadViaServerProxy(effectiveOptions);
  } catch (proxyErr) {
    if (isStrictValidationOrAuthError(proxyErr)) {
      throw proxyErr;
    }

    if (onProgress) {
      onProgress(5);
    }

    try {
      return await uploadViaStagedServerProxy(effectiveOptions);
    } catch (stagedErr) {
      if (isStrictValidationOrAuthError(stagedErr)) {
        throw stagedErr;
      }

      try {
        return await uploadDirectChunkedToCloudinary(effectiveOptions);
      } catch (directErr) {
        throw chooseMostInformativeError(stagedErr, directErr);
      }
    }
  }
}
