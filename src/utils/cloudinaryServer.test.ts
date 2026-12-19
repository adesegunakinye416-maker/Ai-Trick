import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CLOUDINARY_UPSTREAM_CHUNK_BYTES,
  MAX_CHUNK_PROXY_BYTES,
  MAX_PROXY_IMAGE_BYTES,
  MAX_PROXY_VIDEO_BYTES,
  MAX_TOTAL_VIDEO_BYTES,
  SERVER_PROXY_CHUNK_SIZE_BYTES,
  SERVER_PROXY_FALLBACK_CHUNK_SIZE_BYTES,
  computeReceivedByteCount,
  generateCloudinarySignature,
  isByteRangeComplete,
  mergeByteRanges,
  sanitizeUniqueUploadId,
  sanitizeUploadFilename,
  sanitizeUploadFolder,
  validateChunkProxyUpload,
  validateServerProxyUpload,
} from './cloudinaryServer';
import {
  CLOUDINARY_CHUNK_SIZE_BYTES,
  computeUploadChunks,
  createUniqueUploadId,
  isFileReadPermissionError,
  snapshotBrowserFile,
} from './cloudinaryUploadClient';
import { validateMediaUploadFile } from './websiteMediaManager';

test('sanitizeUploadFolder strips traversal and unsafe characters', () => {
  assert.equal(sanitizeUploadFolder('weekly_ai_tools'), 'weekly_ai_tools');
  assert.equal(
    sanitizeUploadFolder('/weekly_ai_tools//hero/'),
    'weekly_ai_tools/hero'
  );
  assert.equal(sanitizeUploadFolder('../etc/passwd'), 'etc/passwd');
  assert.equal(sanitizeUploadFolder('   '), 'weekly_ai_tools');
});

test('sanitizeUploadFilename strips paths and preserves clean extensions', () => {
  assert.equal(
    sanitizeUploadFilename('C:\\Users\\demo\\hero%20banner.png'),
    'hero banner.png'
  );
  assert.equal(sanitizeUploadFilename('../../secret.jpg'), 'secret.jpg');
  assert.equal(sanitizeUploadFilename(''), 'upload.bin');
});

test('sanitizeUniqueUploadId validates and sanitizes chunk upload identifiers', () => {
  assert.equal(sanitizeUniqueUploadId('wat_abc123_99ff'), 'wat_abc123_99ff');
  assert.equal(sanitizeUniqueUploadId('short'), '');
  assert.equal(
    sanitizeUniqueUploadId('wat/../bad$id_123456'),
    'watbadid_123456'
  );
  assert.equal(createUniqueUploadId().startsWith('wat_'), true);
});

