import {
  MediaCategory,
  MediaFocalPosition,
  MediaObjectFit,
  SectionAssignmentRecord,
  SectionSlotDefinition,
  checkAssetDeletionGuard,
} from './mediaLibrary';

export type WebsiteSectionKey =
  | 'hero'
  | 'problem'
  | 'solution'
  | 'proof'
  | 'bonus';

export type DefaultAssetKey =
  | 'hero-video'
  | 'solution-video'
  | 'solution-image'
  | 'solution-animation'
  | 'solution-advertisement';

export type SlotMediaStatus = 'custom' | 'default' | 'empty';

export interface WebsiteMediaSlotSpec {
  slotId: string;
  fallbackSlotId?: string;
  websiteSectionKey: WebsiteSectionKey;
  websiteSectionTitle: string;
  categoryLabel: string;
  slotName: string;
  description: string;
  expectedType: 'image' | 'video' | 'any';
  recommendedCategory: MediaCategory;
  aspectRatio: '16:9' | '4:3' | '1:1' | '9:16' | 'auto';
  defaultFocalPosition: MediaFocalPosition;
  defaultObjectFit: MediaObjectFit;
  defaultAltText: string;
  defaultAssetKey?: DefaultAssetKey;
  defaultMediaUrl?: string;
  defaultMediaType?: 'image' | 'video';
  publicSectionId: string;
  defaultOrder: number;
  searchKeywords: string[];
  isDynamic?: boolean;
}

export interface WebsiteSectionMeta {
  key: WebsiteSectionKey;
  title: string;
  shortTitle: string;
  description: string;
  publicAnchor: string;
}

export const WEBSITE_MEDIA_SECTIONS: WebsiteSectionMeta[] = [
  {
    key: 'hero',
    title: 'Hero Section',
    shortTitle: 'Hero',
    description:
      'Top-of-page showcase visual and video poster thumbnail shown immediately below the headline.',
    publicAnchor: '#hero',
  },
  {
    key: 'problem',
    title: 'Problem Section',
    shortTitle: 'Problem',
    description:
      'Six full-bleed dark editorial background images or videos displayed behind the six AI roadblock cards.',
    publicAnchor: '#the-problem',
  },
  {
    key: 'solution',
    title: 'Solution Section',
    shortTitle: 'Solution',
    description:
      'Four independent creative capability cards (AI Video, AI Image, Animation, and AI Advertisements).',
    publicAnchor: '#the-solution',
  },
  {
    key: 'proof',
    title: 'Proof & Results Section',
    shortTitle: 'Proof & Results',
    description:
      'Member feedback captures, real AI creations across four disciplines, and Telegram channel previews.',
    publicAnchor: '#testimonials-and-proof',
  },
  {
    key: 'bonus',
    title: 'Extra Bonus — Live Tutorial Classes',
    shortTitle: 'Bonus Classes',
    description:
      'Five replaceable visual placeholders for the live WhatsApp AI creation and practical tutorial topics.',
    publicAnchor: '#bonus-live-classes',
  },
];

export const FOCAL_POSITION_OPTIONS: Array<{
  value: MediaFocalPosition;
  label: string;
  cssClass: string;
}> = [
  { value: 'center', label: 'Center', cssClass: 'object-center' },
  { value: 'top', label: 'Top', cssClass: 'object-top' },
  { value: 'top-center', label: 'Upper Portrait (50% 20%)', cssClass: 'object-[50%_20%]' },
  { value: 'bottom', label: 'Bottom', cssClass: 'object-bottom' },
  { value: 'left', label: 'Left', cssClass: 'object-left' },
  { value: 'right', label: 'Right', cssClass: 'object-right' },
];

export const OBJECT_FIT_OPTIONS: Array<{
  value: MediaObjectFit;
  label: string;
  description: string;
  cssClass: string;
}> = [
  {
    value: 'cover',
    label: 'Cover (Fill Frame)',
    description: 'Fills the container cleanly without empty borders.',
    cssClass: 'object-cover',
  },
  {
    value: 'contain',
    label: 'Contain (Show Full Visual)',
    description: 'Displays the entire image or video inside the frame without cropping.',
    cssClass: 'object-contain',
  },
];

export const MAX_IMAGE_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB
export const MAX_VIDEO_UPLOAD_BYTES = 100 * 1024 * 1024; // 100 MB

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/pjpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
  'image/heic',
  'image/heif',
  'image/bmp',
  'image/x-ms-bmp',
  'image/tiff',
]);

const ALLOWED_VIDEO_MIME_TYPES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/x-m4v',
  'video/ogg',
  'video/x-matroska',
  'video/3gpp',
  'video/3gpp2',
  'video/x-msvideo',
  'video/mpeg',
]);

const IMAGE_EXTENSION_RE = /\.(jpe?g|jfif|png|webp|gif|avif|heic|heif|bmp|tiff?)$/i;
const VIDEO_EXTENSION_RE = /\.(mp4|webm|mov|m4v|ogv|mkv|3gp|avi)$/i;

/**
 * Canonical active visual slots actually rendered on the public Weekly AI Tools website.
 * Deliberately excludes sections that have no images (Pricing & Final CTA) so no blank placeholders are invented.
 */
