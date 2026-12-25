import {
  FAQ_ITEMS,
  FAQ_SECTION_COPY,
  FINAL_CTA_COPY,
  HERO_COPY,
  INTRODUCING_WEEKLY_AI_TOOLS_COPY,
  PRICING_BENEFITS_COPY,
  PRICING_CARD_COPY,
  PRICING_FINAL_CONVERSION_COPY,
  PRICING_JOIN_STEPS_COPY,
  PRICING_SECTION_COPY,
  PRICING_TELEGRAM_REASSURANCE_COPY,
  PROBLEM_POINTS,
  PROBLEM_SECTION_COPY,
  PROOF_AREAS,
  PROOF_CLOSING_COPY,
  PROOF_SECTION_COPY,
  SOLUTION_CARDS,
  SOLUTION_CLOSING_COPY,
  SOLUTION_SECTION_COPY,
  WEEKLY_DISCOVERY_COPY,
  WHO_ITS_FOR_COPY,
  type FaqEntry,
  type PricingBenefitItem,
  type PricingJoinStep,
  type ProblemPoint,
  type SolutionResourceCard,
} from '../data/landingContent.ts';
import {
  MAX_BEFORE_AFTER_COPY_PAIRS,
  type BeforeAfterCopyConfig,
} from './beforeAfterPairs.ts';
import {
  BEFORE_YOU_JOIN_COPY,
  type BeforeYouJoinForItem,
  type BeforeYouJoinNotForItem,
} from '../data/editorialOfferSections.ts';

export const LANDING_COPY_STORAGE_KEY = 'weekly_ai_tools_landing_copy_v1';
export const LANDING_COPY_UPDATED_EVENT = 'weekly-ai-tools-landing-copy-updated';
export const MAX_LANDING_COPY_VALUE_LENGTH = 4000;
export const MAX_LANDING_COPY_KEYS = 300;

export type LandingCopySectionId =
  | 'header'
  | 'hero'
  | 'problem'
  | 'solution'
  | 'proof'
  | 'pricing'
  | 'faq'
  | 'final-cta'
  | 'footer';

export interface LandingCopyFieldDefinition {
  key: string;
  sectionId: LandingCopySectionId;
  groupLabel: string;
  label: string;
  multiline?: boolean;
  helperText?: string;
  defaultValue: string;
}

export interface LandingCopySectionMeta {
  id: LandingCopySectionId;
  label: string;
  description: string;
}

export const LANDING_COPY_SECTIONS: readonly LandingCopySectionMeta[] = [
  {
    id: 'header',
    label: 'Header & Navigation',
    description: 'Brand wordmark, top navigation links, and header button text.',
  },
  {
    id: 'hero',
    label: 'Hero Section',
    description: 'Main headline, lime highlight line, supporting copy, and optional offer/CTA overrides.',
  },
  {
    id: 'problem',
    label: 'Section 1: The Problem',
    description: 'Frustration kicker, headline, intro paragraphs, all 6 roadblock cards, and closing statement.',
  },
  {
    id: 'solution',
    label: 'Section 2: The Solution',
    description: 'Solution intro, all 4 AI resource cards, Weekly Discovery box, and closing CTA copy.',
  },
  {
    id: 'proof',
    label: 'Section 3: Proof & Results',
    description: 'Proof intro, What AI Can Create showcase copy, Member Experiences, Inside the Channel, and closing dark banner.',
  },
  {
    id: 'pricing',
    label: 'Section 4: Pricing & Offer',
    description: 'Pricing intro, featured offer card highlights, 6 membership benefits, Telegram reassurance, 3 join steps, and conversion band.',
  },
  {
    id: 'faq',
    label: 'Section 5: FAQ',
    description: 'FAQ section headings and every Question & Answer (plus optional extra questions).',
  },
  {
    id: 'final-cta',
    label: 'Section 6: Final CTA',
    description: 'Final conversion section kicker, headline, paragraph, button label, and note.',
  },
  {
    id: 'footer',
    label: 'Footer',
    description: 'Footer brand name, description, navigation labels, copyright line, and bottom tagline.',
  },
] as const;

export type LandingCopyOverrides = Record<string, string>;

export interface LandingCopyPayload {
  overrides: LandingCopyOverrides;
  updatedAt: number;
}

export const DEFAULT_LANDING_COPY_PAYLOAD: LandingCopyPayload = {
  overrides: {},
  updatedAt: 0,
};

const EXTRA_FAQ_SLOTS = ['faq-07', 'faq-08', 'faq-09', 'faq-10'] as const;

/**
 * Exhaustive registry of every editable write-up across the entire landing page.
 * Every key strictly matches ^[a-zA-Z0-9_\-]+$ so it maps 1:1 to Firestore document IDs.
 */
