import test from 'node:test';
import assert from 'node:assert/strict';
import { PUBLIC_SECTION_ORDER } from '../data/landingContent';
import {
  BUILTIN_SECTION_ELEMENT_DEFS,
  SECTION_PALETTE_PRESETS,
  createCustomSection,
  createDefaultPageSections,
  createNewBlock,
  getBuiltInSectionStyling,
  insertPageBlockMediaAtCursor,
  isPaletteCustomized,
  resolvePageSections,
  sanitizePageBlock,
  validatePageLayoutPayload,
} from './pageBuilder';

test('createDefaultPageSections returns all 13 built-in landing sections in canonical conversion order', () => {
  const sections = createDefaultPageSections();
  assert.equal(sections.length, PUBLIC_SECTION_ORDER.length);
  assert.deepEqual(
    sections.map((s) => s.sectionId),
    [...PUBLIC_SECTION_ORDER]
  );
  sections.forEach((sec, idx) => {
    assert.equal(sec.kind, 'builtin');
    assert.equal(sec.visible, true);
    assert.equal(sec.isPublic, true);
    assert.equal(sec.order, idx);
    assert.ok(BUILTIN_SECTION_ELEMENT_DEFS[sec.sectionId as keyof typeof BUILTIN_SECTION_ELEMENT_DEFS]);
  });
  const showcaseElements = BUILTIN_SECTION_ELEMENT_DEFS['ai-visual-showcase'].elements;
  assert.ok(showcaseElements.some((el) => el.id === 'charactersFeatureImage'));
  const pricingElements = BUILTIN_SECTION_ELEMENT_DEFS['pricing-and-offer'].elements;
  assert.ok(!pricingElements.some((el) => el.id === 'countdown'));
});

test('createCustomSection builds custom sections with templates including paired-images and preserves custom palette colors', () => {
  const sec = createCustomSection('writeup-paired-images', 3, 'warm-ivory-editorial');
  assert.equal(sec.kind, 'custom');
  assert.equal(sec.title, 'Write-Up & Paired Visuals');
  assert.equal(sec.order, 3);
  assert.equal(sec.visible, true);
  assert.equal(sec.palette.presetId, 'warm-ivory-editorial');
  assert.equal(sec.blocks.length, 3);
  assert.equal(sec.blocks[0].type, 'heading');
  assert.equal(sec.blocks[1].type, 'text');
  assert.equal(sec.blocks[2].type, 'paired-images');
  assert.ok(sec.sectionId.startsWith('custom-sec-'));

  const countdownSec = createCustomSection('cta-feature-banner', 4);
  assert.equal(countdownSec.blocks[1].type, 'text');
  assert.equal(countdownSec.blocks[2].type, 'cta');
});

test('isPaletteCustomized and getBuiltInSectionStyling detect customized color palettes and generate scoped CSS variables', () => {
  const defaults = createDefaultPageSections();
  const hero = defaults[0];
  assert.equal(isPaletteCustomized(hero), false);
  const defaultStyling = getBuiltInSectionStyling(hero);
  assert.equal(defaultStyling.isPaletteCustom, false);
  assert.equal(defaultStyling.paletteStyle, undefined);

  const editedHero = {
    ...hero,
    palette: { ...SECTION_PALETTE_PRESETS[5].palette },
    padding: 'compact' as const,
    hiddenElements: ['countdown', 'countdownNote'],
  };
  assert.equal(isPaletteCustomized(editedHero), true);
  const customStyling = getBuiltInSectionStyling(editedHero);
  assert.equal(customStyling.isPaletteCustom, true);
  assert.equal(customStyling.paletteStyle?.['--pb-bg'], '#F4F4EF');
  assert.equal(customStyling.paletteStyle?.['--pb-accent'], '#C8F542');
  assert.ok(customStyling.hidden.has('countdown'));
  assert.ok(customStyling.hidden.has('countdownNote'));
  assert.ok(customStyling.paddingClass.includes('!py-10'));
});

