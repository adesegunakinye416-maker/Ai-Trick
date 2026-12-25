export const MEDIA_CATEGORIES = [
  'Hero Video',
  'Hero Poster',
  'AI Discovery Images',
  'AI Video Examples',
  'AI Image Examples',
  'Animation Examples',
  'AI Advertisement Examples',
  'Telegram Screenshots',
  'Student Feedback',
  'Student Creations',
  'General Website Media',
] as const;

export type MediaCategory = (typeof MEDIA_CATEGORIES)[number];

export const ADMIN_NAV_SECTIONS = [
  {
    id: 'overview',
    label: 'Overview',
    shortLabel: 'Overview',
    description: 'Platform metrics, storage overview, recent uploads, and quick section jump links',
  },
  {
    id: 'page-builder',
    label: 'Page Builder',
    shortLabel: 'Builder',
    description: 'Drag-and-drop sections, color palettes, countdown/element toggles, single & paired mobile images anywhere',
  },
  {
    id: 'hero-section',
    label: 'Header & Hero',
    shortLabel: 'Hero',
    description: 'Edit navigation header copy, hero headlines, CTA overrides, hero video, and poster thumbnail together',
  },
  {
    id: 'problem-section',
    label: 'Problem Section',
    shortLabel: 'Problem',
    description: 'Edit the Problem intro, closing banner, and all 6 Roadblock Cards with their background images side-by-side',
  },
  {
    id: 'solution-section',
    label: 'Solution Section',
    shortLabel: 'Solution',
    description: 'Edit the Solution intro, Weekly Discovery copy, and the 4 AI Resource Cards right beside their visuals',
  },
  {
    id: 'testimonials-and-proof',
    label: 'Showcase & Proofs',
    shortLabel: 'Showcase',
    description: 'Edit What AI Can Create showcase visuals, the image after "04 · Characters & Animation", and Telegram previews',
  },
  {
    id: 'student-proof-manager',
    label: 'Student Proof Manager',
    shortLabel: 'Proof Mgr',
    description: 'Upload, edit, categorise, reorder, publish, and unpublish Student Creations, Testimonials, and Telegram Proof',
  },
  {
    id: 'pricing-faq-footer',
    label: 'Pricing, FAQ & Footer',
    shortLabel: 'Pricing & FAQ',
    description: 'Edit Pricing card highlights, Membership benefits, Join steps, FAQ questions, Swipe Images Below FAQ, Final CTA, and Footer copy',
  },
  {
    id: 'offer-management',
    label: 'Offer Management',
    shortLabel: 'Offers',
    description: 'Evergreen countdown rules, recovery timer settings, funnel analytics, and payment confirmations',
  },
  {
    id: 'course-notifications',
    label: 'Access Notifications',
    shortLabel: 'Notifications',
    description: 'Floating course-access social-proof notifications, recipient names, interval, and live preview',
  },
  {
    id: 'media-library',
    label: 'Media Library',
    shortLabel: 'Library',
    description: 'Upload, preview, crop, filter, replace, and organize Cloudinary images and videos',
  },
  {
    id: 'cloudinary-settings',
    label: 'Cloudinary Settings',
    shortLabel: 'Cloudinary',
    description: 'Server connection status, configured cloud name, and environment credential checklist',
  },
] as const;

export type AdminNavSectionId = (typeof ADMIN_NAV_SECTIONS)[number]['id'];

export type MediaFocalPosition =
  | 'center'
  | 'top'
  | 'top-center'
  | 'bottom'
  | 'left'
  | 'right';

export type MediaObjectFit = 'cover' | 'contain';