export const LANDING_COPY_FIELDS: LandingCopyFieldDefinition[] = [
  // =========================================================================
  // HEADER & NAVIGATION
  // =========================================================================
  {
    key: 'header_brand_name',
    sectionId: 'header',
    groupLabel: 'Top Bar',
    label: 'Brand Wordmark',
    defaultValue: 'Weekly AI Tools',
  },
  {
    key: 'header_nav_problem',
    sectionId: 'header',
    groupLabel: 'Navigation Links',
    label: 'Nav Link 1 (Showcase)',
    defaultValue: 'Showcase',
  },
  {
    key: 'header_nav_solution',
    sectionId: 'header',
    groupLabel: 'Navigation Links',
    label: 'Nav Link 2 (Inside)',
    defaultValue: 'Inside',
  },
  {
    key: 'header_nav_proof',
    sectionId: 'header',
    groupLabel: 'Navigation Links',
    label: 'Nav Link 3 (Proof)',
    defaultValue: 'Proof',
  },
  {
    key: 'header_nav_offer',
    sectionId: 'header',
    groupLabel: 'Navigation Links',
    label: 'Nav Link 4 (Offer)',
    defaultValue: 'Offer',
  },
  {
    key: 'header_nav_faq',
    sectionId: 'header',
    groupLabel: 'Navigation Links',
    label: 'Nav Link 5 (FAQ)',
    defaultValue: 'FAQ',
  },
  {
    key: 'header_cta_template',
    sectionId: 'header',
    groupLabel: 'Top Bar CTA',
    label: 'Header Button Label',
    helperText: 'Primary top-bar action button text.',
    defaultValue: 'GET ACCESS NOW',
  },

  // =========================================================================
  // HERO SECTION
  // =========================================================================
  {
    key: 'hero_headline',
    sectionId: 'hero',
    groupLabel: 'Hero Headlines',
    label: 'Main Headline (Line 1)',
    defaultValue: HERO_COPY.headline,
  },
  {
    key: 'hero_headline_highlight',
    sectionId: 'hero',
    groupLabel: 'Hero Headlines',
    label: 'Highlighted Headline (Line 2 - Lime)',
    defaultValue: HERO_COPY.headlineHighlight,
  },
  {
    key: 'hero_subheadline',
    sectionId: 'hero',
    groupLabel: 'Hero Supporting Text',
    label: 'Supporting Paragraph',
    multiline: true,
    defaultValue: HERO_COPY.subheadline,
  },
  {
    key: 'hero_offer_badge_override',
    sectionId: 'hero',
    groupLabel: 'Hero Offer Box (Optional Overrides)',
    label: 'Offer Card Badge Text Override',
    helperText:
      'Leave blank to use automatic live offer state badges (Early Access, Last Chance, Regular Rate).',
    defaultValue: '',
  },
  {
    key: 'hero_payment_terms_override',
    sectionId: 'hero',
    groupLabel: 'Hero Offer Box (Optional Overrides)',
    label: 'Payment Terms Line Override',
    helperText:
      'Leave blank to use the automatic offer payment terms copy.',
    defaultValue: '',
  },
  {
    key: 'hero_cta_override',
    sectionId: 'hero',
    groupLabel: 'Hero Offer Box (Optional Overrides)',
    label: 'Hero Main CTA Button Override',
    helperText:
      'Leave blank to use the automatic Offer Management button label.',
    defaultValue: '',
  },

  // =========================================================================
  // SECTION 1: THE PROBLEM
  // =========================================================================
  {
    key: 'problem_kicker',
    sectionId: 'problem',
    groupLabel: 'Problem Introduction',
    label: 'Section Kicker',
    defaultValue: PROBLEM_SECTION_COPY.kicker,
  },
  {
    key: 'problem_headline',
    sectionId: 'problem',
    groupLabel: 'Problem Introduction',
    label: 'Section Headline',
    defaultValue: PROBLEM_SECTION_COPY.headline,
  },
  ...PROBLEM_SECTION_COPY.introParagraphs.map((para, idx) => ({
    key: `problem_intro_${idx + 1}`,
    sectionId: 'problem' as const,
    groupLabel: 'Problem Introduction',
    label: `Intro Paragraph ${idx + 1}`,
    multiline: true,
    defaultValue: para,
  })),
  ...PROBLEM_POINTS.flatMap((pt) => [
    {
      key: `problem_card_${pt.number}_title`,
      sectionId: 'problem' as const,
      groupLabel: `Roadblock Card ${pt.number}`,
      label: `Card ${pt.number} Title`,
      defaultValue: pt.title,
    },
    {
      key: `problem_card_${pt.number}_highlight`,
      sectionId: 'problem' as const,
      groupLabel: `Roadblock Card ${pt.number}`,
      label: `Card ${pt.number} Highlighted Phrase`,
      helperText:
        'Exact phrase inside the title above to highlight in accent color.',
      defaultValue: pt.highlightText,
    },
    {
      key: `problem_card_${pt.number}_description`,
      sectionId: 'problem' as const,
      groupLabel: `Roadblock Card ${pt.number}`,
      label: `Card ${pt.number} Description`,
      multiline: true,
      defaultValue: pt.description,
    },
  ]),
  {
    key: 'problem_owner_eyebrow',
    sectionId: 'problem',
    groupLabel: 'Owner & Brand Introduction',
    label: 'Brand Section Eyebrow',
    defaultValue: 'MEET THE BRAND BEHIND WEEKLY AI TOOLS',
  },
  {
    key: 'problem_owner_headline',
    sectionId: 'problem',
    groupLabel: 'Owner & Brand Introduction',
    label: 'Brand Introduction Headline',
    defaultValue: 'Built From Hands-On Testing So You Never Waste Time Guessing',
  },
  {
    key: 'problem_owner_name_role',
    sectionId: 'problem',
    groupLabel: 'Owner & Brand Introduction',
    label: 'Owner Name & Brand Role',
    defaultValue: 'Founder & Lead Curator · Weekly AI Tools',
  },
  {
    key: 'problem_owner_story',
    sectionId: 'problem',
    groupLabel: 'Owner & Brand Introduction',
    label: 'About the Owner & Brand Mission',
    multiline: true,
    defaultValue:
      'We built Weekly AI Tools after seeing creators, entrepreneurs, and everyday learners burn hours and subscription money testing AI platforms that look impressive in ads but fail when it comes to real projects.',
  },
  {
    key: 'problem_owner_achievements',
    sectionId: 'problem',
    groupLabel: 'Owner & Brand Introduction',
    label: 'What the Brand Has Done (Highlights — one point per line)',
    helperText: 'Each new line renders as a clean highlight item beside your brand image.',
    multiline: true,
    defaultValue:
      'Reviewed and battle-tested hundreds of AI video, image, character animation, and voice workflows before ever recommending a single tool.\nCreated step-by-step creative workflows enabling everyday beginners to produce studio-grade visuals, talking characters, and short-form ad creatives.\nBuilt an active private Telegram library delivering weekly tool breakdowns, working prompts, and guided updates in one organized home.',
  },
  {
    key: 'problem_closing_statement',
    sectionId: 'problem',
    groupLabel: 'Problem Closing Banner',
    label: 'Closing Statement',
    multiline: true,
    defaultValue: PROBLEM_SECTION_COPY.closingStatement,
  },
  {
    key: 'problem_closing_subtext',
    sectionId: 'problem',
    groupLabel: 'Problem Closing Banner',
    label: 'Closing Subtext (Lime)',
    defaultValue: PROBLEM_SECTION_COPY.closingSubtext,
  },
  {
    key: 'problem_closing_button',
    sectionId: 'problem',
    groupLabel: 'Problem Closing Banner',
    label: 'Closing Button Label',
    defaultValue: 'Explore the Solution',
  },

  // =========================================================================
  // SECTION 2: THE SOLUTION
  // =========================================================================
  {
    key: 'solution_kicker',
    sectionId: 'solution',
    groupLabel: 'Solution Introduction',
    label: 'Section Kicker',
    defaultValue: SOLUTION_SECTION_COPY.kicker,
  },
  {
    key: 'solution_headline',
    sectionId: 'solution',
    groupLabel: 'Solution Introduction',
    label: 'Section Headline',
    defaultValue: SOLUTION_SECTION_COPY.headline,
  },
  ...SOLUTION_SECTION_COPY.paragraphs.map((para, idx) => ({
    key: `solution_intro_${idx + 1}`,
    sectionId: 'solution' as const,
    groupLabel: 'Solution Introduction',
    label: `Intro Paragraph ${idx + 1}`,
    multiline: true,
    defaultValue: para,
  })),
  ...SOLUTION_CARDS.flatMap((card) => [
    {
      key: `solution_card_${card.number}_category`,
      sectionId: 'solution' as const,
      groupLabel: `Resource Card ${card.number}`,
      label: `Card ${card.number} Category Label`,
      defaultValue: card.categoryLabel,
    },
    {
      key: `solution_card_${card.number}_title`,
      sectionId: 'solution' as const,
      groupLabel: `Resource Card ${card.number}`,
      label: `Card ${card.number} Title`,
      defaultValue: card.title,
    },
    {
      key: `solution_card_${card.number}_short_heading`,
      sectionId: 'solution' as const,
      groupLabel: `Resource Card ${card.number}`,
      label: `Card ${card.number} Sub-Heading`,
      defaultValue: card.shortHeading,
    },
    {
      key: `solution_card_${card.number}_description`,
      sectionId: 'solution' as const,
      groupLabel: `Resource Card ${card.number}`,
      label: `Card ${card.number} Description`,
      multiline: true,
      defaultValue: card.description,
    },
  ]),
  {
    key: 'solution_weekly_label',
    sectionId: 'solution',
    groupLabel: 'Weekly Discovery Box',
    label: 'Eyebrow Label',
    defaultValue: WEEKLY_DISCOVERY_COPY.label,
  },
  {
    key: 'solution_weekly_headline',
    sectionId: 'solution',
    groupLabel: 'Weekly Discovery Box',
    label: 'Headline',
    defaultValue: WEEKLY_DISCOVERY_COPY.headline,
  },
  {
    key: 'solution_weekly_description',
    sectionId: 'solution',
    groupLabel: 'Weekly Discovery Box',
    label: 'Description',
    multiline: true,
    defaultValue: WEEKLY_DISCOVERY_COPY.description,
  },
  {
    key: 'solution_closing_message',
    sectionId: 'solution',
    groupLabel: 'Solution Closing CTA',
    label: 'Closing Message',
    defaultValue: SOLUTION_CLOSING_COPY.message,
  },
  {
    key: 'solution_closing_cta',
    sectionId: 'solution',
    groupLabel: 'Solution Closing CTA',
    label: 'CTA Button Label',
    defaultValue: SOLUTION_CLOSING_COPY.ctaLabel,
  },
  {
    key: 'solution_closing_subtext',
    sectionId: 'solution',
    groupLabel: 'Solution Closing CTA',
    label: 'Subtext Under Button',
    helperText: 'Use {PRICE} to insert the live membership price automatically.',
    defaultValue: SOLUTION_CLOSING_COPY.subtextTemplate,
  },
  {
    key: 'introducing_kicker',
    sectionId: 'solution',
    groupLabel: 'Introducing Weekly AI Tools',
    label: 'Intro Section Kicker',
    defaultValue: INTRODUCING_WEEKLY_AI_TOOLS_COPY.kicker,
  },
  {
    key: 'introducing_headline',
    sectionId: 'solution',
    groupLabel: 'Introducing Weekly AI Tools',
    label: 'Intro Section Headline',
    defaultValue: INTRODUCING_WEEKLY_AI_TOOLS_COPY.headline,
  },
  {
    key: 'introducing_paragraph_1',
    sectionId: 'solution',
    groupLabel: 'Introducing Weekly AI Tools',
    label: 'Intro Paragraph 1',
    multiline: true,
    defaultValue: INTRODUCING_WEEKLY_AI_TOOLS_COPY.paragraphs[0],
  },
  {
    key: 'introducing_paragraph_2',
    sectionId: 'solution',
    groupLabel: 'Introducing Weekly AI Tools',
    label: 'Intro Paragraph 2',
    multiline: true,
    defaultValue: INTRODUCING_WEEKLY_AI_TOOLS_COPY.paragraphs[1],
  },
  {
    key: 'introducing_cta_label',
    sectionId: 'solution',
    groupLabel: 'Introducing Weekly AI Tools',
    label: 'Intro CTA Label',
    defaultValue: INTRODUCING_WEEKLY_AI_TOOLS_COPY.ctaLabel,
  },
  {
    key: 'introducing_subtext',
    sectionId: 'solution',
    groupLabel: 'Introducing Weekly AI Tools',
    label: 'Intro Subtext',
    defaultValue: INTRODUCING_WEEKLY_AI_TOOLS_COPY.subtext,
  },
  ...INTRODUCING_WEEKLY_AI_TOOLS_COPY.pillars.flatMap((pillar) => [
    {
      key: `introducing_pillar_${pillar.number}_title`,
      sectionId: 'solution' as const,
      groupLabel: `Introducing Pillar ${pillar.number}`,
      label: `Pillar ${pillar.number} Title`,
      defaultValue: pillar.title,
    },
    {
      key: `introducing_pillar_${pillar.number}_description`,
      sectionId: 'solution' as const,
      groupLabel: `Introducing Pillar ${pillar.number}`,
      label: `Pillar ${pillar.number} Description`,
      multiline: true,
      defaultValue: pillar.description,
    },
  ]),
  {
    key: 'introducing_ba_eyebrow',
    sectionId: 'solution',
    groupLabel: 'Before Proof',
    label: 'Before Proof Eyebrow',
    defaultValue: 'BEFORE PROOF',
  },
  {
    key: 'introducing_ba_headline',
    sectionId: 'solution',
    groupLabel: 'Before Proof',
    label: 'Before Proof Headline',
    defaultValue: 'Before Getting Access to Weekly AI Tools',
  },
  {
    key: 'introducing_ba_description',
    sectionId: 'solution',
    groupLabel: 'Before Proof',
    label: 'Before Proof Description',
    multiline: true,
    defaultValue:
      'Real screenshots from students before they got access to Weekly AI Tools.',
  },
  {
    key: 'introducing_after_eyebrow',
    sectionId: 'solution',
    groupLabel: 'After Proof',
    label: 'After Proof Eyebrow',
    defaultValue: 'AFTER PROOF',
  },
  {
    key: 'introducing_after_headline',
    sectionId: 'solution',
    groupLabel: 'After Proof',
    label: 'After Proof Headline',
    defaultValue: 'What Students Created After Getting Access',
  },
  {
    key: 'introducing_after_description',
    sectionId: 'solution',
    groupLabel: 'After Proof',
    label: 'After Proof Description',
    multiline: true,
    defaultValue:
      'See what students created once they got access to the tools, prompts, and guidance inside Weekly AI Tools.',
  },
  {
    key: 'introducing_ba_before_label',
    sectionId: 'solution',
    groupLabel: 'Before Proof',
    label: 'Before Proof 01 — Optional Caption Title',
    helperText: 'Optional title shown below Before Proof 01 (leave blank for image-only).',
    defaultValue: '',
  },
  {
    key: 'introducing_ba_before_tag',
    sectionId: 'solution',
    groupLabel: 'Before Proof',
    label: 'Before Proof 01 — Optional Tag',
    defaultValue: '',
  },
  {
    key: 'introducing_ba_before_note',
    sectionId: 'solution',
    groupLabel: 'Before Proof',
    label: 'Before Proof 01 — Optional Description',
    multiline: true,
    helperText: 'Optional short note shown directly underneath Before Proof 01.',
    defaultValue: '',
  },
  {
    key: 'introducing_ba_after_label',
    sectionId: 'solution',
    groupLabel: 'After Proof',
    label: 'After Proof 01 — Optional Caption Title',
    helperText: 'Optional title shown below After Proof 01 (leave blank for image-only).',
    defaultValue: '',
  },
  {
    key: 'introducing_ba_after_tag',
    sectionId: 'solution',
    groupLabel: 'After Proof',
    label: 'After Proof 01 — Optional Tag',
    defaultValue: '',
  },
  {
    key: 'introducing_ba_after_note',
    sectionId: 'solution',
    groupLabel: 'After Proof',
    label: 'After Proof 01 — Optional Description',
    multiline: true,
    helperText: 'Optional short note shown directly underneath After Proof 01.',
    defaultValue: '',
  },
  ...Array.from(
    { length: Math.max(0, MAX_BEFORE_AFTER_COPY_PAIRS - 1) },
    (_, idx) => idx + 2
  ).flatMap((pairNum) => [
    {
      key: `introducing_ba_pair_${pairNum}_before_label`,
      sectionId: 'solution' as const,
      groupLabel: `Before Proof ${pairNum}`,
      label: `Before Proof ${pairNum} — Optional Caption Title`,
      defaultValue: '',
    },
    {
      key: `introducing_ba_pair_${pairNum}_before_note`,
      sectionId: 'solution' as const,
      groupLabel: `Before Proof ${pairNum}`,
      label: `Before Proof ${pairNum} — Optional Description`,
      multiline: true,
      defaultValue: '',
    },
    {
      key: `introducing_ba_pair_${pairNum}_after_label`,
      sectionId: 'solution' as const,
      groupLabel: `After Proof ${pairNum}`,
      label: `After Proof ${pairNum} — Optional Caption Title`,
      defaultValue: '',
    },
    {
      key: `introducing_ba_pair_${pairNum}_after_note`,
      sectionId: 'solution' as const,
      groupLabel: `After Proof ${pairNum}`,
      label: `After Proof ${pairNum} — Optional Description`,
      multiline: true,
      defaultValue: '',
    },
  ]),

  // =========================================================================
  // SECTION 3: PROOF & RESULTS
  // =========================================================================
  {
    key: 'proof_kicker',
    sectionId: 'proof',
    groupLabel: 'Proof Section Header',
    label: 'Section Kicker',
    defaultValue: PROOF_SECTION_COPY.kicker,
  },
  {
    key: 'proof_headline',
    sectionId: 'proof',
    groupLabel: 'Proof Section Header',
    label: 'Section Headline',
    defaultValue: PROOF_SECTION_COPY.headline,
  },
  {
    key: 'proof_lead_line',
    sectionId: 'proof',
    groupLabel: 'Proof Section Header',
    label: 'Bold Lead Line',
    multiline: true,
    defaultValue: PROOF_SECTION_COPY.leadLine,
  },
  {
    key: 'proof_subheadline',
    sectionId: 'proof',
    groupLabel: 'Proof Section Header',
    label: 'Supporting Paragraph',
    multiline: true,
    defaultValue: PROOF_SECTION_COPY.subheadline,
  },
  {
    key: 'proof_creations_tag',
    sectionId: 'proof',
    groupLabel: 'Block 01: What AI Can Create',
    label: 'Area Tag',
    defaultValue: PROOF_AREAS.aiCreations.areaTag,
  },
  {
    key: 'proof_creations_title',
    sectionId: 'proof',
    groupLabel: 'Block 01: What AI Can Create',
    label: 'Block Headline',
    defaultValue: PROOF_AREAS.aiCreations.title,
  },
  {
    key: 'proof_creations_lead',
    sectionId: 'proof',
    groupLabel: 'Block 01: What AI Can Create',
    label: 'Bold Lead Line',
    defaultValue: PROOF_AREAS.aiCreations.leadLine,
  },
  {
    key: 'proof_creations_description',
    sectionId: 'proof',
    groupLabel: 'Block 01: What AI Can Create',
    label: 'Description',
    multiline: true,
    defaultValue: PROOF_AREAS.aiCreations.description,
  },
  {
    key: 'proof_creations_footnote',
    sectionId: 'proof',
    groupLabel: 'Block 01: What AI Can Create',
    label: 'Bottom Footnote',
    multiline: true,
    defaultValue: PROOF_AREAS.aiCreations.stageFootNote,
  },
  {
    key: 'proof_creations_next_link',
    sectionId: 'proof',
    groupLabel: 'Block 01: What AI Can Create',
    label: 'Jump Link Label',
    defaultValue: 'Next: Member Experiences',
  },
  ...PROOF_AREAS.aiCreations.slots.flatMap((slot) => [
    {
      key: `proof_creation_${slot.genreNumber}_category`,
      sectionId: 'proof' as const,
      groupLabel: `Creation Card ${slot.genreNumber}`,
      label: `Genre ${slot.genreNumber} Category Tag`,
      defaultValue: slot.categoryLabel,
    },
    {
      key: `proof_creation_${slot.genreNumber}_title`,
      sectionId: 'proof' as const,
      groupLabel: `Creation Card ${slot.genreNumber}`,
      label: `Genre ${slot.genreNumber} Title`,
      defaultValue: slot.label,
    },
    {
      key: `proof_creation_${slot.genreNumber}_summary`,
      sectionId: 'proof' as const,
      groupLabel: `Creation Card ${slot.genreNumber}`,
      label: `Genre ${slot.genreNumber} Summary`,
      multiline: true,
      defaultValue: slot.summary,
    },
  ]),
  {
    key: 'proof_characters_after_tag',
    sectionId: 'proof',
    groupLabel: 'Image After "04 · Characters & Animation"',
    label: 'Optional Eyebrow Tag',
    helperText:
      'Small label above the image placed directly below "04 · Characters & Animation".',
    defaultValue: 'CHARACTERS & ANIMATION SPOTLIGHT',
  },
  {
    key: 'proof_characters_after_title',
    sectionId: 'proof',
    groupLabel: 'Image After "04 · Characters & Animation"',
    label: 'Optional Image Headline',
    helperText: 'Optional title shown with the image (leave blank for image-only).',
    defaultValue: '',
  },
  {
    key: 'proof_characters_after_caption',
    sectionId: 'proof',
    groupLabel: 'Image After "04 · Characters & Animation"',
    label: 'Optional Image Caption / Write-Up',
    multiline: true,
    helperText: 'Optional short description displayed underneath the image.',
    defaultValue: '',
  },
  {
    key: 'proof_feedback_tag',
    sectionId: 'proof',
    groupLabel: 'Block 02: Member Experiences',
    label: 'Area Tag',
    defaultValue: PROOF_AREAS.studentFeedback.areaTag,
  },
  {
    key: 'proof_feedback_title',
    sectionId: 'proof',
    groupLabel: 'Block 02: Member Experiences',
    label: 'Block Headline',
    defaultValue: PROOF_AREAS.studentFeedback.title,
  },
  {
    key: 'proof_feedback_description',
    sectionId: 'proof',
    groupLabel: 'Block 02: Member Experiences',
    label: 'Description',
    multiline: true,
    defaultValue: PROOF_AREAS.studentFeedback.description,
  },
  {
    key: 'proof_feedback_1_title',
    sectionId: 'proof',
    groupLabel: 'Member Experience Card 01 (Featured)',
    label: 'Experience 01 Write-Up (Under Image)',
    multiline: true,
    helperText: 'Displayed directly underneath the first featured Member Experience image or video.',
    defaultValue: PROOF_AREAS.studentFeedback.slots[0].label,
  },
  {
    key: 'proof_feedback_1_badge',
    sectionId: 'proof',
    groupLabel: 'Member Experience Card 01 (Featured)',
    label: 'Experience 01 Right Tag',
    defaultValue: 'Featured Capture',
  },
  {
    key: 'proof_feedback_2_title',
    sectionId: 'proof',
    groupLabel: 'Member Experience Card 02',
    label: 'Experience 02 Write-Up (Under Image)',
    multiline: true,
    helperText: 'Displayed directly underneath Member Experience 02.',
    defaultValue: PROOF_AREAS.studentFeedback.slots[1].label,
  },
  {
    key: 'proof_feedback_2_badge',
    sectionId: 'proof',
    groupLabel: 'Member Experience Card 02',
    label: 'Experience 02 Right Tag',
    defaultValue: 'Member Feedback',
  },
  {
    key: 'proof_experience_1_title',
    sectionId: 'proof',
    groupLabel: 'Member Experience Card 03',
    label: 'Experience 03 Write-Up (Under Image)',
    multiline: true,
    helperText: 'Displayed directly underneath Member Experience 03.',
    defaultValue: PROOF_AREAS.memberExperiences.slots[0].label,
  },
  {
    key: 'proof_experience_1_badge',
    sectionId: 'proof',
    groupLabel: 'Member Experience Card 03',
    label: 'Experience 03 Right Tag',
    defaultValue: 'Member Feedback',
  },
  {
    key: 'proof_experience_2_title',
    sectionId: 'proof',
    groupLabel: 'Member Experience Card 04',
    label: 'Experience 04 Write-Up (Under Image)',
    multiline: true,
    helperText: 'Displayed directly underneath Member Experience 04.',
    defaultValue: PROOF_AREAS.memberExperiences.slots[1].label,
  },
  {
    key: 'proof_experience_2_badge',
    sectionId: 'proof',
    groupLabel: 'Member Experience Card 04',
    label: 'Experience 04 Right Tag',
    defaultValue: 'Member Feedback',
  },
  {
    key: 'proof_telegram_tag',
    sectionId: 'proof',
    groupLabel: 'Block 03: Inside the Channel',
    label: 'Area Tag',
    defaultValue: PROOF_AREAS.telegramScreenshots.areaTag,
  },
  {
    key: 'proof_telegram_title',
    sectionId: 'proof',
    groupLabel: 'Block 03: Inside the Channel',
    label: 'Block Headline',
    defaultValue: PROOF_AREAS.telegramScreenshots.title,
  },
  {
    key: 'proof_telegram_description',
    sectionId: 'proof',
    groupLabel: 'Block 03: Inside the Channel',
    label: 'Main Description',
    multiline: true,
    defaultValue: PROOF_AREAS.telegramScreenshots.description,
  },
  {
    key: 'proof_telegram_secondary',
    sectionId: 'proof',
    groupLabel: 'Block 03: Inside the Channel',
    label: 'Bold Closing Line',
    multiline: true,
    defaultValue: PROOF_AREAS.telegramScreenshots.secondaryParagraph,
  },
  ...PROOF_AREAS.telegramScreenshots.slots.map((slot, idx) => ({
    key: `proof_telegram_caption_${idx + 1}`,
    sectionId: 'proof' as const,
    groupLabel: 'Block 03: Inside the Channel',
    label: `Device Screen ${idx + 1} Caption`,
    defaultValue: slot.screenCaption,
  })),
  {
    key: 'proof_closing_headline',
    sectionId: 'proof',
    groupLabel: 'Proof Closing Dark Banner',
    label: 'Headline',
    defaultValue: PROOF_CLOSING_COPY.headline,
  },
  {
    key: 'proof_closing_question',
    sectionId: 'proof',
    groupLabel: 'Proof Closing Dark Banner',
    label: 'Question Paragraph',
    multiline: true,
    defaultValue: PROOF_CLOSING_COPY.questionParagraph,
  },
  {
    key: 'proof_closing_action',
    sectionId: 'proof',
    groupLabel: 'Proof Closing Dark Banner',
    label: 'Action Line',
    defaultValue: PROOF_CLOSING_COPY.actionParagraph,
  },
  {
    key: 'proof_closing_cta',
    sectionId: 'proof',
    groupLabel: 'Proof Closing Dark Banner',
    label: 'CTA Button Label',
    defaultValue: PROOF_CLOSING_COPY.ctaLabel,
  },
  {
    key: 'proof_closing_price_suffix',
    sectionId: 'proof',
    groupLabel: 'Proof Closing Dark Banner',
    label: 'Price Suffix',
    defaultValue: PROOF_CLOSING_COPY.priceSuffix,
  },
  {
    key: 'proof_closing_renewal_note',
    sectionId: 'proof',
    groupLabel: 'Proof Closing Dark Banner',
    label: 'Renewal Note',
    defaultValue: PROOF_CLOSING_COPY.renewalNote,
  },
  {
    key: 'student_creations_tag',
    sectionId: 'proof',
    groupLabel: 'Student Creations Showcase',
    label: 'Section Tag',
    defaultValue: PROOF_AREAS.studentCreations.areaTag,
  },
  {
    key: 'student_creations_title',
    sectionId: 'proof',
    groupLabel: 'Student Creations Showcase',
    label: 'Section Headline',
    defaultValue: PROOF_AREAS.studentCreations.title,
  },
  {
    key: 'student_creations_description',
    sectionId: 'proof',
    groupLabel: 'Student Creations Showcase',
    label: 'Section Description',
    multiline: true,
    defaultValue: PROOF_AREAS.studentCreations.description,
  },

  // =========================================================================
  // SECTION 4: PRICING & MEMBERSHIP OFFER
  // =========================================================================
  {
    key: 'pricing_headline',
    sectionId: 'pricing',
    groupLabel: 'Pricing Header',
    label: 'Section Headline',
    defaultValue: PRICING_SECTION_COPY.headline,
  },
  {
    key: 'pricing_intro_lead',
    sectionId: 'pricing',
    groupLabel: 'Pricing Header',
    label: 'Intro Opening Sentence',
    multiline: true,
    defaultValue:
      'Weekly AI Tools gives you a private place to discover useful AI resources, explore creative possibilities and learn practical techniques worth trying.',
  },
  {
    key: 'pricing_card_top_tag',
    sectionId: 'pricing',
    groupLabel: 'Featured Pricing Card',
    label: 'Top Right Access Tag',
    defaultValue: 'One-time access · No subscription',
  },
  {
    key: 'pricing_card_future_label',
    sectionId: 'pricing',
    groupLabel: 'Featured Pricing Card',
    label: 'Future Price Label',
    defaultValue: PRICING_CARD_COPY.futurePriceLabel,
  },
  {
    key: 'pricing_card_savings_template',
    sectionId: 'pricing',
    groupLabel: 'Featured Pricing Card',
    label: 'Savings Notice Template',
    helperText: 'Use {SAVINGS} to insert the calculated savings amount.',
    defaultValue: PRICING_CARD_COPY.savingsTemplate,
  },
  ...PRICING_CARD_COPY.highlights.map((item, idx) => ({
    key: `pricing_card_highlight_${idx + 1}`,
    sectionId: 'pricing' as const,
    groupLabel: 'Featured Pricing Card',
    label: `Guarantee Bullet ${idx + 1}`,
    defaultValue: item,
  })),
  {
    key: 'pricing_card_below_cta_note',
    sectionId: 'pricing',
    groupLabel: 'Featured Pricing Card',
    label: 'Note Below CTA Button',
    defaultValue: 'one-time payment · Instant WhatsApp confirmation',
  },
  {
    key: 'pricing_benefits_eyebrow',
    sectionId: 'pricing',
    groupLabel: 'Membership Benefits',
    label: 'Benefits Eyebrow',
    defaultValue: 'WHAT YOUR MEMBERSHIP INCLUDES',
  },
  {
    key: 'pricing_benefits_heading',
    sectionId: 'pricing',
    groupLabel: 'Membership Benefits',
    label: 'Benefits Heading',
    defaultValue: PRICING_BENEFITS_COPY.heading,
  },
  ...PRICING_BENEFITS_COPY.items.flatMap((benefit) => [
    {
      key: `pricing_benefit_${benefit.number}_title`,
      sectionId: 'pricing' as const,
      groupLabel: `Benefit ${benefit.number}`,
      label: `Benefit ${benefit.number} Title`,
      defaultValue: benefit.title,
    },
    {
      key: `pricing_benefit_${benefit.number}_description`,
      sectionId: 'pricing' as const,
      groupLabel: `Benefit ${benefit.number}`,
      label: `Benefit ${benefit.number} Description`,
      multiline: true,
      defaultValue: benefit.description,
    },
  ]),
  {
    key: 'pricing_telegram_eyebrow',
    sectionId: 'pricing',
    groupLabel: 'Telegram Reassurance Panel',
    label: 'Eyebrow',
    defaultValue: PRICING_TELEGRAM_REASSURANCE_COPY.eyebrow,
  },
  {
    key: 'pricing_telegram_heading',
    sectionId: 'pricing',
    groupLabel: 'Telegram Reassurance Panel',
    label: 'Heading',
    defaultValue: PRICING_TELEGRAM_REASSURANCE_COPY.heading,
  },
  {
    key: 'pricing_telegram_description',
    sectionId: 'pricing',
    groupLabel: 'Telegram Reassurance Panel',
    label: 'Description',
    multiline: true,
    defaultValue: PRICING_TELEGRAM_REASSURANCE_COPY.description,
  },
  ...PRICING_TELEGRAM_REASSURANCE_COPY.highlights.map((item, idx) => ({
    key: `pricing_telegram_highlight_${idx + 1}`,
    sectionId: 'pricing' as const,
    groupLabel: 'Telegram Reassurance Panel',
    label: `Reassurance Bullet ${idx + 1}`,
    defaultValue: item,
  })),
  {
    key: 'pricing_steps_eyebrow',
    sectionId: 'pricing',
    groupLabel: 'How To Join (3 Steps)',
    label: 'Eyebrow',
    defaultValue: PRICING_JOIN_STEPS_COPY.eyebrow,
  },
  {
    key: 'pricing_steps_heading',
    sectionId: 'pricing',
    groupLabel: 'How To Join (3 Steps)',
    label: 'Heading',
    defaultValue: PRICING_JOIN_STEPS_COPY.heading,
  },
  ...PRICING_JOIN_STEPS_COPY.steps.flatMap((step, idx) => [
    {
      key: `pricing_step_${idx + 1}_label`,
      sectionId: 'pricing' as const,
      groupLabel: `Join Step 0${idx + 1}`,
      label: `Step ${idx + 1} Tag`,
      defaultValue: step.stepLabel,
    },
    {
      key: `pricing_step_${idx + 1}_title`,
      sectionId: 'pricing' as const,
      groupLabel: `Join Step 0${idx + 1}`,
      label: `Step ${idx + 1} Title`,
      defaultValue: step.title,
    },
    {
      key: `pricing_step_${idx + 1}_description`,
      sectionId: 'pricing' as const,
      groupLabel: `Join Step 0${idx + 1}`,
      label: `Step ${idx + 1} Description`,
      multiline: true,
      helperText:
        idx === 1
          ? 'Use {PRICE} to insert the live membership price automatically.'
          : undefined,
      defaultValue: step.description,
    },
  ]),
  {
    key: 'pricing_final_headline',
    sectionId: 'pricing',
    groupLabel: 'Pricing Closing Conversion Band',
    label: 'Headline',
    defaultValue: PRICING_FINAL_CONVERSION_COPY.headline,
  },
  {
    key: 'pricing_final_description',
    sectionId: 'pricing',
    groupLabel: 'Pricing Closing Conversion Band',
    label: 'Description',
    multiline: true,
    defaultValue: PRICING_FINAL_CONVERSION_COPY.description,
  },
  {
    key: 'pricing_final_cta',
    sectionId: 'pricing',
    groupLabel: 'Pricing Closing Conversion Band',
    label: 'CTA Button Label',
    defaultValue: PRICING_FINAL_CONVERSION_COPY.ctaLabel,
  },
  {
    key: 'pricing_final_below_cta',
    sectionId: 'pricing',
    groupLabel: 'Pricing Closing Conversion Band',
    label: 'Note Below CTA',
    helperText: 'Use {PRICE} to insert the live membership price automatically.',
    defaultValue: PRICING_FINAL_CONVERSION_COPY.belowCtaTemplate,
  },
  {
    key: 'who_for_kicker',
    sectionId: 'pricing',
    groupLabel: 'Who The Membership Is For',
    label: 'Section Kicker',
    defaultValue: WHO_ITS_FOR_COPY.kicker,
  },
  {
    key: 'who_for_headline',
    sectionId: 'pricing',
    groupLabel: 'Who The Membership Is For',
    label: 'Section Headline',
    defaultValue: WHO_ITS_FOR_COPY.headline,
  },
  {
    key: 'who_for_subheadline',
    sectionId: 'pricing',
    groupLabel: 'Who The Membership Is For',
    label: 'Section Subheadline',
    multiline: true,
    defaultValue: WHO_ITS_FOR_COPY.subheadline,
  },
  ...WHO_ITS_FOR_COPY.profiles.flatMap((profile) => [
    {
      key: `who_for_profile_${profile.number}_title`,
      sectionId: 'pricing' as const,
      groupLabel: `Audience Profile ${profile.number}`,
      label: `Profile ${profile.number} Title`,
      defaultValue: profile.title,
    },
    {
      key: `who_for_profile_${profile.number}_description`,
      sectionId: 'pricing' as const,
      groupLabel: `Audience Profile ${profile.number}`,
      label: `Profile ${profile.number} Description`,
      multiline: true,
      defaultValue: profile.description,
    },
  ]),
  {
    key: 'who_for_honest_title',
    sectionId: 'pricing',
    groupLabel: 'Who The Membership Is For',
    label: 'Honest Note Heading',
    defaultValue: WHO_ITS_FOR_COPY.honestNoteTitle,
  },
  {
    key: 'who_for_honest_note',
    sectionId: 'pricing',
    groupLabel: 'Who The Membership Is For',
    label: 'Honest Note Paragraph',
    multiline: true,
    defaultValue: WHO_ITS_FOR_COPY.honestNote,
  },
  {
    key: 'who_for_cta_label',
    sectionId: 'pricing',
    groupLabel: 'Who The Membership Is For',
    label: 'Section CTA Label',
    defaultValue: 'GET ACCESS NOW',
  },

  // Before You Join — Honest Check (For You / Not For You) + CTA
  {
    key: 'before_you_join_eyebrow',
    sectionId: 'pricing',
    groupLabel: 'Before You Join — Header & CTA',
    label: 'Eyebrow Label',
    defaultValue: BEFORE_YOU_JOIN_COPY.eyebrow,
  },
  {
    key: 'before_you_join_headline',
    sectionId: 'pricing',
    groupLabel: 'Before You Join — Header & CTA',
    label: 'Main Headline',
    defaultValue: BEFORE_YOU_JOIN_COPY.headline,
  },
  {
    key: 'before_you_join_closing',
    sectionId: 'pricing',
    groupLabel: 'Before You Join — Header & CTA',
    label: 'Closing Message',
    multiline: true,
    defaultValue: BEFORE_YOU_JOIN_COPY.closingMessage,
  },
  {
    key: 'before_you_join_cta_label',
    sectionId: 'pricing',
    groupLabel: 'Before You Join — Header & CTA',
    label: 'CTA Button Label',
    defaultValue: "I'M INTERESTED",
  },
  {
    key: 'before_you_join_for_heading',
    sectionId: 'pricing',
    groupLabel: 'Before You Join — Who It Is For',
    label: 'Column Heading',
    defaultValue: BEFORE_YOU_JOIN_COPY.forYouHeading,
  },
  {
    key: 'before_you_join_for_intro',
    sectionId: 'pricing',
    groupLabel: 'Before You Join — Who It Is For',
    label: 'Column Introduction',
    multiline: true,
    defaultValue: BEFORE_YOU_JOIN_COPY.forYouIntro,
  },
  ...BEFORE_YOU_JOIN_COPY.forYouItems.flatMap((item, idx) => [
    {
      key: `before_you_join_for_${idx + 1}_title`,
      sectionId: 'pricing' as const,
      groupLabel: 'Before You Join — Who It Is For',
      label: `Item ${item.number} Title`,
      defaultValue: item.title,
    },
    {
      key: `before_you_join_for_${idx + 1}_desc`,
      sectionId: 'pricing' as const,
      groupLabel: 'Before You Join — Who It Is For',
      label: `Item ${item.number} Description`,
      multiline: true,
      defaultValue: item.explanation,
    },
  ]),
  {
    key: 'before_you_join_not_heading',
    sectionId: 'pricing',
    groupLabel: 'Before You Join — Who It Is Not For',
    label: 'Column Heading',
    defaultValue: BEFORE_YOU_JOIN_COPY.notForYouHeading,
  },
  {
    key: 'before_you_join_not_intro',
    sectionId: 'pricing',
    groupLabel: 'Before You Join — Who It Is Not For',
    label: 'Column Introduction',
    multiline: true,
    defaultValue: BEFORE_YOU_JOIN_COPY.notForYouIntro,
  },
  ...BEFORE_YOU_JOIN_COPY.notForYouItems.flatMap((item, idx) => [
    {
      key: `before_you_join_not_${idx + 1}_title`,
      sectionId: 'pricing' as const,
      groupLabel: 'Before You Join — Who It Is Not For',
      label: `Item ${idx + 1} Title`,
      defaultValue: item.title,
    },
    {
      key: `before_you_join_not_${idx + 1}_note`,
      sectionId: 'pricing' as const,
      groupLabel: 'Before You Join — Who It Is Not For',
      label: `Item ${idx + 1} Note`,
      multiline: true,
      defaultValue: item.note,
    },
  ]),

  // =========================================================================
  // SECTION 5: FREQUENTLY ASKED QUESTIONS
  // =========================================================================
  {
    key: 'faq_kicker',
    sectionId: 'faq',
    groupLabel: 'FAQ Header',
    label: 'Section Kicker',
    defaultValue: FAQ_SECTION_COPY.kicker,
  },
  {
    key: 'faq_headline',
    sectionId: 'faq',
    groupLabel: 'FAQ Header',
    label: 'Section Headline',
    defaultValue: FAQ_SECTION_COPY.headline,
  },
  {
    key: 'faq_subheadline',
    sectionId: 'faq',
    groupLabel: 'FAQ Header',
    label: 'Section Subheadline',
    defaultValue: FAQ_SECTION_COPY.subheadline,
  },
  ...FAQ_ITEMS.flatMap((faq, idx) => [
    {
      key: `faq_${idx + 1}_question`,
      sectionId: 'faq' as const,
      groupLabel: `FAQ ${String(idx + 1).padStart(2, '0')}`,
      label: `Question ${idx + 1}`,
      defaultValue: faq.question,
    },
    {
      key: `faq_${idx + 1}_answer`,
      sectionId: 'faq' as const,
      groupLabel: `FAQ ${String(idx + 1).padStart(2, '0')}`,
      label: `Answer ${idx + 1}`,
      multiline: true,
      defaultValue: faq.answer,
    },
  ]),
  ...EXTRA_FAQ_SLOTS.flatMap((_slot, idx) => {
    const num = FAQ_ITEMS.length + idx + 1;
    return [
      {
        key: `faq_${num}_question`,
        sectionId: 'faq' as const,
        groupLabel: `Optional Extra FAQ ${String(num).padStart(2, '0')}`,
        label: `Extra Question ${num} (Leave blank to hide)`,
        defaultValue: '',
      },
      {
        key: `faq_${num}_answer`,
        sectionId: 'faq' as const,
        groupLabel: `Optional Extra FAQ ${String(num).padStart(2, '0')}`,
        label: `Extra Answer ${num}`,
        multiline: true,
        defaultValue: '',
      },
    ];
  }),

  // =========================================================================
  // SECTION 6: FINAL CALL TO ACTION
  // =========================================================================
  {
    key: 'final_cta_kicker',
    sectionId: 'final-cta',
    groupLabel: 'Final CTA Band',
    label: 'Kicker Prefix',
    defaultValue: FINAL_CTA_COPY.kicker,
  },
  {
    key: 'final_cta_headline',
    sectionId: 'final-cta',
    groupLabel: 'Final CTA Band',
    label: 'Headline',
    defaultValue: FINAL_CTA_COPY.headline,
  },
  {
    key: 'final_cta_subheadline',
    sectionId: 'final-cta',
    groupLabel: 'Final CTA Band',
    label: 'Supporting Paragraph',
    multiline: true,
    defaultValue: FINAL_CTA_COPY.subheadline,
  },
  {
    key: 'final_cta_button',
    sectionId: 'final-cta',
    groupLabel: 'Final CTA Band',
    label: 'Button Label',
    defaultValue: FINAL_CTA_COPY.ctaLabel,
  },
  {
    key: 'final_cta_below_note',
    sectionId: 'final-cta',
    groupLabel: 'Final CTA Band',
    label: 'Note Below Button',
    helperText: 'Short reassurance line shown directly under the final button.',
    defaultValue: 'Private Telegram channel access · One-time membership, no monthly renewal',
  },

  // =========================================================================
  // FOOTER
  // =========================================================================
  {
    key: 'footer_brand_name',
    sectionId: 'footer',
    groupLabel: 'Footer Brand & Copy',
    label: 'Footer Brand Wordmark',
    defaultValue: 'Weekly AI Tools',
  },
  {
    key: 'footer_description',
    sectionId: 'footer',
    groupLabel: 'Footer Brand & Copy',
    label: 'Footer Description',
    multiline: true,
    helperText: 'Short summary shown in the website footer.',
    defaultValue:
      'Private Telegram membership for practical AI video, image, animation, and commercial workflows.',
  },
  {
    key: 'footer_copyright',
    sectionId: 'footer',
    groupLabel: 'Footer Bottom Bar',
    label: 'Copyright Text (after year)',
    defaultValue: 'Weekly AI Tools. All rights reserved.',
  },
  {
    key: 'footer_tagline',
    sectionId: 'footer',
    groupLabel: 'Footer Bottom Bar',
    label: 'Bottom Right Tagline',
    defaultValue: 'Private Telegram Channel · One-Time Access',
  },
];

