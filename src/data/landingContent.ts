import {
  WHATSAPP_CTA_CONFIG,
  buildWhatsAppCtaUrl,
} from '../config/whatsapp.ts';

export interface ProblemPoint {
  id: string;
  slotId: string;
  fallbackSlotId?: string;
  number: string;
  accent: 'lime' | 'violet';
  entranceDirection: 'left' | 'right';
  title: string;
  highlightText: string;
  description: string;
  placeholderLabel: string;
  placeholderSpec: string;
}

/**
 * Splits a headline into before / highlight / after segments without altering the exact text.
 */
export function splitHighlightedTitle(
  title: string,
  highlightText?: string
): { before: string; highlight: string; after: string } {
  if (!highlightText) {
    return { before: title, highlight: '', after: '' };
  }
  const index = title.indexOf(highlightText);
  if (index === -1) {
    return { before: title, highlight: '', after: '' };
  }
  return {
    before: title.slice(0, index),
    highlight: highlightText,
    after: title.slice(index + highlightText.length),
  };
}

export interface SolutionCardItem {
  id: string;
  slotId: string;
  fallbackSlotId?: string;
  number: string;
  tag: string;
  title: string;
  benefitCopy: string;
  placeholderLabel: string;
  placeholderSpec: string;
  aspectRatio: '16:9' | '4:3';
  mediaType: 'video' | 'image' | 'document';
  spanClass: string;
}

export interface ProofSlotItem {
  id: string;
  slotId: string;
  label: string;
  spec: string;
  aspectRatio: '16:9' | '4:3';
}

export interface FaqEntry {
  id: string;
  question: string;
  answer: string;
}

/**
 * The restructured 13-section conversion-focused public landing page follows
 * this exact top-to-bottom sequence.
 */
export const PUBLIC_SECTION_ORDER = [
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
] as const;

export type BuiltInPublicSectionId = (typeof PUBLIC_SECTION_ORDER)[number];

export const MEMBERSHIP_PRICE_NAIRA = 2000;

export const DEFAULT_WHATSAPP_ENQUIRY_MESSAGE =
  WHATSAPP_CTA_CONFIG.defaultMessage;

export function formatNairaPrice(amount: number): string {
  return `₦${amount.toLocaleString('en-NG')}`;
}

/**
 * Builds a prefilled WhatsApp enquiry URL (`https://wa.me/...`) for the membership CTA.
 */
export function buildWhatsAppEnquiryUrl(
  phoneNumber: string = WHATSAPP_CTA_CONFIG.cleanPhoneNumber,
  customMessage: string = DEFAULT_WHATSAPP_ENQUIRY_MESSAGE
): string {
  return buildWhatsAppCtaUrl(phoneNumber, customMessage);
}

export function toggleFaqItem(
  currentOpenId: string | null,
  targetId: string
): string | null {
  return currentOpenId === targetId ? null : targetId;
}

export function updateFaqEntryCopy(
  items: FaqEntry[],
  id: string,
  updates: Partial<Pick<FaqEntry, 'question' | 'answer'>>
): FaqEntry[] {
  return items.map((item) => (item.id === id ? { ...item, ...updates } : item));
}

// ============================================================================
// 1. HERO SECTION
// ============================================================================
export const HERO_COPY = {
  eyebrow: 'Private Telegram Channel · Direct Creative Access',
  headline: 'People Are Creating Incredible Things With AI.',
  headlineHighlight: 'Are You Using the Right Tools?',
  subheadline:
    'Discover the AI tools, creative techniques and powerful resources that can help you create stunning videos, images, animations and advertisements.',
  offerBadge: 'LIMITED-TIME ACCESS OFFER',
  ctaLabel: 'GET ACCESS NOW',
  secondaryCtaLabel: 'See What You Get Inside',
  priceIndicator: 'One-time payment.',
  countdownHeading: 'OFFER ENDS IN:',
  countdownExplanatory:
    'The ₦2,000 introductory price expires when this timer reaches zero.',
  videoPlaceholderLabel: 'Hero Demonstration Video Placeholder',
  videoPlaceholderSpec:
    '16:9 Demonstration Reel · Managed via Cloudinary Admin Dashboard',
  defaultVideoAssetId: 'asset_1796873988360_fz7spo',
  defaultVideoPublicId: 'weekly_ai_tools/tlagha2jgrp9h7fcdhl6',
  defaultVideoSecureUrl:
    'https://res.cloudinary.com/militotech/video/upload/v1796873987/weekly_ai_tools/tlagha2jgrp9h7fcdhl6.mp4',
};