export interface MediaAssetRecord {
  id: string;
  publicId: string;
  secureUrl: string;
  resourceType: 'image' | 'video';
  format: string;
  category: MediaCategory;
  title: string;
  altText: string;
  width: number;
  height: number;
  bytes: number;
  uploadedByUid: string;
  isPublic: boolean;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface SectionSlotDefinition {
  slotId: string;
  sectionId: string;
  sectionName: string;
  slotLabel: string;
  expectedType: 'image' | 'video' | 'any';
  recommendedCategory: MediaCategory;
  defaultOrder: number;
  aspectRatio: 'auto' | '16:9' | '4:3' | '1:1' | '9:16';
  subGroup?: string;
  isDynamic?: boolean;
}

export interface SectionAssignmentRecord {
  slotId: string;
  sectionId: string;
  sectionName: string;
  slotLabel: string;
  expectedType: 'image' | 'video' | 'any';
  recommendedCategory: MediaCategory;
  assignedAssetId: string;
  publicId: string;
  secureUrl: string;
  posterUrl: string;
  resourceType: 'image' | 'video' | 'none';
  assetTitle: string;
  visible: boolean;
  displayOrder: number;
  updatedByUid: string;
  focalPosition?: MediaFocalPosition;
  objectFit?: MediaObjectFit;
  altText?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

/**
 * Canonical registry of all landing page media slots that can be assigned from the Admin Dashboard.
 */
export const LANDING_PAGE_MEDIA_SLOTS: SectionSlotDefinition[] = [
  // Hero Section
  {
    slotId: 'hero-primary-video',
    sectionId: 'hero',
    sectionName: 'Hero Section',
    slotLabel: 'Hero Primary Video / Visual',
    expectedType: 'any',
    recommendedCategory: 'Hero Video',
    defaultOrder: 1,
    aspectRatio: '16:9',
    subGroup: 'Hero Video & Poster',
  },
  {
    slotId: 'hero-poster-image',
    sectionId: 'hero',
    sectionName: 'Hero Section',
    slotLabel: 'Hero Video Poster Thumbnail',
    expectedType: 'image',
    recommendedCategory: 'Hero Poster',
    defaultOrder: 2,
    aspectRatio: '16:9',
    subGroup: 'Hero Video & Poster',
  },

  // 0. The Problem / Roadblocks (6 Full-Background Visual Cards)
  {
    slotId: 'problem-roadblock-1',
    sectionId: 'the-problem',
    sectionName: 'Problem & Roadblocks (6 Full-Background Cards)',
    slotLabel: 'Roadblock 01 Background — Running out of credits',
    expectedType: 'any',
    recommendedCategory: 'AI Discovery Images',
    defaultOrder: 1,
    aspectRatio: '16:9',
    subGroup: 'Problem Roadblock Background Cards',
  },
  {
    slotId: 'problem-roadblock-2',
    sectionId: 'the-problem',
    sectionName: 'Problem & Roadblocks (6 Full-Background Cards)',
    slotLabel: 'Roadblock 02 Background — Tools giving almost nothing for free',
    expectedType: 'any',
    recommendedCategory: 'AI Discovery Images',
    defaultOrder: 2,
    aspectRatio: '16:9',
    subGroup: 'Problem Roadblock Background Cards',
  },
  {
    slotId: 'problem-roadblock-3',
    sectionId: 'the-problem',
    sectionName: 'Problem & Roadblocks (6 Full-Background Cards)',
    slotLabel: 'Roadblock 03 Background — Joining multiple video clips together',
    expectedType: 'any',
    recommendedCategory: 'AI Discovery Images',
    defaultOrder: 3,
    aspectRatio: '16:9',
    subGroup: 'Problem Roadblock Background Cards',
  },
  {
    slotId: 'problem-roadblock-4',
    sectionId: 'the-problem',
    sectionName: 'Problem & Roadblocks (6 Full-Background Cards)',
    slotLabel: 'Roadblock 04 Background — Inconsistent AI characters',
    expectedType: 'any',
    recommendedCategory: 'AI Discovery Images',
    defaultOrder: 4,
    aspectRatio: '16:9',
    subGroup: 'Problem Roadblock Background Cards',
  },
  {
    slotId: 'problem-roadblock-5',
    sectionId: 'the-problem',
    sectionName: 'Problem & Roadblocks (6 Full-Background Cards)',
    slotLabel: 'Roadblock 05 Background — Prompts missing the mark',
    expectedType: 'any',
    recommendedCategory: 'AI Discovery Images',
    defaultOrder: 5,
    aspectRatio: '16:9',
    subGroup: 'Problem Roadblock Background Cards',
  },
  {
    slotId: 'problem-roadblock-6',
    sectionId: 'the-problem',
    sectionName: 'Problem & Roadblocks (6 Full-Background Cards)',
    slotLabel: 'Roadblock 06 Background — So many AI tools to choose from',
    expectedType: 'any',
    recommendedCategory: 'AI Discovery Images',
    defaultOrder: 6,
    aspectRatio: '16:9',
    subGroup: 'Problem Roadblock Background Cards',
  },
  {
    slotId: 'owner-brand-image',
    sectionId: 'the-problem',
    sectionName: 'Owner & Brand Introduction (Under Frustration Section)',
    slotLabel: 'Owner & Brand Image 1 (Primary)',
    expectedType: 'any',
    recommendedCategory: 'General Website Media',
    defaultOrder: 7,
    aspectRatio: '4:3',
    subGroup: 'Owner & Brand Story',
  },
  {
    slotId: 'owner-brand-image-2',
    sectionId: 'the-problem',
    sectionName: 'Owner & Brand Introduction (Under Frustration Section)',
    slotLabel: 'Owner & Brand Image 2 (Secondary)',
    expectedType: 'any',
    recommendedCategory: 'General Website Media',
    defaultOrder: 8,
    aspectRatio: '4:3',
    subGroup: 'Owner & Brand Story',
  },
  {
    slotId: 'owner-highlight-image-1',
    sectionId: 'the-problem',
    sectionName: 'Owner & Brand Introduction (Under Frustration Section)',
    slotLabel: 'Wide Achievement Highlight Visual (Below "Over 3,000 students...")',
    expectedType: 'any',
    recommendedCategory: 'General Website Media',
    defaultOrder: 9,
    aspectRatio: '16:9',
    subGroup: 'Owner Achievements Highlights',
  },

  // 1. AI Discovery Showcase (4 cards)
  {
    slotId: 'discovery-card-1',
    sectionId: 'ai-discovery-showcase',
    sectionName: 'AI Discovery Showcase',
    slotLabel: 'Discovery Card 1 — Bring Images to Life',
    expectedType: 'any',
    recommendedCategory: 'AI Discovery Images',
    defaultOrder: 1,
    aspectRatio: '16:9',
    subGroup: 'Discovery Showcase Cards',
  },
  {
    slotId: 'discovery-card-2',
    sectionId: 'ai-discovery-showcase',
    sectionName: 'AI Discovery Showcase',
    slotLabel: 'Discovery Card 2 — Create Cinematic AI Videos',
    expectedType: 'any',
    recommendedCategory: 'AI Video Examples',
    defaultOrder: 2,
    aspectRatio: '4:3',
    subGroup: 'Discovery Showcase Cards',
  },
  {
    slotId: 'discovery-card-3',
    sectionId: 'ai-discovery-showcase',
    sectionName: 'AI Discovery Showcase',
    slotLabel: 'Discovery Card 3 — Make Photos Talk',
    expectedType: 'any',
    recommendedCategory: 'Animation Examples',
    defaultOrder: 3,
    aspectRatio: '4:3',
    subGroup: 'Discovery Showcase Cards',
  },
  {
    slotId: 'discovery-card-4',
    sectionId: 'ai-discovery-showcase',
    sectionName: 'AI Discovery Showcase',
    slotLabel: 'Discovery Card 4 — Create AI Advertisements',
    expectedType: 'any',
    recommendedCategory: 'AI Advertisement Examples',
    defaultOrder: 4,
    aspectRatio: '16:9',
    subGroup: 'Discovery Showcase Cards',
  },

  // 3. Membership Introduction (Smartphone Mockup slots)
  {
    slotId: 'mockup-screen-feed',
    sectionId: 'membership-introduction',
    sectionName: 'Membership Introduction',
    slotLabel: 'Smartphone Mockup — Channel Feed Visual',
    expectedType: 'any',
    recommendedCategory: 'Telegram Screenshots',
    defaultOrder: 1,
    aspectRatio: '9:16',
    subGroup: 'Smartphone Mockup Carousel',
  },
  {
    slotId: 'mockup-screen-tutorial',
    sectionId: 'membership-introduction',
    sectionName: 'Membership Introduction',
    slotLabel: 'Smartphone Mockup — Tutorial Post Visual',
    expectedType: 'any',
    recommendedCategory: 'Telegram Screenshots',
    defaultOrder: 2,
    aspectRatio: '9:16',
    subGroup: 'Smartphone Mockup Carousel',
  },
  {
    slotId: 'mockup-screen-discovery',
    sectionId: 'membership-introduction',
    sectionName: 'Membership Introduction',
    slotLabel: 'Smartphone Mockup — Weekly Discovery Visual',
    expectedType: 'any',
    recommendedCategory: 'Telegram Screenshots',
    defaultOrder: 3,
    aspectRatio: '9:16',
    subGroup: 'Smartphone Mockup Carousel',
  },

  // 3B. Introducing Weekly AI Tools — Before Proof & After Proof Student Screenshot Galleries
  {
    slotId: 'introducing-archive-image-1',
    sectionId: 'introducing-weekly-ai-tools',
    sectionName: 'Introducing Weekly AI Tools',
    slotLabel: 'Before Proof 01 (Student Screenshot)',
    expectedType: 'any',
    recommendedCategory: 'Student Creations',
    defaultOrder: 1,
    aspectRatio: 'auto',
    subGroup: 'Before Proof',
  },
  {
    slotId: 'introducing-archive-image-2',
    sectionId: 'introducing-weekly-ai-tools',
    sectionName: 'Introducing Weekly AI Tools',
    slotLabel: 'After Proof 01 (Student Result)',
    expectedType: 'any',
    recommendedCategory: 'Student Creations',
    defaultOrder: 1,
    aspectRatio: 'auto',
    subGroup: 'After Proof',
  },

  // 4. AI Resource Showcase (4 playable video/media categories)
  {
    slotId: 'resource-ai-video-tools',
    sectionId: 'resource-showcase',
    sectionName: 'AI Resource Showcase',
    slotLabel: 'Resource Category 1 — AI Video Creation (Video Upload)',
    expectedType: 'any',
    recommendedCategory: 'AI Video Examples',
    defaultOrder: 1,
    aspectRatio: '16:9',
    subGroup: 'AI Resource Cards',
  },
  {
    slotId: 'resource-ai-image-generation',
    sectionId: 'resource-showcase',
    sectionName: 'AI Resource Showcase',
    slotLabel: 'Resource Category 2 — AI Image Creation (Video Upload)',
    expectedType: 'any',
    recommendedCategory: 'AI Image Examples',
    defaultOrder: 2,
    aspectRatio: '4:3',
    subGroup: 'AI Resource Cards',
  },
  {
    slotId: 'resource-animation-portraits',
    sectionId: 'resource-showcase',
    sectionName: 'AI Resource Showcase',
    slotLabel: 'Resource Category 3 — Animation & Talking Characters (Video Upload)',
    expectedType: 'any',
    recommendedCategory: 'Animation Examples',
    defaultOrder: 3,
    aspectRatio: '4:3',
    subGroup: 'AI Resource Cards',
  },
  {
    slotId: 'resource-ai-advertisement',
    sectionId: 'resource-showcase',
    sectionName: 'AI Resource Showcase',
    slotLabel: 'Resource Category 4 — AI Advertisements & Creative Content (Video Upload)',
    expectedType: 'any',
    recommendedCategory: 'AI Advertisement Examples',
    defaultOrder: 4,
    aspectRatio: '16:9',
    subGroup: 'AI Resource Cards',
  },

  // 5. Inside the Membership Gallery (4 gallery slots)
  {
    slotId: 'gallery-telegram-posts',
    sectionId: 'inside-telegram-membership',
    sectionName: 'Inside the Membership Gallery',
    slotLabel: 'Gallery Slot 1 — Telegram Posts',
    expectedType: 'any',
    recommendedCategory: 'Telegram Screenshots',
    defaultOrder: 1,
    aspectRatio: '16:9',
    subGroup: 'Channel Visual Gallery',
  },
  {
    slotId: 'gallery-tutorials',
    sectionId: 'inside-telegram-membership',
    sectionName: 'Inside the Membership Gallery',
    slotLabel: 'Gallery Slot 2 — Step-by-Step Tutorials',
    expectedType: 'any',
    recommendedCategory: 'AI Video Examples',
    defaultOrder: 2,
    aspectRatio: '4:3',
    subGroup: 'Channel Visual Gallery',
  },
  {
    slotId: 'gallery-demonstrations',
    sectionId: 'inside-telegram-membership',
    sectionName: 'Inside the Membership Gallery',
    slotLabel: 'Gallery Slot 3 — Tool Demonstrations',
    expectedType: 'any',
    recommendedCategory: 'AI Video Examples',
    defaultOrder: 3,
    aspectRatio: '4:3',
    subGroup: 'Channel Visual Gallery',
  },
  {
    slotId: 'gallery-weekly-discoveries',
    sectionId: 'inside-telegram-membership',
    sectionName: 'Inside the Membership Gallery',
    slotLabel: 'Gallery Slot 4 — Weekly Discoveries',
    expectedType: 'any',
    recommendedCategory: 'General Website Media',
    defaultOrder: 4,
    aspectRatio: '16:9',
    subGroup: 'Channel Visual Gallery',
  },

  // 6. Testimonials and Proof (Block 01: What AI Can Create, Block 02: Member Feedback, Block 03: Telegram Screenshots)
  {
    slotId: 'proof-creation-1',
    sectionId: 'testimonials-and-proof',
    sectionName: 'Testimonials & Proof',
    slotLabel: 'What AI Can Create — 01 Cinema & Storytelling (Featured Video)',
    expectedType: 'any',
    recommendedCategory: 'AI Video Examples',
    defaultOrder: 1,
    aspectRatio: '16:9',
    subGroup: 'Student Creations & Results',
  },
  {
    slotId: 'proof-creation-5',
    sectionId: 'testimonials-and-proof',
    sectionName: 'Testimonials & Proof',
    slotLabel: 'What AI Can Create — 02 Action & Sci-Fi Sequences',
    expectedType: 'any',
    recommendedCategory: 'AI Video Examples',
    defaultOrder: 2,
    aspectRatio: '16:9',
    subGroup: 'Student Creations & Results',
  },
  {
    slotId: 'proof-creation-6',
    sectionId: 'testimonials-and-proof',
    sectionName: 'Testimonials & Proof',
    slotLabel: 'What AI Can Create — 03 Horror & Suspense Scenes',
    expectedType: 'any',
    recommendedCategory: 'AI Video Examples',
    defaultOrder: 3,
    aspectRatio: '16:9',
    subGroup: 'Student Creations & Results',
  },
  {
    slotId: 'proof-creation-4',
    sectionId: 'testimonials-and-proof',
    sectionName: 'Testimonials & Proof',
    slotLabel: 'What AI Can Create — 04 Product Commercials & Brand Adverts',
    expectedType: 'any',
    recommendedCategory: 'AI Advertisement Examples',
    defaultOrder: 4,
    aspectRatio: '16:9',
    subGroup: 'Student Creations & Results',
  },
  {
    slotId: 'proof-creation-3',
    sectionId: 'testimonials-and-proof',
    sectionName: 'Testimonials & Proof',
    slotLabel: 'What AI Can Create — 05 Talking Characters & 3D Animation',
    expectedType: 'any',
    recommendedCategory: 'Animation Examples',
    defaultOrder: 5,
    aspectRatio: '16:9',
    subGroup: 'Student Creations & Results',
  },
  {
    slotId: 'proof-creation-2',
    sectionId: 'testimonials-and-proof',
    sectionName: 'Testimonials & Proof',
    slotLabel: 'What AI Can Create — 06 Photorealistic Scenes & Studio Visuals',
    expectedType: 'any',
    recommendedCategory: 'AI Image Examples',
    defaultOrder: 6,
    aspectRatio: '16:9',
    subGroup: 'Student Creations & Results',
  },
  {
    slotId: 'showcase-characters-feature-image',
    sectionId: 'ai-visual-showcase',
    sectionName: 'What AI Can Create Showcase',
    slotLabel: 'Image Immediately After "04 · Characters & Animation"',
    expectedType: 'any',
    recommendedCategory: 'Animation Examples',
    defaultOrder: 7,
    aspectRatio: '16:9',
    subGroup: 'After 04 · Characters & Animation',
  },
  {
    slotId: 'proof-feedback-1',
    sectionId: 'testimonials-and-proof',
    sectionName: 'Testimonials & Proof',
    slotLabel: 'Member Feedback — Featured Capture',
    expectedType: 'any',
    recommendedCategory: 'Student Feedback',
    defaultOrder: 7,
    aspectRatio: '16:9',
    subGroup: 'Member Feedback',
  },
  {
    slotId: 'proof-feedback-2',
    sectionId: 'testimonials-and-proof',
    sectionName: 'Testimonials & Proof',
    slotLabel: 'Member Feedback — Supporting Capture 1',
    expectedType: 'any',
    recommendedCategory: 'Student Feedback',
    defaultOrder: 8,
    aspectRatio: '4:3',
    subGroup: 'Member Feedback',
  },
  {
    slotId: 'proof-experience-1',
    sectionId: 'testimonials-and-proof',
    sectionName: 'Testimonials & Proof',
    slotLabel: 'Member Feedback — Supporting Capture 2',
    expectedType: 'any',
    recommendedCategory: 'Student Feedback',
    defaultOrder: 9,
    aspectRatio: '4:3',
    subGroup: 'Relevant Member Experiences',
  },
  {
    slotId: 'proof-experience-2',
    sectionId: 'testimonials-and-proof',
    sectionName: 'Testimonials & Proof',
    slotLabel: 'Member Feedback — Supporting Capture 3',
    expectedType: 'any',
    recommendedCategory: 'Student Feedback',
    defaultOrder: 10,
    aspectRatio: '4:3',
    subGroup: 'Relevant Member Experiences',
  },
  {
    slotId: 'proof-telegram-screenshot-1',
    sectionId: 'testimonials-and-proof',
    sectionName: 'Testimonials & Proof',
    slotLabel: 'Telegram Channel Previews — Device Screen 1',
    expectedType: 'any',
    recommendedCategory: 'Telegram Screenshots',
    defaultOrder: 11,
    aspectRatio: '9:16',
    subGroup: 'Telegram Resource Screenshots',
  },
  {
    slotId: 'proof-telegram-screenshot-2',
    sectionId: 'testimonials-and-proof',
    sectionName: 'Testimonials & Proof',
    slotLabel: 'Telegram Channel Previews — Device Screen 2',
    expectedType: 'any',
    recommendedCategory: 'Telegram Screenshots',
    defaultOrder: 12,
    aspectRatio: '9:16',
    subGroup: 'Telegram Resource Screenshots',
  },
  {
    slotId: 'proof-telegram-screenshot-3',
    sectionId: 'testimonials-and-proof',
    sectionName: 'Testimonials & Proof',
    slotLabel: 'Telegram Channel Previews — Device Screen 3',
    expectedType: 'any',
    recommendedCategory: 'Telegram Screenshots',
    defaultOrder: 13,
    aspectRatio: '9:16',
    subGroup: 'Telegram Resource Screenshots',
  },
  // 7. Student Creations & Project Showcase (Student Proof Manager Section A)
  {
    slotId: 'student-creation-1',
    sectionId: 'student-creations',
    sectionName: 'Student Creations Showcase',
    slotLabel: 'Student Creation 01 — AI Video Project',
    expectedType: 'any',
    recommendedCategory: 'Student Creations',
    defaultOrder: 1,
    aspectRatio: '16:9',
    subGroup: 'Student Creations Showcase',
  },
  {
    slotId: 'student-creation-2',
    sectionId: 'student-creations',
    sectionName: 'Student Creations Showcase',
    slotLabel: 'Student Creation 02 — Images & Animations',
    expectedType: 'any',
    recommendedCategory: 'Student Creations',
    defaultOrder: 2,
    aspectRatio: '4:3',
    subGroup: 'Student Creations Showcase',
  },
  {
    slotId: 'student-creation-3',
    sectionId: 'student-creations',
    sectionName: 'Student Creations Showcase',
    slotLabel: 'Student Creation 03 — AI Ads & Creative Projects',
    expectedType: 'any',
    recommendedCategory: 'Student Creations',
    defaultOrder: 3,
    aspectRatio: '16:9',
    subGroup: 'Student Creations Showcase',
  },
  {
    slotId: 'student-creation-4',
    sectionId: 'student-creations',
    sectionName: 'Student Creations Showcase',
    slotLabel: 'Student Creation 04 — Student Project Highlight',
    expectedType: 'any',
    recommendedCategory: 'Student Creations',
    defaultOrder: 4,
    aspectRatio: '4:3',
    subGroup: 'Student Creations Showcase',
  },
  // 8. Extra Bonus — Live AI Creation & Practical Tutorial Classes
  {
    slotId: 'bonus-live-class-1',
    sectionId: 'bonus-live-classes',
    sectionName: 'Extra Bonus — Live AI Creation Classes',
    slotLabel: 'Bonus Topic 01 — Baby Podcast Videos',
    expectedType: 'any',
    recommendedCategory: 'AI Video Examples',
    defaultOrder: 1,
    aspectRatio: '4:3',
    subGroup: 'Live WhatsApp Tutorial Topics',
  },
  {
    slotId: 'bonus-live-class-2',
    sectionId: 'bonus-live-classes',
    sectionName: 'Extra Bonus — Live AI Creation Classes',
    slotLabel: 'Bonus Topic 02 — Image Animation',
    expectedType: 'any',
    recommendedCategory: 'Animation Examples',
    defaultOrder: 2,
    aspectRatio: '4:3',
    subGroup: 'Live WhatsApp Tutorial Topics',
  },
  {
    slotId: 'bonus-live-class-3',
    sectionId: 'bonus-live-classes',
    sectionName: 'Extra Bonus — Live AI Creation Classes',
    slotLabel: 'Bonus Topic 03 — Short AI Dramas',
    expectedType: 'any',
    recommendedCategory: 'AI Video Examples',
    defaultOrder: 3,
    aspectRatio: '4:3',
    subGroup: 'Live WhatsApp Tutorial Topics',
  },
  {
    slotId: 'bonus-live-class-4',
    sectionId: 'bonus-live-classes',
    sectionName: 'Extra Bonus — Live AI Creation Classes',
    slotLabel: 'Bonus Topic 04 — Impossible AI Videos & Imaginative Scenes',
    expectedType: 'any',
    recommendedCategory: 'AI Video Examples',
    defaultOrder: 4,
    aspectRatio: '4:3',
    subGroup: 'Live WhatsApp Tutorial Topics',
  },
  {
    slotId: 'bonus-live-class-5',
    sectionId: 'bonus-live-classes',
    sectionName: 'Extra Bonus — Live AI Creation Classes',
    slotLabel: 'Bonus Topic 05 — Realistic AI Video Creation',
    expectedType: 'any',
    recommendedCategory: 'AI Video Examples',
    defaultOrder: 5,
    aspectRatio: '4:3',
    subGroup: 'Live WhatsApp Tutorial Topics',
  },
];

/**
 * Maps a landing page sectionId to its dedicated Admin Navigation tab ID.
 */
export function getDedicatedNavTabForSection(
  sectionId: string
): AdminNavSectionId {
  switch (sectionId) {
    case 'hero':
      return 'hero-section';
    case 'the-problem':
    case 'ai-discovery-showcase':
      return 'problem-section';
    case 'membership-introduction':
    case 'introducing-weekly-ai-tools':
    case 'resource-showcase':
    case 'inside-telegram-membership':
      return 'solution-section';
    case 'ai-visual-showcase':
    case 'testimonials-and-proof':
      return 'testimonials-and-proof';
    case 'student-creations':
    case 'student-testimonials':
    case 'telegram-community-proof':
      return 'student-proof-manager';
    default:
      return 'overview';
  }
}

/**
 * Merges the 24 canonical landing page media slots with any additional dynamic multi-asset
 * gallery/carousel slots saved in sectionAssignments.
 */
export function mergeCanonicalAndDynamicSlots(
  canonicalSlots: SectionSlotDefinition[],
  assignments: Record<string, SectionAssignmentRecord>
): SectionSlotDefinition[] {
  const knownIds = new Set(canonicalSlots.map((s) => s.slotId));
  const merged = [...canonicalSlots];

  Object.values(assignments).forEach((record) => {
    if (!knownIds.has(record.slotId)) {
      let aspectRatio: SectionSlotDefinition['aspectRatio'] = '16:9';
      let subGroup = 'Additional Gallery Items';

      if (record.slotId.startsWith('mockup-screen-')) {
        aspectRatio = '9:16';
        subGroup = 'Smartphone Mockup Carousel';
      } else if (record.slotId.startsWith('gallery-')) {
        aspectRatio = '16:9';
        subGroup = 'Channel Visual Gallery';
      } else if (record.slotId.startsWith('proof-feedback-')) {
        aspectRatio = '4:3';
        subGroup = 'Member Feedback';
      } else if (record.slotId.startsWith('student-creation-')) {
        aspectRatio = '4:3';
        subGroup = 'Student Creations Showcase';
      } else if (record.slotId.startsWith('proof-creation-')) {
        aspectRatio = '4:3';
        subGroup = 'Student Creations & Results';
      } else if (record.slotId.startsWith('proof-telegram-screenshot-')) {
        aspectRatio = '16:9';
        subGroup = 'Telegram Resource Screenshots';
      } else if (record.slotId.startsWith('introducing-archive-card-')) {
        aspectRatio = '16:9';
        subGroup = 'Before & After Skill Comparison';
      } else if (record.slotId.startsWith('introducing-archive-pair-')) {
        aspectRatio = '4:3';
        subGroup = 'Before & After Skill Comparison';
      } else if (record.slotId.startsWith('owner-highlight-')) {
        aspectRatio = '16:9';
        subGroup = 'Owner Achievements Highlights';
      } else if (record.slotId.startsWith('solution-extra-media-')) {
        aspectRatio = '16:9';
        subGroup = 'Extra Showcase Media';
      } else if (record.slotId.startsWith('hero-swipe-media-')) {
        aspectRatio = 'auto';
        subGroup = 'Hero Swipe Images';
      }

      merged.push({
        slotId: record.slotId,
        sectionId: record.sectionId,
        sectionName: record.sectionName,
        slotLabel: record.slotLabel,
        expectedType: record.expectedType,
        recommendedCategory: (
          MEDIA_CATEGORIES.includes(record.recommendedCategory as MediaCategory)
            ? record.recommendedCategory
            : 'General Website Media'
        ) as MediaCategory,
        defaultOrder: record.displayOrder || merged.length + 1,
        aspectRatio,
        subGroup,
        isDynamic: true,
      });
    }
  });

  return merged;
}

/**
 * Builds a new dynamic slot definition for sections that support multiple assets
 * in carousels or galleries.
 */
export function buildDynamicSlotDefinition(
  targetGroup:
    | 'owner-highlight'
    | 'introducing-comparison'
    | 'mockup-carousel'
    | 'inside-gallery'
    | 'proof-feedback'
    | 'proof-creation'
    | 'proof-screenshot'
    | 'student-creation'
    | 'solution-extra'
    | 'hero-swipe',
  existingSlots: SectionSlotDefinition[]
): SectionSlotDefinition {
  const uniqueSuffix = `${Date.now().toString(36).slice(-5)}${Math.random()
    .toString(36)
    .slice(2, 5)}`;

  if (targetGroup === 'owner-highlight') {
    const groupSlots = existingSlots.filter((s) =>
      s.slotId.startsWith('owner-highlight-')
    );
    const count = groupSlots.length + 1;
    const maxOrder = groupSlots.reduce(
      (max, s) => Math.max(max, s.defaultOrder || 0),
      9
    );
    return {
      slotId: `owner-highlight-extra-${count}-${uniqueSuffix}`,
      sectionId: 'the-problem',
      sectionName: 'Owner & Brand Introduction (Under Frustration Section)',
      slotLabel: `Wide Achievement Highlight Visual ${count} (Below "Over 3,000 students...")`,
      expectedType: 'any',
      recommendedCategory: 'General Website Media',
      defaultOrder: Math.max(9 + count, maxOrder + 1),
      aspectRatio: '16:9',
      subGroup: 'Owner Achievements Highlights',
      isDynamic: true,
    };
  }

  if (targetGroup === 'introducing-comparison') {
    const groupSlots = existingSlots.filter((s) =>
      s.slotId.startsWith('introducing-archive-')
    );
    const count = groupSlots.length + 1;
    const maxOrder = groupSlots.reduce(
      (max, s) => Math.max(max, s.defaultOrder || 0),
      1
    );
    return {
      slotId: `introducing-archive-card-${count}-${uniqueSuffix}`,
      sectionId: 'introducing-weekly-ai-tools',
      sectionName: 'Introducing Weekly AI Tools',
      slotLabel: `Before & After Comparison Visual ${count}`,
      expectedType: 'any',
      recommendedCategory: 'Student Creations',
      defaultOrder: Math.max(count, maxOrder + 1),
      aspectRatio: '16:9',
      subGroup: 'Before & After Skill Comparison',
      isDynamic: true,
    };
  }

  if (targetGroup === 'mockup-carousel') {
    const groupSlots = existingSlots.filter(
      (s) => s.sectionId === 'membership-introduction'
    );
    const count = groupSlots.length + 1;
    const maxOrder = groupSlots.reduce(
      (max, s) => Math.max(max, s.defaultOrder || 0),
      3
    );
    return {
      slotId: `mockup-screen-extra-${count}-${uniqueSuffix}`,
      sectionId: 'membership-introduction',
      sectionName: 'Membership Introduction',
      slotLabel: `Smartphone Mockup — Carousel Screen ${count}`,
      expectedType: 'any',
      recommendedCategory: 'Telegram Screenshots',
      defaultOrder: Math.max(count, maxOrder + 1),
      aspectRatio: '9:16',
      subGroup: 'Smartphone Mockup Carousel',
      isDynamic: true,
    };
  }

  if (targetGroup === 'inside-gallery') {
    const groupSlots = existingSlots.filter(
      (s) => s.sectionId === 'inside-telegram-membership'
    );
    const count = groupSlots.length + 1;
    const maxOrder = groupSlots.reduce(
      (max, s) => Math.max(max, s.defaultOrder || 0),
      4
    );
    return {
      slotId: `gallery-extra-${count}-${uniqueSuffix}`,
      sectionId: 'inside-telegram-membership',
      sectionName: 'Inside the Membership Gallery',
      slotLabel: `Gallery Slot ${count} — Channel Media Item`,
      expectedType: 'any',
      recommendedCategory: 'Telegram Screenshots',
      defaultOrder: Math.max(count, maxOrder + 1),
      aspectRatio: '16:9',
      subGroup: 'Channel Visual Gallery',
      isDynamic: true,
    };
  }

  if (targetGroup === 'proof-feedback') {
    const groupSlots = existingSlots.filter(
      (s) =>
        s.slotId.startsWith('proof-feedback-') ||
        s.slotId.startsWith('proof-experience-')
    );
    const count = groupSlots.length + 1;
    const maxOrder = groupSlots.reduce(
      (max, s) => Math.max(max, s.defaultOrder || 0),
      10
    );
    return {
      slotId: `proof-feedback-extra-${count}-${uniqueSuffix}`,
      sectionId: 'testimonials-and-proof',
      sectionName: 'Testimonials & Proof',
      slotLabel: `Member Experience Slot ${count}`,
      expectedType: 'any',
      recommendedCategory: 'Student Feedback',
      defaultOrder: Math.max(10, maxOrder) + 1,
      aspectRatio: '4:3',
      subGroup: 'Member Feedback',
      isDynamic: true,
    };
  }

  if (targetGroup === 'proof-creation') {
    const groupSlots = existingSlots.filter((s) =>
      s.slotId.startsWith('proof-creation-')
    );
    const count = groupSlots.length + 1;
    const maxOrder = groupSlots.reduce(
      (max, s) => Math.max(max, s.defaultOrder || 0),
      6
    );
    return {
      slotId: `proof-creation-extra-${count}-${uniqueSuffix}`,
      sectionId: 'testimonials-and-proof',
      sectionName: 'Testimonials & Proof',
      slotLabel: `Student Creation Slot ${count}`,
      expectedType: 'any',
      recommendedCategory: 'Student Creations',
      defaultOrder: Math.max(6, maxOrder) + 1,
      aspectRatio: '4:3',
      subGroup: 'Student Creations & Results',
      isDynamic: true,
    };
  }

  if (targetGroup === 'student-creation') {
    const groupSlots = existingSlots.filter((s) =>
      s.slotId.startsWith('student-creation-')
    );
    const count = groupSlots.length + 1;
    const maxOrder = groupSlots.reduce(
      (max, s) => Math.max(max, s.defaultOrder || 0),
      4
    );
    return {
      slotId: `student-creation-extra-${count}-${uniqueSuffix}`,
      sectionId: 'student-creations',
      sectionName: 'Student Creations Showcase',
      slotLabel: `Student Project ${count}`,
      expectedType: 'any',
      recommendedCategory: 'Student Creations',
      defaultOrder: Math.max(4, maxOrder) + 1,
      aspectRatio: '4:3',
      subGroup: 'Student Creations Showcase',
      isDynamic: true,
    };
  }

  if (targetGroup === 'solution-extra') {
    const groupSlots = existingSlots.filter((s) =>
      s.slotId.startsWith('solution-extra-media-')
    );
    const count = groupSlots.length + 1;
    const maxOrder = groupSlots.reduce(
      (max, s) => Math.max(max, s.defaultOrder || 0),
      4
    );
    return {
      slotId: `solution-extra-media-${count}-${uniqueSuffix}`,
      sectionId: 'resource-showcase',
      sectionName: 'AI Resource Showcase',
      slotLabel: `Extra Showcase Media ${count}`,
      expectedType: 'any',
      recommendedCategory: 'AI Video Examples',
      defaultOrder: Math.max(4, maxOrder) + 1,
      aspectRatio: '16:9',
      subGroup: 'Extra Showcase Media',
      isDynamic: true,
    };
  }

  if (targetGroup === 'hero-swipe') {
    const groupSlots = existingSlots.filter((s) =>
      s.slotId.startsWith('hero-swipe-media-')
    );
    const count = groupSlots.length + 1;
    const maxOrder = groupSlots.reduce(
      (max, s) => Math.max(max, s.defaultOrder || 0),
      0
    );
    return {
      slotId: `hero-swipe-media-${count}-${uniqueSuffix}`,
      sectionId: 'hero',
      sectionName: 'Hero Section',
      slotLabel: `Hero Swipe Image ${count}`,
      expectedType: 'image',
      recommendedCategory: 'General Website Media',
      defaultOrder: maxOrder + 1,
      aspectRatio: 'auto',
      subGroup: 'Hero Swipe Images',
      isDynamic: true,
    };
  }

  const groupSlots = existingSlots.filter((s) =>
    s.slotId.startsWith('proof-telegram-screenshot-')
  );
  const count = groupSlots.length + 1;
  const maxOrder = groupSlots.reduce(
    (max, s) => Math.max(max, s.defaultOrder || 0),
    13
  );
  return {
    slotId: `proof-telegram-screenshot-extra-${count}-${uniqueSuffix}`,
    sectionId: 'testimonials-and-proof',
    sectionName: 'Testimonials & Proof',
    slotLabel: `Telegram Resource Visual Slot ${count}`,
    expectedType: 'any',
    recommendedCategory: 'Telegram Screenshots',
    defaultOrder: Math.max(13, maxOrder) + 1,
    aspectRatio: '16:9',
    subGroup: 'Telegram Resource Screenshots',
    isDynamic: true,
  };
}

/**
 * Plans a batch assignment of multiple selected assets across a target group of slots.
 * Prioritizes unassigned slots first, then overwrites in order or creates dynamic slots if allowed.
 */
export function planBatchSlotAssignments(
  targetSlots: SectionSlotDefinition[],
  selectedAssets: MediaAssetRecord[],
  currentAssignments: Record<string, SectionAssignmentRecord>,
  dynamicGroupIfOverflow?:
    | 'owner-highlight'
    | 'introducing-comparison'
    | 'mockup-carousel'
    | 'inside-gallery'
    | 'proof-feedback'
    | 'proof-creation'
    | 'proof-screenshot'
    | 'student-creation'
): Array<{ slotDef: SectionSlotDefinition; asset: MediaAssetRecord }> {
  if (selectedAssets.length === 0) return [];

  const emptySlots = targetSlots.filter((slot) => {
    const rec = currentAssignments[slot.slotId];
    return !rec || !rec.assignedAssetId || !rec.secureUrl;
  });

  const populatedSlots = targetSlots.filter((slot) => {
    const rec = currentAssignments[slot.slotId];
    return Boolean(rec && rec.assignedAssetId && rec.secureUrl);
  });

  const orderedCandidateSlots = [...emptySlots, ...populatedSlots];
  const pairs: Array<{
    slotDef: SectionSlotDefinition;
    asset: MediaAssetRecord;
  }> = [];
  const workingSlots = [...targetSlots];

  selectedAssets.forEach((asset, index) => {
    if (index < orderedCandidateSlots.length) {
      pairs.push({
        slotDef: orderedCandidateSlots[index],
        asset,
      });
    } else if (dynamicGroupIfOverflow) {
      const dynamicSlot = buildDynamicSlotDefinition(
        dynamicGroupIfOverflow,
        workingSlots
      );
      // Ensure unique slotId when creating multiple in the same millisecond
      dynamicSlot.slotId = `${dynamicSlot.slotId}-${index}`;
      workingSlots.push(dynamicSlot);
      pairs.push({
        slotDef: dynamicSlot,
        asset,
      });
    }
  });

  return pairs;
}

export interface SectionOverviewSummary {
  sectionId: string;
  sectionName: string;
  totalSlots: number;
  assignedSlots: number;
  missingSlots: SectionSlotDefinition[];
  populatedSlots: Array<{
    slot: SectionSlotDefinition;
    assignment: SectionAssignmentRecord;
  }>;
  completionPercent: number;
  navTarget: AdminNavSectionId;
}

export interface AdminOverviewMetrics {
  totalImages: number;
  totalVideos: number;
  totalAssets: number;
  totalStorageBytes: number;
  imageStorageBytes: number;
  videoStorageBytes: number;
  formattedTotalStorage: string;
  formattedImageStorage: string;
  formattedVideoStorage: string;
  totalSectionsCount: number;
  sectionsWithAssignedMediaCount: number;
  fullyAssignedSectionsCount: number;
  assignedSlotsCount: number;
  totalSlotsCount: number;
  missingAssignments: SectionSlotDefinition[];
  recentUploads: MediaAssetRecord[];
  sectionSummaries: SectionOverviewSummary[];
}

/**
 * Extracts a numeric epoch timestamp in milliseconds from Firestore Timestamp, Date, number, or string.
 */
export function extractTimestampMs(value: unknown): number {
  if (!value) return 0;
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  if (typeof value === 'object') {
    const maybeObj = value as {
      toMillis?: () => number;
      seconds?: number;
    };
    if (typeof maybeObj.toMillis === 'function') {
      return maybeObj.toMillis();
    }
    if (typeof maybeObj.seconds === 'number') {
      return maybeObj.seconds * 1000;
    }
  }
  return 0;
}

/**
 * Formats an upload timestamp into a clean human-readable date string.
 */
export function formatUploadDate(value: unknown): string {
  const ms = extractTimestampMs(value);
  if (!ms || ms <= 0) return 'Just now';
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(ms));
  } catch {
    return 'Just now';
  }
}