const FIELD_MAP = new Map<string, LandingCopyFieldDefinition>(
  LANDING_COPY_FIELDS.map((field) => [field.key, field])
);

export function getLandingCopyFieldDef(
  key: string
): LandingCopyFieldDefinition | undefined {
  return FIELD_MAP.get(key);
}

/**
 * Validates and sanitizes an overrides dictionary so only known field keys and bounded string values persist.
 */
export function sanitizeLandingCopyOverrides(raw: unknown): LandingCopyOverrides {
  if (!raw || typeof raw !== 'object') return {};
  const record = raw as Record<string, unknown>;
  const cleaned: LandingCopyOverrides = {};

  for (const field of LANDING_COPY_FIELDS) {
    const val = record[field.key];
    if (typeof val !== 'string') continue;
    const trimmed = val.trim().slice(0, MAX_LANDING_COPY_VALUE_LENGTH);
    // Keep only genuine overrides that differ from the built-in default
    if (trimmed !== field.defaultValue.trim()) {
      cleaned[field.key] = trimmed;
    }
  }

  return cleaned;
}

export function validateLandingCopyPayload(raw: unknown): {
  valid: boolean;
  errors: string[];
  sanitized: LandingCopyPayload;
} {
  const errors: string[] = [];
  const obj =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const rawOverrides =
    obj.overrides && typeof obj.overrides === 'object'
      ? (obj.overrides as Record<string, unknown>)
      : {};

  const overrideKeys = Object.keys(rawOverrides);
  if (overrideKeys.length > MAX_LANDING_COPY_KEYS) {
    errors.push(
      `Cannot save more than ${MAX_LANDING_COPY_KEYS} landing page text overrides at once.`
    );
  }

  for (const [key, val] of Object.entries(rawOverrides)) {
    if (!FIELD_MAP.has(key)) continue;
    if (typeof val !== 'string') {
      errors.push(`Field "${key}" must be a text value.`);
    } else if (val.length > MAX_LANDING_COPY_VALUE_LENGTH) {
      errors.push(
        `Field "${key}" exceeds the ${MAX_LANDING_COPY_VALUE_LENGTH}-character limit.`
      );
    }
  }

  const sanitizedOverrides = sanitizeLandingCopyOverrides(rawOverrides);
  const updatedAt =
    typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt)
      ? obj.updatedAt
      : 0;

  return {
    valid: errors.length === 0,
    errors,
    sanitized: {
      overrides: sanitizedOverrides,
      updatedAt,
    },
  };
}

