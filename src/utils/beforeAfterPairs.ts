import type {
  SectionAssignmentRecord,
  SectionSlotDefinition,
} from './mediaLibrary.ts';

export const PRIMARY_COMPARISON_SLOT_ID = 'introducing-archive-image-1';
export const LEGACY_COMPARISON_AFTER_SLOT_ID = 'introducing-archive-image-2';
export const PRIMARY_BEFORE_SLOT_ID = PRIMARY_COMPARISON_SLOT_ID;
export const PRIMARY_AFTER_SLOT_ID = LEGACY_COMPARISON_AFTER_SLOT_ID;
export const BEFORE_PROOF_PRIMARY_SLOT_ID = PRIMARY_COMPARISON_SLOT_ID;
export const AFTER_PROOF_PRIMARY_SLOT_ID = LEGACY_COMPARISON_AFTER_SLOT_ID;
export const DYNAMIC_BEFORE_PROOF_PREFIX = 'introducing-before-proof-';
export const DYNAMIC_AFTER_PROOF_PREFIX = 'introducing-after-proof-';
export const DYNAMIC_BEFORE_AFTER_SINGLE_PREFIX = 'introducing-archive-card-';
export const DYNAMIC_BEFORE_AFTER_SLOT_PREFIX = 'introducing-archive-pair-';
export const MAX_BEFORE_AFTER_COPY_PAIRS = 8;

const DYNAMIC_BEFORE_PROOF_SLOT_RE =
  /^introducing-before-proof-(\d+)-([a-z0-9]+)(?:-\d+)?$/i;

const DYNAMIC_AFTER_PROOF_SLOT_RE =
  /^introducing-after-proof-(\d+)-([a-z0-9]+)(?:-\d+)?$/i;

const DYNAMIC_SINGLE_SLOT_RE =
  /^introducing-archive-card-(\d+)-([a-z0-9]+)(?:-\d+)?$/i;

const DYNAMIC_PAIR_SLOT_RE =
  /^introducing-archive-pair-(\d+)-([a-z0-9]+)-(before|after)(?:-\d+)?$/i;

export type ProofPhase = 'before' | 'after';

export interface ParsedBeforeAfterSlot {
  itemKey: string;
  itemNumber: number;
  kind: 'single' | 'legacy-before' | 'legacy-after';
}

export interface ParsedBeforeAfterPairSlot {
  pairKey: string;
  pairNumber: number;
  side: 'before' | 'after';
}

export interface BeforeAfterSingleCard {
  itemKey: string;
  itemNumber: number;
  isDynamic: boolean;
  slotId: string;
  fallbackSlotId?: string;
  legacyAfterSlotId?: string;
  displayOrder: number;
}

export interface ProofGalleryCard {
  phase: ProofPhase;
  itemKey: string;
  itemNumber: number;
  isDynamic: boolean;
  slotId: string;
  displayOrder: number;
}

export interface BeforeAfterPair {
  pairKey: string;
  pairNumber: number;
  isDynamic: boolean;
  beforeSlotId: string;
  afterSlotId: string;
  displayOrder: number;
}

export interface BeforeAfterExtraPairCopy {
  beforeLabel: string;
  beforeNote: string;
  afterLabel: string;
  afterNote: string;
}

export interface BeforeAfterCopyConfig {
  eyebrow: string;
  headline: string;
  description: string;
  afterEyebrow?: string;
  afterHeadline?: string;
  afterDescription?: string;
  beforeLabel: string;
  beforeTag: string;
  beforeNote: string;
  afterLabel: string;
  afterTag: string;
  afterNote: string;
  extraPairs: BeforeAfterExtraPairCopy[];
}