/**
 * Computes complete dashboard overview analytics from live mediaAssets and sectionAssignments.
 */
export function computeAdminOverviewMetrics(
  assets: MediaAssetRecord[],
  assignments: Record<string, SectionAssignmentRecord>,
  canonicalSlots: SectionSlotDefinition[] = LANDING_PAGE_MEDIA_SLOTS
): AdminOverviewMetrics {
  const allSlots = mergeCanonicalAndDynamicSlots(canonicalSlots, assignments);

  let totalImages = 0;
  let totalVideos = 0;
  let imageStorageBytes = 0;
  let videoStorageBytes = 0;

  assets.forEach((asset) => {
    const safeBytes =
      typeof asset.bytes === 'number' && asset.bytes > 0 ? asset.bytes : 0;
    if (asset.resourceType === 'video') {
      totalVideos += 1;
      videoStorageBytes += safeBytes;
    } else {
      totalImages += 1;
      imageStorageBytes += safeBytes;
    }
  });

  const totalStorageBytes = imageStorageBytes + videoStorageBytes;

  // Group slots by sectionId
  const sectionMap = new Map<
    string,
    {
      sectionId: string;
      sectionName: string;
      slots: SectionSlotDefinition[];
    }
  >();

  allSlots.forEach((slot) => {
    const existing = sectionMap.get(slot.sectionId);
    if (existing) {
      existing.slots.push(slot);
    } else {
      sectionMap.set(slot.sectionId, {
        sectionId: slot.sectionId,
        sectionName: slot.sectionName,
        slots: [slot],
      });
    }
  });

  const missingAssignments: SectionSlotDefinition[] = [];
  const sectionSummaries: SectionOverviewSummary[] = [];
  let assignedSlotsCount = 0;
  let sectionsWithAssignedMediaCount = 0;
  let fullyAssignedSectionsCount = 0;

  sectionMap.forEach((group) => {
    const missingSlots: SectionSlotDefinition[] = [];
    const populatedSlots: Array<{
      slot: SectionSlotDefinition;
      assignment: SectionAssignmentRecord;
    }> = [];

    group.slots.forEach((slot) => {
      const assignment = assignments[slot.slotId];
      const hasMedia = Boolean(
        assignment && assignment.assignedAssetId && assignment.secureUrl
      );
      if (hasMedia && assignment) {
        assignedSlotsCount += 1;
        populatedSlots.push({ slot, assignment });
      } else {
        missingSlots.push(slot);
        missingAssignments.push(slot);
      }
    });

    if (populatedSlots.length > 0) {
      sectionsWithAssignedMediaCount += 1;
    }
    if (populatedSlots.length === group.slots.length && group.slots.length > 0) {
      fullyAssignedSectionsCount += 1;
    }

    const completionPercent =
      group.slots.length > 0
        ? Math.round((populatedSlots.length / group.slots.length) * 100)
        : 0;

    sectionSummaries.push({
      sectionId: group.sectionId,
      sectionName: group.sectionName,
      totalSlots: group.slots.length,
      assignedSlots: populatedSlots.length,
      missingSlots,
      populatedSlots,
      completionPercent,
      navTarget: getDedicatedNavTabForSection(group.sectionId),
    });
  });

  const recentUploads = [...assets]
    .sort((a, b) => {
      const timeB = extractTimestampMs(b.createdAt);
      const timeA = extractTimestampMs(a.createdAt);
      if (timeB !== timeA) return timeB - timeA;
      return b.id.localeCompare(a.id);
    })
    .slice(0, 6);

  return {
    totalImages,
    totalVideos,
    totalAssets: assets.length,
    totalStorageBytes,
    imageStorageBytes,
    videoStorageBytes,
    formattedTotalStorage: formatBytes(totalStorageBytes),
    formattedImageStorage: formatBytes(imageStorageBytes),
    formattedVideoStorage: formatBytes(videoStorageBytes),
    totalSectionsCount: sectionMap.size,
    sectionsWithAssignedMediaCount,
    fullyAssignedSectionsCount,
    assignedSlotsCount,
    totalSlotsCount: allSlots.length,
    missingAssignments,
    recentUploads,
    sectionSummaries,
  };
}

