import {
  formatNairaPrice,
  buildWhatsAppEnquiryUrl,
} from '../data/landingContent.ts';
import {
  WHATSAPP_CTA_CONFIG,
  LEGACY_WHATSAPP_MESSAGE_TEMPLATE,
} from '../config/whatsapp.ts';

export type HeroExpiryBehavior =
  | 'switch-to-next-price'
  | 'hide-countdown-keep-intro';

export type OfferLifecycleState =
  | 'NEW_VISITOR'
  | 'INITIAL_OFFER_ACTIVE'
  | 'INITIAL_OFFER_EXPIRED'
  | 'RECOVERY_OFFER_ACTIVE'
  | 'RECOVERY_OFFER_EXPIRED'
  | 'PURCHASED';

export interface HeroOfferConfig {
  campaignEnabled: boolean;
  recoveryEnabled: boolean;
  introductoryPrice: number;
  referencePrice: number;
  referencePriceApproved: boolean;
  nextPrice: number | null;
  countdownEnabled: boolean;
  countdownDurationHours: number;
  initialDurationMinutes: number;
  recoveryDurationMinutes: number;
  genuineExpiryEnabled: boolean;
  expiryBehavior: HeroExpiryBehavior;
  promotionStartAt: string;
  promotionEndAt: string;
  ctaWording: string;
  whatsAppDestination: string;
  whatsAppMessageTemplate: string;
  updatedAt: number;
}

export interface PersistedCountdownState {
  firstVisitMs: number;
  expiryTimestampMs: number;
  durationHours: number;
}

export interface CountdownDisplay {
  hours: string;
  minutes: string;
  seconds: string;
  formatted: string;
  remainingMs: number;
  isExpired: boolean;
}

export interface OfferLifecycleMeta {
  state?: OfferLifecycleState;
  recoveryUsed?: boolean;
  purchased?: boolean;
  purchasedAtMs?: number | null;
  paymentReference?: string | null;
  paidAmount?: number | null;
  snapshotIntroPrice?: number;
  snapshotRegularPrice?: number;
  recoveryDurationMinutes?: number;
}

export interface HeroOfferPresentation {
  offerState: OfferLifecycleState;
  offerBadgeLabel: string;
  statusHeadline: string | null;
  statusSubheadline: string | null;
  activePrice: number;
  formattedActivePrice: string;
  showReferencePrice: boolean;
  formattedReferencePrice: string | null;
  regularPriceLine: string | null;
  futurePrice: number;
  formattedFuturePrice: string;
  savingsAmount: number;
  formattedSavingsAmount: string | null;
  paymentTermsCopy: string;
  ctaButtonText: string;
  whatsAppUrl: string;
  showCountdown: boolean;
  isExpired: boolean;
  isInitialExpired: boolean;
  isRecoveryActive: boolean;
  isRecoveryExpired: boolean;
  isPurchased: boolean;
  canClaimRecovery: boolean;
  recoveryDurationMinutes: number;
  countdownHeading: string;
  countdownExplanatoryCopy: string;
  expiredStatusMessage: string;
  countdown: CountdownDisplay;
}

export const HERO_OFFER_STORAGE_KEY = 'weekly_ai_tools_hero_offer_config_v1';
export const HERO_COUNTDOWN_VISITOR_KEY =
  'weekly_ai_tools_visitor_intro_expiry_v1';

export const OFFER_POPUP_COPY = {
  heading: 'Oops! Your introductory offer has expired.',
  expiredBody:
    'Your three-hour introductory access window has ended. The regular membership price now applies.',
  recoveryHeading: 'But wait! You have one last chance.',
  recoveryBody:
    'You can still claim one additional 15-minute opportunity to access Weekly AI Tools at the introductory price.',
  primaryButton: 'CLAIM MY LAST CHANCE',
  supportingNote:
    'One-time recovery opportunity. Once it expires, the regular price applies.',
} as const;

