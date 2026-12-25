import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Crop,
  Eye,
  EyeOff,
  FolderOpen,
  Image as ImageIcon,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Video,
} from 'lucide-react';
import {
  LANDING_COPY_FIELDS,
  LandingCopyFieldDefinition,
  LandingCopyOverrides,
  MAX_LANDING_COPY_VALUE_LENGTH,
  sanitizeLandingCopyOverrides,
} from '../utils/landingCopy';
import {
  MediaAssetRecord,
  MediaFocalPosition,
  MediaObjectFit,
  SectionAssignmentRecord,
  SectionSlotDefinition,
  getCloudinaryVideoPosterUrl,
  getOptimizedCloudinaryUrl,
  parseCloudinaryCropFromUrl,
} from '../utils/mediaLibrary';
import {
  FOCAL_POSITION_OPTIONS,
  OBJECT_FIT_OPTIONS,
  validateMediaUploadFile,
} from '../utils/websiteMediaManager';
import { snapshotBrowserFile } from '../utils/cloudinaryUploadClient';
import { PROBLEM_POINTS, PROOF_AREAS, SOLUTION_CARDS } from '../data/landingContent';
import {
  collectAfterProofCards,
  collectBeforeProofCards,
  MAX_BEFORE_AFTER_COPY_PAIRS,
  type BeforeAfterSingleCard,
  type ProofGalleryCard,
  type ProofPhase,
} from '../utils/beforeAfterPairs';
import type {
  Section2SalesLetterDocument,
  Section2SeedMediaOptions,
} from '../utils/section2SalesLetter';
import { Section2SalesLetterEditor } from './Section2SalesLetterEditor';

import aiVideoWorldDesktop from '../assets/images/ai_video_world_1080.webp';
import aiImagePortraitDesktop from '../assets/images/ai_image_portrait_800.webp';
import aiAnimatedCharacterDesktop from '../assets/images/ai_animated_character_800.webp';
import aiLuxuryAdvertisementDesktop from '../assets/images/ai_luxury_advertisement_1080.webp';

const BUNDLED_SOLUTION_PREVIEWS: Record<string, string> = {
  'resource-ai-video-tools': aiVideoWorldDesktop,
  'resource-ai-image-generation': aiImagePortraitDesktop,
  'resource-animation-portraits': aiAnimatedCharacterDesktop,
  'resource-ai-advertisement': aiLuxuryAdvertisementDesktop,
};

const HERO_DEFAULT_VIDEO_URL =
  'https://res.cloudinary.com/militotech/video/upload/v1775935147/AI_Runway_Video_ypt04f.mp4';

export type UnifiedEditorSectionTab =
  | 'hero-section'
  | 'problem-section'
  | 'solution-section'
  | 'testimonials-and-proof'
  | 'pricing-faq-footer';

export interface UnifiedSectionEditorProps {
  sectionTab: UnifiedEditorSectionTab;
  savedOverrides: LandingCopyOverrides;
  savingCopy: boolean;
  onPublishOverrides: (
    nextOverrides: LandingCopyOverrides
  ) => Promise<{ ok: boolean; message: string }>;
  allSlots: SectionSlotDefinition[];
  assignments: Record<string, SectionAssignmentRecord>;
  onUploadFileToSlot: (
    slotDef: SectionSlotDefinition,
    file: File,
    onProgress: (percent: number) => void
  ) => Promise<{ ok: boolean; error?: string }>;
  onOpenAssetPicker: (slotDef: SectionSlotDefinition) => void;
  onOpenCropModal: (options: {
    slotDef: SectionSlotDefinition;
    title: string;
    imageUrl: string;
  }) => void;
  onOpenPreview: (media: {
    title: string;
    secureUrl: string;
    resourceType: 'image' | 'video';
    publicId: string;
  }) => void;
  onToggleSlotVisible: (slotDef: SectionSlotDefinition, visible: boolean) => void;
  onUpdateSlotPresentation: (
    slotDef: SectionSlotDefinition,
    updates: {
      focalPosition?: MediaFocalPosition;
      objectFit?: MediaObjectFit;
      assetTitle?: string;
      altText?: string;
    }
  ) => Promise<{ ok: boolean; error?: string }>;
  onMoveSlotOrder: (
    slotDef: SectionSlotDefinition,
    orderedSlots: SectionSlotDefinition[],
    direction: 'up' | 'down'
  ) => void;
  onClearSlot: (slotDef: SectionSlotDefinition) => void;
  onAddDynamicSlot: (
    group:
      | 'owner-highlight'
      | 'introducing-comparison'
      | 'proof-feedback'
      | 'proof-creation'
      | 'proof-screenshot'
      | 'solution-extra'
      | 'hero-swipe'
  ) => SectionSlotDefinition | void;
  onAddBeforeAfterCard?: () => SectionSlotDefinition | void;
  onDeleteBeforeAfterCard?: (card: BeforeAfterSingleCard) => void;
  onAddProofCard?: (phase: ProofPhase) => SectionSlotDefinition | void;
  onDeleteProofCard?: (card: ProofGalleryCard) => void;
  onDeleteSolutionExtraSlot?: (slotId: string) => void;
  onDeleteHeroSwipeSlot?: (slotId: string) => void;
  onUploadBatchToGroup?: (
    group:
      | 'owner-highlight'
      | 'introducing-comparison'
      | 'proof-feedback'
      | 'proof-creation'
      | 'proof-screenshot',
    files: File[],
    onProgress: (info: { current: number; total: number; percent: number }) => void
  ) => Promise<{
    ok: boolean;
    uploadedCount: number;
    error?: string;
    createdSlotIds: string[];
  }>;
  onJumpToOffers?: () => void;
  focusBelowFaqToken?: number;
  onJumpToBelowFaqSwipe?: () => void;
  section2SalesLetter?: Section2SalesLetterDocument | null;
  section2FallbackSeed?: Section2SeedMediaOptions;
  savingSection2?: boolean;
  mediaAssets?: MediaAssetRecord[];
  onPublishSection2?: (
    doc: Section2SalesLetterDocument
  ) => Promise<{ ok: boolean; message: string; document?: Section2SalesLetterDocument }>;
  onUploadFileForSection2?: (
    file: File,
    onProgress: (percent: number) => void
  ) => Promise<{ ok: boolean; asset?: MediaAssetRecord; error?: string }>;
}

const FIELD_BY_KEY = new Map<string, LandingCopyFieldDefinition>(
  LANDING_COPY_FIELDS.map((f) => [f.key, f])
);

function buildDraftMap(overrides: LandingCopyOverrides): Record<string, string> {
  const map: Record<string, string> = {};
  for (const field of LANDING_COPY_FIELDS) {
    map[field.key] =
      typeof overrides[field.key] === 'string'
        ? overrides[field.key]
        : field.defaultValue;
  }
  return map;
}

interface SlotMediaPreviewCardProps {
  slotDef: SectionSlotDefinition;
  assignment?: SectionAssignmentRecord;
  fallbackPreviewUrl?: string;
  fallbackPreviewType?: 'image' | 'video';
  fallbackLabel?: string;
  orderedSiblings?: SectionSlotDefinition[];
  siblingIndex?: number;
  aspectHint?: '16:9' | '4:3' | '9:16' | 'auto';
  onUploadFile: (
    slotDef: SectionSlotDefinition,
    file: File,
    onProgress: (percent: number) => void
  ) => Promise<{ ok: boolean; error?: string }>;
  onOpenLibrary: (slotDef: SectionSlotDefinition) => void;
  onOpenCrop: (options: {
    slotDef: SectionSlotDefinition;
    title: string;
    imageUrl: string;
  }) => void;
  onOpenPreview: (media: {
    title: string;
    secureUrl: string;
    resourceType: 'image' | 'video';
    publicId: string;
  }) => void;
  onToggleVisible: (slotDef: SectionSlotDefinition, visible: boolean) => void;
  onUpdatePresentation: (
    slotDef: SectionSlotDefinition,
    updates: {
      focalPosition?: MediaFocalPosition;
      objectFit?: MediaObjectFit;
    }
  ) => Promise<{ ok: boolean; error?: string }>;
  onMoveOrder?: (
    slotDef: SectionSlotDefinition,
    orderedSlots: SectionSlotDefinition[],
    direction: 'up' | 'down'
  ) => void;
  onClearSlot: (slotDef: SectionSlotDefinition) => void;
  cardTitleForCrop: string;
}