// ============================================================================
// 2. THE PROBLEM (FULL-BACKGROUND IMAGE CARDS WITH TEXT OVERLAY)
// ============================================================================
export const PROBLEM_SECTION_COPY = {
  kicker: '01 · THE FRUSTRATION',
  headline:
    'AI Looks Exciting Until You Try to Create Something Yourself.',
  subheadline:
    "You've seen the incredible videos, realistic images, animated characters and advertisements people are making with AI.",
  introParagraphs: [
    "You've seen the incredible videos, realistic images, animated characters and advertisements people are making with AI.",
    'You want to create yours too.',
    'But somewhere between finding the right tool and getting the result you imagined, things become frustrating.',
    "Maybe you've run out of credits, struggled to combine video clips, searched endlessly for better tools or wondered why your AI creations never look the way you imagined.",
    "You're not short of ideas. You're missing the right tools, techniques and guidance to bring those ideas to life.",
  ],
  closingStatement:
    'Imagine spending less time searching, guessing and struggling — and more time discovering what you can create.',
  closingSubtext: "That's why Weekly AI Tools exists.",
};

export const PROBLEM_POINTS: ProblemPoint[] = [
  {
    id: 'problem-01',
    slotId: 'problem-roadblock-1',
    fallbackSlotId: 'discovery-card-1',
    number: '01',
    accent: 'lime',
    entranceDirection: 'left',
    title: 'You Discover an Amazing AI Tool, Only to Run Out of Credits.',
    highlightText: 'Run Out of Credits',
    description:
      "Just when you're getting comfortable creating, your free credits run out. Now you're waiting for another refill, looking for alternatives or considering another subscription.",
    placeholderLabel: 'Roadblock 01 Background Image',
    placeholderSpec: 'Full-Bleed Card Background · Upload in Admin Dashboard',
  },
  {
    id: 'problem-02',
    slotId: 'problem-roadblock-2',
    fallbackSlotId: 'discovery-card-2',
    number: '02',
    accent: 'violet',
    entranceDirection: 'right',
    title: "You're Tired of Tools That Give You Almost Nothing for Free.",
    highlightText: 'Almost Nothing for Free',
    description:
      'You want AI tools with generous access, useful free credits or fewer restrictions. But finding reliable options without testing countless platforms can be exhausting.',
    placeholderLabel: 'Roadblock 02 Background Image',
    placeholderSpec: 'Full-Bleed Card Background · Upload in Admin Dashboard',
  },
  {
    id: 'problem-03',
    slotId: 'problem-roadblock-3',
    fallbackSlotId: 'discovery-card-3',
    number: '03',
    accent: 'lime',
    entranceDirection: 'left',
    title: "You've Created Multiple Video Clips, But How Do You Join Them Together?",
    highlightText: 'Join Them Together?',
    description:
      'You can generate individual scenes, but turning them into one smooth video with the right sequence, transitions, voiceovers and background music is a different challenge.',
    placeholderLabel: 'Roadblock 03 Background Image',
    placeholderSpec: 'Full-Bleed Card Background · Upload in Admin Dashboard',
  },
  {
    id: 'problem-04',
    slotId: 'problem-roadblock-4',
    fallbackSlotId: 'discovery-card-4',
    number: '04',
    accent: 'violet',
    entranceDirection: 'right',
    title: 'Your AI Characters Never Look the Same Twice.',
    highlightText: 'Never Look the Same Twice',
    description:
      'One scene looks perfect. The next scene gives your character a different face, outfit or appearance. Maintaining consistency across multiple scenes becomes a struggle.',
    placeholderLabel: 'Roadblock 04 Background Image',
    placeholderSpec: 'Full-Bleed Card Background · Upload in Admin Dashboard',
  },
  {
    id: 'problem-05',
    slotId: 'problem-roadblock-5',
    number: '05',
    accent: 'lime',
    entranceDirection: 'left',
    title: 'You Know What You Want, But Your Prompts Keep Missing the Mark.',
    highlightText: 'Keep Missing the Mark',
    description:
      'You imagine something incredible, describe it to an AI tool, and get something completely different. You keep rewriting prompts without understanding what needs to change.',
    placeholderLabel: 'Roadblock 05 Background Image',
    placeholderSpec: 'Full-Bleed Card Background · Upload in Admin Dashboard',
  },
  {
    id: 'problem-06',
    slotId: 'problem-roadblock-6',
    number: '06',
    accent: 'violet',
    entranceDirection: 'right',
    title: 'There Are So Many AI Tools, But Which Ones Are Worth Your Time?',
    highlightText: 'Worth Your Time?',
    description:
      "New tools appear constantly. Some are useful, some have frustrating limitations, and others are difficult to understand. You don't want to waste hours experimenting just to find something that works.",
    placeholderLabel: 'Roadblock 06 Background Image',
    placeholderSpec: 'Full-Bleed Card Background · Upload in Admin Dashboard',
  },
];

