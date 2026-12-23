/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, {
  Suspense,
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from 'react';
import { lazyWithRetry } from './utils/lazyWithRetry';
import { ArrowUpRight, MessageSquare, Plus } from 'lucide-react';
import {
  VisualEditorProvider,
  useVisualEditor,
} from './context/VisualEditorContext';
import { EditableRichText } from './components/visual-editor/EditableRichText';
import { SectionArrangementWrapper } from './components/visual-editor/SectionArrangementWrapper';
import {
  DEFAULT_VISUAL_EDITOR_META,
  VISUAL_EDITOR_PUBLISHED_DOC_ID,
  VISUAL_EDITOR_PUBLISHED_LOCAL_KEY,
  VISUAL_EDITOR_UPDATED_EVENT,
  VisualEditorMeta,
  sanitizeVisualEditorMeta,
} from './utils/visualEditor';
import {
  HERO_COPY,
  FAQ_ITEMS,
  toggleFaqItem,
  formatNairaPrice,
} from './data/landingContent';
import {
  DEFAULT_LANDING_COPY_PAYLOAD,
  LANDING_COPY_STORAGE_KEY,
  LANDING_COPY_UPDATED_EVENT,
  LandingCopyOverrides,
  LandingCopyPayload,
  resolveLandingCopy,
  sanitizeLandingCopyOverrides,
  validateLandingCopyPayload,
} from './utils/landingCopy';
import { SectionAssignmentRecord } from './utils/mediaLibrary';
import {
  DEFAULT_HERO_OFFER_CONFIG,
  HERO_OFFER_STORAGE_KEY,
  HERO_COUNTDOWN_VISITOR_KEY,
  HeroOfferConfig,
  OfferLifecycleMeta,
  OfferLifecycleState,
  validateHeroOfferConfig,
  resolveVisitorCountdownExpiry,
  resolveHeroOfferPresentation,
} from './utils/heroOffer';
import type { VisitorOfferStatus } from './utils/visitorOfferServer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { MediaContainer } from './components/MediaContainer';
import { FaqItem } from './components/FaqItem';
import { Footer } from './components/Footer';
import { ProblemSectionEditorial } from './components/ProblemSectionEditorial';
import { SolutionSection } from './components/SolutionSection';
import {
  EditorialInlineText,
  EditorialSalesText,
  EditorialStatementStream,
} from './components/EditorialSalesText';
import {
  composeEditorialStatements,
  tokenizeEditorialEmphasis,
} from './utils/editorialTypography';
import {
  FINAL_CTA_EDITORIAL_PRESET,
  HERO_EDITORIAL_PRESET,
} from './utils/editorialPresets';
import {
  COURSE_NOTIFICATIONS_DOC_ID,
  COURSE_NOTIFICATIONS_STORAGE_KEY,
  COURSE_NOTIFICATIONS_UPDATED_EVENT,
  CourseNotificationsConfig,
  DEFAULT_COURSE_NOTIFICATIONS_CONFIG,
  validateCourseNotificationsConfig,
} from './utils/courseNotifications';
import type { CheckoutModalState } from './components/CheckoutVerificationModal';
import {
  DynamicBlocksRenderer,
  CustomPageSection,
  InlineBlocksAnchor,
} from './components/DynamicBlocksRenderer';
import {
  PAGE_LAYOUT_LOCAL_STORAGE_KEY,
  PAGE_LAYOUT_UPDATED_EVENT,
  PageLayoutPayload,
  PageSectionConfig,
  getBuiltInSectionStyling,
  loadInitialPageLayoutPayload,
  resolvePageSections,
  validatePageLayoutPayload,
} from './utils/pageBuilder';
import {
  SECTION2_SALES_LETTER_DOC_ID,
  SECTION2_SALES_LETTER_STORAGE_KEY,
  SECTION2_SALES_LETTER_UPDATED_EVENT,
  Section2SalesLetterDocument,
  createDefaultSection2SalesLetter,
  sanitizeSection2SalesLetterDocument,
  validateSection2SalesLetterDocument,
} from './utils/section2SalesLetter';

// Code-split heavy Admin CMS, below-fold sections, modals, and floating toast
// so initial landing-page JS stays lean and loads rapidly on mobile networks.
const AdminDashboard = lazyWithRetry(() =>
  import('./components/AdminDashboard').then((m) => ({
    default: m.AdminDashboard,
  }))
);
const AiVisualShowcaseSection = lazyWithRetry(
  () => import('./components/AiVisualShowcaseSection')
);
const IntroducingSection = lazyWithRetry(
  () => import('./components/IntroducingSection')
);
const StudentCreationsSection = lazyWithRetry(
  () => import('./components/StudentCreationsSection')
);
const StudentTestimonialsSection = lazyWithRetry(
  () => import('./components/StudentTestimonialsSection')
);
const TelegramCommunityProofSection = lazyWithRetry(
  () => import('./components/TelegramCommunityProofSection')
);
const WhoItsForSection = lazyWithRetry(
  () => import('./components/WhoItsForSection')
);
const WhatMembersReceiveSection = lazyWithRetry(
  () => import('./components/WhatMembersReceiveSection')
);
const PricingSection = lazyWithRetry(() => import('./components/PricingSection'));
const CheckoutVerificationModal = lazyWithRetry(() =>
  import('./components/CheckoutVerificationModal').then((m) => ({
    default: m.CheckoutVerificationModal,
  }))
);
const ExpiryRecoveryModal = lazyWithRetry(() =>
  import('./components/ExpiryRecoveryModal').then((m) => ({
    default: m.ExpiryRecoveryModal,
  }))
);
const CourseAccessNotificationToast = lazyWithRetry(
  () => import('./components/CourseAccessNotificationToast')
);
const VisualEditorOverlayHost = lazyWithRetry(
  () => import('./components/visual-editor/VisualEditorOverlayHost')
);

const SIGNED_OFFER_TOKEN_STORAGE_KEY = 'weekly_ai_tools_signed_offer_token_v1';
const OFFER_LIFECYCLE_META_STORAGE_KEY = 'weekly_ai_tools_offer_meta_v1';
const EXPIRY_POPUP_DISMISSED_PREFIX = 'weekly_ai_tools_expiry_popup_dismissed_';
const PUBLIC_ASSIGNMENTS_CACHE_KEY = 'weekly_ai_tools_public_assignments_cache_v1';

/**
 * Schedules a non-blocking callback after the visitor interacts with the page
 * or after the specified idle fallback window, keeping initial LCP/TBT free of
 * background SDK initialization overhead.
 */
function runWhenInteractiveOrIdle(
  callback: () => void,
  fallbackDelayMs = 4500
): () => void {
  if (typeof window === 'undefined') return () => {};
  let triggered = false;
  const run = () => {
    if (triggered) return;
    triggered = true;
    cleanup();
    callback();
  };

  const timer = window.setTimeout(run, fallbackDelayMs);
  const events: Array<keyof WindowEventMap> = [
    'pointerdown',
    'touchstart',
    'scroll',
    'keydown',
  ];
  events.forEach((evt) =>
    window.addEventListener(evt, run, { passive: true, once: true })
  );

  function cleanup() {
    window.clearTimeout(timer);
    events.forEach((evt) => window.removeEventListener(evt, run));
  }

  return cleanup;
}

function hasPersistedFirebaseAuthSession(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith('firebase:authUser:')) {
        return true;
      }
    }
  } catch {}
  return false;
}

interface ServerOfferSessionPayload {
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

const DEFAULT_HERO_VIDEO_RECORD: SectionAssignmentRecord = {
  slotId: 'hero-primary-video',
  sectionId: 'hero',
  sectionName: 'Hero Section',
  slotLabel: 'Hero Primary Video / Visual',
  expectedType: 'any',
  recommendedCategory: 'Hero Video',
  assignedAssetId: HERO_COPY.defaultVideoAssetId,
  publicId: HERO_COPY.defaultVideoPublicId,
  secureUrl: HERO_COPY.defaultVideoSecureUrl,
  posterUrl: '',
  resourceType: 'video',
  assetTitle: 'AI Runway Demonstration Video',
  visible: true,
  displayOrder: 1,
  updatedByUid: 'admin',
};

function loadInitialHeroOfferConfig(): HeroOfferConfig {
  if (typeof window === 'undefined') return DEFAULT_HERO_OFFER_CONFIG;
  try {
    const raw = window.localStorage.getItem(HERO_OFFER_STORAGE_KEY);
    if (!raw) return DEFAULT_HERO_OFFER_CONFIG;
    const parsed = JSON.parse(raw);
    return validateHeroOfferConfig(parsed).sanitized;
  } catch {
    return DEFAULT_HERO_OFFER_CONFIG;
  }
}

function loadInitialCourseNotificationsConfig(): CourseNotificationsConfig {
  if (typeof window === 'undefined') {
    return DEFAULT_COURSE_NOTIFICATIONS_CONFIG;
  }
  try {
    const raw = window.localStorage.getItem(COURSE_NOTIFICATIONS_STORAGE_KEY);
    if (!raw) return DEFAULT_COURSE_NOTIFICATIONS_CONFIG;
    return validateCourseNotificationsConfig(JSON.parse(raw)).sanitized;
  } catch {
    return DEFAULT_COURSE_NOTIFICATIONS_CONFIG;
  }
}

function loadInitialLandingCopyPayload(): LandingCopyPayload {
  if (typeof window === 'undefined') {
    return DEFAULT_LANDING_COPY_PAYLOAD;
  }
  try {
    const raw = window.localStorage.getItem(LANDING_COPY_STORAGE_KEY);
    if (!raw) return DEFAULT_LANDING_COPY_PAYLOAD;
    return validateLandingCopyPayload(JSON.parse(raw)).sanitized;
  } catch {
    return DEFAULT_LANDING_COPY_PAYLOAD;
  }
}

export default function App() {
  const [routePath, setRoutePath] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );

  const [publicAssignments, setPublicAssignments] = useState<
    Record<string, SectionAssignmentRecord>
  >({
    'hero-primary-video': DEFAULT_HERO_VIDEO_RECORD,
  });
  const [assignmentsLoaded, setAssignmentsLoaded] = useState(false);

  const [heroOfferConfig, setHeroOfferConfig] = useState<HeroOfferConfig>(() =>
    loadInitialHeroOfferConfig()
  );

  const [courseNotificationsConfig, setCourseNotificationsConfig] =
    useState<CourseNotificationsConfig>(() =>
      loadInitialCourseNotificationsConfig()
    );

  const [landingCopyPayload, setLandingCopyPayload] =
    useState<LandingCopyPayload>(() => loadInitialLandingCopyPayload());

  const [pageLayoutPayload, setPageLayoutPayload] =
    useState<PageLayoutPayload>(() => loadInitialPageLayoutPayload());