const SlotMediaPanel: React.FC<SlotMediaPreviewCardProps> = ({
  slotDef,
  assignment,
  fallbackPreviewUrl,
  fallbackPreviewType = 'image',
  fallbackLabel = 'Built-in Default Visual',
  orderedSiblings,
  siblingIndex,
  aspectHint = '16:9',
  onUploadFile,
  onOpenLibrary,
  onOpenCrop,
  onOpenPreview,
  onToggleVisible,
  onUpdatePresentation,
  onMoveOrder,
  onClearSlot,
  cardTitleForCrop,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [localError, setLocalError] = useState<string | null>(null);
  const [showFraming, setShowFraming] = useState(false);

  const hasCustomMedia = Boolean(
    assignment && assignment.assignedAssetId && assignment.secureUrl
  );
  const activeUrl = hasCustomMedia
    ? assignment!.secureUrl
    : fallbackPreviewUrl || '';
  const activeType: 'image' | 'video' | 'none' = hasCustomMedia
    ? assignment!.resourceType === 'video'
      ? 'video'
      : 'image'
    : fallbackPreviewUrl
    ? fallbackPreviewType
    : 'none';

  const isVisible = assignment ? assignment.visible !== false : true;
  const isCropped = Boolean(
    activeUrl && activeType === 'image' && parseCloudinaryCropFromUrl(activeUrl)
  );
  const focalPosition: MediaFocalPosition =
    assignment?.focalPosition || 'center';
  const objectFit: MediaObjectFit = assignment?.objectFit || 'contain';

  const handleFileChosen = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.currentTarget;
    const rawFile = inputEl.files?.[0];
    if (!rawFile) return;

    setLocalError(null);
    setUploading(true);
    setProgress(4);

    let safeFile: File;
    try {
      safeFile = await snapshotBrowserFile(rawFile);
    } catch (err) {
      inputEl.value = '';
      setUploading(false);
      setProgress(0);
      setLocalError(
        err instanceof Error
          ? err.message
          : 'Your browser lost access to the selected file. Please choose it again.'
      );
      return;
    }

    inputEl.value = '';

    const validation = validateMediaUploadFile(safeFile, slotDef.expectedType);
    if (!validation.valid) {
      setUploading(false);
      setProgress(0);
      setLocalError(validation.error || 'Unsupported file.');
      return;
    }

    setProgress(10);
    const res = await onUploadFile(slotDef, safeFile, (pct) => setProgress(pct));
    setUploading(false);
    setProgress(0);
    if (!res.ok) {
      setLocalError(res.error || 'Upload failed.');
    }
  };

  const previewFrameHeightClass =
    aspectHint === '9:16'
      ? 'aspect-[9/13] max-w-[230px] mx-auto'
      : aspectHint === 'auto'
      ? 'min-h-[190px] max-h-[290px]'
      : aspectHint === '4:3'
      ? 'aspect-[4/3]'
      : 'aspect-video';

  return (
    <div className="flex flex-col gap-3">
      <input
        ref={fileInputRef}
        type="file"
        accept={
          slotDef.expectedType === 'image'
            ? 'image/*'
            : slotDef.expectedType === 'video'
            ? 'video/*'
            : 'image/*,video/*'
        }
        className="hidden"
        onChange={handleFileChosen}
      />

      {/* Visual Frame */}
      <div
        className={`relative w-full overflow-hidden rounded-xl border border-[#F5F6F8]/12 bg-[#0C0E1B] flex items-center justify-center ${
          isCropped || (activeType === 'image' && activeUrl)
            ? ''
            : previewFrameHeightClass
        }`}
        style={(() => {
          const crop =
            activeType === 'image' && activeUrl
              ? parseCloudinaryCropFromUrl(activeUrl)
              : null;
          return crop ? { aspectRatio: `${crop.width} / ${crop.height}` } : undefined;
        })()}
      >
        {activeType === 'video' && activeUrl ? (
          <video
            src={getOptimizedCloudinaryUrl(activeUrl, {
              width: 640,
              quality: 'auto:eco',
              resourceType: 'video',
            })}
            poster={
              assignment?.posterUrl ||
              getCloudinaryVideoPosterUrl(activeUrl, { width: 640 }) ||
              undefined
            }
            controls
            muted
            playsInline
            preload="metadata"
            className="h-full w-full object-cover"
          />
        ) : activeType === 'image' && activeUrl ? (
          <img
            src={
              activeUrl.includes('res.cloudinary.com')
                ? getOptimizedCloudinaryUrl(activeUrl, { width: 720 })
                : activeUrl
            }
            alt={cardTitleForCrop || slotDef.slotLabel}
            referrerPolicy="no-referrer"
            loading="lazy"
            className={
              isCropped
                ? 'w-full h-full object-cover'
                : 'w-full h-auto max-h-[320px] object-contain'
            }
          />
        ) : (
          <div className="flex flex-col items-center justify-center px-4 py-8 text-center">
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl border border-[#F5F6F8]/12 bg-[#161A2E] text-[#9BA3B8]">
              {slotDef.expectedType === 'video' ? (
                <Video className="w-5 h-5" aria-hidden="true" />
              ) : (
                <ImageIcon className="w-5 h-5" aria-hidden="true" />
              )}
            </div>
            <p className="text-xs font-bold text-[#F5F6F8]">No Media Uploaded</p>
            <p className="mt-1 text-[11px] text-[#9BA3B8]">
              Upload or choose from Library to display on the page
            </p>
          </div>
        )}

        {/* Corner Badges */}
        <div className="pointer-events-none absolute left-2.5 top-2.5 flex flex-wrap items-center gap-1.5">
          <span
            className={`rounded-md px-2 py-0.5 text-[10px] font-mono-num font-bold uppercase ${
              hasCustomMedia
                ? 'bg-[#C8F542] text-[#101323]'
                : fallbackPreviewUrl
                ? 'bg-[#8B5CF6]/90 text-white'
                : 'bg-[#161A2E]/90 text-[#9BA3B8] border border-[#F5F6F8]/15'
            }`}
          >
            {hasCustomMedia
              ? isCropped
                ? 'Live · Cropped'
                : 'Live Media'
              : fallbackPreviewUrl
              ? fallbackLabel
              : 'Empty Slot'}
          </span>
          {!isVisible && (
            <span className="rounded-md bg-red-500/90 px-2 py-0.5 text-[10px] font-mono-num font-bold uppercase text-white">
              Hidden
            </span>
          )}
        </div>

        {uploading && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#0C0E1B]/85 px-4 text-center">
            <Loader2 className="w-5 h-5 animate-spin text-[#C8F542]" />
            <p className="text-xs font-semibold text-[#F5F6F8]">
              Uploading... {progress}%
            </p>
          </div>
        )}
      </div>

      {localError && (
        <p className="text-xs text-red-300 bg-red-500/10 border border-red-500/30 rounded-lg px-2.5 py-1.5">
          {localError}
        </p>
      )}

      {/* Primary Action Toolbar */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8F542] px-2.5 py-1.5 text-xs font-bold text-[#101323] hover:bg-[#d4f862] disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Upload className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{hasCustomMedia ? 'Replace' : 'Upload'}</span>
        </button>

        <button
          type="button"
          disabled={uploading}
          onClick={() => onOpenLibrary(slotDef)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#F5F6F8]/15 bg-[#101323] px-2.5 py-1.5 text-xs font-semibold text-[#F5F6F8] hover:border-[#C8F542]/45 cursor-pointer whitespace-nowrap shrink-0"
        >
          <FolderOpen className="w-3.5 h-3.5 text-[#C8F542]" aria-hidden="true" />
          <span>Library</span>
        </button>

        {activeType === 'image' && activeUrl && (
          <button
            type="button"
            disabled={uploading}
            onClick={() =>
              onOpenCrop({
                slotDef,
                title: cardTitleForCrop || slotDef.slotLabel,
                imageUrl: activeUrl,
              })
            }
            data-testid={`crop-btn-${slotDef.slotId}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#8B5CF6]/50 bg-[#8B5CF6]/15 px-2.5 py-1.5 text-xs font-semibold text-[#F5F6F8] hover:bg-[#8B5CF6]/30 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Crop className="w-3.5 h-3.5 text-[#C8F542]" aria-hidden="true" />
            <span>Crop Image</span>
          </button>
        )}

        {activeUrl && activeType !== 'none' && (
          <button
            type="button"
            onClick={() =>
              onOpenPreview({
                title: cardTitleForCrop || slotDef.slotLabel,
                secureUrl: activeUrl,
                resourceType: activeType,
                publicId: assignment?.publicId || slotDef.slotId,
              })
            }
            aria-label={`Preview ${slotDef.slotLabel}`}
            className="inline-flex items-center gap-1 rounded-lg border border-[#F5F6F8]/15 px-2 py-1.5 text-xs font-semibold text-[#9BA3B8] hover:text-[#F5F6F8] cursor-pointer whitespace-nowrap shrink-0"
          >
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Preview</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => onToggleVisible(slotDef, !isVisible)}
          aria-label={isVisible ? `Hide ${slotDef.slotLabel}` : `Show ${slotDef.slotLabel}`}
          className="inline-flex items-center gap-1 rounded-lg border border-[#F5F6F8]/15 px-2 py-1.5 text-xs font-semibold text-[#9BA3B8] hover:text-[#F5F6F8] cursor-pointer whitespace-nowrap shrink-0"
        >
          {isVisible ? (
            <>
              <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Hide</span>
            </>
          ) : (
            <>
              <Eye className="w-3.5 h-3.5 text-[#C8F542]" aria-hidden="true" />
              <span>Show</span>
            </>
          )}
        </button>

        {orderedSiblings &&
          typeof siblingIndex === 'number' &&
          onMoveOrder && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={siblingIndex === 0}
                aria-label="Move earlier"
                onClick={() => onMoveOrder(slotDef, orderedSiblings, 'up')}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#F5F6F8]/15 text-[#9BA3B8] hover:text-[#F5F6F8] disabled:opacity-35 cursor-pointer"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={siblingIndex === orderedSiblings.length - 1}
                aria-label="Move later"
                onClick={() => onMoveOrder(slotDef, orderedSiblings, 'down')}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#F5F6F8]/15 text-[#9BA3B8] hover:text-[#F5F6F8] disabled:opacity-35 cursor-pointer"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

        {hasCustomMedia && (
          <button
            type="button"
            onClick={() => setShowFraming((p) => !p)}
            className="rounded-lg border border-[#F5F6F8]/15 px-2 py-1.5 text-[11px] font-semibold text-[#9BA3B8] hover:text-[#F5F6F8] cursor-pointer whitespace-nowrap shrink-0"
          >
            {showFraming ? 'Close Fit' : 'Fit & Focus'}
          </button>
        )}

        {(hasCustomMedia || slotDef.isDynamic) && (
          <button
            type="button"
            onClick={() => onClearSlot(slotDef)}
            aria-label={
              slotDef.isDynamic
                ? `Remove ${slotDef.slotLabel}`
                : `Restore default for ${slotDef.slotLabel}`
            }
            className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 px-2 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-500/15 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{slotDef.isDynamic ? 'Remove' : 'Reset'}</span>
          </button>
        )}
      </div>

      {/* Collapsible Focal & Fit Controls */}
      {showFraming && hasCustomMedia && (
        <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-[#F5F6F8]/10 bg-[#101323] p-3">
          <div>
            <label className="block text-[11px] font-semibold text-[#9BA3B8] mb-1">
              Image Focus
            </label>
            <select
              value={focalPosition}
              onChange={(e) =>
                onUpdatePresentation(slotDef, {
                  focalPosition: e.target.value as MediaFocalPosition,
                })
              }
              className="w-full rounded-lg border border-[#F5F6F8]/15 bg-[#161A2E] px-2.5 py-1.5 text-xs text-[#F5F6F8]"
            >
              {FOCAL_POSITION_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#9BA3B8] mb-1">
              Container Fit
            </label>
            <select
              value={objectFit}
              onChange={(e) =>
                onUpdatePresentation(slotDef, {
                  objectFit: e.target.value as MediaObjectFit,
                })
              }
              className="w-full rounded-lg border border-[#F5F6F8]/15 bg-[#161A2E] px-2.5 py-1.5 text-xs text-[#F5F6F8]"
            >
              {OBJECT_FIT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}
    </div>
  );
};

interface CopyFieldInputProps {
  fieldKey: string;
  draftValues: Record<string, string>;
  onChange: (key: string, value: string) => void;
  labelOverride?: string;
  helperOverride?: string;
  multilineOverride?: boolean;
  rows?: number;
}

const CopyFieldInput: React.FC<CopyFieldInputProps> = ({
  fieldKey,
  draftValues,
  onChange,
  labelOverride,
  helperOverride,
  multilineOverride,
  rows = 3,
}) => {
  const def = FIELD_BY_KEY.get(fieldKey);
  if (!def) return null;

  const value = draftValues[fieldKey] ?? def.defaultValue;
  const isModified = value.trim() !== def.defaultValue.trim();
  const isMultiline = multilineOverride ?? Boolean(def.multiline);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={`unified-copy-${fieldKey}`}
          className="text-xs font-semibold text-[#F5F6F8]"
        >
          {labelOverride || def.label}
        </label>
        {isModified && (
          <button
            type="button"
            onClick={() => onChange(fieldKey, def.defaultValue)}
            className="text-[11px] font-mono-num text-[#C8F542] hover:underline cursor-pointer whitespace-nowrap shrink-0"
          >
            Reset default
          </button>
        )}
      </div>

      {isMultiline ? (
        <textarea
          id={`unified-copy-${fieldKey}`}
          rows={rows}
          value={value}
          onChange={(e) => onChange(fieldKey, e.target.value)}
          className={`w-full rounded-xl border bg-[#101323] px-3.5 py-2.5 text-sm text-[#F5F6F8] placeholder-[#9BA3B8]/50 focus:outline-none focus:ring-2 focus:ring-[#C8F542]/60 ${
            isModified ? 'border-[#C8F542]/45' : 'border-[#F5F6F8]/15'
          }`}
        />
      ) : (
        <input
          id={`unified-copy-${fieldKey}`}
          type="text"
          value={value}
          onChange={(e) => onChange(fieldKey, e.target.value)}
          className={`w-full rounded-xl border bg-[#101323] px-3.5 py-2 text-sm text-[#F5F6F8] placeholder-[#9BA3B8]/50 focus:outline-none focus:ring-2 focus:ring-[#C8F542]/60 ${
            isModified ? 'border-[#C8F542]/45' : 'border-[#F5F6F8]/15'
          }`}
        />
      )}

      {(helperOverride || def.helperText) && (
        <p className="text-[11px] text-[#9BA3B8]">
          {helperOverride || def.helperText}
        </p>
      )}
    </div>
  );
};

interface DynamicExperienceTextFormProps {
  slotDef: SectionSlotDefinition;
  assignment?: SectionAssignmentRecord;
  onSaveText: (
    slotDef: SectionSlotDefinition,
    updates: { assetTitle: string; altText: string }
  ) => Promise<{ ok: boolean; error?: string }>;
}

const DynamicSlotTextForm: React.FC<DynamicExperienceTextFormProps> = ({
  slotDef,
  assignment,
  onSaveText,
}) => {
  const [caption, setCaption] = useState(
    typeof assignment?.assetTitle === 'string'
      ? assignment.assetTitle
      : slotDef.slotLabel
  );
  const [badge, setBadge] = useState(
    typeof assignment?.altText === 'string'
      ? assignment.altText.length <= 28 && !assignment.altText.startsWith('http')
        ? assignment.altText
        : ''
      : 'Member Feedback'
  );
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    setCaption(
      typeof assignment?.assetTitle === 'string'
        ? assignment.assetTitle
        : slotDef.slotLabel
    );
    if (typeof assignment?.altText === 'string') {
      setBadge(
        assignment.altText.length <= 28 && !assignment.altText.startsWith('http')
          ? assignment.altText
          : ''
      );
    }
  }, [assignment?.assetTitle, assignment?.altText, slotDef.slotLabel]);

  const handleSave = async () => {
    setSaving(true);
    setStatus(null);
    const res = await onSaveText(slotDef, {
      assetTitle: caption.trim().slice(0, 160),
      altText: badge.trim().slice(0, 28),
    });
    setSaving(false);
    setStatus(res.ok ? 'Saved write-up live.' : res.error || 'Could not save.');
  };

  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <label
          htmlFor={`dyn-caption-${slotDef.slotId}`}
          className="block text-xs font-semibold text-[#F5F6F8]"
        >
          Write-Up Under Image
        </label>
        <textarea
          id={`dyn-caption-${slotDef.slotId}`}
          rows={3}
          value={caption}
          onChange={(e) => {
            setCaption(e.target.value);
            setStatus(null);
          }}
          className="w-full rounded-xl border border-[#F5F6F8]/15 bg-[#101323] px-3.5 py-2.5 text-sm text-[#F5F6F8] focus:outline-none focus:ring-2 focus:ring-[#C8F542]/60"
        />
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor={`dyn-badge-${slotDef.slotId}`}
          className="block text-xs font-semibold text-[#F5F6F8]"
        >
          Right Tag Label
        </label>
        <input
          id={`dyn-badge-${slotDef.slotId}`}
          type="text"
          maxLength={28}
          value={badge}
          onChange={(e) => {
            setBadge(e.target.value);
            setStatus(null);
          }}
          className="w-full rounded-xl border border-[#F5F6F8]/15 bg-[#101323] px-3.5 py-2 text-sm text-[#F5F6F8] focus:outline-none focus:ring-2 focus:ring-[#C8F542]/60"
        />
      </div>

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8F542] px-3.5 py-2 text-xs font-bold text-[#101323] hover:bg-[#d4f862] disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Save className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{saving ? 'Saving...' : 'Save Write-Up'}</span>
        </button>
        {status && (
          <span className="text-xs font-medium text-[#C8F542]">{status}</span>
        )}
      </div>
    </div>
  );
};

export const UnifiedSectionEditor: React.FC<UnifiedSectionEditorProps> = ({
  sectionTab,
  savedOverrides,
  savingCopy,
  onPublishOverrides,
  allSlots,
  assignments,
  onUploadFileToSlot,
  onOpenAssetPicker,
  onOpenCropModal,
  onOpenPreview,
  onToggleSlotVisible,
  onUpdateSlotPresentation,
  onMoveSlotOrder,
  onClearSlot,
  onAddDynamicSlot,
  onAddBeforeAfterCard,
  onDeleteBeforeAfterCard,
  onAddProofCard,
  onDeleteProofCard,
  onDeleteSolutionExtraSlot,
  onDeleteHeroSwipeSlot,
  onUploadBatchToGroup,
  onJumpToOffers,
  focusBelowFaqToken = 0,
  onJumpToBelowFaqSwipe,
  section2SalesLetter = null,
  section2FallbackSeed,
  savingSection2 = false,
  mediaAssets = [],
  onPublishSection2,
  onUploadFileForSection2,
}) => {
  const [draftValues, setDraftValues] = useState<Record<string, string>>(() =>
    buildDraftMap(savedOverrides)
  );
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);
  const [proofFilter, setProofFilter] = useState<
    'sales-letter' | 'all' | 'experiences' | 'creations' | 'telegram' | 'headings'
  >('sales-letter');
  const [pricingTab, setPricingTab] = useState<
    | 'pricing'
    | 'before-you-join'
    | 'steps'
    | 'faq'
    | 'swipe-below-faq'
    | 'cta-footer'
    | 'search'
  >('pricing');
  const [copySearch, setCopySearch] = useState('');
  const [pendingScrollSlotId, setPendingScrollSlotId] = useState<string | null>(
    null
  );
  const batchExperienceInputRef = useRef<HTMLInputElement | null>(null);
  const batchHighlightInputRef = useRef<HTMLInputElement | null>(null);
  const [batchHighlightState, setBatchHighlightState] = useState<{
    active: boolean;
    current: number;
    total: number;
    percent: number;
    error: string | null;
    successText: string | null;
  }>({
    active: false,
    current: 0,
    total: 0,
    percent: 0,
    error: null,
    successText: null,
  });
  const [batchUploadState, setBatchUploadState] = useState<{
    active: boolean;
    current: number;
    total: number;
    percent: number;
    error: string | null;
    successText: string | null;
  }>({
    active: false,
    current: 0,
    total: 0,
    percent: 0,
    error: null,
    successText: null,
  });

  useEffect(() => {
    setDraftValues(buildDraftMap(savedOverrides));
  }, [savedOverrides]);

  useEffect(() => {
    if (!focusBelowFaqToken || sectionTab !== 'pricing-faq-footer') return;
    setPricingTab('swipe-below-faq');
    if (typeof window !== 'undefined') {
      const timer = window.setTimeout(() => {
        document
          .getElementById('admin-below-faq-swipe-images')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
      return () => window.clearTimeout(timer);
    }
  }, [focusBelowFaqToken, sectionTab]);

  useEffect(() => {
    if (!pendingScrollSlotId || typeof document === 'undefined') return;
    const raf = window.requestAnimationFrame(() => {
      const card = document.querySelector(
        `[data-unified-card="${pendingScrollSlotId}"]`
      );
      if (card) {
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setPendingScrollSlotId(null);
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [pendingScrollSlotId, allSlots.length]);

  const handleAddAndFocusSlot = (
    group:
      | 'owner-highlight'
      | 'introducing-comparison'
      | 'proof-feedback'
      | 'proof-creation'
      | 'proof-screenshot'
  ) => {
    const created = onAddDynamicSlot(group);
    if (created && created.slotId) {
      setPendingScrollSlotId(created.slotId);
    }
  };

  const handleBatchHighlightsChosen = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const inputEl = e.currentTarget;
    const picked = inputEl.files ? Array.from(inputEl.files) : [];
    if (picked.length === 0 || !onUploadBatchToGroup) return;

    setBatchHighlightState({
      active: true,
      current: 1,
      total: picked.length,
      percent: 4,
      error: null,
      successText: null,
    });

    const safeFiles: File[] = [];
    try {
      for (const rawFile of picked) {
        const snapshotted = await snapshotBrowserFile(rawFile);
        const validation = validateMediaUploadFile(snapshotted, 'any');
        if (!validation.valid) {
          inputEl.value = '';
          setBatchHighlightState({
            active: false,
            current: 0,
            total: 0,
            percent: 0,
            error: `${rawFile.name}: ${validation.error || 'Unsupported file.'}`,
            successText: null,
          });
          return;
        }
        safeFiles.push(snapshotted);
      }
    } catch (err) {
      inputEl.value = '';
      setBatchHighlightState({
        active: false,
        current: 0,
        total: 0,
        percent: 0,
        error:
          err instanceof Error
            ? err.message
            : 'Could not read one of the selected files. Please try again.',
        successText: null,
      });
      return;
    }

    inputEl.value = '';

    const result = await onUploadBatchToGroup(
      'owner-highlight',
      safeFiles,
      ({ current, total, percent }) => {
        setBatchHighlightState((prev) => ({
          ...prev,
          active: true,
          current,
          total,
          percent,
        }));
      }
    );

    if (result.createdSlotIds.length > 0) {
      setPendingScrollSlotId(
        result.createdSlotIds[result.createdSlotIds.length - 1]
      );
    }

    setBatchHighlightState({
      active: false,
      current: 0,
      total: 0,
      percent: 0,
      error: result.ok ? null : result.error || 'One or more uploads failed.',
      successText:
        result.uploadedCount > 0
          ? `Added ${result.uploadedCount} highlight ${
              result.uploadedCount === 1 ? 'visual' : 'visuals'
            } below "Over 3,000 students...".`
          : null,
    });
  };

  const handleBatchExperienceChosen = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const inputEl = e.currentTarget;
    const picked = inputEl.files ? Array.from(inputEl.files) : [];
    if (picked.length === 0 || !onUploadBatchToGroup) return;

    setBatchUploadState({
      active: true,
      current: 1,
      total: picked.length,
      percent: 4,
      error: null,
      successText: null,
    });

    const safeFiles: File[] = [];
    try {
      for (const rawFile of picked) {
        const snapshotted = await snapshotBrowserFile(rawFile);
        const validation = validateMediaUploadFile(snapshotted, 'any');
        if (!validation.valid) {
          inputEl.value = '';
          setBatchUploadState({
            active: false,
            current: 0,
            total: 0,
            percent: 0,
            error: `${rawFile.name}: ${validation.error || 'Unsupported file.'}`,
            successText: null,
          });
          return;
        }
        safeFiles.push(snapshotted);
      }
    } catch (err) {
      inputEl.value = '';
      setBatchUploadState({
        active: false,
        current: 0,
        total: 0,
        percent: 0,
        error:
          err instanceof Error
            ? err.message
            : 'Could not read one of the selected files. Please try again.',
        successText: null,
      });
      return;
    }

    inputEl.value = '';

    const result = await onUploadBatchToGroup(
      'proof-feedback',
      safeFiles,
      ({ current, total, percent }) => {
        setBatchUploadState((prev) => ({
          ...prev,
          active: true,
          current,
          total,
          percent,
        }));
      }
    );

    if (result.createdSlotIds.length > 0) {
      setPendingScrollSlotId(
        result.createdSlotIds[result.createdSlotIds.length - 1]
      );
    }

    setBatchUploadState({
      active: false,
      current: 0,
      total: 0,
      percent: 0,
      error: result.ok ? null : result.error || 'One or more uploads failed.',
      successText:
        result.uploadedCount > 0
          ? `Uploaded ${result.uploadedCount} new Member ${
              result.uploadedCount === 1 ? 'Experience' : 'Experiences'
            } to Student Proofs.`
          : null,
    });
  };

  const draftOverrides = useMemo(
    () => sanitizeLandingCopyOverrides(draftValues),
    [draftValues]
  );
  const normalizedSaved = useMemo(
    () => sanitizeLandingCopyOverrides(savedOverrides),
    [savedOverrides]
  );

  const unsavedKeysCount = useMemo(() => {
    let count = 0;
    for (const field of LANDING_COPY_FIELDS) {
      const a = draftOverrides[field.key] ?? '';
      const b = normalizedSaved[field.key] ?? '';
      if (a !== b) count += 1;
    }
    return count;
  }, [draftOverrides, normalizedSaved]);

  const handleFieldChange = (key: string, value: string) => {
    setDraftValues((prev) => ({
      ...prev,
      [key]: value.slice(0, MAX_LANDING_COPY_VALUE_LENGTH),
    }));
    if (feedback) setFeedback(null);
  };

  const handlePublish = async () => {
    setFeedback(null);
    const res = await onPublishOverrides(draftOverrides);
    setFeedback({
      type: res.ok ? 'success' : 'error',
      text: res.message,
    });
  };

  const handleDiscard = () => {
    setDraftValues(buildDraftMap(savedOverrides));
    setFeedback({
      type: 'info',
      text: 'Reverted unsaved text edits back to the live published version.',
    });
  };

  const slotMap = useMemo(
    () => new Map(allSlots.map((s) => [s.slotId, s])),
    [allSlots]
  );

  const sortByOrder = (slots: SectionSlotDefinition[]) =>
    [...slots].sort(
      (a, b) =>
        (assignments[a.slotId]?.displayOrder ?? a.defaultOrder) -
        (assignments[b.slotId]?.displayOrder ?? b.defaultOrder)
    );

  // Proof sub-lists
  const proofCreationSlots = useMemo(
    () => sortByOrder(allSlots.filter((s) => s.slotId.startsWith('proof-creation-'))),
    [allSlots, assignments]
  );
  const proofExperienceSlots = useMemo(() => {
    const canonicalOrder = [
      'proof-feedback-1',
      'proof-feedback-2',
      'proof-experience-1',
      'proof-experience-2',
    ];
    const items = allSlots.filter(
      (s) =>
        canonicalOrder.includes(s.slotId) ||
        s.slotId.startsWith('proof-feedback-extra-')
    );
    return sortByOrder(items);
  }, [allSlots, assignments]);

  const proofTelegramSlots = useMemo(
    () =>
      sortByOrder(
        allSlots.filter((s) => s.slotId.startsWith('proof-telegram-screenshot-'))
      ),
    [allSlots, assignments]
  );

  const saveBar = (
    <section className="sticky top-16 z-30 rounded-2xl border border-[#F5F6F8]/15 bg-[#161A2E]/95 backdrop-blur-md p-4 shadow-lg">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-bold text-[#F5F6F8]">
              {unsavedKeysCount > 0
                ? `${unsavedKeysCount} unsaved text ${
                    unsavedKeysCount === 1 ? 'edit' : 'edits'
                  }`
                : 'All section copy matches live website'}
            </span>
            {unsavedKeysCount > 0 && (
              <span className="rounded-md bg-[#C8F542]/15 border border-[#C8F542]/40 px-2 py-0.5 text-[11px] font-mono-num font-bold text-[#C8F542]">
                Unsaved
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-[#9BA3B8]">
            Image uploads, crops, and slot visibility save immediately. Click Publish Text Changes to push write-up edits live.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {unsavedKeysCount > 0 && (
            <button
              type="button"
              disabled={savingCopy}
              onClick={handleDiscard}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#F5F6F8]/15 bg-[#101323] px-3 py-2 text-xs font-semibold text-[#9BA3B8] hover:text-[#F5F6F8] cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Discard</span>
            </button>
          )}
          <button
            type="button"
            disabled={savingCopy}
            onClick={handlePublish}
            data-testid="publish-section-text-btn"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8F542] px-4 py-2 text-xs font-extrabold text-[#101323] hover:bg-[#d4f862] disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {savingCopy ? 'Publishing...' : 'Publish Text Changes'}
            </span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`mt-3 flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
            feedback.type === 'success'
              ? 'border-[#C8F542]/40 bg-[#101323] text-[#C8F542]'
              : feedback.type === 'error'
              ? 'border-red-500/40 bg-[#101323] text-red-300'
              : 'border-[#8B5CF6]/40 bg-[#101323] text-[#F5F6F8]'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}
    </section>
  );

  // =========================================================================
  // 1. HEADER & HERO SECTION
  // =========================================================================
  if (sectionTab === 'hero-section') {
    const heroVideoSlot = slotMap.get('hero-primary-video');
    const heroPosterSlot = slotMap.get('hero-poster-image');

    return (
      <div className="space-y-6">
        {saveBar}

        {/* Paired Hero Headlines + Hero Video/Poster Visuals */}
        <section
          id="admin-hero-main-card"
          className="scroll-mt-24 rounded-2xl border border-[#F5F6F8]/12 bg-[#161A2E] p-5 sm:p-6 space-y-6"
        >
          <div className="border-b border-[#F5F6F8]/10 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-mono-num text-[#C8F542]">
                Section 01 · Hero Headline & Showcase Reel
              </p>
              <h2 className="mt-1 text-lg font-bold text-[#F5F6F8]">
                Hero Copy & Video Side-by-Side
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onJumpToBelowFaqSwipe && (
                <button
                  type="button"
                  onClick={onJumpToBelowFaqSwipe}
                  className="rounded-xl border border-[#C8F542]/45 bg-[#C8F542]/10 px-3 py-1.5 text-xs font-semibold text-[#C8F542] hover:bg-[#C8F542]/20 cursor-pointer whitespace-nowrap shrink-0"
                >
                  Swipe Images Below FAQ →
                </button>
              )}
              {onJumpToOffers && (
                <button
                  type="button"
                  onClick={onJumpToOffers}
                  className="rounded-xl border border-[#8B5CF6]/40 bg-[#8B5CF6]/15 px-3 py-1.5 text-xs font-semibold text-[#F5F6F8] hover:bg-[#8B5CF6]/30 cursor-pointer whitespace-nowrap shrink-0"
                >
                  Edit Hero Pricing &amp; Offer
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <div className="xl:col-span-5 space-y-5">
              {heroVideoSlot && (
                <div className="rounded-xl border border-[#F5F6F8]/10 bg-[#101323]/70 p-4 space-y-2">
                  <p className="text-xs font-bold text-[#F5F6F8]">
                    Main Hero Video
                  </p>
                  <SlotMediaPanel
                    slotDef={heroVideoSlot}
                    assignment={assignments[heroVideoSlot.slotId]}
                    fallbackPreviewUrl={HERO_DEFAULT_VIDEO_URL}
                    fallbackPreviewType="video"
                    fallbackLabel="Default Hero Video"
                    aspectHint="16:9"
                    cardTitleForCrop={draftValues.hero_headline || 'Hero Video'}
                    onUploadFile={onUploadFileToSlot}
                    onOpenLibrary={onOpenAssetPicker}
                    onOpenCrop={onOpenCropModal}
                    onOpenPreview={onOpenPreview}
                    onToggleVisible={onToggleSlotVisible}
                    onUpdatePresentation={onUpdateSlotPresentation}
                    onClearSlot={onClearSlot}
                  />
                </div>
              )}

              {heroPosterSlot && (
                <div className="rounded-xl border border-[#F5F6F8]/10 bg-[#101323]/70 p-4 space-y-2">
                  <p className="text-xs font-bold text-[#F5F6F8]">
                    Hero Video Poster Thumbnail (Instant First Frame)
                  </p>
                  <SlotMediaPanel
                    slotDef={heroPosterSlot}
                    assignment={assignments[heroPosterSlot.slotId]}
                    aspectHint="16:9"
                    cardTitleForCrop="Hero Poster Thumbnail"
                    onUploadFile={onUploadFileToSlot}
                    onOpenLibrary={onOpenAssetPicker}
                    onOpenCrop={onOpenCropModal}
                    onOpenPreview={onOpenPreview}
                    onToggleVisible={onToggleSlotVisible}
                    onUpdatePresentation={onUpdateSlotPresentation}
                    onClearSlot={onClearSlot}
                  />
                </div>
              )}
            </div>

            <div className="xl:col-span-7 space-y-4">
              <CopyFieldInput
                fieldKey="hero_headline"
                draftValues={draftValues}
                onChange={handleFieldChange}
              />
              <CopyFieldInput
                fieldKey="hero_headline_highlight"
                draftValues={draftValues}
                onChange={handleFieldChange}
              />
              <CopyFieldInput
                fieldKey="hero_subheadline"
                draftValues={draftValues}
                onChange={handleFieldChange}
                rows={4}
              />

              <div className="pt-2 border-t border-[#F5F6F8]/10 grid grid-cols-1 md:grid-cols-2 gap-4">
                <CopyFieldInput
                  fieldKey="hero_offer_badge_override"
                  draftValues={draftValues}
                  onChange={handleFieldChange}
                />
                <CopyFieldInput
                  fieldKey="hero_cta_override"
                  draftValues={draftValues}
                  onChange={handleFieldChange}
                />
              </div>
              <CopyFieldInput
                fieldKey="hero_payment_terms_override"
                draftValues={draftValues}
                onChange={handleFieldChange}
              />
            </div>
          </div>
        </section>

        {/* Top Header Navigation Copy */}
        <section className="rounded-2xl border border-[#F5F6F8]/12 bg-[#161A2E] p-5 sm:p-6 space-y-4">
          <div className="border-b border-[#F5F6F8]/10 pb-3">
            <h2 className="text-base font-bold text-[#F5F6F8]">
              Top Navigation Bar Text
            </h2>
            <p className="text-xs text-[#9BA3B8]">
              Wordmark, section menu links, and top-right button label.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <CopyFieldInput
              fieldKey="header_brand_name"
              draftValues={draftValues}
              onChange={handleFieldChange}
            />
            <CopyFieldInput
              fieldKey="header_cta_template"
              draftValues={draftValues}
              onChange={handleFieldChange}
            />
            <CopyFieldInput
              fieldKey="header_nav_problem"
              draftValues={draftValues}
              onChange={handleFieldChange}
            />
            <CopyFieldInput
              fieldKey="header_nav_solution"
              draftValues={draftValues}
              onChange={handleFieldChange}
            />
            <CopyFieldInput
              fieldKey="header_nav_proof"
              draftValues={draftValues}
              onChange={handleFieldChange}
            />
            <CopyFieldInput
              fieldKey="header_nav_offer"
              draftValues={draftValues}
              onChange={handleFieldChange}
            />
            <CopyFieldInput
              fieldKey="header_nav_faq"
              draftValues={draftValues}
              onChange={handleFieldChange}
            />
          </div>
        </section>
      </div>
    );
  }

  // =========================================================================
  // 2. PROBLEM SECTION (INTRO + 6 PAIRED ROADBLOCK CARDS + CLOSING BANNER)
  // =========================================================================
  if (sectionTab === 'problem-section') {
    const roadblockSlots = PROBLEM_POINTS.map((pt, idx) => ({
      point: pt,
      slotDef: slotMap.get(`problem-roadblock-${idx + 1}`),
    }));
    const ownerBrandSlots = sortByOrder(
      ['owner-brand-image', 'owner-brand-image-2']
        .map((id) => slotMap.get(id))
        .filter((s): s is SectionSlotDefinition => Boolean(s))
    );

    const highlightSlots = sortByOrder(
      allSlots.filter((s) => s.slotId.startsWith('owner-highlight-'))
    );

    return (
      <div className="space-y-6">
        {saveBar}

        {/* Quick Jump Links for Problem Section (mobile friendly) */}
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="#admin-problem-intro"
            className="rounded-lg border border-[#F5F6F8]/15 bg-[#161A2E] px-3 py-1.5 text-xs font-semibold text-[#F5F6F8] hover:border-[#C8F542]/45"
          >
            Problem Intro
          </a>
          <a
            href="#admin-owner-highlight-gallery"
            className="rounded-lg border border-[#C8F542]/45 bg-[#C8F542]/10 px-3 py-1.5 text-xs font-bold text-[#C8F542] hover:bg-[#C8F542]/20"
          >
            Below &ldquo;Over 3,000 students...&rdquo; Cards ({highlightSlots.length})
          </a>
          <a
            href="#admin-owner-brand-card"
            className="rounded-lg border border-[#F5F6F8]/15 bg-[#161A2E] px-3 py-1.5 text-xs font-semibold text-[#F5F6F8] hover:border-[#C8F542]/45"
          >
            Owner &amp; Brand Story
          </a>
          <a
            href="#admin-problem-roadblocks"
            className="rounded-lg border border-[#F5F6F8]/15 bg-[#161A2E] px-3 py-1.5 text-xs font-semibold text-[#F5F6F8] hover:border-[#C8F542]/45"
          >
            6 Roadblock Cards
          </a>
        </div>

        {/* Section Intro */}
        <section
          id="admin-problem-intro"
          className="scroll-mt-24 rounded-2xl border border-[#F5F6F8]/12 bg-[#161A2E] p-5 sm:p-6 space-y-4"
        >
          <div className="border-b border-[#F5F6F8]/10 pb-3">
            <p className="text-xs font-mono-num text-[#C8F542]">
              Section 02 · The Problem
            </p>
            <h2 className="mt-1 text-lg font-bold text-[#F5F6F8]">
              Problem Section Intro Copy
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <CopyFieldInput
              fieldKey="problem_kicker"
              draftValues={draftValues}
              onChange={handleFieldChange}
            />
            <CopyFieldInput
              fieldKey="problem_headline"
              draftValues={draftValues}
              onChange={handleFieldChange}
            />
            <CopyFieldInput
              fieldKey="problem_intro_1"
              draftValues={draftValues}
              onChange={handleFieldChange}
            />
            <CopyFieldInput
              fieldKey="problem_intro_2"
              draftValues={draftValues}
              onChange={handleFieldChange}
            />
          </div>
        </section>

        {/* Dedicated Prominent Card: Image Cards Below "Over 3,000 students..." Achievements */}
        <section
          id="admin-owner-highlight-gallery"
          className="scroll-mt-24 rounded-2xl border border-[#C8F542]/40 bg-[#161A2E] p-5 sm:p-6 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F5F6F8]/10 pb-4">
            <div>
              <p className="text-xs font-mono-num text-[#C8F542]">
                Below &ldquo;Over 3,000 students...&rdquo; Achievements ({highlightSlots.length}{' '}
                {highlightSlots.length === 1 ? 'Card' : 'Cards'})
              </p>
              <h2 className="mt-1 text-lg font-bold text-[#F5F6F8]">
                Image Cards Below &ldquo;Over 3,000 students...&rdquo;
              </h2>
              <p className="mt-0.5 text-xs text-[#9BA3B8]">
                Upload, replace, crop, reorder, or keep adding as many wide highlight image cards as you want right below your achievements list.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onUploadBatchToGroup && (
                <>
                  <input
                    ref={batchHighlightInputRef}
                    type="file"
                    multiple
                    accept="image/*,video/*"
                    onChange={handleBatchHighlightsChosen}
                    className="sr-only"
                  />
                  <button
                    type="button"
                    disabled={batchHighlightState.active}
                    onClick={() => batchHighlightInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#C8F542]/45 bg-[#101323] px-3 py-2 text-xs font-bold text-[#C8F542] hover:bg-[#C8F542]/10 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {batchHighlightState.active
                        ? `Uploading ${batchHighlightState.current}/${batchHighlightState.total}...`
                        : 'Upload Multiple'}
                    </span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => handleAddAndFocusSlot('owner-highlight')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8F542] px-3.5 py-2 text-xs font-extrabold text-[#101323] hover:bg-[#d4f862] cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add Highlight Image</span>
              </button>
            </div>
          </div>

          {batchHighlightState.error && (
            <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
              {batchHighlightState.error}
            </div>
          )}
          {batchHighlightState.successText && (
            <div className="rounded-xl border border-[#C8F542]/35 bg-[#C8F542]/10 px-3.5 py-2.5 text-xs text-[#C8F542]">
              {batchHighlightState.successText}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {highlightSlots.map((hSlot, idx) => (
              <div
                key={hSlot.slotId}
                data-unified-card={hSlot.slotId}
                className="rounded-xl border border-[#F5F6F8]/10 bg-[#101323]/70 p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#F5F6F8]">
                    Highlight Image Card {String(idx + 1).padStart(2, '0')}
                  </p>
                  {hSlot.isDynamic && (
                    <span className="text-[10px] font-mono-num uppercase text-[#C8F542]">
                      Added Card
                    </span>
                  )}
                </div>
                <SlotMediaPanel
                  slotDef={hSlot}
                  assignment={assignments[hSlot.slotId]}
                  aspectHint="16:9"
                  cardTitleForCrop={`Wide Achievement Highlight ${idx + 1}`}
                  orderedSiblings={highlightSlots}
                  siblingIndex={idx}
                  onMoveOrder={onMoveSlotOrder}
                  onUploadFile={onUploadFileToSlot}
                  onOpenLibrary={onOpenAssetPicker}
                  onOpenCrop={onOpenCropModal}
                  onOpenPreview={onOpenPreview}
                  onToggleVisible={onToggleSlotVisible}
                  onUpdatePresentation={onUpdateSlotPresentation}
                  onClearSlot={onClearSlot}
                />
              </div>
            ))}
          </div>
        </section>

        {/* Paired 6 Roadblock Cards (Background Visual + Card Copy Side-by-Side) */}
        <section id="admin-problem-roadblocks" className="scroll-mt-24 space-y-4">
          <div className="px-1">
            <h2 className="text-base font-bold text-[#F5F6F8]">
              Roadblock Cards (Image + Write-Up Side-by-Side)
            </h2>
            <p className="text-xs text-[#9BA3B8]">
              Edit each card&apos;s background image/video right beside its title and description.
            </p>
          </div>

          <div className="space-y-5">
            {roadblockSlots.map(({ point, slotDef }) => (
              <article
                key={point.id}
                data-unified-card={slotDef?.slotId || point.id}
                className="rounded-2xl border border-[#F5F6F8]/12 bg-[#161A2E] p-5 sm:p-6"
              >
                <div className="mb-4 flex items-center justify-between gap-3 border-b border-[#F5F6F8]/10 pb-3">
                  <div>
                    <span className="text-xs font-mono-num text-[#C8F542]">
                      Roadblock Card {point.number}
                    </span>
                    <h3 className="text-base font-bold text-[#F5F6F8]">
                      {draftValues[`problem_card_${point.number}_title`] ||
                        point.title}
                    </h3>
                  </div>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                  <div className="xl:col-span-5">
                    {slotDef && (
                      <SlotMediaPanel
                        slotDef={slotDef}
                        assignment={assignments[slotDef.slotId]}
                        aspectHint="16:9"
                        cardTitleForCrop={
                          draftValues[`problem_card_${point.number}_title`] ||
                          point.title
                        }
                        onUploadFile={onUploadFileToSlot}
                        onOpenLibrary={onOpenAssetPicker}
                        onOpenCrop={onOpenCropModal}
                        onOpenPreview={onOpenPreview}
                        onToggleVisible={onToggleSlotVisible}
                        onUpdatePresentation={onUpdateSlotPresentation}
                        onClearSlot={onClearSlot}
                      />
                    )}
                  </div>

                  <div className="xl:col-span-7 space-y-4">
                    <CopyFieldInput
                      fieldKey={`problem_card_${point.number}_title`}
                      draftValues={draftValues}
                      onChange={handleFieldChange}
                    />
                    <CopyFieldInput
                      fieldKey={`problem_card_${point.number}_highlight`}
                      draftValues={draftValues}
                      onChange={handleFieldChange}
                    />
                    <CopyFieldInput
                      fieldKey={`problem_card_${point.number}_description`}
                      draftValues={draftValues}
                      onChange={handleFieldChange}
                      rows={3}
                    />
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Owner & Brand Introduction (Appears Directly Under Frustration Section) */}
        <article
          id="admin-owner-brand-card"
          data-unified-card="owner-brand-story"
          className="rounded-2xl border border-[#C8F542]/30 bg-[#161A2E] p-5 sm:p-6 space-y-5"
        >
          <div className="border-b border-[#F5F6F8]/10 pb-3">
            <p className="text-xs font-mono-num text-[#C8F542]">
              Under Frustration Section · Owner &amp; Brand Story
            </p>
            <h2 className="mt-1 text-lg font-bold text-[#F5F6F8]">
              Introduce Website Owner, Brand &amp; What You Have Built
            </h2>
            <p className="mt-1 text-xs text-[#9BA3B8]">
              Upload up to 2 brand or founder images on the left (full uncropped visuals shown) and edit your brand story and achievements right beside them.
            </p>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <div className="xl:col-span-5 space-y-4">
              {ownerBrandSlots.map((brandSlot, brandIdx) => (
                <div
                  key={brandSlot.slotId}
                  data-unified-card={brandSlot.slotId}
                  className="rounded-xl border border-[#F5F6F8]/10 bg-[#101323]/70 p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#F5F6F8]">
                      {brandSlot.slotId === 'owner-brand-image'
                        ? 'Brand / Owner Image 1 (Primary)'
                        : 'Brand / Owner Image 2 (Secondary)'}
                    </p>
                    <span className="text-[11px] font-mono-num text-[#9BA3B8]">
                      Slot {brandIdx + 1} of {ownerBrandSlots.length}
                    </span>
                  </div>
                  <SlotMediaPanel
                    slotDef={brandSlot}
                    assignment={assignments[brandSlot.slotId]}
                    orderedSiblings={ownerBrandSlots}
                    siblingIndex={brandIdx}
                    aspectHint="auto"
                    cardTitleForCrop={
                      draftValues.problem_owner_headline ||
                      brandSlot.slotLabel ||
                      'Owner & Brand Introduction'
                    }
                    onUploadFile={onUploadFileToSlot}
                    onOpenLibrary={onOpenAssetPicker}
                    onOpenCrop={onOpenCropModal}
                    onOpenPreview={onOpenPreview}
                    onToggleVisible={onToggleSlotVisible}
                    onUpdatePresentation={onUpdateSlotPresentation}
                    onMoveOrder={onMoveSlotOrder}
                    onClearSlot={onClearSlot}
                  />
                </div>
              ))}
            </div>

            <div className="xl:col-span-7 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <CopyFieldInput
                  fieldKey="problem_owner_eyebrow"
                  draftValues={draftValues}
                  onChange={handleFieldChange}
                />
                <CopyFieldInput
                  fieldKey="problem_owner_name_role"
                  draftValues={draftValues}
                  onChange={handleFieldChange}
                />
              </div>
              <CopyFieldInput
                fieldKey="problem_owner_headline"
                draftValues={draftValues}
                onChange={handleFieldChange}
              />
              <CopyFieldInput
                fieldKey="problem_owner_story"
                draftValues={draftValues}
                onChange={handleFieldChange}
                rows={3}
              />
              <CopyFieldInput
                fieldKey="problem_owner_achievements"
                draftValues={draftValues}
                onChange={handleFieldChange}
                rows={4}
              />

              <div className="pt-2 flex items-center justify-between gap-3 border-t border-[#F5F6F8]/10">
                <span className="text-xs text-[#9BA3B8]">
                  Editing the image cards below &ldquo;Over 3,000 students...&rdquo;?
                </span>
                <a
                  href="#admin-owner-highlight-gallery"
                  className="text-xs font-bold text-[#C8F542] hover:underline whitespace-nowrap"
                >
                  Open Highlight Image Cards ↑
                </a>
              </div>
            </div>
          </div>
        </article>

        {/* Closing Statement */}
        <section className="rounded-2xl border border-[#F5F6F8]/12 bg-[#161A2E] p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-bold text-[#F5F6F8]">
            Problem Closing Banner
          </h2>
          <CopyFieldInput
            fieldKey="problem_closing_statement"
            draftValues={draftValues}
            onChange={handleFieldChange}
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <CopyFieldInput
              fieldKey="problem_closing_subtext"
              draftValues={draftValues}
              onChange={handleFieldChange}
            />
            <CopyFieldInput
              fieldKey="problem_closing_button"
              draftValues={draftValues}
              onChange={handleFieldChange}
            />
          </div>
        </section>
      </div>
    );
  }

  // =========================================================================
  // 3. SOLUTION SECTION (INTRO + 4 RESOURCE CARDS WITH VISUALS + WEEKLY BOX)
  // =========================================================================
  if (sectionTab === 'solution-section') {
    const beforeProofCards = collectBeforeProofCards(allSlots, assignments);
    const afterProofCards = collectAfterProofCards(allSlots, assignments);
    const extraSolutionSlots = allSlots
      .filter((s) => s.slotId.startsWith('solution-extra-media-'))
      .sort((a, b) => {
        const orderA = assignments[a.slotId]?.displayOrder ?? a.defaultOrder ?? 0;
        const orderB = assignments[b.slotId]?.displayOrder ?? b.defaultOrder ?? 0;
        return orderA - orderB;
      });

    const renderAdminProofPanel = (
      phase: ProofPhase,
      cards: ProofGalleryCard[]
    ) => {
      const isBefore = phase === 'before';
      const sideKey = isBefore ? 'before' : 'after';
      const panelTitle = isBefore ? 'Before Proof' : 'After Proof';
      const panelDesc = isBefore
        ? 'Add student screenshots from BEFORE they got access to Weekly AI Tools. Cards automatically match each image’s exact shape and size.'
        : 'Add student results and visuals showing what they created AFTER getting access. Cards automatically match each image’s exact shape and size.';
      const eyebrowKey = isBefore
        ? 'introducing_ba_eyebrow'
        : 'introducing_after_eyebrow';
      const headlineKey = isBefore
        ? 'introducing_ba_headline'
        : 'introducing_after_headline';
      const descKey = isBefore
        ? 'introducing_ba_description'
        : 'introducing_after_description';
      const addLabel = isBefore
        ? 'Add Before Proof Screenshot'
        : 'Add After Proof Result';

      return (
        <section
          id={isBefore ? 'admin-before-proof-section' : 'admin-after-proof-section'}
          className="scroll-mt-24 rounded-2xl border border-[#C8F542]/30 bg-[#161A2E] p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F5F6F8]/10 pb-4">
            <div>
              <p className="text-xs font-mono-num text-[#C8F542]">
                Introducing Weekly AI Tools · {panelTitle} ({cards.length}{' '}
                {cards.length === 1 ? 'Card' : 'Cards'})
              </p>
              <h2 className="mt-1 text-lg font-bold text-[#F5F6F8]">
                {panelTitle} Gallery
              </h2>
              <p className="text-xs text-[#9BA3B8] mt-1">{panelDesc}</p>
            </div>
            {unsavedKeysCount > 0 && (
              <button
                type="button"
                disabled={savingCopy}
                onClick={handlePublish}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#C8F542] px-4 py-2 text-xs font-bold text-[#101323] hover:bg-[#d4f862] disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{savingCopy ? 'Saving...' : 'Save Text Changes'}</span>
              </button>
            )}
          </div>

          <div className="rounded-xl border border-[#F5F6F8]/10 bg-[#101323]/60 p-4 space-y-3">
            <p className="text-xs font-mono-num uppercase tracking-[0.14em] text-[#C8F542]">
              {panelTitle} Header &amp; Description
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <CopyFieldInput
                fieldKey={eyebrowKey}
                draftValues={draftValues}
                onChange={handleFieldChange}
              />
              <CopyFieldInput
                fieldKey={headlineKey}
                draftValues={draftValues}
                onChange={handleFieldChange}
              />
            </div>
            <CopyFieldInput
              fieldKey={descKey}
              draftValues={draftValues}
              onChange={handleFieldChange}
              rows={2}
            />
          </div>

          <div className="space-y-4">
            {cards.map((card, idx) => {
              const cardNum = card.itemNumber || idx + 1;
              const targetSlot = slotMap.get(card.slotId);
              const effectiveAssignment = assignments[card.slotId];
              const hasPerCardCopyFields =
                cardNum <= MAX_BEFORE_AFTER_COPY_PAIRS;
              const titleKey =
                cardNum === 1
                  ? `introducing_ba_${sideKey}_label`
                  : `introducing_ba_pair_${cardNum}_${sideKey}_label`;
              const noteKey =
                cardNum === 1
                  ? `introducing_ba_${sideKey}_note`
                  : `introducing_ba_pair_${cardNum}_${sideKey}_note`;

              return (
                <div
                  key={card.itemKey}
                  data-unified-card={`${phase}-proof-card-${cardNum}`}
                  className="rounded-xl border border-[#F5F6F8]/12 bg-[#101323]/75 p-4 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F5F6F8]/10 pb-2.5">
                    <div>
                      <span className="text-xs font-mono-num font-bold text-[#C8F542]">
                        {panelTitle} {String(cardNum).padStart(2, '0')}
                      </span>
                      <p className="text-[11px] text-[#9BA3B8]">
                        Card follows the uploaded image’s exact size and ratio.
                      </p>
                    </div>
                    {card.isDynamic &&
                      (onDeleteProofCard || onDeleteBeforeAfterCard) && (
                        <button
                          type="button"
                          onClick={() => {
                            if (onDeleteProofCard) {
                              onDeleteProofCard(card);
                            } else if (onDeleteBeforeAfterCard) {
                              onDeleteBeforeAfterCard({
                                itemKey: card.itemKey,
                                itemNumber: card.itemNumber,
                                isDynamic: card.isDynamic,
                                slotId: card.slotId,
                                displayOrder: card.displayOrder,
                              });
                            }
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/35 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-500/20 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Remove Card</span>
                        </button>
                      )}
                  </div>

                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                    <div className="xl:col-span-6">
                      {targetSlot && (
                        <SlotMediaPanel
                          slotDef={targetSlot}
                          assignment={effectiveAssignment}
                          aspectHint="auto"
                          cardTitleForCrop={`${panelTitle} ${cardNum}`}
                          onUploadFile={onUploadFileToSlot}
                          onOpenLibrary={onOpenAssetPicker}
                          onOpenCrop={onOpenCropModal}
                          onOpenPreview={onOpenPreview}
                          onToggleVisible={onToggleSlotVisible}
                          onUpdatePresentation={onUpdateSlotPresentation}
                          onClearSlot={onClearSlot}
                        />
                      )}
                    </div>

                    {hasPerCardCopyFields && (
                      <div className="xl:col-span-6 space-y-3">
                        <CopyFieldInput
                          fieldKey={titleKey}
                          draftValues={draftValues}
                          onChange={handleFieldChange}
                          labelOverride={`${panelTitle} ${cardNum} Title (Optional)`}
                          helperOverride="Leave blank to show only the image cleanly."
                        />
                        <CopyFieldInput
                          fieldKey={noteKey}
                          draftValues={draftValues}
                          onChange={handleFieldChange}
                          labelOverride={`${panelTitle} ${cardNum} Note (Optional)`}
                          rows={3}
                          helperOverride="Optional caption displayed under this image."
                        />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {(onAddProofCard || (isBefore && onAddBeforeAfterCard)) && (
            <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  const created = onAddProofCard
                    ? onAddProofCard(phase)
                    : isBefore && onAddBeforeAfterCard
                    ? onAddBeforeAfterCard()
                    : undefined;
                  if (created) {
                    const num = cards.length + 1;
                    setPendingScrollSlotId(`${phase}-proof-card-${num}`);
                  }
                }}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#C8F542] px-4 py-2.5 text-xs sm:text-sm font-extrabold text-[#101323] hover:bg-[#d4f862] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{addLabel}</span>
              </button>
            </div>
          )}
        </section>
      );
    };

    return (
      <div className="space-y-6">
        {saveBar}

        {/* Quick Jump Links for Solution Sections (mobile friendly) */}
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="#admin-solution-intro"
            className="rounded-lg border border-[#F5F6F8]/15 bg-[#161A2E] px-3 py-1.5 text-xs font-semibold text-[#F5F6F8] hover:border-[#C8F542]/45"
          >
            Solution Intro
          </a>
          <a
            href="#admin-before-proof-section"
            className="rounded-lg border border-[#C8F542]/40 bg-[#C8F542]/10 px-3 py-1.5 text-xs font-bold text-[#C8F542] hover:bg-[#C8F542]/20"
          >
            Before Proof ({beforeProofCards.length})
          </a>
          <a
            href="#admin-after-proof-section"
            className="rounded-lg border border-[#C8F542]/40 bg-[#C8F542]/10 px-3 py-1.5 text-xs font-bold text-[#C8F542] hover:bg-[#C8F542]/20"
          >
            After Proof ({afterProofCards.length})
          </a>
          <a
            href="#admin-solution-cards"
            className="rounded-lg border border-[#F5F6F8]/15 bg-[#161A2E] px-3 py-1.5 text-xs font-semibold text-[#F5F6F8] hover:border-[#C8F542]/45"
          >
            4 AI Resource Cards
          </a>
          <a
            href="#admin-solution-extra-media"
            className="rounded-lg border border-[#C8F542]/40 bg-[#C8F542]/10 px-3 py-1.5 text-xs font-bold text-[#C8F542] hover:bg-[#C8F542]/20"
          >
            Extra Media ({extraSolutionSlots.length})
          </a>
        </div>

        {/* Solution Intro */}
        <section
          id="admin-solution-intro"
          className="scroll-mt-24 rounded-2xl border border-[#F5F6F8]/12 bg-[#161A2E] p-5 sm:p-6 space-y-4"
        >
          <div className="border-b border-[#F5F6F8]/10 pb-3">
            <p className="text-xs font-mono-num text-[#C8F542]">
              Section 03 · The Solution
            </p>
            <h2 className="mt-1 text-lg font-bold text-[#F5F6F8]">
              Solution Section Intro Copy
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <CopyFieldInput
              fieldKey="solution_kicker"
              draftValues={draftValues}
              onChange={handleFieldChange}
            />
            <CopyFieldInput
              fieldKey="solution_headline"
              draftValues={draftValues}
              onChange={handleFieldChange}
            />
            <CopyFieldInput
              fieldKey="solution_intro_1"
              draftValues={draftValues}
              onChange={handleFieldChange}
            />
            <CopyFieldInput
              fieldKey="solution_intro_2"
              draftValues={draftValues}
              onChange={handleFieldChange}
            />
          </div>
        </section>

        {renderAdminProofPanel('before', beforeProofCards)}
        {renderAdminProofPanel('after', afterProofCards)}

        {/* Paired 4 AI Resource Cards */}
        <section id="admin-solution-cards" className="scroll-mt-24 space-y-4">
          <div className="px-1">
            <h2 className="text-base font-bold text-[#F5F6F8]">
              AI Resource Showcase Cards (Playable Video / Media + Write-Up)
            </h2>
            <p className="text-xs text-[#9BA3B8]">
              Upload videos (MP4/WebM/MOV) or images for each card. Uploaded videos play directly on click, one card at a time.
            </p>
          </div>

          <div className="space-y-5">
            {SOLUTION_CARDS.map((card) => {
              const slotDef = slotMap.get(card.slotId);
              const bundledUrl = BUNDLED_SOLUTION_PREVIEWS[card.slotId];

              return (
                <article
                  key={card.id}
                  data-unified-card={card.slotId}
                  className="rounded-2xl border border-[#F5F6F8]/12 bg-[#161A2E] p-5 sm:p-6"
                >
                  <div className="mb-4 border-b border-[#F5F6F8]/10 pb-3">
                    <span className="text-xs font-mono-num text-[#C8F542]">
                      Resource Card {card.number}
                    </span>
                    <h3 className="text-base font-bold text-[#F5F6F8]">
                      {draftValues[`solution_card_${card.number}_title`] ||
                        card.title}
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                    <div className="xl:col-span-5">
                      {slotDef && (
                        <SlotMediaPanel
                          slotDef={slotDef}
                          assignment={assignments[slotDef.slotId]}
                          fallbackPreviewUrl={bundledUrl}
                          fallbackPreviewType="image"
                          fallbackLabel="Built-in Artwork"
                          aspectHint={card.aspectRatio === '16:9' ? '16:9' : '4:3'}
                          cardTitleForCrop={
                            draftValues[`solution_card_${card.number}_title`] ||
                            card.title
                          }
                          onUploadFile={onUploadFileToSlot}
                          onOpenLibrary={onOpenAssetPicker}
                          onOpenCrop={onOpenCropModal}
                          onOpenPreview={onOpenPreview}
                          onToggleVisible={onToggleSlotVisible}
                          onUpdatePresentation={onUpdateSlotPresentation}
                          onClearSlot={onClearSlot}
                        />
                      )}
                    </div>

                    <div className="xl:col-span-7 space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <CopyFieldInput
                          fieldKey={`solution_card_${card.number}_category`}
                          draftValues={draftValues}
                          onChange={handleFieldChange}
                        />
                        <CopyFieldInput
                          fieldKey={`solution_card_${card.number}_title`}
                          draftValues={draftValues}
                          onChange={handleFieldChange}
                        />
                      </div>
                      <CopyFieldInput
                        fieldKey={`solution_card_${card.number}_short_heading`}
                        draftValues={draftValues}
                        onChange={handleFieldChange}
                      />
                      <CopyFieldInput
                        fieldKey={`solution_card_${card.number}_description`}
                        draftValues={draftValues}
                        onChange={handleFieldChange}
                        rows={3}
                      />
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Extra Media Gallery for "Start Looking for What You Can Create." */}
        <section
          id="admin-solution-extra-media"
          className="scroll-mt-24 rounded-2xl border border-[#C8F542]/30 bg-[#161A2E] p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F5F6F8]/10 pb-4">
            <div>
              <p className="text-xs font-mono-num text-[#C8F542]">
                Start Looking for What You Can Create · Extra Media ({extraSolutionSlots.length}{' '}
                {extraSolutionSlots.length === 1 ? 'Item' : 'Items'})
              </p>
              <h2 className="mt-1 text-lg font-bold text-[#F5F6F8]">
                Additional Showcase Media
              </h2>
              <p className="text-xs text-[#9BA3B8] mt-1">
                Add as many extra images or videos as you want. Each card automatically matches the uploaded image’s natural width and height.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const created = onAddDynamicSlot('solution-extra');
                if (created) {
                  setPendingScrollSlotId(created.slotId);
                }
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#C8F542] px-4 py-2.5 text-xs sm:text-sm font-extrabold text-[#101323] hover:bg-[#d4f862] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Add Media</span>
            </button>
          </div>

          {extraSolutionSlots.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#F5F6F8]/20 bg-[#101323]/60 px-4 py-8 text-center">
              <p className="text-sm font-semibold text-[#F5F6F8]">
                No extra media added yet
              </p>
              <p className="mt-1 text-xs text-[#9BA3B8]">
                Click &ldquo;Add Media&rdquo; to upload additional images or videos to the &ldquo;Start Looking for What You Can Create.&rdquo; section.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {extraSolutionSlots.map((slotDef, idx) => {
                const rec = assignments[slotDef.slotId];
                const defaultTitle = rec?.assetTitle || '';
                const defaultCaption = rec?.altText === slotDef.slotLabel ? '' : rec?.altText || '';
                return (
                  <article
                    key={slotDef.slotId}
                    data-unified-card={slotDef.slotId}
                    className="rounded-xl border border-[#F5F6F8]/12 bg-[#101323]/75 p-4 sm:p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F5F6F8]/10 pb-2.5">
                      <div>
                        <span className="text-xs font-mono-num font-bold text-[#C8F542]">
                          Extra Media {String(idx + 1).padStart(2, '0')}
                        </span>
                        <p className="text-[11px] text-[#9BA3B8]">
                          Card automatically fits the uploaded image’s natural ratio.
                        </p>
                      </div>
                      {onDeleteSolutionExtraSlot && (
                        <button
                          type="button"
                          onClick={() => onDeleteSolutionExtraSlot(slotDef.slotId)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/35 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-500/20 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Remove</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                      <div className="xl:col-span-6">
                        <SlotMediaPanel
                          slotDef={slotDef}
                          assignment={rec}
                          aspectHint="auto"
                          cardTitleForCrop={`Extra Media ${idx + 1}`}
                          onUploadFile={onUploadFileToSlot}
                          onOpenLibrary={onOpenAssetPicker}
                          onOpenCrop={onOpenCropModal}
                          onOpenPreview={onOpenPreview}
                          onToggleVisible={onToggleSlotVisible}
                          onUpdatePresentation={onUpdateSlotPresentation}
                          onClearSlot={onClearSlot}
                        />
                      </div>
                      <div className="xl:col-span-6 space-y-3">
                        <div>
                          <label className="block text-xs font-semibold text-[#F5F6F8] mb-1">
                            Title (Optional)
                          </label>
                          <input
                            type="text"
                            key={`${slotDef.slotId}-title-${defaultTitle}`}
                            defaultValue={defaultTitle}
                            placeholder="Optional heading shown below this media"
                            onBlur={(e) => {
                              const nextVal = e.target.value.trim();
                              if (nextVal !== defaultTitle) {
                                void onUpdateSlotPresentation(slotDef, {
                                  assetTitle: nextVal,
                                });
                              }
                            }}
                            className="w-full rounded-lg border border-[#F5F6F8]/15 bg-[#161A2E] px-3 py-2 text-sm text-[#F5F6F8] placeholder:text-[#9BA3B8]/60 focus:border-[#C8F542] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#F5F6F8] mb-1">
                            Caption (Optional)
                          </label>
                          <textarea
                            rows={2}
                            key={`${slotDef.slotId}-caption-${defaultCaption}`}
                            defaultValue={defaultCaption}
                            placeholder="Optional description shown below this media"
                            onBlur={(e) => {
                              const nextVal = e.target.value.trim();
                              if (nextVal !== defaultCaption) {
                                void onUpdateSlotPresentation(slotDef, {
                                  altText: nextVal || slotDef.slotLabel,
                                });
                              }
                            }}
                            className="w-full rounded-lg border border-[#F5F6F8]/15 bg-[#161A2E] px-3 py-2 text-sm text-[#F5F6F8] placeholder:text-[#9BA3B8]/60 focus:border-[#C8F542] focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    const created = onAddDynamicSlot('solution-extra');
                    if (created) {
                      setPendingScrollSlotId(created.slotId);
                    }
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#C8F542] px-4 py-2.5 text-xs sm:text-sm font-extrabold text-[#101323] hover:bg-[#d4f862] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Add More Media</span>
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Weekly Discovery + Closing CTA */}
        <section className="rounded-2xl border border-[#F5F6F8]/12 bg-[#161A2E] p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <CopyFieldInput
              fieldKey="solution_weekly_label"
              draftValues={draftValues}
              onChange={handleFieldChange}
            />
            <CopyFieldInput
              fieldKey="solution_weekly_headline"
              draftValues={draftValues}
              onChange={handleFieldChange}
            />
          </div>
          <CopyFieldInput
            fieldKey="solution_weekly_description"
            draftValues={draftValues}
            onChange={handleFieldChange}
          />
          <div className="pt-4 border-t border-[#F5F6F8]/10 grid grid-cols-1 md:grid-cols-3 gap-4">
            <CopyFieldInput
              fieldKey="solution_closing_message"
              draftValues={draftValues}
              onChange={handleFieldChange}
            />
            <CopyFieldInput
              fieldKey="solution_closing_cta"
              draftValues={draftValues}
              onChange={handleFieldChange}
            />
            <CopyFieldInput
              fieldKey="solution_closing_subtext"
              draftValues={draftValues}
              onChange={handleFieldChange}
            />
          </div>
        </section>
      </div>
    );
  }

  // =========================================================================
  // 4. EXPERIENCES & PROOF SECTION (CROPPING + PAIRED WRITE-UPS + IMAGES)
  // =========================================================================
  if (sectionTab === 'testimonials-and-proof') {
    const creationSlotMetaMap = new Map(
      PROOF_AREAS.aiCreations.slots.map((s) => [s.slotId, s])
    );
    const charactersAfterSlot = slotMap.get('showcase-characters-feature-image');

    const canonicalFeedbackIndexMap: Record<
      string,
      { num: string; titleKey: string; badgeKey: string; subtitle: string }
    > = {
      'proof-feedback-1': {
        num: '01 · Featured Capture',
        titleKey: 'proof_feedback_1_title',
        badgeKey: 'proof_feedback_1_badge',
        subtitle: 'Top featured Member Experience card',
      },
      'proof-feedback-2': {
        num: '02',
        titleKey: 'proof_feedback_2_title',
        badgeKey: 'proof_feedback_2_badge',
        subtitle: 'Supporting Member Experience card',
      },
      'proof-experience-1': {
        num: '03',
        titleKey: 'proof_experience_1_title',
        badgeKey: 'proof_experience_1_badge',
        subtitle: 'Supporting Member Experience card',
      },
      'proof-experience-2': {
        num: '04',
        titleKey: 'proof_experience_2_title',
        badgeKey: 'proof_experience_2_badge',
        subtitle: 'Supporting Member Experience card',
      },
    };

    return (
      <div className="space-y-6">
        {proofFilter !== 'sales-letter' && saveBar}

        {/* Sub-filter bar */}
        <div className="rounded-2xl border border-[#F5F6F8]/12 bg-[#161A2E] p-3.5 flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'sales-letter', label: 'Section 2 Sales Letter' },
              {
                id: 'experiences',
                label: `Member Experiences (${proofExperienceSlots.length})`,
              },
              {
                id: 'telegram',
                label: `Inside the Channel (${proofTelegramSlots.length})`,
              },
              {
                id: 'creations',
                label: `Legacy Creation Slots (${proofCreationSlots.length})`,
              },
              { id: 'headings', label: 'Intro & Closing Banner' },
              { id: 'all', label: 'All Legacy Proof Areas' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setProofFilter(tab.id)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                proofFilter === tab.id
                  ? 'bg-[#C8F542] text-[#101323]'
                  : 'bg-[#101323] text-[#9BA3B8] hover:text-[#F5F6F8]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* SECTION 2 GOOGLE DOCS-STYLE SALES LETTER WORKSPACE */}
        {proofFilter === 'sales-letter' &&
          onPublishSection2 &&
          onUploadFileForSection2 && (
            <Section2SalesLetterEditor
              savedDocument={section2SalesLetter}
              fallbackSeed={
                section2FallbackSeed || {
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
                }
              }
              saving={savingSection2}
              mediaAssets={mediaAssets}
              onPublishDocument={onPublishSection2}
              onUploadFileForSection2={onUploadFileForSection2}
            />
          )}

        {/* Section Header & Closing Banner Copy */}
        {(proofFilter === 'all' || proofFilter === 'headings') && (
          <section className="rounded-2xl border border-[#F5F6F8]/12 bg-[#161A2E] p-5 sm:p-6 space-y-4">
            <div className="border-b border-[#F5F6F8]/10 pb-3">
              <p className="text-xs font-mono-num text-[#C8F542]">
                Proof Section Introduction
              </p>
              <h2 className="mt-1 text-lg font-bold text-[#F5F6F8]">
                Main Section Headlines
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <CopyFieldInput
                fieldKey="proof_kicker"
                draftValues={draftValues}
                onChange={handleFieldChange}
              />
              <CopyFieldInput
                fieldKey="proof_headline"
                draftValues={draftValues}
                onChange={handleFieldChange}
              />
              <CopyFieldInput
                fieldKey="proof_lead_line"
                draftValues={draftValues}
                onChange={handleFieldChange}
              />
              <CopyFieldInput
                fieldKey="proof_subheadline"
                draftValues={draftValues}
                onChange={handleFieldChange}
              />
            </div>
          </section>
        )}

        {/* BLOCK 02: MEMBER EXPERIENCES (PUT FIRST WHEN VIEWING EXPERIENCES OR ALL SO USER SEES IMAGES + WRITE-UPS + CROP IMMEDIATELY) */}
        {(proofFilter === 'all' || proofFilter === 'experiences') && (
          <section
            id="admin-member-experiences"
            className="rounded-2xl border border-[#C8F542]/25 bg-[#161A2E] p-5 sm:p-6 space-y-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F5F6F8]/10 pb-4">
              <div>
                <p className="text-xs font-mono-num text-[#C8F542]">
                  02 · Member Experiences & Feedback
                </p>
                <h2 className="mt-1 text-lg font-bold text-[#F5F6F8]">
                  Member Experiences (Crop Images & Edit Write-Ups Together)
                </h2>
                <p className="mt-1 text-xs text-[#9BA3B8]">
                  See every Member Experience image right beside the exact write-up and tag displayed underneath it on the website.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-auto">
                {onUploadBatchToGroup && (
                  <>
                    <input
                      ref={batchExperienceInputRef}
                      type="file"
                      multiple
                      accept="image/*,video/*"
                      className="hidden"
                      onChange={handleBatchExperienceChosen}
                    />
                    <button
                      type="button"
                      disabled={batchUploadState.active}
                      onClick={() => batchExperienceInputRef.current?.click()}
                      data-testid="batch-upload-experiences-btn"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#C8F542]/50 bg-[#101323] px-3.5 py-2 text-xs font-bold text-[#C8F542] hover:bg-[#1b2038] disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {batchUploadState.active ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {batchUploadState.active
                          ? `Uploading ${batchUploadState.current}/${batchUploadState.total} (${batchUploadState.percent}%)`
                          : 'Upload Experience Files'}
                      </span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => handleAddAndFocusSlot('proof-feedback')}
                  data-testid="add-member-experience-btn"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8F542] px-3.5 py-2 text-xs font-bold text-[#101323] hover:bg-[#d4f862] cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Add Member Experience</span>
                </button>
              </div>
            </div>

            {batchUploadState.error && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{batchUploadState.error}</span>
              </div>
            )}

            {batchUploadState.successText && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-xl border border-[#C8F542]/40 bg-[#101323] px-3.5 py-2.5 text-xs text-[#C8F542]"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{batchUploadState.successText}</span>
              </div>
            )}

            {/* Area Heading Copy */}
            <div className="rounded-xl border border-[#F5F6F8]/10 bg-[#101323]/60 p-4 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <CopyFieldInput
                  fieldKey="proof_feedback_tag"
                  draftValues={draftValues}
                  onChange={handleFieldChange}
                />
                <CopyFieldInput
                  fieldKey="proof_feedback_title"
                  draftValues={draftValues}
                  onChange={handleFieldChange}
                />
              </div>
              <CopyFieldInput
                fieldKey="proof_feedback_description"
                draftValues={draftValues}
                onChange={handleFieldChange}
                rows={2}
              />
            </div>

            {/* Paired Image + Crop + Write-up Cards */}
            <div className="space-y-5">
              {proofExperienceSlots.map((slotDef, index) => {
                const canonicalInfo = canonicalFeedbackIndexMap[slotDef.slotId];
                const assignment = assignments[slotDef.slotId];
                const cardHeading = canonicalInfo
                  ? draftValues[canonicalInfo.titleKey] || slotDef.slotLabel
                  : assignment?.assetTitle || slotDef.slotLabel;

                return (
                  <article
                    key={slotDef.slotId}
                    data-unified-card={slotDef.slotId}
                    className="rounded-2xl border border-[#F5F6F8]/12 bg-[#101323]/80 p-4 sm:p-5"
                  >
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#F5F6F8]/10 pb-3">
                      <div>
                        <span className="text-xs font-mono-num text-[#C8F542]">
                          {canonicalInfo
                            ? `Experience ${canonicalInfo.num}`
                            : `Extra Experience #${index + 1}`}
                        </span>
                        <p className="text-xs text-[#9BA3B8]">
                          {canonicalInfo
                            ? canonicalInfo.subtitle
                            : `Custom Experience Slot (${slotDef.slotId})`}
                        </p>
                      </div>
                      <span className="rounded-md border border-[#F5F6F8]/10 bg-[#161A2E] px-2.5 py-0.5 text-[11px] font-mono-num text-[#9BA3B8]">
                        Natural Image Height (Vertical Gallery)
                      </span>
                    </div>

                    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                      <div className="xl:col-span-5">
                        <SlotMediaPanel
                          slotDef={slotDef}
                          assignment={assignment}
                          orderedSiblings={proofExperienceSlots}
                          siblingIndex={index}
                          aspectHint="auto"
                          cardTitleForCrop={cardHeading}
                          onUploadFile={onUploadFileToSlot}
                          onOpenLibrary={onOpenAssetPicker}
                          onOpenCrop={onOpenCropModal}
                          onOpenPreview={onOpenPreview}
                          onToggleVisible={onToggleSlotVisible}
                          onUpdatePresentation={onUpdateSlotPresentation}
                          onMoveOrder={onMoveSlotOrder}
                          onClearSlot={onClearSlot}
                        />
                      </div>

                      <div className="xl:col-span-7 space-y-4">
                        {canonicalInfo ? (
                          <>
                            <CopyFieldInput
                              fieldKey={canonicalInfo.titleKey}
                              draftValues={draftValues}
                              onChange={handleFieldChange}
                              labelOverride="Write-Up Under This Image"
                              helperOverride="Displayed directly below this Member Experience image on the website."
                              rows={3}
                            />
                            <CopyFieldInput
                              fieldKey={canonicalInfo.badgeKey}
                              draftValues={draftValues}
                              onChange={handleFieldChange}
                              labelOverride="Right Tag Label"
                            />
                          </>
                        ) : (
                          <DynamicSlotTextForm
                            slotDef={slotDef}
                            assignment={assignment}
                            onSaveText={(target, updates) =>
                              onUpdateSlotPresentation(target, updates)
                            }
                          />
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* BLOCK 01: WHAT AI CAN CREATE */}
        {(proofFilter === 'all' || proofFilter === 'creations') && (
          <section className="rounded-2xl border border-[#F5F6F8]/12 bg-[#161A2E] p-5 sm:p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F5F6F8]/10 pb-4">
              <div>
                <p className="text-xs font-mono-num text-[#C8F542]">
                  01 · What AI Can Create
                </p>
                <h2 className="mt-1 text-lg font-bold text-[#F5F6F8]">
                  AI Creations Showcase (Videos & Visuals With Copy)
                </h2>
              </div>
              <button
                type="button"
                onClick={() => handleAddAndFocusSlot('proof-creation')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#C8F542]/45 bg-[#101323] px-3.5 py-2 text-xs font-semibold text-[#C8F542] hover:bg-[#161A2E] cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add Creation Card</span>
              </button>
            </div>

            <div className="rounded-xl border border-[#F5F6F8]/10 bg-[#101323]/60 p-4 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <CopyFieldInput
                  fieldKey="proof_creations_tag"
                  draftValues={draftValues}
                  onChange={handleFieldChange}
                />
                <CopyFieldInput
                  fieldKey="proof_creations_title"
                  draftValues={draftValues}
                  onChange={handleFieldChange}
                />
                <CopyFieldInput
                  fieldKey="proof_creations_lead"
                  draftValues={draftValues}
                  onChange={handleFieldChange}
                />
                <CopyFieldInput
                  fieldKey="proof_creations_next_link"
                  draftValues={draftValues}
                  onChange={handleFieldChange}
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <CopyFieldInput
                  fieldKey="proof_creations_description"
                  draftValues={draftValues}
                  onChange={handleFieldChange}
                  rows={2}
                />
                <CopyFieldInput
                  fieldKey="proof_creations_footnote"
                  draftValues={draftValues}
                  onChange={handleFieldChange}
                  rows={2}
                />
              </div>
            </div>

            <div className="space-y-5">
              {proofCreationSlots.map((slotDef, index) => {
                const meta = creationSlotMetaMap.get(slotDef.slotId);
                const assignment = assignments[slotDef.slotId];
                const titleKey = meta
                  ? `proof_creation_${meta.genreNumber}_title`
                  : '';

                return (
                  <article
                    key={slotDef.slotId}
                    data-unified-card={slotDef.slotId}
                    className="rounded-2xl border border-[#F5F6F8]/12 bg-[#101323]/80 p-4 sm:p-5"
                  >
                    <div className="mb-4 border-b border-[#F5F6F8]/10 pb-3">
                      <span className="text-xs font-mono-num text-[#C8F542]">
                        {meta
                          ? `Creation Genre ${meta.genreNumber}`
                          : `Extra Creation #${index + 1}`}
                      </span>
                      <h3 className="text-sm font-bold text-[#F5F6F8]">
                        {(titleKey && draftValues[titleKey]) ||
                          assignment?.assetTitle ||
                          slotDef.slotLabel}
                      </h3>
                    </div>

                    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                      <div className="xl:col-span-5">
                        <SlotMediaPanel
                          slotDef={slotDef}
                          assignment={assignment}
                          orderedSiblings={proofCreationSlots}
                          siblingIndex={index}
                          aspectHint="16:9"
                          cardTitleForCrop={
                            (titleKey && draftValues[titleKey]) ||
                            slotDef.slotLabel
                          }
                          onUploadFile={onUploadFileToSlot}
                          onOpenLibrary={onOpenAssetPicker}
                          onOpenCrop={onOpenCropModal}
                          onOpenPreview={onOpenPreview}
                          onToggleVisible={onToggleSlotVisible}
                          onUpdatePresentation={onUpdateSlotPresentation}
                          onMoveOrder={onMoveSlotOrder}
                          onClearSlot={onClearSlot}
                        />
                      </div>

                      <div className="xl:col-span-7 space-y-4">
                        {meta ? (
                          <>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              <CopyFieldInput
                                fieldKey={`proof_creation_${meta.genreNumber}_category`}
                                draftValues={draftValues}
                                onChange={handleFieldChange}
                              />
                              <CopyFieldInput
                                fieldKey={`proof_creation_${meta.genreNumber}_title`}
                                draftValues={draftValues}
                                onChange={handleFieldChange}
                              />
                            </div>
                            <CopyFieldInput
                              fieldKey={`proof_creation_${meta.genreNumber}_summary`}
                              draftValues={draftValues}
                              onChange={handleFieldChange}
                              rows={3}
                            />
                          </>
                        ) : (
                          <DynamicSlotTextForm
                            slotDef={slotDef}
                            assignment={assignment}
                            onSaveText={(target, updates) =>
                              onUpdateSlotPresentation(target, updates)
                            }
                          />
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {charactersAfterSlot && (
              <article
                id="admin-characters-after-image"
                data-unified-card={charactersAfterSlot.slotId}
                className="rounded-2xl border border-[#C8F542]/40 bg-[#101323] p-4 sm:p-5 space-y-4"
              >
                <div className="border-b border-[#F5F6F8]/10 pb-3">
                  <p className="text-xs font-mono-num font-bold text-[#C8F542]">
                    Section 02 Spotlight · Immediately After &ldquo;04 · Characters &amp; Animation&rdquo;
                  </p>
                  <h3 className="mt-1 text-base font-bold text-[#F5F6F8]">
                    Image Placed Right Below &ldquo;04 · Characters &amp; Animation — Talking portraits, consistent personas, and expressive animated worlds.&rdquo;
                  </h3>
                  <p className="mt-1 text-xs text-[#9BA3B8]">
                    Upload, pick from Media Library, or crop the featured image that renders directly underneath Pillar 04 on the website.
                  </p>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                  <div className="xl:col-span-5">
                    <SlotMediaPanel
                      slotDef={charactersAfterSlot}
                      assignment={assignments[charactersAfterSlot.slotId]}
                      aspectHint="16:9"
                      cardTitleForCrop={
                        draftValues.proof_characters_after_title ||
                        'Characters & Animation Spotlight Image'
                      }
                      onUploadFile={onUploadFileToSlot}
                      onOpenLibrary={onOpenAssetPicker}
                      onOpenCrop={onOpenCropModal}
                      onOpenPreview={onOpenPreview}
                      onToggleVisible={onToggleSlotVisible}
                      onUpdatePresentation={onUpdateSlotPresentation}
                      onClearSlot={onClearSlot}
                    />
                  </div>

                  <div className="xl:col-span-7 space-y-4">
                    <CopyFieldInput
                      fieldKey="proof_characters_after_tag"
                      draftValues={draftValues}
                      onChange={handleFieldChange}
                    />
                    <CopyFieldInput
                      fieldKey="proof_characters_after_title"
                      draftValues={draftValues}
                      onChange={handleFieldChange}
                    />
                    <CopyFieldInput
                      fieldKey="proof_characters_after_caption"
                      draftValues={draftValues}
                      onChange={handleFieldChange}
                      rows={3}
                    />
                  </div>
                </div>
              </article>
            )}
          </section>
        )}

        {/* BLOCK 03: INSIDE THE CHANNEL (TELEGRAM SCREENS) */}
        {(proofFilter === 'all' || proofFilter === 'telegram') && (
          <section className="rounded-2xl border border-[#F5F6F8]/12 bg-[#161A2E] p-5 sm:p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F5F6F8]/10 pb-4">
              <div>
                <p className="text-xs font-mono-num text-[#C8F542]">
                  03 · Inside the Channel
                </p>
                <h2 className="mt-1 text-lg font-bold text-[#F5F6F8]">
                  Telegram Channel Device Previews
                </h2>
              </div>
              <button
                type="button"
                onClick={() => handleAddAndFocusSlot('proof-screenshot')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#C8F542]/45 bg-[#101323] px-3.5 py-2 text-xs font-semibold text-[#C8F542] hover:bg-[#161A2E] cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add Channel Screen</span>
              </button>
            </div>

            <div className="rounded-xl border border-[#F5F6F8]/10 bg-[#101323]/60 p-4 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <CopyFieldInput
                  fieldKey="proof_telegram_tag"
                  draftValues={draftValues}
                  onChange={handleFieldChange}
                />
                <CopyFieldInput
                  fieldKey="proof_telegram_title"
                  draftValues={draftValues}
                  onChange={handleFieldChange}
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <CopyFieldInput
                  fieldKey="proof_telegram_description"
                  draftValues={draftValues}
                  onChange={handleFieldChange}
                  rows={2}
                />
                <CopyFieldInput
                  fieldKey="proof_telegram_secondary"
                  draftValues={draftValues}
                  onChange={handleFieldChange}
                  rows={2}
                />
              </div>
            </div>

            <div className="space-y-5">
              {proofTelegramSlots.map((slotDef, index) => {
                const canonicalMatch = slotDef.slotId.match(
                  /^proof-telegram-screenshot-(\d+)$/
                );
                const screenNum = canonicalMatch ? Number(canonicalMatch[1]) : 0;
                const captionKey =
                  screenNum >= 1 && screenNum <= 3
                    ? `proof_telegram_caption_${screenNum}`
                    : '';
                const assignment = assignments[slotDef.slotId];

                return (
                  <article
                    key={slotDef.slotId}
                    data-unified-card={slotDef.slotId}
                    className="rounded-2xl border border-[#F5F6F8]/12 bg-[#101323]/80 p-4 sm:p-5"
                  >
                    <div className="mb-4 border-b border-[#F5F6F8]/10 pb-3">
                      <span className="text-xs font-mono-num text-[#C8F542]">
                        Device Screen 0{index + 1}
                      </span>
                      <h3 className="text-sm font-bold text-[#F5F6F8]">
                        {(captionKey && draftValues[captionKey]) ||
                          assignment?.assetTitle ||
                          slotDef.slotLabel}
                      </h3>
                    </div>

                    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                      <div className="xl:col-span-5">
                        <SlotMediaPanel
                          slotDef={slotDef}
                          assignment={assignment}
                          orderedSiblings={proofTelegramSlots}
                          siblingIndex={index}
                          aspectHint="9:16"
                          cardTitleForCrop={
                            (captionKey && draftValues[captionKey]) ||
                            slotDef.slotLabel
                          }
                          onUploadFile={onUploadFileToSlot}
                          onOpenLibrary={onOpenAssetPicker}
                          onOpenCrop={onOpenCropModal}
                          onOpenPreview={onOpenPreview}
                          onToggleVisible={onToggleSlotVisible}
                          onUpdatePresentation={onUpdateSlotPresentation}
                          onMoveOrder={onMoveSlotOrder}
                          onClearSlot={onClearSlot}
                        />
                      </div>

                      <div className="xl:col-span-7 space-y-4">
                        {captionKey ? (
                          <CopyFieldInput
                            fieldKey={captionKey}
                            draftValues={draftValues}
                            onChange={handleFieldChange}
                            labelOverride={`Device Screen ${screenNum} Caption`}
                          />
                        ) : (
                          <DynamicSlotTextForm
                            slotDef={slotDef}
                            assignment={assignment}
                            onSaveText={(target, updates) =>
                              onUpdateSlotPresentation(target, updates)
                            }
                          />
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* Proof Closing Dark Banner */}
        {(proofFilter === 'all' || proofFilter === 'headings') && (
          <section className="rounded-2xl border border-[#F5F6F8]/12 bg-[#161A2E] p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-bold text-[#F5F6F8]">
              Proof Section Closing Banner
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <CopyFieldInput
                fieldKey="proof_closing_headline"
                draftValues={draftValues}
                onChange={handleFieldChange}
              />
              <CopyFieldInput
                fieldKey="proof_closing_cta"
                draftValues={draftValues}
                onChange={handleFieldChange}
              />
              <CopyFieldInput
                fieldKey="proof_closing_question"
                draftValues={draftValues}
                onChange={handleFieldChange}
                rows={2}
              />
              <CopyFieldInput
                fieldKey="proof_closing_action"
                draftValues={draftValues}
                onChange={handleFieldChange}
              />
              <CopyFieldInput
                fieldKey="proof_closing_price_suffix"
                draftValues={draftValues}
                onChange={handleFieldChange}
              />
              <CopyFieldInput
                fieldKey="proof_closing_renewal_note"
                draftValues={draftValues}
                onChange={handleFieldChange}
              />
            </div>
          </section>
        )}
      </div>
    );
  }

  // =========================================================================
  // 5. PRICING, FAQ & FOOTER (CLEAN SUB-TABS FOR ALL TEXT-ONLY SECTIONS)
  // =========================================================================
  const pricingSubFields = (() => {
    if (pricingTab === 'pricing') {
      return LANDING_COPY_FIELDS.filter(
        (f) =>
          f.sectionId === 'pricing' &&
          !f.key.startsWith('pricing_step_') &&
          !f.key.startsWith('before_you_join_')
      );
    }
    if (pricingTab === 'before-you-join') {
      return LANDING_COPY_FIELDS.filter((f) =>
        f.key.startsWith('before_you_join_')
      );
    }
    if (pricingTab === 'steps') {
      return LANDING_COPY_FIELDS.filter(
        (f) =>
          f.key.startsWith('pricing_steps_') ||
          f.key.startsWith('pricing_step_') ||
          f.key.startsWith('pricing_final_')
      );
    }
    if (pricingTab === 'faq') {
      return LANDING_COPY_FIELDS.filter((f) => f.sectionId === 'faq');
    }
    if (pricingTab === 'swipe-below-faq') {
      return [];
    }
    if (pricingTab === 'cta-footer') {
      return LANDING_COPY_FIELDS.filter(
        (f) => f.sectionId === 'final-cta' || f.sectionId === 'footer'
      );
    }
    const q = copySearch.trim().toLowerCase();
    return LANDING_COPY_FIELDS.filter((f) => {
      if (!q) return true;
      const val = (draftValues[f.key] ?? f.defaultValue).toLowerCase();
      return (
        f.label.toLowerCase().includes(q) ||
        f.groupLabel.toLowerCase().includes(q) ||
        val.includes(q)
      );
    });
  })();

  const groupedPricingFields: Array<{
    groupLabel: string;
    fields: LandingCopyFieldDefinition[];
  }> = [];
  for (const field of pricingSubFields) {
    let group = groupedPricingFields.find(
      (g) => g.groupLabel === field.groupLabel
    );
    if (!group) {
      group = { groupLabel: field.groupLabel, fields: [] };
      groupedPricingFields.push(group);
    }
    group.fields.push(field);
  }

  const belowFaqSwipeCount = allSlots.filter((s) =>
    s.slotId.startsWith('hero-swipe-media-')
  ).length;

  return (
    <div className="space-y-6">
      {saveBar}

      <div className="rounded-2xl border border-[#F5F6F8]/12 bg-[#161A2E] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'pricing', label: 'Pricing & Benefits' },
              { id: 'before-you-join', label: 'Before You Join' },
              { id: 'steps', label: 'How To Join Steps' },
              { id: 'faq', label: 'FAQ Questions' },
              {
                id: 'swipe-below-faq',
                label: `Swipe Images Below FAQ (${belowFaqSwipeCount})`,
                accent: true,
              },
              { id: 'cta-footer', label: 'Final CTA & Footer' },
              { id: 'search', label: 'Search All Copy' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPricingTab(tab.id)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                pricingTab === tab.id
                  ? 'bg-[#C8F542] text-[#101323]'
                  : 'accent' in tab && tab.accent
                  ? 'border border-[#C8F542]/45 bg-[#101323] text-[#C8F542] hover:bg-[#C8F542]/15'
                  : 'bg-[#101323] text-[#9BA3B8] hover:text-[#F5F6F8]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {onJumpToOffers && (
          <button
            type="button"
            onClick={onJumpToOffers}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#8B5CF6]/40 bg-[#8B5CF6]/15 px-3 py-2 text-xs font-semibold text-[#F5F6F8] hover:bg-[#8B5CF6]/30 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#C8F542]" aria-hidden="true" />
            <span>Pricing &amp; Offer Settings</span>
          </button>
        )}
      </div>

      {pricingTab === 'search' && (
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9BA3B8]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={copySearch}
            onChange={(e) => setCopySearch(e.target.value)}
            placeholder="Search any text field across the entire website..."
            className="w-full rounded-xl border border-[#F5F6F8]/15 bg-[#161A2E] pl-10 pr-4 py-2.5 text-sm text-[#F5F6F8] placeholder-[#9BA3B8]/60"
          />
        </div>
      )}

      {(pricingTab === 'swipe-below-faq' ||
        pricingTab === 'faq' ||
        pricingTab === 'cta-footer') && (() => {
        const belowFaqSwipeSlots = allSlots
          .filter((s) => s.slotId.startsWith('hero-swipe-media-'))
          .sort((a, b) => {
            const orderA = assignments[a.slotId]?.displayOrder ?? a.defaultOrder ?? 0;
            const orderB = assignments[b.slotId]?.displayOrder ?? b.defaultOrder ?? 0;
            return orderA - orderB;
          });

        return (
          <section
            id="admin-below-faq-swipe-images"
            className="scroll-mt-24 rounded-2xl border border-[#C8F542]/40 bg-[#161A2E] p-5 sm:p-6 space-y-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F5F6F8]/10 pb-4">
              <div>
                <p className="text-xs font-mono-num text-[#C8F542]">
                  Last Section · Below FAQ ({belowFaqSwipeSlots.length}{' '}
                  {belowFaqSwipeSlots.length === 1 ? 'Image' : 'Images'})
                </p>
                <h2 className="mt-1 text-lg font-bold text-[#F5F6F8]">
                  Swipe Images Below FAQ
                </h2>
                <p className="text-xs text-[#9BA3B8] mt-1">
                  Each image swipes smoothly from right to left as the final section below the FAQ, stays visible for about 4.5 seconds, then swipes out for the next image—with no write-up and the &ldquo;I&apos;m Ready to join Now&rdquo; button below.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const created = onAddDynamicSlot('hero-swipe');
                  if (created) {
                    setPendingScrollSlotId(created.slotId);
                  }
                }}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#C8F542] px-4 py-2.5 text-xs sm:text-sm font-extrabold text-[#101323] hover:bg-[#d4f862] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Add Image</span>
              </button>
            </div>

            {belowFaqSwipeSlots.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#F5F6F8]/20 bg-[#101323]/60 px-4 py-8 text-center">
                <p className="text-sm font-semibold text-[#F5F6F8]">
                  No swipe images added yet
                </p>
                <p className="mt-1 text-xs text-[#9BA3B8]">
                  Click &ldquo;Add Image&rdquo; to upload one or more images to rotate right-to-left right beneath the FAQ section.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {belowFaqSwipeSlots.map((slotDef, idx) => (
                  <article
                    key={slotDef.slotId}
                    data-unified-card={slotDef.slotId}
                    className="rounded-xl border border-[#F5F6F8]/12 bg-[#101323]/75 p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-[#F5F6F8]/10 pb-2">
                      <span className="text-xs font-mono-num font-bold text-[#C8F542]">
                        Swipe Image {String(idx + 1).padStart(2, '0')}
                      </span>
                      {onDeleteHeroSwipeSlot && (
                        <button
                          type="button"
                          onClick={() => onDeleteHeroSwipeSlot(slotDef.slotId)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-500/35 bg-red-500/10 px-2.5 py-1 text-xs font-semibold text-red-300 hover:bg-red-500/20 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Remove</span>
                        </button>
                      )}
                    </div>
                    <SlotMediaPanel
                      slotDef={slotDef}
                      assignment={assignments[slotDef.slotId]}
                      aspectHint="auto"
                      cardTitleForCrop={`Below FAQ Swipe Image ${idx + 1}`}
                      onUploadFile={onUploadFileToSlot}
                      onOpenLibrary={onOpenAssetPicker}
                      onOpenCrop={onOpenCropModal}
                      onOpenPreview={onOpenPreview}
                      onToggleVisible={onToggleSlotVisible}
                      onUpdatePresentation={onUpdateSlotPresentation}
                      onClearSlot={onClearSlot}
                    />
                  </article>
                ))}
              </div>
            )}
          </section>
        );
      })()}

      <div className="space-y-5">
        {groupedPricingFields.map((group) => (
          <section
            key={group.groupLabel}
            className="rounded-2xl border border-[#F5F6F8]/12 bg-[#161A2E] p-5 sm:p-6 space-y-4"
          >
            <h3 className="border-b border-[#F5F6F8]/10 pb-2.5 text-sm font-bold text-[#C8F542]">
              {group.groupLabel}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {group.fields.map((field) => (
                <div
                  key={field.key}
                  className={field.multiline ? 'md:col-span-2' : undefined}
                >
                  <CopyFieldInput
                    fieldKey={field.key}
                    draftValues={draftValues}
                    onChange={handleFieldChange}
                  />
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
};