export function parseBeforeAfterSlotId(
  slotId: string
): ParsedBeforeAfterSlot | null {
  const singleMatch = slotId.match(DYNAMIC_SINGLE_SLOT_RE);
  if (singleMatch) {
    const itemNumber = Number(singleMatch[1]);
    if (!Number.isFinite(itemNumber) || itemNumber < 2) return null;
    const suffix = singleMatch[2].toLowerCase();
    return {
      itemKey: `card-${itemNumber}-${suffix}`,
      itemNumber,
      kind: 'single',
    };
  }

  const pairMatch = slotId.match(DYNAMIC_PAIR_SLOT_RE);
  if (pairMatch) {
    const itemNumber = Number(pairMatch[1]);
    if (!Number.isFinite(itemNumber) || itemNumber < 2) return null;
    const suffix = pairMatch[2].toLowerCase();
    const side = pairMatch[3].toLowerCase() === 'after' ? 'legacy-after' : 'legacy-before';
    return {
      itemKey: `pair-${itemNumber}-${suffix}`,
      itemNumber,
      kind: side,
    };
  }

  return null;
}

export function parseProofSlotId(
  slotId: string
): { phase: ProofPhase; itemKey: string; itemNumber: number } | null {
  const beforeMatch = slotId.match(DYNAMIC_BEFORE_PROOF_SLOT_RE);
  if (beforeMatch) {
    const itemNumber = Number(beforeMatch[1]);
    if (!Number.isFinite(itemNumber) || itemNumber < 2) return null;
    return {
      phase: 'before',
      itemKey: `before-${itemNumber}-${beforeMatch[2].toLowerCase()}`,
      itemNumber,
    };
  }

  const afterMatch = slotId.match(DYNAMIC_AFTER_PROOF_SLOT_RE);
  if (afterMatch) {
    const itemNumber = Number(afterMatch[1]);
    if (!Number.isFinite(itemNumber) || itemNumber < 2) return null;
    return {
      phase: 'after',
      itemKey: `after-${itemNumber}-${afterMatch[2].toLowerCase()}`,
      itemNumber,
    };
  }

  const legacySingle = slotId.match(DYNAMIC_SINGLE_SLOT_RE);
  if (legacySingle) {
    const itemNumber = Number(legacySingle[1]);
    if (!Number.isFinite(itemNumber) || itemNumber < 2) return null;
    return {
      phase: 'before',
      itemKey: `card-${itemNumber}-${legacySingle[2].toLowerCase()}`,
      itemNumber,
    };
  }

  const legacyPair = slotId.match(DYNAMIC_PAIR_SLOT_RE);
  if (legacyPair) {
    const itemNumber = Number(legacyPair[1]);
    if (!Number.isFinite(itemNumber) || itemNumber < 2) return null;
    const phase: ProofPhase =
      legacyPair[3].toLowerCase() === 'after' ? 'after' : 'before';
    return {
      phase,
      itemKey: `${phase}-pair-${itemNumber}-${legacyPair[2].toLowerCase()}`,
      itemNumber,
    };
  }

  return null;
}

export function parseBeforeAfterPairSlotId(
  slotId: string
): ParsedBeforeAfterPairSlot | null {
  const match = slotId.match(DYNAMIC_PAIR_SLOT_RE);
  if (!match) return null;
  const pairNumber = Number(match[1]);
  if (!Number.isFinite(pairNumber) || pairNumber < 2) return null;
  const suffix = match[2].toLowerCase();
  const side = match[3].toLowerCase() === 'after' ? 'after' : 'before';
  return {
    pairKey: `pair-${pairNumber}-${suffix}`,
    pairNumber,
    side,
  };
}

/**
 * Builds a dynamic Before Proof or After Proof card slot definition.
 * Every card uses aspectRatio: 'auto' so the card always adapts to its image's exact size.
 */