export interface CloudinaryCropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const CLOUDINARY_CROP_SEGMENT_RE = /^c_crop,x_(\d+),y_(\d+),w_(\d+),h_(\d+)\//;
const CLOUDINARY_AUTO_OPT_SEGMENT_RE = /^(?:f_auto|so_\d+)[^/]*\//;

/**
 * Extracts explicit pixel crop coordinates from a Cloudinary URL if present.
 */
export function parseCloudinaryCropFromUrl(
  secureUrl: string
): CloudinaryCropRect | null {
  if (!secureUrl || typeof secureUrl !== 'string') return null;
  const trimmed = secureUrl.trim();
  const uploadIdx = trimmed.indexOf('/upload/');
  if (!trimmed.includes('res.cloudinary.com') || uploadIdx === -1) {
    return null;
  }
  const rest = trimmed.slice(uploadIdx + '/upload/'.length);
  const match = rest.match(CLOUDINARY_CROP_SEGMENT_RE);
  if (!match) return null;
  const x = Number(match[1]);
  const y = Number(match[2]);
  const width = Number(match[3]);
  const height = Number(match[4]);
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return null;
  }
  return { x, y, width, height };
}

/**
 * Removes any Cloudinary c_crop,.../ and auto-optimization transform segments
 * so crop editors can display and re-crop from the full original asset.
 */
