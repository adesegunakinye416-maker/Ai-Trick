import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Eye,
  EyeOff,
  Film,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Upload,
  X,
} from 'lucide-react';
import {
  MediaAssetRecord,
  MediaFocalPosition,
  MediaObjectFit,
  SectionAssignmentRecord,
  formatBytes,
  formatUploadDate,
  getOptimizedCloudinaryUrl,
  getCloudinaryVideoPosterUrl,
  parseCloudinaryCropFromUrl,
} from '../utils/mediaLibrary';
import {
  DefaultAssetKey,
  FOCAL_POSITION_OPTIONS,
  OBJECT_FIT_OPTIONS,
  SlotMediaStatus,
  WEBSITE_MEDIA_SECTIONS,
  WebsiteMediaSlotSpec,
  WebsiteSectionKey,
  buildWebsiteMediaSlots,
  computeSlotMediaStatus,
  filterWebsiteMediaSlots,
  isAssetReferencedElsewhere,
  resolveSlotPresentation,
  validateMediaUploadFile,
} from '../utils/websiteMediaManager';
import { snapshotBrowserFile } from '../utils/cloudinaryUploadClient';

import aiVideoWorldImg from '../assets/images/ai_video_world_1080.webp';
import aiImagePortraitImg from '../assets/images/ai_image_portrait_800.webp';
import aiAnimatedCharacterImg from '../assets/images/ai_animated_character_800.webp';
import aiLuxuryAdvertisementImg from '../assets/images/ai_luxury_advertisement_1080.webp';

const DEFAULT_ASSET_URLS: Record<DefaultAssetKey, string> = {
  'hero-video':
    'https://res.cloudinary.com/militotech/video/upload/v1775935147/AI_Runway_Video_ypt04f.mp4',
  'solution-video': aiVideoWorldImg,
  'solution-image': aiImagePortraitImg,
  'solution-animation': aiAnimatedCharacterImg,
  'solution-advertisement': aiLuxuryAdvertisementImg,
};

export interface WebsiteMediaManagerProps {
  assets: MediaAssetRecord[];
  assignments: Record<string, SectionAssignmentRecord>;
  cloudinaryConfigured: boolean;
  cloudName?: string | null;
  onUploadAndReplaceSlot: (
    slotSpec: WebsiteMediaSlotSpec,
    file: File,
    options: {
      altText: string;
      focalPosition: MediaFocalPosition;
      objectFit: MediaObjectFit;
      visible: boolean;
      onProgress: (percent: number) => void;
    }
  ) => Promise<{ ok: boolean; error?: string; assetTitle?: string }>;
  onAssignExistingAssetToSlot: (
    slotSpec: WebsiteMediaSlotSpec,
    asset: MediaAssetRecord,
    options: {
      altText: string;
      focalPosition: MediaFocalPosition;
      objectFit: MediaObjectFit;
      visible: boolean;
    }
  ) => Promise<{ ok: boolean; error?: string }>;
  onSaveSlotPresentation: (
    slotSpec: WebsiteMediaSlotSpec,
    settings: {
      focalPosition: MediaFocalPosition;
      objectFit: MediaObjectFit;
      altText: string;
      visible: boolean;
    }
  ) => Promise<{ ok: boolean; error?: string }>;
  onRestoreSlotDefault: (
    slotSpec: WebsiteMediaSlotSpec,
    deleteUnusedRemoteAsset: boolean
  ) => Promise<{ ok: boolean; error?: string }>;
  onAddProofDynamicSlot: (
    group: 'proof-feedback' | 'proof-creation' | 'proof-screenshot'
  ) => void;
  onNavigatePublic: () => void;
}

interface SlotPreviewData {
  url: string;
  posterUrl?: string;
  resourceType: 'image' | 'video' | 'none';
  isDefault: boolean;
}

function resolveSlotPreviewMedia(
  slot: WebsiteMediaSlotSpec,
  assignment?: SectionAssignmentRecord | null,
  fallbackAssignment?: SectionAssignmentRecord | null
): SlotPreviewData {
  const effectiveAssignment =
    assignment &&
    assignment.assignedAssetId &&
    assignment.secureUrl &&
    assignment.resourceType !== 'none'
      ? assignment
      : fallbackAssignment &&
        fallbackAssignment.visible !== false &&
        fallbackAssignment.assignedAssetId &&
        fallbackAssignment.secureUrl &&
        fallbackAssignment.resourceType !== 'none'
      ? fallbackAssignment
      : null;

  if (effectiveAssignment) {
    const isVideo = effectiveAssignment.resourceType === 'video';
    const posterUrl = isVideo
      ? getCloudinaryVideoPosterUrl(effectiveAssignment.secureUrl, {
          width: 640,
        }) || undefined
      : undefined;
    const optimized = isVideo
      ? getOptimizedCloudinaryUrl(effectiveAssignment.secureUrl, {
          width: 960,
          quality: 'auto:eco',
        }) || effectiveAssignment.secureUrl
      : getOptimizedCloudinaryUrl(effectiveAssignment.secureUrl, {
          width: 640,
        }) || effectiveAssignment.secureUrl;
    return {
      url: optimized,
      posterUrl,
      resourceType: effectiveAssignment.resourceType,
      isDefault: effectiveAssignment !== assignment,
    };
  }

  if (slot.defaultAssetKey) {
    const defaultUrl = DEFAULT_ASSET_URLS[slot.defaultAssetKey];
    const defaultType = slot.defaultMediaType || 'image';
    return {
      url: defaultUrl,
      posterUrl:
        defaultType === 'video'
          ? getCloudinaryVideoPosterUrl(defaultUrl, { width: 640 }) || undefined
          : undefined,
      resourceType: defaultType,
      isDefault: true,
    };
  }

  if (slot.defaultMediaUrl) {
    const defaultType = slot.defaultMediaType || 'image';
    return {
      url: slot.defaultMediaUrl,
      posterUrl:
        defaultType === 'video'
          ? getCloudinaryVideoPosterUrl(slot.defaultMediaUrl, { width: 640 }) ||
            undefined
          : undefined,
      resourceType: defaultType,
      isDefault: true,
    };
  }

  return {
    url: '',
    resourceType: 'none',
    isDefault: false,
  };
}

interface SlotThumbnailProps {
  slot: WebsiteMediaSlotSpec;
  assignment?: SectionAssignmentRecord | null;
  fallbackAssignment?: SectionAssignmentRecord | null;
  aspectClass?: string;
}