test('sanitizePageBlock preserves safe paired-images media slots and strips unsafe URLs', () => {
  const block = createNewBlock('paired-images', 'bottom');
  block.leftMedia = {
    ...block.leftMedia!,
    assetId: 'asset_l',
    secureUrl: 'https://res.cloudinary.com/demo/image/upload/v1/left.jpg',
    resourceType: 'image',
    title: 'Before Result',
    caption: 'Before caption',
  };
  block.rightMedia = {
    ...block.rightMedia!,
    assetId: 'asset_r',
    secureUrl: 'javascript:alert(1)',
    resourceType: 'image',
  };

  const sanitized = sanitizePageBlock(block);
  assert.ok(sanitized);
  assert.equal(sanitized?.type, 'paired-images');
  assert.equal(sanitized?.leftMedia?.secureUrl, 'https://res.cloudinary.com/demo/image/upload/v1/left.jpg');
  assert.equal(sanitized?.rightMedia?.secureUrl, '');
});

test('sanitizePageBlock preserves attachedMedia, mediaLayout, and spaceAfter on text blocks', () => {
  const txtBlock = createNewBlock('text', 'inline');
  txtBlock.text = 'Write-up with attached visual';
  txtBlock.spaceAfter = 'spacious';
  txtBlock.mediaLayout = 'right';
  txtBlock.mediaAspectRatio = '4:3';
  txtBlock.attachedMedia = {
    assetId: 'att_1',
    publicId: 'weekly_ai_tools/clip',
    secureUrl: 'https://res.cloudinary.com/demo/video/upload/v1/clip.mp4',
    posterUrl: '',
    resourceType: 'video',
    title: 'Demo Video',
    caption: 'Look how this plays',
  };

  const clean = sanitizePageBlock(txtBlock);
  assert.ok(clean);
  assert.equal(clean?.spaceAfter, 'spacious');
  assert.equal(clean?.mediaLayout, 'right');
  assert.equal(clean?.mediaAspectRatio, '4:3');
  assert.equal(clean?.attachedMedia?.resourceType, 'video');
  assert.equal(clean?.attachedMedia?.secureUrl, 'https://res.cloudinary.com/demo/video/upload/v1/clip.mp4');
});

test('resolvePageSections and validatePageLayoutPayload support reordering, hiding built-ins, and keeping custom sections', () => {
  const custom = createCustomSection('single-media-spotlight', 1);
  const defaults = createDefaultPageSections();
  const reorderedHero = {
    ...defaults[0],
    order: 2,
    hiddenElements: ['countdown'],
  };
  const hiddenFaq = {
    ...defaults.find((s) => s.sectionId === 'faq')!,
    visible: false,
  };

  const { valid, sanitized } = validatePageLayoutPayload({
    sections: [custom, reorderedHero, hiddenFaq],
    updatedAt: 1700000000000,
  });

  assert.equal(valid, true);
  assert.equal(sanitized.sections.length, PUBLIC_SECTION_ORDER.length + 1);
  assert.ok(sanitized.sections.some((s) => s.sectionId === custom.sectionId));
  const resolvedFaq = sanitized.sections.find((s) => s.sectionId === 'faq');
  assert.equal(resolvedFaq?.visible, false);
  const resolvedHero = sanitized.sections.find((s) => s.sectionId === 'hero');
  assert.deepEqual(resolvedHero?.hiddenElements, ['countdown']);

  const resolvedOrder = resolvePageSections(sanitized.sections);
  assert.equal(resolvedOrder.length, PUBLIC_SECTION_ORDER.length + 1);
  resolvedOrder.forEach((sec, idx) => {
    assert.equal(sec.order, idx);
  });
});