export function stripCloudinaryCropFromUrl(secureUrl: string): string {
  if (!secureUrl || typeof secureUrl !== 'string') return '';
  const trimmed = secureUrl.trim();
  if (!trimmed.startsWith('https://')) return '';
  const uploadIdx = trimmed.indexOf('/upload/');
  if (!trimmed.includes('res.cloudinary.com') || uploadIdx === -1) {
    return trimmed;
  }

  const prefix = trimmed.slice(0, uploadIdx + '/upload/'.length);
  let rest = trimmed.slice(uploadIdx + '/upload/'.length);

  for (let i = 0; i < 3; i += 1) {
    if (CLOUDINARY_CROP_SEGMENT_RE.test(rest)) {
      rest = rest.replace(CLOUDINARY_CROP_SEGMENT_RE, '');
    } else if (CLOUDINARY_AUTO_OPT_SEGMENT_RE.test(rest)) {
      rest = rest.replace(CLOUDINARY_AUTO_OPT_SEGMENT_RE, '');
    } else {
      break;
    }
  }

  return `${prefix}${rest}`;
}

/**
 * Applies (or clears when crop is null) an explicit pixel c_crop transformation
 * on a Cloudinary URL while preserving the original asset path.
 */
export function applyCloudinaryCropToUrl(
  secureUrl: string,
  crop: CloudinaryCropRect | null
): string {
  const baseOriginal = stripCloudinaryCropFromUrl(secureUrl);
  if (!baseOriginal) return '';
  if (
    !crop ||
    !Number.isFinite(crop.width) ||
    !Number.isFinite(crop.height) ||
    crop.width <= 0 ||
    crop.height <= 0
  ) {
    return baseOriginal;
  }
  const uploadIdx = baseOriginal.indexOf('/upload/');
  if (!baseOriginal.includes('res.cloudinary.com') || uploadIdx === -1) {
    return baseOriginal;
  }

  const safeX = Math.max(0, Math.round(crop.x));
  const safeY = Math.max(0, Math.round(crop.y));
  const safeW = Math.max(1, Math.round(crop.width));
  const safeH = Math.max(1, Math.round(crop.height));

  const prefix = baseOriginal.slice(0, uploadIdx + '/upload/'.length);
  const rest = baseOriginal.slice(uploadIdx + '/upload/'.length);
  return `${prefix}c_crop,x_${safeX},y_${safeY},w_${safeW},h_${safeH}/${rest}`;
}

