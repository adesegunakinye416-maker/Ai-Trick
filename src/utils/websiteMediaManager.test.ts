import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CANONICAL_WEBSITE_MEDIA_SLOTS,
  WEBSITE_MEDIA_SECTIONS,
  buildWebsiteMediaSlots,
  computeSlotMediaStatus,
  filterWebsiteMediaSlots,
  isAssetReferencedElsewhere,
  resolveFocalPositionClass,
  resolveObjectFitClass,
  resolveSlotPresentation,
  validateMediaUploadFile,
} from './websiteMediaManager';
import { SectionAssignmentRecord } from './mediaLibrary';

test('WEBSITE_MEDIA_SECTIONS covers Hero, Problem, Solution, Proof, and Bonus without inventing blank Pricing/CTA slots', () => {
  assert.deepEqual(
    WEBSITE_MEDIA_SECTIONS.map((s) => s.key),
    ['hero', 'problem', 'solution', 'proof', 'bonus']
  );

  const slotIds = CANONICAL_WEBSITE_MEDIA_SLOTS.map((s) => s.slotId);
  assert.ok(slotIds.includes('hero-primary-video'));
  assert.ok(slotIds.includes('hero-poster-image'));
  assert.ok(slotIds.includes('problem-roadblock-1'));
  assert.ok(slotIds.includes('problem-roadblock-4'));
  assert.ok(slotIds.includes('problem-roadblock-5'));
  assert.ok(slotIds.includes('problem-roadblock-6'));
  assert.ok(slotIds.includes('owner-brand-image'));
  assert.ok(slotIds.includes('owner-brand-image-2'));
  assert.ok(slotIds.includes('owner-highlight-image-1'));
  assert.ok(!slotIds.includes('owner-highlight-image-2'));
  assert.ok(slotIds.includes('introducing-archive-image-1'));
  assert.ok(slotIds.includes('introducing-archive-image-2'));
  assert.ok(slotIds.includes('resource-ai-video-tools'));
  assert.ok(slotIds.includes('resource-ai-image-generation'));
  assert.ok(slotIds.includes('resource-animation-portraits'));
  assert.ok(slotIds.includes('resource-ai-advertisement'));
  assert.ok(slotIds.includes('proof-feedback-1'));
  assert.ok(slotIds.includes('proof-creation-1'));
  assert.ok(slotIds.includes('proof-creation-2'));
  assert.ok(slotIds.includes('proof-creation-3'));
  assert.ok(slotIds.includes('proof-creation-4'));
  assert.ok(slotIds.includes('proof-creation-5'));
  assert.ok(slotIds.includes('proof-creation-6'));
  assert.ok(slotIds.includes('showcase-characters-feature-image'));
  assert.ok(slotIds.indexOf('proof-creation-1') < slotIds.indexOf('proof-feedback-1'));
  assert.ok(slotIds.includes('proof-telegram-screenshot-1'));
  assert.ok(slotIds.includes('bonus-live-class-1'));
  assert.ok(slotIds.includes('bonus-live-class-2'));
  assert.ok(slotIds.includes('bonus-live-class-3'));
  assert.ok(slotIds.includes('bonus-live-class-4'));
  assert.ok(slotIds.includes('bonus-live-class-5'));
  assert.equal(
    slotIds.some((id) => id.includes('pricing') || id.includes('final-cta')),
    false
  );
});

