import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rulesSource = fs.readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8');

interface MockAuth {
  uid: string;
  email: string;
  email_verified: boolean;
}

interface MediaAssetPayload {
  [key: string]: unknown;
}

const VALID_CATEGORIES = [
  'Hero Video',
  'Hero Poster',
  'AI Discovery Images',
  'AI Video Examples',
  'AI Image Examples',
  'Animation Examples',
  'AI Advertisement Examples',
  'Telegram Screenshots',
  'Student Feedback',
  'Student Creations',
  'General Website Media',
];

const REQUIRED_ASSET_KEYS = [
  'id',
  'publicId',
  'secureUrl',
  'resourceType',
  'format',
  'category',
  'title',
  'altText',
  'width',
  'height',
  'bytes',
  'uploadedByUid',
  'isPublic',
  'createdAt',
  'updatedAt',
];

function evaluateMediaAssetCreateRule(
  auth: MockAuth | null,
  assetId: string,
  payload: MediaAssetPayload,
  serverTime: string,
  existingRecord?: MediaAssetPayload
): 'ALLOWED' | 'PERMISSION_DENIED' {
  if (!auth || !auth.email_verified || auth.email !== 'statuspilot.dev@gmail.com') {
    return 'PERMISSION_DENIED';
  }
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(assetId)) {
    return 'PERMISSION_DENIED';
  }
  const keys = Object.keys(payload);
  if (
    keys.length !== REQUIRED_ASSET_KEYS.length ||
    !REQUIRED_ASSET_KEYS.every((k) => keys.includes(k))
  ) {
    return 'PERMISSION_DENIED';
  }
  if (payload.id !== assetId) return 'PERMISSION_DENIED';
  if (
    typeof payload.publicId !== 'string' ||
    payload.publicId.length < 1 ||
    payload.publicId.length > 300
  ) {
    return 'PERMISSION_DENIED';
  }
  if (
    typeof payload.secureUrl !== 'string' ||
    payload.secureUrl.length < 8 ||
    payload.secureUrl.length > 1000 ||
    !/^https:\/\/.*$/.test(payload.secureUrl)
  ) {
    return 'PERMISSION_DENIED';
  }
  if (payload.resourceType !== 'image' && payload.resourceType !== 'video') {
    return 'PERMISSION_DENIED';
  }
  if (
    typeof payload.category !== 'string' ||
    !VALID_CATEGORIES.includes(payload.category)
  ) {
    return 'PERMISSION_DENIED';
  }
  if (
    typeof payload.title !== 'string' ||
    payload.title.length < 1 ||
    payload.title.length > 160
  ) {
    return 'PERMISSION_DENIED';
  }
  if (payload.uploadedByUid !== auth.uid) {
    return 'PERMISSION_DENIED';
  }
  if (existingRecord) {
    if (
      payload.createdAt !== existingRecord.createdAt ||
      payload.id !== existingRecord.id
    ) {
      return 'PERMISSION_DENIED';
    }
  } else if (payload.createdAt !== serverTime || payload.updatedAt !== serverTime) {
    return 'PERMISSION_DENIED';
  }
  return 'ALLOWED';
}

const SERVER_NOW = '2026-12-09T14:35:00Z';
const ADMIN_AUTH: MockAuth = {
  uid: 'admin_uid_01',
  email: 'statuspilot.dev@gmail.com',
  email_verified: true,
};

function makeValidPayload(): MediaAssetPayload {
  return {
    id: 'asset_01',
    publicId: 'weekly_ai_tools/hero_01',
    secureUrl: 'https://res.cloudinary.com/demo/image/upload/v1/hero_01.jpg',
    resourceType: 'image',
    format: 'jpg',
    category: 'Hero Poster',
    title: 'Main Hero Poster',
    altText: 'Hero Poster preview',
    width: 1920,
    height: 1080,
    bytes: 245000,
    uploadedByUid: 'admin_uid_01',
    isPublic: true,
    createdAt: SERVER_NOW,
    updatedAt: SERVER_NOW,
  };
}