/**
 * Validates that a URL is a safe HTTPS URL and inserts Cloudinary delivery optimizations
 * (f_auto,q_auto, and vc_auto for videos) when served from res.cloudinary.com.
 * Preserves any leading c_crop,.../ transform as the first step in a chained transformation.
 */
export function getOptimizedCloudinaryUrl(
  secureUrl: string,
  options?: {
    width?: number;
    quality?: 'auto' | 'auto:eco';
    resourceType?: 'image' | 'video';
  }
): string {
  if (!secureUrl || typeof secureUrl !== 'string') {
    return '';
  }
  const trimmed = secureUrl.trim();
  if (!trimmed.startsWith('https://')) {
    return '';
  }

  if (trimmed.includes('res.cloudinary.com') && trimmed.includes('/upload/')) {
    const isVideoUrl =
      options?.resourceType === 'video' || trimmed.includes('/video/upload/');
    const qualityToken =
      options?.quality === 'auto:eco' ? 'q_auto:eco' : 'q_auto';
    const transforms = ['f_auto', qualityToken];
    if (isVideoUrl) {
      transforms.push('vc_auto');
    }
    if (options?.width && options.width > 0) {
      transforms.push(`w_${options.width}`, 'c_limit');
    }
    const transformSegment = transforms.join(',');

    const uploadIdx = trimmed.indexOf('/upload/');
    const prefix = trimmed.slice(0, uploadIdx + '/upload/'.length);
    const rest = trimmed.slice(uploadIdx + '/upload/'.length);

    const cropMatch = rest.match(CLOUDINARY_CROP_SEGMENT_RE);
    if (cropMatch) {
      const cropSegment = cropMatch[0];
      const afterCrop = rest.slice(cropSegment.length);
      if (afterCrop.startsWith('f_auto')) {
        return trimmed;
      }
      return `${prefix}${cropSegment}${transformSegment}/${afterCrop}`;
    }

    if (!rest.startsWith('f_auto')) {
      return `${prefix}${transformSegment}/${rest}`;
    }
  }

  return trimmed;
}