export const DEFAULT_HERO_OFFER_CONFIG: HeroOfferConfig = {
  campaignEnabled: true,
  recoveryEnabled: true,
  introductoryPrice: 2000,
  referencePrice: 10000,
  referencePriceApproved: true,
  nextPrice: 10000,
  countdownEnabled: true,
  countdownDurationHours: 3,
  initialDurationMinutes: 180,
  recoveryDurationMinutes: 15,
  genuineExpiryEnabled: true,
  expiryBehavior: 'switch-to-next-price',
  promotionStartAt: '',
  promotionEndAt: '',
  ctaWording: 'GET ACCESS NOW',
  whatsAppDestination: WHATSAPP_CTA_CONFIG.cleanPhoneNumber,
  whatsAppMessageTemplate: WHATSAPP_CTA_CONFIG.defaultMessageTemplate,
  updatedAt: 1740000000000,
};

/**
 * Validates and sanitizes administrator hero offer and evergreen campaign configuration
 * so visitors can never be shown invalid prices or inconsistent durations.
 */
export function validateHeroOfferConfig(input: Partial<HeroOfferConfig>): {
  valid: boolean;
  errors: string[];
  sanitized: HeroOfferConfig;
} {
  const errors: string[] = [];

  const campaignEnabled =
    typeof input.campaignEnabled === 'boolean'
      ? input.campaignEnabled
      : DEFAULT_HERO_OFFER_CONFIG.campaignEnabled;

  const recoveryEnabled =
    typeof input.recoveryEnabled === 'boolean'
      ? input.recoveryEnabled
      : DEFAULT_HERO_OFFER_CONFIG.recoveryEnabled;

  const rawIntro = Number(input.introductoryPrice);
  const introductoryPrice =
    Number.isFinite(rawIntro) && rawIntro >= 100 && rawIntro <= 10000000
      ? Math.round(rawIntro)
      : DEFAULT_HERO_OFFER_CONFIG.introductoryPrice;

  if (!Number.isFinite(rawIntro) || rawIntro < 100) {
    errors.push('Introductory price must be at least ₦100.');
  }

  const rawRef = Number(input.referencePrice);
  const referencePrice =
    Number.isFinite(rawRef) && rawRef >= 0 && rawRef <= 10000000
      ? Math.round(rawRef)
      : DEFAULT_HERO_OFFER_CONFIG.referencePrice;

  const referencePriceApproved =
    typeof input.referencePriceApproved === 'boolean'
      ? input.referencePriceApproved
      : DEFAULT_HERO_OFFER_CONFIG.referencePriceApproved;

  if (referencePriceApproved && referencePrice <= introductoryPrice) {
    errors.push(
      'Approved regular price must be higher than the introductory price.'
    );
  }

  let nextPrice: number | null = null;
  if (
    input.nextPrice !== null &&
    input.nextPrice !== undefined &&
    String(input.nextPrice).trim() !== ''
  ) {
    const parsedNext = Number(input.nextPrice);
    if (
      Number.isFinite(parsedNext) &&
      parsedNext >= 100 &&
      parsedNext <= 10000000
    ) {
      nextPrice = Math.round(parsedNext);
    } else {
      errors.push(
        'Regular membership price must be a valid amount of at least ₦100.'
      );
    }
  } else {
    nextPrice = referencePrice > introductoryPrice ? referencePrice : 10000;
  }

  const countdownEnabled =
    typeof input.countdownEnabled === 'boolean'
      ? input.countdownEnabled
      : DEFAULT_HERO_OFFER_CONFIG.countdownEnabled;

  const genuineExpiryEnabled =
    typeof input.genuineExpiryEnabled === 'boolean'
      ? input.genuineExpiryEnabled
      : DEFAULT_HERO_OFFER_CONFIG.genuineExpiryEnabled;

  const expiryBehavior: HeroExpiryBehavior =
    input.expiryBehavior === 'hide-countdown-keep-intro'
      ? 'hide-countdown-keep-intro'
      : 'switch-to-next-price';

  if (
    campaignEnabled &&
    countdownEnabled &&
    genuineExpiryEnabled &&
    expiryBehavior === 'switch-to-next-price'
  ) {
    if (nextPrice === null || nextPrice <= introductoryPrice) {
      errors.push(
        'When countdown and genuine expiry price transition are enabled, the regular membership price must be configured and strictly greater than the introductory price.'
      );
    }
  }

  // Synchronize initialDurationMinutes and countdownDurationHours seamlessly
  const hasExplicitMinutes =
    input.initialDurationMinutes !== undefined &&
    input.initialDurationMinutes !== null &&
    String(input.initialDurationMinutes).trim() !== '';

  let initialDurationMinutes = DEFAULT_HERO_OFFER_CONFIG.initialDurationMinutes;
  let countdownDurationHours = DEFAULT_HERO_OFFER_CONFIG.countdownDurationHours;

  if (hasExplicitMinutes) {
    const rawMins = Number(input.initialDurationMinutes);
    if (!Number.isFinite(rawMins) || rawMins < 1 || rawMins > 43200) {
      errors.push(
        'Initial offer duration must be between 1 minute and 43,200 minutes (30 days).'
      );
    } else {
      initialDurationMinutes = Number(rawMins.toFixed(2));
      countdownDurationHours = Number((initialDurationMinutes / 60).toFixed(4));
    }
  } else {
    const rawDuration = Number(input.countdownDurationHours);
    if (!Number.isFinite(rawDuration) || rawDuration <= 0 || rawDuration > 720) {
      errors.push('Countdown duration must be between 0.05 and 720 hours.');
    } else {
      countdownDurationHours = Number(rawDuration.toFixed(4));
      initialDurationMinutes = Number((countdownDurationHours * 60).toFixed(2));
    }
  }

  let recoveryDurationMinutes = DEFAULT_HERO_OFFER_CONFIG.recoveryDurationMinutes;
  if (
    input.recoveryDurationMinutes !== undefined &&
    input.recoveryDurationMinutes !== null &&
    String(input.recoveryDurationMinutes).trim() !== ''
  ) {
    const rawRecoveryMins = Number(input.recoveryDurationMinutes);
    if (!Number.isFinite(rawRecoveryMins) || rawRecoveryMins < 1 || rawRecoveryMins > 1440) {
      errors.push(
        'Recovery offer duration must be between 1 minute and 1,440 minutes (24 hours).'
      );
    } else {
      recoveryDurationMinutes = Number(rawRecoveryMins.toFixed(2));
    }
  }

  const promotionStartAt =
    typeof input.promotionStartAt === 'string'
      ? input.promotionStartAt.trim().slice(0, 64)
      : '';
  const promotionEndAt =
    typeof input.promotionEndAt === 'string'
      ? input.promotionEndAt.trim().slice(0, 64)
      : '';

  if (promotionStartAt && Number.isNaN(Date.parse(promotionStartAt))) {
    errors.push('Promotion start date/time must be a valid date format.');
  }
  if (promotionEndAt && Number.isNaN(Date.parse(promotionEndAt))) {
    errors.push('Promotion end date/time must be a valid date format.');
  }
  if (
    promotionStartAt &&
    promotionEndAt &&
    !Number.isNaN(Date.parse(promotionStartAt)) &&
    !Number.isNaN(Date.parse(promotionEndAt)) &&
    Date.parse(promotionEndAt) <= Date.parse(promotionStartAt)
  ) {
    errors.push(
      'Promotion end date/time must be later than the promotion start date/time.'
    );
  }

  const rawCta =
    typeof input.ctaWording === 'string' ? input.ctaWording.trim() : '';
  const ctaWording =
    rawCta.length >= 3 && rawCta.length <= 120
      ? rawCta
      : DEFAULT_HERO_OFFER_CONFIG.ctaWording;

  const rawPhone =
    typeof input.whatsAppDestination === 'string'
      ? input.whatsAppDestination.replace(/[^0-9+]/g, '').slice(0, 20)
      : '';
  const resolvedPhone =
    rawPhone.replace(/[^0-9]/g, '').length >= 7
      ? rawPhone
      : WHATSAPP_CTA_CONFIG.cleanPhoneNumber;

  const rawTemplate =
    typeof input.whatsAppMessageTemplate === 'string'
      ? input.whatsAppMessageTemplate.trim()
      : '';
  const isLegacyDefaultTemplate =
    rawTemplate === LEGACY_WHATSAPP_MESSAGE_TEMPLATE;
  const whatsAppMessageTemplate =
    !isLegacyDefaultTemplate &&
    rawTemplate.length >= 10 &&
    rawTemplate.length <= 500
      ? rawTemplate
      : DEFAULT_HERO_OFFER_CONFIG.whatsAppMessageTemplate;

  const sanitized: HeroOfferConfig = {
    campaignEnabled,
    recoveryEnabled,
    introductoryPrice,
    referencePrice,
    referencePriceApproved,
    nextPrice,
    countdownEnabled,
    countdownDurationHours,
    initialDurationMinutes,
    recoveryDurationMinutes,
    genuineExpiryEnabled,
    expiryBehavior,
    promotionStartAt,
    promotionEndAt,
    ctaWording,
    whatsAppDestination: resolvedPhone,
    whatsAppMessageTemplate,
    updatedAt:
      typeof input.updatedAt === 'number' && Number.isFinite(input.updatedAt)
        ? input.updatedAt
        : Date.now(),
  };

  return {
    valid: errors.length === 0,
    errors,
    sanitized,
  };
}

