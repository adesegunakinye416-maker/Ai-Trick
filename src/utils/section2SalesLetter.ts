import type { SectionAssignmentRecord } from './mediaLibrary.ts';
import { splitTextAtCursorForMedia } from './visualEditor.ts';

export const SECTION2_SALES_LETTER_DOC_ID = 'section-2-showcase';
export const SECTION2_SALES_LETTER_STORAGE_KEY =
  'weekly_ai_tools_section2_sales_letter_v1';
export const SECTION2_SALES_LETTER_UPDATED_EVENT =
  'weekly_ai_tools_section2_sales_letter_updated';

export const MAX_SECTION2_BLOCKS = 80;
export const MAX_SECTION2_STRIP_VIDEOS = 30;
export const MAX_SECTION2_TEXT_LENGTH = 4000;

export type Section2BlockType =
  | 'heading'
  | 'paragraph'
  | 'media'
  | 'video-strip';

export type Section2HeadingLevel = 'h2' | 'h3';
export type Section2ParagraphVariant =
  | 'body'
  | 'lead'
  | 'italic-beat'
  | 'bold-statement'
  | 'quote';
export type Section2TextAlign = 'center' | 'left';
export type Section2MediaAspectRatio = '16:9' | '4:3' | '1:1' | '9:16' | 'auto';
export type Section2BlockSpaceAfter = 'tight' | 'normal' | 'relaxed' | 'spacious';
export type Section2AttachedMediaLayout = 'below' | 'above' | 'left' | 'right';

export interface Section2AttachedMedia {
  assetId: string;
  publicId: string;
  secureUrl: string;
  posterUrl: string;
  resourceType: 'image' | 'video' | 'none';
  title: string;
  caption: string;
  aspectRatio?: Section2MediaAspectRatio;
  layout?: Section2AttachedMediaLayout;
  objectFit?: 'contain' | 'cover';
  focalPosition?: 'center' | 'top' | 'top-center' | 'bottom' | 'left' | 'right';
}

export type Section2StripDirection = 'rtl' | 'ltr';
export type Section2StripSpeed = 'slow' | 'normal' | 'fast';

export interface Section2StripVideoItem {
  id: string;
  assetId: string;
  publicId: string;
  secureUrl: string;
  posterUrl: string;
  resourceType: 'video' | 'image';
  title: string;
  caption?: string;
}

export interface Section2Block {
  id: string;
  type: Section2BlockType;
  spaceAfter?: Section2BlockSpaceAfter;
  // Heading fields
  level?: Section2HeadingLevel;
  // Heading & Paragraph text fields
  text?: string;
  align?: Section2TextAlign;
  variant?: Section2ParagraphVariant;
  highlightPhrase?: string;
  // Optional attached image or video paired directly with any heading or paragraph
  attachedMedia?: Section2AttachedMedia;
  // Standalone Media block fields
  resourceType?: 'image' | 'video';
  assetId?: string;
  publicId?: string;
  secureUrl?: string;
  posterUrl?: string;
  title?: string;
  caption?: string;
  aspectRatio?: Section2MediaAspectRatio;
  // Video Strip fields
  stripKey?: string;
  direction?: Section2StripDirection;
  speed?: Section2StripSpeed;
  label?: string;
  videos?: Section2StripVideoItem[];
}

export interface Section2SalesLetterDocument {
  docId: 'section-2-showcase';
  kicker: string;
  blocks: Section2Block[];
  isPublic: boolean;
  updatedAt: number;
}

export interface Section2SeedMediaOptions {
  assignments?: Record<string, SectionAssignmentRecord>;
  dynamicCreationRecords?: SectionAssignmentRecord[];
}

export function createSection2Id(prefix = 's2b'): string {
  const safePrefix =
    prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 's2b';
  return `${safePrefix}_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 7)}`;
}

export function sanitizeSection2MediaUrl(rawUrl: unknown): string {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim().slice(0, 1000);
  if (!trimmed) return '';
  if (trimmed.startsWith('https://')) return trimmed;
  if (trimmed.startsWith('/assets/')) return trimmed;
  return '';
}

