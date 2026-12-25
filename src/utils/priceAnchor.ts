import { formatNairaPrice } from '../data/landingContent.ts';
import type { HeroOfferPresentation } from './heroOffer.ts';

export interface PriceAnchorComparisonRow {
  index: string;
  label: string;
  detail: string;
  tone: 'muted' | 'highlight';
}

export interface PriceAnchorMetrics {
  activePrice: number;
  regularPrice: number;
  savingsAmount: number;
  savingsPercent: number | null;
  formattedActivePrice: string;
  formattedRegularPrice: string;
  formattedSavingsAmount: string | null;
  showComparison: boolean;
  eyebrow: string;
  headline: string;
  subline: string;
  ctaLabel: string;
  footnote: string;
  rows: PriceAnchorComparisonRow[];
}

/**
 * Computes consistent pricing anchor numbers and persuasive contrast rows
 * for the price-reveal section positioned between Who It's For and What Members Receive.
 */
export function resolvePriceAnchorMetrics(
  offer: HeroOfferPresentation
): PriceAnchorMetrics {
  const activePrice = Number.isFinite(offer.activePrice)
    ? offer.activePrice
    : 2000;
  const fallbackRegular =
    Number.isFinite(offer.futurePrice) && offer.futurePrice > activePrice
      ? offer.futurePrice
      : 10000;
  const regularPrice =
    offer.isExpired || offer.isPurchased ? activePrice : fallbackRegular;
  const showComparison =
    !offer.isExpired && !offer.isPurchased && regularPrice > activePrice;
  const savingsAmount = showComparison ? regularPrice - activePrice : 0;
  const savingsPercent =
    showComparison && regularPrice > 0
      ? Math.round((savingsAmount / regularPrice) * 100)
      : null;

  const formattedActivePrice =
    offer.formattedActivePrice || formatNairaPrice(activePrice);
  const formattedRegularPrice = showComparison
    ? offer.formattedFuturePrice || formatNairaPrice(regularPrice)
    : formattedActivePrice;
  const formattedSavingsAmount = showComparison
    ? formatNairaPrice(savingsAmount)
    : null;

  if (offer.isPurchased) {
    return {
      activePrice,
      regularPrice,
      savingsAmount: 0,
      savingsPercent: null,
      formattedActivePrice,
      formattedRegularPrice,
      formattedSavingsAmount: null,
      showComparison: false,
      eyebrow: 'MEMBERSHIP CONFIRMED',
      headline: `You Locked In Access at ${formattedActivePrice}.`,
      subline: 'Your one-time membership payment has already been verified.',
      ctaLabel: 'OPEN MEMBERSHIP ACCESS',
      footnote: 'No recurring charges or renewal fees apply.',
      rows: [
        {
          index: '01',
          label: 'One-time payment',
          detail: `Paid once at ${formattedActivePrice} with no weekly or monthly billing.`,
          tone: 'highlight',
        },
        {
          index: '02',
          label: 'Private Telegram channel',
          detail: 'All tools, tutorials, and weekly discoveries organized in one place.',
          tone: 'muted',
        },
        {
          index: '03',
          label: 'Ongoing weekly drops',
          detail: 'Keep receiving new tested AI workflows without paying again.',
          tone: 'muted',
        },
      ],
    };
  }

  if (offer.isExpired) {
    return {
      activePrice,
      regularPrice: activePrice,
      savingsAmount: 0,
      savingsPercent: null,
      formattedActivePrice,
      formattedRegularPrice: formattedActivePrice,
      formattedSavingsAmount: null,
      showComparison: false,
      eyebrow: 'THE PRICE TAG',
      headline: `Full Membership Access Is ${formattedActivePrice} Once.`,
      subline: 'One-time payment. No subscriptions. No hidden renewals.',
      ctaLabel: `GET ACCESS NOW — ${formattedActivePrice}`,
      footnote:
        'Instant private Telegram channel access immediately after payment confirmation.',
      rows: [
        {
          index: '01',
          label: 'No monthly trap',
          detail: `Pay ${formattedActivePrice} once instead of renewing expensive software plans every month.`,
          tone: 'muted',
        },
        {
          index: '02',
          label: 'Skip dead-end testing',
          detail: 'Stop burning time and free credits figuring out which AI tools actually deliver.',
          tone: 'muted',
        },
        {
          index: '03',
          label: 'Everything in one channel',
          detail: 'Practical tutorials, prompts, and new weekly AI discoveries ready when you need them.',
          tone: 'highlight',
        },
      ],
    };
  }

  const savingsSegment =
    formattedSavingsAmount && savingsPercent !== null
      ? `You save ${formattedSavingsAmount} (${savingsPercent}% off) right now.`
      : 'Limited-time introductory rate.';

  return {
    activePrice,
    regularPrice,
    savingsAmount,
    savingsPercent,
    formattedActivePrice,
    formattedRegularPrice,
    formattedSavingsAmount,
    showComparison,
    eyebrow: offer.isRecoveryActive ? 'LAST-CHANCE PRICE TAG' : 'THE PRICE TAG',
    headline: showComparison
      ? `Regularly ${formattedRegularPrice}. Today It's ${formattedActivePrice}.`
      : `Full Access Today for ${formattedActivePrice}.`,
    subline: `${savingsSegment} One-time payment. No renewals.`,
    ctaLabel: `GET ACCESS NOW — ${formattedActivePrice}`,
    footnote:
      'Pay once today and enter the private Telegram channel immediately after confirmation.',
    rows: [
      {
        index: '01',
        label: 'Wait until later',
        detail: `Pay the full ${formattedRegularPrice} price once this introductory window closes.`,
        tone: 'muted',
      },
      {
        index: '02',
        label: 'Keep guessing alone',
        detail: `Lose far more than ${formattedActivePrice} on burned credits, failed prompts, and dead-end tools.`,
        tone: 'muted',
      },
      {
        index: '03',
        label: 'Lock it in today',
        detail: `Pay ${formattedActivePrice} once — less than a single takeout meal — for tested tools, tutorials, and weekly drops.`,
        tone: 'highlight',
      },
    ],
  };
}