test('filterWebsiteMediaSlots locates AI Video Creation and filters by section and status', () => {
  const assignments: Record<string, SectionAssignmentRecord> = {
    'resource-ai-video-tools': {
      slotId: 'resource-ai-video-tools',
      sectionId: 'the-solution',
      sectionName: 'Solution Section',
      slotLabel: 'AI Video Creation',
      expectedType: 'any',
      recommendedCategory: 'AI Video Examples',
      assignedAssetId: 'asset_vid_custom_1',
      publicId: 'weekly_ai_tools/custom_video_card',
      secureUrl:
        'https://res.cloudinary.com/demo/image/upload/v1/custom_video_card.jpg',
      posterUrl: '',
      resourceType: 'image',
      assetTitle: 'Custom Sci-Fi World',
      visible: true,
      displayOrder: 1,
      updatedByUid: 'admin_1',
    },
  };

  const slots = buildWebsiteMediaSlots(assignments);

  const searchVideo = filterWebsiteMediaSlots(slots, assignments, {
    query: 'AI Video Creation',
  });
  assert.ok(searchVideo.some((s) => s.slotId === 'resource-ai-video-tools'));
  assert.ok(searchVideo.some((s) => s.slotId === 'proof-creation-1'));

  const searchHorror = filterWebsiteMediaSlots(slots, assignments, {
    query: 'Horror & Suspense',
  });
  assert.equal(searchHorror.length, 1);
  assert.equal(searchHorror[0].slotId, 'proof-creation-6');

  const solutionCustom = filterWebsiteMediaSlots(slots, assignments, {
    sectionKey: 'solution',
    status: 'custom',
  });
  assert.equal(solutionCustom.length, 1);
  assert.equal(solutionCustom[0].slotId, 'resource-ai-video-tools');

  const solutionDefault = filterWebsiteMediaSlots(slots, assignments, {
    sectionKey: 'solution',
    status: 'default',
  });
  assert.equal(solutionDefault.length, 3);

  const solutionEmpty = filterWebsiteMediaSlots(slots, assignments, {
    sectionKey: 'solution',
    status: 'empty',
  });
  assert.equal(solutionEmpty.length, 2);
});

test('validateMediaUploadFile validates MIME types, extensions, expected slot types, and size limits', () => {
  assert.deepEqual(
    validateMediaUploadFile(
      { name: 'hero.webp', type: 'image/webp', size: 420_000 },
      'image'
    ),
    { valid: true, resourceType: 'image' }
  );

  assert.equal(
    validateMediaUploadFile(
      { name: 'clip.mp4', type: 'video/mp4', size: 2_000_000 },
      'image'
    ).valid,
    false
  );

  assert.deepEqual(
    validateMediaUploadFile(
      { name: 'clip.mp4', type: 'video/mp4', size: 2_000_000 },
      'any'
    ),
    { valid: true, resourceType: 'video' }
  );

  assert.deepEqual(
    validateMediaUploadFile(
      { name: 'mobile-capture.mov', type: 'application/octet-stream', size: 3_500_000 },
      'any'
    ),
    { valid: true, resourceType: 'video' }
  );

  assert.equal(
    validateMediaUploadFile(
      { name: 'payload.exe', type: 'application/octet-stream', size: 1200 },
      'any'
    ).valid,
    false
  );

  assert.equal(
    validateMediaUploadFile(
      { name: 'huge.png', type: 'image/png', size: 20 * 1024 * 1024 },
      'image'
    ).valid,
    false
  );

  // Every visual display slot (Problem, Solution, Proof, Hero main) accepts both images and videos
  const visualDisplaySlots = CANONICAL_WEBSITE_MEDIA_SLOTS.filter(
    (s) => s.slotId !== 'hero-poster-image'
  );
  for (const slot of visualDisplaySlots) {
    assert.equal(
      slot.expectedType,
      'any',
      `Expected ${slot.slotId} to allow both images and videos`
    );
  }
  const posterSlot = CANONICAL_WEBSITE_MEDIA_SLOTS.find(
    (s) => s.slotId === 'hero-poster-image'
  )!;
  assert.equal(posterSlot.expectedType, 'image');
});

