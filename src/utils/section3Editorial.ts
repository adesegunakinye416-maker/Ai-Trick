import { PROBLEM_POINTS, PROBLEM_SECTION_COPY } from '../data/landingContent.ts';
import type { SectionAssignmentRecord } from './mediaLibrary.ts';
import {
  MAX_BLOCKS_PER_SECTION,
  createDefaultPageBlock,
  createUniqueBlockId,
  type BlockSpaceAfter,
  type PageBlock,
  type PageBlockType,
  type PageSectionConfig,
} from './pageBuilder.ts';
import { splitTextAtCursorForMedia } from './visualEditor.ts';

export const S3_EDITORIAL_ANCHOR = 's3-editorial';
export const S3_DISMISSED_SLOT_PREFIX = 'deleted_slot_';
export const CORE_PROBLEM_POINT_IDS = PROBLEM_POINTS.map((p) => p.id);

export function makeSection3DismissedSlotToken(slotId: string): string {
  return `${S3_DISMISSED_SLOT_PREFIX}${slotId}`;
}

export function extractDismissedSection3SlotIds(
  section?: PageSectionConfig | null
): Set<string> {
  const out = new Set<string>();
  for (const el of section?.hiddenElements || []) {
    if (typeof el === 'string' && el.startsWith(S3_DISMISSED_SLOT_PREFIX)) {
      const slotId = el.slice(S3_DISMISSED_SLOT_PREFIX.length);
      if (slotId) out.add(slotId);
    }
  }
  return out;
}

export type Section3InsertKind = 'text' | 'heading' | 'single-media' | 'spacer';

export interface Section3RenderCluster {
  kind: 'single' | 'card-group';
  key: string;
  blocks: PageBlock[];
}

