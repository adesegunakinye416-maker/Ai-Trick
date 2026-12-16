import React, { useState, useEffect } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  setDoc,
  updateDoc,
  writeBatch,
  serverTimestamp,
  query,
  where,
  limit,
} from 'firebase/firestore';
import {
  Lock,
  LogOut,
  Upload,
  Search,
  Trash2,
  RefreshCw,
  Eye,
  EyeOff,
  ArrowUp,
  ArrowDown,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  X,
  Settings,
  FolderOpen,
  LayoutGrid,
  Play,
  Image as ImageIcon,
  BarChart3,
  Layers,
  Smartphone,
  ShieldCheck,
  Sparkles,
  Plus,
  CheckSquare,
  HardDrive,
  FileVideo,
  ArrowRight,
  Clock,
  Bell,
  FileText,
} from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  BOOTSTRAPPED_ADMIN_EMAIL,
  OperationType,
  handleFirestoreError,
} from '../firebase';
import {
  snapshotBrowserFile,
  uploadMediaToCloudinary,
} from '../utils/cloudinaryUploadClient';
import {
  MEDIA_CATEGORIES,
  MediaCategory,
  MediaFocalPosition,
  MediaObjectFit,
  ADMIN_NAV_SECTIONS,
  AdminNavSectionId,
  MediaAssetRecord,
  LANDING_PAGE_MEDIA_SLOTS,
  SectionSlotDefinition,
  SectionAssignmentRecord,
  getOptimizedCloudinaryUrl,
  getCloudinaryVideoPosterUrl,
  checkAssetDeletionGuard,
  formatBytes,
  formatUploadDate,
  computeAdminOverviewMetrics,
  mergeCanonicalAndDynamicSlots,
  buildDynamicSlotDefinition,
  planBatchSlotAssignments,
} from '../utils/mediaLibrary';
import {
  CANONICAL_WEBSITE_MEDIA_SLOTS,
  WebsiteMediaSlotSpec,
  isAssetReferencedElsewhere,
  toSectionSlotDefinition,
} from '../utils/websiteMediaManager';
import {
  DEFAULT_HERO_OFFER_CONFIG,
  HERO_OFFER_STORAGE_KEY,
  HeroOfferConfig,
  HeroExpiryBehavior,
  validateHeroOfferConfig,
  isGenuineCountdownConfigured,
} from '../utils/heroOffer';
import {
  COURSE_NOTIFICATIONS_DOC_ID,
  COURSE_NOTIFICATIONS_STORAGE_KEY,
  COURSE_NOTIFICATIONS_UPDATED_EVENT,
  CourseNotificationsConfig,
  DEFAULT_COURSE_NOTIFICATIONS_CONFIG,
  validateCourseNotificationsConfig,
} from '../utils/courseNotifications';
import {
  DEFAULT_LANDING_COPY_PAYLOAD,
  LANDING_COPY_FIELDS,
  LANDING_COPY_STORAGE_KEY,
  LANDING_COPY_UPDATED_EVENT,
  LandingCopyOverrides,
  LandingCopyPayload,
  getLandingCopyFieldDef,
  sanitizeLandingCopyOverrides,
  validateLandingCopyPayload,
} from '../utils/landingCopy';
import { formatNairaPrice } from '../data/landingContent';
import { Button } from './Button';
import { WebsiteMediaManager } from './WebsiteMediaManager';
import { AdminOfferManagement } from './AdminOfferManagement';
import { CourseNotificationsAdminPanel } from './CourseNotificationsAdminPanel';
import { LandingCopyAdminPanel } from './LandingCopyAdminPanel';

export interface AdminDashboardProps {
  onNavigatePublic: () => void;
}

interface CloudinaryServerStatus {
  configured: boolean;
  signedUploadReady: boolean;
  unsignedUploadReady: boolean;
  cloudName: string | null;
  apiKeyConfigured: boolean;
  apiSecretConfigured: boolean;
  uploadPreset: string | null;
  requiredEnvVars: string[];
}

