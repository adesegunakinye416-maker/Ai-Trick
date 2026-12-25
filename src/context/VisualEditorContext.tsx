import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { CropApplyResult } from '../components/ImageCropModal';
import {
  LANDING_COPY_STORAGE_KEY,
  LANDING_COPY_UPDATED_EVENT,
  LandingCopyOverrides,
  getLandingCopyFieldDef,
  sanitizeLandingCopyOverrides,
} from '../utils/landingCopy';
import {
  LANDING_PAGE_MEDIA_SLOTS,
  MediaAssetRecord,
  MediaCategory,
  SectionAssignmentRecord,
  SectionSlotDefinition,
} from '../utils/mediaLibrary';
import {
  CustomSectionTemplateKey,
  PAGE_LAYOUT_UPDATED_EVENT,
  PageBlock,
  PageSectionConfig,
  createCustomSection,
  createEmptyMediaSlot,
  createNewBlock,
  deletePageBlockInSection,
  duplicatePageBlockInSection,
  insertPageBlockInSection,
  insertPageBlockMediaAtCursor,
  movePageBlockInSection,
  movePageSectionOrder,
  reorderPageBlocksInSection,
  reorderPageSectionByIds,
  resolvePageSections,
  saveLocalPageLayoutPayload,
  updatePageBlockInSection,
} from '../utils/pageBuilder';
import {
  SECTION2_SALES_LETTER_DOC_ID,
  Section2Block,
  Section2SalesLetterDocument,
  createDefaultSection2SalesLetter,
  sanitizeSection2SalesLetterDocument,
  saveLocalSection2SalesLetter,
} from '../utils/section2SalesLetter';
import { makeSection3DismissedSlotToken } from '../utils/section3Editorial';
import {
  buildProofCardSlotDefinition,
  type ProofPhase,
} from '../utils/beforeAfterPairs';
import {
  CloudinaryUploadStatusHint,
  snapshotBrowserFile,
  uploadMediaToCloudinary,
} from '../utils/cloudinaryUploadClient';
import {
  HistoryStack,
  MediaPresentationOverride,
  TextStyleOverride,
  VISUAL_EDITOR_DRAFT_DOC_ID,
  VISUAL_EDITOR_DRAFT_LOCAL_KEY,
  VISUAL_EDITOR_PUBLISHED_DOC_ID,
  VISUAL_EDITOR_PUBLISHED_LOCAL_KEY,
  VISUAL_EDITOR_UPDATED_EVENT,
  VisualEditorDraftSnapshot,
  VisualEditorMeta,
  canPublishVisualDraft,
  createHistoryStack,
  insertInlineMediaTokenAtCursor,
  pushHistoryState,
  redoHistoryState,
  removeInlineMediaToken,
  sanitizeVisualEditorMeta,
  undoHistoryState,
} from '../utils/visualEditor';

const BOOTSTRAPPED_ADMIN_EMAIL = 'statuspilot.dev@gmail.com';
const ADMIN_SESSION_STORAGE_KEY = 'weekly_ai_admin_session';
const LOCAL_ASSETS_STORAGE_KEY = 'weekly_ai_tools_admin_assets_v1';
const LOCAL_ASSIGNMENTS_STORAGE_KEY = 'weekly_ai_tools_admin_assignments_v1';
const PUBLIC_ASSIGNMENTS_CACHE_KEY = 'weekly_ai_tools_public_assignments_v1';
const LOCAL_DELETED_SLOTS_KEY = 'weekly_ai_tools_deleted_slots_v1';
const LOCAL_CLOUDINARY_CFG_KEY = 'weekly_ai_tools_cloudinary_public_cfg_v1';

export type VisualMediaTarget =
  | {
      kind: 'assignment';
      slotId: string;
      title: string;
      defaultAspect?: 'auto' | '16:9' | '4:3' | '1:1' | '9:16';
      expectedType: 'image' | 'video' | 'any';
    }
  | {
      kind: 'page-block';
      sectionId: string;
      blockId: string;
      side: 'single' | 'left' | 'right' | 'attached';
      title: string;
      defaultAspect?: 'auto' | '16:9' | '4:3' | '1:1' | '9:16';
      expectedType: 'image' | 'video' | 'any';
    }
  | {
      kind: 'section2-media';
      blockId: string;
      title: string;
      defaultAspect?: 'auto' | '16:9' | '4:3' | '1:1' | '9:16';
      expectedType: 'image' | 'video' | 'any';
    }
  | {
      kind: 'section2-attached';
      blockId: string;
      title: string;
      defaultAspect?: 'auto' | '16:9' | '4:3' | '1:1' | '9:16';
      expectedType: 'image' | 'video' | 'any';
    }
  | {
      kind: 'section2-strip';
      blockId: string;
      focusVideoId?: string;
      title: string;
    }
  | {
      kind: 'inline-text-media';
      mediaKey: string;
      title: string;
      defaultAspect?: 'auto' | '16:9' | '4:3' | '1:1' | '9:16';
      expectedType: 'image' | 'video' | 'any';
    };

export interface VisualCropTarget {
  title: string;
  imageUrl: string;
  defaultAspect?: '16:9' | '4:3' | '1:1' | '9:16';
  applyCroppedUrl: (nextUrl: string, cropMeta?: CropApplyResult) => void;
  uploadCroppedFile: (
    file: File,
    cropMeta?: CropApplyResult
  ) => Promise<{ ok: boolean; error?: string }>;
}

export interface VisualEditorStatusNotice {
  type: 'success' | 'error' | 'info';
  text: string;
}

export interface VisualEditorContextValue {
  isAdminEligible: boolean;
  isAuthorizedCloudAdmin: boolean;
  isEditMode: boolean;
  isPreviewMode: boolean;
  isActivelyEditing: boolean;
  hasUnsavedChanges: boolean;
  hasSavedServerDraft: boolean;
  canUndo: boolean;
  canRedo: boolean;
  isSavingDraft: boolean;
  isPublishing: boolean;
  autoPublishState: 'idle' | 'saving' | 'saved' | 'error';
  isWritingFocused: boolean;
  activeUploadsCount: number;
  failedUploadCount: number;
  statusNotice: VisualEditorStatusNotice | null;
  clearStatusNotice: () => void;

  // Live vs Draft unified resolved states
  draft: VisualEditorDraftSnapshot;
  activeCopyOverrides: LandingCopyOverrides;
  activeTextStyles: Record<string, TextStyleOverride>;
  activePageSections: PageSectionConfig[];
  activeSection2SalesLetter: Section2SalesLetterDocument;
  activeAssignments: Record<string, SectionAssignmentRecord>;
  activeMediaSettings: Record<string, MediaPresentationOverride>;

  // Selection & Overlays
  selectedTextId: string | null;
  setSelectedTextId: (id: string | null) => void;
  selectedSectionId: string | null;
  setSelectedSectionId: (id: string | null) => void;
  selectedMediaTarget: VisualMediaTarget | null;
  openMediaInspector: (target: VisualMediaTarget) => void;
  closeMediaInspector: () => void;
  cropTarget: VisualCropTarget | null;
  openCropModal: (target: VisualCropTarget) => void;
  closeCropModal: () => void;

  // Mode lifecycle
  enterEditMode: () => void;
  exitEditMode: () => void;
  togglePreviewMode: () => void;
  undo: () => void;
  redo: () => void;
  saveDraft: () => Promise<boolean>;
  discardChanges: () => Promise<void>;
  saveAndPublish: () => Promise<{ ok: boolean; error?: string }>;

  // Text & style mutations
  updateCopyField: (fieldKey: string, nextValue: string, pushUndo?: boolean) => void;
  updateTextStyle: (styleKey: string, patch: Partial<TextStyleOverride>) => void;
  commitSnapshotToHistory: (prevSnapshot?: VisualEditorDraftSnapshot) => void;

  // Section & PageBlock mutations
  addInlineParagraphBlock: (
    sectionId: string,
    afterElementId: string,
    initialText?: string
  ) => PageBlock;
  insertInlineMediaAndInspect: (
    sectionId: string,
    afterElementId?: string | null,
    title?: string
  ) => PageBlock;
  splitPageBlockAndInsertMediaAtCursor: (
    sectionId: string,
    blockId: string,
    cursorOffset: number,
    currentText?: string,
    title?: string
  ) => PageBlock | null;
  insertBuiltInInlineMediaAtCursor: (params: {
    currentText: string;
    cursorOffset: number;
    onApplyTokenText: (nextText: string) => void;
    title?: string;
  }) => string;
  removeInlineMedia: (mediaKey: string) => void;
  insertInlineSpacer: (
    sectionId: string,
    afterElementId?: string | null,
    spacerSize?: 'sm' | 'md' | 'lg'
  ) => PageBlock;
  insertPageBlock: (
    sectionId: string,
    block: PageBlock,
    afterBlockId?: string | null
  ) => void;
  updatePageBlock: (
    sectionId: string,
    blockId: string,
    patch: Partial<PageBlock>,
    pushUndo?: boolean
  ) => void;
  movePageBlock: (
    sectionId: string,
    blockId: string,
    direction: 'up' | 'down'
  ) => void;
  reorderPageBlocks: (
    sectionId: string,
    sourceBlockId: string,
    targetBlockId: string
  ) => void;
  duplicatePageBlock: (sectionId: string, blockId: string) => void;
  deletePageBlock: (sectionId: string, blockId: string) => void;
  addCustomSection: (template: CustomSectionTemplateKey) => PageSectionConfig;
  moveSection: (sectionId: string, direction: 'up' | 'down') => void;
  reorderSections: (sourceSectionId: string, targetSectionId: string) => void;
  updateSectionConfig: (
    sectionId: string,
    patch: Partial<PageSectionConfig>
  ) => void;
  toggleSectionElement: (sectionId: string, elementId: string) => void;
  removeCustomSection: (sectionId: string) => void;