function clampString(val: unknown, maxLen: number, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  return val.slice(0, maxLen);
}

function clampTrimmedString(
  val: unknown,
  maxLen: number,
  fallback = ''
): string {
  if (typeof val !== 'string') return fallback;
  return val.trim().slice(0, maxLen);
}

export function sanitizeStripVideoItem(
  raw: unknown
): Section2StripVideoItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const secureUrl = sanitizeSection2MediaUrl(obj.secureUrl);
  if (!secureUrl) return null;

  const rawId = clampTrimmedString(obj.id, 128);
  const id =
    rawId && /^[a-zA-Z0-9_-]+$/.test(rawId)
      ? rawId
      : createSection2Id('vid');

  return {
    id,
    assetId: clampTrimmedString(obj.assetId, 128),
    publicId: clampTrimmedString(obj.publicId, 300),
    secureUrl,
    posterUrl: sanitizeSection2MediaUrl(obj.posterUrl),
    resourceType: obj.resourceType === 'image' ? 'image' : 'video',
    title: clampTrimmedString(obj.title, 160, 'AI Showcase Clip') || 'AI Showcase Clip',
    caption: clampTrimmedString(obj.caption, 200),
  };
}

function sanitizeSection2AttachedMedia(
  raw: unknown
): Section2AttachedMedia | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const secureUrl = sanitizeSection2MediaUrl(obj.secureUrl);
  const resourceType =
    obj.resourceType === 'video' || obj.resourceType === 'image'
      ? obj.resourceType
      : secureUrl
        ? 'image'
        : 'none';
  const aspectRatio: Section2MediaAspectRatio =
    obj.aspectRatio === '16:9' ||
    obj.aspectRatio === '4:3' ||
    obj.aspectRatio === '1:1' ||
    obj.aspectRatio === '9:16' ||
    obj.aspectRatio === 'auto'
      ? obj.aspectRatio
      : 'auto';
  const layout: Section2AttachedMediaLayout =
    obj.layout === 'above' || obj.layout === 'left' || obj.layout === 'right'
      ? obj.layout
      : 'below';

  return {
    assetId: clampTrimmedString(obj.assetId, 128),
    publicId: clampTrimmedString(obj.publicId, 300),
    secureUrl,
    posterUrl: sanitizeSection2MediaUrl(obj.posterUrl),
    resourceType: secureUrl ? resourceType : 'none',
    title: clampTrimmedString(obj.title, 160),
    caption: clampTrimmedString(obj.caption, 400),
    aspectRatio,
    layout,
    objectFit: obj.objectFit === 'cover' ? 'cover' : 'contain',
    focalPosition:
      obj.focalPosition === 'top' ||
      obj.focalPosition === 'top-center' ||
      obj.focalPosition === 'bottom' ||
      obj.focalPosition === 'left' ||
      obj.focalPosition === 'right'
        ? obj.focalPosition
        : 'center',
  };
}