/**
 * Builds responsive srcSet + default src attributes for Cloudinary-hosted images
 * so mobile and desktop viewports download appropriately sized WebP/AVIF variants.
 */
export function getCloudinaryResponsiveImageAttrs(
  secureUrl: string,
  options: {
    widths: number[];
    sizes: string;
    quality?: 'auto' | 'auto:eco';
  }
): {
  src: string;
  srcSet?: string;
  sizes?: string;
} {
  const validWidths = Array.from(
    new Set(
      options.widths
        .map((w) => Math.round(w))
        .filter((w) => Number.isFinite(w) && w > 0)
    )
  ).sort((a, b) => a - b);

  const largestWidth = validWidths[validWidths.length - 1] || 1200;
  const fallbackSrc = getOptimizedCloudinaryUrl(secureUrl, {
    width: largestWidth,
    quality: options.quality ?? 'auto',
    resourceType: 'image',
  });

  if (
    !fallbackSrc ||
    !secureUrl.includes('res.cloudinary.com') ||
    !secureUrl.includes('/upload/') ||
    validWidths.length < 2
  ) {
    return { src: fallbackSrc };
  }

  const srcSet = validWidths
    .map((width) => {
      const variantUrl = getOptimizedCloudinaryUrl(secureUrl, {
        width,
        quality: options.quality ?? 'auto',
        resourceType: 'image',
      });
      return `${variantUrl} ${width}w`;
    })
    .join(', ');

  return {
    src: fallbackSrc,
    srcSet,
    sizes: options.sizes,
  };
}

/**
 * Generates a lightweight WebP/AVIF-capable first-frame poster URL for a Cloudinary video URL
 * so video slots render instant visuals without mounting hardware video decoders.
 */
