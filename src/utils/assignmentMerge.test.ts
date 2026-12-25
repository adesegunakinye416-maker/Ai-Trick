import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getAssignmentEffectiveTimestampMs,
  mergeServerAndFirestoreAssignments,
  toAssignmentTimestampMs,
  type SectionAssignmentWithSync,
} from './assignmentMerge.ts';

function makeSlot(
  slotId: string,
  overrides: Partial<SectionAssignmentWithSync> = {}
): SectionAssignmentWithSync {
  return {
    slotId,
    sectionId: 'introducing-weekly-ai-tools',
    sectionName: 'Introducing Weekly AI Tools',
    slotLabel: slotId,
    expectedType: 'image',
    recommendedCategory: 'General Website Media',
    assignedAssetId: 'asset-1',
    publicId: 'pub-1',
    secureUrl: 'https://res.cloudinary.com/demo/image/upload/v1/old.jpg',
    posterUrl: '',
    resourceType: 'image',
    assetTitle: 'Old Image',
    visible: true,
    displayOrder: 1,
    updatedByUid: 'admin-1',
    updatedAt: 1000,
    ...overrides,
  };
}

test('toAssignmentTimestampMs handles numbers, Firestore timestamps, plain seconds/nanoseconds, and ISO strings', () => {
  assert.equal(toAssignmentTimestampMs(1700000000123), 1700000000123);
  assert.equal(toAssignmentTimestampMs({ toMillis: () => 1700000000456 }), 1700000000456);
  assert.equal(
    toAssignmentTimestampMs({ seconds: 1700000000, nanoseconds: 789_000_000 }),
    1700000000789
  );
  assert.equal(
    toAssignmentTimestampMs('2026-12-23T08:15:00.000Z'),
    Date.parse('2026-12-23T08:15:00.000Z')
  );
  assert.equal(toAssignmentTimestampMs(undefined), 0);
  assert.equal(toAssignmentTimestampMs('not-a-date'), 0);
});

test('getAssignmentEffectiveTimestampMs chooses the newest of _localPublishAt and updatedAt', () => {
  const rec = makeSlot('introducing-archive-image-1', {
    updatedAt: 2000,
    _localPublishAt: 5000,
  });
  assert.equal(getAssignmentEffectiveTimestampMs(rec), 5000);
  assert.equal(
    getAssignmentEffectiveTimestampMs(makeSlot('s', { updatedAt: 9000, _localPublishAt: 5000 })),
    9000
  );
  assert.equal(getAssignmentEffectiveTimestampMs(undefined), 0);
});

test('mergeServerAndFirestoreAssignments preserves newer server-cached uploads over stale Firestore snapshots', () => {
  const apiMap: Record<string, SectionAssignmentWithSync> = {
    'introducing-archive-image-1': makeSlot('introducing-archive-image-1', {
      secureUrl: 'https://res.cloudinary.com/demo/image/upload/v2/new.jpg',
      updatedAt: 1000,
      _localPublishAt: 5000,
    }),
    'introducing-archive-image-2': makeSlot('introducing-archive-image-2', {
      secureUrl: 'https://res.cloudinary.com/demo/image/upload/v1/server-only.jpg',
      updatedAt: 4000,
      _localPublishAt: 4000,
    }),
    'introducing-archive-pair-2-before': makeSlot('introducing-archive-pair-2-before', {
      secureUrl: 'https://res.cloudinary.com/demo/image/upload/v1/stale-server.jpg',
      updatedAt: 1000,
      _localPublishAt: 1000,
    }),
    'stale-deleted-slot': makeSlot('stale-deleted-slot', {
      secureUrl: 'https://res.cloudinary.com/demo/image/upload/v1/deleted.jpg',
      updatedAt: 1000,
    }),
  };

  const firestoreMap: Record<string, SectionAssignmentWithSync> = {
    'introducing-archive-image-1': makeSlot('introducing-archive-image-1', {
      secureUrl: 'https://res.cloudinary.com/demo/image/upload/v1/old-cloud.jpg',
      updatedAt: 2000,
    }),
    'introducing-archive-pair-2-before': makeSlot('introducing-archive-pair-2-before', {
      secureUrl: 'https://res.cloudinary.com/demo/image/upload/v3/newer-cloud.jpg',
      updatedAt: { seconds: 10, nanoseconds: 0 } as unknown as number,
    }),
  };

  const merged = mergeServerAndFirestoreAssignments(apiMap, firestoreMap);

  assert.equal(
    merged['introducing-archive-image-1']?.secureUrl,
    'https://res.cloudinary.com/demo/image/upload/v2/new.jpg'
  );
  assert.equal(
    merged['introducing-archive-image-2']?.secureUrl,
    'https://res.cloudinary.com/demo/image/upload/v1/server-only.jpg'
  );
  assert.equal(
    merged['introducing-archive-pair-2-before']?.secureUrl,
    'https://res.cloudinary.com/demo/image/upload/v3/newer-cloud.jpg'
  );
  assert.equal(merged['stale-deleted-slot'], undefined);
});