export function sanitizeSection2Block(raw: unknown): Section2Block | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const type = obj.type;
  if (
    type !== 'heading' &&
    type !== 'paragraph' &&
    type !== 'media' &&
    type !== 'video-strip'
  ) {
    return null;
  }

  const rawId = clampTrimmedString(obj.id, 128);
  const id =
    rawId && /^[a-zA-Z0-9_-]+$/.test(rawId) ? rawId : createSection2Id('blk');
  const spaceAfter: Section2BlockSpaceAfter | undefined =
    obj.spaceAfter === 'tight' ||
    obj.spaceAfter === 'normal' ||
    obj.spaceAfter === 'relaxed' ||
    obj.spaceAfter === 'spacious'
      ? obj.spaceAfter
      : undefined;

  if (type === 'heading') {
    const attachedMedia = sanitizeSection2AttachedMedia(obj.attachedMedia);
    return {
      id,
      type: 'heading',
      ...(spaceAfter ? { spaceAfter } : {}),
      level: obj.level === 'h3' ? 'h3' : 'h2',
      text: clampString(obj.text, MAX_SECTION2_TEXT_LENGTH, ''),
      align: obj.align === 'left' ? 'left' : 'center',
      highlightPhrase: clampTrimmedString(obj.highlightPhrase, 200),
      ...(attachedMedia ? { attachedMedia } : {}),
    };
  }

  if (type === 'paragraph') {
    const validVariant: Section2ParagraphVariant =
      obj.variant === 'lead' ||
      obj.variant === 'italic-beat' ||
      obj.variant === 'bold-statement' ||
      obj.variant === 'quote'
        ? obj.variant
        : 'body';
    const attachedMedia = sanitizeSection2AttachedMedia(obj.attachedMedia);
    return {
      id,
      type: 'paragraph',
      ...(spaceAfter ? { spaceAfter } : {}),
      text: clampString(obj.text, MAX_SECTION2_TEXT_LENGTH, ''),
      variant: validVariant,
      align: obj.align === 'left' ? 'left' : 'center',
      highlightPhrase: clampTrimmedString(obj.highlightPhrase, 200),
      ...(attachedMedia ? { attachedMedia } : {}),
    };
  }

  if (type === 'media') {
    const aspectRatio: Section2MediaAspectRatio =
      obj.aspectRatio === '16:9' ||
      obj.aspectRatio === '4:3' ||
      obj.aspectRatio === '1:1' ||
      obj.aspectRatio === '9:16' ||
      obj.aspectRatio === 'auto'
        ? obj.aspectRatio
        : 'auto';
    return {
      id,
      type: 'media',
      ...(spaceAfter ? { spaceAfter } : {}),
      resourceType: obj.resourceType === 'video' ? 'video' : 'image',
      assetId: clampTrimmedString(obj.assetId, 128),
      publicId: clampTrimmedString(obj.publicId, 300),
      secureUrl: sanitizeSection2MediaUrl(obj.secureUrl),
      posterUrl: sanitizeSection2MediaUrl(obj.posterUrl),
      title: clampTrimmedString(obj.title, 160),
      caption: clampTrimmedString(obj.caption, 400),
      aspectRatio,
    };
  }

  // video-strip
  const rawVideos = Array.isArray(obj.videos) ? obj.videos : [];
  const videos: Section2StripVideoItem[] = [];
  for (const item of rawVideos) {
    if (videos.length >= MAX_SECTION2_STRIP_VIDEOS) break;
    const sanitized = sanitizeStripVideoItem(item);
    if (sanitized) videos.push(sanitized);
  }

  const speed: Section2StripSpeed =
    obj.speed === 'slow' || obj.speed === 'fast' ? obj.speed : 'normal';

  return {
    id,
    type: 'video-strip',
    ...(spaceAfter ? { spaceAfter } : {}),
    stripKey: clampTrimmedString(obj.stripKey, 64, 'strip-1') || 'strip-1',
    direction: obj.direction === 'ltr' ? 'ltr' : 'rtl',
    speed,
    label: clampTrimmedString(obj.label, 120),
    caption: clampTrimmedString(obj.caption, 280),
    videos,
  };
}

