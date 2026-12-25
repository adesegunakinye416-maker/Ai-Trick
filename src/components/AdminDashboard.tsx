import React, { useState, useEffect, useRef } from 'react';
import {
  getAssignmentEffectiveTimestampMs,
  toAssignmentTimestampMs,
  type SectionAssignmentWithSync,
} from '../utils/assignmentMerge';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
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
  ShieldCheck,
  Sparkles,
  Plus,
  HardDrive,
  FileVideo,
  ArrowRight,
  Clock,
  Bell,
  FileText,
  Crop,
  Pencil,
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
  parseCloudinaryCropFromUrl,
} from '../utils/mediaLibrary';
import {
  buildBeforeAfterSingleSlotDefinition,
  buildProofCardSlotDefinition,
  type BeforeAfterSingleCard,
  type ProofGalleryCard,
  type ProofPhase,
} from '../utils/beforeAfterPairs';
import {
  DEFAULT_HERO_OFFER_CONFIG,
  HERO_OFFER_STORAGE_KEY,
  HeroOfferConfig,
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
import { AdminOfferManagement } from './AdminOfferManagement';
import { CourseNotificationsAdminPanel } from './CourseNotificationsAdminPanel';
import {
  UnifiedEditorSectionTab,
  UnifiedSectionEditor,
} from './UnifiedSectionEditor';
import { ImageCropModal, type CropApplyResult } from './ImageCropModal';
import { StudentProofManager } from './StudentProofManager';
import {
  DEFAULT_PAGE_LAYOUT_PAYLOAD,
  PageBlockMediaSlot,
  PageLayoutPayload,
  PageSectionConfig,
  createEmptyMediaSlot,
  loadInitialPageLayoutPayload,
  resolvePageSections,
  saveLocalPageLayoutPayload,
  validatePageLayoutPayload,
} from '../utils/pageBuilder';
import {
  PageBlockMediaTarget,
  PageBuilderAdminPanel,
} from './PageBuilderAdminPanel';
import {
  SECTION2_SALES_LETTER_DOC_ID,
  SECTION2_SALES_LETTER_STORAGE_KEY,
  Section2SalesLetterDocument,
  sanitizeSection2SalesLetterDocument,
  saveLocalSection2SalesLetter,
  validateSection2SalesLetterDocument,
} from '../utils/section2SalesLetter';

export interface AdminDashboardProps {
  onNavigatePublic: () => void;
  onNavigateVisualEditor?: () => void;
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
const PUBLIC_ASSIGNMENTS_CACHE_KEY = 'weekly_ai_tools_public_assignments_v1';
const LOCAL_DELETED_ASSETS_KEY = 'weekly_ai_tools_deleted_assets_v1';
const LOCAL_DELETED_SLOTS_KEY = 'weekly_ai_tools_deleted_slots_v1';
const LOCAL_CLOUDINARY_CFG_KEY = 'weekly_ai_tools_cloudinary_public_cfg_v1';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  onNavigatePublic,
  onNavigateVisualEditor,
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

  // Reconstructed Website Section & Admin Navigation State
  const [activeNav, setActiveNav] = useState<AdminNavSectionId>('overview');
  const [focusBelowFaqToken, setFocusBelowFaqToken] = useState(0);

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

  // Image Crop Modal target (either a page slot, a library asset, or a Page Builder block)
  const [cropTarget, setCropTarget] = useState<
    | {
        kind: 'slot';
        slotDef: SectionSlotDefinition;
        title: string;
        imageUrl: string;
        defaultAspect?: '16:9' | '4:3' | '1:1' | '9:16';
      }
    | {
        kind: 'asset';
        asset: MediaAssetRecord;
        title: string;
        imageUrl: string;
      }
    | {
        kind: 'page-block';
        sectionId: string;
        blockId: string;
        side: 'single' | 'left' | 'right';
        title: string;
        imageUrl: string;
        defaultAspect?: '16:9' | '4:3' | '1:1' | '9:16';
      }
    | null
  >(null);

  const [blockPickerTarget, setBlockPickerTarget] =
    useState<PageBlockMediaTarget | null>(null);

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

  // Drag-and-Drop Page Builder state (live layout + active editing draft)
  const [pageLayoutPayload, setPageLayoutPayload] = useState<PageLayoutPayload>(
    () => loadInitialPageLayoutPayload()
  );
  const [builderDraftSections, setBuilderDraftSections] = useState<
    PageSectionConfig[]
  >(() => loadInitialPageLayoutPayload().sections);
  const [builderDeletedCustomIds, setBuilderDeletedCustomIds] = useState<
    string[]
  >([]);
  const [builderHasUnsaved, setBuilderHasUnsaved] = useState(false);
  const [savingPageLayout, setSavingPageLayout] = useState(false);
  const builderHasUnsavedRef = useRef(builderHasUnsaved);
  builderHasUnsavedRef.current = builderHasUnsaved;
  const pageLayoutUpdatedAtRef = useRef(pageLayoutPayload.updatedAt);
  pageLayoutUpdatedAtRef.current = pageLayoutPayload.updatedAt;

  // Section 2 editable sales-letter document state (null = dynamic seed fallback until saved)
  const [section2SalesLetterDoc, setSection2SalesLetterDoc] =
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
  const [savingSection2, setSavingSection2] = useState(false);
  const section2UpdatedAtRef = useRef(section2SalesLetterDoc?.updatedAt ?? 0);
  section2UpdatedAtRef.current = section2SalesLetterDoc?.updatedAt ?? 0;

  const isAuthorizedCloudAdmin =
    Boolean(user) &&
    user?.emailVerified === true &&
    user?.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;

  const canAccessDashboard = isAuthorizedCloudAdmin || localSessionUnlocked;

  // Persist local cache whenever assets or assignments update (supports functional updaters for rapid/batch uploads)
  const updateLocalAssets = (
    nextOrUpdater:
      | MediaAssetRecord[]
      | ((prev: MediaAssetRecord[]) => MediaAssetRecord[])
  ) => {
    setAssets((prev) => {
      const nextAssets =
        typeof nextOrUpdater === 'function'
          ? nextOrUpdater(prev)
          : nextOrUpdater;
      try {
        window.localStorage.setItem(
          LOCAL_ASSETS_STORAGE_KEY,
          JSON.stringify(nextAssets)
        );
      } catch {
        // ignore storage quota warnings
      }
      return nextAssets;
    });
  };

  const persistLocalAssets = (nextAssets: MediaAssetRecord[]) => {
    updateLocalAssets(nextAssets);
  };

  const updateLocalAssignments = (
    nextOrUpdater:
      | Record<string, SectionAssignmentRecord>
      | ((
          prev: Record<string, SectionAssignmentRecord>
        ) => Record<string, SectionAssignmentRecord>)
  ) => {
    setAssignments(nextOrUpdater);
  };

  const persistLocalAssignments = (
    nextAssignments: Record<string, SectionAssignmentRecord>
  ) => {
    updateLocalAssignments(nextAssignments);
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

  useEffect(() => {
    if (!canAccessDashboard) return;
    try {
      window.sessionStorage.setItem('weekly_ai_admin_session', 'active');
    } catch {}
  }, [canAccessDashboard]);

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
      ? query(collection(db, 'mediaAssets'), limit(300))
      : query(
          collection(db, 'mediaAssets'),
          where('isPublic', '==', true),
          limit(300)
        );

    const unsubAssets = onSnapshot(
      assetsQuery,
      (snapshot) => {
        const cloudList: MediaAssetRecord[] = [];
        snapshot.forEach((docSnap) => {
          cloudList.push(docSnap.data() as MediaAssetRecord);
        });
        const toUpdatedMs = (rawUpdated: unknown): number => {
          if (typeof rawUpdated === 'number' && Number.isFinite(rawUpdated)) {
            return rawUpdated;
          }
          if (
            rawUpdated &&
            typeof (rawUpdated as { toMillis?: () => number }).toMillis ===
              'function'
          ) {
            return (rawUpdated as { toMillis: () => number }).toMillis();
          }
          if (typeof rawUpdated === 'string') {
            return Date.parse(rawUpdated) || 0;
          }
          return 0;
        };
        setAssets((prevLocal) => {
          let deletedAssets: Record<string, number> = {};
          try {
            const raw = window.localStorage.getItem(LOCAL_DELETED_ASSETS_KEY);
            deletedAssets = raw ? JSON.parse(raw) : {};
          } catch {}
          const map = new Map<string, MediaAssetRecord>();
          prevLocal.forEach((item) => {
            const delAt = deletedAssets[item.id] || 0;
            if (delAt > 0 && delAt >= toUpdatedMs(item.updatedAt)) return;
            map.set(item.id, item);
          });
          cloudList.forEach((item) => {
            const delAt = deletedAssets[item.id] || 0;
            const updatedMs = toUpdatedMs(item.updatedAt);
            if (delAt > 0 && delAt >= updatedMs) return;
            map.set(item.id, item);
          });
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
          console.warn('Firestore mediaAssets listener warning:', error);
        }
      }
    );

    const assignmentsQuery = isAuthorizedCloudAdmin
      ? query(collection(db, 'sectionAssignments'), limit(250))
      : query(
          collection(db, 'sectionAssignments'),
          where('visible', '==', true),
          limit(250)
        );

    const unsubAssignments = onSnapshot(
      assignmentsQuery,
      (snapshot) => {
        const cloudMap: Record<string, SectionAssignmentWithSync> = {};
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as SectionAssignmentWithSync;
          if (data && data.slotId) {
            cloudMap[data.slotId] = data;
          }
        });
        setAssignments((prevLocal) => {
          let deletedSlots: Record<string, number> = {};
          try {
            const raw = window.localStorage.getItem(LOCAL_DELETED_SLOTS_KEY);
            deletedSlots = raw ? JSON.parse(raw) : {};
          } catch {}
          const next: Record<string, SectionAssignmentRecord> = { ...prevLocal };
          Object.entries(cloudMap).forEach(([slotId, cloudRec]) => {
            const cloudUpdatedMs = getAssignmentEffectiveTimestampMs(cloudRec);
            const delAt = deletedSlots[slotId] || 0;
            if (delAt > 0 && delAt >= cloudUpdatedMs) {
              return;
            }
            const localRec = prevLocal[slotId] as SectionAssignmentWithSync | undefined;
            if (localRec && getAssignmentEffectiveTimestampMs(localRec) > cloudUpdatedMs) {
              return;
            }
            next[slotId] = cloudRec;
          });
          return next;
        });
      },
      (error) => {
        if (isAuthorizedCloudAdmin) {
          console.warn('Firestore sectionAssignments listener warning:', error);
        }
      }
    );

    // Also hydrate from server-cached assignments & merged Cloudinary media library
    let hydrateActive = true;
    fetch('/api/section-assignments', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!hydrateActive || !data?.assignments) return;
        const apiMap = data.assignments as Record<string, SectionAssignmentWithSync>;
        setAssignments((prevLocal) => {
          let deletedSlots: Record<string, number> = {};
          try {
            const raw = window.localStorage.getItem(LOCAL_DELETED_SLOTS_KEY);
            deletedSlots = raw ? JSON.parse(raw) : {};
          } catch {}
          const next: Record<string, SectionAssignmentRecord> = { ...prevLocal };
          let changed = false;
          Object.entries(apiMap).forEach(([slotId, apiRec]) => {
            if (!apiRec || apiRec.visible === false || !apiRec.secureUrl) return;
            const apiMs = getAssignmentEffectiveTimestampMs(apiRec);
            const delAt = deletedSlots[slotId] || 0;
            if (delAt > 0 && delAt >= apiMs) return;
            const localRec = prevLocal[slotId] as SectionAssignmentWithSync | undefined;
            const localMs = getAssignmentEffectiveTimestampMs(localRec);
            if (!localRec || apiMs > localMs || (!localRec.secureUrl && apiRec.secureUrl)) {
              next[slotId] = apiRec;
              changed = true;
            }
          });
          return changed ? next : prevLocal;
        });
      })
      .catch(() => {});

    fetch('/api/admin/media-library', {
      headers: { 'X-Admin-Workspace': 'active' },
      cache: 'no-store',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!hydrateActive || !Array.isArray(data?.assets)) return;
        const serverAssets = data.assets as MediaAssetRecord[];
        setAssets((prevLocal) => {
          let deletedAssets: Record<string, number> = {};
          try {
            const raw = window.localStorage.getItem(LOCAL_DELETED_ASSETS_KEY);
            deletedAssets = raw ? JSON.parse(raw) : {};
          } catch {}
          const byPublicId = new Set(prevLocal.map((a) => a.publicId).filter(Boolean));
          const map = new Map<string, MediaAssetRecord>(prevLocal.map((a) => [a.id, a]));
          let changed = false;
          serverAssets.forEach((item) => {
            if (!item || !item.id || !item.secureUrl) return;
            const delAt = deletedAssets[item.id] || 0;
            if (delAt > 0 && delAt >= toAssignmentTimestampMs(item.updatedAt)) return;
            if (!map.has(item.id) && (!item.publicId || !byPublicId.has(item.publicId))) {
              map.set(item.id, item);
              if (item.publicId) byPublicId.add(item.publicId);
              changed = true;
            }
          });
          if (!changed) return prevLocal;
          const merged = Array.from(map.values());
          try {
            window.localStorage.setItem(LOCAL_ASSETS_STORAGE_KEY, JSON.stringify(merged));
          } catch {}
          return merged;
        });
      })
      .catch(() => {});

    return () => {
      hydrateActive = false;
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

    // Load Page Builder sections layout from server API and Firestore
    fetch('/api/page-layout')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        const { sanitized } = validatePageLayoutPayload(data);
        if (sanitized.updatedAt < pageLayoutUpdatedAtRef.current) return;
        pageLayoutUpdatedAtRef.current = sanitized.updatedAt;
        setPageLayoutPayload(sanitized);
        saveLocalPageLayoutPayload(sanitized);
        if (!builderHasUnsavedRef.current) {
          setBuilderDraftSections(sanitized.sections);
        }
      })
      .catch(() => {});

    const pageSectionsQuery = query(
      collection(db, 'pageBuilderSections'),
      where('isPublic', '==', true),
      limit(60)
    );
    const unsubPageSections = onSnapshot(
      pageSectionsQuery,
      (snapshot) => {
        if (snapshot.empty) return;
        const cloudSections: PageSectionConfig[] = [];
        let latestMs = 0;
        snapshot.forEach((docSnap) => {
          const raw = docSnap.data() as Record<string, unknown>;
          const ts =
            raw?.updatedAt &&
            typeof (raw.updatedAt as { toMillis?: () => number }).toMillis ===
              'function'
              ? (raw.updatedAt as { toMillis: () => number }).toMillis()
              : typeof raw?.updatedAt === 'number'
                ? (raw.updatedAt as number)
                : 0;
          if (ts > latestMs) latestMs = ts;
          cloudSections.push({
            ...(raw as unknown as PageSectionConfig),
            updatedAt: ts || Date.now(),
          });
        });
        const resolved = resolvePageSections(cloudSections);
        if (latestMs > 0 && latestMs < pageLayoutUpdatedAtRef.current) return;
        const effectiveTs = latestMs || Date.now();
        pageLayoutUpdatedAtRef.current = effectiveTs;
        const nextPayload: PageLayoutPayload = {
          sections: resolved,
          updatedAt: effectiveTs,
        };
        setPageLayoutPayload(nextPayload);
        saveLocalPageLayoutPayload(nextPayload);
        if (!builderHasUnsavedRef.current) {
          setBuilderDraftSections(resolved);
        }
      },
      (err) => {
        console.warn('Page builder sections listener warning:', err);
      }
    );

    // Load Section 2 sales letter document from server API and Firestore
    fetch('/api/section2-sales-letter')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || !data.saved || !data.document) return;
        const { sanitized } = validateSection2SalesLetterDocument(data.document);
        if (sanitized.updatedAt < section2UpdatedAtRef.current) return;
        section2UpdatedAtRef.current = sanitized.updatedAt;
        setSection2SalesLetterDoc(sanitized);
        saveLocalSection2SalesLetter(sanitized);
      })
      .catch(() => {});

    const section2Query = query(
      collection(db, 'salesLetterDocuments'),
      where('docId', '==', SECTION2_SALES_LETTER_DOC_ID),
      where('isPublic', '==', true),
      limit(1)
    );
    const unsubSection2 = onSnapshot(
      section2Query,
      (snapshot) => {
        if (snapshot.empty) return;
        const snap = snapshot.docs[0];
        const raw = snap.data() as Record<string, unknown>;
        const ts =
          raw?.updatedAt &&
          typeof (raw.updatedAt as { toMillis?: () => number }).toMillis ===
            'function'
            ? (raw.updatedAt as { toMillis: () => number }).toMillis()
            : typeof raw?.updatedAt === 'number'
              ? (raw.updatedAt as number)
              : Date.now();
        if (ts < section2UpdatedAtRef.current) return;
        const { sanitized } = validateSection2SalesLetterDocument({
          ...raw,
          updatedAt: ts,
        });
        section2UpdatedAtRef.current = sanitized.updatedAt;
        setSection2SalesLetterDoc(sanitized);
        saveLocalSection2SalesLetter(sanitized);
      },
      (err) => {
        console.warn('Section 2 sales letter listener warning:', err);
      }
    );

    return () => {
      unsubNotifications();
      unsubLandingCopy();
      unsubPageSections();
      unsubSection2();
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

  // =========================================================================
  // DRAG-AND-DROP PAGE BUILDER HANDLERS
  // =========================================================================
  const applyMediaPatchToBuilderBlock = (
    target: PageBlockMediaTarget,
    mediaPatch: Partial<PageBlockMediaSlot>,
    blockPatch?: { aspectRatio?: 'auto' | '16:9' | '4:3' | '1:1' | '9:16' }
  ) => {
    setBuilderDraftSections((prev) =>
      prev.map((sec) => {
        if (sec.sectionId !== target.sectionId) return sec;
        return {
          ...sec,
          updatedAt: Date.now(),
          blocks: sec.blocks.map((blk) => {
            if (blk.id !== target.blockId) return blk;
            const prevSlot =
              target.side === 'left'
                ? blk.leftMedia
                : target.side === 'right'
                ? blk.rightMedia
                : blk.media;
            const mergedSlot: PageBlockMediaSlot = {
              ...(prevSlot || createEmptyMediaSlot()),
              ...mediaPatch,
            };
            const aspectUpdate = blockPatch?.aspectRatio
              ? target.side === 'single'
                ? { aspectRatio: blockPatch.aspectRatio }
                : (target.side === 'left' || target.side === 'right') &&
                    blockPatch.aspectRatio !== 'auto'
                  ? { pairedAspectRatio: blockPatch.aspectRatio }
                  : {}
              : {};
            if (target.side === 'left') {
              return { ...blk, ...aspectUpdate, leftMedia: mergedSlot };
            }
            if (target.side === 'right') {
              return { ...blk, ...aspectUpdate, rightMedia: mergedSlot };
            }
            return { ...blk, ...aspectUpdate, media: mergedSlot };
          }),
        };
      })
    );
    setBuilderHasUnsaved(true);
  };

  const handleUploadFileForPageBuilder = async (
    file: File,
    onProgress: (percent: number) => void
  ): Promise<{ ok: boolean; asset?: MediaAssetRecord; error?: string }> => {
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
        onProgress,
      });

      onProgress(95);
      const safeSecureUrl = sanitizeHttpsUrl(cloudinaryResponse.secure_url);
      if (!safeSecureUrl) {
        return {
          ok: false,
          error: 'Upload succeeded but returned an invalid HTTPS URL.',
        };
      }

      const nowMs = Date.now();
      const newId = `asset_${nowMs}_${Math.random().toString(36).slice(2, 8)}`;
      const derivedTitle = (
        file.name.replace(/\.[^/.]+$/, '').trim() || 'Uploaded Visual'
      ).slice(0, 160);
      const newAsset: MediaAssetRecord = {
        id: newId,
        publicId: (cloudinaryResponse.public_id || newId).slice(0, 300),
        secureUrl: safeSecureUrl,
        resourceType:
          cloudinaryResponse.resource_type === 'video' ? 'video' : 'image',
        format:
          (cloudinaryResponse.format || 'file').trim().slice(0, 24) || 'file',
        category: 'General Website Media',
        title: derivedTitle,
        altText: derivedTitle,
        width: Number.isFinite(cloudinaryResponse.width)
          ? Math.min(20000, Math.max(0, Math.round(cloudinaryResponse.width || 0)))
          : 0,
        height: Number.isFinite(cloudinaryResponse.height)
          ? Math.min(
              20000,
              Math.max(0, Math.round(cloudinaryResponse.height || 0))
            )
          : 0,
        bytes: Number.isFinite(cloudinaryResponse.bytes)
          ? Math.min(
              500000000,
              Math.max(0, Math.round(cloudinaryResponse.bytes || 0))
            )
          : 0,
        uploadedByUid: user?.uid || 'local_admin',
        isPublic: true,
        createdAt: nowMs,
        updatedAt: nowMs,
      };

      updateLocalAssets((prev) => [newAsset, ...prev]);

      if (user && isAuthorizedCloudAdmin) {
        try {
          await setDoc(doc(db, 'mediaAssets', newId), {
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
        } catch (err) {
          console.warn('Could not sync new block asset to Firestore:', err);
        }
      }

      return { ok: true, asset: newAsset };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Upload failed.',
      };
    }
  };

  const handleSavePageLayout = async (): Promise<{
    ok: boolean;
    message: string;
  }> => {
    const validation = validatePageLayoutPayload({
      sections: builderDraftSections,
      updatedAt: Date.now(),
    });
    if (!validation.valid) {
      return { ok: false, message: validation.errors.join(' ') };
    }

    const sanitizedPayload = validation.sanitized;
    setSavingPageLayout(true);

    try {
      let syncedCloud = false;

      if (user && isAuthorizedCloudAdmin) {
        const existingSnap = await getDocs(
          query(collection(db, 'pageBuilderSections'), limit(60))
        );
        const existingMap = new Map<
          string,
          { exists: boolean; hasTimestampCreatedAt: boolean; kind: string }
        >();
        existingSnap.forEach((docSnap) => {
          const d = docSnap.data() as Record<string, unknown>;
          const hasTs = Boolean(
            d?.createdAt &&
              typeof (d.createdAt as { toMillis?: unknown }).toMillis ===
                'function'
          );
          existingMap.set(docSnap.id, {
            exists: true,
            hasTimestampCreatedAt: hasTs,
            kind: typeof d?.kind === 'string' ? d.kind : '',
          });
        });

        const batch = writeBatch(db);
        const activeIds = new Set(
          sanitizedPayload.sections.map((s) => s.sectionId)
        );

        // Delete removed custom section docs
        const idsToDelete = new Set(builderDeletedCustomIds);
        existingMap.forEach((info, id) => {
          if (info.kind === 'custom' && !activeIds.has(id)) {
            idsToDelete.add(id);
          }
        });
        idsToDelete.forEach((id) => {
          if (existingMap.has(id)) {
            batch.delete(doc(db, 'pageBuilderSections', id));
          }
        });

        sanitizedPayload.sections.forEach((sec) => {
          const docRef = doc(db, 'pageBuilderSections', sec.sectionId);
          const cleanBlocks = JSON.parse(JSON.stringify(sec.blocks));
          const cleanPalette = JSON.parse(JSON.stringify(sec.palette));
          const existingInfo = existingMap.get(sec.sectionId);

          if (
            existingInfo &&
            existingInfo.hasTimestampCreatedAt &&
            existingInfo.kind === sec.kind
          ) {
            batch.update(docRef, {
              title: sec.title,
              anchorLabel: sec.anchorLabel || sec.title.slice(0, 48),
              order: sec.order,
              visible: sec.visible,
              padding: sec.padding,
              palette: cleanPalette,
              hiddenElements: sec.hiddenElements,
              blocks: cleanBlocks,
              updatedByUid: user.uid,
              updatedAt: serverTimestamp(),
            });
          } else {
            batch.set(docRef, {
              sectionId: sec.sectionId,
              kind: sec.kind,
              title: sec.title,
              anchorLabel: sec.anchorLabel || sec.title.slice(0, 48),
              order: sec.order,
              visible: sec.visible,
              isPublic: true,
              padding: sec.padding,
              palette: cleanPalette,
              hiddenElements: sec.hiddenElements,
              blocks: cleanBlocks,
              updatedByUid: user.uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        });

        await batch.commit();
        syncedCloud = true;
      }

      const headers = await getAdminAuthHeaders();
      const res = await fetch('/api/page-layout', {
        method: 'POST',
        headers: {
          ...headers,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(sanitizedPayload),
      });

      let savedFinal = sanitizedPayload;
      if (res.ok) {
        const serverPayload = (await res.json()) as PageLayoutPayload;
        savedFinal = validatePageLayoutPayload(serverPayload).sanitized;
      } else if (!syncedCloud) {
        const errPayload = await res.json().catch(() => ({}));
        throw new Error(
          errPayload.error ||
            `Could not save page layout (${res.status}).`
        );
      }

      setPageLayoutPayload(savedFinal);
      setBuilderDraftSections(savedFinal.sections);
      setBuilderDeletedCustomIds([]);
      setBuilderHasUnsaved(false);
      saveLocalPageLayoutPayload(savedFinal);

      const summary = `Published live layout (${savedFinal.sections.filter((s) => s.visible !== false).length}/${savedFinal.sections.length} visible sections).`;
      setUploadStatusMsg({ type: 'success', text: summary });
      return { ok: true, message: summary };
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to publish page layout.';
      setUploadStatusMsg({ type: 'error', text: msg });
      return { ok: false, message: msg };
    } finally {
      setSavingPageLayout(false);
    }
  };

  const handlePublishSection2SalesLetter = async (
    nextDoc: Section2SalesLetterDocument
  ): Promise<{
    ok: boolean;
    message: string;
    document?: Section2SalesLetterDocument;
  }> => {
    const validation = validateSection2SalesLetterDocument({
      ...nextDoc,
      docId: SECTION2_SALES_LETTER_DOC_ID,
      isPublic: true,
      updatedAt: Date.now(),
    });
    if (!validation.valid) {
      return { ok: false, message: validation.errors.join(' ') };
    }

    const sanitizedDoc = validation.sanitized;
    setSavingSection2(true);
    try {
      let syncedCloud = false;

      if (user && isAuthorizedCloudAdmin) {
        const docPath = `salesLetterDocuments/${SECTION2_SALES_LETTER_DOC_ID}`;
        const docRef = doc(
          db,
          'salesLetterDocuments',
          SECTION2_SALES_LETTER_DOC_ID
        );
        const cleanBlocks = JSON.parse(JSON.stringify(sanitizedDoc.blocks));
        try {
          const existingSnap = await getDoc(docRef);
          if (existingSnap.exists()) {
            await updateDoc(docRef, {
              kicker: sanitizedDoc.kicker,
              blocks: cleanBlocks,
              updatedByUid: user.uid,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(docRef, {
              docId: SECTION2_SALES_LETTER_DOC_ID,
              kicker: sanitizedDoc.kicker,
              blocks: cleanBlocks,
              isPublic: true,
              updatedByUid: user.uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          syncedCloud = true;
        } catch (fsErr) {
          handleFirestoreError(fsErr, OperationType.WRITE, docPath);
        }
      }

      const headers = await getAdminAuthHeaders();
      const res = await fetch('/api/section2-sales-letter', {
        method: 'POST',
        headers: {
          ...headers,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(sanitizedDoc),
      });

      let savedFinal = sanitizedDoc;
      if (res.ok) {
        const payload = (await res.json()) as {
          saved?: boolean;
          document?: Section2SalesLetterDocument;
        };
        if (payload?.document) {
          savedFinal = validateSection2SalesLetterDocument(
            payload.document
          ).sanitized;
        }
      } else if (!syncedCloud) {
        const errPayload = await res.json().catch(() => ({}));
        throw new Error(
          errPayload.error ||
            `Could not publish Section 2 sales letter (${res.status}).`
        );
      }

      section2UpdatedAtRef.current = savedFinal.updatedAt;
      setSection2SalesLetterDoc(savedFinal);
      saveLocalSection2SalesLetter(savedFinal);

      const stripCount = savedFinal.blocks.filter(
        (b) => b.type === 'video-strip'
      ).length;
      const summary = `Published Section 2 sales letter (${savedFinal.blocks.length} blocks · ${stripCount} animated video ${stripCount === 1 ? 'strip' : 'strips'}).`;
      setUploadStatusMsg({ type: 'success', text: summary });
      return { ok: true, message: summary, document: savedFinal };
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Failed to publish Section 2 sales letter.';
      setUploadStatusMsg({ type: 'error', text: msg });
      return { ok: false, message: msg };
    } finally {
      setSavingSection2(false);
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

  const syncAssignmentsToServer = async (params: {
    upserts?: Record<string, SectionAssignmentRecord>;
    deletes?: string[];
  }) => {
    const now = Date.now();
    const deleteIds = params.deletes || [];
    const upserts = params.upserts || {};

    try {
      const rawDeleted = window.localStorage.getItem(LOCAL_DELETED_SLOTS_KEY);
      const deletedMap: Record<string, number> = rawDeleted
        ? JSON.parse(rawDeleted)
        : {};
      deleteIds.forEach((id) => {
        deletedMap[id] = now;
      });
      Object.entries(upserts).forEach(([id, rec]) => {
        if (rec && rec.visible !== false && rec.secureUrl && rec.resourceType !== 'none') {
          delete deletedMap[id];
        } else {
          deletedMap[id] = now;
        }
      });
      window.localStorage.setItem(
        LOCAL_DELETED_SLOTS_KEY,
        JSON.stringify(deletedMap)
      );
    } catch {}

    try {
      const rawPublic = window.localStorage.getItem(PUBLIC_ASSIGNMENTS_CACHE_KEY);
      const publicMap: Record<string, SectionAssignmentRecord> = rawPublic
        ? JSON.parse(rawPublic)
        : {};
      deleteIds.forEach((id) => {
        delete publicMap[id];
      });
      Object.entries(upserts).forEach(([id, rec]) => {
        if (rec && rec.visible !== false && rec.secureUrl && rec.resourceType !== 'none') {
          publicMap[id] = rec;
        } else {
          delete publicMap[id];
        }
      });
      window.localStorage.setItem(
        PUBLIC_ASSIGNMENTS_CACHE_KEY,
        JSON.stringify(publicMap)
      );
    } catch {}

    try {
      window.dispatchEvent(
        new CustomEvent('weekly-ai-tools-assignments-updated', {
          detail: { deletedSlotIds: deleteIds },
        })
      );
    } catch {}

    try {
      const headers = await getAdminAuthHeaders();
      await fetch('/api/section-assignments/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...headers,
        },
        body: JSON.stringify({
          upserts,
          deletes: deleteIds,
        }),
      });
    } catch {
      // ignore offline sync warning; localStorage + Firestore handle fallback
    }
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

    updateLocalAssignments((prev) => ({
      ...prev,
      [slotDef.slotId]: localRecord,
    }));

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

    await syncAssignmentsToServer(
      asset
        ? { upserts: { [slotDef.slotId]: localRecord } }
        : { deletes: [slotDef.slotId] }
    );

    setAssignModalSlot(null);
    setAssigningFromAsset(null);
    setUploadStatusMsg({
      type: 'success',
      text: asset
        ? `Assigned "${asset.title}" to ${slotDef.sectionName} (${slotDef.slotLabel}).`
        : `Removed media assignment from ${slotDef.slotLabel} (reverted to Phase 1 placeholder).`,
    });
  };

  // Add an extra dynamic slot inline inside a section editor
  const handleAddDynamicSlot = (
    group:
      | 'owner-highlight'
      | 'introducing-comparison'
      | 'mockup-carousel'
      | 'inside-gallery'
      | 'student-creation'
      | 'proof-feedback'
      | 'proof-creation'
      | 'proof-screenshot'
      | 'solution-extra'
      | 'hero-swipe'
  ): SectionSlotDefinition => {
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
      focalPosition: 'center',
      objectFit: 'cover',
      altText: newSlot.slotLabel,
      updatedByUid: user?.uid || 'local_admin',
      createdAt: nowMs,
      updatedAt: nowMs,
    };

    updateLocalAssignments((prev) => ({
      ...prev,
      [newSlot.slotId]: initialAssignment,
    }));

    setUploadStatusMsg({
      type: 'success',
      text: `Added "${newSlot.slotLabel}". Upload or choose media directly on the new card below.`,
    });

    return newSlot;
  };

  const handleAddBeforeAfterCard = (): SectionSlotDefinition => {
    const newSlot = buildBeforeAfterSingleSlotDefinition(allSlots);
    const nowMs = Date.now();

    const initialRecord: SectionAssignmentRecord = {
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
      focalPosition: 'center',
      objectFit: 'cover',
      altText: newSlot.slotLabel,
      updatedByUid: user?.uid || 'local_admin',
      createdAt: nowMs,
      updatedAt: nowMs,
    };

    updateLocalAssignments((prev) => ({
      ...prev,
      [newSlot.slotId]: initialRecord,
    }));

    setUploadStatusMsg({
      type: 'success',
      text: `Added Comparison Visual ${String(newSlot.defaultOrder).padStart(
        2,
        '0'
      )}. Upload your single Before & After image and customize its optional caption below.`,
    });

    return newSlot;
  };

  const handleDeleteBeforeAfterCard = async (card: BeforeAfterSingleCard) => {
    if (!card.isDynamic) return;
    const slotIdsToRemove = Array.from(
      new Set(
        [card.slotId, card.fallbackSlotId, card.legacyAfterSlotId].filter(
          (id): id is string => Boolean(id)
        )
      )
    );
    if (slotIdsToRemove.length === 0) return;

    updateLocalAssignments((prev) => {
      const next = { ...prev };
      slotIdsToRemove.forEach((id) => {
        delete next[id];
      });
      return next;
    });

    if (user && isAuthorizedCloudAdmin) {
      for (const id of slotIdsToRemove) {
        try {
          await deleteDoc(doc(db, 'sectionAssignments', id));
        } catch (error) {
          handleFirestoreError(
            error,
            OperationType.DELETE,
            `sectionAssignments/${id}`
          );
        }
      }
    }

    await syncAssignmentsToServer({ deletes: slotIdsToRemove });

    setUploadStatusMsg({
      type: 'info',
      text: `Removed Before & After Card ${String(card.itemNumber).padStart(
        2,
        '0'
      )}.`,
    });
  };

  const handleAddProofCard = (phase: ProofPhase): SectionSlotDefinition => {
    const newSlot = buildProofCardSlotDefinition(phase, allSlots, assignments);
    const nowMs = Date.now();
    const labelPrefix = phase === 'before' ? 'Before Proof' : 'After Proof';

    const initialRecord: SectionAssignmentRecord = {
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
      focalPosition: 'center',
      objectFit: 'contain',
      altText: newSlot.slotLabel,
      updatedByUid: user?.uid || 'local_admin',
      createdAt: nowMs,
      updatedAt: nowMs,
    };

    updateLocalAssignments((prev) => ({
      ...prev,
      [newSlot.slotId]: initialRecord,
    }));

    setUploadStatusMsg({
      type: 'success',
      text: `Added ${labelPrefix} card. Upload an image — the card will automatically match its shape and size.`,
    });

    return newSlot;
  };

  const handleDeleteProofCard = async (card: ProofGalleryCard) => {
    if (!card.isDynamic) return;
    const slotId = card.slotId;
    if (!slotId) return;

    updateLocalAssignments((prev) => {
      const next = { ...prev };
      delete next[slotId];
      return next;
    });

    if (user && isAuthorizedCloudAdmin) {
      try {
        await deleteDoc(doc(db, 'sectionAssignments', slotId));
      } catch (error) {
        handleFirestoreError(
          error,
          OperationType.DELETE,
          `sectionAssignments/${slotId}`
        );
      }
    }

    await syncAssignmentsToServer({ deletes: [slotId] });

    const labelPrefix = card.phase === 'before' ? 'Before Proof' : 'After Proof';
    setUploadStatusMsg({
      type: 'info',
      text: `Removed ${labelPrefix} ${String(card.itemNumber).padStart(2, '0')}.`,
    });
  };

  const handleDeleteSolutionExtraSlot = async (slotId: string) => {
    if (!slotId || !slotId.startsWith('solution-extra-media-')) return;

    updateLocalAssignments((prev) => {
      const next = { ...prev };
      delete next[slotId];
      return next;
    });

    if (user && isAuthorizedCloudAdmin) {
      try {
        await deleteDoc(doc(db, 'sectionAssignments', slotId));
      } catch (error) {
        handleFirestoreError(
          error,
          OperationType.DELETE,
          `sectionAssignments/${slotId}`
        );
      }
    }

    await syncAssignmentsToServer({ deletes: [slotId] });

    setUploadStatusMsg({
      type: 'info',
      text: 'Removed extra showcase media card.',
    });
  };

  const handleDeleteHeroSwipeSlot = async (slotId: string) => {
    if (!slotId || !slotId.startsWith('hero-swipe-media-')) return;

    updateLocalAssignments((prev) => {
      const next = { ...prev };
      delete next[slotId];
      return next;
    });

    if (user && isAuthorizedCloudAdmin) {
      try {
        await deleteDoc(doc(db, 'sectionAssignments', slotId));
      } catch (error) {
        handleFirestoreError(
          error,
          OperationType.DELETE,
          `sectionAssignments/${slotId}`
        );
      }
    }

    await syncAssignmentsToServer({ deletes: [slotId] });

    setUploadStatusMsg({
      type: 'info',
      text: 'Removed hero swipe image.',
    });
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
      resolvedSlotDef?: SectionSlotDefinition;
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

    const nextId = `asset_${nowMs}_${Math.random().toString(36).slice(2, 8)}`;
    const newRecord: MediaAssetRecord = {
      id: nextId,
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

    updateLocalAssets((prev) => [newRecord, ...prev]);

    if (user && isAuthorizedCloudAdmin) {
      const assetRef = doc(db, 'mediaAssets', nextId);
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
          `mediaAssets/${nextId}`
        );
      }
    }

    const resolvedTarget =
      options.resolvedSlotDef ||
      (options.autoAssignSlotId
        ? options.autoAssignSlotId === '__NEW_OWNER_HIGHLIGHT__'
          ? buildDynamicSlotDefinition('owner-highlight', allSlots)
          : options.autoAssignSlotId === '__NEW_BEFORE_AFTER__'
          ? buildBeforeAfterSingleSlotDefinition(allSlots)
          : allSlots.find((s) => s.slotId === options.autoAssignSlotId)
        : undefined);

    if (resolvedTarget) {
      await assignAssetToSlot(resolvedTarget, newRecord);
    }

    setUploadTitle('');
    setUploadAltText('');
    setUploadStatusMsg({
      type: 'success',
      text: `Added "${cleanTitle}" (${options.category}) to the Media Library${
        resolvedTarget ? ` and assigned it to "${resolvedTarget.slotLabel}"` : ''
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

    const isDynamicTarget =
      targetSlotForUpload === '__NEW_OWNER_HIGHLIGHT__' ||
      targetSlotForUpload === '__NEW_BEFORE_AFTER__';
    let workingSlotsForBatch = [...allSlots];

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

        let resolvedSlotDef: SectionSlotDefinition | undefined;
        if (!replaceTarget && targetSlotForUpload === '__NEW_OWNER_HIGHLIGHT__') {
          resolvedSlotDef = buildDynamicSlotDefinition(
            'owner-highlight',
            workingSlotsForBatch
          );
          workingSlotsForBatch = [...workingSlotsForBatch, resolvedSlotDef];
        } else if (!replaceTarget && targetSlotForUpload === '__NEW_BEFORE_AFTER__') {
          resolvedSlotDef = buildBeforeAfterSingleSlotDefinition(
            workingSlotsForBatch
          );
          workingSlotsForBatch = [...workingSlotsForBatch, resolvedSlotDef];
        }

        await saveUploadedAssetRecord(cloudinaryResponse, {
          title:
            files.length === 1 && uploadTitle
              ? uploadTitle
              : replaceTarget?.title || file.name.replace(/\.[^/.]+$/, ''),
          altText: uploadAltText || replaceTarget?.altText || '',
          category: replaceTarget ? replaceTarget.category : uploadCategory,
          replaceExistingAsset: replaceTarget || null,
          autoAssignSlotId:
            replaceTarget || (!isDynamicTarget && files.length > 1)
              ? undefined
              : targetSlotForUpload,
          resolvedSlotDef,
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
    const syncUpserts: Record<string, SectionAssignmentRecord> = {};
    const syncDeletes: string[] = [];

    slotsToResolve.forEach((slot) => {
      const isCanonical = LANDING_PAGE_MEDIA_SLOTS.some(
        (s) => s.slotId === slot.slotId
      );
      if (replacementAsset) {
        const nextRec: SectionAssignmentRecord = {
          ...slot,
          assignedAssetId: replacementAsset.id,
          publicId: replacementAsset.publicId,
          secureUrl: replacementAsset.secureUrl,
          resourceType: replacementAsset.resourceType,
          assetTitle: replacementAsset.title,
          updatedAt: nowMs,
        };
        updatedAssignments[slot.slotId] = nextRec;
        syncUpserts[slot.slotId] = nextRec;
      } else if (!isCanonical) {
        delete updatedAssignments[slot.slotId];
        syncDeletes.push(slot.slotId);
      } else {
        const clearedRec: SectionAssignmentRecord = {
          ...slot,
          assignedAssetId: '',
          publicId: '',
          secureUrl: '',
          posterUrl: '',
          resourceType: 'none',
          assetTitle: '',
          updatedAt: nowMs,
        };
        updatedAssignments[slot.slotId] = clearedRec;
        syncDeletes.push(slot.slotId);
      }
    });

    try {
      const rawDel = window.localStorage.getItem(LOCAL_DELETED_ASSETS_KEY);
      const delMap: Record<string, number> = rawDel ? JSON.parse(rawDel) : {};
      delMap[asset.id] = nowMs;
      window.localStorage.setItem(LOCAL_DELETED_ASSETS_KEY, JSON.stringify(delMap));
    } catch {}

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
      for (const slot of slotsToResolve) {
        try {
          const isCanonical = LANDING_PAGE_MEDIA_SLOTS.some(
            (s) => s.slotId === slot.slotId
          );
          if (!replacementAsset && !isCanonical) {
            await deleteDoc(doc(db, 'sectionAssignments', slot.slotId)).catch(
              () => {}
            );
          } else {
            await upsertSectionAssignmentInFirestore(
              updatedAssignments[slot.slotId],
              user.uid,
              'full'
            );
          }
        } catch (slotErr) {
          console.warn(
            `Slot cleanup warning during asset delete (${slot.slotId}):`,
            slotErr
          );
        }
      }

      try {
        await deleteDoc(doc(db, 'mediaAssets', asset.id));
      } catch (error) {
        handleFirestoreError(
          error,
          OperationType.DELETE,
          `mediaAssets/${asset.id}`
        );
      }
    }

    await syncAssignmentsToServer({
      upserts: syncUpserts,
      deletes: syncDeletes,
    });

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
    raw === 'cover' ? 'cover' : 'contain';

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
      const hasValidTimestampCreatedAt = Boolean(
        existingData.createdAt &&
          typeof (existingData.createdAt as { toMillis?: unknown }).toMillis ===
            'function'
      );
      const sectionMatches = existingData.sectionId === record.sectionId;

      if (!hasValidTimestampCreatedAt || !sectionMatches) {
        await deleteDoc(docRef);
      } else if (mode === 'presentation') {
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
        return;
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
        return;
      }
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
  // UNIFIED SECTION EDITOR HANDLERS (Media + Captions + Crop + Ordering)
  // =========================================================================
  const handleUnifiedUploadFileToSlot = async (
    slotDef: SectionSlotDefinition,
    file: File,
    onProgress: (percent: number) => void
  ): Promise<{ ok: boolean; error?: string }> => {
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
        onProgress,
      });

      onProgress(95);

      const nowMs = Date.now();
      const existing = assignments[slotDef.slotId];
      const derivedFileTitle = (
        file.name.replace(/\.[^/.]+$/, '').trim() || slotDef.slotLabel
      ).slice(0, 160);
      const preservedDynamicTitle =
        slotDef.isDynamic && existing?.assetTitle?.trim()
          ? existing.assetTitle.trim().slice(0, 160)
          : derivedFileTitle;
      const cleanAlt = (existing?.altText?.trim() || slotDef.slotLabel).slice(
        0,
        300
      );

      const newId = `asset_${nowMs}_${Math.random().toString(36).slice(2, 8)}`;
      const safeSecureUrl = sanitizeHttpsUrl(cloudinaryResponse.secure_url);
      if (!safeSecureUrl) {
        return {
          ok: false,
          error:
            'Upload completed but returned an invalid media URL. Existing visual was preserved.',
        };
      }
      const safeResourceType: 'image' | 'video' =
        cloudinaryResponse.resource_type === 'video' ? 'video' : 'image';
      const safeCategory = sanitizeMediaCategory(slotDef.recommendedCategory);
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
        format:
          (cloudinaryResponse.format || 'file').trim().slice(0, 24) || 'file',
        category: safeCategory,
        title: derivedFileTitle,
        altText: cleanAlt,
        width: safeWidth,
        height: safeHeight,
        bytes: safeBytes,
        uploadedByUid: user?.uid || 'local_admin',
        isPublic: true,
        createdAt: nowMs,
        updatedAt: nowMs,
      };

      const slotRecord: SectionAssignmentRecord = {
        slotId: slotDef.slotId,
        sectionId: slotDef.sectionId,
        sectionName: slotDef.sectionName.slice(0, 120),
        slotLabel: slotDef.slotLabel.slice(0, 160),
        expectedType: slotDef.expectedType,
        recommendedCategory: safeCategory,
        assignedAssetId: newAsset.id.slice(0, 128),
        publicId: newAsset.publicId.slice(0, 300),
        secureUrl: safeSecureUrl,
        posterUrl: sanitizeHttpsUrl(existing?.posterUrl),
        resourceType: safeResourceType,
        assetTitle: preservedDynamicTitle,
        visible: existing ? existing.visible : true,
        displayOrder: sanitizeDisplayOrder(
          existing ? existing.displayOrder : slotDef.defaultOrder,
          slotDef.defaultOrder
        ),
        focalPosition: sanitizeFocalPosition(existing?.focalPosition),
        objectFit: sanitizeObjectFit(existing?.objectFit),
        altText: cleanAlt,
        updatedByUid: user?.uid || 'local_admin',
        createdAt: existing?.createdAt || nowMs,
        updatedAt: nowMs,
      };

      updateLocalAssets((prev) => [newAsset, ...prev]);
      updateLocalAssignments((prev) => ({
        ...prev,
        [slotDef.slotId]: slotRecord,
      }));

      let cloudWarning: string | null = null;
      if (user && isAuthorizedCloudAdmin) {
        try {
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

          await upsertSectionAssignmentInFirestore(slotRecord, user.uid, 'full');
        } catch (firestoreErr) {
          cloudWarning =
            firestoreErr instanceof Error
              ? firestoreErr.message
              : 'Saved to this browser, though cloud sync could not complete.';
          console.error(
            'Firestore cloud sync warning after Cloudinary upload:',
            firestoreErr
          );
        }
      }

      await syncAssignmentsToServer({
        upserts: { [slotDef.slotId]: slotRecord },
      });

      onProgress(100);
      setUploadStatusMsg({
        type: cloudWarning ? 'info' : 'success',
        text: cloudWarning
          ? `Uploaded "${derivedFileTitle}" to "${slotDef.slotLabel}". Local preview updated; cloud sync note: ${cloudWarning}`
          : `Updated "${slotDef.slotLabel}" with "${derivedFileTitle}".`,
      });
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'Upload failed. Existing visual was preserved.',
      };
    }
  };

  const handleUnifiedBatchUploadToGroup = async (
    group:
      | 'owner-highlight'
      | 'introducing-comparison'
      | 'student-creation'
      | 'proof-feedback'
      | 'proof-creation'
      | 'proof-screenshot',
    files: File[],
    onProgress: (info: { current: number; total: number; percent: number }) => void
  ): Promise<{
    ok: boolean;
    uploadedCount: number;
    error?: string;
    createdSlotIds: string[];
  }> => {
    let workingSlots = [...allSlots];
    const createdSlotIds: string[] = [];
    let uploadedCount = 0;

    for (let i = 0; i < files.length; i += 1) {
      const file = files[i];
      const nextSlot = buildDynamicSlotDefinition(group, workingSlots);
      workingSlots = [...workingSlots, nextSlot];

      onProgress({
        current: i + 1,
        total: files.length,
        percent: 5,
      });

      const res = await handleUnifiedUploadFileToSlot(
        nextSlot,
        file,
        (pct) => {
          onProgress({
            current: i + 1,
            total: files.length,
            percent: pct,
          });
        }
      );

      if (!res.ok) {
        return {
          ok: false,
          uploadedCount,
          error: res.error || `Failed uploading "${file.name}".`,
          createdSlotIds,
        };
      }

      createdSlotIds.push(nextSlot.slotId);
      uploadedCount += 1;
    }

    return {
      ok: true,
      uploadedCount,
      createdSlotIds,
    };
  };

  const handleUnifiedUpdateSlotPresentation = async (
    slotDef: SectionSlotDefinition,
    updates: {
      focalPosition?: MediaFocalPosition;
      objectFit?: MediaObjectFit;
      assetTitle?: string;
      altText?: string;
      slotLabel?: string;
      recommendedCategory?: MediaCategory;
    }
  ): Promise<{ ok: boolean; error?: string }> => {
    const existing = assignments[slotDef.slotId];
    const nowMs = Date.now();
    const safeNextSlotLabel =
      updates.slotLabel !== undefined && updates.slotLabel.trim().length > 0
        ? updates.slotLabel.trim().slice(0, 160)
        : undefined;
    const safeNextCategory =
      updates.recommendedCategory !== undefined
        ? sanitizeMediaCategory(updates.recommendedCategory)
        : undefined;

    const updatedRecord: SectionAssignmentRecord = existing
      ? {
          ...existing,
          slotLabel: safeNextSlotLabel ?? existing.slotLabel,
          recommendedCategory: safeNextCategory ?? existing.recommendedCategory,
          focalPosition:
            updates.focalPosition !== undefined
              ? sanitizeFocalPosition(updates.focalPosition)
              : existing.focalPosition,
          objectFit:
            updates.objectFit !== undefined
              ? sanitizeObjectFit(updates.objectFit)
              : existing.objectFit,
          assetTitle:
            updates.assetTitle !== undefined
              ? updates.assetTitle.trim().slice(0, 160)
              : existing.assetTitle,
          altText:
            updates.altText !== undefined
              ? updates.altText.trim().slice(0, 300)
              : existing.altText,
          updatedAt: nowMs,
        }
      : {
          slotId: slotDef.slotId,
          sectionId: slotDef.sectionId,
          sectionName: slotDef.sectionName.slice(0, 120),
          slotLabel: safeNextSlotLabel ?? slotDef.slotLabel.slice(0, 160),
          expectedType: slotDef.expectedType,
          recommendedCategory: safeNextCategory ?? slotDef.recommendedCategory,
          assignedAssetId: '',
          publicId: '',
          secureUrl: '',
          posterUrl: '',
          resourceType: 'none',
          assetTitle:
            updates.assetTitle !== undefined
              ? updates.assetTitle.trim().slice(0, 160)
              : '',
          visible: true,
          displayOrder: slotDef.defaultOrder,
          focalPosition: sanitizeFocalPosition(updates.focalPosition),
          objectFit: sanitizeObjectFit(updates.objectFit),
          altText:
            updates.altText !== undefined
              ? updates.altText.trim().slice(0, 300)
              : '',
          updatedByUid: user?.uid || 'local_admin',
          createdAt: nowMs,
          updatedAt: nowMs,
        };

    updateLocalAssignments((prev) => ({
      ...prev,
      [slotDef.slotId]: updatedRecord,
    }));

    if (user && isAuthorizedCloudAdmin) {
      try {
        await upsertSectionAssignmentInFirestore(
          updatedRecord,
          user.uid,
          updates.assetTitle !== undefined ||
            updates.altText !== undefined ||
            safeNextSlotLabel !== undefined ||
            safeNextCategory !== undefined
            ? 'full'
            : 'presentation'
        );
      } catch (error) {
        return {
          ok: false,
          error:
            error instanceof Error
              ? error.message
              : 'Could not save card presentation settings.',
        };
      }
    }

    return { ok: true };
  };

  const handleMoveSlotOrder = async (
    slotDef: SectionSlotDefinition,
    orderedSlots: SectionSlotDefinition[],
    direction: 'up' | 'down'
  ) => {
    const currentIdx = orderedSlots.findIndex((s) => s.slotId === slotDef.slotId);
    if (currentIdx === -1) return;
    const swapIdx = direction === 'up' ? currentIdx - 1 : currentIdx + 1;
    if (swapIdx < 0 || swapIdx >= orderedSlots.length) return;

    const reordered = [...orderedSlots];
    const [moved] = reordered.splice(currentIdx, 1);
    reordered.splice(swapIdx, 0, moved);

    const nowMs = Date.now();
    const nextMap: Record<string, SectionAssignmentRecord> = { ...assignments };
    const touchedRecords: SectionAssignmentRecord[] = [];

    reordered.forEach((slot, idx) => {
      const newOrder = idx + 1;
      const existing = nextMap[slot.slotId];
      if (existing) {
        if (existing.displayOrder !== newOrder) {
          const updated: SectionAssignmentRecord = {
            ...existing,
            displayOrder: newOrder,
            updatedAt: nowMs,
          };
          nextMap[slot.slotId] = updated;
          touchedRecords.push(updated);
        }
      } else if (newOrder !== slot.defaultOrder) {
        const created: SectionAssignmentRecord = {
          slotId: slot.slotId,
          sectionId: slot.sectionId,
          sectionName: slot.sectionName.slice(0, 120),
          slotLabel: slot.slotLabel.slice(0, 160),
          expectedType: slot.expectedType,
          recommendedCategory: slot.recommendedCategory,
          assignedAssetId: '',
          publicId: '',
          secureUrl: '',
          posterUrl: '',
          resourceType: 'none',
          assetTitle: '',
          visible: true,
          displayOrder: newOrder,
          updatedByUid: user?.uid || 'local_admin',
          createdAt: nowMs,
          updatedAt: nowMs,
        };
        nextMap[slot.slotId] = created;
        touchedRecords.push(created);
      }
    });

    persistLocalAssignments(nextMap);

    if (user && isAuthorizedCloudAdmin) {
      for (const rec of touchedRecords) {
        try {
          await upsertSectionAssignmentInFirestore(
            rec,
            user.uid,
            'presentation'
          );
        } catch (error) {
          handleFirestoreError(
            error,
            OperationType.UPDATE,
            `sectionAssignments/${rec.slotId}`
          );
        }
      }
    }
  };

  const handleUnifiedClearSlot = async (slotDef: SectionSlotDefinition) => {
    if (slotDef.isDynamic) {
      const nextAssignments = { ...assignments };
      delete nextAssignments[slotDef.slotId];
      persistLocalAssignments(nextAssignments);

      if (user && isAuthorizedCloudAdmin) {
        try {
          await deleteDoc(doc(db, 'sectionAssignments', slotDef.slotId));
        } catch (error) {
          handleFirestoreError(
            error,
            OperationType.DELETE,
            `sectionAssignments/${slotDef.slotId}`
          );
        }
      }

      await syncAssignmentsToServer({ deletes: [slotDef.slotId] });

      setUploadStatusMsg({
        type: 'info',
        text: `Removed extra slot "${slotDef.slotLabel}".`,
      });
      return;
    }

    await assignAssetToSlot(slotDef, null);
  };

  const handleApplyCloudinaryCropForTarget = async (
    nextCroppedUrl: string,
    cropMeta?: CropApplyResult
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!cropTarget) return { ok: false, error: 'No crop target selected.' };
    const safeUrl = sanitizeHttpsUrl(nextCroppedUrl);
    if (!safeUrl) {
      return {
        ok: false,
        error: 'Cropped URL must be a valid HTTPS Cloudinary link.',
      };
    }

    const nowMs = Date.now();
    const resolvedFit: MediaObjectFit = cropMeta?.isReset ? 'contain' : 'cover';

    if (cropTarget.kind === 'slot') {
      const slotDef = cropTarget.slotDef;
      const existing = assignments[slotDef.slotId];
      const updatedRecord: SectionAssignmentRecord = {
        slotId: slotDef.slotId,
        sectionId: slotDef.sectionId,
        sectionName: slotDef.sectionName.slice(0, 120),
        slotLabel: slotDef.slotLabel.slice(0, 160),
        expectedType: slotDef.expectedType,
        recommendedCategory: slotDef.recommendedCategory,
        assignedAssetId:
          existing?.assignedAssetId ||
          `crop_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
        publicId: existing?.publicId || slotDef.slotId,
        secureUrl: safeUrl,
        posterUrl: sanitizeHttpsUrl(existing?.posterUrl),
        resourceType: 'image',
        assetTitle: existing?.assetTitle || cropTarget.title.slice(0, 160),
        visible: existing ? existing.visible : true,
        displayOrder: sanitizeDisplayOrder(
          existing ? existing.displayOrder : slotDef.defaultOrder,
          slotDef.defaultOrder
        ),
        focalPosition: sanitizeFocalPosition(existing?.focalPosition),
        objectFit: cropMeta?.isReset
          ? sanitizeObjectFit(existing?.objectFit)
          : 'cover',
        altText: (existing?.altText || '').slice(0, 300),
        updatedByUid: user?.uid || 'local_admin',
        createdAt: existing?.createdAt || nowMs,
        updatedAt: nowMs,
      };

      if (user && isAuthorizedCloudAdmin) {
        try {
          await upsertSectionAssignmentInFirestore(
            updatedRecord,
            user.uid,
            'full'
          );
        } catch (error) {
          return {
            ok: false,
            error:
              error instanceof Error
                ? error.message
                : 'Failed to save cropped image to Firestore.',
          };
        }
      }

      persistLocalAssignments({
        ...assignments,
        [slotDef.slotId]: updatedRecord,
      });
      await syncAssignmentsToServer({
        upserts: { [slotDef.slotId]: updatedRecord },
      });
      setCropTarget(null);
      setUploadStatusMsg({
        type: 'success',
        text: `Saved cropped image for "${slotDef.slotLabel}".`,
      });
      return { ok: true };
    }

    if (cropTarget.kind === 'page-block') {
      applyMediaPatchToBuilderBlock(
        {
          sectionId: cropTarget.sectionId,
          blockId: cropTarget.blockId,
          side: cropTarget.side,
        },
        {
          secureUrl: safeUrl,
          resourceType: 'image',
          objectFit: cropMeta?.isReset ? undefined : 'cover',
        },
        cropMeta && !cropMeta.isReset
          ? { aspectRatio: cropMeta.matchedAspectRatio }
          : undefined
      );
      setCropTarget(null);
      setUploadStatusMsg({
        type: 'success',
        text: `Applied crop to "${cropTarget.title}". Click Save & Publish Layout to make it live.`,
      });
      return { ok: true };
    }

    // Crop target is a Media Library asset
    const targetAsset = cropTarget.asset;
    const updatedAssets = assets.map((item) =>
      item.id === targetAsset.id
        ? { ...item, secureUrl: safeUrl, updatedAt: nowMs }
        : item
    );
    const updatedAssignments = { ...assignments };
    Object.values(updatedAssignments).forEach((rec) => {
      if (rec.assignedAssetId === targetAsset.id) {
        updatedAssignments[rec.slotId] = {
          ...rec,
          secureUrl: safeUrl,
          objectFit: cropMeta?.isReset ? rec.objectFit : resolvedFit,
          updatedAt: nowMs,
        };
      }
    });

    if (user && isAuthorizedCloudAdmin) {
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'mediaAssets', targetAsset.id), {
          publicId: targetAsset.publicId,
          secureUrl: safeUrl,
          resourceType: targetAsset.resourceType,
          format: targetAsset.format,
          width: targetAsset.width,
          height: targetAsset.height,
          bytes: targetAsset.bytes,
          title: targetAsset.title,
          altText: targetAsset.altText,
          category: targetAsset.category,
          updatedAt: serverTimestamp(),
        });

        Object.values(updatedAssignments).forEach((rec) => {
          if (rec.assignedAssetId === targetAsset.id) {
            batch.update(doc(db, 'sectionAssignments', rec.slotId), {
              assignedAssetId: targetAsset.id,
              publicId: targetAsset.publicId,
              secureUrl: safeUrl,
              posterUrl: rec.posterUrl || '',
              resourceType: 'image',
              assetTitle: rec.assetTitle || targetAsset.title,
              visible: rec.visible,
              displayOrder: rec.displayOrder,
              objectFit: cropMeta?.isReset ? sanitizeObjectFit(rec.objectFit) : 'cover',
              updatedByUid: user.uid,
              updatedAt: serverTimestamp(),
            });
          }
        });
        await batch.commit();
      } catch (error) {
        return {
          ok: false,
          error:
            error instanceof Error
              ? error.message
              : 'Failed to save cropped asset to Firestore.',
        };
      }
    }

    persistLocalAssets(updatedAssets);
    persistLocalAssignments(updatedAssignments);
    setCropTarget(null);
    setUploadStatusMsg({
      type: 'success',
      text: `Saved cropped image for "${targetAsset.title}".`,
    });
    return { ok: true };
  };

  const handleUploadCroppedFileForTarget = async (
    croppedFile: File,
    cropMeta?: CropApplyResult
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!cropTarget) return { ok: false, error: 'No crop target selected.' };

    if (cropTarget.kind === 'slot') {
      const res = await handleUnifiedUploadFileToSlot(
        cropTarget.slotDef,
        croppedFile,
        () => {}
      );
      if (res.ok) {
        if (!cropMeta?.isReset) {
          await handleUnifiedUpdateSlotPresentation(cropTarget.slotDef, {
            objectFit: 'cover',
          });
        }
        setCropTarget(null);
      }
      return res;
    }

    if (cropTarget.kind === 'page-block') {
      const res = await handleUploadFileForPageBuilder(croppedFile, () => {});
      if (res.ok && res.asset) {
        applyMediaPatchToBuilderBlock(
          {
            sectionId: cropTarget.sectionId,
            blockId: cropTarget.blockId,
            side: cropTarget.side,
          },
          {
            assetId: res.asset.id,
            publicId: res.asset.publicId,
            secureUrl: res.asset.secureUrl,
            posterUrl: '',
            resourceType: res.asset.resourceType,
            objectFit: cropMeta?.isReset ? undefined : 'cover',
          },
          cropMeta && !cropMeta.isReset
            ? { aspectRatio: cropMeta.matchedAspectRatio }
            : undefined
        );
        setCropTarget(null);
        return { ok: true };
      }
      return { ok: false, error: res.error || 'Cropped upload failed.' };
    }

    try {
      const idToken = user ? await user.getIdToken().catch(() => '') : '';
      const cloudinaryResponse = await uploadMediaToCloudinary({
        file: croppedFile,
        resourceType: 'image',
        folder: 'weekly_ai_tools',
        idToken,
        cloudinaryStatus,
        publicCloudNameOverride,
        unsignedPresetOverride,
        onProgress: () => {},
      });

      await saveUploadedAssetRecord(cloudinaryResponse, {
        title: cropTarget.asset.title,
        altText: cropTarget.asset.altText,
        category: cropTarget.asset.category,
        replaceExistingAsset: cropTarget.asset,
      });

      setCropTarget(null);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error ? err.message : 'Cropped upload failed.',
      };
    }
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

  const jumpToOwnerHighlights = () => {
    setActiveNav('problem-section');
    window.setTimeout(() => {
      document
        .getElementById('admin-owner-highlight-gallery')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
  };

  const belowFaqSwipeSlotsCount = allSlots.filter((s) =>
    s.slotId.startsWith('hero-swipe-media-')
  ).length;

  const jumpToBelowFaqSwipeImages = () => {
    setActiveNav('pricing-faq-footer');
    setFocusBelowFaqToken((n) => n + 1);
  };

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
    .filter(
      (s) =>
        s.slotId.startsWith('proof-creation-') ||
        s.slotId === 'showcase-characters-feature-image'
    )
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

  const studentCreationSlots = allSlots
    .filter((s) => s.slotId.startsWith('student-creation-'))
    .sort(
      (a, b) =>
        (assignments[a.slotId]?.displayOrder ?? a.defaultOrder) -
        (assignments[b.slotId]?.displayOrder ?? b.defaultOrder)
    );

  const getNavIcon = (id: AdminNavSectionId) => {
    switch (id) {
      case 'overview':
        return <BarChart3 className="w-4 h-4 shrink-0" aria-hidden="true" />;
      case 'page-builder':
        return <LayoutGrid className="w-4 h-4 shrink-0" aria-hidden="true" />;
      case 'hero-section':
        return <Play className="w-4 h-4 shrink-0" aria-hidden="true" />;
      case 'problem-section':
        return <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />;
      case 'solution-section':
        return <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />;
      case 'testimonials-and-proof':
        return <ImageIcon className="w-4 h-4 shrink-0" aria-hidden="true" />;
      case 'student-proof-manager':
        return <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />;
      case 'pricing-faq-footer':
        return <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />;
      case 'offer-management':
        return <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />;
      case 'course-notifications':
        return <Bell className="w-4 h-4 shrink-0" aria-hidden="true" />;
      case 'media-library':
        return <FolderOpen className="w-4 h-4 shrink-0" aria-hidden="true" />;
      case 'cloudinary-settings':
        return <Settings className="w-4 h-4 shrink-0" aria-hidden="true" />;
    }
  };

  const getNavBadgeText = (id: AdminNavSectionId): string => {
    switch (id) {
      case 'overview':
        return `${overviewMetrics.assignedSlotsCount}/${overviewMetrics.totalSlotsCount}`;
      case 'page-builder': {
        const visibleCount = builderDraftSections.filter(
          (s) => s.visible !== false
        ).length;
        return `${visibleCount}/${builderDraftSections.length}`;
      }
      case 'hero-section': {
        const assigned = heroSlots.filter(
          (s) =>
            assignments[s.slotId]?.assignedAssetId &&
            assignments[s.slotId]?.secureUrl
        ).length;
        return `${assigned}/${heroSlots.length}`;
      }
      case 'problem-section': {
        const combined = [...problemRoadblockSlots, ...discoverySlots];
        const assigned = combined.filter(
          (s) =>
            assignments[s.slotId]?.assignedAssetId &&
            assignments[s.slotId]?.secureUrl
        ).length;
        return `${assigned}/${combined.length}`;
      }
      case 'solution-section': {
        const archiveSlots = allSlots.filter(
          (s) => s.sectionId === 'introducing-weekly-ai-tools'
        );
        const combined = [
          ...archiveSlots,
          ...resourceSlots,
          ...insideGallerySlots,
        ];
        const assigned = combined.filter(
          (s) =>
            assignments[s.slotId]?.assignedAssetId &&
            assignments[s.slotId]?.secureUrl
        ).length;
        return `${assigned}/${combined.length}`;
      }
      case 'testimonials-and-proof': {
        const combined = [...proofCreationSlots, ...proofScreenshotSlots];
        const assigned = combined.filter(
          (s) =>
            assignments[s.slotId]?.assignedAssetId &&
            assignments[s.slotId]?.secureUrl
        ).length;
        return `${assigned}/${combined.length}`;
      }
      case 'student-proof-manager': {
        const combined = [
          ...studentCreationSlots,
          ...proofFeedbackSlots,
          ...proofExperienceSlots,
          ...proofScreenshotSlots,
        ];
        const assigned = combined.filter(
          (s) =>
            assignments[s.slotId]?.assignedAssetId &&
            assignments[s.slotId]?.secureUrl
        ).length;
        return `${assigned}/${combined.length}`;
      }
      case 'pricing-faq-footer': {
        const keys = new Set(['pricing', 'faq', 'final-cta', 'footer']);
        const total = LANDING_COPY_FIELDS.filter((f) => keys.has(f.sectionId)).length;
        const edited = Object.keys(landingCopyPayload.overrides).filter((k) => {
          const def = getLandingCopyFieldDef(k);
          return def ? keys.has(def.sectionId) : false;
        }).length;
        return edited > 0 ? `${edited} edited` : String(total);
      }
      case 'offer-management':
        return heroOfferDraft.campaignEnabled
          ? `${heroOfferDraft.initialDurationMinutes}m`
          : 'Paused';
      case 'course-notifications':
        return courseNotificationsConfig.enabled
          ? String(courseNotificationsConfig.recipientNames.length)
          : 'Off';
      case 'media-library':
        return String(overviewMetrics.totalAssets);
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
              onClick={() => {
                try {
                  window.sessionStorage.setItem(
                    'weekly_ai_admin_session',
                    'active'
                  );
                } catch {}
                if (onNavigateVisualEditor) {
                  onNavigateVisualEditor();
                } else {
                  window.location.href = '/?edit=1';
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8F542] px-2.5 sm:px-3 py-1.5 text-xs font-extrabold text-[#101323] hover:bg-[#d6f868] transition-colors cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Visual Page Editor</span>
            </button>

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

              {activeNav !== 'media-library' && (
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => setActiveNav('media-library')}
                  >
                    All Media Library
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
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={jumpToOwnerHighlights}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#C8F542]/45 bg-[#101323] px-3 py-1.5 text-xs font-bold text-[#C8F542] hover:bg-[#C8F542]/15 cursor-pointer"
                      >
                        <span>Edit &ldquo;Over 3,000 students...&rdquo; Highlight Cards</span>
                      </button>
                      <button
                        type="button"
                        onClick={jumpToBelowFaqSwipeImages}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#C8F542]/60 bg-[#C8F542]/15 px-3 py-1.5 text-xs font-bold text-[#C8F542] hover:bg-[#C8F542]/25 cursor-pointer"
                      >
                        <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          Swipe Images Below FAQ ({belowFaqSwipeSlotsCount})
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveNav('page-builder')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8F542] px-3 py-1.5 text-xs font-extrabold text-[#101323] hover:bg-[#d8fa70] cursor-pointer"
                      >
                        <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Open Drag &amp; Drop Page Builder</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveNav('student-proof-manager')}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C8F542] hover:underline cursor-pointer"
                      >
                        <span>Open Student Proof Manager</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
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
                          onClick={() => setActiveNav('media-library')}
                          className="text-xs font-semibold text-[#C8F542] hover:underline cursor-pointer"
                        >
                          Open Media Library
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
                        <option value="__NEW_OWNER_HIGHLIGHT__">
                          + Add New Image Below &ldquo;Over 3,000 students...&rdquo; Achievements
                        </option>
                        <option value="__NEW_BEFORE_AFTER__">
                          + Add New Before &amp; After Comparison Card
                        </option>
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
                                      className={
                                        parseCloudinaryCropFromUrl(asset.secureUrl)
                                          ? 'h-full w-full object-cover'
                                          : 'h-full w-full object-contain'
                                      }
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
                                <div className="flex flex-wrap items-center gap-3">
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

                                  {asset.resourceType === 'image' && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setCropTarget({
                                          kind: 'asset',
                                          asset,
                                          title: asset.title,
                                          imageUrl: asset.secureUrl,
                                        })
                                      }
                                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#F5F6F8] hover:text-[#C8F542] cursor-pointer"
                                    >
                                      <Crop className="w-3.5 h-3.5" />
                                      <span>Crop</span>
                                    </button>
                                  )}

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
                FULL DRAG-AND-DROP PAGE BUILDER
               ========================================================= */}
            {activeNav === 'page-builder' && (
              <PageBuilderAdminPanel
                draftSections={builderDraftSections}
                deletedCustomIds={builderDeletedCustomIds}
                hasUnsavedChanges={builderHasUnsaved}
                savingLayout={savingPageLayout}
                onChangeDraft={(nextSections, nextDeletedIds) => {
                  setBuilderDraftSections(nextSections);
                  if (nextDeletedIds !== undefined) {
                    setBuilderDeletedCustomIds(nextDeletedIds);
                  }
                  setBuilderHasUnsaved(true);
                }}
                onSaveLayout={handleSavePageLayout}
                onResetDraft={() => {
                  setBuilderDraftSections(pageLayoutPayload.sections);
                  setBuilderDeletedCustomIds([]);
                  setBuilderHasUnsaved(false);
                }}
                onUploadFileToLibrary={handleUploadFileForPageBuilder}
                onOpenBlockAssetPicker={(target) => {
                  setBlockPickerTarget(target);
                  setSelectedAssetIdInModal('');
                }}
                onOpenBlockCropModal={(target) => {
                  setCropTarget({
                    kind: 'page-block',
                    sectionId: target.sectionId,
                    blockId: target.blockId,
                    side: target.side,
                    title: target.title,
                    imageUrl: target.imageUrl,
                    defaultAspect: target.defaultAspect,
                  });
                }}
                onJumpToAdminTab={(tabId) => setActiveNav(tabId)}
                onPreviewLivePage={onNavigatePublic}
              />
            )}

            {/* =========================================================
                UNIFIED SECTION EDITORS (TEXT + MEDIA SIDE-BY-SIDE)
               ========================================================= */}
            {(activeNav === 'hero-section' ||
              activeNav === 'problem-section' ||
              activeNav === 'solution-section' ||
              activeNav === 'testimonials-and-proof' ||
              activeNav === 'pricing-faq-footer') && (
              <UnifiedSectionEditor
                sectionTab={activeNav as UnifiedEditorSectionTab}
                savedOverrides={landingCopyPayload.overrides}
                savingCopy={savingLandingCopy}
                onPublishOverrides={handlePublishLandingCopy}
                allSlots={allSlots}
                assignments={assignments}
                onUploadFileToSlot={handleUnifiedUploadFileToSlot}
                onOpenAssetPicker={(slotDef) => {
                  setAssignModalSlot(slotDef);
                  setSelectedAssetIdInModal(
                    assignments[slotDef.slotId]?.assignedAssetId || ''
                  );
                }}
                onOpenCropModal={({ slotDef, title, imageUrl }) => {
                  const defaultAspect: '16:9' | '4:3' | '1:1' | '9:16' =
                    slotDef.aspectRatio === '9:16'
                      ? '9:16'
                      : slotDef.aspectRatio === '1:1'
                      ? '1:1'
                      : slotDef.aspectRatio === '4:3'
                      ? '4:3'
                      : '16:9';
                  setCropTarget({
                    kind: 'slot',
                    slotDef,
                    title,
                    imageUrl,
                    defaultAspect,
                  });
                }}
                onOpenPreview={(media) => setPreviewAsset(media)}
                onToggleSlotVisible={(slotDef, visible) =>
                  updateSlotVisibilityOrOrder(slotDef, { visible })
                }
                onUpdateSlotPresentation={handleUnifiedUpdateSlotPresentation}
                onMoveSlotOrder={handleMoveSlotOrder}
                onClearSlot={handleUnifiedClearSlot}
                onAddDynamicSlot={(group) => handleAddDynamicSlot(group)}
                onAddBeforeAfterCard={handleAddBeforeAfterCard}
                onDeleteBeforeAfterCard={handleDeleteBeforeAfterCard}
                onAddProofCard={handleAddProofCard}
                onDeleteProofCard={handleDeleteProofCard}
                onDeleteSolutionExtraSlot={handleDeleteSolutionExtraSlot}
                onDeleteHeroSwipeSlot={handleDeleteHeroSwipeSlot}
                onUploadBatchToGroup={handleUnifiedBatchUploadToGroup}
                onJumpToOffers={() => setActiveNav('offer-management')}
                focusBelowFaqToken={focusBelowFaqToken}
                onJumpToBelowFaqSwipe={jumpToBelowFaqSwipeImages}
                section2SalesLetter={section2SalesLetterDoc}
                section2FallbackSeed={{
                  assignments,
                  dynamicCreationRecords: Object.values(assignments)
                    .filter(
                      (rec) =>
                        rec &&
                        rec.slotId.startsWith('proof-creation-extra-') &&
                        rec.visible !== false &&
                        Boolean(rec.secureUrl)
                    )
                    .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0)),
                }}
                savingSection2={savingSection2}
                mediaAssets={assets}
                onPublishSection2={handlePublishSection2SalesLetter}
                onUploadFileForSection2={handleUploadFileForPageBuilder}
              />
            )}

            {/* =========================================================
                DEDICATED STUDENT PROOF MANAGER (SECTIONS 6, 7 & 8)
               ========================================================= */}
            {activeNav === 'student-proof-manager' && (
              <StudentProofManager
                allSlots={allSlots}
                assignments={assignments}
                onUploadFileToSlot={handleUnifiedUploadFileToSlot}
                onOpenAssetPicker={(slotDef) => {
                  setAssignModalSlot(slotDef);
                  setSelectedAssetIdInModal(
                    assignments[slotDef.slotId]?.assignedAssetId || ''
                  );
                }}
                onOpenCropModal={({ slotDef, title, imageUrl }) => {
                  const defaultAspect: '16:9' | '4:3' | '1:1' | '9:16' =
                    slotDef.aspectRatio === '9:16'
                      ? '9:16'
                      : slotDef.aspectRatio === '1:1'
                      ? '1:1'
                      : slotDef.aspectRatio === '4:3'
                      ? '4:3'
                      : '16:9';
                  setCropTarget({
                    kind: 'slot',
                    slotDef,
                    title,
                    imageUrl,
                    defaultAspect,
                  });
                }}
                onOpenPreview={(media) => setPreviewAsset(media)}
                onToggleSlotVisible={(slotDef, visible) =>
                  updateSlotVisibilityOrOrder(slotDef, { visible })
                }
                onUpdateSlotPresentation={handleUnifiedUpdateSlotPresentation}
                onMoveSlotOrder={handleMoveSlotOrder}
                onClearSlot={handleUnifiedClearSlot}
                onAddDynamicSlot={(group) => handleAddDynamicSlot(group)}
                onUploadBatchToGroup={handleUnifiedBatchUploadToGroup}
                onJumpToOwnerHighlights={jumpToOwnerHighlights}
              />
            )}

            {/* =========================================================
                SECTION: OFFER MANAGEMENT & RECOVERY ANALYTICS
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
                SECTION: COURSE ACCESS NOTIFICATIONS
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
      {/* =========================================================
          MODAL 1: ASSIGN MEDIA ASSET TO SLOT OR PAGE BUILDER BLOCK
         ========================================================= */}
      {(assignModalSlot || blockPickerTarget) && (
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
                  {assignModalSlot
                    ? `${assignModalSlot.sectionName} · Recommended: ${assignModalSlot.recommendedCategory}`
                    : `Page Builder Element · ${
                        blockPickerTarget?.side === 'left'
                          ? 'Left Paired Visual'
                          : blockPickerTarget?.side === 'right'
                          ? 'Right Paired Visual'
                          : 'Single Media Element'
                      }`}
                </p>
                <h3
                  id="assign-modal-title"
                  className="mt-1 text-xl font-bold text-[#F5F6F8]"
                >
                  {assignModalSlot
                    ? `Choose Asset for ${assignModalSlot.slotLabel}`
                    : 'Choose Media Asset from Library'}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close slot assignment modal"
                onClick={() => {
                  setAssignModalSlot(null);
                  setBlockPickerTarget(null);
                }}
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
                    Open the Media Library to upload or register an image or video first.
                  </p>
                  <Button
                    variant="primary"
                    size="sm"
                    className="mt-4"
                    onClick={() => {
                      if (assignModalSlot) {
                        setTargetSlotForUpload(assignModalSlot.slotId);
                        setUploadCategory(assignModalSlot.recommendedCategory);
                      }
                      setAssignModalSlot(null);
                      setBlockPickerTarget(null);
                      setActiveNav('media-library');
                    }}
                  >
                    Upload Media to Library
                  </Button>
                </div>
              ) : (
                assets.map((asset) => {
                  const isRecommended = assignModalSlot
                    ? asset.category === assignModalSlot.recommendedCategory
                    : false;
                  const isSelected = selectedAssetIdInModal === asset.id;

                  const handleConfirmAsset = (chosenAsset: MediaAssetRecord) => {
                    if (assignModalSlot) {
                      assignAssetToSlot(assignModalSlot, chosenAsset);
                      return;
                    }
                    if (blockPickerTarget) {
                      const posterUrl =
                        chosenAsset.resourceType === 'video'
                          ? getCloudinaryVideoPosterUrl(chosenAsset.secureUrl, {
                              width: 720,
                            })
                          : '';
                      applyMediaPatchToBuilderBlock(blockPickerTarget, {
                        assetId: chosenAsset.id,
                        publicId: chosenAsset.publicId,
                        secureUrl: chosenAsset.secureUrl,
                        posterUrl,
                        resourceType: chosenAsset.resourceType,
                        title: chosenAsset.title,
                      });
                      setBlockPickerTarget(null);
                    }
                  };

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
                          handleConfirmAsset(asset);
                        }}
                      >
                        {assignModalSlot ? 'Save Assignment' : 'Use Media'}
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
                    if (assignModalSlot) {
                      setTargetSlotForUpload(assignModalSlot.slotId);
                      setUploadCategory(assignModalSlot.recommendedCategory);
                    }
                    setAssignModalSlot(null);
                    setBlockPickerTarget(null);
                    setActiveNav('media-library');
                  }}
                  className="text-xs font-semibold text-[#C8F542] hover:underline cursor-pointer"
                >
                  Or upload a new file in Media Library
                </button>
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setAssignModalSlot(null);
                      setBlockPickerTarget(null);
                    }}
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
                        if (!chosen) return;
                        if (assignModalSlot) {
                          assignAssetToSlot(assignModalSlot, chosen);
                          return;
                        }
                        if (blockPickerTarget) {
                          const posterUrl =
                            chosen.resourceType === 'video'
                              ? getCloudinaryVideoPosterUrl(chosen.secureUrl, {
                                  width: 720,
                                })
                              : '';
                          applyMediaPatchToBuilderBlock(blockPickerTarget, {
                            assetId: chosen.id,
                            publicId: chosen.publicId,
                            secureUrl: chosen.secureUrl,
                            posterUrl,
                            resourceType: chosen.resourceType,
                            title: chosen.title,
                          });
                          setBlockPickerTarget(null);
                        }
                      }}
                    >
                      {assignModalSlot
                        ? 'Save Selected Assignment'
                        : 'Use Selected Media'}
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
                  <option value="__NEW_OWNER_HIGHLIGHT__">
                    + Add New Image Below &ldquo;Over 3,000 students...&rdquo; Achievements
                  </option>
                  <option value="__NEW_BEFORE_AFTER__">
                    + Add New Before &amp; After Comparison Card
                  </option>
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
                    const targetSlot =
                      targetSlotIdForAssetModal === '__NEW_OWNER_HIGHLIGHT__'
                        ? buildDynamicSlotDefinition('owner-highlight', allSlots)
                        : targetSlotIdForAssetModal === '__NEW_BEFORE_AFTER__'
                        ? buildBeforeAfterSingleSlotDefinition(allSlots)
                        : allSlots.find(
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
          MODAL 3: INTERACTIVE IMAGE CROPPER (CLOUDINARY & CANVAS)
         ========================================================= */}
      {cropTarget && (
        <ImageCropModal
          title={cropTarget.title}
          imageUrl={cropTarget.imageUrl}
          defaultAspect={
            cropTarget.kind === 'slot' || cropTarget.kind === 'page-block'
              ? cropTarget.defaultAspect
              : undefined
          }
          onClose={() => setCropTarget(null)}
          onApplyCloudinaryCrop={handleApplyCloudinaryCropForTarget}
          onUploadCroppedFile={handleUploadCroppedFileForTarget}
        />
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