/**
 * Resolves a single landing copy key with fallback to its canonical default value.
 */
export function resolveCopyText(
  overrides: LandingCopyOverrides,
  key: string
): string {
  const def = FIELD_MAP.get(key);
  const override = overrides[key];
  if (typeof override === 'string') {
    return override;
  }
  return def ? def.defaultValue : '';
}

export interface ResolvedLandingCopy {
  header: {
    brandName: string;
    navLinks: Array<{ label: string; href: string }>;
    ctaTemplate: string;
  };
  hero: {
    headline: string;
    headlineHighlight: string;
    subheadline: string;
    offerBadgeOverride: string;
    paymentTermsOverride: string;
    ctaOverride: string;
  };
  problem: {
    kicker: string;
    headline: string;
    introParagraphs: string[];
    points: ProblemPoint[];
    owner: {
      eyebrow: string;
      headline: string;
      nameRole: string;
      story: string;
      achievements: string[];
    };
    closingStatement: string;
    closingSubtext: string;
    closingButtonLabel: string;
  };
  solution: {
    kicker: string;
    headline: string;
    paragraphs: string[];
    cards: SolutionResourceCard[];
    weeklyDiscovery: {
      label: string;
      headline: string;
      description: string;
    };
    closing: {
      message: string;
      ctaLabel: string;
      subtextTemplate: string;
    };
  };
  proof: {
    kicker: string;
    headline: string;
    leadLine: string;
    subheadline: string;
    aiCreations: {
      areaId: string;
      areaTag: string;
      title: string;
      leadLine: string;
      description: string;
      stageFootNote: string;
      nextLinkLabel: string;
      slots: Array<
        (typeof PROOF_AREAS.aiCreations.slots)[number] & {
          hasCustomLabel?: boolean;
        }
      >;
      charactersAfterImage: {
        tag: string;
        title: string;
        caption: string;
      };
    };
    studentFeedback: {
      areaId: string;
      areaTag: string;
      title: string;
      description: string;
      slots: Array<{
        id: string;
        slotId: string;
        featured: boolean;
        label: string;
        hasCustomLabel: boolean;
        badgeLabel: string;
        spec: string;
        aspectRatio: '16:9' | '4:3';
      }>;
    };
    telegramScreenshots: {
      areaId: string;
      areaTag: string;
      title: string;
      description: string;
      secondaryParagraph: string;
      slots: typeof PROOF_AREAS.telegramScreenshots.slots;
    };
    closing: {
      headline: string;
      questionParagraph: string;
      actionParagraph: string;
      ctaLabel: string;
      priceSuffix: string;
      renewalNote: string;
    };
  };
  pricing: {
    headline: string;
    introLead: string;
    cardTopTag: string;
    futurePriceLabel: string;
    savingsTemplate: string;
    highlights: string[];
    belowCtaNote: string;
    benefitsEyebrow: string;
    benefitsHeading: string;
    benefitsItems: PricingBenefitItem[];
    telegramEyebrow: string;
    telegramHeading: string;
    telegramDescription: string;
    telegramHighlights: string[];
    stepsEyebrow: string;
    stepsHeading: string;
    steps: PricingJoinStep[];
    finalHeadline: string;
    finalDescription: string;
    finalCtaLabel: string;
    finalBelowCtaTemplate: string;
  };
  faq: {
    kicker: string;
    headline: string;
    subheadline: string;
    items: FaqEntry[];
  };
  finalCta: {
    kicker: string;
    headline: string;
    subheadline: string;
    ctaLabel: string;
    belowCtaTemplate: string;
  };
  introducing: {
    kicker: string;
    headline: string;
    paragraphs: string[];
    pillars: typeof INTRODUCING_WEEKLY_AI_TOOLS_COPY.pillars;
    ctaLabel: string;
    subtext: string;
    beforeAfter: BeforeAfterCopyConfig;
  };
  studentCreations: {
    areaId: string;
    areaTag: string;
    title: string;
    description: string;
    emptyNote: string;
    slots: typeof PROOF_AREAS.studentCreations.slots;
  };
  whoItsFor: {
    kicker: string;
    headline: string;
    subheadline: string;
    profiles: typeof WHO_ITS_FOR_COPY.profiles;
    honestNoteTitle: string;
    honestNote: string;
    ctaLabel: string;
  };
  beforeYouJoin: {
    eyebrow: string;
    headline: string;
    forYouHeading: string;
    forYouIntro: string;
    forYouItems: BeforeYouJoinForItem[];
    notForYouHeading: string;
    notForYouIntro: string;
    notForYouItems: BeforeYouJoinNotForItem[];
    closingMessage: string;
    ctaLabel: string;
  };
  footer: {
    brandName: string;
    descriptionTemplate: string;
    copyrightText: string;
    tagline: string;
  };
}