const LOCAL_ASSETS_STORAGE_KEY = 'weekly_ai_tools_admin_assets_v1';
const LOCAL_ASSIGNMENTS_STORAGE_KEY = 'weekly_ai_tools_admin_assignments_v1';
const LOCAL_CLOUDINARY_CFG_KEY = 'weekly_ai_tools_cloudinary_public_cfg_v1';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  onNavigatePublic,
}) => {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  // Supports ?autostart=1 or ?session=local or explicit "Open CMS Workspace" session
  const [localSessionUnlocked, setLocalSessionUnlocked] = useState<boolean>(
    () => {
      if (typeof window === 'undefined') return false;
      const params = new URLSearchParams(window.location.search);
      return (
        params.get('autostart') === '1' ||
        params.get('session') === 'local' ||
        window.sessionStorage.getItem('weekly_ai_admin_session') === 'active'
      );
    }
  );

  // 8-Section Navigation State
  const [activeNav, setActiveNav] = useState<AdminNavSectionId>('overview');

  // Landing Page Manager filter state
  const [managerFilter, setManagerFilter] = useState<
    'all' | 'needs-media' | 'completed'
  >('all');

  // Membership Showcase sub-view filter
  const [membershipSubTab, setMembershipSubTab] = useState<
    'all' | 'mockup' | 'resources' | 'gallery'
  >('all');

  // Firestore + Local synced collections
  const [assets, setAssets] = useState<MediaAssetRecord[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const saved = window.localStorage.getItem(LOCAL_ASSETS_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as MediaAssetRecord[]) : [];
    } catch {
      return [];
    }
  });

  const [assignments, setAssignments] = useState<
    Record<string, SectionAssignmentRecord>
  >(() => {
    if (typeof window === 'undefined') return {};
    try {
      const saved = window.localStorage.getItem(LOCAL_ASSIGNMENTS_STORAGE_KEY);
      return saved
        ? (JSON.parse(saved) as Record<string, SectionAssignmentRecord>)
        : {};
    } catch {
      return {};
    }
  });

  // Cloudinary server configuration status
  const [cloudinaryStatus, setCloudinaryStatus] =
    useState<CloudinaryServerStatus | null>(null);
  const [checkingCloudinary, setCheckingCloudinary] = useState(false);

  const [publicCloudNameOverride, setPublicCloudNameOverride] = useState<string>(
    () => {
      if (typeof window === 'undefined') return '';
      try {
        const raw = window.localStorage.getItem(LOCAL_CLOUDINARY_CFG_KEY);
        return raw ? JSON.parse(raw).cloudName || '' : '';
      } catch {
        return '';
      }
    }
  );

  const [unsignedPresetOverride, setUnsignedPresetOverride] = useState<string>(
    () => {
      if (typeof window === 'undefined') return '';
      try {
        const raw = window.localStorage.getItem(LOCAL_CLOUDINARY_CFG_KEY);
        return raw ? JSON.parse(raw).uploadPreset || '' : '';
      } catch {
        return '';
      }
    }
  );

  // Upload state & Drag-and-Drop state
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [uploadCategory, setUploadCategory] =
    useState<MediaCategory>('AI Discovery Images');
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadAltText, setUploadAltText] = useState('');
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadStatusMsg, setUploadStatusMsg] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);
  const [targetSlotForUpload, setTargetSlotForUpload] = useState<string>('');

  // Register existing Cloudinary URL state
  const [showRegisterUrlForm, setShowRegisterUrlForm] = useState(false);
  const [existingCloudinaryUrl, setExistingCloudinaryUrl] = useState('');
  const [existingPublicId, setExistingPublicId] = useState('');
  const [existingResourceType, setExistingResourceType] = useState<
    'image' | 'video'
  >('image');

  // Library Filter & Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('All');
  const [filterType, setFilterType] = useState<'all' | 'image' | 'video'>('all');

  // Modals: Preview, Single Slot Assign Picker, Multi-Asset Batch Picker, Replace In-Place, Delete Guard
  const [previewAsset, setPreviewAsset] = useState<{
    title: string;
    secureUrl: string;
    resourceType: 'image' | 'video';
    publicId: string;
  } | null>(null);

  const [assignModalSlot, setAssignModalSlot] =
    useState<SectionSlotDefinition | null>(null);
  const [selectedAssetIdInModal, setSelectedAssetIdInModal] =
    useState<string>('');

  // Quick Assign modal opened from a Media Library card (picking which slot to assign an asset to)
  const [assigningFromAsset, setAssigningFromAsset] =
    useState<MediaAssetRecord | null>(null);
  const [targetSlotIdForAssetModal, setTargetSlotIdForAssetModal] =
    useState<string>(LANDING_PAGE_MEDIA_SLOTS[0].slotId);

  // Multi-asset batch assignment modal for galleries and carousels
  const [batchModalConfig, setBatchModalConfig] = useState<{
    title: string;
    subtitle: string;
    targetSlots: SectionSlotDefinition[];
    dynamicGroupIfOverflow?:
      | 'mockup-carousel'
      | 'inside-gallery'
      | 'proof-feedback'
      | 'proof-creation'
      | 'proof-screenshot';
  } | null>(null);
  const [batchSelectedAssetIds, setBatchSelectedAssetIds] = useState<string[]>(
    []
  );

  const [replacingAsset, setReplacingAsset] =
    useState<MediaAssetRecord | null>(null);

  const [deleteGuardState, setDeleteGuardState] = useState<{
    asset: MediaAssetRecord;
    assignedSlots: SectionAssignmentRecord[];
    resolutionMode: 'empty-placeholder' | 'replace';
    replacementAssetId: string;
  } | null>(null);

  // Hero Offer & Countdown Configuration state
  const [heroOfferDraft, setHeroOfferDraft] = useState<HeroOfferConfig>(() => {
    if (typeof window === 'undefined') return DEFAULT_HERO_OFFER_CONFIG;
    try {
      const saved = window.localStorage.getItem(HERO_OFFER_STORAGE_KEY);
      if (!saved) return DEFAULT_HERO_OFFER_CONFIG;
      return validateHeroOfferConfig(JSON.parse(saved)).sanitized;
    } catch {
      return DEFAULT_HERO_OFFER_CONFIG;
    }
  });
  const [heroOfferErrors, setHeroOfferErrors] = useState<string[]>([]);
  const [savingHeroOffer, setSavingHeroOffer] = useState(false);

  // Course Access Notifications configuration state
  const [courseNotificationsConfig, setCourseNotificationsConfig] =
    useState<CourseNotificationsConfig>(() => {
      if (typeof window === 'undefined') {
        return DEFAULT_COURSE_NOTIFICATIONS_CONFIG;
      }
      try {
        const saved = window.localStorage.getItem(
          COURSE_NOTIFICATIONS_STORAGE_KEY
        );
        if (!saved) return DEFAULT_COURSE_NOTIFICATIONS_CONFIG;
        return validateCourseNotificationsConfig(JSON.parse(saved)).sanitized;
      } catch {
        return DEFAULT_COURSE_NOTIFICATIONS_CONFIG;
      }
    });
  const [savingCourseNotifications, setSavingCourseNotifications] =
    useState(false);

  // Editable Landing Page Copy overrides state
  const [landingCopyPayload, setLandingCopyPayload] =
    useState<LandingCopyPayload>(() => {
      if (typeof window === 'undefined') {
        return DEFAULT_LANDING_COPY_PAYLOAD;
      }
      try {
        const saved = window.localStorage.getItem(LANDING_COPY_STORAGE_KEY);
        if (!saved) return DEFAULT_LANDING_COPY_PAYLOAD;
        return validateLandingCopyPayload(JSON.parse(saved)).sanitized;
      } catch {
        return DEFAULT_LANDING_COPY_PAYLOAD;
      }
    });
  const [savingLandingCopy, setSavingLandingCopy] = useState(false);

  const isAuthorizedCloudAdmin =
    Boolean(user) &&
    user?.emailVerified === true &&
    user?.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;

  const canAccessDashboard = isAuthorizedCloudAdmin || localSessionUnlocked;

  // Persist local cache whenever assets or assignments update
  const persistLocalAssets = (nextAssets: MediaAssetRecord[]) => {
    setAssets(nextAssets);
    try {
      window.localStorage.setItem(
        LOCAL_ASSETS_STORAGE_KEY,
        JSON.stringify(nextAssets)
      );
    } catch {
      // ignore storage quota warnings
    }
  };

  const persistLocalAssignments = (
    nextAssignments: Record<string, SectionAssignmentRecord>
  ) => {
    setAssignments(nextAssignments);
  };

  // Sync assignments to localStorage and notify public landing page inside an effect (never during state updater render)
  useEffect(() => {
    try {
      window.localStorage.setItem(
        LOCAL_ASSIGNMENTS_STORAGE_KEY,
        JSON.stringify(assignments)
      );
      window.dispatchEvent(new Event('weekly-ai-tools-assignments-updated'));
    } catch {
      // ignore storage quota warnings
    }
  }, [assignments]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Fetch Cloudinary server status
  const refreshCloudinaryStatus = async () => {
    setCheckingCloudinary(true);
    try {
      const headers: Record<string, string> = {
        'X-Admin-Workspace': 'active',
      };
      if (user) {
        const token = await user.getIdToken().catch(() => '');
        if (token) headers['X-Firebase-Token'] = token;
      }
      const res = await fetch('/api/cloudinary/status', { headers });
      const rawText = await res.text();
      if (res.ok && rawText) {
        const data = JSON.parse(rawText) as CloudinaryServerStatus;
        setCloudinaryStatus(data);
        if (data.cloudName && !publicCloudNameOverride) {
          setPublicCloudNameOverride(data.cloudName);
        }
        if (data.uploadPreset && !unsignedPresetOverride) {
          setUnsignedPresetOverride(data.uploadPreset);
        }
      }
    } catch (err) {
      console.error('Failed to check Cloudinary status:', err);
    } finally {
      setCheckingCloudinary(false);
    }
  };

  useEffect(() => {
    if (!authReady || !canAccessDashboard) return;
    refreshCloudinaryStatus();
  }, [authReady, canAccessDashboard, isAuthorizedCloudAdmin]);

  // Subscribe to Firestore collections
  useEffect(() => {
    if (!authReady || !canAccessDashboard) return;

    const assetsQuery = isAuthorizedCloudAdmin
      ? query(collection(db, 'mediaAssets'), limit(200))
      : query(
          collection(db, 'mediaAssets'),
          where('isPublic', '==', true),
          limit(200)
        );

    const unsubAssets = onSnapshot(
      assetsQuery,
      (snapshot) => {
        const cloudList: MediaAssetRecord[] = [];
        snapshot.forEach((docSnap) => {
          cloudList.push(docSnap.data() as MediaAssetRecord);
        });
        setAssets((prevLocal) => {
          const map = new Map<string, MediaAssetRecord>();
          prevLocal.forEach((item) => map.set(item.id, item));
          cloudList.forEach((item) => map.set(item.id, item));
          const merged = Array.from(map.values());
          try {
            window.localStorage.setItem(
              LOCAL_ASSETS_STORAGE_KEY,
              JSON.stringify(merged)
            );
          } catch {}
          return merged;
        });
      },
      (error) => {
        if (isAuthorizedCloudAdmin) {
          handleFirestoreError(error, OperationType.LIST, 'mediaAssets');
        }
      }
    );

    const assignmentsQuery = isAuthorizedCloudAdmin
      ? query(collection(db, 'sectionAssignments'), limit(100))
      : query(
          collection(db, 'sectionAssignments'),
          where('visible', '==', true),
          limit(100)
        );

    const unsubAssignments = onSnapshot(
      assignmentsQuery,
      (snapshot) => {
        const cloudMap: Record<string, SectionAssignmentRecord> = {};
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as SectionAssignmentRecord;
          cloudMap[data.slotId] = data;
        });
        setAssignments((prevLocal) => ({
          ...prevLocal,
          ...cloudMap,
        }));
      },
      (error) => {
        if (isAuthorizedCloudAdmin) {
          handleFirestoreError(error, OperationType.LIST, 'sectionAssignments');
        }
      }
    );

    return () => {
      unsubAssets();
      unsubAssignments();
    };
  }, [authReady, canAccessDashboard, isAuthorizedCloudAdmin]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Google sign-in popup could not complete. You can also open the Local Admin Workspace below.'
      );
    }
  };

  const handleEnterLocalWorkspace = () => {
    window.sessionStorage.setItem('weekly_ai_admin_session', 'active');
    setLocalSessionUnlocked(true);
  };

  const handleSignOut = async () => {
    window.sessionStorage.removeItem('weekly_ai_admin_session');
    setLocalSessionUnlocked(false);
    if (user) {
      await signOut(auth);
    }
  };

  const handleSavePublicCloudinaryConfig = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      window.localStorage.setItem(
        LOCAL_CLOUDINARY_CFG_KEY,
        JSON.stringify({
          cloudName: publicCloudNameOverride.trim(),
          uploadPreset: unsignedPresetOverride.trim(),
        })
      );
      setUploadStatusMsg({
        type: 'success',
        text: `Saved public Cloudinary settings (Cloud Name: ${
          publicCloudNameOverride.trim() || 'Default'
        }). Private API secrets remain strictly server-side.`,
      });
    } catch {
      setUploadStatusMsg({
        type: 'error',
        text: 'Could not save public configuration settings.',
      });
    }
  };

  // Load Hero Offer config from server on dashboard mount
  useEffect(() => {
    if (!authReady || !canAccessDashboard) return;
    fetch('/api/hero-offer')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          const { sanitized } = validateHeroOfferConfig(data);
          setHeroOfferDraft((prev) =>
            sanitized.updatedAt >= prev.updatedAt ? sanitized : prev
          );
        }
      })
      .catch(() => {});

    // Load Course Access Notifications from server API and Firestore
    fetch('/api/course-notifications')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          const { sanitized } = validateCourseNotificationsConfig(data);
          setCourseNotificationsConfig((prev) =>
            sanitized.updatedAt >= prev.updatedAt ? sanitized : prev
          );
        }
      })
      .catch(() => {});

    const settingsDocRef = doc(db, 'siteSettings', COURSE_NOTIFICATIONS_DOC_ID);
    const unsubNotifications = onSnapshot(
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
        console.warn('Course notifications settings listener warning:', err);
      }
    );

    // Load editable Landing Page Copy from server API and Firestore
    fetch('/api/landing-copy')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          const { sanitized } = validateLandingCopyPayload(data);
          setLandingCopyPayload((prev) =>
            sanitized.updatedAt >= prev.updatedAt ? sanitized : prev
          );
        }
      })
      .catch(() => {});

    const copyQuery = query(
      collection(db, 'landingCopyOverrides'),
      where('isPublic', '==', true),
      limit(250)
    );
    const unsubLandingCopy = onSnapshot(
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
          if (typeof data?.fieldKey === 'string' && typeof data?.value === 'string') {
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
        console.warn('Landing copy listener warning:', err);
      }
    );

    return () => {
      unsubNotifications();
      unsubLandingCopy();
    };
  }, [authReady, canAccessDashboard]);

  const handlePublishLandingCopy = async (
    nextOverrides: LandingCopyOverrides
  ): Promise<{ ok: boolean; message: string }> => {
    const validation = validateLandingCopyPayload({
      overrides: nextOverrides,
      updatedAt: Date.now(),
    });
    if (!validation.valid) {
      return { ok: false, message: validation.errors.join(' ') };
    }

    const sanitizedPayload = validation.sanitized;
    setSavingLandingCopy(true);
    try {
      let syncedCloud = false;

      if (user && isAuthorizedCloudAdmin) {
        const existingSnap = await getDocs(
          query(collection(db, 'landingCopyOverrides'), limit(250))
        );
        const existingDocs = new Map<string, string>();
        existingSnap.forEach((docSnap) => {
          const data = docSnap.data() as { value?: string };
          existingDocs.set(
            docSnap.id,
            typeof data?.value === 'string' ? data.value : ''
          );
        });

        const batch = writeBatch(db);
        let opsCount = 0;

        // Upsert new or changed overrides
        for (const [fieldKey, value] of Object.entries(
          sanitizedPayload.overrides
        )) {
          const def = getLandingCopyFieldDef(fieldKey);
          if (!def) continue;
          const docRef = doc(db, 'landingCopyOverrides', fieldKey);
          if (existingDocs.has(fieldKey)) {
            if (existingDocs.get(fieldKey) !== value) {
              batch.update(docRef, {
                value,
                updatedByUid: user.uid,
                updatedAt: serverTimestamp(),
              });
              opsCount += 1;
            }
          } else {
            batch.set(docRef, {
              fieldKey,
              sectionId: def.sectionId,
              value,
              isPublic: true,
              updatedByUid: user.uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            opsCount += 1;
          }
        }

        // Delete reverted overrides
        for (const existingKey of existingDocs.keys()) {
          if (
            !Object.prototype.hasOwnProperty.call(
              sanitizedPayload.overrides,
              existingKey
            )
          ) {
            batch.delete(doc(db, 'landingCopyOverrides', existingKey));
            opsCount += 1;
          }
        }

        if (opsCount > 0) {
          await batch.commit();
        }
        syncedCloud = true;
      }

      const headers = await getAdminAuthHeaders();
      const res = await fetch('/api/landing-copy', {
        method: 'POST',
        headers: {
          ...headers,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(sanitizedPayload),
      });

      let savedFinal = sanitizedPayload;
      if (res.ok) {
        const serverPayload = (await res.json()) as LandingCopyPayload;
        savedFinal = validateLandingCopyPayload(serverPayload).sanitized;
      } else if (!syncedCloud) {
        const errPayload = await res.json().catch(() => ({}));
        throw new Error(
          errPayload.error ||
            `Could not publish landing page text changes (${res.status}).`
        );
      }

      setLandingCopyPayload(savedFinal);
      try {
        window.localStorage.setItem(
          LANDING_COPY_STORAGE_KEY,
          JSON.stringify(savedFinal)
        );
        window.dispatchEvent(new Event(LANDING_COPY_UPDATED_EVENT));
      } catch {
        // ignore storage quota warnings
      }

      const customizedCount = Object.keys(savedFinal.overrides).length;
      const summary =
        customizedCount === 0
          ? 'Restored all landing page text to built-in defaults.'
          : `Published ${customizedCount} customized text ${
              customizedCount === 1 ? 'field' : 'fields'
            } live to the landing page.`;
      setUploadStatusMsg({
        type: 'success',
        text: summary,
      });
      return { ok: true, message: summary };
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Failed to publish landing page text changes.';
      setUploadStatusMsg({ type: 'error', text: msg });
      return { ok: false, message: msg };
    } finally {
      setSavingLandingCopy(false);
    }
  };

  const handlePublishCourseNotifications = async (
    nextConfig: CourseNotificationsConfig
  ): Promise<{ ok: boolean; message: string }> => {
    const validation = validateCourseNotificationsConfig({
      ...nextConfig,
      updatedAt: Date.now(),
    });
    if (!validation.valid) {
      return { ok: false, message: validation.errors.join(' ') };
    }

    const sanitized = validation.sanitized;
    setSavingCourseNotifications(true);
    try {
      let syncedCloud = false;

      if (user && isAuthorizedCloudAdmin) {
        const settingsDocRef = doc(
          db,
          'siteSettings',
          COURSE_NOTIFICATIONS_DOC_ID
        );
        const existingSnap = await getDoc(settingsDocRef);
        if (existingSnap.exists()) {
          await updateDoc(settingsDocRef, {
            enabled: sanitized.enabled,
            intervalSeconds: sanitized.intervalSeconds,
            displayDurationSeconds: sanitized.displayDurationSeconds,
            recipientNames: sanitized.recipientNames,
            updatedByUid: user.uid,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(settingsDocRef, {
            settingId: COURSE_NOTIFICATIONS_DOC_ID,
            enabled: sanitized.enabled,
            intervalSeconds: sanitized.intervalSeconds,
            displayDurationSeconds: sanitized.displayDurationSeconds,
            recipientNames: sanitized.recipientNames,
            updatedByUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        syncedCloud = true;
      }

      const headers = await getAdminAuthHeaders();
      const res = await fetch('/api/course-notifications', {
        method: 'POST',
        headers: {
          ...headers,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(sanitized),
      });

      let savedFinal = sanitized;
      if (res.ok) {
        const serverPayload = (await res.json()) as CourseNotificationsConfig;
        savedFinal = validateCourseNotificationsConfig(serverPayload).sanitized;
      } else if (!syncedCloud) {
        const errPayload = await res.json().catch(() => ({}));
        throw new Error(
          errPayload.error ||
            `Could not save notification settings (${res.status}).`
        );
      }

      setCourseNotificationsConfig(savedFinal);
      try {
        window.localStorage.setItem(
          COURSE_NOTIFICATIONS_STORAGE_KEY,
          JSON.stringify(savedFinal)
        );
        window.dispatchEvent(new Event(COURSE_NOTIFICATIONS_UPDATED_EVENT));
      } catch {
        // ignore storage quota warnings
      }

      const summary = `${
        savedFinal.enabled ? 'Enabled' : 'Disabled'
      } · ${savedFinal.recipientNames.length} recipients · every ${
        savedFinal.intervalSeconds
      }s`;
      setUploadStatusMsg({
        type: 'success',
        text: `Course Access Notifications published (${summary}).`,
      });
      return {
        ok: true,
        message: `Published live (${summary}).`,
      };
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Failed to publish Course Access Notifications.';
      setUploadStatusMsg({ type: 'error', text: msg });
      return { ok: false, message: msg };
    } finally {
      setSavingCourseNotifications(false);
    }
  };

  const handleSaveHeroOfferConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setHeroOfferErrors([]);
    const validation = validateHeroOfferConfig({
      ...heroOfferDraft,
      updatedAt: Date.now(),
    });

    if (!validation.valid) {
      setHeroOfferErrors(validation.errors);
      setUploadStatusMsg({
        type: 'error',
        text: validation.errors.join(' '),
      });
      return;
    }

    setSavingHeroOffer(true);
    try {
      const nextCfg = validation.sanitized;
      window.localStorage.setItem(
        HERO_OFFER_STORAGE_KEY,
        JSON.stringify(nextCfg)
      );
      window.dispatchEvent(new Event('weekly-ai-tools-hero-offer-updated'));

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Admin-Workspace': 'active',
      };
      if (user) {
        const idToken = await user.getIdToken().catch(() => '');
        if (idToken) headers['X-Firebase-Token'] = idToken;
      }

      const res = await fetch('/api/hero-offer', {
        method: 'POST',
        headers,
        body: JSON.stringify(nextCfg),
      });

      if (res.ok) {
        const savedServer = (await res.json()) as HeroOfferConfig;
        setHeroOfferDraft(savedServer);
        window.localStorage.setItem(
          HERO_OFFER_STORAGE_KEY,
          JSON.stringify(savedServer)
        );
        window.dispatchEvent(new Event('weekly-ai-tools-hero-offer-updated'));
      } else {
        const errPayload = await res.json().catch(() => ({}));
        throw new Error(
          errPayload.error || `Server rejected offer update (${res.status}).`
        );
      }

      setUploadStatusMsg({
        type: 'success',
        text: `Offer & Countdown settings saved and validated (Introductory: ${formatNairaPrice(
          nextCfg.introductoryPrice
        )}${
          nextCfg.campaignEnabled &&
          isGenuineCountdownConfigured(nextCfg) &&
          nextCfg.nextPrice
            ? ` -> Regular Price after ${nextCfg.initialDurationMinutes}m (and ${nextCfg.recoveryDurationMinutes}m recovery): ${formatNairaPrice(
                nextCfg.nextPrice
              )}`
            : ' · Countdown paused'
        }).`,
      });
    } catch (err) {
      setUploadStatusMsg({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Failed to save Offer settings.',
      });
    } finally {
      setSavingHeroOffer(false);
    }
  };

  const getAdminAuthHeaders = async (): Promise<Record<string, string>> => {
    const headers: Record<string, string> = {
      'X-Admin-Workspace': 'active',
    };
    if (user) {
      const idToken = await user.getIdToken().catch(() => '');
      if (idToken) headers['X-Firebase-Token'] = idToken;
    }
    return headers;
  };

  // Merge canonical 24 slots with any dynamically created carousel/gallery slots
  const allSlots = mergeCanonicalAndDynamicSlots(
    LANDING_PAGE_MEDIA_SLOTS,
    assignments
  );

  // Compute live overview analytics
  const overviewMetrics = computeAdminOverviewMetrics(
    assets,
    assignments,
    LANDING_PAGE_MEDIA_SLOTS
  );

  // Assign an asset to a single landing page slot
  const assignAssetToSlot = async (
    slotDef: SectionSlotDefinition,
    asset: MediaAssetRecord | null
  ) => {
    const existing = assignments[slotDef.slotId];
    const nowMs = Date.now();

    const localRecord: SectionAssignmentRecord = {
      slotId: slotDef.slotId,
      sectionId: slotDef.sectionId,
      sectionName: slotDef.sectionName.slice(0, 120),
      slotLabel: slotDef.slotLabel.slice(0, 160),
      expectedType: slotDef.expectedType,
      recommendedCategory: slotDef.recommendedCategory,
      assignedAssetId: asset ? asset.id.slice(0, 128) : '',
      publicId: asset ? asset.publicId.slice(0, 300) : '',
      secureUrl: asset ? asset.secureUrl.slice(0, 1000) : '',
      posterUrl: existing?.posterUrl ? existing.posterUrl.slice(0, 1000) : '',
      resourceType: asset ? asset.resourceType : 'none',
      assetTitle: asset ? asset.title.slice(0, 160) : '',
      visible: existing ? existing.visible : true,
      displayOrder: existing ? existing.displayOrder : slotDef.defaultOrder,
      updatedByUid: user?.uid || 'local_admin',
      createdAt: existing?.createdAt || nowMs,
      updatedAt: nowMs,
    };

    const nextAssignments = {
      ...assignments,
      [slotDef.slotId]: localRecord,
    };
    persistLocalAssignments(nextAssignments);

    if (user && isAuthorizedCloudAdmin) {
      try {
        await upsertSectionAssignmentInFirestore(localRecord, user.uid, 'full');
      } catch (error) {
        handleFirestoreError(
          error,
          existing ? OperationType.UPDATE : OperationType.CREATE,
          `sectionAssignments/${slotDef.slotId}`
        );
      }
    }

    setAssignModalSlot(null);
    setAssigningFromAsset(null);
    setUploadStatusMsg({
      type: 'success',
      text: asset
        ? `Assigned "${asset.title}" to ${slotDef.sectionName} (${slotDef.slotLabel}).`
        : `Removed media assignment from ${slotDef.slotLabel} (reverted to Phase 1 placeholder).`,
    });
  };

  // Batch assign multiple assets to a gallery or carousel section
  const handleConfirmBatchAssignment = async () => {
    if (!batchModalConfig || batchSelectedAssetIds.length === 0) return;

    const selectedAssets = batchSelectedAssetIds
      .map((id) => assets.find((a) => a.id === id))
      .filter((a): a is MediaAssetRecord => Boolean(a));

    const plannedPairs = planBatchSlotAssignments(
      batchModalConfig.targetSlots,
      selectedAssets,
      assignments,
      batchModalConfig.dynamicGroupIfOverflow
    );

    const nowMs = Date.now();
    const updatedMap = { ...assignments };

    for (const pair of plannedPairs) {
      const existing = updatedMap[pair.slotDef.slotId];
      updatedMap[pair.slotDef.slotId] = {
        slotId: pair.slotDef.slotId,
        sectionId: pair.slotDef.sectionId,
        sectionName: pair.slotDef.sectionName.slice(0, 120),
        slotLabel: pair.slotDef.slotLabel.slice(0, 160),
        expectedType: pair.slotDef.expectedType,
        recommendedCategory: pair.slotDef.recommendedCategory,
        assignedAssetId: pair.asset.id.slice(0, 128),
        publicId: pair.asset.publicId.slice(0, 300),
        secureUrl: pair.asset.secureUrl.slice(0, 1000),
        posterUrl: existing?.posterUrl || '',
        resourceType: pair.asset.resourceType,
        assetTitle: pair.asset.title.slice(0, 160),
        visible: existing ? existing.visible : true,
        displayOrder: existing
          ? existing.displayOrder
          : pair.slotDef.defaultOrder,
        updatedByUid: user?.uid || 'local_admin',
        createdAt: existing?.createdAt || nowMs,
        updatedAt: nowMs,
      };
    }

    persistLocalAssignments(updatedMap);

    if (user && isAuthorizedCloudAdmin) {
      try {
        for (const { slotDef } of plannedPairs) {
          const rec = updatedMap[slotDef.slotId];
          if (rec) {
            await upsertSectionAssignmentInFirestore(rec, user.uid, 'full');
          }
        }
      } catch (error) {
        handleFirestoreError(
          error,
          OperationType.WRITE,
          'sectionAssignments/batch'
        );
      }
    }

    setBatchModalConfig(null);
    setBatchSelectedAssetIds([]);
    setUploadStatusMsg({
      type: 'success',
      text: `Assigned ${plannedPairs.length} asset(s) across ${batchModalConfig.title}.`,
    });
  };

  // Add an extra dynamic slot to a carousel or gallery section and open the asset picker
  const handleAddDynamicSlot = (
    group:
      | 'mockup-carousel'
      | 'inside-gallery'
      | 'proof-feedback'
      | 'proof-creation'
      | 'proof-screenshot'
  ) => {
    const newSlot = buildDynamicSlotDefinition(group, allSlots);
    const nowMs = Date.now();
    const initialAssignment: SectionAssignmentRecord = {
      slotId: newSlot.slotId,
      sectionId: newSlot.sectionId,
      sectionName: newSlot.sectionName,
      slotLabel: newSlot.slotLabel,
      expectedType: newSlot.expectedType,
      recommendedCategory: newSlot.recommendedCategory,
      assignedAssetId: '',
      publicId: '',
      secureUrl: '',
      posterUrl: '',
      resourceType: 'none',
      assetTitle: '',
      visible: true,
      displayOrder: newSlot.defaultOrder,
      updatedByUid: user?.uid || 'local_admin',
      createdAt: nowMs,
      updatedAt: nowMs,
    };

    persistLocalAssignments({
      ...assignments,
      [newSlot.slotId]: initialAssignment,
    });

    setAssignModalSlot(newSlot);
    setSelectedAssetIdInModal('');
  };

  // Toggle visibility or change displayOrder on a slot
  const updateSlotVisibilityOrOrder = async (
    slotDef: SectionSlotDefinition,
    updates: { visible?: boolean; displayOrder?: number }
  ) => {
    const existing = assignments[slotDef.slotId];
    const newVisible =
      updates.visible !== undefined
        ? updates.visible
        : existing
        ? existing.visible
        : true;
    const newOrder =
      updates.displayOrder !== undefined
        ? Math.max(0, Math.min(1000, updates.displayOrder))
        : existing
        ? existing.displayOrder
        : slotDef.defaultOrder;

    const nowMs = Date.now();
    const updatedRecord: SectionAssignmentRecord = existing
      ? {
          ...existing,
          visible: newVisible,
          displayOrder: newOrder,
          updatedAt: nowMs,
        }
      : {
          slotId: slotDef.slotId,
          sectionId: slotDef.sectionId,
          sectionName: slotDef.sectionName.slice(0, 120),
          slotLabel: slotDef.slotLabel.slice(0, 160),
          expectedType: slotDef.expectedType,
          recommendedCategory: slotDef.recommendedCategory,
          assignedAssetId: '',
          publicId: '',
          secureUrl: '',
          posterUrl: '',
          resourceType: 'none',
          assetTitle: '',
          visible: newVisible,
          displayOrder: newOrder,
          updatedByUid: user?.uid || 'local_admin',
          createdAt: nowMs,
          updatedAt: nowMs,
        };

    persistLocalAssignments({
      ...assignments,
      [slotDef.slotId]: updatedRecord,
    });

    if (user && isAuthorizedCloudAdmin) {
      try {
        await upsertSectionAssignmentInFirestore(
          updatedRecord,
          user.uid,
          'presentation'
        );
      } catch (error) {
        handleFirestoreError(
          error,
          existing ? OperationType.UPDATE : OperationType.CREATE,
          `sectionAssignments/${slotDef.slotId}`
        );
      }
    }
  };

  // Save or replace asset metadata in Firestore & local storage (and propagate replacement to live assigned slots)
  const saveUploadedAssetRecord = async (
    cloudinaryResult: {
      public_id: string;
      secure_url: string;
      resource_type: 'image' | 'video';
      format: string;
      width?: number;
      height?: number;
      bytes?: number;
    },
    options: {
      title: string;
      altText: string;
      category: MediaCategory;
      replaceExistingAsset?: MediaAssetRecord | null;
      autoAssignSlotId?: string;
    }
  ) => {
    const cleanTitle = (
      options.title.trim() ||
      cloudinaryResult.public_id.split('/').pop() ||
      'Uploaded Asset'
    ).slice(0, 160);
    const cleanAlt = (options.altText.trim() || cleanTitle).slice(0, 300);
    const cleanPublicId = cloudinaryResult.public_id.slice(0, 300);
    const cleanSecureUrl = cloudinaryResult.secure_url.slice(0, 1000);
    const cleanFormat = (cloudinaryResult.format || 'file').slice(0, 24);
    const width = Math.min(20000, Math.max(0, cloudinaryResult.width || 0));
    const height = Math.min(20000, Math.max(0, cloudinaryResult.height || 0));
    const bytes = Math.min(500000000, Math.max(0, cloudinaryResult.bytes || 0));
    const nowMs = Date.now();

    if (options.replaceExistingAsset) {
      const targetId = options.replaceExistingAsset.id;
      const updatedAssets = assets.map((item) =>
        item.id === targetId
          ? {
              ...item,
              publicId: cleanPublicId,
              secureUrl: cleanSecureUrl,
              resourceType: cloudinaryResult.resource_type,
              format: cleanFormat,
              width,
              height,
              bytes,
              title: cleanTitle,
              altText: cleanAlt,
              category: options.category,
              updatedAt: nowMs,
            }
          : item
      );
      persistLocalAssets(updatedAssets);

      const updatedAssignments = { ...assignments };
      Object.values(updatedAssignments).forEach((assignment) => {
        if (assignment.assignedAssetId === targetId) {
          updatedAssignments[assignment.slotId] = {
            ...assignment,
            publicId: cleanPublicId,
            secureUrl: cleanSecureUrl,
            resourceType: cloudinaryResult.resource_type,
            assetTitle: cleanTitle,
            updatedAt: nowMs,
          };
        }
      });
      persistLocalAssignments(updatedAssignments);

      if (user && isAuthorizedCloudAdmin) {
        try {
          const batch = writeBatch(db);
          const assetRef = doc(db, 'mediaAssets', targetId);
          batch.update(assetRef, {
            publicId: cleanPublicId,
            secureUrl: cleanSecureUrl,
            resourceType: cloudinaryResult.resource_type,
            format: cleanFormat,
            width,
            height,
            bytes,
            title: cleanTitle,
            altText: cleanAlt,
            category: options.category,
            updatedAt: serverTimestamp(),
          });

          Object.values(assignments).forEach((assignment) => {
            if (assignment.assignedAssetId === targetId) {
              const slotRef = doc(db, 'sectionAssignments', assignment.slotId);
              batch.update(slotRef, {
                assignedAssetId: targetId,
                publicId: cleanPublicId,
                secureUrl: cleanSecureUrl,
                posterUrl: assignment.posterUrl || '',
                resourceType: cloudinaryResult.resource_type,
                assetTitle: cleanTitle,
                visible: assignment.visible,
                displayOrder: assignment.displayOrder,
                updatedByUid: user.uid,
                updatedAt: serverTimestamp(),
              });
            }
          });
          await batch.commit();
        } catch (error) {
          handleFirestoreError(
            error,
            OperationType.UPDATE,
            `mediaAssets/${targetId}`
          );
        }
      }

      setReplacingAsset(null);
      setUploadStatusMsg({
        type: 'success',
        text: `Replaced "${cleanTitle}" and automatically updated all assigned landing page sections.`,
      });
      return;
    }

    // Create new asset record
    const newId = `asset_${nowMs}_${Math.random().toString(36).slice(2, 8)}`;
    const newRecord: MediaAssetRecord = {
      id: newId,
      publicId: cleanPublicId,
      secureUrl: cleanSecureUrl,
      resourceType: cloudinaryResult.resource_type,
      format: cleanFormat,
      category: options.category,
      title: cleanTitle,
      altText: cleanAlt,
      width,
      height,
      bytes,
      uploadedByUid: user?.uid || 'local_admin',
      isPublic: true,
      createdAt: nowMs,
      updatedAt: nowMs,
    };

    const nextAssets = [newRecord, ...assets];
    persistLocalAssets(nextAssets);

    if (user && isAuthorizedCloudAdmin) {
      const assetRef = doc(db, 'mediaAssets', newId);
      try {
        await setDoc(assetRef, {
          ...newRecord,
          uploadedByUid: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(
          error,
          OperationType.CREATE,
          `mediaAssets/${newId}`
        );
      }
    }

    if (options.autoAssignSlotId) {
      const slotDef = allSlots.find(
        (s) => s.slotId === options.autoAssignSlotId
      );
      if (slotDef) {
        await assignAssetToSlot(slotDef, newRecord);
      }
    }

    setUploadTitle('');
    setUploadAltText('');
    setUploadStatusMsg({
      type: 'success',
      text: `Added "${cleanTitle}" (${options.category}) to the Media Library${
        options.autoAssignSlotId ? ' and assigned it to the selected slot' : ''
      }.`,
    });
  };

  // Upload one or more physical files to Cloudinary
  const processFilesUpload = async (
    fileList: FileList | File[],
    replaceTarget?: MediaAssetRecord | null
  ) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setUploadStatusMsg(null);

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      setUploadProgress(0);

      const isVideo =
        file.type.startsWith('video/') ||
        /\.(mp4|mov|webm|mkv|avi|m4v|3gp|ogv)$/i.test(file.name);
      const resourceType: 'image' | 'video' = isVideo ? 'video' : 'image';

      try {
        const idToken = user
          ? await user.getIdToken().catch(() => '')
          : '';

        const cloudinaryResponse = await uploadMediaToCloudinary({
          file,
          resourceType,
          folder: 'weekly_ai_tools',
          idToken,
          cloudinaryStatus,
          publicCloudNameOverride,
          unsignedPresetOverride,
          onProgress: (percent) => setUploadProgress(percent),
        });

        setUploadProgress(100);
        await saveUploadedAssetRecord(cloudinaryResponse, {
          title:
            files.length === 1 && uploadTitle
              ? uploadTitle
              : replaceTarget?.title || file.name.replace(/\.[^/.]+$/, ''),
          altText: uploadAltText || replaceTarget?.altText || '',
          category: replaceTarget ? replaceTarget.category : uploadCategory,
          replaceExistingAsset: replaceTarget || null,
          autoAssignSlotId:
            replaceTarget || files.length > 1 ? undefined : targetSlotForUpload,
        });
      } catch (err) {
        setUploadStatusMsg({
          type: 'error',
          text: err instanceof Error ? err.message : 'Upload failed.',
        });
        break;
      } finally {
        setUploadProgress(null);
      }
    }
  };

  const handleFileInputChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
    replaceTarget?: MediaAssetRecord | null
  ) => {
    const inputEl = event.currentTarget;
    if (inputEl.files && inputEl.files.length > 0) {
      const pickedFiles = Array.from(inputEl.files);
      const safeFiles: File[] = [];
      try {
        for (const file of pickedFiles) {
          safeFiles.push(await snapshotBrowserFile(file));
        }
      } catch (err) {
        inputEl.value = '';
        setUploadStatusMsg({
          type: 'error',
          text:
            err instanceof Error
              ? err.message
              : 'Could not read the selected file from device storage. Please try selecting it again.',
        });
        return;
      }
      inputEl.value = '';
      await processFilesUpload(safeFiles, replaceTarget);
    }
  };

  const handleDropFiles = async (event: React.DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDraggingOver(false);
    if (event.dataTransfer.files && event.dataTransfer.files.length > 0) {
      const droppedFiles = Array.from(event.dataTransfer.files);
      const safeFiles: File[] = [];
      try {
        for (const file of droppedFiles) {
          safeFiles.push(await snapshotBrowserFile(file));
        }
      } catch (err) {
        setUploadStatusMsg({
          type: 'error',
          text:
            err instanceof Error
              ? err.message
              : 'Could not read the dropped file from device storage. Please try again.',
        });
        return;
      }
      await processFilesUpload(safeFiles, replacingAsset);
    }
  };

  // Register an already-uploaded Cloudinary URL directly into the Media Library
  const handleRegisterExistingCloudinaryAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadStatusMsg(null);

    const trimmedUrl = existingCloudinaryUrl.trim();
    if (!trimmedUrl.startsWith('https://')) {
      setUploadStatusMsg({
        type: 'error',
        text: 'Please enter a valid HTTPS Cloudinary secure URL (starting with https://).',
      });
      return;
    }

    const derivedPublicId =
      existingPublicId.trim() ||
      trimmedUrl
        .split('/')
        .pop()
        ?.replace(/\.[^/.]+$/, '') ||
      `cloudinary_${Date.now()}`;
    const derivedExt =
      trimmedUrl.split('.').pop()?.split('?')[0]?.slice(0, 10) ||
      (existingResourceType === 'video' ? 'mp4' : 'jpg');

    await saveUploadedAssetRecord(
      {
        public_id: derivedPublicId,
        secure_url: trimmedUrl,
        resource_type: existingResourceType,
        format: derivedExt,
        width: 1920,
        height: 1080,
        bytes: existingResourceType === 'video' ? 4250000 : 480000,
      },
      {
        title: uploadTitle || derivedPublicId,
        altText: uploadAltText || uploadTitle || derivedPublicId,
        category: replacingAsset ? replacingAsset.category : uploadCategory,
        replaceExistingAsset: replacingAsset,
        autoAssignSlotId: replacingAsset ? undefined : targetSlotForUpload,
      }
    );

    setExistingCloudinaryUrl('');
    setExistingPublicId('');
    setShowRegisterUrlForm(false);
  };

  // Initiate asset deletion (enforces Live Assignment Guard)
  const requestDeleteAsset = async (asset: MediaAssetRecord) => {
    const guard = checkAssetDeletionGuard(asset.id, assignments);
    if (!guard.canDeleteImmediately) {
      setDeleteGuardState({
        asset,
        assignedSlots: guard.assignedSlots,
        resolutionMode: 'empty-placeholder',
        replacementAssetId: '',
      });
      return;
    }
    await executeDeleteAsset(asset, [], 'empty-placeholder', '');
  };

  const executeDeleteAsset = async (
    asset: MediaAssetRecord,
    slotsToResolve: SectionAssignmentRecord[],
    resolutionMode: 'empty-placeholder' | 'replace',
    replacementAssetId: string
  ) => {
    const replacementAsset =
      resolutionMode === 'replace'
        ? assets.find((a) => a.id === replacementAssetId) || null
        : null;

    if (resolutionMode === 'replace' && !replacementAsset) {
      setUploadStatusMsg({
        type: 'error',
        text: 'Please select a valid replacement asset before confirming deletion.',
      });
      return;
    }

    const nowMs = Date.now();
    const updatedAssignments = { ...assignments };

    slotsToResolve.forEach((slot) => {
      if (replacementAsset) {
        updatedAssignments[slot.slotId] = {
          ...slot,
          assignedAssetId: replacementAsset.id,
          publicId: replacementAsset.publicId,
          secureUrl: replacementAsset.secureUrl,
          resourceType: replacementAsset.resourceType,
          assetTitle: replacementAsset.title,
          updatedAt: nowMs,
        };
      } else {
        updatedAssignments[slot.slotId] = {
          ...slot,
          assignedAssetId: '',
          publicId: '',
          secureUrl: '',
          posterUrl: '',
          resourceType: 'none',
          assetTitle: '',
          updatedAt: nowMs,
        };
      }
    });

    persistLocalAssignments(updatedAssignments);
    persistLocalAssets(assets.filter((item) => item.id !== asset.id));

    try {
      const idToken = user
        ? await user.getIdToken().catch(() => '')
        : '';
      const destroyHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Admin-Workspace': 'active',
      };
      if (idToken) {
        destroyHeaders['X-Firebase-Token'] = idToken;
      }
      await fetch('/api/cloudinary/destroy', {
        method: 'POST',
        headers: destroyHeaders,
        body: JSON.stringify({
          publicId: asset.publicId,
          resourceType: asset.resourceType,
        }),
      }).catch(() => {});
    } catch {
      // ignore remote destroy errors
    }

    if (user && isAuthorizedCloudAdmin) {
      try {

        const batch = writeBatch(db);
        slotsToResolve.forEach((slot) => {
          const slotRef = doc(db, 'sectionAssignments', slot.slotId);
          if (replacementAsset) {
            batch.update(slotRef, {
              assignedAssetId: replacementAsset.id,
              publicId: replacementAsset.publicId,
              secureUrl: replacementAsset.secureUrl,
              posterUrl: slot.posterUrl || '',
              resourceType: replacementAsset.resourceType,
              assetTitle: replacementAsset.title,
              visible: slot.visible,
              displayOrder: slot.displayOrder,
              updatedByUid: user.uid,
              updatedAt: serverTimestamp(),
            });
          } else {
            batch.update(slotRef, {
              assignedAssetId: '',
              publicId: '',
              secureUrl: '',
              posterUrl: '',
              resourceType: 'none',
              assetTitle: '',
              visible: slot.visible,
              displayOrder: slot.displayOrder,
              updatedByUid: user.uid,
              updatedAt: serverTimestamp(),
            });
          }
        });

        batch.delete(doc(db, 'mediaAssets', asset.id));
        await batch.commit();
      } catch (error) {
        handleFirestoreError(
          error,
          OperationType.DELETE,
          `mediaAssets/${asset.id}`
        );
      }
    }

    setDeleteGuardState(null);
    setUploadStatusMsg({
      type: 'info',
      text: `Deleted "${asset.title}" from the Media Library.`,
    });
  };

  // =========================================================================
  // FIRESTORE SECTION ASSIGNMENT UPSERT HELPER (Schema-Safe & Idempotent)
  // =========================================================================
  const sanitizeHttpsUrl = (raw?: string | null): string => {
    const trimmed = (raw || '').trim().slice(0, 1000);
    return trimmed.startsWith('https://') ? trimmed : '';
  };

  const sanitizeFocalPosition = (
    raw?: string | null
  ): MediaFocalPosition => {
    if (
      raw === 'center' ||
      raw === 'top' ||
      raw === 'top-center' ||
      raw === 'bottom' ||
      raw === 'left' ||
      raw === 'right'
    ) {
      return raw;
    }
    return 'center';
  };

  const sanitizeObjectFit = (raw?: string | null): MediaObjectFit =>
    raw === 'contain' ? 'contain' : 'cover';

  const sanitizeDisplayOrder = (raw: unknown, fallback: number): number => {
    const num =
      typeof raw === 'number' && Number.isFinite(raw) ? raw : fallback;
    return Math.max(0, Math.min(1000, Math.round(num)));
  };

  const sanitizeMediaCategory = (raw?: string | null): MediaCategory => {
    if (raw && (MEDIA_CATEGORIES as readonly string[]).includes(raw)) {
      return raw as MediaCategory;
    }
    return 'General Website Media';
  };

  const upsertSectionAssignmentInFirestore = async (
    record: SectionAssignmentRecord,
    adminUid: string,
    mode: 'full' | 'presentation'
  ) => {
    const docRef = doc(db, 'sectionAssignments', record.slotId);
    const existingSnap = await getDoc(docRef);

    const safeSectionName =
      (record.sectionName || 'Website Section').trim().slice(0, 120) ||
      'Website Section';
    const safeSlotLabel =
      (record.slotLabel || record.slotId).trim().slice(0, 160) ||
      record.slotId;
    const safeExpectedType: 'image' | 'video' | 'any' =
      record.expectedType === 'image' || record.expectedType === 'video'
        ? record.expectedType
        : 'any';
    const safeRecommendedCategory = sanitizeMediaCategory(
      record.recommendedCategory
    );
    const safeAssignedAssetId = (record.assignedAssetId || '').slice(0, 128);
    const safePublicId = (record.publicId || '').slice(0, 300);
    const safeSecureUrl = sanitizeHttpsUrl(record.secureUrl);
    const safePosterUrl = sanitizeHttpsUrl(record.posterUrl);
    const safeResourceType: 'image' | 'video' | 'none' =
      safeSecureUrl &&
      (record.resourceType === 'image' || record.resourceType === 'video')
        ? record.resourceType
        : 'none';
    const safeAssetTitle = (record.assetTitle || '').slice(0, 160);
    const safeVisible = Boolean(record.visible);
    const safeDisplayOrder = sanitizeDisplayOrder(record.displayOrder, 1);
    const safeFocalPosition = sanitizeFocalPosition(record.focalPosition);
    const safeObjectFit = sanitizeObjectFit(record.objectFit);
    const safeAltText = (record.altText || '').trim().slice(0, 300);

    if (existingSnap.exists()) {
      const existingData = existingSnap.data() as Record<string, unknown>;
      if (mode === 'presentation') {
        const updatePayload: Record<string, unknown> = {
          visible: safeVisible,
          displayOrder: safeDisplayOrder,
          focalPosition: safeFocalPosition,
          objectFit: safeObjectFit,
          altText: safeAltText,
          updatedByUid: adminUid,
          updatedAt: serverTimestamp(),
        };
        if (typeof existingData.posterUrl !== 'string') {
          updatePayload.posterUrl = safePosterUrl;
        }
        if (
          typeof existingData.sectionName !== 'string' ||
          !existingData.sectionName
        ) {
          updatePayload.sectionName = safeSectionName;
        }
        if (
          typeof existingData.slotLabel !== 'string' ||
          !existingData.slotLabel
        ) {
          updatePayload.slotLabel = safeSlotLabel;
        }
        if (
          existingData.expectedType !== 'image' &&
          existingData.expectedType !== 'video' &&
          existingData.expectedType !== 'any'
        ) {
          updatePayload.expectedType = safeExpectedType;
        }
        if (
          typeof existingData.recommendedCategory !== 'string' ||
          !existingData.recommendedCategory
        ) {
          updatePayload.recommendedCategory = safeRecommendedCategory;
        }
        await updateDoc(docRef, updatePayload);
      } else {
        await updateDoc(docRef, {
          sectionName: safeSectionName,
          slotLabel: safeSlotLabel,
          expectedType: safeExpectedType,
          recommendedCategory: safeRecommendedCategory,
          assignedAssetId: safeAssignedAssetId,
          publicId: safePublicId,
          secureUrl: safeSecureUrl,
          posterUrl: safePosterUrl,
          resourceType: safeResourceType,
          assetTitle: safeAssetTitle,
          visible: safeVisible,
          displayOrder: safeDisplayOrder,
          focalPosition: safeFocalPosition,
          objectFit: safeObjectFit,
          altText: safeAltText,
          updatedByUid: adminUid,
          updatedAt: serverTimestamp(),
        });
      }
      return;
    }

    await setDoc(docRef, {
      slotId: record.slotId.slice(0, 128),
      sectionId:
        (record.sectionId || 'website').trim().slice(0, 100) || 'website',
      sectionName: safeSectionName,
      slotLabel: safeSlotLabel,
      expectedType: safeExpectedType,
      recommendedCategory: safeRecommendedCategory,
      assignedAssetId: safeAssignedAssetId,
      publicId: safePublicId,
      secureUrl: safeSecureUrl,
      posterUrl: safePosterUrl,
      resourceType: safeResourceType,
      assetTitle: safeAssetTitle,
      visible: safeVisible,
      displayOrder: safeDisplayOrder,
      focalPosition: safeFocalPosition,
      objectFit: safeObjectFit,
      altText: safeAltText,
      updatedByUid: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  };

  // =========================================================================
  // WEBSITE MEDIA MANAGER HANDLERS (Atomic Cloudinary Upload & Slot Isolation)
  // =========================================================================
  const handleWebsiteMediaAssignExisting = async (
    slotSpec: WebsiteMediaSlotSpec,
    asset: MediaAssetRecord,
    options: {
      altText: string;
      focalPosition: MediaFocalPosition;
      objectFit: MediaObjectFit;
      visible: boolean;
    }
  ): Promise<{ ok: boolean; error?: string }> => {
    const slotDef = toSectionSlotDefinition(slotSpec);
    const existing = assignments[slotDef.slotId];
    const nowMs = Date.now();
    const cleanAlt = options.altText.trim().slice(0, 300);

    const localRecord: SectionAssignmentRecord = {
      slotId: slotDef.slotId,
      sectionId: slotDef.sectionId,
      sectionName: slotDef.sectionName.slice(0, 120),
      slotLabel: slotDef.slotLabel.slice(0, 160),
      expectedType: slotDef.expectedType,
      recommendedCategory: slotDef.recommendedCategory,
      assignedAssetId: asset.id.slice(0, 128),
      publicId: asset.publicId.slice(0, 300),
      secureUrl: sanitizeHttpsUrl(asset.secureUrl),
      posterUrl: sanitizeHttpsUrl(existing?.posterUrl),
      resourceType: asset.resourceType,
      assetTitle: asset.title.slice(0, 160),
      visible: options.visible,
      displayOrder: sanitizeDisplayOrder(
        existing ? existing.displayOrder : slotDef.defaultOrder,
        slotDef.defaultOrder
      ),
      focalPosition: sanitizeFocalPosition(options.focalPosition),
      objectFit: sanitizeObjectFit(options.objectFit),
      altText: cleanAlt,
      updatedByUid: user?.uid || 'local_admin',
      createdAt: existing?.createdAt || nowMs,
      updatedAt: nowMs,
    };

    if (user && isAuthorizedCloudAdmin) {
      try {
        await upsertSectionAssignmentInFirestore(localRecord, user.uid, 'full');
      } catch (error) {
        return {
          ok: false,
          error:
            error instanceof Error
              ? `Database save failed: ${error.message}`
              : 'Database save failed. Existing website visual was preserved.',
        };
      }
    }

    persistLocalAssignments({
      ...assignments,
      [slotDef.slotId]: localRecord,
    });

    return { ok: true };
  };

  const handleWebsiteMediaUploadAndReplace = async (
    slotSpec: WebsiteMediaSlotSpec,
    file: File,
    options: {
      altText: string;
      focalPosition: MediaFocalPosition;
      objectFit: MediaObjectFit;
      visible: boolean;
      onProgress: (percent: number) => void;
    }
  ): Promise<{ ok: boolean; error?: string; assetTitle?: string }> => {
    const isVideo =
      file.type.startsWith('video/') ||
      /\.(mp4|mov|webm|mkv|avi|m4v|3gp|ogv)$/i.test(file.name);
    const resourceType: 'image' | 'video' = isVideo ? 'video' : 'image';

    try {
      const idToken = user ? await user.getIdToken().catch(() => '') : '';

      const cloudinaryResponse = await uploadMediaToCloudinary({
        file,
        resourceType,
        folder: 'weekly_ai_tools',
        idToken,
        cloudinaryStatus,
        publicCloudNameOverride,
        unsignedPresetOverride,
        onProgress: options.onProgress,
      });

      options.onProgress(95);

      const nowMs = Date.now();
      const cleanTitle = (
        file.name.replace(/\.[^/.]+$/, '').trim() || slotSpec.slotName
      ).slice(0, 160);
      const cleanAlt = (
        options.altText.trim() ||
        cleanTitle ||
        slotSpec.defaultAltText
      ).slice(0, 300);

      const newId = `asset_${nowMs}_${Math.random().toString(36).slice(2, 8)}`;
      const safeSecureUrl = sanitizeHttpsUrl(cloudinaryResponse.secure_url);
      if (!safeSecureUrl) {
        return {
          ok: false,
          error:
            'Upload completed but returned an invalid media URL. Existing website visual was preserved.',
        };
      }
      const safeResourceType: 'image' | 'video' =
        cloudinaryResponse.resource_type === 'video' ? 'video' : 'image';
      const safeCategory = sanitizeMediaCategory(slotSpec.recommendedCategory);
      const safeWidth = Number.isFinite(cloudinaryResponse.width)
        ? Math.min(20000, Math.max(0, Math.round(cloudinaryResponse.width || 0)))
        : 0;
      const safeHeight = Number.isFinite(cloudinaryResponse.height)
        ? Math.min(20000, Math.max(0, Math.round(cloudinaryResponse.height || 0)))
        : 0;
      const safeBytes = Number.isFinite(cloudinaryResponse.bytes)
        ? Math.min(500000000, Math.max(0, Math.round(cloudinaryResponse.bytes || 0)))
        : 0;

      const newAsset: MediaAssetRecord = {
        id: newId,
        publicId: (cloudinaryResponse.public_id || newId).slice(0, 300),
        secureUrl: safeSecureUrl,
        resourceType: safeResourceType,
        format: (cloudinaryResponse.format || 'file').trim().slice(0, 24) || 'file',
        category: safeCategory,
        title: cleanTitle,
        altText: cleanAlt,
        width: safeWidth,
        height: safeHeight,
        bytes: safeBytes,
        uploadedByUid: user?.uid || 'local_admin',
        isPublic: true,
        createdAt: nowMs,
        updatedAt: nowMs,
      };

      if (user && isAuthorizedCloudAdmin) {
        const assetRef = doc(db, 'mediaAssets', newId);
        await setDoc(assetRef, {
          id: newAsset.id,
          publicId: newAsset.publicId,
          secureUrl: newAsset.secureUrl,
          resourceType: newAsset.resourceType,
          format: newAsset.format,
          category: newAsset.category,
          title: newAsset.title,
          altText: newAsset.altText,
          width: newAsset.width,
          height: newAsset.height,
          bytes: newAsset.bytes,
          uploadedByUid: user.uid,
          isPublic: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const assignRes = await handleWebsiteMediaAssignExisting(
        slotSpec,
        newAsset,
        {
          altText: cleanAlt,
          focalPosition: options.focalPosition,
          objectFit: options.objectFit,
          visible: options.visible,
        }
      );

      if (!assignRes.ok) {
        return { ok: false, error: assignRes.error };
      }

      persistLocalAssets([newAsset, ...assets]);
      options.onProgress(100);
      return { ok: true, assetTitle: cleanTitle };
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'Upload failed. Existing website visual was preserved.',
      };
    }
  };

  const handleWebsiteMediaSavePresentation = async (
    slotSpec: WebsiteMediaSlotSpec,
    settings: {
      focalPosition: MediaFocalPosition;
      objectFit: MediaObjectFit;
      altText: string;
      visible: boolean;
    }
  ): Promise<{ ok: boolean; error?: string }> => {
    const slotDef = toSectionSlotDefinition(slotSpec);
    const existing = assignments[slotDef.slotId];
    const nowMs = Date.now();
    const cleanAlt = settings.altText.trim().slice(0, 300);

    const updatedRecord: SectionAssignmentRecord = existing
      ? {
          ...existing,
          focalPosition: sanitizeFocalPosition(settings.focalPosition),
          objectFit: sanitizeObjectFit(settings.objectFit),
          altText: cleanAlt,
          visible: settings.visible,
          updatedAt: nowMs,
        }
      : {
          slotId: slotDef.slotId,
          sectionId: slotDef.sectionId,
          sectionName: slotDef.sectionName.slice(0, 120),
          slotLabel: slotDef.slotLabel.slice(0, 160),
          expectedType: slotDef.expectedType,
          recommendedCategory: slotDef.recommendedCategory,
          assignedAssetId: '',
          publicId: '',
          secureUrl: '',
          posterUrl: '',
          resourceType: 'none',
          assetTitle: '',
          visible: settings.visible,
          displayOrder: slotDef.defaultOrder,
          focalPosition: sanitizeFocalPosition(settings.focalPosition),
          objectFit: sanitizeObjectFit(settings.objectFit),
          altText: cleanAlt,
          updatedByUid: user?.uid || 'local_admin',
          createdAt: nowMs,
          updatedAt: nowMs,
        };

    if (user && isAuthorizedCloudAdmin) {
      try {
        await upsertSectionAssignmentInFirestore(
          updatedRecord,
          user.uid,
          'presentation'
        );
      } catch (error) {
        return {
          ok: false,
          error:
            error instanceof Error
              ? error.message
              : 'Could not save presentation settings.',
        };
      }
    }

    persistLocalAssignments({
      ...assignments,
      [slotDef.slotId]: updatedRecord,
    });

    return { ok: true };
  };

  const handleWebsiteMediaRestoreDefault = async (
    slotSpec: WebsiteMediaSlotSpec,
    deleteUnusedRemoteAsset: boolean
  ): Promise<{ ok: boolean; error?: string }> => {
    const slotDef = toSectionSlotDefinition(slotSpec);
    const existing = assignments[slotDef.slotId];
    const nowMs = Date.now();
    const prevAssetId = existing?.assignedAssetId || '';
    const prevAsset = prevAssetId
      ? assets.find((a) => a.id === prevAssetId) || null
      : null;

    const resetRecord: SectionAssignmentRecord = {
      slotId: slotDef.slotId,
      sectionId: slotDef.sectionId,
      sectionName: slotDef.sectionName.slice(0, 120),
      slotLabel: slotDef.slotLabel.slice(0, 160),
      expectedType: slotDef.expectedType,
      recommendedCategory: slotDef.recommendedCategory,
      assignedAssetId: '',
      publicId: '',
      secureUrl: '',
      posterUrl: '',
      resourceType: 'none',
      assetTitle: '',
      visible: true,
      displayOrder: sanitizeDisplayOrder(
        existing ? existing.displayOrder : slotDef.defaultOrder,
        slotDef.defaultOrder
      ),
      focalPosition: sanitizeFocalPosition(slotSpec.defaultFocalPosition),
      objectFit: sanitizeObjectFit(slotSpec.defaultObjectFit),
      altText: slotSpec.defaultAltText.slice(0, 300),
      updatedByUid: user?.uid || 'local_admin',
      createdAt: existing?.createdAt || nowMs,
      updatedAt: nowMs,
    };

    if (user && isAuthorizedCloudAdmin) {
      try {
        await upsertSectionAssignmentInFirestore(resetRecord, user.uid, 'full');
      } catch (error) {
        return {
          ok: false,
          error:
            error instanceof Error
              ? error.message
              : 'Could not restore slot default in database.',
        };
      }
    }

    const nextAssignments = {
      ...assignments,
      [slotDef.slotId]: resetRecord,
    };
    persistLocalAssignments(nextAssignments);

    // Only delete from Cloudinary if explicitly requested AND confirmed unreferenced elsewhere
    if (
      deleteUnusedRemoteAsset &&
      prevAsset &&
      !isAssetReferencedElsewhere(prevAsset.id, slotDef.slotId, assignments)
    ) {
      persistLocalAssets(assets.filter((item) => item.id !== prevAsset.id));
      try {
        const idToken = user
          ? await user.getIdToken().catch(() => '')
          : '';
        const destroyHeaders: Record<string, string> = {
          'Content-Type': 'application/json',
          'X-Admin-Workspace': 'active',
        };
        if (idToken) {
          destroyHeaders['X-Firebase-Token'] = idToken;
        }
        await fetch('/api/cloudinary/destroy', {
          method: 'POST',
          headers: destroyHeaders,
          body: JSON.stringify({
            publicId: prevAsset.publicId,
            resourceType: prevAsset.resourceType,
          }),
        }).catch(() => {});
      } catch {
        // ignore remote destroy errors
      }
      if (user && isAuthorizedCloudAdmin) {
        try {
          const batch = writeBatch(db);
          batch.delete(doc(db, 'mediaAssets', prevAsset.id));
          await batch.commit();
        } catch {
          // non-blocking cleanup failure
        }
      }
    }

    return { ok: true };
  };

  // Filtered assets for Media Library view
  const filteredAssets = assets.filter((asset) => {
    const matchesCategory =
      filterCategory === 'All' || asset.category === filterCategory;
    const matchesType =
      filterType === 'all' || asset.resourceType === filterType;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      asset.title.toLowerCase().includes(q) ||
      asset.publicId.toLowerCase().includes(q) ||
      asset.category.toLowerCase().includes(q);
    return matchesCategory && matchesType && matchesSearch;
  });

  // Reusable Slot Control Card component used across Landing Page Manager and dedicated section screens
  const renderSlotControlCard = (
    slotDef: SectionSlotDefinition,
    index: number,
    totalInGroup: number
  ) => {
    const assigned = assignments[slotDef.slotId];
    const hasAsset = Boolean(
      assigned && assigned.assignedAssetId && assigned.secureUrl
    );
    const isVisible = assigned ? assigned.visible : true;
    const currentOrder = assigned?.displayOrder ?? slotDef.defaultOrder;
    const previewThumb =
      hasAsset && assigned
        ? assigned.resourceType === 'video'
          ? getCloudinaryVideoPosterUrl(assigned.secureUrl, { width: 640 }) ||
            getOptimizedCloudinaryUrl(assigned.secureUrl, {
              width: 640,
              quality: 'auto:eco',
            })
          : getOptimizedCloudinaryUrl(assigned.secureUrl, { width: 640 })
        : '';
    const isPosterImageThumb = Boolean(
      hasAsset &&
        assigned?.resourceType === 'video' &&
        getCloudinaryVideoPosterUrl(assigned.secureUrl, { width: 640 })
    );

    return (
      <div
        key={slotDef.slotId}
        className="rounded-2xl bg-[#101323] border border-[#F5F6F8]/12 overflow-hidden flex flex-col justify-between"
      >
        <div>
          {/* Visual Media Preview Box */}
          <div className="relative aspect-video bg-[#0C0E1B] border-b border-[#F5F6F8]/10 flex items-center justify-center overflow-hidden">
            {hasAsset && assigned ? (
              assigned.resourceType === 'video' && !isPosterImageThumb ? (
                <video
                  src={previewThumb}
                  className="h-full w-full object-cover"
                  muted
                  playsInline
                  preload="none"
                />
              ) : (
                <img
                  src={previewThumb}
                  alt={assigned.assetTitle || slotDef.slotLabel}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              )
            ) : (
              <div className="p-4 text-center">
                <p className="text-xs font-mono-num text-[#C8F542]">
                  Ratio {slotDef.aspectRatio} · Unassigned Slot
                </p>
                <p className="mt-1 text-xs text-[#9BA3B8]">
                  Phase 1 Placeholder Active on Public Page
                </p>
              </div>
            )}

            <div className="absolute top-3 left-3 flex items-center gap-1.5">
              <span
                className={`rounded-md px-2 py-0.5 text-[11px] font-mono-num font-semibold ${
                  hasAsset
                    ? isVisible
                      ? 'bg-[#C8F542] text-[#101323]'
                      : 'bg-[#161A2E]/90 text-[#9BA3B8] border border-[#F5F6F8]/15'
                    : 'bg-[#161A2E]/90 text-[#9BA3B8] border border-[#F5F6F8]/15'
                }`}
              >
                {hasAsset
                  ? isVisible
                    ? 'Live Media'
                    : 'Hidden'
                  : 'Needs Media'}
              </span>
            </div>

            <div className="absolute top-3 right-3 rounded-md bg-[#101323]/90 border border-[#F5F6F8]/15 px-2 py-0.5 text-[11px] font-mono-num text-[#F5F6F8]">
              Order #{currentOrder}
            </div>
          </div>

          {/* Slot Metadata */}
          <div className="p-5">
            <div className="flex items-center justify-between gap-2 text-xs text-[#9BA3B8]">
              <span className="font-semibold text-[#8B5CF6]">
                {slotDef.recommendedCategory}
              </span>
              <span className="font-mono-num text-[11px]">
                Slot: {slotDef.slotId}
              </span>
            </div>

            <h4 className="mt-1.5 text-base font-bold text-[#F5F6F8] leading-snug">
              {slotDef.slotLabel}
            </h4>

            {hasAsset && assigned ? (
              <div className="mt-3 rounded-xl bg-[#161A2E] border border-[#C8F542]/30 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#F5F6F8] truncate">
                    {assigned.assetTitle}
                  </span>
                  <span className="text-[11px] font-mono-num text-[#C8F542] uppercase shrink-0">
                    {assigned.resourceType}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] font-mono-num text-[#9BA3B8] truncate">
                  Public ID: {assigned.publicId}
                </p>
              </div>
            ) : (
              <p className="mt-2 text-xs text-[#9BA3B8] leading-relaxed">
                Select an uploaded asset from the Media Library or upload a new file directly for this section.
              </p>
            )}
          </div>
        </div>

        {/* Slot Action Controls */}
        <div className="px-5 py-3.5 bg-[#161A2E]/60 border-t border-[#F5F6F8]/10 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setAssignModalSlot(slotDef);
                setSelectedAssetIdInModal(assigned?.assignedAssetId || '');
              }}
              className="rounded-lg bg-[#C8F542] px-3 py-1.5 text-xs font-semibold text-[#101323] hover:bg-[#d4f862] cursor-pointer"
            >
              {hasAsset ? 'Replace Asset' : 'Choose Asset'}
            </button>

            <button
              type="button"
              onClick={() => {
                setTargetSlotForUpload(slotDef.slotId);
                setUploadCategory(slotDef.recommendedCategory);
                setActiveNav('media-library');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="rounded-lg border border-[#F5F6F8]/15 bg-[#101323] px-2.5 py-1.5 text-xs font-semibold text-[#F5F6F8] hover:border-[#C8F542]/40 cursor-pointer"
            >
              Upload New
            </button>

            {hasAsset && assigned && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setPreviewAsset({
                      title: assigned.assetTitle,
                      secureUrl: assigned.secureUrl,
                      resourceType:
                        assigned.resourceType === 'video' ? 'video' : 'image',
                      publicId: assigned.publicId,
                    })
                  }
                  className="rounded-lg border border-[#F5F6F8]/15 px-2.5 py-1.5 text-xs font-semibold text-[#F5F6F8] hover:bg-[#161A2E] cursor-pointer"
                >
                  Preview
                </button>

                <button
                  type="button"
                  onClick={() => assignAssetToSlot(slotDef, null)}
                  className="rounded-lg border border-red-500/30 px-2.5 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-950/30 cursor-pointer"
                >
                  Remove
                </button>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label={
                isVisible
                  ? `Hide ${slotDef.slotLabel}`
                  : `Show ${slotDef.slotLabel}`
              }
              onClick={() =>
                updateSlotVisibilityOrOrder(slotDef, {
                  visible: !isVisible,
                })
              }
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-medium cursor-pointer ${
                isVisible
                  ? 'border-[#F5F6F8]/15 text-[#F5F6F8]'
                  : 'border-[#F5F6F8]/10 text-[#9BA3B8]'
              }`}
            >
              {isVisible ? (
                <Eye className="w-3.5 h-3.5 text-[#C8F542]" />
              ) : (
                <EyeOff className="w-3.5 h-3.5 text-[#9BA3B8]" />
              )}
            </button>

            <button
              type="button"
              aria-label={`Move ${slotDef.slotLabel} earlier`}
              disabled={index === 0}
              onClick={() =>
                updateSlotVisibilityOrOrder(slotDef, {
                  displayOrder: Math.max(1, currentOrder - 1),
                })
              }
              className="rounded-lg border border-[#F5F6F8]/15 p-1.5 text-[#9BA3B8] hover:text-[#F5F6F8] disabled:opacity-30 cursor-pointer"
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              aria-label={`Move ${slotDef.slotLabel} later`}
              disabled={index === totalInGroup - 1}
              onClick={() =>
                updateSlotVisibilityOrOrder(slotDef, {
                  displayOrder: currentOrder + 1,
                })
              }
              className="rounded-lg border border-[#F5F6F8]/15 p-1.5 text-[#9BA3B8] hover:text-[#F5F6F8] disabled:opacity-30 cursor-pointer"
            >
              <ArrowDown className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  // 1. Loading Auth Gate
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#101323] text-[#F5F6F8] flex items-center justify-center p-6">
        <p className="text-sm font-mono-num text-[#9BA3B8]">
          Verifying administrator session...
        </p>
      </div>
    );
  }

  // 2. Unauthenticated or Unauthorized Gate (Protected Admin Route)
  if (!canAccessDashboard) {
    return (
      <div className="min-h-screen bg-[#101323] text-[#F5F6F8] flex flex-col justify-between p-6">
        <div className="mx-auto w-full max-w-6xl flex items-center justify-between py-4 border-b border-[#F5F6F8]/10">
          <span className="text-lg font-extrabold tracking-tight">
            Weekly AI Tools · Protected Admin
          </span>
          <button
            type="button"
            onClick={onNavigatePublic}
            className="text-xs font-semibold text-[#9BA3B8] hover:text-[#F5F6F8] cursor-pointer"
          >
            Return to Public Landing Page
          </button>
        </div>

        <div className="mx-auto my-auto w-full max-w-md rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/15 p-7 sm:p-9 shadow-2xl">
          <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-[#101323] border border-[#C8F542]/30">
            <Lock className="w-6 h-6 text-[#C8F542]" aria-hidden="true" />
          </div>

          <p className="text-xs font-mono-num text-[#C8F542]">
            Protected Admin Route (/admin)
          </p>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#F5F6F8]">
            Cloudinary Media Management System
          </h1>
          <p className="mt-3 text-sm text-[#9BA3B8] leading-relaxed">
            Sign in with your administrator Google account for live cloud sync, or open the Local Admin Workspace to manage sections and test media assignments in your browser session.
          </p>

          {user && !isAuthorizedCloudAdmin && (
            <div className="mt-5 rounded-xl bg-[#101323] border border-red-500/40 p-4 text-xs text-red-300 space-y-2">
              <p className="font-semibold">
                Cloud Write Access Restricted for {user.email || 'current account'}
              </p>
              <p>
                Only the verified project administrator ({BOOTSTRAPPED_ADMIN_EMAIL}) is permitted to write to cloud Firestore.
              </p>
            </div>
          )}

          {authError && (
            <div className="mt-4 rounded-xl bg-[#101323] border border-red-500/40 p-3.5 text-xs text-red-300">
              {authError}
            </div>
          )}

          <div className="mt-7 space-y-3">
            {!user ? (
              <Button
                variant="primary"
                size="lg"
                className="w-full"
                onClick={handleSignIn}
              >
                Sign In with Google (Admin Auth)
              </Button>
            ) : (
              <Button
                variant="secondary"
                size="md"
                className="w-full"
                onClick={handleSignOut}
              >
                Sign Out and Switch Account
              </Button>
            )}

            <Button
              variant="secondary"
              size="md"
              className="w-full"
              onClick={handleEnterLocalWorkspace}
            >
              Open CMS Dashboard (Local Admin Session)
            </Button>

            <Button
              variant="ghost"
              size="sm"
              className="w-full"
              onClick={onNavigatePublic}
            >
              Back to Public Landing Page
            </Button>
          </div>
        </div>

        <div className="mx-auto w-full max-w-6xl py-4 text-center text-xs text-[#9BA3B8]">
          Zero-Trust Firestore Rules & Server-Verified Firebase ID Token Protection
        </div>
      </div>
    );
  }

  const activeNavDefinition =
    ADMIN_NAV_SECTIONS.find((s) => s.id === activeNav) || ADMIN_NAV_SECTIONS[0];

  // Slots for dedicated section screens
  const heroSlots = allSlots
    .filter((s) => s.sectionId === 'hero')
    .sort(
      (a, b) =>
        (assignments[a.slotId]?.displayOrder ?? a.defaultOrder) -
        (assignments[b.slotId]?.displayOrder ?? b.defaultOrder)
    );

  const problemRoadblockSlots = allSlots
    .filter((s) => s.sectionId === 'the-problem')
    .sort(
      (a, b) =>
        (assignments[a.slotId]?.displayOrder ?? a.defaultOrder) -
        (assignments[b.slotId]?.displayOrder ?? b.defaultOrder)
    );

  const discoverySlots = allSlots
    .filter((s) => s.sectionId === 'ai-discovery-showcase')
    .sort(
      (a, b) =>
        (assignments[a.slotId]?.displayOrder ?? a.defaultOrder) -
        (assignments[b.slotId]?.displayOrder ?? b.defaultOrder)
    );

  const mockupSlots = allSlots
    .filter((s) => s.sectionId === 'membership-introduction')
    .sort(
      (a, b) =>
        (assignments[a.slotId]?.displayOrder ?? a.defaultOrder) -
        (assignments[b.slotId]?.displayOrder ?? b.defaultOrder)
    );

  const resourceSlots = allSlots
    .filter((s) => s.sectionId === 'resource-showcase')
    .sort(
      (a, b) =>
        (assignments[a.slotId]?.displayOrder ?? a.defaultOrder) -
        (assignments[b.slotId]?.displayOrder ?? b.defaultOrder)
    );

  const insideGallerySlots = allSlots
    .filter((s) => s.sectionId === 'inside-telegram-membership')
    .sort(
      (a, b) =>
        (assignments[a.slotId]?.displayOrder ?? a.defaultOrder) -
        (assignments[b.slotId]?.displayOrder ?? b.defaultOrder)
    );

  const proofFeedbackSlots = allSlots
    .filter((s) => s.slotId.startsWith('proof-feedback-'))
    .sort(
      (a, b) =>
        (assignments[a.slotId]?.displayOrder ?? a.defaultOrder) -
        (assignments[b.slotId]?.displayOrder ?? b.defaultOrder)
    );

  const proofCreationSlots = allSlots
    .filter((s) => s.slotId.startsWith('proof-creation-'))
    .sort(
      (a, b) =>
        (assignments[a.slotId]?.displayOrder ?? a.defaultOrder) -
        (assignments[b.slotId]?.displayOrder ?? b.defaultOrder)
    );

  const proofScreenshotSlots = allSlots
    .filter((s) => s.slotId.startsWith('proof-telegram-screenshot-'))
    .sort(
      (a, b) =>
        (assignments[a.slotId]?.displayOrder ?? a.defaultOrder) -
        (assignments[b.slotId]?.displayOrder ?? b.defaultOrder)
    );

  const proofExperienceSlots = allSlots
    .filter((s) => s.slotId.startsWith('proof-experience-'))
    .sort(
      (a, b) =>
        (assignments[a.slotId]?.displayOrder ?? a.defaultOrder) -
        (assignments[b.slotId]?.displayOrder ?? b.defaultOrder)
    );

  const getNavIcon = (id: AdminNavSectionId) => {
    switch (id) {
      case 'overview':
        return <BarChart3 className="w-4 h-4 shrink-0" aria-hidden="true" />;
      case 'landing-copy':
        return <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />;
      case 'website-media':
        return <ImageIcon className="w-4 h-4 shrink-0" aria-hidden="true" />;
      case 'media-library':
        return <FolderOpen className="w-4 h-4 shrink-0" aria-hidden="true" />;
      case 'landing-page-manager':
        return <LayoutGrid className="w-4 h-4 shrink-0" aria-hidden="true" />;
      case 'hero-section':
        return <Play className="w-4 h-4 shrink-0" aria-hidden="true" />;
      case 'discovery-showcase':
        return <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />;
      case 'membership-showcase':
        return <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />;
      case 'testimonials-and-proof':
        return <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />;
      case 'offer-management':
        return <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />;
      case 'course-notifications':
        return <Bell className="w-4 h-4 shrink-0" aria-hidden="true" />;
      case 'cloudinary-settings':
        return <Settings className="w-4 h-4 shrink-0" aria-hidden="true" />;
    }
  };

  const getNavBadgeText = (id: AdminNavSectionId): string => {
    switch (id) {
      case 'overview':
        return `${overviewMetrics.assignedSlotsCount}/${overviewMetrics.totalSlotsCount}`;
      case 'landing-copy': {
        const edited = Object.keys(landingCopyPayload.overrides).length;
        return edited > 0
          ? `${edited} edited`
          : String(LANDING_COPY_FIELDS.length);
      }
      case 'website-media': {
        const customCount = CANONICAL_WEBSITE_MEDIA_SLOTS.filter(
          (slot) =>
            assignments[slot.slotId]?.assignedAssetId &&
            assignments[slot.slotId]?.secureUrl
        ).length;
        return `${customCount}/${CANONICAL_WEBSITE_MEDIA_SLOTS.length}`;
      }
      case 'media-library':
        return String(overviewMetrics.totalAssets);
      case 'landing-page-manager':
        return `${overviewMetrics.sectionsWithAssignedMediaCount}/${overviewMetrics.totalSectionsCount}`;
      case 'hero-section': {
        const assigned = heroSlots.filter(
          (s) =>
            assignments[s.slotId]?.assignedAssetId &&
            assignments[s.slotId]?.secureUrl
        ).length;
        return `${assigned}/${heroSlots.length}`;
      }
      case 'discovery-showcase': {
        const combined = [...problemRoadblockSlots, ...discoverySlots];
        const assigned = combined.filter(
          (s) =>
            assignments[s.slotId]?.assignedAssetId &&
            assignments[s.slotId]?.secureUrl
        ).length;
        return `${assigned}/${combined.length}`;
      }
      case 'membership-showcase': {
        const total =
          mockupSlots.length + resourceSlots.length + insideGallerySlots.length;
        const assigned = [
          ...mockupSlots,
          ...resourceSlots,
          ...insideGallerySlots,
        ].filter(
          (s) =>
            assignments[s.slotId]?.assignedAssetId &&
            assignments[s.slotId]?.secureUrl
        ).length;
        return `${assigned}/${total}`;
      }
      case 'testimonials-and-proof': {
        const total =
          proofFeedbackSlots.length +
          proofCreationSlots.length +
          proofScreenshotSlots.length +
          proofExperienceSlots.length;
        const assigned = [
          ...proofFeedbackSlots,
          ...proofCreationSlots,
          ...proofScreenshotSlots,
          ...proofExperienceSlots,
        ].filter(
          (s) =>
            assignments[s.slotId]?.assignedAssetId &&
            assignments[s.slotId]?.secureUrl
        ).length;
        return `${assigned}/${total}`;
      }
      case 'offer-management':
        return heroOfferDraft.campaignEnabled
          ? `${heroOfferDraft.initialDurationMinutes}m`
          : 'Paused';
      case 'course-notifications':
        return courseNotificationsConfig.enabled
          ? String(courseNotificationsConfig.recipientNames.length)
          : 'Off';
      case 'cloudinary-settings':
        return cloudinaryStatus?.configured || publicCloudNameOverride
          ? 'Ready'
          : 'Setup';
    }
  };

  // 3. Complete 8-Section CMS Admin Dashboard Interface
  return (
    <div className="min-h-screen bg-[#101323] text-[#F5F6F8] flex flex-col overflow-x-hidden">
      {/* Top CMS Header Bar */}
      <header className="sticky top-0 z-40 bg-[#0C0E1B]/95 backdrop-blur-md border-b border-[#F5F6F8]/10">
        <div className="mx-auto flex flex-wrap min-h-16 max-w-7xl items-center justify-between gap-2.5 px-4 sm:px-6 lg:px-8 py-2.5 sm:py-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#161A2E] border border-[#C8F542]/40">
              <Layers className="w-4 h-4 text-[#C8F542]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <span className="block text-sm sm:text-base font-extrabold tracking-tight text-[#F5F6F8]">
                Weekly AI Tools · CMS
              </span>
              <span className="block text-[11px] font-mono-num text-[#9BA3B8] truncate">
                {isAuthorizedCloudAdmin
                  ? `Cloud Admin: ${user?.email}`
                  : 'Admin Workspace · Cloud Auth Ready'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!isAuthorizedCloudAdmin && (
              <button
                type="button"
                onClick={handleSignIn}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#8B5CF6]/20 border border-[#8B5CF6]/40 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-[#F5F6F8] hover:bg-[#8B5CF6]/30 transition-colors cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5 text-[#C8F542]" aria-hidden="true" />
                <span className="hidden sm:inline">Connect Google Admin</span>
                <span className="sm:hidden">Sign In</span>
              </button>
            )}

            <button
              type="button"
              onClick={onNavigatePublic}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#F5F6F8]/15 bg-[#161A2E] px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-[#F5F6F8] hover:border-[#C8F542]/50 transition-colors cursor-pointer"
            >
              <ExternalLink
                className="w-3.5 h-3.5 text-[#C8F542]"
                aria-hidden="true"
              />
              <span>Public Page</span>
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              aria-label="Sign out of Admin Dashboard"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#F5F6F8]/15 px-2.5 py-1.5 text-xs font-semibold text-[#9BA3B8] hover:text-[#F5F6F8] hover:bg-[#161A2E] transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden md:inline">Exit</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main CMS Layout: Left Sidebar Navigation (Desktop) + Mobile Responsive Grid Navigation */}
      <div className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* CMS Sidebar / Mobile Navigation Panel */}
          <aside
            aria-label="CMS Dashboard Navigation"
            className="lg:col-span-3 lg:sticky lg:top-24 rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-3 sm:p-4"
          >
            <div className="mb-3 px-2 flex items-center justify-between">
              <span className="text-xs font-mono-num uppercase tracking-wider text-[#9BA3B8]">
                CMS Sections ({ADMIN_NAV_SECTIONS.length})
              </span>
              <span className="text-xs font-mono-num text-[#C8F542]">
                {overviewMetrics.assignedSlotsCount}/
                {overviewMetrics.totalSlotsCount} Slots
              </span>
            </div>

            <nav
              role="tablist"
              aria-label="Admin dashboard sections"
              className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-1 gap-1.5"
            >
              {ADMIN_NAV_SECTIONS.map((sec) => {
                const isActive = activeNav === sec.id;
                return (
                  <button
                    key={sec.id}
                    role="tab"
                    type="button"
                    aria-label={sec.label}
                    aria-selected={isActive}
                    onClick={() => {
                      setActiveNav(sec.id);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className={`flex items-center justify-between gap-1 rounded-xl px-2 sm:px-3 py-2.5 text-left text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#C8F542] text-[#101323]'
                        : 'bg-[#101323]/60 lg:bg-transparent text-[#9BA3B8] hover:bg-[#101323] hover:text-[#F5F6F8]'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                      {getNavIcon(sec.id)}
                      <span className="lg:hidden truncate">{sec.shortLabel}</span>
                      <span className="hidden lg:inline truncate">
                        {sec.label}
                      </span>
                    </span>
                    <span
                      className={`text-[10px] font-mono-num px-1.5 py-0.5 rounded shrink-0 ${
                        isActive
                          ? 'bg-[#101323]/15 text-[#101323] font-bold'
                          : 'bg-[#101323] text-[#9BA3B8]'
                      }`}
                    >
                      {getNavBadgeText(sec.id)}
                    </span>
                  </button>
                );
              })}
            </nav>

            {/* Quick Storage & Readiness Summary inside Sidebar on Desktop */}
            <div className="hidden lg:block mt-5 pt-4 border-t border-[#F5F6F8]/10 px-2 space-y-2.5 text-xs">
              <div className="flex items-center justify-between text-[#9BA3B8]">
                <span>Cloudinary Status</span>
                <span className="font-mono-num text-[#C8F542]">
                  {cloudinaryStatus?.configured || publicCloudNameOverride
                    ? 'Connected'
                    : 'Awaiting Env'}
                </span>
              </div>
              <div className="flex items-center justify-between text-[#9BA3B8]">
                <span>Total Storage</span>
                <span className="font-mono-num text-[#F5F6F8]">
                  {overviewMetrics.formattedTotalStorage}
                </span>
              </div>
              <div className="flex items-center justify-between text-[#9BA3B8]">
                <span>Missing Slots</span>
                <span className="font-mono-num text-[#F5F6F8]">
                  {overviewMetrics.missingAssignments.length}
                </span>
              </div>
            </div>
          </aside>

          {/* Main Active Section Content Area */}
          <main className="lg:col-span-9 min-w-0 space-y-6">
            {/* Active Section Title Header */}
            <div className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-mono-num text-[#C8F542]">
                  Weekly AI Tools CMS · {activeNavDefinition.label}
                </p>
                <h1 className="mt-1 text-xl sm:text-2xl font-extrabold tracking-tight text-[#F5F6F8]">
                  {activeNavDefinition.label}
                </h1>
                <p className="mt-1 text-xs sm:text-sm text-[#9BA3B8]">
                  {activeNavDefinition.description}
                </p>
              </div>

              {activeNav !== 'media-library' && activeNav !== 'website-media' && (
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => setActiveNav('media-library')}
                  >
                    Upload Media
                  </Button>
                </div>
              )}
            </div>

            {/* Global Upload & Action Status Notification Banner */}
            {uploadStatusMsg && (
              <div
                role="status"
                className={`flex items-center justify-between gap-4 rounded-xl border p-4 text-xs sm:text-sm ${
                  uploadStatusMsg.type === 'success'
                    ? 'bg-[#161A2E] border-[#C8F542]/40 text-[#F5F6F8]'
                    : uploadStatusMsg.type === 'error'
                    ? 'bg-[#161A2E] border-red-500/40 text-red-300'
                    : 'bg-[#161A2E] border-[#8B5CF6]/40 text-[#F5F6F8]'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {uploadStatusMsg.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-[#C8F542] shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                  )}
                  <span>{uploadStatusMsg.text}</span>
                </div>
                <button
                  type="button"
                  aria-label="Dismiss notification"
                  onClick={() => setUploadStatusMsg(null)}
                  className="text-[#9BA3B8] hover:text-[#F5F6F8] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* =========================================================
                SECTION 1B: WEBSITE MEDIA MANAGER
               ========================================================= */}
            {activeNav === 'website-media' && (
              <WebsiteMediaManager
                assets={assets}
                assignments={assignments}
                cloudinaryConfigured={Boolean(
                  cloudinaryStatus?.configured || publicCloudNameOverride
                )}
                cloudName={
                  cloudinaryStatus?.cloudName || publicCloudNameOverride || null
                }
                onUploadAndReplaceSlot={handleWebsiteMediaUploadAndReplace}
                onAssignExistingAssetToSlot={handleWebsiteMediaAssignExisting}
                onSaveSlotPresentation={handleWebsiteMediaSavePresentation}
                onRestoreSlotDefault={handleWebsiteMediaRestoreDefault}
                onAddProofDynamicSlot={(group) => handleAddDynamicSlot(group)}
                onNavigatePublic={onNavigatePublic}
              />
            )}

            {/* =========================================================
                SECTION 1: OVERVIEW
               ========================================================= */}
            {activeNav === 'overview' && (
              <div className="space-y-6">
                {/* 4 Top KPI Metric Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-5">
                    <div className="flex items-center justify-between text-xs text-[#9BA3B8]">
                      <span>Total Uploaded Images</span>
                      <ImageIcon
                        className="w-4 h-4 text-[#C8F542]"
                        aria-hidden="true"
                      />
                    </div>
                    <p className="mt-2.5 text-3xl font-extrabold font-mono-num text-[#F5F6F8]">
                      {overviewMetrics.totalImages}
                    </p>
                    <p className="mt-1 text-xs text-[#9BA3B8]">
                      Image Storage: {overviewMetrics.formattedImageStorage}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-5">
                    <div className="flex items-center justify-between text-xs text-[#9BA3B8]">
                      <span>Total Uploaded Videos</span>
                      <FileVideo
                        className="w-4 h-4 text-[#8B5CF6]"
                        aria-hidden="true"
                      />
                    </div>
                    <p className="mt-2.5 text-3xl font-extrabold font-mono-num text-[#F5F6F8]">
                      {overviewMetrics.totalVideos}
                    </p>
                    <p className="mt-1 text-xs text-[#9BA3B8]">
                      Video Storage: {overviewMetrics.formattedVideoStorage}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-5">
                    <div className="flex items-center justify-between text-xs text-[#9BA3B8]">
                      <span>Media Storage Overview</span>
                      <HardDrive
                        className="w-4 h-4 text-[#C8F542]"
                        aria-hidden="true"
                      />
                    </div>
                    <p className="mt-2.5 text-2xl sm:text-3xl font-extrabold font-mono-num text-[#F5F6F8]">
                      {overviewMetrics.formattedTotalStorage}
                    </p>
                    <p className="mt-1 text-xs text-[#9BA3B8]">
                      Across {overviewMetrics.totalAssets} total media asset(s)
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-5">
                    <div className="flex items-center justify-between text-xs text-[#9BA3B8]">
                      <span>Assigned Page Sections</span>
                      <LayoutGrid
                        className="w-4 h-4 text-[#C8F542]"
                        aria-hidden="true"
                      />
                    </div>
                    <p className="mt-2.5 text-3xl font-extrabold font-mono-num text-[#C8F542]">
                      {overviewMetrics.sectionsWithAssignedMediaCount} /{' '}
                      {overviewMetrics.totalSectionsCount}
                    </p>
                    <p className="mt-1 text-xs text-[#9BA3B8]">
                      {overviewMetrics.assignedSlotsCount} of{' '}
                      {overviewMetrics.totalSlotsCount} media slots populated
                    </p>
                  </div>
                </div>

                {/* Section Completion Matrix */}
                <section className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-5 sm:p-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#F5F6F8]/10">
                    <div>
                      <h2 className="text-lg font-bold text-[#F5F6F8]">
                        Landing Page Media Readiness by Section
                      </h2>
                      <p className="text-xs text-[#9BA3B8]">
                        Click any section below to open its dedicated media controls and assign assets.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveNav('landing-page-manager')}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C8F542] hover:underline cursor-pointer"
                    >
                      <span>Open Full Landing Page Manager</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="mt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {overviewMetrics.sectionSummaries.map((sec) => (
                      <div
                        key={sec.sectionId}
                        className="rounded-xl bg-[#101323] border border-[#F5F6F8]/10 p-4 flex flex-col justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-[#F5F6F8]">
                              {sec.sectionName}
                            </span>
                            <span className="font-mono-num text-[#C8F542]">
                              {sec.assignedSlots}/{sec.totalSlots} slots
                            </span>
                          </div>
                          <div className="mt-2.5 h-2 w-full rounded-full bg-[#161A2E] overflow-hidden">
                            <div
                              className="h-full bg-[#C8F542] transition-all duration-300"
                              style={{ width: `${sec.completionPercent}%` }}
                            />
                          </div>
                          <p className="mt-2 text-[11px] text-[#9BA3B8]">
                            {sec.missingSlots.length === 0
                              ? 'All media slots populated'
                              : `${sec.missingSlots.length} slot(s) still awaiting media`}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => setActiveNav(sec.navTarget)}
                          className="w-full rounded-lg border border-[#F5F6F8]/15 bg-[#161A2E] px-3 py-1.5 text-xs font-semibold text-[#F5F6F8] hover:border-[#C8F542]/40 transition-colors cursor-pointer"
                        >
                          Manage Section Media
                        </button>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Two-Column Overview Details: Recent Uploads & Missing Media Assignments */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Left: Recent Uploads */}
                  <section className="lg:col-span-6 rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-5 sm:p-6 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between pb-4 border-b border-[#F5F6F8]/10">
                        <div>
                          <h2 className="text-lg font-bold text-[#F5F6F8]">
                            Recent Uploads
                          </h2>
                          <p className="text-xs text-[#9BA3B8]">
                            Latest images and videos added to your Cloudinary Media Library
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveNav('media-library')}
                          className="text-xs font-semibold text-[#C8F542] hover:underline cursor-pointer"
                        >
                          View All ({overviewMetrics.totalAssets})
                        </button>
                      </div>

                      {overviewMetrics.recentUploads.length === 0 ? (
                        <div className="my-6 rounded-xl bg-[#101323] border border-dashed border-[#F5F6F8]/15 p-8 text-center">
                          <p className="text-sm font-bold text-[#F5F6F8]">
                            No uploaded media assets yet
                          </p>
                          <p className="mt-1 text-xs text-[#9BA3B8]">
                            Upload your personal images and videos in the Media Library to begin populating sections.
                          </p>
                          <Button
                            variant="primary"
                            size="sm"
                            className="mt-4"
                            onClick={() => setActiveNav('media-library')}
                          >
                            Upload First Asset
                          </Button>
                        </div>
                      ) : (
                        <div className="mt-4 space-y-3">
                          {overviewMetrics.recentUploads.map((asset) => (
                            <div
                              key={asset.id}
                              className="flex items-center justify-between gap-3 rounded-xl bg-[#101323] border border-[#F5F6F8]/10 p-3"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="h-12 w-16 shrink-0 rounded-lg bg-[#0C0E1B] border border-[#F5F6F8]/10 overflow-hidden flex items-center justify-center">
                                  {asset.resourceType === 'video' &&
                                  !getCloudinaryVideoPosterUrl(asset.secureUrl, {
                                    width: 240,
                                  }) ? (
                                    <video
                                      src={getOptimizedCloudinaryUrl(
                                        asset.secureUrl,
                                        { width: 240, quality: 'auto:eco' }
                                      )}
                                      className="h-full w-full object-cover"
                                      muted
                                      playsInline
                                      preload="none"
                                    />
                                  ) : (
                                    <img
                                      src={
                                        asset.resourceType === 'video'
                                          ? getCloudinaryVideoPosterUrl(
                                              asset.secureUrl,
                                              { width: 240 }
                                            )
                                          : getOptimizedCloudinaryUrl(
                                              asset.secureUrl,
                                              { width: 240 }
                                            )
                                      }
                                      alt={asset.title}
                                      referrerPolicy="no-referrer"
                                      loading="lazy"
                                      className="h-full w-full object-cover"
                                    />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-[#F5F6F8] truncate">
                                    {asset.title}
                                  </p>
                                  <p className="text-[11px] text-[#C8F542] truncate">
                                    {asset.category}
                                  </p>
                                  <p className="text-[11px] font-mono-num text-[#9BA3B8]">
                                    {asset.resourceType.toUpperCase()} ·{' '}
                                    {formatUploadDate(asset.createdAt)}
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPreviewAsset({
                                      title: asset.title,
                                      secureUrl: asset.secureUrl,
                                      resourceType: asset.resourceType,
                                      publicId: asset.publicId,
                                    })
                                  }
                                  className="rounded-lg border border-[#F5F6F8]/15 px-2.5 py-1.5 text-xs font-semibold text-[#F5F6F8] hover:bg-[#161A2E] cursor-pointer"
                                >
                                  Preview
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAssigningFromAsset(asset);
                                    setTargetSlotIdForAssetModal(
                                      overviewMetrics.missingAssignments[0]
                                        ?.slotId ||
                                        LANDING_PAGE_MEDIA_SLOTS[0].slotId
                                    );
                                  }}
                                  className="rounded-lg bg-[#C8F542] px-2.5 py-1.5 text-xs font-semibold text-[#101323] hover:bg-[#d4f862] cursor-pointer"
                                >
                                  Assign
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </section>

                  {/* Right: Missing Media Assignments */}
                  <section className="lg:col-span-6 rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-5 sm:p-6 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between pb-4 border-b border-[#F5F6F8]/10">
                        <div>
                          <h2 className="text-lg font-bold text-[#F5F6F8]">
                            Missing Media Assignments (
                            {overviewMetrics.missingAssignments.length})
                          </h2>
                          <p className="text-xs text-[#9BA3B8]">
                            Landing page slots currently displaying Phase 1 placeholders
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setManagerFilter('needs-media');
                            setActiveNav('landing-page-manager');
                          }}
                          className="text-xs font-semibold text-[#C8F542] hover:underline cursor-pointer"
                        >
                          Filter Manager
                        </button>
                      </div>

                      {overviewMetrics.missingAssignments.length === 0 ? (
                        <div className="my-6 rounded-xl bg-[#101323] border border-[#C8F542]/40 p-8 text-center">
                          <p className="text-sm font-bold text-[#C8F542]">
                            Every landing page slot has assigned media!
                          </p>
                          <p className="mt-1 text-xs text-[#9BA3B8]">
                            All {overviewMetrics.totalSlotsCount} slots across{' '}
                            {overviewMetrics.totalSectionsCount} sections are populated.
                          </p>
                        </div>
                      ) : (
                        <div className="mt-4 max-h-[380px] overflow-y-auto space-y-2.5 pr-1">
                          {overviewMetrics.missingAssignments.map((slot) => (
                            <div
                              key={slot.slotId}
                              className="flex items-center justify-between gap-3 rounded-xl bg-[#101323] border border-[#F5F6F8]/10 p-3"
                            >
                              <div className="min-w-0">
                                <p className="text-[11px] font-mono-num text-[#8B5CF6]">
                                  {slot.sectionName} · {slot.recommendedCategory}
                                </p>
                                <p className="text-xs font-bold text-[#F5F6F8] truncate">
                                  {slot.slotLabel}
                                </p>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAssignModalSlot(slot);
                                    setSelectedAssetIdInModal('');
                                  }}
                                  className="rounded-lg bg-[#C8F542] px-2.5 py-1.5 text-xs font-semibold text-[#101323] hover:bg-[#d4f862] cursor-pointer"
                                >
                                  Choose Asset
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </section>
                </div>
              </div>
            )}

            {/* =========================================================
                SECTION 2: MEDIA LIBRARY
               ========================================================= */}
            {(activeNav === 'media-library' || replacingAsset) && (
              <div className="space-y-6">
                {/* Drag-and-Drop + Mobile-Friendly File Picker + URL Registration Panel */}
                <section
                  aria-label="Upload or register Cloudinary media"
                  className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-5 sm:p-7"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#F5F6F8]/10">
                    <div>
                      <p className="text-xs font-mono-num text-[#C8F542]">
                        {replacingAsset
                          ? `Replacing Existing Asset: ${replacingAsset.title}`
                          : 'Cloudinary Media Upload & Asset Registration'}
                      </p>
                      <h2 className="mt-1 text-lg sm:text-xl font-bold text-[#F5F6F8]">
                        {replacingAsset
                          ? 'Upload Replacement File (Updates All Assigned Sections Automatically)'
                          : 'Upload Images & Videos to Your Media Library'}
                      </h2>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {replacingAsset && (
                        <button
                          type="button"
                          onClick={() => setReplacingAsset(null)}
                          className="rounded-lg border border-[#F5F6F8]/20 px-3 py-1.5 text-xs font-semibold text-[#9BA3B8] hover:text-[#F5F6F8] cursor-pointer"
                        >
                          Cancel Replace
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowRegisterUrlForm((prev) => !prev)}
                        className="rounded-lg border border-[#8B5CF6]/40 bg-[#8B5CF6]/15 px-3.5 py-1.5 text-xs font-semibold text-[#F5F6F8] hover:bg-[#8B5CF6]/25 cursor-pointer"
                      >
                        {showRegisterUrlForm
                          ? 'Switch to Drag & Drop File Upload'
                          : 'Register Existing Cloudinary URL'}
                      </button>
                    </div>
                  </div>

                  {/* Metadata Inputs prior to upload */}
                  <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label
                        htmlFor="upload-category"
                        className="block text-xs font-semibold text-[#9BA3B8] mb-1.5"
                      >
                        Media Category
                      </label>
                      <select
                        id="upload-category"
                        value={
                          replacingAsset
                            ? replacingAsset.category
                            : uploadCategory
                        }
                        onChange={(e) =>
                          setUploadCategory(e.target.value as MediaCategory)
                        }
                        disabled={Boolean(replacingAsset)}
                        className="w-full rounded-xl bg-[#101323] border border-[#F5F6F8]/15 px-3.5 py-2.5 text-sm text-[#F5F6F8]"
                      >
                        {MEDIA_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="upload-title"
                        className="block text-xs font-semibold text-[#9BA3B8] mb-1.5"
                      >
                        Asset Display Name (Optional)
                      </label>
                      <input
                        id="upload-title"
                        type="text"
                        placeholder="e.g., Hero Walkthrough Video"
                        value={uploadTitle}
                        onChange={(e) => setUploadTitle(e.target.value)}
                        className="w-full rounded-xl bg-[#101323] border border-[#F5F6F8]/15 px-3.5 py-2.5 text-sm text-[#F5F6F8]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="upload-target-slot"
                        className="block text-xs font-semibold text-[#9BA3B8] mb-1.5"
                      >
                        Auto-Assign to Landing Page Section (Optional)
                      </label>
                      <select
                        id="upload-target-slot"
                        value={targetSlotForUpload}
                        onChange={(e) => setTargetSlotForUpload(e.target.value)}
                        disabled={Boolean(replacingAsset)}
                        className="w-full rounded-xl bg-[#101323] border border-[#F5F6F8]/15 px-3.5 py-2.5 text-sm text-[#F5F6F8]"
                      >
                        <option value="">Library Only (Assign Later)</option>
                        {allSlots.map((slot) => (
                          <option key={slot.slotId} value={slot.slotId}>
                            {slot.sectionName}: {slot.slotLabel}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {showRegisterUrlForm ? (
                    <form
                      onSubmit={handleRegisterExistingCloudinaryAsset}
                      className="mt-5 rounded-xl bg-[#101323] border border-[#F5F6F8]/12 p-5 space-y-4"
                    >
                      <p className="text-xs text-[#9BA3B8]">
                        Paste an existing HTTPS Cloudinary URL (`https://res.cloudinary.com/...`) to register the image or video in your Media Library and assign it to any landing page section.
                      </p>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="md:col-span-2">
                          <label
                            htmlFor="reg-secure-url"
                            className="block text-xs font-semibold text-[#9BA3B8] mb-1"
                          >
                            Cloudinary Secure URL (https://res.cloudinary.com/...)
                          </label>
                          <input
                            id="reg-secure-url"
                            type="url"
                            required
                            placeholder="https://res.cloudinary.com/demo/image/upload/v1/sample.jpg"
                            value={existingCloudinaryUrl}
                            onChange={(e) =>
                              setExistingCloudinaryUrl(e.target.value)
                            }
                            className="w-full rounded-lg bg-[#161A2E] border border-[#F5F6F8]/15 px-3 py-2 text-sm text-[#F5F6F8]"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="reg-type"
                            className="block text-xs font-semibold text-[#9BA3B8] mb-1"
                          >
                            File Type
                          </label>
                          <select
                            id="reg-type"
                            value={existingResourceType}
                            onChange={(e) =>
                              setExistingResourceType(
                                e.target.value as 'image' | 'video'
                              )
                            }
                            className="w-full rounded-lg bg-[#161A2E] border border-[#F5F6F8]/15 px-3 py-2 text-sm text-[#F5F6F8]"
                          >
                            <option value="image">Image</option>
                            <option value="video">Video</option>
                          </select>
                        </div>
                      </div>
                      <div className="flex justify-end">
                        <Button type="submit" variant="primary" size="md">
                          {replacingAsset
                            ? 'Confirm Asset Replacement'
                            : 'Save Asset to Media Library'}
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <div className="mt-5">
                      <label
                        htmlFor="cloudinary-file-input"
                        onDragOver={(e) => {
                          e.preventDefault();
                          setIsDraggingOver(true);
                        }}
                        onDragEnter={(e) => {
                          e.preventDefault();
                          setIsDraggingOver(true);
                        }}
                        onDragLeave={(e) => {
                          e.preventDefault();
                          setIsDraggingOver(false);
                        }}
                        onDrop={handleDropFiles}
                        className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-7 sm:p-9 text-center transition-colors cursor-pointer ${
                          isDraggingOver
                            ? 'border-[#C8F542] bg-[#C8F542]/10'
                            : 'border-[#C8F542]/35 bg-[#101323] hover:border-[#C8F542]'
                        }`}
                      >
                        <Upload
                          className="w-8 h-8 text-[#C8F542] mb-3"
                          aria-hidden="true"
                        />
                        <span className="text-sm sm:text-base font-bold text-[#F5F6F8]">
                          Drag and drop images or videos here, or tap to browse your phone/computer
                        </span>
                        <span className="mt-1.5 text-xs text-[#9BA3B8]">
                          Mobile-friendly file picker · Supports JPG, PNG, WEBP, GIF, AVIF, MP4, WEBM, MOV
                        </span>
                        <input
                          id="cloudinary-file-input"
                          type="file"
                          multiple={!replacingAsset}
                          accept="image/*,video/*"
                          onChange={(e) =>
                            handleFileInputChange(e, replacingAsset)
                          }
                          className="sr-only"
                        />
                      </label>

                      {uploadProgress !== null && (
                        <div className="mt-4 space-y-1.5">
                          <div className="flex justify-between text-xs font-mono-num text-[#C8F542]">
                            <span>Uploading to Cloudinary...</span>
                            <span>{uploadProgress}%</span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-[#101323]">
                            <div
                              className="h-full bg-[#C8F542] transition-all duration-150"
                              style={{ width: `${uploadProgress}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </section>

                {/* Media Library Search, Category & File Type Filters */}
                {activeNav === 'media-library' && (
                  <>
                    <div className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/10 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="relative flex-1">
                        <Search
                          className="w-4 h-4 text-[#9BA3B8] absolute left-3.5 top-1/2 -translate-y-1/2"
                          aria-hidden="true"
                        />
                        <input
                          type="search"
                          aria-label="Search uploaded assets"
                          placeholder="Search by file name, Cloudinary public ID, or category..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="w-full rounded-xl bg-[#101323] border border-[#F5F6F8]/15 pl-10 pr-4 py-2.5 text-sm text-[#F5F6F8]"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <select
                          aria-label="Filter by media category"
                          value={filterCategory}
                          onChange={(e) => setFilterCategory(e.target.value)}
                          className="rounded-xl bg-[#101323] border border-[#F5F6F8]/15 px-3.5 py-2.5 text-xs sm:text-sm text-[#F5F6F8]"
                        >
                          <option value="All">All Categories (11)</option>
                          {MEDIA_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>

                        <select
                          aria-label="Filter by file type"
                          value={filterType}
                          onChange={(e) =>
                            setFilterType(
                              e.target.value as 'all' | 'image' | 'video'
                            )
                          }
                          className="rounded-xl bg-[#101323] border border-[#F5F6F8]/15 px-3.5 py-2.5 text-xs sm:text-sm text-[#F5F6F8]"
                        >
                          <option value="all">All File Types</option>
                          <option value="image">Images Only</option>
                          <option value="video">Videos Only</option>
                        </select>
                      </div>
                    </div>

                    {/* Media Grid */}
                    {filteredAssets.length === 0 ? (
                      <div className="rounded-2xl bg-[#161A2E] border border-dashed border-[#F5F6F8]/15 p-10 text-center">
                        <p className="text-base font-bold text-[#F5F6F8]">
                          No media assets match this view yet
                        </p>
                        <p className="mt-1.5 text-sm text-[#9BA3B8] max-w-md mx-auto">
                          Use the drag-and-drop upload zone or "Register Existing Cloudinary URL" above to add your personal images and videos.
                        </p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                        {filteredAssets.map((asset) => {
                          const guard = checkAssetDeletionGuard(
                            asset.id,
                            assignments
                          );
                          const videoPosterThumb =
                            asset.resourceType === 'video'
                              ? getCloudinaryVideoPosterUrl(asset.secureUrl, {
                                  width: 600,
                                })
                              : '';
                          const optimizedPreviewUrl =
                            videoPosterThumb ||
                            getOptimizedCloudinaryUrl(asset.secureUrl, {
                              width: 600,
                            });

                          return (
                            <article
                              key={asset.id}
                              className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 overflow-hidden flex flex-col justify-between"
                            >
                              <div>
                                {/* Thumbnail or Video Preview */}
                                <div className="relative aspect-video bg-[#0C0E1B] border-b border-[#F5F6F8]/10 flex items-center justify-center overflow-hidden">
                                  {asset.resourceType === 'video' &&
                                  !videoPosterThumb ? (
                                    <video
                                      src={optimizedPreviewUrl}
                                      className="h-full w-full object-cover"
                                      muted
                                      playsInline
                                      preload="none"
                                    />
                                  ) : (
                                    <img
                                      src={optimizedPreviewUrl}
                                      alt={asset.altText || asset.title}
                                      referrerPolicy="no-referrer"
                                      loading="lazy"
                                      className="h-full w-full object-cover"
                                    />
                                  )}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPreviewAsset({
                                        title: asset.title,
                                        secureUrl: asset.secureUrl,
                                        resourceType: asset.resourceType,
                                        publicId: asset.publicId,
                                      })
                                    }
                                    className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-lg bg-[#101323]/90 border border-[#F5F6F8]/20 px-2.5 py-1.5 text-xs font-semibold text-[#F5F6F8] hover:border-[#C8F542] cursor-pointer"
                                  >
                                    {asset.resourceType === 'video' ? (
                                      <Play className="w-3.5 h-3.5 text-[#C8F542]" />
                                    ) : (
                                      <ImageIcon className="w-3.5 h-3.5 text-[#C8F542]" />
                                    )}
                                    <span>Preview</span>
                                  </button>
                                </div>

                                {/* Asset Details: File name, Media category, Upload date, File type */}
                                <div className="p-5">
                                  <div className="flex items-center justify-between gap-2 text-xs text-[#9BA3B8]">
                                    <span className="font-semibold text-[#C8F542]">
                                      {asset.category}
                                    </span>
                                    <span className="font-mono-num uppercase">
                                      {asset.format} · {asset.resourceType}
                                    </span>
                                  </div>

                                  <h3 className="mt-2 text-base font-bold text-[#F5F6F8] leading-snug">
                                    {asset.title}
                                  </h3>

                                  <div className="mt-3 space-y-1 text-xs font-mono-num text-[#9BA3B8]">
                                    <p>
                                      Upload Date:{' '}
                                      <span className="text-[#F5F6F8]">
                                        {formatUploadDate(asset.createdAt)}
                                      </span>
                                    </p>
                                    <p>
                                      File Type:{' '}
                                      <span className="text-[#F5F6F8] uppercase">
                                        {asset.resourceType} ({asset.format})
                                      </span>{' '}
                                      · {formatBytes(asset.bytes)}
                                    </p>
                                    <p className="truncate">
                                      Public ID: {asset.publicId}
                                    </p>
                                    <p className="text-[#C8F542]">
                                      Assigned Sections:{' '}
                                      {guard.assignedSlots.length}
                                    </p>
                                  </div>
                                </div>
                              </div>

                              {/* Asset Action Bar */}
                              <div className="px-5 py-3.5 bg-[#101323] border-t border-[#F5F6F8]/10 flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-3">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setAssigningFromAsset(asset);
                                      setTargetSlotIdForAssetModal(
                                        allSlots.find(
                                          (s) =>
                                            s.recommendedCategory ===
                                            asset.category
                                        )?.slotId || allSlots[0].slotId
                                      );
                                    }}
                                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#C8F542] hover:underline cursor-pointer"
                                  >
                                    <span>Assign to Section</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setReplacingAsset(asset);
                                      window.scrollTo({
                                        top: 0,
                                        behavior: 'smooth',
                                      });
                                    }}
                                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#F5F6F8] hover:text-[#C8F542] cursor-pointer"
                                  >
                                    <RefreshCw className="w-3.5 h-3.5" />
                                    <span>Replace</span>
                                  </button>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => requestDeleteAsset(asset)}
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-red-300 hover:text-red-200 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Delete</span>
                                </button>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* =========================================================
                SECTION 3: LANDING PAGE MANAGER
               ========================================================= */}
            {activeNav === 'landing-page-manager' && (
              <div className="space-y-6">
                {/* Filter Bar showing completion status */}
                <div className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-bold text-[#F5F6F8]">
                      Visual Section Assignment Overview
                    </h2>
                    <p className="text-xs text-[#9BA3B8]">
                      {overviewMetrics.assignedSlotsCount} of{' '}
                      {overviewMetrics.totalSlotsCount} slots assigned ·{' '}
                      {overviewMetrics.missingAssignments.length} slots still need media
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {(
                      [
                        { id: 'all', label: 'All Sections' },
                        {
                          id: 'needs-media',
                          label: `Needs Media (${
                            overviewMetrics.sectionSummaries.filter(
                              (s) => s.missingSlots.length > 0
                            ).length
                          })`,
                        },
                        {
                          id: 'completed',
                          label: `Completed (${overviewMetrics.fullyAssignedSectionsCount})`,
                        },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setManagerFilter(f.id)}
                        className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                          managerFilter === f.id
                            ? 'bg-[#C8F542] text-[#101323]'
                            : 'bg-[#101323] text-[#9BA3B8] hover:text-[#F5F6F8]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Section Cards */}
                {overviewMetrics.sectionSummaries
                  .filter((sec) => {
                    if (managerFilter === 'needs-media') {
                      return sec.missingSlots.length > 0;
                    }
                    if (managerFilter === 'completed') {
                      return sec.missingSlots.length === 0;
                    }
                    return true;
                  })
                  .map((secSummary) => {
                    const sectionSlots = allSlots
                      .filter((s) => s.sectionId === secSummary.sectionId)
                      .sort((a, b) => {
                        const orderA =
                          assignments[a.slotId]?.displayOrder ?? a.defaultOrder;
                        const orderB =
                          assignments[b.slotId]?.displayOrder ?? b.defaultOrder;
                        return orderA - orderB;
                      });

                    return (
                      <section
                        key={secSummary.sectionId}
                        className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-5 sm:p-6"
                      >
                        <div className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F5F6F8]/10 pb-4">
                          <div>
                            <div className="flex items-center gap-2.5">
                              <h3 className="text-lg font-extrabold text-[#F5F6F8]">
                                {secSummary.sectionName}
                              </h3>
                              <span
                                className={`rounded-md px-2 py-0.5 text-[11px] font-mono-num font-semibold ${
                                  secSummary.missingSlots.length === 0
                                    ? 'bg-[#C8F542] text-[#101323]'
                                    : 'bg-[#8B5CF6]/20 text-[#F5F6F8] border border-[#8B5CF6]/40'
                                }`}
                              >
                                {secSummary.missingSlots.length === 0
                                  ? 'Section Complete'
                                  : `${secSummary.missingSlots.length} Slot(s) Need Media`}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-[#9BA3B8]">
                              {secSummary.assignedSlots} of{' '}
                              {secSummary.totalSlots} media slots populated ({secSummary.completionPercent}%)
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => setActiveNav(secSummary.navTarget)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-[#C8F542]/40 bg-[#101323] px-3.5 py-2 text-xs font-semibold text-[#C8F542] hover:bg-[#C8F542] hover:text-[#101323] transition-colors cursor-pointer self-start sm:self-auto"
                          >
                            <span>Open Dedicated Section View</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                          {sectionSlots.map((slotDef, index) =>
                            renderSlotControlCard(
                              slotDef,
                              index,
                              sectionSlots.length
                            )
                          )}
                        </div>
                      </section>
                    );
                  })}
              </div>
            )}

            {/* =========================================================
                SECTION 4: HERO SECTION (DEDICATED CONTROLS)
               ========================================================= */}
            {activeNav === 'hero-section' && (
              <div className="space-y-6">
                {/* Combined Live Hero Preview Card */}
                <section className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-5 sm:p-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#F5F6F8]/10">
                    <div>
                      <p className="text-xs font-mono-num text-[#C8F542]">
                        Live Hero Viewport Simulation
                      </p>
                      <h2 className="mt-1 text-lg font-bold text-[#F5F6F8]">
                        Hero Video & Poster Thumbnail Combined Preview
                      </h2>
                    </div>
                    <span className="text-xs font-mono-num text-[#9BA3B8]">
                      16:9 Primary Hero Container
                    </span>
                  </div>

                  <div className="mt-5 rounded-2xl bg-[#101323] border border-[#F5F6F8]/10 p-4 sm:p-6">
                    {assignments['hero-primary-video']?.assignedAssetId &&
                    assignments['hero-primary-video']?.secureUrl ? (
                      <div className="aspect-video overflow-hidden rounded-xl bg-[#0C0E1B] border border-[#C8F542]/30 flex items-center justify-center">
                        {assignments['hero-primary-video'].resourceType ===
                        'video' ? (
                          <video
                            src={getOptimizedCloudinaryUrl(
                              assignments['hero-primary-video'].secureUrl
                            )}
                            poster={
                              assignments['hero-poster-image']?.secureUrl
                                ? getOptimizedCloudinaryUrl(
                                    assignments['hero-poster-image'].secureUrl,
                                    { width: 1280 }
                                  )
                                : undefined
                            }
                            controls
                            playsInline
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <img
                            src={getOptimizedCloudinaryUrl(
                              assignments['hero-primary-video'].secureUrl,
                              { width: 1280 }
                            )}
                            alt={assignments['hero-primary-video'].assetTitle}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        )}
                      </div>
                    ) : (
                      <div className="aspect-video rounded-xl border border-dashed border-[#C8F542]/35 bg-[#0C0E1B] p-6 flex flex-col items-center justify-center text-center">
                        <Play className="w-8 h-8 text-[#C8F542] mb-2" />
                        <p className="text-sm font-bold text-[#F5F6F8]">
                          Hero Video Slot Currently Using Phase 1 Placeholder
                        </p>
                        <p className="mt-1 text-xs text-[#9BA3B8] max-w-md">
                          Assign a Hero Video and Hero Poster below to replace the placeholder on the public landing page.
                        </p>
                      </div>
                    )}
                  </div>
                </section>

                {/* Individual Hero Video and Hero Poster Controls */}
                <section className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-5 sm:p-6">
                  <h3 className="text-lg font-bold text-[#F5F6F8] mb-4">
                    Hero Media Slot Controls
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {heroSlots.map((slotDef, index) =>
                      renderSlotControlCard(slotDef, index, heroSlots.length)
                    )}
                  </div>
                </section>

                {/* Hero Offer, Three-Hour Countdown & WhatsApp CTA Controls */}
                <section
                  id="admin-hero-offer-controls"
                  className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-5 sm:p-6"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#F5F6F8]/10">
                    <div>
                      <p className="text-xs font-mono-num text-[#C8F542]">
                        Hero Conversion & Pricing Engine
                      </p>
                      <h3 className="mt-1 text-lg font-bold text-[#F5F6F8]">
                        Introductory Offer, Three-Hour Countdown & WhatsApp CTA
                      </h3>
                      <p className="mt-1 text-xs text-[#9BA3B8]">
                        Configure validated pricing transitions, reference price approval, genuine countdown expiry behaviour, and WhatsApp enquiry destination.
                      </p>
                    </div>
                    <span
                      className={`text-xs font-mono-num px-2.5 py-1 rounded-md border ${
                        isGenuineCountdownConfigured(heroOfferDraft)
                          ? 'border-[#C8F542]/40 text-[#C8F542] bg-[#C8F542]/10'
                          : 'border-[#F5F6F8]/15 text-[#9BA3B8] bg-[#101323]'
                      }`}
                    >
                      {isGenuineCountdownConfigured(heroOfferDraft)
                        ? `Countdown Active (${heroOfferDraft.countdownDurationHours}h)`
                        : 'Countdown Hidden'}
                    </span>
                  </div>

                  {heroOfferErrors.length > 0 && (
                    <div className="mt-4 rounded-xl border border-red-400/40 bg-red-500/10 p-3.5 text-xs text-red-200 space-y-1">
                      {heroOfferErrors.map((errMsg, idx) => (
                        <p key={idx}>{errMsg}</p>
                      ))}
                    </div>
                  )}

                  <form
                    onSubmit={handleSaveHeroOfferConfig}
                    className="mt-5 space-y-5"
                  >
                    {/* Pricing Row: Introductory Price, Reference Price, Next Membership Price */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label
                          htmlFor="admin-intro-price"
                          className="block text-xs font-semibold text-[#F5F6F8] mb-1.5"
                        >
                          Introductory Price (₦)
                        </label>
                        <input
                          id="admin-intro-price"
                          type="number"
                          min={100}
                          step={100}
                          value={heroOfferDraft.introductoryPrice}
                          onChange={(e) =>
                            setHeroOfferDraft((prev) => ({
                              ...prev,
                              introductoryPrice: Number(e.target.value) || 0,
                            }))
                          }
                          className="w-full rounded-xl bg-[#101323] border border-[#F5F6F8]/15 px-3.5 py-2.5 text-sm font-mono-num text-[#F5F6F8] focus:outline-none focus:border-[#C8F542]"
                        />
                        <p className="mt-1 text-[11px] text-[#9BA3B8]">
                          Active price while introductory offer is running.
                        </p>
                      </div>

                      <div>
                        <label
                          htmlFor="admin-reference-price"
                          className="block text-xs font-semibold text-[#F5F6F8] mb-1.5"
                        >
                          Reference Price (₦ Crossed Out)
                        </label>
                        <input
                          id="admin-reference-price"
                          type="number"
                          min={0}
                          step={500}
                          value={heroOfferDraft.referencePrice}
                          onChange={(e) =>
                            setHeroOfferDraft((prev) => ({
                              ...prev,
                              referencePrice: Number(e.target.value) || 0,
                            }))
                          }
                          className="w-full rounded-xl bg-[#101323] border border-[#F5F6F8]/15 px-3.5 py-2.5 text-sm font-mono-num text-[#F5F6F8] focus:outline-none focus:border-[#C8F542]"
                        />
                        <label className="mt-2 inline-flex items-center gap-2 text-xs text-[#9BA3B8] cursor-pointer">
                          <input
                            id="admin-reference-approved"
                            type="checkbox"
                            checked={heroOfferDraft.referencePriceApproved}
                            onChange={(e) =>
                              setHeroOfferDraft((prev) => ({
                                ...prev,
                                referencePriceApproved: e.target.checked,
                              }))
                            }
                            className="rounded border-[#F5F6F8]/30 bg-[#101323] text-[#C8F542]"
                          />
                          <span>Approved genuine reference price</span>
                        </label>
                      </div>

                      <div>
                        <label
                          htmlFor="admin-next-price"
                          className="block text-xs font-semibold text-[#F5F6F8] mb-1.5"
                        >
                          Next Membership Price After Expiry (₦)
                        </label>
                        <input
                          id="admin-next-price"
                          type="number"
                          min={100}
                          step={500}
                          value={heroOfferDraft.nextPrice ?? ''}
                          placeholder="e.g. 5000"
                          onChange={(e) =>
                            setHeroOfferDraft((prev) => ({
                              ...prev,
                              nextPrice:
                                e.target.value.trim() === ''
                                  ? null
                                  : Number(e.target.value),
                            }))
                          }
                          className="w-full rounded-xl bg-[#101323] border border-[#F5F6F8]/15 px-3.5 py-2.5 text-sm font-mono-num text-[#F5F6F8] focus:outline-none focus:border-[#C8F542]"
                        />
                        <p className="mt-1 text-[11px] text-[#9BA3B8]">
                          Displayed and used in WhatsApp instructions after countdown reaches zero.
                        </p>
                      </div>
                    </div>

                    {/* Countdown & Genuine Expiry Behaviour Controls */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-[#F5F6F8]/10">
                      <div className="space-y-2.5">
                        <span className="block text-xs font-semibold text-[#F5F6F8]">
                          Countdown Activation
                        </span>
                        <label className="inline-flex items-center gap-2.5 text-xs text-[#F5F6F8] cursor-pointer">
                          <input
                            id="admin-countdown-enabled"
                            type="checkbox"
                            checked={heroOfferDraft.countdownEnabled}
                            onChange={(e) =>
                              setHeroOfferDraft((prev) => ({
                                ...prev,
                                countdownEnabled: e.target.checked,
                              }))
                            }
                            className="rounded border-[#F5F6F8]/30 bg-[#101323] text-[#C8F542]"
                          />
                          <span>Enable Hero Countdown Timer</span>
                        </label>

                        <label className="inline-flex items-center gap-2.5 text-xs text-[#F5F6F8] cursor-pointer">
                          <input
                            id="admin-genuine-expiry-enabled"
                            type="checkbox"
                            checked={heroOfferDraft.genuineExpiryEnabled}
                            onChange={(e) =>
                              setHeroOfferDraft((prev) => ({
                                ...prev,
                                genuineExpiryEnabled: e.target.checked,
                              }))
                            }
                            className="rounded border-[#F5F6F8]/30 bg-[#101323] text-[#C8F542]"
                          />
                          <span>Genuine deadline approved by business</span>
                        </label>
                      </div>

                      <div>
                        <label
                          htmlFor="admin-countdown-duration"
                          className="block text-xs font-semibold text-[#F5F6F8] mb-1.5"
                        >
                          Countdown Duration (Hours)
                        </label>
                        <input
                          id="admin-countdown-duration"
                          type="number"
                          min={0.1}
                          max={720}
                          step={0.5}
                          value={heroOfferDraft.countdownDurationHours}
                          onChange={(e) => {
                            const hours = Number(e.target.value) || 3;
                            setHeroOfferDraft((prev) => ({
                              ...prev,
                              countdownDurationHours: hours,
                              initialDurationMinutes: Number(
                                (hours * 60).toFixed(2)
                              ),
                            }));
                          }}
                          className="w-full rounded-xl bg-[#101323] border border-[#F5F6F8]/15 px-3.5 py-2.5 text-sm font-mono-num text-[#F5F6F8] focus:outline-none focus:border-[#C8F542]"
                        />
                        <p className="mt-1 text-[11px] text-[#9BA3B8]">
                          Default is 3 hours from visitor first visit.
                        </p>
                      </div>

                      <div>
                        <label
                          htmlFor="admin-expiry-behavior"
                          className="block text-xs font-semibold text-[#F5F6F8] mb-1.5"
                        >
                          Genuine Expiry Behaviour
                        </label>
                        <select
                          id="admin-expiry-behavior"
                          value={heroOfferDraft.expiryBehavior}
                          onChange={(e) =>
                            setHeroOfferDraft((prev) => ({
                              ...prev,
                              expiryBehavior: e.target
                                .value as HeroExpiryBehavior,
                            }))
                          }
                          className="w-full rounded-xl bg-[#101323] border border-[#F5F6F8]/15 px-3.5 py-2.5 text-xs text-[#F5F6F8] focus:outline-none focus:border-[#C8F542]"
                        >
                          <option value="switch-to-next-price">
                            Switch to configured Next Price at 00:00:00
                          </option>
                          <option value="hide-countdown-keep-intro">
                            No price increase deadline (Hide countdown)
                          </option>
                        </select>
                        <p className="mt-1 text-[11px] text-[#9BA3B8]">
                          Hides countdown automatically if no genuine price increase is configured.
                        </p>
                      </div>
                    </div>

                    {/* Genuine Promotion Start & End Rule Controls */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#F5F6F8]/10">
                      <div>
                        <label
                          htmlFor="admin-promotion-start-at"
                          className="block text-xs font-semibold text-[#F5F6F8] mb-1.5"
                        >
                          Genuine Promotion Start Rule (Optional Start Date/Time)
                        </label>
                        <input
                          id="admin-promotion-start-at"
                          type="datetime-local"
                          value={heroOfferDraft.promotionStartAt ?? ''}
                          onChange={(e) =>
                            setHeroOfferDraft((prev) => ({
                              ...prev,
                              promotionStartAt: e.target.value,
                            }))
                          }
                          className="w-full rounded-xl bg-[#101323] border border-[#F5F6F8]/15 px-3.5 py-2.5 text-sm font-mono-num text-[#F5F6F8] focus:outline-none focus:border-[#C8F542]"
                        />
                        <p className="mt-1 text-[11px] text-[#9BA3B8]">
                          Leave empty to start countdown on visitor first eligible visit immediately, or set a start date/time after which visitor timers become eligible.
                        </p>
                      </div>

                      <div>
                        <label
                          htmlFor="admin-promotion-end-at"
                          className="block text-xs font-semibold text-[#F5F6F8] mb-1.5"
                        >
                          Genuine Promotion End Cutoff Rule (Optional Global Deadline)
                        </label>
                        <input
                          id="admin-promotion-end-at"
                          type="datetime-local"
                          value={heroOfferDraft.promotionEndAt ?? ''}
                          onChange={(e) =>
                            setHeroOfferDraft((prev) => ({
                              ...prev,
                              promotionEndAt: e.target.value,
                            }))
                          }
                          className="w-full rounded-xl bg-[#101323] border border-[#F5F6F8]/15 px-3.5 py-2.5 text-sm font-mono-num text-[#F5F6F8] focus:outline-none focus:border-[#C8F542]"
                        />
                        <p className="mt-1 text-[11px] text-[#9BA3B8]">
                          Optional hard cutoff date/time when the introductory promotion ends for all visitors if reached before their 03:00:00 window.
                        </p>
                      </div>
                    </div>

                    {/* CTA Wording & WhatsApp Destination Controls */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#F5F6F8]/10">
                      <div>
                        <label
                          htmlFor="admin-cta-wording"
                          className="block text-xs font-semibold text-[#F5F6F8] mb-1.5"
                        >
                          Hero CTA Button Wording (use {'{PRICE}'} for dynamic active price)
                        </label>
                        <input
                          id="admin-cta-wording"
                          type="text"
                          value={heroOfferDraft.ctaWording}
                          onChange={(e) =>
                            setHeroOfferDraft((prev) => ({
                              ...prev,
                              ctaWording: e.target.value,
                            }))
                          }
                          className="w-full rounded-xl bg-[#101323] border border-[#F5F6F8]/15 px-3.5 py-2.5 text-sm text-[#F5F6F8] focus:outline-none focus:border-[#C8F542]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="admin-whatsapp-destination"
                          className="block text-xs font-semibold text-[#F5F6F8] mb-1.5"
                        >
                          WhatsApp Destination Phone Number (International Format)
                        </label>
                        <input
                          id="admin-whatsapp-destination"
                          type="text"
                          placeholder="e.g. 2348057025578"
                          value={heroOfferDraft.whatsAppDestination}
                          onChange={(e) =>
                            setHeroOfferDraft((prev) => ({
                              ...prev,
                              whatsAppDestination: e.target.value,
                            }))
                          }
                          className="w-full rounded-xl bg-[#101323] border border-[#F5F6F8]/15 px-3.5 py-2.5 text-sm font-mono-num text-[#F5F6F8] focus:outline-none focus:border-[#C8F542]"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="admin-whatsapp-template"
                        className="block text-xs font-semibold text-[#F5F6F8] mb-1.5"
                      >
                        WhatsApp Prefilled Payment & Access Enquiry Message (use {'{PRICE}'} placeholder)
                      </label>
                      <textarea
                        id="admin-whatsapp-template"
                        rows={2}
                        value={heroOfferDraft.whatsAppMessageTemplate}
                        onChange={(e) =>
                          setHeroOfferDraft((prev) => ({
                            ...prev,
                            whatsAppMessageTemplate: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl bg-[#101323] border border-[#F5F6F8]/15 px-3.5 py-2.5 text-xs text-[#F5F6F8] focus:outline-none focus:border-[#C8F542]"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                      <p className="text-xs text-[#9BA3B8]">
                        Price transitions are validated so visitors and WhatsApp payment instructions always use the exact active membership rate.
                      </p>
                      <Button
                        type="submit"
                        variant="primary"
                        size="sm"
                        disabled={savingHeroOffer}
                      >
                        {savingHeroOffer
                          ? 'Validating & Saving...'
                          : 'Save Hero Offer & Countdown Settings'}
                      </Button>
                    </div>
                  </form>
                </section>
              </div>
            )}

            {/* =========================================================
                SECTION 4B: OFFER MANAGEMENT & RECOVERY ANALYTICS
               ========================================================= */}
            {activeNav === 'offer-management' && (
              <AdminOfferManagement
                heroOfferDraft={heroOfferDraft}
                setHeroOfferDraft={setHeroOfferDraft}
                heroOfferErrors={heroOfferErrors}
                savingHeroOffer={savingHeroOffer}
                onSaveHeroOfferConfig={handleSaveHeroOfferConfig}
                getAuthHeaders={getAdminAuthHeaders}
              />
            )}

            {/* =========================================================
                SECTION 4C: COURSE ACCESS NOTIFICATIONS
               ========================================================= */}
            {activeNav === 'course-notifications' && (
              <CourseNotificationsAdminPanel
                savedConfig={courseNotificationsConfig}
                saving={savingCourseNotifications}
                isCloudAdmin={isAuthorizedCloudAdmin}
                onPublishConfig={handlePublishCourseNotifications}
              />
            )}

            {/* =========================================================
                SECTION 4D: PAGE COPY EDITOR (ALL LANDING PAGE WRITE-UPS)
               ========================================================= */}
            {activeNav === 'landing-copy' && (
              <LandingCopyAdminPanel
                savedOverrides={landingCopyPayload.overrides}
                saving={savingLandingCopy}
                isCloudAdmin={isAuthorizedCloudAdmin}
                onPublishOverrides={handlePublishLandingCopy}
              />
            )}

            {/* =========================================================
                SECTION 5: DISCOVERY SHOWCASE & PROBLEM ROADBLOCKS
               ========================================================= */}
            {activeNav === 'discovery-showcase' && (
              <div className="space-y-6">
                {/* 5A: Problem / Roadblocks Full-Background Image Cards (6 Cards) */}
                <section
                  id="admin-problem-roadblock-controls"
                  className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-5 sm:p-6"
                >
                  <div className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#F5F6F8]/10 pb-4">
                    <div>
                      <p className="text-xs font-mono-num text-[#C8F542]">
                        Public Section 01 · Full-Bleed Visual Cards With Bottom-Left Text Overlay
                      </p>
                      <h2 className="mt-1 text-lg font-bold text-[#F5F6F8]">
                        Problem & Roadblocks Background Visual Cards (6 Cards)
                      </h2>
                      <p className="mt-1 text-xs text-[#9BA3B8]">
                        Assign full-bleed background images or videos to Roadblock 01 through Roadblock 06. Each visual covers the entire card behind the dark readability gradient and bottom-left editorial copy.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setBatchModalConfig({
                          title: 'Problem & Roadblocks Background Cards (6 Cards)',
                          subtitle:
                            'Select up to 6 uploaded images or videos to populate the full-background Roadblock 01–06 cards in order.',
                          targetSlots: problemRoadblockSlots,
                        });
                        setBatchSelectedAssetIds([]);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8F542] px-3.5 py-2 text-xs font-bold text-[#101323] hover:bg-[#d4f862] cursor-pointer self-start sm:self-auto"
                    >
                      <CheckSquare className="w-4 h-4" />
                      <span>Batch Assign Roadblock Backgrounds</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {problemRoadblockSlots.map((slotDef, index) =>
                      renderSlotControlCard(
                        slotDef,
                        index,
                        problemRoadblockSlots.length
                      )
                    )}
                  </div>
                </section>

                {/* 5B: AI Discovery Showcase Cards (4 Cards) */}
                <section className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-5 sm:p-6">
                  <div className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#F5F6F8]/10 pb-4">
                    <div>
                      <h2 className="text-lg font-bold text-[#F5F6F8]">
                        AI Discovery Showcase Cards (4 Cards)
                      </h2>
                      <p className="mt-1 text-xs text-[#9BA3B8]">
                        Headline: "You Haven't Explored Even Half of What AI Can Do." Assign images or videos to each showcase card or batch-assign multiple assets at once.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setBatchModalConfig({
                          title: 'AI Discovery Showcase (4 Cards)',
                          subtitle:
                            'Select up to 4 uploaded assets to populate the Discovery Showcase cards in order.',
                          targetSlots: discoverySlots,
                        });
                        setBatchSelectedAssetIds([]);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8F542] px-3.5 py-2 text-xs font-bold text-[#101323] hover:bg-[#d4f862] cursor-pointer self-start sm:self-auto"
                    >
                      <CheckSquare className="w-4 h-4" />
                      <span>Batch Assign Multiple Assets</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {discoverySlots.map((slotDef, index) =>
                      renderSlotControlCard(
                        slotDef,
                        index,
                        discoverySlots.length
                      )
                    )}
                  </div>
                </section>
              </div>
            )}

            {/* =========================================================
                SECTION 6: MEMBERSHIP SHOWCASE (DEDICATED CONTROLS)
               ========================================================= */}
            {activeNav === 'membership-showcase' && (
              <div className="space-y-6">
                {/* Sub-navigation filter for Membership Showcase */}
                <div className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {(
                      [
                        { id: 'all', label: 'All Membership Media' },
                        {
                          id: 'mockup',
                          label: `Telegram Smartphone Carousel (${mockupSlots.length})`,
                        },
                        {
                          id: 'resources',
                          label: `AI Resource Cards (${resourceSlots.length})`,
                        },
                        {
                          id: 'gallery',
                          label: `Inside the Membership Gallery (${insideGallerySlots.length})`,
                        },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setMembershipSubTab(tab.id)}
                        className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                          membershipSubTab === tab.id
                            ? 'bg-[#C8F542] text-[#101323]'
                            : 'bg-[#101323] text-[#9BA3B8] hover:text-[#F5F6F8]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 6A: Telegram Membership Smartphone Mockup Carousel */}
                {(membershipSubTab === 'all' ||
                  membershipSubTab === 'mockup') && (
                  <section className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-5 sm:p-6">
                    <div className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F5F6F8]/10 pb-4">
                      <div>
                        <p className="text-xs font-mono-num text-[#C8F542]">
                          Multi-Asset Carousel · 9:16 Mobile Screenshots
                        </p>
                        <h2 className="mt-1 text-lg font-bold text-[#F5F6F8]">
                          Telegram Membership Smartphone Mockup Carousel
                        </h2>
                        <p className="mt-1 text-xs text-[#9BA3B8]">
                          Assign genuine Telegram channel screenshots to the interactive smartphone mockup. Supports multiple carousel screens.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            handleAddDynamicSlot('mockup-carousel')
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#C8F542]/40 bg-[#101323] px-3 py-2 text-xs font-semibold text-[#C8F542] hover:bg-[#161A2E] cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Carousel Screen</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setBatchModalConfig({
                              title: 'Smartphone Mockup Carousel',
                              subtitle:
                                'Select multiple Telegram screenshots to populate the smartphone mockup carousel.',
                              targetSlots: mockupSlots,
                              dynamicGroupIfOverflow: 'mockup-carousel',
                            });
                            setBatchSelectedAssetIds([]);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8F542] px-3.5 py-2 text-xs font-bold text-[#101323] hover:bg-[#d4f862] cursor-pointer"
                        >
                          <CheckSquare className="w-3.5 h-3.5" />
                          <span>Batch Assign Screenshots</span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                      {mockupSlots.map((slotDef, index) =>
                        renderSlotControlCard(
                          slotDef,
                          index,
                          mockupSlots.length
                        )
                      )}
                    </div>
                  </section>
                )}

                {/* 6B: AI Resource Cards */}
                {(membershipSubTab === 'all' ||
                  membershipSubTab === 'resources') && (
                  <section className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-5 sm:p-6">
                    <div className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F5F6F8]/10 pb-4">
                      <div>
                        <p className="text-xs font-mono-num text-[#8B5CF6]">
                          Four Core Resource Categories
                        </p>
                        <h2 className="mt-1 text-lg font-bold text-[#F5F6F8]">
                          AI Resource Showcase Cards
                        </h2>
                        <p className="mt-1 text-xs text-[#9BA3B8]">
                          Manage the media for AI Video Tools, AI Image Generation, Animation and Talking Portraits, and AI Advertisement Creation.
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setBatchModalConfig({
                            title: 'AI Resource Showcase Cards',
                            subtitle:
                              'Select up to 4 assets to assign across the AI Resource Showcase cards.',
                            targetSlots: resourceSlots,
                          });
                          setBatchSelectedAssetIds([]);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8F542] px-3.5 py-2 text-xs font-bold text-[#101323] hover:bg-[#d4f862] cursor-pointer self-start sm:self-auto"
                      >
                        <CheckSquare className="w-3.5 h-3.5" />
                        <span>Batch Assign Resource Cards</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      {resourceSlots.map((slotDef, index) =>
                        renderSlotControlCard(
                          slotDef,
                          index,
                          resourceSlots.length
                        )
                      )}
                    </div>
                  </section>
                )}

                {/* 6C: Inside the Membership Visual Gallery */}
                {(membershipSubTab === 'all' ||
                  membershipSubTab === 'gallery') && (
                  <section className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-5 sm:p-6">
                    <div className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F5F6F8]/10 pb-4">
                      <div>
                        <p className="text-xs font-mono-num text-[#C8F542]">
                          Multi-Asset Channel Gallery
                        </p>
                        <h2 className="mt-1 text-lg font-bold text-[#F5F6F8]">
                          Inside the Telegram Membership Gallery
                        </h2>
                        <p className="mt-1 text-xs text-[#9BA3B8]">
                          Manage Telegram posts, tutorials, tool demonstrations, and weekly discovery gallery items. Add extra slots anytime.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleAddDynamicSlot('inside-gallery')}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#C8F542]/40 bg-[#101323] px-3 py-2 text-xs font-semibold text-[#C8F542] hover:bg-[#161A2E] cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Gallery Slot</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setBatchModalConfig({
                              title: 'Inside the Membership Gallery',
                              subtitle:
                                'Select multiple uploaded assets to populate the Inside the Membership gallery.',
                              targetSlots: insideGallerySlots,
                              dynamicGroupIfOverflow: 'inside-gallery',
                            });
                            setBatchSelectedAssetIds([]);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8F542] px-3.5 py-2 text-xs font-bold text-[#101323] hover:bg-[#d4f862] cursor-pointer"
                        >
                          <CheckSquare className="w-3.5 h-3.5" />
                          <span>Batch Assign Gallery</span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      {insideGallerySlots.map((slotDef, index) =>
                        renderSlotControlCard(
                          slotDef,
                          index,
                          insideGallerySlots.length
                        )
                      )}
                    </div>
                  </section>
                )}
              </div>
            )}

            {/* =========================================================
                SECTION 7: TESTIMONIALS AND PROOF (DEDICATED CONTROLS)
               ========================================================= */}
            {activeNav === 'testimonials-and-proof' && (
              <div className="space-y-6">
                {/* 7A: What AI Can Create Showcase Gallery (Cinema, Action, Horror, Ads, Animation, Visuals) */}
                <section className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-5 sm:p-6">
                  <div className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F5F6F8]/10 pb-4">
                    <div>
                      <p className="text-xs font-mono-num text-[#C8F542]">
                        Proof Area 01 · What AI Can Create (Cinema, Action, Horror, Ads, Animation & Visuals)
                      </p>
                      <h2 className="mt-1 text-lg font-bold text-[#F5F6F8]">
                        What AI Can Create — Video & Visual Showcase
                      </h2>
                      <p className="mt-1 text-xs text-[#9BA3B8]">
                        Upload AI videos or visuals for cinema, action, horror, advertisements, talking characters, and studio imagery. All slots support native video playback.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleAddDynamicSlot('proof-creation')}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#C8F542]/40 bg-[#101323] px-3 py-2 text-xs font-semibold text-[#C8F542] hover:bg-[#161A2E] cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Creation Slot</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setBatchModalConfig({
                            title: 'What AI Can Create Showcase',
                            subtitle:
                              'Select multiple AI video, image, animation, or advertisement assets to populate the What AI Can Create gallery.',
                            targetSlots: proofCreationSlots,
                            dynamicGroupIfOverflow: 'proof-creation',
                          });
                          setBatchSelectedAssetIds([]);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8F542] px-3.5 py-2 text-xs font-bold text-[#101323] hover:bg-[#d4f862] cursor-pointer"
                      >
                        <CheckSquare className="w-3.5 h-3.5" />
                        <span>Batch Assign Creations</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {proofCreationSlots.map((slotDef, index) =>
                      renderSlotControlCard(
                        slotDef,
                        index,
                        proofCreationSlots.length
                      )
                    )}
                  </div>
                </section>

                {/* 7B: Genuine Member Feedback / Student Proofs */}
                <section className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-5 sm:p-6">
                  <div className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F5F6F8]/10 pb-4">
                    <div>
                      <p className="text-xs font-mono-num text-[#8B5CF6]">
                        Proof Area 02 · Member Experiences (Student Feedback Category)
                      </p>
                      <h2 className="mt-1 text-lg font-bold text-[#F5F6F8]">
                        Member Experiences & Feedback Gallery
                      </h2>
                      <p className="mt-1 text-xs text-[#9BA3B8]">
                        Assign the prominent featured capture and supporting member feedback images or videos.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleAddDynamicSlot('proof-feedback')}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#C8F542]/40 bg-[#101323] px-3 py-2 text-xs font-semibold text-[#C8F542] hover:bg-[#161A2E] cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Feedback Slot</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setBatchModalConfig({
                            title: 'Member Feedback Captures',
                            subtitle:
                              'Select multiple member feedback images or videos to assign to the Member Experiences gallery.',
                            targetSlots: proofFeedbackSlots,
                            dynamicGroupIfOverflow: 'proof-feedback',
                          });
                          setBatchSelectedAssetIds([]);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8F542] px-3.5 py-2 text-xs font-bold text-[#101323] hover:bg-[#d4f862] cursor-pointer"
                      >
                        <CheckSquare className="w-3.5 h-3.5" />
                        <span>Batch Assign Feedback</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {proofFeedbackSlots.map((slotDef, index) =>
                      renderSlotControlCard(
                        slotDef,
                        index,
                        proofFeedbackSlots.length
                      )
                    )}
                  </div>
                </section>

                {/* 7C: Telegram Channel Screenshots (Device-Inspired Gallery) */}
                <section className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-5 sm:p-6">
                  <div className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F5F6F8]/10 pb-4">
                    <div>
                      <p className="text-xs font-mono-num text-[#C8F542]">
                        Proof Area 03 · Telegram Channel Screenshots Category
                      </p>
                      <h2 className="mt-1 text-lg font-bold text-[#F5F6F8]">
                        Inside the Channel — Device Gallery
                      </h2>
                      <p className="mt-1 text-xs text-[#9BA3B8]">
                        Assign genuine screenshots or screen-recording videos from inside the private Weekly AI Tools Telegram channel.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleAddDynamicSlot('proof-screenshot')}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#C8F542]/40 bg-[#101323] px-3 py-2 text-xs font-semibold text-[#C8F542] hover:bg-[#161A2E] cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Screenshot Slot</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setBatchModalConfig({
                            title: 'Telegram Channel Previews',
                            subtitle:
                              'Select multiple Telegram screenshots or videos to populate the Inside the Channel device gallery.',
                            targetSlots: proofScreenshotSlots,
                            dynamicGroupIfOverflow: 'proof-screenshot',
                          });
                          setBatchSelectedAssetIds([]);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8F542] px-3.5 py-2 text-xs font-bold text-[#101323] hover:bg-[#d4f862] cursor-pointer"
                      >
                        <CheckSquare className="w-3.5 h-3.5" />
                        <span>Batch Assign Screenshots</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    {proofScreenshotSlots.map((slotDef, index) =>
                      renderSlotControlCard(
                        slotDef,
                        index,
                        proofScreenshotSlots.length
                      )
                    )}
                  </div>
                </section>

                {/* 7D: Additional Supporting Member Feedback */}
                <section className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-5 sm:p-6">
                  <div className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F5F6F8]/10 pb-4">
                    <div>
                      <p className="text-xs font-mono-num text-[#8B5CF6]">
                        Proof Area 04 · Supporting Member Feedback Screenshots
                      </p>
                      <h2 className="mt-1 text-lg font-bold text-[#F5F6F8]">
                        Supporting Member Feedback Slots
                      </h2>
                      <p className="mt-1 text-xs text-[#9BA3B8]">
                        Displayed right beneath the featured member feedback screenshot (and swipeable on mobile).
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {proofExperienceSlots.map((slotDef, index) =>
                      renderSlotControlCard(
                        slotDef,
                        index,
                        proofExperienceSlots.length
                      )
                    )}
                  </div>
                </section>
              </div>
            )}

            {/* =========================================================
                SECTION 8: CLOUDINARY SETTINGS
               ========================================================= */}
            {activeNav === 'cloudinary-settings' && (
              <div className="space-y-6">
                <section className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-6 sm:p-8">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#F5F6F8]/10">
                    <div>
                      <p className="text-xs font-mono-num text-[#C8F542]">
                        Server-Side Security & Credential Status
                      </p>
                      <h2 className="mt-1 text-xl sm:text-2xl font-bold text-[#F5F6F8]">
                        Cloudinary Connection & Environment Settings
                      </h2>
                      <p className="mt-1.5 text-sm text-[#9BA3B8] leading-relaxed max-w-2xl">
                        Private credentials (`CLOUDINARY_API_SECRET`) remain strictly on the Express server (`/api/cloudinary/sign` and `/api/cloudinary/destroy`) and are never exposed in the browser or stored in public configuration.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={refreshCloudinaryStatus}
                      disabled={checkingCloudinary}
                      className="inline-flex items-center gap-2 rounded-xl border border-[#C8F542]/40 bg-[#101323] px-4 py-2.5 text-xs font-semibold text-[#C8F542] hover:bg-[#161A2E] cursor-pointer shrink-0 self-start sm:self-auto"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${
                          checkingCloudinary ? 'animate-spin' : ''
                        }`}
                      />
                      <span>
                        {checkingCloudinary
                          ? 'Checking Server...'
                          : 'Refresh Connection Status'}
                      </span>
                    </button>
                  </div>

                  {/* Connection Status Banner */}
                  <div
                    className={`mt-6 rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      cloudinaryStatus?.signedUploadReady
                        ? 'bg-[#101323] border-[#C8F542]/40'
                        : cloudinaryStatus?.unsignedUploadReady ||
                          (publicCloudNameOverride && unsignedPresetOverride)
                        ? 'bg-[#101323] border-[#8B5CF6]/40'
                        : 'bg-[#101323] border-[#F5F6F8]/15'
                    }`}
                  >
                    <div>
                      <p className="text-xs font-mono-num uppercase text-[#C8F542]">
                        Connection Status
                      </p>
                      <p className="mt-1 text-sm sm:text-base font-bold text-[#F5F6F8]">
                        {cloudinaryStatus?.signedUploadReady
                          ? 'Connected · Server-Signed Uploads Active'
                          : cloudinaryStatus?.unsignedUploadReady ||
                            (publicCloudNameOverride && unsignedPresetOverride)
                          ? 'Connected · Unsigned Upload Preset Active'
                          : 'Awaiting Backend Credentials in AI Studio Secrets'}
                      </p>
                      <p className="mt-1 text-xs text-[#9BA3B8]">
                        Configured Cloud Name:{' '}
                        <span className="font-mono-num text-[#F5F6F8] font-semibold">
                          {cloudinaryStatus?.cloudName ||
                            publicCloudNameOverride ||
                            'Not configured yet'}
                        </span>
                      </p>
                    </div>

                    <span className="rounded-lg bg-[#161A2E] border border-[#F5F6F8]/15 px-3 py-1.5 text-xs font-mono-num text-[#C8F542] self-start sm:self-auto">
                      /api/cloudinary/sign
                    </span>
                  </div>

                  {/* 4 Environment Variable Status Cards */}
                  <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="rounded-xl bg-[#101323] border border-[#F5F6F8]/10 p-4">
                      <p className="text-xs text-[#9BA3B8]">
                        Cloudinary Cloud Name
                      </p>
                      <p className="mt-1.5 font-mono-num text-sm font-bold text-[#F5F6F8] truncate">
                        {cloudinaryStatus?.cloudName ||
                          publicCloudNameOverride ||
                          'Requires your credential'}
                      </p>
                      <p className="mt-1 text-[11px] font-mono-num text-[#C8F542]">
                        CLOUDINARY_CLOUD_NAME
                      </p>
                    </div>

                    <div className="rounded-xl bg-[#101323] border border-[#F5F6F8]/10 p-4">
                      <p className="text-xs text-[#9BA3B8]">Server API Key</p>
                      <p className="mt-1.5 font-mono-num text-sm font-bold text-[#F5F6F8]">
                        {cloudinaryStatus?.apiKeyConfigured
                          ? 'Configured on Server'
                          : 'Requires your credential'}
                      </p>
                      <p className="mt-1 text-[11px] font-mono-num text-[#C8F542]">
                        CLOUDINARY_API_KEY
                      </p>
                    </div>

                    <div className="rounded-xl bg-[#101323] border border-[#F5F6F8]/10 p-4">
                      <p className="text-xs text-[#9BA3B8]">
                        Server API Secret
                      </p>
                      <p className="mt-1.5 font-mono-num text-sm font-bold text-[#C8F542]">
                        {cloudinaryStatus?.apiSecretConfigured
                          ? 'Secured Server-Side (Hidden)'
                          : 'Requires your credential'}
                      </p>
                      <p className="mt-1 text-[11px] font-mono-num text-[#9BA3B8]">
                        CLOUDINARY_API_SECRET (Never sent to browser)
                      </p>
                    </div>

                    <div className="rounded-xl bg-[#101323] border border-[#F5F6F8]/10 p-4">
                      <p className="text-xs text-[#9BA3B8]">Upload Preset</p>
                      <p className="mt-1.5 font-mono-num text-sm font-bold text-[#F5F6F8] truncate">
                        {cloudinaryStatus?.uploadPreset ||
                          unsignedPresetOverride ||
                          'Optional / Not set'}
                      </p>
                      <p className="mt-1 text-[11px] font-mono-num text-[#9BA3B8]">
                        CLOUDINARY_UPLOAD_PRESET
                      </p>
                    </div>
                  </div>

                  {/* Backend Configuration Checklist */}
                  <div className="mt-6 rounded-xl bg-[#101323] border border-[#F5F6F8]/12 p-5">
                    <h3 className="text-sm font-bold text-[#F5F6F8]">
                      Required Backend Credentials Checklist (AI Studio Secrets)
                    </h3>
                    <p className="mt-1 text-xs text-[#9BA3B8]">
                      To enable authenticated server-signed file uploads and remote asset deletion, add these environment variables in your AI Studio Secrets panel:
                    </p>
                    <ul className="mt-3 space-y-2 text-xs font-mono-num text-[#F5F6F8]">
                      <li className="flex items-center justify-between rounded-lg bg-[#161A2E] px-3 py-2">
                        <span>1. CLOUDINARY_CLOUD_NAME</span>
                        <span className="text-[#C8F542]">
                          {cloudinaryStatus?.cloudName
                            ? `Configured (${cloudinaryStatus.cloudName})`
                            : 'Pending in server .env'}
                        </span>
                      </li>
                      <li className="flex items-center justify-between rounded-lg bg-[#161A2E] px-3 py-2">
                        <span>2. CLOUDINARY_API_KEY</span>
                        <span className="text-[#C8F542]">
                          {cloudinaryStatus?.apiKeyConfigured
                            ? 'Configured on Server'
                            : 'Pending in server .env'}
                        </span>
                      </li>
                      <li className="flex items-center justify-between rounded-lg bg-[#161A2E] px-3 py-2">
                        <span>3. CLOUDINARY_API_SECRET</span>
                        <span className="text-[#C8F542]">
                          {cloudinaryStatus?.apiSecretConfigured
                            ? 'Configured on Server (Server-Only)'
                            : 'Pending in server .env'}
                        </span>
                      </li>
                    </ul>
                  </div>

                  {/* Non-Secret Public Cloud Name & Upload Preset Form */}
                  <form
                    onSubmit={handleSavePublicCloudinaryConfig}
                    className="mt-8 border-t border-[#F5F6F8]/10 pt-6"
                  >
                    <h3 className="text-base font-bold text-[#F5F6F8]">
                      Public Cloud Name & Unsigned Upload Preset (Non-Secret)
                    </h3>
                    <p className="mt-1 text-xs text-[#9BA3B8]">
                      You can configure your public Cloudinary Cloud Name and optional Unsigned Upload Preset here for immediate browser delivery and unsigned preset uploads. Never enter your API Secret here.
                    </p>

                    <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
                      <div>
                        <label
                          htmlFor="cfg-cloud-name"
                          className="block text-xs font-semibold text-[#9BA3B8] mb-1"
                        >
                          Cloudinary Cloud Name (Public Identifier)
                        </label>
                        <input
                          id="cfg-cloud-name"
                          type="text"
                          placeholder="e.g., weekly-ai-tools"
                          value={publicCloudNameOverride}
                          onChange={(e) =>
                            setPublicCloudNameOverride(e.target.value)
                          }
                          className="w-full rounded-xl bg-[#101323] border border-[#F5F6F8]/15 px-3.5 py-2.5 text-sm text-[#F5F6F8]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="cfg-upload-preset"
                          className="block text-xs font-semibold text-[#9BA3B8] mb-1"
                        >
                          Unsigned Upload Preset Name (Optional)
                        </label>
                        <input
                          id="cfg-upload-preset"
                          type="text"
                          placeholder="e.g., weekly_ai_unsigned"
                          value={unsignedPresetOverride}
                          onChange={(e) =>
                            setUnsignedPresetOverride(e.target.value)
                          }
                          className="w-full rounded-xl bg-[#101323] border border-[#F5F6F8]/15 px-3.5 py-2.5 text-sm text-[#F5F6F8]"
                        />
                      </div>
                    </div>

                    <div className="mt-4">
                      <Button type="submit" variant="primary" size="md">
                        Save Public Cloudinary Settings
                      </Button>
                    </div>
                  </form>
                </section>
              </div>
            )}
          </main>
        </div>
      </div>

      {/* =========================================================
          MODAL 1: CHOOSE UPLOADED ASSET FOR A SECTION SLOT & SAVE
         ========================================================= */}
      {assignModalSlot && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="assign-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C0E1B]/85 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/20 p-6 sm:p-8 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#F5F6F8]/10 pb-4">
              <div>
                <p className="text-xs font-mono-num text-[#C8F542]">
                  {assignModalSlot.sectionName} · Recommended:{' '}
                  {assignModalSlot.recommendedCategory}
                </p>
                <h3
                  id="assign-modal-title"
                  className="mt-1 text-xl font-bold text-[#F5F6F8]"
                >
                  Choose Asset for {assignModalSlot.slotLabel}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close slot assignment modal"
                onClick={() => setAssignModalSlot(null)}
                className="rounded-lg p-1.5 text-[#9BA3B8] hover:text-[#F5F6F8] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="my-5 flex-1 overflow-y-auto space-y-3 pr-1">
              {assets.length === 0 ? (
                <div className="rounded-xl bg-[#101323] border border-dashed border-[#F5F6F8]/15 p-8 text-center">
                  <p className="text-sm font-semibold text-[#F5F6F8]">
                    Your Media Library is currently empty.
                  </p>
                  <p className="mt-1 text-xs text-[#9BA3B8]">
                    Open the Media Library to upload or register an image or video for this slot.
                  </p>
                  <Button
                    variant="primary"
                    size="sm"
                    className="mt-4"
                    onClick={() => {
                      setTargetSlotForUpload(assignModalSlot.slotId);
                      setUploadCategory(assignModalSlot.recommendedCategory);
                      setAssignModalSlot(null);
                      setActiveNav('media-library');
                    }}
                  >
                    Upload Media for This Slot
                  </Button>
                </div>
              ) : (
                assets.map((asset) => {
                  const isRecommended =
                    asset.category === assignModalSlot.recommendedCategory;
                  const isSelected = selectedAssetIdInModal === asset.id;

                  return (
                    <div
                      key={asset.id}
                      onClick={() => setSelectedAssetIdInModal(asset.id)}
                      className={`flex items-center justify-between gap-4 rounded-xl border p-3.5 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#101323] border-[#C8F542]'
                          : isRecommended
                          ? 'bg-[#101323] border-[#C8F542]/35'
                          : 'bg-[#101323] border-[#F5F6F8]/10'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-12 w-16 shrink-0 rounded-lg bg-[#0C0E1B] border border-[#F5F6F8]/10 overflow-hidden flex items-center justify-center">
                          {asset.resourceType === 'video' &&
                          !getCloudinaryVideoPosterUrl(asset.secureUrl, {
                            width: 200,
                          }) ? (
                            <video
                              src={getOptimizedCloudinaryUrl(asset.secureUrl, {
                                width: 200,
                                quality: 'auto:eco',
                              })}
                              className="h-full w-full object-cover"
                              muted
                              playsInline
                              preload="none"
                            />
                          ) : (
                            <img
                              src={
                                asset.resourceType === 'video'
                                  ? getCloudinaryVideoPosterUrl(
                                      asset.secureUrl,
                                      { width: 200 }
                                    )
                                  : getOptimizedCloudinaryUrl(asset.secureUrl, {
                                      width: 200,
                                    })
                              }
                              alt={asset.title}
                              referrerPolicy="no-referrer"
                              loading="lazy"
                              className="h-full w-full object-cover"
                            />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-xs text-[#9BA3B8]">
                            <span className="text-[#C8F542] font-semibold">
                              {asset.category}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-num uppercase">
                              {asset.resourceType}
                            </span>
                          </div>
                          <p className="mt-0.5 text-sm font-bold text-[#F5F6F8] truncate">
                            {asset.title}
                          </p>
                          <p className="text-[11px] font-mono-num text-[#9BA3B8] truncate">
                            {asset.publicId}
                          </p>
                        </div>
                      </div>

                      <Button
                        variant={isSelected ? 'primary' : 'secondary'}
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          assignAssetToSlot(assignModalSlot, asset);
                        }}
                      >
                        Save Assignment
                      </Button>
                    </div>
                  );
                })
              )}
            </div>

            {assets.length > 0 && (
              <div className="pt-4 border-t border-[#F5F6F8]/10 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setTargetSlotForUpload(assignModalSlot.slotId);
                    setUploadCategory(assignModalSlot.recommendedCategory);
                    setAssignModalSlot(null);
                    setActiveNav('media-library');
                  }}
                  className="text-xs font-semibold text-[#C8F542] hover:underline cursor-pointer"
                >
                  Or upload a new file for this slot
                </button>
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setAssignModalSlot(null)}
                  >
                    Cancel
                  </Button>
                  {selectedAssetIdInModal && (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        const chosen = assets.find(
                          (a) => a.id === selectedAssetIdInModal
                        );
                        if (chosen) {
                          assignAssetToSlot(assignModalSlot, chosen);
                        }
                      }}
                    >
                      Save Selected Assignment
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================
          MODAL 2: ASSIGN AN UPLOADED ASSET FROM MEDIA LIBRARY TO A SLOT
         ========================================================= */}
      {assigningFromAsset && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="assign-from-asset-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C0E1B]/85 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-lg rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/20 p-6 sm:p-8 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#F5F6F8]/10 pb-4">
              <div>
                <p className="text-xs font-mono-num text-[#C8F542]">
                  Assign Library Asset to Landing Page Section
                </p>
                <h3
                  id="assign-from-asset-title"
                  className="mt-1 text-lg font-bold text-[#F5F6F8]"
                >
                  {assigningFromAsset.title}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close assign modal"
                onClick={() => setAssigningFromAsset(null)}
                className="rounded-lg p-1.5 text-[#9BA3B8] hover:text-[#F5F6F8] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="select-slot-for-asset"
                  className="block text-xs font-semibold text-[#9BA3B8] mb-1.5"
                >
                  Choose Target Landing Page Section & Slot
                </label>
                <select
                  id="select-slot-for-asset"
                  value={targetSlotIdForAssetModal}
                  onChange={(e) => setTargetSlotIdForAssetModal(e.target.value)}
                  className="w-full rounded-xl bg-[#101323] border border-[#F5F6F8]/15 px-3.5 py-2.5 text-sm text-[#F5F6F8]"
                >
                  {allSlots.map((slot) => {
                    const hasExisting = Boolean(
                      assignments[slot.slotId]?.assignedAssetId
                    );
                    return (
                      <option key={slot.slotId} value={slot.slotId}>
                        {slot.sectionName} — {slot.slotLabel}{' '}
                        {hasExisting ? '(Replace Active)' : '(Needs Media)'}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="pt-3 flex items-center justify-end gap-3">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setAssigningFromAsset(null)}
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    const targetSlot = allSlots.find(
                      (s) => s.slotId === targetSlotIdForAssetModal
                    );
                    if (targetSlot) {
                      assignAssetToSlot(targetSlot, assigningFromAsset);
                    }
                  }}
                >
                  Save Section Assignment
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          MODAL 3: MULTI-ASSET BATCH ASSIGNMENT FOR GALLERIES & CAROUSELS
         ========================================================= */}
      {batchModalConfig && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="batch-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C0E1B]/85 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/20 p-6 sm:p-8 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#F5F6F8]/10 pb-4">
              <div>
                <p className="text-xs font-mono-num text-[#C8F542]">
                  Multi-Asset Gallery & Carousel Assignment
                </p>
                <h3
                  id="batch-modal-title"
                  className="mt-1 text-xl font-bold text-[#F5F6F8]"
                >
                  {batchModalConfig.title}
                </h3>
                <p className="mt-1 text-xs text-[#9BA3B8]">
                  {batchModalConfig.subtitle}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close batch assignment modal"
                onClick={() => setBatchModalConfig(null)}
                className="rounded-lg p-1.5 text-[#9BA3B8] hover:text-[#F5F6F8] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="my-5 flex-1 overflow-y-auto space-y-2.5 pr-1">
              {assets.length === 0 ? (
                <div className="rounded-xl bg-[#101323] border border-dashed border-[#F5F6F8]/15 p-8 text-center">
                  <p className="text-sm font-semibold text-[#F5F6F8]">
                    No uploaded assets in the Media Library yet.
                  </p>
                  <Button
                    variant="primary"
                    size="sm"
                    className="mt-4"
                    onClick={() => {
                      setBatchModalConfig(null);
                      setActiveNav('media-library');
                    }}
                  >
                    Go to Media Library
                  </Button>
                </div>
              ) : (
                assets.map((asset) => {
                  const isChecked = batchSelectedAssetIds.includes(asset.id);
                  return (
                    <label
                      key={asset.id}
                      className={`flex items-center justify-between gap-4 rounded-xl border p-3.5 cursor-pointer transition-colors ${
                        isChecked
                          ? 'bg-[#101323] border-[#C8F542]'
                          : 'bg-[#101323] border-[#F5F6F8]/10'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() =>
                            setBatchSelectedAssetIds((prev) =>
                              prev.includes(asset.id)
                                ? prev.filter((id) => id !== asset.id)
                                : [...prev, asset.id]
                            )
                          }
                          className="h-4 w-4 accent-[#C8F542]"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#F5F6F8] truncate">
                            {asset.title}
                          </p>
                          <p className="text-xs text-[#C8F542]">
                            {asset.category} · {asset.resourceType.toUpperCase()}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-mono-num text-[#9BA3B8]">
                        {isChecked
                          ? `Selected (#${
                              batchSelectedAssetIds.indexOf(asset.id) + 1
                            })`
                          : 'Select'}
                      </span>
                    </label>
                  );
                })
              )}
            </div>

            <div className="pt-4 border-t border-[#F5F6F8]/10 flex items-center justify-between gap-3">
              <span className="text-xs font-mono-num text-[#C8F542]">
                {batchSelectedAssetIds.length} asset(s) selected
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setBatchModalConfig(null)}
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={batchSelectedAssetIds.length === 0}
                  onClick={handleConfirmBatchAssignment}
                >
                  Save {batchSelectedAssetIds.length} Assignment(s)
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          MODAL 4: ASSET PREVIEW DIALOG
         ========================================================= */}
      {previewAsset && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="preview-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C0E1B]/85 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-3xl rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/20 p-6 shadow-2xl">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#F5F6F8]/10">
              <div>
                <p className="text-xs font-mono-num text-[#C8F542]">
                  Cloudinary Secure Delivery Preview · {previewAsset.publicId}
                </p>
                <h3
                  id="preview-modal-title"
                  className="text-lg font-bold text-[#F5F6F8]"
                >
                  {previewAsset.title}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close asset preview"
                onClick={() => setPreviewAsset(null)}
                className="rounded-lg p-1.5 text-[#9BA3B8] hover:text-[#F5F6F8] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 overflow-hidden rounded-xl bg-[#0C0E1B] border border-[#F5F6F8]/10 max-h-[65vh] flex items-center justify-center">
              {previewAsset.resourceType === 'video' ? (
                <video
                  src={getOptimizedCloudinaryUrl(previewAsset.secureUrl)}
                  controls
                  className="max-h-[60vh] w-full"
                />
              ) : (
                <img
                  src={getOptimizedCloudinaryUrl(previewAsset.secureUrl, {
                    width: 1400,
                  })}
                  alt={previewAsset.title}
                  referrerPolicy="no-referrer"
                  className="max-h-[60vh] w-auto object-contain"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          MODAL 5: DELETION GUARD FOR LIVE SECTION ASSIGNMENTS
         ========================================================= */}
      {deleteGuardState && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-guard-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C0E1B]/85 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-lg rounded-2xl bg-[#161A2E] border border-red-500/40 p-6 sm:p-8 shadow-2xl">
            <p className="text-xs font-mono-num text-red-400">
              Deletion Guard · Active Section Assignment Detected
            </p>
            <h3
              id="delete-guard-title"
              className="mt-1.5 text-xl font-bold text-[#F5F6F8]"
            >
              Cannot Delete Without Resolving Live Assignments
            </h3>
            <p className="mt-3 text-sm text-[#9BA3B8] leading-relaxed">
              <strong>{deleteGuardState.asset.title}</strong> is currently assigned to the following live landing page section(s):
            </p>

            <ul className="mt-3 rounded-xl bg-[#101323] border border-[#F5F6F8]/10 p-3.5 space-y-1.5 text-xs text-[#F5F6F8]">
              {deleteGuardState.assignedSlots.map((slot) => (
                <li key={slot.slotId} className="font-mono-num">
                  · {slot.sectionName}: {slot.slotLabel}
                </li>
              ))}
            </ul>

            <div className="mt-5 space-y-3">
              <label className="flex items-start gap-2.5 text-xs sm:text-sm text-[#F5F6F8] cursor-pointer">
                <input
                  type="radio"
                  name="delete-resolution"
                  checked={
                    deleteGuardState.resolutionMode === 'empty-placeholder'
                  }
                  onChange={() =>
                    setDeleteGuardState({
                      ...deleteGuardState,
                      resolutionMode: 'empty-placeholder',
                    })
                  }
                  className="mt-1"
                />
                <span>
                  Confirm removal and revert assigned slot(s) to empty Phase 1 placeholders
                </span>
              </label>

              {assets.filter((a) => a.id !== deleteGuardState.asset.id).length >
                0 && (
                <div className="space-y-2">
                  <label className="flex items-start gap-2.5 text-xs sm:text-sm text-[#F5F6F8] cursor-pointer">
                    <input
                      type="radio"
                      name="delete-resolution"
                      checked={deleteGuardState.resolutionMode === 'replace'}
                      onChange={() =>
                        setDeleteGuardState({
                          ...deleteGuardState,
                          resolutionMode: 'replace',
                        })
                      }
                      className="mt-1"
                    />
                    <span>Choose a replacement asset for those slot(s):</span>
                  </label>

                  {deleteGuardState.resolutionMode === 'replace' && (
                    <select
                      aria-label="Choose replacement asset"
                      value={deleteGuardState.replacementAssetId}
                      onChange={(e) =>
                        setDeleteGuardState({
                          ...deleteGuardState,
                          replacementAssetId: e.target.value,
                        })
                      }
                      className="w-full rounded-lg bg-[#101323] border border-[#F5F6F8]/20 px-3 py-2 text-xs text-[#F5F6F8]"
                    >
                      <option value="">Select replacement asset...</option>
                      {assets
                        .filter((a) => a.id !== deleteGuardState.asset.id)
                        .map((candidate) => (
                          <option key={candidate.id} value={candidate.id}>
                            {candidate.title} ({candidate.category})
                          </option>
                        ))}
                    </select>
                  )}
                </div>
              )}
            </div>

            <div className="mt-7 flex items-center justify-end gap-3">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setDeleteGuardState(null)}
              >
                Cancel
              </Button>
              <button
                type="button"
                onClick={() =>
                  executeDeleteAsset(
                    deleteGuardState.asset,
                    deleteGuardState.assignedSlots,
                    deleteGuardState.resolutionMode,
                    deleteGuardState.replacementAssetId
                  )
                }
                className="rounded-xl bg-red-500 px-4 py-2 text-xs font-bold text-white hover:bg-red-600 cursor-pointer"
              >
                Confirm & Delete Asset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
