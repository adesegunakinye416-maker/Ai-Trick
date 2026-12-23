import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LANDING_PAGE_MEDIA_SLOTS,
  SectionAssignmentRecord,
  buildDynamicSlotDefinition,
} from './mediaLibrary';
import {
  AFTER_PROOF_PRIMARY_SLOT_ID,
  BEFORE_PROOF_PRIMARY_SLOT_ID,
  LEGACY_COMPARISON_AFTER_SLOT_ID,
  PRIMARY_AFTER_SLOT_ID,
  PRIMARY_BEFORE_SLOT_ID,
  PRIMARY_COMPARISON_SLOT_ID,
  buildBeforeAfterPairSlotDefinitions,
  buildBeforeAfterSingleSlotDefinition,
  buildProofCardSlotDefinition,
  collectAfterProofCards,
  collectBeforeAfterCards,
  collectBeforeAfterPairs,
  collectBeforeProofCards,
  isBeforeAfterCardVisiblePublic,
  isBeforeAfterPairVisiblePublic,
  isProofCardVisiblePublic,
  parseBeforeAfterPairSlotId,
  parseBeforeAfterSlotId,
  parseProofSlotId,
  resolveBeforeAfterPairCopy,
  resolveBeforeAfterSingleCardCopy,
  resolveProofCardCopy,
  type BeforeAfterCopyConfig,
} from './beforeAfterPairs';

function makeAssignment(
  slotId: string,
  overrides: Partial<SectionAssignmentRecord> = {}
): SectionAssignmentRecord {
  return {
    slotId,
    sectionId: 'introducing-weekly-ai-tools',
    sectionName: 'Introducing Weekly AI Tools',
    slotLabel: slotId,
    expectedType: 'any',
    recommendedCategory: 'Student Creations',
    assignedAssetId: 'asset_1',
    publicId: 'weekly_ai_tools/sample',
    secureUrl: 'https://res.cloudinary.com/demo/image/upload/v1/sample.jpg',
    posterUrl: '',
    resourceType: 'image',
    assetTitle: 'Sample Visual',
    visible: true,
    displayOrder: 1,
    updatedByUid: 'admin_1',
    ...overrides,
  };
}

test('buildBeforeAfterSingleSlotDefinition creates sequential single combined comparison slots', () => {
  const card2 = buildBeforeAfterSingleSlotDefinition(LANDING_PAGE_MEDIA_SLOTS);
  assert.match(card2.slotId, /^introducing-archive-card-2-[a-z0-9]+$/);
  assert.equal(card2.isDynamic, true);
  assert.equal(card2.aspectRatio, 'auto');
  assert.equal(parseBeforeAfterSlotId(card2.slotId)?.itemNumber, 2);

  const card3 = buildBeforeAfterSingleSlotDefinition([
    ...LANDING_PAGE_MEDIA_SLOTS,
    card2,
  ]);
  assert.equal(parseBeforeAfterSlotId(card3.slotId)?.itemNumber, 3);
});

test('collectBeforeAfterCards returns single primary card plus added single cards and folds legacy pairs gracefully', () => {
  const card2 = buildBeforeAfterSingleSlotDefinition(LANDING_PAGE_MEDIA_SLOTS);
  const [legacyB3, legacyA3] = buildBeforeAfterPairSlotDefinitions([
    ...LANDING_PAGE_MEDIA_SLOTS,
    card2,
  ]);

  const cards = collectBeforeAfterCards(
    [...LANDING_PAGE_MEDIA_SLOTS, card2, legacyB3, legacyA3],
    {
      [legacyA3.slotId]: makeAssignment(legacyA3.slotId, {
        displayOrder: legacyA3.defaultOrder,
      }),
    }
  );

  assert.equal(cards.length, 3);
  assert.equal(cards[0].slotId, PRIMARY_COMPARISON_SLOT_ID);
  assert.equal(cards[0].fallbackSlotId, LEGACY_COMPARISON_AFTER_SLOT_ID);
  assert.equal(cards[1].slotId, card2.slotId);
  assert.equal(cards[2].slotId, legacyA3.slotId);
});

