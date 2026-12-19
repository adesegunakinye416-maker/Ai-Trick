import test from 'node:test';
import assert from 'node:assert/strict';
import {
  composeEditorialStatements,
  splitIntoEditorialBeats,
  tokenizeEditorialEmphasis,
} from './editorialTypography';
import {
  HERO_COPY,
  PROBLEM_SECTION_COPY,
  PROOF_AREAS,
  SOLUTION_SECTION_COPY,
  WHO_ITS_FOR_COPY,
  FINAL_CTA_COPY,
} from '../data/landingContent';
import {
  HERO_EDITORIAL_PRESET,
  AI_SHOWCASE_EDITORIAL_PRESET,
  PROBLEM_EDITORIAL_PRESET,
  SOLUTION_EDITORIAL_PRESET,
  STUDENT_CREATIONS_EDITORIAL_PRESET,
  WHO_ITS_FOR_EDITORIAL_PRESET,
  FINAL_CTA_EDITORIAL_PRESET,
} from './editorialPresets';

test('splitIntoEditorialBeats breaks multi-sentence prose into rhythmic statements without single-word orphans', () => {
  const input =
    'The world of AI is moving fast. New tools, creative possibilities and techniques are emerging every day. Weekly AI Tools brings the discoveries closer to you.';
  const beats = splitIntoEditorialBeats(input);

  assert.equal(beats.length, 3);
  assert.equal(beats[0].text, 'The world of AI is moving fast.');
  assert.equal(
    beats[1].text,
    'New tools, creative possibilities and techniques are emerging every day.'
  );
  assert.equal(
    beats[2].text,
    'Weekly AI Tools brings the discoveries closer to you.'
  );
});

test('splitIntoEditorialBeats uses curated beats when text matches default copy verbatim', () => {
  const defaultHeroCopy =
    'Discover the AI tools, creative techniques and powerful resources that can help you create stunning videos, images, animations and advertisements.';
  const beats = splitIntoEditorialBeats(defaultHeroCopy, [
    {
      exactNormalizedMatch: defaultHeroCopy,
      beats: [
        {
          text: 'Discover the AI tools, creative techniques and powerful resources',
          variant: 'lead',
        },
        { text: 'that can help you create', variant: 'turn' },
        {
          text: 'stunning videos, images, animations and advertisements.',
          variant: 'closing',
        },
      ],
    },
  ]);

  assert.equal(beats.length, 3);
  assert.equal(beats[1].variant, 'turn');
  assert.equal(beats[2].variant, 'closing');

  // If admin customizes text, falls back smoothly to automatic sentence splitting
  const customCopy = 'Explore tested tools every week. Build videos faster.';
  const customBeats = splitIntoEditorialBeats(customCopy, [
    {
      exactNormalizedMatch: defaultHeroCopy,
      beats: [{ text: 'unused' }],
    },
  ]);
  assert.equal(customBeats.length, 2);
  assert.equal(customBeats[0].text, 'Explore tested tools every week.');
  assert.equal(customBeats[1].text, 'Build videos faster.');
});

test('splitIntoEditorialBeats breaks long customized single sentences at rhetorical pivots', () => {
  const editedHeroCopy =
    'Discover the AI tools, creative techniques and powerful resources that can help you create stunning videos, images, animations and advertisements as an Ai creator.';
  const beats = splitIntoEditorialBeats(editedHeroCopy);

  assert.equal(beats.length, 3);
  assert.equal(
    beats[0].text,
    'Discover the AI tools, creative techniques and powerful resources'
  );
  assert.equal(beats[0].variant, 'lead');
  assert.equal(beats[1].text, 'that can help you create');
  assert.equal(beats[1].variant, 'turn');
  assert.equal(
    beats[2].text,
    'stunning videos, images, animations and advertisements as an Ai creator.'
  );
  assert.equal(beats[2].variant, 'closing');

  // Verify zero lost words or whitespace corruption
  assert.equal(beats.map((b) => b.text).join(' '), editedHeroCopy);
});

