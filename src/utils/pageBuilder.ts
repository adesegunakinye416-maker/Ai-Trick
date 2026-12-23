import {
  type BuiltInPublicSectionId,
  PUBLIC_SECTION_ORDER,
} from '../data/landingContent.ts';
import type { MediaFocalPosition, MediaObjectFit } from './mediaLibrary.ts';
import { splitTextAtCursorForMedia } from './visualEditor.ts';

export const PAGE_LAYOUT_LOCAL_STORAGE_KEY =
  'weekly_ai_tools_page_builder_layout_v1';
export const PAGE_LAYOUT_UPDATED_EVENT =
  'weekly_ai_tools_page_layout_updated';

export const MAX_PAGE_SECTIONS = 45;
export const MAX_BLOCKS_PER_SECTION = 50;
export const MAX_HIDDEN_ELEMENTS_PER_SECTION = 40;

export interface SectionColorPalette {
  presetId: string;
  background: string;
  surface: string;
  text: string;
  mutedText: string;
  accent: string;
  accentText: string;
  borderColor: string;
}

export interface PalettePresetDefinition {
  id: string;
  name: string;
  mode: 'dark' | 'light';
  palette: SectionColorPalette;
}

export const SECTION_PALETTE_PRESETS: PalettePresetDefinition[] = [
  {
    id: 'midnight-navy-lime',
    name: 'Midnight Navy & Lime',
    mode: 'dark',
    palette: {
      presetId: 'midnight-navy-lime',
      background: '#101323',
      surface: '#161A2E',
      text: '#F5F6F8',
      mutedText: '#9BA3B8',
      accent: '#C8F542',
      accentText: '#101323',
      borderColor: '#272C44',
    },
  },
  {
    id: 'deep-obsidian-lime',
    name: 'Deep Obsidian & Lime',
    mode: 'dark',
    palette: {
      presetId: 'deep-obsidian-lime',
      background: '#101114',
      surface: '#1A1C22',
      text: '#FFFFFF',
      mutedText: '#A5A5A5',
      accent: '#C8F542',
      accentText: '#101114',
      borderColor: '#2B2E36',
    },
  },
  {
    id: 'charcoal-slate-lime',
    name: 'Charcoal Slate & Lime',
    mode: 'dark',
    palette: {
      presetId: 'charcoal-slate-lime',
      background: '#141625',
      surface: '#1E2235',
      text: '#F5F6F8',
      mutedText: '#9BA3B8',
      accent: '#C8F542',
      accentText: '#101323',
      borderColor: '#2E344D',
    },
  },
  {
    id: 'midnight-ink-violet',
    name: 'Midnight Ink & Violet',
    mode: 'dark',
    palette: {
      presetId: 'midnight-ink-violet',
      background: '#0C0E1B',
      surface: '#161A2E',
      text: '#F5F6F8',
      mutedText: '#9BA3B8',
      accent: '#8B5CF6',
      accentText: '#FFFFFF',
      borderColor: '#272B40',
    },
  },
  {
    id: 'crisp-white-studio',
    name: 'Crisp White Studio',
    mode: 'light',
    palette: {
      presetId: 'crisp-white-studio',
      background: '#FFFFFF',
      surface: '#F4F5F7',
      text: '#151515',
      mutedText: '#555555',
      accent: '#151515',
      accentText: '#C8F542',
      borderColor: '#E2E4EA',
    },
  },
  {
    id: 'warm-ivory-editorial',
    name: 'Warm Ivory Editorial',
    mode: 'light',
    palette: {
      presetId: 'warm-ivory-editorial',
      background: '#F4F4EF',
      surface: '#FFFFFF',
      text: '#151515',
      mutedText: '#555555',
      accent: '#C8F542',
      accentText: '#151515',
      borderColor: '#DFDFD6',
    },
  },
];

export type PageBlockType =
  | 'heading'
  | 'text'
  | 'single-media'
  | 'paired-images'
  | 'countdown'
  | 'cta'
  | 'bullet-list'
  | 'spacer';

export type PageBlockPlacement = 'top' | 'inline' | 'bottom';
export type BlockMediaAspectRatio = '16:9' | '4:3' | '1:1' | '9:16' | 'auto';
export type BlockSpaceAfter = 'tight' | 'normal' | 'relaxed' | 'spacious';
export type AttachedMediaLayout = 'below' | 'above' | 'left' | 'right';

export interface PageBlockMediaSlot {
  assetId: string;
  publicId: string;
  secureUrl: string;
  posterUrl: string;
  resourceType: 'image' | 'video' | 'none';
  title: string;
  caption: string;
  focalPosition?: MediaFocalPosition;
  objectFit?: MediaObjectFit;
}

export interface PageBlock {
  id: string;
  type: PageBlockType;
  placement: PageBlockPlacement;
  afterElementId?: string;
  spaceAfter?: BlockSpaceAfter;
  // Heading / Text fields
  kicker?: string;
  heading?: string;
  headingLevel?: 'h2' | 'h3';
  text?: string;
  align?: 'left' | 'center';
  tone?: 'normal' | 'lead' | 'muted' | 'highlight-card';
  // Optional attached image or video inside any text/heading block
  attachedMedia?: PageBlockMediaSlot;
  mediaLayout?: AttachedMediaLayout;
  mediaAspectRatio?: BlockMediaAspectRatio;
  // Single Media ("once" image or video)
  media?: PageBlockMediaSlot;
  aspectRatio?: BlockMediaAspectRatio;
  maxWidth?: 'full' | 'large' | 'medium';
  // Paired 2-Images (always side-by-side 2-up even on mobile)
  leftMedia?: PageBlockMediaSlot;
  rightMedia?: PageBlockMediaSlot;
  pairedAspectRatio?: '16:9' | '4:3' | '1:1' | '9:16';
  pairedCaption?: string;
  // Countdown block
  countdownHeading?: string;
  countdownNote?: string;
  // CTA block
  ctaLabel?: string;
  ctaMode?: 'whatsapp' | 'section' | 'url';
  ctaHref?: string;
  ctaStyle?: 'accent' | 'surface' | 'outline';
  // Bullet list block
  listStyle?: 'numbered' | 'check';
  items?: string[];
  // Spacer / Divider block
  showDivider?: boolean;
  spacerSize?: 'sm' | 'md' | 'lg';
  // Section 3 modular editorial layout metadata (when placement === 'inline' && afterElementId === 's3-editorial')
  s3Kind?: 'copy-ref' | 'frustration-card' | 'slot-media' | 'closing-cta';
  s3Key?: string;
  s3Variant?:
    | 'kicker'
    | 'headline'
    | 'intro-lead'
    | 'intro-turn'
    | 'intro-closing'
    | 'eyebrow'
    | 'subheadline'
    | 'name-role'
    | 'achievements'
    | 'closing-subtext'
    | 'body';
}

