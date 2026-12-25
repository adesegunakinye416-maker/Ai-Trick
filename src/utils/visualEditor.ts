import type { LandingCopyOverrides } from './landingCopy.ts';
import {
  sanitizeCustomAspectRatio,
  type MediaFocalPosition,
  type MediaObjectFit,
  type SectionAssignmentRecord,
} from './mediaLibrary.ts';
import type { PageSectionConfig } from './pageBuilder.ts';
import type { Section2SalesLetterDocument } from './section2SalesLetter.ts';

export const VISUAL_EDITOR_PUBLISHED_DOC_ID = 'published';
export const VISUAL_EDITOR_DRAFT_DOC_ID = 'draft';
export const VISUAL_EDITOR_DRAFT_LOCAL_KEY = 'weekly_ai_tools_visual_editor_draft_v1';
export const VISUAL_EDITOR_PUBLISHED_LOCAL_KEY = 'weekly_ai_tools_visual_editor_published_v1';
export const VISUAL_EDITOR_UPDATED_EVENT = 'weekly-ai-tools-visual-editor-updated';

export const MAX_TEXT_STYLE_ENTRIES = 400;
export const MAX_MEDIA_SETTING_ENTRIES = 200;
export const MAX_UNDO_HISTORY = 40;

export type TextStyleSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl';
export type TextStyleAlign = 'left' | 'center' | 'right';

export const MIN_TEXT_FONT_SIZE_PX = 12;
export const MAX_TEXT_FONT_SIZE_PX = 72;

export interface TextStyleOverride {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  align?: TextStyleAlign;
  fontSize?: TextStyleSize;
  fontSizePx?: number;
  color?: string;
}

export type MediaAspectChoice = 'auto' | '16:9' | '4:3' | '1:1' | '9:16';
export type MediaWidthChoice = 'full' | 'large' | 'medium';

export interface MediaPresentationOverride {
  aspectRatio?: MediaAspectChoice;
  customAspect?: string;
  objectFit?: MediaObjectFit;
  focalPosition?: MediaFocalPosition;
  maxWidth?: MediaWidthChoice;
  autoPlay?: boolean;
  muted?: boolean;
  loop?: boolean;
  controls?: boolean;
  posterUrl?: string;
  hidden?: boolean;
  inlineMediaUrl?: string;
  inlinePublicId?: string;
  inlineResourceType?: 'image' | 'video';
  inlineTitle?: string;
  inlineCaption?: string;
}

export interface VisualEditorMeta {
  textStyles: Record<string, TextStyleOverride>;
  mediaSettings: Record<string, MediaPresentationOverride>;
  updatedAt: number;
}

export interface VisualEditorDraftSnapshot {
  copyOverrides: LandingCopyOverrides;
  textStyles: Record<string, TextStyleOverride>;
  pageSections: PageSectionConfig[];
  section2SalesLetter: Section2SalesLetterDocument;
  assignments: Record<string, SectionAssignmentRecord>;
  mediaSettings: Record<string, MediaPresentationOverride>;
  updatedAt: number;
}

export const DEFAULT_VISUAL_EDITOR_META: VisualEditorMeta = {
  textStyles: {},
  mediaSettings: {},
  updatedAt: 0,
};

export const TEXT_COLOR_SWATCHES: Array<{ label: string; hex: string }> = [
  { label: 'Default', hex: '' },
  { label: 'White', hex: '#FFFFFF' },
  { label: 'Soft White', hex: '#F5F6F8' },
  { label: 'Deep Ink', hex: '#151515' },
  { label: 'Electric Lime', hex: '#C8F542' },
  { label: 'Violet Accent', hex: '#8B5CF6' },
  { label: 'Slate Gray', hex: '#9BA3B8' },
  { label: 'Sky Blue', hex: '#38BDF8' },
  { label: 'Warm Coral', hex: '#FCA5A5' },
];

export const HIGHLIGHT_COLOR_SWATCHES: Array<{ label: string; hex: string }> = [
  { label: 'Clear', hex: '' },
  { label: 'Electric Lime', hex: '#C8F542' },
  { label: 'Warm Yellow', hex: '#FEF08A' },
  { label: 'Sky Cyan', hex: '#A5F3FC' },
  { label: 'Soft Coral', hex: '#FECDD3' },
  { label: 'Soft Violet', hex: '#DDD6FE' },
  { label: 'Mint Green', hex: '#A7F3D0' },
];