export const CANONICAL_WEBSITE_MEDIA_SLOTS: WebsiteMediaSlotSpec[] = [
  // HERO SECTION
  {
    slotId: 'hero-primary-video',
    websiteSectionKey: 'hero',
    websiteSectionTitle: 'Hero Section',
    categoryLabel: 'Main Hero Visual',
    slotName: 'Main Hero Visual / Video',
    description:
      'Primary widescreen visual or walkthrough video displayed in the Hero section.',
    expectedType: 'any',
    recommendedCategory: 'Hero Video',
    aspectRatio: '16:9',
    defaultFocalPosition: 'center',
    defaultObjectFit: 'cover',
    defaultAltText: 'Weekly AI Tools main hero showcase visual',
    defaultAssetKey: 'hero-video',
    defaultMediaUrl:
      'https://res.cloudinary.com/militotech/video/upload/v1775935147/AI_Runway_Video_ypt04f.mp4',
    defaultMediaType: 'video',
    publicSectionId: 'hero',
    defaultOrder: 1,
    searchKeywords: ['hero', 'main', 'video', 'banner', 'top', 'runway', 'header'],
  },
  {
    slotId: 'hero-poster-image',
    websiteSectionKey: 'hero',
    websiteSectionTitle: 'Hero Section',
    categoryLabel: 'Hero Poster Thumbnail',
    slotName: 'Hero Video Poster Thumbnail',
    description:
      'Still preview image shown before the Hero video starts playing.',
    expectedType: 'image',
    recommendedCategory: 'Hero Poster',
    aspectRatio: '16:9',
    defaultFocalPosition: 'center',
    defaultObjectFit: 'cover',
    defaultAltText: 'Weekly AI Tools hero video poster thumbnail',
    publicSectionId: 'hero',
    defaultOrder: 2,
    searchKeywords: ['hero', 'poster', 'thumbnail', 'cover', 'still'],
  },

  // PROBLEM SECTION (6 full-bleed background cards)
  {
    slotId: 'problem-roadblock-1',
    fallbackSlotId: 'discovery-card-1',
    websiteSectionKey: 'problem',
    websiteSectionTitle: 'Problem Section',
    categoryLabel: 'Roadblock Background Cards',
    slotName: 'Roadblock 01 — Running Out of Credits',
    description:
      'Full-bleed background visual behind Problem Card 01 (You Discover an Amazing AI Tool, Only to Run Out of Credits).',
    expectedType: 'any',
    recommendedCategory: 'AI Discovery Images',
    aspectRatio: '16:9',
    defaultFocalPosition: 'center',
    defaultObjectFit: 'cover',
    defaultAltText: 'AI credit limits background for Roadblock 01',
    publicSectionId: 'the-problem',
    defaultOrder: 1,
    searchKeywords: ['problem', 'frustration', 'roadblock', 'card 1', 'credits', 'refill', 'background'],
  },
  {
    slotId: 'problem-roadblock-2',
    fallbackSlotId: 'discovery-card-2',
    websiteSectionKey: 'problem',
    websiteSectionTitle: 'Problem Section',
    categoryLabel: 'Roadblock Background Cards',
    slotName: 'Roadblock 02 — Almost Nothing for Free',
    description:
      'Full-bleed background visual behind Problem Card 02 (Tools That Give You Almost Nothing for Free).',
    expectedType: 'any',
    recommendedCategory: 'AI Discovery Images',
    aspectRatio: '16:9',
    defaultFocalPosition: 'center',
    defaultObjectFit: 'cover',
    defaultAltText: 'Free AI tools restrictions background for Roadblock 02',
    publicSectionId: 'the-problem',
    defaultOrder: 2,
    searchKeywords: ['problem', 'frustration', 'roadblock', 'card 2', 'free', 'restrictions', 'background'],
  },
  {
    slotId: 'problem-roadblock-3',
    fallbackSlotId: 'discovery-card-3',
    websiteSectionKey: 'problem',
    websiteSectionTitle: 'Problem Section',
    categoryLabel: 'Roadblock Background Cards',
    slotName: 'Roadblock 03 — Joining Video Clips Together',
    description:
      'Full-bleed background visual behind Problem Card 03 (Combining multiple AI video clips, transitions, and voiceovers).',
    expectedType: 'any',
    recommendedCategory: 'AI Discovery Images',
    aspectRatio: '16:9',
    defaultFocalPosition: 'center',
    defaultObjectFit: 'cover',
    defaultAltText: 'Joining AI video scenes background for Roadblock 03',
    publicSectionId: 'the-problem',
    defaultOrder: 3,
    searchKeywords: ['problem', 'frustration', 'roadblock', 'card 3', 'video clips', 'join', 'transitions', 'background'],
  },
  {
    slotId: 'problem-roadblock-4',
    fallbackSlotId: 'discovery-card-4',
    websiteSectionKey: 'problem',
    websiteSectionTitle: 'Problem Section',
    categoryLabel: 'Roadblock Background Cards',
    slotName: 'Roadblock 04 — Inconsistent AI Characters',
    description:
      'Full-bleed background visual behind Problem Card 04 (Your AI Characters Never Look the Same Twice).',
    expectedType: 'any',
    recommendedCategory: 'AI Discovery Images',
    aspectRatio: '16:9',
    defaultFocalPosition: 'center',
    defaultObjectFit: 'cover',
    defaultAltText: 'AI character consistency background for Roadblock 04',
    publicSectionId: 'the-problem',
    defaultOrder: 4,
    searchKeywords: ['problem', 'frustration', 'roadblock', 'card 4', 'characters', 'consistency', 'background'],
  },
  {
    slotId: 'problem-roadblock-5',
    websiteSectionKey: 'problem',
    websiteSectionTitle: 'Problem Section',
    categoryLabel: 'Roadblock Background Cards',
    slotName: 'Roadblock 05 — Prompts Missing the Mark',
    description:
      'Full-bleed background visual behind Problem Card 05 (You Know What You Want, But Your Prompts Keep Missing the Mark).',
    expectedType: 'any',
    recommendedCategory: 'AI Discovery Images',
    aspectRatio: '16:9',
    defaultFocalPosition: 'center',
    defaultObjectFit: 'cover',
    defaultAltText: 'AI prompting challenges background for Roadblock 05',
    publicSectionId: 'the-problem',
    defaultOrder: 5,
    searchKeywords: ['problem', 'frustration', 'roadblock', 'card 5', 'prompts', 'prompting', 'background'],
  },
  {
    slotId: 'problem-roadblock-6',
    websiteSectionKey: 'problem',
    websiteSectionTitle: 'Problem Section',
    categoryLabel: 'Roadblock Background Cards',
    slotName: 'Roadblock 06 — Too Many AI Tools',
    description:
      'Full-bleed background visual behind Problem Card 06 (There Are So Many AI Tools, But Which Ones Are Worth Your Time?).',
    expectedType: 'any',
    recommendedCategory: 'AI Discovery Images',
    aspectRatio: '16:9',
    defaultFocalPosition: 'center',
    defaultObjectFit: 'cover',
    defaultAltText: 'AI tools overwhelm background for Roadblock 06',
    publicSectionId: 'the-problem',
    defaultOrder: 6,
    searchKeywords: ['problem', 'frustration', 'roadblock', 'card 6', 'too many tools', 'worth your time', 'background'],
  },
  {
    slotId: 'owner-brand-image',
    websiteSectionKey: 'problem',
    websiteSectionTitle: 'Problem Section',
    categoryLabel: 'Owner & Brand Story',
    slotName: 'Owner & Brand Image 1 (Primary)',
    description:
      'First portrait or showcase image introducing the website owner and brand behind Weekly AI Tools directly under the frustration section.',
    expectedType: 'any',
    recommendedCategory: 'General Website Media',
    aspectRatio: '4:3',
    defaultFocalPosition: 'center',
    defaultObjectFit: 'contain',
    defaultAltText: 'Founder and brand behind Weekly AI Tools',
    publicSectionId: 'the-problem',
    defaultOrder: 7,
    searchKeywords: [
      'owner',
      'founder',
      'brand',
      'about',
      'frustration',
      'problem',
      'achievements',
      'story',
      'image 1',
    ],
  },
  {
    slotId: 'owner-brand-image-2',
    websiteSectionKey: 'problem',
    websiteSectionTitle: 'Problem Section',
    categoryLabel: 'Owner & Brand Story',
    slotName: 'Owner & Brand Image 2 (Secondary)',
    description:
      'Second brand, founder, studio, or achievement showcase image displayed in the Brand Introduction section directly under the frustration section.',
    expectedType: 'any',
    recommendedCategory: 'General Website Media',
    aspectRatio: '4:3',
    defaultFocalPosition: 'center',
    defaultObjectFit: 'contain',
    defaultAltText: 'Brand highlights and work by Weekly AI Tools',
    publicSectionId: 'the-problem',
    defaultOrder: 8,
    searchKeywords: [
      'owner',
      'founder',
      'brand',
      'about',
      'frustration',
      'problem',
      'achievements',
      'story',
      'image 2',
    ],
  },

  {
    slotId: 'owner-highlight-image-1',
    websiteSectionKey: 'problem',
    websiteSectionTitle: 'Problem Section',
    categoryLabel: 'Owner Achievements Highlights',
    slotName: 'Below Achievements — Wide Highlight Visual',
    description:
      'Single wide visual card displayed directly underneath "Over 3,000 students taught how to use AI to bring their imagination to reality visually".',
    expectedType: 'any',
    recommendedCategory: 'General Website Media',
    aspectRatio: '16:9',
    defaultFocalPosition: 'center',
    defaultObjectFit: 'cover',
    defaultAltText: 'Community and student impact wide highlight visual',
    publicSectionId: 'the-problem',
    defaultOrder: 9,
    searchKeywords: [
      'owner',
      'achievements',
      '3000 students',
      'highlight',
      'problem',
      'wide',
    ],
  },

  // SOLUTION & INTRODUCING SECTION (Before Proof + After Proof screenshot galleries + 4 resource cards)
  {
    slotId: 'introducing-archive-image-1',
    websiteSectionKey: 'solution',
    websiteSectionTitle: 'Solution Section',
    categoryLabel: 'Before Proof (Student Screenshots)',
    slotName: 'Before Proof 01',
    description:
      'Student screenshot showing where they started before getting access to Weekly AI Tools. Card automatically matches the image size and proportions.',
    expectedType: 'any',
    recommendedCategory: 'Student Creations',
    aspectRatio: 'auto',
    defaultFocalPosition: 'center',
    defaultObjectFit: 'contain',
    defaultAltText: 'Student screenshot before getting access to Weekly AI Tools',
    publicSectionId: 'introducing-weekly-ai-tools',
    defaultOrder: 0,
    searchKeywords: [
      'before',
      'before proof',
      'proof',
      'screenshot',
      'student',
      'introducing',
      'comparison',
    ],
  },
  {
    slotId: 'introducing-archive-image-2',
    websiteSectionKey: 'solution',
    websiteSectionTitle: 'Solution Section',
    categoryLabel: 'After Proof (Student Creations)',
    slotName: 'After Proof 01',
    description:
      'Student screenshot or visual showing what they created after getting access to Weekly AI Tools. Card automatically matches the image size and proportions.',
    expectedType: 'any',
    recommendedCategory: 'Student Creations',
    aspectRatio: 'auto',
    defaultFocalPosition: 'center',
    defaultObjectFit: 'contain',
    defaultAltText: 'What a student created after getting access to Weekly AI Tools',
    publicSectionId: 'introducing-weekly-ai-tools',
    defaultOrder: 0,
    searchKeywords: [
      'after',
      'after proof',
      'proof',
      'result',
      'student',
      'introducing',
      'comparison',
    ],
  },
  {
    slotId: 'resource-ai-video-tools',
    websiteSectionKey: 'solution',
    websiteSectionTitle: 'Solution Section',
    categoryLabel: '01 · AI Video',
    slotName: 'AI Video Creation',
    description:
      'Interactive video (MP4/WebM/MOV) or image for Card 01 (AI Video Creation) in What Members Can Create. Only one card video plays at a time.',
    expectedType: 'any',
    recommendedCategory: 'AI Video Examples',
    aspectRatio: '16:9',
    defaultFocalPosition: 'center',
    defaultObjectFit: 'cover',
    defaultAltText:
      'Cinematic science-fiction landscape showing an explorer overlooking floating architecture and glowing waterfalls created with AI video tools',
    defaultAssetKey: 'solution-video',
    defaultMediaType: 'image',
    publicSectionId: 'the-solution',
    defaultOrder: 1,
    searchKeywords: ['solution', 'ai video creation', 'video', 'card 1', 'cinematic', 'film'],
  },
  {
    slotId: 'resource-ai-image-generation',
    websiteSectionKey: 'solution',
    websiteSectionTitle: 'Solution Section',
    categoryLabel: '02 · AI Image',
    slotName: 'AI Image Creation',
    description:
      'Interactive video (MP4/WebM/MOV) or image for Card 02 (AI Image Creation) in What Members Can Create. Only one card video plays at a time.',
    expectedType: 'any',
    recommendedCategory: 'AI Image Examples',
    aspectRatio: '4:3',
    defaultFocalPosition: 'top-center',
    defaultObjectFit: 'cover',
    defaultAltText:
      'Editorial digital art portrait surrounded by translucent botanical sculptures and floating glass petals',
    defaultAssetKey: 'solution-image',
    defaultMediaType: 'image',
    publicSectionId: 'the-solution',
    defaultOrder: 2,
    searchKeywords: ['solution', 'ai image creation', 'image', 'portrait', 'video', 'card 2', 'art'],
  },
  {
    slotId: 'resource-animation-portraits',
    websiteSectionKey: 'solution',
    websiteSectionTitle: 'Solution Section',
    categoryLabel: '03 · Animation & Storytelling',
    slotName: 'Animation & Talking Characters',
    description:
      'Interactive video (MP4/WebM/MOV) or image for Card 03 (Animation & Talking Characters) in What Members Can Create. Only one card video plays at a time.',
    expectedType: 'any',
    recommendedCategory: 'Animation Examples',
    aspectRatio: '4:3',
    defaultFocalPosition: 'top-center',
    defaultObjectFit: 'cover',
    defaultAltText:
      'Stylized 3D animated storyteller character in a softly lit studio surrounded by floating luminous particles',
    defaultAssetKey: 'solution-animation',
    defaultMediaType: 'image',
    publicSectionId: 'the-solution',
    defaultOrder: 3,
    searchKeywords: [
      'solution',
      'animation',
      'talking characters',
      'character',
      'storytelling',
      'video',
      'card 3',
    ],
  },
  {
    slotId: 'resource-ai-advertisement',
    websiteSectionKey: 'solution',
    websiteSectionTitle: 'Solution Section',
    categoryLabel: '04 · Creative Marketing',
    slotName: 'AI Advertisements & Creative Content',
    description:
      'Interactive video (MP4/WebM/MOV) or image for Card 04 (AI Advertisements & Creative Content) in What Members Can Create. Only one card video plays at a time.',
    expectedType: 'any',
    recommendedCategory: 'AI Advertisement Examples',
    aspectRatio: '16:9',
    defaultFocalPosition: 'center',
    defaultObjectFit: 'cover',
    defaultAltText:
      'Luxury product advertisement studio scene with dramatic sculptural lighting and reflective dark glass surfaces',
    defaultAssetKey: 'solution-advertisement',
    defaultMediaType: 'image',
    publicSectionId: 'the-solution',
    defaultOrder: 4,
    searchKeywords: [
      'solution',
      'ai advertisements',
      'advertisement',
      'creative content',
      'marketing',
      'video',
      'card 4',
    ],
  },

  // PROOF & RESULTS SECTION — Block 01: What AI Can Create (6 showcase slots), Block 02: Member Feedback, Block 03: Telegram Previews
  // 1. AI Video Creations (Cinema, Action & Horror)
  {
    slotId: 'proof-creation-1',
    websiteSectionKey: 'proof',
    websiteSectionTitle: 'Proof & Results Section',
    categoryLabel: 'What AI Can Create — Cinema & Storytelling',
    slotName: '01 · Cinema & Storytelling (Featured Video)',
    description:
      'Primary widescreen spotlight slot in Proof Block 1 for an AI cinematic film or visual story video (MP4/WebM/MOV or image).',
    expectedType: 'any',
    recommendedCategory: 'AI Video Examples',
    aspectRatio: '16:9',
    defaultFocalPosition: 'center',
    defaultObjectFit: 'cover',
    defaultAltText: 'Featured AI cinema and storytelling video creation',
    publicSectionId: 'testimonials-and-proof',
    defaultOrder: 1,
    searchKeywords: ['proof', 'creation', 'ai video creation', 'ai video creations', 'video', 'cinema', 'film', 'storytelling', 'reel'],
  },
  {
    slotId: 'proof-creation-5',
    websiteSectionKey: 'proof',
    websiteSectionTitle: 'Proof & Results Section',
    categoryLabel: 'What AI Can Create — Action & Sci-Fi',
    slotName: '02 · Action & Sci-Fi Sequences',
    description:
      'Widescreen showcase slot in Proof Block 1 for high-energy AI action, sci-fi, or VFX videos and visuals.',
    expectedType: 'any',
    recommendedCategory: 'AI Video Examples',
    aspectRatio: '16:9',
    defaultFocalPosition: 'center',
    defaultObjectFit: 'cover',
    defaultAltText: 'AI action and sci-fi sequence showcase',
    publicSectionId: 'testimonials-and-proof',
    defaultOrder: 2,
    searchKeywords: ['proof', 'creation', 'action', 'sci-fi', 'vfx', 'video', 'cinema', 'sequence'],
  },
  {
    slotId: 'proof-creation-6',
    websiteSectionKey: 'proof',
    websiteSectionTitle: 'Proof & Results Section',
    categoryLabel: 'What AI Can Create — Horror & Suspense',
    slotName: '03 · Horror & Suspense Scenes',
    description:
      'Widescreen showcase slot in Proof Block 1 for atmospheric AI horror, thriller, or dark storytelling videos and visuals.',
    expectedType: 'any',
    recommendedCategory: 'AI Video Examples',
    aspectRatio: '16:9',
    defaultFocalPosition: 'center',
    defaultObjectFit: 'cover',
    defaultAltText: 'AI horror and suspense scene showcase',
    publicSectionId: 'testimonials-and-proof',
    defaultOrder: 3,
    searchKeywords: ['proof', 'creation', 'horror', 'thriller', 'suspense', 'video', 'cinema', 'dark'],
  },
  {
    slotId: 'proof-creation-4',
    websiteSectionKey: 'proof',
    websiteSectionTitle: 'Proof & Results Section',
    categoryLabel: 'What AI Can Create — AI Advertisements',
    slotName: '04 · Product Commercials & Brand Adverts',
    description:
      'Widescreen showcase slot in Proof Block 1 for AI product commercials, promotional videos, or brand advertisements.',
    expectedType: 'any',
    recommendedCategory: 'AI Advertisement Examples',
    aspectRatio: '16:9',
    defaultFocalPosition: 'center',
    defaultObjectFit: 'cover',
    defaultAltText: 'AI advertisement and product commercial showcase',
    publicSectionId: 'testimonials-and-proof',
    defaultOrder: 4,
    searchKeywords: ['proof', 'creation', 'ai advertisements', 'ad', 'advert', 'commercial', 'promo', 'brand'],
  },
  {
    slotId: 'proof-creation-3',
    websiteSectionKey: 'proof',
    websiteSectionTitle: 'Proof & Results Section',
    categoryLabel: 'What AI Can Create — Animated Characters',
    slotName: '05 · Talking Characters & 3D Animation',
    description:
      'Widescreen showcase slot in Proof Block 1 for AI animated characters, talking portraits, or 3D storytelling videos.',
    expectedType: 'any',
    recommendedCategory: 'Animation Examples',
    aspectRatio: '16:9',
    defaultFocalPosition: 'center',
    defaultObjectFit: 'cover',
    defaultAltText: 'AI animated character and talking portrait showcase',
    publicSectionId: 'testimonials-and-proof',
    defaultOrder: 5,
    searchKeywords: ['proof', 'creation', 'ai animation creations', 'animation', 'character', 'talking', '3d'],
  },
  {
    slotId: 'proof-creation-2',
    websiteSectionKey: 'proof',
    websiteSectionTitle: 'Proof & Results Section',
    categoryLabel: 'What AI Can Create — AI Images & Visuals',
    slotName: '06 · Photorealistic Scenes & Studio Visuals',
    description:
      'Widescreen showcase slot in Proof Block 1 for realistic AI imagery, concept art, or product photography.',
    expectedType: 'any',
    recommendedCategory: 'AI Image Examples',
    aspectRatio: '16:9',
    defaultFocalPosition: 'center',
    defaultObjectFit: 'cover',
    defaultAltText: 'AI photorealistic image and visual showcase',
    publicSectionId: 'testimonials-and-proof',
    defaultOrder: 6,
    searchKeywords: ['proof', 'creation', 'ai image creations', 'image', 'visual', 'photorealistic'],
  },
  {
    slotId: 'showcase-characters-feature-image',
    websiteSectionKey: 'proof',
    websiteSectionTitle: 'Proof & Results Section',
    categoryLabel: 'What AI Can Create — Characters & Animation Image',
    slotName: 'Image After "04 · Characters & Animation"',
    description:
      'Displayed immediately below "04 · Characters & Animation — Talking portraits, consistent personas, and expressive animated worlds." in Section 2.',
    expectedType: 'any',
    recommendedCategory: 'Animation Examples',
    aspectRatio: '16:9',
    defaultFocalPosition: 'center',
    defaultObjectFit: 'cover',
    defaultAltText: 'AI characters and animation showcase image',
    publicSectionId: 'ai-visual-showcase',
    defaultOrder: 7,
    searchKeywords: [
      'characters',
      'animation',
      'pillar 4',
      '04',
      'what ai can create',
      'showcase',
      'image',
    ],
  },

  // 2. Member Feedback (Proof Block 02)
  {
    slotId: 'proof-feedback-1',
    websiteSectionKey: 'proof',
    websiteSectionTitle: 'Proof & Results Section',
    categoryLabel: 'Member Feedback',
    slotName: 'Member Feedback 01 (Featured)',
    description:
      'Primary featured member feedback screenshot or video displayed prominently in Proof Block 2.',
    expectedType: 'any',
    recommendedCategory: 'Student Feedback',
    aspectRatio: '16:9',
    defaultFocalPosition: 'center',
    defaultObjectFit: 'cover',
    defaultAltText: 'Featured genuine member feedback screenshot',
    publicSectionId: 'testimonials-and-proof',
    defaultOrder: 7,
    searchKeywords: ['proof', 'feedback', 'testimonial', 'member', 'featured', 'review', 'student'],
  },
  {
    slotId: 'proof-feedback-2',
    websiteSectionKey: 'proof',
    websiteSectionTitle: 'Proof & Results Section',
    categoryLabel: 'Member Feedback',
    slotName: 'Member Feedback 02',
    description: 'Supporting member feedback capture card in Proof Block 2.',
    expectedType: 'any',
    recommendedCategory: 'Student Feedback',
    aspectRatio: '4:3',
    defaultFocalPosition: 'center',
    defaultObjectFit: 'cover',
    defaultAltText: 'Member feedback screenshot 02',
    publicSectionId: 'testimonials-and-proof',
    defaultOrder: 8,
    searchKeywords: ['proof', 'feedback', 'testimonial', 'member', 'review', 'student'],
  },
  {
    slotId: 'proof-experience-1',
    websiteSectionKey: 'proof',
    websiteSectionTitle: 'Proof & Results Section',
    categoryLabel: 'Member Feedback',
    slotName: 'Member Experience 01',
    description: 'Supporting member reaction or conversation capture in Proof Block 2.',
    expectedType: 'any',
    recommendedCategory: 'Student Feedback',
    aspectRatio: '4:3',
    defaultFocalPosition: 'center',
    defaultObjectFit: 'cover',
    defaultAltText: 'Member experience screenshot 01',
    publicSectionId: 'testimonials-and-proof',
    defaultOrder: 9,
    searchKeywords: ['proof', 'feedback', 'experience', 'member', 'reaction'],
  },
  {
    slotId: 'proof-experience-2',
    websiteSectionKey: 'proof',
    websiteSectionTitle: 'Proof & Results Section',
    categoryLabel: 'Member Feedback',
    slotName: 'Member Experience 02',
    description: 'Supporting member milestone or learning capture in Proof Block 2.',
    expectedType: 'any',
    recommendedCategory: 'Student Feedback',
    aspectRatio: '4:3',
    defaultFocalPosition: 'center',
    defaultObjectFit: 'cover',
    defaultAltText: 'Member experience screenshot 02',
    publicSectionId: 'testimonials-and-proof',
    defaultOrder: 10,
    searchKeywords: ['proof', 'feedback', 'experience', 'member', 'milestone'],
  },

  // 3. Telegram Channel Screenshots (Proof Block 03)
  {
    slotId: 'proof-telegram-screenshot-1',
    websiteSectionKey: 'proof',
    websiteSectionTitle: 'Proof & Results Section',
    categoryLabel: 'Telegram Channel Screenshots',
    slotName: 'Telegram Screenshot 01 — Weekly AI Tool Updates',
    description: 'Left mobile device preview (image or video) inside the Inside Weekly AI Tools Telegram block.',
    expectedType: 'any',
    recommendedCategory: 'Telegram Screenshots',
    aspectRatio: '9:16',
    defaultFocalPosition: 'top',
    defaultObjectFit: 'cover',
    defaultAltText: 'Weekly AI Tools Telegram channel screenshot showing weekly updates',
    publicSectionId: 'testimonials-and-proof',
    defaultOrder: 11,
    searchKeywords: ['proof', 'telegram', 'screenshot', 'channel', 'mobile', 'updates'],
  },
  {
    slotId: 'proof-telegram-screenshot-2',
    websiteSectionKey: 'proof',
    websiteSectionTitle: 'Proof & Results Section',
    categoryLabel: 'Telegram Channel Screenshots',
    slotName: 'Telegram Screenshot 02 — Curated Resources & Guides',
    description: 'Center elevated mobile device preview (image or video) inside the Telegram channel block.',
    expectedType: 'any',
    recommendedCategory: 'Telegram Screenshots',
    aspectRatio: '9:16',
    defaultFocalPosition: 'top',
    defaultObjectFit: 'cover',
    defaultAltText: 'Weekly AI Tools Telegram channel screenshot showing curated resources',
    publicSectionId: 'testimonials-and-proof',
    defaultOrder: 12,
    searchKeywords: ['proof', 'telegram', 'screenshot', 'channel', 'resources', 'guides'],
  },
  {
    slotId: 'proof-telegram-screenshot-3',
    websiteSectionKey: 'proof',
    websiteSectionTitle: 'Proof & Results Section',
    categoryLabel: 'Telegram Channel Screenshots',
    slotName: 'Telegram Screenshot 03 — Creative Demonstrations',
    description: 'Right mobile device preview (image or video) inside the Telegram channel block.',
    expectedType: 'any',
    recommendedCategory: 'Telegram Screenshots',
    aspectRatio: '9:16',
    defaultFocalPosition: 'top',
    defaultObjectFit: 'cover',
    defaultAltText: 'Weekly AI Tools Telegram channel screenshot showing demonstrations',
    publicSectionId: 'testimonials-and-proof',
    defaultOrder: 13,
    searchKeywords: ['proof', 'telegram', 'screenshot', 'channel', 'demonstrations'],
  },

  // 4. Extra Bonus — Live AI Creation & Practical Tutorial Classes
  {
    slotId: 'bonus-live-class-1',
    websiteSectionKey: 'bonus',
    websiteSectionTitle: 'Extra Bonus — Live Tutorial Classes',
    categoryLabel: 'Live WhatsApp Tutorial Topics',
    slotName: 'Topic 01 — Baby Podcast Videos',
    description: 'Replaceable image or video preview for the Baby podcast videos live tutorial topic.',
    expectedType: 'any',
    recommendedCategory: 'AI Video Examples',
    aspectRatio: '4:3',
    defaultFocalPosition: 'center',
    defaultObjectFit: 'cover',
    defaultAltText: 'Baby podcast videos tutorial topic preview',
    publicSectionId: 'bonus-live-classes',
    defaultOrder: 1,
    searchKeywords: ['bonus', 'baby', 'podcast', 'videos', 'live', 'tutorial', 'whatsapp'],
  },
  {
    slotId: 'bonus-live-class-2',
    websiteSectionKey: 'bonus',
    websiteSectionTitle: 'Extra Bonus — Live Tutorial Classes',
    categoryLabel: 'Live WhatsApp Tutorial Topics',
    slotName: 'Topic 02 — Image Animation',
    description: 'Replaceable image or video preview for the Image animation live tutorial topic.',
    expectedType: 'any',
    recommendedCategory: 'Animation Examples',
    aspectRatio: '4:3',
    defaultFocalPosition: 'center',
    defaultObjectFit: 'cover',
    defaultAltText: 'Image animation tutorial topic preview',
    publicSectionId: 'bonus-live-classes',
    defaultOrder: 2,
    searchKeywords: ['bonus', 'image', 'animation', 'live', 'tutorial', 'whatsapp'],
  },
  {
    slotId: 'bonus-live-class-3',
    websiteSectionKey: 'bonus',
    websiteSectionTitle: 'Extra Bonus — Live Tutorial Classes',
    categoryLabel: 'Live WhatsApp Tutorial Topics',
    slotName: 'Topic 03 — Short AI Dramas',
    description: 'Replaceable image or video preview for the Short AI dramas live tutorial topic.',
    expectedType: 'any',
    recommendedCategory: 'AI Video Examples',
    aspectRatio: '4:3',
    defaultFocalPosition: 'center',
    defaultObjectFit: 'cover',
    defaultAltText: 'Short AI dramas tutorial topic preview',
    publicSectionId: 'bonus-live-classes',
    defaultOrder: 3,
    searchKeywords: ['bonus', 'short', 'ai', 'dramas', 'storytelling', 'live', 'tutorial'],
  },
  {
    slotId: 'bonus-live-class-4',
    websiteSectionKey: 'bonus',
    websiteSectionTitle: 'Extra Bonus — Live Tutorial Classes',
    categoryLabel: 'Live WhatsApp Tutorial Topics',
    slotName: 'Topic 04 — Impossible AI Videos & Imaginative Scenes',
    description: 'Replaceable image or video preview for the Impossible AI videos and imaginative scenes live tutorial topic.',
    expectedType: 'any',
    recommendedCategory: 'AI Video Examples',
    aspectRatio: '4:3',
    defaultFocalPosition: 'center',
    defaultObjectFit: 'cover',
    defaultAltText: 'Impossible AI videos and imaginative scenes tutorial topic preview',
    publicSectionId: 'bonus-live-classes',
    defaultOrder: 4,
    searchKeywords: ['bonus', 'impossible', 'imaginative', 'scenes', 'videos', 'live', 'tutorial'],
  },
  {
    slotId: 'bonus-live-class-5',
    websiteSectionKey: 'bonus',
    websiteSectionTitle: 'Extra Bonus — Live Tutorial Classes',
    categoryLabel: 'Live WhatsApp Tutorial Topics',
    slotName: 'Topic 05 — Realistic AI Video Creation',
    description: 'Replaceable image or video preview for the Realistic AI video creation live tutorial topic.',
    expectedType: 'any',
    recommendedCategory: 'AI Video Examples',
    aspectRatio: '4:3',
    defaultFocalPosition: 'center',
    defaultObjectFit: 'cover',
    defaultAltText: 'Realistic AI video creation tutorial topic preview',
    publicSectionId: 'bonus-live-classes',
    defaultOrder: 5,
    searchKeywords: ['bonus', 'realistic', 'ai', 'video', 'creation', 'live', 'tutorial'],
  },
];