const SlotThumbnailPreview: React.FC<SlotThumbnailProps> = ({
  slot,
  assignment,
  fallbackAssignment,
  aspectClass = 'aspect-[16/10]',
}) => {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const preview = resolveSlotPreviewMedia(slot, assignment, fallbackAssignment);
  const presentation = resolveSlotPresentation(assignment || fallbackAssignment, {
    focalPosition: slot.defaultFocalPosition,
    objectFit: slot.defaultObjectFit,
    altText: slot.defaultAltText,
  });

  useEffect(() => {
    setFailedUrl(null);
  }, [preview.url]);

  const thumbSrc =
    preview.resourceType === 'video' && preview.posterUrl
      ? preview.posterUrl
      : preview.url;
  const renderAsVideo =
    preview.resourceType === 'video' && !preview.posterUrl;
  const canRender = Boolean(thumbSrc && failedUrl !== thumbSrc);

  if (canRender) {
    const crop =
      !renderAsVideo && thumbSrc
        ? parseCloudinaryCropFromUrl(preview.url || thumbSrc)
        : null;
    return (
      <div
        style={crop ? { aspectRatio: `${crop.width} / ${crop.height}` } : undefined}
        className={`relative w-full overflow-hidden rounded-xl bg-[#0C0E1B] border border-[#F5F6F8]/10 ${
          crop || !renderAsVideo ? '' : aspectClass
        }`}
      >
        {renderAsVideo ? (
          <video
            src={thumbSrc}
            muted
            playsInline
            preload="none"
            onError={() => setFailedUrl(thumbSrc)}
            className={`h-full w-full ${presentation.fitClass} ${presentation.focalClass}`}
          />
        ) : (
          <img
            src={thumbSrc}
            alt={presentation.altText}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setFailedUrl(thumbSrc)}
            className={
              crop
                ? `h-full w-full object-cover ${presentation.focalClass}`
                : `w-full h-auto max-h-[300px] object-contain ${presentation.focalClass}`
            }
          />
        )}

        {preview.resourceType === 'video' && (
          <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-md bg-[#0C0E1B]/85 border border-[#F5F6F8]/15 px-2 py-0.5 text-[10px] font-mono-num font-bold uppercase text-[#C8F542]">
            <Film className="w-3 h-3" aria-hidden="true" />
            Video
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      className={`relative w-full overflow-hidden rounded-xl bg-[#0C0E1B] border border-dashed border-[#F5F6F8]/18 flex flex-col items-center justify-center p-4 text-center ${aspectClass}`}
    >
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#161A2E] border border-[#F5F6F8]/12 text-[#9BA3B8]">
        {slot.expectedType === 'video' || preview.resourceType === 'video' ? (
          <Film className="w-4 h-4" aria-hidden="true" />
        ) : (
          <ImageIcon className="w-4 h-4" aria-hidden="true" />
        )}
      </div>
      <p className="mt-2 text-xs font-semibold text-[#F5F6F8]/80">
        {preview.isDefault && failedUrl
          ? 'Default preview unavailable — upload replacement'
          : 'No Custom Visual Uploaded'}
      </p>
      <p className="mt-0.5 text-[11px] font-mono-num text-[#9BA3B8]">
        Ratio {slot.aspectRatio}
      </p>
    </div>
  );
};

export const WebsiteMediaManager: React.FC<WebsiteMediaManagerProps> = ({
  assets,
  assignments,
  cloudinaryConfigured,
  cloudName,
  onUploadAndReplaceSlot,
  onAssignExistingAssetToSlot,
  onSaveSlotPresentation,
  onRestoreSlotDefault,
  onAddProofDynamicSlot,
  onNavigatePublic,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSectionFilter, setActiveSectionFilter] = useState<
    WebsiteSectionKey | 'all'
  >('all');
  const [activeStatusFilter, setActiveStatusFilter] = useState<
    SlotMediaStatus | 'all'
  >('all');
  const [collapsedSections, setCollapsedSections] = useState<
    Record<string, boolean>
  >({});

  // Local feedback banner inside Website Media Manager
  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: 'success' | 'error';
    text: string;
    showViewPublic?: boolean;
  } | null>(null);

  // Preview modal state
  const [previewSlot, setPreviewSlot] = useState<WebsiteMediaSlotSpec | null>(
    null
  );

  // Replace / Upload modal state
  const [replaceModalSlot, setReplaceModalSlot] =
    useState<WebsiteMediaSlotSpec | null>(null);
  const [replaceMode, setReplaceMode] = useState<'upload' | 'library'>('upload');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedFilePreviewUrl, setSelectedFilePreviewUrl] = useState<
    string | null
  >(null);
  const [selectedFileResourceType, setSelectedFileResourceType] = useState<
    'image' | 'video'
  >('image');
  const [selectedFileDimensions, setSelectedFileDimensions] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [selectedLibraryAssetId, setSelectedLibraryAssetId] = useState('');
  const [libraryTypeFilter, setLibraryTypeFilter] = useState<
    'all' | 'image' | 'video'
  >('all');
  const [replaceAltText, setReplaceAltText] = useState('');
  const [replaceFocalPosition, setReplaceFocalPosition] =
    useState<MediaFocalPosition>('center');
  const [replaceObjectFit, setReplaceObjectFit] =
    useState<MediaObjectFit>('cover');
  const [replaceVisible, setReplaceVisible] = useState(true);
  const [replaceValidationError, setReplaceValidationError] = useState<
    string | null
  >(null);
  const [isDraggingReplace, setIsDraggingReplace] = useState(false);
  const [isPreparingFile, setIsPreparingFile] = useState(false);
  const [isUploadingReplace, setIsUploadingReplace] = useState(false);
  const [replaceProgress, setReplaceProgress] = useState<number>(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const filePrepSeqRef = useRef(0);

  // Presentation Settings modal state
  const [settingsModalSlot, setSettingsModalSlot] =
    useState<WebsiteMediaSlotSpec | null>(null);
  const [settingsFocalPosition, setSettingsFocalPosition] =
    useState<MediaFocalPosition>('center');
  const [settingsObjectFit, setSettingsObjectFit] =
    useState<MediaObjectFit>('cover');
  const [settingsAltText, setSettingsAltText] = useState('');
  const [settingsVisible, setSettingsVisible] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);

  // Restore Default confirmation modal state
  const [restoreModalSlot, setRestoreModalSlot] =
    useState<WebsiteMediaSlotSpec | null>(null);
  const [deleteUnusedRemoteOnRestore, setDeleteUnusedRemoteOnRestore] =
    useState(false);
  const [restoringSlot, setRestoringSlot] = useState(false);

  const allSlots = useMemo(
    () => buildWebsiteMediaSlots(assignments),
    [assignments]
  );

  const filteredSlots = useMemo(
    () =>
      filterWebsiteMediaSlots(allSlots, assignments, {
        query: searchQuery,
        sectionKey: activeSectionFilter,
        status: activeStatusFilter,
      }),
    [allSlots, assignments, searchQuery, activeSectionFilter, activeStatusFilter]
  );

  const summaryCounts = useMemo(() => {
    let custom = 0;
    let defaultCount = 0;
    let empty = 0;
    const perSection: Record<WebsiteSectionKey, number> = {
      hero: 0,
      problem: 0,
      solution: 0,
      proof: 0,
      bonus: 0,
    };

    allSlots.forEach((slot) => {
      perSection[slot.websiteSectionKey] += 1;
      const status = computeSlotMediaStatus(slot, assignments[slot.slotId]);
      if (status === 'custom') custom += 1;
      else if (status === 'default') defaultCount += 1;
      else empty += 1;
    });

    return {
      total: allSlots.length,
      custom,
      defaultCount,
      empty,
      perSection,
    };
  }, [allSlots, assignments]);

  // Revoke object URL on file change or unmount
  useEffect(() => {
    return () => {
      if (selectedFilePreviewUrl) {
        URL.revokeObjectURL(selectedFilePreviewUrl);
      }
    };
  }, [selectedFilePreviewUrl]);

  // Close active modal on Escape key (unless an upload is actively in flight)
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (isUploadingReplace || savingSettings || restoringSlot) return;
      if (previewSlot) setPreviewSlot(null);
      else if (replaceModalSlot) closeReplaceModal();
      else if (settingsModalSlot) setSettingsModalSlot(null);
      else if (restoreModalSlot) setRestoreModalSlot(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isUploadingReplace,
    savingSettings,
    restoringSlot,
    previewSlot,
    replaceModalSlot,
    settingsModalSlot,
    restoreModalSlot,
  ]);

  const openReplaceModal = (slot: WebsiteMediaSlotSpec) => {
    const existing = assignments[slot.slotId];
    setReplaceModalSlot(slot);
    setReplaceMode('upload');
    setSelectedFile(null);
    if (selectedFilePreviewUrl) {
      URL.revokeObjectURL(selectedFilePreviewUrl);
    }
    setSelectedFilePreviewUrl(null);
    setSelectedFileDimensions(null);
    setSelectedLibraryAssetId(existing?.assignedAssetId || '');
    setLibraryTypeFilter('all');
    setReplaceAltText(
      existing?.altText || existing?.assetTitle || slot.defaultAltText
    );
    setReplaceFocalPosition(
      existing?.focalPosition || slot.defaultFocalPosition
    );
    setReplaceObjectFit(existing?.objectFit || slot.defaultObjectFit);
    setReplaceVisible(existing ? existing.visible : true);
    setReplaceValidationError(null);
    setReplaceProgress(0);
    setIsUploadingReplace(false);
  };

  const closeReplaceModal = () => {
    if (isUploadingReplace) return;
    if (selectedFilePreviewUrl) {
      URL.revokeObjectURL(selectedFilePreviewUrl);
    }
    filePrepSeqRef.current += 1;
    setIsPreparingFile(false);
    setSelectedFilePreviewUrl(null);
    setSelectedFile(null);
    setSelectedFileDimensions(null);
    setReplaceValidationError(null);
    setReplaceModalSlot(null);
  };

  const handleSelectReplacementFile = async (
    file: File | null,
    inputElement?: HTMLInputElement | null
  ) => {
    if (!file || !replaceModalSlot) {
      if (inputElement) inputElement.value = '';
      return;
    }
    setReplaceValidationError(null);

    const validation = validateMediaUploadFile(
      file,
      replaceModalSlot.expectedType
    );
    if (!validation.valid || !validation.resourceType) {
      if (inputElement) inputElement.value = '';
      setSelectedFile(null);
      if (selectedFilePreviewUrl) {
        URL.revokeObjectURL(selectedFilePreviewUrl);
      }
      setSelectedFilePreviewUrl(null);
      setSelectedFileDimensions(null);
      setReplaceValidationError(
        validation.error || 'Selected file could not be validated.'
      );
      return;
    }

    const prepSeq = ++filePrepSeqRef.current;
    setIsPreparingFile(true);
    setSelectedFile(null);
    setSelectedFileDimensions(null);
    if (selectedFilePreviewUrl) {
      URL.revokeObjectURL(selectedFilePreviewUrl);
      setSelectedFilePreviewUrl(null);
    }

    let safeFile: File;
    try {
      // Immediately copy picked OS/gallery file into browser-owned memory while the
      // file picker permission grant is active (BEFORE clearing inputElement.value).
      safeFile = await snapshotBrowserFile(file);
    } catch (err) {
      if (inputElement) inputElement.value = '';
      if (prepSeq !== filePrepSeqRef.current) return;
      setIsPreparingFile(false);
      setReplaceValidationError(
        err instanceof Error
          ? err.message
          : 'Could not read the selected file from device storage. Please try selecting it again.'
      );
      return;
    } finally {
      if (inputElement) {
        inputElement.value = '';
      }
    }

    if (prepSeq !== filePrepSeqRef.current) {
      return;
    }

    const objectUrl = URL.createObjectURL(safeFile);
    setSelectedFile(safeFile);
    setSelectedFilePreviewUrl(objectUrl);
    setSelectedFileResourceType(validation.resourceType);
    setSelectedFileDimensions(null);
    setIsPreparingFile(false);

    if (validation.resourceType === 'image') {
      const img = new window.Image();
      img.onload = () => {
        if (prepSeq === filePrepSeqRef.current) {
          setSelectedFileDimensions({
            width: img.naturalWidth,
            height: img.naturalHeight,
          });
        }
      };
      img.src = objectUrl;
    } else {
      const video = document.createElement('video');
      video.preload = 'metadata';
      video.onloadedmetadata = () => {
        if (prepSeq === filePrepSeqRef.current) {
          setSelectedFileDimensions({
            width: video.videoWidth,
            height: video.videoHeight,
          });
        }
        video.removeAttribute('src');
        video.load();
      };
      video.onerror = () => {
        video.removeAttribute('src');
        video.load();
      };
      video.src = objectUrl;
    }
  };

  const handleConfirmReplace = async () => {
    if (!replaceModalSlot) return;
    setReplaceValidationError(null);

    if (replaceMode === 'library') {
      const chosen = assets.find((a) => a.id === selectedLibraryAssetId);
      if (!chosen) {
        setReplaceValidationError(
          'Please select an asset from the Media Library.'
        );
        return;
      }
      if (
        replaceModalSlot.expectedType === 'image' &&
        chosen.resourceType !== 'image'
      ) {
        setReplaceValidationError(
          'This slot only accepts images. Please select an image asset.'
        );
        return;
      }

      setIsUploadingReplace(true);
      setReplaceProgress(60);
      try {
        const result = await onAssignExistingAssetToSlot(
          replaceModalSlot,
          chosen,
          {
            altText: replaceAltText.trim() || chosen.altText || chosen.title,
            focalPosition: replaceFocalPosition,
            objectFit: replaceObjectFit,
            visible: replaceVisible,
          }
        );
        if (!result.ok) {
          setReplaceValidationError(
            result.error ||
              'Could not update this slot. Your previous visual has been preserved.'
          );
          return;
        }
        setReplaceProgress(100);
        setFeedbackBanner({
          type: 'success',
          text: `Updated "${replaceModalSlot.slotName}" in ${replaceModalSlot.websiteSectionTitle}. The live website now displays "${chosen.title}".`,
          showViewPublic: true,
        });
        setIsUploadingReplace(false);
        closeReplaceModal();
      } catch (err) {
        setReplaceValidationError(
          err instanceof Error
            ? err.message
            : 'Update failed. Your previous visual has been preserved.'
        );
      } finally {
        setIsUploadingReplace(false);
      }
      return;
    }

    if (!selectedFile) {
      setReplaceValidationError(
        'Please choose a new image or video file before saving.'
      );
      return;
    }

    setIsUploadingReplace(true);
    setReplaceProgress(5);
    try {
      const result = await onUploadAndReplaceSlot(
        replaceModalSlot,
        selectedFile,
        {
          altText: replaceAltText.trim() || replaceModalSlot.defaultAltText,
          focalPosition: replaceFocalPosition,
          objectFit: replaceObjectFit,
          visible: replaceVisible,
          onProgress: (pct) => setReplaceProgress(pct),
        }
      );

      if (!result.ok) {
        setReplaceValidationError(
          result.error ||
            'Upload failed. The existing website visual has been preserved.'
        );
        setReplaceProgress(0);
        return;
      }

      setReplaceProgress(100);
      setFeedbackBanner({
        type: 'success',
        text: `Replaced "${replaceModalSlot.slotName}" in ${replaceModalSlot.websiteSectionTitle}. Live on the public website now.`,
        showViewPublic: true,
      });
      setIsUploadingReplace(false);
      if (selectedFilePreviewUrl) {
        URL.revokeObjectURL(selectedFilePreviewUrl);
      }
      setSelectedFilePreviewUrl(null);
      setSelectedFile(null);
      setSelectedFileDimensions(null);
      setReplaceModalSlot(null);
    } catch (err) {
      setReplaceValidationError(
        err instanceof Error
          ? err.message
          : 'Upload failed. The existing website visual has been preserved.'
      );
      setReplaceProgress(0);
    } finally {
      setIsUploadingReplace(false);
    }
  };

  const openSettingsModal = (slot: WebsiteMediaSlotSpec) => {
    const existing = assignments[slot.slotId];
    setSettingsModalSlot(slot);
    setSettingsFocalPosition(
      existing?.focalPosition || slot.defaultFocalPosition
    );
    setSettingsObjectFit(existing?.objectFit || slot.defaultObjectFit);
    setSettingsAltText(
      existing?.altText || existing?.assetTitle || slot.defaultAltText
    );
    setSettingsVisible(existing ? existing.visible : true);
    setSettingsError(null);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settingsModalSlot) return;
    setSavingSettings(true);
    setSettingsError(null);
    try {
      const result = await onSaveSlotPresentation(settingsModalSlot, {
        focalPosition: settingsFocalPosition,
        objectFit: settingsObjectFit,
        altText: settingsAltText.trim().slice(0, 300),
        visible: settingsVisible,
      });
      if (!result.ok) {
        setSettingsError(
          result.error || 'Could not save presentation settings.'
        );
        return;
      }
      setFeedbackBanner({
        type: 'success',
        text: `Saved presentation settings for "${settingsModalSlot.slotName}" (${settingsModalSlot.websiteSectionTitle}).`,
        showViewPublic: true,
      });
      setSettingsModalSlot(null);
    } catch (err) {
      setSettingsError(
        err instanceof Error ? err.message : 'Failed to save settings.'
      );
    } finally {
      setSavingSettings(false);
    }
  };

  const openRestoreModal = (slot: WebsiteMediaSlotSpec) => {
    setRestoreModalSlot(slot);
    setDeleteUnusedRemoteOnRestore(false);
  };

  const handleConfirmRestore = async () => {
    if (!restoreModalSlot) return;
    setRestoringSlot(true);
    try {
      const existing = assignments[restoreModalSlot.slotId];
      const referencedElsewhere = existing?.assignedAssetId
        ? isAssetReferencedElsewhere(
            existing.assignedAssetId,
            restoreModalSlot.slotId,
            assignments
          )
        : false;
      const allowRemoteDelete =
        !referencedElsewhere && deleteUnusedRemoteOnRestore;

      const result = await onRestoreSlotDefault(
        restoreModalSlot,
        allowRemoteDelete
      );
      if (!result.ok) {
        setFeedbackBanner({
          type: 'error',
          text:
            result.error ||
            `Could not restore default for "${restoreModalSlot.slotName}".`,
        });
        return;
      }
      setFeedbackBanner({
        type: 'success',
        text: restoreModalSlot.defaultAssetKey || restoreModalSlot.defaultMediaUrl
          ? `Restored the original default visual for "${restoreModalSlot.slotName}".`
          : `Cleared custom media from "${restoreModalSlot.slotName}".`,
        showViewPublic: true,
      });
      setRestoreModalSlot(null);
    } finally {
      setRestoringSlot(false);
    }
  };

  const compatibleLibraryAssets = useMemo(() => {
    if (!replaceModalSlot) return [];
    if (replaceModalSlot.expectedType === 'image') {
      return assets.filter((a) => a.resourceType === 'image');
    }
    if (replaceModalSlot.expectedType === 'video') {
      return assets.filter((a) => a.resourceType === 'video');
    }
    return assets;
  }, [assets, replaceModalSlot]);

  const filteredLibraryAssets = useMemo(() => {
    if (libraryTypeFilter === 'all') return compatibleLibraryAssets;
    return compatibleLibraryAssets.filter(
      (a) => a.resourceType === libraryTypeFilter
    );
  }, [compatibleLibraryAssets, libraryTypeFilter]);

  const sectionsToRender = useMemo(() => {
    return WEBSITE_MEDIA_SECTIONS.map((section) => {
      const sectionSlots = filteredSlots.filter(
        (slot) => slot.websiteSectionKey === section.key
      );
      const totalInSection = allSlots.filter(
        (slot) => slot.websiteSectionKey === section.key
      );
      const customInSection = totalInSection.filter(
        (slot) => computeSlotMediaStatus(slot, assignments[slot.slotId]) === 'custom'
      ).length;
      return {
        section,
        slots: sectionSlots,
        totalCount: totalInSection.length,
        customCount: customInSection,
      };
    }).filter((group) => group.slots.length > 0);
  }, [filteredSlots, allSlots, assignments]);

  const renderSlotCard = (slot: WebsiteMediaSlotSpec) => {
    const assignment = assignments[slot.slotId];
    const status = computeSlotMediaStatus(slot, assignment);
    const presentation = resolveSlotPresentation(assignment, {
      focalPosition: slot.defaultFocalPosition,
      objectFit: slot.defaultObjectFit,
      altText: slot.defaultAltText,
    });
    const isHidden = assignment?.visible === false;
    const updatedLabel =
      status === 'custom' && assignment?.updatedAt
        ? `Updated ${formatUploadDate(assignment.updatedAt)}`
        : status === 'default'
        ? 'Original default asset'
        : 'Awaiting upload';

    const statusBadgeClass =
      status === 'custom'
        ? 'bg-[#C8F542]/15 text-[#C8F542] border-[#C8F542]/35'
        : status === 'default'
        ? 'bg-[#8B5CF6]/15 text-[#D2C2FF] border-[#8B5CF6]/35'
        : 'bg-[#101323] text-[#9BA3B8] border-[#F5F6F8]/15';

    const statusText =
      status === 'custom'
        ? 'Custom Live'
        : status === 'default'
        ? 'Default Active'
        : 'Empty Slot';

    return (
      <article
        key={slot.slotId}
        data-website-slot-id={slot.slotId}
        data-slot-status={status}
        className="rounded-2xl bg-[#101323] border border-[#F5F6F8]/12 hover:border-[#F5F6F8]/25 transition-colors p-3.5 sm:p-4 flex flex-col justify-between gap-3.5"
      >
        <div className="space-y-3">
          {/* Thumbnail Preview */}
          <SlotThumbnailPreview
            slot={slot}
            assignment={assignment}
            fallbackAssignment={
              slot.fallbackSlotId ? assignments[slot.fallbackSlotId] : undefined
            }
            aspectClass={
              slot.aspectRatio === '9:16'
                ? 'aspect-[4/5]'
                : 'aspect-[16/10]'
            }
          />

          {/* Status + Category Header */}
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="text-[11px] font-mono-num uppercase tracking-wider text-[#9BA3B8] truncate">
              {slot.categoryLabel}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              {isHidden && (
                <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/35 bg-amber-400/10 px-1.5 py-0.5 text-[10px] font-mono-num font-bold text-amber-300">
                  <EyeOff className="w-3 h-3" aria-hidden="true" />
                  Hidden
                </span>
              )}
              <span
                className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-mono-num font-bold uppercase tracking-wide ${statusBadgeClass}`}
              >
                {statusText}
              </span>
            </div>
          </div>

          {/* Slot Title & Description */}
          <div>
            <h3 className="text-sm sm:text-[15px] font-bold text-[#F5F6F8] leading-snug">
              {slot.slotName}
            </h3>
            <p className="mt-1 text-xs text-[#9BA3B8] leading-relaxed">
              {slot.description}
            </p>
          </div>

          {/* Metadata Footer */}
          <div className="rounded-xl bg-[#161A2E]/80 border border-[#F5F6F8]/8 px-3 py-2 space-y-1 text-[11px]">
            <div className="flex items-center justify-between gap-2 text-[#9BA3B8]">
              <span className="font-mono-num truncate">{slot.slotId}</span>
              <span className="shrink-0 text-[#F5F6F8]/80">{updatedLabel}</span>
            </div>
            <div className="flex items-center justify-between gap-2 text-[#9BA3B8]">
              <span>
                Media:{' '}
                <strong className="text-[#F5F6F8] font-semibold">
                  {slot.expectedType === 'image'
                    ? 'Still Image'
                    : slot.expectedType === 'video'
                    ? 'Video'
                    : 'Image or Video'}
                </strong>
              </span>
              <span>
                Fit:{' '}
                <strong className="text-[#F5F6F8] font-semibold capitalize">
                  {presentation.objectFit}
                </strong>{' '}
                ·{' '}
                <strong className="text-[#F5F6F8] font-semibold">
                  {FOCAL_POSITION_OPTIONS.find(
                    (f) => f.value === presentation.focalPosition
                  )?.label.split(' ')[0] || presentation.focalPosition}
                </strong>
              </span>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="pt-1 flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-action="replace-slot"
            data-slot-id={slot.slotId}
            onClick={() => openReplaceModal(slot)}
            className="flex-1 min-w-[130px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#C8F542] px-3 py-2.5 text-xs font-extrabold text-[#101323] hover:bg-[#d4f862] transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              {slot.expectedType === 'image'
                ? status === 'empty'
                  ? 'Upload Image'
                  : 'Replace Image'
                : status === 'empty'
                ? 'Upload Media'
                : 'Replace Media'}
            </span>
          </button>

          <button
            type="button"
            aria-label={`Preview ${slot.slotName}`}
            onClick={() => setPreviewSlot(slot)}
            className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#F5F6F8]/15 bg-[#161A2E] px-2.5 py-2.5 text-xs font-semibold text-[#F5F6F8] hover:border-[#C8F542]/50 transition-colors cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Preview</span>
          </button>

          <button
            type="button"
            aria-label={`Presentation settings for ${slot.slotName}`}
            data-action="slot-settings"
            data-slot-id={slot.slotId}
            onClick={() => openSettingsModal(slot)}
            className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#F5F6F8]/15 bg-[#161A2E] px-2.5 py-2.5 text-xs font-semibold text-[#F5F6F8] hover:border-[#C8F542]/50 transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Settings</span>
          </button>

          {status === 'custom' && (
            <button
              type="button"
              aria-label={`Restore original default for ${slot.slotName}`}
              data-action="restore-default"
              data-slot-id={slot.slotId}
              onClick={() => openRestoreModal(slot)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#F5F6F8]/15 bg-[#161A2E]/70 px-3 py-2 text-xs font-semibold text-[#9BA3B8] hover:text-[#F5F6F8] hover:border-amber-400/45 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Restore Default</span>
            </button>
          )}
        </div>
      </article>
    );
  };

  return (
    <div id="website-media-manager" className="space-y-6">
      {/* Inline Status / Success Notification */}
      {feedbackBanner && (
        <div
          role="status"
          data-testid="website-media-feedback"
          className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border p-4 text-xs sm:text-sm ${
            feedbackBanner.type === 'success'
              ? 'bg-[#161A2E] border-[#C8F542]/45 text-[#F5F6F8]'
              : 'bg-[#161A2E] border-red-500/45 text-red-200'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {feedbackBanner.type === 'success' ? (
              <CheckCircle2
                className="w-4 h-4 text-[#C8F542] shrink-0 mt-0.5"
                aria-hidden="true"
              />
            ) : (
              <AlertCircle
                className="w-4 h-4 text-red-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
            )}
            <span>{feedbackBanner.text}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
            {feedbackBanner.showViewPublic && (
              <button
                type="button"
                onClick={onNavigatePublic}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8F542] px-3 py-1.5 text-xs font-extrabold text-[#101323] hover:bg-[#d4f862] transition-colors cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                <span>View Public Page</span>
              </button>
            )}
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => setFeedbackBanner(null)}
              className="rounded-lg p-1 text-[#9BA3B8] hover:text-[#F5F6F8] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Top Search, Filter, and Live Slot Summary Panel */}
      <div className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-4 sm:p-5 space-y-4">
        {/* Search Input Row */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9BA3B8]"
              aria-hidden="true"
            />
            <input
              id="website-media-search"
              type="text"
              inputMode="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search section, media slot, or category (e.g. AI Video Creation)..."
              aria-label="Search website media slots"
              className="w-full rounded-xl bg-[#101323] border border-[#F5F6F8]/15 pl-10 pr-10 py-3 text-sm text-[#F5F6F8] placeholder-[#9BA3B8]/80 focus:border-[#C8F542] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search query"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#9BA3B8] hover:text-[#F5F6F8] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <select
            aria-label="Filter by upload status"
            value={activeStatusFilter}
            onChange={(e) =>
              setActiveStatusFilter(e.target.value as SlotMediaStatus | 'all')
            }
            className="rounded-xl bg-[#101323] border border-[#F5F6F8]/15 px-3.5 py-3 text-xs sm:text-sm font-semibold text-[#F5F6F8] focus:border-[#C8F542] focus:outline-none sm:w-48"
          >
            <option value="all">All Status ({summaryCounts.total})</option>
            <option value="custom">Custom Uploaded ({summaryCounts.custom})</option>
            <option value="default">
              Default Active ({summaryCounts.defaultCount})
            </option>
            <option value="empty">Empty Slots ({summaryCounts.empty})</option>
          </select>
        </div>

        {/* Section Filter Bar (Mobile Horizontal Scroll / Desktop Wrap) */}
        <div
          role="group"
          aria-label="Filter slots by website section"
          className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1"
        >
          <button
            type="button"
            onClick={() => setActiveSectionFilter('all')}
            className={`shrink-0 inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
              activeSectionFilter === 'all'
                ? 'bg-[#C8F542] text-[#101323]'
                : 'bg-[#101323] text-[#9BA3B8] border border-[#F5F6F8]/12 hover:text-[#F5F6F8]'
            }`}
          >
            <span>All Sections</span>
            <span className="font-mono-num opacity-80">
              ({summaryCounts.total})
            </span>
          </button>

          {WEBSITE_MEDIA_SECTIONS.map((sec) => {
            const isSelected = activeSectionFilter === sec.key;
            return (
              <button
                key={sec.key}
                type="button"
                onClick={() => setActiveSectionFilter(sec.key)}
                className={`shrink-0 inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#C8F542] text-[#101323]'
                    : 'bg-[#101323] text-[#9BA3B8] border border-[#F5F6F8]/12 hover:text-[#F5F6F8]'
                }`}
              >
                <span>{sec.shortTitle}</span>
                <span className="font-mono-num opacity-80">
                  ({summaryCounts.perSection[sec.key]})
                </span>
              </button>
            );
          })}
        </div>

        {/* Compact Status & Sync Strip */}
        <div className="pt-2 border-t border-[#F5F6F8]/10 flex flex-wrap items-center justify-between gap-2 text-xs text-[#9BA3B8]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>
              Showing{' '}
              <strong className="font-mono-num text-[#F5F6F8]">
                {filteredSlots.length}
              </strong>{' '}
              of{' '}
              <strong className="font-mono-num text-[#F5F6F8]">
                {summaryCounts.total}
              </strong>{' '}
              live website visual slots
            </span>
            <span>
              Custom:{' '}
              <strong className="font-mono-num text-[#C8F542]">
                {summaryCounts.custom}
              </strong>
            </span>
            <span>
              Default:{' '}
              <strong className="font-mono-num text-[#F5F6F8]">
                {summaryCounts.defaultCount}
              </strong>
            </span>
          </div>
          <span className="font-mono-num text-[11px] text-[#9BA3B8]">
            {cloudinaryConfigured
              ? `Cloudinary Connected (${cloudName || 'Active'})`
              : 'Cloudinary Setup Required'}
          </span>
        </div>
      </div>

      {/* Organized Sections List */}
      {sectionsToRender.length === 0 ? (
        <div className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-8 sm:p-10 text-center space-y-3">
          <p className="text-base font-bold text-[#F5F6F8]">
            No matching website media slots found
          </p>
          <p className="text-xs sm:text-sm text-[#9BA3B8] max-w-md mx-auto">
            Try searching by section name (Hero, Problem, Solution, Proof) or
            slot title (such as AI Video Creation or Member Feedback).
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setActiveSectionFilter('all');
              setActiveStatusFilter('all');
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8F542] px-4 py-2 text-xs font-extrabold text-[#101323] hover:bg-[#d4f862] transition-colors cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {sectionsToRender.map(({ section, slots, totalCount, customCount }) => {
            const isCollapsed = Boolean(collapsedSections[section.key]);
            const proofCategories =
              section.key === 'proof'
                ? Array.from(new Set(slots.map((s) => s.categoryLabel)))
                : [];

            return (
              <section
                key={section.key}
                data-website-section={section.key}
                className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 overflow-hidden"
              >
                {/* Section Header Bar */}
                <div className="px-4 sm:px-6 py-4 bg-[#14182C] border-b border-[#F5F6F8]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-[#F5F6F8]">
                        {section.title}
                      </h2>
                      <span className="inline-flex items-center rounded-md bg-[#101323] border border-[#F5F6F8]/12 px-2 py-0.5 text-[11px] font-mono-num text-[#C8F542]">
                        {slots.length === totalCount
                          ? `${totalCount} Slots`
                          : `${slots.length}/${totalCount} Matching`}
                      </span>
                      {customCount > 0 && (
                        <span className="inline-flex items-center rounded-md bg-[#C8F542]/12 border border-[#C8F542]/30 px-2 py-0.5 text-[11px] font-mono-num text-[#C8F542]">
                          {customCount} Custom
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-[#9BA3B8]">
                      {section.description}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {section.key === 'proof' && (
                      <>
                        <button
                          type="button"
                          onClick={() => onAddProofDynamicSlot('proof-feedback')}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#F5F6F8]/15 bg-[#101323] px-2.5 py-1.5 text-[11px] font-semibold text-[#F5F6F8] hover:border-[#C8F542]/50 transition-colors cursor-pointer"
                        >
                          <Plus className="w-3 h-3 text-[#C8F542]" aria-hidden="true" />
                          <span>Feedback</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onAddProofDynamicSlot('proof-creation')}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#F5F6F8]/15 bg-[#101323] px-2.5 py-1.5 text-[11px] font-semibold text-[#F5F6F8] hover:border-[#C8F542]/50 transition-colors cursor-pointer"
                        >
                          <Plus className="w-3 h-3 text-[#C8F542]" aria-hidden="true" />
                          <span>Creation</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onAddProofDynamicSlot('proof-screenshot')}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#F5F6F8]/15 bg-[#101323] px-2.5 py-1.5 text-[11px] font-semibold text-[#F5F6F8] hover:border-[#C8F542]/50 transition-colors cursor-pointer"
                        >
                          <Plus className="w-3 h-3 text-[#C8F542]" aria-hidden="true" />
                          <span>Telegram</span>
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      aria-expanded={!isCollapsed}
                      onClick={() =>
                        setCollapsedSections((prev) => ({
                          ...prev,
                          [section.key]: !prev[section.key],
                        }))
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-[#F5F6F8]/12 bg-[#101323] px-2.5 py-1.5 text-xs font-semibold text-[#9BA3B8] hover:text-[#F5F6F8] transition-colors cursor-pointer"
                    >
                      <span>{isCollapsed ? 'Expand' : 'Collapse'}</span>
                      {isCollapsed ? (
                        <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Section Slots Grid */}
                {!isCollapsed && (
                  <div className="p-4 sm:p-6">
                    {section.key === 'proof' ? (
                      <div className="space-y-6">
                        {proofCategories.map((categoryName) => {
                          const catSlots = slots.filter(
                            (s) => s.categoryLabel === categoryName
                          );
                          return (
                            <div key={categoryName} className="space-y-3">
                              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#F5F6F8]/10">
                                <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-[#C8F542]">
                                  {categoryName}
                                </h3>
                                <span className="text-[11px] font-mono-num text-[#9BA3B8]">
                                  {catSlots.length}{' '}
                                  {catSlots.length === 1 ? 'slot' : 'slots'}
                                </span>
                              </div>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {catSlots.map(renderSlotCard)}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {slots.map(renderSlotCard)}
                      </div>
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Architectural Note on Sections Without Images */}
      <div className="rounded-2xl bg-[#161A2E]/60 border border-[#F5F6F8]/10 px-4 sm:px-5 py-3.5 text-xs text-[#9BA3B8] flex items-start gap-2.5">
        <Layers className="w-4 h-4 text-[#C8F542] shrink-0 mt-0.5" aria-hidden="true" />
        <p>
          Only sections with active visuals on the public website are listed
          above. The Pricing &amp; Membership section and Final CTA section use
          clean typographic cards without background photos, so no unused blank
          image placeholders are added.
        </p>
      </div>

      {/* =================================================================
          MODAL 1: REPLACE / UPLOAD IMAGE WORKFLOW
         ================================================================= */}
      {replaceModalSlot && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="replace-media-modal-title"
          data-testid="replace-media-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
        >
          <div className="my-auto w-full max-w-3xl rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/15 shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="px-5 py-4 bg-[#101323] border-b border-[#F5F6F8]/10 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[11px] font-mono-num uppercase tracking-wider text-[#C8F542]">
                  {replaceModalSlot.websiteSectionTitle} ·{' '}
                  {replaceModalSlot.categoryLabel}
                </p>
                <h2
                  id="replace-media-modal-title"
                  className="mt-1 text-lg sm:text-xl font-extrabold text-[#F5F6F8] leading-snug"
                >
                  Replace Visual: {replaceModalSlot.slotName}
                </h2>
                <p className="mt-1 text-xs text-[#9BA3B8]">
                  Only this slot ({replaceModalSlot.slotId}) will be updated. All
                  other sections and visuals stay untouched.
                </p>
              </div>
              <button
                type="button"
                disabled={isUploadingReplace}
                aria-label="Close replace dialog"
                onClick={closeReplaceModal}
                className="rounded-lg p-1.5 text-[#9BA3B8] hover:text-[#F5F6F8] hover:bg-[#161A2E] disabled:opacity-40 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-5 max-h-[82vh] overflow-y-auto">
              {/* Source Switcher: Upload New File vs Media Library */}
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#101323] p-1 border border-[#F5F6F8]/10">
                <button
                  type="button"
                  disabled={isUploadingReplace}
                  onClick={() => {
                    setReplaceMode('upload');
                    setReplaceValidationError(null);
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                    replaceMode === 'upload'
                      ? 'bg-[#C8F542] text-[#101323]'
                      : 'text-[#9BA3B8] hover:text-[#F5F6F8]'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {replaceModalSlot.expectedType === 'image'
                      ? 'Upload New Image'
                      : 'Upload Image or Video'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={isUploadingReplace}
                  onClick={() => {
                    setReplaceMode('library');
                    setReplaceValidationError(null);
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                    replaceMode === 'library'
                      ? 'bg-[#C8F542] text-[#101323]'
                      : 'text-[#9BA3B8] hover:text-[#F5F6F8]'
                  }`}
                >
                  <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Media Library ({compatibleLibraryAssets.length})</span>
                </button>
              </div>

              {/* Validation / Upload Error */}
              {replaceValidationError && (
                <div
                  role="alert"
                  data-testid="replace-error-banner"
                  className="flex items-start gap-2.5 rounded-xl border border-red-500/45 bg-red-500/10 p-3.5 text-xs text-red-200"
                >
                  <AlertCircle
                    className="w-4 h-4 text-red-400 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{replaceValidationError}</span>
                </div>
              )}

              {replaceMode === 'upload' ? (
                <div className="space-y-4">
                  {/* Side-by-Side Current vs New Preview */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#9BA3B8]">
                        Current Visual
                      </p>
                      <SlotThumbnailPreview
                        slot={replaceModalSlot}
                        assignment={assignments[replaceModalSlot.slotId]}
                        fallbackAssignment={
                          replaceModalSlot.fallbackSlotId
                            ? assignments[replaceModalSlot.fallbackSlotId]
                            : undefined
                        }
                        aspectClass="aspect-[16/10]"
                      />
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#C8F542]">
                        New Selection Preview
                      </p>
                      {selectedFilePreviewUrl ? (
                        <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-[#0C0E1B] border border-[#C8F542]/45">
                          {selectedFileResourceType === 'video' ? (
                            <video
                              src={selectedFilePreviewUrl}
                              controls
                              muted
                              playsInline
                              className="h-full w-full bg-black object-contain"
                            />
                          ) : (
                            <img
                              src={selectedFilePreviewUrl}
                              alt={replaceAltText || 'New upload preview'}
                              className={`h-full w-full ${
                                replaceObjectFit === 'contain'
                                  ? 'object-contain'
                                  : 'object-cover'
                              } ${
                                FOCAL_POSITION_OPTIONS.find(
                                  (f) => f.value === replaceFocalPosition
                                )?.cssClass || 'object-center'
                              }`}
                            />
                          )}
                        </div>
                      ) : (
                        <div
                          onDragOver={(e) => {
                            e.preventDefault();
                            setIsDraggingReplace(true);
                          }}
                          onDragLeave={() => setIsDraggingReplace(false)}
                          onDrop={(e) => {
                            e.preventDefault();
                            setIsDraggingReplace(false);
                            if (
                              e.dataTransfer.files &&
                              e.dataTransfer.files[0]
                            ) {
                              handleSelectReplacementFile(
                                e.dataTransfer.files[0]
                              );
                            }
                          }}
                          className={`aspect-[16/10] w-full rounded-xl border-2 border-dashed flex flex-col items-center justify-center p-4 text-center transition-colors ${
                            isDraggingReplace
                              ? 'border-[#C8F542] bg-[#C8F542]/10'
                              : 'border-[#F5F6F8]/20 bg-[#101323]'
                          }`}
                        >
                          <Upload
                            className="w-6 h-6 text-[#C8F542]"
                            aria-hidden="true"
                          />
                          <p className="mt-2 text-xs font-bold text-[#F5F6F8]">
                            {replaceModalSlot.expectedType === 'image'
                              ? 'Select or drop a replacement image'
                              : 'Select or drop an image or video'}
                          </p>
                          <p className="mt-1 text-[11px] text-[#9BA3B8]">
                            {replaceModalSlot.expectedType === 'image'
                              ? 'JPG, PNG, WEBP, GIF, AVIF (max 15 MB)'
                              : 'Images: JPG, PNG, WEBP, GIF, AVIF (max 15 MB) · Videos: MP4, WEBM, MOV (max 100 MB)'}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Device File Picker Trigger */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#101323] border border-[#F5F6F8]/12 p-3.5">
                    <div className="min-w-0 text-xs">
                      {isPreparingFile ? (
                        <div className="space-y-0.5">
                          <p className="font-bold text-[#C8F542]">
                            Preparing selected file...
                          </p>
                          <p className="text-[#9BA3B8]">
                            Securing a local copy for reliable upload.
                          </p>
                        </div>
                      ) : selectedFile ? (
                        <div className="space-y-0.5">
                          <p className="font-bold text-[#F5F6F8] truncate">
                            {selectedFile.name}
                          </p>
                          <p className="font-mono-num text-[#9BA3B8]">
                            <span className="uppercase text-[#C8F542] font-bold">
                              {selectedFileResourceType}
                            </span>
                            {' · '}
                            {formatBytes(selectedFile.size)}
                            {selectedFileDimensions
                              ? ` · ${selectedFileDimensions.width} x ${selectedFileDimensions.height}px`
                              : ''}
                          </p>
                        </div>
                      ) : (
                        <p className="text-[#9BA3B8]">
                          {replaceModalSlot.expectedType === 'image'
                            ? 'Choose a still poster image from your phone or computer to preview before saving.'
                            : 'Choose an image or video from your phone or computer to preview before saving.'}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <input
                        ref={fileInputRef}
                        id="website-media-file-input"
                        type="file"
                        disabled={isUploadingReplace || isPreparingFile}
                        accept={
                          replaceModalSlot.expectedType === 'image'
                            ? 'image/*'
                            : replaceModalSlot.expectedType === 'video'
                            ? 'video/*'
                            : 'image/*,video/*'
                        }
                        onChange={(e) => {
                          const inputEl = e.currentTarget;
                          const picked = inputEl.files?.[0] || null;
                          void handleSelectReplacementFile(picked, inputEl);
                        }}
                        className="sr-only"
                      />
                      <button
                        type="button"
                        disabled={isUploadingReplace || isPreparingFile}
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#C8F542]/45 bg-[#C8F542]/12 px-3.5 py-2 text-xs font-bold text-[#C8F542] hover:bg-[#C8F542]/20 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {isPreparingFile
                            ? 'Preparing...'
                            : selectedFile
                            ? 'Choose Another File'
                            : replaceModalSlot.expectedType === 'image'
                            ? 'Choose Image'
                            : 'Choose Image or Video'}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {replaceModalSlot.expectedType === 'any' &&
                    compatibleLibraryAssets.length > 0 && (
                      <div className="flex items-center gap-2">
                        {(['all', 'image', 'video'] as const).map((typeKey) => (
                          <button
                            key={typeKey}
                            type="button"
                            onClick={() => setLibraryTypeFilter(typeKey)}
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                              libraryTypeFilter === typeKey
                                ? 'bg-[#C8F542] text-[#101323]'
                                : 'bg-[#101323] text-[#9BA3B8] border border-[#F5F6F8]/12 hover:text-[#F5F6F8]'
                            }`}
                          >
                            {typeKey === 'all'
                              ? `All (${compatibleLibraryAssets.length})`
                              : typeKey === 'image'
                              ? `Images (${
                                  compatibleLibraryAssets.filter(
                                    (a) => a.resourceType === 'image'
                                  ).length
                                })`
                              : `Videos (${
                                  compatibleLibraryAssets.filter(
                                    (a) => a.resourceType === 'video'
                                  ).length
                                })`}
                          </button>
                        ))}
                      </div>
                    )}

                  {filteredLibraryAssets.length === 0 ? (
                    <div className="rounded-xl bg-[#101323] border border-[#F5F6F8]/10 p-6 text-center text-xs text-[#9BA3B8]">
                      No compatible uploaded assets in your Media Library yet.
                      Switch to{' '}
                      {replaceModalSlot.expectedType === 'image'
                        ? 'Upload New Image'
                        : 'Upload Image or Video'}{' '}
                      to upload directly from your device.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-64 overflow-y-auto pr-1">
                      {filteredLibraryAssets.map((asset) => {
                        const isPicked = selectedLibraryAssetId === asset.id;
                        return (
                          <button
                            key={asset.id}
                            type="button"
                            onClick={() => {
                              setSelectedLibraryAssetId(asset.id);
                              setReplaceAltText(asset.altText || asset.title);
                            }}
                            className={`rounded-xl border p-2 text-left transition-colors cursor-pointer ${
                              isPicked
                                ? 'border-[#C8F542] bg-[#C8F542]/10'
                                : 'border-[#F5F6F8]/12 bg-[#101323] hover:border-[#F5F6F8]/30'
                            }`}
                          >
                            <div className="relative aspect-[16/10] w-full overflow-hidden rounded-lg bg-[#0C0E1B]">
                              {asset.resourceType === 'video' ? (
                                <>
                                  {getCloudinaryVideoPosterUrl(asset.secureUrl, {
                                    width: 400,
                                  }) ? (
                                    <img
                                      src={getCloudinaryVideoPosterUrl(
                                        asset.secureUrl,
                                        { width: 400 }
                                      )}
                                      alt={asset.altText || asset.title}
                                      referrerPolicy="no-referrer"
                                      loading="lazy"
                                      className="h-full w-full object-cover"
                                    />
                                  ) : (
                                    <video
                                      src={asset.secureUrl}
                                      muted
                                      playsInline
                                      preload="none"
                                      className="h-full w-full object-cover"
                                    />
                                  )}
                                  <span className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 rounded bg-[#0C0E1B]/85 border border-[#F5F6F8]/15 px-1.5 py-0.5 text-[9px] font-mono-num font-bold uppercase text-[#C8F542]">
                                    <Film className="w-2.5 h-2.5" aria-hidden="true" />
                                    Video
                                  </span>
                                </>
                              ) : (
                                <img
                                  src={
                                    getOptimizedCloudinaryUrl(asset.secureUrl, {
                                      width: 400,
                                    }) || asset.secureUrl
                                  }
                                  alt={asset.altText || asset.title}
                                  referrerPolicy="no-referrer"
                                  className="h-full w-full object-cover"
                                />
                              )}
                            </div>
                            <p className="mt-1.5 text-xs font-semibold text-[#F5F6F8] truncate">
                              {asset.title}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Presentation Settings inside Replace Modal */}
              <div className="rounded-xl bg-[#101323] border border-[#F5F6F8]/12 p-4 space-y-3.5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#9BA3B8]">
                  Presentation Settings
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1 text-xs">
                    <span className="font-semibold text-[#F5F6F8]">
                      Focal Position
                    </span>
                    <select
                      value={replaceFocalPosition}
                      disabled={isUploadingReplace}
                      onChange={(e) =>
                        setReplaceFocalPosition(
                          e.target.value as MediaFocalPosition
                        )
                      }
                      className="w-full rounded-lg bg-[#161A2E] border border-[#F5F6F8]/15 px-3 py-2 text-xs text-[#F5F6F8] focus:border-[#C8F542] focus:outline-none"
                    >
                      {FOCAL_POSITION_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1 text-xs">
                    <span className="font-semibold text-[#F5F6F8]">
                      Media Fit
                    </span>
                    <select
                      value={replaceObjectFit}
                      disabled={isUploadingReplace}
                      onChange={(e) =>
                        setReplaceObjectFit(e.target.value as MediaObjectFit)
                      }
                      className="w-full rounded-lg bg-[#161A2E] border border-[#F5F6F8]/15 px-3 py-2 text-xs text-[#F5F6F8] focus:border-[#C8F542] focus:outline-none"
                    >
                      {OBJECT_FIT_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-[#F5F6F8]">
                    Alt Text (Accessibility &amp; SEO)
                  </span>
                  <input
                    type="text"
                    maxLength={300}
                    disabled={isUploadingReplace}
                    value={replaceAltText}
                    onChange={(e) => setReplaceAltText(e.target.value)}
                    placeholder="Describe what appears in this image or video"
                    className="w-full rounded-lg bg-[#161A2E] border border-[#F5F6F8]/15 px-3 py-2 text-xs text-[#F5F6F8] placeholder-[#9BA3B8]/70 focus:border-[#C8F542] focus:outline-none"
                  />
                </label>

                <label className="inline-flex items-center gap-2 text-xs text-[#F5F6F8] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={replaceVisible}
                    disabled={isUploadingReplace}
                    onChange={(e) => setReplaceVisible(e.target.checked)}
                    className="h-4 w-4 rounded accent-[#C8F542]"
                  />
                  <span>Visible immediately on the public website</span>
                </label>
              </div>

              {/* Upload Progress Bar */}
              {isUploadingReplace && (
                <div className="space-y-1.5" aria-live="polite">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#C8F542]">
                      <RefreshCw
                        className="w-3.5 h-3.5 animate-spin"
                        aria-hidden="true"
                      />
                      {replaceProgress < 95
                        ? 'Uploading to Cloudinary...'
                        : 'Saving slot assignment to database...'}
                    </span>
                    <span className="font-mono-num text-[#F5F6F8]">
                      {replaceProgress}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#101323]">
                    <div
                      className="h-full bg-[#C8F542] transition-all duration-200"
                      style={{ width: `${Math.max(8, replaceProgress)}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer Confirmation Bar */}
            <div className="px-5 py-4 bg-[#101323] border-t border-[#F5F6F8]/10 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
              <button
                type="button"
                disabled={isUploadingReplace}
                onClick={closeReplaceModal}
                className="w-full sm:w-auto rounded-xl border border-[#F5F6F8]/15 px-4 py-2.5 text-xs font-bold text-[#9BA3B8] hover:text-[#F5F6F8] hover:bg-[#161A2E] disabled:opacity-40 transition-colors cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="button"
                data-testid="confirm-replace-button"
                disabled={
                  isUploadingReplace ||
                  isPreparingFile ||
                  (replaceMode === 'upload' && !selectedFile) ||
                  (replaceMode === 'library' && !selectedLibraryAssetId)
                }
                onClick={handleConfirmReplace}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#C8F542] px-5 py-2.5 text-xs sm:text-sm font-extrabold text-[#101323] hover:bg-[#d4f862] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>
                  {isPreparingFile
                    ? 'Preparing File...'
                    : isUploadingReplace
                    ? 'Saving Changes...'
                    : replaceModalSlot.expectedType === 'image'
                    ? 'Replace Image & Save'
                    : 'Replace Media & Save'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================
          MODAL 2: PRESENTATION SETTINGS (FOCAL POSITION, FIT, ALT, VISIBILITY)
         ================================================================= */}
      {settingsModalSlot && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="slot-settings-modal-title"
          data-testid="slot-settings-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
        >
          <form
            onSubmit={handleSaveSettings}
            className="my-auto w-full max-w-lg rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/15 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 bg-[#101323] border-b border-[#F5F6F8]/10 flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-mono-num uppercase tracking-wider text-[#C8F542]">
                  {settingsModalSlot.websiteSectionTitle}
                </p>
                <h2
                  id="slot-settings-modal-title"
                  className="mt-1 text-lg font-extrabold text-[#F5F6F8]"
                >
                  Media Presentation Settings
                </h2>
                <p className="mt-0.5 text-xs text-[#9BA3B8]">
                  {settingsModalSlot.slotName}
                </p>
              </div>
              <button
                type="button"
                disabled={savingSettings}
                aria-label="Close settings modal"
                onClick={() => setSettingsModalSlot(null)}
                className="rounded-lg p-1 text-[#9BA3B8] hover:text-[#F5F6F8] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {settingsError && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-500/45 bg-red-500/10 p-3 text-xs text-red-200"
                >
                  {settingsError}
                </div>
              )}

              {/* Live Framing Preview */}
              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-[#9BA3B8]">
                  Live Framing Preview
                </span>
                <SlotThumbnailPreview
                  slot={settingsModalSlot}
                  assignment={{
                    ...(assignments[settingsModalSlot.slotId] || {
                      slotId: settingsModalSlot.slotId,
                      sectionId: settingsModalSlot.publicSectionId,
                      sectionName: settingsModalSlot.websiteSectionTitle,
                      slotLabel: settingsModalSlot.slotName,
                      expectedType: settingsModalSlot.expectedType,
                      recommendedCategory: settingsModalSlot.recommendedCategory,
                      assignedAssetId: '',
                      publicId: '',
                      secureUrl: '',
                      posterUrl: '',
                      resourceType: 'none',
                      assetTitle: '',
                      visible: true,
                      displayOrder: settingsModalSlot.defaultOrder,
                      updatedByUid: 'local_admin',
                    }),
                    focalPosition: settingsFocalPosition,
                    objectFit: settingsObjectFit,
                    altText: settingsAltText,
                    visible: settingsVisible,
                  }}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-[#F5F6F8]">
                    Focal Position
                  </span>
                  <select
                    value={settingsFocalPosition}
                    onChange={(e) =>
                      setSettingsFocalPosition(
                        e.target.value as MediaFocalPosition
                      )
                    }
                    className="w-full rounded-xl bg-[#101323] border border-[#F5F6F8]/15 px-3 py-2.5 text-xs text-[#F5F6F8] focus:border-[#C8F542] focus:outline-none"
                  >
                    {FOCAL_POSITION_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-[#F5F6F8]">
                    Media Fit
                  </span>
                  <select
                    value={settingsObjectFit}
                    onChange={(e) =>
                      setSettingsObjectFit(e.target.value as MediaObjectFit)
                    }
                    className="w-full rounded-xl bg-[#101323] border border-[#F5F6F8]/15 px-3 py-2.5 text-xs text-[#F5F6F8] focus:border-[#C8F542] focus:outline-none"
                  >
                    {OBJECT_FIT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-[#F5F6F8]">Alt Text</span>
                <input
                  type="text"
                  maxLength={300}
                  value={settingsAltText}
                  onChange={(e) => setSettingsAltText(e.target.value)}
                  placeholder="Accessible description of this visual"
                  className="w-full rounded-xl bg-[#101323] border border-[#F5F6F8]/15 px-3 py-2.5 text-xs text-[#F5F6F8] placeholder-[#9BA3B8]/70 focus:border-[#C8F542] focus:outline-none"
                />
              </label>

              <label className="flex items-center justify-between gap-3 rounded-xl bg-[#101323] border border-[#F5F6F8]/12 p-3 text-xs cursor-pointer">
                <div>
                  <span className="block font-bold text-[#F5F6F8]">
                    Visible on Public Website
                  </span>
                  <span className="text-[#9BA3B8]">
                    Toggle off to hide custom media for this slot without
                    deleting it.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={settingsVisible}
                  onChange={(e) => setSettingsVisible(e.target.checked)}
                  className="h-4 w-4 accent-[#C8F542] shrink-0"
                />
              </label>
            </div>

            <div className="px-5 py-4 bg-[#101323] border-t border-[#F5F6F8]/10 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={savingSettings}
                onClick={() => setSettingsModalSlot(null)}
                className="rounded-xl border border-[#F5F6F8]/15 px-4 py-2 text-xs font-bold text-[#9BA3B8] hover:text-[#F5F6F8] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingSettings}
                className="rounded-xl bg-[#C8F542] px-5 py-2 text-xs font-extrabold text-[#101323] hover:bg-[#d4f862] disabled:opacity-50 cursor-pointer"
              >
                {savingSettings ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* =================================================================
          MODAL 3: RESTORE ORIGINAL DEFAULT CONFIRMATION
         ================================================================= */}
      {restoreModalSlot && (() => {
        const existing = assignments[restoreModalSlot.slotId];
        const referencedElsewhere = existing?.assignedAssetId
          ? isAssetReferencedElsewhere(
              existing.assignedAssetId,
              restoreModalSlot.slotId,
              assignments
            )
          : false;
        const hasBundledDefault = Boolean(
          restoreModalSlot.defaultAssetKey || restoreModalSlot.defaultMediaUrl
        );

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="restore-default-modal-title"
            data-testid="restore-default-modal"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          >
            <div className="w-full max-w-md rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/15 shadow-2xl overflow-hidden">
              <div className="px-5 py-4 bg-[#101323] border-b border-[#F5F6F8]/10">
                <p className="text-[11px] font-mono-num uppercase tracking-wider text-amber-300">
                  {restoreModalSlot.websiteSectionTitle}
                </p>
                <h2
                  id="restore-default-modal-title"
                  className="mt-1 text-lg font-extrabold text-[#F5F6F8]"
                >
                  {hasBundledDefault
                    ? 'Restore Original Default Visual?'
                    : 'Clear Custom Media from Slot?'}
                </h2>
              </div>

              <div className="p-5 space-y-4 text-xs sm:text-sm text-[#9BA3B8]">
                <p>
                  You are resetting{' '}
                  <strong className="text-[#F5F6F8]">
                    {restoreModalSlot.slotName}
                  </strong>
                  .{' '}
                  {hasBundledDefault
                    ? 'The public website will immediately revert to its original curated default visual.'
                    : 'This slot will revert to its clean empty state until you upload a new image or video.'}
                </p>

                {referencedElsewhere ? (
                  <div className="rounded-xl bg-[#101323] border border-[#C8F542]/30 p-3 text-xs text-[#F5F6F8]">
                    Safety check: The currently assigned Cloudinary asset is also
                    referenced in another website slot, so it will remain safely
                    stored in Cloudinary and your Media Library.
                  </div>
                ) : (
                  <label className="flex items-start gap-2.5 rounded-xl bg-[#101323] border border-[#F5F6F8]/12 p-3 text-xs text-[#F5F6F8] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={deleteUnusedRemoteOnRestore}
                      onChange={(e) =>
                        setDeleteUnusedRemoteOnRestore(e.target.checked)
                      }
                      className="mt-0.5 h-4 w-4 accent-[#C8F542] shrink-0"
                    />
                    <span>
                      Also remove the previous custom file from Cloudinary (not
                      referenced anywhere else). Leave unchecked to keep it in
                      your Media Library.
                    </span>
                  </label>
                )}
              </div>

              <div className="px-5 py-4 bg-[#101323] border-t border-[#F5F6F8]/10 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={restoringSlot}
                  onClick={() => setRestoreModalSlot(null)}
                  className="rounded-xl border border-[#F5F6F8]/15 px-4 py-2 text-xs font-bold text-[#9BA3B8] hover:text-[#F5F6F8] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  data-testid="confirm-restore-button"
                  disabled={restoringSlot}
                  onClick={handleConfirmRestore}
                  className="rounded-xl bg-[#C8F542] px-4 py-2 text-xs font-extrabold text-[#101323] hover:bg-[#d4f862] disabled:opacity-50 cursor-pointer"
                >
                  {restoringSlot
                    ? 'Restoring...'
                    : hasBundledDefault
                    ? 'Restore Original Default'
                    : 'Clear Slot'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* =================================================================
          MODAL 4: FULL-RESOLUTION VISUAL PREVIEW LIGHTBOX
         ================================================================= */}
      {previewSlot && (() => {
        const assignment = assignments[previewSlot.slotId];
        const fallbackAssignment = previewSlot.fallbackSlotId
          ? assignments[previewSlot.fallbackSlotId]
          : undefined;
        const preview = resolveSlotPreviewMedia(
          previewSlot,
          assignment,
          fallbackAssignment
        );
        const presentation = resolveSlotPresentation(assignment, {
          focalPosition: previewSlot.defaultFocalPosition,
          objectFit: previewSlot.defaultObjectFit,
          altText: previewSlot.defaultAltText,
        });

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Preview ${previewSlot.slotName}`}
            onClick={() => setPreviewSlot(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md p-4 sm:p-6"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-4xl rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/15 overflow-hidden shadow-2xl"
            >
              <div className="px-5 py-3.5 bg-[#101323] border-b border-[#F5F6F8]/10 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-mono-num uppercase tracking-wider text-[#C8F542]">
                    {previewSlot.websiteSectionTitle} · {previewSlot.categoryLabel}
                  </p>
                  <p className="text-sm sm:text-base font-bold text-[#F5F6F8] truncate">
                    {previewSlot.slotName}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close preview"
                  onClick={() => setPreviewSlot(null)}
                  className="rounded-lg p-1.5 text-[#9BA3B8] hover:text-[#F5F6F8] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-4 sm:p-6 bg-[#0C0E1B] flex items-center justify-center">
                {preview.url ? (
                  preview.resourceType === 'video' ? (
                    <video
                      src={preview.url}
                      poster={preview.posterUrl}
                      controls
                      autoPlay
                      muted
                      playsInline
                      className="max-h-[70vh] w-full rounded-xl object-contain"
                    />
                  ) : (
                    <img
                      src={preview.url}
                      alt={presentation.altText}
                      referrerPolicy="no-referrer"
                      className="max-h-[70vh] max-w-full rounded-xl object-contain"
                    />
                  )
                ) : (
                  <div className="py-16 text-center text-sm text-[#9BA3B8]">
                    No visual uploaded for this slot yet.
                  </div>
                )}
              </div>

              <div className="px-5 py-3.5 bg-[#101323] border-t border-[#F5F6F8]/10 flex flex-wrap items-center justify-between gap-3 text-xs text-[#9BA3B8]">
                <span className="truncate">Alt: {presentation.altText}</span>
                <button
                  type="button"
                  onClick={() => {
                    const target = previewSlot;
                    setPreviewSlot(null);
                    openReplaceModal(target);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8F542] px-3.5 py-1.5 text-xs font-extrabold text-[#101323] hover:bg-[#d4f862] cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Replace This Visual</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
