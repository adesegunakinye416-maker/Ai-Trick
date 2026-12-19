export type EditorialEmphasisKind =
  | 'normal'
  | 'accent'
  | 'bold'
  | 'italic'
  | 'uppercase'
  | 'underline'
  | 'underline-accent'
  | 'uppercase-underline';

export interface EditorialSegment {
  text: string;
  emphasis: EditorialEmphasisKind;
}

export interface EditorialEmphasisRule {
  phrase: string;
  emphasis: Exclude<EditorialEmphasisKind, 'normal'>;
  caseSensitive?: boolean;
}

export type EditorialStatementVariant =
  | 'lead'
  | 'body'
  | 'turn'
  | 'question'
  | 'closing';

export interface EditorialStatement {
  id: string;
  text: string;
  variant: EditorialStatementVariant;
  segments: EditorialSegment[];
}

export interface CuratedBeatRule {
  exactNormalizedMatch: string;
  beats: Array<{
    text: string;
    variant?: EditorialStatementVariant;
  }>;
}

function normalizeForMatch(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

const RHETORICAL_PIVOT_SPLITTERS: RegExp[] = [
  /\s(?:\u2014|--|;)\s/,
  /,\s+(?=but\s)/i,
  /\s+(?=because\s)/i,
  /\s+(?=until\s)/i,
  /\s+(?=while\s)/i,
  /\s+(?=instead of\s)/i,
  /\s+(?=whether\s)/i,
  /\s+(?=so you can\s)/i,
  /\s+(?=that (?:can )?help(?:s)? you\s)/i,
  /(?<=\b(?:can )?help(?:s)? you create)\s+(?=[a-z0-9])/i,
  /(?<=\bturn ideas into)\s+(?=[a-z0-9])/i,
  /\s+(?=straight from\s)/i,
  /\s+(?=inside (?:a single|one)\s)/i,
  /,\s+(?=(?:you|we|they|weekly ai tools|your)\b)/i,
];

function splitLongSentenceIntoRhetoricalParts(
  text: string,
  depth = 0
): string[] {
  const trimmed = text.trim();
  if (trimmed.length <= 88 || depth >= 3) {
    return [trimmed];
  }

  for (const splitter of RHETORICAL_PIVOT_SPLITTERS) {
    const match = splitter.exec(trimmed);
    if (!match || match.index === undefined) continue;

    const splitStart = match.index;
    const splitEnd = splitStart + match[0].length;
    const left = trimmed.slice(0, splitStart).trim();
    const right = trimmed.slice(splitEnd).trim();

    if (
      countWords(left) >= 3 &&
      countWords(right) >= 3 &&
      left.length >= 16 &&
      right.length >= 16
    ) {
      return [
        ...splitLongSentenceIntoRhetoricalParts(left, depth + 1),
        ...splitLongSentenceIntoRhetoricalParts(right, depth + 1),
      ];
    }
  }

  return [trimmed];
}

function classifyFallbackBeatVariant(
  text: string,
  indexInGroup: number,
  groupLength: number
): EditorialStatementVariant {
  if (text.endsWith('?')) return 'question';
  if (groupLength >= 2) {
    if (
      indexInGroup > 0 &&
      /^(?:that|but|because|while|until|or|and\b|so\b)/i.test(text) &&
      indexInGroup < groupLength - 1
    ) {
      return 'turn';
    }
    if (indexInGroup === 0) return 'lead';
    if (indexInGroup === groupLength - 1) return 'closing';
  }
  return 'body';
}

/**
 * Splits a multi-sentence paragraph or admin-edited text into balanced,
 * scannable editorial beats while preventing isolated 1-word orphans.
 */
export function splitIntoEditorialBeats(
  rawText: string,
  curatedOverrides?: CuratedBeatRule[]
): Array<{ text: string; variant: EditorialStatementVariant }> {
  const trimmed = rawText.trim();
  if (!trimmed) return [];

  if (curatedOverrides && curatedOverrides.length > 0) {
    const normalized = normalizeForMatch(trimmed);
    const match = curatedOverrides.find(
      (item) => normalizeForMatch(item.exactNormalizedMatch) === normalized
    );
    if (match) {
      return match.beats.map((b, idx) => ({
        text: b.text,
        variant: b.variant ?? (idx === 0 ? 'lead' : 'body'),
      }));
    }
  }

  // Respect explicit line breaks first (e.g., admin multiline paragraphs)
  const paragraphs = trimmed
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const beats: Array<{ text: string; variant: EditorialStatementVariant }> = [];

  for (const para of paragraphs) {
    // Split on sentence boundaries (. ! ?) followed by whitespace + uppercase/quote/digit
    const sentenceChunks = para
      .split(/(?<=[.!?])\s+(?=[A-Z0-9"'\u201C\u2018])/)
      .map((s) => s.trim())
      .filter(Boolean);

    for (const sentence of sentenceChunks) {
      const rhetoricalParts = splitLongSentenceIntoRhetoricalParts(sentence);
      if (rhetoricalParts.length > 1) {
        rhetoricalParts.forEach((part, idx) => {
          beats.push({
            text: part,
            variant: classifyFallbackBeatVariant(
              part,
              idx,
              rhetoricalParts.length
            ),
          });
        });
        continue;
      }

      beats.push({
        text: sentence,
        variant: sentence.endsWith('?') ? 'question' : 'body',
      });
    }
  }

  // Merge tiny trailing single-word fragment if any edge case produced one
  const merged: Array<{ text: string; variant: EditorialStatementVariant }> = [];
  for (const beat of beats) {
    if (merged.length > 0 && countWords(beat.text) < 2 && !beat.text.endsWith('?')) {
      const prev = merged[merged.length - 1];
      prev.text = `${prev.text} ${beat.text}`;
    } else {
      merged.push({ ...beat });
    }
  }

  return merged;
}

/**
 * Splits a statement string into ordered styled segments using non-overlapping
 * longest-first phrase matching. Preserves exact text casing unless an
 * uppercase emphasis kind is explicitly chosen.
 */
export function tokenizeEditorialEmphasis(
  text: string,
  rules: EditorialEmphasisRule[] = []
): EditorialSegment[] {
  if (!text) return [];
  if (!rules || rules.length === 0) {
    return [{ text, emphasis: 'normal' }];
  }

  interface MatchSpan {
    start: number;
    end: number;
    emphasis: EditorialEmphasisKind;
  }

  const sortedRules = [...rules]
    .filter((r) => r.phrase.trim().length > 0)
    .sort((a, b) => b.phrase.length - a.phrase.length);

  const lowerText = text.toLowerCase();
  const spans: MatchSpan[] = [];

  for (const rule of sortedRules) {
    const needle = rule.caseSensitive ? rule.phrase : rule.phrase.toLowerCase();
    const haystack = rule.caseSensitive ? text : lowerText;
    let searchFrom = 0;

    while (searchFrom < haystack.length) {
      const foundIndex = haystack.indexOf(needle, searchFrom);
      if (foundIndex === -1) break;

      const endIndex = foundIndex + rule.phrase.length;

      // Ensure whole-word / non-partial-word boundaries when boundaries are alphanumeric
      const charBefore = foundIndex > 0 ? text[foundIndex - 1] : '';
      const charAfter = endIndex < text.length ? text[endIndex] : '';
      const startsAlphaNum = /[a-zA-Z0-9]/.test(rule.phrase[0]);
      const endsAlphaNum = /[a-zA-Z0-9]/.test(
        rule.phrase[rule.phrase.length - 1]
      );
      const validStart = !startsAlphaNum || !/[a-zA-Z0-9]/.test(charBefore);
      const validEnd = !endsAlphaNum || !/[a-zA-Z0-9]/.test(charAfter);

      const overlaps = spans.some(
        (existing) => foundIndex < existing.end && endIndex > existing.start
      );

      if (validStart && validEnd && !overlaps) {
        spans.push({
          start: foundIndex,
          end: endIndex,
          emphasis: rule.emphasis,
        });
        break; // Highlight at most once per rule inside one beat so it stays selective
      }

      searchFrom = foundIndex + 1;
    }
  }

  if (spans.length === 0) {
    return [{ text, emphasis: 'normal' }];
  }

  spans.sort((a, b) => a.start - b.start);

  const segments: EditorialSegment[] = [];
  let cursor = 0;

  for (const span of spans) {
    if (span.start > cursor) {
      segments.push({
        text: text.slice(cursor, span.start),
        emphasis: 'normal',
      });
    }
    segments.push({
      text: text.slice(span.start, span.end),
      emphasis: span.emphasis,
    });
    cursor = span.end;
  }

  if (cursor < text.length) {
    segments.push({
      text: text.slice(cursor),
      emphasis: 'normal',
    });
  }

  return segments;
}

/**
 * Composes one or more paragraphs into sequenced EditorialStatement objects
 * ready to render cleanly inside EditorialSalesText.
 */
export function composeEditorialStatements(
  paragraphs: string | string[],
  options: {
    idPrefix?: string;
    emphasisRules?: EditorialEmphasisRule[];
    curatedOverrides?: CuratedBeatRule[];
  } = {}
): EditorialStatement[] {
  const list = Array.isArray(paragraphs) ? paragraphs : [paragraphs];
  const { idPrefix = 'beat', emphasisRules = [], curatedOverrides } = options;

  const rawBeats: Array<{ text: string; variant: EditorialStatementVariant }> = [];
  for (const para of list) {
    if (!para || !para.trim()) continue;
    rawBeats.push(...splitIntoEditorialBeats(para, curatedOverrides));
  }

  return rawBeats.map((beat, idx) => ({
    id: `${idPrefix}-${idx}`,
    text: beat.text,
    variant: beat.variant,
    segments: tokenizeEditorialEmphasis(beat.text, emphasisRules),
  }));
}