export function resolveFocalPositionClass(
  focalPosition?: MediaFocalPosition | null,
  fallback: MediaFocalPosition = 'center'
): string {
  const effective = focalPosition || fallback;
  const match = FOCAL_POSITION_OPTIONS.find((opt) => opt.value === effective);
  return match ? match.cssClass : 'object-center';
}

export function resolveObjectFitClass(
  objectFit?: MediaObjectFit | null,
  fallback: MediaObjectFit = 'cover'
): string {
  const effective = objectFit || fallback;
  return effective === 'contain' ? 'object-contain' : 'object-cover';
}

export function resolveSlotPresentation(
  assignment?: Partial<SectionAssignmentRecord> | null,
  defaults?: {
    focalPosition?: MediaFocalPosition;
    objectFit?: MediaObjectFit;
    altText?: string;
  }
): {
  focalPosition: MediaFocalPosition;
  focalClass: string;
  objectFit: MediaObjectFit;
  fitClass: string;
  altText: string;
} {
  const focalPosition: MediaFocalPosition =
    assignment?.focalPosition || defaults?.focalPosition || 'center';
  const objectFit: MediaObjectFit =
    assignment?.objectFit || defaults?.objectFit || 'cover';
  const altText =
    assignment?.altText?.trim() ||
    assignment?.assetTitle?.trim() ||
    defaults?.altText ||
    'Weekly AI Tools visual';

  return {
    focalPosition,
    focalClass: resolveFocalPositionClass(focalPosition),
    objectFit,
    fitClass: resolveObjectFitClass(objectFit),
    altText,
  };
}

