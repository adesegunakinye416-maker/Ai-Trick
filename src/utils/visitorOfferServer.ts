import crypto from 'node:crypto';
import {
  type HeroOfferConfig,
  type OfferLifecycleState,
  isGenuineCountdownConfigured,
  injectValidatedPriceIntoText,
} from './heroOffer.ts';
import {
  formatNairaPrice,
  buildWhatsAppEnquiryUrl,
} from '../data/landingContent.ts';

export const VISITOR_OFFER_COOKIE_NAME = 'wat_offer_session';
export const VISITOR_OFFER_TOKEN_HEADER = 'x-offer-token';
export const CHECKOUT_PRICE_LOCK_MS = 15 * 60 * 1000; // 15-minute checkout price lock after valid initiation

export type VisitorOfferStatus =
  | 'early_access_active'
  | 'early_access_expired'
  | 'recovery_active'
  | 'recovery_expired'
  | 'purchased'
  | 'standard_only';

export interface VisitorOfferRecord {
  visitorId: string;
  accountId?: string | null;
  offerCode: string;
  state: OfferLifecycleState;
  offerStartedAtMs: number;
  offerExpiresAtMs: number;
  durationHours: number;
  initialDurationMinutes: number;
  recoveryDurationMinutes: number;
  introPrice: number;
  regularPrice: number;
  campaignEnabledSnapshot: boolean;
  recoveryEnabledSnapshot: boolean;
  recoveryUsed: boolean;
  recoveryStartedAtMs: number | null;
  recoveryExpiresAtMs: number | null;
  purchased: boolean;
  purchasedAtMs: number | null;
  paymentReference: string | null;
  paidAmount: number | null;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface SignedOfferTokenPayload {
  v: 1 | 2;
  vid: string;
  code: string;
  start: number;
  exp: number;
  dur: number;
  rUsed?: boolean;
  rStart?: number | null;
  rExp?: number | null;
  purch?: boolean;
  acc?: string | null;
}

export interface VisitorOfferSessionView {
  visitorId: string;
  accountId: string | null;
  offerCode: string;
  state: OfferLifecycleState;
  isNewVisitor: boolean;
  offerStartedAtMs: number;
  offerExpiresAtMs: number;
  effectiveExpiresAtMs: number;
  activeDeadlineMs: number;
  serverNowMs: number;
  remainingMs: number;
  durationHours: number;
  initialDurationMinutes: number;
  recoveryDurationMinutes: number;
  recoveryUsed: boolean;
  recoveryStartedAtMs: number | null;
  recoveryExpiresAtMs: number | null;
  canRecover: boolean;
  purchased: boolean;
  purchasedAtMs: number | null;
  paymentReference: string | null;
  paidAmount: number | null;
  isExpired: boolean;
  offerStatus: VisitorOfferStatus;
  authorizedPrice: number;
  formattedAuthorizedPrice: string;
  introductoryPrice: number;
  standardPrice: number;
  signedToken: string;
}

export interface CheckoutIntentRecord {
  checkoutRef: string;
  visitorId: string;
  accountId?: string | null;
  offerCode: string;
  authorizedPrice: number;
  lockedPrice: number;
  lockExpiresAtMs: number;
  formattedAuthorizedPrice: string;
  offerStatus: VisitorOfferStatus;
  offerState: OfferLifecycleState;
  offerStartedAtMs: number;
  offerExpiresAtMs: number;
  status: 'pending' | 'paid' | 'expired';
  paymentReference?: string;
  paidAmount?: number;
  paidAtMs?: number;
  createdAtMs: number;
  source: string;
}

export interface PurchaseConfirmationRecord {
  paymentReference: string;
  checkoutRef: string;
  visitorId: string;
  accountId: string | null;
  paidAmount: number;
  confirmedAtMs: number;
  verifiedBy: string;
}

export interface VisitorOfferPersistenceState {
  visitors: Record<string, VisitorOfferRecord>;
  accountIndex?: Record<string, string>;
  checkouts: Record<string, CheckoutIntentRecord>;
  purchasesByReference?: Record<string, PurchaseConfirmationRecord>;
}

export interface CheckoutInitiationSuccess {
  allowed: true;
  statusCode: 200;
  authorizedPrice: number;
  formattedAuthorizedPrice: string;
  offerStatus: VisitorOfferStatus;
  offerState: OfferLifecycleState;
  checkoutRef: string;
  lockExpiresAtMs: number;
  whatsAppUrl: string;
  whatsAppMessage: string;
  offerSession: VisitorOfferSessionView;
  intent: CheckoutIntentRecord;
}

export interface CheckoutInitiationRejected {
  allowed: false;
  statusCode: 409;
  code:
    | 'EARLY_ACCESS_EXPIRED'
    | 'RECOVERY_EXPIRED'
    | 'PRICE_MISMATCH'
    | 'ALREADY_PURCHASED';
  error: string;
  requestedPrice: number;
  authorizedPrice: number;
  formattedAuthorizedPrice: string;
  offerStatus: VisitorOfferStatus;
  offerState: OfferLifecycleState;
  offerSession: VisitorOfferSessionView;
}

export type CheckoutInitiationResult =
  | CheckoutInitiationSuccess
  | CheckoutInitiationRejected;

export type RecoveryActivationResult =
  | {
      activated: true;
      statusCode: 200;
      record: VisitorOfferRecord;
      offerSession: VisitorOfferSessionView;
      storeMutated: boolean;
    }
  | {
      activated: false;
      statusCode: 409;
      code:
        | 'RECOVERY_ALREADY_USED'
        | 'INITIAL_OFFER_STILL_ACTIVE'
        | 'ALREADY_PURCHASED'
        | 'RECOVERY_UNAVAILABLE';
      error: string;
      record: VisitorOfferRecord;
      offerSession: VisitorOfferSessionView;
      storeMutated: boolean;
    };

export type PaymentConfirmationResult =
  | {
      confirmed: true;
      idempotentReplay: boolean;
      statusCode: 200;
      purchase: PurchaseConfirmationRecord;
      offerSession: VisitorOfferSessionView;
      storeMutated: boolean;
    }
  | {
      confirmed: false;
      statusCode: 400 | 404 | 409;
      code:
        | 'CHECKOUT_NOT_FOUND'
        | 'PRICE_LOCK_EXPIRED'
        | 'UNDERPAID_AMOUNT'
        | 'INVALID_INPUT';
      error: string;
    };

export interface AdminOfferSummaryResponse {
  metrics: {
    totalVisitors: number;
    activeInitialCount: number;
    expiredInitialCount: number;
    activeRecoveryCount: number;
    expiredRecoveryCount: number;
    purchasedCount: number;
    recoveryActivatedCount: number;
    overallConversionRate: number;
    recoveryConversionRate: number;
  };
  recentVisitors: Array<{
    visitorId: string;
    accountId: string | null;
    offerCode: string;
    state: OfferLifecycleState;
    introPrice: number;
    regularPrice: number;
    offerStartedAtMs: number;
    offerExpiresAtMs: number;
    recoveryUsed: boolean;
    recoveryExpiresAtMs: number | null;
    purchased: boolean;
    paidAmount: number | null;
    paymentReference: string | null;
    updatedAtMs: number;
  }>;
  recentCheckouts: Array<{
    checkoutRef: string;
    visitorId: string;
    authorizedPrice: number;
    formattedAuthorizedPrice: string;
    offerState: OfferLifecycleState;
    status: 'pending' | 'paid' | 'expired';
    lockExpiresAtMs: number;
    createdAtMs: number;
    source: string;
    paymentReference?: string;
    paidAmount?: number;
    paidAtMs?: number;
  }>;
}

function base64UrlEncode(input: string): string {
  return Buffer.from(input, 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function base64UrlDecode(input: string): string {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  return Buffer.from(normalized + '='.repeat(padLen), 'base64').toString('utf8');
}

function signSegment(encodedPayload: string, secret: string): string {
  return crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function ensureStoreMaps(store: VisitorOfferPersistenceState): void {
  if (!store.visitors) store.visitors = {};
  if (!store.checkouts) store.checkouts = {};
  if (!store.accountIndex) store.accountIndex = {};
  if (!store.purchasesByReference) store.purchasesByReference = {};
}

function resolveStandardPrice(config: HeroOfferConfig): number {
  if (
    typeof config.nextPrice === 'number' &&
    Number.isFinite(config.nextPrice) &&
    config.nextPrice > config.introductoryPrice
  ) {
    return config.nextPrice;
  }
  if (
    config.referencePriceApproved &&
    Number.isFinite(config.referencePrice) &&
    config.referencePrice > config.introductoryPrice
  ) {
    return config.referencePrice;
  }
  return config.introductoryPrice;
}

/**
 * Normalizes a legacy v1 or current v2 visitor record and strictly advances state forward.
 */
function hydrateRecordDefaults(
  raw: Partial<VisitorOfferRecord>,
  config: HeroOfferConfig
): VisitorOfferRecord {
  const introPrice =
    typeof raw.introPrice === 'number' && Number.isFinite(raw.introPrice)
      ? raw.introPrice
      : config.introductoryPrice;
  const fallbackRegular = resolveStandardPrice(config);
  const regularPrice =
    typeof raw.regularPrice === 'number' &&
    Number.isFinite(raw.regularPrice) &&
    raw.regularPrice >= introPrice
      ? raw.regularPrice
      : fallbackRegular;

  const durationHours =
    typeof raw.durationHours === 'number' &&
    Number.isFinite(raw.durationHours) &&
    raw.durationHours > 0
      ? raw.durationHours
      : config.countdownDurationHours || 3;

  const initialDurationMinutes =
    typeof raw.initialDurationMinutes === 'number' &&
    Number.isFinite(raw.initialDurationMinutes) &&
    raw.initialDurationMinutes > 0
      ? raw.initialDurationMinutes
      : Math.round(durationHours * 60);

  const recoveryDurationMinutes =
    typeof raw.recoveryDurationMinutes === 'number' &&
    Number.isFinite(raw.recoveryDurationMinutes) &&
    raw.recoveryDurationMinutes > 0
      ? raw.recoveryDurationMinutes
      : config.recoveryDurationMinutes || 15;

  const offerStartedAtMs =
    typeof raw.offerStartedAtMs === 'number' ? raw.offerStartedAtMs : Date.now();
  const offerExpiresAtMs =
    typeof raw.offerExpiresAtMs === 'number'
      ? raw.offerExpiresAtMs
      : offerStartedAtMs + Math.round(initialDurationMinutes * 60_000);

  return {
    visitorId: String(raw.visitorId || generateVisitorId()),
    accountId: raw.accountId || null,
    offerCode: String(raw.offerCode || generateOfferCode('WAT')),
    state: raw.state || 'INITIAL_OFFER_ACTIVE',
    offerStartedAtMs,
    offerExpiresAtMs,
    durationHours,
    initialDurationMinutes,
    recoveryDurationMinutes,
    introPrice,
    regularPrice,
    campaignEnabledSnapshot:
      typeof raw.campaignEnabledSnapshot === 'boolean'
        ? raw.campaignEnabledSnapshot
        : config.campaignEnabled,
    recoveryEnabledSnapshot:
      typeof raw.recoveryEnabledSnapshot === 'boolean'
        ? raw.recoveryEnabledSnapshot
        : config.recoveryEnabled,
    recoveryUsed: Boolean(raw.recoveryUsed),
    recoveryStartedAtMs:
      typeof raw.recoveryStartedAtMs === 'number'
        ? raw.recoveryStartedAtMs
        : null,
    recoveryExpiresAtMs:
      typeof raw.recoveryExpiresAtMs === 'number'
        ? raw.recoveryExpiresAtMs
        : null,
    purchased: Boolean(raw.purchased),
    purchasedAtMs:
      typeof raw.purchasedAtMs === 'number' ? raw.purchasedAtMs : null,
    paymentReference:
      typeof raw.paymentReference === 'string' ? raw.paymentReference : null,
    paidAmount: typeof raw.paidAmount === 'number' ? raw.paidAmount : null,
    createdAtMs:
      typeof raw.createdAtMs === 'number' ? raw.createdAtMs : offerStartedAtMs,
    updatedAtMs:
      typeof raw.updatedAtMs === 'number' ? raw.updatedAtMs : offerStartedAtMs,
  };
}

/**
 * Resolves the authoritative forward-only offer state for a record at `nowMs`.
 * Prevents ever moving backwards into an earlier promotional window.
 */
export function computeForwardOfferState(
  record: VisitorOfferRecord,
  config: HeroOfferConfig,
  nowMs: number
): {
  state: OfferLifecycleState;
  effectiveInitialExpiresAtMs: number;
  effectiveRecoveryExpiresAtMs: number | null;
  activeDeadlineMs: number;
} {
  const fixedEndMs =
    config.promotionEndAt && !Number.isNaN(Date.parse(config.promotionEndAt))
      ? Date.parse(config.promotionEndAt)
      : null;

  const effectiveInitialExpiresAtMs =
    fixedEndMs !== null
      ? Math.min(record.offerExpiresAtMs, fixedEndMs)
      : record.offerExpiresAtMs;

  const effectiveRecoveryExpiresAtMs =
    record.recoveryExpiresAtMs !== null
      ? fixedEndMs !== null
        ? Math.min(record.recoveryExpiresAtMs, fixedEndMs)
        : record.recoveryExpiresAtMs
      : null;

  if (record.purchased || record.state === 'PURCHASED') {
    return {
      state: 'PURCHASED',
      effectiveInitialExpiresAtMs,
      effectiveRecoveryExpiresAtMs,
      activeDeadlineMs: effectiveRecoveryExpiresAtMs ?? effectiveInitialExpiresAtMs,
    };
  }

  if (!record.campaignEnabledSnapshot || record.state === 'RECOVERY_OFFER_EXPIRED') {
    return {
      state: 'RECOVERY_OFFER_EXPIRED',
      effectiveInitialExpiresAtMs,
      effectiveRecoveryExpiresAtMs,
      activeDeadlineMs: effectiveRecoveryExpiresAtMs ?? effectiveInitialExpiresAtMs,
    };
  }

  if (record.recoveryUsed || record.state === 'RECOVERY_OFFER_ACTIVE') {
    if (
      effectiveRecoveryExpiresAtMs !== null &&
      nowMs < effectiveRecoveryExpiresAtMs
    ) {
      return {
        state: 'RECOVERY_OFFER_ACTIVE',
        effectiveInitialExpiresAtMs,
        effectiveRecoveryExpiresAtMs,
        activeDeadlineMs: effectiveRecoveryExpiresAtMs,
      };
    }
    return {
      state: 'RECOVERY_OFFER_EXPIRED',
      effectiveInitialExpiresAtMs,
      effectiveRecoveryExpiresAtMs,
      activeDeadlineMs: effectiveRecoveryExpiresAtMs ?? effectiveInitialExpiresAtMs,
    };
  }

  if (
    record.state === 'INITIAL_OFFER_EXPIRED' ||
    nowMs >= effectiveInitialExpiresAtMs
  ) {
    return {
      state: 'INITIAL_OFFER_EXPIRED',
      effectiveInitialExpiresAtMs,
      effectiveRecoveryExpiresAtMs,
      activeDeadlineMs: effectiveInitialExpiresAtMs,
    };
  }

  return {
    state: 'INITIAL_OFFER_ACTIVE',
    effectiveInitialExpiresAtMs,
    effectiveRecoveryExpiresAtMs,
    activeDeadlineMs: effectiveInitialExpiresAtMs,
  };
}

/**
 * Generates a short human-readable code (no ambiguous O/0/I/1 characters)
 * for WhatsApp payment confirmation lookup.
 */
export function generateOfferCode(prefix: string = 'WAT'): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(6);
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `${prefix}-${suffix}`;
}

export function generateVisitorId(): string {
  return `vis_${crypto.randomBytes(16).toString('hex')}`;
}

export function signVisitorOfferRecord(
  record: VisitorOfferRecord,
  secret: string
): string {
  const payload: SignedOfferTokenPayload = {
    v: 2,
    vid: record.visitorId,
    code: record.offerCode,
    start: record.offerStartedAtMs,
    exp: record.offerExpiresAtMs,
    dur: record.durationHours,
    rUsed: record.recoveryUsed,
    rStart: record.recoveryStartedAtMs,
    rExp: record.recoveryExpiresAtMs,
    purch: record.purchased,
    acc: record.accountId || null,
  };
  const encoded = base64UrlEncode(JSON.stringify(payload));
  const signature = signSegment(encoded, secret);
  return `${encoded}.${signature}`;
}

export function verifyVisitorOfferToken(
  token: string | null | undefined,
  secret: string
): VisitorOfferRecord | null {
  if (!token || typeof token !== 'string') return null;
  const trimmed = token.trim();
  const dotIdx = trimmed.indexOf('.');
  if (dotIdx <= 0 || dotIdx === trimmed.length - 1) return null;

  const encoded = trimmed.slice(0, dotIdx);
  const providedSig = trimmed.slice(dotIdx + 1);
  if (!encoded || !providedSig || providedSig.length > 128) return null;

  const expectedSig = signSegment(encoded, secret);
  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      base64UrlDecode(encoded)
    ) as Partial<SignedOfferTokenPayload>;
    if (
      (parsed.v !== 1 && parsed.v !== 2) ||
      typeof parsed.vid !== 'string' ||
      !/^[a-zA-Z0-9_\-]{8,96}$/.test(parsed.vid) ||
      typeof parsed.code !== 'string' ||
      !/^[A-Z0-9\-]{5,24}$/.test(parsed.code) ||
      typeof parsed.start !== 'number' ||
      !Number.isFinite(parsed.start) ||
      parsed.start <= 0 ||
      typeof parsed.exp !== 'number' ||
      !Number.isFinite(parsed.exp) ||
      parsed.exp <= 0 ||
      typeof parsed.dur !== 'number' ||
      !Number.isFinite(parsed.dur) ||
      parsed.dur <= 0
    ) {
      return null;
    }

    const recoveryUsed = Boolean(parsed.rUsed);
    const purchased = Boolean(parsed.purch);

    return {
      visitorId: parsed.vid,
      accountId: typeof parsed.acc === 'string' ? parsed.acc : null,
      offerCode: parsed.code,
      state: purchased
        ? 'PURCHASED'
        : recoveryUsed
          ? 'RECOVERY_OFFER_ACTIVE'
          : 'INITIAL_OFFER_ACTIVE',
      offerStartedAtMs: Math.round(parsed.start),
      offerExpiresAtMs: Math.round(parsed.exp),
      durationHours: parsed.dur,
      initialDurationMinutes: Math.round(parsed.dur * 60),
      recoveryDurationMinutes: 15,
      introPrice: 2000,
      regularPrice: 10000,
      campaignEnabledSnapshot: true,
      recoveryEnabledSnapshot: true,
      recoveryUsed,
      recoveryStartedAtMs:
        typeof parsed.rStart === 'number' && Number.isFinite(parsed.rStart)
          ? Math.round(parsed.rStart)
          : null,
      recoveryExpiresAtMs:
        typeof parsed.rExp === 'number' && Number.isFinite(parsed.rExp)
          ? Math.round(parsed.rExp)
          : null,
      purchased,
      purchasedAtMs: null,
      paymentReference: null,
      paidAmount: null,
      createdAtMs: Math.round(parsed.start),
      updatedAtMs: Math.round(parsed.start),
    };
  } catch {
    return null;
  }
}

export function parseCookieHeader(
  cookieHeader: string | undefined
): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return cookies;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const rawVal = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(rawVal);
    } catch {
      cookies[key] = rawVal;
    }
  }
  return cookies;
}