export function buildProofCardSlotDefinition(
  phase: ProofPhase,
  existingSlots: SectionSlotDefinition[],
  existingAssignments: Record<string, SectionAssignmentRecord> = {}
): SectionSlotDefinition {
  let maxItemNumber = 1;
  let maxOrder = 1;

  const inspectSlot = (slotId: string, order: number) => {
    const parsed = parseProofSlotId(slotId);
    if (parsed && parsed.phase === phase) {
      maxItemNumber = Math.max(maxItemNumber, parsed.itemNumber);
      maxOrder = Math.max(maxOrder, order || 0);
    } else if (
      (phase === 'before' && slotId === BEFORE_PROOF_PRIMARY_SLOT_ID) ||
      (phase === 'after' && slotId === AFTER_PROOF_PRIMARY_SLOT_ID)
    ) {
      maxOrder = Math.max(maxOrder, order || 0);
    }
  };

  existingSlots.forEach((slot) => inspectSlot(slot.slotId, slot.defaultOrder));
  Object.values(existingAssignments).forEach((rec) => {
    if (rec?.slotId) inspectSlot(rec.slotId, rec.displayOrder || 0);
  });

  const nextItemNumber = maxItemNumber + 1;
  const uniqueSuffix = `${Date.now().toString(36).slice(-4)}${Math.random()
    .toString(36)
    .slice(2, 5)}`;
  const prefix =
    phase === 'before' ? DYNAMIC_BEFORE_PROOF_PREFIX : DYNAMIC_AFTER_PROOF_PREFIX;
  const labelPrefix = phase === 'before' ? 'Before Proof' : 'After Proof';
  const descLabel =
    phase === 'before' ? 'Student Screenshot' : 'Student Result';

  return {
    slotId: `${prefix}${nextItemNumber}-${uniqueSuffix}`,
    sectionId: 'introducing-weekly-ai-tools',
    sectionName: 'Introducing Weekly AI Tools',
    slotLabel: `${labelPrefix} ${String(nextItemNumber).padStart(2, '0')} (${descLabel})`,
    expectedType: 'any',
    recommendedCategory: 'Student Creations',
    defaultOrder: maxOrder + 1,
    aspectRatio: 'auto',
    subGroup: labelPrefix,
    isDynamic: true,
  };
}

/**
 * Builds ONE single combined Before & After comparison slot definition.
 */
export function buildBeforeAfterSingleSlotDefinition(
  existingSlots: SectionSlotDefinition[]
): SectionSlotDefinition {
  let maxItemNumber = 1;
  let maxOrder = 1;

  existingSlots.forEach((slot) => {
    if (
      slot.sectionId === 'introducing-weekly-ai-tools' ||
      slot.slotId === PRIMARY_COMPARISON_SLOT_ID ||
      slot.slotId === LEGACY_COMPARISON_AFTER_SLOT_ID ||
      slot.slotId.startsWith(DYNAMIC_BEFORE_AFTER_SINGLE_PREFIX) ||
      slot.slotId.startsWith(DYNAMIC_BEFORE_AFTER_SLOT_PREFIX)
    ) {
      maxOrder = Math.max(maxOrder, slot.defaultOrder || 0);
      const parsed = parseBeforeAfterSlotId(slot.slotId);
      if (parsed) {
        maxItemNumber = Math.max(maxItemNumber, parsed.itemNumber);
      }
    }
  });

  const nextItemNumber = maxItemNumber + 1;
  const uniqueSuffix = `${Date.now().toString(36).slice(-4)}${Math.random()
    .toString(36)
    .slice(2, 5)}`;

  return {
    slotId: `${DYNAMIC_BEFORE_AFTER_SINGLE_PREFIX}${nextItemNumber}-${uniqueSuffix}`,
    sectionId: 'introducing-weekly-ai-tools',
    sectionName: 'Introducing Weekly AI Tools',
    slotLabel: `Before Proof ${String(nextItemNumber).padStart(2, '0')} (Student Screenshot)`,
    expectedType: 'any',
    recommendedCategory: 'Student Creations',
    defaultOrder: maxOrder + 1,
    aspectRatio: 'auto',
    subGroup: 'Before Proof',
    isDynamic: true,
  };
}