export interface BuiltInSectionElementDef {
  id: string;
  label: string;
  category: 'copy' | 'media' | 'timer' | 'cta' | 'layout';
}

export const BUILTIN_SECTION_ELEMENT_DEFS: Record<
  BuiltInPublicSectionId,
  {
    title: string;
    anchorHref: string;
    defaultPaletteId: string;
    dedicatedMediaTabLabel?: string;
    elements: BuiltInSectionElementDef[];
  }
> = {
  hero: {
    title: 'Hero & Offer',
    anchorHref: '#hero',
    defaultPaletteId: 'midnight-navy-lime',
    dedicatedMediaTabLabel: 'Header & Hero',
    elements: [
      { id: 'headline', label: 'Hero Headline & Highlight', category: 'copy' },
      { id: 'video', label: 'Hero Edge-Blended Video', category: 'media' },
      { id: 'subheadline', label: 'Supporting Subheadline Write-Up', category: 'copy' },
      { id: 'offerCard', label: 'Special Offer Container Card', category: 'layout' },
      { id: 'offerBadge', label: 'Offer Badge Label', category: 'copy' },
      { id: 'priceBox', label: 'Active & Regular Price Display', category: 'copy' },
      { id: 'cta', label: 'Primary GET ACCESS NOW CTA', category: 'cta' },
    ],
  },
  'ai-visual-showcase': {
    title: 'AI Visual Showcase',
    anchorHref: '#ai-visual-showcase',
    defaultPaletteId: 'crisp-white-studio',
    dedicatedMediaTabLabel: 'Showcase & Proofs',
    elements: [
      { id: 'header', label: 'Showcase Kicker, Title & Intro Write-Up', category: 'copy' },
      { id: 'marqueeGallery', label: 'Dual Animated Showcase Gallery', category: 'media' },
      { id: 'pillars', label: '4 Capability Summary Pillars', category: 'copy' },
      { id: 'charactersFeatureImage', label: 'Image After "04 · Characters & Animation"', category: 'media' },
      { id: 'footnoteLink', label: 'Footnote & Jump Link', category: 'cta' },
    ],
  },
  'the-problem': {
    title: 'The Problem / Frustration',
    anchorHref: '#the-problem',
    defaultPaletteId: 'midnight-ink-violet',
    dedicatedMediaTabLabel: 'Problem Section',
    elements: [
      { id: 'header', label: 'Problem Kicker & Headline', category: 'copy' },
      { id: 'introParagraphs', label: 'Problem Intro Paragraphs', category: 'copy' },
      { id: 'roadblocksGrid', label: '6 Roadblock Image Cards Grid', category: 'media' },
      { id: 'ownerBrand', label: 'Owner & Brand Introduction (Under Frustration)', category: 'media' },
      { id: 'closingBanner', label: 'Closing Transition Banner & Button', category: 'cta' },
    ],
  },
  'introducing-weekly-ai-tools': {
    title: 'Introducing Weekly AI Tools',
    anchorHref: '#introducing-weekly-ai-tools',
    defaultPaletteId: 'warm-ivory-editorial',
    dedicatedMediaTabLabel: 'Solution Section',
    elements: [
      { id: 'header', label: 'Intro Kicker, Headline & Paragraphs', category: 'copy' },
      { id: 'archiveImages', label: 'Before Proof & After Proof Sections', category: 'media' },
      { id: 'cta', label: 'Intro Section CTA Button', category: 'cta' },
    ],
  },
  'the-solution': {
    title: 'What Members Create & Discover',
    anchorHref: '#the-solution',
    defaultPaletteId: 'deep-obsidian-lime',
    dedicatedMediaTabLabel: 'Solution Section',
    elements: [
      { id: 'header', label: 'Solution Headline & Intro Copy', category: 'copy' },
      { id: 'resourceCards', label: '4 AI Resource Category Cards', category: 'media' },
      { id: 'closingBand', label: 'Closing Transition Band', category: 'cta' },
    ],
  },
  'student-creations': {
    title: 'Student Creations Showcase',
    anchorHref: '#student-creations',
    defaultPaletteId: 'charcoal-slate-lime',
    dedicatedMediaTabLabel: 'Student Proof Manager',
    elements: [
      { id: 'header', label: 'Section Title & Description', category: 'copy' },
      { id: 'filters', label: 'Category Filter Tabs', category: 'layout' },
      { id: 'gallery', label: 'Student Project Gallery Cards', category: 'media' },
    ],
  },
  'student-testimonials': {
    title: 'Student Testimonials',
    anchorHref: '#student-testimonials',
    defaultPaletteId: 'crisp-white-studio',
    dedicatedMediaTabLabel: 'Student Proof Manager',
    elements: [
      { id: 'header', label: 'Section Title & Description', category: 'copy' },
      { id: 'filters', label: 'Testimonial Filter Tabs', category: 'layout' },
      { id: 'gallery', label: 'Student Testimonial Masonry Grid', category: 'media' },
    ],
  },
  'telegram-community-proof': {
    title: 'Telegram Community Proof',
    anchorHref: '#telegram-community-proof',
    defaultPaletteId: 'warm-ivory-editorial',
    dedicatedMediaTabLabel: 'Student Proof Manager',
    elements: [
      { id: 'header', label: 'Section Title & Description', category: 'copy' },
      { id: 'filters', label: 'Screenshot Category Filters', category: 'layout' },
      { id: 'gallery', label: 'Telegram Screenshot Frames', category: 'media' },
    ],
  },
  'who-its-for': {
    title: 'Who the Membership Is For',
    anchorHref: '#who-its-for',
    defaultPaletteId: 'midnight-navy-lime',
    elements: [
      { id: 'header', label: 'Audience Kicker, Headline & Subheadline', category: 'copy' },
      { id: 'profiles', label: '4 Member Profile Cards', category: 'copy' },
      { id: 'honestNote', label: 'Honest Expectations Note Box', category: 'copy' },
      { id: 'cta', label: 'Audience CTA Button', category: 'cta' },
    ],
  },
  'what-members-receive': {
    title: 'What Members Receive',
    anchorHref: '#what-members-receive',
    defaultPaletteId: 'midnight-ink-violet',
    elements: [
      { id: 'header', label: 'Deliverables Heading', category: 'copy' },
      { id: 'benefits', label: '6 Deliverable Pillars Grid', category: 'copy' },
      { id: 'telegramPanel', label: 'Why Telegram Is Used Panel', category: 'copy' },
    ],
  },
  'pricing-and-offer': {
    title: 'Pricing & Introductory Offer',
    anchorHref: '#pricing-and-offer',
    defaultPaletteId: 'deep-obsidian-lime',
    elements: [
      { id: 'header', label: 'Offer Badge, Headline & Pricing Intro', category: 'copy' },
      { id: 'offerCard', label: 'Featured Pricing Card', category: 'layout' },
      { id: 'joinSteps', label: '3 Clear Steps to Join', category: 'copy' },
    ],
  },
  faq: {
    title: 'Frequently Asked Questions',
    anchorHref: '#faq',
    defaultPaletteId: 'midnight-navy-lime',
    elements: [
      { id: 'header', label: 'FAQ Heading & Subheadline', category: 'copy' },
      { id: 'items', label: 'FAQ Accordion Items', category: 'copy' },
    ],
  },
  'final-cta': {
    title: 'Final Proof & Closing CTA',
    anchorHref: '#final-cta',
    defaultPaletteId: 'midnight-navy-lime',
    elements: [
      { id: 'kicker', label: 'Final CTA Kicker', category: 'copy' },
      { id: 'headline', label: 'Closing Headline', category: 'copy' },
      { id: 'subheadline', label: 'Closing Supporting Text', category: 'copy' },
      { id: 'proofSummary', label: 'Live Published Proof Links', category: 'copy' },
      { id: 'cta', label: 'Final GET ACCESS NOW Button', category: 'cta' },
    ],
  },
};