// ============================================================================
// 4. INTRODUCING WEEKLY AI TOOLS
// ============================================================================
export const INTRODUCING_WEEKLY_AI_TOOLS_COPY = {
  kicker: 'INTRODUCING WEEKLY AI TOOLS',
  headline: 'One Private Channel Dedicated to Practical AI Creation.',
  paragraphs: [
    'Instead of spending hours hunting across scattered social feeds for tools that stop working after two prompts, Weekly AI Tools brings tested resources, clear walkthroughs, and creative techniques together inside a single organized Telegram channel.',
    'You can browse by category, watch how real workflows come together step by step, and discover tools you can run right from your phone or computer.',
  ],
  pillars: [
    {
      number: '01',
      title: 'Tested Tools Without the Guesswork',
      description:
        'See which AI platforms work well for videos, images, talking characters, and brand visuals before you waste hours signing up everywhere.',
    },
    {
      number: '02',
      title: 'Step-by-Step Practical Guidance',
      description:
        'Learn how prompts, scene transitions, consistent characters, and editing steps fit together so your outputs look intentional.',
    },
    {
      number: '03',
      title: 'Searchable Telegram Archive',
      description:
        'Every tutorial, breakdown, and weekly discovery stays organized inside Telegram so you can revisit any resource whenever you need it.',
    },
  ],
  ctaLabel: 'GET ACCESS NOW',
  subtext: 'Private Telegram channel · One-time membership access.',
};

// ============================================================================
// 5. WHAT MEMBERS CAN CREATE AND DISCOVER
// ============================================================================
export const SOLUTION_SECTION_COPY = {
  kicker: 'WHAT MEMBERS CAN CREATE AND DISCOVER',
  headline:
    'Stop Searching for AI Tools. Start Discovering What You Can Create.',
  paragraphs: [
    'The world of AI is moving fast. New tools, creative possibilities and techniques are emerging every day. But finding the right resources and knowing how to use them can take time.',
    'Weekly AI Tools brings the discoveries closer to you.',
    'Explore useful AI tools, creative resources, practical demonstrations and techniques that help you turn ideas into videos, images, animations and compelling content.',
  ],
};

export interface SolutionResourceCard {
  id: string;
  slotId: string;
  number: string;
  categoryLabel: string;
  title: string;
  shortHeading: string;
  description: string;
  aspectRatio: '16:9' | '4:5';
  imageKey: 'video' | 'image' | 'animation' | 'advertisement';
  imageAlt: string;
}

export const SOLUTION_CARDS: SolutionResourceCard[] = [
  {
    id: 'solution-video-tools',
    slotId: 'resource-ai-video-tools',
    number: '01',
    categoryLabel: '01 · AI Video Creation',
    title: 'AI Video Creation',
    shortHeading: 'Turn ideas into captivating visual stories.',
    description:
      'Discover AI tools and creative techniques for producing cinematic scenes, storytelling videos, social media content and imaginative AI-generated films.',
    aspectRatio: '16:9',
    imageKey: 'video',
    imageAlt:
      'Cinematic science-fiction landscape with a lone explorer overlooking floating architecture and glowing waterfalls',
  },
  {
    id: 'solution-image-tools',
    slotId: 'resource-ai-image-generation',
    number: '02',
    categoryLabel: '02 · AI Image Creation',
    title: 'AI Image Creation',
    shortHeading: 'Bring your imagination into focus.',
    description:
      'Explore image-generation tools and techniques for creating realistic portraits, extraordinary scenes, product visuals and stunning digital artwork.',
    aspectRatio: '4:5',
    imageKey: 'image',
    imageAlt:
      'Editorial studio portrait surrounded by translucent glass botanical sculptures and iridescent organic petals',
  },
  {
    id: 'solution-animation-portraits',
    slotId: 'resource-animation-portraits',
    number: '03',
    categoryLabel: '03 · Animation & Talking Characters',
    title: 'Animation & Talking Characters',
    shortHeading: 'Give your visuals a life of their own.',
    description:
      'Discover ways to animate images, create talking portraits, bring characters to life and experiment with expressive AI-powered motion.',
    aspectRatio: '4:5',
    imageKey: 'animation',
    imageAlt:
      'Expressive stylized 3D character emerging from sculptural dark ribbons, floating geometric forms and luminous lime particles',
  },
  {
    id: 'solution-ad-resources',
    slotId: 'resource-ai-advertisement',
    number: '04',
    categoryLabel: '04 · AI Advertisements & Creative Content',
    title: 'AI Advertisements & Creative Content',
    shortHeading: 'Turn creativity into content people notice.',
    description:
      'Explore AI resources for promotional videos, product advertisements, engaging brand content and other creative projects.',
    aspectRatio: '16:9',
    imageKey: 'advertisement',
    imageAlt:
      'Unbranded luxury fragrance bottle hovering over a reflective dark surface with sculptural liquid arcs and electric-lime light trails',
  },
];