export function buildBeforeAfterPairSlotDefinitions(
  existingSlots: SectionSlotDefinition[]
): [SectionSlotDefinition, SectionSlotDefinition] {
  let maxPairNumber = 1;
  let maxOrder = 2;

  existingSlots.forEach((slot) => {
    if (
      slot.sectionId === 'introducing-weekly-ai-tools' ||
      slot.slotId === PRIMARY_BEFORE_SLOT_ID ||
      slot.slotId === PRIMARY_AFTER_SLOT_ID ||
      slot.slotId.startsWith(DYNAMIC_BEFORE_AFTER_SLOT_PREFIX) ||
      slot.slotId.startsWith(DYNAMIC_BEFORE_AFTER_SINGLE_PREFIX)
    ) {
      maxOrder = Math.max(maxOrder, slot.defaultOrder || 0);
      const parsed = parseBeforeAfterPairSlotId(slot.slotId);
      if (parsed) {
        maxPairNumber = Math.max(maxPairNumber, parsed.pairNumber);
      }
    }
  });

  const nextPairNumber = maxPairNumber + 1;
  const uniqueSuffix = `${Date.now().toString(36).slice(-4)}${Math.random()
    .toString(36)
    .slice(2, 5)}`;

  const baseId = `${DYNAMIC_BEFORE_AFTER_SLOT_PREFIX}${nextPairNumber}-${uniqueSuffix}`;
  const firstOrder = maxOrder + 1;

  const beforeSlot: SectionSlotDefinition = {
    slotId: `${baseId}-before`,
    sectionId: 'introducing-weekly-ai-tools',
    sectionName: 'Introducing Weekly AI Tools',
    slotLabel: `Before & After Pair ${nextPairNumber} — Before (Left)`,
    expectedType: 'any',
    recommendedCategory: 'Student Creations',
    defaultOrder: firstOrder,
    aspectRatio: '4:3',
    subGroup: 'Before & After Skill Comparison',
    isDynamic: true,
  };

  const afterSlot: SectionSlotDefinition = {
    slotId: `${baseId}-after`,
    sectionId: 'introducing-weekly-ai-tools',
    sectionName: 'Introducing Weekly AI Tools',
    slotLabel: `Before & After Pair ${nextPairNumber} — After (Right)`,
    expectedType: 'any',
    recommendedCategory: 'Student Creations',
    defaultOrder: firstOrder + 1,
    aspectRatio: '4:3',
    subGroup: 'Before & After Skill Comparison',
    isDynamic: true,
  };

  return [beforeSlot, afterSlot];
}

function hasLiveSlotMedia(assignment?: SectionAssignmentRecord | null): boolean {
  return Boolean(
    assignment &&
      assignment.visible !== false &&
      assignment.secureUrl &&
      assignment.resourceType !== 'none'
  );
}

/**
 * Collects all single combined Before & After comparison cards in display order.
 * Gracefully folds any legacy 2-slot pair entries into a single card without dropping uploaded media.
 */