/**
 * Merges multiple candidate records cleanly in forward-only order so neither
 * cookie replay nor cross-tab/cross-device auth can reset expiry or recoveryUsed.
 */
function pickMostRestrictiveRecord(
  candidates: VisitorOfferRecord[]
): VisitorOfferRecord {
  const sorted = [...candidates].sort((a, b) => {
    if (a.purchased !== b.purchased) return a.purchased ? -1 : 1;
    if (a.recoveryUsed !== b.recoveryUsed) return a.recoveryUsed ? -1 : 1;
    if (a.offerExpiresAtMs !== b.offerExpiresAtMs) {
      return a.offerExpiresAtMs - b.offerExpiresAtMs;
    }
    return a.offerStartedAtMs - b.offerStartedAtMs;
  });

  const base = sorted[0];
  const anyPurchased = candidates.find((c) => c.purchased);
  const anyRecovered = candidates.find((c) => c.recoveryUsed);
  const linkedAccount = candidates.find((c) => c.accountId)?.accountId || null;

  return {
    ...base,
    accountId: base.accountId || linkedAccount,
    recoveryUsed: base.recoveryUsed || Boolean(anyRecovered),
    recoveryStartedAtMs:
      base.recoveryStartedAtMs ?? anyRecovered?.recoveryStartedAtMs ?? null,
    recoveryExpiresAtMs:
      base.recoveryExpiresAtMs ?? anyRecovered?.recoveryExpiresAtMs ?? null,
    purchased: base.purchased || Boolean(anyPurchased),
    purchasedAtMs: base.purchasedAtMs ?? anyPurchased?.purchasedAtMs ?? null,
    paymentReference:
      base.paymentReference ?? anyPurchased?.paymentReference ?? null,
    paidAmount: base.paidAmount ?? anyPurchased?.paidAmount ?? null,
  };
}