test('resolveSlotPresentation applies focal position, object fit, and alt text with clean defaults', () => {
  assert.equal(resolveFocalPositionClass('top-center'), 'object-[50%_20%]');
  assert.equal(resolveFocalPositionClass('bottom'), 'object-bottom');
  assert.equal(resolveObjectFitClass('contain'), 'object-contain');
  assert.equal(resolveObjectFitClass('cover'), 'object-cover');

  const resolved = resolveSlotPresentation(
    {
      slotId: 'resource-ai-image-generation',
      sectionId: 'the-solution',
      sectionName: 'Solution Section',
      slotLabel: 'AI Image Creation',
      expectedType: 'image',
      recommendedCategory: 'AI Image Examples',
      assignedAssetId: 'asset_1',
      publicId: 'weekly_ai_tools/img_1',
      secureUrl: 'https://res.cloudinary.com/demo/image/upload/v1/img_1.jpg',
      posterUrl: '',
      resourceType: 'image',
      assetTitle: 'Portrait Art',
      visible: true,
      displayOrder: 2,
      updatedByUid: 'admin_1',
      focalPosition: 'top',
      objectFit: 'contain',
      altText: 'Custom accessible description',
    },
    {
      focalPosition: 'top-center',
      objectFit: 'cover',
      altText: 'Fallback alt',
    }
  );

  assert.equal(resolved.focalClass, 'object-top');
  assert.equal(resolved.fitClass, 'object-contain');
  assert.equal(resolved.altText, 'Custom accessible description');
});

test('computeSlotMediaStatus and isAssetReferencedElsewhere protect shared Cloudinary assets', () => {
  const solutionSlot = CANONICAL_WEBSITE_MEDIA_SLOTS.find(
    (s) => s.slotId === 'resource-ai-video-tools'
  )!;
  const problemSlot = CANONICAL_WEBSITE_MEDIA_SLOTS.find(
    (s) => s.slotId === 'problem-roadblock-1'
  )!;

  assert.equal(computeSlotMediaStatus(solutionSlot, undefined), 'default');
  assert.equal(computeSlotMediaStatus(problemSlot, undefined), 'empty');

  const sharedAssignments: Record<string, SectionAssignmentRecord> = {
    'resource-ai-video-tools': {
      slotId: 'resource-ai-video-tools',
      sectionId: 'the-solution',
      sectionName: 'Solution Section',
      slotLabel: 'AI Video Creation',
      expectedType: 'any',
      recommendedCategory: 'AI Video Examples',
      assignedAssetId: 'shared_asset_9',
      publicId: 'weekly_ai_tools/shared_9',
      secureUrl: 'https://res.cloudinary.com/demo/image/upload/v1/shared_9.jpg',
      posterUrl: '',
      resourceType: 'image',
      assetTitle: 'Shared Visual',
      visible: true,
      displayOrder: 1,
      updatedByUid: 'admin_1',
    },
    'problem-roadblock-1': {
      slotId: 'problem-roadblock-1',
      sectionId: 'the-problem',
      sectionName: 'Problem Section',
      slotLabel: 'Roadblock 01',
      expectedType: 'image',
      recommendedCategory: 'AI Discovery Images',
      assignedAssetId: 'shared_asset_9',
      publicId: 'weekly_ai_tools/shared_9',
      secureUrl: 'https://res.cloudinary.com/demo/image/upload/v1/shared_9.jpg',
      posterUrl: '',
      resourceType: 'image',
      assetTitle: 'Shared Visual',
      visible: true,
      displayOrder: 1,
      updatedByUid: 'admin_1',
    },
  };

  assert.equal(
    computeSlotMediaStatus(
      solutionSlot,
      sharedAssignments['resource-ai-video-tools']
    ),
    'custom'
  );
  assert.equal(
    isAssetReferencedElsewhere(
      'shared_asset_9',
      'resource-ai-video-tools',
      sharedAssignments
    ),
    true
  );

  delete sharedAssignments['problem-roadblock-1'];
  assert.equal(
    isAssetReferencedElsewhere(
      'shared_asset_9',
      'resource-ai-video-tools',
      sharedAssignments
    ),
    false
  );
});