export const TEXT_SIZE_OPTIONS: Array<{
  id: TextStyleSize;
  label: string;
  className: string;
  px: number;
}> = [
  { id: 'xs', label: 'XS', className: 'text-xs sm:text-sm', px: 13 },
  { id: 'sm', label: 'S', className: 'text-sm sm:text-base', px: 15 },
  { id: 'md', label: 'M', className: 'text-base sm:text-lg', px: 17 },
  { id: 'lg', label: 'L', className: 'text-lg sm:text-2xl', px: 21 },
  { id: 'xl', label: 'XL', className: 'text-2xl sm:text-3xl', px: 26 },
  { id: '2xl', label: '2XL', className: 'text-3xl sm:text-4xl', px: 34 },
  { id: '3xl', label: '3XL', className: 'text-4xl sm:text-5xl', px: 44 },
];

const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;
const SAFE_KEY_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export function sanitizeHexColor(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  return HEX_COLOR_REGEX.test(trimmed) ? trimmed.toUpperCase() : '';
}

export function clampFontSizePx(raw: unknown): number | undefined {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return undefined;
  return Math.max(MIN_TEXT_FONT_SIZE_PX, Math.min(MAX_TEXT_FONT_SIZE_PX, Math.round(raw)));
}

export function getReadableHighlightTextColor(bgHex: string): string {
  const clean = sanitizeHexColor(bgHex);
  if (!clean) return '#101323';
  const r = parseInt(clean.slice(1, 3), 16);
  const g = parseInt(clean.slice(3, 5), 16);
  const b = parseInt(clean.slice(5, 7), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance >= 0.48 ? '#101323' : '#FFFFFF';
}

export function sanitizeVisualText(raw: unknown, maxLen = 4000): string {
  if (typeof raw !== 'string') return '';
  // Strip potentially unsafe HTML/script/handler tags without distorting plain text
  return raw
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, '')
    .replace(/<\/?[^>]+(>|$)/g, '')
    .replace(/javascript:/gi, '')
    .slice(0, maxLen);
}

export function sanitizeTextStyleOverride(raw: unknown): TextStyleOverride | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const out: TextStyleOverride = {};

  if (r.bold === true) out.bold = true;
  if (r.italic === true) out.italic = true;
  if (r.underline === true) out.underline = true;
  if (r.align === 'left' || r.align === 'center' || r.align === 'right') {
    out.align = r.align;
  }
  if (
    r.fontSize === 'xs' ||
    r.fontSize === 'sm' ||
    r.fontSize === 'md' ||
    r.fontSize === 'lg' ||
    r.fontSize === 'xl' ||
    r.fontSize === '2xl' ||
    r.fontSize === '3xl'
  ) {
    out.fontSize = r.fontSize;
  }
  const fontSizePx = clampFontSizePx(r.fontSizePx);
  if (fontSizePx !== undefined) {
    out.fontSizePx = fontSizePx;
  }
  const color = sanitizeHexColor(r.color);
  if (color) out.color = color;

  return Object.keys(out).length > 0 ? out : null;
}

