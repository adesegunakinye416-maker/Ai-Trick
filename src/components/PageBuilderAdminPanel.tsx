import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crop,
  ExternalLink,
  Eye,
  EyeOff,
  FolderOpen,
  GripVertical,
  Heading2,
  Image as ImageIcon,
  LayoutGrid,
  ListChecks,
  Loader2,
  Minus,
  MousePointerClick,
  Palette,
  Plus,
  RotateCcw,
  Save,
  Sliders,
  Sparkles,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import type { BuiltInPublicSectionId } from '../data/landingContent';
import {
  AdminNavSectionId,
  MediaAssetRecord,
  MediaFocalPosition,
  MediaObjectFit,
  getCloudinaryVideoPosterUrl,
  getDedicatedNavTabForSection,
  getOptimizedCloudinaryUrl,
  parseCloudinaryCropFromUrl,
} from '../utils/mediaLibrary';
import {
  BUILTIN_SECTION_ELEMENT_DEFS,
  CustomSectionTemplateKey,
  PageBlock,
  PageBlockMediaSlot,
  PageBlockPlacement,
  PageBlockType,
  PageSectionConfig,
  SECTION_PALETTE_PRESETS,
  SectionColorPalette,
  createCustomSection,
  createDefaultPageSections,
  createEmptyMediaSlot,
  createNewBlock,
  createUniqueBlockId,
  getPresetPalette,
} from '../utils/pageBuilder';
import {
  FOCAL_POSITION_OPTIONS,
  OBJECT_FIT_OPTIONS,
  validateMediaUploadFile,
} from '../utils/websiteMediaManager';

export interface PageBlockMediaTarget {
  sectionId: string;
  blockId: string;
  side: 'single' | 'left' | 'right';
}

export interface PageBlockCropTarget extends PageBlockMediaTarget {
  title: string;
  imageUrl: string;
  defaultAspect?: '16:9' | '4:3' | '1:1' | '9:16';
}

export interface PageBuilderAdminPanelProps {
  draftSections: PageSectionConfig[];
  deletedCustomIds: string[];
  hasUnsavedChanges: boolean;
  savingLayout: boolean;
  onChangeDraft: (
    nextSections: PageSectionConfig[],
    nextDeletedCustomIds?: string[]
  ) => void;
  onSaveLayout: () => Promise<{ ok: boolean; message: string }>;
  onResetDraft: () => void;
  onUploadFileToLibrary: (
    file: File,
    onProgress: (percent: number) => void
  ) => Promise<{ ok: boolean; asset?: MediaAssetRecord; error?: string }>;
  onOpenBlockAssetPicker: (target: PageBlockMediaTarget) => void;
  onOpenBlockCropModal: (target: PageBlockCropTarget) => void;
  onJumpToAdminTab: (tabId: AdminNavSectionId) => void;
  onPreviewLivePage: () => void;
}

const CUSTOM_SECTION_TEMPLATES: Array<{
  key: CustomSectionTemplateKey;
  label: string;
  description: string;
}> = [
  {
    key: 'writeup-paired-images',
    label: 'Write-Up & Paired 2-Images',
    description: 'Heading, paragraph write-up, and 2 side-by-side visuals on mobile & desktop.',
  },
  {
    key: 'single-media-spotlight',
    label: 'Single Media Spotlight',
    description: 'Headline, standalone image or video card, and caption write-up.',
  },
  {
    key: 'cta-feature-banner',
    label: 'Offer & Action Banner',
    description: 'Centered headline, value summary, and GET ACCESS NOW button.',
  },
  {
    key: 'blank',
    label: 'Blank Custom Section',
    description: 'Starts with a heading and write-up ready for any elements.',
  },
];

const ADD_BLOCK_OPTIONS: Array<{
  type: PageBlockType;
  label: string;
  hint: string;
}> = [
  { type: 'heading', label: 'Heading', hint: 'Kicker & title' },
  { type: 'text', label: 'Write-Up', hint: 'Paragraph or callout' },
  { type: 'single-media', label: 'Single Image / Video', hint: 'Standalone media' },
  { type: 'paired-images', label: 'Paired 2 Images', hint: '2-up on mobile & desktop' },
  { type: 'countdown', label: 'Offer Timer', hint: 'Live visitor countdown' },
  { type: 'cta', label: 'CTA Button', hint: 'WhatsApp or jump link' },
  { type: 'bullet-list', label: 'Bullet List', hint: 'Checks or numbered steps' },
  { type: 'spacer', label: 'Divider / Space', hint: 'Visual separator' },
];

function renderBlockTypeIcon(type: PageBlockType) {
  switch (type) {
    case 'heading':
      return <Heading2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
    case 'text':
      return <Type className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
    case 'single-media':
      return <ImageIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
    case 'paired-images':
      return <LayoutGrid className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
    case 'countdown':
      return <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
    case 'cta':
      return <MousePointerClick className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
    case 'bullet-list':
      return <ListChecks className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
    case 'spacer':
      return <Minus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
  }
}

interface MediaSlotEditorCardProps {
  label: string;
  slot?: PageBlockMediaSlot;
  aspectRatio?: '16:9' | '4:3' | '1:1' | '9:16' | 'auto';
  uploading: boolean;
  uploadProgress: number | null;
  onUploadFile: (file: File) => void;
  onPickLibrary: () => void;
  onOpenCrop: () => void;
  onUpdateSlot: (patch: Partial<PageBlockMediaSlot>) => void;
  onClearMedia: () => void;
}

