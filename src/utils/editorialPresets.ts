import {
  FINAL_CTA_COPY,
  HERO_COPY,
  INTRODUCING_WEEKLY_AI_TOOLS_COPY,
  PRICING_SECTION_COPY,
  PROBLEM_SECTION_COPY,
  PROOF_AREAS,
  SOLUTION_CLOSING_COPY,
  SOLUTION_SECTION_COPY,
  WHO_ITS_FOR_COPY,
} from '../data/landingContent';
import type {
  CuratedBeatRule,
  EditorialEmphasisRule,
} from './editorialTypography';

export interface SectionEditorialPreset {
  headlineEmphasis: EditorialEmphasisRule[];
  emphasisRules: EditorialEmphasisRule[];
  curatedOverrides: CuratedBeatRule[];
}

export const HERO_EDITORIAL_PRESET: SectionEditorialPreset = {
  headlineEmphasis: [
    { phrase: 'Right Tools', emphasis: 'underline-accent' },
    { phrase: 'Incredible Things', emphasis: 'bold' },
    { phrase: 'AI tools', emphasis: 'underline-accent' },
  ],
  emphasisRules: [
    { phrase: 'AI tools', emphasis: 'accent' },
    { phrase: 'Stunning videos', emphasis: 'bold' },
    { phrase: 'advertisements', emphasis: 'underline-accent' },
  ],
  curatedOverrides: [
    {
      exactNormalizedMatch: HERO_COPY.subheadline,
      beats: [
        {
          text: 'Discover the AI tools, creative techniques and powerful resources',
          variant: 'lead',
        },
        {
          text: 'that can help you create:',
          variant: 'turn',
        },
        {
          text: 'Stunning videos and images.',
          variant: 'closing',
        },
        {
          text: 'Animations and advertisements.',
          variant: 'closing',
        },
      ],
    },
  ],
};

export const AI_SHOWCASE_EDITORIAL_PRESET: SectionEditorialPreset = {
  headlineEmphasis: [
    { phrase: 'Look at What AI Can Help You Create', emphasis: 'underline-accent' },
  ],
  emphasisRules: [
    { phrase: 'Animated Characters', emphasis: 'underline-accent' },
    { phrase: 'not', emphasis: 'uppercase' },
    { phrase: 'work together', emphasis: 'underline' },
    { phrase: 'right workflow', emphasis: 'bold' },
    { phrase: 'phone or computer', emphasis: 'underline-accent' },
  ],
  curatedOverrides: [
    {
      exactNormalizedMatch: PROOF_AREAS.aiCreations.leadLine,
      beats: [
        { text: 'Cinema & Action.', variant: 'lead' },
        { text: 'Horror & Suspense.', variant: 'lead' },
        { text: 'Brand Advertisements.', variant: 'lead' },
        { text: 'Animated Characters.', variant: 'closing' },
      ],
    },
    {
      exactNormalizedMatch: PROOF_AREAS.aiCreations.description,
      beats: [
        {
          text: 'Most people only scratch the surface of AI',
          variant: 'turn',
        },
        {
          text: 'because they do not know which tools work together.',
          variant: 'body',
        },
        {
          text: 'With the right workflow, you can direct cinematic scenes, gripping horror clips, fast-paced action visuals, commercial product ads and animated stories',
          variant: 'body',
        },
        {
          text: 'straight from your phone or computer.',
          variant: 'closing',
        },
      ],
    },
  ],
};

export const PROBLEM_EDITORIAL_PRESET: SectionEditorialPreset = {
  headlineEmphasis: [
    { phrase: 'Until You Try to Create Something Yourself', emphasis: 'accent' },
  ],
  emphasisRules: [
    { phrase: 'frustrating', emphasis: 'underline' },
    { phrase: 'never look the way you imagined', emphasis: 'underline' },
    { phrase: 'not', emphasis: 'uppercase' },
    { phrase: 'right tools, techniques and guidance', emphasis: 'underline-accent' },
    { phrase: 'what you can create', emphasis: 'underline-accent' },
  ],
  curatedOverrides: [
    {
      exactNormalizedMatch: PROBLEM_SECTION_COPY.introParagraphs[0],
      beats: [
        {
          text: PROBLEM_SECTION_COPY.introParagraphs[0],
          variant: 'lead',
        },
      ],
    },
    {
      exactNormalizedMatch: PROBLEM_SECTION_COPY.introParagraphs[1],
      beats: [
        {
          text: 'You want to create yours too.',
          variant: 'closing',
        },
      ],
    },
    {
      exactNormalizedMatch: PROBLEM_SECTION_COPY.introParagraphs[2],
      beats: [
        {
          text: 'But somewhere between finding the right tool and getting the result you imagined, things become frustrating.',
          variant: 'turn',
        },
      ],
    },
    {
      exactNormalizedMatch: PROBLEM_SECTION_COPY.introParagraphs[3],
      beats: [
        { text: "Maybe you've run out of credits.", variant: 'body' },
        { text: 'Struggled to combine video clips.', variant: 'body' },
        { text: 'Searched endlessly for better tools.', variant: 'body' },
        {
          text: 'Or wondered why your AI creations never look the way you imagined.',
          variant: 'body',
        },
      ],
    },
    {
      exactNormalizedMatch: PROBLEM_SECTION_COPY.introParagraphs[4],
      beats: [
        { text: "You're not short of ideas.", variant: 'closing' },
        {
          text: "You're missing the right tools, techniques and guidance to bring those ideas to life.",
          variant: 'closing',
        },
      ],
    },
    {
      exactNormalizedMatch: PROBLEM_SECTION_COPY.closingStatement,
      beats: [
        {
          text: 'Imagine spending less time searching, guessing and struggling',
          variant: 'turn',
        },
        {
          text: 'and more time discovering what you can create.',
          variant: 'closing',
        },
      ],
    },
  ],
};

