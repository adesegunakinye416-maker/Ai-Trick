import test from 'node:test';
import assert from 'node:assert/strict';
import { generateCloudinarySignature } from './cloudinaryServer';
import {
  MEDIA_CATEGORIES,
  ADMIN_NAV_SECTIONS,
  LANDING_PAGE_MEDIA_SLOTS,
  getDedicatedNavTabForSection,
  parseCloudinaryCropFromUrl,
  stripCloudinaryCropFromUrl,
  applyCloudinaryCropToUrl,
  getOptimizedCloudinaryUrl,
  getCloudinaryResponsiveImageAttrs,
  getCloudinaryVideoPosterUrl,
  checkAssetDeletionGuard,
  computeAdminOverviewMetrics,
  buildDynamicSlotDefinition,
  mergeCanonicalAndDynamicSlots,
  planBatchSlotAssignments,
  formatUploadDate,
  MediaAssetRecord,
  SectionAssignmentRecord,
} from './mediaLibrary';

test('MEDIA_CATEGORIES contains all 11 required categories in exact format', () => {
  assert.deepEqual(MEDIA_CATEGORIES, [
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
  ]);
});

test('ADMIN_NAV_SECTIONS mirrors the landing page sections from top to bottom without overlapping media tabs', () => {
  const labels = ADMIN_NAV_SECTIONS.map((s) => s.label);
  assert.deepEqual(labels, [
    'Overview',
    'Page Builder',
    'Header & Hero',
    'Problem Section',
    'Solution Section',
    'Showcase & Proofs',
    'Student Proof Manager',
    'Pricing, FAQ & Footer',
    'Offer Management',
    'Access Notifications',
    'Media Library',
    'Cloudinary Settings',
  ]);
  assert.equal(getDedicatedNavTabForSection('hero'), 'hero-section');
  assert.equal(getDedicatedNavTabForSection('the-problem'), 'problem-section');
  assert.equal(getDedicatedNavTabForSection('resource-showcase'), 'solution-section');
  assert.equal(
    getDedicatedNavTabForSection('testimonials-and-proof'),
    'testimonials-and-proof'
  );
  assert.equal(
    getDedicatedNavTabForSection('student-creations'),
    'student-proof-manager'
  );
  assert.equal(
    getDedicatedNavTabForSection('student-testimonials'),
    'student-proof-manager'
  );
  assert.equal(
    getDedicatedNavTabForSection('telegram-community-proof'),
    'student-proof-manager'
  );
});

test('generateCloudinarySignature produces deterministic SHA-1 signature sorted by parameter name', () => {
  const sig = generateCloudinarySignature(
    {
      timestamp: 1700000000,
      folder: 'weekly_ai_tools',
      public_id: 'hero_reel',
    },
    'my_test_secret_key'
  );
  assert.equal(typeof sig, 'string');
  assert.equal(sig.length, 40);
});

test('getOptimizedCloudinaryUrl injects f_auto,q_auto (plus vc_auto for video) and rejects non-HTTPS URLs', () => {
  const raw =
    'https://res.cloudinary.com/demo/image/upload/v17000000/weekly_ai_tools/sample.jpg';
  const optimized = getOptimizedCloudinaryUrl(raw, { width: 1200 });
  assert.equal(
    optimized,
    'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_1200,c_limit/v17000000/weekly_ai_tools/sample.jpg'
  );

  const ecoVideo = getOptimizedCloudinaryUrl(
    'https://res.cloudinary.com/demo/video/upload/v17000000/weekly_ai_tools/clip.mp4',
    { width: 640, quality: 'auto:eco' }
  );
  assert.equal(
    ecoVideo,
    'https://res.cloudinary.com/demo/video/upload/f_auto,q_auto:eco,vc_auto,w_640,c_limit/v17000000/weekly_ai_tools/clip.mp4'
  );

  assert.equal(getOptimizedCloudinaryUrl('javascript:alert(1)'), '');
  assert.equal(getOptimizedCloudinaryUrl('http://insecure.example.com/a.jpg'), '');
});

test('getCloudinaryResponsiveImageAttrs builds sorted srcSet variants and sizes for Cloudinary images', () => {
  const raw =
    'https://res.cloudinary.com/demo/image/upload/v17000000/weekly_ai_tools/hero.jpg';
  const attrs = getCloudinaryResponsiveImageAttrs(raw, {
    widths: [1080, 480, 768],
    sizes: '(max-width: 768px) 94vw, 48vw',
  });
  assert.equal(
    attrs.src,
    'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_1080,c_limit/v17000000/weekly_ai_tools/hero.jpg'
  );
  assert.equal(attrs.sizes, '(max-width: 768px) 94vw, 48vw');
  assert.ok(attrs.srcSet?.includes('w_480,c_limit'));
  assert.ok(attrs.srcSet?.includes('480w'));
  assert.ok(attrs.srcSet?.includes('768w'));
  assert.ok(attrs.srcSet?.includes('1080w'));
});

