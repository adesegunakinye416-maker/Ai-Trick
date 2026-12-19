import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PUBLIC_SECTION_ORDER,
  MEMBERSHIP_PRICE_NAIRA,
  HERO_COPY,
  PROBLEM_POINTS,
  INTRODUCING_WEEKLY_AI_TOOLS_COPY,
  SOLUTION_CARDS,
  PROOF_SECTION_COPY,
  PROOF_CREATION_CATEGORIES,
  STUDENT_CREATION_CATEGORIES,
  STUDENT_TESTIMONIAL_CATEGORIES,
  TELEGRAM_PROOF_CATEGORIES,
  WHO_ITS_FOR_COPY,
  PROOF_AREAS,
  PROOF_CLOSING_COPY,
  PRICING_SECTION_COPY,
  PRICING_CARD_COPY,
  PRICING_BENEFITS_COPY,
  PRICING_TELEGRAM_REASSURANCE_COPY,
  PRICING_JOIN_STEPS_COPY,
  PRICING_FINAL_CONVERSION_COPY,
  PRICING_FEATURES,
  FAQ_ITEMS,
  FINAL_CTA_COPY,
  formatNairaPrice,
  buildWhatsAppEnquiryUrl,
  toggleFaqItem,
  updateFaqEntryCopy,
  splitHighlightedTitle,
} from './landingContent';

test('PUBLIC_SECTION_ORDER contains all 13 conversion-focused sections in exact sequence', () => {
  assert.equal(PUBLIC_SECTION_ORDER.length, 13);
  assert.deepEqual(PUBLIC_SECTION_ORDER, [
    'hero',
    'ai-visual-showcase',
    'the-problem',
    'introducing-weekly-ai-tools',
    'the-solution',
    'student-creations',
    'student-testimonials',
    'telegram-community-proof',
    'who-its-for',
    'what-members-receive',
    'pricing-and-offer',
    'faq',
    'final-cta',
  ]);
});

test('PROBLEM_POINTS and SOLUTION_CARDS cover every required copy pillar', () => {
  assert.equal(PROBLEM_POINTS.length, 6);
  assert.deepEqual(
    PROBLEM_POINTS.map((p) => p.title),
    [
      'You Discover an Amazing AI Tool, Only to Run Out of Credits.',
      "You're Tired of Tools That Give You Almost Nothing for Free.",
      "You've Created Multiple Video Clips, But How Do You Join Them Together?",
      'Your AI Characters Never Look the Same Twice.',
      'You Know What You Want, But Your Prompts Keep Missing the Mark.',
      'There Are So Many AI Tools, But Which Ones Are Worth Your Time?',
    ]
  );
  assert.deepEqual(
    PROBLEM_POINTS.map((p) => p.description),
    [
      "Just when you're getting comfortable creating, your free credits run out. Now you're waiting for another refill, looking for alternatives or considering another subscription.",
      'You want AI tools with generous access, useful free credits or fewer restrictions. But finding reliable options without testing countless platforms can be exhausting.',
      'You can generate individual scenes, but turning them into one smooth video with the right sequence, transitions, voiceovers and background music is a different challenge.',
      'One scene looks perfect. The next scene gives your character a different face, outfit or appearance. Maintaining consistency across multiple scenes becomes a struggle.',
      'You imagine something incredible, describe it to an AI tool, and get something completely different. You keep rewriting prompts without understanding what needs to change.',
      "New tools appear constantly. Some are useful, some have frustrating limitations, and others are difficult to understand. You don't want to waste hours experimenting just to find something that works.",
    ]
  );
  assert.deepEqual(
    PROBLEM_POINTS.map((p) => p.entranceDirection),
    ['left', 'right', 'left', 'right', 'left', 'right']
  );
  assert.deepEqual(
    PROBLEM_POINTS.map((p) => p.slotId),
    [
      'problem-roadblock-1',
      'problem-roadblock-2',
      'problem-roadblock-3',
      'problem-roadblock-4',
      'problem-roadblock-5',
      'problem-roadblock-6',
    ]
  );

  for (const point of PROBLEM_POINTS) {
    assert.ok(
      point.highlightText.length > 0,
      `Expected non-empty highlightText for ${point.id}`
    );
    const split = splitHighlightedTitle(point.title, point.highlightText);
    assert.equal(split.highlight, point.highlightText);
    assert.equal(`${split.before}${split.highlight}${split.after}`, point.title);
  }

  assert.equal(SOLUTION_CARDS.length, 4);
  assert.deepEqual(
    SOLUTION_CARDS.map((c) => c.title),
    [
      'AI Video Creation',
      'AI Image Creation',
      'Animation & Talking Characters',
      'AI Advertisements & Creative Content',
    ]
  );
  assert.deepEqual(
    SOLUTION_CARDS.map((c) => c.shortHeading),
    [
      'Turn ideas into captivating visual stories.',
      'Bring your imagination into focus.',
      'Give your visuals a life of their own.',
      'Turn creativity into content people notice.',
    ]
  );
  assert.deepEqual(
    SOLUTION_CARDS.map((c) => c.imageKey),
    ['video', 'image', 'animation', 'advertisement']
  );
});