test('isBeforeAfterCardVisiblePublic hides empty dynamic cards while keeping primary card visible unless hidden', () => {
  const card2 = buildBeforeAfterSingleSlotDefinition(LANDING_PAGE_MEDIA_SLOTS);
  const cards = collectBeforeAfterCards([...LANDING_PAGE_MEDIA_SLOTS, card2], {});

  assert.equal(isBeforeAfterCardVisiblePublic(cards[0], {}), true);
  assert.equal(isBeforeAfterCardVisiblePublic(cards[1], {}), false);

  assert.equal(
    isBeforeAfterCardVisiblePublic(cards[1], {
      [card2.slotId]: makeAssignment(card2.slotId),
    }),
    true
  );

  assert.equal(
    isBeforeAfterCardVisiblePublic(cards[0], {
      [PRIMARY_COMPARISON_SLOT_ID]: makeAssignment(PRIMARY_COMPARISON_SLOT_ID, {
        visible: false,
      }),
    }),
    false
  );
});

test('resolveBeforeAfterSingleCardCopy returns optional custom title & description cleanly', () => {
  const cfg: BeforeAfterCopyConfig = {
    eyebrow: 'Before & After · Student AI Skill Comparison',
    headline: 'See the Difference Real AI Skills Make',
    description: 'Main comparison description.',
    beforeLabel: 'Combined Student Transformation',
    beforeTag: '',
    beforeNote: 'Before vs After in one image.',
    afterLabel: '',
    afterTag: '',
    afterNote: '',
    extraPairs: [
      {
        beforeLabel: 'AI Character Upgrade',
        beforeNote: 'Consistent studio quality output.',
        afterLabel: '',
        afterNote: '',
      },
    ],
  };

  const card2 = buildBeforeAfterSingleSlotDefinition(LANDING_PAGE_MEDIA_SLOTS);
  const cards = collectBeforeAfterCards([...LANDING_PAGE_MEDIA_SLOTS, card2], {});

  assert.deepEqual(resolveBeforeAfterSingleCardCopy(cards[0], cfg), {
    title: 'Combined Student Transformation',
    description: 'Before vs After in one image.',
  });
  assert.deepEqual(resolveBeforeAfterSingleCardCopy(cards[1], cfg), {
    title: 'AI Character Upgrade',
    description: 'Consistent studio quality output.',
  });
});

test('buildDynamicSlotDefinition creates unlimited owner-highlight slots below Over 3,000 students', () => {
  const h2 = buildDynamicSlotDefinition('owner-highlight', LANDING_PAGE_MEDIA_SLOTS);
  assert.match(h2.slotId, /^owner-highlight-extra-2-[a-z0-9]+$/);
  assert.equal(h2.sectionId, 'the-problem');
  assert.equal(h2.aspectRatio, '16:9');
  assert.equal(h2.isDynamic, true);

  const h3 = buildDynamicSlotDefinition('owner-highlight', [
    ...LANDING_PAGE_MEDIA_SLOTS,
    h2,
  ]);
  assert.match(h3.slotId, /^owner-highlight-extra-3-[a-z0-9]+$/);
  assert.ok(h3.defaultOrder > h2.defaultOrder);
});