export const WEEKLY_DISCOVERY_COPY = {
  label: 'THE WEEKLY DISCOVERY',
  headline: "There's always something new to explore.",
  description:
    'Practical tutorials, prompting techniques, creative shortcuts and newly discovered AI resources shared with members.',
};

export const SOLUTION_CLOSING_COPY = {
  message:
    'Discover the tool. Understand the technique. Explore what you can create.',
  ctaLabel: 'GET ACCESS NOW',
  subtextTemplate:
    'Private Telegram channel access · One-time membership, no recurring renewal.',
};

// ============================================================================
// 4. TESTIMONIALS AND PROOF (PROOF & RESULTS EDITORIAL EXPERIENCE)
// ============================================================================
export const PROOF_SECTION_COPY = {
  kicker: 'REAL EXPERIENCES. REAL POSSIBILITIES.',
  headline: 'What If Your Next Incredible Creation Is Just One Discovery Away?',
  leadLine: "Don't just imagine what AI can do. Watch what's possible — then see what members are experiencing.",
  subheadline:
    'From cinematic short films, action sequences, horror scenes and brand advertisements to real member reactions inside the channel, explore what AI can produce and how Weekly AI Tools helps you build it.',
};

export type ProofCreationCategoryKey =
  | 'all'
  | 'video'
  | 'horror'
  | 'advertisement'
  | 'animation'
  | 'image';

export const PROOF_CREATION_CATEGORIES: Array<{
  key: ProofCreationCategoryKey;
  label: string;
}> = [
  { key: 'all', label: 'All Creations' },
  { key: 'video', label: 'Cinema & Action' },
  { key: 'horror', label: 'Horror & Suspense' },
  { key: 'advertisement', label: 'AI Advertisements' },
  { key: 'animation', label: 'Animated Characters' },
  { key: 'image', label: 'AI Images & Visuals' },
];

export const PROOF_CREATION_CAPABILITY_PILLARS = [
  {
    code: '01',
    title: 'Cinema & Storytelling',
    detail: 'Film-grade shots, camera movement, and narrative scenes without a crew.',
  },
  {
    code: '02',
    title: 'Action, Sci-Fi & Horror',
    detail: 'High-tension thrillers, dramatic effects, and suspenseful visual sequences.',
  },
  {
    code: '03',
    title: 'Commercial Advertisements',
    detail: 'Scroll-stopping product promos and studio-style brand commercials.',
  },
  {
    code: '04',
    title: 'Characters & Animation',
    detail: 'Talking portraits, consistent personas, and expressive animated worlds.',
  },
] as const;