export function sanitizeMediaPresentationOverride(
  raw: unknown
): MediaPresentationOverride | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const out: MediaPresentationOverride = {};

  if (
    r.aspectRatio === 'auto' ||
    r.aspectRatio === '16:9' ||
    r.aspectRatio === '4:3' ||
    r.aspectRatio === '1:1' ||
    r.aspectRatio === '9:16'
  ) {
    out.aspectRatio = r.aspectRatio;
  }
  const customAspect = sanitizeCustomAspectRatio(r.customAspect);
  if (customAspect) {
    out.customAspect = customAspect;
  }
  if (r.objectFit === 'cover' || r.objectFit === 'contain') {
    out.objectFit = r.objectFit;
  }
  if (
    r.focalPosition === 'center' ||
    r.focalPosition === 'top' ||
    r.focalPosition === 'top-center' ||
    r.focalPosition === 'bottom' ||
    r.focalPosition === 'left' ||
    r.focalPosition === 'right'
  ) {
    out.focalPosition = r.focalPosition;
  }
  if (r.maxWidth === 'full' || r.maxWidth === 'large' || r.maxWidth === 'medium') {
    out.maxWidth = r.maxWidth;
  }
  if (typeof r.autoPlay === 'boolean') out.autoPlay = r.autoPlay;
  if (typeof r.muted === 'boolean') out.muted = r.muted;
  if (typeof r.loop === 'boolean') out.loop = r.loop;
  if (typeof r.controls === 'boolean') out.controls = r.controls;
  if (
    typeof r.posterUrl === 'string' &&
    (r.posterUrl.startsWith('https://') || r.posterUrl === '')
  ) {
    if (r.posterUrl) out.posterUrl = r.posterUrl.slice(0, 1000);
  }
  if (typeof r.hidden === 'boolean') out.hidden = r.hidden;
  if (
    typeof r.inlineMediaUrl === 'string' &&
    r.inlineMediaUrl.startsWith('https://')
  ) {
    out.inlineMediaUrl = r.inlineMediaUrl.slice(0, 1000);
  }
  if (typeof r.inlinePublicId === 'string' && r.inlinePublicId.trim()) {
    out.inlinePublicId = r.inlinePublicId.trim().slice(0, 300);
  }
  if (r.inlineResourceType === 'image' || r.inlineResourceType === 'video') {
    out.inlineResourceType = r.inlineResourceType;
  }
  if (typeof r.inlineTitle === 'string' && r.inlineTitle.trim()) {
    out.inlineTitle = sanitizeVisualText(r.inlineTitle, 160);
  }
  if (typeof r.inlineCaption === 'string' && r.inlineCaption.trim()) {
    out.inlineCaption = sanitizeVisualText(r.inlineCaption, 300);
  }

  return Object.keys(out).length > 0 ? out : null;
}

export function sanitizeVisualEditorMeta(raw: unknown): VisualEditorMeta {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_VISUAL_EDITOR_META };
  }
  const obj = raw as Record<string, unknown>;
  const textStyles: Record<string, TextStyleOverride> = {};
  const mediaSettings: Record<string, MediaPresentationOverride> = {};

  if (obj.textStyles && typeof obj.textStyles === 'object') {
    let count = 0;
    for (const [k, v] of Object.entries(obj.textStyles as Record<string, unknown>)) {
      if (count >= MAX_TEXT_STYLE_ENTRIES) break;
      if (!SAFE_KEY_REGEX.test(k)) continue;
      const clean = sanitizeTextStyleOverride(v);
      if (clean) {
        textStyles[k] = clean;
        count += 1;
      }
    }
  }

  if (obj.mediaSettings && typeof obj.mediaSettings === 'object') {
    let count = 0;
    for (const [k, v] of Object.entries(obj.mediaSettings as Record<string, unknown>)) {
      if (count >= MAX_MEDIA_SETTING_ENTRIES) break;
      if (!SAFE_KEY_REGEX.test(k)) continue;
      const clean = sanitizeMediaPresentationOverride(v);
      if (clean) {
        mediaSettings[k] = clean;
        count += 1;
      }
    }
  }

  const updatedAt =
    typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt)
      ? obj.updatedAt
      : 0;

  return { textStyles, mediaSettings, updatedAt };
}

export function validateVisualEditorMeta(raw: unknown): {
  valid: boolean;
  errors: string[];
  sanitized: VisualEditorMeta;
} {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return {
      valid: false,
      errors: ['Visual editor styling payload must be an object.'],
      sanitized: { ...DEFAULT_VISUAL_EDITOR_META },
    };
  }

  const obj = raw as Record<string, unknown>;
  if (obj.textStyles && Object.keys(obj.textStyles).length > MAX_TEXT_STYLE_ENTRIES) {
    errors.push(`Cannot exceed ${MAX_TEXT_STYLE_ENTRIES} custom text styles.`);
  }
  if (
    obj.mediaSettings &&
    Object.keys(obj.mediaSettings).length > MAX_MEDIA_SETTING_ENTRIES
  ) {
    errors.push(`Cannot exceed ${MAX_MEDIA_SETTING_ENTRIES} media presentation overrides.`);
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: sanitizeVisualEditorMeta(raw),
  };
}