/**
 * Produces the complete resolved landing page copy object by layering admin overrides
 * cleanly onto the canonical defaults.
 */
export function resolveLandingCopy(
  overrides: LandingCopyOverrides = {}
): ResolvedLandingCopy {
  const t = (key: string) => resolveCopyText(overrides, key);

  const resolvedFaqs: FaqEntry[] = FAQ_ITEMS.map((item, idx) => ({
    id: item.id,
    question: t(`faq_${idx + 1}_question`),
    answer: t(`faq_${idx + 1}_answer`),
  }));

  EXTRA_FAQ_SLOTS.forEach((slotId, idx) => {
    const num = FAQ_ITEMS.length + idx + 1;
    const question = t(`faq_${num}_question`).trim();
    const answer = t(`faq_${num}_answer`).trim();
    if (question && answer) {
      resolvedFaqs.push({ id: slotId, question, answer });
    }
  });

  return {
    header: {
      brandName: t('header_brand_name'),
      navLinks: [
        { label: t('header_nav_problem'), href: '#ai-visual-showcase' },
        { label: t('header_nav_solution'), href: '#introducing-weekly-ai-tools' },
        { label: t('header_nav_proof'), href: '#student-creations' },
        { label: t('header_nav_offer'), href: '#pricing-and-offer' },
        { label: t('header_nav_faq'), href: '#faq' },
      ],
      ctaTemplate: t('header_cta_template'),
    },
    hero: {
      headline: t('hero_headline'),
      headlineHighlight: t('hero_headline_highlight'),
      subheadline: t('hero_subheadline'),
      offerBadgeOverride: t('hero_offer_badge_override'),
      paymentTermsOverride: t('hero_payment_terms_override'),
      ctaOverride: t('hero_cta_override'),
    },
    problem: {
      kicker: t('problem_kicker'),
      headline: t('problem_headline'),
      introParagraphs: PROBLEM_SECTION_COPY.introParagraphs.map((_, idx) =>
        t(`problem_intro_${idx + 1}`)
      ),
      points: PROBLEM_POINTS.map((pt) => ({
        ...pt,
        title: t(`problem_card_${pt.number}_title`),
        highlightText: t(`problem_card_${pt.number}_highlight`),
        description: t(`problem_card_${pt.number}_description`),
      })),
      owner: {
        eyebrow: t('problem_owner_eyebrow'),
        headline: t('problem_owner_headline'),
        nameRole: t('problem_owner_name_role'),
        story: t('problem_owner_story'),
        achievements: t('problem_owner_achievements')
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean),
      },
      closingStatement: t('problem_closing_statement'),
      closingSubtext: t('problem_closing_subtext'),
      closingButtonLabel: t('problem_closing_button'),
    },
    solution: {
      kicker: t('solution_kicker'),
      headline: t('solution_headline'),
      paragraphs: SOLUTION_SECTION_COPY.paragraphs.map((_, idx) =>
        t(`solution_intro_${idx + 1}`)
      ),
      cards: SOLUTION_CARDS.map((card) => ({
        ...card,
        categoryLabel: t(`solution_card_${card.number}_category`),
        title: t(`solution_card_${card.number}_title`),
        shortHeading: t(`solution_card_${card.number}_short_heading`),
        description: t(`solution_card_${card.number}_description`),
      })),
      weeklyDiscovery: {
        label: t('solution_weekly_label'),
        headline: t('solution_weekly_headline'),
        description: t('solution_weekly_description'),
      },
      closing: {
        message: t('solution_closing_message'),
        ctaLabel: t('solution_closing_cta'),
        subtextTemplate: t('solution_closing_subtext'),
      },
    },
    proof: {
      kicker: t('proof_kicker'),
      headline: t('proof_headline'),
      leadLine: t('proof_lead_line'),
      subheadline: t('proof_subheadline'),
      aiCreations: {
        areaId: PROOF_AREAS.aiCreations.areaId,
        areaTag: t('proof_creations_tag'),
        title: t('proof_creations_title'),
        leadLine: t('proof_creations_lead'),
        description: t('proof_creations_description'),
        stageFootNote: t('proof_creations_footnote'),
        nextLinkLabel: t('proof_creations_next_link'),
        slots: PROOF_AREAS.aiCreations.slots.map((slot) => {
          const titleKey = `proof_creation_${slot.genreNumber}_title`;
          return {
            ...slot,
            categoryLabel: t(`proof_creation_${slot.genreNumber}_category`),
            label: t(titleKey),
            hasCustomLabel: Object.prototype.hasOwnProperty.call(
              overrides,
              titleKey
            ),
            summary: t(`proof_creation_${slot.genreNumber}_summary`),
          };
        }),
        charactersAfterImage: {
          tag: t('proof_characters_after_tag'),
          title: t('proof_characters_after_title'),
          caption: t('proof_characters_after_caption'),
        },
      },
      studentFeedback: {
        areaId: PROOF_AREAS.studentFeedback.areaId,
        areaTag: t('proof_feedback_tag'),
        title: t('proof_feedback_title'),
        description: t('proof_feedback_description'),
        slots: [
          ...PROOF_AREAS.studentFeedback.slots,
          ...PROOF_AREAS.memberExperiences.slots,
        ].map((slot) => {
          const keyPrefix = slot.slotId.replace(/-/g, '_');
          const titleKey = `${keyPrefix}_title`;
          const badgeKey = `${keyPrefix}_badge`;
          return {
            ...slot,
            label: t(titleKey),
            hasCustomLabel: Object.prototype.hasOwnProperty.call(
              overrides,
              titleKey
            ),
            badgeLabel: t(badgeKey),
          };
        }),
      },
      telegramScreenshots: {
        areaId: PROOF_AREAS.telegramScreenshots.areaId,
        areaTag: t('proof_telegram_tag'),
        title: t('proof_telegram_title'),
        description: t('proof_telegram_description'),
        secondaryParagraph: t('proof_telegram_secondary'),
        slots: PROOF_AREAS.telegramScreenshots.slots.map((slot, idx) => ({
          ...slot,
          screenCaption: t(`proof_telegram_caption_${idx + 1}`),
        })),
      },
      closing: {
        headline: t('proof_closing_headline'),
        questionParagraph: t('proof_closing_question'),
        actionParagraph: t('proof_closing_action'),
        ctaLabel: t('proof_closing_cta'),
        priceSuffix: t('proof_closing_price_suffix'),
        renewalNote: t('proof_closing_renewal_note'),
      },
    },
    pricing: {
      headline: t('pricing_headline'),
      introLead: t('pricing_intro_lead'),
      cardTopTag: t('pricing_card_top_tag'),
      futurePriceLabel: t('pricing_card_future_label'),
      savingsTemplate: t('pricing_card_savings_template'),
      highlights: PRICING_CARD_COPY.highlights.map((_, idx) =>
        t(`pricing_card_highlight_${idx + 1}`)
      ),
      belowCtaNote: t('pricing_card_below_cta_note'),
      benefitsEyebrow: t('pricing_benefits_eyebrow'),
      benefitsHeading: t('pricing_benefits_heading'),
      benefitsItems: PRICING_BENEFITS_COPY.items.map((item) => ({
        ...item,
        title: t(`pricing_benefit_${item.number}_title`),
        description: t(`pricing_benefit_${item.number}_description`),
      })),
      telegramEyebrow: t('pricing_telegram_eyebrow'),
      telegramHeading: t('pricing_telegram_heading'),
      telegramDescription: t('pricing_telegram_description'),
      telegramHighlights: PRICING_TELEGRAM_REASSURANCE_COPY.highlights.map(
        (_, idx) => t(`pricing_telegram_highlight_${idx + 1}`)
      ),
      stepsEyebrow: t('pricing_steps_eyebrow'),
      stepsHeading: t('pricing_steps_heading'),
      steps: PRICING_JOIN_STEPS_COPY.steps.map((step, idx) => ({
        ...step,
        stepLabel: t(`pricing_step_${idx + 1}_label`),
        title: t(`pricing_step_${idx + 1}_title`),
        description: t(`pricing_step_${idx + 1}_description`),
      })),
      finalHeadline: t('pricing_final_headline'),
      finalDescription: t('pricing_final_description'),
      finalCtaLabel: t('pricing_final_cta'),
      finalBelowCtaTemplate: t('pricing_final_below_cta'),
    },
    faq: {
      kicker: t('faq_kicker'),
      headline: t('faq_headline'),
      subheadline: t('faq_subheadline'),
      items: resolvedFaqs,
    },
    finalCta: {
      kicker: t('final_cta_kicker'),
      headline: t('final_cta_headline'),
      subheadline: t('final_cta_subheadline'),
      ctaLabel: t('final_cta_button'),
      belowCtaTemplate: t('final_cta_below_note'),
    },
    introducing: {
      kicker: t('introducing_kicker'),
      headline: t('introducing_headline'),
      paragraphs: [
        t('introducing_paragraph_1'),
        t('introducing_paragraph_2'),
      ],
      pillars: INTRODUCING_WEEKLY_AI_TOOLS_COPY.pillars.map((pillar) => ({
        ...pillar,
        title: t(`introducing_pillar_${pillar.number}_title`),
        description: t(`introducing_pillar_${pillar.number}_description`),
      })),
      ctaLabel: t('introducing_cta_label'),
      subtext: t('introducing_subtext'),
      beforeAfter: {
        eyebrow: t('introducing_ba_eyebrow'),
        headline: t('introducing_ba_headline'),
        description: t('introducing_ba_description'),
        afterEyebrow: t('introducing_after_eyebrow'),
        afterHeadline: t('introducing_after_headline'),
        afterDescription: t('introducing_after_description'),
        beforeLabel: t('introducing_ba_before_label'),
        beforeTag: t('introducing_ba_before_tag'),
        beforeNote: t('introducing_ba_before_note'),
        afterLabel: t('introducing_ba_after_label'),
        afterTag: t('introducing_ba_after_tag'),
        afterNote: t('introducing_ba_after_note'),
        extraPairs: Array.from(
          { length: Math.max(0, MAX_BEFORE_AFTER_COPY_PAIRS - 1) },
          (_, idx) => idx + 2
        ).map((pairNum) => ({
          beforeLabel: t(`introducing_ba_pair_${pairNum}_before_label`),
          beforeNote: t(`introducing_ba_pair_${pairNum}_before_note`),
          afterLabel: t(`introducing_ba_pair_${pairNum}_after_label`),
          afterNote: t(`introducing_ba_pair_${pairNum}_after_note`),
        })),
      },
    },
    studentCreations: {
      areaId: PROOF_AREAS.studentCreations.areaId,
      areaTag: t('student_creations_tag'),
      title: t('student_creations_title'),
      description: t('student_creations_description'),
      emptyNote: PROOF_AREAS.studentCreations.emptyNote,
      slots: PROOF_AREAS.studentCreations.slots,
    },
    whoItsFor: {
      kicker: t('who_for_kicker'),
      headline: t('who_for_headline'),
      subheadline: t('who_for_subheadline'),
      profiles: WHO_ITS_FOR_COPY.profiles.map((profile) => ({
        ...profile,
        title: t(`who_for_profile_${profile.number}_title`),
        description: t(`who_for_profile_${profile.number}_description`),
      })),
      honestNoteTitle: t('who_for_honest_title'),
      honestNote: t('who_for_honest_note'),
      ctaLabel: t('who_for_cta_label'),
    },
    beforeYouJoin: {
      eyebrow: t('before_you_join_eyebrow'),
      headline: t('before_you_join_headline'),
      forYouHeading: t('before_you_join_for_heading'),
      forYouIntro: t('before_you_join_for_intro'),
      forYouItems: BEFORE_YOU_JOIN_COPY.forYouItems.map((item, idx) => ({
        number: item.number,
        title: t(`before_you_join_for_${idx + 1}_title`),
        explanation: t(`before_you_join_for_${idx + 1}_desc`),
      })),
      notForYouHeading: t('before_you_join_not_heading'),
      notForYouIntro: t('before_you_join_not_intro'),
      notForYouItems: BEFORE_YOU_JOIN_COPY.notForYouItems.map((item, idx) => ({
        id: item.id,
        title: t(`before_you_join_not_${idx + 1}_title`),
        note: t(`before_you_join_not_${idx + 1}_note`),
      })),
      closingMessage: t('before_you_join_closing'),
      ctaLabel: t('before_you_join_cta_label'),
    },
    footer: {
      brandName: t('footer_brand_name'),
      descriptionTemplate: t('footer_description'),
      copyrightText: t('footer_copyright'),
      tagline: t('footer_tagline'),
    },
  };
}