export function computeSlotMediaStatus(
  spec: WebsiteMediaSlotSpec,
  assignment?: SectionAssignmentRecord | null
): SlotMediaStatus {
  const hasCustom = Boolean(
    assignment &&
      assignment.assignedAssetId &&
      assignment.secureUrl &&
      assignment.resourceType !== 'none'
  );
  if (hasCustom) {
    return 'custom';
  }
  if (spec.defaultAssetKey || spec.defaultMediaUrl) {
    return 'default';
  }
  return 'empty';
}

/**
 * Merges canonical Website Media slots with any dynamic extra proof slots stored in assignments.
 */
export function buildWebsiteMediaSlots(
  assignments: Record<string, SectionAssignmentRecord>
): WebsiteMediaSlotSpec[] {
  const canonicalIds = new Set(
    CANONICAL_WEBSITE_MEDIA_SLOTS.map((slot) => slot.slotId)
  );
  const dynamicProofSlots: WebsiteMediaSlotSpec[] = [];

  Object.values(assignments).forEach((rec) => {
    if (!rec || canonicalIds.has(rec.slotId)) return;

    if (rec.slotId.startsWith('proof-feedback-extra-')) {
      dynamicProofSlots.push({
        slotId: rec.slotId,
        websiteSectionKey: 'proof',
        websiteSectionTitle: 'Proof & Results Section',
        categoryLabel: 'Member Feedback',
        slotName: rec.slotLabel || 'Extra Member Feedback Capture',
        description: 'Additional member feedback screenshot added to Proof Block 1.',
        expectedType: 'any',
        recommendedCategory: 'Student Feedback',
        aspectRatio: '4:3',
        defaultFocalPosition: 'center',
        defaultObjectFit: 'cover',
        defaultAltText: rec.altText || rec.assetTitle || rec.slotLabel,
        publicSectionId: 'testimonials-and-proof',
        defaultOrder: rec.displayOrder || 20,
        searchKeywords: ['proof', 'feedback', 'extra', 'member'],
        isDynamic: true,
      });
    } else if (rec.slotId.startsWith('proof-creation-extra-')) {
      const catLabel =
        rec.recommendedCategory === 'AI Video Examples'
          ? 'AI Video Creations'
          : rec.recommendedCategory === 'Animation Examples'
          ? 'AI Animation Creations'
          : rec.recommendedCategory === 'AI Advertisement Examples'
          ? 'AI Advertisements'
          : 'AI Image Creations';
      dynamicProofSlots.push({
        slotId: rec.slotId,
        websiteSectionKey: 'proof',
        websiteSectionTitle: 'Proof & Results Section',
        categoryLabel: catLabel,
        slotName: rec.slotLabel || 'Extra AI Creation Showcase',
        description: 'Additional AI creation item added to Proof Block 2.',
        expectedType: 'any',
        recommendedCategory: rec.recommendedCategory || 'Student Creations',
        aspectRatio: '4:3',
        defaultFocalPosition: 'center',
        defaultObjectFit: 'cover',
        defaultAltText: rec.altText || rec.assetTitle || rec.slotLabel,
        publicSectionId: 'testimonials-and-proof',
        defaultOrder: rec.displayOrder || 30,
        searchKeywords: ['proof', 'creation', 'extra', catLabel.toLowerCase()],
        isDynamic: true,
      });
    } else if (rec.slotId.startsWith('proof-telegram-screenshot-extra-')) {
      dynamicProofSlots.push({
        slotId: rec.slotId,
        websiteSectionKey: 'proof',
        websiteSectionTitle: 'Proof & Results Section',
        categoryLabel: 'Telegram Channel Screenshots',
        slotName: rec.slotLabel || 'Extra Telegram Screenshot',
        description: 'Additional Telegram channel visual (image or video) added to Proof Block 3.',
        expectedType: 'any',
        recommendedCategory: 'Telegram Screenshots',
        aspectRatio: '9:16',
        defaultFocalPosition: 'top',
        defaultObjectFit: 'cover',
        defaultAltText: rec.altText || rec.assetTitle || rec.slotLabel,
        publicSectionId: 'testimonials-and-proof',
        defaultOrder: rec.displayOrder || 40,
        searchKeywords: ['proof', 'telegram', 'screenshot', 'extra'],
        isDynamic: true,
      });
    }
  });

  dynamicProofSlots.sort((a, b) => a.defaultOrder - b.defaultOrder);
  return [...CANONICAL_WEBSITE_MEDIA_SLOTS, ...dynamicProofSlots];
}