test('tokenizeEditorialEmphasis applies selective non-overlapping emphasis without matching partial words', () => {
  const segments = tokenizeEditorialEmphasis(
    "You're not short of ideas. You're missing the right tools, techniques and guidance.",
    [
      { phrase: 'not', emphasis: 'uppercase' },
      { phrase: 'right tools, techniques and guidance', emphasis: 'underline-accent' },
    ]
  );

  assert.deepEqual(segments, [
    { text: "You're ", emphasis: 'normal' },
    { text: 'not', emphasis: 'uppercase' },
    { text: " short of ideas. You're missing the ", emphasis: 'normal' },
    { text: 'right tools, techniques and guidance', emphasis: 'underline-accent' },
    { text: '.', emphasis: 'normal' },
  ]);

  // Partial word protection: 'not' must not match inside 'another'
  const partialCheck = tokenizeEditorialEmphasis('Find another workflow today.', [
    { phrase: 'not', emphasis: 'uppercase' },
  ]);
  assert.deepEqual(partialCheck, [
    { text: 'Find another workflow today.', emphasis: 'normal' },
  ]);
});

test('composeEditorialStatements stitches paragraphs and segments consistently', () => {
  const statements = composeEditorialStatements(
    [
      'You want to create yours too.',
      'Why? Because tools matter.',
    ],
    {
      idPrefix: 'problem',
      emphasisRules: [{ phrase: 'tools matter', emphasis: 'accent' }],
    }
  );

  assert.equal(statements.length, 3);
  assert.equal(statements[1].variant, 'question');
  assert.equal(statements[2].segments[1].emphasis, 'accent');
  assert.equal(statements[2].segments[1].text, 'tools matter');
});

test('section editorial presets preserve Weekly AI Tools meaning with valid emphasized spans', () => {
  const heroBeats = composeEditorialStatements(HERO_COPY.subheadline, {
    idPrefix: 'hero',
    emphasisRules: HERO_EDITORIAL_PRESET.emphasisRules,
    curatedOverrides: HERO_EDITORIAL_PRESET.curatedOverrides,
  });
  assert.equal(heroBeats.length, 4);
  assert.ok(heroBeats.some((b) => b.segments.some((s) => s.emphasis === 'accent')));

  const showcaseBeats = composeEditorialStatements(
    [PROOF_AREAS.aiCreations.leadLine, PROOF_AREAS.aiCreations.description],
    {
      idPrefix: 'showcase',
      emphasisRules: AI_SHOWCASE_EDITORIAL_PRESET.emphasisRules,
      curatedOverrides: AI_SHOWCASE_EDITORIAL_PRESET.curatedOverrides,
    }
  );
  assert.equal(showcaseBeats.length, 8);
  assert.ok(showcaseBeats.every((b) => b.text.trim().length > 0));

  const problemBeats = composeEditorialStatements(
    PROBLEM_SECTION_COPY.introParagraphs,
    {
      idPrefix: 'problem',
      emphasisRules: PROBLEM_EDITORIAL_PRESET.emphasisRules,
      curatedOverrides: PROBLEM_EDITORIAL_PRESET.curatedOverrides,
    }
  );
  assert.equal(problemBeats.length, 9);

  const solutionBeats = composeEditorialStatements(
    SOLUTION_SECTION_COPY.paragraphs,
    {
      idPrefix: 'solution',
      emphasisRules: SOLUTION_EDITORIAL_PRESET.emphasisRules,
      curatedOverrides: SOLUTION_EDITORIAL_PRESET.curatedOverrides,
    }
  );
  assert.equal(solutionBeats.length, 6);

  const creationsBeats = composeEditorialStatements(
    PROOF_AREAS.studentCreations.description,
    {
      idPrefix: 'creations',
      emphasisRules: STUDENT_CREATIONS_EDITORIAL_PRESET.emphasisRules,
      curatedOverrides: STUDENT_CREATIONS_EDITORIAL_PRESET.curatedOverrides,
    }
  );
  assert.equal(creationsBeats.length, 2);

  const whoBeats = composeEditorialStatements(WHO_ITS_FOR_COPY.subheadline, {
    idPrefix: 'who',
    emphasisRules: WHO_ITS_FOR_EDITORIAL_PRESET.emphasisRules,
    curatedOverrides: WHO_ITS_FOR_EDITORIAL_PRESET.curatedOverrides,
  });
  assert.equal(whoBeats.length, 3);

  const finalBeats = composeEditorialStatements(FINAL_CTA_COPY.subheadline, {
    idPrefix: 'final',
    emphasisRules: FINAL_CTA_EDITORIAL_PRESET.emphasisRules,
    curatedOverrides: FINAL_CTA_EDITORIAL_PRESET.curatedOverrides,
  });
  assert.equal(finalBeats.length, 3);
});