/**
 * Checks whether the current timestamp is eligible according to the configured
 * promotion start rule.
 */
export function isPromotionStartEligible(
  config: HeroOfferConfig,
  nowMs: number
): boolean {
  if (!config.promotionStartAt) return true;
  const parsedStart = Date.parse(config.promotionStartAt);
  if (Number.isNaN(parsedStart)) return true;
  return nowMs >= parsedStart;
}

/**
 * Returns true ONLY if the business has an enabled campaign with a genuine
 * countdown deadline and a regular price strictly higher than the intro price.
 */
export function isGenuineCountdownConfigured(
  config: HeroOfferConfig,
  nowMs: number = Date.now()
): boolean {
  if (!config.campaignEnabled) {
    return false;
  }
  if (!isPromotionStartEligible(config, nowMs)) {
    return false;
  }
  return (
    config.countdownEnabled === true &&
    config.genuineExpiryEnabled === true &&
    config.expiryBehavior === 'switch-to-next-price' &&
    typeof config.nextPrice === 'number' &&
    Number.isFinite(config.nextPrice) &&
    config.nextPrice > config.introductoryPrice &&
    config.countdownDurationHours > 0
  );
}

/**
 * Resolves or initializes the visitor's first-visit countdown expiry timestamp.
 * Refreshing or reopening the page preserves the stored expiryTimestampMs and
 * NEVER restarts an ongoing or already-expired countdown.
 */