export const PROOF_AREAS = {
  aiCreations: {
    areaId: 'proof-area-creations',
    areaTag: '01 · What AI Can Create',
    title: "These Aren't Just Ideas. Look at What AI Can Help You Create.",
    leadLine:
      'Cinema. Action. Horror & Suspense. Brand Advertisements. Animated Characters.',
    description:
      'Most people only scratch the surface of AI because they do not know which tools work together. With the right workflow, you can direct cinematic scenes, gripping horror clips, fast-paced action visuals, commercial product ads and animated stories straight from your phone or computer.',
    stageFootNote:
      'Every creative discipline showcased above relies on practical tools, prompt structures and scene-joining techniques shared inside Weekly AI Tools.',
    slots: [
      {
        id: 'creation-slot-1',
        slotId: 'proof-creation-1',
        categoryKey: 'video' as const,
        categoryLabel: 'Cinema & Storytelling',
        genreNumber: '01',
        label: 'Cinematic Short Films & Visual Stories',
        summary:
          'Direct atmospheric movie scenes with dramatic lighting, smooth camera motion and coherent visual storytelling — without cameras, sets or a production budget.',
        useCases: 'Short films · Movie trailers · Visual storytelling',
        spec: 'Upload an AI cinema or storytelling video (MP4/WebM/MOV) or visual in Admin under Website Media -> Proof & Results.',
        aspectRatio: '16:9' as const,
        isVideoPrimary: true,
      },
      {
        id: 'creation-slot-5',
        slotId: 'proof-creation-5',
        categoryKey: 'video' as const,
        categoryLabel: 'Action & Sci-Fi',
        genreNumber: '02',
        label: 'High-Impact Action & Sci-Fi Sequences',
        summary:
          'Build intense chases, futuristic worlds, dynamic camera angles and dramatic visual effects that grab attention in the very first seconds.',
        useCases: 'Action reels · Sci-fi concepts · High-energy edits',
        spec: 'Upload an AI action or sci-fi video (MP4/WebM/MOV) or visual in Admin under Website Media -> Proof & Results.',
        aspectRatio: '16:9' as const,
        isVideoPrimary: false,
      },
      {
        id: 'creation-slot-6',
        slotId: 'proof-creation-6',
        categoryKey: 'horror' as const,
        categoryLabel: 'Horror & Suspense',
        genreNumber: '03',
        label: 'Atmospheric Horror & Thriller Scenes',
        summary:
          'Craft shadowy environments, suspenseful pacing and chilling short horror stories designed to keep viewers watching until the final twist.',
        useCases: 'Horror shorts · Thriller trailers · Dark storytelling',
        spec: 'Upload an AI horror or suspense video (MP4/WebM/MOV) or visual in Admin under Website Media -> Proof & Results.',
        aspectRatio: '16:9' as const,
        isVideoPrimary: false,
      },
      {
        id: 'creation-slot-4',
        slotId: 'proof-creation-4',
        categoryKey: 'advertisement' as const,
        categoryLabel: 'AI Advertisements',
        genreNumber: '04',
        label: 'Product Commercials & Brand Adverts',
        summary:
          'Produce studio-quality product reveals, commercial motion shots and persuasive video ads for businesses, products and social campaigns.',
        useCases: 'Product commercials · Brand promos · Social ads',
        spec: 'Upload an AI commercial or advertisement video/image in Admin under Website Media -> Proof & Results.',
        aspectRatio: '16:9' as const,
        isVideoPrimary: false,
      },
      {
        id: 'creation-slot-3',
        slotId: 'proof-creation-3',
        categoryKey: 'animation' as const,
        categoryLabel: 'Animated Characters',
        genreNumber: '05',
        label: 'Talking Characters & 3D Animation',
        summary:
          'Animate portraits into lip-synced presenters, build consistent 3D characters across scenes and launch creative storytelling series.',
        useCases: 'Talking avatars · 3D shorts · Character series',
        spec: 'Upload an AI animation or talking character video/image in Admin under Website Media -> Proof & Results.',
        aspectRatio: '16:9' as const,
        isVideoPrimary: false,
      },
      {
        id: 'creation-slot-2',
        slotId: 'proof-creation-2',
        categoryKey: 'image' as const,
        categoryLabel: 'AI Images & Visuals',
        genreNumber: '06',
        label: 'Photorealistic Scenes & Studio Visuals',
        summary:
          'Generate ultra-sharp portraits, concept art and luxury product photography that stand out on their own or act as starting frames for AI video.',
        useCases: 'Video key frames · Product visuals · Editorial art',
        spec: 'Upload a photorealistic AI image or showcase video in Admin under Website Media -> Proof & Results.',
        aspectRatio: '16:9' as const,
        isVideoPrimary: false,
      },
    ],
  },
  studentFeedback: {
    areaId: 'proof-area-feedback',
    areaTag: '02 · Member Experiences',
    title:
      "It's One Thing to Hear About It. It's Another to See People's Experiences.",
    description:
      'Every discovery means more when you can see how people are exploring it. Take a look at genuine feedback, reactions and experiences from people engaging with AI resources and creative possibilities.',
    slots: [
      {
        id: 'feedback-slot-1',
        slotId: 'proof-feedback-1',
        featured: true,
        label: 'Featured Member Feedback Screenshot',
        spec: 'Empty media slot · Upload genuine member feedback screenshot in Admin (Student Feedback)',
        aspectRatio: '16:9' as const,
      },
      {
        id: 'feedback-slot-2',
        slotId: 'proof-feedback-2',
        featured: false,
        label: 'Supporting Member Feedback 01',
        spec: 'Empty media slot · Upload genuine member feedback screenshot in Admin',
        aspectRatio: '4:3' as const,
      },
    ],
  },
  memberExperiences: {
    areaId: 'proof-area-experiences',
    areaTag: '02 · Supporting Experiences',
    title: 'Relevant Member Experiences',
    description:
      'Genuine feedback, reactions and experiences from people engaging with AI resources inside the channel.',
    slots: [
      {
        id: 'experience-slot-1',
        slotId: 'proof-experience-1',
        featured: false,
        label: 'Supporting Member Feedback 02',
        spec: 'Empty media slot · Upload genuine member reaction screenshot in Admin',
        aspectRatio: '4:3' as const,
      },
      {
        id: 'experience-slot-2',
        slotId: 'proof-experience-2',
        featured: false,
        label: 'Supporting Member Feedback 03',
        spec: 'Empty media slot · Upload genuine member reaction screenshot in Admin',
        aspectRatio: '4:3' as const,
      },
    ],
  },
  studentCreations: {
    areaId: 'student-creations',
    areaTag: '06 · STUDENT CREATIONS',
    title: 'Student Creations and Project Showcase',
    description:
      'Explore genuine AI videos, images, animations, and creative advertisement projects shared by members practicing what they learn inside Weekly AI Tools.',
    emptyNote:
      'Genuine student-generated media uploaded from the Admin Student Proof Manager appears here automatically.',
    slots: [
      {
        id: 'student-creation-slot-1',
        slotId: 'student-creation-1',
        categoryKey: 'ai-videos' as const,
        categoryLabel: 'AI Videos',
        label: 'Student AI Video Project',
        caption: 'Student-created AI video demonstrating scene composition and motion.',
        spec: 'Empty student creation slot · Upload genuine student AI video or visual in Admin Student Proof Manager',
        aspectRatio: '16:9' as const,
      },
      {
        id: 'student-creation-slot-2',
        slotId: 'student-creation-2',
        categoryKey: 'images-animations' as const,
        categoryLabel: 'Images & Animations',
        label: 'Student AI Image & Animation',
        caption: 'Student-generated AI image or animated character project.',
        spec: 'Empty student creation slot · Upload genuine student AI image or animation in Admin Student Proof Manager',
        aspectRatio: '4:3' as const,
      },
      {
        id: 'student-creation-slot-3',
        slotId: 'student-creation-3',
        categoryKey: 'ai-ads' as const,
        categoryLabel: 'AI Ads & Projects',
        label: 'Student AI Advertisement Project',
        caption: 'Student-produced product advert or promotional creative concept.',
        spec: 'Empty student creation slot · Upload genuine student AI ad project in Admin Student Proof Manager',
        aspectRatio: '16:9' as const,
      },
      {
        id: 'student-creation-slot-4',
        slotId: 'student-creation-4',
        categoryKey: 'ai-videos' as const,
        categoryLabel: 'AI Videos',
        label: 'Student Creative Showcase',
        caption: 'Creative AI visual experiment built using shared workflows.',
        spec: 'Empty student creation slot · Upload genuine student creative project in Admin Student Proof Manager',
        aspectRatio: '4:3' as const,
      },
    ],
  },
  telegramScreenshots: {
    areaId: 'proof-area-screenshots',
    areaTag: '03 · Inside the Channel',
    title: 'And Where Do All These Discoveries Come Together?',
    description:
      "Inside your private Weekly AI Tools Telegram channel, you'll find a growing collection of useful AI resources, practical tutorials, creative demonstrations and discoveries worth exploring.",
    secondaryParagraph:
      'No need to keep searching through countless pages wondering what to try next. Your next resource is waiting in one place.',
    slots: [
      {
        id: 'tg-screenshot-slot-1',
        slotId: 'proof-telegram-screenshot-1',
        screenCaption: 'Channel Feed & Drops',
        label: 'Telegram Channel Screen 01',
        spec: 'Empty screen slot · Upload genuine Telegram channel screenshot in Admin (Telegram Screenshots)',
        aspectRatio: '9:16' as const,
      },
      {
        id: 'tg-screenshot-slot-2',
        slotId: 'proof-telegram-screenshot-2',
        screenCaption: 'Tutorials & Breakdowns',
        label: 'Telegram Channel Screen 02',
        spec: 'Empty screen slot · Upload genuine Telegram channel screenshot in Admin (Telegram Screenshots)',
        aspectRatio: '9:16' as const,
      },
      {
        id: 'tg-screenshot-slot-3',
        slotId: 'proof-telegram-screenshot-3',
        screenCaption: 'Weekly AI Resources',
        label: 'Telegram Channel Screen 03',
        spec: 'Empty screen slot · Upload genuine Telegram channel screenshot in Admin (Telegram Screenshots)',
        aspectRatio: '9:16' as const,
      },
    ],
  },
};