  const [section2SalesLetter, setSection2SalesLetter] =
    useState<Section2SalesLetterDocument | null>(() => {
      if (typeof window === 'undefined') return null;
      try {
        const raw = window.localStorage.getItem(
          SECTION2_SALES_LETTER_STORAGE_KEY
        );
        if (!raw) return null;
        return sanitizeSection2SalesLetterDocument(JSON.parse(raw));
      } catch {
        return null;
      }
    });

  const [visualEditorMeta, setVisualEditorMeta] = useState<VisualEditorMeta>(
    () => {
      if (typeof window === 'undefined') return DEFAULT_VISUAL_EDITOR_META;
      try {
        const raw = window.localStorage.getItem(
          VISUAL_EDITOR_PUBLISHED_LOCAL_KEY
        );
        return raw
          ? sanitizeVisualEditorMeta(JSON.parse(raw))
          : DEFAULT_VISUAL_EDITOR_META;
      } catch {
        return DEFAULT_VISUAL_EDITOR_META;
      }
    }
  );

  const [visitorExpiryTimestampMs, setVisitorExpiryTimestampMs] = useState<
    number | null
  >(() => {
    if (typeof window === 'undefined') return null;
    const initialCfg = loadInitialHeroOfferConfig();
    const stored = window.localStorage.getItem(HERO_COUNTDOWN_VISITOR_KEY);
    const { state, shouldPersist } = resolveVisitorCountdownExpiry(
      stored,
      Date.now(),
      initialCfg.countdownDurationHours,
      initialCfg.promotionEndAt
    );
    if (shouldPersist) {
      try {
        window.localStorage.setItem(
          HERO_COUNTDOWN_VISITOR_KEY,
          JSON.stringify(state)
        );
      } catch {}
    }
    return state.expiryTimestampMs;
  });

  const [visitorId, setVisitorId] = useState<string>('');
  const [offerLifecycleMeta, setOfferLifecycleMeta] = useState<
    OfferLifecycleMeta | undefined
  >(() => {
    if (typeof window === 'undefined') return undefined;
    try {
      const raw = window.localStorage.getItem(OFFER_LIFECYCLE_META_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as OfferLifecycleMeta) : undefined;
    } catch {
      return undefined;
    }
  });

  // Server-authoritative clock offset (serverNowMs - localNowMs) so client clock skew cannot extend offers
  const [serverClockOffsetMs, setServerClockOffsetMs] = useState<number>(0);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [openFaqId, setOpenFaqId] = useState<string | null>(FAQ_ITEMS[0].id);
  const [checkoutModal, setCheckoutModal] = useState<CheckoutModalState>({
    status: 'closed',
  });
  const [recoveryModalOpen, setRecoveryModalOpen] = useState(false);
  const [isClaimingRecovery, setIsClaimingRecovery] = useState(false);
  const [recoveryErrorMessage, setRecoveryErrorMessage] = useState<string | null>(
    null
  );
  const recoveryClaimInFlightRef = useRef(false);
  const firebaseTokenRef = useRef<string>('');

  const applyServerOfferSession = useCallback(
    (session: ServerOfferSessionPayload) => {
      const localNow = Date.now();
      const nextOffset = session.serverNowMs - localNow;
      setServerClockOffsetMs(nextOffset);
      setVisitorId(session.visitorId);
      setVisitorExpiryTimestampMs(
        session.activeDeadlineMs || session.effectiveExpiresAtMs
      );
      setNowMs(localNow + nextOffset);

      const nextMeta: OfferLifecycleMeta = {
        state: session.state,
        recoveryUsed: session.recoveryUsed,
        purchased: session.purchased,
        purchasedAtMs: session.purchasedAtMs,
        paymentReference: session.paymentReference,
        paidAmount: session.paidAmount,
        snapshotIntroPrice: session.introductoryPrice,
        snapshotRegularPrice: session.standardPrice,
        recoveryDurationMinutes: session.recoveryDurationMinutes,
      };
      setOfferLifecycleMeta(nextMeta);

      try {
        window.localStorage.setItem(
          HERO_COUNTDOWN_VISITOR_KEY,
          JSON.stringify({
            firstVisitMs: session.offerStartedAtMs,
            expiryTimestampMs:
              session.activeDeadlineMs || session.effectiveExpiresAtMs,
            durationHours: session.durationHours,
          })
        );
        window.localStorage.setItem(
          OFFER_LIFECYCLE_META_STORAGE_KEY,
          JSON.stringify(nextMeta)
        );
        if (session.signedToken) {
          window.localStorage.setItem(
            SIGNED_OFFER_TOKEN_STORAGE_KEY,
            session.signedToken
          );
        }
      } catch {
        // ignore storage quota errors; HttpOnly cookie remains authoritative on server
      }
    },
    []
  );