/**
 * Resolves or initializes a visitor's persistent 3-hour offer window.
 * Admin config updates only apply to NEW future visitors — existing visitors retain
 * their snapshotted offer terms and cannot bypass expiration or recovery locks.
 */
export function resolveOrCreateVisitorOffer(params: {
  cookieToken?: string | null;
  headerToken?: string | null;
  accountId?: string | null;
  store: VisitorOfferPersistenceState;
  config: HeroOfferConfig;
  nowMs: number;
  secret: string;
}): {
  record: VisitorOfferRecord;
  sessionView: VisitorOfferSessionView;
  storeMutated: boolean;
  isNewVisitor: boolean;
} {
  const {
    cookieToken,
    headerToken,
    accountId,
    store,
    config,
    nowMs,
    secret,
  } = params;

  ensureStoreMaps(store);

  const cleanAccountId =
    typeof accountId === 'string' && accountId.trim().length > 0
      ? accountId.trim().slice(0, 128)
      : null;

  const fromCookie = verifyVisitorOfferToken(cookieToken, secret);
  const fromHeader = verifyVisitorOfferToken(headerToken, secret);

  const candidates: VisitorOfferRecord[] = [];
  if (fromCookie) {
    const storedByCookie = store.visitors[fromCookie.visitorId];
    candidates.push(
      storedByCookie
        ? hydrateRecordDefaults(storedByCookie, config)
        : hydrateRecordDefaults(fromCookie, config)
    );
  }
  if (fromHeader) {
    const storedByHeader = store.visitors[fromHeader.visitorId];
    candidates.push(
      storedByHeader
        ? hydrateRecordDefaults(storedByHeader, config)
        : hydrateRecordDefaults(fromHeader, config)
    );
  }
  if (cleanAccountId) {
    const mappedVisitorId = store.accountIndex?.[cleanAccountId];
    if (mappedVisitorId && store.visitors[mappedVisitorId]) {
      candidates.push(
        hydrateRecordDefaults(store.visitors[mappedVisitorId], config)
      );
    }
  }

  let record: VisitorOfferRecord;
  let storeMutated = false;
  let isNewVisitor = false;

  if (candidates.length > 0) {
    record = pickMostRestrictiveRecord(candidates);

    if (cleanAccountId && !record.accountId) {
      record.accountId = cleanAccountId;
      storeMutated = true;
    }

    const forward = computeForwardOfferState(record, config, nowMs);
    if (record.state !== forward.state) {
      record.state = forward.state;
      record.updatedAtMs = nowMs;
      storeMutated = true;
    }

    if (!store.visitors[record.visitorId] || storeMutated) {
      store.visitors[record.visitorId] = record;
      storeMutated = true;
    }

    if (cleanAccountId && store.accountIndex![cleanAccountId] !== record.visitorId) {
      store.accountIndex![cleanAccountId] = record.visitorId;
      storeMutated = true;
    }
  } else {
    isNewVisitor = true;
    const initialDurationMinutes =
      Number.isFinite(config.initialDurationMinutes) &&
      config.initialDurationMinutes > 0
        ? config.initialDurationMinutes
        : Number.isFinite(config.countdownDurationHours) &&
            config.countdownDurationHours > 0
          ? Math.round(config.countdownDurationHours * 60)
          : 180;

    const recoveryDurationMinutes =
      Number.isFinite(config.recoveryDurationMinutes) &&
      config.recoveryDurationMinutes > 0
        ? config.recoveryDurationMinutes
        : 15;

    const durationHours = Number((initialDurationMinutes / 60).toFixed(4));
    const durationMs = Math.round(initialDurationMinutes * 60 * 1000);
    const fixedEndMs =
      config.promotionEndAt && !Number.isNaN(Date.parse(config.promotionEndAt))
        ? Date.parse(config.promotionEndAt)
        : null;
    const rawExpiry = nowMs + durationMs;
    const offerExpiresAtMs =
      fixedEndMs !== null ? Math.min(rawExpiry, fixedEndMs) : rawExpiry;

    const regularPrice = resolveStandardPrice(config);
    const campaignActive = isGenuineCountdownConfigured(config, nowMs);

    record = {
      visitorId: generateVisitorId(),
      accountId: cleanAccountId,
      offerCode: generateOfferCode('WAT'),
      state: campaignActive ? 'INITIAL_OFFER_ACTIVE' : 'RECOVERY_OFFER_EXPIRED',
      offerStartedAtMs: nowMs,
      offerExpiresAtMs,
      durationHours,
      initialDurationMinutes,
      recoveryDurationMinutes,
      introPrice: config.introductoryPrice,
      regularPrice,
      campaignEnabledSnapshot: config.campaignEnabled,
      recoveryEnabledSnapshot: config.recoveryEnabled,
      recoveryUsed: !campaignActive,
      recoveryStartedAtMs: null,
      recoveryExpiresAtMs: null,
      purchased: false,
      purchasedAtMs: null,
      paymentReference: null,
      paidAmount: null,
      createdAtMs: nowMs,
      updatedAtMs: nowMs,
    };

    store.visitors[record.visitorId] = record;
    if (cleanAccountId) {
      store.accountIndex![cleanAccountId] = record.visitorId;
    }
    storeMutated = true;
  }

  const sessionView = buildVisitorOfferSessionView(
    record,
    config,
    nowMs,
    secret,
    isNewVisitor
  );

  return { record, sessionView, storeMutated, isNewVisitor };
}

