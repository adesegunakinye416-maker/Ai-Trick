import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_HERO_OFFER_CONFIG,
  OFFER_POPUP_COPY,
  validateHeroOfferConfig,
  isGenuineCountdownConfigured,
  resolveVisitorCountdownExpiry,
  formatCountdownHMS,
  resolveHeroOfferPresentation,
} from './heroOffer';

test('Three-hour countdown starts on first visit and persists expiry across refreshes without restarting', () => {
  const firstVisitMs = 1_700_000_000_000;
  const firstResult = resolveVisitorCountdownExpiry(null, firstVisitMs, 3);

  assert.equal(firstResult.shouldPersist, true);
  assert.equal(firstResult.state.firstVisitMs, firstVisitMs);
  assert.equal(
    firstResult.state.expiryTimestampMs,
    firstVisitMs + 3 * 3600 * 1000
  );

  // Simulate page refresh 45 minutes later
  const serialized = JSON.stringify(firstResult.state);
  const refreshMs = firstVisitMs + 45 * 60 * 1000;
  const secondResult = resolveVisitorCountdownExpiry(serialized, refreshMs, 3);

  assert.equal(secondResult.shouldPersist, false);
  assert.equal(
    secondResult.state.expiryTimestampMs,
    firstResult.state.expiryTimestampMs
  );

  // Simulate reopening page 4 hours later (after expiry) — must NOT restart
  const afterExpiryMs = firstVisitMs + 4 * 3600 * 1000;
  const thirdResult = resolveVisitorCountdownExpiry(
    serialized,
    afterExpiryMs,
    3
  );
  assert.equal(thirdResult.shouldPersist, false);
  assert.equal(
    thirdResult.state.expiryTimestampMs,
    firstResult.state.expiryTimestampMs
  );
});

test('formatCountdownHMS formats 03:00:00 duration and stops at 00 : 00 : 00 when expired', () => {
  const threeHours = formatCountdownHMS(3 * 3600 * 1000);
  assert.equal(threeHours.formatted, '03 : 00 : 00');
  assert.equal(threeHours.isExpired, false);

  const midCountdown = formatCountdownHMS((2 * 3600 + 14 * 60 + 9) * 1000);
  assert.equal(midCountdown.formatted, '02 : 14 : 09');
  assert.equal(midCountdown.isExpired, false);

  const expired = formatCountdownHMS(-5000);
  assert.equal(expired.formatted, '00 : 00 : 00');
  assert.equal(expired.isExpired, true);
});

