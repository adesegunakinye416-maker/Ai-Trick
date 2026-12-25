import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyInlineTokenToSelection,
  canPublishVisualDraft,
  createHistoryStack,
  extractSelectionInlineSizePx,
  getReadableHighlightTextColor,
  insertInlineMediaTokenAtCursor,
  isInlineMediaRenderable,
  parseRichInlineTokens,
  pushHistoryState,
  redoHistoryState,
  removeInlineMediaToken,
  resolveRichTextSegmentText,
  sanitizeVisualEditorMeta,
  sanitizeVisualText,
  splitParagraphAtOffset,
  splitTextAtCursorForMedia,
  undoHistoryState,
  validateVisualEditorMeta,
} from './visualEditor';
import {
  createDefaultPageSections,
  createNewBlock,
  deletePageBlockInSection,
  duplicatePageBlockInSection,
  insertPageBlockInSection,
  movePageBlockInSection,
  movePageSectionOrder,
} from './pageBuilder';

test('parseRichInlineTokens parses bold, italic, underline, accent, color, highlight, and inline fontSize safely while stripping HTML', () => {
  const tokens = parseRichInlineTokens(
    '<script>alert(1)</script>Hello **bold** _italic_ __underlined__ ==lime== {color:#C8F542}colored{/color} {bg:#FEF08A}**marked**{/bg} {size:28}bigger{/size}'
  );
  assert.ok(!tokens.some((t) => t.text.includes('<script')));
  assert.ok(tokens.some((t) => t.text === 'bold' && t.bold));
  assert.ok(tokens.some((t) => t.text === 'italic' && t.italic));
  assert.ok(tokens.some((t) => t.text === 'underlined' && t.underline));
  assert.ok(tokens.some((t) => t.text === 'lime' && t.accent));
  assert.ok(tokens.some((t) => t.text === 'colored' && t.color === '#C8F542'));
  assert.ok(tokens.some((t) => t.text === 'marked' && t.highlight === '#FEF08A' && t.bold));
  assert.ok(tokens.some((t) => t.text === 'bigger' && t.fontSizePx === 28));
});

test('sanitizeVisualText strips unsafe HTML tags and javascript: URIs', () => {
  const clean = sanitizeVisualText('<img src=x onerror=alert(1)>javascript:void(0) Safe Copy');
  assert.equal(clean.includes('<img'), false);
  assert.equal(clean.toLowerCase().includes('javascript:'), false);
  assert.ok(clean.includes('Safe Copy'));
});

test('applyInlineTokenToSelection affects ONLY selected text and refuses empty selection', () => {
  // Empty selection MUST NOT wrap the whole unselected string
  const emptyAttempt = applyInlineTokenToSelection('Hello World', 3, 3, 'highlight', '#C8F542');
  assert.equal(emptyAttempt.applied, false);
  assert.equal(emptyAttempt.nextValue, 'Hello World');

  const wrapped = applyInlineTokenToSelection('Hello World', 6, 11, 'bold');
  assert.equal(wrapped.applied, true);
  assert.equal(wrapped.nextValue, 'Hello **World**');
  const unwrapped = applyInlineTokenToSelection(
    wrapped.nextValue,
    wrapped.nextSelectionStart,
    wrapped.nextSelectionEnd,
    'bold'
  );
  assert.equal(unwrapped.nextValue, 'Hello World');

  const colored = applyInlineTokenToSelection('Hello World', 0, 5, 'color', '#8b5cf6');
  assert.equal(colored.nextValue, '{color:#8B5CF6}Hello{/color} World');

  const highlighted = applyInlineTokenToSelection('Keep this part Highlighted please', 15, 26, 'highlight', '#c8f542');
  assert.equal(highlighted.applied, true);
  assert.equal(highlighted.nextValue, 'Keep this part {bg:#C8F542}Highlighted{/bg} please');

  // Changing highlight color replaces highlight cleanly
  const rehighlighted = applyInlineTokenToSelection(
    highlighted.nextValue,
    highlighted.nextSelectionStart,
    highlighted.nextSelectionEnd,
    'highlight',
    '#fef08a'
  );
  assert.equal(rehighlighted.nextValue, 'Keep this part {bg:#FEF08A}Highlighted{/bg} please');

  // Inline font size applies only to selected words
  const sized = applyInlineTokenToSelection('Make this phrase huge', 17, 21, 'fontSize', 32);
  assert.equal(sized.applied, true);
  assert.equal(sized.nextValue, 'Make this phrase {size:32}huge{/size}');
  assert.equal(
    extractSelectionInlineSizePx(sized.nextValue, sized.nextSelectionStart, sized.nextSelectionEnd),
    32
  );
});