test('legacy pair helpers remain compatible for saved records', () => {
  const [b2, a2] = buildBeforeAfterPairSlotDefinitions(LANDING_PAGE_MEDIA_SLOTS);
  const pairs = collectBeforeAfterPairs(
    [...LANDING_PAGE_MEDIA_SLOTS, b2, a2],
    {}
  );
  assert.equal(pairs.length, 2);
  assert.equal(pairs[0].beforeSlotId, PRIMARY_BEFORE_SLOT_ID);
  assert.equal(pairs[0].afterSlotId, PRIMARY_AFTER_SLOT_ID);
  assert.equal(parseBeforeAfterPairSlotId(b2.slotId)?.pairNumber, 2);
  assert.equal(isBeforeAfterPairVisiblePublic(pairs[1], {}), false);
  const resolved = resolveBeforeAfterPairCopy(pairs[1], {
    eyebrow: 'e',
    headline: 'h',
    description: 'd',
    beforeLabel: 'Before',
    beforeTag: '',
    beforeNote: 'Note B',
    afterLabel: 'After',
    afterTag: '',
    afterNote: 'Note A',
    extraPairs: [],
  });
  assert.equal(resolved.beforeLabel, 'Before');
});

test('buildProofCardSlotDefinition creates unlimited auto-sized Before Proof and After Proof slots', () => {
  const slots: typeof LANDING_PAGE_MEDIA_SLOTS = [...LANDING_PAGE_MEDIA_SLOTS];
  const assignments: Record<string, SectionAssignmentRecord> = {};

  for (let expected = 2; expected <= 5; expected += 1) {
    const beforeSlot = buildProofCardSlotDefinition('before', slots, assignments);
    assert.match(beforeSlot.slotId, new RegExp(`^introducing-before-proof-${expected}-[a-z0-9]+$`));
    assert.equal(beforeSlot.aspectRatio, 'auto');
    assert.equal(beforeSlot.isDynamic, true);
    assert.equal(parseProofSlotId(beforeSlot.slotId)?.phase, 'before');
    assert.equal(parseProofSlotId(beforeSlot.slotId)?.itemNumber, expected);
    slots.push(beforeSlot);
    assignments[beforeSlot.slotId] = makeAssignment(beforeSlot.slotId, {
      displayOrder: beforeSlot.defaultOrder,
    });

    const afterSlot = buildProofCardSlotDefinition('after', slots, assignments);
    assert.match(afterSlot.slotId, new RegExp(`^introducing-after-proof-${expected}-[a-z0-9]+$`));
    assert.equal(afterSlot.aspectRatio, 'auto');
    assert.equal(afterSlot.isDynamic, true);
    assert.equal(parseProofSlotId(afterSlot.slotId)?.phase, 'after');
    assert.equal(parseProofSlotId(afterSlot.slotId)?.itemNumber, expected);
    slots.push(afterSlot);
    assignments[afterSlot.slotId] = makeAssignment(afterSlot.slotId, {
      displayOrder: afterSlot.defaultOrder,
    });
  }

  const beforeCards = collectBeforeProofCards(slots, assignments);
  const afterCards = collectAfterProofCards(slots, assignments);
  assert.equal(beforeCards.length, 5);
  assert.equal(afterCards.length, 5);
  assert.equal(beforeCards[0].slotId, BEFORE_PROOF_PRIMARY_SLOT_ID);
  assert.equal(afterCards[0].slotId, AFTER_PROOF_PRIMARY_SLOT_ID);
});

test('collectBeforeProofCards and collectAfterProofCards fold legacy single and pair slots into the right gallery', () => {
  const legacySingle = buildBeforeAfterSingleSlotDefinition(LANDING_PAGE_MEDIA_SLOTS);
  const [legacyBefore, legacyAfter] = buildBeforeAfterPairSlotDefinitions([
    ...LANDING_PAGE_MEDIA_SLOTS,
    legacySingle,
  ]);
  const assignments: Record<string, SectionAssignmentRecord> = {
    [legacySingle.slotId]: makeAssignment(legacySingle.slotId, {
      displayOrder: 5,
    }),
    [legacyBefore.slotId]: makeAssignment(legacyBefore.slotId, {
      displayOrder: 6,
    }),
    [legacyAfter.slotId]: makeAssignment(legacyAfter.slotId, {
      displayOrder: 7,
    }),
  };

  const beforeCards = collectBeforeProofCards([], assignments);
  const afterCards = collectAfterProofCards([], assignments);

  assert.equal(beforeCards.length, 3);
  assert.equal(beforeCards[1].slotId, legacySingle.slotId);
  assert.equal(beforeCards[2].slotId, legacyBefore.slotId);

  assert.equal(afterCards.length, 2);
  assert.equal(afterCards[1].slotId, legacyAfter.slotId);
});