export const STUDENT_CREATION_CATEGORIES = [
  { key: 'all', label: 'All Projects' },
  { key: 'ai-videos', label: 'AI Videos' },
  { key: 'images-animations', label: 'Images & Animations' },
  { key: 'ai-ads', label: 'AI Ads & Projects' },
] as const;

export const STUDENT_TESTIMONIAL_CATEGORIES = [
  { key: 'all', label: 'All Feedback' },
  { key: 'whatsapp', label: 'WhatsApp Feedback' },
  { key: 'comments', label: 'Student Comments' },
  { key: 'experiences', label: 'Learning Experiences' },
] as const;

export const TELEGRAM_PROOF_CATEGORIES = [
  { key: 'all', label: 'All Captures' },
  { key: 'channel', label: 'Channel Previews' },
  { key: 'conversations', label: 'Learning Conversations' },
  { key: 'resources', label: 'Shared Resources' },
] as const;

// ============================================================================
// 9. WHO THE MEMBERSHIP IS FOR
// ============================================================================
export const WHO_ITS_FOR_COPY = {
  kicker: 'WHO THE MEMBERSHIP IS FOR',
  headline: 'Built for People Who Want to Create — Not Just Scroll.',
  subheadline:
    'Whether you are opening your first AI tool or trying to turn raw clips into clean commercials, Weekly AI Tools gives you practical starting points.',
  profiles: [
    {
      number: '01',
      title: 'Curious Beginners',
      description:
        'You want to start generating AI videos, images, and talking portraits without drowning in confusing technical jargon.',
    },
    {
      number: '02',
      title: 'Content Creators & Storytellers',
      description:
        'You create reels, short films, or visual stories and need consistent characters, smoother pacing, and fresh visual ideas.',
    },
    {
      number: '03',
      title: 'Small Brands & Marketers',
      description:
        'You want to produce scroll-stopping product commercials, promotional visuals, and creative campaigns without studio budgets.',
    },
    {
      number: '04',
      title: 'Busy Learners Who Value Curation',
      description:
        'You prefer tested AI tools, clear walkthroughs, and weekly updates organized in one Telegram space instead of endless searching.',
    },
  ],
  honestNoteTitle: 'An Honest Note Before You Join',
  honestNote:
    'Weekly AI Tools is a practical learning and resource membership—not an overnight shortcut button. Your creative results grow as you test the shared tools, apply the prompting breakdowns, and practice building projects step by step.',
};