test('getReadableHighlightTextColor returns high-contrast foreground text colors', () => {
  assert.equal(getReadableHighlightTextColor('#C8F542'), '#101323');
  assert.equal(getReadableHighlightTextColor('#FEF08A'), '#101323');
  assert.equal(getReadableHighlightTextColor('#101323'), '#FFFFFF');
});

test('splitParagraphAtOffset splits paragraph cleanly into two editable paragraphs', () => {
  const [first, second] = splitParagraphAtOffset('First sentence. Second sentence.', 15);
  assert.equal(first, 'First sentence.');
  assert.equal(second, 'Second sentence.');
});

test('undo/redo history stack tracks bounded snapshots accurately', () => {
  let stack = createHistoryStack('v1');
  stack = pushHistoryState(stack, 'v2');
  stack = pushHistoryState(stack, 'v3');
  assert.equal(stack.present, 'v3');
  stack = undoHistoryState(stack);
  assert.equal(stack.present, 'v2');
  stack = undoHistoryState(stack);
  assert.equal(stack.present, 'v1');
  stack = undoHistoryState(stack);
  assert.equal(stack.present, 'v1');
  stack = redoHistoryState(stack);
  assert.equal(stack.present, 'v2');
  stack = pushHistoryState(stack, 'v4');
  assert.equal(stack.future.length, 0);
});

test('canPublishVisualDraft prevents publishing during active or failed media uploads', () => {
  assert.equal(
    canPublishVisualDraft({ activeUploadsCount: 1, failedUploadCount: 0 }).allowed,
    false
  );
  assert.equal(
    canPublishVisualDraft({ activeUploadsCount: 0, failedUploadCount: 1 }).allowed,
    false
  );
  assert.equal(
    canPublishVisualDraft({ activeUploadsCount: 0, failedUploadCount: 0 }).allowed,
    true
  );
});

test('sanitizeVisualEditorMeta & validateVisualEditorMeta drop invalid keys, colors, and unsafe poster URLs and clamp fontSizePx', () => {
  const meta = sanitizeVisualEditorMeta({
    textStyles: {
      hero_headline: { bold: true, align: 'center', fontSize: 'xl', fontSizePx: 28, color: '#c8f542' },
      hero_clamped: { fontSizePx: 999 },
      'invalid key!': { bold: true },
      hero_subheadline: { color: 'red' },
    },
    mediaSettings: {
      'hero-primary-video': {
        aspectRatio: '16:9',
        objectFit: 'cover',
        focalPosition: 'top-center',
        autoPlay: false,
        muted: true,
        posterUrl: 'javascript:alert(1)',
      },
    },
    updatedAt: 1700000000000,
  });

  assert.equal(meta.textStyles.hero_headline?.color, '#C8F542');
  assert.equal(meta.textStyles.hero_headline?.fontSizePx, 28);
  assert.equal(meta.textStyles.hero_clamped?.fontSizePx, 72);
  assert.equal(meta.textStyles['invalid key!'], undefined);
  assert.equal(meta.textStyles.hero_subheadline, undefined);
  assert.equal(meta.mediaSettings['hero-primary-video']?.posterUrl, undefined);

  const validation = validateVisualEditorMeta(meta);
  assert.equal(validation.valid, true);
});

