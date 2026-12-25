export interface BeforeYouJoinForItem {
  number: string;
  title: string;
  explanation: string;
}

export interface BeforeYouJoinNotForItem {
  id: string;
  title: string;
  note: string;
}

export interface BonusLiveClassTopic {
  number: string;
  slotId: string;
  title: string;
  summary: string;
  emptyTitle: string;
  span: 'wide' | 'third';
}

export const BEFORE_YOU_JOIN_COPY = {
  eyebrow: 'A QUICK HONEST CHECK',
  headline: 'Before you join, let me ask you something...',
  forYouHeading: 'Weekly AI Tools is for you if...',
  forYouIntro:
    'If you see yourself in any of these, you are going to get real value out of what is inside.',
  forYouItems: [
    {
      number: '01',
      title: 'People interested in creating realistic AI videos.',
      explanation:
        'You want to turn ideas into believable, scroll-stopping visuals that actually look intentional instead of stiff or obviously artificial.',
    },
    {
      number: '02',
      title: 'People who want to develop practical AI skills for a startup.',
      explanation:
        'You are building something of your own and want usable creative skills that help you move faster, test concepts, and produce strong visuals on a lean budget.',
    },
    {
      number: '03',
      title: 'People interested in exploring AI ventures and creative opportunities.',
      explanation:
        'You are curious about where these tools are heading and want to discover practical ways to put them to work across real projects and ideas.',
    },
    {
      number: '04',
      title: 'People willing to experiment, practise and improve their skills.',
      explanation:
        'You do not mind trying a tool, adjusting a prompt, and testing another round because you know that is how real progress actually happens.',
    },
  ] as BeforeYouJoinForItem[],
  notForYouHeading: "This isn't for you if...",
  notForYouIntro:
    'No hard feelings at all—it is simply better to be honest up front so you make the right decision for yourself.',
  notForYouItems: [
    {
      id: 'not-quick-money',
      title: 'People expecting quick money without learning or practising.',
      note: 'Tools only create value when you take the time to understand and apply them.',
    },
    {
      id: 'not-handed',
      title: 'People who want everything handed to them without taking action.',
      note: 'The guidance is there to save you time, not replace your own effort.',
    },
    {
      id: 'not-no-experiment',
      title: 'People with no interest in experimenting or improving.',
      note: 'Getting better results with AI always takes a bit of curiosity and testing.',
    },
    {
      id: 'not-collectors',
      title: 'People who collect courses but never implement what they learn.',
      note: 'If this is only going to sit unopened, it is better to wait until you are ready to use it.',
    },
  ] as BeforeYouJoinNotForItem[],
  closingMessage:
    "Because honestly, I can't practise for you. I can show you the tools, share the techniques and guide you, but you have to be willing to do your part.",
} as const;

export interface SimpleBonusChecklistCopy {
  headline: string;
  intro: string;
  listLeadIn: string;
  items: string[];
  closingLine: string;
}

export const BONUS_LIVE_CLASSES_COPY: SimpleBonusChecklistCopy = {
  headline: "WAIT... YOU'RE GETTING SOMETHING EXTRA!",
  intro:
    "And because I don't want you to just explore everything on your own, I'm including an additional practical learning opportunity for those joining through this offer.",
  listLeadIn: "You'll ALSO get:",
  items: [
    'A practical WhatsApp class with me.',
    'How to create realistic AI videos.',
    'How to create AI baby podcast videos.',
    'How to create impossible AI videos that look almost unbelievable.',
  ],
  closingLine:
    'Yes, all of these come alongside your Weekly AI Tools membership.',
};