export function collectBeforeAfterCards(
  slots: SectionSlotDefinition[],
  assignments: Record<string, SectionAssignmentRecord>
): BeforeAfterSingleCard[] {
  const primaryCard: BeforeAfterSingleCard = {
    itemKey: 'primary',
    itemNumber: 1,
    isDynamic: false,
    slotId: PRIMARY_COMPARISON_SLOT_ID,
    fallbackSlotId: LEGACY_COMPARISON_AFTER_SLOT_ID,
    displayOrder: 0,
  };

  const dynamicMap = new Map<
    string,
    {
      itemKey: string;
      itemNumber: number;
      slotId: string;
      legacyAfterSlotId?: string;
      displayOrder: number;
    }
  >();

  const registerSlot = (slotId: string, order: number) => {
    const parsed = parseBeforeAfterSlotId(slotId);
    if (!parsed) return;

    if (parsed.kind === 'single') {
      dynamicMap.set(parsed.itemKey, {
        itemKey: parsed.itemKey,
        itemNumber: parsed.itemNumber,
        slotId,
        displayOrder: order,
      });
      return;
    }

    const existing = dynamicMap.get(parsed.itemKey) || {
      itemKey: parsed.itemKey,
      itemNumber: parsed.itemNumber,
      slotId: '',
      displayOrder: order,
    };

    if (parsed.kind === 'legacy-before') {
      existing.slotId = slotId;
    } else {
      existing.legacyAfterSlotId = slotId;
      if (!existing.slotId) {
        existing.slotId = slotId;
      }
    }
    existing.displayOrder = Math.min(existing.displayOrder, order);
    dynamicMap.set(parsed.itemKey, existing);
  };

  slots.forEach((slot) => registerSlot(slot.slotId, slot.defaultOrder || 10));
  Object.values(assignments).forEach((rec) => {
    if (rec?.slotId) {
      registerSlot(rec.slotId, rec.displayOrder || 10);
    }
  });

  const dynamicCards: BeforeAfterSingleCard[] = Array.from(dynamicMap.values())
    .sort((a, b) => {
      if (a.displayOrder !== b.displayOrder) {
        return a.displayOrder - b.displayOrder;
      }
      return a.itemNumber - b.itemNumber;
    })
    .map((entry, idx) => {
      const primaryRec = entry.slotId ? assignments[entry.slotId] : undefined;
      const legacyAfterRec = entry.legacyAfterSlotId
        ? assignments[entry.legacyAfterSlotId]
        : undefined;
      const resolvedSlotId =
        !hasLiveSlotMedia(primaryRec) && hasLiveSlotMedia(legacyAfterRec)
          ? entry.legacyAfterSlotId || entry.slotId
          : entry.slotId;

      return {
        itemKey: entry.itemKey,
        itemNumber: entry.itemNumber || idx + 2,
        isDynamic: true,
        slotId: resolvedSlotId,
        fallbackSlotId:
          entry.legacyAfterSlotId && resolvedSlotId !== entry.legacyAfterSlotId
            ? entry.legacyAfterSlotId
            : undefined,
        legacyAfterSlotId: entry.legacyAfterSlotId,
        displayOrder: entry.displayOrder,
      };
    })
    .filter((entry) => Boolean(entry.slotId));

  return [primaryCard, ...dynamicCards];
}

export function isBeforeAfterCardVisiblePublic(
  card: BeforeAfterSingleCard,
  assignments: Record<string, SectionAssignmentRecord>
): boolean {
  const primaryRec = card.slotId ? assignments[card.slotId] : undefined;
  const fallbackRec = card.fallbackSlotId
    ? assignments[card.fallbackSlotId]
    : undefined;

  if (!card.isDynamic) {
    if (hasLiveSlotMedia(primaryRec)) return true;
    if (hasLiveSlotMedia(fallbackRec)) return true;
    return primaryRec?.visible !== false;
  }

  return hasLiveSlotMedia(primaryRec) || hasLiveSlotMedia(fallbackRec);
}

export function resolveBeforeAfterSingleCardCopy(
  card: BeforeAfterSingleCard,
  config: BeforeAfterCopyConfig
): {
  title: string;
  description: string;
} {
  if (!card.isDynamic || card.itemNumber <= 1) {
    return {
      title: config.beforeLabel.trim(),
      description: config.beforeNote.trim(),
    };
  }

  const extraIndex = card.itemNumber - 2;
  const override = config.extraPairs[extraIndex];
  return {
    title: override?.beforeLabel?.trim() || '',
    description: override?.beforeNote?.trim() || '',
  };
}