test('resolvePageSections places telegram-community-proof directly after introducing-weekly-ai-tools for defaults and legacy saved orders', () => {
  const defaults = createDefaultPageSections();
  const introIdx = defaults.findIndex(
    (s) => s.sectionId === 'introducing-weekly-ai-tools'
  );
  const tgIdx = defaults.findIndex((s) => s.sectionId === 'telegram-community-proof');
  const stIdx = defaults.findIndex((s) => s.sectionId === 'student-testimonials');
  assert.equal(introIdx, 3);
  assert.equal(tgIdx, 4);
  assert.ok(tgIdx < stIdx);

  const legacySaved = defaults.map((sec) => {
    if (sec.sectionId === 'the-solution') return { ...sec, order: 4, updatedAt: 1700000000000 };
    if (sec.sectionId === 'student-creations') return { ...sec, order: 5, updatedAt: 1700000000000 };
    if (sec.sectionId === 'telegram-community-proof') return { ...sec, order: 6, updatedAt: 1700000000000 };
    if (sec.sectionId === 'student-testimonials') return { ...sec, order: 7, updatedAt: 1700000000000 };
    return { ...sec, updatedAt: 1700000000000 };
  });

  const migrated = resolvePageSections(legacySaved);
  assert.equal(
    migrated.findIndex((s) => s.sectionId === 'introducing-weekly-ai-tools'),
    3
  );
  assert.equal(
    migrated.findIndex((s) => s.sectionId === 'telegram-community-proof'),
    4
  );
  assert.equal(
    migrated.findIndex((s) => s.sectionId === 'the-solution'),
    5
  );

  // Newer explicit manual reorder after migration epoch must be respected
  const manualLater = legacySaved.map((sec) =>
    sec.sectionId === 'telegram-community-proof'
      ? { ...sec, order: 7, updatedAt: 1800000000000 }
      : sec.sectionId === 'student-testimonials'
      ? { ...sec, order: 6, updatedAt: 1800000000000 }
      : sec
  );
  const manualResolved = resolvePageSections(manualLater);
  assert.equal(
    manualResolved.findIndex((s) => s.sectionId === 'telegram-community-proof'),
    7
  );
});

test('insertPageBlockMediaAtCursor splits PageBlock text cleanly at the exact cursor line', () => {
  const sections = createDefaultPageSections();
  const txt = createNewBlock('text', 'inline');
  txt.id = 'blk_txt_1';
  txt.afterElementId = 'heroSub';
  txt.text = 'Intro paragraph line.\nClosing paragraph line.';
  txt.tone = 'lead';

  const seeded = sections.map((sec) =>
    sec.sectionId === 'hero' ? { ...sec, blocks: [txt] } : sec
  );

  // Cursor at offset 22 (right after 'Intro paragraph line.\n')
  const { nextSections, insertedMediaBlock } = insertPageBlockMediaAtCursor(
    seeded,
    'hero',
    'blk_txt_1',
    22,
    txt.text
  );

  assert.ok(insertedMediaBlock);
  const heroBlocks = nextSections.find((s) => s.sectionId === 'hero')!.blocks;
  assert.equal(heroBlocks.length, 3);
  assert.equal(heroBlocks[0].id, 'blk_txt_1');
  assert.equal(heroBlocks[0].text, 'Intro paragraph line.');
  assert.equal(heroBlocks[1].type, 'single-media');
  assert.equal(heroBlocks[1].id, insertedMediaBlock!.id);
  assert.equal(heroBlocks[1].placement, 'inline');
  assert.equal(heroBlocks[1].afterElementId, 'heroSub');
  assert.equal(heroBlocks[2].type, 'text');
  assert.equal(heroBlocks[2].text, 'Closing paragraph line.');
  assert.equal(heroBlocks[2].tone, 'lead');
});

test('sanitizePageBlock preserves explicitly cleared heading, text, and CTA button labels', () => {
  const headingBlk = sanitizePageBlock({
    id: 'blk_h1',
    type: 'heading',
    placement: 'bottom',
    kicker: '',
    heading: '',
  });
  const textBlk = sanitizePageBlock({
    id: 'blk_t1',
    type: 'text',
    placement: 'bottom',
    text: '',
  });
  const ctaBlk = sanitizePageBlock({
    id: 'blk_c1',
    type: 'cta',
    placement: 'bottom',
    ctaLabel: '',
  });

  assert.equal(headingBlk?.kicker, '');
  assert.equal(headingBlk?.heading, '');
  assert.equal(textBlk?.text, '');
  assert.equal(ctaBlk?.ctaLabel, '');
});