test('pageBuilder modular block & section arrangement helpers work cleanly', () => {
  let sections = createDefaultPageSections();
  const blkA = createNewBlock('text', 'inline');
  blkA.afterElementId = 'introParagraphs';
  const blkB = createNewBlock('single-media', 'bottom');

  sections = insertPageBlockInSection(sections, 'the-problem', blkA);
  sections = insertPageBlockInSection(sections, 'the-problem', blkB, blkA.id);
  let prob = sections.find((s) => s.sectionId === 'the-problem')!;
  assert.equal(prob.blocks.length, 2);
  assert.equal(prob.blocks[0].placement, 'inline');
  assert.equal(prob.blocks[0].afterElementId, 'introParagraphs');

  sections = movePageBlockInSection(sections, 'the-problem', blkB.id, 'up');
  prob = sections.find((s) => s.sectionId === 'the-problem')!;
  assert.equal(prob.blocks[0].id, blkB.id);

  sections = duplicatePageBlockInSection(sections, 'the-problem', blkB.id);
  prob = sections.find((s) => s.sectionId === 'the-problem')!;
  assert.equal(prob.blocks.length, 3);

  sections = deletePageBlockInSection(sections, 'the-problem', blkB.id);
  prob = sections.find((s) => s.sectionId === 'the-problem')!;
  assert.equal(prob.blocks.length, 2);

  const firstId = sections[0].sectionId;
  sections = movePageSectionOrder(sections, firstId, 'down');
  assert.equal(sections[1].sectionId, firstId);
});

test('splitTextAtCursorForMedia, insertInlineMediaTokenAtCursor, removeInlineMediaToken, and {media:KEY} token parsing stay exact to cursor line', () => {
  const txt = 'Line one\n\nLine three';
  // Cursor on blank middle line (index 9, right after "Line one\n")
  const midSplit = splitTextAtCursorForMedia(txt, 9);
  assert.equal(midSplit.position, 'middle');
  assert.equal(midSplit.before, 'Line one');
  assert.equal(midSplit.after, 'Line three');

  const startSplit = splitTextAtCursorForMedia('Hello world', 0);
  assert.equal(startSplit.position, 'before');
  assert.equal(startSplit.after, 'Hello world');

  const endSplit = splitTextAtCursorForMedia('Hello world', 11);
  assert.equal(endSplit.position, 'after');
  assert.equal(endSplit.before, 'Hello world');

  const withToken = insertInlineMediaTokenAtCursor(
    'First line.\nSecond line.',
    12,
    'inl_clip_1'
  );
  assert.equal(withToken, 'First line.\n{media:inl_clip_1}\nSecond line.');

  const tokens = parseRichInlineTokens(withToken);
  assert.equal(tokens[0].text, 'First line.\n');
  assert.equal(tokens[1].mediaKey, 'inl_clip_1');
  assert.equal(tokens[2].text, '\nSecond line.');

  const removed = removeInlineMediaToken(withToken, 'inl_clip_1');
  assert.equal(removed, 'First line.\nSecond line.');

  const cleanMeta = sanitizeVisualEditorMeta({
    mediaSettings: {
      inl_clip_1: {
        inlineMediaUrl: 'https://res.cloudinary.com/demo/video/upload/v1/demo.mp4',
        inlineResourceType: 'video',
        inlineTitle: 'Line Video',
        aspectRatio: '16:9',
      },
      bad_inline: {
        inlineMediaUrl: 'javascript:alert(1)',
      },
    },
  });
  assert.equal(
    cleanMeta.mediaSettings.inl_clip_1?.inlineMediaUrl,
    'https://res.cloudinary.com/demo/video/upload/v1/demo.mp4'
  );
  assert.equal(cleanMeta.mediaSettings.bad_inline, undefined);
});