export function buildVisitorOfferSessionView(
  record: VisitorOfferRecord,
  config: HeroOfferConfig,
  nowMs: number,
  secret: string,
  isNewVisitor: boolean = false
): VisitorOfferSessionView {
  const normalized = hydrateRecordDefaults(record, config);
  const { state, effectiveInitialExpiresAtMs, activeDeadlineMs } =
    computeForwardOfferState(normalized, config, nowMs);

  const isPurchased = state === 'PURCHASED';
  const isRecoveryActive = state === 'RECOVERY_OFFER_ACTIVE';
  const isInitialExpired = state === 'INITIAL_OFFER_EXPIRED';
  const isRecoveryExpired = state === 'RECOVERY_OFFER_EXPIRED';
  const isExpired = isInitialExpired || isRecoveryExpired;

  const remainingMs =
    isPurchased || isExpired ? 0 : Math.max(0, activeDeadlineMs - nowMs);

  const authorizedPrice = isPurchased
    ? normalized.paidAmount ?? normalized.introPrice
    : isExpired
      ? normalized.regularPrice
      : normalized.introPrice;

  let offerStatus: VisitorOfferStatus;
  if (isPurchased) {
    offerStatus = 'purchased';
  } else if (state === 'INITIAL_OFFER_ACTIVE') {
    offerStatus = 'early_access_active';
  } else if (isInitialExpired) {
    offerStatus = 'early_access_expired';
  } else if (isRecoveryActive) {
    offerStatus = 'recovery_active';
  } else if (!normalized.campaignEnabledSnapshot) {
    offerStatus = 'standard_only';
  } else {
    offerStatus = 'recovery_expired';
  }

  const canRecover =
    isInitialExpired &&
    !normalized.recoveryUsed &&
    !normalized.purchased &&
    normalized.campaignEnabledSnapshot &&
    normalized.recoveryEnabledSnapshot &&
    config.recoveryEnabled;

  return {
    visitorId: normalized.visitorId,
    accountId: normalized.accountId || null,
    offerCode: normalized.offerCode,
    state,
    isNewVisitor,
    offerStartedAtMs: normalized.offerStartedAtMs,
    offerExpiresAtMs: normalized.offerExpiresAtMs,
    effectiveExpiresAtMs: activeDeadlineMs,
    activeDeadlineMs: effectiveInitialExpiresAtMs,
    serverNowMs: nowMs,
    remainingMs,
    durationHours: normalized.durationHours,
    initialDurationMinutes: normalized.initialDurationMinutes,
    recoveryDurationMinutes: normalized.recoveryDurationMinutes,
    recoveryUsed: normalized.recoveryUsed,
    recoveryStartedAtMs: normalized.recoveryStartedAtMs,
    recoveryExpiresAtMs: normalized.recoveryExpiresAtMs,
    canRecover,
    purchased: normalized.purchased,
    purchasedAtMs: normalized.purchasedAtMs,
    paymentReference: normalized.paymentReference,
    paidAmount: normalized.paidAmount,
    isExpired,
    offerStatus,
    authorizedPrice,
    formattedAuthorizedPrice: formatNairaPrice(authorizedPrice),
    introductoryPrice: normalized.introPrice,
    standardPrice: normalized.regularPrice,
    signedToken: signVisitorOfferRecord(
      { ...normalized, state },
      secret
    ),
  };
}