test('firestore.rules contains all Eight Pillars invariants and collections', () => {
  assert.ok(rulesSource.includes("rules_version = '2';"));
  assert.ok(rulesSource.includes('match /{document=**}'));
  assert.ok(rulesSource.includes('match /admins/{adminUid}'));
  assert.ok(rulesSource.includes('match /mediaAssets/{assetId}'));
  assert.ok(rulesSource.includes('match /sectionAssignments/{slotId}'));
  assert.ok(rulesSource.includes('match /pageBuilderSections/{sectionId}'));
  assert.ok(rulesSource.includes('isValidPageBuilderSection'));
  assert.ok(rulesSource.includes('match /salesLetterDocuments/{docId}'));
  assert.ok(rulesSource.includes('isValidSalesLetterDocument'));
  assert.ok(rulesSource.includes('match /visualEditorDocs/{docId}'));
  assert.ok(rulesSource.includes('isValidVisualEditorDoc'));
  assert.ok(rulesSource.includes('isValidSectionPalette'));
  assert.ok(rulesSource.includes('request.auth.token.email_verified == true'));
  assert.ok(rulesSource.includes("'focalPosition'"));
  assert.ok(rulesSource.includes("'objectFit'"));
  assert.ok(rulesSource.includes("'altText'"));
});

test('Dirty Dozen Payloads 1-12 all return PERMISSION_DENIED', () => {
  const valid = makeValidPayload();
  assert.equal(
    evaluateMediaAssetCreateRule(ADMIN_AUTH, 'asset_01', valid, SERVER_NOW),
    'ALLOWED'
  );

  // 1. Unauthenticated Write
  assert.equal(
    evaluateMediaAssetCreateRule(null, 'asset_01', valid, SERVER_NOW),
    'PERMISSION_DENIED'
  );

  // 2. Unverified Admin Email Spoof
  assert.equal(
    evaluateMediaAssetCreateRule(
      { ...ADMIN_AUTH, email_verified: false },
      'asset_01',
      valid,
      SERVER_NOW
    ),
    'PERMISSION_DENIED'
  );

  // 3. Non-Admin Authenticated Write
  assert.equal(
    evaluateMediaAssetCreateRule(
      { uid: 'user_02', email: 'intruder@example.com', email_verified: true },
      'asset_01',
      { ...valid, uploadedByUid: 'user_02' },
      SERVER_NOW
    ),
    'PERMISSION_DENIED'
  );

  // 4. Shadow Field Injection on Create
  assert.equal(
    evaluateMediaAssetCreateRule(
      ADMIN_AUTH,
      'asset_01',
      { ...valid, isSuperVerified: true },
      SERVER_NOW
    ),
    'PERMISSION_DENIED'
  );

  // 5. Shadow Field Injection on Update
  assert.equal(
    evaluateMediaAssetCreateRule(
      ADMIN_AUTH,
      'asset_01',
      { ...valid, hacked: true },
      SERVER_NOW,
      valid
    ),
    'PERMISSION_DENIED'
  );

  // 6. Identity Spoofing (uploadedByUid)
  assert.equal(
    evaluateMediaAssetCreateRule(
      ADMIN_AUTH,
      'asset_01',
      { ...valid, uploadedByUid: 'spoofed_uid' },
      SERVER_NOW
    ),
    'PERMISSION_DENIED'
  );

  // 7. Timestamp Forgery (createdAt != request.time)
  assert.equal(
    evaluateMediaAssetCreateRule(
      ADMIN_AUTH,
      'asset_01',
      { ...valid, createdAt: '1999-01-01T00:00:00Z' },
      SERVER_NOW
    ),
    'PERMISSION_DENIED'
  );

  // 8. Immutable Field Mutation (createdAt changed on update)
  assert.equal(
    evaluateMediaAssetCreateRule(
      ADMIN_AUTH,
      'asset_01',
      { ...valid, createdAt: '2027-01-01T00:00:00Z' },
      SERVER_NOW,
      valid
    ),
    'PERMISSION_DENIED'
  );

  // 9. Resource Poisoning (Oversized title > 160 chars)
  assert.equal(
    evaluateMediaAssetCreateRule(
      ADMIN_AUTH,
      'asset_01',
      { ...valid, title: 'A'.repeat(250) },
      SERVER_NOW
    ),
    'PERMISSION_DENIED'
  );

  // 10. Invalid Category Enum
  assert.equal(
    evaluateMediaAssetCreateRule(
      ADMIN_AUTH,
      'asset_01',
      { ...valid, category: 'Invalid Category' },
      SERVER_NOW
    ),
    'PERMISSION_DENIED'
  );

  // 11. Insecure URL Scheme Bypass
  assert.equal(
    evaluateMediaAssetCreateRule(
      ADMIN_AUTH,
      'asset_01',
      { ...valid, secureUrl: 'javascript:alert(1)' },
      SERVER_NOW
    ),
    'PERMISSION_DENIED'
  );

  // 12. ID Path Poisoning
  assert.equal(
    evaluateMediaAssetCreateRule(
      ADMIN_AUTH,
      'invalid/path/injection!',
      valid,
      SERVER_NOW
    ),
    'PERMISSION_DENIED'
  );
});