export function getCloudinaryVideoPosterUrl(
  secureUrl: string,
  options?: { width?: number }
): string {
  if (!secureUrl || typeof secureUrl !== 'string') {
    return '';
  }
  const trimmed = secureUrl.trim();
  if (
    !trimmed.startsWith('https://') ||
    !trimmed.includes('res.cloudinary.com') ||
    !trimmed.includes('/video/upload/')
  ) {
    return '';
  }

  const width = options?.width && options.width > 0 ? options.width : 640;
  const posterTransform = `so_0,f_auto,q_auto,w_${width},c_limit`;

  // Split off any query/hash
  const [basePart, suffixPart] = trimmed.split(/(?=[?#])/);
  const uploadMarker = '/video/upload/';
  const uploadIdx = basePart.indexOf(uploadMarker);
  if (uploadIdx === -1) return '';

  const prefix = basePart.slice(0, uploadIdx + uploadMarker.length);
  let rest = basePart.slice(uploadIdx + uploadMarker.length);

  // Strip any existing transformation segment before /v<digits>/ if present
  const versionMatch = rest.match(/(?:^|\/)(v\d+\/.+)$/);
  if (versionMatch && versionMatch[1]) {
    rest = versionMatch[1];
  } else if (rest.startsWith('f_auto') || rest.startsWith('so_')) {
    const firstSlash = rest.indexOf('/');
    if (firstSlash !== -1) {
      rest = rest.slice(firstSlash + 1);
    }
  }

  // Replace common video extensions with .jpg (Cloudinary serves WebP/AVIF via f_auto)
  const videoExtRegex = /\.(mp4|webm|mov|m4v|mkv|ogv|avi|3gp|ts)$/i;
  const jpgRest = videoExtRegex.test(rest)
    ? rest.replace(videoExtRegex, '.jpg')
    : `${rest}.jpg`;

  return `${prefix}${posterTransform}/${jpgRest}${suffixPart || ''}`;
}

/**
 * Finds all live section assignments currently using a specific media asset.
 */
export function getActiveAssignmentsForAsset(
  assetId: string,
  assignments: Record<string, SectionAssignmentRecord>
): SectionAssignmentRecord[] {
  if (!assetId) return [];
  return Object.values(assignments).filter(
    (assignment) =>
      Boolean(assignment) &&
      assignment.assignedAssetId === assetId &&
      Boolean(assignment.secureUrl) &&
      assignment.visible !== false &&
      assignment.resourceType !== 'none'
  );
}

/**
 * Checks whether an asset can be deleted immediately or requires confirmation/reassignment
 * because it is assigned to one or more live landing page slots.
 */
export function checkAssetDeletionGuard(
  assetId: string,
  assignments: Record<string, SectionAssignmentRecord>
): {
  canDeleteImmediately: boolean;
  assignedSlots: SectionAssignmentRecord[];
} {
  const assignedSlots = getActiveAssignmentsForAsset(assetId, assignments);
  return {
    canDeleteImmediately: assignedSlots.length === 0,
    assignedSlots,
  };
}

/**
 * Formats byte size into human-readable KB/MB.
 */
export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export type StandardAspectPreset = '16:9' | '4:3' | '1:1' | '9:16';

const STANDARD_ASPECT_RATIOS: Record<StandardAspectPreset, number> = {
  '16:9': 16 / 9,
  '4:3': 4 / 3,
  '1:1': 1,
  '9:16': 9 / 16,
};

/**
 * Infers the closest standard aspect preset (16:9, 4:3, 1:1, 9:16) when
 * pixel dimensions match within rounding tolerance, or 'auto' for custom ratios.
 */
export function inferStandardAspectPreset(
  width: number,
  height: number,
  relativeTolerance = 0.025
): StandardAspectPreset | 'auto' {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return 'auto';
  }
  const actual = width / height;
  let bestPreset: StandardAspectPreset | 'auto' = 'auto';
  let bestRelDiff = relativeTolerance;

  (
    Object.entries(STANDARD_ASPECT_RATIOS) as Array<[StandardAspectPreset, number]>
  ).forEach(([preset, targetRatio]) => {
    const relDiff = Math.abs(actual - targetRatio) / targetRatio;
    if (relDiff <= bestRelDiff) {
      bestRelDiff = relDiff;
      bestPreset = preset;
    }
  });

  return bestPreset;
}

const CUSTOM_ASPECT_REGEX = /^(\d{1,5})\s*\/\s*(\d{1,5})$/;

export function parseCustomAspectRatio(
  raw?: string | null
): { width: number; height: number } | null {
  if (!raw || typeof raw !== 'string') return null;
  const match = raw.trim().match(CUSTOM_ASPECT_REGEX);
  if (!match) return null;
  const width = Number(match[1]);
  const height = Number(match[2]);
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return null;
  }
  return { width, height };
}

export function sanitizeCustomAspectRatio(raw?: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const parsed = parseCustomAspectRatio(raw);
  if (!parsed) return undefined;
  return `${parsed.width} / ${parsed.height}`;
}

export function aspectChoiceToCssRatio(
  choice?: string,
  options?: {
    cropRect?: CloudinaryCropRect | null;
    customAspect?: string;
  }
): string | undefined {
  switch (choice) {
    case '16:9':
      return '16 / 9';
    case '4:3':
      return '4 / 3';
    case '1:1':
      return '1 / 1';
    case '9:16':
      return '9 / 16';
    default: {
      const custom = parseCustomAspectRatio(options?.customAspect);
      if (custom) return `${custom.width} / ${custom.height}`;
      if (
        options?.cropRect &&
        options.cropRect.width > 0 &&
        options.cropRect.height > 0
      ) {
        return `${options.cropRect.width} / ${options.cropRect.height}`;
      }
      return undefined;
    }
  }
}

export interface CroppedMediaFrameResolution {
  cropRect: CloudinaryCropRect | null;
  hasCrop: boolean;
  effectiveAspectRatio: 'auto' | StandardAspectPreset;
  cssAspectRatio?: string;
  hasCustomFrameRatio: boolean;
  effectiveObjectFit: MediaObjectFit;
}

/**
 * Resolves the effective CSS aspect-ratio and object-fit for an image/media slot
 * so cropped URLs (`c_crop,x_...,y_...,w_...,h_...`), explicit aspect settings,
 * and slot defaults fit edge-to-edge without black bars or distortion.
 */
export function resolveCroppedMediaFrame(input: {
  url?: string;
  explicitAspectRatio?: string;
  customAspect?: string;
  fallbackAspectRatio?: string;
  explicitObjectFit?: MediaObjectFit;
  fallbackObjectFit?: MediaObjectFit;
}): CroppedMediaFrameResolution {
  const cropRect = input.url ? parseCloudinaryCropFromUrl(input.url) : null;
  const hasCrop = Boolean(cropRect);

  const normalizedExplicit =
    input.explicitAspectRatio === '16:9' ||
    input.explicitAspectRatio === '4:3' ||
    input.explicitAspectRatio === '1:1' ||
    input.explicitAspectRatio === '9:16' ||
    input.explicitAspectRatio === 'auto'
      ? input.explicitAspectRatio
      : undefined;

  const cleanCustom = sanitizeCustomAspectRatio(input.customAspect);

  const normalizedFallback =
    input.fallbackAspectRatio === '16:9' ||
    input.fallbackAspectRatio === '4:3' ||
    input.fallbackAspectRatio === '1:1' ||
    input.fallbackAspectRatio === '9:16' ||
    input.fallbackAspectRatio === 'auto'
      ? input.fallbackAspectRatio
      : undefined;

  let effectiveAspectRatio: 'auto' | StandardAspectPreset = 'auto';
  let cssAspectRatio: string | undefined;

  if (cropRect) {
    const inferred = inferStandardAspectPreset(cropRect.width, cropRect.height);
    effectiveAspectRatio = inferred;
    cssAspectRatio =
      inferred !== 'auto'
        ? aspectChoiceToCssRatio(inferred)
        : `${cropRect.width} / ${cropRect.height}`;
  } else if (normalizedExplicit && normalizedExplicit !== 'auto') {
    effectiveAspectRatio = normalizedExplicit;
    cssAspectRatio = aspectChoiceToCssRatio(normalizedExplicit);
  } else if (normalizedExplicit === 'auto' && cleanCustom) {
    effectiveAspectRatio = 'auto';
    cssAspectRatio = cleanCustom;
  } else if (normalizedExplicit === 'auto') {
    effectiveAspectRatio = 'auto';
    cssAspectRatio = undefined;
  } else if (normalizedFallback && normalizedFallback !== 'auto') {
    effectiveAspectRatio = normalizedFallback;
    cssAspectRatio = aspectChoiceToCssRatio(normalizedFallback);
  } else if (cleanCustom) {
    effectiveAspectRatio = 'auto';
    cssAspectRatio = cleanCustom;
  }

  const effectiveObjectFit: MediaObjectFit =
    hasCrop && !input.explicitObjectFit
      ? 'cover'
      : input.explicitObjectFit || input.fallbackObjectFit || 'contain';

  const hasCustomFrameRatio = Boolean(
    cssAspectRatio || hasCrop || normalizedExplicit !== undefined
  );

  return {
    cropRect,
    hasCrop,
    effectiveAspectRatio,
    cssAspectRatio,
    hasCustomFrameRatio,
    effectiveObjectFit,
  };
}