export interface PageSectionConfig {
  sectionId: string;
  kind: 'builtin' | 'custom';
  title: string;
  anchorLabel?: string;
  order: number;
  visible: boolean;
  isPublic: boolean;
  padding: 'compact' | 'normal' | 'spacious';
  palette: SectionColorPalette;
  hiddenElements: string[];
  blocks: PageBlock[];
  updatedAt?: number;
}

export interface PageLayoutPayload {
  sections: PageSectionConfig[];
  updatedAt: number;
}

export function getPresetPalette(presetId: string): SectionColorPalette {
  const found = SECTION_PALETTE_PRESETS.find((p) => p.id === presetId);
  const chosen = found || SECTION_PALETTE_PRESETS[0];
  return { ...chosen.palette };
}

export function createDefaultPageSections(): PageSectionConfig[] {
  return PUBLIC_SECTION_ORDER.map((sectionId, idx) => {
    const def = BUILTIN_SECTION_ELEMENT_DEFS[sectionId];
    return {
      sectionId,
      kind: 'builtin',
      title: def.title,
      anchorLabel: def.title,
      order: idx,
      visible: true,
      isPublic: true,
      padding: 'normal',
      palette: getPresetPalette(def.defaultPaletteId),
      hiddenElements: [],
      blocks: [],
    };
  });
}

export const DEFAULT_PAGE_LAYOUT_PAYLOAD: PageLayoutPayload = {
  sections: createDefaultPageSections(),
  updatedAt: 0,
};

export function createEmptyMediaSlot(): PageBlockMediaSlot {
  return {
    assetId: '',
    publicId: '',
    secureUrl: '',
    posterUrl: '',
    resourceType: 'none',
    title: '',
    caption: '',
    focalPosition: 'center',
    objectFit: 'contain',
  };
}

export function createUniqueBlockId(prefix = 'blk'): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function createDefaultPageBlock(
  type: PageBlockType,
  placement: PageBlockPlacement = 'bottom',
  afterElementId?: string
): PageBlock {
  const block = createNewBlock(type, placement);
  if (afterElementId) {
    block.afterElementId = afterElementId;
  }
  return block;
}

export function createNewBlock(
  type: PageBlockType,
  placement: PageBlockPlacement = 'bottom'
): PageBlock {
  const id = createUniqueBlockId('blk');
  switch (type) {
    case 'heading':
      return {
        id,
        type,
        placement,
        kicker: 'SECTION HIGHLIGHT',
        heading: 'Add Your Section Headline Here',
        headingLevel: 'h2',
        align: 'left',
      };
    case 'text':
      return {
        id,
        type,
        placement,
        text: 'Write your explanation, story, or step-by-step details here. Visitors will read this formatted cleanly inside this section.',
        align: 'left',
        tone: 'normal',
      };
    case 'single-media':
      return {
        id,
        type,
        placement,
        media: createEmptyMediaSlot(),
        aspectRatio: 'auto',
        maxWidth: 'full',
      };
    case 'paired-images':
      return {
        id,
        type,
        placement,
        leftMedia: createEmptyMediaSlot(),
        rightMedia: createEmptyMediaSlot(),
        pairedAspectRatio: '4:3',
        pairedCaption: '',
      };
    case 'countdown':
      return {
        id,
        type,
        placement,
        countdownHeading: 'LIMITED-TIME OFFER ENDS IN:',
        countdownNote:
          'This timer stays synchronized with the active visitor introductory offer.',
      };
    case 'cta':
      return {
        id,
        type,
        placement,
        ctaLabel: 'GET ACCESS NOW',
        ctaMode: 'whatsapp',
        ctaHref: '',
        ctaStyle: 'accent',
        align: 'left',
      };
    case 'bullet-list':
      return {
        id,
        type,
        placement,
        listStyle: 'check',
        items: [
          'First clear benefit or key takeaway',
          'Second clear benefit or detail',
          'Third clear point for visitors',
        ],
      };
    case 'spacer':
      return {
        id,
        type,
        placement,
        showDivider: true,
        spacerSize: 'md',
      };
  }
}