export const PROOF_CLOSING_COPY = {
  headline: 'You Could Be Exploring Your Next AI Discovery.',
  questionParagraph:
    'Why keep missing useful tools, creative techniques and possibilities you could be exploring?',
  actionParagraph:
    'Get access to the resources and discoveries shared inside Weekly AI Tools.',
  ctaLabel: 'GET ACCESS NOW',
  priceSuffix: 'Private Telegram channel access',
  renewalNote: 'One-time membership · No weekly or monthly renewal.',
};

// ============================================================================
// 5. PRICING AND MEMBERSHIP OFFER
// ============================================================================
export interface PricingBenefitItem {
  id: string;
  number: string;
  iconKey: 'video' | 'image' | 'animation' | 'advertisement' | 'prompting' | 'discoveries';
  title: string;
  description: string;
}

export interface PricingJoinStep {
  id: string;
  stepLabel: string;
  title: string;
  description: string;
}

export const PRICING_SECTION_COPY = {
  kicker: 'LIMITED-TIME MEMBERSHIP OFFER',
  headline: 'Get In Before The Door Gets More Expensive.',
  subheadlinePrefix:
    'Weekly AI Tools gives you a place to discover useful AI resources, explore creative possibilities and learn techniques worth trying. Right now, you can become a member for ',
  subheadlineHighlightIntro: 'just ₦2,000',
  subheadlineMiddle: ' before the membership price increases to ',
  subheadlineHighlightFuture: '₦10,000',
  subheadlineSuffix: '.',
  subheadline:
    'Weekly AI Tools gives you a place to discover useful AI resources, explore creative possibilities and learn techniques worth trying. Right now, you can become a member for just ₦2,000 before the membership price increases to ₦10,000.',
};

export const PRICING_CARD_COPY = {
  title: 'WEEKLY AI TOOLS MEMBERSHIP',
  futurePriceLabel: 'Price after early access expires',
  savingsTemplate: 'Save {SAVINGS} when you join during this offer.',
  highlights: [
    'One-time payment.',
    'No weekly renewal.',
    'No monthly subscription.',
    'Private Telegram access after WhatsApp payment confirmation.',
  ],
  ctaLabel: 'GET ACCESS NOW',
};

export const PRICING_BENEFITS_COPY = {
  heading: 'Everything You Need to Explore More of AI.',
  items: [
    {
      id: 'benefit-video',
      number: '01',
      iconKey: 'video',
      title: 'AI Video Creation',
      description:
        'Discover tools and techniques for creating engaging AI videos, cinematic scenes and visual stories.',
    },
    {
      id: 'benefit-image',
      number: '02',
      iconKey: 'image',
      title: 'AI Image Creation',
      description:
        'Explore image-generation tools for realistic portraits, extraordinary scenes and digital artwork.',
    },
    {
      id: 'benefit-animation',
      number: '03',
      iconKey: 'animation',
      title: 'Animation & Talking Characters',
      description:
        'Discover ways to animate images, create talking portraits and bring characters to life.',
    },
    {
      id: 'benefit-ads',
      number: '04',
      iconKey: 'advertisement',
      title: 'AI Advertisements',
      description:
        'Explore AI resources for promotional videos, product advertisements and creative brand content.',
    },
    {
      id: 'benefit-prompting',
      number: '05',
      iconKey: 'prompting',
      title: 'Prompting Techniques',
      description:
        'Learn practical prompting approaches, creative shortcuts and ways to get better results from AI tools.',
    },
    {
      id: 'benefit-weekly',
      number: '06',
      iconKey: 'discoveries',
      title: 'Weekly Discoveries',
      description:
        'Explore useful AI resources, tutorials, demonstrations and new discoveries shared with members.',
    },
  ] as PricingBenefitItem[],
};