const MediaSlotEditorCard: React.FC<MediaSlotEditorCardProps> = ({
  label,
  slot,
  aspectRatio = '4:3',
  uploading,
  uploadProgress,
  onUploadFile,
  onPickLibrary,
  onOpenCrop,
  onUpdateSlot,
  onClearMedia,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const currentSlot = slot || createEmptyMediaSlot();
  const hasMedia = Boolean(currentSlot.secureUrl);
  const isVideo = currentSlot.resourceType === 'video';
  const thumbUrl = hasMedia
    ? isVideo
      ? currentSlot.posterUrl ||
        getCloudinaryVideoPosterUrl(currentSlot.secureUrl, { width: 420 })
      : getOptimizedCloudinaryUrl(currentSlot.secureUrl, { width: 480 })
    : '';

  return (
    <div className="rounded-xl bg-[#0C0E1B] border border-[#F5F6F8]/12 p-3.5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-mono-num font-bold uppercase tracking-wider text-[#C8F542]">
          {label}
        </span>
        {hasMedia && (
          <button
            type="button"
            onClick={onClearMedia}
            className="text-[11px] font-semibold text-red-400 hover:text-red-300 cursor-pointer"
          >
            Remove Media
          </button>
        )}
      </div>

      {/* Thumbnail / Video Preview */}
      {(() => {
        const crop =
          hasMedia && thumbUrl && !isVideo && currentSlot.secureUrl
            ? parseCloudinaryCropFromUrl(currentSlot.secureUrl)
            : null;
        return (
          <div
            style={crop ? { aspectRatio: `${crop.width} / ${crop.height}` } : undefined}
            className={`relative w-full overflow-hidden rounded-lg bg-[#161A2E] border border-[#F5F6F8]/10 flex items-center justify-center ${
              hasMedia && thumbUrl && !isVideo
                ? crop
                  ? 'max-h-60'
                  : 'min-h-[120px] max-h-60'
                : 'h-36'
            }`}
          >
            {hasMedia && thumbUrl ? (
              <img
                src={thumbUrl}
                alt={currentSlot.title || label}
                referrerPolicy="no-referrer"
                className={
                  crop
                    ? 'h-full w-full object-cover'
                    : 'w-full h-auto max-h-60 object-contain'
                }
              />
            ) : hasMedia && isVideo ? (
              <video
                src={getOptimizedCloudinaryUrl(currentSlot.secureUrl, {
                  width: 480,
                  resourceType: 'video',
                })}
                muted
                playsInline
                preload="metadata"
                className="h-full w-full object-cover"
              />
            ) : (
          <div className="text-center px-3">
            <ImageIcon
              className="w-6 h-6 mx-auto text-[#9BA3B8]/60 mb-1"
              aria-hidden="true"
            />
            <p className="text-[11px] text-[#9BA3B8]">
              No image or video selected
            </p>
          </div>
        )}

        {uploading && (
          <div className="absolute inset-0 bg-[#0C0E1B]/85 flex flex-col items-center justify-center gap-1.5 px-4">
            <Loader2
              className="w-5 h-5 text-[#C8F542] animate-spin"
              aria-hidden="true"
            />
            <span className="text-xs font-mono-num text-[#F5F6F8]">
              Uploading... {uploadProgress ?? 0}%
            </span>
          </div>
        )}
          </div>
        );
      })()}

      {/* Action Buttons */}
      <div className="flex flex-wrap gap-1.5">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,video/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) onUploadFile(file);
          }}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8F542] px-2.5 py-1.5 text-[11px] font-bold text-[#101323] hover:bg-[#d8fa70] disabled:opacity-50 cursor-pointer"
        >
          <Upload className="w-3 h-3" aria-hidden="true" />
          <span>{hasMedia ? 'Replace' : 'Upload'}</span>
        </button>

        <button
          type="button"
          onClick={onPickLibrary}
          disabled={uploading}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#161A2E] border border-[#F5F6F8]/15 px-2.5 py-1.5 text-[11px] font-semibold text-[#F5F6F8] hover:border-[#C8F542]/50 cursor-pointer"
        >
          <FolderOpen className="w-3 h-3 text-[#C8F542]" aria-hidden="true" />
          <span>Library</span>
        </button>

        {hasMedia && !isVideo && (
          <button
            type="button"
            onClick={onOpenCrop}
            disabled={uploading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#161A2E] border border-[#F5F6F8]/15 px-2.5 py-1.5 text-[11px] font-semibold text-[#F5F6F8] hover:border-[#C8F542]/50 cursor-pointer"
          >
            <Crop className="w-3 h-3 text-[#C8F542]" aria-hidden="true" />
            <span>Crop ({aspectRatio})</span>
          </button>
        )}
      </div>

      {/* Title, Caption & Positioning */}
      <div className="space-y-2 pt-1">
        <input
          type="text"
          value={currentSlot.title}
          onChange={(e) => onUpdateSlot({ title: e.target.value })}
          placeholder="Visual title (optional)"
          className="w-full rounded-lg bg-[#161A2E] border border-[#F5F6F8]/12 px-2.5 py-1.5 text-xs text-[#F5F6F8] placeholder-[#9BA3B8]/60"
        />
        <input
          type="text"
          value={currentSlot.caption}
          onChange={(e) => onUpdateSlot({ caption: e.target.value })}
          placeholder="Caption below visual (optional)"
          className="w-full rounded-lg bg-[#161A2E] border border-[#F5F6F8]/12 px-2.5 py-1.5 text-xs text-[#F5F6F8] placeholder-[#9BA3B8]/60"
        />
        <div className="grid grid-cols-2 gap-2">
          <select
            aria-label={`${label} focal position`}
            value={currentSlot.focalPosition || 'center'}
            onChange={(e) =>
              onUpdateSlot({
                focalPosition: e.target.value as MediaFocalPosition,
              })
            }
            className="rounded-lg bg-[#161A2E] border border-[#F5F6F8]/12 px-2 py-1.5 text-[11px] text-[#F5F6F8]"
          >
            {FOCAL_POSITION_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                Focal: {opt.label}
              </option>
            ))}
          </select>
          <select
            aria-label={`${label} object fit`}
            value={currentSlot.objectFit || 'cover'}
            onChange={(e) =>
              onUpdateSlot({ objectFit: e.target.value as MediaObjectFit })
            }
            className="rounded-lg bg-[#161A2E] border border-[#F5F6F8]/12 px-2 py-1.5 text-[11px] text-[#F5F6F8]"
          >
            {OBJECT_FIT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                Fit: {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
};

export const PageBuilderAdminPanel: React.FC<PageBuilderAdminPanelProps> = ({
  draftSections,
  deletedCustomIds,
  hasUnsavedChanges,
  savingLayout,
  onChangeDraft,
  onSaveLayout,
  onResetDraft,
  onUploadFileToLibrary,
  onOpenBlockAssetPicker,
  onOpenBlockCropModal,
  onJumpToAdminTab,
  onPreviewLivePage,
}) => {
  const [selectedSectionId, setSelectedSectionId] = useState<string>(
    () => draftSections[0]?.sectionId || 'hero'
  );
  const [draggedSectionId, setDraggedSectionId] = useState<string | null>(null);
  const [dragOverSectionId, setDragOverSectionId] = useState<string | null>(null);

  const [draggedBlockId, setDraggedBlockId] = useState<string | null>(null);
  const [dragOverBlockId, setDragOverBlockId] = useState<string | null>(null);

  const [showTemplatePicker, setShowTemplatePicker] = useState(false);
  const [confirmingDefaultReset, setConfirmingDefaultReset] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [uploadingTargetKey, setUploadingTargetKey] = useState<string | null>(
    null
  );
  const [uploadPercent, setUploadPercent] = useState<number | null>(null);

  const selectedSection = useMemo(
    () =>
      draftSections.find((s) => s.sectionId === selectedSectionId) ||
      draftSections[0],
    [draftSections, selectedSectionId]
  );

  const visibleSectionsCount = draftSections.filter(
    (s) => s.visible !== false
  ).length;

  const commitDraft = (
    nextList: PageSectionConfig[],
    nextDeletedIds: string[] = deletedCustomIds
  ) => {
    const reindexed = nextList.map((sec, idx) => ({
      ...sec,
      order: idx,
      updatedAt: Date.now(),
    }));
    onChangeDraft(reindexed, nextDeletedIds);
  };

  const updateSelectedSection = (
    updater: (sec: PageSectionConfig) => PageSectionConfig
  ) => {
    if (!selectedSection) return;
    const nextList = draftSections.map((sec) =>
      sec.sectionId === selectedSection.sectionId ? updater(sec) : sec
    );
    commitDraft(nextList);
  };

  // =========================================================================
  // SECTION-LEVEL ACTIONS (Drag Reorder, Add Template, Duplicate, Delete)
  // =========================================================================
  const reorderSections = (fromId: string, toId: string) => {
    if (fromId === toId) return;
    const fromIdx = draftSections.findIndex((s) => s.sectionId === fromId);
    const toIdx = draftSections.findIndex((s) => s.sectionId === toId);
    if (fromIdx === -1 || toIdx === -1) return;
    const next = [...draftSections];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    commitDraft(next);
  };

  const moveSectionStep = (sectionId: string, direction: 'up' | 'down') => {
    const idx = draftSections.findIndex((s) => s.sectionId === sectionId);
    if (idx === -1) return;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= draftSections.length) return;
    const next = [...draftSections];
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    commitDraft(next);
  };

  const handleToggleSectionVisible = (sectionId: string) => {
    const next = draftSections.map((sec) =>
      sec.sectionId === sectionId ? { ...sec, visible: !sec.visible } : sec
    );
    commitDraft(next);
  };

  const handleAddCustomSection = (
    template: CustomSectionTemplateKey,
    insertAfterId?: string
  ) => {
    const newSec = createCustomSection(template, draftSections.length);
    const next = [...draftSections];
    if (insertAfterId) {
      const idx = next.findIndex((s) => s.sectionId === insertAfterId);
      if (idx !== -1) {
        next.splice(idx + 1, 0, newSec);
      } else {
        next.push(newSec);
      }
    } else {
      next.push(newSec);
    }
    commitDraft(next);
    setSelectedSectionId(newSec.sectionId);
    setShowTemplatePicker(false);
    setStatusFeedback({
      type: 'success',
      text: `Added "${newSec.title}". Add images, write-ups, or drag it anywhere, then click Save & Publish Layout.`,
    });
  };

  const handleDuplicateSection = (source: PageSectionConfig) => {
    const clonedBlocks = source.blocks.map((blk) => ({
      ...blk,
      id: createUniqueBlockId('blk'),
    }));
    const newSec: PageSectionConfig = {
      ...createCustomSection('blank', source.order + 1),
      title: `${source.title} Copy`.slice(0, 120),
      anchorLabel: `${source.title} Copy`.slice(0, 48),
      palette: { ...source.palette },
      padding: source.padding,
      blocks:
        clonedBlocks.length > 0
          ? clonedBlocks
          : [
              {
                ...createNewBlock('heading', 'top'),
                kicker: 'CUSTOM SECTION',
                heading: `${source.title}`,
              },
              createNewBlock('text', 'top'),
            ],
    };
    const next = [...draftSections];
    const idx = next.findIndex((s) => s.sectionId === source.sectionId);
    next.splice(idx !== -1 ? idx + 1 : next.length, 0, newSec);
    commitDraft(next);
    setSelectedSectionId(newSec.sectionId);
  };

  const handleRemoveSection = (target: PageSectionConfig) => {
    if (target.kind === 'builtin') {
      // Built-in sections can be cleanly hidden so their structure can always be restored
      const next = draftSections.map((sec) =>
        sec.sectionId === target.sectionId ? { ...sec, visible: false } : sec
      );
      commitDraft(next);
      setStatusFeedback({
        type: 'success',
        text: `"${target.title}" is now hidden from the live page. Toggle Show anytime to restore it.`,
      });
      return;
    }

    const remaining = draftSections.filter(
      (s) => s.sectionId !== target.sectionId
    );
    const nextDeleted = Array.from(
      new Set([...deletedCustomIds, target.sectionId])
    );
    commitDraft(remaining, nextDeleted);
    if (selectedSectionId === target.sectionId) {
      setSelectedSectionId(remaining[0]?.sectionId || 'hero');
    }
    setStatusFeedback({
      type: 'success',
      text: `Removed custom section "${target.title}". Click Save & Publish Layout to update the live site.`,
    });
  };

  const handleResetToFactoryDefault = () => {
    const customIdsToDelete = draftSections
      .filter((s) => s.kind === 'custom')
      .map((s) => s.sectionId);
    const defaults = createDefaultPageSections();
    commitDraft(
      defaults,
      Array.from(new Set([...deletedCustomIds, ...customIdsToDelete]))
    );
    setSelectedSectionId(defaults[0].sectionId);
    setConfirmingDefaultReset(false);
    setStatusFeedback({
      type: 'success',
      text: 'Reset draft to original 13-section layout. Click Save & Publish Layout to apply live.',
    });
  };

  // =========================================================================
  // PALETTE & ELEMENT TOGGLES
  // =========================================================================
  const handleSelectPalettePreset = (presetId: string) => {
    const preset = getPresetPalette(presetId);
    updateSelectedSection((sec) => ({
      ...sec,
      palette: preset,
    }));
  };

  const handleUpdatePaletteField = (
    key: keyof SectionColorPalette,
    hex: string
  ) => {
    updateSelectedSection((sec) => ({
      ...sec,
      palette: {
        ...sec.palette,
        presetId: 'custom',
        [key]: hex.toUpperCase(),
      },
    }));
  };

  const handleToggleBuiltInElement = (elementId: string) => {
    updateSelectedSection((sec) => {
      const hidden = new Set(sec.hiddenElements);
      if (hidden.has(elementId)) {
        hidden.delete(elementId);
      } else {
        hidden.add(elementId);
      }
      return {
        ...sec,
        hiddenElements: Array.from(hidden),
      };
    });
  };

  // =========================================================================
  // BLOCK ACTIONS INSIDE SELECTED SECTION (Drag Reorder, Edit, Upload)
  // =========================================================================
  const handleAddBlock = (type: PageBlockType) => {
    if (!selectedSection) return;
    const defaultPlacement: PageBlockPlacement =
      selectedSection.kind === 'custom' ? 'top' : 'bottom';
    const blk = createNewBlock(type, defaultPlacement);
    updateSelectedSection((sec) => ({
      ...sec,
      blocks: [...sec.blocks, blk],
    }));
  };

  const handleUpdateBlock = (
    blockId: string,
    patch: Partial<PageBlock> | ((prev: PageBlock) => PageBlock)
  ) => {
    updateSelectedSection((sec) => ({
      ...sec,
      blocks: sec.blocks.map((blk) =>
        blk.id === blockId
          ? typeof patch === 'function'
            ? patch(blk)
            : { ...blk, ...patch }
          : blk
      ),
    }));
  };

  const handleRemoveBlock = (blockId: string) => {
    updateSelectedSection((sec) => ({
      ...sec,
      blocks: sec.blocks.filter((blk) => blk.id !== blockId),
    }));
  };

  const reorderBlocks = (fromId: string, toId: string) => {
    if (!selectedSection || fromId === toId) return;
    const fromIdx = selectedSection.blocks.findIndex((b) => b.id === fromId);
    const toIdx = selectedSection.blocks.findIndex((b) => b.id === toId);
    if (fromIdx === -1 || toIdx === -1) return;
    const nextBlocks = [...selectedSection.blocks];
    const [moved] = nextBlocks.splice(fromIdx, 1);
    nextBlocks.splice(toIdx, 0, moved);
    updateSelectedSection((sec) => ({
      ...sec,
      blocks: nextBlocks,
    }));
  };

  const moveBlockStep = (blockId: string, direction: 'up' | 'down') => {
    if (!selectedSection) return;
    const idx = selectedSection.blocks.findIndex((b) => b.id === blockId);
    if (idx === -1) return;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= selectedSection.blocks.length) return;
    const nextBlocks = [...selectedSection.blocks];
    const [moved] = nextBlocks.splice(idx, 1);
    nextBlocks.splice(targetIdx, 0, moved);
    updateSelectedSection((sec) => ({
      ...sec,
      blocks: nextBlocks,
    }));
  };

  const handleUploadBlockFile = async (
    sectionId: string,
    blockId: string,
    side: 'single' | 'left' | 'right',
    file: File
  ) => {
    const check = validateMediaUploadFile(file, 'any');
    if (!check.valid) {
      setStatusFeedback({
        type: 'error',
        text: check.error || 'Unsupported media file.',
      });
      return;
    }

    const targetKey = `${sectionId}:${blockId}:${side}`;
    setUploadingTargetKey(targetKey);
    setUploadPercent(8);

    const res = await onUploadFileToLibrary(file, (pct) => {
      setUploadPercent(pct);
    });

    setUploadingTargetKey(null);
    setUploadPercent(null);

    if (!res.ok || !res.asset) {
      setStatusFeedback({
        type: 'error',
        text: res.error || 'Upload failed. Check Cloudinary status.',
      });
      return;
    }

    const uploaded = res.asset;
    const posterUrl =
      uploaded.resourceType === 'video'
        ? getCloudinaryVideoPosterUrl(uploaded.secureUrl, { width: 720 })
        : '';

    const nextList = draftSections.map((sec) => {
      if (sec.sectionId !== sectionId) return sec;
      return {
        ...sec,
        blocks: sec.blocks.map((blk) => {
          if (blk.id !== blockId) return blk;
          const prevSlot =
            side === 'left'
              ? blk.leftMedia
              : side === 'right'
              ? blk.rightMedia
              : blk.media;
          const mergedSlot: PageBlockMediaSlot = {
            ...(prevSlot || createEmptyMediaSlot()),
            assetId: uploaded.id,
            publicId: uploaded.publicId,
            secureUrl: uploaded.secureUrl,
            posterUrl,
            resourceType: uploaded.resourceType,
            title: prevSlot?.title || uploaded.title,
          };
          if (side === 'left') return { ...blk, leftMedia: mergedSlot };
          if (side === 'right') return { ...blk, rightMedia: mergedSlot };
          return { ...blk, media: mergedSlot };
        }),
      };
    });

    commitDraft(nextList);
    setStatusFeedback({
      type: 'success',
      text: `Uploaded "${uploaded.title}" to element. Click Save & Publish Layout when ready.`,
    });
  };

  const handlePublish = async () => {
    setStatusFeedback(null);
    const res = await onSaveLayout();
    setStatusFeedback({
      type: res.ok ? 'success' : 'error',
      text: res.message,
    });
  };

  const builtInDef =
    selectedSection?.kind === 'builtin'
      ? BUILTIN_SECTION_ELEMENT_DEFS[
          selectedSection.sectionId as BuiltInPublicSectionId
        ]
      : null;

  return (
    <div className="space-y-6">
      {/* Top Action & Save Bar */}
      <section className="rounded-2xl bg-[#161A2E] border border-[#C8F542]/25 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono-num">
              <span className="text-[#C8F542] font-bold uppercase tracking-wider">
                Full Drag-and-Drop Page Builder
              </span>
              <span aria-hidden="true" className="text-[#9BA3B8]">
                ·
              </span>
              <span className="text-[#F5F6F8]">
                {visibleSectionsCount}/{draftSections.length} sections live
              </span>
              {hasUnsavedChanges && (
                <>
                  <span aria-hidden="true" className="text-[#9BA3B8]">
                    ·
                  </span>
                  <span className="text-amber-300 font-semibold">
                    Unsaved draft changes
                  </span>
                </>
              )}
            </div>
            <p className="text-xs sm:text-sm text-[#9BA3B8]">
              Drag sections to reorder, add new sections anywhere, hide or show any built-in timer or write-up, insert single or paired 2-up mobile images, and pick custom color palettes per section.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowTemplatePicker((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#C8F542]/45 bg-[#101323] px-3.5 py-2.5 text-xs font-bold text-[#C8F542] hover:bg-[#1C213A] cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add Custom Section</span>
            </button>

            <button
              type="button"
              onClick={handlePublish}
              disabled={savingLayout}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8F542] px-4 py-2.5 text-xs font-extrabold text-[#101323] hover:bg-[#d8fa70] disabled:opacity-60 cursor-pointer shadow-md"
            >
              {savingLayout ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="w-4 h-4" aria-hidden="true" />
              )}
              <span>
                {savingLayout ? 'Saving Layout...' : 'Save & Publish Layout'}
              </span>
            </button>

            <button
              type="button"
              onClick={onPreviewLivePage}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#F5F6F8]/15 bg-[#101323] px-3 py-2.5 text-xs font-semibold text-[#F5F6F8] hover:border-[#C8F542]/50 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#C8F542]" aria-hidden="true" />
              <span>View Site</span>
            </button>
          </div>
        </div>

        {/* Custom Section Templates Drawer */}
        {showTemplatePicker && (
          <div className="rounded-xl bg-[#101323] border border-[#C8F542]/35 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-mono-num font-bold uppercase tracking-wider text-[#C8F542]">
                Choose a Section Template (Inserts Below Currently Selected Section)
              </p>
              <button
                type="button"
                onClick={() => setShowTemplatePicker(false)}
                className="text-xs text-[#9BA3B8] hover:text-[#F5F6F8] cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {CUSTOM_SECTION_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.key}
                  type="button"
                  onClick={() =>
                    handleAddCustomSection(tpl.key, selectedSection?.sectionId)
                  }
                  className="text-left rounded-xl bg-[#161A2E] border border-[#F5F6F8]/12 hover:border-[#C8F542] p-3.5 space-y-1.5 transition-colors cursor-pointer"
                >
                  <p className="text-xs font-bold text-[#F5F6F8] flex items-center gap-1.5">
                    <Sparkles
                      className="w-3.5 h-3.5 text-[#C8F542] shrink-0"
                      aria-hidden="true"
                    />
                    <span>{tpl.label}</span>
                  </p>
                  <p className="text-[11px] text-[#9BA3B8] leading-snug">
                    {tpl.description}
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Inline Status & Reset Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#F5F6F8]/10">
          <div className="text-xs">
            {statusFeedback ? (
              <span
                className={`inline-flex items-center gap-1.5 font-medium ${
                  statusFeedback.type === 'success'
                    ? 'text-[#C8F542]'
                    : 'text-red-300'
                }`}
              >
                {statusFeedback.type === 'success' ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>{statusFeedback.text}</span>
              </span>
            ) : (
              <span className="text-[#9BA3B8]">
                Tip: Drag sections on the left by their handle, or use arrows on touch devices.
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {hasUnsavedChanges && (
              <button
                type="button"
                onClick={onResetDraft}
                className="text-xs font-semibold text-[#9BA3B8] hover:text-[#F5F6F8] cursor-pointer"
              >
                Discard Unsaved Draft
              </button>
            )}

            {!confirmingDefaultReset ? (
              <button
                type="button"
                onClick={() => setConfirmingDefaultReset(true)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#9BA3B8] hover:text-[#C8F542] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset Default Order</span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleResetToFactoryDefault}
                  className="rounded-lg bg-red-500/20 border border-red-400/50 px-2.5 py-1 text-[11px] font-bold text-red-200 cursor-pointer"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingDefaultReset(false)}
                  className="text-[11px] text-[#9BA3B8] hover:text-[#F5F6F8] cursor-pointer"
                >
                  Cancel
                </button>
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Main Split Workspace: Left Sections Organizer + Right Section Studio */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: DRAG-AND-DROP SECTIONS STACK */}
        <section
          aria-label="Page sections order"
          className="xl:col-span-5 rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-4 space-y-3"
        >
          <div className="flex items-center justify-between px-1">
            <h2 className="text-sm font-bold text-[#F5F6F8]">
              1. Page Sections Order (Drag & Drop)
            </h2>
            <span className="text-[11px] font-mono-num text-[#9BA3B8]">
              {draftSections.length} sections
            </span>
          </div>

          <div className="space-y-2 max-h-[72vh] overflow-y-auto pr-1">
            {draftSections.map((sec, idx) => {
              const isSelected = selectedSection?.sectionId === sec.sectionId;
              const isDropTarget = dragOverSectionId === sec.sectionId;
              const isHidden = sec.visible === false;
              return (
                <div
                  key={sec.sectionId}
                  draggable
                  onDragStart={(e) => {
                    setDraggedSectionId(sec.sectionId);
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', sec.sectionId);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (draggedSectionId && draggedSectionId !== sec.sectionId) {
                      setDragOverSectionId(sec.sectionId);
                    }
                  }}
                  onDragLeave={() => {
                    if (dragOverSectionId === sec.sectionId) {
                      setDragOverSectionId(null);
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const fromId =
                      draggedSectionId || e.dataTransfer.getData('text/plain');
                    if (fromId) {
                      reorderSections(fromId, sec.sectionId);
                    }
                    setDraggedSectionId(null);
                    setDragOverSectionId(null);
                  }}
                  onDragEnd={() => {
                    setDraggedSectionId(null);
                    setDragOverSectionId(null);
                  }}
                  onClick={() => setSelectedSectionId(sec.sectionId)}
                  className={`group rounded-xl border p-3 transition-colors cursor-pointer ${
                    isDropTarget
                      ? 'border-[#C8F542] bg-[#C8F542]/10'
                      : isSelected
                      ? 'border-[#C8F542] bg-[#101323]'
                      : 'border-[#F5F6F8]/10 bg-[#101323]/70 hover:border-[#F5F6F8]/30'
                  } ${isHidden ? 'opacity-55' : ''}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        title="Drag to reorder section"
                        className="mt-0.5 text-[#9BA3B8] hover:text-[#C8F542] cursor-grab active:cursor-grabbing shrink-0"
                      >
                        <GripVertical className="w-4 h-4" aria-hidden="true" />
                      </span>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono-num text-[#9BA3B8]">
                          <span className="text-[#C8F542] font-bold">
                            #{String(idx + 1).padStart(2, '0')}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="uppercase">
                            {sec.kind === 'custom' ? 'Custom' : 'Built-In'}
                          </span>
                          {(() => {
                            const visibleBlkCount = sec.blocks.filter(
                              (b) => b.afterElementId !== 's3-editorial'
                            ).length;
                            return visibleBlkCount > 0 ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>+{visibleBlkCount} blocks</span>
                              </>
                            ) : null;
                          })()}
                          {sec.hiddenElements.length > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-amber-300">
                                {sec.hiddenElements.length} hidden
                              </span>
                            </>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs sm:text-sm font-bold text-[#F5F6F8] truncate">
                          {sec.title}
                        </p>
                      </div>
                    </div>

                    {/* Section Color Dual Dot Preview */}
                    <div
                      className="flex items-center gap-1 shrink-0 mt-0.5"
                      title="Section background & accent colors"
                    >
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-white/25"
                        style={{ backgroundColor: sec.palette.background }}
                      />
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-white/25"
                        style={{ backgroundColor: sec.palette.accent }}
                      />
                    </div>
                  </div>

                  {/* Quick Controls Bar */}
                  <div
                    className="mt-2.5 pt-2 border-t border-[#F5F6F8]/8 flex items-center justify-between gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveSectionStep(sec.sectionId, 'up')}
                        disabled={idx === 0}
                        aria-label={`Move ${sec.title} up`}
                        className="rounded-md border border-[#F5F6F8]/12 p-1 text-[#9BA3B8] hover:text-[#F5F6F8] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3 h-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSectionStep(sec.sectionId, 'down')}
                        disabled={idx === draftSections.length - 1}
                        aria-label={`Move ${sec.title} down`}
                        className="rounded-md border border-[#F5F6F8]/12 p-1 text-[#9BA3B8] hover:text-[#F5F6F8] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleToggleSectionVisible(sec.sectionId)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#F5F6F8]/12 px-2 py-1 text-[10px] font-semibold text-[#9BA3B8] hover:text-[#F5F6F8] cursor-pointer"
                      >
                        {isHidden ? (
                          <>
                            <EyeOff className="w-3 h-3 text-amber-300" aria-hidden="true" />
                            <span>Hidden</span>
                          </>
                        ) : (
                          <>
                            <Eye className="w-3 h-3 text-[#C8F542]" aria-hidden="true" />
                            <span>Visible</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDuplicateSection(sec)}
                        title="Duplicate as custom section"
                        aria-label={`Duplicate ${sec.title}`}
                        className="rounded-md border border-[#F5F6F8]/12 p-1 text-[#9BA3B8] hover:text-[#C8F542] cursor-pointer"
                      >
                        <Copy className="w-3 h-3" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRemoveSection(sec)}
                        title={
                          sec.kind === 'custom'
                            ? 'Delete custom section'
                            : 'Hide built-in section'
                        }
                        aria-label={
                          sec.kind === 'custom'
                            ? `Delete ${sec.title}`
                            : `Hide ${sec.title}`
                        }
                        className="rounded-md border border-[#F5F6F8]/12 p-1 text-red-400 hover:bg-red-500/15 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => handleAddCustomSection('writeup-paired-images')}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#C8F542]/45 bg-[#101323]/60 py-2.5 text-xs font-bold text-[#C8F542] hover:bg-[#101323] cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Insert New Section at Bottom</span>
          </button>
        </section>

        {/* RIGHT COLUMN: SELECTED SECTION STUDIO */}
        {selectedSection && (
          <section
            aria-label={`Configure ${selectedSection.title}`}
            className="xl:col-span-7 space-y-5"
          >
            {/* 2A. GENERAL SECTION SETTINGS */}
            <div className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#F5F6F8]/10">
                <div>
                  <p className="text-[11px] font-mono-num uppercase tracking-wider text-[#C8F542]">
                    {selectedSection.kind === 'custom'
                      ? 'Custom Section Studio'
                      : 'Built-In Section Studio'}
                  </p>
                  <h3 className="text-lg font-extrabold text-[#F5F6F8]">
                    {selectedSection.title}
                  </h3>
                </div>

                {selectedSection.kind === 'builtin' &&
                  builtInDef?.dedicatedMediaTabLabel && (
                    <button
                      type="button"
                      onClick={() =>
                        onJumpToAdminTab(
                          getDedicatedNavTabForSection(selectedSection.sectionId)
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#C8F542]/40 bg-[#101323] px-3 py-1.5 text-xs font-semibold text-[#C8F542] hover:bg-[#1C213A] cursor-pointer"
                    >
                      <Sliders className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Open {builtInDef.dedicatedMediaTabLabel}</span>
                    </button>
                  )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-[#9BA3B8] mb-1">
                    Section Name (CMS & Anchor Label)
                  </label>
                  <input
                    type="text"
                    value={selectedSection.title}
                    onChange={(e) =>
                      updateSelectedSection((sec) => ({
                        ...sec,
                        title: e.target.value.slice(0, 120),
                        anchorLabel: e.target.value.slice(0, 48),
                      }))
                    }
                    className="w-full rounded-xl bg-[#101323] border border-[#F5F6F8]/15 px-3 py-2 text-sm text-[#F5F6F8]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#9BA3B8] mb-1">
                    Vertical Spacing
                  </label>
                  <select
                    value={selectedSection.padding}
                    onChange={(e) =>
                      updateSelectedSection((sec) => ({
                        ...sec,
                        padding: e.target.value as 'compact' | 'normal' | 'spacious',
                      }))
                    }
                    className="w-full rounded-xl bg-[#101323] border border-[#F5F6F8]/15 px-3 py-2 text-sm text-[#F5F6F8]"
                  >
                    <option value="compact">Compact</option>
                    <option value="normal">Standard</option>
                    <option value="spacious">Spacious</option>
                  </select>
                </div>
              </div>
            </div>

            {/* 2B. COLOR PALETTE STUDIO */}
            <div className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Palette className="w-4 h-4 text-[#C8F542]" aria-hidden="true" />
                  <h4 className="text-sm font-bold text-[#F5F6F8]">
                    2. Section Color Palette
                  </h4>
                </div>
                {builtInDef && (
                  <button
                    type="button"
                    onClick={() =>
                      handleSelectPalettePreset(builtInDef.defaultPaletteId)
                    }
                    className="text-[11px] font-semibold text-[#9BA3B8] hover:text-[#C8F542] cursor-pointer"
                  >
                    Reset to Section Default
                  </button>
                )}
              </div>

              {/* Preset Palette Swatches */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {SECTION_PALETTE_PRESETS.map((preset) => {
                  const active = selectedSection.palette.presetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectPalettePreset(preset.id)}
                      className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-[#C8F542] bg-[#101323]'
                          : 'border-[#F5F6F8]/12 bg-[#101323]/60 hover:border-[#F5F6F8]/30'
                      }`}
                    >
                      <span
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-white/20"
                        style={{ backgroundColor: preset.palette.background }}
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: preset.palette.accent }}
                        />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[11px] font-bold text-[#F5F6F8] truncate">
                          {preset.name}
                        </span>
                        <span className="block text-[10px] text-[#9BA3B8] uppercase">
                          {preset.mode}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Custom Hex Color Pickers */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
                {(
                  [
                    ['background', 'Background'],
                    ['surface', 'Card Surface'],
                    ['text', 'Primary Text'],
                    ['mutedText', 'Muted Text'],
                    ['accent', 'Accent & CTA'],
                    ['accentText', 'CTA Button Text'],
                  ] as Array<[keyof SectionColorPalette, string]>
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex items-center justify-between gap-2 rounded-xl bg-[#101323] border border-[#F5F6F8]/12 px-2.5 py-2 cursor-pointer"
                  >
                    <span className="text-[11px] font-medium text-[#9BA3B8] truncate">
                      {label}
                    </span>
                    <span className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[10px] font-mono-num text-[#F5F6F8]">
                        {selectedSection.palette[key]}
                      </span>
                      <input
                        type="color"
                        value={selectedSection.palette[key]}
                        onChange={(e) =>
                          handleUpdatePaletteField(key, e.target.value)
                        }
                        className="h-6 w-6 rounded cursor-pointer border-0 bg-transparent p-0"
                      />
                    </span>
                  </label>
                ))}
              </div>

              {/* Live Section Palette Sample Card */}
              <div
                style={{
                  backgroundColor: selectedSection.palette.background,
                  borderColor: selectedSection.palette.borderColor,
                }}
                className="rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <span
                    className="block text-[10px] font-mono-num font-bold uppercase tracking-widest"
                    style={{ color: selectedSection.palette.accent }}
                  >
                    Live Palette Preview
                  </span>
                  <p
                    className="text-sm font-bold"
                    style={{ color: selectedSection.palette.text }}
                  >
                    Headline text on chosen background
                  </p>
                  <p
                    className="text-xs"
                    style={{ color: selectedSection.palette.mutedText }}
                  >
                    Supporting muted description text
                  </p>
                </div>
                <span
                  style={{
                    backgroundColor: selectedSection.palette.accent,
                    color: selectedSection.palette.accentText,
                  }}
                  className="inline-flex items-center justify-center rounded-lg px-3.5 py-2 text-xs font-extrabold shrink-0"
                >
                  Button Preview
                </span>
              </div>
            </div>

            {/* 2C. BUILT-IN ELEMENTS VISIBILITY TOGGLES (REMOVE/RESTORE COUNTDOWN, COPY, MEDIA, ETC.) */}
            {selectedSection.kind === 'builtin' && builtInDef && (
              <div className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-5 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-[#F5F6F8]">
                      3. Show or Remove Built-In Elements in This Section
                    </h4>
                    <p className="text-[11px] text-[#9BA3B8]">
                      Uncheck any element (such as countdown timers, videos, headlines, or buttons) to remove it from the live page.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {builtInDef.elements.map((el) => {
                    const isHidden = selectedSection.hiddenElements.includes(el.id);
                    return (
                      <button
                        key={el.id}
                        type="button"
                        onClick={() => handleToggleBuiltInElement(el.id)}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                          isHidden
                            ? 'bg-[#101323]/40 border-red-400/25 text-[#9BA3B8]'
                            : 'bg-[#101323] border-[#F5F6F8]/12 text-[#F5F6F8] hover:border-[#C8F542]/45'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                              isHidden
                                ? 'border-[#9BA3B8]/40 bg-transparent'
                                : 'border-[#C8F542] bg-[#C8F542] text-[#101323]'
                            }`}
                          >
                            {!isHidden && <Check className="w-3 h-3" aria-hidden="true" />}
                          </span>
                          <span className="text-xs font-semibold truncate">
                            {el.label}
                          </span>
                        </span>
                        <span className="text-[10px] font-mono-num uppercase text-[#9BA3B8] shrink-0">
                          {isHidden ? 'Removed' : 'Active'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 2D. MODULAR ELEMENTS / BLOCKS DRAG-AND-DROP CANVAS */}
            <div className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-5 space-y-4">
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-[#F5F6F8]">
                  {selectedSection.kind === 'custom'
                    ? '3. Section Elements (Drag & Drop Order)'
                    : '4. Add Extra Elements Inside This Section (Single Media, Paired 2-Up Images, Write-Ups)'}
                </h4>
                <p className="text-[11px] text-[#9BA3B8]">
                  Click any element below to insert it into "{selectedSection.title}". Drag blocks by their handle to reorder them.
                </p>
              </div>

              {/* Add Element Palette */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {ADD_BLOCK_OPTIONS.map((opt) => (
                  <button
                    key={opt.type}
                    type="button"
                    onClick={() => handleAddBlock(opt.type)}
                    className="rounded-xl bg-[#101323] border border-[#F5F6F8]/12 hover:border-[#C8F542] p-2.5 text-left transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#C8F542]">
                      {renderBlockTypeIcon(opt.type)}
                      <span className="truncate">{opt.label}</span>
                    </div>
                    <p className="mt-0.5 text-[10px] text-[#9BA3B8] truncate">
                      {opt.hint}
                    </p>
                  </button>
                ))}
              </div>

              {/* Existing Blocks Stack */}
              {(() => {
                const visiblePageBlocks = selectedSection.blocks.filter(
                  (b) => b.afterElementId !== 's3-editorial'
                );
                if (visiblePageBlocks.length === 0) {
                  return (
                    <div className="rounded-xl bg-[#101323]/60 border border-dashed border-[#F5F6F8]/15 p-6 text-center">
                      <p className="text-xs font-semibold text-[#F5F6F8]">
                        No custom blocks added to this section yet.
                      </p>
                      <p className="mt-1 text-[11px] text-[#9BA3B8]">
                        Click any element button above to add a write-up, single image/video, paired 2-up mobile images, button, or countdown timer.
                      </p>
                    </div>
                  );
                }
                return (
                  <div className="space-y-3">
                    {visiblePageBlocks.map((block, bIdx) => {
                    const isBlockDropTarget = dragOverBlockId === block.id;
                    return (
                      <div
                        key={block.id}
                        draggable
                        onDragStart={(e) => {
                          setDraggedBlockId(block.id);
                          e.dataTransfer.effectAllowed = 'move';
                          e.dataTransfer.setData('text/plain', block.id);
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          if (draggedBlockId && draggedBlockId !== block.id) {
                            setDragOverBlockId(block.id);
                          }
                        }}
                        onDragLeave={() => {
                          if (dragOverBlockId === block.id) {
                            setDragOverBlockId(null);
                          }
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          const fromId =
                            draggedBlockId ||
                            e.dataTransfer.getData('text/plain');
                          if (fromId) {
                            reorderBlocks(fromId, block.id);
                          }
                          setDraggedBlockId(null);
                          setDragOverBlockId(null);
                        }}
                        onDragEnd={() => {
                          setDraggedBlockId(null);
                          setDragOverBlockId(null);
                        }}
                        className={`rounded-xl border p-4 space-y-3.5 transition-colors ${
                          isBlockDropTarget
                            ? 'border-[#C8F542] bg-[#C8F542]/10'
                            : 'border-[#F5F6F8]/14 bg-[#101323]'
                        }`}
                      >
                        {/* Block Header Bar */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#F5F6F8]/10">
                          <div className="flex items-center gap-2">
                            <span
                              title="Drag to reorder element"
                              className="text-[#9BA3B8] hover:text-[#C8F542] cursor-grab active:cursor-grabbing"
                            >
                              <GripVertical className="w-4 h-4" aria-hidden="true" />
                            </span>
                            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#C8F542] uppercase font-mono-num">
                              {renderBlockTypeIcon(block.type)}
                              <span>
                                #{bIdx + 1} · {block.type.replace('-', ' ')}
                              </span>
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {selectedSection.kind === 'builtin' && (
                              <select
                                aria-label="Placement inside built-in section"
                                value={block.placement}
                                onChange={(e) =>
                                  handleUpdateBlock(block.id, {
                                    placement: e.target.value as PageBlockPlacement,
                                  })
                                }
                                className="rounded-lg bg-[#161A2E] border border-[#F5F6F8]/15 px-2 py-1 text-[11px] text-[#F5F6F8]"
                              >
                                <option value="top">Before Content (Top)</option>
                                <option value="bottom">
                                  After Content (Bottom)
                                </option>
                              </select>
                            )}

                            <button
                              type="button"
                              onClick={() => moveBlockStep(block.id, 'up')}
                              disabled={bIdx === 0}
                              aria-label="Move element up"
                              className="rounded-md border border-[#F5F6F8]/12 p-1 text-[#9BA3B8] hover:text-[#F5F6F8] disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveBlockStep(block.id, 'down')}
                              disabled={bIdx === visiblePageBlocks.length - 1}
                              aria-label="Move element down"
                              className="rounded-md border border-[#F5F6F8]/12 p-1 text-[#9BA3B8] hover:text-[#F5F6F8] disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveBlock(block.id)}
                              aria-label="Remove element"
                              className="inline-flex items-center gap-1 rounded-md border border-red-400/30 px-2 py-1 text-[11px] font-semibold text-red-300 hover:bg-red-500/15 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" aria-hidden="true" />
                              <span>Remove</span>
                            </button>
                          </div>
                        </div>

                        {/* HEADING FIELDS */}
                        {block.type === 'heading' && (
                          <div className="space-y-2.5">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                              <input
                                type="text"
                                value={block.kicker || ''}
                                onChange={(e) =>
                                  handleUpdateBlock(block.id, {
                                    kicker: e.target.value,
                                  })
                                }
                                placeholder="Kicker label (optional)"
                                className="rounded-lg bg-[#161A2E] border border-[#F5F6F8]/12 px-3 py-2 text-xs text-[#F5F6F8]"
                              />
                              <select
                                value={block.headingLevel || 'h2'}
                                onChange={(e) =>
                                  handleUpdateBlock(block.id, {
                                    headingLevel: e.target.value as 'h2' | 'h3',
                                  })
                                }
                                className="rounded-lg bg-[#161A2E] border border-[#F5F6F8]/12 px-3 py-2 text-xs text-[#F5F6F8]"
                              >
                                <option value="h2">Large Section Title (H2)</option>
                                <option value="h3">Sub-Heading (H3)</option>
                              </select>
                              <select
                                value={block.align || 'left'}
                                onChange={(e) =>
                                  handleUpdateBlock(block.id, {
                                    align: e.target.value as 'left' | 'center',
                                  })
                                }
                                className="rounded-lg bg-[#161A2E] border border-[#F5F6F8]/12 px-3 py-2 text-xs text-[#F5F6F8]"
                              >
                                <option value="left">Align Left</option>
                                <option value="center">Align Center</option>
                              </select>
                            </div>
                            <input
                              type="text"
                              value={block.heading || ''}
                              onChange={(e) =>
                                handleUpdateBlock(block.id, {
                                  heading: e.target.value,
                                })
                              }
                              placeholder="Enter heading text"
                              className="w-full rounded-lg bg-[#161A2E] border border-[#F5F6F8]/12 px-3 py-2 text-sm font-bold text-[#F5F6F8]"
                            />
                          </div>
                        )}

                        {/* WRITE-UP TEXT FIELDS */}
                        {block.type === 'text' && (
                          <div className="space-y-2.5">
                            <textarea
                              rows={3}
                              value={block.text || ''}
                              onChange={(e) =>
                                handleUpdateBlock(block.id, {
                                  text: e.target.value,
                                })
                              }
                              placeholder="Write your copy here..."
                              className="w-full rounded-lg bg-[#161A2E] border border-[#F5F6F8]/12 px-3 py-2 text-xs sm:text-sm text-[#F5F6F8]"
                            />
                            <div className="grid grid-cols-2 gap-2.5">
                              <select
                                value={block.tone || 'normal'}
                                onChange={(e) =>
                                  handleUpdateBlock(block.id, {
                                    tone: e.target.value as PageBlock['tone'],
                                  })
                                }
                                className="rounded-lg bg-[#161A2E] border border-[#F5F6F8]/12 px-3 py-2 text-xs text-[#F5F6F8]"
                              >
                                <option value="normal">Standard Write-Up</option>
                                <option value="lead">Emphasized Lead Copy</option>
                                <option value="muted">Secondary / Note Copy</option>
                                <option value="highlight-card">
                                  Framed Highlight Card
                                </option>
                              </select>
                              <select
                                value={block.align || 'left'}
                                onChange={(e) =>
                                  handleUpdateBlock(block.id, {
                                    align: e.target.value as 'left' | 'center',
                                  })
                                }
                                className="rounded-lg bg-[#161A2E] border border-[#F5F6F8]/12 px-3 py-2 text-xs text-[#F5F6F8]"
                              >
                                <option value="left">Align Left</option>
                                <option value="center">Align Center</option>
                              </select>
                            </div>
                          </div>
                        )}

                        {/* SINGLE IMAGE OR VIDEO */}
                        {block.type === 'single-media' && (
                          <div className="space-y-3">
                            <div className="grid grid-cols-2 gap-2.5">
                              <div>
                                <label className="block text-[10px] text-[#9BA3B8] mb-1">
                                  Aspect Ratio
                                </label>
                                <select
                                  value={block.aspectRatio || '16:9'}
                                  onChange={(e) =>
                                    handleUpdateBlock(block.id, {
                                      aspectRatio: e.target
                                        .value as PageBlock['aspectRatio'],
                                    })
                                  }
                                  className="w-full rounded-lg bg-[#161A2E] border border-[#F5F6F8]/12 px-2.5 py-1.5 text-xs text-[#F5F6F8]"
                                >
                                  <option value="16:9">16:9 Widescreen</option>
                                  <option value="4:3">4:3 Standard</option>
                                  <option value="1:1">1:1 Square</option>
                                  <option value="9:16">9:16 Portrait</option>
                                  <option value="auto">Natural Height</option>
                                </select>
                              </div>
                              <div>
                                <label className="block text-[10px] text-[#9BA3B8] mb-1">
                                  Width on Desktop
                                </label>
                                <select
                                  value={block.maxWidth || 'full'}
                                  onChange={(e) =>
                                    handleUpdateBlock(block.id, {
                                      maxWidth: e.target.value as PageBlock['maxWidth'],
                                    })
                                  }
                                  className="w-full rounded-lg bg-[#161A2E] border border-[#F5F6F8]/12 px-2.5 py-1.5 text-xs text-[#F5F6F8]"
                                >
                                  <option value="full">Full Container Width</option>
                                  <option value="large">Large Centered</option>
                                  <option value="medium">Medium Compact</option>
                                </select>
                              </div>
                            </div>

                            <MediaSlotEditorCard
                              label="Single Visual (Image or Video)"
                              slot={block.media}
                              aspectRatio={block.aspectRatio || '16:9'}
                              uploading={
                                uploadingTargetKey ===
                                `${selectedSection.sectionId}:${block.id}:single`
                              }
                              uploadProgress={uploadPercent}
                              onUploadFile={(file) =>
                                handleUploadBlockFile(
                                  selectedSection.sectionId,
                                  block.id,
                                  'single',
                                  file
                                )
                              }
                              onPickLibrary={() =>
                                onOpenBlockAssetPicker({
                                  sectionId: selectedSection.sectionId,
                                  blockId: block.id,
                                  side: 'single',
                                })
                              }
                              onOpenCrop={() => {
                                if (!block.media?.secureUrl) return;
                                onOpenBlockCropModal({
                                  sectionId: selectedSection.sectionId,
                                  blockId: block.id,
                                  side: 'single',
                                  title:
                                    block.media.title ||
                                    `${selectedSection.title} Single Visual`,
                                  imageUrl: block.media.secureUrl,
                                  defaultAspect:
                                    block.aspectRatio && block.aspectRatio !== 'auto'
                                      ? block.aspectRatio
                                      : '16:9',
                                });
                              }}
                              onUpdateSlot={(patch) =>
                                handleUpdateBlock(block.id, (prev) => ({
                                  ...prev,
                                  media: {
                                    ...(prev.media || createEmptyMediaSlot()),
                                    ...patch,
                                  },
                                }))
                              }
                              onClearMedia={() =>
                                handleUpdateBlock(block.id, {
                                  media: createEmptyMediaSlot(),
                                })
                              }
                            />
                          </div>
                        )}

                        {/* PAIRED 2 IMAGES SIDE-BY-SIDE (ALWAYS 2-UP ON MOBILE) */}
                        {block.type === 'paired-images' && (
                          <div className="space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#161A2E] border border-[#C8F542]/25 px-3 py-2">
                              <span className="text-[11px] font-semibold text-[#C8F542]">
                                Paired Layout: Displays Left & Right side-by-side even on mobile screens
                              </span>
                              <select
                                aria-label="Paired aspect ratio"
                                value={block.pairedAspectRatio || '4:3'}
                                onChange={(e) =>
                                  handleUpdateBlock(block.id, {
                                    pairedAspectRatio: e.target
                                      .value as PageBlock['pairedAspectRatio'],
                                  })
                                }
                                className="rounded-md bg-[#101323] border border-[#F5F6F8]/15 px-2 py-1 text-[11px] text-[#F5F6F8]"
                              >
                                <option value="4:3">4:3 Match</option>
                                <option value="1:1">1:1 Square Match</option>
                                <option value="16:9">16:9 Match</option>
                                <option value="9:16">9:16 Tall Match</option>
                              </select>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                              <MediaSlotEditorCard
                                label="Left Image / Video"
                                slot={block.leftMedia}
                                aspectRatio={block.pairedAspectRatio || '4:3'}
                                uploading={
                                  uploadingTargetKey ===
                                  `${selectedSection.sectionId}:${block.id}:left`
                                }
                                uploadProgress={uploadPercent}
                                onUploadFile={(file) =>
                                  handleUploadBlockFile(
                                    selectedSection.sectionId,
                                    block.id,
                                    'left',
                                    file
                                  )
                                }
                                onPickLibrary={() =>
                                  onOpenBlockAssetPicker({
                                    sectionId: selectedSection.sectionId,
                                    blockId: block.id,
                                    side: 'left',
                                  })
                                }
                                onOpenCrop={() => {
                                  if (!block.leftMedia?.secureUrl) return;
                                  onOpenBlockCropModal({
                                    sectionId: selectedSection.sectionId,
                                    blockId: block.id,
                                    side: 'left',
                                    title:
                                      block.leftMedia.title || 'Left Paired Image',
                                    imageUrl: block.leftMedia.secureUrl,
                                    defaultAspect: block.pairedAspectRatio || '4:3',
                                  });
                                }}
                                onUpdateSlot={(patch) =>
                                  handleUpdateBlock(block.id, (prev) => ({
                                    ...prev,
                                    leftMedia: {
                                      ...(prev.leftMedia || createEmptyMediaSlot()),
                                      ...patch,
                                    },
                                  }))
                                }
                                onClearMedia={() =>
                                  handleUpdateBlock(block.id, {
                                    leftMedia: createEmptyMediaSlot(),
                                  })
                                }
                              />

                              <MediaSlotEditorCard
                                label="Right Image / Video"
                                slot={block.rightMedia}
                                aspectRatio={block.pairedAspectRatio || '4:3'}
                                uploading={
                                  uploadingTargetKey ===
                                  `${selectedSection.sectionId}:${block.id}:right`
                                }
                                uploadProgress={uploadPercent}
                                onUploadFile={(file) =>
                                  handleUploadBlockFile(
                                    selectedSection.sectionId,
                                    block.id,
                                    'right',
                                    file
                                  )
                                }
                                onPickLibrary={() =>
                                  onOpenBlockAssetPicker({
                                    sectionId: selectedSection.sectionId,
                                    blockId: block.id,
                                    side: 'right',
                                  })
                                }
                                onOpenCrop={() => {
                                  if (!block.rightMedia?.secureUrl) return;
                                  onOpenBlockCropModal({
                                    sectionId: selectedSection.sectionId,
                                    blockId: block.id,
                                    side: 'right',
                                    title:
                                      block.rightMedia.title || 'Right Paired Image',
                                    imageUrl: block.rightMedia.secureUrl,
                                    defaultAspect: block.pairedAspectRatio || '4:3',
                                  });
                                }}
                                onUpdateSlot={(patch) =>
                                  handleUpdateBlock(block.id, (prev) => ({
                                    ...prev,
                                    rightMedia: {
                                      ...(prev.rightMedia || createEmptyMediaSlot()),
                                      ...patch,
                                    },
                                  }))
                                }
                                onClearMedia={() =>
                                  handleUpdateBlock(block.id, {
                                    rightMedia: createEmptyMediaSlot(),
                                  })
                                }
                              />
                            </div>

                            <input
                              type="text"
                              value={block.pairedCaption || ''}
                              onChange={(e) =>
                                handleUpdateBlock(block.id, {
                                  pairedCaption: e.target.value,
                                })
                              }
                              placeholder="Shared caption below paired visuals (optional)"
                              className="w-full rounded-lg bg-[#161A2E] border border-[#F5F6F8]/12 px-3 py-2 text-xs text-[#F5F6F8]"
                            />
                          </div>
                        )}

                        {/* COUNTDOWN TIMER */}
                        {block.type === 'countdown' && (
                          <div className="space-y-2.5">
                            <input
                              type="text"
                              value={block.countdownHeading || ''}
                              onChange={(e) =>
                                handleUpdateBlock(block.id, {
                                  countdownHeading: e.target.value,
                                })
                              }
                              placeholder="Countdown timer heading"
                              className="w-full rounded-lg bg-[#161A2E] border border-[#F5F6F8]/12 px-3 py-2 text-xs font-semibold text-[#F5F6F8]"
                            />
                            <input
                              type="text"
                              value={block.countdownNote || ''}
                              onChange={(e) =>
                                handleUpdateBlock(block.id, {
                                  countdownNote: e.target.value,
                                })
                              }
                              placeholder="Supporting countdown note (optional)"
                              className="w-full rounded-lg bg-[#161A2E] border border-[#F5F6F8]/12 px-3 py-2 text-xs text-[#F5F6F8]"
                            />
                          </div>
                        )}

                        {/* CTA BUTTON */}
                        {block.type === 'cta' && (
                          <div className="space-y-2.5">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <input
                                type="text"
                                value={block.ctaLabel || ''}
                                onChange={(e) =>
                                  handleUpdateBlock(block.id, {
                                    ctaLabel: e.target.value,
                                  })
                                }
                                placeholder="Button text (e.g. GET ACCESS NOW)"
                                className="rounded-lg bg-[#161A2E] border border-[#F5F6F8]/12 px-3 py-2 text-xs font-bold text-[#F5F6F8]"
                              />
                              <select
                                value={block.ctaMode || 'whatsapp'}
                                onChange={(e) =>
                                  handleUpdateBlock(block.id, {
                                    ctaMode: e.target.value as PageBlock['ctaMode'],
                                  })
                                }
                                className="rounded-lg bg-[#161A2E] border border-[#F5F6F8]/12 px-3 py-2 text-xs text-[#F5F6F8]"
                              >
                                <option value="whatsapp">
                                  Open WhatsApp Access Link
                                </option>
                                <option value="section">
                                  Scroll to Page Section (#anchor)
                                </option>
                                <option value="url">External HTTPS Link</option>
                              </select>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                              {block.ctaMode !== 'whatsapp' && (
                                <input
                                  type="text"
                                  value={block.ctaHref || ''}
                                  onChange={(e) =>
                                    handleUpdateBlock(block.id, {
                                      ctaHref: e.target.value,
                                    })
                                  }
                                  placeholder={
                                    block.ctaMode === 'section'
                                      ? '#pricing-and-offer'
                                      : 'https://...'
                                  }
                                  className="sm:col-span-1 rounded-lg bg-[#161A2E] border border-[#F5F6F8]/12 px-3 py-2 text-xs text-[#F5F6F8]"
                                />
                              )}
                              <select
                                value={block.ctaStyle || 'accent'}
                                onChange={(e) =>
                                  handleUpdateBlock(block.id, {
                                    ctaStyle: e.target.value as PageBlock['ctaStyle'],
                                  })
                                }
                                className="rounded-lg bg-[#161A2E] border border-[#F5F6F8]/12 px-3 py-2 text-xs text-[#F5F6F8]"
                              >
                                <option value="accent">Solid Accent Button</option>
                                <option value="surface">Surface Card Button</option>
                                <option value="outline">Outline Button</option>
                              </select>
                              <select
                                value={block.align || 'left'}
                                onChange={(e) =>
                                  handleUpdateBlock(block.id, {
                                    align: e.target.value as 'left' | 'center',
                                  })
                                }
                                className="rounded-lg bg-[#161A2E] border border-[#F5F6F8]/12 px-3 py-2 text-xs text-[#F5F6F8]"
                              >
                                <option value="left">Align Left</option>
                                <option value="center">Align Center</option>
                              </select>
                            </div>
                          </div>
                        )}

                        {/* BULLET LIST */}
                        {block.type === 'bullet-list' && (
                          <div className="space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <select
                                value={block.listStyle || 'check'}
                                onChange={(e) =>
                                  handleUpdateBlock(block.id, {
                                    listStyle: e.target
                                      .value as 'check' | 'numbered',
                                  })
                                }
                                className="rounded-lg bg-[#161A2E] border border-[#F5F6F8]/12 px-2.5 py-1.5 text-xs text-[#F5F6F8]"
                              >
                                <option value="check">Checkmark List</option>
                                <option value="numbered">Numbered Steps</option>
                              </select>

                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateBlock(block.id, (prev) => ({
                                    ...prev,
                                    items: [...(prev.items || []), 'New list item'],
                                  }))
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-[#C8F542]/40 px-2.5 py-1 text-[11px] font-bold text-[#C8F542] cursor-pointer"
                              >
                                <Plus className="w-3 h-3" aria-hidden="true" />
                                <span>Add Bullet</span>
                              </button>
                            </div>

                            <div className="space-y-1.5">
                              {(block.items || []).map((item, itemIdx) => (
                                <div
                                  key={`${block.id}-row-${itemIdx}`}
                                  className="flex items-center gap-2"
                                >
                                  <input
                                    type="text"
                                    value={item}
                                    onChange={(e) =>
                                      handleUpdateBlock(block.id, (prev) => ({
                                        ...prev,
                                        items: (prev.items || []).map((row, idx) =>
                                          idx === itemIdx ? e.target.value : row
                                        ),
                                      }))
                                    }
                                    className="flex-1 rounded-lg bg-[#161A2E] border border-[#F5F6F8]/12 px-3 py-1.5 text-xs text-[#F5F6F8]"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleUpdateBlock(block.id, (prev) => ({
                                        ...prev,
                                        items: (prev.items || []).filter(
                                          (_, idx) => idx !== itemIdx
                                        ),
                                      }))
                                    }
                                    aria-label="Remove bullet"
                                    className="rounded-md p-1.5 text-red-400 hover:bg-red-500/15 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* SPACER / DIVIDER */}
                        {block.type === 'spacer' && (
                          <div className="grid grid-cols-2 gap-2.5">
                            <label className="flex items-center gap-2 rounded-lg bg-[#161A2E] border border-[#F5F6F8]/12 px-3 py-2 text-xs text-[#F5F6F8] cursor-pointer">
                              <input
                                type="checkbox"
                                checked={block.showDivider !== false}
                                onChange={(e) =>
                                  handleUpdateBlock(block.id, {
                                    showDivider: e.target.checked,
                                  })
                                }
                              />
                              <span>Show Divider Line</span>
                            </label>
                            <select
                              value={block.spacerSize || 'md'}
                              onChange={(e) =>
                                handleUpdateBlock(block.id, {
                                  spacerSize: e.target.value as 'sm' | 'md' | 'lg',
                                })
                              }
                              className="rounded-lg bg-[#161A2E] border border-[#F5F6F8]/12 px-3 py-2 text-xs text-[#F5F6F8]"
                            >
                              <option value="sm">Small Space</option>
                              <option value="md">Medium Space</option>
                              <option value="lg">Large Space</option>
                            </select>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
                  );
                })()}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