export function filterWebsiteMediaSlots(
  slots: WebsiteMediaSlotSpec[],
  assignments: Record<string, SectionAssignmentRecord>,
  options: {
    query?: string;
    sectionKey?: WebsiteSectionKey | 'all';
    status?: SlotMediaStatus | 'all';
  }
): WebsiteMediaSlotSpec[] {
  const normalizedQuery = (options.query || '').trim().toLowerCase();
  const sectionFilter = options.sectionKey || 'all';
  const statusFilter = options.status || 'all';

  return slots.filter((slot) => {
    if (sectionFilter !== 'all' && slot.websiteSectionKey !== sectionFilter) {
      return false;
    }

    const assignment = assignments[slot.slotId];
    if (statusFilter !== 'all') {
      const slotStatus = computeSlotMediaStatus(slot, assignment);
      if (slotStatus !== statusFilter) return false;
    }

    if (!normalizedQuery) return true;

    const haystack = [
      slot.websiteSectionTitle,
      slot.categoryLabel,
      slot.slotName,
      slot.description,
      slot.slotId,
      slot.recommendedCategory,
      ...slot.searchKeywords,
      assignment?.assetTitle || '',
      assignment?.altText || '',
    ]
      .join(' ')
      .toLowerCase();

    return normalizedQuery
      .split(/\s+/)
      .filter(Boolean)
      .every((term) => haystack.includes(term));
  });
}