export interface RichInlineToken {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  accent?: boolean;
  color?: string;
  highlight?: string;
  fontSizePx?: number;
  mediaKey?: string;
}

type RichInheritedMods = Omit<RichInlineToken, 'text' | 'mediaKey'>;

const MEDIA_TOKEN_PREFIX_REGEX = /^\{media:([a-zA-Z0-9_-]{1,64})\}/;
const BG_TAG_PREFIX_REGEX = /^\{bg:(#[0-9a-fA-F]{6})\}/;
const COLOR_TAG_PREFIX_REGEX = /^\{color:(#[0-9a-fA-F]{6})\}/;
const SIZE_TAG_PREFIX_REGEX = /^\{size:(\d{2})\}/;

function matchAtomicMediaToken(
  input: string,
  pos: number
): { length: number; mediaKey: string } | null {
  if (input[pos] !== '{') return null;
  const m = input.slice(pos, pos + 80).match(MEDIA_TOKEN_PREFIX_REGEX);
  if (!m) return null;
  return { length: m[0].length, mediaKey: m[1] };
}

function findClosingPairedTag(
  input: string,
  startPos: number,
  openPrefixRegex: RegExp,
  closeTag: string
): number {
  let depth = 1;
  let i = startPos;
  while (i < input.length) {
    if (input.startsWith(closeTag, i)) {
      depth -= 1;
      if (depth === 0) return i;
      i += closeTag.length;
      continue;
    }
    if (input[i] === '{') {
      const openMatch = input.slice(i, i + 24).match(openPrefixRegex);
      if (openMatch) {
        depth += 1;
        i += openMatch[0].length;
        continue;
      }
    }
    i += 1;
  }
  return -1;
}

function findClosingInlineDelimiter(
  input: string,
  startPos: number,
  marker: '_' | '__' | '**' | '=='
): number {
  let i = startPos;
  while (i < input.length) {
    const mediaTok = matchAtomicMediaToken(input, i);
    if (mediaTok) {
      i += mediaTok.length;
      continue;
    }
    if (marker === '_') {
      if (input.startsWith('__', i)) {
        const innerEnd = findClosingInlineDelimiter(input, i + 2, '__');
        if (innerEnd !== -1) {
          i = innerEnd + 2;
          continue;
        }
        i += 2;
        continue;
      }
      if (input[i] === '_' && i > startPos) {
        return i;
      }
    } else if (input.startsWith(marker, i) && i > startPos) {
      return i;
    }
    i += 1;
  }
  return -1;
}

function parseTokensRecursive(
  input: string,
  inherited: RichInheritedMods,
  depth: number
): RichInlineToken[] {
  if (!input) return [];
  if (depth >= 6) {
    return [{ text: input, ...inherited }];
  }

  const out: RichInlineToken[] = [];
  let textStart = 0;
  let i = 0;

  const flushPlain = (endIdx: number) => {
    if (endIdx > textStart) {
      out.push({ text: input.slice(textStart, endIdx), ...inherited });
    }
  };

  while (i < input.length) {
    const ch = input[i];

    if (ch === '{') {
      const mediaTok = matchAtomicMediaToken(input, i);
      if (mediaTok && SAFE_KEY_REGEX.test(mediaTok.mediaKey)) {
        flushPlain(i);
        out.push({ text: '', mediaKey: mediaTok.mediaKey });
        i += mediaTok.length;
        textStart = i;
        continue;
      }

      const slice = input.slice(i, i + 24);
      const bgMatch = slice.match(BG_TAG_PREFIX_REGEX);
      if (bgMatch) {
        const contentStart = i + bgMatch[0].length;
        const closeIdx = findClosingPairedTag(
          input,
          contentStart,
          BG_TAG_PREFIX_REGEX,
          '{/bg}'
        );
        if (closeIdx !== -1) {
          flushPlain(i);
          const hex = sanitizeHexColor(bgMatch[1]);
          const inner = input.slice(contentStart, closeIdx);
          if (inner) {
            out.push(
              ...parseTokensRecursive(
                inner,
                { ...inherited, ...(hex ? { highlight: hex } : {}) },
                depth + 1
              )
            );
          }
          i = closeIdx + '{/bg}'.length;
          textStart = i;
          continue;
        }
      }

      const colorMatch = slice.match(COLOR_TAG_PREFIX_REGEX);
      if (colorMatch) {
        const contentStart = i + colorMatch[0].length;
        const closeIdx = findClosingPairedTag(
          input,
          contentStart,
          COLOR_TAG_PREFIX_REGEX,
          '{/color}'
        );
        if (closeIdx !== -1) {
          flushPlain(i);
          const hex = sanitizeHexColor(colorMatch[1]);
          const inner = input.slice(contentStart, closeIdx);
          if (inner) {
            out.push(
              ...parseTokensRecursive(
                inner,
                { ...inherited, ...(hex ? { color: hex } : {}) },
                depth + 1
              )
            );
          }
          i = closeIdx + '{/color}'.length;
          textStart = i;
          continue;
        }
      }

      const sizeMatch = slice.match(SIZE_TAG_PREFIX_REGEX);
      if (sizeMatch) {
        const contentStart = i + sizeMatch[0].length;
        const closeIdx = findClosingPairedTag(
          input,
          contentStart,
          SIZE_TAG_PREFIX_REGEX,
          '{/size}'
        );
        if (closeIdx !== -1) {
          flushPlain(i);
          const px = clampFontSizePx(Number(sizeMatch[1]));
          const inner = input.slice(contentStart, closeIdx);
          if (inner) {
            out.push(
              ...parseTokensRecursive(
                inner,
                { ...inherited, ...(px ? { fontSizePx: px } : {}) },
                depth + 1
              )
            );
          }
          i = closeIdx + '{/size}'.length;
          textStart = i;
          continue;
        }
      }
    } else if (ch === '_' && input[i + 1] === '_') {
      const closeIdx = findClosingInlineDelimiter(input, i + 2, '__');
      if (closeIdx !== -1) {
        flushPlain(i);
        out.push(
          ...parseTokensRecursive(
            input.slice(i + 2, closeIdx),
            { ...inherited, underline: true },
            depth + 1
          )
        );
        i = closeIdx + 2;
        textStart = i;
        continue;
      }
    } else if (ch === '=' && input[i + 1] === '=') {
      const closeIdx = findClosingInlineDelimiter(input, i + 2, '==');
      if (closeIdx !== -1) {
        flushPlain(i);
        out.push(
          ...parseTokensRecursive(
            input.slice(i + 2, closeIdx),
            { ...inherited, accent: true },
            depth + 1
          )
        );
        i = closeIdx + 2;
        textStart = i;
        continue;
      }
    } else if (ch === '*' && input[i + 1] === '*') {
      const closeIdx = findClosingInlineDelimiter(input, i + 2, '**');
      if (closeIdx !== -1) {
        flushPlain(i);
        out.push(
          ...parseTokensRecursive(
            input.slice(i + 2, closeIdx),
            { ...inherited, bold: true },
            depth + 1
          )
        );
        i = closeIdx + 2;
        textStart = i;
        continue;
      }
    } else if (ch === '_') {
      const closeIdx = findClosingInlineDelimiter(input, i + 1, '_');
      if (closeIdx !== -1) {
        flushPlain(i);
        out.push(
          ...parseTokensRecursive(
            input.slice(i + 1, closeIdx),
            { ...inherited, italic: true },
            depth + 1
          )
        );
        i = closeIdx + 1;
        textStart = i;
        continue;
      }
    }

    i += 1;
  }

  flushPlain(input.length);
  return out;
}

/**
 * Parses safe inline formatting tokens:
 *   **bold**, _italic_, __underline__, ==accent==, {color:#HEX}...{/color}, {bg:#HEX}...{/bg}, {size:NN}...{/size}
 * Returns flat token objects safe for direct React rendering (never raw HTML).
 */
export function parseRichInlineTokens(rawText: string): RichInlineToken[] {
  const clean = sanitizeVisualText(rawText, 8000);
  if (!clean) return [];
  return parseTokensRecursive(clean, {}, 0);
}

export type InlineTokenKind =
  | 'bold'
  | 'italic'
  | 'underline'
  | 'accent'
  | 'color'
  | 'highlight'
  | 'fontSize';

export function extractSelectionInlineSizePx(
  value: string,
  selectionStart: number,
  selectionEnd: number
): number | null {
  if (selectionEnd <= selectionStart) return null;
  const slice = (value || '').slice(selectionStart, selectionEnd);
  const m = slice.match(/^\{size:(\d{2})\}([\s\S]*)\{\/size\}$/);
  if (!m) return null;
  return clampFontSizePx(Number(m[1])) ?? null;
}

export function extractSelectionInlineHighlight(
  value: string,
  selectionStart: number,
  selectionEnd: number
): string {
  if (selectionEnd <= selectionStart) return '';
  const slice = (value || '').slice(selectionStart, selectionEnd);
  const m = slice.match(/^\{bg:(#[0-9a-fA-F]{6})\}([\s\S]*)\{\/bg\}$/);
  return m ? sanitizeHexColor(m[1]) : '';
}

export function applyInlineTokenToSelection(
  value: string,
  selectionStart: number,
  selectionEnd: number,
  kind: InlineTokenKind,
  optionArg: string | number = '#C8F542'
): {
  nextValue: string;
  nextSelectionStart: number;
  nextSelectionEnd: number;
  applied: boolean;
} {
  const safeVal = value || '';
  const start = Math.max(0, Math.min(safeVal.length, selectionStart));
  const end = Math.max(start, Math.min(safeVal.length, selectionEnd));

  // Strictly scoped to user selection: NEVER mutate unselected text when selection is empty
  if (end <= start) {
    return {
      nextValue: safeVal,
      nextSelectionStart: start,
      nextSelectionEnd: start,
      applied: false,
    };
  }

  const target = safeVal.slice(start, end);
  if (!target.trim()) {
    return {
      nextValue: safeVal,
      nextSelectionStart: start,
      nextSelectionEnd: end,
      applied: false,
    };
  }

  let replacement = target;

  if (kind === 'color') {
    const cleanColor = sanitizeHexColor(String(optionArg ?? ''));
    const existingColorMatch = target.match(
      /^\{color:(#[0-9a-fA-F]{6})\}([\s\S]*)\{\/color\}$/
    );
    if (existingColorMatch) {
      const existingHex = sanitizeHexColor(existingColorMatch[1]);
      if (!cleanColor || existingHex === cleanColor) {
        replacement = existingColorMatch[2];
      } else {
        replacement = `{color:${cleanColor}}${existingColorMatch[2]}{/color}`;
      }
    } else if (cleanColor) {
      const innerStripped = target.replace(/\{color:#[0-9a-fA-F]{6}\}|\{\/color\}/g, '');
      replacement = `{color:${cleanColor}}${innerStripped}{/color}`;
    } else {
      replacement = target.replace(/\{color:#[0-9a-fA-F]{6}\}|\{\/color\}/g, '');
    }
  } else if (kind === 'highlight') {
    const cleanBg = sanitizeHexColor(String(optionArg ?? ''));
    const existingBgMatch = target.match(
      /^\{bg:(#[0-9a-fA-F]{6})\}([\s\S]*)\{\/bg\}$/
    );
    if (existingBgMatch) {
      const existingHex = sanitizeHexColor(existingBgMatch[1]);
      if (!cleanBg || existingHex === cleanBg) {
        replacement = existingBgMatch[2];
      } else {
        replacement = `{bg:${cleanBg}}${existingBgMatch[2]}{/bg}`;
      }
    } else if (cleanBg) {
      const innerStripped = target.replace(/\{bg:#[0-9a-fA-F]{6}\}|\{\/bg\}/g, '');
      replacement = `{bg:${cleanBg}}${innerStripped}{/bg}`;
    } else {
      replacement = target.replace(/\{bg:#[0-9a-fA-F]{6}\}|\{\/bg\}/g, '');
    }
  } else if (kind === 'fontSize') {
    const rawNum =
      typeof optionArg === 'number'
        ? optionArg
        : optionArg === '' || optionArg === 'reset'
          ? NaN
          : Number(optionArg);
    const clampedPx = clampFontSizePx(rawNum);
    const innerStripped = target.replace(/\{size:\d{2}\}|\{\/size\}/g, '');
    if (clampedPx === undefined) {
      replacement = innerStripped;
    } else {
      replacement = `{size:${clampedPx}}${innerStripped}{/size}`;
    }
  } else {
    const wrapper: Record<'bold' | 'italic' | 'underline' | 'accent', [string, string]> = {
      bold: ['**', '**'],
      italic: ['_', '_'],
      underline: ['__', '__'],
      accent: ['==', '=='],
    };
    const [prefix, suffix] = wrapper[kind];
    if (
      target.startsWith(prefix) &&
      target.endsWith(suffix) &&
      target.length > prefix.length + suffix.length
    ) {
      replacement = target.slice(prefix.length, target.length - suffix.length);
    } else {
      replacement = `${prefix}${target}${suffix}`;
    }
  }

  const nextValue = safeVal.slice(0, start) + replacement + safeVal.slice(end);
  return {
    nextValue,
    nextSelectionStart: start,
    nextSelectionEnd: start + replacement.length,
    applied: true,
  };
}

export function splitParagraphAtOffset(
  text: string,
  offset: number
): [string, string] {
  const safe = text || '';
  const clamped = Math.max(0, Math.min(safe.length, offset));
  if (clamped === 0 || clamped === safe.length) {
    const mid = Math.floor(safe.length / 2);
    const spaceAfter = safe.indexOf(' ', mid);
    const splitPoint = spaceAfter > 0 && spaceAfter < safe.length - 1 ? spaceAfter : mid;
    return [safe.slice(0, splitPoint).trim(), safe.slice(splitPoint).trim()];
  }
  return [safe.slice(0, clamped).trim(), safe.slice(clamped).trim()];
}

export interface CursorMediaSplitResult {
  position: 'before' | 'after' | 'middle';
  before: string;
  after: string;
}

/**
 * Splits write-up text strictly at the user's current blinking cursor offset so
 * inserted media appears right at that line/position instead of jumping elsewhere.
 */
export function splitTextAtCursorForMedia(
  text: string,
  cursorOffset: number
): CursorMediaSplitResult {
  const safe = text || '';
  const clamped = Math.max(0, Math.min(safe.length, Math.round(cursorOffset)));
  const rawBefore = safe.slice(0, clamped).replace(/[ \t]+$/g, '').replace(/\n$/, '');
  const rawAfter = safe.slice(clamped).replace(/^[ \t]+/g, '').replace(/^\n/, '');

  const hasBefore = rawBefore.trim().length > 0;
  const hasAfter = rawAfter.trim().length > 0;

  if (!hasBefore && hasAfter) {
    return { position: 'before', before: '', after: rawAfter };
  }
  if (!hasAfter) {
    return { position: 'after', before: rawBefore, after: '' };
  }
  return { position: 'middle', before: rawBefore, after: rawAfter };
}

export function insertInlineMediaTokenAtCursor(
  text: string,
  cursorOffset: number,
  mediaKey: string
): string {
  const safe = text || '';
  const cleanKey = mediaKey.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (!cleanKey) return safe;
  const clamped = Math.max(0, Math.min(safe.length, Math.round(cursorOffset)));
  const left = safe.slice(0, clamped).replace(/[ \t]+$/g, '');
  const right = safe.slice(clamped).replace(/^[ \t]+/g, '');
  const token = `{media:${cleanKey}}`;

  if (!left && !right) return token;
  if (!left) return `${token}\n${right}`;
  if (!right) return `${left}\n${token}`;

  const prefixSep = left.endsWith('\n') ? '' : '\n';
  const suffixSep = right.startsWith('\n') ? '' : '\n';
  return `${left}${prefixSep}${token}${suffixSep}${right}`;
}

export function removeInlineMediaToken(text: string, mediaKey: string): string {
  const safe = text || '';
  const escaped = mediaKey.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return safe
    .replace(new RegExp(`\\n?\\{media:${escaped}\\}\\n?`, 'g'), (match) =>
      match.startsWith('\n') && match.endsWith('\n') ? '\n' : ''
    )
    .trim();
}

export function isInlineMediaRenderable(
  mediaMeta: MediaPresentationOverride | undefined,
  isEditing: boolean
): boolean {
  if (isEditing) return true;
  return Boolean(mediaMeta?.inlineMediaUrl && !mediaMeta.hidden);
}

/**
 * Computes the display text for a non-media rich-text token relative to adjacent
 * {media:KEY} tokens. Strips surrounding newlines only when the adjacent media
 * actually renders; otherwise collapses duplicated newlines so paragraph breaks
 * are never lost when an inline media token has no published URL.
 */
export function resolveRichTextSegmentText(
  tokens: RichInlineToken[],
  idx: number,
  isMediaVisible: (mediaKey: string) => boolean
): string {
  const token = tokens[idx];
  if (!token || token.mediaKey) return '';
  let displayText = token.text;

  const prev = tokens[idx - 1];
  if (prev?.mediaKey) {
    if (isMediaVisible(prev.mediaKey)) {
      displayText = displayText.replace(/^\n/, '');
    } else {
      const beforePrev = tokens[idx - 2];
      if (!beforePrev || beforePrev.mediaKey || beforePrev.text.endsWith('\n')) {
        displayText = displayText.replace(/^\n/, '');
      }
    }
  }

  const next = tokens[idx + 1];
  if (next?.mediaKey) {
    if (isMediaVisible(next.mediaKey)) {
      displayText = displayText.replace(/\n$/, '');
    } else {
      const afterNext = tokens[idx + 2];
      if (!afterNext || afterNext.mediaKey) {
        displayText = displayText.replace(/\n$/, '');
      }
    }
  }

  return displayText;
}

export interface HistoryStack<T> {
  past: T[];
  present: T;
  future: T[];
}

export function createHistoryStack<T>(initialPresent: T): HistoryStack<T> {
  return {
    past: [],
    present: initialPresent,
    future: [],
  };
}

export function pushHistoryState<T>(
  stack: HistoryStack<T>,
  nextPresent: T,
  maxPast = MAX_UNDO_HISTORY
): HistoryStack<T> {
  const past = [...stack.past, stack.present];
  if (past.length > maxPast) {
    past.splice(0, past.length - maxPast);
  }
  return {
    past,
    present: nextPresent,
    future: [],
  };
}

export function undoHistoryState<T>(stack: HistoryStack<T>): HistoryStack<T> {
  if (stack.past.length === 0) return stack;
  const previous = stack.past[stack.past.length - 1];
  const nextPast = stack.past.slice(0, -1);
  return {
    past: nextPast,
    present: previous,
    future: [stack.present, ...stack.future].slice(0, MAX_UNDO_HISTORY),
  };
}

export function redoHistoryState<T>(stack: HistoryStack<T>): HistoryStack<T> {
  if (stack.future.length === 0) return stack;
  const next = stack.future[0];
  const nextFuture = stack.future.slice(1);
  return {
    past: [...stack.past, stack.present].slice(-MAX_UNDO_HISTORY),
    present: next,
    future: nextFuture,
  };
}

export function canPublishVisualDraft(params: {
  activeUploadsCount: number;
  failedUploadCount: number;
}): { allowed: boolean; reason?: string } {
  if (params.activeUploadsCount > 0) {
    return {
      allowed: false,
      reason: `Wait for ${params.activeUploadsCount} active media upload${
        params.activeUploadsCount === 1 ? '' : 's'
      } to finish before publishing.`,
    };
  }
  if (params.failedUploadCount > 0) {
    return {
      allowed: false,
      reason:
        'A recent media upload failed. Retry or dismiss the failed upload before publishing so live visuals are never broken.',
    };
  }
  return { allowed: true };
}

export function getTextStyleSizeClass(size?: TextStyleSize): string {
  if (!size) return '';
  const match = TEXT_SIZE_OPTIONS.find((opt) => opt.id === size);
  return match ? match.className : '';
}

export function getFocalPositionStyle(
  focal?: MediaFocalPosition
): string {
  switch (focal) {
    case 'top':
      return '50% 0%';
    case 'top-center':
      return '50% 22%';
    case 'bottom':
      return '50% 100%';
    case 'left':
      return '0% 50%';
    case 'right':
      return '100% 50%';
    case 'center':
    default:
      return '50% 50%';
  }
}
