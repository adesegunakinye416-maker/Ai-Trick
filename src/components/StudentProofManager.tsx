import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Clapperboard,
  Crop,
  Eye,
  EyeOff,
  FolderOpen,
  Image as ImageIcon,
  Loader2,
  MessageSquare,
  Plus,
  Save,
  Send,
  Trash2,
  Upload,
  Video,
} from 'lucide-react';
import {
  MediaCategory,
  MediaFocalPosition,
  MediaObjectFit,
  SectionAssignmentRecord,
  SectionSlotDefinition,
  getCloudinaryVideoPosterUrl,
  getOptimizedCloudinaryUrl,
  parseCloudinaryCropFromUrl,
} from '../utils/mediaLibrary';
import { validateMediaUploadFile } from '../utils/websiteMediaManager';
import { snapshotBrowserFile } from '../utils/cloudinaryUploadClient';

export type ProofManagerTab = 'creations' | 'testimonials' | 'telegram';
export type ProofPublishFilter = 'all' | 'published' | 'unpublished';

export interface StudentProofManagerProps {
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
      slotLabel?: string;
      recommendedCategory?: MediaCategory;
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
      | 'student-creation'
      | 'proof-feedback'
      | 'proof-creation'
      | 'proof-screenshot'
  ) => SectionSlotDefinition | void;
  onUploadBatchToGroup: (
    group:
      | 'student-creation'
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
  onJumpToOwnerHighlights?: () => void;
}

const SUBCATEGORY_PRESETS: Record<
  ProofManagerTab,
  Array<{ label: string; slotPrefix: string; recommendedCategory: MediaCategory }>
> = {
  creations: [
    {
      label: 'AI Videos',
      slotPrefix: 'AI Videos — Student Creation',
      recommendedCategory: 'Student Creations',
    },
    {
      label: 'Images & Animations',
      slotPrefix: 'Images & Animations — Student Creation',
      recommendedCategory: 'Student Creations',
    },
    {
      label: 'AI Ads & Projects',
      slotPrefix: 'AI Ads & Projects — Student Creation',
      recommendedCategory: 'Student Creations',
    },
  ],
  testimonials: [
    {
      label: 'WhatsApp Feedback',
      slotPrefix: 'WhatsApp Feedback — Student Proof',
      recommendedCategory: 'Student Feedback',
    },
    {
      label: 'Student Comments',
      slotPrefix: 'Student Comments — Student Proof',
      recommendedCategory: 'Student Feedback',
    },
    {
      label: 'Learning Experiences',
      slotPrefix: 'Learning Experiences — Student Proof',
      recommendedCategory: 'Student Feedback',
    },
  ],
  telegram: [
    {
      label: 'Channel Previews',
      slotPrefix: 'Channel Previews — Telegram Capture',
      recommendedCategory: 'Telegram Screenshots',
    },
    {
      label: 'Learning Conversations',
      slotPrefix: 'Learning Conversations — Telegram Capture',
      recommendedCategory: 'Telegram Screenshots',
    },
    {
      label: 'Shared Resources',
      slotPrefix: 'Shared Resources — Telegram Capture',
      recommendedCategory: 'Telegram Screenshots',
    },
  ],
};

function inferSubcategoryLabel(
  tab: ProofManagerTab,
  slotDef: SectionSlotDefinition,
  assignment?: SectionAssignmentRecord
): string {
  const options = SUBCATEGORY_PRESETS[tab];
  const hay = `${assignment?.slotLabel || slotDef.slotLabel} ${
    assignment?.recommendedCategory || slotDef.recommendedCategory
  } ${assignment?.altText || ''}`.toLowerCase();

  if (tab === 'creations') {
    if (hay.includes('ad') || hay.includes('commercial') || hay.includes('promo')) {
      return options[2].label;
    }
    if (hay.includes('image') || hay.includes('animat') || hay.includes('portrait')) {
      return options[1].label;
    }
    return options[0].label;
  }

  if (tab === 'testimonials') {
    if (hay.startsWith('student comments') || hay.includes('comment')) {
      return options[1].label;
    }
    if (hay.startsWith('learning experiences') || (hay.includes('experience') && !hay.includes('whatsapp'))) {
      return options[2].label;
    }
    return options[0].label;
  }

  if (hay.includes('conversation') || hay.includes('chat')) {
    return options[1].label;
  }
  if (hay.includes('resource') || hay.includes('tutorial') || hay.includes('drop')) {
    return options[2].label;
  }
  return options[0].label;
}