export function collectBeforeAfterPairs(
  slots: SectionSlotDefinition[],
  assignments: Record<string, SectionAssignmentRecord>
): BeforeAfterPair[] {
  const primaryPair: BeforeAfterPair = {
    pairKey: 'primary',
    pairNumber: 1,
    isDynamic: false,
    beforeSlotId: PRIMARY_BEFORE_SLOT_ID,
    afterSlotId: PRIMARY_AFTER_SLOT_ID,
    displayOrder: 0,
  };

  const dynamicMap = new Map<
    string,
    {
      pairKey: string;
      pairNumber: number;
      beforeSlotId: string;
      afterSlotId: string;
      displayOrder: number;
    }
  >();

  const registerSlot = (slotId: string, order: number) => {
    const parsed = parseBeforeAfterPairSlotId(slotId);
    if (!parsed) return;
    const existing = dynamicMap.get(parsed.pairKey) || {
      pairKey: parsed.pairKey,
      pairNumber: parsed.pairNumber,
      beforeSlotId: '',
      afterSlotId: '',
      displayOrder: order,
    };
    if (parsed.side === 'before') {
      existing.beforeSlotId = slotId;
    } else {
      existing.afterSlotId = slotId;
    }
    existing.displayOrder = Math.min(existing.displayOrder, order);
    dynamicMap.set(parsed.pairKey, existing);
  };

  slots.forEach((slot) => registerSlot(slot.slotId, slot.defaultOrder || 10));
  Object.values(assignments).forEach((rec) => {
    if (rec?.slotId) {
      registerSlot(rec.slotId, rec.displayOrder || 10);
    }
  });

  const dynamicPairs: BeforeAfterPair[] = Array.from(dynamicMap.values())
    .sort((a, b) => {
      if (a.displayOrder !== b.displayOrder) {
        return a.displayOrder - b.displayOrder;
      }
      return a.pairNumber - b.pairNumber;
    })
    .map((entry, idx) => ({
      pairKey: entry.pairKey,
      pairNumber: entry.pairNumber || idx + 2,
      isDynamic: true,
      beforeSlotId: entry.beforeSlotId,
      afterSlotId: entry.afterSlotId,
      displayOrder: entry.displayOrder,
    }));

  return [primaryPair, ...dynamicPairs];
}

export function isBeforeAfterPairVisiblePublic(
  pair: BeforeAfterPair,
  assignments: Record<string, SectionAssignmentRecord>
): boolean {
  const beforeRec = pair.beforeSlotId ? assignments[pair.beforeSlotId] : undefined;
  const afterRec = pair.afterSlotId ? assignments[pair.afterSlotId] : undefined;

  if (!pair.isDynamic) {
    return beforeRec?.visible !== false || afterRec?.visible !== false;
  }

  return hasLiveSlotMedia(beforeRec) || hasLiveSlotMedia(afterRec);
}

export function resolveBeforeAfterPairCopy(
  pair: BeforeAfterPair,
  config: BeforeAfterCopyConfig
): {
  beforeLabel: string;
  beforeTag: string;
  beforeNote: string;
  afterLabel: string;
  afterTag: string;
  afterNote: string;
} {
  if (!pair.isDynamic || pair.pairNumber <= 1) {
    return {
      beforeLabel: config.beforeLabel,
      beforeTag: config.beforeTag,
      beforeNote: config.beforeNote,
      afterLabel: config.afterLabel,
      afterTag: config.afterTag,
      afterNote: config.afterNote,
    };
  }

  const extraIndex = pair.pairNumber - 2;
  const override = config.extraPairs[extraIndex];
  return {
    beforeLabel: override?.beforeLabel?.trim() || config.beforeLabel,
    beforeTag: config.beforeTag,
    beforeNote: override?.beforeNote?.trim() || config.beforeNote,
    afterLabel: override?.afterLabel?.trim() || config.afterLabel,
    afterTag: config.afterTag,
    afterNote: override?.afterNote?.trim() || config.afterNote,
  };
}

/**
 * Collects all cards belonging to either the Before Proof or After Proof gallery
 * in display order, folding legacy single/pair slots seamlessly so no uploaded media is lost.
 */