test('PROOF_AREAS, PRICING_FEATURES, and WhatsApp CTA enquiry URL match exact specifications', () => {
  assert.equal(
    PROOF_SECTION_COPY.kicker,
    'REAL EXPERIENCES. REAL POSSIBILITIES.'
  );
  assert.equal(
    PROOF_SECTION_COPY.headline,
    'What If Your Next Incredible Creation Is Just One Discovery Away?'
  );
  assert.equal(PROOF_AREAS.aiCreations.areaTag, '01 · What AI Can Create');
  assert.equal(PROOF_AREAS.studentFeedback.areaTag, '02 · Member Experiences');
  assert.equal(
    PROOF_AREAS.studentFeedback.title,
    "It's One Thing to Hear About It. It's Another to See People's Experiences."
  );
  assert.equal(
    PROOF_AREAS.aiCreations.title,
    "These Aren't Just Ideas. Look at What AI Can Help You Create."
  );
  assert.equal(PROOF_AREAS.aiCreations.slots.length, 6);
  assert.deepEqual(
    PROOF_AREAS.aiCreations.slots.map((s) => s.slotId),
    [
      'proof-creation-1',
      'proof-creation-5',
      'proof-creation-6',
      'proof-creation-4',
      'proof-creation-3',
      'proof-creation-2',
    ]
  );
  assert.deepEqual(
    PROOF_CREATION_CATEGORIES.map((c) => c.label),
    [
      'All Creations',
      'Cinema & Action',
      'Horror & Suspense',
      'AI Advertisements',
      'Animated Characters',
      'AI Images & Visuals',
    ]
  );
  assert.equal(
    PROOF_AREAS.telegramScreenshots.title,
    'And Where Do All These Discoveries Come Together?'
  );
  assert.equal(PROOF_AREAS.telegramScreenshots.slots.length, 3);
  assert.equal(
    PROOF_CLOSING_COPY.headline,
    'You Could Be Exploring Your Next AI Discovery.'
  );
  assert.equal(PROOF_CLOSING_COPY.ctaLabel, 'GET ACCESS NOW');

  assert.deepEqual(PRICING_FEATURES, [
    'Weekly AI Tools Membership',
    '₦2,000 one-time payment',
    'No weekly or monthly renewal',
    'Ongoing access to the private Telegram channel while the membership remains operational',
    'New AI resources and discoveries shared weekly',
  ]);

  assert.equal(formatNairaPrice(MEMBERSHIP_PRICE_NAIRA), '₦2,000');

  const defaultWaUrl = buildWhatsAppEnquiryUrl();
  assert.equal(
    defaultWaUrl,
    'https://wa.me/2348057025578?text=Hello%21%20I%27m%20interested%20in%20getting%20access%20to%20Weekly%20AI%20Tools%20at%20the%20introductory%20price%20of%20%E2%82%A62%2C000.%20Please%20send%20me%20the%20payment%20and%20access%20details.'
  );
  const waUrl = buildWhatsAppEnquiryUrl('2348012345678');
  assert.ok(waUrl.startsWith('https://wa.me/2348012345678?text='));
  assert.ok(decodeURIComponent(waUrl).includes('₦2,000'));

  // Pricing & Membership Offer structured copy verification
  assert.equal(PRICING_SECTION_COPY.kicker, 'LIMITED-TIME MEMBERSHIP OFFER');
  assert.equal(
    PRICING_SECTION_COPY.headline,
    'Get In Before The Door Gets More Expensive.'
  );
  assert.equal(PRICING_CARD_COPY.title, 'WEEKLY AI TOOLS MEMBERSHIP');
  assert.equal(
    PRICING_CARD_COPY.futurePriceLabel,
    'Price after early access expires'
  );
  assert.equal(PRICING_CARD_COPY.highlights.length, 4);
  assert.equal(
    PRICING_BENEFITS_COPY.heading,
    'Everything You Need to Explore More of AI.'
  );
  assert.deepEqual(
    PRICING_BENEFITS_COPY.items.map((item) => item.title),
    [
      'AI Video Creation',
      'AI Image Creation',
      'Animation & Talking Characters',
      'AI Advertisements',
      'Prompting Techniques',
      'Weekly Discoveries',
    ]
  );
  assert.equal(
    PRICING_TELEGRAM_REASSURANCE_COPY.heading,
    'Your Membership Access Is Simple.'
  );
  assert.equal(PRICING_TELEGRAM_REASSURANCE_COPY.highlights.length, 4);
  assert.deepEqual(
    PRICING_JOIN_STEPS_COPY.steps.map((s) => s.stepLabel),
    ['STEP 01', 'STEP 02', 'STEP 03']
  );
  assert.equal(
    PRICING_FINAL_CONVERSION_COPY.headline,
    'Your Next AI Discovery Could Be Waiting Inside.'
  );
  assert.equal(PRICING_FINAL_CONVERSION_COPY.ctaLabel, 'GET ACCESS NOW');
});