/**
 * Atomically activates a visitor's one-time 15-minute recovery opportunity.
 * - Sets recoveryUsed = true immediately on the server.
 * - Rejects if recovery was already used, offer is not yet expired, or already purchased.
 */
export function activateVisitorRecovery(params: {
  record: VisitorOfferRecord;
  store: VisitorOfferPersistenceState;
  config: HeroOfferConfig;
  nowMs: number;
  secret: string;
}): RecoveryActivationResult {
  const { record, store, config, nowMs, secret } = params;
  ensureStoreMaps(store);

  const current = hydrateRecordDefaults(
    store.visitors[record.visitorId] || record,
    config
  );
  const forward = computeForwardOfferState(current, config, nowMs);

  if (forward.state === 'PURCHASED' || current.purchased) {
    const view = buildVisitorOfferSessionView(current, config, nowMs, secret);
    return {
      activated: false,
      statusCode: 409,
      code: 'ALREADY_PURCHASED',
      error: 'Membership access has already been purchased for this account.',
      record: current,
      offerSession: view,
      storeMutated: false,
    };
  }

  if (current.recoveryUsed) {
    const updated: VisitorOfferRecord = {
      ...current,
      state: forward.state,
      updatedAtMs: nowMs,
    };
    store.visitors[updated.visitorId] = updated;
    const view = buildVisitorOfferSessionView(updated, config, nowMs, secret);
    return {
      activated: false,
      statusCode: 409,
      code: 'RECOVERY_ALREADY_USED',
      error:
        'Your one-time recovery opportunity has already been claimed and cannot be restarted.',
      record: updated,
      offerSession: view,
      storeMutated: false,
    };
  }

  if (
    !current.campaignEnabledSnapshot ||
    !current.recoveryEnabledSnapshot ||
    !config.recoveryEnabled
  ) {
    const view = buildVisitorOfferSessionView(current, config, nowMs, secret);
    return {
      activated: false,
      statusCode: 409,
      code: 'RECOVERY_UNAVAILABLE',
      error: 'The one-time recovery offer is currently unavailable.',
      record: current,
      offerSession: view,
      storeMutated: false,
    };
  }

  if (forward.state === 'INITIAL_OFFER_ACTIVE') {
    const view = buildVisitorOfferSessionView(current, config, nowMs, secret);
    return {
      activated: false,
      statusCode: 409,
      code: 'INITIAL_OFFER_STILL_ACTIVE',
      error:
        'Your initial introductory offer is still active. You can join right now without claiming recovery.',
      record: current,
      offerSession: view,
      storeMutated: false,
    };
  }

  // Atomic transition to RECOVERY_OFFER_ACTIVE with permanent recoveryUsed = true lock
  const recoveryMinutes =
    current.recoveryDurationMinutes > 0
      ? current.recoveryDurationMinutes
      : config.recoveryDurationMinutes || 15;
  const recoveryDurationMs = Math.round(recoveryMinutes * 60 * 1000);
  const fixedEndMs =
    config.promotionEndAt && !Number.isNaN(Date.parse(config.promotionEndAt))
      ? Date.parse(config.promotionEndAt)
      : null;
  const rawRecoveryExpiry = nowMs + recoveryDurationMs;
  const recoveryExpiresAtMs =
    fixedEndMs !== null
      ? Math.min(rawRecoveryExpiry, fixedEndMs)
      : rawRecoveryExpiry;

  const activatedRecord: VisitorOfferRecord = {
    ...current,
    state: 'RECOVERY_OFFER_ACTIVE',
    recoveryUsed: true,
    recoveryStartedAtMs: nowMs,
    recoveryExpiresAtMs,
    recoveryDurationMinutes: recoveryMinutes,
    updatedAtMs: nowMs,
  };

  store.visitors[activatedRecord.visitorId] = activatedRecord;
  if (activatedRecord.accountId) {
    store.accountIndex![activatedRecord.accountId] = activatedRecord.visitorId;
  }

  const offerSession = buildVisitorOfferSessionView(
    activatedRecord,
    config,
    nowMs,
    secret
  );

  return {
    activated: true,
    statusCode: 200,
    record: activatedRecord,
    offerSession,
    storeMutated: true,
  };
}