function collectSeedVideosFromAssignments(
  seed?: Section2SeedMediaOptions
): {
  strip1: Section2StripVideoItem[];
  strip2: Section2StripVideoItem[];
  spotlight?: SectionAssignmentRecord;
} {
  if (!seed?.assignments) {
    return { strip1: [], strip2: [] };
  }

  const creationRecords: SectionAssignmentRecord[] = [];
  for (let i = 1; i <= 8; i += 1) {
    const rec = seed.assignments[`proof-creation-${i}`];
    if (
      rec &&
      rec.visible !== false &&
      rec.assignedAssetId &&
      sanitizeSection2MediaUrl(rec.secureUrl)
    ) {
      creationRecords.push(rec);
    }
  }

  if (Array.isArray(seed.dynamicCreationRecords)) {
    for (const rec of seed.dynamicCreationRecords) {
      if (
        rec &&
        rec.visible !== false &&
        rec.assignedAssetId &&
        sanitizeSection2MediaUrl(rec.secureUrl) &&
        !creationRecords.some((existing) => existing.slotId === rec.slotId)
      ) {
        creationRecords.push(rec);
      }
    }
  }

  const toStripItem = (
    rec: SectionAssignmentRecord,
    fallbackTitle: string
  ): Section2StripVideoItem => ({
    id: createSection2Id('vid'),
    assetId: rec.assignedAssetId,
    publicId: rec.publicId || '',
    secureUrl: sanitizeSection2MediaUrl(rec.secureUrl),
    posterUrl: sanitizeSection2MediaUrl(rec.posterUrl),
    resourceType: rec.resourceType === 'image' ? 'image' : 'video',
    title: rec.assetTitle?.trim() || fallbackTitle,
    caption: '',
  });

  const strip1: Section2StripVideoItem[] = [];
  const strip2: Section2StripVideoItem[] = [];

  creationRecords.forEach((rec, idx) => {
    const item = toStripItem(rec, rec.slotLabel || `AI Creation ${idx + 1}`);
    if (idx % 2 === 0) {
      strip1.push(item);
    } else {
      strip2.push(item);
    }
  });

  const spotlight = seed.assignments['showcase-characters-feature-image'];
  const validSpotlight =
    spotlight &&
    spotlight.visible !== false &&
    spotlight.assignedAssetId &&
    sanitizeSection2MediaUrl(spotlight.secureUrl)
      ? spotlight
      : undefined;

  return { strip1, strip2, spotlight: validSpotlight };
}

export function createDefaultSection2SalesLetter(
  seed?: Section2SeedMediaOptions
): Section2SalesLetterDocument {
  const { strip1, strip2, spotlight } = collectSeedVideosFromAssignments(seed);

  const blocks: Section2Block[] = [
    {
      id: 's2-heading-main',
      type: 'heading',
      level: 'h2',
      text: 'Look at What AI Can Help You Create',
      align: 'center',
      highlightPhrase: 'Look at What AI Can Help You Create',
    },
    {
      id: 's2-para-open-1',
      type: 'paragraph',
      text: 'Imagine opening your phone or laptop with a real idea in your head...',
      variant: 'lead',
      align: 'center',
    },
    {
      id: 's2-para-open-2',
      type: 'paragraph',
      text: '...and knowing the exact workflow to turn that idea into cinematic AI scenes, gripping stories, product commercials, and animated characters.',
      variant: 'body',
      align: 'center',
      highlightPhrase: 'exact workflow',
    },
    {
      id: 's2-strip-1',
      type: 'video-strip',
      stripKey: 'strip-1',
      direction: 'rtl',
      speed: 'normal',
      label: 'Video Strip One · Continuous Showcase',
      caption: 'Tap any video to open full screen with playback controls.',
      videos: strip1,
    },
    {
      id: 's2-para-mid-1',
      type: 'paragraph',
      text: 'Most people only scratch the surface of AI.',
      variant: 'bold-statement',
      align: 'center',
    },
    {
      id: 's2-para-mid-2',
      type: 'paragraph',
      text: 'Not because AI lacks the power — ==but because they never see which tools work together.==',
      variant: 'italic-beat',
      align: 'center',
    },
    {
      id: 's2-para-mid-3',
      type: 'paragraph',
      text: 'Once you see the right combination of prompts, visual tools, and simple editing sequences, everything changes. You stop guessing and start directing visuals people actually stop to watch.',
      variant: 'body',
      align: 'center',
      highlightPhrase: 'stop guessing',
    },
    {
      id: 's2-strip-2',
      type: 'video-strip',
      stripKey: 'strip-2',
      direction: 'ltr',
      speed: 'normal',
      label: 'Video Strip Two · More AI Creations',
      caption: 'Tap any clip to watch larger with sound controls.',
      videos: strip2,
    },
  ];

  if (spotlight) {
    blocks.push({
      id: 's2-media-spotlight',
      type: 'media',
      resourceType: spotlight.resourceType === 'video' ? 'video' : 'image',
      assetId: spotlight.assignedAssetId,
      publicId: spotlight.publicId || '',
      secureUrl: sanitizeSection2MediaUrl(spotlight.secureUrl),
      posterUrl: sanitizeSection2MediaUrl(spotlight.posterUrl),
      title: spotlight.assetTitle?.trim() || 'Characters & Animation Highlight',
      caption: spotlight.altText?.trim() || '',
      aspectRatio: '16:9',
    });
  }

  blocks.push({
    id: 's2-para-close-1',
    type: 'paragraph',
    text: 'Every visual demonstration inside Weekly AI Tools comes from practical workflows you can run straight from your phone or computer.',
    variant: 'lead',
    align: 'center',
    highlightPhrase: 'phone or computer',
  });

  return {
    docId: SECTION2_SALES_LETTER_DOC_ID,
    kicker: '01 · WHAT AI CAN CREATE',
    blocks,
    isPublic: true,
    updatedAt: 0,
  };
}

