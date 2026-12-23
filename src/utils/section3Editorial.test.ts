import test from 'node:test';
import assert from 'node:assert/strict';
import { PROBLEM_POINTS, PROBLEM_SECTION_COPY } from '../data/landingContent';
import type { SectionAssignmentRecord } from './mediaLibrary';
import {
  createDefaultPageSections,
  sanitizePageSectionConfig,
  type PageSectionConfig,
} from './pageBuilder';
import {
  applySection3EditorialUpdate,
  canDeleteSection3Block,
  canDuplicateSection3Block,
  createDefaultSection3EditorialBlocks,
  createSection3CustomBlock,
  deleteSection3BlockInList,
  duplicateSection3BlockInList,
  filterHiddenSection3Blocks,
  groupSection3RenderClusters,
  insertSection3BlockAfterInList,
  insertSection3MediaAtCursorInList,
  makeSection3DismissedSlotToken,
  moveSection3BlockInList,
  partitionSection3Blocks,
  reorderSection3BlocksInList,
  resolveSection3EditorialBlocks,
} from './section3Editorial';

function getProblemSection(): PageSectionConfig {
  return createDefaultPageSections().find((s) => s.sectionId === 'the-problem')!;
}

function makeAssignment(
  slotId: string,
  displayOrder = 1
): SectionAssignmentRecord {
  return {
    slotId,
    sectionId: 'the-problem',
    sectionName: 'The Problem / Frustration',
    slotLabel: slotId,
    expectedType: 'image',
    recommendedCategory: 'General Website Media',
    assignedAssetId: `asset_${slotId}`,
    publicId: `weekly_ai_tools/${slotId}`,
    secureUrl: `https://res.cloudinary.com/demo/image/upload/v1/${slotId}.jpg`,
    posterUrl: '',
    resourceType: 'image',
    assetTitle: slotId,
    visible: true,
    displayOrder,
    updatedByUid: 'admin-1',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

test('default Section 3 editorial layout places intro before cards, proof screenshots after cards, and closing beneath', () => {
  const sec = getProblemSection();
  const blocks = resolveSection3EditorialBlocks(sec, {});

  const kickerIdx = blocks.findIndex((b) => b.s3Key === 'problem_kicker');
  const introLastIdx = blocks.findIndex(
    (b) => b.s3Key === `problem_intro_${PROBLEM_SECTION_COPY.introParagraphs.length}`
  );
  const firstCardIdx = blocks.findIndex((b) => b.s3Key === 'problem-01');
  const lastCardIdx = blocks.findIndex((b) => b.s3Key === 'problem-06');
  const brandImageIdx = blocks.findIndex((b) => b.s3Key === 'owner-brand-image');
  const highlightIdx = blocks.findIndex(
    (b) => b.s3Key === 'owner-highlight-image-1'
  );
  const closingIdx = blocks.findIndex(
    (b) => b.s3Key === 'problem_closing_statement'
  );
  const ctaIdx = blocks.findIndex((b) => b.s3Kind === 'closing-cta');

  assert.equal(kickerIdx, 0);
  assert.ok(introLastIdx > kickerIdx);
  assert.ok(firstCardIdx > introLastIdx);
  assert.ok(lastCardIdx > firstCardIdx);
  assert.ok(brandImageIdx > lastCardIdx);
  assert.ok(highlightIdx > lastCardIdx);
  assert.ok(closingIdx > highlightIdx);
  assert.equal(ctaIdx, blocks.length - 1);

  const cardKeys = blocks
    .filter((b) => b.s3Kind === 'frustration-card')
    .map((b) => b.s3Key);
  assert.deepEqual(
    cardKeys,
    PROBLEM_POINTS.map((p) => p.id)
  );
});

test('reconciles dynamically added owner-highlight slots and protects all 6 cards on reload', () => {
  const sec = getProblemSection();
  const initial = createDefaultSection3EditorialBlocks({});
  // Simulate saved layout containing the editorial blocks, minus extra dynamic screenshot & missing card-06
  const partialSec: PageSectionConfig = {
    ...sec,
    blocks: initial.filter((b) => b.s3Key !== 'problem-06'),
  };

  const assignments: Record<string, SectionAssignmentRecord> = {
    'owner-highlight-image-1': makeAssignment('owner-highlight-image-1', 1),
    'owner-highlight-extra-abc': makeAssignment('owner-highlight-extra-abc', 2),
  };

  const resolved = resolveSection3EditorialBlocks(partialSec, assignments);
  assert.ok(resolved.some((b) => b.s3Key === 'problem-06'));
  const extraIdx = resolved.findIndex(
    (b) => b.s3Key === 'owner-highlight-extra-abc'
  );
  const closingIdx = resolved.findIndex(
    (b) => b.s3Key === 'problem_closing_statement'
  );
  assert.ok(extraIdx > -1);
  assert.ok(extraIdx < closingIdx);
});

test('groupSection3RenderClusters groups adjacent frustration cards cleanly even when screenshots are moved between cards', () => {
  let blocks = resolveSection3EditorialBlocks(getProblemSection(), {});
  const highlightId = blocks.find((b) => b.s3Key === 'owner-highlight-image-1')!.id;
  const card03Id = blocks.find((b) => b.s3Key === 'problem-03')!.id;

  // Move student proof screenshot directly before Card 3 (after Card 2!)
  blocks = reorderSection3BlocksInList(blocks, highlightId, card03Id);

  const clusters = groupSection3RenderClusters(blocks);
  const cardGroups = clusters.filter((c) => c.kind === 'card-group');
  assert.equal(cardGroups.length, 2);
  assert.deepEqual(
    cardGroups[0].blocks.map((b) => b.s3Key),
    ['problem-01', 'problem-02']
  );
  assert.deepEqual(
    cardGroups[1].blocks.map((b) => b.s3Key),
    ['problem-03', 'problem-04', 'problem-05', 'problem-06']
  );

  // Highlight screenshot sits directly between card group 1 and card group 2
  const firstGroupIdx = clusters.indexOf(cardGroups[0]);
  const secondGroupIdx = clusters.indexOf(cardGroups[1]);
  assert.equal(secondGroupIdx - firstGroupIdx, 2);
  assert.equal(
    clusters[firstGroupIdx + 1].blocks[0].s3Key,
    'owner-highlight-image-1'
  );
});

test('move, insert, duplicate, delete, and cursor-based media insertion preserve rules cleanly', () => {
  let blocks = resolveSection3EditorialBlocks(getProblemSection(), {});
  const card01 = blocks.find((b) => b.s3Key === 'problem-01')!;
  const intro2 = blocks.find((b) => b.s3Key === 'problem_intro_2')!;

  // Core frustration cards cannot be deleted or duplicated
  assert.equal(canDeleteSection3Block(card01), false);
  assert.equal(canDuplicateSection3Block(card01), false);
  const afterAttemptDelete = deleteSection3BlockInList(blocks, card01.id);
  assert.equal(afterAttemptDelete.length, blocks.length);

  // Intro paragraphs can be duplicated, deleted, moved, and split for media
  const duped = duplicateSection3BlockInList(
    blocks,
    intro2.id,
    'Intro two copy'
  );
  assert.equal(duped.length, blocks.length + 1);
  const intro2Idx = duped.findIndex((b) => b.id === intro2.id);
  assert.equal(duped[intro2Idx + 1].text, 'Intro two copy');
  assert.equal(canDeleteSection3Block(duped[intro2Idx + 1]), true);

  // Delete duplicate
  const removedDup = deleteSection3BlockInList(duped, duped[intro2Idx + 1].id);
  assert.equal(removedDup.length, blocks.length);

  // Move intro2 down
  const movedDown = moveSection3BlockInList(removedDup, intro2.id, 'down');
  assert.equal(movedDown[intro2Idx + 1].id, intro2.id);

  // Insert custom paragraph after card 2
  const card02 = movedDown.find((b) => b.s3Key === 'problem-02')!;
  const customPara = createSection3CustomBlock('text', { text: 'Added note' });
  const withInserted = insertSection3BlockAfterInList(
    movedDown,
    customPara,
    card02.id
  );
  const card02Idx = withInserted.findIndex((b) => b.id === card02.id);
  assert.equal(withInserted[card02Idx + 1].id, customPara.id);

  // Cursor-based media insertion splits text right at cursor
  const sampleText = 'First sentence. Second sentence.';
  const cursorSplit = insertSection3MediaAtCursorInList(
    withInserted,
    customPara.id,
    'First sentence.'.length,
    sampleText
  );
  assert.ok(cursorSplit.insertedMediaBlock);
  const firstIdx = cursorSplit.nextBlocks.findIndex((b) => b.id === customPara.id);
  assert.equal(cursorSplit.nextBlocks[firstIdx].text, 'First sentence.');
  assert.equal(
    cursorSplit.nextBlocks[firstIdx + 1].id,
    cursorSplit.insertedMediaBlock!.id
  );
  assert.equal(cursorSplit.nextBlocks[firstIdx + 2].text, 'Second sentence.');
});

test('applySection3EditorialUpdate preserves top/bottom PageBuilder blocks and survives sanitizePageSectionConfig round-trip', () => {
  const sec = getProblemSection();
  const topBlock = {
    ...createSection3CustomBlock('heading', { heading: 'Top Banner' }),
    placement: 'top' as const,
    afterElementId: undefined,
  };
  const bottomBlock = {
    ...createSection3CustomBlock('spacer'),
    placement: 'bottom' as const,
    afterElementId: undefined,
  };

  const withTopBottom: PageSectionConfig[] = [
    { ...sec, blocks: [topBlock, bottomBlock] },
  ];

  const updatedSections = applySection3EditorialUpdate(
    withTopBottom,
    {},
    (editorial) => moveSection3BlockInList(editorial, 's3_slot_owner-highlight-image-1', 'up')
  );

  const rawUpdatedProblem = updatedSections[0];
  const sanitized = sanitizePageSectionConfig(rawUpdatedProblem, 2)!;
  const parts = partitionSection3Blocks(sanitized);

  assert.equal(parts.top.length, 1);
  assert.equal(parts.bottom.length, 1);
  assert.ok(parts.editorial.length >= 20);
  const achIdx = parts.editorial.findIndex(
    (b) => b.s3Key === 'problem_owner_achievements'
  );
  const hlIdx = parts.editorial.findIndex(
    (b) => b.s3Key === 'owner-highlight-image-1'
  );
  assert.equal(hlIdx, achIdx - 1);
});

test('filterHiddenSection3Blocks honors hiddenElements toggles', () => {
  const blocks = resolveSection3EditorialBlocks(getProblemSection(), {});
  const filtered = filterHiddenSection3Blocks(
    blocks,
    new Set(['roadblocksGrid', 'closingBanner'])
  );
  assert.equal(
    filtered.some((b) => b.s3Kind === 'frustration-card'),
    false
  );
  assert.equal(
    filtered.some((b) => b.s3Kind === 'closing-cta'),
    false
  );
  assert.equal(
    filtered.some((b) => b.s3Key === 'problem_kicker'),
    true
  );
});

test('deleted Section 3 slot-media blocks stay dismissed and never resurrect on reload', () => {
  const sec = getProblemSection();
  const initial = createDefaultSection3EditorialBlocks({});
  const withoutPrimaryHighlight = initial.filter(
    (b) => !(b.s3Kind === 'slot-media' && b.s3Key === 'owner-highlight-image-1')
  );
  const savedSec: PageSectionConfig = {
    ...sec,
    hiddenElements: [makeSection3DismissedSlotToken('owner-highlight-image-1')],
    blocks: withoutPrimaryHighlight,
  };

  // Even if assignment exists or was cleared to visible:false, dismissed slot stays deleted
  const resolvedWithHiddenSlot = resolveSection3EditorialBlocks(savedSec, {
    'owner-highlight-image-1': {
      ...makeAssignment('owner-highlight-image-1', 1),
      visible: false,
      secureUrl: '',
      assignedAssetId: '',
      resourceType: 'none',
    },
    'owner-highlight-extra-1': makeAssignment('owner-highlight-extra-1', 2),
  });

  assert.equal(
    resolvedWithHiddenSlot.some((b) => b.s3Key === 'owner-highlight-image-1'),
    false
  );
  assert.equal(
    resolvedWithHiddenSlot.some((b) => b.s3Key === 'owner-highlight-extra-1'),
    true
  );
});