/**
 * Server-side pricing enforcement and short finite price lock for payment initiation.
 * Rejects any attempt by an expired visitor (or manipulated client) to initiate
 * a ₦2,000 purchase after their introductory or recovery window has ended.
 */
export function evaluateCheckoutInitiation(params: {
  record: VisitorOfferRecord;
  store: VisitorOfferPersistenceState;
  config: HeroOfferConfig;
  nowMs: number;
  secret: string;
  requestedPrice?: unknown;
  source?: string;
}): {
  result: CheckoutInitiationResult;
  storeMutated: boolean;
} {
  const { record, store, config, nowMs, secret, requestedPrice, source } = params;
  ensureStoreMaps(store);

  const current = hydrateRecordDefaults(
    store.visitors[record.visitorId] || record,
    config
  );
  const sessionView = buildVisitorOfferSessionView(
    current,
    config,
    nowMs,
    secret
  );

  if (sessionView.state === 'PURCHASED') {
    return {
      result: {
        allowed: false,
        statusCode: 409,
        code: 'ALREADY_PURCHASED',
        error: `Your Weekly AI Tools membership payment (${sessionView.formattedAuthorizedPrice}) has already been confirmed.`,
        requestedPrice: sessionView.authorizedPrice,
        authorizedPrice: sessionView.authorizedPrice,
        formattedAuthorizedPrice: sessionView.formattedAuthorizedPrice,
        offerStatus: sessionView.offerStatus,
        offerState: sessionView.state,
        offerSession: sessionView,
      },
      storeMutated: false,
    };
  }

  const hasRequestedPrice =
    requestedPrice !== undefined &&
    requestedPrice !== null &&
    String(requestedPrice).trim() !== '';

  if (hasRequestedPrice) {
    const parsedRequested = Math.round(Number(requestedPrice));
    if (
      !Number.isFinite(parsedRequested) ||
      parsedRequested !== sessionView.authorizedPrice
    ) {
      const isInitialExpiredViolation =
        sessionView.state === 'INITIAL_OFFER_EXPIRED' &&
        parsedRequested < sessionView.authorizedPrice;
      const isRecoveryExpiredViolation =
        sessionView.state === 'RECOVERY_OFFER_EXPIRED' &&
        parsedRequested < sessionView.authorizedPrice;

      const code = isRecoveryExpiredViolation
        ? 'RECOVERY_EXPIRED'
        : isInitialExpiredViolation
          ? 'EARLY_ACCESS_EXPIRED'
          : 'PRICE_MISMATCH';

      const error = isRecoveryExpiredViolation
        ? `YOUR LAST CHANCE OFFER HAS ENDED. The ${formatNairaPrice(
            current.introPrice
          )} introductory rate is permanently closed for your visit. Regular membership access is ${
            sessionView.formattedAuthorizedPrice
          }.`
        : isInitialExpiredViolation
          ? `YOUR EARLY ACCESS OFFER HAS ENDED. The ${formatNairaPrice(
              current.introPrice
            )} introductory rate is no longer available at regular checkout. Standard membership access is ${
              sessionView.formattedAuthorizedPrice
            }.`
          : `Submitted payment amount does not match your verified membership price (${sessionView.formattedAuthorizedPrice}).`;

      return {
        result: {
          allowed: false,
          statusCode: 409,
          code,
          error,
          requestedPrice: Number.isFinite(parsedRequested) ? parsedRequested : 0,
          authorizedPrice: sessionView.authorizedPrice,
          formattedAuthorizedPrice: sessionView.formattedAuthorizedPrice,
          offerStatus: sessionView.offerStatus,
          offerState: sessionView.state,
          offerSession: sessionView,
        },
        storeMutated: false,
      };
    }
  }

  const refPrefix =
    sessionView.state === 'RECOVERY_OFFER_ACTIVE'
      ? 'WAT-REC'
      : sessionView.isExpired
        ? 'WAT-STD'
        : 'WAT-EA';

  const checkoutRef = generateOfferCode(refPrefix);
  const safeSource =
    typeof source === 'string'
      ? source.trim().replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 48) || 'landing'
      : 'landing';

  const formattedIntroPrice = formatNairaPrice(current.introPrice);
  const baseMessage = injectValidatedPriceIntoText(
    config.whatsAppMessageTemplate,
    sessionView.formattedAuthorizedPrice,
    formattedIntroPrice
  );

  const tierLabel =
    sessionView.state === 'RECOVERY_OFFER_ACTIVE'
      ? 'Last-Chance Recovery Offer'
      : sessionView.isExpired
        ? 'Regular Rate'
        : 'Introductory Access Offer';

  const whatsAppMessage = `${baseMessage} [Ref: ${checkoutRef} | Verified Rate: ${sessionView.formattedAuthorizedPrice} - ${tierLabel}]`;
  const whatsAppUrl = buildWhatsAppEnquiryUrl(
    config.whatsAppDestination,
    whatsAppMessage
  );

  const lockExpiresAtMs = nowMs + CHECKOUT_PRICE_LOCK_MS;

  const intent: CheckoutIntentRecord = {
    checkoutRef,
    visitorId: current.visitorId,
    accountId: current.accountId || null,
    offerCode: current.offerCode,
    authorizedPrice: sessionView.authorizedPrice,
    lockedPrice: sessionView.authorizedPrice,
    lockExpiresAtMs,
    formattedAuthorizedPrice: sessionView.formattedAuthorizedPrice,
    offerStatus: sessionView.offerStatus,
    offerState: sessionView.state,
    offerStartedAtMs: current.offerStartedAtMs,
    offerExpiresAtMs: sessionView.effectiveExpiresAtMs,
    status: 'pending',
    createdAtMs: nowMs,
    source: safeSource,
  };

  store.checkouts[checkoutRef] = intent;

  return {
    result: {
      allowed: true,
      statusCode: 200,
      authorizedPrice: sessionView.authorizedPrice,
      formattedAuthorizedPrice: sessionView.formattedAuthorizedPrice,
      offerStatus: sessionView.offerStatus,
      offerState: sessionView.state,
      checkoutRef,
      lockExpiresAtMs,
      whatsAppUrl,
      whatsAppMessage,
      offerSession: sessionView,
      intent,
    },
    storeMutated: true,
  };
}