export type CustomSectionTemplateKey =
  | 'blank'
  | 'writeup-paired-images'
  | 'single-media-spotlight'
  | 'cta-feature-banner';

export function createCustomSection(
  template: CustomSectionTemplateKey,
  order: number,
  paletteId = 'midnight-navy-lime'
): PageSectionConfig {
  const rand = Math.random().toString(36).slice(2, 6);
  const sectionId = `custom-sec-${Date.now().toString(36)}-${rand}`;
  const palette = getPresetPalette(paletteId);

  let title = 'Custom Section';
  let blocks: PageBlock[] = [];

  if (template === 'writeup-paired-images') {
    title = 'Write-Up & Paired Visuals';
    blocks = [
      {
        ...createNewBlock('heading', 'top'),
        kicker: 'FEATURED BREAKDOWN',
        heading: 'See How It Works Side by Side',
      },
      {
        ...createNewBlock('text', 'top'),
        text: 'Add your write-up here and pair two comparison images below that remain side-by-side even on mobile phones.',
      },
      createNewBlock('paired-images', 'top'),
    ];
  } else if (template === 'single-media-spotlight') {
    title = 'Media Spotlight Section';
    blocks = [
      {
        ...createNewBlock('heading', 'top'),
        kicker: 'VISUAL SPOTLIGHT',
        heading: 'Watch or Inspect This Highlight',
      },
      createNewBlock('single-media', 'top'),
      createNewBlock('text', 'top'),
    ];
  } else if (template === 'cta-feature-banner') {
    title = 'Offer & Action Section';
    blocks = [
      {
        ...createNewBlock('heading', 'top'),
        kicker: 'READY TO START',
        heading: 'Take the Next Step Today',
        align: 'center',
      },
      {
        ...createNewBlock('text', 'top'),
        text: 'Summarize your offer or reminder here before your visitor taps the button below.',
        align: 'center',
      },
      {
        ...createNewBlock('cta', 'top'),
        ctaLabel: 'GET ACCESS NOW',
        ctaMode: 'whatsapp',
        align: 'center',
      },
    ];
  } else {
    blocks = [
      createNewBlock('heading', 'top'),
      createNewBlock('text', 'top'),
    ];
  }

  return {
    sectionId,
    kind: 'custom',
    title,
    anchorLabel: title,
    order,
    visible: true,
    isPublic: true,
    padding: 'normal',
    palette,
    hiddenElements: [],
    blocks,
    updatedAt: Date.now(),
  };
}

export function isPaletteCustomized(section: PageSectionConfig): boolean {
  if (section.kind === 'custom') return true;
  const def = BUILTIN_SECTION_ELEMENT_DEFS[section.sectionId as BuiltInPublicSectionId];
  if (!def) return true;
  const baseline = getPresetPalette(def.defaultPaletteId);
  return (
    section.palette.presetId !== baseline.presetId ||
    section.palette.background.toLowerCase() !== baseline.background.toLowerCase() ||
    section.palette.surface.toLowerCase() !== baseline.surface.toLowerCase() ||
    section.palette.text.toLowerCase() !== baseline.text.toLowerCase() ||
    section.palette.mutedText.toLowerCase() !== baseline.mutedText.toLowerCase() ||
    section.palette.accent.toLowerCase() !== baseline.accent.toLowerCase() ||
    section.palette.accentText.toLowerCase() !== baseline.accentText.toLowerCase() ||
    section.palette.borderColor.toLowerCase() !== baseline.borderColor.toLowerCase()
  );
}

const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;
const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

function sanitizeHex(val: unknown, fallback: string): string {
  if (typeof val === 'string' && HEX_COLOR_REGEX.test(val.trim())) {
    return val.trim().toUpperCase();
  }
  return fallback;
}

function sanitizeMediaSlot(raw: unknown): PageBlockMediaSlot {
  const rec = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const secureUrl =
    typeof rec.secureUrl === 'string' && rec.secureUrl.startsWith('https://')
      ? rec.secureUrl.slice(0, 1000)
      : '';
  const posterUrl =
    typeof rec.posterUrl === 'string' && rec.posterUrl.startsWith('https://')
      ? rec.posterUrl.slice(0, 1000)
      : '';
  const resourceType =
    rec.resourceType === 'image' || rec.resourceType === 'video'
      ? rec.resourceType
      : secureUrl
      ? 'image'
      : 'none';

  return {
    assetId: typeof rec.assetId === 'string' ? rec.assetId.slice(0, 128) : '',
    publicId: typeof rec.publicId === 'string' ? rec.publicId.slice(0, 300) : '',
    secureUrl,
    posterUrl,
    resourceType: secureUrl ? resourceType : 'none',
    title: typeof rec.title === 'string' ? rec.title.slice(0, 160) : '',
    caption: typeof rec.caption === 'string' ? rec.caption.slice(0, 400) : '',
    focalPosition:
      rec.focalPosition === 'top' ||
      rec.focalPosition === 'top-center' ||
      rec.focalPosition === 'bottom' ||
      rec.focalPosition === 'left' ||
      rec.focalPosition === 'right'
        ? rec.focalPosition
        : 'center',
    objectFit: rec.objectFit === 'cover' ? 'cover' : 'contain',
  };
}