test('isProofCardVisiblePublic handles live media without assignedAssetId and hides empty dynamic cards', () => {
  const extraBefore = buildProofCardSlotDefinition('before', LANDING_PAGE_MEDIA_SLOTS);
  const cards = collectBeforeProofCards([extraBefore], {});
  assert.equal(isProofCardVisiblePublic(cards[0], {}), true);
  assert.equal(isProofCardVisiblePublic(cards[1], {}), false);

  assert.equal(
    isProofCardVisiblePublic(cards[1], {
      [extraBefore.slotId]: makeAssignment(extraBefore.slotId, {
        assignedAssetId: '',
        secureUrl: 'https://res.cloudinary.com/demo/image/upload/v1/live.jpg',
        resourceType: 'image',
        visible: true,
      }),
    }),
    true
  );

  assert.equal(
    isProofCardVisiblePublic(cards[0], {
      [BEFORE_PROOF_PRIMARY_SLOT_ID]: makeAssignment(BEFORE_PROOF_PRIMARY_SLOT_ID, {
        secureUrl: '',
        resourceType: 'none',
        visible: false,
      }),
    }),
    false
  );
});

test('resolveProofCardCopy returns safe keys and empty strings beyond card 8', () => {
  const cfg: BeforeAfterCopyConfig = {
    eyebrow: 'BEFORE PROOF',
    headline: 'Before',
    description: 'Before desc',
    afterEyebrow: 'AFTER PROOF',
    afterHeadline: 'After',
    afterDescription: 'After desc',
    beforeLabel: 'Before 1',
    beforeTag: '',
    beforeNote: 'Before note 1',
    afterLabel: 'After 1',
    afterTag: '',
    afterNote: 'After note 1',
    extraPairs: [
      {
        beforeLabel: 'Before 2',
        beforeNote: 'Before note 2',
        afterLabel: 'After 2',
        afterNote: 'After note 2',
      },
    ],
  };

  assert.deepEqual(
    resolveProofCardCopy(
      {
        phase: 'before',
        itemKey: 'before-primary',
        itemNumber: 1,
        isDynamic: false,
        slotId: BEFORE_PROOF_PRIMARY_SLOT_ID,
        displayOrder: 0,
      },
      cfg
    ),
    {
      title: 'Before 1',
      description: 'Before note 1',
      titleKey: 'introducing_ba_before_label',
      descriptionKey: 'introducing_ba_before_note',
    }
  );

  assert.deepEqual(
    resolveProofCardCopy(
      {
        phase: 'after',
        itemKey: 'after-2-abcd',
        itemNumber: 2,
        isDynamic: true,
        slotId: 'introducing-after-proof-2-abcd',
        displayOrder: 2,
      },
      cfg
    ),
    {
      title: 'After 2',
      description: 'After note 2',
      titleKey: 'introducing_ba_pair_2_after_label',
      descriptionKey: 'introducing_ba_pair_2_after_note',
    }
  );

  assert.deepEqual(
    resolveProofCardCopy(
      {
        phase: 'after',
        itemKey: 'after-9-wxyz',
        itemNumber: 9,
        isDynamic: true,
        slotId: 'introducing-after-proof-9-wxyz',
        displayOrder: 9,
      },
      cfg
    ),
    {
      title: '',
      description: '',
      titleKey: 'introducing_ba_pair_9_after_label',
      descriptionKey: 'introducing_ba_pair_9_after_note',
    }
  );
});

