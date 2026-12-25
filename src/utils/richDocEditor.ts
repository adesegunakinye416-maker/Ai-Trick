import {
  type RichInlineToken,
  clampFontSizePx,
  parseRichInlineTokens,
  sanitizeHexColor,
} from './visualEditor.ts';

export interface RichDocStyle {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  accent?: boolean;
  color?: string;
  highlight?: string;
  fontSizePx?: number;
}

export interface RichDocTextNode extends RichDocStyle {
  kind: 'text';
  text: string;
}

export interface RichDocMediaNode {
  kind: 'media';
  mediaKey: string;
}

export type RichDocNode = RichDocTextNode | RichDocMediaNode;

export function areRichDocStylesEqual(a: RichDocStyle, b: RichDocStyle): boolean {
  return (
    Boolean(a.bold) === Boolean(b.bold) &&
    Boolean(a.italic) === Boolean(b.italic) &&
    Boolean(a.underline) === Boolean(b.underline) &&
    Boolean(a.accent) === Boolean(b.accent) &&
    (a.color || '') === (b.color || '') &&
    (a.highlight || '') === (b.highlight || '') &&
    (a.fontSizePx || 0) === (b.fontSizePx || 0)
  );
}

export function normalizeRichDocStyle(style: RichDocStyle): RichDocStyle {
  const out: RichDocStyle = {};
  if (style.bold) out.bold = true;
  if (style.italic) out.italic = true;
  if (style.underline) out.underline = true;
  if (style.accent) out.accent = true;
  const cleanColor = style.color ? sanitizeHexColor(style.color) : '';
  if (cleanColor) out.color = cleanColor;
  const cleanHighlight = style.highlight ? sanitizeHexColor(style.highlight) : '';
  if (cleanHighlight) out.highlight = cleanHighlight;
  const cleanSize =
    typeof style.fontSizePx === 'number' ? clampFontSizePx(style.fontSizePx) : undefined;
  if (cleanSize) out.fontSizePx = cleanSize;
  return out;
}

export function mergeAdjacentRichDocNodes(nodes: RichDocNode[]): RichDocNode[] {
  const out: RichDocNode[] = [];
  for (const node of nodes) {
    if (node.kind === 'media') {
      if (node.mediaKey) {
        out.push({ kind: 'media', mediaKey: node.mediaKey });
      }
      continue;
    }
    if (!node.text) continue;
    const style = normalizeRichDocStyle(node);
    const prev = out[out.length - 1];
    if (prev && prev.kind === 'text' && areRichDocStylesEqual(prev, style)) {
      prev.text += node.text;
    } else {
      out.push({ kind: 'text', text: node.text, ...style });
    }
  }
  return out;
}

/**
 * Converts existing safe inline markup into structured visual document nodes.
 */
export function markupToRichDocNodes(rawMarkup: string): RichDocNode[] {
  const tokens: RichInlineToken[] = parseRichInlineTokens(rawMarkup || '');
  const nodes: RichDocNode[] = [];
  for (const tok of tokens) {
    if (tok.mediaKey) {
      nodes.push({ kind: 'media', mediaKey: tok.mediaKey });
    } else if (tok.text) {
      nodes.push({
        kind: 'text',
        text: tok.text,
        ...normalizeRichDocStyle(tok),
      });
    }
  }
  return mergeAdjacentRichDocNodes(nodes);
}

/**
 * Wraps a single styled text segment cleanly in canonical tokens.
 * Media nodes are NEVER wrapped inside formatting delimiters.
 */
function wrapStyledText(text: string, style: RichDocStyle): string {
  if (!text) return '';
  const hasAny =
    style.bold ||
    style.italic ||
    style.underline ||
    style.accent ||
    style.color ||
    style.highlight ||
    style.fontSizePx;

  if (!hasAny) return text;

  // Preserve leading/trailing whitespace outside inline markers so tokens stay clean
  const leadingMatch = text.match(/^\s*/);
  const trailingMatch = text.match(/\s*$/);
  const leading = leadingMatch ? leadingMatch[0] : '';
  const trailing = trailingMatch ? trailingMatch[0] : '';
  const core = text.slice(leading.length, text.length - trailing.length);
  if (!core) return text;

  let out = core;
  if (style.italic) out = `_${out}_`;
  if (style.bold) out = `**${out}**`;
  if (style.underline) out = `__${out}__`;
  if (style.accent) out = `==${out}==`;
  if (style.color) out = `{color:${style.color}}${out}{/color}`;
  if (style.highlight) out = `{bg:${style.highlight}}${out}{/bg}`;
  if (style.fontSizePx) out = `{size:${style.fontSizePx}}${out}{/size}`;
  return `${leading}${out}${trailing}`;
}