function makeSection3BlockId(suffix: string): string {
  return `s3_${suffix.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
}

export function isSection3EditorialBlock(block: PageBlock): boolean {
  return (
    block.placement === 'inline' && block.afterElementId === S3_EDITORIAL_ANCHOR
  );
}

/**
 * Splits active Section 3 blocks into:
 * - `editorial`: ordered modular Section 3 editorial blocks (`afterElementId === 's3-editorial'`)
 * - `top`: Page Builder top blocks (kept strictly before Section 3)
 * - `bottom`: Page Builder bottom blocks (kept strictly after Section 3)
 */
export function partitionSection3Blocks(
  section?: PageSectionConfig | null
): {
  top: PageBlock[];
  editorial: PageBlock[];
  legacyIntroEnd: PageBlock[];
  legacyAfterRoadblocks: PageBlock[];
  bottom: PageBlock[];
} {
  const top: PageBlock[] = [];
  const editorial: PageBlock[] = [];
  const legacyIntroEnd: PageBlock[] = [];
  const legacyAfterRoadblocks: PageBlock[] = [];
  const bottom: PageBlock[] = [];

  for (const blk of section?.blocks || []) {
    if (isSection3EditorialBlock(blk)) {
      editorial.push(blk);
    } else if (blk.placement === 'top') {
      top.push(blk);
    } else if (
      blk.placement === 'inline' &&
      blk.afterElementId === 'the-problem-intro-end'
    ) {
      legacyIntroEnd.push(blk);
    } else if (
      blk.placement === 'inline' &&
      blk.afterElementId === 'problem-after-roadblocks'
    ) {
      legacyAfterRoadblocks.push(blk);
    } else {
      bottom.push(blk);
    }
  }

  return { top, editorial, legacyIntroEnd, legacyAfterRoadblocks, bottom };
}

function collectOrderedBrandSlotIds(
  assignments?: Record<string, SectionAssignmentRecord>
): Array<'owner-brand-image' | 'owner-brand-image-2'> {
  const defs: Array<{
    slotId: 'owner-brand-image' | 'owner-brand-image-2';
    defaultOrder: number;
  }> = [
    { slotId: 'owner-brand-image', defaultOrder: 7 },
    { slotId: 'owner-brand-image-2', defaultOrder: 8 },
  ];
  return defs
    .sort(
      (a, b) =>
        (assignments?.[a.slotId]?.displayOrder ?? a.defaultOrder) -
        (assignments?.[b.slotId]?.displayOrder ?? b.defaultOrder)
    )
    .map((d) => d.slotId);
}

export function collectOrderedHighlightSlotIds(
  assignments?: Record<string, SectionAssignmentRecord>,
  options?: { includeEmptyPrimaryDefault?: boolean }
): string[] {
  const primary = assignments?.['owner-highlight-image-1'];
  const second = assignments?.['owner-highlight-image-2'];

  const items: Array<{ slotId: string; order: number }> = [];
  const includePrimaryDefault = options?.includeEmptyPrimaryDefault !== false;
  const primaryHasLiveMedia = Boolean(
    primary &&
      primary.visible !== false &&
      primary.assignedAssetId &&
      primary.secureUrl
  );

  if (
    primaryHasLiveMedia ||
    (includePrimaryDefault && (!primary || primary.visible !== false))
  ) {
    items.push({
      slotId: 'owner-highlight-image-1',
      order: primary?.displayOrder ?? 1,
    });
  }

  if (
    second &&
    second.visible !== false &&
    second.assignedAssetId &&
    second.secureUrl
  ) {
    items.push({
      slotId: 'owner-highlight-image-2',
      order: second.displayOrder ?? 2,
    });
  }

  if (assignments) {
    Object.values(assignments).forEach((rec) => {
      if (!rec || !rec.slotId?.startsWith('owner-highlight-')) return;
      if (
        rec.slotId === 'owner-highlight-image-1' ||
        rec.slotId === 'owner-highlight-image-2'
      ) {
        return;
      }
      if (rec.visible !== false && rec.assignedAssetId && rec.secureUrl) {
        items.push({
          slotId: rec.slotId,
          order: rec.displayOrder ?? 10,
        });
      }
    });
  }

  items.sort((a, b) => a.order - b.order);
  return items.map((item) => item.slotId);
}

function makeCopyRefBlock(params: {
  id: string;
  type: 'heading' | 'text';
  copyKey: string;
  variant: NonNullable<PageBlock['s3Variant']>;
  spaceAfter?: BlockSpaceAfter;
}): PageBlock {
  return {
    id: makeSection3BlockId(params.id),
    type: params.type,
    placement: 'inline',
    afterElementId: S3_EDITORIAL_ANCHOR,
    align: 'center',
    ...(params.spaceAfter ? { spaceAfter: params.spaceAfter } : {}),
    s3Kind: 'copy-ref',
    s3Key: params.copyKey,
    s3Variant: params.variant,
  };
}

function makeCardRefBlock(pointId: string): PageBlock {
  return {
    id: makeSection3BlockId(`card_${pointId}`),
    type: 'single-media',
    placement: 'inline',
    afterElementId: S3_EDITORIAL_ANCHOR,
    s3Kind: 'frustration-card',
    s3Key: pointId,
  };
}

function makeSlotMediaRefBlock(
  slotId: string,
  spaceAfter?: BlockSpaceAfter
): PageBlock {
  return {
    id: makeSection3BlockId(`slot_${slotId}`),
    type: 'single-media',
    placement: 'inline',
    afterElementId: S3_EDITORIAL_ANCHOR,
    ...(spaceAfter ? { spaceAfter } : {}),
    s3Kind: 'slot-media',
    s3Key: slotId,
  };
}

function makeClosingCtaRefBlock(): PageBlock {
  return {
    id: makeSection3BlockId('closing_cta'),
    type: 'cta',
    placement: 'inline',
    afterElementId: S3_EDITORIAL_ANCHOR,
    align: 'center',
    s3Kind: 'closing-cta',
    s3Key: 'problem_closing_button',
  };
}

/**
 * Generates the canonical Section 3 editorial sales-letter flow:
 * 1. Introductory copy blocks (before the cards)
 * 2. All 6 frustration cards (unchanged)
 * 3. Brand story & student proof screenshots (after the cards)
 * 4. Closing sales-letter copy (beneath the screenshots)
 */
export function createDefaultSection3EditorialBlocks(
  assignments?: Record<string, SectionAssignmentRecord>,
  legacyIntroEnd: PageBlock[] = [],
  legacyAfterRoadblocks: PageBlock[] = []
): PageBlock[] {
  const blocks: PageBlock[] = [
    makeCopyRefBlock({
      id: 'kicker',
      type: 'heading',
      copyKey: 'problem_kicker',
      variant: 'kicker',
      spaceAfter: 'tight',
    }),
    makeCopyRefBlock({
      id: 'headline',
      type: 'heading',
      copyKey: 'problem_headline',
      variant: 'headline',
      spaceAfter: 'normal',
    }),
  ];

  PROBLEM_SECTION_COPY.introParagraphs.forEach((_, idx) => {
    const num = idx + 1;
    const isFirst = idx === 0;
    const isTurn = idx === 2;
    const isLast = idx === PROBLEM_SECTION_COPY.introParagraphs.length - 1;
    blocks.push(
      makeCopyRefBlock({
        id: `intro_${num}`,
        type: 'text',
        copyKey: `problem_intro_${num}`,
        variant: isFirst
          ? 'intro-lead'
          : isTurn
            ? 'intro-turn'
            : isLast
              ? 'intro-closing'
              : 'body',
        ...(isLast ? { spaceAfter: 'relaxed' } : {}),
      })
    );
  });

  for (const leg of legacyIntroEnd) {
    blocks.push({
      ...leg,
      placement: 'inline',
      afterElementId: S3_EDITORIAL_ANCHOR,
    });
  }

  for (const point of PROBLEM_POINTS) {
    blocks.push(makeCardRefBlock(point.id));
  }

  for (const leg of legacyAfterRoadblocks) {
    blocks.push({
      ...leg,
      placement: 'inline',
      afterElementId: S3_EDITORIAL_ANCHOR,
    });
  }

  blocks.push(
    makeCopyRefBlock({
      id: 'owner_eyebrow',
      type: 'heading',
      copyKey: 'problem_owner_eyebrow',
      variant: 'eyebrow',
      spaceAfter: 'tight',
    }),
    makeCopyRefBlock({
      id: 'owner_headline',
      type: 'heading',
      copyKey: 'problem_owner_headline',
      variant: 'subheadline',
      spaceAfter: 'tight',
    }),
    makeCopyRefBlock({
      id: 'owner_name_role',
      type: 'text',
      copyKey: 'problem_owner_name_role',
      variant: 'name-role',
      spaceAfter: 'normal',
    }),
    makeCopyRefBlock({
      id: 'owner_story',
      type: 'text',
      copyKey: 'problem_owner_story',
      variant: 'body',
      spaceAfter: 'normal',
    })
  );

  const brandSlotIds = collectOrderedBrandSlotIds(assignments);
  for (const slotId of brandSlotIds) {
    blocks.push(makeSlotMediaRefBlock(slotId, 'normal'));
  }

  blocks.push(
    makeCopyRefBlock({
      id: 'owner_achievements',
      type: 'text',
      copyKey: 'problem_owner_achievements',
      variant: 'achievements',
      spaceAfter: 'normal',
    })
  );

  const highlightSlotIds = collectOrderedHighlightSlotIds(assignments);
  highlightSlotIds.forEach((slotId, idx) => {
    const isLast = idx === highlightSlotIds.length - 1;
    blocks.push(
      makeSlotMediaRefBlock(slotId, isLast ? 'relaxed' : 'normal')
    );
  });

  blocks.push(
    makeCopyRefBlock({
      id: 'closing_statement',
      type: 'text',
      copyKey: 'problem_closing_statement',
      variant: 'intro-lead',
      spaceAfter: 'normal',
    }),
    makeCopyRefBlock({
      id: 'closing_subtext',
      type: 'text',
      copyKey: 'problem_closing_subtext',
      variant: 'closing-subtext',
      spaceAfter: 'normal',
    }),
    makeClosingCtaRefBlock()
  );

  return blocks;
}

/**
 * Resolves the authoritative ordered editorial block list for Section 3.
 * Reconciles newly added dynamic highlight slots and ensures all 6 frustration cards exist.
 */
export function resolveSection3EditorialBlocks(
  section?: PageSectionConfig | null,
  assignments?: Record<string, SectionAssignmentRecord>
): PageBlock[] {
  const { editorial, legacyIntroEnd, legacyAfterRoadblocks } =
    partitionSection3Blocks(section);

  if (editorial.length === 0) {
    return createDefaultSection3EditorialBlocks(
      assignments,
      legacyIntroEnd,
      legacyAfterRoadblocks
    );
  }

  const list = editorial.map((blk) => ({ ...blk }));

  // Ensure all 6 core frustration cards remain present
  const existingCardIds = new Set(
    list
      .filter((b) => b.s3Kind === 'frustration-card' && b.s3Key)
      .map((b) => b.s3Key as string)
  );
  for (const pointId of CORE_PROBLEM_POINT_IDS) {
    if (!existingCardIds.has(pointId)) {
      const cardBlock = makeCardRefBlock(pointId);
      let insertAt = -1;
      for (let i = list.length - 1; i >= 0; i--) {
        if (list[i].s3Kind === 'frustration-card') {
          insertAt = i + 1;
          break;
        }
      }
      if (insertAt === -1) {
        const closingIdx = list.findIndex(
          (b) => b.s3Key === 'problem_closing_statement'
        );
        insertAt = closingIdx >= 0 ? closingIdx : list.length;
      }
      list.splice(insertAt, 0, cardBlock);
    }
  }

  // Reconcile only newly added live highlight screenshots that were not explicitly deleted
  const dismissedSlots = extractDismissedSection3SlotIds(section);
  const existingSlotKeys = new Set(
    list
      .filter((b) => b.s3Kind === 'slot-media' && b.s3Key)
      .map((b) => b.s3Key as string)
  );
  const activeHighlightSlots = collectOrderedHighlightSlotIds(assignments, {
    includeEmptyPrimaryDefault: false,
  });
  for (const slotId of activeHighlightSlots) {
    if (dismissedSlots.has(slotId)) continue;
    if (!existingSlotKeys.has(slotId)) {
      let insertAt = -1;
      for (let i = list.length - 1; i >= 0; i--) {
        if (
          list[i].s3Kind === 'slot-media' &&
          list[i].s3Key?.startsWith('owner-highlight-')
        ) {
          insertAt = i + 1;
          break;
        }
      }
      if (insertAt === -1) {
        const closingIdx = list.findIndex(
          (b) => b.s3Key === 'problem_closing_statement'
        );
        insertAt = closingIdx >= 0 ? closingIdx : list.length;
      }
      list.splice(insertAt, 0, makeSlotMediaRefBlock(slotId, 'normal'));
    }
  }

  return list;
}

export function filterHiddenSection3Blocks(
  blocks: PageBlock[],
  hiddenElements: Set<string>
): PageBlock[] {
  if (hiddenElements.size === 0) return blocks;
  return blocks.filter((blk) => {
    const key = blk.s3Key || '';
    if (
      hiddenElements.has('header') &&
      (key === 'problem_kicker' || key === 'problem_headline')
    ) {
      return false;
    }
    if (
      hiddenElements.has('introParagraphs') &&
      key.startsWith('problem_intro_')
    ) {
      return false;
    }
    if (
      hiddenElements.has('roadblocksGrid') &&
      blk.s3Kind === 'frustration-card'
    ) {
      return false;
    }
    if (
      hiddenElements.has('ownerBrand') &&
      (key.startsWith('problem_owner_') ||
        key.startsWith('owner-brand-') ||
        key.startsWith('owner-highlight-'))
    ) {
      return false;
    }
    if (
      hiddenElements.has('closingBanner') &&
      (key.startsWith('problem_closing_') || blk.s3Kind === 'closing-cta')
    ) {
      return false;
    }
    return true;
  });
}

/**
 * Groups consecutive frustration-card blocks into clean 2-column grid clusters while keeping
 * every text block, screenshot, brand image, and closing block in centered single-block flow.
 */
export function groupSection3RenderClusters(
  blocks: PageBlock[]
): Section3RenderCluster[] {
  const clusters: Section3RenderCluster[] = [];
  let pendingCards: PageBlock[] = [];

  const flushCards = () => {
    if (pendingCards.length === 0) return;
    clusters.push({
      kind: 'card-group',
      key: `cards:${pendingCards.map((c) => c.id).join('+')}`,
      blocks: pendingCards,
    });
    pendingCards = [];
  };

  for (const blk of blocks) {
    if (blk.s3Kind === 'frustration-card') {
      pendingCards.push(blk);
    } else {
      flushCards();
      clusters.push({
        kind: 'single',
        key: blk.id,
        blocks: [blk],
      });
    }
  }

  flushCards();
  return clusters;
}

export function canDeleteSection3Block(block: PageBlock): boolean {
  return block.s3Kind !== 'frustration-card';
}

export function canDuplicateSection3Block(block: PageBlock): boolean {
  return block.s3Kind !== 'frustration-card';
}

export function createSection3CustomBlock(
  type: Section3InsertKind,
  overrides: Partial<PageBlock> = {}
): PageBlock {
  const base = createDefaultPageBlock(
    type as PageBlockType,
    'inline',
    S3_EDITORIAL_ANCHOR
  );
  if (type === 'heading') {
    base.kicker = '';
    base.heading = 'New Section Subheading';
    base.headingLevel = 'h3';
    base.align = 'center';
  } else if (type === 'text') {
    base.text = 'Write your new sales-letter paragraph here.';
    base.align = 'center';
    base.tone = 'normal';
  } else if (type === 'single-media') {
    base.aspectRatio = 'auto';
    base.maxWidth = 'large';
  } else if (type === 'spacer') {
    base.showDivider = false;
    base.spacerSize = 'md';
  }
  return {
    ...base,
    ...overrides,
    placement: 'inline',
    afterElementId: S3_EDITORIAL_ANCHOR,
  };
}

/**
 * Merges a transformed Section 3 editorial list back into a `PageSectionConfig[]`
 * alongside preserved `top` and `bottom` blocks (capped cleanly at MAX_BLOCKS_PER_SECTION).
 */
export function applySection3EditorialUpdate(
  sections: PageSectionConfig[],
  assignments: Record<string, SectionAssignmentRecord> | undefined,
  mutator: (currentEditorial: PageBlock[]) => PageBlock[]
): PageSectionConfig[] {
  return sections.map((sec) => {
    if (sec.sectionId !== 'the-problem') return sec;
    const { top, bottom } = partitionSection3Blocks(sec);
    const currentEditorial = resolveSection3EditorialBlocks(sec, assignments);
    const nextEditorial = mutator(currentEditorial).map((blk) => ({
      ...blk,
      placement: 'inline' as const,
      afterElementId: S3_EDITORIAL_ANCHOR,
    }));
    const combined = [...top, ...nextEditorial, ...bottom].slice(
      0,
      MAX_BLOCKS_PER_SECTION
    );
    return {
      ...sec,
      blocks: combined,
      updatedAt: Date.now(),
    };
  });
}

export function moveSection3BlockInList(
  blocks: PageBlock[],
  blockId: string,
  direction: 'up' | 'down'
): PageBlock[] {
  const idx = blocks.findIndex((b) => b.id === blockId);
  if (idx === -1) return blocks;
  const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= blocks.length) return blocks;
  const next = [...blocks];
  const [moved] = next.splice(idx, 1);
  next.splice(targetIdx, 0, moved);
  return next;
}

export function reorderSection3BlocksInList(
  blocks: PageBlock[],
  sourceBlockId: string,
  targetBlockId: string
): PageBlock[] {
  if (sourceBlockId === targetBlockId) return blocks;
  const fromIdx = blocks.findIndex((b) => b.id === sourceBlockId);
  const toIdx = blocks.findIndex((b) => b.id === targetBlockId);
  if (fromIdx === -1 || toIdx === -1) return blocks;
  const next = [...blocks];
  const [moved] = next.splice(fromIdx, 1);
  next.splice(toIdx, 0, moved);
  return next;
}

export function insertSection3BlockAfterInList(
  blocks: PageBlock[],
  newBlock: PageBlock,
  afterBlockId?: string | null
): PageBlock[] {
  const next = [...blocks];
  if (afterBlockId) {
    const idx = next.findIndex((b) => b.id === afterBlockId);
    if (idx !== -1) {
      next.splice(idx + 1, 0, newBlock);
      return next;
    }
  }
  next.push(newBlock);
  return next;
}

export function duplicateSection3BlockInList(
  blocks: PageBlock[],
  blockId: string,
  copyOverrideValue?: string
): PageBlock[] {
  const idx = blocks.findIndex((b) => b.id === blockId);
  if (idx === -1) return blocks;
  const orig = blocks[idx];
  if (!canDuplicateSection3Block(orig)) return blocks;

  const clonedId = createUniqueBlockId('s3');
  let cloned: PageBlock;

  if (orig.s3Kind === 'copy-ref' || orig.s3Kind === 'closing-cta') {
    if (orig.s3Variant === 'kicker' || orig.s3Variant === 'headline' || orig.s3Variant === 'eyebrow' || orig.s3Variant === 'subheadline') {
      cloned = createSection3CustomBlock('heading', {
        id: clonedId,
        heading: copyOverrideValue || '',
        kicker: '',
        headingLevel: orig.s3Variant === 'headline' ? 'h2' : 'h3',
        align: orig.align || 'center',
        spaceAfter: orig.spaceAfter,
      });
    } else {
      cloned = createSection3CustomBlock('text', {
        id: clonedId,
        text: copyOverrideValue || '',
        align: orig.align || 'center',
        tone: orig.s3Variant === 'intro-lead' ? 'lead' : 'normal',
        spaceAfter: orig.spaceAfter,
      });
    }
  } else {
    cloned = {
      ...orig,
      id: clonedId,
      attachedMedia: orig.attachedMedia ? { ...orig.attachedMedia } : undefined,
      media: orig.media ? { ...orig.media } : undefined,
      leftMedia: orig.leftMedia ? { ...orig.leftMedia } : undefined,
      rightMedia: orig.rightMedia ? { ...orig.rightMedia } : undefined,
      items: orig.items ? [...orig.items] : undefined,
    };
  }

  const next = [...blocks];
  next.splice(idx + 1, 0, cloned);
  return next;
}

export function deleteSection3BlockInList(
  blocks: PageBlock[],
  blockId: string
): PageBlock[] {
  return blocks.filter(
    (b) => b.id !== blockId || !canDeleteSection3Block(b)
  );
}

export function insertSection3MediaAtCursorInList(
  blocks: PageBlock[],
  blockId: string,
  cursorOffset: number,
  currentText: string
): {
  nextBlocks: PageBlock[];
  insertedMediaBlock: PageBlock | null;
  updatedOriginalCopyValue?: string;
} {
  const idx = blocks.findIndex((b) => b.id === blockId);
  if (idx === -1) {
    return { nextBlocks: blocks, insertedMediaBlock: null };
  }

  const target = blocks[idx];
  const mediaBlock = createSection3CustomBlock('single-media', {
    aspectRatio: 'auto',
    maxWidth: 'large',
    spaceAfter: 'normal',
  });
  const next = [...blocks];

  const isTextLike =
    target.type === 'text' ||
    target.s3Kind === 'copy-ref';

  if (!isTextLike || target.s3Variant === 'headline' || target.s3Variant === 'kicker' || target.s3Variant === 'eyebrow' || target.s3Variant === 'subheadline') {
    const split = splitTextAtCursorForMedia(currentText, cursorOffset);
    const insertIdx = split.position === 'before' ? idx : idx + 1;
    next.splice(insertIdx, 0, mediaBlock);
    return { nextBlocks: next, insertedMediaBlock: mediaBlock };
  }

  const split = splitTextAtCursorForMedia(currentText, cursorOffset);
  if (split.position === 'before') {
    next.splice(idx, 0, mediaBlock);
    return {
      nextBlocks: next,
      insertedMediaBlock: mediaBlock,
      updatedOriginalCopyValue: split.after,
    };
  }

  if (split.position === 'after') {
    if (target.s3Kind !== 'copy-ref') {
      next[idx] = { ...target, text: split.before };
    }
    next.splice(idx + 1, 0, mediaBlock);
    return {
      nextBlocks: next,
      insertedMediaBlock: mediaBlock,
      updatedOriginalCopyValue: split.before,
    };
  }

  const tailBlock = createSection3CustomBlock('text', {
    text: split.after,
    align: target.align || 'center',
    tone: target.tone || (target.s3Variant === 'intro-lead' ? 'lead' : 'normal'),
    spaceAfter: target.spaceAfter,
  });

  if (target.s3Kind !== 'copy-ref') {
    next[idx] = { ...target, text: split.before };
  }
  next.splice(idx + 1, 0, mediaBlock, tailBlock);

  return {
    nextBlocks: next,
    insertedMediaBlock: mediaBlock,
    updatedOriginalCopyValue: split.before,
  };
}
