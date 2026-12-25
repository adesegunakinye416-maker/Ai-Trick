import assert from 'node:assert/strict';
import test from 'node:test';
import {
  HERO_SWIPE_INTERVAL_MS,
  filterHeroSwipeRecords,
  getNextSwipeIndex,
} from './heroSwipeShowcase';
import type { SectionAssignmentRecord } from './mediaLibrary';

function makeSlot(
  slotId: string,
  displayOrder: number,
  overrides: Partial<SectionAssignmentRecord> = {}
): SectionAssignmentRecord {
  return {
    slotId,
    sectionId: 'hero',
    sectionName: 'Hero Section',
    slotLabel: slotId,
    expectedType: 'image',
    recommendedCategory: 'General Website Media',
    assignedAssetId: slotId,
    publicId: slotId,
    secureUrl: `https://res.cloudinary.com/demo/image/upload/v1/${slotId}.jpg`,
    posterUrl: '',
    resourceType: 'image',
    assetTitle: slotId,
    visible: true,
    displayOrder,
    updatedByUid: 'admin_1',
    ...overrides,
  };
}

test('HERO_SWIPE_INTERVAL_MS stays within the requested 4 to 5 second viewing window', () => {
  assert.ok(HERO_SWIPE_INTERVAL_MS >= 4000 && HERO_SWIPE_INTERVAL_MS <= 5000);
});

test('getNextSwipeIndex cycles smoothly and wraps to 0', () => {
  assert.equal(getNextSwipeIndex(0, 0), 0);
  assert.equal(getNextSwipeIndex(0, 1), 0);
  assert.equal(getNextSwipeIndex(0, 3), 1);
  assert.equal(getNextSwipeIndex(1, 3), 2);
  assert.equal(getNextSwipeIndex(2, 3), 0);
});

test('filterHeroSwipeRecords returns only visible populated hero-swipe slots sorted by displayOrder', () => {
  const assignments: Record<string, SectionAssignmentRecord> = {
    'other-slot': makeSlot('other-slot', 0),
    'hero-swipe-media-2-b': makeSlot('hero-swipe-media-2-b', 2),
    'hero-swipe-media-1-a': makeSlot('hero-swipe-media-1-a', 1),
    'hero-swipe-media-3-hidden': makeSlot('hero-swipe-media-3-hidden', 3, {
      visible: false,
    }),
    'hero-swipe-media-4-empty': makeSlot('hero-swipe-media-4-empty', 4, {
      secureUrl: '',
      resourceType: 'none',
    }),
  };

  const publicList = filterHeroSwipeRecords(assignments);
  assert.deepEqual(
    publicList.map((r) => r.slotId),
    ['hero-swipe-media-1-a', 'hero-swipe-media-2-b']
  );

  const editList = filterHeroSwipeRecords(assignments, { includeHidden: true });
  assert.equal(editList.length, 4);
  assert.equal(editList[0].slotId, 'hero-swipe-media-1-a');
});
