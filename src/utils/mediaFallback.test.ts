import test from 'node:test';
import assert from 'node:assert/strict';
import type { SectionAssignmentRecord } from './mediaLibrary';
import {
  buildMediaCandidateUrls,
  buildPosterCandidateUrls,
  filterDisplayableProofItems,
  resolveMockupScreenAssignment,
  selectDisplayedBrandSlots,
} from './mediaFallback';

function makeRecord(
  overrides: Partial<SectionAssignmentRecord>
): SectionAssignmentRecord {
  return {
    slotId: 'test-slot',
    sectionId: 'test-section',
    sectionName: 'Test Section',
    slotLabel: 'Test Slot',
    expectedType: 'any',
    recommendedCategory: 'General Website Media',
    assignedAssetId: 'asset_1',
    publicId: 'weekly_ai_tools/sample',
    secureUrl:
      'https://res.cloudinary.com/militotech/image/upload/v1797500000/weekly_ai_tools/sample.jpg',
    posterUrl: '',
    resourceType: 'image',
    assetTitle: 'Sample Visual',
    visible: true,
    displayOrder: 1,
    updatedByUid: 'admin',
    ...overrides,
  };
}

test('buildMediaCandidateUrls returns optimized, uncropped, and raw secureUrl fallback chain for cropped images', () => {
  const rec = makeRecord({
    secureUrl:
      'https://res.cloudinary.com/militotech/image/upload/c_crop,x_0,y_100,w_720,h_500/v1797494406/weekly_ai_tools/pqfieosggvbhhw8m0clm.jpg',
  });

  const candidates = buildMediaCandidateUrls(rec, {
    primaryWidth: 1080,
    fallbackWidths: [720],
  });

  assert.equal(candidates[0]?.includes('c_crop,x_0,y_100,w_720,h_500/f_auto,q_auto,w_1080,c_limit/'), true);
  assert.equal(candidates.some((u) => u.includes('/upload/f_auto,q_auto,w_1080,c_limit/v1797494406/')), true);
  assert.equal(candidates.includes(rec.secureUrl), true);
  assert.equal(
    candidates.includes(
      'https://res.cloudinary.com/militotech/image/upload/v1797494406/weekly_ai_tools/pqfieosggvbhhw8m0clm.jpg'
    ),
    true
  );
  // Ensure deduplication
  assert.equal(new Set(candidates).size, candidates.length);
});

test('buildMediaCandidateUrls prioritizes 960px and preserves fallback widths plus raw URL for videos', () => {
  const rec = makeRecord({
    slotId: 'hero-primary-video',
    resourceType: 'video',
    secureUrl:
      'https://res.cloudinary.com/militotech/video/upload/v1796873987/weekly_ai_tools/tlagha2jgrp9h7fcdhl6.mp4',
  });

  const candidates = buildMediaCandidateUrls(rec, {
    primaryWidth: 960,
    fallbackWidths: [720, 640],
    resourceType: 'video',
  });

  assert.equal(candidates[0]?.includes('vc_auto,w_960,c_limit'), true);
  assert.equal(candidates.some((u) => u.includes('vc_auto,w_640,c_limit')), true);
  assert.equal(candidates[candidates.length - 1], rec.secureUrl);
});

test('buildPosterCandidateUrls prioritizes custom poster assignment before generated video poster', () => {
  const videoRec = makeRecord({
    resourceType: 'video',
    secureUrl:
      'https://res.cloudinary.com/militotech/video/upload/v1796873987/weekly_ai_tools/tlagha2jgrp9h7fcdhl6.mp4',
  });
  const posterRec = makeRecord({
    slotId: 'hero-poster-image',
    resourceType: 'image',
    secureUrl:
      'https://res.cloudinary.com/militotech/image/upload/v1797564054/weekly_ai_tools/poster.jpg',
  });

  const posters = buildPosterCandidateUrls(videoRec, posterRec, 960);
  assert.equal(posters[0]?.includes('poster.jpg'), true);
  assert.equal(posters.some((u) => u.includes('so_0,f_auto,q_auto,w_960,c_limit')), true);
});

test('resolveMockupScreenAssignment falls back cleanly to live Telegram screenshots when mockup slots are empty', () => {
  const assignments: Record<string, SectionAssignmentRecord> = {
    'proof-telegram-screenshot-extra-5': makeRecord({
      slotId: 'proof-telegram-screenshot-extra-5',
      recommendedCategory: 'Telegram Screenshots',
      displayOrder: 15,
      assetTitle: 'Channel Drop 1',
    }),
    'proof-telegram-screenshot-extra-6': makeRecord({
      slotId: 'proof-telegram-screenshot-extra-6',
      recommendedCategory: 'Telegram Screenshots',
      displayOrder: 16,
      assetTitle: 'Channel Drop 2',
    }),
  };

  const resolved0 = resolveMockupScreenAssignment('mockup-screen-feed', 0, assignments);
  const resolved1 = resolveMockupScreenAssignment('mockup-screen-tutorial', 1, assignments);
  assert.equal(resolved0?.slotId, 'proof-telegram-screenshot-extra-5');
  assert.equal(resolved1?.slotId, 'proof-telegram-screenshot-extra-6');

  // Explicit mockup slot assignment takes priority over fallback pool
  assignments['mockup-screen-feed'] = makeRecord({
    slotId: 'mockup-screen-feed',
    assetTitle: 'Explicit Mockup Feed',
  });
  const explicit = resolveMockupScreenAssignment('mockup-screen-feed', 0, assignments);
  assert.equal(explicit?.slotId, 'mockup-screen-feed');
});

test('selectDisplayedBrandSlots hides unassigned optional and loading brand slots so no public wireframe boxes appear', () => {
  const defs = [
    { slotId: 'owner-brand-image', isOptional: false },
    { slotId: 'owner-brand-image-2', isOptional: true },
  ];
  const assignments: Record<string, SectionAssignmentRecord> = {
    'owner-brand-image': makeRecord({ slotId: 'owner-brand-image' }),
  };

  const shown = selectDisplayedBrandSlots(defs, assignments, true);
  assert.deepEqual(
    shown.map((s) => s.slotId),
    ['owner-brand-image']
  );

  const loadingShown = selectDisplayedBrandSlots(defs, {}, false);
  assert.deepEqual(loadingShown, []);
});

test('filterDisplayableProofItems suppresses dead 404 or empty slots when working live items exist', () => {
  const items = [
    { slotId: 'dead-1', assignment: makeRecord({ slotId: 'dead-1' }) },
    { slotId: 'empty-2', assignment: undefined },
    { slotId: 'live-3', assignment: makeRecord({ slotId: 'live-3' }) },
  ];

  const filtered = filterDisplayableProofItems(items, new Set(['dead-1']));
  assert.deepEqual(
    filtered.map((i) => i.slotId),
    ['live-3']
  );

  // When no working live items exist at all, keep unassigned awaiting slots
  const emptyOnly = filterDisplayableProofItems(
    [{ slotId: 'empty-2', assignment: undefined }],
    new Set()
  );
  assert.deepEqual(
    emptyOnly.map((i) => i.slotId),
    ['empty-2']
  );
});
