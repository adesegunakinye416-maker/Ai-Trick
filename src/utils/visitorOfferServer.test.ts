import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_HERO_OFFER_CONFIG, validateHeroOfferConfig } from './heroOffer';
import {
  type VisitorOfferPersistenceState,
  signVisitorOfferRecord,
  verifyVisitorOfferToken,
  parseCookieHeader,
  resolveOrCreateVisitorOffer,
  activateVisitorRecovery,
  evaluateCheckoutInitiation,
  confirmCheckoutPayment,
  verifyCheckoutReference,
  computeAdminOfferSummary,
  VISITOR_OFFER_COOKIE_NAME,
} from './visitorOfferServer';

const TEST_SECRET = 'unit-test-hmac-signing-secret-32bytes-min';

function createEmptyStore(): VisitorOfferPersistenceState {
  return {
    visitors: {},
    accountIndex: {},
    checkouts: {},
    purchasesByReference: {},
  };
}

test('HMAC signed visitor offer tokens verify cleanly and reject tampering', () => {
  const store = createEmptyStore();
  const startMs = 1_750_000_000_000;

  const { record, sessionView } = resolveOrCreateVisitorOffer({
    store,
    config: DEFAULT_HERO_OFFER_CONFIG,
    nowMs: startMs,
    secret: TEST_SECRET,
  });

  const verified = verifyVisitorOfferToken(sessionView.signedToken, TEST_SECRET);
  assert.ok(verified);
  assert.equal(verified.visitorId, record.visitorId);
  assert.equal(verified.offerStartedAtMs, startMs);
  assert.equal(verified.offerExpiresAtMs, startMs + 3 * 3600 * 1000);

  // Tamper with payload segment to extend expiration by 10 hours
  const [encodedPayload, sig] = sessionView.signedToken.split('.');
  const decoded = JSON.parse(
    Buffer.from(
      encodedPayload.replace(/-/g, '+').replace(/_/g, '/'),
      'base64'
    ).toString('utf8')
  );
  decoded.exp += 10 * 3600 * 1000;
  const tamperedPayload = Buffer.from(JSON.stringify(decoded), 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
  const tamperedToken = `${tamperedPayload}.${sig}`;

  assert.equal(verifyVisitorOfferToken(tamperedToken, TEST_SECRET), null);
  assert.equal(verifyVisitorOfferToken(sessionView.signedToken, 'wrong-secret'), null);
});

test('Visitor-specific 3-hour offer persists across refresh, return visits, and expiry without ever restarting', () => {
  const store = createEmptyStore();
  const visitorAStart = 1_750_000_000_000;

  const visit1 = resolveOrCreateVisitorOffer({
    store,
    config: DEFAULT_HERO_OFFER_CONFIG,
    nowMs: visitorAStart,
    secret: TEST_SECRET,
  });
  assert.equal(visit1.storeMutated, true);
  assert.equal(visit1.isNewVisitor, true);
  assert.equal(visit1.sessionView.state, 'INITIAL_OFFER_ACTIVE');
  assert.equal(visit1.sessionView.authorizedPrice, 2000);

  // Refresh 45 minutes later with HttpOnly cookie
  const visit2 = resolveOrCreateVisitorOffer({
    cookieToken: visit1.sessionView.signedToken,
    store,
    config: DEFAULT_HERO_OFFER_CONFIG,
    nowMs: visitorAStart + 45 * 60 * 1000,
    secret: TEST_SECRET,
  });
  assert.equal(visit2.isNewVisitor, false);
  assert.equal(visit2.sessionView.state, 'INITIAL_OFFER_ACTIVE');
  assert.equal(visit2.record.visitorId, visit1.record.visitorId);
  assert.equal(visit2.sessionView.remainingMs, (2 * 60 + 15) * 60 * 1000);

  // Separate Visitor B arrives 2 hours later and gets independent 3h window
  const visitorBStart = visitorAStart + 2 * 3600 * 1000;
  const visitorB = resolveOrCreateVisitorOffer({
    store,
    config: DEFAULT_HERO_OFFER_CONFIG,
    nowMs: visitorBStart,
    secret: TEST_SECRET,
  });
  assert.notEqual(visitorB.record.visitorId, visit1.record.visitorId);
  assert.equal(visitorB.sessionView.authorizedPrice, 2000);

  // Visitor A expires while Visitor B remains active
  const afterVisitorAExpiry = visitorAStart + 3 * 3600 * 1000 + 10_000;
  const visitAExpired = resolveOrCreateVisitorOffer({
    cookieToken: visit1.sessionView.signedToken,
    store,
    config: DEFAULT_HERO_OFFER_CONFIG,
    nowMs: afterVisitorAExpiry,
    secret: TEST_SECRET,
  });
  assert.equal(visitAExpired.sessionView.state, 'INITIAL_OFFER_EXPIRED');
  assert.equal(visitAExpired.sessionView.isExpired, true);
  assert.equal(visitAExpired.sessionView.authorizedPrice, 10000);
  assert.equal(visitAExpired.sessionView.canRecover, true);

  const visitBStillActive = resolveOrCreateVisitorOffer({
    cookieToken: visitorB.sessionView.signedToken,
    store,
    config: DEFAULT_HERO_OFFER_CONFIG,
    nowMs: afterVisitorAExpiry,
    secret: TEST_SECRET,
  });
  assert.equal(visitBStillActive.sessionView.state, 'INITIAL_OFFER_ACTIVE');
  assert.equal(visitBStillActive.sessionView.authorizedPrice, 2000);
});

test('Atomic recovery activation works strictly once, enforces 15-minute window, and prevents duplicate or backward state resets', () => {
  const store = createEmptyStore();
  const startMs = 1_750_000_000_000;

  const { record, sessionView } = resolveOrCreateVisitorOffer({
    store,
    config: DEFAULT_HERO_OFFER_CONFIG,
    nowMs: startMs,
    secret: TEST_SECRET,
  });

  // 1. Attempting recovery BEFORE initial expiry is rejected with 409
  const prematureRecovery = activateVisitorRecovery({
    record,
    store,
    config: DEFAULT_HERO_OFFER_CONFIG,
    nowMs: startMs + 60 * 60 * 1000,
    secret: TEST_SECRET,
  });
  assert.equal(prematureRecovery.activated, false);
  if (!prematureRecovery.activated) {
    assert.equal(prematureRecovery.statusCode, 409);
    assert.equal(prematureRecovery.code, 'INITIAL_OFFER_STILL_ACTIVE');
  }

  // 2. First recovery call AFTER 3-hour expiry succeeds and sets recoveryUsed = true immediately
  const recoveryStartMs = startMs + 3 * 3600 * 1000 + 5_000;
  const firstRecovery = activateVisitorRecovery({
    record,
    store,
    config: DEFAULT_HERO_OFFER_CONFIG,
    nowMs: recoveryStartMs,
    secret: TEST_SECRET,
  });
  assert.equal(firstRecovery.activated, true);
  assert.equal(firstRecovery.statusCode, 200);
  assert.equal(firstRecovery.offerSession.state, 'RECOVERY_OFFER_ACTIVE');
  assert.equal(firstRecovery.offerSession.recoveryUsed, true);
  assert.equal(firstRecovery.offerSession.authorizedPrice, 2000);
  assert.equal(firstRecovery.offerSession.remainingMs, 15 * 60 * 1000);

  // 3. Second / double-click / multi-tab recovery attempt is blocked cleanly with 409 RECOVERY_ALREADY_USED
  const secondRecovery = activateVisitorRecovery({
    record: firstRecovery.record,
    store,
    config: DEFAULT_HERO_OFFER_CONFIG,
    nowMs: recoveryStartMs + 2000,
    secret: TEST_SECRET,
  });
  assert.equal(secondRecovery.activated, false);
  if (!secondRecovery.activated) {
    assert.equal(secondRecovery.statusCode, 409);
    assert.equal(secondRecovery.code, 'RECOVERY_ALREADY_USED');
    assert.equal(secondRecovery.offerSession.recoveryExpiresAtMs, recoveryStartMs + 15 * 60 * 1000);
  }

  // 4. Reloading with old pre-recovery cookie STILL sees active recovery / recoveryUsed = true (no restart)
  const reloadWithOldToken = resolveOrCreateVisitorOffer({
    cookieToken: sessionView.signedToken,
    store,
    config: DEFAULT_HERO_OFFER_CONFIG,
    nowMs: recoveryStartMs + 5 * 60 * 1000,
    secret: TEST_SECRET,
  });
  assert.equal(reloadWithOldToken.sessionView.state, 'RECOVERY_OFFER_ACTIVE');
  assert.equal(reloadWithOldToken.sessionView.recoveryUsed, true);
  assert.equal(reloadWithOldToken.sessionView.remainingMs, 10 * 60 * 1000);

  // 5. After 15-minute recovery expires -> RECOVERY_OFFER_EXPIRED permanently at ₦10,000
  const afterRecoveryExpiryMs = recoveryStartMs + 15 * 60 * 1000 + 1000;
  const expiredRecoveryView = resolveOrCreateVisitorOffer({
    cookieToken: firstRecovery.offerSession.signedToken,
    store,
    config: DEFAULT_HERO_OFFER_CONFIG,
    nowMs: afterRecoveryExpiryMs,
    secret: TEST_SECRET,
  });
  assert.equal(expiredRecoveryView.sessionView.state, 'RECOVERY_OFFER_EXPIRED');
  assert.equal(expiredRecoveryView.sessionView.authorizedPrice, 10000);
  assert.equal(expiredRecoveryView.sessionView.canRecover, false);

  // 6. Attempting another recovery after recovery expires fails
  const thirdRecovery = activateVisitorRecovery({
    record: expiredRecoveryView.record,
    store,
    config: DEFAULT_HERO_OFFER_CONFIG,
    nowMs: afterRecoveryExpiryMs + 1000,
    secret: TEST_SECRET,
  });
  assert.equal(thirdRecovery.activated, false);
  if (!thirdRecovery.activated) {
    assert.equal(thirdRecovery.code, 'RECOVERY_ALREADY_USED');
  }
});

test('Authenticated accountId links offer record across browsers/devices and blocks repeat promo eligibility', () => {
  const store = createEmptyStore();
  const startMs = 1_750_000_000_000;

  // Device 1: authenticated user activates & expires recovery
  const device1 = resolveOrCreateVisitorOffer({
    accountId: 'user_uid_12345',
    store,
    config: DEFAULT_HERO_OFFER_CONFIG,
    nowMs: startMs,
    secret: TEST_SECRET,
  });
  const recovery1 = activateVisitorRecovery({
    record: device1.record,
    store,
    config: DEFAULT_HERO_OFFER_CONFIG,
    nowMs: startMs + 3 * 3600 * 1000 + 1000,
    secret: TEST_SECRET,
  });
  assert.equal(recovery1.activated, true);

  // Device 2 (fresh browser, NO cookies, SAME verified accountId)
  const device2 = resolveOrCreateVisitorOffer({
    accountId: 'user_uid_12345',
    store,
    config: DEFAULT_HERO_OFFER_CONFIG,
    nowMs: startMs + 4 * 3600 * 1000,
    secret: TEST_SECRET,
  });
  assert.equal(device2.record.visitorId, device1.record.visitorId);
  assert.equal(device2.sessionView.state, 'RECOVERY_OFFER_EXPIRED');
  assert.equal(device2.sessionView.authorizedPrice, 10000);
  assert.equal(device2.sessionView.canRecover, false);
});

test('Checkout price enforcement, short checkout lock, and idempotent payment confirmation transition to PURCHASED', () => {
  const store = createEmptyStore();
  const startMs = 1_750_000_000_000;

  const { record } = resolveOrCreateVisitorOffer({
    store,
    config: DEFAULT_HERO_OFFER_CONFIG,
    nowMs: startMs,
    secret: TEST_SECRET,
  });

  // 1. Active visitor initiating ₦2,000 checkout receives WAT-EA ref with price lock
  const activeCheckout = evaluateCheckoutInitiation({
    record,
    store,
    config: DEFAULT_HERO_OFFER_CONFIG,
    nowMs: startMs + 30 * 60 * 1000,
    secret: TEST_SECRET,
    requestedPrice: 2000,
    source: 'pricing-card',
  });
  assert.equal(activeCheckout.result.allowed, true);
  if (!activeCheckout.result.allowed) throw new Error('Expected active checkout allowed');
  assert.equal(activeCheckout.result.authorizedPrice, 2000);
  assert.ok(activeCheckout.result.checkoutRef.startsWith('WAT-EA-'));

  const verifiedRef = verifyCheckoutReference(
    store,
    activeCheckout.result.checkoutRef
  );
  assert.ok(verifiedRef);
  assert.equal(verifiedRef.lockedPrice, 2000);

  // 2. Tampered lower price rejected
  const tampered = evaluateCheckoutInitiation({
    record,
    store,
    config: DEFAULT_HERO_OFFER_CONFIG,
    nowMs: startMs + 31 * 60 * 1000,
    secret: TEST_SECRET,
    requestedPrice: 500,
    source: 'pricing-card',
  });
  assert.equal(tampered.result.allowed, false);

  // 3. Payment confirmation while inside checkout lock succeeds & marks PURCHASED
  const confirmed1 = confirmCheckoutPayment({
    store,
    config: DEFAULT_HERO_OFFER_CONFIG,
    checkoutRef: activeCheckout.result.checkoutRef,
    paymentReference: 'TXN-PAY-001',
    paidAmount: 2000,
    nowMs: startMs + 32 * 60 * 1000,
    secret: TEST_SECRET,
    verifiedBy: 'admin',
  });
  assert.equal(confirmed1.confirmed, true);
  if (confirmed1.confirmed) {
    assert.equal(confirmed1.idempotentReplay, false);
    assert.equal(confirmed1.offerSession.state, 'PURCHASED');
    assert.equal(confirmed1.offerSession.purchased, true);
  }

  // 4. Duplicate payment confirmation (idempotent replay) does NOT double grant or error
  const confirmedReplay = confirmCheckoutPayment({
    store,
    config: DEFAULT_HERO_OFFER_CONFIG,
    checkoutRef: activeCheckout.result.checkoutRef,
    paymentReference: 'TXN-PAY-001',
    paidAmount: 2000,
    nowMs: startMs + 33 * 60 * 1000,
    secret: TEST_SECRET,
    verifiedBy: 'admin',
  });
  assert.equal(confirmedReplay.confirmed, true);
  if (confirmedReplay.confirmed) {
    assert.equal(confirmedReplay.idempotentReplay, true);
    assert.equal(confirmedReplay.storeMutated, false);
  }

  // 5. Purchased visitor cannot activate recovery or initiate another promo checkout
  const postPurchaseCheckout = evaluateCheckoutInitiation({
    record: store.visitors[record.visitorId],
    store,
    config: DEFAULT_HERO_OFFER_CONFIG,
    nowMs: startMs + 4 * 3600 * 1000,
    secret: TEST_SECRET,
    requestedPrice: 2000,
    source: 'pricing-card',
  });
  assert.equal(postPurchaseCheckout.result.allowed, false);
  if (!postPurchaseCheckout.result.allowed) {
    assert.equal(postPurchaseCheckout.result.code, 'ALREADY_PURCHASED');
  }
});

test('Expired visitor cannot checkout at ₦2,000, expired price lock is rejected, and regular ₦10,000 checkout succeeds', () => {
  const store = createEmptyStore();
  const startMs = 1_750_000_000_000;

  const { record } = resolveOrCreateVisitorOffer({
    store,
    config: DEFAULT_HERO_OFFER_CONFIG,
    nowMs: startMs,
    secret: TEST_SECRET,
  });

  // Checkout initiated near end of 3h offer
  const nearExpiryCheckout = evaluateCheckoutInitiation({
    record,
    store,
    config: DEFAULT_HERO_OFFER_CONFIG,
    nowMs: startMs + 3 * 3600 * 1000 - 60_000,
    secret: TEST_SECRET,
    requestedPrice: 2000,
    source: 'hero',
  });
  assert.equal(nearExpiryCheckout.result.allowed, true);
  if (!nearExpiryCheckout.result.allowed) throw new Error('Expected allowed');

  // If paid AFTER both 15m lock AND 3h window expired, payment confirmation rejects underpaid ₦2,000
  const longAfterExpiryMs = startMs + 3 * 3600 * 1000 + 25 * 60 * 1000;
  const expiredConfirm = confirmCheckoutPayment({
    store,
    config: DEFAULT_HERO_OFFER_CONFIG,
    checkoutRef: nearExpiryCheckout.result.checkoutRef,
    paymentReference: 'TXN-LATE-001',
    paidAmount: 2000,
    nowMs: longAfterExpiryMs,
    secret: TEST_SECRET,
  });
  assert.equal(expiredConfirm.confirmed, false);
  if (!expiredConfirm.confirmed) {
    assert.equal(expiredConfirm.code, 'PRICE_LOCK_EXPIRED');
  }

  // Manipulated ₦2,000 initiation after expiry is blocked
  const blocked2k = evaluateCheckoutInitiation({
    record,
    store,
    config: DEFAULT_HERO_OFFER_CONFIG,
    nowMs: longAfterExpiryMs,
    secret: TEST_SECRET,
    requestedPrice: 2000,
    source: 'stale-tab',
  });
  assert.equal(blocked2k.result.allowed, false);

  // Regular ₦10,000 initiation succeeds
  const regular10k = evaluateCheckoutInitiation({
    record,
    store,
    config: DEFAULT_HERO_OFFER_CONFIG,
    nowMs: longAfterExpiryMs,
    secret: TEST_SECRET,
    requestedPrice: 10000,
    source: 'pricing-card',
  });
  assert.equal(regular10k.result.allowed, true);
  if (regular10k.result.allowed) {
    assert.equal(regular10k.result.authorizedPrice, 10000);
    assert.ok(regular10k.result.checkoutRef.startsWith('WAT-STD-'));
    const decodedMsg = decodeURIComponent(regular10k.result.whatsAppUrl);
    assert.ok(decodedMsg.includes('₦10,000'));
    assert.ok(!decodedMsg.includes('₦2,000'));
  }
});

test('Admin config edits only apply to future visitors without altering existing locked visitor records', () => {
  const store = createEmptyStore();
  const t0 = 1_750_000_000_000;

  // Visitor 1 arrives under initial defaults (₦2,000 intro, ₦10,000 regular, 180m)
  const v1 = resolveOrCreateVisitorOffer({
    store,
    config: DEFAULT_HERO_OFFER_CONFIG,
    nowMs: t0,
    secret: TEST_SECRET,
  });

  // Admin changes campaign settings to ₦3,500 intro, ₦15,000 regular, 60m initial
  const updatedConfig = validateHeroOfferConfig({
    ...DEFAULT_HERO_OFFER_CONFIG,
    introductoryPrice: 3500,
    nextPrice: 15000,
    referencePrice: 15000,
    initialDurationMinutes: 60,
    recoveryDurationMinutes: 10,
  }).sanitized;

  // Visitor 1 refreshes -> keeps original locked ₦2,000 / ₦10,000 / 180m snapshot!
  const v1Reload = resolveOrCreateVisitorOffer({
    cookieToken: v1.sessionView.signedToken,
    store,
    config: updatedConfig,
    nowMs: t0 + 10 * 60 * 1000,
    secret: TEST_SECRET,
  });
  assert.equal(v1Reload.sessionView.introductoryPrice, 2000);
  assert.equal(v1Reload.sessionView.standardPrice, 10000);
  assert.equal(v1Reload.sessionView.initialDurationMinutes, 180);

  // New Visitor 2 arrives -> receives new ₦3,500 / ₦15,000 / 60m config!
  const v2 = resolveOrCreateVisitorOffer({
    store,
    config: updatedConfig,
    nowMs: t0 + 15 * 60 * 1000,
    secret: TEST_SECRET,
  });
  assert.equal(v2.sessionView.introductoryPrice, 3500);
  assert.equal(v2.sessionView.standardPrice, 15000);
  assert.equal(v2.sessionView.initialDurationMinutes, 60);

  // Admin analytics accurately summarizes funnel counts
  const summary = computeAdminOfferSummary(store, updatedConfig, t0 + 20 * 60 * 1000);
  assert.equal(summary.metrics.totalVisitors, 2);
  assert.equal(summary.metrics.activeInitialCount, 2);
});

test('parseCookieHeader extracts encoded visitor offer session cookie accurately', () => {
  const signed = signVisitorOfferRecord(
    {
      visitorId: 'vis_0123456789abcdef',
      offerCode: 'WAT-ABC123',
      state: 'INITIAL_OFFER_ACTIVE',
      offerStartedAtMs: 1_750_000_000_000,
      offerExpiresAtMs: 1_750_010_800_000,
      durationHours: 3,
      initialDurationMinutes: 180,
      recoveryDurationMinutes: 15,
      introPrice: 2000,
      regularPrice: 10000,
      campaignEnabledSnapshot: true,
      recoveryEnabledSnapshot: true,
      recoveryUsed: false,
      recoveryStartedAtMs: null,
      recoveryExpiresAtMs: null,
      purchased: false,
      purchasedAtMs: null,
      paymentReference: null,
      paidAmount: null,
      createdAtMs: 1_750_000_000_000,
      updatedAtMs: 1_750_000_000_000,
    },
    TEST_SECRET
  );
  const parsed = parseCookieHeader(
    `theme=dark; ${VISITOR_OFFER_COOKIE_NAME}=${encodeURIComponent(signed)}; other=1`
  );
  assert.equal(parsed[VISITOR_OFFER_COOKIE_NAME], signed);
});