/**
 * Serializes visual document nodes back into canonical markup.
 * Guarantees each {media:KEY} sits cleanly on its own line OUTSIDE formatting tags.
 */
export function serializeRichDocNodesToMarkup(rawNodes: RichDocNode[]): string {
  const merged = mergeAdjacentRichDocNodes(rawNodes);
  if (merged.length === 0) return '';

  const parts: string[] = [];
  for (let idx = 0; idx < merged.length; idx += 1) {
    const node = merged[idx];
    if (node.kind === 'media') {
      const prev = parts.length > 0 ? parts[parts.length - 1] : '';
      if (prev && !prev.endsWith('\n')) {
        parts.push('\n');
      }
      parts.push(`{media:${node.mediaKey}}`);
      const nextNode = merged[idx + 1];
      if (nextNode && nextNode.kind === 'text' && !nextNode.text.startsWith('\n')) {
        parts.push('\n');
      } else if (nextNode && nextNode.kind === 'media') {
        parts.push('\n');
      }
      continue;
    }

    // Never wrap bare newlines inside formatting delimiters
    if (node.text.trim().length === 0) {
      parts.push(node.text);
      continue;
    }

    parts.push(wrapStyledText(node.text, node));
  }

  return parts.join('');
}

/**
 * Strips all inline formatting tokens while preserving readable text, line breaks, and media tokens.
 */
export function clearAllInlineFormatting(rawMarkup: string): string {
  const nodes = markupToRichDocNodes(rawMarkup);
  const plainNodes: RichDocNode[] = nodes.map((n) =>
    n.kind === 'media'
      ? n
      : {
          kind: 'text',
          text: n.text.replace(
            /\{\/?(?:size(?::\d{1,3})?|color(?::#[0-9a-fA-F]{3,6})?|bg(?::#[0-9a-fA-F]{3,6})?)\}/g,
            ''
          ),
        }
  );
  return serializeRichDocNodesToMarkup(plainNodes);
}

/**
 * Counts words across plain text segments (excluding inline media tokens).
 */
export function countRichDocWords(rawMarkup: string): number {
  const nodes = markupToRichDocNodes(rawMarkup);
  const text = nodes
    .filter((n): n is RichDocTextNode => n.kind === 'text')
    .map((n) => n.text)
    .join(' ')
    .trim();
  if (!text) return 0;
  return text.split(/\s+/).filter(Boolean).length;
}

/**
 * Counts embedded media placeholders inside a write-up.
 */
export function countRichDocMedia(rawMarkup: string): number {
  return markupToRichDocNodes(rawMarkup).filter((n) => n.kind === 'media').length;
}

/**
 * Converts a raw CSS rgb(...) or #hex string to uppercase #RRGGBB when possible.
 */
export function normalizeCssColorToHex(raw: string | null | undefined): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  const shortHex = trimmed.match(/^#([0-9a-fA-F])([0-9a-fA-F])([0-9a-fA-F])$/);
  if (shortHex) {
    return `#${shortHex[1]}${shortHex[1]}${shortHex[2]}${shortHex[2]}${shortHex[3]}${shortHex[3]}`.toUpperCase();
  }
  const rgb = trimmed.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgb) {
    const r = Math.min(255, Math.max(0, Number(rgb[1])));
    const g = Math.min(255, Math.max(0, Number(rgb[2])));
    const b = Math.min(255, Math.max(0, Number(rgb[3])));
    const hex = (n: number) => n.toString(16).padStart(2, '0').toUpperCase();
    return `#${hex(r)}${hex(g)}${hex(b)}`;
  }
  return '';
}

/**
 * Generates a hyphenated inline media key that never collides with underscore formatting.
 */
export function createSafeInlineMediaKey(nowMs: number = Date.now()): string {
  const rand = Math.random().toString(36).slice(2, 6);
  return `inl-${nowMs.toString(36)}-${rand}`;
}