export const INTRODUCING_EDITORIAL_PRESET: SectionEditorialPreset = {
  headlineEmphasis: [
    { phrase: 'Practical AI Creation', emphasis: 'underline-accent' },
  ],
  emphasisRules: [
    { phrase: 'single organized Telegram channel', emphasis: 'underline-accent' },
    { phrase: 'step by step', emphasis: 'bold' },
    { phrase: 'phone or computer', emphasis: 'underline' },
  ],
  curatedOverrides: [
    {
      exactNormalizedMatch: INTRODUCING_WEEKLY_AI_TOOLS_COPY.paragraphs[0],
      beats: [
        {
          text: 'Instead of spending hours hunting across scattered social feeds for tools that stop working after two prompts,',
          variant: 'turn',
        },
        {
          text: 'Weekly AI Tools brings tested resources, clear walkthroughs, and creative techniques together inside a single organized Telegram channel.',
          variant: 'lead',
        },
      ],
    },
    {
      exactNormalizedMatch: INTRODUCING_WEEKLY_AI_TOOLS_COPY.paragraphs[1],
      beats: [
        { text: 'Browse by category.', variant: 'body' },
        {
          text: 'Watch how real workflows come together step by step.',
          variant: 'body',
        },
        {
          text: 'And discover tools you can run right from your phone or computer.',
          variant: 'closing',
        },
      ],
    },
  ],
};

export const SOLUTION_EDITORIAL_PRESET: SectionEditorialPreset = {
  headlineEmphasis: [
    { phrase: 'Start Discovering What You Can Create', emphasis: 'accent' },
  ],
  emphasisRules: [
    { phrase: 'brings the discoveries closer to you', emphasis: 'underline-accent' },
    {
      phrase: 'videos, images, animations and compelling content',
      emphasis: 'accent',
    },
    { phrase: 'what you can create', emphasis: 'underline-accent' },
  ],
  curatedOverrides: [
    {
      exactNormalizedMatch: SOLUTION_SECTION_COPY.paragraphs[0],
      beats: [
        { text: 'The world of AI is moving fast.', variant: 'lead' },
        {
          text: 'New tools, creative possibilities and techniques are emerging every day.',
          variant: 'turn',
        },
        {
          text: 'But finding the right resources and knowing how to use them can take time.',
          variant: 'body',
        },
      ],
    },
    {
      exactNormalizedMatch: SOLUTION_SECTION_COPY.paragraphs[1],
      beats: [
        {
          text: 'Weekly AI Tools brings the discoveries closer to you.',
          variant: 'closing',
        },
      ],
    },
    {
      exactNormalizedMatch: SOLUTION_SECTION_COPY.paragraphs[2],
      beats: [
        {
          text: 'Explore useful AI tools, creative resources, practical demonstrations and techniques',
          variant: 'body',
        },
        {
          text: 'that help you turn ideas into videos, images, animations and compelling content.',
          variant: 'closing',
        },
      ],
    },
    {
      exactNormalizedMatch: SOLUTION_CLOSING_COPY.message,
      beats: [
        { text: 'Discover the tool.', variant: 'lead' },
        { text: 'Understand the technique.', variant: 'turn' },
        { text: 'Explore what you can create.', variant: 'closing' },
      ],
    },
  ],
};

export const STUDENT_CREATIONS_EDITORIAL_PRESET: SectionEditorialPreset = {
  headlineEmphasis: [
    { phrase: 'Project Showcase', emphasis: 'accent' },
  ],
  emphasisRules: [
    { phrase: 'genuine AI videos, images, animations', emphasis: 'bold' },
    { phrase: 'Weekly AI Tools', emphasis: 'underline-accent' },
  ],
  curatedOverrides: [
    {
      exactNormalizedMatch: PROOF_AREAS.studentCreations.description,
      beats: [
        {
          text: 'Explore genuine AI videos, images, animations, and creative advertisement projects',
          variant: 'lead',
        },
        {
          text: 'shared by members practicing what they learn inside Weekly AI Tools.',
          variant: 'body',
        },
      ],
    },
  ],
};