export const PRICING_TELEGRAM_REASSURANCE_COPY = {
  eyebrow: 'WHY TELEGRAM IS USED FOR ACCESS',
  heading: 'Your Membership Access Is Simple.',
  description:
    'We deliver Weekly AI Tools inside a private Telegram channel so every tool link, tutorial video, and weekly discovery stays organized and searchable in one place—without messy feeds or buried messages. Telegram is completely free to download, works on any phone or computer, and never requires a paid Telegram subscription.',
  highlights: [
    'Free Telegram app — no paid Telegram subscription required.',
    'Clean, searchable library of past and weekly AI discoveries.',
    'Works effortlessly on phone, tablet, or desktop.',
    'Private invite link delivered right after WhatsApp confirmation.',
  ],
};

export const PRICING_JOIN_STEPS_COPY = {
  eyebrow: 'HOW TO JOIN',
  heading: 'Three Clear Steps to Enter the Community.',
  steps: [
    {
      id: 'join-step-01',
      stepLabel: 'STEP 01',
      title: 'Open WhatsApp Checkout',
      description:
        'Click any access button to lock in your current membership rate and open your prefilled WhatsApp message.',
    },
    {
      id: 'join-step-02',
      stepLabel: 'STEP 02',
      title: 'Complete Your One-Time Payment',
      description:
        'Complete your single one-time membership payment using the verified payment details shared on WhatsApp.',
    },
    {
      id: 'join-step-03',
      stepLabel: 'STEP 03',
      title: 'Enter the Private Channel',
      description:
        'Once your payment is confirmed on WhatsApp, receive your private Telegram access link and start exploring immediately.',
    },
  ] as PricingJoinStep[],
};

export const PRICING_FINAL_CONVERSION_COPY = {
  headline: 'Your Next AI Discovery Could Be Waiting Inside.',
  description:
    "Don't keep missing useful AI resources, creative techniques and possibilities worth exploring. Secure your private Telegram membership while your early access window is open.",
  ctaLabel: 'GET ACCESS NOW',
  belowCtaTemplate: 'Private Telegram access · One-time membership, no recurring charges.',
};

export const PRICING_FEATURES = [
  'Weekly AI Tools Membership',
  '₦2,000 one-time payment',
  'No weekly or monthly renewal',
  'Ongoing access to the private Telegram channel while the membership remains operational',
  'New AI resources and discoveries shared weekly',
];

// ============================================================================
// 6. FREQUENTLY ASKED QUESTIONS (Exact 6 Questions)
// ============================================================================
export const FAQ_SECTION_COPY = {
  kicker: '05 · Straight Answers',
  headline: 'Frequently Asked Questions',
  subheadline:
    'Everything you need to know before joining the private Telegram channel.',
};

export const FAQ_ITEMS: FaqEntry[] = [
  {
    id: 'faq-01',
    question: 'Is this membership payment recurring?',
    answer:
      'No. It is a single one-time payment with no weekly or monthly subscription renewals.',
  },
  {
    id: 'faq-02',
    question: 'How do I receive access?',
    answer:
      'Click any access button to open WhatsApp checkout. Once your one-time payment is confirmed, you receive your private invite link to join the Telegram channel immediately.',
  },
  {
    id: 'faq-03',
    question: 'Can beginners join?',
    answer:
      'Yes. Every tutorial and guide breaks the process down into clear, practical steps you can follow even if you have never generated an AI video or image before.',
  },
  {
    id: 'faq-04',
    question: 'Can I access the resources with my phone?',
    answer:
      'Yes. The entire membership lives inside Telegram, and many of the featured AI tools and workflows run directly in your mobile browser.',
  },
  {
    id: 'faq-05',
    question: 'Are all the AI tools free?',
    answer:
      'Many of the tools shared inside the channel offer free tiers, daily credits, or free trials, alongside premium tools so you can choose what fits your creative goals.',
  },
  {
    id: 'faq-06',
    question: 'What happens after I join?',
    answer:
      'You get instant access to every tool breakdown, tutorial, and demonstration already published in the channel, plus new AI discoveries added every week.',
  },
];

// ============================================================================
// 7. FINAL CALL TO ACTION
// ============================================================================
export const FINAL_CTA_COPY = {
  kicker: 'Ready to Start Creating?',
  headline:
    'Stop Watching From the Sidelines. Start Creating With AI Today.',
  subheadline:
    'Get curated AI tools, practical visual workflows, and clear weekly guidance inside one private Telegram community.',
  ctaLabel: 'GET ACCESS NOW',
};