test('resolveHeroOfferPresentation implements exact copy across INITIAL_OFFER_ACTIVE, INITIAL_OFFER_EXPIRED, RECOVERY_OFFER_ACTIVE, RECOVERY_OFFER_EXPIRED, and PURCHASED', () => {
  const startMs = 1_700_000_000_000;
  const initialExpiryMs = startMs + 3 * 3600 * 1000;

  // 1. INITIAL_OFFER_ACTIVE
  const activeState = resolveHeroOfferPresentation(
    DEFAULT_HERO_OFFER_CONFIG,
    startMs + 3600 * 1000,
    initialExpiryMs,
    { state: 'INITIAL_OFFER_ACTIVE', recoveryUsed: false, purchased: false }
  );
  assert.equal(activeState.offerState, 'INITIAL_OFFER_ACTIVE');
  assert.equal(activeState.isExpired, false);
  assert.equal(activeState.offerBadgeLabel, 'INTRODUCTORY ACCESS');
  assert.equal(activeState.activePrice, 2000);
  assert.equal(activeState.formattedActivePrice, '₦2,000');
  assert.equal(activeState.showReferencePrice, true);
  assert.equal(activeState.regularPriceLine, 'Regular price: ₦10,000');
  assert.equal(activeState.countdownHeading, 'YOUR OFFER EXPIRES IN');
  assert.equal(
    activeState.countdownExplanatoryCopy,
    'Your introductory access offer is available for a limited time. Secure your access before it expires.'
  );
  assert.equal(activeState.ctaButtonText, 'GET ACCESS NOW');
  assert.equal(activeState.countdown.formatted, '02 : 00 : 00');
  assert.equal(
    activeState.whatsAppUrl,
    'https://wa.me/2348057025578?text=Hello%21%20I%27m%20interested%20in%20getting%20access%20to%20Weekly%20AI%20Tools%20at%20the%20introductory%20price%20of%20%E2%82%A62%2C000.%20Please%20send%20me%20the%20payment%20and%20access%20details.'
  );
  assert.ok(decodeURIComponent(activeState.whatsAppUrl).includes('₦2,000'));

  // 2. INITIAL_OFFER_EXPIRED
  const initialExpired = resolveHeroOfferPresentation(
    DEFAULT_HERO_OFFER_CONFIG,
    initialExpiryMs + 1000,
    initialExpiryMs,
    { state: 'INITIAL_OFFER_EXPIRED', recoveryUsed: false, purchased: false }
  );
  assert.equal(initialExpired.offerState, 'INITIAL_OFFER_EXPIRED');
  assert.equal(initialExpired.isExpired, true);
  assert.equal(initialExpired.isInitialExpired, true);
  assert.equal(initialExpired.canClaimRecovery, true);
  assert.equal(initialExpired.expiredStatusMessage, 'OOPS! YOUR TIME IS UP.');
  assert.equal(initialExpired.activePrice, 10000);
  assert.equal(initialExpired.formattedActivePrice, '₦10,000');
  assert.equal(initialExpired.ctaButtonText, 'GET ACCESS NOW');
  assert.ok(decodeURIComponent(initialExpired.whatsAppUrl).includes('₦10,000'));

  // 3. RECOVERY_OFFER_ACTIVE
  const recoveryExpiryMs = initialExpiryMs + 15 * 60 * 1000;
  const recoveryActive = resolveHeroOfferPresentation(
    DEFAULT_HERO_OFFER_CONFIG,
    initialExpiryMs + 60 * 1000,
    recoveryExpiryMs,
    { state: 'RECOVERY_OFFER_ACTIVE', recoveryUsed: true, purchased: false }
  );
  assert.equal(recoveryActive.offerState, 'RECOVERY_OFFER_ACTIVE');
  assert.equal(recoveryActive.isRecoveryActive, true);
  assert.equal(recoveryActive.isExpired, false);
  assert.equal(recoveryActive.offerBadgeLabel, 'LAST-CHANCE OFFER');
  assert.equal(recoveryActive.statusHeadline, 'YOUR LAST CHANCE IS HERE!');
  assert.equal(
    recoveryActive.statusSubheadline,
    'Your one-time introductory offer is active again.'
  );
  assert.equal(recoveryActive.activePrice, 2000);
  assert.equal(recoveryActive.formattedActivePrice, '₦2,000');
  assert.equal(recoveryActive.countdownHeading, 'LAST-CHANCE OFFER');
  assert.equal(recoveryActive.countdown.formatted, '00 : 14 : 00');
  assert.equal(recoveryActive.canClaimRecovery, false);
  assert.equal(recoveryActive.ctaButtonText, 'GET ACCESS NOW');

  // 4. RECOVERY_OFFER_EXPIRED
  const recoveryExpired = resolveHeroOfferPresentation(
    DEFAULT_HERO_OFFER_CONFIG,
    recoveryExpiryMs + 2000,
    recoveryExpiryMs,
    { state: 'RECOVERY_OFFER_EXPIRED', recoveryUsed: true, purchased: false }
  );
  assert.equal(recoveryExpired.offerState, 'RECOVERY_OFFER_EXPIRED');
  assert.equal(recoveryExpired.isRecoveryExpired, true);
  assert.equal(recoveryExpired.isExpired, true);
  assert.equal(recoveryExpired.canClaimRecovery, false);
  assert.equal(
    recoveryExpired.expiredStatusMessage,
    'YOUR LAST CHANCE OFFER HAS ENDED.'
  );
  assert.equal(recoveryExpired.activePrice, 10000);
  assert.equal(recoveryExpired.ctaButtonText, 'GET ACCESS NOW');
  assert.ok(decodeURIComponent(recoveryExpired.whatsAppUrl).includes('₦10,000'));
  assert.ok(!decodeURIComponent(recoveryExpired.whatsAppUrl).includes('₦2,000'));

  // 5. PURCHASED
  const purchasedState = resolveHeroOfferPresentation(
    DEFAULT_HERO_OFFER_CONFIG,
    recoveryExpiryMs + 5000,
    recoveryExpiryMs,
    {
      state: 'PURCHASED',
      recoveryUsed: true,
      purchased: true,
      paidAmount: 2000,
      paymentReference: 'PAY-12345',
    }
  );
  assert.equal(purchasedState.offerState, 'PURCHASED');
  assert.equal(purchasedState.isPurchased, true);
  assert.equal(purchasedState.showCountdown, false);
  assert.equal(purchasedState.canClaimRecovery, false);
  assert.equal(purchasedState.offerBadgeLabel, 'MEMBERSHIP CONFIRMED');
});

test('OFFER_POPUP_COPY matches required headings and contains zero emojis', () => {
  assert.equal(
    OFFER_POPUP_COPY.heading,
    'Oops! Your introductory offer has expired.'
  );
  assert.equal(OFFER_POPUP_COPY.recoveryHeading, 'But wait! You have one last chance.');
  assert.equal(OFFER_POPUP_COPY.primaryButton, 'CLAIM MY LAST CHANCE');
  const emojiRegex = /\p{Extended_Pictographic}/u;
  Object.values(OFFER_POPUP_COPY).forEach((text) => {
    assert.equal(emojiRegex.test(text), false);
  });
});

test('validateHeroOfferConfig handles minute durations, campaign toggles, and validation errors', () => {
  const validConfig = validateHeroOfferConfig({
    ...DEFAULT_HERO_OFFER_CONFIG,
    campaignEnabled: false,
    initialDurationMinutes: 90,
    recoveryDurationMinutes: 20,
    introductoryPrice: 2500,
    nextPrice: 12000,
    referencePrice: 12000,
  });
  assert.equal(validConfig.valid, true);
  assert.equal(validConfig.sanitized.campaignEnabled, false);
  assert.equal(validConfig.sanitized.initialDurationMinutes, 90);
  assert.equal(validConfig.sanitized.countdownDurationHours, 1.5);
  assert.equal(validConfig.sanitized.recoveryDurationMinutes, 20);
  assert.equal(isGenuineCountdownConfigured(validConfig.sanitized), false);

  const invalidResult = validateHeroOfferConfig({
    introductoryPrice: 2000,
    nextPrice: 1500,
    countdownEnabled: true,
    genuineExpiryEnabled: true,
    expiryBehavior: 'switch-to-next-price',
    initialDurationMinutes: 0,
    recoveryDurationMinutes: 0,
    promotionStartAt: '2026-12-12T10:00',
    promotionEndAt: '2026-12-11T10:00',
  });

  assert.equal(invalidResult.valid, false);
  assert.ok(invalidResult.errors.length >= 3);
});