test('validateServerProxyUpload accepts valid images and videos and rejects unsafe or oversized files', () => {
  const validPng = validateServerProxyUpload({
    byteLength: 512_000,
    filename: 'roadblock-01.png',
    mimeType: 'image/png',
    requestedResourceType: 'image',
  });
  assert.equal(validPng.valid, true);
  assert.equal(validPng.resourceType, 'image');

  const validOctetImage = validateServerProxyUpload({
    byteLength: 100_000,
    filename: 'photo.webp',
    mimeType: 'application/octet-stream',
  });
  assert.equal(validOctetImage.valid, true);
  assert.equal(validOctetImage.resourceType, 'image');

  const validMp4 = validateServerProxyUpload({
    byteLength: 4_000_000,
    filename: 'demo.mp4',
    mimeType: 'video/mp4',
  });
  assert.equal(validMp4.valid, true);
  assert.equal(validMp4.resourceType, 'video');

  const validMkv = validateServerProxyUpload({
    byteLength: 2_500_000,
    filename: 'showcase.mkv',
    mimeType: 'video/x-matroska',
    requestedResourceType: 'video',
  });
  assert.equal(validMkv.valid, true);
  assert.equal(validMkv.resourceType, 'video');

  const valid3gp = validateServerProxyUpload({
    byteLength: 1_500_000,
    filename: 'mobile-clip.3gp',
    mimeType: 'application/octet-stream',
    requestedResourceType: 'video',
  });
  assert.equal(valid3gp.valid, true);
  assert.equal(valid3gp.resourceType, 'video');

  assert.equal(
    validateServerProxyUpload({
      byteLength: 0,
      filename: 'empty.png',
      mimeType: 'image/png',
    }).valid,
    false
  );

  assert.equal(
    validateServerProxyUpload({
      byteLength: 1024,
      filename: 'script.html',
      mimeType: 'text/html',
    }).valid,
    false
  );

  assert.equal(
    validateServerProxyUpload({
      byteLength: MAX_PROXY_IMAGE_BYTES + 1,
      filename: 'huge.jpg',
      mimeType: 'image/jpeg',
    }).valid,
    false
  );

  assert.equal(
    validateServerProxyUpload({
      byteLength: MAX_PROXY_VIDEO_BYTES + 1,
      filename: 'huge.mp4',
      mimeType: 'video/mp4',
    }).valid,
    false
  );

  const sig = generateCloudinarySignature(
    { folder: 'weekly_ai_tools', timestamp: 1700000000 },
    'test_secret'
  );
  assert.equal(sig.length, 40);
});

test('validateChunkProxyUpload validates byte ranges, limits, and final-chunk detection', () => {
  const totalBytes = 12_000_000;
  const firstChunk = validateChunkProxyUpload({
    chunkByteLength: 5_500_000,
    chunkStart: 0,
    chunkEnd: 5_499_999,
    totalBytes,
    uniqueUploadId: 'wat_test_123456',
    filename: 'cinema-trailer.mp4',
    mimeType: 'video/mp4',
    requestedResourceType: 'video',
  });
  assert.equal(firstChunk.valid, true);
  assert.equal(firstChunk.isFinalChunk, false);
  assert.equal(firstChunk.contentRange, 'bytes 0-5499999/12000000');

  const finalChunk = validateChunkProxyUpload({
    chunkByteLength: 1_000_000,
    chunkStart: 11_000_000,
    chunkEnd: 11_999_999,
    totalBytes,
    uniqueUploadId: 'wat_test_123456',
    filename: 'cinema-trailer.mp4',
    mimeType: 'video/mp4',
    requestedResourceType: 'video',
  });
  assert.equal(finalChunk.valid, true);
  assert.equal(finalChunk.isFinalChunk, true);
  assert.equal(finalChunk.contentRange, 'bytes 11000000-11999999/12000000');

  // Mismatched chunkByteLength vs start..end
  assert.equal(
    validateChunkProxyUpload({
      chunkByteLength: 500,
      chunkStart: 0,
      chunkEnd: 999,
      totalBytes: 2000,
      uniqueUploadId: 'wat_test_123456',
      filename: 'clip.mp4',
      mimeType: 'video/mp4',
    }).valid,
    false
  );

  // Oversized single chunk > 7 MB
  assert.equal(
    validateChunkProxyUpload({
      chunkByteLength: MAX_CHUNK_PROXY_BYTES + 1,
      chunkStart: 0,
      chunkEnd: MAX_CHUNK_PROXY_BYTES,
      totalBytes: MAX_CHUNK_PROXY_BYTES + 1,
      uniqueUploadId: 'wat_test_123456',
      filename: 'clip.mp4',
      mimeType: 'video/mp4',
    }).valid,
    false
  );

  // Total video size > 100 MB rejected
  assert.equal(
    validateChunkProxyUpload({
      chunkByteLength: 5_500_000,
      chunkStart: 0,
      chunkEnd: 5_499_999,
      totalBytes: MAX_TOTAL_VIDEO_BYTES + 1,
      uniqueUploadId: 'wat_test_123456',
      filename: 'huge.mp4',
      mimeType: 'video/mp4',
    }).valid,
    false
  );
});

