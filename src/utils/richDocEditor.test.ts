import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearAllInlineFormatting,
  countRichDocMedia,
  countRichDocWords,
  createSafeInlineMediaKey,
  markupToRichDocNodes,
  normalizeCssColorToHex,
  serializeRichDocNodesToMarkup,
} from './richDocEditor.ts';
import { parseRichInlineTokens } from './visualEditor.ts';

test('markupToRichDocNodes and serializeRichDocNodesToMarkup keep media outside italic/size wrappers', () => {
  const brokenInput =
    "_{size:18}I want you to understand something.{media:inl_my1fmnny_vsij}Look at the proof.{media:inl_my1f3zgw_si1t}And then decide.{/size}_";

  const nodes = markupToRichDocNodes(brokenInput);
  assert.equal(nodes.length, 5);
  assert.deepEqual(nodes[1], { kind: 'media', mediaKey: 'inl_my1fmnny_vsij' });
  assert.deepEqual(nodes[3], { kind: 'media', mediaKey: 'inl_my1f3zgw_si1t' });

  const cleanMarkup = serializeRichDocNodesToMarkup(nodes);
  assert.ok(cleanMarkup.includes('\n{media:inl_my1fmnny_vsij}\n'));
  assert.ok(cleanMarkup.includes('\n{media:inl_my1f3zgw_si1t}\n'));

  // Round-trip back through parseRichInlineTokens preserves all formatting & media cleanly
  const reparsed = parseRichInlineTokens(cleanMarkup);
  const mediaKeys = reparsed.filter((t) => t.mediaKey).map((t) => t.mediaKey);
  assert.deepEqual(mediaKeys, ['inl_my1fmnny_vsij', 'inl_my1f3zgw_si1t']);

  const firstText = reparsed.find((t) => t.text.includes('understand something'));
  assert.equal(firstText?.italic, true);
  assert.equal(firstText?.fontSizePx, 18);
});

test('serializeRichDocNodesToMarkup merges adjacent nodes with identical formatting', () => {
  const out = serializeRichDocNodesToMarkup([
    { kind: 'text', text: 'Hello ', bold: true },
    { kind: 'text', text: 'world!', bold: true },
  ]);
  assert.equal(out, '**Hello world!**');
});

test('serializeRichDocNodesToMarkup keeps trailing/leading whitespace outside delimiters', () => {
  const out = serializeRichDocNodesToMarkup([
    { kind: 'text', text: '  important  ', color: '#C8F542', highlight: '#101323' },
  ]);
  assert.equal(out, '  {bg:#101323}{color:#C8F542}important{/color}{/bg}  ');
});

test('clearAllInlineFormatting strips styles while keeping text, newlines, and media tokens', () => {
  const raw =
    '_{size:22}**Opening** line.{/size}_{media:inl_123_abc}\n{color:#C8F542}Second line.{/color}';
  const cleared = clearAllInlineFormatting(raw);
  assert.equal(cleared, 'Opening line.\n{media:inl_123_abc}\nSecond line.');
});

test('clearAllInlineFormatting also strips orphan unclosed formatting tags', () => {
  const raw =
    '_{size:22}**Opening** line._{media:inl_123_abc}\n{color:#C8F542}Second line.{/color}';
  const cleared = clearAllInlineFormatting(raw);
  assert.equal(cleared, 'Opening line.\n{media:inl_123_abc}\nSecond line.');
});

test('countRichDocWords and countRichDocMedia exclude media tokens from word count', () => {
  const raw = 'One two three.\n{media:inl-a-b}\nFour five.';
  assert.equal(countRichDocWords(raw), 5);
  assert.equal(countRichDocMedia(raw), 1);
});

test('normalizeCssColorToHex converts hex and rgb colors cleanly', () => {
  assert.equal(normalizeCssColorToHex('#c8f542'), '#C8F542');
  assert.equal(normalizeCssColorToHex('#fff'), '#FFFFFF');
  assert.equal(normalizeCssColorToHex('rgb(200, 245, 66)'), '#C8F542');
  assert.equal(normalizeCssColorToHex('rgba(254, 240, 138, 1)'), '#FEF08A');
  assert.equal(normalizeCssColorToHex('transparent'), '');
});

test('createSafeInlineMediaKey never contains underscores', () => {
  const key = createSafeInlineMediaKey(1798100000000);
  assert.match(key, /^inl-[a-z0-9]+-[a-z0-9]+$/);
  assert.ok(!key.includes('_'));
});