export function resolveVisitorCountdownExpiry(
  storedRawJson: string | null,
  nowMs: number,
  durationHours: number = 3,
  promotionEndAt?: string
): { state: PersistedCountdownState; shouldPersist: boolean } {
  const fixedEndMs =
    promotionEndAt && !Number.isNaN(Date.parse(promotionEndAt))
      ? Date.parse(promotionEndAt)
      : null;

  if (storedRawJson) {
    try {
      const parsed = JSON.parse(
        storedRawJson
      ) as Partial<PersistedCountdownState>;
      if (
        typeof parsed.expiryTimestampMs === 'number' &&
        Number.isFinite(parsed.expiryTimestampMs) &&
        parsed.expiryTimestampMs > 0 &&
        typeof parsed.firstVisitMs === 'number' &&
        Number.isFinite(parsed.firstVisitMs)
      ) {
        const effectiveExpiry =
          fixedEndMs !== null
            ? Math.min(parsed.expiryTimestampMs, fixedEndMs)
            : parsed.expiryTimestampMs;

        return {
          state: {
            firstVisitMs: parsed.firstVisitMs,
            expiryTimestampMs: effectiveExpiry,
            durationHours:
              typeof parsed.durationHours === 'number'
                ? parsed.durationHours
                : durationHours,
          },
          shouldPersist: false,
        };
      }
    } catch {
      // Fall through to initialize on corrupted storage
    }
  }

  const safeHours =
    Number.isFinite(durationHours) && durationHours > 0 ? durationHours : 3;
  const durationMs = Math.round(safeHours * 3600 * 1000);
  const candidateExpiry = nowMs + durationMs;
  const expiryTimestampMs =
    fixedEndMs !== null ? Math.min(candidateExpiry, fixedEndMs) : candidateExpiry;

  const state: PersistedCountdownState = {
    firstVisitMs: nowMs,
    expiryTimestampMs,
    durationHours: safeHours,
  };

  return {
    state,
    shouldPersist: true,
  };
}