test('computeUploadChunks splits large videos into >= 5 MB non-final chunks within 7 MB server limit', () => {
  assert.deepEqual(computeUploadChunks(0), []);

  const smallFile = computeUploadChunks(2_000_000);
  assert.equal(smallFile.length, 1);
  assert.equal(smallFile[0].isMultiChunk, false);
  assert.equal(smallFile[0].isFinal, true);
  assert.equal(smallFile[0].start, 0);
  assert.equal(smallFile[0].end, 1_999_999);

  const largeVideo = computeUploadChunks(13_200_000);
  assert.equal(largeVideo.length, 3);
  assert.equal(largeVideo[0].isMultiChunk, true);
  assert.equal(largeVideo[0].isFinal, false);
  assert.equal(
    largeVideo[0].end - largeVideo[0].start + 1,
    CLOUDINARY_CHUNK_SIZE_BYTES
  );
  assert.equal(
    largeVideo[1].end - largeVideo[1].start + 1,
    CLOUDINARY_CHUNK_SIZE_BYTES
  );
  assert.equal(largeVideo[2].isFinal, true);
  assert.equal(largeVideo[2].end, 13_199_999);

  for (const chunk of largeVideo) {
    const size = chunk.end - chunk.start + 1;
    assert.ok(size <= MAX_CHUNK_PROXY_BYTES);
    if (!chunk.isFinal) {
      assert.ok(size >= 5_000_000);
    }
  }
});

test('mergeByteRanges handles sequential, out-of-order, duplicate, and adaptive downsized micro-chunks', () => {
  assert.ok(SERVER_PROXY_CHUNK_SIZE_BYTES <= 1024 * 1024);
  assert.ok(
    SERVER_PROXY_FALLBACK_CHUNK_SIZE_BYTES < SERVER_PROXY_CHUNK_SIZE_BYTES
  );
  assert.ok(CLOUDINARY_UPSTREAM_CHUNK_BYTES >= 5_000_000);

  // Sequential + duplicate retry + adaptive sub-chunk split
  let ranges = mergeByteRanges([], { start: 0, end: 786_431 });
  assert.equal(computeReceivedByteCount(ranges), 786_432);
  assert.equal(isByteRangeComplete(ranges, 1_200_000), false);

  // Out-of-order tail chunk arrives before middle chunk
  ranges = mergeByteRanges(ranges, { start: 1_048_576, end: 1_199_999 });
  assert.equal(ranges.length, 2);
  assert.equal(isByteRangeComplete(ranges, 1_200_000), false);

  // Duplicate retry of first chunk does not inflate byte count
  ranges = mergeByteRanges(ranges, { start: 0, end: 786_431 });
  assert.equal(computeReceivedByteCount(ranges), 786_432 + (1_200_000 - 1_048_576));

  // Adaptive smaller middle chunk bridges the gap seamlessly
  ranges = mergeByteRanges(ranges, { start: 786_432, end: 1_048_575 });
  assert.deepEqual(ranges, [{ start: 0, end: 1_199_999 }]);
  assert.equal(computeReceivedByteCount(ranges), 1_200_000);
  assert.equal(isByteRangeComplete(ranges, 1_200_000), true);
  assert.equal(isByteRangeComplete(ranges, 1_200_001), false);
});