export function sanitizeSection2SalesLetterDocument(
  raw: unknown,
  fallbackSeed?: Section2SeedMediaOptions
): Section2SalesLetterDocument {
  const fallback = createDefaultSection2SalesLetter(fallbackSeed);
  if (!raw || typeof raw !== 'object') {
    return fallback;
  }
  const obj = raw as Record<string, unknown>;
  const rawBlocks = Array.isArray(obj.blocks) ? obj.blocks : null;

  const blocks: Section2Block[] = [];
  if (rawBlocks) {
    for (const blk of rawBlocks) {
      if (blocks.length >= MAX_SECTION2_BLOCKS) break;
      const sanitized = sanitizeSection2Block(blk);
      if (sanitized) blocks.push(sanitized);
    }
  }

  const kicker =
    typeof obj.kicker === 'string'
      ? obj.kicker.trim().slice(0, 120)
      : fallback.kicker;

  return {
    docId: SECTION2_SALES_LETTER_DOC_ID,
    kicker,
    blocks: rawBlocks ? blocks : fallback.blocks,
    isPublic: true,
    updatedAt:
      typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt)
        ? obj.updatedAt
        : 0,
  };
}

export function validateSection2SalesLetterDocument(raw: unknown): {
  valid: boolean;
  errors: string[];
  sanitized: Section2SalesLetterDocument;
} {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return {
      valid: false,
      errors: ['Section 2 document payload must be an object.'],
      sanitized: createDefaultSection2SalesLetter(),
    };
  }
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.blocks)) {
    errors.push('Blocks list is required.');
  } else if (obj.blocks.length > MAX_SECTION2_BLOCKS) {
    errors.push(`Maximum of ${MAX_SECTION2_BLOCKS} blocks allowed.`);
  }

  const sanitized = sanitizeSection2SalesLetterDocument(raw);
  if (sanitized.blocks.length === 0) {
    errors.push('Keep at least one content block in the Section 2 sales letter.');
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized,
  };
}

export function createNewSection2Block(
  type: Section2BlockType,
  options: {
    direction?: Section2StripDirection;
    stripKey?: string;
    level?: Section2HeadingLevel;
  } = {}
): Section2Block {
  const id = createSection2Id(type === 'video-strip' ? 'strip' : type);
  switch (type) {
    case 'heading':
      return {
        id,
        type: 'heading',
        level: options.level === 'h3' ? 'h3' : 'h2',
        text: 'Write your subheading here...',
        align: 'center',
        highlightPhrase: '',
      };
    case 'paragraph':
      return {
        id,
        type: 'paragraph',
        text: 'Write your paragraph here...',
        variant: 'body',
        align: 'center',
        highlightPhrase: '',
      };
    case 'media':
      return {
        id,
        type: 'media',
        resourceType: 'image',
        assetId: '',
        publicId: '',
        secureUrl: '',
        posterUrl: '',
        title: '',
        caption: '',
        aspectRatio: '16:9',
      };
    case 'video-strip':
    default: {
      const direction: Section2StripDirection =
        options.direction === 'ltr' ? 'ltr' : 'rtl';
      const stripKey =
        options.stripKey || (direction === 'ltr' ? 'strip-2' : 'strip-1');
      return {
        id,
        type: 'video-strip',
        stripKey,
        direction,
        speed: 'normal',
        label:
          direction === 'rtl'
            ? 'Video Strip (Right → Left)'
            : 'Video Strip (Left → Right)',
        caption: 'Tap any video to view larger with playback controls.',
        videos: [],
      };
    }
  }
}