export function sanitizePageBlock(raw: unknown): PageBlock | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const validTypes: PageBlockType[] = [
    'heading',
    'text',
    'single-media',
    'paired-images',
    'countdown',
    'cta',
    'bullet-list',
    'spacer',
  ];
  const type = validTypes.includes(r.type as PageBlockType)
    ? (r.type as PageBlockType)
    : null;
  if (!type) return null;

  const id =
    typeof r.id === 'string' && SAFE_ID_REGEX.test(r.id)
      ? r.id
      : createUniqueBlockId('blk');
  const placement: PageBlockPlacement =
    r.placement === 'top' || r.placement === 'inline' ? r.placement : 'bottom';

  const block: PageBlock = { id, type, placement };
  if (
    r.spaceAfter === 'tight' ||
    r.spaceAfter === 'normal' ||
    r.spaceAfter === 'relaxed' ||
    r.spaceAfter === 'spacious'
  ) {
    block.spaceAfter = r.spaceAfter;
  }
  if (
    placement === 'inline' &&
    typeof r.afterElementId === 'string' &&
    SAFE_ID_REGEX.test(r.afterElementId)
  ) {
    block.afterElementId = r.afterElementId;
  }

  const sanitizeAttachedFields = () => {
    if (r.attachedMedia && typeof r.attachedMedia === 'object') {
      block.attachedMedia = sanitizeMediaSlot(r.attachedMedia);
      block.mediaLayout =
        r.mediaLayout === 'above' ||
        r.mediaLayout === 'left' ||
        r.mediaLayout === 'right'
          ? r.mediaLayout
          : 'below';
      block.mediaAspectRatio =
        r.mediaAspectRatio === '16:9' ||
        r.mediaAspectRatio === '4:3' ||
        r.mediaAspectRatio === '1:1' ||
        r.mediaAspectRatio === '9:16' ||
        r.mediaAspectRatio === 'auto'
          ? r.mediaAspectRatio
          : 'auto';
    }
  };

  if (type === 'heading') {
    block.kicker = typeof r.kicker === 'string' ? r.kicker.slice(0, 120) : '';
    block.heading =
      typeof r.heading === 'string' ? r.heading.slice(0, 300) : 'Section Heading';
    block.headingLevel = r.headingLevel === 'h3' ? 'h3' : 'h2';
    block.align = r.align === 'center' ? 'center' : 'left';
    sanitizeAttachedFields();
  } else if (type === 'text') {
    block.text = typeof r.text === 'string' ? r.text.slice(0, 4000) : '';
    block.align = r.align === 'center' ? 'center' : 'left';
    block.tone =
      r.tone === 'lead' || r.tone === 'muted' || r.tone === 'highlight-card'
        ? r.tone
        : 'normal';
    sanitizeAttachedFields();
  } else if (type === 'single-media') {
    block.media = sanitizeMediaSlot(r.media);
    block.aspectRatio =
      r.aspectRatio === '16:9' ||
      r.aspectRatio === '4:3' ||
      r.aspectRatio === '1:1' ||
      r.aspectRatio === '9:16' ||
      r.aspectRatio === 'auto'
        ? r.aspectRatio
        : 'auto';
    block.maxWidth =
      r.maxWidth === 'medium' || r.maxWidth === 'large' ? r.maxWidth : 'full';
  } else if (type === 'paired-images') {
    block.leftMedia = sanitizeMediaSlot(r.leftMedia);
    block.rightMedia = sanitizeMediaSlot(r.rightMedia);
    block.pairedAspectRatio =
      r.pairedAspectRatio === '16:9' ||
      r.pairedAspectRatio === '1:1' ||
      r.pairedAspectRatio === '9:16'
        ? r.pairedAspectRatio
        : '4:3';
    block.pairedCaption =
      typeof r.pairedCaption === 'string' ? r.pairedCaption.slice(0, 400) : '';
  } else if (type === 'countdown') {
    block.countdownHeading =
      typeof r.countdownHeading === 'string'
        ? r.countdownHeading.slice(0, 120)
        : 'OFFER ENDS IN:';
    block.countdownNote =
      typeof r.countdownNote === 'string' ? r.countdownNote.slice(0, 300) : '';
  } else if (type === 'cta') {
    block.ctaLabel =
      typeof r.ctaLabel === 'string'
        ? r.ctaLabel.slice(0, 80)
        : 'GET ACCESS NOW';
    block.ctaMode =
      r.ctaMode === 'section' || r.ctaMode === 'url' ? r.ctaMode : 'whatsapp';
    block.ctaHref =
      typeof r.ctaHref === 'string' ? r.ctaHref.slice(0, 500) : '';
    block.ctaStyle =
      r.ctaStyle === 'surface' || r.ctaStyle === 'outline'
        ? r.ctaStyle
        : 'accent';
    block.align = r.align === 'center' ? 'center' : 'left';
  } else if (type === 'bullet-list') {
    block.listStyle = r.listStyle === 'numbered' ? 'numbered' : 'check';
    block.items = Array.isArray(r.items)
      ? r.items
          .filter((item): item is string => typeof item === 'string')
          .map((item) => item.slice(0, 300))
          .slice(0, 20)
      : [];
  } else if (type === 'spacer') {
    block.showDivider = r.showDivider !== false;
    block.spacerSize =
      r.spacerSize === 'sm' || r.spacerSize === 'lg' ? r.spacerSize : 'md';
  }

  if (
    r.s3Kind === 'copy-ref' ||
    r.s3Kind === 'frustration-card' ||
    r.s3Kind === 'slot-media' ||
    r.s3Kind === 'closing-cta'
  ) {
    block.s3Kind = r.s3Kind;
  }
  if (typeof r.s3Key === 'string' && SAFE_ID_REGEX.test(r.s3Key)) {
    block.s3Key = r.s3Key;
  }
  const validS3Variants = new Set([
    'kicker',
    'headline',
    'intro-lead',
    'intro-turn',
    'intro-closing',
    'eyebrow',
    'subheadline',
    'name-role',
    'achievements',
    'closing-subtext',
    'body',
  ]);
  if (typeof r.s3Variant === 'string' && validS3Variants.has(r.s3Variant)) {
    block.s3Variant = r.s3Variant as PageBlock['s3Variant'];
  }

  return block;
}