export const STUDENT_TESTIMONIALS_EDITORIAL_PRESET: SectionEditorialPreset = {
  headlineEmphasis: [
    { phrase: "See People's Experiences", emphasis: 'underline-accent' },
  ],
  emphasisRules: [
    {
      phrase: 'genuine feedback, reactions and experiences',
      emphasis: 'bold',
    },
    { phrase: 'creative possibilities', emphasis: 'underline' },
  ],
  curatedOverrides: [
    {
      exactNormalizedMatch: PROOF_AREAS.studentFeedback.description,
      beats: [
        {
          text: 'Every discovery means more when you can see how people are exploring it.',
          variant: 'turn',
        },
        {
          text: 'Take a look at genuine feedback, reactions and experiences from people engaging with AI resources and creative possibilities.',
          variant: 'lead',
        },
      ],
    },
  ],
};

export const TELEGRAM_PROOF_EDITORIAL_PRESET: SectionEditorialPreset = {
  headlineEmphasis: [{ phrase: 'Come Together', emphasis: 'underline-accent' }],
  emphasisRules: [
    { phrase: 'growing collection of useful AI resources', emphasis: 'bold' },
    { phrase: 'waiting in one place', emphasis: 'underline-accent' },
  ],
  curatedOverrides: [
    {
      exactNormalizedMatch: PROOF_AREAS.telegramScreenshots.description,
      beats: [
        {
          text: "Inside your private Weekly AI Tools Telegram channel, you'll find a growing collection of useful AI resources, practical tutorials, creative demonstrations and discoveries worth exploring.",
          variant: 'body',
        },
      ],
    },
    {
      exactNormalizedMatch: PROOF_AREAS.telegramScreenshots.secondaryParagraph,
      beats: [
        {
          text: 'No need to keep searching through countless pages wondering what to try next.',
          variant: 'turn',
        },
        {
          text: 'Your next resource is waiting in one place.',
          variant: 'closing',
        },
      ],
    },
  ],
};

export const WHO_ITS_FOR_EDITORIAL_PRESET: SectionEditorialPreset = {
  headlineEmphasis: [
    { phrase: 'Create', emphasis: 'accent' },
    { phrase: 'Not', emphasis: 'uppercase' },
  ],
  emphasisRules: [
    { phrase: 'practical starting points', emphasis: 'underline-accent' },
  ],
  curatedOverrides: [
    {
      exactNormalizedMatch: WHO_ITS_FOR_COPY.subheadline,
      beats: [
        {
          text: 'Whether you are opening your first AI tool',
          variant: 'lead',
        },
        {
          text: 'or trying to turn raw clips into clean commercials,',
          variant: 'turn',
        },
        {
          text: 'Weekly AI Tools gives you practical starting points.',
          variant: 'closing',
        },
      ],
    },
  ],
};

export const BENEFITS_EDITORIAL_PRESET: SectionEditorialPreset = {
  headlineEmphasis: [{ phrase: 'Explore More of AI', emphasis: 'accent' }],
  emphasisRules: [],
  curatedOverrides: [],
};

export const PRICING_EDITORIAL_PRESET: SectionEditorialPreset = {
  headlineEmphasis: [
    { phrase: 'Before The Door Gets More Expensive', emphasis: 'underline-accent' },
  ],
  emphasisRules: [
    { phrase: 'private place', emphasis: 'underline' },
  ],
  curatedOverrides: [],
};

export const PRICING_DEFAULT_HEADLINE = PRICING_SECTION_COPY.headline;

export const FINAL_CTA_EDITORIAL_PRESET: SectionEditorialPreset = {
  headlineEmphasis: [
    { phrase: 'Start Creating With AI', emphasis: 'accent' },
    { phrase: 'Today', emphasis: 'underline-accent' },
  ],
  emphasisRules: [
    { phrase: 'Practical visual workflows', emphasis: 'bold' },
    { phrase: 'one', emphasis: 'uppercase' },
    { phrase: 'private Telegram community', emphasis: 'underline-accent' },
  ],
  curatedOverrides: [
    {
      exactNormalizedMatch: FINAL_CTA_COPY.subheadline,
      beats: [
        { text: 'Get curated AI tools.', variant: 'lead' },
        { text: 'Practical visual workflows.', variant: 'lead' },
        {
          text: 'And clear weekly guidance inside one private Telegram community.',
          variant: 'closing',
        },
      ],
    },
  ],
};