export function insertSection2BlockAfter(
  blocks: Section2Block[],
  afterBlockId: string | null,
  newBlock: Section2Block
): Section2Block[] {
  if (blocks.length >= MAX_SECTION2_BLOCKS) return blocks;
  if (!afterBlockId) {
    return [newBlock, ...blocks];
  }
  const idx = blocks.findIndex((b) => b.id === afterBlockId);
  if (idx === -1) {
    return [...blocks, newBlock];
  }
  const next = [...blocks];
  next.splice(idx + 1, 0, newBlock);
  return next;
}

export function moveSection2Block(
  blocks: Section2Block[],
  blockId: string,
  direction: 'up' | 'down'
): Section2Block[] {
  const idx = blocks.findIndex((b) => b.id === blockId);
  if (idx === -1) return blocks;
  const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= blocks.length) return blocks;
  const next = [...blocks];
  const [moved] = next.splice(idx, 1);
  next.splice(targetIdx, 0, moved);
  return next;
}

export function reorderSection2Blocks(
  blocks: Section2Block[],
  fromIndex: number,
  toIndex: number
): Section2Block[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= blocks.length ||
    toIndex >= blocks.length ||
    fromIndex === toIndex
  ) {
    return blocks;
  }
  const next = [...blocks];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function duplicateSection2Block(
  blocks: Section2Block[],
  blockId: string
): Section2Block[] {
  if (blocks.length >= MAX_SECTION2_BLOCKS) return blocks;
  const idx = blocks.findIndex((b) => b.id === blockId);
  if (idx === -1) return blocks;
  const orig = blocks[idx];
  const cloned: Section2Block = {
    ...orig,
    id: createSection2Id(orig.type === 'video-strip' ? 'strip' : orig.type),
    attachedMedia: orig.attachedMedia ? { ...orig.attachedMedia } : undefined,
    videos: orig.videos
      ? orig.videos.map((v) => ({ ...v, id: createSection2Id('vid') }))
      : undefined,
  };
  const next = [...blocks];
  next.splice(idx + 1, 0, cloned);
  return next;
}

export function deleteSection2Block(
  blocks: Section2Block[],
  blockId: string
): Section2Block[] {
  return blocks.filter((b) => b.id !== blockId);
}

export function updateSection2Block(
  blocks: Section2Block[],
  blockId: string,
  patch: Partial<Section2Block>
): Section2Block[] {
  return blocks.map((blk) => (blk.id === blockId ? { ...blk, ...patch } : blk));
}