/**
 * Formats remaining milliseconds into HH : MM : SS display values.
 */
export function formatCountdownHMS(remainingMs: number): CountdownDisplay {
  const clampedMs = Math.max(0, remainingMs);
  const totalSeconds = Math.floor(clampedMs / 1000);
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;

  const hours = String(hrs).padStart(2, '0');
  const minutes = String(mins).padStart(2, '0');
  const seconds = String(secs).padStart(2, '0');

  return {
    hours,
    minutes,
    seconds,
    formatted: `${hours} : ${minutes} : ${seconds}`,
    remainingMs: clampedMs,
    isExpired: totalSeconds === 0,
  };
}

/**
 * Injects the validated active price into CTA wording or WhatsApp message templates.
 */
export function injectValidatedPriceIntoText(
  template: string,
  formattedActivePrice: string,
  formattedIntroPrice: string
): string {
  if (template.includes('{PRICE}')) {
    return template.replace(/\{PRICE\}/g, formattedActivePrice);
  }
  if (
    formattedActivePrice !== formattedIntroPrice &&
    template.includes(formattedIntroPrice)
  ) {
    return template.replace(formattedIntroPrice, formattedActivePrice);
  }
  return template;
}

/**
 * Computes the complete, price-validated Hero & Pricing offer presentation
 * across all 6 lifecycle states:
 * NEW_VISITOR, INITIAL_OFFER_ACTIVE, INITIAL_OFFER_EXPIRED,
 * RECOVERY_OFFER_ACTIVE, RECOVERY_OFFER_EXPIRED, PURCHASED.
 */