export interface FileValidationResult {
  valid: boolean;
  resourceType?: 'image' | 'video';
  error?: string;
}

export function validateMediaUploadFile(
  file: { name: string; type: string; size: number },
  expectedType: 'image' | 'video' | 'any'
): FileValidationResult {
  if (!file || !file.name) {
    return { valid: false, error: 'Please select a valid file to upload.' };
  }

  if (file.size <= 0) {
    return { valid: false, error: 'Selected file is empty (0 bytes).' };
  }

  const normalizedType = (file.type || '').toLowerCase().split(';')[0].trim();
  const isSvg =
    normalizedType === 'image/svg+xml' || /\.svg$/i.test(file.name);
  if (isSvg) {
    return {
      valid: false,
      error:
        'SVG files are not supported. Please upload a JPG, PNG, WEBP, GIF, AVIF, or HEIC image.',
    };
  }

  const isImage =
    ALLOWED_IMAGE_MIME_TYPES.has(normalizedType) ||
    normalizedType.startsWith('image/') ||
    ((!normalizedType || normalizedType === 'application/octet-stream') &&
      IMAGE_EXTENSION_RE.test(file.name));

  const isVideo =
    !isImage &&
    (ALLOWED_VIDEO_MIME_TYPES.has(normalizedType) ||
      normalizedType.startsWith('video/') ||
      ((!normalizedType || normalizedType === 'application/octet-stream') &&
        VIDEO_EXTENSION_RE.test(file.name)));

  if (!isImage && !isVideo) {
    return {
      valid: false,
      error:
        expectedType === 'image'
          ? 'Unsupported file format. Please upload a JPG, PNG, WEBP, GIF, AVIF, or HEIC image.'
          : 'Unsupported file format. Please upload an image (JPG, PNG, WEBP, AVIF, HEIC) or video (MP4, WEBM, MOV).',
    };
  }

  if (expectedType === 'image' && !isImage) {
    return {
      valid: false,
      error:
        'This image slot only accepts images (JPG, PNG, WEBP, GIF, AVIF, or HEIC). Video files are not allowed here.',
    };
  }

  if (expectedType === 'video' && !isVideo) {
    return {
      valid: false,
      error: 'This slot requires a video file (MP4, WEBM, or MOV).',
    };
  }

  if (isImage && file.size > MAX_IMAGE_UPLOAD_BYTES) {
    return {
      valid: false,
      error: 'Image exceeds the 15 MB maximum upload size. Please choose a smaller image.',
    };
  }

  if (isVideo && file.size > MAX_VIDEO_UPLOAD_BYTES) {
    return {
      valid: false,
      error: 'Video exceeds the 100 MB maximum upload size. Please choose a compressed video.',
    };
  }

  return {
    valid: true,
    resourceType: isVideo ? 'video' : 'image',
  };
}

export function isAssetReferencedElsewhere(
  assetId: string,
  excludingSlotId: string,
  assignments: Record<string, SectionAssignmentRecord>
): boolean {
  if (!assetId) return false;
  const guard = checkAssetDeletionGuard(assetId, assignments);
  return guard.assignedSlots.some((slot) => slot.slotId !== excludingSlotId);
}

export function toSectionSlotDefinition(
  spec: WebsiteMediaSlotSpec
): SectionSlotDefinition {
  return {
    slotId: spec.slotId,
    sectionId: spec.publicSectionId,
    sectionName: spec.websiteSectionTitle,
    slotLabel: spec.slotName,
    expectedType: spec.expectedType,
    recommendedCategory: spec.recommendedCategory,
    defaultOrder: spec.defaultOrder,
    aspectRatio: spec.aspectRatio,
    subGroup: spec.categoryLabel,
    isDynamic: spec.isDynamic,
  };
}