test('Cloudinary crop helpers apply, parse, strip, and chain cleanly with responsive optimization', () => {
  const raw =
    'https://res.cloudinary.com/demo/image/upload/v17000000/weekly_ai_tools/feedback.jpg';

  const cropped = applyCloudinaryCropToUrl(raw, {
    x: 40,
    y: 80,
    width: 600,
    height: 450,
  });
  assert.equal(
    cropped,
    'https://res.cloudinary.com/demo/image/upload/c_crop,x_40,y_80,w_600,h_450/v17000000/weekly_ai_tools/feedback.jpg'
  );

  assert.deepEqual(parseCloudinaryCropFromUrl(cropped), {
    x: 40,
    y: 80,
    width: 600,
    height: 450,
  });

  const optimizedCropped = getOptimizedCloudinaryUrl(cropped, { width: 720 });
  assert.equal(
    optimizedCropped,
    'https://res.cloudinary.com/demo/image/upload/c_crop,x_40,y_80,w_600,h_450/f_auto,q_auto,w_720,c_limit/v17000000/weekly_ai_tools/feedback.jpg'
  );

  const attrs = getCloudinaryResponsiveImageAttrs(cropped, {
    widths: [400, 720],
    sizes: '100vw',
  });
  assert.ok(attrs.srcSet?.includes('c_crop,x_40,y_80,w_600,h_450/f_auto,q_auto,w_400,c_limit/'));

  assert.equal(stripCloudinaryCropFromUrl(optimizedCropped), raw);
  assert.equal(applyCloudinaryCropToUrl(cropped, null), raw);
});

test('getCloudinaryVideoPosterUrl builds lightweight first-frame WebP/AVIF auto poster URLs for Cloudinary videos', () => {
  const rawMp4 =
    'https://res.cloudinary.com/demo/video/upload/v1776246767/weekly-ai-tools/clip.mp4';
  assert.equal(
    getCloudinaryVideoPosterUrl(rawMp4, { width: 640 }),
    'https://res.cloudinary.com/demo/video/upload/so_0,f_auto,q_auto,w_640,c_limit/v1776246767/weekly-ai-tools/clip.jpg'
  );

  const transformedMov =
    'https://res.cloudinary.com/demo/video/upload/f_auto,q_auto,w_1200,c_limit/v1776246767/weekly-ai-tools/clip.mov';
  assert.equal(
    getCloudinaryVideoPosterUrl(transformedMov, { width: 480 }),
    'https://res.cloudinary.com/demo/video/upload/so_0,f_auto,q_auto,w_480,c_limit/v1776246767/weekly-ai-tools/clip.jpg'
  );

  // Non-video or non-Cloudinary URLs safely return empty string
  assert.equal(
    getCloudinaryVideoPosterUrl(
      'https://res.cloudinary.com/demo/image/upload/v1/photo.jpg'
    ),
    ''
  );
  assert.equal(getCloudinaryVideoPosterUrl('https://example.com/video.mp4'), '');
  assert.equal(getCloudinaryVideoPosterUrl('javascript:alert(1)'), '');
});

test('checkAssetDeletionGuard blocks immediate deletion when asset is assigned to a live section slot', () => {
  const mockAssignments: Record<string, SectionAssignmentRecord> = {
    'discovery-card-1': {
      slotId: 'discovery-card-1',
      sectionId: 'ai-discovery-showcase',
      sectionName: 'AI Discovery Showcase',
      slotLabel: 'Discovery Card 1 — Bring Images to Life',
      expectedType: 'any',
      recommendedCategory: 'AI Discovery Images',
      assignedAssetId: 'asset_live_01',
      publicId: 'weekly_ai_tools/disc_1',
      secureUrl: 'https://res.cloudinary.com/demo/image/upload/v1/disc_1.jpg',
      posterUrl: '',
      resourceType: 'image',
      assetTitle: 'Discovery 1 Asset',
      visible: true,
      displayOrder: 1,
      updatedByUid: 'admin_1',
    },
  };

  const blockedCheck = checkAssetDeletionGuard('asset_live_01', mockAssignments);
  assert.equal(blockedCheck.canDeleteImmediately, false);
  assert.equal(blockedCheck.assignedSlots.length, 1);
  assert.equal(blockedCheck.assignedSlots[0].slotId, 'discovery-card-1');

  const safeCheck = checkAssetDeletionGuard('unassigned_asset_99', mockAssignments);
  assert.equal(safeCheck.canDeleteImmediately, true);
  assert.equal(safeCheck.assignedSlots.length, 0);
});