test('snapshotBrowserFile preserves exact bytes and metadata while detaching from source handle', async () => {
  const payload = new Uint8Array(128_000);
  for (let i = 0; i < payload.length; i += 1) {
    payload[i] = i % 251;
  }
  const sourceFile = new File([payload], 'demo-clip.mp4', {
    type: 'video/mp4',
    lastModified: 1700000000000,
  });

  const snapshotted = await snapshotBrowserFile(sourceFile);
  assert.notEqual(snapshotted, sourceFile);
  assert.equal(snapshotted.name, 'demo-clip.mp4');
  assert.equal(snapshotted.type, 'video/mp4');
  assert.equal(snapshotted.size, payload.length);

  const copiedBytes = new Uint8Array(await snapshotted.arrayBuffer());
  assert.deepEqual(copiedBytes, payload);

  const notReadableErr = new Error(
    'The requested file could not be read, typically due to permission problems that have occurred after a reference to a file was acquired.'
  );
  notReadableErr.name = 'NotReadableError';
  assert.equal(isFileReadPermissionError(notReadableErr), true);
  assert.equal(isFileReadPermissionError(new Error('Network timeout')), false);
});

test('validateServerProxyUpload and validateMediaUploadFile accept HEIC, BMP, JFIF, and extensionless mobile gallery files while blocking SVG/HTML', () => {
  const heicServer = validateServerProxyUpload({
    byteLength: 420_000,
    filename: 'IMG_4021.HEIC',
    mimeType: 'image/heic',
    requestedResourceType: 'image',
  });
  assert.equal(heicServer.valid, true);
  assert.equal(heicServer.resourceType, 'image');

  const bmpServer = validateServerProxyUpload({
    byteLength: 420_000,
    filename: 'capture.bmp',
    mimeType: 'image/bmp',
  });
  assert.equal(bmpServer.valid, true);
  assert.equal(bmpServer.resourceType, 'image');

  const jfifServer = validateServerProxyUpload({
    byteLength: 420_000,
    filename: 'whatsapp_proof.jfif',
    mimeType: 'application/octet-stream',
  });
  assert.equal(jfifServer.valid, true);
  assert.equal(jfifServer.resourceType, 'image');

  const extensionlessImage = validateServerProxyUpload({
    byteLength: 310_000,
    filename: '1000012345',
    mimeType: 'image/jpeg',
  });
  assert.equal(extensionlessImage.valid, true);
  assert.equal(extensionlessImage.resourceType, 'image');
  assert.equal(extensionlessImage.safeFilename, '1000012345.jpg');

  const extensionlessVideo = validateServerProxyUpload({
    byteLength: 1_310_000,
    filename: '1000012346',
    mimeType: 'video/mp4',
  });
  assert.equal(extensionlessVideo.valid, true);
  assert.equal(extensionlessVideo.resourceType, 'video');
  assert.equal(extensionlessVideo.safeFilename, '1000012346.mp4');

  const svgServer = validateServerProxyUpload({
    byteLength: 1024,
    filename: 'icon.svg',
    mimeType: 'image/svg+xml',
  });
  assert.equal(svgServer.valid, false);

  const clientHeic = validateMediaUploadFile(
    new File([new Uint8Array(1024)], 'IMG_4021.HEIC', { type: 'image/heic' }),
    'any'
  );
  assert.equal(clientHeic.valid, true);
  assert.equal(clientHeic.resourceType, 'image');

  const clientExtensionlessImg = validateMediaUploadFile(
    new File([new Uint8Array(1024)], '1000012345', { type: 'image/jpeg' }),
    'any'
  );
  assert.equal(clientExtensionlessImg.valid, true);
  assert.equal(clientExtensionlessImg.resourceType, 'image');

  const clientExtensionlessVid = validateMediaUploadFile(
    new File([new Uint8Array(1024)], '1000012346', { type: 'video/mp4' }),
    'any'
  );
  assert.equal(clientExtensionlessVid.valid, true);
  assert.equal(clientExtensionlessVid.resourceType, 'video');

  const clientSvg = validateMediaUploadFile(
    new File([new Uint8Array(256)], 'bad.svg', { type: 'image/svg+xml' }),
    'any'
  );
  assert.equal(clientSvg.valid, false);

  const clientHtml = validateMediaUploadFile(
    new File([new Uint8Array(256)], 'bad.html', { type: 'text/html' }),
    'any'
  );
  assert.equal(clientHtml.valid, false);
});