test('isInlineMediaRenderable and resolveRichTextSegmentText preserve line breaks when inline media is missing or hidden', () => {
  assert.equal(isInlineMediaRenderable(undefined, false), false);
  assert.equal(isInlineMediaRenderable(undefined, true), true);
  assert.equal(
    isInlineMediaRenderable({ inlineMediaUrl: 'https://example.com/a.jpg', hidden: true }, false),
    false
  );
  assert.equal(
    isInlineMediaRenderable({ inlineMediaUrl: 'https://example.com/a.jpg' }, false),
    true
  );

  const tokens = parseRichInlineTokens(
    'what you can do with it.\n{media:inl_missing}\nSo, I started putting these discoveries together.'
  );

  // When media is missing/hidden, keep a single line break so sentences never glue together
  const hiddenOut = tokens
    .map((t, i) => (t.mediaKey ? '' : resolveRichTextSegmentText(tokens, i, () => false)))
    .join('');
  assert.equal(
    hiddenOut,
    'what you can do with it.\nSo, I started putting these discoveries together.'
  );

  // When media is visible, strip both surrounding newlines so block media sits cleanly on its own line
  const visibleOut = tokens.map((t, i) =>
    t.mediaKey ? '[MEDIA]' : resolveRichTextSegmentText(tokens, i, () => true)
  );
  assert.deepEqual(visibleOut, [
    'what you can do with it.',
    '[MEDIA]',
    'So, I started putting these discoveries together.',
  ]);

  // Leading and trailing missing media tokens should not leave dangling newlines
  const leadTokens = parseRichInlineTokens('{media:inl_missing}\nStart line.');
  assert.equal(
    leadTokens.map((t, i) => (t.mediaKey ? '' : resolveRichTextSegmentText(leadTokens, i, () => false))).join(''),
    'Start line.'
  );
  const trailTokens = parseRichInlineTokens('End line.\n{media:inl_missing}');
  assert.equal(
    trailTokens.map((t, i) => (t.mediaKey ? '' : resolveRichTextSegmentText(trailTokens, i, () => false))).join(''),
    'End line.'
  );
});

test('parseRichInlineTokens preserves {media:KEY} with underscores inside italic, underline, bold, and {size:NN} wrappers', () => {
  const tokens = parseRichInlineTokens(
    "_{size:18}I want you to understand something.{media:inl_my1fmnny_vsij}Look at the proof.{media:inl_my1f3zgw_si1t}And then decide.{/size}_"
  );

  assert.deepEqual(tokens, [
    {
      text: 'I want you to understand something.',
      italic: true,
      fontSizePx: 18,
    },
    { text: '', mediaKey: 'inl_my1fmnny_vsij' },
    {
      text: 'Look at the proof.',
      italic: true,
      fontSizePx: 18,
    },
    { text: '', mediaKey: 'inl_my1f3zgw_si1t' },
    {
      text: 'And then decide.',
      italic: true,
      fontSizePx: 18,
    },
  ]);

  const underlineTokens = parseRichInlineTokens(
    '__Before {media:inl_abc_123} after__'
  );
  assert.deepEqual(underlineTokens, [
    { text: 'Before ', underline: true },
    { text: '', mediaKey: 'inl_abc_123' },
    { text: ' after', underline: true },
  ]);

  const italicWithUnderline = parseRichInlineTokens(
    '_Start __mid {media:inl_x_y}__ end_'
  );
  assert.deepEqual(italicWithUnderline, [
    { text: 'Start ', italic: true },
    { text: 'mid ', italic: true, underline: true },
    { text: '', mediaKey: 'inl_x_y' },
    { text: ' end', italic: true },
  ]);

  const unclosed = parseRichInlineTokens('snake_case stays literal');
  assert.deepEqual(unclosed, [{ text: 'snake_case stays literal' }]);
});