/**
 * Verifies payment amount and price lock, confirms purchase idempotently,
 * transitions the visitor into terminal PURCHASED state, and prevents duplicate grants.
 */
export function confirmCheckoutPayment(params: {
  store: VisitorOfferPersistenceState;
  config: HeroOfferConfig;
  checkoutRef: string;
  paymentReference: string;
  paidAmount: number;
  nowMs: number;
  secret: string;
  verifiedBy?: string;
}): PaymentConfirmationResult {
  const {
    store,
    config,
    checkoutRef,
    paymentReference,
    paidAmount,
    nowMs,
    secret,
    verifiedBy = 'server',
  } = params;

  ensureStoreMaps(store);

  const cleanCheckoutRef = String(checkoutRef || '').trim().toUpperCase();
  const cleanPaymentRef = String(paymentReference || '').trim();
  const numericPaidAmount = Math.round(Number(paidAmount));

  if (
    !/^[A-Z0-9\-]{5,32}$/.test(cleanCheckoutRef) ||
    cleanPaymentRef.length < 3 ||
    cleanPaymentRef.length > 128 ||
    !Number.isFinite(numericPaidAmount) ||
    numericPaidAmount <= 0
  ) {
    return {
      confirmed: false,
      statusCode: 400,
      code: 'INVALID_INPUT',
      error:
        'Valid checkoutRef, paymentReference, and positive paidAmount are required.',
    };
  }

  // Idempotency replay check by paymentReference
  const existingPurchase = store.purchasesByReference![cleanPaymentRef];
  if (existingPurchase) {
    const existingVisitor = store.visitors[existingPurchase.visitorId];
    const offerSession = buildVisitorOfferSessionView(
      existingVisitor || {
        visitorId: existingPurchase.visitorId,
        accountId: existingPurchase.accountId,
        offerCode: existingPurchase.checkoutRef,
        state: 'PURCHASED',
        offerStartedAtMs: nowMs,
        offerExpiresAtMs: nowMs,
        durationHours: 3,
        initialDurationMinutes: 180,
        recoveryDurationMinutes: 15,
        introPrice: config.introductoryPrice,
        regularPrice: resolveStandardPrice(config),
        campaignEnabledSnapshot: config.campaignEnabled,
        recoveryEnabledSnapshot: config.recoveryEnabled,
        recoveryUsed: true,
        recoveryStartedAtMs: null,
        recoveryExpiresAtMs: null,
        purchased: true,
        purchasedAtMs: existingPurchase.confirmedAtMs,
        paymentReference: existingPurchase.paymentReference,
        paidAmount: existingPurchase.paidAmount,
        createdAtMs: nowMs,
        updatedAtMs: nowMs,
      },
      config,
      nowMs,
      secret
    );

    return {
      confirmed: true,
      idempotentReplay: true,
      statusCode: 200,
      purchase: existingPurchase,
      offerSession,
      storeMutated: false,
    };
  }

  const intent = store.checkouts[cleanCheckoutRef];
  if (!intent) {
    return {
      confirmed: false,
      statusCode: 404,
      code: 'CHECKOUT_NOT_FOUND',
      error: 'Checkout reference could not be found.',
    };
  }

  const rawVisitor = store.visitors[intent.visitorId];
  const visitor = hydrateRecordDefaults(
    rawVisitor || {
      visitorId: intent.visitorId,
      accountId: intent.accountId || null,
      offerCode: intent.offerCode,
      offerStartedAtMs: intent.offerStartedAtMs,
      offerExpiresAtMs: intent.offerExpiresAtMs,
    },
    config
  );

  // If already purchased on this visitor under an earlier payment ref, idempotently return confirmed
  if (visitor.purchased && visitor.paymentReference) {
    const replayRecord: PurchaseConfirmationRecord = store.purchasesByReference![
      visitor.paymentReference
    ] || {
      paymentReference: visitor.paymentReference,
      checkoutRef: cleanCheckoutRef,
      visitorId: visitor.visitorId,
      accountId: visitor.accountId || null,
      paidAmount: visitor.paidAmount ?? intent.authorizedPrice,
      confirmedAtMs: visitor.purchasedAtMs ?? nowMs,
      verifiedBy,
    };
    const view = buildVisitorOfferSessionView(visitor, config, nowMs, secret);
    return {
      confirmed: true,
      idempotentReplay: true,
      statusCode: 200,
      purchase: replayRecord,
      offerSession: view,
      storeMutated: false,
    };
  }

  // Enforce short finite price-lock: if lock expired AND visitor is now expired at regular price, reject underpaid discounted lock
  const currentView = buildVisitorOfferSessionView(visitor, config, nowMs, secret);
  const withinPriceLock = nowMs <= intent.lockExpiresAtMs;
  const requiredAmount = withinPriceLock
    ? intent.lockedPrice
    : Math.max(intent.lockedPrice, currentView.authorizedPrice);

  if (!withinPriceLock && numericPaidAmount < currentView.authorizedPrice) {
    intent.status = 'expired';
    return {
      confirmed: false,
      statusCode: 409,
      code: 'PRICE_LOCK_EXPIRED',
      error: `Checkout price lock for ${cleanCheckoutRef} has expired. Current membership price is ${formatNairaPrice(
        currentView.authorizedPrice
      )}.`,
    };
  }

  if (numericPaidAmount < requiredAmount) {
    return {
      confirmed: false,
      statusCode: 409,
      code: 'UNDERPAID_AMOUNT',
      error: `Paid amount (${formatNairaPrice(
        numericPaidAmount
      )}) is less than the verified rate (${formatNairaPrice(requiredAmount)}).`,
    };
  }

  const updatedVisitor: VisitorOfferRecord = {
    ...visitor,
    state: 'PURCHASED',
    purchased: true,
    purchasedAtMs: nowMs,
    paymentReference: cleanPaymentRef,
    paidAmount: numericPaidAmount,
    updatedAtMs: nowMs,
  };

  store.visitors[updatedVisitor.visitorId] = updatedVisitor;
  if (updatedVisitor.accountId) {
    store.accountIndex![updatedVisitor.accountId] = updatedVisitor.visitorId;
  }

  intent.status = 'paid';
  intent.paymentReference = cleanPaymentRef;
  intent.paidAmount = numericPaidAmount;
  intent.paidAtMs = nowMs;

  const purchase: PurchaseConfirmationRecord = {
    paymentReference: cleanPaymentRef,
    checkoutRef: cleanCheckoutRef,
    visitorId: updatedVisitor.visitorId,
    accountId: updatedVisitor.accountId || null,
    paidAmount: numericPaidAmount,
    confirmedAtMs: nowMs,
    verifiedBy,
  };

  store.purchasesByReference![cleanPaymentRef] = purchase;

  const offerSession = buildVisitorOfferSessionView(
    updatedVisitor,
    config,
    nowMs,
    secret
  );

  return {
    confirmed: true,
    idempotentReplay: false,
    statusCode: 200,
    purchase,
    offerSession,
    storeMutated: true,
  };
}

