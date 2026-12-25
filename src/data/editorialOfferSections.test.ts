import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BEFORE_YOU_JOIN_COPY,
  BONUS_LIVE_CLASSES_COPY,
} from './editorialOfferSections.ts';

test('BEFORE_YOU_JOIN_COPY contains exact required headline, 4+4 items, and closing message with zero emojis', () => {
  const emojiRegex = /[\p{Emoji_Presentation}\p{Extended_Pictographic}]/u;

  assert.equal(
    BEFORE_YOU_JOIN_COPY.headline,
    'Before you join, let me ask you something...'
  );
  assert.equal(
    BEFORE_YOU_JOIN_COPY.forYouHeading,
    'Weekly AI Tools is for you if...'
  );
  assert.equal(BEFORE_YOU_JOIN_COPY.forYouItems.length, 4);
  assert.equal(BEFORE_YOU_JOIN_COPY.notForYouHeading, "This isn't for you if...");
  assert.equal(BEFORE_YOU_JOIN_COPY.notForYouItems.length, 4);
  assert.equal(
    BEFORE_YOU_JOIN_COPY.closingMessage,
    "Because honestly, I can't practise for you. I can show you the tools, share the techniques and guide you, but you have to be willing to do your part."
  );

  assert.equal(emojiRegex.test(BEFORE_YOU_JOIN_COPY.headline), false);
  assert.equal(emojiRegex.test(BEFORE_YOU_JOIN_COPY.closingMessage), false);
  for (const item of BEFORE_YOU_JOIN_COPY.forYouItems) {
    assert.ok(item.explanation.trim().length > 0);
    assert.equal(emojiRegex.test(item.title), false);
    assert.equal(emojiRegex.test(item.explanation), false);
  }
  for (const item of BEFORE_YOU_JOIN_COPY.notForYouItems) {
    assert.equal(emojiRegex.test(item.title), false);
    assert.equal(emojiRegex.test(item.note), false);
  }
});

test('BONUS_LIVE_CLASSES_COPY matches exact simple bonus headline, intro, 4 checklist items, and closing line', () => {
  const emojiRegex = /[\p{Emoji_Presentation}\p{Extended_Pictographic}]/u;

  assert.equal(
    BONUS_LIVE_CLASSES_COPY.headline,
    "WAIT... YOU'RE GETTING SOMETHING EXTRA!"
  );
  assert.equal(
    BONUS_LIVE_CLASSES_COPY.intro,
    "And because I don't want you to just explore everything on your own, I'm including an additional practical learning opportunity for those joining through this offer."
  );
  assert.equal(BONUS_LIVE_CLASSES_COPY.listLeadIn, "You'll ALSO get:");
  assert.deepEqual(BONUS_LIVE_CLASSES_COPY.items, [
    'A practical WhatsApp class with me.',
    'How to create realistic AI videos.',
    'How to create AI baby podcast videos.',
    'How to create impossible AI videos that look almost unbelievable.',
  ]);
  assert.equal(
    BONUS_LIVE_CLASSES_COPY.closingLine,
    'Yes, all of these come alongside your Weekly AI Tools membership.'
  );

  assert.equal(emojiRegex.test(BONUS_LIVE_CLASSES_COPY.headline), false);
  assert.equal(emojiRegex.test(BONUS_LIVE_CLASSES_COPY.intro), false);
  assert.equal(emojiRegex.test(BONUS_LIVE_CLASSES_COPY.closingLine), false);
  for (const item of BONUS_LIVE_CLASSES_COPY.items) {
    assert.equal(emojiRegex.test(item), false);
  }
});