  // Section 2 Sales Letter mutations
  updateSection2Document: (
    updater:
      | Section2SalesLetterDocument
      | ((prev: Section2SalesLetterDocument) => Section2SalesLetterDocument),
    pushUndo?: boolean
  ) => void;
  applyDraftChange: (
    updater: (prev: VisualEditorDraftSnapshot) => VisualEditorDraftSnapshot,
    pushUndo?: boolean
  ) => void;

  // Media Slot & Presentation mutations
  updateSlotAssignment: (
    slotId: string,
    patch: Partial<SectionAssignmentRecord>
  ) => void;
  removeSlotMedia: (slotId: string) => void;
  addProofSlot: (phase: ProofPhase) => SectionSlotDefinition;
  updateMediaSettings: (
    mediaKey: string,
    patch: Partial<MediaPresentationOverride>
  ) => void;

  // Cloudinary Upload & Library
  mediaLibraryAssets: MediaAssetRecord[];
  loadingLibrary: boolean;
  refreshMediaLibrary: () => Promise<void>;
  uploadMediaFile: (params: {
    file: File;
    resourceType: 'image' | 'video';
    category?: MediaCategory;
    title?: string;
    onProgress?: (pct: number) => void;
  }) => Promise<{ ok: boolean; asset?: MediaAssetRecord; error?: string }>;
  dismissFailedUploads: () => void;
}

const VisualEditorContext = createContext<VisualEditorContextValue | null>(null);

export interface VisualEditorProviderProps {
  liveCopyOverrides: LandingCopyOverrides;
  livePageSections: PageSectionConfig[];
  liveSection2SalesLetter: Section2SalesLetterDocument;
  liveAssignments: Record<string, SectionAssignmentRecord>;
  liveVisualMeta: VisualEditorMeta;
  onCommitPublished: (snapshot: {
    copyOverrides: LandingCopyOverrides;
    pageSections: PageSectionConfig[];
    section2SalesLetter: Section2SalesLetterDocument;
    assignments: Record<string, SectionAssignmentRecord>;
    visualMeta: VisualEditorMeta;
  }) => void;
  children: React.ReactNode;
}

function cloneSnapshot(s: VisualEditorDraftSnapshot): VisualEditorDraftSnapshot {
  return JSON.parse(JSON.stringify(s)) as VisualEditorDraftSnapshot;
}

function checkIsLocalWorkspaceSession(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1' || params.get('session') === 'local') {
      window.sessionStorage.setItem(ADMIN_SESSION_STORAGE_KEY, 'active');
      return true;
    }
    return window.sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY) === 'active';
  } catch {
    return false;
  }
}

