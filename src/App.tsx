/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, {
  Suspense,
  lazy,
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from 'react';
import { ArrowUpRight, MessageSquare, ArrowDown, Clock } from 'lucide-react';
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
import { RoadblockBackgroundCard } from './components/RoadblockBackgroundCard';
import { SolutionSection } from './components/SolutionSection';
import {
  COURSE_NOTIFICATIONS_DOC_ID,
  COURSE_NOTIFICATIONS_STORAGE_KEY,
  COURSE_NOTIFICATIONS_UPDATED_EVENT,
  CourseNotificationsConfig,
  DEFAULT_COURSE_NOTIFICATIONS_CONFIG,
  validateCourseNotificationsConfig,
} from './utils/courseNotifications';
import { OfferCountdownGrid } from './components/OfferCountdownGrid';
import type { CheckoutModalState } from './components/CheckoutVerificationModal';

// Code-split heavy Admin CMS, below-fold sections, modals, and floating toast
// so initial landing-page JS stays lean and loads rapidly on mobile networks.
const AdminDashboard = lazy(() =>
  import('./components/AdminDashboard').then((m) => ({
    default: m.AdminDashboard,
  }))
);
const ProofSection = lazy(() => import('./components/ProofSection'));
const PricingSection = lazy(() => import('./components/PricingSection'));
const CheckoutVerificationModal = lazy(() =>
  import('./components/CheckoutVerificationModal').then((m) => ({
    default: m.CheckoutVerificationModal,
  }))
);
const ExpiryRecoveryModal = lazy(() =>
  import('./components/ExpiryRecoveryModal').then((m) => ({
    default: m.ExpiryRecoveryModal,
  }))
);
const CourseAccessNotificationToast = lazy(
  () => import('./components/CourseAccessNotificationToast')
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

  const [heroOfferConfig, setHeroOfferConfig] = useState<HeroOfferConfig>(() =>
    loadInitialHeroOfferConfig()
  );

  const [courseNotificationsConfig, setCourseNotificationsConfig] =
    useState<CourseNotificationsConfig>(() =>
      loadInitialCourseNotificationsConfig()
    );

  const [landingCopyPayload, setLandingCopyPayload] =
    useState<LandingCopyPayload>(() => loadInitialLandingCopyPayload());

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
  const autoOpenedModalForVisitorRef = useRef<string | null>(null);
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

  // Subscribe to visible public section assignments from Firestore (deferred until interaction/idle)
  // while immediately rendering cached cloud assignments + local admin overrides on first paint.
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

    const mergePublicAssignments = () => {
      const merged: Record<string, SectionAssignmentRecord> = {
        'hero-primary-video': DEFAULT_HERO_VIDEO_RECORD,
      };

      // Apply Firestore visible assignments
      Object.values(cloudMap).forEach((rec) => {
        if (rec && rec.visible !== false && rec.secureUrl) {
          merged[rec.slotId] = rec;
        }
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

    window.addEventListener(
      'weekly-ai-tools-assignments-updated',
      mergePublicAssignments
    );
    window.addEventListener('storage', mergePublicAssignments);

    let active = true;
    let unsubscribe: (() => void) | null = null;

    const cancelDeferred = runWhenInteractiveOrIdle(() => {
      Promise.all([import('firebase/firestore'), import('./firebasePublic')])
        .then(([{ collection, query, where, limit, onSnapshot }, { publicDb }]) => {
          if (!active) return;
          const publicQuery = query(
            collection(publicDb, 'sectionAssignments'),
            where('visible', '==', true),
            limit(100)
          );

          unsubscribe = onSnapshot(
            publicQuery,
            (snapshot) => {
              const nextCloud: Record<string, SectionAssignmentRecord> = {};
              snapshot.forEach((docSnap) => {
                const data = docSnap.data() as SectionAssignmentRecord;
                if (data && data.slotId) {
                  nextCloud[data.slotId] = data;
                }
              });
              cloudMap = nextCloud;
              try {
                window.localStorage.setItem(
                  PUBLIC_ASSIGNMENTS_CACHE_KEY,
                  JSON.stringify(nextCloud)
                );
              } catch {}
              mergePublicAssignments();
            },
            (err) => {
              console.warn('Public assignments listener warning:', err);
            }
          );
        })
        .catch(() => {});
    }, 5000);

    return () => {
      active = false;
      cancelDeferred();
      if (unsubscribe) unsubscribe();
      window.removeEventListener(
        'weekly-ai-tools-assignments-updated',
        mergePublicAssignments
      );
      window.removeEventListener('storage', mergePublicAssignments);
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

  const landingCopy = useMemo(
    () => resolveLandingCopy(landingCopyPayload.overrides),
    [landingCopyPayload.overrides]
  );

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
  const isLandingRoute = !routePath.startsWith('/admin');
  const heroOfferRef = useRef(heroOffer);
  heroOfferRef.current = heroOffer;

  // Auto-open the Expiry & One-Time Recovery modal when the 3h initial offer expires and recovery is unused
  useEffect(() => {
    if (!isLandingRoute || !heroOffer.canClaimRecovery) return;
    const sessionKey = visitorId || 'default';
    let alreadyDismissed = false;
    try {
      alreadyDismissed =
        window.sessionStorage.getItem(
          `${EXPIRY_POPUP_DISMISSED_PREFIX}${sessionKey}`
        ) === '1';
    } catch {
      alreadyDismissed = false;
    }

    if (
      !alreadyDismissed &&
      autoOpenedModalForVisitorRef.current !== sessionKey
    ) {
      autoOpenedModalForVisitorRef.current = sessionKey;
      setRecoveryErrorMessage(null);
      setRecoveryModalOpen(true);
    }
  }, [isLandingRoute, heroOffer.canClaimRecovery, visitorId]);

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

  // Dynamic multi-asset proof items added in the Admin Dashboard (memoized to avoid re-renders on countdown ticks)
  const dynamicFeedbackRecords = useMemo(
    () =>
      Object.values(publicAssignments)
        .filter(
          (rec) =>
            rec.slotId.startsWith('proof-feedback-extra-') &&
            rec.visible &&
            rec.assignedAssetId &&
            rec.secureUrl
        )
        .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0)),
    [publicAssignments]
  );

  const dynamicCreationRecords = useMemo(
    () =>
      Object.values(publicAssignments)
        .filter(
          (rec) =>
            rec.slotId.startsWith('proof-creation-extra-') &&
            rec.visible &&
            rec.assignedAssetId &&
            rec.secureUrl
        )
        .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0)),
    [publicAssignments]
  );

  const dynamicScreenshotRecords = useMemo(
    () =>
      Object.values(publicAssignments)
        .filter(
          (rec) =>
            rec.slotId.startsWith('proof-telegram-screenshot-extra-') &&
            rec.visible &&
            rec.assignedAssetId &&
            rec.secureUrl
        )
        .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0)),
    [publicAssignments]
  );

  const syncedFaqItems = useMemo(
    () =>
      landingCopy.faq.items.map((item) => ({
        ...item,
        question: item.question
          .replace(/\{PRICE\}/g, formattedPrice)
          .replace(/₦2,000/g, formattedPrice),
        answer: item.answer
          .replace(/\{PRICE\}/g, formattedPrice)
          .replace(/₦2,000/g, formattedPrice),
      })),
    [landingCopy.faq.items, formattedPrice]
  );

  const handleToggleFaq = useCallback((id: string) => {
    setOpenFaqId((prev) => toggleFaqItem(prev, id));
  }, []);

  const handleNavigateAdmin = useCallback(() => {
    navigateTo('/admin');
  }, [navigateTo]);

  const scrollToSection = useCallback((sectionId: string) => {
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  }, []);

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
          <AdminDashboard onNavigatePublic={() => navigateTo('/')} />
        </Suspense>
      </ErrorBoundary>
    );
  }

  const resolveSlotAssignment = (
    primarySlotId: string,
    fallbackSlotId?: string
  ): SectionAssignmentRecord | undefined => {
    const primary = publicAssignments[primarySlotId];
    if (primary && primary.visible && primary.assignedAssetId && primary.secureUrl) {
      return primary;
    }
    if (fallbackSlotId) {
      const fallback = publicAssignments[fallbackSlotId];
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

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[#101323] text-[#F5F6F8] flex flex-col">
        {/* Top Navigation Bar */}
        <Header
          whatsAppUrl={whatsAppUrl}
          formattedActivePrice={formattedPrice}
          copy={landingCopy.header}
        />

        <main className="flex-1">
          {/* =================================================================
              SECTION 1: HERO SECTION
             ================================================================= */}
          <section
            id="hero"
            data-section-id="hero"
            className="relative overflow-hidden pt-7 pb-14 sm:pt-14 sm:pb-24 bg-[#101323] border-b border-[#F5F6F8]/10"
          >
            {/* 1. Hero Headline with deliberate line breaks and #C8F542 highlight */}
            <div className="mx-auto max-w-4xl px-5 sm:px-8 lg:px-10 text-left sm:text-center">
              <h1 className="text-[clamp(1.95rem,4.5vw,3.75rem)] font-extrabold tracking-tight leading-[1.07]">
                <span className="block text-[#F5F6F8]">
                  {landingCopy.hero.headline}
                </span>
                <span className="mt-1.5 sm:mt-2 block text-[#C8F542]">
                  {landingCopy.hero.headlineHighlight}
                </span>
              </h1>
            </div>

            {/* 2. Dynamic Cloudinary Hero Video Container — full edge-to-edge width on mobile with zero surrounding cards */}
            <div className="mt-5 sm:mt-8 w-full px-0 sm:mx-auto sm:max-w-5xl sm:px-8 lg:px-10">
              <MediaContainer
                slotId="hero-primary-video"
                assignment={
                  publicAssignments['hero-primary-video'] ||
                  DEFAULT_HERO_VIDEO_RECORD
                }
                posterAssignment={publicAssignments['hero-poster-image']}
                label={HERO_COPY.videoPlaceholderLabel}
                specification={HERO_COPY.videoPlaceholderSpec}
                aspectRatio="16:9"
                mediaType="video"
                accent="lime"
                edgeToEdgeMobile={true}
                autoPlayMuted={true}
                blendEdges={true}
                annotation="Upload or replace Hero Video & Poster in Admin Dashboard"
              />
            </div>

            {/* 3. Hero Supporting Text, Unified Special-Offer & Countdown Container, and Main CTA */}
            <div className="mt-6 sm:mt-9 mx-auto max-w-2xl px-5 sm:px-8 text-left sm:text-center">
              {/* Hero Supporting Text */}
              <p
                id="hero-supporting-copy"
                className="text-sm sm:text-lg text-[#9BA3B8] leading-relaxed sm:mx-auto max-w-2xl"
              >
                {landingCopy.hero.subheadline}
              </p>

              {/* Unified Special-Offer and Countdown Container matching Weekly AI Tools identity (#101114 / #202127 / #C8F542) */}
              <div
                id="hero-special-offer-card"
                data-offer-state={heroOffer.offerState}
                data-expired={heroOffer.isExpired ? 'true' : 'false'}
                className={`mt-5 sm:mt-7 rounded-2xl border bg-[#202127] p-5 sm:p-7 shadow-[0_18px_52px_rgba(0,0,0,0.48)] text-left transition-colors ${
                  heroOffer.isExpired
                    ? 'border-red-500/45'
                    : 'border-[#C8F542]/40'
                }`}
              >
                <div
                  className={
                    heroOffer.showCountdown
                      ? 'grid grid-cols-1 sm:grid-cols-12 gap-5 sm:gap-6 items-center'
                      : 'flex flex-col sm:items-center sm:text-center'
                  }
                >
                  {/* Price & Offer Half */}
                  <div
                    className={
                      heroOffer.showCountdown
                        ? 'sm:col-span-6 space-y-2'
                        : 'space-y-2'
                    }
                  >
                    <p
                      id="hero-offer-badge"
                      className={`text-[11px] sm:text-xs font-mono-num font-bold uppercase tracking-[0.18em] ${
                        heroOffer.isExpired ? 'text-red-400' : 'text-[#C8F542]'
                      }`}
                    >
                      {landingCopy.hero.offerBadgeOverride ||
                        heroOffer.offerBadgeLabel}
                    </p>

                    {heroOffer.statusHeadline && (
                      <h2
                        id="hero-offer-status-headline"
                        className="text-base sm:text-lg font-extrabold tracking-tight text-white leading-snug"
                      >
                        {heroOffer.statusHeadline}
                      </h2>
                    )}

                    <div className="pt-0.5 flex items-baseline gap-3">
                      <span
                        id="hero-active-price"
                        className={`font-mono-num text-4xl sm:text-5xl font-extrabold tracking-tight ${
                          heroOffer.isExpired ? 'text-white' : 'text-[#C8F542]'
                        }`}
                      >
                        {heroOffer.formattedActivePrice}
                      </span>
                    </div>

                    {heroOffer.showReferencePrice &&
                      heroOffer.formattedReferencePrice && (
                        <p
                          id="hero-reference-price"
                          className="text-xs sm:text-sm text-[#A5A5A5]"
                        >
                          Regular price:{' '}
                          <span className="font-mono-num line-through decoration-[#A5A5A5]/85">
                            {heroOffer.formattedReferencePrice}
                          </span>
                        </p>
                      )}

                    <p
                      id="hero-payment-terms"
                      className="text-xs sm:text-sm font-medium text-white/90"
                    >
                      {landingCopy.hero.paymentTermsOverride ||
                        heroOffer.statusSubheadline ||
                        heroOffer.paymentTermsCopy}
                    </p>
                  </div>

                  {/* Connected Countdown Half inside the SAME Offer Container */}
                  {heroOffer.showCountdown && (
                    <div
                      id="hero-countdown-panel"
                      className="sm:col-span-6 border-t border-white/10 pt-4 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-6 space-y-3"
                    >
                      <div className="flex items-center gap-2">
                        <Clock
                          className={`w-3.5 h-3.5 shrink-0 ${
                            heroOffer.isExpired ? 'text-red-400' : 'text-[#C8F542]'
                          }`}
                          aria-hidden="true"
                        />
                        <p
                          id="hero-countdown-heading"
                          className={`text-[11px] sm:text-xs font-mono-num font-bold uppercase tracking-[0.16em] ${
                            heroOffer.isExpired ? 'text-red-400' : 'text-white'
                          }`}
                        >
                          {heroOffer.countdownHeading}
                        </p>
                      </div>

                      {!heroOffer.isExpired ? (
                        <OfferCountdownGrid
                          id="hero-countdown-timer"
                          deadlineMs={visitorExpiryTimestampMs}
                          serverClockOffsetMs={serverClockOffsetMs}
                          initialCountdown={heroOffer.countdown}
                          variant="hero"
                        />
                      ) : (
                        <div
                          id="hero-countdown-timer"
                          data-countdown-stopped="true"
                          aria-live="polite"
                          className={`rounded-xl bg-red-950/35 border border-red-500/45 px-4 py-3 ${
                            heroOffer.isInitialExpired ? 'offer-expired-pulse' : ''
                          }`}
                        >
                          <span className="block font-mono-num text-xs font-extrabold uppercase tracking-[0.12em] text-red-400">
                            {heroOffer.expiredStatusMessage}
                          </span>
                          <span className="mt-1 block font-mono-num text-base font-bold tracking-widest text-red-200/80">
                            00 : 00 : 00
                          </span>
                        </div>
                      )}

                      <p
                        id="hero-countdown-explanatory"
                        className="text-xs leading-relaxed text-[#A5A5A5]"
                      >
                        {heroOffer.countdownExplanatoryCopy}
                      </p>

                      {heroOffer.canClaimRecovery && (
                        <button
                          id="hero-open-recovery-btn"
                          type="button"
                          onClick={handleOpenRecoveryModal}
                          className="inline-flex w-full items-center justify-center rounded-xl border border-[#C8F542]/45 bg-[#C8F542]/10 px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-[#C8F542] hover:bg-[#C8F542]/20 transition-colors cursor-pointer"
                        >
                          Claim One-Time Last Chance ({heroOffer.recoveryDurationMinutes}m)
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Main Call-To-Action Button immediately below the Offer Card */}
              <div className="mt-5 sm:mt-6 flex flex-col sm:items-center">
                <a
                  id="hero-whatsapp-cta"
                  href={heroOffer.whatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hero-cta-pulse inline-flex w-full sm:w-auto sm:min-w-[360px] items-center justify-center min-h-[56px] rounded-xl bg-[#C8F542] px-8 py-4 text-sm sm:text-base font-extrabold tracking-wide text-[#101114] hover:bg-[#d4f862] cursor-pointer shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F542]"
                >
                  <span>
                    {landingCopy.hero.ctaOverride || heroOffer.ctaButtonText}
                  </span>
                </a>
              </div>
            </div>
          </section>

          {/* =================================================================
              SECTION 2: THE PROBLEM
             ================================================================= */}
          <section
            id="the-problem"
            data-section-id="the-problem"
            className="py-16 sm:py-24 bg-[#0C0E1B] border-b border-[#F5F6F8]/10"
          >
            <div className="mx-auto max-w-6xl px-5 sm:px-8 lg:px-10">
              <div className="max-w-3xl">
                <p className="text-xs font-mono-num uppercase tracking-wider text-[#8B5CF6]">
                  {landingCopy.problem.kicker}
                </p>
                <h2 className="mt-3 text-2xl sm:text-4xl font-extrabold tracking-tight text-[#F5F6F8] leading-tight text-balance">
                  {landingCopy.problem.headline}
                </h2>
                <div className="mt-5 space-y-3.5 text-base sm:text-lg leading-relaxed">
                  {landingCopy.problem.introParagraphs.map((paragraph, idx) => {
                    const isEmphasisBeat =
                      idx === 1 ||
                      idx === landingCopy.problem.introParagraphs.length - 1;
                    return (
                      <p
                        key={idx}
                        className={
                          isEmphasisBeat
                            ? 'font-semibold text-[#F5F6F8]'
                            : 'text-[#9BA3B8]'
                        }
                      >
                        {paragraph}
                      </p>
                    );
                  })}
                </div>
              </div>

              <div
                id="problem-roadblocks-grid"
                className="mt-10 sm:mt-12 grid grid-cols-1 md:grid-cols-2 gap-6 overflow-x-hidden"
              >
                {landingCopy.problem.points.map((point) => {
                  const roadblockAssignment = resolveSlotAssignment(
                    point.slotId,
                    point.fallbackSlotId
                  );
                  return (
                    <RoadblockBackgroundCard
                      key={point.id}
                      point={point}
                      assignment={roadblockAssignment}
                    />
                  );
                })}
              </div>

              {/* Closing Statement */}
              <div className="mt-10 sm:mt-12 rounded-2xl bg-[#161A2E]/70 border border-[#C8F542]/30 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                <div className="max-w-2xl">
                  <p className="text-base sm:text-lg font-bold text-[#F5F6F8] leading-snug">
                    {landingCopy.problem.closingStatement}
                  </p>
                  <p className="mt-1.5 text-sm sm:text-base font-medium text-[#C8F542]">
                    {landingCopy.problem.closingSubtext}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => scrollToSection('the-solution')}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#C8F542] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#101323] hover:bg-[#d4f862] transition-colors shrink-0 self-start sm:self-auto cursor-pointer whitespace-nowrap"
                >
                  <span>{landingCopy.problem.closingButtonLabel}</span>
                  <ArrowDown className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </section>

          {/* =================================================================
              SECTION 3: THE SOLUTION
             ================================================================= */}
          <SolutionSection
            assignments={publicAssignments}
            whatsAppUrl={whatsAppUrl}
            formattedActivePrice={formattedPrice}
            copy={landingCopy.solution}
          />

          {/* =================================================================
              SECTION 4: TESTIMONIALS AND PROOF
             ================================================================= */}
          <Suspense
            fallback={
              <section
                id="testimonials-and-proof"
                aria-busy="true"
                className="min-h-[640px] bg-white border-b border-[#151515]/10"
              />
            }
          >
            <ProofSection
              assignments={publicAssignments}
              dynamicFeedbackRecords={dynamicFeedbackRecords}
              dynamicCreationRecords={dynamicCreationRecords}
              dynamicScreenshotRecords={dynamicScreenshotRecords}
              whatsAppUrl={whatsAppUrl}
              formattedActivePrice={formattedPrice}
              copy={landingCopy.proof}
            />
          </Suspense>

          {/* =================================================================
              SECTION 5: PRICING AND MEMBERSHIP OFFER
             ================================================================= */}
          <Suspense
            fallback={
              <section
                id="pricing-and-offer"
                aria-busy="true"
                className="min-h-[680px] bg-[#101114] border-b border-white/10"
              />
            }
          >
            <PricingSection
              offer={heroOffer}
              deadlineMs={visitorExpiryTimestampMs}
              serverClockOffsetMs={serverClockOffsetMs}
              onOpenRecoveryModal={handleOpenRecoveryModal}
              copy={landingCopy.pricing}
            />
          </Suspense>

          {/* =================================================================
              SECTION 6: FREQUENTLY ASKED QUESTIONS
             ================================================================= */}
          <section
            id="faq"
            data-section-id="faq"
            className="py-16 sm:py-24 bg-[#101323] border-b border-[#F5F6F8]/10"
          >
            <div className="mx-auto max-w-4xl px-5 sm:px-8 lg:px-10">
              <div className="max-w-2xl mb-10">
                <p className="text-xs font-mono-num uppercase tracking-wider text-[#C8F542]">
                  {landingCopy.faq.kicker}
                </p>
                <h2 className="mt-3 text-2xl sm:text-4xl font-extrabold tracking-tight text-[#F5F6F8]">
                  {landingCopy.faq.headline}
                </h2>
                <p className="mt-3 text-base text-[#9BA3B8]">
                  {landingCopy.faq.subheadline}
                </p>
              </div>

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
              </div>
            </div>
          </section>

          {/* =================================================================
              SECTION 7: FINAL CALL TO ACTION
             ================================================================= */}
          <section
            id="final-cta"
            data-section-id="final-cta"
            className="py-16 sm:py-24 bg-[#101323]"
          >
            <div className="mx-auto max-w-6xl px-5 sm:px-8 lg:px-10">
              <div className="rounded-3xl bg-[#161A2E] border border-[#C8F542]/40 p-8 sm:p-12 lg:p-16 shadow-2xl">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                  <div className="lg:col-span-8">
                    <p className="text-xs font-mono-num uppercase tracking-wider text-[#C8F542]">
                      {landingCopy.finalCta.kicker}
                    </p>

                    <h2 className="mt-3 text-2xl sm:text-4xl font-extrabold tracking-tight text-[#F5F6F8] leading-tight">
                      {landingCopy.finalCta.headline}
                    </h2>

                    <p className="mt-4 text-base sm:text-lg text-[#9BA3B8] leading-relaxed max-w-2xl">
                      {landingCopy.finalCta.subheadline
                        .replace(/\{PRICE\}/g, formattedPrice)
                        .replace(/₦2,000/g, formattedPrice)}
                    </p>
                  </div>

                  <div className="lg:col-span-4 flex flex-col gap-3">
                    <a
                      id="final-whatsapp-cta"
                      href={whatsAppUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex w-full items-center justify-center gap-2.5 min-h-[54px] rounded-xl bg-[#C8F542] px-6 py-4 text-sm sm:text-base font-extrabold text-[#101323] hover:bg-[#d4f862] transition-colors cursor-pointer shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F542]"
                    >
                      <MessageSquare
                        className="w-4 h-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        {landingCopy.finalCta.ctaLabel
                          .replace(/\{PRICE\}/g, formattedPrice)
                          .replace(/₦2,000/g, formattedPrice)}
                      </span>
                      <ArrowUpRight
                        className="w-4 h-4 shrink-0"
                        aria-hidden="true"
                      />
                    </a>
                    <p className="text-center text-xs font-mono-num text-[#9BA3B8]">
                      {landingCopy.finalCta.belowCtaTemplate.replace(
                        /\{PRICE\}/g,
                        formattedPrice
                      )}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>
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
          navLinks={landingCopy.header.navLinks}
        />
      </div>
    </ErrorBoundary>
  );
}