test('FAQ_ITEMS contains all 6 exact questions in sequence and supports accordion state updates', () => {
  assert.equal(FAQ_ITEMS.length, 6);
  assert.deepEqual(
    FAQ_ITEMS.map((f) => f.question),
    [
      'Is this membership payment recurring?',
      'How do I receive access?',
      'Can beginners join?',
      'Can I access the resources with my phone?',
      'Are all the AI tools free?',
      'What happens after I join?',
    ]
  );

  const updatedFaqs = updateFaqEntryCopy(FAQ_ITEMS, 'faq-01', {
    question: 'Updated FAQ Question?',
  });
  assert.equal(updatedFaqs[0].question, 'Updated FAQ Question?');
  assert.equal(toggleFaqItem('faq-01', 'faq-01'), null);
});

test('All copy across Hero, Problem, Solution, Proof, Pricing, FAQ, and Final CTA contains zero emojis', () => {
  const emojiRegex = /[\p{Emoji_Presentation}\p{Extended_Pictographic}]/u;
  assert.equal(emojiRegex.test(HERO_COPY.headline), false);
  assert.equal(emojiRegex.test(HERO_COPY.subheadline), false);
  assert.equal(emojiRegex.test(PROOF_SECTION_COPY.headline), false);
  assert.equal(emojiRegex.test(PROOF_SECTION_COPY.subheadline), false);
  assert.equal(emojiRegex.test(PROOF_AREAS.studentFeedback.title), false);
  assert.equal(emojiRegex.test(PROOF_AREAS.aiCreations.title), false);
  assert.equal(emojiRegex.test(PROOF_AREAS.telegramScreenshots.title), false);
  assert.equal(emojiRegex.test(PROOF_CLOSING_COPY.headline), false);
  assert.equal(emojiRegex.test(PRICING_SECTION_COPY.headline), false);
  assert.equal(emojiRegex.test(PRICING_SECTION_COPY.subheadline), false);
  assert.equal(emojiRegex.test(PRICING_TELEGRAM_REASSURANCE_COPY.heading), false);
  assert.equal(emojiRegex.test(PRICING_FINAL_CONVERSION_COPY.headline), false);
  assert.equal(emojiRegex.test(FINAL_CTA_COPY.headline), false);

  for (const b of PRICING_BENEFITS_COPY.items) {
    assert.equal(emojiRegex.test(b.title), false);
    assert.equal(emojiRegex.test(b.description), false);
  }
  for (const step of PRICING_JOIN_STEPS_COPY.steps) {
    assert.equal(emojiRegex.test(step.title), false);
    assert.equal(emojiRegex.test(step.description), false);
  }
  for (const p of PROBLEM_POINTS) {
    assert.equal(emojiRegex.test(p.title), false);
    assert.equal(emojiRegex.test(p.description), false);
  }
  for (const s of SOLUTION_CARDS) {
    assert.equal(emojiRegex.test(s.title), false);
    assert.equal(emojiRegex.test(s.shortHeading), false);
    assert.equal(emojiRegex.test(s.description), false);
  }
  for (const creation of PROOF_AREAS.aiCreations.slots) {
    assert.equal(emojiRegex.test(creation.categoryLabel), false);
    assert.equal(emojiRegex.test(creation.label), false);
    assert.equal(emojiRegex.test(creation.summary), false);
    assert.equal(emojiRegex.test(creation.useCases), false);
  }
  assert.equal(emojiRegex.test(INTRODUCING_WEEKLY_AI_TOOLS_COPY.headline), false);
  for (const pillar of INTRODUCING_WEEKLY_AI_TOOLS_COPY.pillars) {
    assert.equal(emojiRegex.test(pillar.title), false);
    assert.equal(emojiRegex.test(pillar.description), false);
  }
  assert.equal(emojiRegex.test(PROOF_AREAS.studentCreations.title), false);
  assert.equal(emojiRegex.test(PROOF_AREAS.studentCreations.description), false);
  assert.equal(STUDENT_CREATION_CATEGORIES.length, 4);
  assert.equal(STUDENT_TESTIMONIAL_CATEGORIES.length, 4);
  assert.equal(TELEGRAM_PROOF_CATEGORIES.length, 4);
  assert.equal(emojiRegex.test(WHO_ITS_FOR_COPY.headline), false);
  for (const profile of WHO_ITS_FOR_COPY.profiles) {
    assert.equal(emojiRegex.test(profile.title), false);
    assert.equal(emojiRegex.test(profile.description), false);
  }
  for (const faq of FAQ_ITEMS) {
    assert.equal(emojiRegex.test(faq.question), false);
    assert.equal(emojiRegex.test(faq.answer), false);
  }
});
