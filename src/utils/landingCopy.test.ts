import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LANDING_COPY_FIELDS,
  LANDING_COPY_SECTIONS,
  resolveLandingCopy,
  sanitizeLandingCopyOverrides,
  validateLandingCopyPayload,
} from './landingCopy';

test('LANDING_COPY_FIELDS covers all 9 landing page sections with Firestore-safe unique keys', () => {
  const seenKeys = new Set<string>();
  const coveredSections = new Set<string>();
  const validIdRegex = /^[a-zA-Z0-9_\-]+$/;

  for (const field of LANDING_COPY_FIELDS) {
    assert.ok(
      validIdRegex.test(field.key),
      `Field key "${field.key}" must match Firestore ID regex`
    );
    assert.equal(
      seenKeys.has(field.key),
      false,
      `Duplicate field key detected: ${field.key}`
    );
    seenKeys.add(field.key);
    coveredSections.add(field.sectionId);
  }

  for (const section of LANDING_COPY_SECTIONS) {
    assert.ok(
      coveredSections.has(section.id),
      `Missing editable fields for section: ${section.id}`
    );
  }

  assert.ok(LANDING_COPY_FIELDS.length >= 100);
});

test('resolveLandingCopy merges overrides cleanly while keeping untouched defaults intact', () => {
  const resolved = resolveLandingCopy({
    header_brand_name: 'AI Trick Weekly',
    hero_headline: 'Create Studio-Quality AI Videos Faster.',
    problem_card_01_title: 'Running Out of Free AI Credits Too Soon.',
    problem_owner_headline: 'Meet the Creator Behind Weekly AI Tools',
    problem_owner_achievements: 'Trained 1,200+ creators.\nTested 150+ AI workflows.',
    solution_headline: 'Every Tested AI Tool in One Private Hub.',
    proof_headline: 'Watch What Members Build With AI.',
    proof_feedback_1_title: 'Sarah built her first product commercial in 20 minutes.',
    proof_feedback_1_badge: 'Verified Member',
    proof_experience_2_title: 'Tunde shared his studio character animation workflow.',
    pricing_headline: 'Lock In Lifetime Early Access Today.',
    faq_1_question: 'Do I pay once or monthly?',
    faq_7_question: 'Is support available inside the group?',
    faq_7_answer: 'Yes, weekly guides and Q&A updates are posted directly inside Telegram.',
    introducing_headline: 'Inside Weekly AI Tools Telegram Hub.',
    student_creations_title: 'Verified Student Showcase Projects',
    who_for_headline: 'Made for Builders & Creators.',
    final_cta_headline: 'Start Building With AI Right Now.',
    footer_copyright: 'AI Trick Weekly. All rights reserved.',
  });

  assert.equal(resolved.header.brandName, 'AI Trick Weekly');
  assert.equal(resolved.hero.headline, 'Create Studio-Quality AI Videos Faster.');
  assert.equal(
    resolved.hero.headlineHighlight,
    'Are You Using the Right Tools?'
  );
  assert.equal(
    resolved.problem.points[0].title,
    'Running Out of Free AI Credits Too Soon.'
  );
  assert.equal(
    resolved.problem.owner.headline,
    'Meet the Creator Behind Weekly AI Tools'
  );
  assert.deepEqual(resolved.problem.owner.achievements, [
    'Trained 1,200+ creators.',
    'Tested 150+ AI workflows.',
  ]);
  assert.equal(
    resolved.solution.headline,
    'Every Tested AI Tool in One Private Hub.'
  );
  assert.equal(resolved.proof.headline, 'Watch What Members Build With AI.');
  assert.equal(resolved.proof.studentFeedback.slots.length, 4);
  assert.equal(
    resolved.proof.studentFeedback.slots[0].label,
    'Sarah built her first product commercial in 20 minutes.'
  );
  assert.equal(
    resolved.proof.studentFeedback.slots[0].badgeLabel,
    'Verified Member'
  );
  assert.equal(resolved.proof.studentFeedback.slots[0].hasCustomLabel, true);
  assert.equal(
    resolved.proof.studentFeedback.slots[3].label,
    'Tunde shared his studio character animation workflow.'
  );
  assert.equal(resolved.introducing.headline, 'Inside Weekly AI Tools Telegram Hub.');
  assert.equal(resolved.studentCreations.title, 'Verified Student Showcase Projects');
  assert.equal(resolved.whoItsFor.headline, 'Made for Builders & Creators.');
  assert.equal(
    resolved.pricing.headline,
    'Lock In Lifetime Early Access Today.'
  );
  assert.equal(resolved.faq.items[0].question, 'Do I pay once or monthly?');
  assert.equal(resolved.faq.items.length, 7);
  assert.equal(
    resolved.faq.items[6].question,
    'Is support available inside the group?'
  );
  assert.equal(resolved.finalCta.headline, 'Start Building With AI Right Now.');
  assert.equal(
    resolved.footer.copyrightText,
    'AI Trick Weekly. All rights reserved.'
  );
});