  // Listen to browser history navigation for /admin route
  useEffect(() => {
    const handlePopState = () => {
      setRoutePath(window.location.pathname);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const fetchServerOfferSession = useCallback(async () => {
    try {
      const headers: Record<string, string> = {};
      try {
        const savedToken = window.localStorage.getItem(
          SIGNED_OFFER_TOKEN_STORAGE_KEY
        );
        if (savedToken) {
          headers['X-Offer-Token'] = savedToken;
        }
      } catch {}
      if (firebaseTokenRef.current) {
        headers['X-Firebase-Token'] = firebaseTokenRef.current;
      }

      const res = await fetch('/api/offer-session', {
        credentials: 'include',
        cache: 'no-store',
        headers,
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        offerSession?: ServerOfferSessionPayload;
        config?: HeroOfferConfig;
      };

      if (data.config) {
        const { sanitized } = validateHeroOfferConfig(data.config);
        setHeroOfferConfig((prev) => {
          if (sanitized.updatedAt >= prev.updatedAt) {
            try {
              window.localStorage.setItem(
                HERO_OFFER_STORAGE_KEY,
                JSON.stringify(sanitized)
              );
            } catch {}
            return sanitized;
          }
          return prev;
        });
      }

      if (data.offerSession) {
        applyServerOfferSession(data.offerSession);
      }
    } catch {
      // Fallback to cached local timestamps if offline
    }
  }, [applyServerOfferSession]);

  // Only load Firebase Auth on /admin or if the visitor already has a saved auth session.
  // Anonymous public visitors never pay the ~129KB Firebase Auth / Google OAuth iframe cost.
  useEffect(() => {
    const needsAuthSync =
      routePath.startsWith('/admin') || hasPersistedFirebaseAuthSession();
    if (!needsAuthSync) return;

    let active = true;
    let unsubscribeAuth: (() => void) | null = null;

    Promise.all([import('firebase/auth'), import('./firebase')])
      .then(([{ onAuthStateChanged }, { auth }]) => {
        if (!active) return;
        unsubscribeAuth = onAuthStateChanged(auth, async (currentUser) => {
          if (currentUser) {
            try {
              firebaseTokenRef.current = await currentUser.getIdToken();
            } catch {
              firebaseTokenRef.current = '';
            }
          } else {
            firebaseTokenRef.current = '';
          }
          fetchServerOfferSession();
        });
      })
      .catch(() => {});

    return () => {
      active = false;
      if (unsubscribeAuth) unsubscribeAuth();
    };
  }, [routePath, fetchServerOfferSession]);

  // Load and sync authoritative visitor offer session + Hero Offer configuration from server
  useEffect(() => {
    const syncLocalOffer = (event?: Event) => {
      const updated = loadInitialHeroOfferConfig();
      setHeroOfferConfig(updated);

      if (
        event instanceof StorageEvent &&
        event.key === OFFER_LIFECYCLE_META_STORAGE_KEY &&
        event.newValue
      ) {
        try {
          const parsedMeta = JSON.parse(event.newValue) as OfferLifecycleMeta;
          setOfferLifecycleMeta(parsedMeta);
        } catch {}
      }

      if (
        event instanceof StorageEvent &&
        event.key === HERO_COUNTDOWN_VISITOR_KEY &&
        event.newValue
      ) {
        try {
          const parsedDeadline = JSON.parse(event.newValue) as {
            expiryTimestampMs?: number;
          };
          if (typeof parsedDeadline.expiryTimestampMs === 'number') {
            setVisitorExpiryTimestampMs(parsedDeadline.expiryTimestampMs);
          }
        } catch {}
      }
    };

    window.addEventListener(
      'weekly-ai-tools-hero-offer-updated',
      syncLocalOffer
    );
    window.addEventListener('storage', syncLocalOffer);

    fetchServerOfferSession();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        fetchServerOfferSession();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener(
        'weekly-ai-tools-hero-offer-updated',
        syncLocalOffer
      );
      window.removeEventListener('storage', syncLocalOffer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [fetchServerOfferSession]);

  // Schedule a single exact-expiry transition timeout instead of re-rendering the root App
  // every second. Live ticking HH:MM:SS digits are isolated inside <OfferCountdownGrid />.
  useEffect(() => {
    if (visitorExpiryTimestampMs === null) return;
    const currentAligned = Date.now() + serverClockOffsetMs;
    const remainingMs = visitorExpiryTimestampMs - currentAligned;
    if (remainingMs <= 0) {
      setNowMs(currentAligned);
      return;
    }

    // Clamp timeout to max safe 32-bit signed int (~24.8 days)
    const delayMs = Math.min(remainingMs + 100, 2_147_483_000);
    const timer = window.setTimeout(() => {
      setNowMs(Date.now() + serverClockOffsetMs);
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [visitorExpiryTimestampMs, serverClockOffsetMs]);

  const navigateTo = (targetPath: string) => {
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setRoutePath(targetPath);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Load visible public section assignments immediately from cached localStorage,
  // fast server REST endpoint (/api/section-assignments), and Firestore realtime updates.
  useEffect(() => {
    const readCachedCloudMap = (): Record<string, SectionAssignmentRecord> => {
      try {
        const raw = window.localStorage.getItem(PUBLIC_ASSIGNMENTS_CACHE_KEY);
        if (!raw) return {};
        return JSON.parse(raw) as Record<string, SectionAssignmentRecord>;
      } catch {
        return {};
      }
    };

    let cloudMap: Record<string, SectionAssignmentRecord> = readCachedCloudMap();
    let firestoreSynced = false;

    const readRawLocalMap = (): Record<string, SectionAssignmentRecord> => {
      try {
        const raw = window.localStorage.getItem(
          'weekly_ai_tools_admin_assignments_v1'
        );
        if (!raw) return {};
        return JSON.parse(raw) as Record<string, SectionAssignmentRecord>;
      } catch {
        return {};
      }
    };

    const readDeletedSlotsMap = (): Record<string, number> => {
      try {
        const raw = window.localStorage.getItem('weekly_ai_tools_deleted_slots_v1');
        return raw ? (JSON.parse(raw) as Record<string, number>) : {};
      } catch {
        return {};
      }
    };

    const mergePublicAssignments = (ev?: Event) => {
      const deletedDetail = (
        ev as CustomEvent<{ deletedSlotIds?: string[] }> | undefined
      )?.detail?.deletedSlotIds;
      if (Array.isArray(deletedDetail)) {
        deletedDetail.forEach((delId) => {
          delete cloudMap[delId];
        });
      }

      const merged: Record<string, SectionAssignmentRecord> = {
        'hero-primary-video': DEFAULT_HERO_VIDEO_RECORD,
      };
      const deletedTombstones = readDeletedSlotsMap();

      // Apply cloud visible assignments unless locally deleted/tombstoned more recently
      Object.values(cloudMap).forEach((rec) => {
        if (!rec || rec.visible === false || !rec.secureUrl) return;
        const deletedAt = deletedTombstones[rec.slotId] || 0;
        const recUpdatedRaw = rec.updatedAt as unknown;
        const recUpdatedMs =
          typeof recUpdatedRaw === 'number'
            ? recUpdatedRaw
            : recUpdatedRaw &&
                typeof (recUpdatedRaw as { toMillis?: () => number }).toMillis ===
                  'function'
              ? (recUpdatedRaw as { toMillis: () => number }).toMillis()
              : typeof recUpdatedRaw === 'string'
                ? Date.parse(recUpdatedRaw) || 0
                : 0;
        if (deletedAt > 0 && deletedAt >= recUpdatedMs) {
          return;
        }
        merged[rec.slotId] = rec;
      });

      // Apply local admin overrides (respecting both new uploads and restores/hides)
      const localMap = readRawLocalMap();
      Object.values(localMap).forEach((rec) => {
        if (!rec || !rec.slotId) return;
        if (rec.visible === false || !rec.secureUrl || rec.resourceType === 'none') {
          if (rec.slotId === 'hero-primary-video' && rec.visible !== false) {
            merged['hero-primary-video'] = {
              ...DEFAULT_HERO_VIDEO_RECORD,
              focalPosition: rec.focalPosition,
              objectFit: rec.objectFit,
              altText: rec.altText,
            };
          } else {
            delete merged[rec.slotId];
          }
          return;
        }
        merged[rec.slotId] = rec;
      });

      setPublicAssignments(merged);
    };

    mergePublicAssignments();
    if (Object.keys(cloudMap).length > 0) {
      setAssignmentsLoaded(true);
    }

    const handleAssignmentsEvent = (ev: Event) => mergePublicAssignments(ev);
    window.addEventListener(
      'weekly-ai-tools-assignments-updated',
      handleAssignmentsEvent
    );
    window.addEventListener('storage', handleAssignmentsEvent);

    let active = true;
    let unsubscribe: (() => void) | null = null;

    // 1. Immediate server-cached Firestore snapshot fallback so mobile / restricted connections
    // receive all live media assets without waiting for Firestore WebChannel.
    fetch('/api/section-assignments', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data || !data.assignments || firestoreSynced) return;
        const apiMap = data.assignments as Record<string, SectionAssignmentRecord>;
        if (Object.keys(apiMap).length > 0) {
          cloudMap = apiMap;
          try {
            window.localStorage.setItem(
              PUBLIC_ASSIGNMENTS_CACHE_KEY,
              JSON.stringify(apiMap)
            );
          } catch {}
          mergePublicAssignments();
        }
        setAssignmentsLoaded(true);
      })
      .catch(() => {
        if (active) setAssignmentsLoaded(true);
      });

    // 2. Live Firestore listener (strictly scoped to visible == true) for instant admin publishes
    Promise.all([import('firebase/firestore'), import('./firebasePublic')])
      .then(([{ collection, query, where, limit, onSnapshot }, { publicDb }]) => {
        if (!active) return;
        const publicQuery = query(
          collection(publicDb, 'sectionAssignments'),
          where('visible', '==', true),
          limit(250)
        );

        unsubscribe = onSnapshot(
          publicQuery,
          (snapshot) => {
            if (snapshot.empty && snapshot.metadata?.fromCache && Object.keys(cloudMap).length > 0) {
              return;
            }
            const nextCloud: Record<string, SectionAssignmentRecord> = {};
            snapshot.forEach((docSnap) => {
              const data = docSnap.data() as SectionAssignmentRecord;
              if (data && data.slotId) {
                nextCloud[data.slotId] = data;
              }
            });
            if (Object.keys(nextCloud).length > 0 || !snapshot.metadata?.fromCache) {
              firestoreSynced = true;
              cloudMap = nextCloud;
              try {
                window.localStorage.setItem(
                  PUBLIC_ASSIGNMENTS_CACHE_KEY,
                  JSON.stringify(nextCloud)
                );
              } catch {}
              mergePublicAssignments();
              setAssignmentsLoaded(true);
            }
          },
          (err) => {
            console.warn('Public assignments listener warning:', err);
            if (active) setAssignmentsLoaded(true);
          }
        );
      })
      .catch(() => {
        if (active) setAssignmentsLoaded(true);
      });

    return () => {
      active = false;
      if (unsubscribe) unsubscribe();
      window.removeEventListener(
        'weekly-ai-tools-assignments-updated',
        handleAssignmentsEvent
      );
      window.removeEventListener('storage', handleAssignmentsEvent);
    };
  }, []);

  // Subscribe to Course Access Notifications config (Firestore + server API + local sync)
  useEffect(() => {
    const syncLocalNotifications = () => {
      const updated = loadInitialCourseNotificationsConfig();
      setCourseNotificationsConfig((prev) =>
        updated.updatedAt >= prev.updatedAt ? updated : prev
      );
    };

    window.addEventListener(
      COURSE_NOTIFICATIONS_UPDATED_EVENT,
      syncLocalNotifications
    );
    window.addEventListener('storage', syncLocalNotifications);

    fetch('/api/course-notifications')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        const { sanitized } = validateCourseNotificationsConfig(data);
        setCourseNotificationsConfig((prev) =>
          sanitized.updatedAt >= prev.updatedAt ? sanitized : prev
        );
      })
      .catch(() => {});

    let active = true;
    let unsubSettings: (() => void) | null = null;

    const cancelDeferred = runWhenInteractiveOrIdle(() => {
      Promise.all([import('firebase/firestore'), import('./firebasePublic')])
        .then(([{ doc, onSnapshot }, { publicDb }]) => {
          if (!active) return;
          const settingsDocRef = doc(
            publicDb,
            'siteSettings',
            COURSE_NOTIFICATIONS_DOC_ID
          );
          unsubSettings = onSnapshot(
            settingsDocRef,
            (snap) => {
              if (!snap.exists()) return;
              const raw = snap.data();
              const updatedMs =
                raw?.updatedAt && typeof raw.updatedAt.toMillis === 'function'
                  ? raw.updatedAt.toMillis()
                  : typeof raw?.updatedAt === 'number'
                    ? raw.updatedAt
                    : Date.now();
              const { sanitized } = validateCourseNotificationsConfig({
                ...raw,
                updatedAt: updatedMs,
              });
              setCourseNotificationsConfig((prev) =>
                sanitized.updatedAt >= prev.updatedAt ? sanitized : prev
              );
            },
            (err) => {
              console.warn('Public course notifications listener warning:', err);
            }
          );
        })
        .catch(() => {});
    }, 5000);

    return () => {
      active = false;
      cancelDeferred();
      if (unsubSettings) unsubSettings();
      window.removeEventListener(
        COURSE_NOTIFICATIONS_UPDATED_EVENT,
        syncLocalNotifications
      );
      window.removeEventListener('storage', syncLocalNotifications);
    };
  }, []);

  // Subscribe to editable Landing Page Copy overrides (Firestore + server API + local sync)
  useEffect(() => {
    const syncLocalCopy = () => {
      const updated = loadInitialLandingCopyPayload();
      setLandingCopyPayload((prev) =>
        updated.updatedAt >= prev.updatedAt ? updated : prev
      );
    };

    window.addEventListener(LANDING_COPY_UPDATED_EVENT, syncLocalCopy);
    window.addEventListener('storage', syncLocalCopy);

    fetch('/api/landing-copy')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        const { sanitized } = validateLandingCopyPayload(data);
        setLandingCopyPayload((prev) =>
          sanitized.updatedAt >= prev.updatedAt ? sanitized : prev
        );
      })
      .catch(() => {});

    let active = true;
    let unsubCopy: (() => void) | null = null;

    const cancelDeferred = runWhenInteractiveOrIdle(() => {
      Promise.all([import('firebase/firestore'), import('./firebasePublic')])
        .then(([{ collection, query, where, limit, onSnapshot }, { publicDb }]) => {
          if (!active) return;
          const copyQuery = query(
            collection(publicDb, 'landingCopyOverrides'),
            where('isPublic', '==', true),
            limit(250)
          );
          unsubCopy = onSnapshot(
            copyQuery,
            (snapshot) => {
              if (snapshot.empty) return;
              const rawOverrides: LandingCopyOverrides = {};
              let latestMs = 0;
              snapshot.forEach((docSnap) => {
                const data = docSnap.data() as {
                  fieldKey?: string;
                  value?: string;
                  updatedAt?: { toMillis?: () => number } | number;
                };
                if (
                  typeof data?.fieldKey === 'string' &&
                  typeof data?.value === 'string'
                ) {
                  rawOverrides[data.fieldKey] = data.value;
                }
                const ts =
                  data?.updatedAt &&
                  typeof data.updatedAt === 'object' &&
                  typeof data.updatedAt.toMillis === 'function'
                    ? data.updatedAt.toMillis()
                    : typeof data?.updatedAt === 'number'
                      ? data.updatedAt
                      : 0;
                if (ts > latestMs) latestMs = ts;
              });
              const sanitizedOverrides = sanitizeLandingCopyOverrides(rawOverrides);
              setLandingCopyPayload((prev) =>
                latestMs >= prev.updatedAt
                  ? { overrides: sanitizedOverrides, updatedAt: latestMs }
                  : prev
              );
            },
            (err) => {
              console.warn('Public landing copy listener warning:', err);
            }
          );
        })
        .catch(() => {});
    }, 5000);

    return () => {
      active = false;
      cancelDeferred();
      if (unsubCopy) unsubCopy();
      window.removeEventListener(LANDING_COPY_UPDATED_EVENT, syncLocalCopy);
      window.removeEventListener('storage', syncLocalCopy);
    };
  }, []);

  // Subscribe to Page Builder layout & custom sections (Firestore + server API + local sync)
  useEffect(() => {
    const syncLocalLayout = (event?: Event) => {
      if (
        event instanceof StorageEvent &&
        event.key !== PAGE_LAYOUT_LOCAL_STORAGE_KEY
      ) {
        return;
      }
      const updated = loadInitialPageLayoutPayload();
      setPageLayoutPayload((prev) =>
        updated.updatedAt >= prev.updatedAt ? updated : prev
      );
    };

    window.addEventListener(PAGE_LAYOUT_UPDATED_EVENT, syncLocalLayout);
    window.addEventListener('storage', syncLocalLayout);

    fetch('/api/page-layout')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        const { sanitized } = validatePageLayoutPayload(data);
        setPageLayoutPayload((prev) =>
          sanitized.updatedAt >= prev.updatedAt ? sanitized : prev
        );
      })
      .catch(() => {});

    let active = true;
    let unsubLayout: (() => void) | null = null;

    const cancelDeferred = runWhenInteractiveOrIdle(() => {
      Promise.all([import('firebase/firestore'), import('./firebasePublic')])
        .then(([{ collection, query, where, limit, onSnapshot }, { publicDb }]) => {
          if (!active) return;
          const layoutQuery = query(
            collection(publicDb, 'pageBuilderSections'),
            where('isPublic', '==', true),
            limit(60)
          );
          unsubLayout = onSnapshot(
            layoutQuery,
            (snapshot) => {
              if (snapshot.empty) return;
              const rawSections: PageSectionConfig[] = [];
              let latestMs = 0;
              snapshot.forEach((docSnap) => {
                const data = docSnap.data() as Omit<PageSectionConfig, 'updatedAt'> & {
                  updatedAt?: { toMillis?: () => number } | number;
                };
                if (!data || !data.sectionId) return;
                const ts =
                  data.updatedAt &&
                  typeof data.updatedAt === 'object' &&
                  typeof data.updatedAt.toMillis === 'function'
                    ? data.updatedAt.toMillis()
                    : typeof data.updatedAt === 'number'
                      ? data.updatedAt
                      : 0;
                if (ts > latestMs) latestMs = ts;
                rawSections.push({
                  ...data,
                  updatedAt: ts || undefined,
                });
              });
              const validated = validatePageLayoutPayload({
                sections: rawSections,
                updatedAt: latestMs || Date.now(),
              }).sanitized;
              setPageLayoutPayload((prev) =>
                validated.updatedAt >= prev.updatedAt ? validated : prev
              );
            },
            (err) => {
              console.warn('Public page layout listener warning:', err);
            }
          );
        })
        .catch(() => {});
    }, 5000);

    return () => {
      active = false;
      cancelDeferred();
      if (unsubLayout) unsubLayout();
      window.removeEventListener(PAGE_LAYOUT_UPDATED_EVENT, syncLocalLayout);
      window.removeEventListener('storage', syncLocalLayout);
    };
  }, []);

  // Subscribe to published Section 2 sales letter document (Firestore + server API + local sync)
  useEffect(() => {
    const syncLocalSection2 = (event?: Event) => {
      if (
        event instanceof StorageEvent &&
        event.key !== SECTION2_SALES_LETTER_STORAGE_KEY
      ) {
        return;
      }
      try {
        const raw = window.localStorage.getItem(
          SECTION2_SALES_LETTER_STORAGE_KEY
        );
        if (!raw) return;
        const parsed = sanitizeSection2SalesLetterDocument(JSON.parse(raw));
        setSection2SalesLetter((prev) =>
          parsed.updatedAt >= (prev?.updatedAt ?? 0) ? parsed : prev
        );
      } catch {
        // ignore malformed local cache
      }
    };

    window.addEventListener(
      SECTION2_SALES_LETTER_UPDATED_EVENT,
      syncLocalSection2
    );
    window.addEventListener('storage', syncLocalSection2);

    fetch('/api/section2-sales-letter')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || !data.saved || !data.document) return;
        const { sanitized } = validateSection2SalesLetterDocument(data.document);
        setSection2SalesLetter((prev) =>
          sanitized.updatedAt >= (prev?.updatedAt ?? 0) ? sanitized : prev
        );
      })
      .catch(() => {});

    let active = true;
    let unsubSection2: (() => void) | null = null;

    const cancelDeferred = runWhenInteractiveOrIdle(() => {
      Promise.all([import('firebase/firestore'), import('./firebasePublic')])
        .then(([{ collection, limit, onSnapshot, query, where }, { publicDb }]) => {
          if (!active) return;
          const docQuery = query(
            collection(publicDb, 'salesLetterDocuments'),
            where('docId', '==', SECTION2_SALES_LETTER_DOC_ID),
            where('isPublic', '==', true),
            limit(1)
          );
          unsubSection2 = onSnapshot(
            docQuery,
            (snapshot) => {
              if (snapshot.empty) return;
              const snap = snapshot.docs[0];
              const raw = snap.data() as Record<string, unknown>;
              const ts =
                raw?.updatedAt &&
                typeof (raw.updatedAt as { toMillis?: () => number })
                  .toMillis === 'function'
                  ? (raw.updatedAt as { toMillis: () => number }).toMillis()
                  : typeof raw?.updatedAt === 'number'
                    ? (raw.updatedAt as number)
                    : Date.now();
              const { sanitized } = validateSection2SalesLetterDocument({
                ...raw,
                updatedAt: ts,
              });
              setSection2SalesLetter((prev) =>
                sanitized.updatedAt >= (prev?.updatedAt ?? 0) ? sanitized : prev
              );
            },
            (err) => {
              console.warn('Public Section 2 sales letter listener warning:', err);
            }
          );
        })
        .catch(() => {});
    }, 5000);

    return () => {
      active = false;
      cancelDeferred();
      if (unsubSection2) unsubSection2();
      window.removeEventListener(
        SECTION2_SALES_LETTER_UPDATED_EVENT,
        syncLocalSection2
      );
      window.removeEventListener('storage', syncLocalSection2);
    };
  }, []);

  // Subscribe to published Visual Editor styling & media presentation metadata
  useEffect(() => {
    const syncLocalVisualMeta = (event?: Event) => {
      if (
        event instanceof StorageEvent &&
        event.key !== VISUAL_EDITOR_PUBLISHED_LOCAL_KEY
      ) {
        return;
      }
      try {
        const raw = window.localStorage.getItem(
          VISUAL_EDITOR_PUBLISHED_LOCAL_KEY
        );
        if (!raw) return;
        const parsed = sanitizeVisualEditorMeta(JSON.parse(raw));
        setVisualEditorMeta((prev) =>
          parsed.updatedAt >= prev.updatedAt ? parsed : prev
        );
      } catch {}
    };

    window.addEventListener(VISUAL_EDITOR_UPDATED_EVENT, syncLocalVisualMeta);
    window.addEventListener('storage', syncLocalVisualMeta);

    fetch('/api/visual-editor/published')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        const parsed = sanitizeVisualEditorMeta(data);
        setVisualEditorMeta((prev) =>
          parsed.updatedAt >= prev.updatedAt ? parsed : prev
        );
      })
      .catch(() => {});

    let active = true;
    let unsubMeta: (() => void) | null = null;

    const cancelDeferred = runWhenInteractiveOrIdle(() => {
      Promise.all([import('firebase/firestore'), import('./firebasePublic')])
        .then(([{ doc, onSnapshot }, { publicDb }]) => {
          if (!active) return;
          const docRef = doc(
            publicDb,
            'visualEditorDocs',
            VISUAL_EDITOR_PUBLISHED_DOC_ID
          );
          unsubMeta = onSnapshot(
            docRef,
            (snap) => {
              if (!snap.exists()) return;
              const raw = snap.data() as Record<string, unknown>;
              const ts =
                raw?.updatedAt &&
                typeof (raw.updatedAt as { toMillis?: () => number })
                  .toMillis === 'function'
                  ? (raw.updatedAt as { toMillis: () => number }).toMillis()
                  : typeof raw?.updatedAt === 'number'
                    ? (raw.updatedAt as number)
                    : Date.now();
              const parsed = sanitizeVisualEditorMeta({
                ...raw,
                updatedAt: ts,
              });
              setVisualEditorMeta((prev) =>
                parsed.updatedAt >= prev.updatedAt ? parsed : prev
              );
            },
            (err) => {
              console.warn('Public visual editor meta listener warning:', err);
            }
          );
        })
        .catch(() => {});
    }, 5000);

    return () => {
      active = false;
      cancelDeferred();
      if (unsubMeta) unsubMeta();
      window.removeEventListener(
        VISUAL_EDITOR_UPDATED_EVENT,
        syncLocalVisualMeta
      );
      window.removeEventListener('storage', syncLocalVisualMeta);
    };
  }, []);

  const heroOffer = useMemo(
    () =>
      resolveHeroOfferPresentation(
        heroOfferConfig,
        nowMs,
        visitorExpiryTimestampMs,
        offerLifecycleMeta
      ),
    [heroOfferConfig, nowMs, visitorExpiryTimestampMs, offerLifecycleMeta]
  );
  const formattedPrice = heroOffer.formattedActivePrice;
  const whatsAppUrl = heroOffer.whatsAppUrl;
  const heroOfferRef = useRef(heroOffer);
  heroOfferRef.current = heroOffer;

  const resolvedLiveSection2 = useMemo(
    () =>
      section2SalesLetter ||
      createDefaultSection2SalesLetter({
        assignments: publicAssignments,
      }),
    [section2SalesLetter, publicAssignments]
  );

  // Countdown sections have been removed from the website, so do not auto-pop expired-countdown modals on entry.

  const handleDismissRecoveryModal = useCallback(() => {
    setRecoveryModalOpen(false);
    setRecoveryErrorMessage(null);
    const sessionKey = visitorId || 'default';
    try {
      window.sessionStorage.setItem(
        `${EXPIRY_POPUP_DISMISSED_PREFIX}${sessionKey}`,
        '1'
      );
    } catch {}
  }, [visitorId]);

  const handleOpenRecoveryModal = useCallback(() => {
    setRecoveryErrorMessage(null);
    setRecoveryModalOpen(true);
  }, []);

  const handleClaimRecovery = useCallback(async () => {
    if (recoveryClaimInFlightRef.current) return;
    recoveryClaimInFlightRef.current = true;
    setIsClaimingRecovery(true);
    setRecoveryErrorMessage(null);

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      };
      try {
        const savedToken = window.localStorage.getItem(
          SIGNED_OFFER_TOKEN_STORAGE_KEY
        );
        if (savedToken) {
          headers['X-Offer-Token'] = savedToken;
        }
      } catch {}
      if (firebaseTokenRef.current) {
        headers['X-Firebase-Token'] = firebaseTokenRef.current;
      }

      const response = await fetch('/api/offer-session/recover', {
        method: 'POST',
        credentials: 'include',
        headers,
      });
      const payload = (await response.json()) as {
        activated?: boolean;
        error?: string;
        offerSession?: ServerOfferSessionPayload;
      };

      if (payload.offerSession) {
        applyServerOfferSession(payload.offerSession);
      }

      if (response.ok && payload.activated) {
        setRecoveryModalOpen(false);
        return;
      }

      setRecoveryErrorMessage(
        payload.error ||
          'Your one-time recovery opportunity could not be activated right now.'
      );
    } catch {
      setRecoveryErrorMessage(
        'Network error while activating your last-chance offer. Please try again.'
      );
    } finally {
      recoveryClaimInFlightRef.current = false;
      setIsClaimingRecovery(false);
    }
  }, [applyServerOfferSession]);

  const handleInitiateCheckout = useCallback(
    async (source: string, explicitPriceOverride?: number) => {
      const currentOffer = heroOfferRef.current;
      const requestedPrice =
        typeof explicitPriceOverride === 'number'
          ? explicitPriceOverride
          : currentOffer.activePrice;

      setCheckoutModal({ status: 'loading', source });

      try {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        };
        try {
          const savedToken = window.localStorage.getItem(
            SIGNED_OFFER_TOKEN_STORAGE_KEY
          );
          if (savedToken) {
            headers['X-Offer-Token'] = savedToken;
          }
        } catch {}
        if (firebaseTokenRef.current) {
          headers['X-Firebase-Token'] = firebaseTokenRef.current;
        }

        const response = await fetch('/api/checkout/initiate', {
          method: 'POST',
          credentials: 'include',
          headers,
          body: JSON.stringify({
            requestedPrice,
            source,
          }),
        });

        const payload = await response.json();

        if (payload.offerSession) {
          applyServerOfferSession(payload.offerSession);
        }

        if (response.ok && payload.allowed) {
          setCheckoutModal({
            status: 'verified',
            source,
            authorizedPrice: payload.authorizedPrice,
            formattedAuthorizedPrice: payload.formattedAuthorizedPrice,
            offerStatus: payload.offerStatus,
            checkoutRef: payload.checkoutRef,
            lockExpiresAtMs: payload.lockExpiresAtMs,
            whatsAppUrl: payload.whatsAppUrl,
          });
          return;
        }

        if (response.status === 409 && payload.allowed === false) {
          if (payload.code === 'ALREADY_PURCHASED') {
            setCheckoutModal({
              status: 'already_purchased',
              source,
              message:
                payload.error ||
                'Your Weekly AI Tools membership payment has already been confirmed.',
              formattedAuthorizedPrice: payload.formattedAuthorizedPrice,
              whatsAppUrl: heroOfferRef.current.whatsAppUrl,
            });
            return;
          }

          setCheckoutModal({
            status: 'expired_blocked',
            source,
            message:
              payload.error ||
              'YOUR EARLY ACCESS OFFER HAS ENDED. Please proceed with the current regular membership rate.',
            requestedPrice: payload.requestedPrice ?? requestedPrice,
            authorizedPrice: payload.authorizedPrice,
            formattedAuthorizedPrice: payload.formattedAuthorizedPrice,
            canClaimRecovery: Boolean(payload.offerSession?.canRecover),
          });
          return;
        }

        setCheckoutModal({
          status: 'error',
          source,
          message:
            payload.error ||
            'We could not verify your membership offer right now. Please try again.',
        });
      } catch {
        setCheckoutModal({
          status: 'error',
          source,
          message:
            'Network error while verifying your current membership rate. Please check your connection and try again.',
        });
      }
    },
    [applyServerOfferSession]
  );

  const handleNavigateAdmin = useCallback(() => {
    navigateTo('/admin');
  }, []);

  const handleNavigateVisualEditor = useCallback(() => {
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', '/?edit=1');
    }
    setRoutePath('/');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleCommitVisualPublished = useCallback(
    (snapshot: {
      copyOverrides: LandingCopyOverrides;
      pageSections: PageSectionConfig[];
      section2SalesLetter: Section2SalesLetterDocument;
      assignments: Record<string, SectionAssignmentRecord>;
      visualMeta: VisualEditorMeta;
    }) => {
      const ts = snapshot.visualMeta.updatedAt || Date.now();
      setLandingCopyPayload({
        overrides: snapshot.copyOverrides,
        updatedAt: ts,
      });
      setPageLayoutPayload({
        sections: snapshot.pageSections,
        updatedAt: ts,
      });
      setSection2SalesLetter(snapshot.section2SalesLetter);
      setPublicAssignments(snapshot.assignments);
      setVisualEditorMeta(snapshot.visualMeta);
    },
    []
  );

  // Protected Admin Route (/admin) — strictly separated from public landing page (kept after all hooks)
  if (routePath.startsWith('/admin')) {
    return (
      <ErrorBoundary>
        <Suspense
          fallback={
            <div className="min-h-screen bg-[#0D1020] text-[#F5F6F8] flex items-center justify-center px-6">
              <div className="flex flex-col items-center gap-3 text-center">
                <div className="h-9 w-9 rounded-full border-2 border-[#C8F542] border-t-transparent animate-spin" />
                <p className="text-sm font-medium text-[#9BA3B8]">
                  Loading Admin Dashboard...
                </p>
              </div>
            </div>
          }
        >
          <AdminDashboard
            onNavigatePublic={() => navigateTo('/')}
            onNavigateVisualEditor={handleNavigateVisualEditor}
          />
        </Suspense>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <VisualEditorProvider
        liveCopyOverrides={landingCopyPayload.overrides}
        livePageSections={pageLayoutPayload.sections}
        liveSection2SalesLetter={resolvedLiveSection2}
        liveAssignments={publicAssignments}
        liveVisualMeta={visualEditorMeta}
        onCommitPublished={handleCommitVisualPublished}
      >
        <LandingPageContent
          heroOffer={heroOffer}
          formattedPrice={formattedPrice}
          whatsAppUrl={whatsAppUrl}
          heroOfferConfig={heroOfferConfig}
          offerLifecycleMeta={offerLifecycleMeta}
          visitorExpiryTimestampMs={visitorExpiryTimestampMs}
          serverClockOffsetMs={serverClockOffsetMs}
          courseNotificationsConfig={courseNotificationsConfig}
          assignmentsLoaded={assignmentsLoaded}
          openFaqId={openFaqId}
          setOpenFaqId={setOpenFaqId}
          recoveryModalOpen={recoveryModalOpen}
          isClaimingRecovery={isClaimingRecovery}
          recoveryErrorMessage={recoveryErrorMessage}
          handleDismissRecoveryModal={handleDismissRecoveryModal}
          handleOpenRecoveryModal={handleOpenRecoveryModal}
          handleClaimRecovery={handleClaimRecovery}
          checkoutModal={checkoutModal}
          setCheckoutModal={setCheckoutModal}
          handleInitiateCheckout={handleInitiateCheckout}
          handleNavigateAdmin={handleNavigateAdmin}
        />
      </VisualEditorProvider>
    </ErrorBoundary>
  );
}

interface LandingPageContentProps {
  heroOffer: ReturnType<typeof resolveHeroOfferPresentation>;
  formattedPrice: string;
  whatsAppUrl: string;
  heroOfferConfig: HeroOfferConfig;
  offerLifecycleMeta?: OfferLifecycleMeta;
  visitorExpiryTimestampMs: number | null;
  serverClockOffsetMs: number;
  courseNotificationsConfig: CourseNotificationsConfig;
  assignmentsLoaded: boolean;
  openFaqId: string | null;
  setOpenFaqId: React.Dispatch<React.SetStateAction<string | null>>;
  recoveryModalOpen: boolean;
  isClaimingRecovery: boolean;
  recoveryErrorMessage: string | null;
  handleDismissRecoveryModal: () => void;
  handleOpenRecoveryModal: () => void;
  handleClaimRecovery: () => void;
  checkoutModal: CheckoutModalState;
  setCheckoutModal: React.Dispatch<React.SetStateAction<CheckoutModalState>>;
  handleInitiateCheckout: (source: string, explicitPriceOverride?: number) => void;
  handleNavigateAdmin: () => void;
}

const LandingPageContent: React.FC<LandingPageContentProps> = ({
  heroOffer,
  formattedPrice,
  whatsAppUrl,
  heroOfferConfig,
  offerLifecycleMeta,
  visitorExpiryTimestampMs,
  serverClockOffsetMs,
  courseNotificationsConfig,
  assignmentsLoaded,
  openFaqId,
  setOpenFaqId,
  recoveryModalOpen,
  isClaimingRecovery,
  recoveryErrorMessage,
  handleDismissRecoveryModal,
  handleOpenRecoveryModal,
  handleClaimRecovery,
  checkoutModal,
  setCheckoutModal,
  handleInitiateCheckout,
  handleNavigateAdmin,
}) => {
  const ve = useVisualEditor();
  const isActivelyEditing = ve.isActivelyEditing;
  const activeAssignments = ve.activeAssignments;
  const activeSection2 = ve.activeSection2SalesLetter;

  const landingCopy = useMemo(
    () => resolveLandingCopy(ve.activeCopyOverrides),
    [ve.activeCopyOverrides]
  );

  const visibleSections = useMemo(() => {
    const resolved = resolvePageSections(ve.activePageSections);
    return isActivelyEditing
      ? resolved
      : resolved.filter((sec) => sec.visible !== false);
  }, [ve.activePageSections, isActivelyEditing]);

  const visibleSectionIdSet = useMemo(
    () => new Set(visibleSections.map((sec) => sec.sectionId)),
    [visibleSections]
  );

  const visibleHeaderCopy = useMemo(
    () => ({
      ...landingCopy.header,
      navLinks: landingCopy.header.navLinks.filter(
        (link) =>
          !link.href.startsWith('#') ||
          visibleSectionIdSet.has(link.href.slice(1))
      ),
    }),
    [landingCopy.header, visibleSectionIdSet]
  );

  // Dynamic multi-asset proof items added in the Admin Dashboard
  const dynamicFeedbackRecords = useMemo(
    () =>
      Object.values(activeAssignments)
        .filter(
          (rec) =>
            rec.slotId.startsWith('proof-feedback-extra-') &&
            rec.visible &&
            rec.assignedAssetId &&
            rec.secureUrl
        )
        .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0)),
    [activeAssignments]
  );

  const dynamicCreationRecords = useMemo(
    () =>
      Object.values(activeAssignments)
        .filter(
          (rec) =>
            rec.slotId.startsWith('proof-creation-extra-') &&
            rec.visible &&
            rec.assignedAssetId &&
            rec.secureUrl
        )
        .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0)),
    [activeAssignments]
  );

  const dynamicScreenshotRecords = useMemo(
    () =>
      Object.values(activeAssignments)
        .filter(
          (rec) =>
            rec.slotId.startsWith('proof-telegram-screenshot-extra-') &&
            rec.visible &&
            rec.assignedAssetId &&
            rec.secureUrl
        )
        .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0)),
    [activeAssignments]
  );

  const dynamicStudentCreationRecords = useMemo(
    () =>
      Object.values(activeAssignments)
        .filter(
          (rec) =>
            rec.slotId.startsWith('student-creation-extra-') &&
            rec.visible &&
            rec.assignedAssetId &&
            rec.secureUrl
        )
        .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0)),
    [activeAssignments]
  );

  const liveProofCounts = useMemo(() => {
    const isLive = (slotId: string) => {
      const rec = activeAssignments[slotId];
      return Boolean(
        rec && rec.visible !== false && rec.assignedAssetId && rec.secureUrl
      );
    };
    const creations =
      [
        'student-creation-1',
        'student-creation-2',
        'student-creation-3',
        'student-creation-4',
      ].filter(isLive).length + dynamicStudentCreationRecords.length;
    const testimonials =
      [
        'proof-feedback-1',
        'proof-feedback-2',
        'proof-experience-1',
        'proof-experience-2',
      ].filter(isLive).length + dynamicFeedbackRecords.length;
    const telegram =
      [
        'proof-telegram-screenshot-1',
        'proof-telegram-screenshot-2',
        'proof-telegram-screenshot-3',
      ].filter(isLive).length + dynamicScreenshotRecords.length;
    return { creations, testimonials, telegram };
  }, [
    activeAssignments,
    dynamicStudentCreationRecords.length,
    dynamicFeedbackRecords.length,
    dynamicScreenshotRecords.length,
  ]);

  const syncedFaqItems = useMemo(
    () =>
      landingCopy.faq.items.map((item) => ({
        ...item,
        question: isActivelyEditing
          ? item.question
          : item.question
              .replace(/\{PRICE\}/g, formattedPrice)
              .replace(/₦2,000/g, formattedPrice),
        answer: isActivelyEditing
          ? item.answer
          : item.answer
              .replace(/\{PRICE\}/g, formattedPrice)
              .replace(/₦2,000/g, formattedPrice),
      })),
    [landingCopy.faq.items, formattedPrice, isActivelyEditing]
  );

  const handleToggleFaq = useCallback(
    (id: string) => {
      setOpenFaqId((prev) => toggleFaqItem(prev, id));
    },
    [setOpenFaqId]
  );

  const scrollToSection = useCallback((sectionId: string) => {
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  }, []);

  const resolveSlotAssignment = (
    primarySlotId: string,
    fallbackSlotId?: string
  ): SectionAssignmentRecord | undefined => {
    const primary = activeAssignments[primarySlotId];
    if (primary && primary.visible && primary.assignedAssetId && primary.secureUrl) {
      return primary;
    }
    if (fallbackSlotId) {
      const fallback = activeAssignments[fallbackSlotId];
      if (
        fallback &&
        fallback.visible &&
        fallback.assignedAssetId &&
        fallback.secureUrl
      ) {
        return fallback;
      }
    }
    return primary;
  };

  const renderSectionBlocks = (
    sec: PageSectionConfig,
    placement: 'top' | 'bottom'
  ): React.ReactNode => {
    const matchingBlocks = (sec.blocks || []).filter(
      (b) => b.placement === placement
    );
    if (matchingBlocks.length === 0) return null;
    return (
      <DynamicBlocksRenderer
        sectionId={sec.sectionId}
        blocks={matchingBlocks}
        palette={sec.palette}
        whatsAppUrl={whatsAppUrl}
        offer={heroOffer}
        deadlineMs={visitorExpiryTimestampMs}
        serverClockOffsetMs={serverClockOffsetMs}
        onOpenRecoveryModal={handleOpenRecoveryModal}
      />
    );
  };

  const handleAddFaqQuestion = () => {
    for (const num of [7, 8, 9, 10]) {
      const qKey = `faq_${num}_question`;
      const aKey = `faq_${num}_answer`;
      if (!(ve.activeCopyOverrides[qKey] || '').trim()) {
        ve.updateCopyField(qKey, 'New Frequently Asked Question?', true);
        ve.updateCopyField(
          aKey,
          'Click here to write your clear, helpful answer for visitors.',
          false
        );
        return;
      }
    }
  };

  const canAddMoreFaqs = [7, 8, 9, 10].some(
    (num) => !(ve.activeCopyOverrides[`faq_${num}_question`] || '').trim()
  );

  const renderPageSection = (sec: PageSectionConfig): React.ReactNode => {
    if (sec.kind === 'custom') {
      return (
        <CustomPageSection
          section={sec}
          whatsAppUrl={whatsAppUrl}
          offer={heroOffer}
          deadlineMs={visitorExpiryTimestampMs}
          serverClockOffsetMs={serverClockOffsetMs}
          onOpenRecoveryModal={handleOpenRecoveryModal}
        />
      );
    }

    const topBlocks = renderSectionBlocks(sec, 'top');
    const bottomBlocks = renderSectionBlocks(sec, 'bottom');
    const { hidden, isPaletteCustom, paletteStyle, paddingClass } =
      getBuiltInSectionStyling(sec);

    switch (sec.sectionId) {
      case 'hero': {
        const useEditableHeroSub =
          isActivelyEditing ||
          Boolean(ve.activeTextStyles.hero_subheadline) ||
          /[*_={]/.test(landingCopy.hero.subheadline);

        return (
          <section
            id="hero"
            data-section-id="hero"
            data-palette-custom={isPaletteCustom ? 'true' : undefined}
            style={paletteStyle as React.CSSProperties | undefined}
            className={`relative overflow-hidden pt-7 pb-14 sm:pt-14 sm:pb-24 bg-[#101323] border-b border-[#F5F6F8]/10 ${paddingClass}`}
          >
            {topBlocks && (
              <div className="mx-auto max-w-6xl px-5 sm:px-8 lg:px-10 mb-7 sm:mb-9">
                {topBlocks}
              </div>
            )}

            {/* 1. Hero Headline with centered editorial balance and #C8F542 highlight */}
            {!hidden.has('headline') &&
              (isActivelyEditing ||
                landingCopy.hero.headline.trim().length > 0 ||
                landingCopy.hero.headlineHighlight.trim().length > 0) && (
                <div className="mx-auto max-w-3xl px-5 sm:px-8 lg:px-10 text-center">
                  <h1 className="text-[clamp(1.9rem,4.5vw,3.75rem)] font-extrabold tracking-tight leading-[1.08] text-balance">
                    {(isActivelyEditing ||
                      landingCopy.hero.headline.trim().length > 0) && (
                      <span className="block text-[#F5F6F8]">
                        <EditableRichText
                          fieldKey="hero_headline"
                          value={landingCopy.hero.headline}
                          as="span"
                          label="Hero Headline Line 1"
                          accentClassName="text-[#C8F542]"
                          renderReadContent={(txt, defaultNode) => {
                            if (
                              /[*_={]/.test(txt) ||
                              ve.activeTextStyles.hero_headline
                            ) {
                              return defaultNode;
                            }
                            return (
                              <EditorialInlineText
                                segments={tokenizeEditorialEmphasis(
                                  txt,
                                  HERO_EDITORIAL_PRESET.headlineEmphasis
                                )}
                                theme="dark"
                              />
                            );
                          }}
                        />
                      </span>
                    )}
                    {(isActivelyEditing ||
                      landingCopy.hero.headlineHighlight.trim().length > 0) && (
                      <span
                        data-palette-accent="true"
                        className="mt-2 sm:mt-2.5 block text-[#C8F542]"
                      >
                        <EditableRichText
                          fieldKey="hero_headline_highlight"
                          value={landingCopy.hero.headlineHighlight}
                          as="span"
                          label="Hero Highlight Line 2"
                          accentClassName="text-[#C8F542]"
                          renderReadContent={(txt, defaultNode) => {
                            if (
                              /[*_={]/.test(txt) ||
                              ve.activeTextStyles.hero_headline_highlight
                            ) {
                              return defaultNode;
                            }
                            return (
                              <EditorialInlineText
                                segments={tokenizeEditorialEmphasis(
                                  txt,
                                  HERO_EDITORIAL_PRESET.headlineEmphasis
                                )}
                                theme="dark"
                              />
                            );
                          }}
                        />
                      </span>
                    )}
                  </h1>
                </div>
              )}

            {/* 2. Dynamic Cloudinary Hero Video Container */}
            {!hidden.has('video') && (
              <div className="mt-5 sm:mt-8 w-full px-0 sm:mx-auto sm:max-w-5xl sm:px-8 lg:px-10">
                <MediaContainer
                  slotId="hero-primary-video"
                  assignment={
                    activeAssignments['hero-primary-video'] ||
                    DEFAULT_HERO_VIDEO_RECORD
                  }
                  posterAssignment={activeAssignments['hero-poster-image']}
                  label={HERO_COPY.videoPlaceholderLabel}
                  specification={HERO_COPY.videoPlaceholderSpec}
                  aspectRatio="16:9"
                  mediaType="video"
                  accent="lime"
                  edgeToEdgeMobile={true}
                  allowSoundOnEntry={true}
                  blendEdges={true}
                  priority="high"
                  annotation="Click in Visual Edit Mode to replace or adjust Hero Video & Poster"
                />
              </div>
            )}

            {/* 3. Hero Supporting Editorial Statements, Offer Card, and Main CTA */}
            <div className="mt-7 sm:mt-10 mx-auto max-w-2xl px-5 sm:px-8 text-center">
              {!hidden.has('subheadline') &&
                (isActivelyEditing ||
                  landingCopy.hero.subheadline.trim().length > 0) && (
                  <div id="hero-supporting-copy">
                    {useEditableHeroSub ? (
                      <EditableRichText
                        fieldKey="hero_subheadline"
                        value={landingCopy.hero.subheadline}
                        as="p"
                        label="Hero Supporting Copy"
                        className="text-[17px] sm:text-[19px] lg:text-[21px] text-[#C8D0E4] leading-[1.62] text-balance"
                        onAddParagraphAfter={() =>
                          ve.addInlineParagraphBlock(
                            'hero',
                            'hero-after-subheadline',
                            ''
                          )
                        }
                      />
                    ) : (
                      <EditorialStatementStream
                        statements={composeEditorialStatements(
                          landingCopy.hero.subheadline,
                          {
                            idPrefix: 'hero-sub',
                            emphasisRules: HERO_EDITORIAL_PRESET.emphasisRules,
                            curatedOverrides:
                              HERO_EDITORIAL_PRESET.curatedOverrides,
                          }
                        )}
                        theme="dark"
                        size="lg"
                        align="center"
                      />
                    )}
                  </div>
                )}

              <InlineBlocksAnchor
                section={sec}
                afterElementId="hero-after-subheadline"
                whatsAppUrl={whatsAppUrl}
                offer={heroOffer}
                deadlineMs={visitorExpiryTimestampMs}
                serverClockOffsetMs={serverClockOffsetMs}
                onOpenRecoveryModal={handleOpenRecoveryModal}
              />

              {!hidden.has('cta') && (
                <div className="mt-7 sm:mt-9 flex flex-col items-center">
                  <a
                    id="hero-whatsapp-cta"
                    href={heroOffer.whatsAppUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => {
                      if (isActivelyEditing) e.preventDefault();
                    }}
                    className="hero-cta-pulse inline-flex w-full sm:w-auto sm:min-w-[360px] items-center justify-center min-h-[56px] rounded-xl bg-[#C8F542] px-8 py-4 text-sm sm:text-base font-extrabold tracking-wide text-[#101114] hover:bg-[#d4f862] cursor-pointer shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F542]"
                  >
                    <EditableRichText
                      fieldKey="hero_cta_override"
                      value={
                        landingCopy.hero.ctaOverride || heroOffer.ctaButtonText
                      }
                      as="span"
                      label="Hero CTA Button Label"
                      multiline={false}
                      insideInteractive
                    />
                  </a>
                </div>
              )}
            </div>

            {bottomBlocks && (
              <div className="mx-auto max-w-6xl px-5 sm:px-8 lg:px-10 mt-10 sm:mt-12">
                {bottomBlocks}
              </div>
            )}
          </section>
        );
      }

      case 'ai-visual-showcase':
        return (
          <Suspense
            fallback={
              <section
                id="ai-visual-showcase"
                data-section-id="ai-visual-showcase"
                aria-busy="true"
                className="min-h-[540px] bg-white border-b border-[#151515]/10"
              />
            }
          >
            <AiVisualShowcaseSection
              salesLetter={activeSection2}
              assignments={activeAssignments}
              dynamicCreationRecords={dynamicCreationRecords}
              copy={landingCopy.proof.aiCreations}
              sectionConfig={sec}
              topBlocks={topBlocks}
              bottomBlocks={bottomBlocks}
            />
          </Suspense>
        );

      case 'the-problem':
        return (
          <ProblemSectionEditorial
            section={sec}
            landingCopy={landingCopy}
            activeAssignments={activeAssignments}
            assignmentsLoaded={assignmentsLoaded}
            resolveSlotAssignment={resolveSlotAssignment}
            scrollToSection={scrollToSection}
            whatsAppUrl={whatsAppUrl}
            offer={heroOffer}
            deadlineMs={visitorExpiryTimestampMs}
            serverClockOffsetMs={serverClockOffsetMs}
            onOpenRecoveryModal={handleOpenRecoveryModal}
          />
        );

      case 'introducing-weekly-ai-tools':
        return (
          <Suspense
            fallback={
              <section
                id="introducing-weekly-ai-tools"
                data-section-id="introducing-weekly-ai-tools"
                aria-busy="true"
                className="min-h-[540px] bg-[#F4F4EF] border-b border-[#151515]/10"
              />
            }
          >
            <IntroducingSection
              assignments={activeAssignments}
              whatsAppUrl={whatsAppUrl}
              copy={landingCopy.introducing}
              sectionConfig={sec}
              topBlocks={topBlocks}
              bottomBlocks={bottomBlocks}
            />
          </Suspense>
        );

      case 'the-solution':
        return (
          <SolutionSection
            assignments={activeAssignments}
            whatsAppUrl={whatsAppUrl}
            formattedActivePrice={formattedPrice}
            copy={landingCopy.solution}
            sectionConfig={sec}
            topBlocks={topBlocks}
            bottomBlocks={bottomBlocks}
            offer={heroOffer}
            deadlineMs={visitorExpiryTimestampMs}
            serverClockOffsetMs={serverClockOffsetMs}
            onOpenRecoveryModal={handleOpenRecoveryModal}
          />
        );

      case 'student-creations':
        return (
          <Suspense
            fallback={
              <section
                id="student-creations"
                data-section-id="student-creations"
                aria-busy="true"
                className="min-h-[520px] bg-[#141625] border-b border-white/10"
              />
            }
          >
            <StudentCreationsSection
              assignments={activeAssignments}
              dynamicStudentCreationRecords={dynamicStudentCreationRecords}
              copy={landingCopy.studentCreations}
              sectionConfig={sec}
              topBlocks={topBlocks}
              bottomBlocks={bottomBlocks}
              whatsAppUrl={whatsAppUrl}
              offer={heroOffer}
              deadlineMs={visitorExpiryTimestampMs}
              serverClockOffsetMs={serverClockOffsetMs}
              onOpenRecoveryModal={handleOpenRecoveryModal}
            />
          </Suspense>
        );

      case 'student-testimonials':
        return (
          <Suspense
            fallback={
              <section
                id="student-testimonials"
                data-section-id="student-testimonials"
                aria-busy="true"
                className="min-h-[520px] bg-white border-b border-[#151515]/10"
              />
            }
          >
            <StudentTestimonialsSection
              assignments={activeAssignments}
              dynamicFeedbackRecords={dynamicFeedbackRecords}
              copy={landingCopy.proof.studentFeedback}
              sectionConfig={sec}
              topBlocks={topBlocks}
              bottomBlocks={bottomBlocks}
              whatsAppUrl={whatsAppUrl}
              offer={heroOffer}
              deadlineMs={visitorExpiryTimestampMs}
              serverClockOffsetMs={serverClockOffsetMs}
              onOpenRecoveryModal={handleOpenRecoveryModal}
            />
          </Suspense>
        );

      case 'telegram-community-proof':
        return (
          <Suspense
            fallback={
              <section
                id="telegram-community-proof"
                data-section-id="telegram-community-proof"
                aria-busy="true"
                className="min-h-[540px] bg-[#F4F4EF] border-b border-[#151515]/10"
              />
            }
          >
            <TelegramCommunityProofSection
              assignments={activeAssignments}
              dynamicScreenshotRecords={dynamicScreenshotRecords}
              copy={landingCopy.proof.telegramScreenshots}
              sectionConfig={sec}
              topBlocks={topBlocks}
              bottomBlocks={bottomBlocks}
              whatsAppUrl={whatsAppUrl}
              offer={heroOffer}
              deadlineMs={visitorExpiryTimestampMs}
              serverClockOffsetMs={serverClockOffsetMs}
              onOpenRecoveryModal={handleOpenRecoveryModal}
            />
          </Suspense>
        );

      case 'who-its-for':
        return (
          <Suspense
            fallback={
              <section
                id="who-its-for"
                data-section-id="who-its-for"
                aria-busy="true"
                className="min-h-[460px] bg-[#101323] border-b border-[#F5F6F8]/10"
              />
            }
          >
            <WhoItsForSection
              whatsAppUrl={whatsAppUrl}
              copy={landingCopy.whoItsFor}
              sectionConfig={sec}
              topBlocks={topBlocks}
              bottomBlocks={bottomBlocks}
              offer={heroOffer}
              deadlineMs={visitorExpiryTimestampMs}
              serverClockOffsetMs={serverClockOffsetMs}
              onOpenRecoveryModal={handleOpenRecoveryModal}
            />
          </Suspense>
        );

      case 'what-members-receive':
        return (
          <Suspense
            fallback={
              <section
                id="what-members-receive"
                data-section-id="what-members-receive"
                aria-busy="true"
                className="min-h-[560px] bg-[#0C0E1B] border-b border-white/10"
              />
            }
          >
            <WhatMembersReceiveSection
              copy={landingCopy.pricing}
              sectionConfig={sec}
              topBlocks={topBlocks}
              bottomBlocks={bottomBlocks}
              whatsAppUrl={whatsAppUrl}
              offer={heroOffer}
              deadlineMs={visitorExpiryTimestampMs}
              serverClockOffsetMs={serverClockOffsetMs}
              onOpenRecoveryModal={handleOpenRecoveryModal}
            />
          </Suspense>
        );

      case 'pricing-and-offer':
        return (
          <Suspense
            fallback={
              <section
                id="pricing-and-offer"
                data-section-id="pricing-and-offer"
                aria-busy="true"
                className="min-h-[600px] bg-[#101114] border-b border-white/10"
              />
            }
          >
            <PricingSection
              offer={heroOffer}
              deadlineMs={visitorExpiryTimestampMs}
              serverClockOffsetMs={serverClockOffsetMs}
              onOpenRecoveryModal={handleOpenRecoveryModal}
              copy={landingCopy.pricing}
              sectionConfig={sec}
              topBlocks={topBlocks}
              bottomBlocks={bottomBlocks}
            />
          </Suspense>
        );

      case 'faq':
        return (
          <section
            id="faq"
            data-section-id="faq"
            data-palette-custom={isPaletteCustom ? 'true' : undefined}
            style={paletteStyle as React.CSSProperties | undefined}
            className={`scroll-mt-16 sm:scroll-mt-20 py-16 sm:py-24 bg-[#101323] border-b border-[#F5F6F8]/10 ${paddingClass}`}
          >
            {topBlocks && (
              <div className="mx-auto max-w-6xl px-5 sm:px-8 lg:px-10 mb-8 sm:mb-10">
                {topBlocks}
              </div>
            )}
            <div className="mx-auto max-w-4xl px-5 sm:px-8 lg:px-10">
              {!hidden.has('header') &&
                (isActivelyEditing ||
                  landingCopy.faq.kicker.trim().length > 0 ||
                  landingCopy.faq.headline.trim().length > 0 ||
                  landingCopy.faq.subheadline.trim().length > 0) && (
                  <div className="max-w-2xl mb-10">
                    <EditableRichText
                      fieldKey="faq_kicker"
                      value={landingCopy.faq.kicker}
                      as="p"
                      label="FAQ Kicker"
                      multiline={false}
                      className="text-xs font-mono-num uppercase tracking-wider text-[#C8F542]"
                    />
                    <EditableRichText
                      fieldKey="faq_headline"
                      value={landingCopy.faq.headline}
                      as="h2"
                      label="FAQ Headline"
                      className="mt-3 text-2xl sm:text-4xl font-extrabold tracking-tight text-[#F5F6F8]"
                    />
                    <EditableRichText
                      fieldKey="faq_subheadline"
                      value={landingCopy.faq.subheadline}
                      as="p"
                      label="FAQ Subheadline"
                      className="mt-3 text-base text-[#9BA3B8]"
                    />
                  </div>
                )}

              {!hidden.has('items') && (
                <div className="space-y-3.5">
                  {syncedFaqItems.map((syncedFaqItem, idx) => (
                    <FaqItem
                      key={syncedFaqItem.id}
                      item={syncedFaqItem}
                      index={idx}
                      isOpen={openFaqId === syncedFaqItem.id}
                      onToggle={handleToggleFaq}
                    />
                  ))}

                  {isActivelyEditing && canAddMoreFaqs && (
                    <div className="pt-2 flex justify-center">
                      <button
                        type="button"
                        onClick={handleAddFaqQuestion}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-[#C8F542]/50 bg-[#161A2E] px-4 py-2.5 text-xs font-bold text-[#C8F542] hover:bg-[#C8F542] hover:text-[#101323] transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Add FAQ Question</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              <InlineBlocksAnchor
                section={sec}
                afterElementId="faq-after-items"
                whatsAppUrl={whatsAppUrl}
                offer={heroOffer}
                deadlineMs={visitorExpiryTimestampMs}
                serverClockOffsetMs={serverClockOffsetMs}
                onOpenRecoveryModal={handleOpenRecoveryModal}
              />
            </div>
            {bottomBlocks && (
              <div className="mx-auto max-w-6xl px-5 sm:px-8 lg:px-10 mt-10 sm:mt-12">
                {bottomBlocks}
              </div>
            )}
          </section>
        );

      case 'final-cta': {
        const hasFinalLeftCopy =
          (!hidden.has('kicker') &&
            landingCopy.finalCta.kicker.trim().length > 0) ||
          (!hidden.has('headline') &&
            landingCopy.finalCta.headline.trim().length > 0) ||
          (!hidden.has('subheadline') &&
            landingCopy.finalCta.subheadline.trim().length > 0);
        const hasLiveProofSummary =
          !hidden.has('proofSummary') &&
          (liveProofCounts.creations > 0 ||
            liveProofCounts.testimonials > 0 ||
            liveProofCounts.telegram > 0);
        const showLeftCol = isActivelyEditing
          ? !hidden.has('kicker') ||
            !hidden.has('headline') ||
            !hidden.has('subheadline') ||
            !hidden.has('proofSummary')
          : hasFinalLeftCopy || hasLiveProofSummary;
        const hasFinalCtaBtn =
          isActivelyEditing || landingCopy.finalCta.ctaLabel.trim().length > 0;
        const hasFinalBelowNote =
          isActivelyEditing ||
          landingCopy.finalCta.belowCtaTemplate.trim().length > 0;
        const showRightCol =
          !hidden.has('cta') && (hasFinalCtaBtn || hasFinalBelowNote);
        return (
          <section
            id="final-cta"
            data-section-id="final-cta"
            data-palette-custom={isPaletteCustom ? 'true' : undefined}
            style={paletteStyle as React.CSSProperties | undefined}
            className={`scroll-mt-16 sm:scroll-mt-20 py-16 sm:py-24 bg-[#101323] ${paddingClass}`}
          >
            {topBlocks && (
              <div className="mx-auto max-w-6xl px-5 sm:px-8 lg:px-10 mb-8 sm:mb-10">
                {topBlocks}
              </div>
            )}
            <div className="mx-auto max-w-5xl px-5 sm:px-8 lg:px-10">
              <div className="rounded-3xl bg-[#161A2E] border border-[#C8F542]/40 px-6 py-10 sm:px-12 sm:py-14 lg:px-16 lg:py-16 shadow-2xl">
                <div className="mx-auto max-w-2xl text-center flex flex-col items-center">
                  {showLeftCol && (
                    <div className="w-full">
                      <EditorialSalesText
                        kicker={
                          !hidden.has('kicker')
                            ? landingCopy.finalCta.kicker
                            : undefined
                        }
                        headline={
                          !hidden.has('headline')
                            ? landingCopy.finalCta.headline
                            : undefined
                        }
                        headlineEmphasis={
                          FINAL_CTA_EDITORIAL_PRESET.headlineEmphasis
                        }
                        paragraphs={
                          !hidden.has('subheadline')
                            ? isActivelyEditing
                              ? landingCopy.finalCta.subheadline
                              : landingCopy.finalCta.subheadline
                                  .replace(/\{PRICE\}/g, 'today')
                                  .replace(/₦2,000/g, 'early access')
                            : undefined
                        }
                        emphasisRules={FINAL_CTA_EDITORIAL_PRESET.emphasisRules}
                        curatedOverrides={
                          FINAL_CTA_EDITORIAL_PRESET.curatedOverrides
                        }
                        theme="dark"
                        scale="section"
                        statementSize="lg"
                        align="center"
                        idPrefix="final-cta-copy"
                        editableFields={{
                          kickerKey: !hidden.has('kicker')
                            ? 'final_cta_kicker'
                            : undefined,
                          headlineKey: !hidden.has('headline')
                            ? 'final_cta_headline'
                            : undefined,
                          paragraphKeys: !hidden.has('subheadline')
                            ? ['final_cta_subheadline']
                            : undefined,
                          sectionId: sec.sectionId,
                        }}
                      />

                      {hasLiveProofSummary && (
                        <div className="mt-7 pt-5 border-t border-white/10 flex flex-wrap justify-center gap-x-6 gap-y-2 text-xs font-mono-num text-[#C8F542]">
                          {liveProofCounts.creations > 0 && (
                            <a
                              href="#student-creations"
                              className="hover:underline"
                            >
                              {liveProofCounts.creations} Live Student{' '}
                              {liveProofCounts.creations === 1
                                ? 'Creation'
                                : 'Creations'}
                            </a>
                          )}
                          {liveProofCounts.testimonials > 0 && (
                            <a
                              href="#student-testimonials"
                              className="hover:underline"
                            >
                              {liveProofCounts.testimonials} Published{' '}
                              {liveProofCounts.testimonials === 1
                                ? 'Testimonial'
                                : 'Testimonials'}
                            </a>
                          )}
                          {liveProofCounts.telegram > 0 && (
                            <a
                              href="#telegram-community-proof"
                              className="hover:underline"
                            >
                              {liveProofCounts.telegram} Telegram{' '}
                              {liveProofCounts.telegram === 1
                                ? 'Capture'
                                : 'Captures'}
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {showRightCol && (
                    <div className="mt-8 w-full max-w-sm mx-auto flex flex-col items-center gap-3">
                      {hasFinalCtaBtn && (
                        <a
                          id="final-whatsapp-cta"
                          href={whatsAppUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => {
                            if (isActivelyEditing) e.preventDefault();
                          }}
                          className="flex w-full items-center justify-center gap-2.5 min-h-[54px] rounded-xl bg-[#C8F542] px-6 py-4 text-sm sm:text-base font-extrabold text-[#101323] hover:bg-[#d4f862] transition-colors cursor-pointer shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F542] whitespace-nowrap"
                        >
                          <MessageSquare
                            className="w-4 h-4 shrink-0"
                            aria-hidden="true"
                          />
                          <EditableRichText
                            fieldKey="final_cta_button"
                            value={landingCopy.finalCta.ctaLabel}
                            as="span"
                            label="Final CTA Button Label"
                            multiline={false}
                            insideInteractive
                          />
                          <ArrowUpRight
                            className="w-4 h-4 shrink-0"
                            aria-hidden="true"
                          />
                        </a>
                      )}
                      <EditableRichText
                        fieldKey="final_cta_below_note"
                        value={landingCopy.finalCta.belowCtaTemplate}
                        as="p"
                        label="Final CTA Reassurance Note"
                        multiline={false}
                        className="text-center text-xs font-mono-num text-[#9BA3B8]"
                      />
                    </div>
                  )}
                </div>

                <InlineBlocksAnchor
                  section={sec}
                  afterElementId="final-cta-after-card"
                  whatsAppUrl={whatsAppUrl}
                  offer={heroOffer}
                  deadlineMs={visitorExpiryTimestampMs}
                  serverClockOffsetMs={serverClockOffsetMs}
                  onOpenRecoveryModal={handleOpenRecoveryModal}
                />
              </div>
            </div>
            {bottomBlocks && (
              <div className="mx-auto max-w-6xl px-5 sm:px-8 lg:px-10 mt-10 sm:mt-12">
                {bottomBlocks}
              </div>
            )}
          </section>
        );
      }

      default:
        return null;
    }
  };

  return (
    <div
      data-visual-editing={isActivelyEditing ? 'active' : 'off'}
      className={`min-h-screen overflow-x-clip bg-[#101323] text-[#F5F6F8] flex flex-col ${
        ve.isAdminEligible && ve.isEditMode && !ve.isPreviewMode
          ? 'pt-[74px] sm:pt-12'
          : ''
      }`}
    >
      {/* Top Navigation Bar */}
      <Header
        whatsAppUrl={whatsAppUrl}
        formattedActivePrice={formattedPrice}
        copy={visibleHeaderCopy}
      />

      <main className="flex-1">
        {visibleSections.map((sec, idx) => (
          <SectionArrangementWrapper
            key={sec.sectionId}
            section={sec}
            index={idx}
            total={visibleSections.length}
          >
            {renderPageSection(sec)}
          </SectionArrangementWrapper>
        ))}
      </main>

      {/* Introductory Offer Expired & One-Time Last Chance Recovery Modal (lazy-loaded on demand) */}
      {recoveryModalOpen && heroOffer.canClaimRecovery && (
        <Suspense fallback={null}>
          <ExpiryRecoveryModal
            isOpen={true}
            formattedRegularPrice={heroOffer.formattedFuturePrice}
            formattedIntroPrice={formatNairaPrice(
              offerLifecycleMeta?.snapshotIntroPrice ??
                heroOfferConfig.introductoryPrice
            )}
            recoveryMinutes={heroOffer.recoveryDurationMinutes}
            isClaiming={isClaimingRecovery}
            errorMessage={recoveryErrorMessage}
            onClaimRecovery={handleClaimRecovery}
            onClose={handleDismissRecoveryModal}
          />
        </Suspense>
      )}

      {/* Server-Verified Checkout Pricing Enforcement Modal (lazy-loaded on demand) */}
      {checkoutModal.status !== 'closed' && (
        <Suspense fallback={null}>
          <CheckoutVerificationModal
            state={checkoutModal}
            onClose={() => setCheckoutModal({ status: 'closed' })}
            onConfirmStandardCheckout={(authorizedPrice, source) =>
              handleInitiateCheckout(source, authorizedPrice)
            }
            onClaimRecoveryFromBlocked={() => {
              setCheckoutModal({ status: 'closed' });
              handleOpenRecoveryModal();
            }}
            onRetry={(source) => handleInitiateCheckout(source)}
          />
        </Suspense>
      )}

      {/* Floating Social-Proof Course Access Notification Toast (deferred chunk) */}
      <Suspense fallback={null}>
        <CourseAccessNotificationToast
          config={courseNotificationsConfig}
          paused={
            isActivelyEditing ||
            (recoveryModalOpen && heroOffer.canClaimRecovery) ||
            checkoutModal.status !== 'closed'
          }
        />
      </Suspense>

      {/* Minimal Footer with Protected Admin Portal Link */}
      <Footer
        onNavigateAdmin={handleNavigateAdmin}
        formattedActivePrice={formattedPrice}
        copy={landingCopy.footer}
        navLinks={visibleHeaderCopy.navLinks}
      />

      {/* Admin Visual Website Editor Overlays — only loaded & rendered for authenticated admins */}
      {ve.isAdminEligible && (
        <Suspense fallback={null}>
          <VisualEditorOverlayHost />
        </Suspense>
      )}
    </div>
  );
};