export function sanitizePageSectionConfig(
  raw: unknown,
  fallbackOrder = 0
): PageSectionConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const sectionId =
    typeof r.sectionId === 'string' && SAFE_ID_REGEX.test(r.sectionId)
      ? r.sectionId
      : '';
  if (!sectionId) return null;

  const isBuiltIn = (PUBLIC_SECTION_ORDER as readonly string[]).includes(sectionId);
  const kind: 'builtin' | 'custom' = isBuiltIn ? 'builtin' : 'custom';

  const builtinDef = isBuiltIn
    ? BUILTIN_SECTION_ELEMENT_DEFS[sectionId as BuiltInPublicSectionId]
    : null;
  const basePalette = getPresetPalette(
    builtinDef?.defaultPaletteId || 'midnight-navy-lime'
  );
  const rawPalette =
    r.palette && typeof r.palette === 'object'
      ? (r.palette as Record<string, unknown>)
      : {};

  const palette: SectionColorPalette = {
    presetId:
      typeof rawPalette.presetId === 'string' && SAFE_ID_REGEX.test(rawPalette.presetId)
        ? rawPalette.presetId
        : 'custom',
    background: sanitizeHex(rawPalette.background, basePalette.background),
    surface: sanitizeHex(rawPalette.surface, basePalette.surface),
    text: sanitizeHex(rawPalette.text, basePalette.text),
    mutedText: sanitizeHex(rawPalette.mutedText, basePalette.mutedText),
    accent: sanitizeHex(rawPalette.accent, basePalette.accent),
    accentText: sanitizeHex(rawPalette.accentText, basePalette.accentText),
    borderColor: sanitizeHex(rawPalette.borderColor, basePalette.borderColor),
  };

  const title =
    typeof r.title === 'string' && r.title.trim()
      ? r.title.trim().slice(0, 120)
      : builtinDef?.title || 'Custom Section';

  const anchorLabel =
    typeof r.anchorLabel === 'string' && r.anchorLabel.trim()
      ? r.anchorLabel.trim().slice(0, 48)
      : title.slice(0, 48);

  const hiddenElements = Array.isArray(r.hiddenElements)
    ? Array.from(
        new Set(
          r.hiddenElements.filter(
            (el): el is string => typeof el === 'string' && SAFE_ID_REGEX.test(el)
          )
        )
      ).slice(0, MAX_HIDDEN_ELEMENTS_PER_SECTION)
    : [];

  const blocks = Array.isArray(r.blocks)
    ? r.blocks
        .map((blk) => sanitizePageBlock(blk))
        .filter((blk): blk is PageBlock => blk !== null)
        .slice(0, MAX_BLOCKS_PER_SECTION)
    : [];

  return {
    sectionId,
    kind,
    title,
    anchorLabel,
    order:
      typeof r.order === 'number' && Number.isFinite(r.order)
        ? Math.max(0, Math.min(500, Math.round(r.order)))
        : fallbackOrder,
    visible: r.visible !== false,
    isPublic: true,
    padding:
      r.padding === 'compact' || r.padding === 'spacious' ? r.padding : 'normal',
    palette,
    hiddenElements,
    blocks,
    updatedAt:
      typeof r.updatedAt === 'number' && Number.isFinite(r.updatedAt)
        ? r.updatedAt
        : Date.now(),
  };
}

/**
 * Merges persisted section records with canonical built-in sections so new
 * built-in sections are never lost even when saved layouts exist, and sorts
 * everything strictly by ascending `order`.
 */
const TESTIMONIAL_TELEGRAM_SWAP_EPOCH_MS = 1797722900000;
const TELEGRAM_AFTER_PROOFS_EPOCH_MS = 1798026000000;

export function resolvePageSections(
  savedSections?: PageSectionConfig[] | null
): PageSectionConfig[] {
  const defaults = createDefaultPageSections();
  if (!savedSections || savedSections.length === 0) {
    return defaults;
  }

  const savedById = new Map<string, PageSectionConfig>();
  savedSections.forEach((sec, idx) => {
    const clean = sanitizePageSectionConfig(sec, idx);
    if (clean) {
      savedById.set(clean.sectionId, clean);
    }
  });

  const savedTestimonials = savedById.get('student-testimonials');
  const savedTelegram = savedById.get('telegram-community-proof');
  if (
    savedTestimonials &&
    savedTelegram &&
    savedTestimonials.order === 6 &&
    savedTelegram.order === 7 &&
    (savedTestimonials.updatedAt ?? 0) < TESTIMONIAL_TELEGRAM_SWAP_EPOCH_MS &&
    (savedTelegram.updatedAt ?? 0) < TESTIMONIAL_TELEGRAM_SWAP_EPOCH_MS
  ) {
    savedById.set('telegram-community-proof', {
      ...savedTelegram,
      order: 6,
    });
    savedById.set('student-testimonials', {
      ...savedTestimonials,
      order: 7,
    });
  }

  const mergedBuiltIns = defaults.map((def) => {
    const override = savedById.get(def.sectionId);
    return override ? { ...def, ...override, kind: 'builtin' as const } : def;
  });

  const customSections = Array.from(savedById.values()).filter(
    (sec) => sec.kind === 'custom'
  );

  const ordered = [...mergedBuiltIns, ...customSections].sort(
    (a, b) => a.order - b.order
  );

  const savedIntro = savedById.get('introducing-weekly-ai-tools');
  const shouldMoveTelegramAfterProofs =
    savedTelegram &&
    (savedTelegram.updatedAt ?? 0) < TELEGRAM_AFTER_PROOFS_EPOCH_MS &&
    (!savedIntro || (savedIntro.updatedAt ?? 0) < TELEGRAM_AFTER_PROOFS_EPOCH_MS);

  if (shouldMoveTelegramAfterProofs) {
    const tgIdx = ordered.findIndex(
      (s) => s.sectionId === 'telegram-community-proof'
    );
    const introIdx = ordered.findIndex(
      (s) => s.sectionId === 'introducing-weekly-ai-tools'
    );
    if (tgIdx >= 0 && introIdx >= 0 && tgIdx !== introIdx + 1) {
      const [tgSec] = ordered.splice(tgIdx, 1);
      const nextIntroIdx = ordered.findIndex(
        (s) => s.sectionId === 'introducing-weekly-ai-tools'
      );
      ordered.splice(nextIntroIdx + 1, 0, tgSec);
    }
  }

  return ordered.map((sec, idx) => ({ ...sec, order: idx }));
}

