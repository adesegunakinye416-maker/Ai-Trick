import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addVideoToStrip,
  buildSeamlessStripLoop,
  createDefaultSection2SalesLetter,
  createNewSection2Block,
  deleteSection2Block,
  duplicateSection2Block,
  insertSection2BlockAfter,
  insertSection2MediaAtCursor,
  moveSection2Block,
  moveVideoInStrip,
  parseInlineSalesTypography,
  removeVideoFromStrip,
  reorderSection2Blocks,
  sanitizeSection2SalesLetterDocument,
  validateSection2SalesLetterDocument,
} from './section2SalesLetter';
import type { SectionAssignmentRecord } from './mediaLibrary';

test('createDefaultSection2SalesLetter seeds two opposite-direction video strips and inherits live creation uploads', () => {
  const sampleAssignment: SectionAssignmentRecord = {
    slotId: 'proof-creation-1',
    sectionId: 'testimonials-and-proof',
    sectionName: 'Showcase & Proofs',
    slotLabel: 'Creation 1',
    expectedType: 'video',
    recommendedCategory: 'AI Video Examples',
    assignedAssetId: 'asset_vid_1',
    publicId: 'weekly_ai_tools/clip1',
    secureUrl: 'https://res.cloudinary.com/demo/video/upload/v1/clip1.mp4',
    posterUrl: 'https://res.cloudinary.com/demo/video/upload/so_0/clip1.jpg',
    resourceType: 'video',
    assetTitle: 'Cinematic Trailer Clip',
    visible: true,
    displayOrder: 1,
    updatedByUid: 'admin_1',
  };

  const doc = createDefaultSection2SalesLetter({
    assignments: { 'proof-creation-1': sampleAssignment },
  });

  assert.equal(doc.docId, 'section-2-showcase');
  const strips = doc.blocks.filter((b) => b.type === 'video-strip');
  assert.equal(strips.length, 2);
  assert.equal(strips[0].direction, 'rtl');
  assert.equal(strips[1].direction, 'ltr');
  assert.equal(strips[0].videos?.length, 1);
  assert.equal(strips[0].videos?.[0].title, 'Cinematic Trailer Clip');
});

test('block insertion, reordering, duplication, and deletion operate modularly across any order', () => {
  const doc = createDefaultSection2SalesLetter();
  const initialLen = doc.blocks.length;
  const firstId = doc.blocks[0].id;

  const newPara = createNewSection2Block('paragraph');
  newPara.text = 'Custom inserted sales beat.';
  const withInserted = insertSection2BlockAfter(doc.blocks, firstId, newPara);
  assert.equal(withInserted.length, initialLen + 1);
  assert.equal(withInserted[1].id, newPara.id);

  // Move inserted block up to top and back down
  const movedUp = moveSection2Block(withInserted, newPara.id, 'up');
  assert.equal(movedUp[0].id, newPara.id);

  const movedBack = reorderSection2Blocks(movedUp, 0, 2);
  assert.equal(movedBack[2].id, newPara.id);

  // Duplicate creates distinct block id directly after original
  const duplicated = duplicateSection2Block(movedBack, newPara.id);
  assert.equal(duplicated.length, movedBack.length + 1);
  assert.equal(duplicated[3].text, 'Custom inserted sales beat.');
  assert.notEqual(duplicated[3].id, newPara.id);

  // Delete removes only target block
  const deleted = deleteSection2Block(duplicated, duplicated[3].id);
  assert.equal(deleted.length, movedBack.length);
});

test('strip video item management adds, reorders, removes, and builds seamless loop arrays', () => {
  const stripBlock = createNewSection2Block('video-strip', {
    direction: 'rtl',
    stripKey: 'strip-1',
  });
  let blocks = [stripBlock];

  blocks = addVideoToStrip(blocks, stripBlock.id, {
    assetId: 'a1',
    publicId: 'p1',
    secureUrl: 'https://res.cloudinary.com/demo/video/upload/v1/one.mp4',
    posterUrl: '',
    resourceType: 'video',
    title: 'Video One',
  });
  blocks = addVideoToStrip(blocks, stripBlock.id, {
    assetId: 'a2',
    publicId: 'p2',
    secureUrl: 'https://res.cloudinary.com/demo/video/upload/v1/two.mp4',
    posterUrl: '',
    resourceType: 'video',
    title: 'Video Two',
  });

  assert.equal(blocks[0].videos?.length, 2);
  const secondId = blocks[0].videos![1].id;

  blocks = moveVideoInStrip(blocks, stripBlock.id, secondId, 'left');
  assert.equal(blocks[0].videos?.[0].title, 'Video Two');
  assert.equal(blocks[0].videos?.[1].title, 'Video One');

  const looped = buildSeamlessStripLoop(blocks[0].videos || [], 4);
  assert.equal(looped.length, 4);
  assert.equal(looped[0].title, 'Video Two');
  assert.equal(looped[2].title, 'Video Two');

  blocks = removeVideoFromStrip(blocks, stripBlock.id, secondId);
  assert.equal(blocks[0].videos?.length, 1);
  assert.equal(blocks[0].videos?.[0].title, 'Video One');
});