export function insertSection2MediaAtCursor(
  blocks: Section2Block[],
  blockId: string,
  cursorOffset: number,
  currentText?: string
): { nextBlocks: Section2Block[]; insertedMediaBlock: Section2Block | null } {
  if (blocks.length >= MAX_SECTION2_BLOCKS) {
    return { nextBlocks: blocks, insertedMediaBlock: null };
  }
  const idx = blocks.findIndex((b) => b.id === blockId);
  if (idx === -1) {
    return { nextBlocks: blocks, insertedMediaBlock: null };
  }
  const target = blocks[idx];
  const rawText = currentText ?? target.text ?? '';
  const newMediaBlock = createNewSection2Block('media');
  newMediaBlock.title = 'Write-Up Image or Video';

  if (target.type === 'paragraph') {
    const split = splitTextAtCursorForMedia(rawText, cursorOffset);
    const next = [...blocks];

    if (split.position === 'before') {
      if (split.after !== target.text) {
        next[idx] = { ...target, text: split.after };
      }
      next.splice(idx, 0, newMediaBlock);
      return { nextBlocks: next, insertedMediaBlock: newMediaBlock };
    }

    if (split.position === 'after') {
      next[idx] = { ...target, text: split.before };
      next.splice(idx + 1, 0, newMediaBlock);
      return { nextBlocks: next, insertedMediaBlock: newMediaBlock };
    }

    // middle: split paragraph cleanly so media appears right at the blinking cursor line
    if (blocks.length + 2 > MAX_SECTION2_BLOCKS) {
      next[idx] = { ...target, text: rawText };
      next.splice(idx + 1, 0, newMediaBlock);
      return { nextBlocks: next, insertedMediaBlock: newMediaBlock };
    }

    const tailPara = createNewSection2Block('paragraph');
    tailPara.text = split.after;
    tailPara.variant = target.variant || 'body';
    tailPara.align = target.align || 'center';
    if (target.spaceAfter) tailPara.spaceAfter = target.spaceAfter;

    next[idx] = { ...target, text: split.before };
    next.splice(idx + 1, 0, newMediaBlock, tailPara);
    return { nextBlocks: next, insertedMediaBlock: newMediaBlock };
  }

  // Heading or non-paragraph block: honor before (cursor at start) vs after
  const split = splitTextAtCursorForMedia(rawText, cursorOffset);
  const next = [...blocks];
  if (target.type === 'heading' && rawText !== target.text) {
    next[idx] = { ...target, text: rawText };
  }
  const insertIndex = split.position === 'before' ? idx : idx + 1;
  next.splice(insertIndex, 0, newMediaBlock);
  return { nextBlocks: next, insertedMediaBlock: newMediaBlock };
}

export function addVideoToStrip(
  blocks: Section2Block[],
  blockId: string,
  videoItem: Omit<Section2StripVideoItem, 'id'> & { id?: string }
): Section2Block[] {
  return blocks.map((blk) => {
    if (blk.id !== blockId || blk.type !== 'video-strip') return blk;
    const current = blk.videos || [];
    if (current.length >= MAX_SECTION2_STRIP_VIDEOS) return blk;
    const clean = sanitizeStripVideoItem({
      ...videoItem,
      id: videoItem.id || createSection2Id('vid'),
    });
    if (!clean) return blk;
    return {
      ...blk,
      videos: [...current, clean],
    };
  });
}

export function removeVideoFromStrip(
  blocks: Section2Block[],
  blockId: string,
  videoItemId: string
): Section2Block[] {
  return blocks.map((blk) => {
    if (blk.id !== blockId || blk.type !== 'video-strip') return blk;
    return {
      ...blk,
      videos: (blk.videos || []).filter((v) => v.id !== videoItemId),
    };
  });
}

export function moveVideoInStrip(
  blocks: Section2Block[],
  blockId: string,
  videoItemId: string,
  direction: 'left' | 'right'
): Section2Block[] {
  return blocks.map((blk) => {
    if (blk.id !== blockId || blk.type !== 'video-strip') return blk;
    const list = [...(blk.videos || [])];
    const idx = list.findIndex((v) => v.id === videoItemId);
    if (idx === -1) return blk;
    const targetIdx = direction === 'left' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= list.length) return blk;
    const [moved] = list.splice(idx, 1);
    list.splice(targetIdx, 0, moved);
    return {
      ...blk,
      videos: list,
    };
  });
}

export function updateVideoInStrip(
  blocks: Section2Block[],
  blockId: string,
  videoItemId: string,
  patch: Partial<Section2StripVideoItem>
): Section2Block[] {
  return blocks.map((blk) => {
    if (blk.id !== blockId || blk.type !== 'video-strip') return blk;
    return {
      ...blk,
      videos: (blk.videos || []).map((v) =>
        v.id === videoItemId ? { ...v, ...patch } : v
      ),
    };
  });
}