export function resolveHeroOfferPresentation(
  config: HeroOfferConfig,
  nowMs: number,
  visitorExpiryTimestampMs: number | null,
  meta?: OfferLifecycleMeta
): HeroOfferPresentation {
  const introPrice =
    typeof meta?.snapshotIntroPrice === 'number' &&
    meta.snapshotIntroPrice >= 100
      ? meta.snapshotIntroPrice
      : config.introductoryPrice;

  const regularPriceCandidate =
    typeof meta?.snapshotRegularPrice === 'number' &&
    meta.snapshotRegularPrice > introPrice
      ? meta.snapshotRegularPrice
      : typeof config.nextPrice === 'number' &&
          Number.isFinite(config.nextPrice) &&
          config.nextPrice > introPrice
        ? config.nextPrice
        : config.referencePrice > introPrice
          ? config.referencePrice
          : introPrice;

  const recoveryMins =
    typeof meta?.recoveryDurationMinutes === 'number' &&
    meta.recoveryDurationMinutes > 0
      ? meta.recoveryDurationMinutes
      : config.recoveryDurationMinutes || 15;

  const fixedEndMs =
    config.promotionEndAt && !Number.isNaN(Date.parse(config.promotionEndAt))
      ? Date.parse(config.promotionEndAt)
      : null;

  const effectiveExpiryMs =
    visitorExpiryTimestampMs !== null && fixedEndMs !== null
      ? Math.min(visitorExpiryTimestampMs, fixedEndMs)
      : visitorExpiryTimestampMs ?? fixedEndMs;

  const rawExplicitState = meta?.state;
  const rawRecoveryUsed = Boolean(meta?.recoveryUsed);
  const purchased = Boolean(meta?.purchased || rawExplicitState === 'PURCHASED');

  // PERMANENT PRICE MODE (Dec 26, 2026): the introductory price never
  // expires. Every visitor, on every visit, always sees the introductory
  // price with the regular price shown as a struck-through comparison.
  // Stored visitor countdowns, past expiry states and recovery offers are
  // ignored, and the countdown block never renders.
  const permanentOfferActive = !purchased;
  const explicitState: OfferLifecycleState | undefined = permanentOfferActive
    ? 'INITIAL_OFFER_ACTIVE'
    : rawExplicitState;
  const recoveryUsed = permanentOfferActive ? false : rawRecoveryUsed;

  const genuineDeadlineActive =
    isGenuineCountdownConfigured(config, nowMs) ||
    explicitState === 'INITIAL_OFFER_ACTIVE' ||
    explicitState === 'INITIAL_OFFER_EXPIRED' ||
    explicitState === 'RECOVERY_OFFER_ACTIVE' ||
    explicitState === 'RECOVERY_OFFER_EXPIRED';

  const remainingMs =
    genuineDeadlineActive && effectiveExpiryMs !== null && !purchased
      ? Math.max(0, effectiveExpiryMs - nowMs)
      : 0;

  const countdown = formatCountdownHMS(remainingMs);
  const timeZeroReached =
    genuineDeadlineActive && effectiveExpiryMs !== null && countdown.isExpired;

  // A stored visitor countdown can never expire the permanent price.
  const effectiveTimeZeroReached = permanentOfferActive ? false : timeZeroReached;

  // Derive authoritative UI lifecycle state (strictly forward-only)
  let offerState: OfferLifecycleState;
  if (purchased) {
    offerState = 'PURCHASED';
  } else if (!config.campaignEnabled && !explicitState) {
    offerState = 'RECOVERY_OFFER_EXPIRED';
  } else if (explicitState === 'RECOVERY_OFFER_EXPIRED') {
    offerState = 'RECOVERY_OFFER_EXPIRED';
  } else if (explicitState === 'RECOVERY_OFFER_ACTIVE' || recoveryUsed) {
    offerState = effectiveTimeZeroReached
      ? 'RECOVERY_OFFER_EXPIRED'
      : 'RECOVERY_OFFER_ACTIVE';
  } else if (explicitState === 'INITIAL_OFFER_EXPIRED' || effectiveTimeZeroReached) {
    offerState = 'INITIAL_OFFER_EXPIRED';
  } else {
    offerState = 'INITIAL_OFFER_ACTIVE';
  }

  const isPurchased = offerState === 'PURCHASED';
  const isRecoveryActive = offerState === 'RECOVERY_OFFER_ACTIVE';
  const isInitialExpired = offerState === 'INITIAL_OFFER_EXPIRED';
  const isRecoveryExpired = offerState === 'RECOVERY_OFFER_EXPIRED';
  const isExpired = isInitialExpired || isRecoveryExpired;

  const activePrice = isPurchased
    ? typeof meta?.paidAmount === 'number' && meta.paidAmount > 0
      ? meta.paidAmount
      : introPrice
    : isExpired
      ? regularPriceCandidate
      : introPrice;

  const formattedActivePrice = formatNairaPrice(activePrice);
  const formattedIntroPrice = formatNairaPrice(introPrice);
  const formattedFuturePrice = formatNairaPrice(regularPriceCandidate);

  const showReferencePrice =
    !isExpired && !isPurchased && regularPriceCandidate > activePrice;

  const formattedReferencePrice = showReferencePrice
    ? formattedFuturePrice
    : null;

  const regularPriceLine = showReferencePrice
    ? `Regular price: ${formattedFuturePrice}`
    : null;

  const savingsAmount =
    !isExpired && !isPurchased && regularPriceCandidate > activePrice
      ? regularPriceCandidate - activePrice
      : 0;

  const formattedSavingsAmount =
    savingsAmount > 0 ? formatNairaPrice(savingsAmount) : null;

  let offerBadgeLabel = 'INTRODUCTORY ACCESS';
  let statusHeadline: string | null = null;
  let statusSubheadline: string | null = null;
  let countdownHeading = 'YOUR OFFER EXPIRES IN';
  let countdownExplanatoryCopy =
    'Your introductory access offer is available for a limited time. Secure your access before it expires.';
  let expiredStatusMessage = 'OOPS! YOUR TIME IS UP.';
  let ctaButtonText =
    config.ctaWording === 'GET ACCESS NOW →'
      ? 'GET ACCESS NOW'
      : injectValidatedPriceIntoText(
          config.ctaWording,
          formattedActivePrice,
          formattedIntroPrice
        );

  if (isRecoveryActive) {
    offerBadgeLabel = 'LAST-CHANCE OFFER';
    statusHeadline = 'YOUR LAST CHANCE IS HERE!';
    statusSubheadline = 'Your one-time introductory offer is active again.';
    countdownHeading = 'LAST-CHANCE OFFER';
    countdownExplanatoryCopy = `This is your final introductory-price opportunity. Once this timer expires, the regular price of ${formattedFuturePrice} applies.`;
    ctaButtonText = 'GET ACCESS NOW';
  } else if (isInitialExpired) {
    offerBadgeLabel = 'REGULAR MEMBERSHIP ACCESS';
    statusHeadline = 'Oops! Your introductory offer has expired.';
    statusSubheadline =
      'Your three-hour introductory access window has ended. The regular membership price now applies.';
    countdownHeading = 'OFFER EXPIRED';
    expiredStatusMessage = 'OOPS! YOUR TIME IS UP.';
    countdownExplanatoryCopy = `Your three-hour introductory access window has ended. The regular membership price of ${formattedActivePrice} now applies.`;
    ctaButtonText = 'GET ACCESS NOW';
  } else if (isRecoveryExpired) {
    offerBadgeLabel = 'REGULAR MEMBERSHIP ACCESS';
    statusHeadline = 'Your last-chance introductory offer has ended.';
    statusSubheadline = `You can still join Weekly AI Tools at the regular price of ${formattedFuturePrice}.`;
    countdownHeading = 'LAST-CHANCE OFFER ENDED';
    expiredStatusMessage = 'YOUR LAST CHANCE OFFER HAS ENDED.';
    countdownExplanatoryCopy = `Your last-chance introductory offer has ended. You can still join Weekly AI Tools at the regular price of ${formattedFuturePrice}.`;
    ctaButtonText = 'GET ACCESS NOW';
  } else if (isPurchased) {
    offerBadgeLabel = 'MEMBERSHIP CONFIRMED';
    statusHeadline = 'Your Weekly AI Tools access is confirmed.';
    statusSubheadline =
      meta?.paymentReference
        ? `Payment reference ${meta.paymentReference} verified.`
        : 'Your membership payment has been verified.';
    countdownHeading = 'ACCESS STATUS';
    expiredStatusMessage = 'MEMBERSHIP CONFIRMED';
    countdownExplanatoryCopy =
      'Your membership access is confirmed. Promotional countdowns are closed for this account.';
    ctaButtonText = 'OPEN WHATSAPP ACCESS SUPPORT';
  }

  const whatsAppMessage = injectValidatedPriceIntoText(
    config.whatsAppMessageTemplate,
    formattedActivePrice,
    formattedIntroPrice
  );

  const whatsAppUrl = buildWhatsAppEnquiryUrl(
    config.whatsAppDestination,
    whatsAppMessage
  );

  const canClaimRecovery =
    isInitialExpired && !recoveryUsed && !isPurchased && config.recoveryEnabled;

  return {
    offerState,
    offerBadgeLabel,
    statusHeadline,
    statusSubheadline,
    activePrice,
    formattedActivePrice,
    showReferencePrice,
    formattedReferencePrice,
    regularPriceLine,
    futurePrice: regularPriceCandidate,
    formattedFuturePrice,
    savingsAmount,
    formattedSavingsAmount,
    paymentTermsCopy: isPurchased ? 'Confirmed one-time access.' : 'One-time payment.',
    ctaButtonText,
    whatsAppUrl,
    showCountdown:
      isPurchased
        ? false
        : permanentOfferActive
          ? false
          : isGenuineCountdownConfigured(config, nowMs) ||
            isRecoveryActive ||
            isInitialExpired ||
            isRecoveryExpired,
    isExpired,
    isInitialExpired,
    isRecoveryActive,
    isRecoveryExpired,
    isPurchased,
    canClaimRecovery,
    recoveryDurationMinutes: recoveryMins,
    countdownHeading,
    countdownExplanatoryCopy,
    expiredStatusMessage,
    countdown,
  };
}