export function verifyCheckoutReference(
  store: VisitorOfferPersistenceState,
  checkoutRef: string
): CheckoutIntentRecord | null {
  if (!checkoutRef || typeof checkoutRef !== 'string') return null;
  const cleaned = checkoutRef.trim().toUpperCase();
  if (!/^[A-Z0-9\-]{5,32}$/.test(cleaned)) return null;
  return store.checkouts[cleaned] || null;
}

/**
 * Computes real-time Admin Offer Analytics and recent checkout activity.
 */
export function computeAdminOfferSummary(
  store: VisitorOfferPersistenceState,
  config: HeroOfferConfig,
  nowMs: number
): AdminOfferSummaryResponse {
  ensureStoreMaps(store);

  let activeInitialCount = 0;
  let expiredInitialCount = 0;
  let activeRecoveryCount = 0;
  let expiredRecoveryCount = 0;
  let purchasedCount = 0;
  let recoveryActivatedCount = 0;

  const hydratedVisitors = Object.values(store.visitors).map((raw) => {
    const rec = hydrateRecordDefaults(raw, config);
    const forward = computeForwardOfferState(rec, config, nowMs);
    return { ...rec, state: forward.state };
  });

  for (const v of hydratedVisitors) {
    if (v.recoveryUsed) recoveryActivatedCount++;
    switch (v.state) {
      case 'INITIAL_OFFER_ACTIVE':
        activeInitialCount++;
        break;
      case 'INITIAL_OFFER_EXPIRED':
        expiredInitialCount++;
        break;
      case 'RECOVERY_OFFER_ACTIVE':
        activeRecoveryCount++;
        break;
      case 'RECOVERY_OFFER_EXPIRED':
        expiredRecoveryCount++;
        break;
      case 'PURCHASED':
        purchasedCount++;
        break;
      default:
        break;
    }
  }

  const totalVisitors = hydratedVisitors.length;
  const overallConversionRate =
    totalVisitors > 0
      ? Number(((purchasedCount / totalVisitors) * 100).toFixed(1))
      : 0;

  const recoveredPurchasers = hydratedVisitors.filter(
    (v) => v.purchased && v.recoveryUsed
  ).length;
  const recoveryConversionRate =
    recoveryActivatedCount > 0
      ? Number(((recoveredPurchasers / recoveryActivatedCount) * 100).toFixed(1))
      : 0;

  const recentVisitors = [...hydratedVisitors]
    .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
    .slice(0, 30)
    .map((v) => ({
      visitorId: v.visitorId,
      accountId: v.accountId || null,
      offerCode: v.offerCode,
      state: v.state,
      introPrice: v.introPrice,
      regularPrice: v.regularPrice,
      offerStartedAtMs: v.offerStartedAtMs,
      offerExpiresAtMs: v.offerExpiresAtMs,
      recoveryUsed: v.recoveryUsed,
      recoveryExpiresAtMs: v.recoveryExpiresAtMs,
      purchased: v.purchased,
      paidAmount: v.paidAmount,
      paymentReference: v.paymentReference,
      updatedAtMs: v.updatedAtMs,
    }));

  const recentCheckouts = Object.values(store.checkouts)
    .sort((a, b) => b.createdAtMs - a.createdAtMs)
    .slice(0, 30)
    .map((c) => ({
      checkoutRef: c.checkoutRef,
      visitorId: c.visitorId,
      authorizedPrice: c.authorizedPrice,
      formattedAuthorizedPrice: c.formattedAuthorizedPrice,
      offerState: c.offerState || 'INITIAL_OFFER_ACTIVE',
      status: c.status || 'pending',
      lockExpiresAtMs: c.lockExpiresAtMs || c.createdAtMs + CHECKOUT_PRICE_LOCK_MS,
      createdAtMs: c.createdAtMs,
      source: c.source,
      paymentReference: c.paymentReference,
      paidAmount: c.paidAmount,
      paidAtMs: c.paidAtMs,
    }));

  return {
    metrics: {
      totalVisitors,
      activeInitialCount,
      expiredInitialCount,
      activeRecoveryCount,
      expiredRecoveryCount,
      purchasedCount,
      recoveryActivatedCount,
      overallConversionRate,
      recoveryConversionRate,
    },
    recentVisitors,
    recentCheckouts,
  };
}

/**
 * Keeps the server-side visitor persistence store bounded while never evicting
 * purchased members prematurely.
 */
export function prunePersistenceStore(
  store: VisitorOfferPersistenceState,
  maxVisitors: number = 5000,
  maxCheckouts: number = 5000
): void {
  ensureStoreMaps(store);

  const visitorEntries = Object.entries(store.visitors);
  if (visitorEntries.length > maxVisitors) {
    visitorEntries.sort((a, b) => {
      if (a[1].purchased !== b[1].purchased) return a[1].purchased ? 1 : -1;
      return a[1].createdAtMs - b[1].createdAtMs;
    });
    const excess = visitorEntries.length - maxVisitors;
    for (let i = 0; i < excess; i++) {
      const [vid, rec] = visitorEntries[i];
      if (rec.accountId && store.accountIndex?.[rec.accountId] === vid) {
        delete store.accountIndex[rec.accountId];
      }
      delete store.visitors[vid];
    }
  }

  const checkoutEntries = Object.entries(store.checkouts);
  if (checkoutEntries.length > maxCheckouts) {
    checkoutEntries.sort((a, b) => a[1].createdAtMs - b[1].createdAtMs);
    const excess = checkoutEntries.length - maxCheckouts;
    for (let i = 0; i < excess; i++) {
      delete store.checkouts[checkoutEntries[i][0]];
    }
  }
}