/**
 * Repeats strip items enough times so a single track spans wide viewports cleanly
 * before duplicating once for the seamless -50% marquee loop.
 */
export function buildSeamlessStripLoop<T>(items: T[], minItems = 4): T[] {
  if (!items || items.length === 0) return [];
  const out: T[] = [];
  while (out.length < Math.max(items.length, minItems)) {
    out.push(...items);
  }
  return out;
}

export type InlineTextStyleKind = 'normal' | 'bold' | 'italic' | 'accent';

export interface InlineTextSpan {
  text: string;
  style: InlineTextStyleKind;
}

/**
 * Parses lightweight inline formatting markers (`==accent==`, `**bold**`, `_italic_`)
 * and optional block-level highlightPhrase into safe React-ready text spans.
 */
export function parseInlineSalesTypography(
  rawText: string,
  highlightPhrase?: string
): InlineTextSpan[] {
  const text = rawText || '';
  if (!text) return [];

  const spans: InlineTextSpan[] = [];
  const tokenRegex = /(==[^=]+==|\*\*[^*]+\*\*|_[^_]+_)/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIdx) {
      spans.push({ text: text.slice(lastIdx, match.index), style: 'normal' });
    }
    const token = match[0];
    if (token.startsWith('==') && token.endsWith('==')) {
      spans.push({ text: token.slice(2, -2), style: 'accent' });
    } else if (token.startsWith('**') && token.endsWith('**')) {
      spans.push({ text: token.slice(2, -2), style: 'bold' });
    } else if (token.startsWith('_') && token.endsWith('_')) {
      spans.push({ text: token.slice(1, -1), style: 'italic' });
    }
    lastIdx = match.index + token.length;
  }

  if (lastIdx < text.length) {
    spans.push({ text: text.slice(lastIdx), style: 'normal' });
  }

  const phrase = (highlightPhrase || '').trim();
  if (!phrase) return spans;

  const lowerPhrase = phrase.toLowerCase();
  const result: InlineTextSpan[] = [];
  let appliedHighlight = false;

  for (const span of spans) {
    if (span.style !== 'normal' || appliedHighlight) {
      result.push(span);
      continue;
    }
    const idx = span.text.toLowerCase().indexOf(lowerPhrase);
    if (idx === -1) {
      result.push(span);
      continue;
    }
    appliedHighlight = true;
    if (idx > 0) {
      result.push({ text: span.text.slice(0, idx), style: 'normal' });
    }
    result.push({
      text: span.text.slice(idx, idx + phrase.length),
      style: 'accent',
    });
    if (idx + phrase.length < span.text.length) {
      result.push({
        text: span.text.slice(idx + phrase.length),
        style: 'normal',
      });
    }
  }

  return result;
}

export function loadLocalSection2SalesLetter(
  fallbackSeed?: Section2SeedMediaOptions
): Section2SalesLetterDocument {
  if (typeof window === 'undefined') {
    return createDefaultSection2SalesLetter(fallbackSeed);
  }
  try {
    const raw = window.localStorage.getItem(SECTION2_SALES_LETTER_STORAGE_KEY);
    if (!raw) return createDefaultSection2SalesLetter(fallbackSeed);
    const parsed = JSON.parse(raw) as unknown;
    return sanitizeSection2SalesLetterDocument(parsed, fallbackSeed);
  } catch {
    return createDefaultSection2SalesLetter(fallbackSeed);
  }
}

export function saveLocalSection2SalesLetter(
  doc: Section2SalesLetterDocument
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      SECTION2_SALES_LETTER_STORAGE_KEY,
      JSON.stringify(doc)
    );
    window.dispatchEvent(new Event(SECTION2_SALES_LETTER_UPDATED_EVENT));
  } catch {
    // ignore storage quota errors
  }
}