test('sanitizeLandingCopyOverrides strips unknown keys and unchanged defaults', () => {
  const cleaned = sanitizeLandingCopyOverrides({
    hero_headline: 'People Are Creating Incredible Things With AI.', // same as default
    hero_headline_highlight: 'Start Creating Today.',
    malicious_unknown_key: 'hacked',
  });

  assert.deepEqual(cleaned, {
    hero_headline_highlight: 'Start Creating Today.',
  });
});

test('validateLandingCopyPayload enforces character limits and rejects non-string fields', () => {
  const bad = validateLandingCopyPayload({
    overrides: {
      hero_headline: 'a'.repeat(4500),
      faq_1_question: 12345,
    },
    updatedAt: 1700000000000,
  });

  assert.equal(bad.valid, false);
  assert.equal(bad.errors.length, 2);

  const good = validateLandingCopyPayload({
    overrides: {
      hero_headline: 'Updated Hero Headline',
    },
    updatedAt: 1700000000000,
  });
  assert.equal(good.valid, true);
  assert.equal(good.sanitized.overrides.hero_headline, 'Updated Hero Headline');
});

test('explicitly cleared paragraphs, headlines, badges, CTAs, and FAQs stay empty instead of reverting to default copy', () => {
  const clearedOverrides = sanitizeLandingCopyOverrides({
    hero_subheadline: '',
    problem_intro_1: '',
    problem_card_01_description: '',
    solution_closing_message: '',
    introducing_paragraph_1: '',
    proof_feedback_1_badge: '',
    pricing_card_highlight_1: '',
    who_for_cta_label: '',
    faq_1_question: '',
    faq_1_answer: '',
    final_cta_button: '',
  });

  assert.equal(clearedOverrides.hero_subheadline, '');
  assert.equal(clearedOverrides.problem_intro_1, '');
  assert.equal(clearedOverrides.who_for_cta_label, '');

  const validated = validateLandingCopyPayload({
    overrides: clearedOverrides,
    updatedAt: 1700000000000,
  });
  assert.equal(validated.valid, true);
  assert.equal(validated.sanitized.overrides.problem_intro_1, '');

  const resolved = resolveLandingCopy(validated.sanitized.overrides);
  assert.equal(resolved.hero.subheadline, '');
  assert.equal(resolved.problem.introParagraphs[0], '');
  assert.equal(resolved.problem.points[0].description, '');
  assert.equal(resolved.solution.closing.message, '');
  assert.equal(resolved.introducing.paragraphs[0], '');
  assert.equal(resolved.proof.studentFeedback.slots[0].badgeLabel, '');
  assert.equal(resolved.pricing.highlights[0], '');
  assert.equal(resolved.whoItsFor.ctaLabel, '');
  assert.equal(resolved.faq.items[0].question, '');
  assert.equal(resolved.faq.items[0].answer, '');
  assert.equal(resolved.finalCta.ctaLabel, '');
});