test('computeAdminOverviewMetrics calculates images, videos, storage, assigned sections, and missing assignments', () => {
  const sampleAssets: MediaAssetRecord[] = [
    {
      id: 'asset_img_1',
      publicId: 'weekly_ai_tools/poster_1',
      secureUrl: 'https://res.cloudinary.com/demo/image/upload/v1/poster_1.jpg',
      resourceType: 'image',
      format: 'jpg',
      category: 'Hero Poster',
      title: 'Hero Poster Thumbnail',
      altText: 'Hero Poster Thumbnail',
      width: 1920,
      height: 1080,
      bytes: 524288, // 512 KB
      uploadedByUid: 'admin_1',
      isPublic: true,
      createdAt: 1700000100000,
      updatedAt: 1700000100000,
    },
    {
      id: 'asset_vid_1',
      publicId: 'weekly_ai_tools/hero_reel',
      secureUrl: 'https://res.cloudinary.com/demo/video/upload/v1/hero_reel.mp4',
      resourceType: 'video',
      format: 'mp4',
      category: 'Hero Video',
      title: 'Hero Walkthrough Video',
      altText: 'Hero Walkthrough Video',
      width: 1920,
      height: 1080,
      bytes: 2097152, // 2 MB
      uploadedByUid: 'admin_1',
      isPublic: true,
      createdAt: 1700000200000,
      updatedAt: 1700000200000,
    },
  ];

  const sampleAssignments: Record<string, SectionAssignmentRecord> = {
    'hero-primary-video': {
      slotId: 'hero-primary-video',
      sectionId: 'hero',
      sectionName: 'Hero Section',
      slotLabel: 'Hero Primary Video / Visual',
      expectedType: 'any',
      recommendedCategory: 'Hero Video',
      assignedAssetId: 'asset_vid_1',
      publicId: 'weekly_ai_tools/hero_reel',
      secureUrl: 'https://res.cloudinary.com/demo/video/upload/v1/hero_reel.mp4',
      posterUrl: '',
      resourceType: 'video',
      assetTitle: 'Hero Walkthrough Video',
      visible: true,
      displayOrder: 1,
      updatedByUid: 'admin_1',
    },
  };

  const metrics = computeAdminOverviewMetrics(sampleAssets, sampleAssignments);
  assert.equal(metrics.totalImages, 1);
  assert.equal(metrics.totalVideos, 1);
  assert.equal(metrics.totalAssets, 2);
  assert.equal(metrics.totalStorageBytes, 2621440);
  assert.equal(metrics.sectionsWithAssignedMediaCount, 1);
  assert.equal(metrics.assignedSlotsCount, 1);
  assert.equal(
    metrics.missingAssignments.length,
    LANDING_PAGE_MEDIA_SLOTS.length - 1
  );
  assert.equal(metrics.recentUploads[0].id, 'asset_vid_1');
});