test('sanitizeSection2SalesLetterDocument and validateSection2SalesLetterDocument strip unsafe URLs cleanly', () => {
  const raw = {
    kicker: '  CUSTOM KICKER  ',
    blocks: [
      {
        id: 'blk_1',
        type: 'paragraph',
        text: 'Clean paragraph',
      },
      {
        id: 'blk_2',
        type: 'media',
        resourceType: 'video',
        secureUrl: 'javascript:alert(1)',
      },
      {
        id: 'blk_3',
        type: 'video-strip',
        direction: 'ltr',
        videos: [
          {
            id: 'v_bad',
            secureUrl: 'http://insecure.example.com/bad.mp4',
            resourceType: 'video',
            title: 'Bad',
          },
          {
            id: 'v_good',
            secureUrl: 'https://res.cloudinary.com/demo/video/upload/v1/ok.mp4',
            resourceType: 'video',
            title: 'Good',
          },
        ],
      },
    ],
  };

  const sanitized = sanitizeSection2SalesLetterDocument(raw);
  assert.equal(sanitized.kicker, 'CUSTOM KICKER');
  assert.equal(sanitized.blocks[1].secureUrl, '');
  assert.equal(sanitized.blocks[2].videos?.length, 1);
  assert.equal(sanitized.blocks[2].videos?.[0].title, 'Good');

  const validated = validateSection2SalesLetterDocument({ blocks: [] });
  assert.equal(validated.valid, false);

  const attachedDoc = sanitizeSection2SalesLetterDocument({
    kicker: 'TEST',
    blocks: [
      {
        id: 'p_attached',
        type: 'paragraph',
        text: 'Story with clip\n\nSecond beat',
        spaceAfter: 'relaxed',
        attachedMedia: {
          assetId: 'm1',
          secureUrl: 'https://res.cloudinary.com/demo/image/upload/v1/story.jpg',
          resourceType: 'image',
          title: 'Story Shot',
          layout: 'left',
          aspectRatio: '1:1',
        },
      },
    ],
  });
  assert.equal(attachedDoc.blocks[0].spaceAfter, 'relaxed');
  assert.equal(attachedDoc.blocks[0].attachedMedia?.layout, 'left');
  assert.equal(attachedDoc.blocks[0].attachedMedia?.aspectRatio, '1:1');
  assert.equal(
    attachedDoc.blocks[0].attachedMedia?.secureUrl,
    'https://res.cloudinary.com/demo/image/upload/v1/story.jpg'
  );
});

test('parseInlineSalesTypography handles inline markers and highlightPhrase selectively', () => {
  const spans = parseInlineSalesTypography(
    'This is **bold** and _italic_ with ==accent== and stop guessing.',
    'stop guessing'
  );

  assert.deepEqual(spans, [
    { text: 'This is ', style: 'normal' },
    { text: 'bold', style: 'bold' },
    { text: ' and ', style: 'normal' },
    { text: 'italic', style: 'italic' },
    { text: ' with ', style: 'normal' },
    { text: 'accent', style: 'accent' },
    { text: ' and ', style: 'normal' },
    { text: 'stop guessing', style: 'accent' },
    { text: '.', style: 'normal' },
  ]);
});

test('insertSection2MediaAtCursor places media block exactly at cursor line (start, middle split, and end)', () => {
  const p = createNewSection2Block('paragraph');
  p.id = 'p_target';
  p.text = 'Top line.\n\nBottom line.';
  p.variant = 'lead';
  p.align = 'left';

  // Middle line (right after 'Top line.\n' at index 10)
  const midRes = insertSection2MediaAtCursor([p], 'p_target', 10, p.text);
  assert.ok(midRes.insertedMediaBlock);
  assert.equal(midRes.nextBlocks.length, 3);
  assert.equal(midRes.nextBlocks[0].id, 'p_target');
  assert.equal(midRes.nextBlocks[0].text, 'Top line.');
  assert.equal(midRes.nextBlocks[1].type, 'media');
  assert.equal(midRes.nextBlocks[1].id, midRes.insertedMediaBlock!.id);
  assert.equal(midRes.nextBlocks[2].type, 'paragraph');
  assert.equal(midRes.nextBlocks[2].text, 'Bottom line.');
  assert.equal(midRes.nextBlocks[2].variant, 'lead');
  assert.equal(midRes.nextBlocks[2].align, 'left');

  // Cursor at start -> media inserted BEFORE paragraph
  const startRes = insertSection2MediaAtCursor([p], 'p_target', 0, 'Only text');
  assert.equal(startRes.nextBlocks.length, 2);
  assert.equal(startRes.nextBlocks[0].type, 'media');
  assert.equal(startRes.nextBlocks[1].id, 'p_target');

  // Cursor at end -> media inserted AFTER paragraph
  const endRes = insertSection2MediaAtCursor([p], 'p_target', 9, 'Only text');
  assert.equal(endRes.nextBlocks.length, 2);
  assert.equal(endRes.nextBlocks[0].id, 'p_target');
  assert.equal(endRes.nextBlocks[1].type, 'media');
});

test('sanitizeSection2SalesLetterDocument preserves cleared kicker, heading, and paragraph text', () => {
  const cleared = sanitizeSection2SalesLetterDocument({
    kicker: '',
    blocks: [
      { id: 'h1', type: 'heading', level: 'h2', text: '' },
      { id: 'p1', type: 'paragraph', text: '', variant: 'body', align: 'center' },
    ],
  });

  assert.equal(cleared.kicker, '');
  assert.equal(cleared.blocks[0].text, '');
  assert.equal(cleared.blocks[1].text, '');
});