export function validatePageLayoutPayload(raw: unknown): {
  valid: boolean;
  errors: string[];
  sanitized: PageLayoutPayload;
} {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return {
      valid: false,
      errors: ['Layout payload must be a JSON object.'],
      sanitized: DEFAULT_PAGE_LAYOUT_PAYLOAD,
    };
  }

  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.sections)) {
    return {
      valid: false,
      errors: ['Payload must include a sections array.'],
      sanitized: DEFAULT_PAGE_LAYOUT_PAYLOAD,
    };
  }

  if (obj.sections.length > MAX_PAGE_SECTIONS) {
    errors.push(`Maximum ${MAX_PAGE_SECTIONS} sections allowed.`);
  }

  const cleanedList: PageSectionConfig[] = [];
  const seenIds = new Set<string>();
  obj.sections.slice(0, MAX_PAGE_SECTIONS).forEach((item, idx) => {
    const clean = sanitizePageSectionConfig(item, idx);
    if (!clean) {
      errors.push(`Section at index ${idx} is invalid.`);
      return;
    }
    if (seenIds.has(clean.sectionId)) {
      errors.push(`Duplicate sectionId "${clean.sectionId}".`);
      return;
    }
    seenIds.add(clean.sectionId);
    cleanedList.push(clean);
  });

  const updatedAt =
    typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt)
      ? obj.updatedAt
      : Date.now();

  return {
    valid: errors.length === 0,
    errors,
    sanitized: {
      sections: resolvePageSections(cleanedList),
      updatedAt,
    },
  };
}

export function loadInitialPageLayoutPayload(): PageLayoutPayload {
  if (typeof window === 'undefined') {
    return DEFAULT_PAGE_LAYOUT_PAYLOAD;
  }
  try {
    const raw = window.localStorage.getItem(PAGE_LAYOUT_LOCAL_STORAGE_KEY);
    if (!raw) return DEFAULT_PAGE_LAYOUT_PAYLOAD;
    const parsed = JSON.parse(raw);
    const { sanitized } = validatePageLayoutPayload(parsed);
    return sanitized;
  } catch {
    return DEFAULT_PAGE_LAYOUT_PAYLOAD;
  }
}

export function saveLocalPageLayoutPayload(payload: PageLayoutPayload): void {
  if (typeof window === 'undefined') return;
  try {
    const clean = {
      sections: resolvePageSections(payload.sections),
      updatedAt: payload.updatedAt || Date.now(),
    };
    window.localStorage.setItem(
      PAGE_LAYOUT_LOCAL_STORAGE_KEY,
      JSON.stringify(clean)
    );
    window.dispatchEvent(new CustomEvent(PAGE_LAYOUT_UPDATED_EVENT));
  } catch {
    // ignore storage quota errors
  }
}

export interface BuiltInSectionStyling {
  hidden: Set<string>;
  isPaletteCustom: boolean;
  paletteStyle?: Record<string, string>;
  paddingClass: string;
}

export function getBuiltInSectionStyling(
  section?: PageSectionConfig | null
): BuiltInSectionStyling {
  if (!section) {
    return {
      hidden: new Set(),
      isPaletteCustom: false,
      paletteStyle: undefined,
      paddingClass: '',
    };
  }
  const customized = isPaletteCustomized(section);
  return {
    hidden: new Set(section.hiddenElements || []),
    isPaletteCustom: customized,
    paletteStyle: customized
      ? {
          '--pb-bg': section.palette.background,
          '--pb-surface': section.palette.surface,
          '--pb-text': section.palette.text,
          '--pb-muted': section.palette.mutedText,
          '--pb-accent': section.palette.accent,
          '--pb-accent-text': section.palette.accentText,
          '--pb-border': section.palette.borderColor,
        }
      : undefined,
    paddingClass:
      section.padding === 'compact'
        ? '!py-10 sm:!py-14'
        : section.padding === 'spacious'
          ? '!py-20 sm:!py-32'
          : '',
  };
}

export function insertPageBlockInSection(
  sections: PageSectionConfig[],
  sectionId: string,
  newBlock: PageBlock,
  afterBlockId?: string | null
): PageSectionConfig[] {
  return sections.map((sec) => {
    if (sec.sectionId !== sectionId) return sec;
    if (sec.blocks.length >= MAX_BLOCKS_PER_SECTION) return sec;
    const nextBlocks = [...sec.blocks];
    if (afterBlockId) {
      const idx = nextBlocks.findIndex((b) => b.id === afterBlockId);
      if (idx !== -1) {
        nextBlocks.splice(idx + 1, 0, newBlock);
        return { ...sec, blocks: nextBlocks, updatedAt: Date.now() };
      }
    }
    nextBlocks.push(newBlock);
    return { ...sec, blocks: nextBlocks, updatedAt: Date.now() };
  });
}

export function updatePageBlockInSection(
  sections: PageSectionConfig[],
  sectionId: string,
  blockId: string,
  patch: Partial<PageBlock>
): PageSectionConfig[] {
  return sections.map((sec) => {
    if (sec.sectionId !== sectionId) return sec;
    return {
      ...sec,
      blocks: sec.blocks.map((blk) =>
        blk.id === blockId ? { ...blk, ...patch } : blk
      ),
      updatedAt: Date.now(),
    };
  });
}

export function movePageBlockInSection(
  sections: PageSectionConfig[],
  sectionId: string,
  blockId: string,
  direction: 'up' | 'down'
): PageSectionConfig[] {
  return sections.map((sec) => {
    if (sec.sectionId !== sectionId) return sec;
    const idx = sec.blocks.findIndex((b) => b.id === blockId);
    if (idx === -1) return sec;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= sec.blocks.length) return sec;
    const nextBlocks = [...sec.blocks];
    const [moved] = nextBlocks.splice(idx, 1);
    nextBlocks.splice(targetIdx, 0, moved);
    return { ...sec, blocks: nextBlocks, updatedAt: Date.now() };
  });
}

export function reorderPageBlocksInSection(
  sections: PageSectionConfig[],
  sectionId: string,
  sourceBlockId: string,
  targetBlockId: string
): PageSectionConfig[] {
  if (sourceBlockId === targetBlockId) return sections;
  return sections.map((sec) => {
    if (sec.sectionId !== sectionId) return sec;
    const fromIdx = sec.blocks.findIndex((b) => b.id === sourceBlockId);
    const toIdx = sec.blocks.findIndex((b) => b.id === targetBlockId);
    if (fromIdx === -1 || toIdx === -1) return sec;
    const nextBlocks = [...sec.blocks];
    const [moved] = nextBlocks.splice(fromIdx, 1);
    nextBlocks.splice(toIdx, 0, moved);
    return { ...sec, blocks: nextBlocks, updatedAt: Date.now() };
  });
}