interface ProofItemRowProps {
  tab: ProofManagerTab;
  slotDef: SectionSlotDefinition;
  assignment?: SectionAssignmentRecord;
  index: number;
  orderedSiblings: SectionSlotDefinition[];
  onUploadFileToSlot: StudentProofManagerProps['onUploadFileToSlot'];
  onOpenAssetPicker: StudentProofManagerProps['onOpenAssetPicker'];
  onOpenCropModal: StudentProofManagerProps['onOpenCropModal'];
  onOpenPreview: StudentProofManagerProps['onOpenPreview'];
  onToggleSlotVisible: StudentProofManagerProps['onToggleSlotVisible'];
  onUpdateSlotPresentation: StudentProofManagerProps['onUpdateSlotPresentation'];
  onMoveSlotOrder: StudentProofManagerProps['onMoveSlotOrder'];
  onClearSlot: StudentProofManagerProps['onClearSlot'];
}

const ProofItemRow: React.FC<ProofItemRowProps> = ({
  tab,
  slotDef,
  assignment,
  index,
  orderedSiblings,
  onUploadFileToSlot,
  onOpenAssetPicker,
  onOpenCropModal,
  onOpenPreview,
  onToggleSlotVisible,
  onUpdateSlotPresentation,
  onMoveSlotOrder,
  onClearSlot,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [titleDraft, setTitleDraft] = useState(
    assignment?.assetTitle || ''
  );
  const [captionDraft, setCaptionDraft] = useState(
    assignment?.altText && assignment.altText !== slotDef.slotLabel
      ? assignment.altText
      : ''
  );
  const [subcategoryDraft, setSubcategoryDraft] = useState(() =>
    inferSubcategoryLabel(tab, slotDef, assignment)
  );
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [savingMeta, setSavingMeta] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setTitleDraft(assignment?.assetTitle || '');
    setCaptionDraft(
      assignment?.altText && assignment.altText !== slotDef.slotLabel
        ? assignment.altText
        : ''
    );
    setSubcategoryDraft(inferSubcategoryLabel(tab, slotDef, assignment));
  }, [
    tab,
    slotDef,
    assignment?.assignedAssetId,
    assignment?.assetTitle,
    assignment?.altText,
    assignment?.slotLabel,
  ]);

  const hasLiveMedia = Boolean(
    assignment && assignment.assignedAssetId && assignment.secureUrl
  );
  const isPublished = assignment ? assignment.visible !== false : true;
  const isVideo = assignment?.resourceType === 'video';
  const thumbUrl = hasLiveMedia && assignment
    ? isVideo
      ? assignment.posterUrl
        ? getOptimizedCloudinaryUrl(assignment.posterUrl, { width: 480 })
        : getCloudinaryVideoPosterUrl(assignment.secureUrl, { width: 480 }) ||
          assignment.secureUrl
      : getOptimizedCloudinaryUrl(assignment.secureUrl, { width: 480 })
    : '';

  const presetOptions = SUBCATEGORY_PRESETS[tab];

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const raw = input.files?.[0];
    if (!raw) return;

    setErrorMsg(null);
    setSavedNotice(null);
    setUploading(true);
    setProgress(5);

    try {
      const safeFile = await snapshotBrowserFile(raw);
      const check = validateMediaUploadFile(safeFile, slotDef.expectedType);
      if (!check.valid) {
        setErrorMsg(check.error || 'Unsupported media file.');
        setUploading(false);
        return;
      }

      const res = await onUploadFileToSlot(slotDef, safeFile, setProgress);
      if (!res.ok) {
        setErrorMsg(res.error || 'Cloudinary upload failed.');
      } else {
        setSavedNotice('Media uploaded to Cloudinary and assigned.');
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to read selected file.'
      );
    } finally {
      input.value = '';
      setUploading(false);
    }
  };

  const handleSaveMetadata = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingMeta(true);
    setErrorMsg(null);
    setSavedNotice(null);

    const matchedPreset =
      presetOptions.find((p) => p.label === subcategoryDraft) || presetOptions[0];

    const res = await onUpdateSlotPresentation(slotDef, {
      assetTitle: titleDraft.trim(),
      altText: captionDraft.trim(),
      slotLabel: `${matchedPreset.slotPrefix} (${index + 1})`,
      recommendedCategory: matchedPreset.recommendedCategory,
    });

    setSavingMeta(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Could not save proof metadata.');
    } else {
      setSavedNotice('Saved proof title, caption, and category.');
    }
  };

  return (
    <article
      data-proof-slot-id={slotDef.slotId}
      className={`rounded-2xl bg-[#161A2E] border transition-colors p-4 sm:p-5 ${
        isPublished ? 'border-white/12' : 'border-amber-400/35 opacity-90'
      }`}
    >
      {/* Top Toolbar: Index, Slot ID, Publish Toggle, Reorder, Delete */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="font-mono-num text-xs font-extrabold text-[#C8F542]">
            #{String(index + 1).padStart(2, '0')}
          </span>
          <span className="text-sm font-bold text-[#F5F6F8] truncate">
            {assignment?.assetTitle?.trim() || slotDef.slotLabel}
          </span>
          <span className="hidden sm:inline text-[11px] font-mono-num text-[#9BA3B8]">
            ({slotDef.slotId})
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleSlotVisible(slotDef, !isPublished)}
            aria-label={
              isPublished ? `Unpublish ${slotDef.slotId}` : `Publish ${slotDef.slotId}`
            }
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
              isPublished
                ? 'bg-[#C8F542]/15 border border-[#C8F542]/40 text-[#C8F542] hover:bg-[#C8F542]/25'
                : 'bg-amber-500/15 border border-amber-400/40 text-amber-300 hover:bg-amber-500/25'
            }`}
          >
            {isPublished ? (
              <>
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Published</span>
              </>
            ) : (
              <>
                <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Unpublished</span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={index === 0}
            onClick={() => onMoveSlotOrder(slotDef, orderedSiblings, 'up')}
            aria-label={`Move ${slotDef.slotId} up`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-[#101323] text-[#F5F6F8] disabled:opacity-35 hover:border-[#C8F542] cursor-pointer disabled:cursor-not-allowed"
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            disabled={index === orderedSiblings.length - 1}
            onClick={() => onMoveSlotOrder(slotDef, orderedSiblings, 'down')}
            aria-label={`Move ${slotDef.slotId} down`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-[#101323] text-[#F5F6F8] disabled:opacity-35 hover:border-[#C8F542] cursor-pointer disabled:cursor-not-allowed"
          >
            <ArrowDown className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onClearSlot(slotDef)}
            aria-label={
              slotDef.isDynamic
                ? `Remove dynamic slot ${slotDef.slotId}`
                : `Clear media on ${slotDef.slotId}`
            }
            className="inline-flex items-center gap-1 rounded-lg border border-red-500/35 bg-red-500/10 px-2.5 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-500/20 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{slotDef.isDynamic ? 'Delete' : 'Clear'}</span>
          </button>
        </div>
      </div>

      {/* Side-by-Side Media Preview & Write-Up / Categorisation Form */}
      <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Live Media Visual + Upload / Library / Crop Controls */}
        <div className="lg:col-span-5 space-y-3">
          {(() => {
            const crop =
              assignment?.secureUrl && !isVideo
                ? parseCloudinaryCropFromUrl(assignment.secureUrl)
                : null;
            const isUncroppedImage = Boolean(hasLiveMedia && thumbUrl && !isVideo && !crop);
            return (
              <div
                className={`relative w-full overflow-hidden rounded-xl bg-[#0C0E1B] border border-white/10 flex items-center justify-center ${
                  crop || isUncroppedImage ? '' : 'aspect-[16/10]'
                }`}
                style={crop ? { aspectRatio: `${crop.width} / ${crop.height}` } : undefined}
              >
                {hasLiveMedia && thumbUrl ? (
                  isVideo && !assignment?.posterUrl ? (
                    <video
                      src={assignment!.secureUrl}
                      muted
                      playsInline
                      preload="metadata"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <img
                      src={thumbUrl}
                      alt={assignment?.assetTitle || slotDef.slotLabel}
                      referrerPolicy="no-referrer"
                      className={
                        crop
                          ? 'h-full w-full object-cover'
                          : isVideo
                            ? 'h-full w-full object-cover'
                            : 'w-full h-auto max-h-[340px] object-contain'
                      }
                    />
                  )
                ) : (
              <div className="p-4 text-center">
                <ImageIcon
                  className="w-7 h-7 mx-auto text-[#9BA3B8]/70 mb-2"
                  aria-hidden="true"
                />
                <p className="text-xs font-semibold text-[#F5F6F8]">
                  Awaiting Real Media Upload
                </p>
                <p className="mt-1 text-[11px] text-[#9BA3B8]">
                  Upload genuine screenshot, video, or artwork
                </p>
              </div>
            )}

            {hasLiveMedia && (
              <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-md bg-black/75 px-2 py-1 text-[10px] font-mono-num uppercase text-[#C8F542]">
                {isVideo ? (
                  <>
                    <Video className="w-3 h-3" /> Video
                  </>
                ) : (
                  <>
                    <ImageIcon className="w-3 h-3" /> Image
                  </>
                )}
              </span>
            )}
              </div>
            );
          })()}

          {uploading && (
            <div className="space-y-1">
              <div className="flex justify-between text-[11px] font-mono-num text-[#C8F542]">
                <span>Uploading to Cloudinary...</span>
                <span>{progress}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#101323]">
                <div
                  className="h-full bg-[#C8F542] transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/*"
              onChange={handleFileSelected}
              className="sr-only"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8F542] px-3 py-1.5 text-xs font-extrabold text-[#101323] hover:bg-[#d4f862] disabled:opacity-50 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{hasLiveMedia ? 'Replace File' : 'Upload File'}</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenAssetPicker(slotDef)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#101323] px-3 py-1.5 text-xs font-semibold text-[#F5F6F8] hover:border-[#C8F542] cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5 text-[#C8F542]" />
              <span>Media Library</span>
            </button>

            {hasLiveMedia && !isVideo && (
              <button
                type="button"
                onClick={() =>
                  onOpenCropModal({
                    slotDef,
                    title: assignment?.assetTitle || slotDef.slotLabel,
                    imageUrl: assignment!.secureUrl,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#101323] px-3 py-1.5 text-xs font-semibold text-[#F5F6F8] hover:border-[#C8F542] cursor-pointer"
              >
                <Crop className="w-3.5 h-3.5 text-[#C8F542]" />
                <span>Crop</span>
              </button>
            )}

            {hasLiveMedia && (
              <button
                type="button"
                onClick={() =>
                  onOpenPreview({
                    title: assignment?.assetTitle || slotDef.slotLabel,
                    secureUrl: assignment!.secureUrl,
                    resourceType: isVideo ? 'video' : 'image',
                    publicId: assignment!.publicId,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#101323] px-3 py-1.5 text-xs font-semibold text-[#F5F6F8] hover:border-[#C8F542] cursor-pointer"
              >
                <span>Preview</span>
              </button>
            )}
          </div>
        </div>

        {/* Right: Title, Category & Caption Write-Up Editor */}
        <form onSubmit={handleSaveMetadata} className="lg:col-span-7 space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor={`proof-title-${slotDef.slotId}`}
                className="block text-xs font-semibold text-[#9BA3B8] mb-1"
              >
                {tab === 'creations'
                  ? 'Project Title'
                  : tab === 'testimonials'
                  ? 'Student Name / Source'
                  : 'Channel Screen Title'}
              </label>
              <input
                id={`proof-title-${slotDef.slotId}`}
                type="text"
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                placeholder="e.g., Product Ad Concept by Chinedu"
                className="w-full rounded-xl bg-[#101323] border border-white/15 px-3.5 py-2 text-sm text-[#F5F6F8] focus:border-[#C8F542] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor={`proof-category-${slotDef.slotId}`}
                className="block text-xs font-semibold text-[#9BA3B8] mb-1"
              >
                Proof Sub-Category
              </label>
              <select
                id={`proof-category-${slotDef.slotId}`}
                value={subcategoryDraft}
                onChange={(e) => setSubcategoryDraft(e.target.value)}
                className="w-full rounded-xl bg-[#101323] border border-white/15 px-3.5 py-2 text-sm text-[#F5F6F8] focus:border-[#C8F542] focus:outline-none"
              >
                {presetOptions.map((opt) => (
                  <option key={opt.label} value={opt.label}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor={`proof-caption-${slotDef.slotId}`}
              className="block text-xs font-semibold text-[#9BA3B8] mb-1"
            >
              {tab === 'creations'
                ? 'Caption Describing the Demonstrated Work'
                : tab === 'testimonials'
                ? 'Context / Feedback Note (Optional)'
                : 'Caption / Shared Resource Summary'}
            </label>
            <textarea
              id={`proof-caption-${slotDef.slotId}`}
              rows={2}
              value={captionDraft}
              onChange={(e) => setCaptionDraft(e.target.value)}
              placeholder="Write a concise caption describing this genuine proof..."
              className="w-full rounded-xl bg-[#101323] border border-white/15 px-3.5 py-2 text-sm text-[#F5F6F8] focus:border-[#C8F542] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs">
              {errorMsg && <span className="text-red-300">{errorMsg}</span>}
              {!errorMsg && savedNotice && (
                <span className="inline-flex items-center gap-1 text-[#C8F542]">
                  <CheckCircle2 className="w-3.5 h-3.5" /> {savedNotice}
                </span>
              )}
            </div>

            <button
              type="submit"
              disabled={savingMeta}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#8B5CF6] px-4 py-2 text-xs font-bold text-white hover:bg-[#7c4ee8] disabled:opacity-50 cursor-pointer"
            >
              {savingMeta ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>Save Proof Details</span>
            </button>
          </div>
        </form>
      </div>
    </article>
  );
};

export const StudentProofManager: React.FC<StudentProofManagerProps> = ({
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
  onUploadBatchToGroup,
  onJumpToOwnerHighlights,
}) => {
  const [activeTab, setActiveTab] = useState<ProofManagerTab>('creations');
  const [publishFilter, setPublishFilter] = useState<ProofPublishFilter>('all');
  const [batchUploading, setBatchUploading] = useState(false);
  const [batchStatus, setBatchStatus] = useState<string | null>(null);
  const batchFileInputRef = useRef<HTMLInputElement | null>(null);

  const creationsSlots = useMemo(
    () =>
      allSlots
        .filter((s) => s.slotId.startsWith('student-creation-'))
        .sort(
          (a, b) =>
            (assignments[a.slotId]?.displayOrder ?? a.defaultOrder) -
            (assignments[b.slotId]?.displayOrder ?? b.defaultOrder)
        ),
    [allSlots, assignments]
  );

  const testimonialsSlots = useMemo(
    () =>
      allSlots
        .filter(
          (s) =>
            s.slotId.startsWith('proof-feedback-') ||
            s.slotId.startsWith('proof-experience-')
        )
        .sort(
          (a, b) =>
            (assignments[a.slotId]?.displayOrder ?? a.defaultOrder) -
            (assignments[b.slotId]?.displayOrder ?? b.defaultOrder)
        ),
    [allSlots, assignments]
  );

  const telegramSlots = useMemo(
    () =>
      allSlots
        .filter((s) => s.slotId.startsWith('proof-telegram-screenshot-'))
        .sort(
          (a, b) =>
            (assignments[a.slotId]?.displayOrder ?? a.defaultOrder) -
            (assignments[b.slotId]?.displayOrder ?? b.defaultOrder)
        ),
    [allSlots, assignments]
  );

  const currentSlots =
    activeTab === 'creations'
      ? creationsSlots
      : activeTab === 'testimonials'
      ? testimonialsSlots
      : telegramSlots;

  const filteredSlots = currentSlots.filter((slot) => {
    if (publishFilter === 'all') return true;
    const isPublished = assignments[slot.slotId]
      ? assignments[slot.slotId].visible !== false
      : true;
    return publishFilter === 'published' ? isPublished : !isPublished;
  });

  const currentDynamicGroup =
    activeTab === 'creations'
      ? 'student-creation'
      : activeTab === 'testimonials'
      ? 'proof-feedback'
      : 'proof-screenshot';

  const countLive = (list: SectionSlotDefinition[]) =>
    list.filter(
      (s) =>
        assignments[s.slotId]?.assignedAssetId &&
        assignments[s.slotId]?.secureUrl &&
        assignments[s.slotId]?.visible !== false
    ).length;

  const handleBatchUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const rawFiles = Array.from(input.files || []);
    if (rawFiles.length === 0) return;

    setBatchUploading(true);
    setBatchStatus('Preparing files...');

    try {
      const safeFiles: File[] = [];
      for (const raw of rawFiles) {
        safeFiles.push(await snapshotBrowserFile(raw));
      }

      const res = await onUploadBatchToGroup(
        currentDynamicGroup,
        safeFiles,
        ({ current, total, percent }) => {
          setBatchStatus(`Uploading file ${current}/${total} (${percent}%)...`);
        }
      );

      if (res.ok) {
        setBatchStatus(
          `Uploaded and published ${res.uploadedCount} proof item(s) to Cloudinary.`
        );
      } else {
        setBatchStatus(res.error || 'Batch upload encountered an error.');
      }
    } catch (err) {
      setBatchStatus(
        err instanceof Error ? err.message : 'Batch upload failed.'
      );
    } finally {
      input.value = '';
      setBatchUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Category Selector & Summary Metrics */}
      <section className="rounded-2xl bg-[#161A2E] border border-white/12 p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-white/10">
          <div>
            <p className="text-xs font-mono-num uppercase tracking-wider text-[#C8F542]">
              Dedicated Student Proof CMS · Cloudinary Integrated
            </p>
            <h2 className="mt-1 text-xl font-extrabold text-white">
              Student Proof Manager
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#9BA3B8]">
              Upload, edit, categorise, reorder, publish, and unpublish authentic proof across Sections 6, 7, and 8.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <input
              ref={batchFileInputRef}
              type="file"
              multiple
              accept="image/*,video/*"
              onChange={handleBatchUpload}
              className="sr-only"
            />
            <button
              type="button"
              disabled={batchUploading}
              onClick={() => batchFileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#C8F542] px-4 py-2.5 text-xs font-extrabold text-[#101323] hover:bg-[#d4f862] disabled:opacity-50 cursor-pointer"
            >
              {batchUploading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Upload className="w-4 h-4" />
              )}
              <span>Batch Upload Proof</span>
            </button>

            <button
              type="button"
              onClick={() => onAddDynamicSlot(currentDynamicGroup)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#101323] px-4 py-2.5 text-xs font-bold text-white hover:border-[#C8F542] cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[#C8F542]" />
              <span>Add Proof Card</span>
            </button>
          </div>
        </div>

        {onJumpToOwnerHighlights && (
          <div className="mt-4 rounded-xl border border-[#C8F542]/30 bg-[#101323] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <p className="text-xs text-[#9BA3B8]">
              Looking for the image cards below <span className="text-[#F5F6F8] font-semibold">&ldquo;Over 3,000 students...&rdquo;</span>?
            </p>
            <button
              type="button"
              onClick={onJumpToOwnerHighlights}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#C8F542]/15 border border-[#C8F542]/45 px-3 py-1.5 text-xs font-bold text-[#C8F542] hover:bg-[#C8F542]/25 cursor-pointer whitespace-nowrap self-start sm:self-auto"
            >
              Open Highlight Cards Editor
            </button>
          </div>
        )}

        {batchStatus && (
          <p className="mt-3 text-xs font-mono-num text-[#C8F542]">
            {batchStatus}
          </p>
        )}

        {/* 3 Category Tabs + Status Filter */}
        <div className="mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div
            role="tablist"
            aria-label="Student proof sections"
            className="grid grid-cols-1 sm:grid-cols-3 gap-2 flex-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'creations'}
              onClick={() => setActiveTab('creations')}
              className={`flex items-center justify-between gap-2 rounded-xl px-4 py-3 text-xs font-bold transition-colors cursor-pointer ${
                activeTab === 'creations'
                  ? 'bg-[#C8F542] text-[#101323]'
                  : 'bg-[#101323] text-[#9BA3B8] border border-white/10 hover:text-white'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <Clapperboard className="w-4 h-4 shrink-0" />
                <span>A. Student Creations</span>
              </span>
              <span className="font-mono-num">
                {countLive(creationsSlots)}/{creationsSlots.length}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'testimonials'}
              onClick={() => setActiveTab('testimonials')}
              className={`flex items-center justify-between gap-2 rounded-xl px-4 py-3 text-xs font-bold transition-colors cursor-pointer ${
                activeTab === 'testimonials'
                  ? 'bg-[#C8F542] text-[#101323]'
                  : 'bg-[#101323] text-[#9BA3B8] border border-white/10 hover:text-white'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <MessageSquare className="w-4 h-4 shrink-0" />
                <span>B. Student Testimonials</span>
              </span>
              <span className="font-mono-num">
                {countLive(testimonialsSlots)}/{testimonialsSlots.length}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'telegram'}
              onClick={() => setActiveTab('telegram')}
              className={`flex items-center justify-between gap-2 rounded-xl px-4 py-3 text-xs font-bold transition-colors cursor-pointer ${
                activeTab === 'telegram'
                  ? 'bg-[#C8F542] text-[#101323]'
                  : 'bg-[#101323] text-[#9BA3B8] border border-white/10 hover:text-white'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <Send className="w-4 h-4 shrink-0" />
                <span>C. Telegram Proof</span>
              </span>
              <span className="font-mono-num">
                {countLive(telegramSlots)}/{telegramSlots.length}
              </span>
            </button>
          </div>

          <select
            aria-label="Filter proof items by publish status"
            value={publishFilter}
            onChange={(e) =>
              setPublishFilter(e.target.value as ProofPublishFilter)
            }
            className="rounded-xl bg-[#101323] border border-white/15 px-3.5 py-2.5 text-xs font-semibold text-white"
          >
            <option value="all">All Statuses ({currentSlots.length})</option>
            <option value="published">Published Only</option>
            <option value="unpublished">Unpublished Only</option>
          </select>
        </div>
      </section>

      {/* Proof Cards List */}
      <div className="space-y-4">
        {filteredSlots.map((slotDef) => {
          const siblingIndex = currentSlots.findIndex(
            (s) => s.slotId === slotDef.slotId
          );
          return (
            <ProofItemRow
              key={slotDef.slotId}
              tab={activeTab}
              slotDef={slotDef}
              assignment={assignments[slotDef.slotId]}
              index={siblingIndex >= 0 ? siblingIndex : 0}
              orderedSiblings={currentSlots}
              onUploadFileToSlot={onUploadFileToSlot}
              onOpenAssetPicker={onOpenAssetPicker}
              onOpenCropModal={onOpenCropModal}
              onOpenPreview={onOpenPreview}
              onToggleSlotVisible={onToggleSlotVisible}
              onUpdateSlotPresentation={onUpdateSlotPresentation}
              onMoveSlotOrder={onMoveSlotOrder}
              onClearSlot={onClearSlot}
            />
          );
        })}

        {filteredSlots.length === 0 && (
          <div className="rounded-2xl bg-[#161A2E] border border-dashed border-white/15 p-10 text-center">
            <p className="text-sm font-bold text-white">
              No proof items match this filter yet.
            </p>
            <p className="mt-1 text-xs text-[#9BA3B8]">
              Use "Batch Upload Proof" or "Add Proof Card" above to add authentic student work or feedback.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default StudentProofManager;