export function collectProofGalleryCards(
  phase: ProofPhase,
  slots: SectionSlotDefinition[],
  assignments: Record<string, SectionAssignmentRecord>
): ProofGalleryCard[] {
  const primarySlotId =
    phase === 'before' ? BEFORE_PROOF_PRIMARY_SLOT_ID : AFTER_PROOF_PRIMARY_SLOT_ID;
  const primaryCard: ProofGalleryCard = {
    phase,
    itemKey: `${phase}-primary`,
    itemNumber: 1,
    isDynamic: false,
    slotId: primarySlotId,
    displayOrder: 0,
  };

  const dynamicMap = new Map<string, ProofGalleryCard>();

  const registerSlot = (slotId: string, order: number) => {
    const parsed = parseProofSlotId(slotId);
    if (!parsed || parsed.phase !== phase) return;
    const existing = dynamicMap.get(parsed.itemKey);
    if (existing) {
      existing.displayOrder = Math.min(existing.displayOrder, order);
      return;
    }
    dynamicMap.set(parsed.itemKey, {
      phase,
      itemKey: parsed.itemKey,
      itemNumber: parsed.itemNumber,
      isDynamic: true,
      slotId,
      displayOrder: order,
    });
  };

  slots.forEach((slot) => registerSlot(slot.slotId, slot.defaultOrder || 10));
  Object.values(assignments).forEach((rec) => {
    if (rec?.slotId) {
      registerSlot(rec.slotId, rec.displayOrder || 10);
    }
  });

  const dynamicCards = Array.from(dynamicMap.values()).sort((a, b) => {
    if (a.displayOrder !== b.displayOrder) {
      return a.displayOrder - b.displayOrder;
    }
    return a.itemNumber - b.itemNumber;
  });

  return [primaryCard, ...dynamicCards];
}

export function collectBeforeProofCards(
  slots: SectionSlotDefinition[],
  assignments: Record<string, SectionAssignmentRecord>
): ProofGalleryCard[] {
  return collectProofGalleryCards('before', slots, assignments);
}

export function collectAfterProofCards(
  slots: SectionSlotDefinition[],
  assignments: Record<string, SectionAssignmentRecord>
): ProofGalleryCard[] {
  return collectProofGalleryCards('after', slots, assignments);
}

export function isProofCardVisiblePublic(
  card: ProofGalleryCard,
  assignments: Record<string, SectionAssignmentRecord>
): boolean {
  const rec = card.slotId ? assignments[card.slotId] : undefined;
  if (!card.isDynamic) {
    if (hasLiveSlotMedia(rec)) return true;
    return rec?.visible !== false;
  }
  return hasLiveSlotMedia(rec);
}

export function resolveProofCardCopy(
  card: ProofGalleryCard,
  config: BeforeAfterCopyConfig
): {
  title: string;
  description: string;
  titleKey: string;
  descriptionKey: string;
} {
  const isBefore = card.phase === 'before';
  const sideKey = isBefore ? 'before' : 'after';

  if (!card.isDynamic || card.itemNumber <= 1) {
    return {
      title: (isBefore ? config.beforeLabel : config.afterLabel).trim(),
      description: (isBefore ? config.beforeNote : config.afterNote).trim(),
      titleKey: `introducing_ba_${sideKey}_label`,
      descriptionKey: `introducing_ba_${sideKey}_note`,
    };
  }

  const extraIndex = card.itemNumber - 2;
  const override = config.extraPairs[extraIndex];
  const hasRegisteredField = card.itemNumber <= MAX_BEFORE_AFTER_COPY_PAIRS;
  return {
    title: hasRegisteredField
      ? (isBefore ? override?.beforeLabel : override?.afterLabel)?.trim() || ''
      : '',
    description: hasRegisteredField
      ? (isBefore ? override?.beforeNote : override?.afterNote)?.trim() || ''
      : '',
    titleKey: `introducing_ba_pair_${card.itemNumber}_${sideKey}_label`,
    descriptionKey: `introducing_ba_pair_${card.itemNumber}_${sideKey}_note`,
  };
}