export function duplicatePageBlockInSection(
  sections: PageSectionConfig[],
  sectionId: string,
  blockId: string
): PageSectionConfig[] {
  return sections.map((sec) => {
    if (sec.sectionId !== sectionId) return sec;
    if (sec.blocks.length >= MAX_BLOCKS_PER_SECTION) return sec;
    const idx = sec.blocks.findIndex((b) => b.id === blockId);
    if (idx === -1) return sec;
    const orig = sec.blocks[idx];
    const cloned: PageBlock = {
      ...orig,
      id: createUniqueBlockId('blk'),
      attachedMedia: orig.attachedMedia ? { ...orig.attachedMedia } : undefined,
      media: orig.media ? { ...orig.media } : undefined,
      leftMedia: orig.leftMedia ? { ...orig.leftMedia } : undefined,
      rightMedia: orig.rightMedia ? { ...orig.rightMedia } : undefined,
      items: orig.items ? [...orig.items] : undefined,
    };
    const nextBlocks = [...sec.blocks];
    nextBlocks.splice(idx + 1, 0, cloned);
    return { ...sec, blocks: nextBlocks, updatedAt: Date.now() };
  });
}

export function deletePageBlockInSection(
  sections: PageSectionConfig[],
  sectionId: string,
  blockId: string
): PageSectionConfig[] {
  return sections.map((sec) => {
    if (sec.sectionId !== sectionId) return sec;
    return {
      ...sec,
      blocks: sec.blocks.filter((b) => b.id !== blockId),
      updatedAt: Date.now(),
    };
  });
}

export function insertPageBlockMediaAtCursor(
  sections: PageSectionConfig[],
  sectionId: string,
  blockId: string,
  cursorOffset: number,
  currentText?: string
): { nextSections: PageSectionConfig[]; insertedMediaBlock: PageBlock | null } {
  let insertedMediaBlock: PageBlock | null = null;
  const nextSections = sections.map((sec) => {
    if (sec.sectionId !== sectionId) return sec;
    if (sec.blocks.length >= MAX_BLOCKS_PER_SECTION) return sec;
    const idx = sec.blocks.findIndex((b) => b.id === blockId);
    if (idx === -1) return sec;

    const target = sec.blocks[idx];
    const mediaBlk = createDefaultPageBlock(
      'single-media',
      target.placement,
      target.afterElementId
    );
    insertedMediaBlock = mediaBlk;
    const nextBlocks = [...sec.blocks];

    if (target.type === 'text') {
      const rawText = currentText ?? target.text ?? '';
      const split = splitTextAtCursorForMedia(rawText, cursorOffset);

      if (split.position === 'before') {
        if (split.after !== target.text) {
          nextBlocks[idx] = { ...target, text: split.after };
        }
        nextBlocks.splice(idx, 0, mediaBlk);
        return { ...sec, blocks: nextBlocks, updatedAt: Date.now() };
      }

      if (split.position === 'after') {
        nextBlocks[idx] = { ...target, text: split.before };
        nextBlocks.splice(idx + 1, 0, mediaBlk);
        return { ...sec, blocks: nextBlocks, updatedAt: Date.now() };
      }

      if (sec.blocks.length + 2 > MAX_BLOCKS_PER_SECTION) {
        nextBlocks[idx] = { ...target, text: rawText };
        nextBlocks.splice(idx + 1, 0, mediaBlk);
        return { ...sec, blocks: nextBlocks, updatedAt: Date.now() };
      }

      const tailBlk = createDefaultPageBlock(
        'text',
        target.placement,
        target.afterElementId
      );
      tailBlk.text = split.after;
      tailBlk.align = target.align;
      tailBlk.tone = target.tone;
      if (target.spaceAfter) tailBlk.spaceAfter = target.spaceAfter;

      nextBlocks[idx] = { ...target, text: split.before };
      nextBlocks.splice(idx + 1, 0, mediaBlk, tailBlk);
      return { ...sec, blocks: nextBlocks, updatedAt: Date.now() };
    }

    // Heading or non-text block: insert before if cursor is at start, else immediately after
    const textForCheck =
      currentText ?? (target.type === 'heading' ? target.heading || '' : '');
    const split = splitTextAtCursorForMedia(textForCheck, cursorOffset);
    const insertIdx = split.position === 'before' ? idx : idx + 1;
    nextBlocks.splice(insertIdx, 0, mediaBlk);
    return { ...sec, blocks: nextBlocks, updatedAt: Date.now() };
  });

  return { nextSections, insertedMediaBlock };
}

export function movePageSectionOrder(
  sections: PageSectionConfig[],
  sectionId: string,
  direction: 'up' | 'down'
): PageSectionConfig[] {
  const ordered = [...sections].sort((a, b) => a.order - b.order);
  const idx = ordered.findIndex((s) => s.sectionId === sectionId);
  if (idx === -1) return sections;
  const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= ordered.length) return sections;
  const [moved] = ordered.splice(idx, 1);
  ordered.splice(targetIdx, 0, moved);
  return ordered.map((s, order) => ({ ...s, order, updatedAt: Date.now() }));
}

export function reorderPageSectionByIds(
  sections: PageSectionConfig[],
  sourceSectionId: string,
  targetSectionId: string
): PageSectionConfig[] {
  if (sourceSectionId === targetSectionId) return sections;
  const ordered = [...sections].sort((a, b) => a.order - b.order);
  const fromIdx = ordered.findIndex((s) => s.sectionId === sourceSectionId);
  const toIdx = ordered.findIndex((s) => s.sectionId === targetSectionId);
  if (fromIdx === -1 || toIdx === -1) return sections;
  const [moved] = ordered.splice(fromIdx, 1);
  ordered.splice(toIdx, 0, moved);
  return ordered.map((s, order) => ({ ...s, order, updatedAt: Date.now() }));
}