test('planBatchSlotAssignments and dynamic slots support multi-asset gallery and carousel sections', () => {
  const mockupSlots = LANDING_PAGE_MEDIA_SLOTS.filter(
    (s) => s.sectionId === 'membership-introduction'
  );
  assert.equal(mockupSlots.length, 3);

  const fourAssets: MediaAssetRecord[] = [1, 2, 3, 4].map((num) => ({
    id: `asset_tg_${num}`,
    publicId: `weekly_ai_tools/tg_${num}`,
    secureUrl: `https://res.cloudinary.com/demo/image/upload/v1/tg_${num}.jpg`,
    resourceType: 'image',
    format: 'jpg',
    category: 'Telegram Screenshots',
    title: `Telegram Screenshot ${num}`,
    altText: `Telegram Screenshot ${num}`,
    width: 1080,
    height: 1920,
    bytes: 120000,
    uploadedByUid: 'admin_1',
    isPublic: true,
    createdAt: 1700000000000 + num,
    updatedAt: 1700000000000 + num,
  }));

  const planned = planBatchSlotAssignments(
    mockupSlots,
    fourAssets,
    {},
    'mockup-carousel'
  );
  assert.equal(planned.length, 4);
  assert.equal(planned[0].slotDef.slotId, 'mockup-screen-feed');
  assert.equal(planned[1].slotDef.slotId, 'mockup-screen-tutorial');
  assert.equal(planned[2].slotDef.slotId, 'mockup-screen-discovery');
  assert.ok(planned[3].slotDef.slotId.startsWith('mockup-screen-extra-4-'));

  const extraSlot = buildDynamicSlotDefinition('inside-gallery', LANDING_PAGE_MEDIA_SLOTS);
  assert.ok(extraSlot.slotId.startsWith('gallery-extra-5-'));

  const merged = mergeCanonicalAndDynamicSlots(LANDING_PAGE_MEDIA_SLOTS, {
    [extraSlot.slotId]: {
      slotId: extraSlot.slotId,
      sectionId: extraSlot.sectionId,
      sectionName: extraSlot.sectionName,
      slotLabel: extraSlot.slotLabel,
      expectedType: extraSlot.expectedType,
      recommendedCategory: extraSlot.recommendedCategory,
      assignedAssetId: 'asset_tg_1',
      publicId: 'weekly_ai_tools/tg_1',
      secureUrl: 'https://res.cloudinary.com/demo/image/upload/v1/tg_1.jpg',
      posterUrl: '',
      resourceType: 'image',
      assetTitle: 'Telegram Screenshot 1',
      visible: true,
      displayOrder: 5,
      updatedByUid: 'admin_1',
    },
  });
  assert.equal(merged.length, LANDING_PAGE_MEDIA_SLOTS.length + 1);
  assert.equal(formatUploadDate(1700000000000).includes('2023'), true);
});

test('LANDING_PAGE_MEDIA_SLOTS covers Hero, Problem Roadblocks, Discovery, Mockup, Resources, Gallery, and Proof sections', () => {
  const slotIds = LANDING_PAGE_MEDIA_SLOTS.map((s) => s.slotId);
  assert.ok(slotIds.includes('hero-primary-video'));
  assert.ok(slotIds.includes('hero-poster-image'));
  assert.ok(slotIds.includes('problem-roadblock-1'));
  assert.ok(slotIds.includes('problem-roadblock-2'));
  assert.ok(slotIds.includes('problem-roadblock-3'));
  assert.ok(slotIds.includes('problem-roadblock-4'));
  assert.ok(slotIds.includes('problem-roadblock-5'));
  assert.ok(slotIds.includes('problem-roadblock-6'));
  assert.ok(slotIds.includes('discovery-card-1'));
  assert.ok(slotIds.includes('mockup-screen-feed'));
  assert.ok(slotIds.includes('proof-feedback-1'));
  assert.ok(slotIds.includes('proof-creation-1'));
  assert.ok(slotIds.includes('proof-telegram-screenshot-1'));
  assert.ok(slotIds.includes('student-creation-1'));
  assert.ok(slotIds.includes('student-creation-4'));
});

test('buildDynamicSlotDefinition creates sequential collision-free proof-feedback and student-creation slots', () => {
  const firstExtra = buildDynamicSlotDefinition(
    'proof-feedback',
    LANDING_PAGE_MEDIA_SLOTS
  );
  assert.match(firstExtra.slotId, /^proof-feedback-extra-5-[a-z0-9]+$/i);
  assert.match(firstExtra.slotId, /^[a-zA-Z0-9_-]{1,80}$/);
  assert.equal(firstExtra.sectionId, 'testimonials-and-proof');
  assert.equal(firstExtra.recommendedCategory, 'Student Feedback');
  assert.equal(firstExtra.defaultOrder, 11);

  const secondExtra = buildDynamicSlotDefinition('proof-feedback', [
    ...LANDING_PAGE_MEDIA_SLOTS,
    firstExtra,
  ]);
  assert.match(secondExtra.slotId, /^proof-feedback-extra-6-[a-z0-9]+$/i);
  assert.notEqual(secondExtra.slotId, firstExtra.slotId);
  assert.equal(secondExtra.defaultOrder, 12);

  const studentExtra = buildDynamicSlotDefinition(
    'student-creation',
    LANDING_PAGE_MEDIA_SLOTS
  );
  assert.match(studentExtra.slotId, /^student-creation-extra-5-[a-z0-9]+$/i);
  assert.equal(studentExtra.sectionId, 'student-creations');
  assert.equal(studentExtra.recommendedCategory, 'Student Creations');
  assert.equal(studentExtra.defaultOrder, 5);
});