export const VisualEditorProvider: React.FC<VisualEditorProviderProps> = ({
  liveCopyOverrides,
  livePageSections,
  liveSection2SalesLetter,
  liveAssignments,
  liveVisualMeta,
  onCommitPublished,
  children,
}) => {
  const [localAdminActive, setLocalAdminActive] = useState<boolean>(() =>
    checkIsLocalWorkspaceSession()
  );
  const [cloudAdminUser, setCloudAdminUser] = useState<{
    uid: string;
    email: string;
    getIdToken: () => Promise<string>;
  } | null>(null);

  const isAuthorizedCloudAdmin = Boolean(cloudAdminUser);
  const isAdminEligible = isAuthorizedCloudAdmin || localAdminActive;

  const liveSnapshot = useMemo<VisualEditorDraftSnapshot>(
    () => ({
      copyOverrides: liveCopyOverrides,
      textStyles: liveVisualMeta.textStyles || {},
      pageSections: livePageSections,
      section2SalesLetter: liveSection2SalesLetter,
      assignments: liveAssignments,
      mediaSettings: liveVisualMeta.mediaSettings || {},
      updatedAt: Math.max(
        liveVisualMeta.updatedAt || 0,
        liveSection2SalesLetter.updatedAt || 0
      ),
    }),
    [
      liveCopyOverrides,
      liveVisualMeta,
      livePageSections,
      liveSection2SalesLetter,
      liveAssignments,
    ]
  );

  const [isEditMode, setIsEditMode] = useState(false);
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [history, setHistory] = useState<HistoryStack<VisualEditorDraftSnapshot>>(
    () => createHistoryStack(cloneSnapshot(liveSnapshot))
  );
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [hasSavedServerDraft, setHasSavedServerDraft] = useState(false);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [autoPublishState, setAutoPublishState] = useState<
    'idle' | 'saving' | 'saved' | 'error'
  >('idle');
  const [autoPublishTick, setAutoPublishTick] = useState(0);
  const [activeUploadsCount, setActiveUploadsCount] = useState(0);
  const [failedUploadIds, setFailedUploadIds] = useState<string[]>([]);
  const [statusNotice, setStatusNotice] =
    useState<VisualEditorStatusNotice | null>(null);
  const draftRevisionRef = useRef(0);
  const lastPublishedRevisionRef = useRef(0);
  const lastPublishedMediaHashRef = useRef('');
  const publishInFlightRef = useRef(false);
  const pendingRePublishRef = useRef(false);
  const skipNextLiveSyncRef = useRef(false);

  const [selectedTextId, setSelectedTextId] = useState<string | null>(null);
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [selectedMediaTarget, setSelectedMediaTarget] =
    useState<VisualMediaTarget | null>(null);
  const [cropTarget, setCropTarget] = useState<VisualCropTarget | null>(null);

  const [mediaLibraryAssets, setMediaLibraryAssets] = useState<MediaAssetRecord[]>(
    () => {
      if (typeof window === 'undefined') return [];
      try {
        const raw = window.localStorage.getItem(LOCAL_ASSETS_STORAGE_KEY);
        return raw ? (JSON.parse(raw) as MediaAssetRecord[]) : [];
      } catch {
        return [];
      }
    }
  );
  const [loadingLibrary, setLoadingLibrary] = useState(false);
  const [cloudinaryStatus, setCloudinaryStatus] =
    useState<CloudinaryUploadStatusHint | null>(null);

  const draft = history.present;
  const liveSnapshotRef = useRef(liveSnapshot);
  liveSnapshotRef.current = liveSnapshot;

  // Keep draft synchronized with liveSnapshot until the admin makes edits or loads a saved draft
  useEffect(() => {
    if (skipNextLiveSyncRef.current) {
      skipNextLiveSyncRef.current = false;
      return;
    }
    if (!hasUnsavedChanges && !hasSavedServerDraft && !isEditMode) {
      setHistory(createHistoryStack(cloneSnapshot(liveSnapshot)));
    }
  }, [liveSnapshot, hasUnsavedChanges, hasSavedServerDraft, isEditMode]);

  // Monitor Firebase Auth ONLY if persisted Firebase session exists or admin session is active
  useEffect(() => {
    setLocalAdminActive(checkIsLocalWorkspaceSession());

    const handleFocusOrPop = () => {
      setLocalAdminActive(checkIsLocalWorkspaceSession());
    };
    window.addEventListener('popstate', handleFocusOrPop);
    window.addEventListener('focus', handleFocusOrPop);

    let hasPersistedFirebase = false;
    try {
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith('firebase:authUser:')) {
          hasPersistedFirebase = true;
          break;
        }
      }
    } catch {}

    if (!hasPersistedFirebase) {
      return () => {
        window.removeEventListener('popstate', handleFocusOrPop);
        window.removeEventListener('focus', handleFocusOrPop);
      };
    }

    let active = true;
    let unsub: (() => void) | null = null;
    Promise.all([import('firebase/auth'), import('../firebase')])
      .then(([{ onAuthStateChanged }, { auth }]) => {
        if (!active) return;
        unsub = onAuthStateChanged(auth, (currentUser) => {
          if (
            currentUser &&
            currentUser.emailVerified &&
            currentUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL
          ) {
            setCloudAdminUser({
              uid: currentUser.uid,
              email: currentUser.email,
              getIdToken: () => currentUser.getIdToken(),
            });
          } else {
            setCloudAdminUser(null);
          }
        });
      })
      .catch(() => {});

    return () => {
      active = false;
      if (unsub) unsub();
      window.removeEventListener('popstate', handleFocusOrPop);
      window.removeEventListener('focus', handleFocusOrPop);
    };
  }, []);

  const getAdminHeaders = useCallback(async (): Promise<Record<string, string>> => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      'X-Admin-Workspace': 'active',
    };
    if (cloudAdminUser) {
      const token = await cloudAdminUser.getIdToken().catch(() => '');
      if (token) headers['X-Firebase-Token'] = token;
    }
    return headers;
  }, [cloudAdminUser]);

  const refreshMediaLibrary = useCallback(async () => {
    if (!isAdminEligible) return;
    setLoadingLibrary(true);
    try {
      const headers = await getAdminHeaders();
      const [statusRes, libRes] = await Promise.all([
        fetch('/api/cloudinary/status', { headers, cache: 'no-store' }).catch(
          () => null
        ),
        fetch('/api/admin/media-library', { headers, cache: 'no-store' }).catch(
          () => null
        ),
      ]);

      if (statusRes && statusRes.ok) {
        const statusJson = (await statusRes.json()) as CloudinaryUploadStatusHint;
        setCloudinaryStatus(statusJson);
      }

      const map = new Map<string, MediaAssetRecord>();
      try {
        const localRaw = window.localStorage.getItem(LOCAL_ASSETS_STORAGE_KEY);
        if (localRaw) {
          const parsedLocal = JSON.parse(localRaw) as MediaAssetRecord[];
          parsedLocal.forEach((a) => {
            if (a && a.id && a.secureUrl) map.set(a.id, a);
          });
        }
      } catch {}

      if (libRes && libRes.ok) {
        const libJson = (await libRes.json()) as {
          assets?: MediaAssetRecord[];
        };
        if (Array.isArray(libJson.assets)) {
          libJson.assets.forEach((a) => {
            if (a && a.id && a.secureUrl) map.set(a.id, a);
          });
        }
      }

      if (isAuthorizedCloudAdmin) {
        try {
          const [{ collection, getDocs, limit, query }, { db }] = await Promise.all([
            import('firebase/firestore'),
            import('../firebase'),
          ]);
          const snap = await getDocs(
            query(collection(db, 'mediaAssets'), limit(250))
          );
          snap.forEach((docSnap) => {
            const a = docSnap.data() as MediaAssetRecord;
            if (a && a.id && a.secureUrl) map.set(a.id, a);
          });
        } catch {}
      }

      const merged = Array.from(map.values());
      setMediaLibraryAssets(merged);
      try {
        window.localStorage.setItem(
          LOCAL_ASSETS_STORAGE_KEY,
          JSON.stringify(merged)
        );
      } catch {}
    } finally {
      setLoadingLibrary(false);
    }
  }, [getAdminHeaders, isAdminEligible, isAuthorizedCloudAdmin]);

  // Load any saved draft when admin enters edit mode (or checks on admin mount)
  const loadSavedDraft = useCallback(async () => {
    if (!isAdminEligible) return;
    try {
      const headers = await getAdminHeaders();
      const res = await fetch('/api/visual-editor/draft', {
        headers,
        cache: 'no-store',
      });
      let serverDraft: VisualEditorDraftSnapshot | null = null;
      if (res.ok) {
        const json = (await res.json()) as {
          draft?: VisualEditorDraftSnapshot | null;
        };
        serverDraft = json.draft || null;
      }

      if (!serverDraft && isAuthorizedCloudAdmin) {
        try {
          const [{ doc, getDoc }, { db }] = await Promise.all([
            import('firebase/firestore'),
            import('../firebase'),
          ]);
          const snap = await getDoc(
            doc(db, 'visualEditorDocs', VISUAL_EDITOR_DRAFT_DOC_ID)
          );
          if (snap.exists()) {
            const data = snap.data() as {
              draftSnapshot?: VisualEditorDraftSnapshot;
            };
            if (data?.draftSnapshot) {
              serverDraft = data.draftSnapshot;
            }
          }
        } catch {}
      }

      if (serverDraft && (serverDraft.updatedAt || 0) > (liveSnapshotRef.current.updatedAt || 0)) {
        setHasSavedServerDraft(true);
        setHistory(createHistoryStack(cloneSnapshot(serverDraft)));
        setHasUnsavedChanges(true);
        setStatusNotice({
          type: 'info',
          text: 'Restored your saved draft changes. Preview or Publish when ready.',
        });
      }
    } catch {
      // ignore draft hydration errors
    }
  }, [getAdminHeaders, isAdminEligible, isAuthorizedCloudAdmin]);

  // Support opening directly into Edit Mode via ?edit=1 when already an authorized admin
  const autoOpenedEditRef = useRef(false);
  useEffect(() => {
    if (!isAdminEligible || autoOpenedEditRef.current) return;
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('edit') === '1') {
        autoOpenedEditRef.current = true;
        setIsEditMode(true);
        setIsPreviewMode(false);
        loadSavedDraft();
        refreshMediaLibrary();
      }
    } catch {}
  }, [isAdminEligible, loadSavedDraft, refreshMediaLibrary]);

  const enterEditMode = useCallback(() => {
    if (!isAdminEligible) return;
    setIsEditMode(true);
    setIsPreviewMode(false);
    if (!hasUnsavedChanges) {
      setHistory(createHistoryStack(cloneSnapshot(liveSnapshotRef.current)));
    }
    loadSavedDraft();
    refreshMediaLibrary();
  }, [hasUnsavedChanges, isAdminEligible, loadSavedDraft, refreshMediaLibrary]);

  const exitEditMode = useCallback(() => {
    setIsEditMode(false);
    setIsPreviewMode(false);
    setSelectedTextId(null);
    setSelectedSectionId(null);
    setSelectedMediaTarget(null);
    setCropTarget(null);
  }, []);

  const togglePreviewMode = useCallback(() => {
    setIsPreviewMode((prev) => {
      const next = !prev;
      if (next) {
        setSelectedTextId(null);
        setSelectedMediaTarget(null);
      }
      return next;
    });
  }, []);

  const applyDraftMutation = useCallback(
    (
      updater: (prev: VisualEditorDraftSnapshot) => VisualEditorDraftSnapshot,
      pushUndo = true
    ) => {
      draftRevisionRef.current += 1;
      setHistory((prevHistory) => {
        const nextPresent = updater(prevHistory.present);
        if (nextPresent === prevHistory.present) return prevHistory;
        if (pushUndo) {
          return pushHistoryState(prevHistory, nextPresent);
        }
        return {
          ...prevHistory,
          present: nextPresent,
        };
      });
      setHasUnsavedChanges(true);
    },
    []
  );

  const commitSnapshotToHistory = useCallback(
    (prevSnapshot?: VisualEditorDraftSnapshot) => {
      if (!prevSnapshot) return;
      setHistory((prevHistory) => ({
        ...prevHistory,
        past: [...prevHistory.past, prevSnapshot].slice(-40),
        future: [],
      }));
    },
    []
  );

  const undo = useCallback(() => {
    setHistory((prev) => undoHistoryState(prev));
    setHasUnsavedChanges(true);
  }, []);

  const redo = useCallback(() => {
    setHistory((prev) => redoHistoryState(prev));
    setHasUnsavedChanges(true);
  }, []);

  const updateCopyField = useCallback(
    (fieldKey: string, nextValue: string, pushUndo = true) => {
      applyDraftMutation((prev) => {
        const nextOverrides = { ...prev.copyOverrides };
        const def = getLandingCopyFieldDef(fieldKey);
        if (def && nextValue.trim() === def.defaultValue.trim()) {
          delete nextOverrides[fieldKey];
        } else {
          nextOverrides[fieldKey] = nextValue;
        }
        return {
          ...prev,
          copyOverrides: nextOverrides,
          updatedAt: Date.now(),
        };
      }, pushUndo);
    },
    [applyDraftMutation]
  );

  const updateTextStyle = useCallback(
    (styleKey: string, patch: Partial<TextStyleOverride>) => {
      applyDraftMutation((prev) => {
        const current = prev.textStyles[styleKey] || {};
        const merged: TextStyleOverride = { ...current, ...patch };
        if (!merged.bold) delete merged.bold;
        if (!merged.italic) delete merged.italic;
        if (!merged.underline) delete merged.underline;
        if (!merged.align) delete merged.align;
        if (!merged.fontSize) delete merged.fontSize;
        if (!merged.fontSizePx) delete merged.fontSizePx;
        if (!merged.color) delete merged.color;

        const nextStyles = { ...prev.textStyles };
        if (Object.keys(merged).length === 0) {
          delete nextStyles[styleKey];
        } else {
          nextStyles[styleKey] = merged;
        }
        return {
          ...prev,
          textStyles: nextStyles,
          updatedAt: Date.now(),
        };
      }, true);
    },
    [applyDraftMutation]
  );

  const addInlineParagraphBlock = useCallback(
    (
      sectionId: string,
      afterElementId: string,
      initialText = 'Write your new paragraph here...'
    ): PageBlock => {
      const blk = createNewBlock('text', 'inline');
      blk.afterElementId = afterElementId;
      blk.text = initialText;
      applyDraftMutation(
        (prev) => ({
          ...prev,
          pageSections: insertPageBlockInSection(
            prev.pageSections,
            sectionId,
            blk
          ),
          updatedAt: Date.now(),
        }),
        true
      );
      return blk;
    },
    [applyDraftMutation]
  );

  const insertInlineMediaAndInspect = useCallback(
    (
      sectionId: string,
      afterElementId?: string | null,
      title = 'Write-Up Image or Video'
    ): PageBlock => {
      const blk = createNewBlock(
        'single-media',
        afterElementId ? 'inline' : 'bottom'
      );
      if (afterElementId) {
        blk.afterElementId = afterElementId;
      }
      blk.spaceAfter = 'relaxed';
      applyDraftMutation(
        (prev) => ({
          ...prev,
          pageSections: insertPageBlockInSection(
            prev.pageSections,
            sectionId,
            blk
          ),
          updatedAt: Date.now(),
        }),
        true
      );
      setSelectedMediaTarget({
        kind: 'page-block',
        sectionId,
        blockId: blk.id,
        side: 'single',
        title,
        defaultAspect: 'auto',
        expectedType: 'any',
      });
      refreshMediaLibrary();
      return blk;
    },
    [applyDraftMutation, refreshMediaLibrary]
  );

  const splitPageBlockAndInsertMediaAtCursor = useCallback(
    (
      sectionId: string,
      blockId: string,
      cursorOffset: number,
      currentText?: string,
      title = 'Write-Up Image or Video'
    ): PageBlock | null => {
      let created: PageBlock | null = null;
      applyDraftMutation((prev) => {
        const res = insertPageBlockMediaAtCursor(
          prev.pageSections,
          sectionId,
          blockId,
          cursorOffset,
          currentText
        );
        if (!res.insertedMediaBlock) return prev;
        created = res.insertedMediaBlock;
        return {
          ...prev,
          pageSections: res.nextSections,
          updatedAt: Date.now(),
        };
      }, true);

      if (created) {
        const blk: PageBlock = created;
        setSelectedTextId(null);
        setSelectedMediaTarget({
          kind: 'page-block',
          sectionId,
          blockId: blk.id,
          side: 'single',
          title,
          defaultAspect: 'auto',
          expectedType: 'any',
        });
        refreshMediaLibrary();
      }
      return created;
    },
    [applyDraftMutation, refreshMediaLibrary]
  );

  const insertBuiltInInlineMediaAtCursor = useCallback(
    (params: {
      currentText: string;
      cursorOffset: number;
      onApplyTokenText: (nextText: string) => void;
      title?: string;
    }): string => {
      const rand = Math.random().toString(36).slice(2, 6);
      const mediaKey = `inl-${Date.now().toString(36)}-${rand}`;
      const nextText = insertInlineMediaTokenAtCursor(
        params.currentText,
        params.cursorOffset,
        mediaKey
      );
      applyDraftMutation((prev) => ({
        ...prev,
        mediaSettings: {
          ...prev.mediaSettings,
          [mediaKey]: {
            aspectRatio: 'auto',
            objectFit: 'contain',
            maxWidth: 'full',
            autoPlay: true,
            muted: true,
            loop: true,
            controls: true,
            inlineTitle: params.title || 'Write-Up Image or Video',
          },
        },
        updatedAt: Date.now(),
      }), true);
      params.onApplyTokenText(nextText);
      setSelectedTextId(null);
      setSelectedMediaTarget({
        kind: 'inline-text-media',
        mediaKey,
        title: params.title || 'Write-Up Image or Video',
        defaultAspect: 'auto',
        expectedType: 'any',
      });
      refreshMediaLibrary();
      return mediaKey;
    },
    [applyDraftMutation, refreshMediaLibrary]
  );

  const removeInlineMedia = useCallback(
    (mediaKey: string) => {
      if (!mediaKey) return;
      applyDraftMutation((prev) => {
        const nextMediaSettings = { ...prev.mediaSettings };
        delete nextMediaSettings[mediaKey];

        const nextCopyOverrides: LandingCopyOverrides = { ...prev.copyOverrides };
        for (const [k, v] of Object.entries(nextCopyOverrides)) {
          if (typeof v === 'string' && v.includes(mediaKey)) {
            nextCopyOverrides[k] = removeInlineMediaToken(v, mediaKey);
          }
        }

        const nextPageSections = prev.pageSections.map((sec) => ({
          ...sec,
          blocks: sec.blocks.map((blk) => {
            let changed = false;
            const copy = { ...blk };
            if (copy.text && copy.text.includes(mediaKey)) {
              copy.text = removeInlineMediaToken(copy.text, mediaKey);
              changed = true;
            }
            if (copy.heading && copy.heading.includes(mediaKey)) {
              copy.heading = removeInlineMediaToken(copy.heading, mediaKey);
              changed = true;
            }
            if (copy.pairedCaption && copy.pairedCaption.includes(mediaKey)) {
              copy.pairedCaption = removeInlineMediaToken(copy.pairedCaption, mediaKey);
              changed = true;
            }
            return changed ? copy : blk;
          }),
        }));

        const nextS2Blocks = prev.section2SalesLetter.blocks.map((blk) => {
          if (blk.text && blk.text.includes(mediaKey)) {
            return { ...blk, text: removeInlineMediaToken(blk.text, mediaKey) };
          }
          if (blk.caption && blk.caption.includes(mediaKey)) {
            return { ...blk, caption: removeInlineMediaToken(blk.caption, mediaKey) };
          }
          return blk;
        });

        return {
          ...prev,
          copyOverrides: nextCopyOverrides,
          mediaSettings: nextMediaSettings,
          pageSections: nextPageSections,
          section2SalesLetter: {
            ...prev.section2SalesLetter,
            blocks: nextS2Blocks,
          },
          updatedAt: Date.now(),
        };
      }, true);
    },
    [applyDraftMutation]
  );

  const insertInlineSpacer = useCallback(
    (
      sectionId: string,
      afterElementId?: string | null,
      spacerSize: 'sm' | 'md' | 'lg' = 'md'
    ): PageBlock => {
      const blk = createNewBlock(
        'spacer',
        afterElementId ? 'inline' : 'bottom'
      );
      if (afterElementId) {
        blk.afterElementId = afterElementId;
      }
      blk.showDivider = false;
      blk.spacerSize = spacerSize;
      applyDraftMutation(
        (prev) => ({
          ...prev,
          pageSections: insertPageBlockInSection(
            prev.pageSections,
            sectionId,
            blk
          ),
          updatedAt: Date.now(),
        }),
        true
      );
      return blk;
    },
    [applyDraftMutation]
  );

  const insertPageBlock = useCallback(
    (sectionId: string, block: PageBlock, afterBlockId?: string | null) => {
      applyDraftMutation(
        (prev) => ({
          ...prev,
          pageSections: insertPageBlockInSection(
            prev.pageSections,
            sectionId,
            block,
            afterBlockId
          ),
          updatedAt: Date.now(),
        }),
        true
      );
    },
    [applyDraftMutation]
  );

  const updatePageBlock = useCallback(
    (
      sectionId: string,
      blockId: string,
      patch: Partial<PageBlock>,
      pushUndo = true
    ) => {
      applyDraftMutation(
        (prev) => ({
          ...prev,
          pageSections: updatePageBlockInSection(
            prev.pageSections,
            sectionId,
            blockId,
            patch
          ),
          updatedAt: Date.now(),
        }),
        pushUndo
      );
    },
    [applyDraftMutation]
  );

  const movePageBlock = useCallback(
    (sectionId: string, blockId: string, direction: 'up' | 'down') => {
      applyDraftMutation(
        (prev) => ({
          ...prev,
          pageSections: movePageBlockInSection(
            prev.pageSections,
            sectionId,
            blockId,
            direction
          ),
          updatedAt: Date.now(),
        }),
        true
      );
    },
    [applyDraftMutation]
  );

  const reorderPageBlocks = useCallback(
    (sectionId: string, sourceBlockId: string, targetBlockId: string) => {
      applyDraftMutation(
        (prev) => ({
          ...prev,
          pageSections: reorderPageBlocksInSection(
            prev.pageSections,
            sectionId,
            sourceBlockId,
            targetBlockId
          ),
          updatedAt: Date.now(),
        }),
        true
      );
    },
    [applyDraftMutation]
  );

  const duplicatePageBlock = useCallback(
    (sectionId: string, blockId: string) => {
      applyDraftMutation(
        (prev) => ({
          ...prev,
          pageSections: duplicatePageBlockInSection(
            prev.pageSections,
            sectionId,
            blockId
          ),
          updatedAt: Date.now(),
        }),
        true
      );
    },
    [applyDraftMutation]
  );

  const deletePageBlock = useCallback(
    (sectionId: string, blockId: string) => {
      applyDraftMutation((prev) => {
        const nextMediaSettings = { ...prev.mediaSettings };
        delete nextMediaSettings[`${blockId}_single`];
        delete nextMediaSettings[`${blockId}_left`];
        delete nextMediaSettings[`${blockId}_right`];
        delete nextMediaSettings[`${blockId}_attached`];
        return {
          ...prev,
          mediaSettings: nextMediaSettings,
          pageSections: deletePageBlockInSection(
            prev.pageSections,
            sectionId,
            blockId
          ),
          updatedAt: Date.now(),
        };
      }, true);
    },
    [applyDraftMutation]
  );

  const addCustomSection = useCallback(
    (template: CustomSectionTemplateKey): PageSectionConfig => {
      const created = createCustomSection(
        template,
        history.present.pageSections.length
      );
      applyDraftMutation(
        (prev) => ({
          ...prev,
          pageSections: resolvePageSections([
            ...prev.pageSections,
            { ...created, order: prev.pageSections.length },
          ]),
          updatedAt: Date.now(),
        }),
        true
      );
      return created;
    },
    [applyDraftMutation, history.present.pageSections.length]
  );

  const moveSection = useCallback(
    (sectionId: string, direction: 'up' | 'down') => {
      applyDraftMutation(
        (prev) => ({
          ...prev,
          pageSections: movePageSectionOrder(
            prev.pageSections,
            sectionId,
            direction
          ),
          updatedAt: Date.now(),
        }),
        true
      );
    },
    [applyDraftMutation]
  );

  const reorderSections = useCallback(
    (sourceSectionId: string, targetSectionId: string) => {
      applyDraftMutation(
        (prev) => ({
          ...prev,
          pageSections: reorderPageSectionByIds(
            prev.pageSections,
            sourceSectionId,
            targetSectionId
          ),
          updatedAt: Date.now(),
        }),
        true
      );
    },
    [applyDraftMutation]
  );

  const updateSectionConfig = useCallback(
    (sectionId: string, patch: Partial<PageSectionConfig>) => {
      applyDraftMutation(
        (prev) => ({
          ...prev,
          pageSections: prev.pageSections.map((sec) =>
            sec.sectionId === sectionId
              ? { ...sec, ...patch, updatedAt: Date.now() }
              : sec
          ),
          updatedAt: Date.now(),
        }),
        true
      );
    },
    [applyDraftMutation]
  );

  const toggleSectionElement = useCallback(
    (sectionId: string, elementId: string) => {
      applyDraftMutation(
        (prev) => ({
          ...prev,
          pageSections: prev.pageSections.map((sec) => {
            if (sec.sectionId !== sectionId) return sec;
            const current = new Set(sec.hiddenElements || []);
            if (current.has(elementId)) current.delete(elementId);
            else current.add(elementId);
            return {
              ...sec,
              hiddenElements: Array.from(current),
              updatedAt: Date.now(),
            };
          }),
          updatedAt: Date.now(),
        }),
        true
      );
    },
    [applyDraftMutation]
  );

  const removeCustomSection = useCallback(
    (sectionId: string) => {
      applyDraftMutation(
        (prev) => ({
          ...prev,
          pageSections: resolvePageSections(
            prev.pageSections.filter(
              (sec) => !(sec.kind === 'custom' && sec.sectionId === sectionId)
            )
          ),
          updatedAt: Date.now(),
        }),
        true
      );
    },
    [applyDraftMutation]
  );

  const updateSection2Document = useCallback(
    (
      updater:
        | Section2SalesLetterDocument
        | ((prev: Section2SalesLetterDocument) => Section2SalesLetterDocument),
      pushUndo = true
    ) => {
      applyDraftMutation((prev) => {
        const nextDoc =
          typeof updater === 'function'
            ? updater(prev.section2SalesLetter)
            : updater;
        return {
          ...prev,
          section2SalesLetter: {
            ...sanitizeSection2SalesLetterDocument(nextDoc),
            updatedAt: Date.now(),
          },
          updatedAt: Date.now(),
        };
      }, pushUndo);
    },
    [applyDraftMutation]
  );

  const updateSlotAssignment = useCallback(
    (slotId: string, patch: Partial<SectionAssignmentRecord>) => {
      applyDraftMutation((prev) => {
        const existing = prev.assignments[slotId];
        const slotMeta: SectionSlotDefinition =
          LANDING_PAGE_MEDIA_SLOTS.find((s) => s.slotId === slotId) || {
            slotId,
            sectionId: 'custom',
            sectionName: 'Landing Page Media',
            slotLabel: slotId,
            expectedType: 'any',
            recommendedCategory: 'General Website Media',
            defaultOrder: 99,
            aspectRatio: 'auto',
          };

        const base: SectionAssignmentRecord = existing || {
          slotId,
          sectionId: slotMeta.sectionId,
          sectionName: slotMeta.sectionName,
          slotLabel: slotMeta.slotLabel,
          expectedType: slotMeta.expectedType,
          recommendedCategory: slotMeta.recommendedCategory,
          assignedAssetId: '',
          publicId: '',
          secureUrl: '',
          posterUrl: '',
          resourceType: 'none',
          assetTitle: '',
          visible: true,
          displayOrder: slotMeta.defaultOrder,
          updatedByUid: cloudAdminUser?.uid || 'local_admin',
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };

        const nextRecord: SectionAssignmentRecord = {
          ...base,
          ...patch,
          slotId,
          updatedByUid: cloudAdminUser?.uid || base.updatedByUid || 'local_admin',
          updatedAt: Date.now(),
        };

        let nextPageSections = prev.pageSections;
        if (
          nextRecord.secureUrl &&
          nextRecord.visible !== false &&
          (slotId.startsWith('owner-highlight-') || slotId.startsWith('owner-brand-'))
        ) {
          const dismissToken = makeSection3DismissedSlotToken(slotId);
          nextPageSections = prev.pageSections.map((sec) =>
            sec.sectionId === 'the-problem' &&
            (sec.hiddenElements || []).includes(dismissToken)
              ? {
                  ...sec,
                  hiddenElements: sec.hiddenElements.filter(
                    (item) => item !== dismissToken
                  ),
                  updatedAt: Date.now(),
                }
              : sec
          );
        }

        return {
          ...prev,
          pageSections: nextPageSections,
          assignments: {
            ...prev.assignments,
            [slotId]: nextRecord,
          },
          updatedAt: Date.now(),
        };
      }, true);
    },
    [applyDraftMutation, cloudAdminUser?.uid]
  );

  const removeSlotMedia = useCallback(
    (slotId: string) => {
      if (!slotId) return;
      applyDraftMutation((prev) => {
        const now = Date.now();
        const isCanonicalSlot = LANDING_PAGE_MEDIA_SLOTS.some(
          (s) => s.slotId === slotId
        );
        const existing = prev.assignments[slotId];
        const nextAssignments = { ...prev.assignments };

        if (!isCanonicalSlot) {
          delete nextAssignments[slotId];
        } else {
          const slotMeta = LANDING_PAGE_MEDIA_SLOTS.find(
            (s) => s.slotId === slotId
          )!;
          nextAssignments[slotId] = {
            ...(existing || {
              slotId,
              sectionId: slotMeta.sectionId,
              sectionName: slotMeta.sectionName,
              slotLabel: slotMeta.slotLabel,
              expectedType: slotMeta.expectedType,
              recommendedCategory: slotMeta.recommendedCategory,
              displayOrder: slotMeta.defaultOrder,
              createdAt: now,
            }),
            slotId,
            assignedAssetId: '',
            publicId: '',
            secureUrl: '',
            posterUrl: '',
            resourceType: 'none',
            assetTitle: '',
            visible: false,
            updatedByUid: cloudAdminUser?.uid || existing?.updatedByUid || 'local_admin',
            updatedAt: now,
          };
        }

        const nextMediaSettings = { ...prev.mediaSettings };
        delete nextMediaSettings[slotId];

        let nextPageSections = prev.pageSections;
        if (slotId.startsWith('owner-highlight-') || slotId.startsWith('owner-brand-')) {
          const dismissToken = makeSection3DismissedSlotToken(slotId);
          nextPageSections = prev.pageSections.map((sec) => {
            if (sec.sectionId !== 'the-problem') return sec;
            const currentHidden = Array.isArray(sec.hiddenElements)
              ? sec.hiddenElements
              : [];
            const nextHidden = currentHidden.includes(dismissToken)
              ? currentHidden
              : [...currentHidden, dismissToken];
            const nextBlocks = sec.blocks.filter(
              (blk) => !(blk.s3Kind === 'slot-media' && blk.s3Key === slotId)
            );
            return {
              ...sec,
              hiddenElements: nextHidden,
              blocks: nextBlocks,
              updatedAt: now,
            };
          });
        }

        return {
          ...prev,
          assignments: nextAssignments,
          mediaSettings: nextMediaSettings,
          pageSections: nextPageSections,
          updatedAt: now,
        };
      }, true);
    },
    [applyDraftMutation, cloudAdminUser?.uid]
  );

  const addProofSlot = useCallback(
    (phase: ProofPhase): SectionSlotDefinition => {
      const currentAssignments = history.present.assignments;
      const newSlot = buildProofCardSlotDefinition(
        phase,
        LANDING_PAGE_MEDIA_SLOTS,
        currentAssignments
      );
      const now = Date.now();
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
        updatedByUid: cloudAdminUser?.uid || 'local_admin',
        createdAt: now,
        updatedAt: now,
      };

      applyDraftMutation(
        (prev) => ({
          ...prev,
          assignments: {
            ...prev.assignments,
            [newSlot.slotId]: initialRecord,
          },
          updatedAt: now,
        }),
        true
      );

      setSelectedMediaTarget({
        kind: 'assignment',
        slotId: newSlot.slotId,
        title: newSlot.slotLabel,
        expectedType: 'any',
        defaultAspect: 'auto',
      });
      refreshMediaLibrary();
      return newSlot;
    },
    [applyDraftMutation, cloudAdminUser?.uid, history.present.assignments, refreshMediaLibrary]
  );

  const updateMediaSettings = useCallback(
    (mediaKey: string, patch: Partial<MediaPresentationOverride>) => {
      applyDraftMutation((prev) => {
        const curr = prev.mediaSettings[mediaKey] || {};
        const merged: MediaPresentationOverride = { ...curr, ...patch };
        return {
          ...prev,
          mediaSettings: {
            ...prev.mediaSettings,
            [mediaKey]: merged,
          },
          updatedAt: Date.now(),
        };
      }, true);
    },
    [applyDraftMutation]
  );

  const uploadMediaFile = useCallback(
    async (params: {
      file: File;
      resourceType: 'image' | 'video';
      category?: MediaCategory;
      title?: string;
      onProgress?: (pct: number) => void;
    }): Promise<{ ok: boolean; asset?: MediaAssetRecord; error?: string }> => {
      const uploadToken = `up_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setActiveUploadsCount((c) => c + 1);

      try {
        // Snapshot File bytes immediately before any async work (prevents Chromium/Android NotReadableError)
        const safeFile = await snapshotBrowserFile(params.file);
        const idToken = cloudAdminUser
          ? await cloudAdminUser.getIdToken().catch(() => '')
          : '';

        let publicCloudNameOverride = '';
        let unsignedPresetOverride = '';
        try {
          const cfgRaw = window.localStorage.getItem(LOCAL_CLOUDINARY_CFG_KEY);
          if (cfgRaw) {
            const parsed = JSON.parse(cfgRaw) as {
              cloudName?: string;
              uploadPreset?: string;
            };
            publicCloudNameOverride = parsed.cloudName || '';
            unsignedPresetOverride = parsed.uploadPreset || '';
          }
        } catch {}

        const uploaded = await uploadMediaToCloudinary({
          file: safeFile,
          resourceType: params.resourceType,
          folder: 'weekly_ai_tools',
          idToken,
          cloudinaryStatus,
          publicCloudNameOverride,
          unsignedPresetOverride,
          onProgress: params.onProgress,
        });

        const assetId = `asset_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const cleanTitle = (
          params.title?.trim() ||
          safeFile.name.replace(/\.[^/.]+$/, '') ||
          uploaded.public_id.split('/').pop() ||
          'Uploaded Media'
        ).slice(0, 160);

        const newAsset: MediaAssetRecord = {
          id: assetId,
          publicId: uploaded.public_id.slice(0, 300),
          secureUrl: uploaded.secure_url.slice(0, 1000),
          resourceType: uploaded.resource_type,
          format: (uploaded.format || 'file').slice(0, 24),
          category: params.category || 'General Website Media',
          title: cleanTitle,
          altText: cleanTitle,
          width: Math.min(20000, Math.max(0, uploaded.width || 0)),
          height: Math.min(20000, Math.max(0, uploaded.height || 0)),
          bytes: Math.min(500000000, Math.max(0, uploaded.bytes || safeFile.size || 0)),
          uploadedByUid: cloudAdminUser?.uid || 'local_admin',
          isPublic: true,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };

        setMediaLibraryAssets((prev) => {
          const next = [newAsset, ...prev];
          try {
            window.localStorage.setItem(
              LOCAL_ASSETS_STORAGE_KEY,
              JSON.stringify(next)
            );
          } catch {}
          return next;
        });

        if (cloudAdminUser) {
          try {
            const [{ doc, serverTimestamp, setDoc }, { db }] = await Promise.all([
              import('firebase/firestore'),
              import('../firebase'),
            ]);
            await setDoc(doc(db, 'mediaAssets', newAsset.id), {
              ...newAsset,
              uploadedByUid: cloudAdminUser.uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            console.warn('Firestore mediaAssets registration warning:', err);
          }
        }

        return { ok: true, asset: newAsset };
      } catch (err) {
        setFailedUploadIds((prev) => [...prev, uploadToken]);
        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : 'Upload failed. Existing website media was kept intact.',
        };
      } finally {
        setActiveUploadsCount((c) => Math.max(0, c - 1));
      }
    },
    [cloudinaryStatus, cloudAdminUser]
  );

  const dismissFailedUploads = useCallback(() => {
    setFailedUploadIds([]);
  }, []);

  const saveDraft = useCallback(async (): Promise<boolean> => {
    if (!isAdminEligible) return false;
    setIsSavingDraft(true);
    try {
      const headers = await getAdminHeaders();
      const res = await fetch('/api/visual-editor/draft', {
        method: 'POST',
        headers,
        body: JSON.stringify(history.present),
      });
      if (!res.ok) {
        const errJson = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        setStatusNotice({
          type: 'error',
          text: errJson?.error || 'Could not save draft right now.',
        });
        return false;
      }

      try {
        window.localStorage.setItem(
          VISUAL_EDITOR_DRAFT_LOCAL_KEY,
          JSON.stringify(history.present)
        );
      } catch {}

      if (cloudAdminUser) {
        try {
          const [{ doc, getDoc, serverTimestamp, setDoc }, { db }] =
            await Promise.all([
              import('firebase/firestore'),
              import('../firebase'),
            ]);
          const draftRef = doc(db, 'visualEditorDocs', VISUAL_EDITOR_DRAFT_DOC_ID);
          const snap = await getDoc(draftRef);
          const payload = {
            docId: VISUAL_EDITOR_DRAFT_DOC_ID,
            textStyles: history.present.textStyles,
            mediaSettings: history.present.mediaSettings,
            draftSnapshot: history.present,
            isPublic: false,
            updatedByUid: cloudAdminUser.uid,
            updatedAt: serverTimestamp(),
            ...(snap.exists() ? {} : { createdAt: serverTimestamp() }),
          };
          await setDoc(draftRef, payload, { merge: true });
        } catch {}
      }

      setHasSavedServerDraft(true);
      setStatusNotice({
        type: 'success',
        text: 'Draft saved safely. Public visitors do not see draft changes until you Publish.',
      });
      return true;
    } finally {
      setIsSavingDraft(false);
    }
  }, [cloudAdminUser, getAdminHeaders, history.present, isAdminEligible]);

  const discardChanges = useCallback(async () => {
    if (!isAdminEligible) return;
    try {
      const headers = await getAdminHeaders();
      await fetch('/api/visual-editor/draft', {
        method: 'DELETE',
        headers,
      }).catch(() => {});
      try {
        window.localStorage.removeItem(VISUAL_EDITOR_DRAFT_LOCAL_KEY);
      } catch {}
      if (cloudAdminUser) {
        try {
          const [{ deleteDoc, doc }, { db }] = await Promise.all([
            import('firebase/firestore'),
            import('../firebase'),
          ]);
          await deleteDoc(
            doc(db, 'visualEditorDocs', VISUAL_EDITOR_DRAFT_DOC_ID)
          ).catch(() => {});
        } catch {}
      }
    } finally {
      setHistory(createHistoryStack(cloneSnapshot(liveSnapshotRef.current)));
      setHasUnsavedChanges(false);
      setHasSavedServerDraft(false);
      setFailedUploadIds([]);
      setSelectedTextId(null);
      setSelectedMediaTarget(null);
      setStatusNotice({
        type: 'info',
        text: 'Discarded unsaved edits and restored the live published page.',
      });
    }
  }, [cloudAdminUser, getAdminHeaders, isAdminEligible]);

  const commitSnapshotPublish = useCallback(
    async (opts: { silent: boolean }): Promise<{
      ok: boolean;
      error?: string;
    }> => {
      if (!isAdminEligible) {
        return { ok: false, error: 'Administrator authentication required.' };
      }

      const preflight = canPublishVisualDraft({
        activeUploadsCount,
        failedUploadCount: failedUploadIds.length,
      });
      if (!preflight.allowed) {
        if (!opts.silent) {
          setStatusNotice({
            type: 'error',
            text: preflight.reason || 'Upload pending.',
          });
        }
        return { ok: false, error: preflight.reason };
      }

      if (publishInFlightRef.current) {
        pendingRePublishRef.current = true;
        return { ok: true };
      }

      publishInFlightRef.current = true;
      const targetRevision = draftRevisionRef.current;
      if (opts.silent) {
        setAutoPublishState('saving');
      } else {
        setIsPublishing(true);
      }

      try {
        const headers = await getAdminHeaders();
        const snapshot = history.present;
        const cleanOverrides = sanitizeLandingCopyOverrides(
          snapshot.copyOverrides
        );
        const cleanMeta = sanitizeVisualEditorMeta({
          textStyles: snapshot.textStyles,
          mediaSettings: snapshot.mediaSettings,
          updatedAt: Date.now(),
        });
        const cleanSections = resolvePageSections(snapshot.pageSections);
        const cleanSection2 = sanitizeSection2SalesLetterDocument(
          snapshot.section2SalesLetter
        );
        const deletedSlotIds = Array.from(
          new Set([
            ...Object.keys(liveSnapshotRef.current.assignments).filter(
              (id) => !snapshot.assignments[id]
            ),
            ...Object.entries(snapshot.assignments)
              .filter(
                ([, rec]) =>
                  rec &&
                  (rec.visible === false ||
                    !rec.secureUrl ||
                    rec.resourceType === 'none')
              )
              .map(([id]) => id),
          ])
        );

        const res = await fetch('/api/visual-editor/publish', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            copyOverrides: cleanOverrides,
            textStyles: cleanMeta.textStyles,
            mediaSettings: cleanMeta.mediaSettings,
            pageSections: cleanSections,
            section2SalesLetter: cleanSection2,
            assignments: snapshot.assignments,
            deletedSlotIds,
          }),
        });

        const json = (await res.json().catch(() => null)) as {
          error?: string;
          updatedAt?: number;
          landingCopy?: { overrides: LandingCopyOverrides; updatedAt: number };
          pageLayout?: { sections: PageSectionConfig[]; updatedAt: number };
          section2SalesLetter?: Section2SalesLetterDocument;
          visualEditorMeta?: VisualEditorMeta;
          assignments?: Record<string, SectionAssignmentRecord>;
        } | null;

        if (!res.ok || !json) {
          const msg =
            json?.error || 'Could not publish changes. Please try again.';
          if (opts.silent) {
            setAutoPublishState('error');
          } else {
            setStatusNotice({ type: 'error', text: msg });
          }
          return { ok: false, error: msg };
        }

        const publishedAt = json.updatedAt || Date.now();
        const committedCopy = json.landingCopy?.overrides || cleanOverrides;
        const committedSections = json.pageLayout?.sections || cleanSections;
        const committedSection2 =
          json.section2SalesLetter || { ...cleanSection2, updatedAt: publishedAt };
        const committedMeta = json.visualEditorMeta || {
          ...cleanMeta,
          updatedAt: publishedAt,
        };
        const committedAssignments = snapshot.assignments;

        // Sync Firestore when authenticated as verified cloud admin
        if (cloudAdminUser) {
          try {
            const [
              { deleteDoc, doc, getDoc, serverTimestamp, setDoc },
              { db },
            ] = await Promise.all([
              import('firebase/firestore'),
              import('../firebase'),
            ]);

            const pubRef = doc(
              db,
              'visualEditorDocs',
              VISUAL_EDITOR_PUBLISHED_DOC_ID
            );
            const pubSnap = await getDoc(pubRef);
            await setDoc(
              pubRef,
              {
                docId: VISUAL_EDITOR_PUBLISHED_DOC_ID,
                textStyles: committedMeta.textStyles,
                mediaSettings: committedMeta.mediaSettings,
                isPublic: true,
                updatedByUid: cloudAdminUser.uid,
                updatedAt: serverTimestamp(),
                ...(pubSnap.exists() ? {} : { createdAt: serverTimestamp() }),
              },
              { merge: true }
            );
            await deleteDoc(
              doc(db, 'visualEditorDocs', VISUAL_EDITOR_DRAFT_DOC_ID)
            ).catch(() => {});

            const allCopyKeys = new Set([
              ...Object.keys(liveSnapshotRef.current.copyOverrides),
              ...Object.keys(committedCopy),
            ]);
            for (const key of allCopyKeys) {
              const val = committedCopy[key];
              const prevVal = liveSnapshotRef.current.copyOverrides[key];
              if (val === prevVal) continue;
              const ref = doc(db, 'landingCopyOverrides', key);
              if (val === undefined) {
                await deleteDoc(ref).catch(() => {});
              } else {
                const def = getLandingCopyFieldDef(key);
                if (!def) continue;
                const existingSnap = await getDoc(ref);
                await setDoc(ref, {
                  fieldKey: key,
                  sectionId: def.sectionId,
                  value: val,
                  isPublic: true,
                  updatedByUid: cloudAdminUser.uid,
                  updatedAt: serverTimestamp(),
                  ...(existingSnap.exists()
                    ? {}
                    : { createdAt: serverTimestamp() }),
                });
              }
            }

            const s2Ref = doc(
              db,
              'salesLetterDocuments',
              SECTION2_SALES_LETTER_DOC_ID
            );
            const s2Snap = await getDoc(s2Ref);
            await setDoc(s2Ref, {
              docId: SECTION2_SALES_LETTER_DOC_ID,
              kicker: committedSection2.kicker,
              blocks: committedSection2.blocks,
              isPublic: true,
              updatedByUid: cloudAdminUser.uid,
              updatedAt: serverTimestamp(),
              ...(s2Snap.exists() ? {} : { createdAt: serverTimestamp() }),
            });

            for (const sec of committedSections) {
              const secRef = doc(db, 'pageBuilderSections', sec.sectionId);
              const secSnap = await getDoc(secRef);
              await setDoc(secRef, {
                sectionId: sec.sectionId,
                kind: sec.kind,
                title: sec.title,
                anchorLabel: sec.anchorLabel || sec.title,
                order: sec.order,
                visible: sec.visible,
                isPublic: true,
                padding: sec.padding,
                palette: sec.palette,
                hiddenElements: sec.hiddenElements,
                blocks: sec.blocks,
                updatedByUid: cloudAdminUser.uid,
                updatedAt: serverTimestamp(),
                ...(secSnap.exists() ? {} : { createdAt: serverTimestamp() }),
              });
            }

            for (const delId of deletedSlotIds) {
              if (!committedAssignments[delId]) {
                await deleteDoc(doc(db, 'sectionAssignments', delId)).catch(
                  () => {}
                );
              }
            }
            for (const [slotId, rec] of Object.entries(committedAssignments)) {
              const prevRec = liveSnapshotRef.current.assignments[slotId];
              if (JSON.stringify(rec) === JSON.stringify(prevRec)) continue;
              const slotRef = doc(db, 'sectionAssignments', slotId);
              const slotSnap = await getDoc(slotRef);
              await setDoc(slotRef, {
                slotId: rec.slotId,
                sectionId: rec.sectionId,
                sectionName: rec.sectionName,
                slotLabel: rec.slotLabel,
                expectedType: rec.expectedType,
                recommendedCategory: rec.recommendedCategory,
                assignedAssetId: rec.assignedAssetId || '',
                publicId: rec.publicId || '',
                secureUrl: rec.secureUrl || '',
                posterUrl: rec.posterUrl || '',
                resourceType: rec.resourceType || 'none',
                assetTitle: rec.assetTitle || '',
                visible: rec.visible !== false,
                displayOrder: rec.displayOrder ?? 1,
                ...(rec.focalPosition
                  ? { focalPosition: rec.focalPosition }
                  : {}),
                ...(rec.objectFit ? { objectFit: rec.objectFit } : {}),
                ...(rec.altText !== undefined ? { altText: rec.altText } : {}),
                updatedByUid: cloudAdminUser.uid,
                updatedAt: serverTimestamp(),
                ...(slotSnap.exists() ? {} : { createdAt: serverTimestamp() }),
              });
            }
          } catch (fsErr) {
            console.warn('Firestore publish sync warning:', fsErr);
          }
        }

        // Sync localStorage & notify public hooks
        try {
          window.localStorage.setItem(
            LANDING_COPY_STORAGE_KEY,
            JSON.stringify({ overrides: committedCopy, updatedAt: publishedAt })
          );
          window.dispatchEvent(new CustomEvent(LANDING_COPY_UPDATED_EVENT));

          saveLocalPageLayoutPayload({
            sections: committedSections,
            updatedAt: publishedAt,
          });
          window.dispatchEvent(new CustomEvent(PAGE_LAYOUT_UPDATED_EVENT));

          saveLocalSection2SalesLetter(committedSection2);

          window.localStorage.setItem(
            LOCAL_ASSIGNMENTS_STORAGE_KEY,
            JSON.stringify(committedAssignments)
          );
          try {
            const cachedPublicRaw = window.localStorage.getItem(
              PUBLIC_ASSIGNMENTS_CACHE_KEY
            );
            const cachedPublic: Record<string, SectionAssignmentRecord> =
              cachedPublicRaw ? JSON.parse(cachedPublicRaw) : {};
            for (const delId of deletedSlotIds) {
              delete cachedPublic[delId];
            }
            for (const [slotId, rec] of Object.entries(committedAssignments)) {
              if (
                rec &&
                rec.visible !== false &&
                rec.secureUrl &&
                rec.resourceType !== 'none'
              ) {
                cachedPublic[slotId] = rec;
              } else {
                delete cachedPublic[slotId];
              }
            }
            window.localStorage.setItem(
              PUBLIC_ASSIGNMENTS_CACHE_KEY,
              JSON.stringify(cachedPublic)
            );
          } catch {}

          try {
            const rawDeleted = window.localStorage.getItem(
              LOCAL_DELETED_SLOTS_KEY
            );
            const deletedMap: Record<string, number> = rawDeleted
              ? JSON.parse(rawDeleted)
              : {};
            for (const delId of deletedSlotIds) {
              deletedMap[delId] = publishedAt;
            }
            for (const [slotId, rec] of Object.entries(committedAssignments)) {
              if (
                rec &&
                rec.visible !== false &&
                rec.secureUrl &&
                rec.resourceType !== 'none'
              ) {
                delete deletedMap[slotId];
              }
            }
            window.localStorage.setItem(
              LOCAL_DELETED_SLOTS_KEY,
              JSON.stringify(deletedMap)
            );
          } catch {}

          window.dispatchEvent(
            new CustomEvent('weekly-ai-tools-assignments-updated', {
              detail: { deletedSlotIds },
            })
          );

          window.localStorage.setItem(
            VISUAL_EDITOR_PUBLISHED_LOCAL_KEY,
            JSON.stringify(committedMeta)
          );
          window.localStorage.removeItem(VISUAL_EDITOR_DRAFT_LOCAL_KEY);
          window.dispatchEvent(new CustomEvent(VISUAL_EDITOR_UPDATED_EVENT));
        } catch {}

        // Prevent liveSnapshot sync effect from wiping undo history or cursor focus
        skipNextLiveSyncRef.current = true;
        onCommitPublished({
          copyOverrides: committedCopy,
          pageSections: committedSections,
          section2SalesLetter: committedSection2,
          assignments: committedAssignments,
          visualMeta: committedMeta,
        });

        lastPublishedRevisionRef.current = targetRevision;
        lastPublishedMediaHashRef.current = JSON.stringify({
          assignments: committedAssignments,
          mediaSettings: committedMeta.mediaSettings,
        });

        const noNewerLocalEdits = draftRevisionRef.current === targetRevision;
        if (!opts.silent) {
          const publishedSnapshot: VisualEditorDraftSnapshot = {
            copyOverrides: committedCopy,
            textStyles: committedMeta.textStyles,
            pageSections: committedSections,
            section2SalesLetter: committedSection2,
            assignments: committedAssignments,
            mediaSettings: committedMeta.mediaSettings,
            updatedAt: publishedAt,
          };
          setHistory(createHistoryStack(cloneSnapshot(publishedSnapshot)));
          setStatusNotice({
            type: 'success',
            text: 'All edits published live to the website.',
          });
        }

        if (noNewerLocalEdits) {
          setHasUnsavedChanges(false);
          setHasSavedServerDraft(false);
        }
        setAutoPublishState('saved');
        return { ok: true };
      } catch {
        if (opts.silent) {
          setAutoPublishState('error');
        }
        return { ok: false, error: 'Could not publish changes.' };
      } finally {
        publishInFlightRef.current = false;
        if (!opts.silent) {
          setIsPublishing(false);
        }
        if (
          pendingRePublishRef.current &&
          draftRevisionRef.current > lastPublishedRevisionRef.current
        ) {
          pendingRePublishRef.current = false;
          setAutoPublishTick((t) => t + 1);
        }
      }
    },
    [
      activeUploadsCount,
      cloudAdminUser,
      failedUploadIds.length,
      getAdminHeaders,
      history.present,
      isAdminEligible,
      onCommitPublished,
    ]
  );

  const saveAndPublish = useCallback(
    () => commitSnapshotPublish({ silent: false }),
    [commitSnapshotPublish]
  );

  // Automatic immediate live publishing: ~150ms when adding/updating images, ~900ms while typing text
  useEffect(() => {
    if (
      !isAdminEligible ||
      !isEditMode ||
      !hasUnsavedChanges ||
      activeUploadsCount > 0 ||
      failedUploadIds.length > 0 ||
      isPublishing
    ) {
      return;
    }

    const mediaHash = JSON.stringify({
      assignments: history.present.assignments,
      mediaSettings: history.present.mediaSettings,
    });
    const mediaChanged =
      lastPublishedMediaHashRef.current !== '' &&
      mediaHash !== lastPublishedMediaHashRef.current;

    // Seed initial baseline without firing on initial mount
    if (lastPublishedMediaHashRef.current === '') {
      lastPublishedMediaHashRef.current = JSON.stringify({
        assignments: liveSnapshotRef.current.assignments,
        mediaSettings: liveSnapshotRef.current.mediaSettings,
      });
    }

    const delayMs = mediaChanged ? 150 : 900;
    const timer = window.setTimeout(() => {
      void commitSnapshotPublish({ silent: true });
    }, delayMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [
    isAdminEligible,
    isEditMode,
    hasUnsavedChanges,
    activeUploadsCount,
    failedUploadIds.length,
    isPublishing,
    history.present,
    autoPublishTick,
    commitSnapshotPublish,
  ]);

  const isActivelyEditing = isAdminEligible && isEditMode && !isPreviewMode;
  const isWritingFocused = isActivelyEditing && Boolean(selectedTextId);

  const value = useMemo<VisualEditorContextValue>(
    () => ({
      isAdminEligible,
      isAuthorizedCloudAdmin,
      isEditMode,
      isPreviewMode,
      isActivelyEditing,
      hasUnsavedChanges,
      hasSavedServerDraft,
      canUndo: history.past.length > 0,
      canRedo: history.future.length > 0,
      isSavingDraft,
      isPublishing,
      autoPublishState,
      isWritingFocused,
      activeUploadsCount,
      failedUploadCount: failedUploadIds.length,
      statusNotice,
      clearStatusNotice: () => setStatusNotice(null),

      draft,
      activeCopyOverrides: isEditMode ? draft.copyOverrides : liveCopyOverrides,
      activeTextStyles: isEditMode ? draft.textStyles : liveVisualMeta.textStyles,
      activePageSections: isEditMode ? draft.pageSections : livePageSections,
      activeSection2SalesLetter: isEditMode
        ? draft.section2SalesLetter
        : liveSection2SalesLetter,
      activeAssignments: isEditMode ? draft.assignments : liveAssignments,
      activeMediaSettings: isEditMode
        ? draft.mediaSettings
        : liveVisualMeta.mediaSettings,

      selectedTextId,
      setSelectedTextId,
      selectedSectionId,
      setSelectedSectionId,
      selectedMediaTarget,
      openMediaInspector: (target) => {
        setSelectedMediaTarget(target);
        refreshMediaLibrary();
      },
      closeMediaInspector: () => setSelectedMediaTarget(null),
      cropTarget,
      openCropModal: (target) => setCropTarget(target),
      closeCropModal: () => setCropTarget(null),

      enterEditMode,
      exitEditMode,
      togglePreviewMode,
      undo,
      redo,
      saveDraft,
      discardChanges,
      saveAndPublish,

      updateCopyField,
      updateTextStyle,
      commitSnapshotToHistory,

      addInlineParagraphBlock,
      insertInlineMediaAndInspect,
      splitPageBlockAndInsertMediaAtCursor,
      insertBuiltInInlineMediaAtCursor,
      removeInlineMedia,
      insertInlineSpacer,
      insertPageBlock,
      updatePageBlock,
      movePageBlock,
      reorderPageBlocks,
      duplicatePageBlock,
      deletePageBlock,
      addCustomSection,
      moveSection,
      reorderSections,
      updateSectionConfig,
      toggleSectionElement,
      removeCustomSection,

      updateSection2Document,
      applyDraftChange: applyDraftMutation,

      updateSlotAssignment,
      removeSlotMedia,
      addProofSlot,
      updateMediaSettings,

      mediaLibraryAssets,
      loadingLibrary,
      refreshMediaLibrary,
      uploadMediaFile,
      dismissFailedUploads,
    }),
    [
      isAdminEligible,
      isAuthorizedCloudAdmin,
      isEditMode,
      isPreviewMode,
      isActivelyEditing,
      hasUnsavedChanges,
      hasSavedServerDraft,
      history.past.length,
      history.future.length,
      isSavingDraft,
      isPublishing,
      autoPublishState,
      isWritingFocused,
      activeUploadsCount,
      failedUploadIds.length,
      statusNotice,
      draft,
      liveCopyOverrides,
      liveVisualMeta.textStyles,
      liveVisualMeta.mediaSettings,
      livePageSections,
      liveSection2SalesLetter,
      liveAssignments,
      selectedTextId,
      selectedSectionId,
      selectedMediaTarget,
      cropTarget,
      enterEditMode,
      exitEditMode,
      togglePreviewMode,
      undo,
      redo,
      saveDraft,
      discardChanges,
      saveAndPublish,
      updateCopyField,
      updateTextStyle,
      commitSnapshotToHistory,
      addInlineParagraphBlock,
      insertInlineMediaAndInspect,
      splitPageBlockAndInsertMediaAtCursor,
      insertBuiltInInlineMediaAtCursor,
      removeInlineMedia,
      insertInlineSpacer,
      insertPageBlock,
      updatePageBlock,
      movePageBlock,
      reorderPageBlocks,
      duplicatePageBlock,
      deletePageBlock,
      addCustomSection,
      moveSection,
      reorderSections,
      updateSectionConfig,
      toggleSectionElement,
      removeCustomSection,
      updateSection2Document,
      applyDraftMutation,
      updateSlotAssignment,
      removeSlotMedia,
      addProofSlot,
      updateMediaSettings,
      mediaLibraryAssets,
      loadingLibrary,
      refreshMediaLibrary,
      uploadMediaFile,
      dismissFailedUploads,
    ]
  );

  return (
    <VisualEditorContext.Provider value={value}>
      {children}
    </VisualEditorContext.Provider>
  );
};

export function useOptionalVisualEditor(): VisualEditorContextValue | null {
  return useContext(VisualEditorContext);
}

export function useVisualEditor(): VisualEditorContextValue {
  const ctx = useContext(VisualEditorContext);
  if (!ctx) {
    throw new Error('useVisualEditor must be used inside VisualEditorProvider.');
  }
  return ctx;
}
