import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Expand,
  Eye,
  GripVertical,
  Image as ImageIcon,
  Pencil,
  Plus,
  Trash2,
  Type,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useOptionalVisualEditor } from '../context/VisualEditorContext';
import type { HeroOfferPresentation } from '../utils/heroOffer';
import type { ResolvedLandingCopy } from '../utils/landingCopy';
import { PROBLEM_EDITORIAL_PRESET } from '../utils/editorialPresets';
import { composeEditorialStatements } from '../utils/editorialTypography';
import {
  SectionAssignmentRecord,
  getCloudinaryResponsiveImageAttrs,
  getCloudinaryVideoPosterUrl,
  getOptimizedCloudinaryUrl,
  resolveCroppedMediaFrame,
} from '../utils/mediaLibrary';
import { buildMediaCandidateUrls, buildPosterCandidateUrls } from '../utils/mediaFallback';
import {
  getBuiltInSectionStyling,
  type BlockSpaceAfter,
  type PageBlock,
  type PageSectionConfig,
} from '../utils/pageBuilder';
import {
  canDeleteSection3Block,
  canDuplicateSection3Block,
  createSection3CustomBlock,
  deleteSection3BlockInList,
  duplicateSection3BlockInList,
  filterHiddenSection3Blocks,
  groupSection3RenderClusters,
  insertSection3BlockAfterInList,
  insertSection3MediaAtCursorInList,
  moveSection3BlockInList,
  partitionSection3Blocks,
  reorderSection3BlocksInList,
  resolveSection3EditorialBlocks,
  S3_EDITORIAL_ANCHOR,
  type Section3InsertKind,
} from '../utils/section3Editorial';
import { getFocalPositionStyle } from '../utils/visualEditor';
import { resolveSlotPresentation } from '../utils/websiteMediaManager';
import { DynamicBlocksRenderer } from './DynamicBlocksRenderer';
import {
  EditorialHeadline,
  EditorialStatementStream,
} from './EditorialSalesText';
import { LightboxMediaItem, MediaLightboxModal } from './MediaLightboxModal';
import { RoadblockBackgroundCard } from './RoadblockBackgroundCard';
import { ViewportVideo } from './ViewportVideo';
import { EditableRichText } from './visual-editor/EditableRichText';

export interface ProblemSectionEditorialProps {
  section: PageSectionConfig;
  landingCopy: ResolvedLandingCopy;
  activeAssignments: Record<string, SectionAssignmentRecord>;
  assignmentsLoaded: boolean;
  resolveSlotAssignment: (
    slotId: string,
    fallbackSlotId?: string
  ) => SectionAssignmentRecord | undefined;
  scrollToSection: (sectionId: string) => void;
  whatsAppUrl: string;
  offer: HeroOfferPresentation;
  deadlineMs?: number | null;
  serverClockOffsetMs?: number;
  onOpenRecoveryModal?: () => void;
}

function getSpaceAfterClass(space?: BlockSpaceAfter): string {
  switch (space) {
    case 'tight':
      return 'mb-2 sm:mb-3';
    case 'relaxed':
      return 'mb-10 sm:mb-14';
    case 'spacious':
      return 'mb-14 sm:mb-20';
    case 'normal':
    default:
      return 'mb-5 sm:mb-7';
  }
}

function describeBlockLabel(block: PageBlock): string {
  if (block.s3Kind === 'frustration-card') {
    const num = (block.s3Key || '').replace('problem-', '');
    return `Card ${num}`;
  }
  if (block.s3Kind === 'slot-media') {
    if (block.s3Key === 'owner-brand-image') return 'Brand Image 1';
    if (block.s3Key === 'owner-brand-image-2') return 'Brand Image 2';
    if (block.s3Key === 'owner-highlight-image-1') return 'Proof Screenshot 1';
    if (block.s3Key === 'owner-highlight-image-2') return 'Proof Screenshot 2';
    return 'Proof Screenshot';
  }
  if (block.s3Kind === 'closing-cta') return 'Closing Button';
  if (block.s3Kind === 'copy-ref') {
    if (block.s3Key === 'problem_kicker') return 'Section Kicker';
    if (block.s3Key === 'problem_headline') return 'Headline';
    if (block.s3Key?.startsWith('problem_intro_')) {
      return `Intro Para ${block.s3Key.replace('problem_intro_', '')}`;
    }
    if (block.s3Key === 'problem_owner_eyebrow') return 'Brand Eyebrow';
    if (block.s3Key === 'problem_owner_headline') return 'Brand Headline';
    if (block.s3Key === 'problem_owner_name_role') return 'Brand Name';
    if (block.s3Key === 'problem_owner_story') return 'Brand Story';
    if (block.s3Key === 'problem_owner_achievements') return 'Student Proof Line';
    if (block.s3Key === 'problem_closing_statement') return 'Closing Copy';
    if (block.s3Key === 'problem_closing_subtext') return 'Closing Accent';
    return 'Copy Block';
  }
  return block.type.replace('-', ' ');
}

interface StandaloneSlotMediaProps {
  slotId: string;
  assignment?: SectionAssignmentRecord;
  assignmentsLoaded: boolean;
  isOptional?: boolean;
  label: string;
  isActivelyEditing: boolean;
  onOpenLightbox: (item: LightboxMediaItem) => void;
}

const StandaloneSlotMedia: React.FC<StandaloneSlotMediaProps> = ({
  slotId,
  assignment,
  assignmentsLoaded,
  isOptional = false,
  label,
  isActivelyEditing,
  onOpenLightbox,
}) => {
  const ve = useOptionalVisualEditor();
  const mediaMeta = ve?.activeMediaSettings[slotId];

  const [candidateIdx, setCandidateIdx] = useState(0);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(true);

  const isHidden = Boolean(mediaMeta?.hidden || assignment?.visible === false);
  const hasLiveMedia = Boolean(
    assignment &&
      assignment.assignedAssetId &&
      assignment.secureUrl &&
      assignment.resourceType !== 'none' &&
      failedUrl !== assignment.secureUrl
  );

  const isVideo = assignment?.resourceType === 'video';
  const candidates = useMemo(
    () =>
      hasLiveMedia && assignment
        ? buildMediaCandidateUrls(assignment, {
            primaryWidth: isVideo ? 960 : 960,
            fallbackWidths: isVideo ? [720, 640] : [720, 480],
            quality: isVideo ? 'auto:eco' : 'auto',
            resourceType: isVideo ? 'video' : 'image',
          })
        : [],
    [hasLiveMedia, assignment, isVideo]
  );

  const activeUrl = candidates[candidateIdx] || '';

  const openEditor = (e: React.MouseEvent) => {
    if (!isActivelyEditing || !ve) return;
    if ((e.target as HTMLElement).closest('[data-preserve-overlay="true"]')) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    ve.openMediaInspector({
      kind: 'assignment',
      slotId,
      title: assignment?.assetTitle || label,
      expectedType: 'any',
      defaultAspect: 'auto',
    });
  };

  if (isHidden) {
    if (!isActivelyEditing) return null;
    return (
      <div
        data-slot-id={slotId}
        onClick={openEditor}
        className="mx-auto max-w-3xl rounded-xl border border-dashed border-[#C8F542]/50 bg-[#101323]/80 px-4 py-3 text-xs text-[#9BA3B8] flex items-center justify-between gap-3 cursor-pointer"
      >
        <span>Hidden image: {label}</span>
        <span className="inline-flex items-center gap-1 font-bold text-[#C8F542]">
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Restore</span>
        </span>
      </div>
    );
  }

  if (!hasLiveMedia && !isActivelyEditing) {
    if (isOptional || assignmentsLoaded) {
      return null;
    }
    return null;
  }

  const widthClass =
    mediaMeta?.maxWidth === 'medium'
      ? 'max-w-xl mx-auto'
      : mediaMeta?.maxWidth === 'large'
        ? 'max-w-2xl mx-auto'
        : 'max-w-3xl mx-auto';

  if (!hasLiveMedia && isActivelyEditing) {
    return (
      <div
        data-slot-id={slotId}
        data-slot-empty="true"
        onClick={openEditor}
        className={`${widthClass} rounded-2xl border border-dashed border-[#C8F542]/45 bg-[#14182B]/75 px-6 py-10 text-center cursor-pointer hover:border-[#C8F542] transition-colors`}
      >
        <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-[#F5F6F8]/15 bg-[#101323] text-[#C8F542]">
          <ImageIcon className="h-5 w-5" aria-hidden="true" />
        </div>
        <p className="text-sm font-bold text-[#F5F6F8]">{label}</p>
        <p className="mt-1 text-xs text-[#9BA3B8]">
          Click to upload or select an image or screenshot from Cloudinary
        </p>
      </div>
    );
  }

  const frame = resolveCroppedMediaFrame({
    url: assignment?.secureUrl,
    explicitAspectRatio: mediaMeta?.aspectRatio,
    customAspect: mediaMeta?.customAspect,
    fallbackAspectRatio: isVideo ? '16:9' : 'auto',
    explicitObjectFit: mediaMeta?.objectFit || assignment?.objectFit,
    fallbackObjectFit: isVideo ? 'cover' : 'contain',
  });

  const presentation = resolveSlotPresentation(assignment, {
    focalPosition: mediaMeta?.focalPosition || 'center',
    objectFit: frame.effectiveObjectFit,
    altText: assignment?.altText || label,
  });

  const responsive =
    !isVideo && candidateIdx === 0 && assignment?.secureUrl
      ? getCloudinaryResponsiveImageAttrs(assignment.secureUrl, {
          widths: [420, 680, 960],
          sizes: '(max-width: 768px) 92vw, 768px',
        })
      : null;

  const posters = isVideo ? buildPosterCandidateUrls(assignment, null, 720) : [];
  const posterUrl = mediaMeta?.posterUrl || posters[0] || '';
  const effectiveFocal =
    mediaMeta?.focalPosition || assignment?.focalPosition || 'center';

  const handleError = () => {
    if (candidateIdx + 1 < candidates.length) {
      setCandidateIdx((i) => i + 1);
    } else if (assignment?.secureUrl) {
      setFailedUrl(assignment.secureUrl);
    }
  };

  const isNaturalImage = !isVideo && !frame.cssAspectRatio;

  return (
    <figure className={widthClass}>
      <div
        data-slot-id={slotId}
        onClick={(e) => {
          if (isActivelyEditing) {
            openEditor(e);
            return;
          }
          if (!isVideo && activeUrl) {
            onOpenLightbox({
              url: assignment?.secureUrl || activeUrl,
              title: assignment?.assetTitle || label,
              caption: assignment?.altText || undefined,
              resourceType: 'image',
            });
          }
        }}
        style={
          !isVideo && frame.cssAspectRatio
            ? { aspectRatio: frame.cssAspectRatio }
            : undefined
        }
        className={`group relative overflow-hidden rounded-2xl border border-[#F5F6F8]/14 shadow-lg w-full ${
          isNaturalImage ? 'bg-transparent' : 'bg-[#121629]'
        } ${
          isActivelyEditing
            ? 'cursor-pointer ring-1 ring-[#C8F542]/45 hover:ring-2 hover:ring-[#C8F542]'
            : !isVideo
              ? 'cursor-zoom-in'
              : ''
        }`}
      >
        {isActivelyEditing && (
          <button
            type="button"
            onClick={openEditor}
            className="absolute top-3 left-3 z-30 inline-flex items-center gap-1.5 rounded-lg border border-[#C8F542] bg-[#101323]/92 px-2.5 py-1 text-[11px] font-bold text-[#C8F542] shadow-lg hover:bg-[#161A2E] cursor-pointer"
          >
            <Pencil className="h-3 w-3" aria-hidden="true" />
            <span>Edit Image</span>
          </button>
        )}

        {isVideo ? (
          <div className="relative aspect-video w-full">
            <ViewportVideo
              key={activeUrl}
              src={activeUrl}
              posterUrl={posterUrl || undefined}
              alt={presentation.altText}
              autoPlay={mediaMeta?.autoPlay ?? false}
              muted={isMuted}
              loop={mediaMeta?.loop ?? true}
              controls={mediaMeta?.controls ?? true}
              priority="normal"
              className="h-full w-full"
              mediaClassName={`h-full w-full ${presentation.fitClass} ${presentation.focalClass}`}
              onError={handleError}
            />
            {!mediaMeta?.controls && (
              <button
                type="button"
                data-preserve-overlay="true"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsMuted((m) => !m);
                }}
                aria-label={isMuted ? 'Unmute video' : 'Mute video'}
                className="absolute bottom-3 right-3 z-20 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-[#C8F542]"
              >
                {isMuted ? (
                  <VolumeX className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            )}
          </div>
        ) : (
          <>
            <img
              src={responsive?.src || activeUrl}
              srcSet={responsive?.srcSet}
              sizes={responsive?.sizes}
              alt={presentation.altText}
              referrerPolicy="no-referrer"
              loading="lazy"
              decoding="async"
              onError={handleError}
              style={{
                objectFit: frame.effectiveObjectFit,
                objectPosition: getFocalPositionStyle(effectiveFocal),
              }}
              className={
                frame.cssAspectRatio
                  ? 'block h-full w-full'
                  : 'block w-full h-auto'
              }
            />
            {!isActivelyEditing && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-3 right-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/65 text-white/90 opacity-80 group-hover:opacity-100 transition-opacity"
              >
                <Expand className="h-4 w-4" />
              </span>
            )}
          </>
        )}
      </div>
    </figure>
  );
};

interface CustomSingleMediaViewProps {
  block: PageBlock;
  isActivelyEditing: boolean;
  onOpenLightbox: (item: LightboxMediaItem) => void;
}

const CustomSingleMediaView: React.FC<CustomSingleMediaViewProps> = ({
  block,
  isActivelyEditing,
  onOpenLightbox,
}) => {
  const ve = useOptionalVisualEditor();
  const slot = block.media;
  const mediaKey = `${block.id}_single`;
  const mediaMeta = ve?.activeMediaSettings[mediaKey];

  if (mediaMeta?.hidden && !isActivelyEditing) return null;

  const hasLive = Boolean(slot?.secureUrl && slot.resourceType !== 'none');
  if (!hasLive && !isActivelyEditing) return null;

  const isVideo = hasLive && slot?.resourceType === 'video';
  const widthCls =
    (mediaMeta?.maxWidth || block.maxWidth) === 'medium'
      ? 'max-w-xl mx-auto'
      : (mediaMeta?.maxWidth || block.maxWidth) === 'large'
        ? 'max-w-3xl mx-auto'
        : 'max-w-3xl mx-auto';

  const openInspector = (e: React.MouseEvent) => {
    if (!isActivelyEditing || !ve) return;
    e.preventDefault();
    e.stopPropagation();
    ve.openMediaInspector({
      kind: 'page-block',
      sectionId: 'the-problem',
      blockId: block.id,
      side: 'single',
      title: slot?.title || 'Editorial Media',
      defaultAspect:
        block.aspectRatio && block.aspectRatio !== 'auto'
          ? block.aspectRatio
          : 'auto',
      expectedType: 'any',
    });
  };

  if (!hasLive) {
    return (
      <div
        onClick={openInspector}
        className={`${widthCls} rounded-2xl border border-dashed border-[#C8F542]/45 bg-[#14182B]/75 px-6 py-10 text-center cursor-pointer hover:border-[#C8F542]`}
      >
        <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-[#F5F6F8]/15 bg-[#101323] text-[#C8F542]">
          <ImageIcon className="h-5 w-5" aria-hidden="true" />
        </div>
        <p className="text-sm font-bold text-[#F5F6F8]">Add Image or Video</p>
        <p className="mt-1 text-xs text-[#9BA3B8]">
          Click to upload or pick media from Cloudinary
        </p>
      </div>
    );
  }

  const frame = resolveCroppedMediaFrame({
    url: slot!.secureUrl,
    explicitAspectRatio:
      mediaMeta?.aspectRatio ||
      (isVideo && block.aspectRatio && block.aspectRatio !== 'auto'
        ? block.aspectRatio
        : undefined),
    customAspect: mediaMeta?.customAspect,
    fallbackAspectRatio: isVideo ? '16:9' : 'auto',
    explicitObjectFit: mediaMeta?.objectFit || slot?.objectFit,
    fallbackObjectFit: isVideo ? 'cover' : 'contain',
  });

  const optimizedUrl =
    getOptimizedCloudinaryUrl(slot!.secureUrl, {
      width: isVideo ? 960 : 960,
      quality: isVideo ? 'auto:eco' : 'auto',
    }) || slot!.secureUrl;
  const posterUrl =
    mediaMeta?.posterUrl ||
    slot?.posterUrl ||
    (isVideo ? getCloudinaryVideoPosterUrl(slot!.secureUrl, { width: 640 }) : '');

  const responsive =
    !isVideo && slot?.secureUrl
      ? getCloudinaryResponsiveImageAttrs(slot.secureUrl, {
          widths: [420, 680, 960],
          sizes: '(max-width: 768px) 92vw, 768px',
        })
      : null;

  const isNaturalImage = !isVideo && !frame.cssAspectRatio;

  return (
    <figure className={`${widthCls} space-y-2`}>
      <div
        onClick={(e) => {
          if (isActivelyEditing) {
            openInspector(e);
            return;
          }
          if (!isVideo) {
            onOpenLightbox({
              url: slot!.secureUrl,
              title: slot?.title || 'Editorial Image',
              caption: slot?.caption || undefined,
              resourceType: 'image',
            });
          }
        }}
        style={
          !isVideo && frame.cssAspectRatio
            ? { aspectRatio: frame.cssAspectRatio }
            : undefined
        }
        className={`group relative overflow-hidden rounded-2xl border border-[#F5F6F8]/14 shadow-lg w-full ${
          isNaturalImage ? 'bg-transparent' : 'bg-[#121629]'
        } ${
          isActivelyEditing
            ? 'cursor-pointer ring-1 ring-[#C8F542]/45 hover:ring-2 hover:ring-[#C8F542]'
            : !isVideo
              ? 'cursor-zoom-in'
              : ''
        }`}
      >
        {isActivelyEditing && (
          <button
            type="button"
            onClick={openInspector}
            className="absolute top-3 left-3 z-30 inline-flex items-center gap-1.5 rounded-lg border border-[#C8F542] bg-[#101323]/92 px-2.5 py-1 text-[11px] font-bold text-[#C8F542] shadow-lg hover:bg-[#161A2E] cursor-pointer"
          >
            <Pencil className="h-3 w-3" aria-hidden="true" />
            <span>Edit Media</span>
          </button>
        )}

        {isVideo ? (
          <div className="relative aspect-video w-full">
            <ViewportVideo
              key={optimizedUrl}
              src={optimizedUrl}
              posterUrl={posterUrl || undefined}
              alt={slot?.title || 'Editorial Video'}
              autoPlay={mediaMeta?.autoPlay ?? false}
              muted={mediaMeta?.muted ?? true}
              loop={mediaMeta?.loop ?? true}
              controls={mediaMeta?.controls ?? true}
              priority="normal"
              className="h-full w-full"
              mediaClassName="h-full w-full object-cover"
            />
          </div>
        ) : (
          <img
            src={responsive?.src || optimizedUrl}
            srcSet={responsive?.srcSet}
            sizes={responsive?.sizes}
            alt={slot?.caption || slot?.title || 'Editorial visual'}
            referrerPolicy="no-referrer"
            loading="lazy"
            decoding="async"
            style={{
              objectFit: frame.effectiveObjectFit,
              objectPosition: getFocalPositionStyle(
                mediaMeta?.focalPosition || slot?.focalPosition || 'center'
              ),
            }}
            className={
              frame.cssAspectRatio
                ? 'block h-full w-full'
                : 'block w-full h-auto'
            }
          />
        )}
      </div>
      {slot?.caption && (
        <figcaption className="text-center text-xs text-[#9BA3B8]">
          {slot.caption}
        </figcaption>
      )}
    </figure>
  );
};

export const ProblemSectionEditorial: React.FC<ProblemSectionEditorialProps> = ({
  section,
  landingCopy,
  activeAssignments,
  assignmentsLoaded,
  resolveSlotAssignment,
  scrollToSection,
  whatsAppUrl,
  offer,
  deadlineMs,
  serverClockOffsetMs,
  onOpenRecoveryModal,
}) => {
  const ve = useOptionalVisualEditor();
  const isActivelyEditing = Boolean(ve?.isActivelyEditing);

  const [dragBlockId, setDragBlockId] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<LightboxMediaItem | null>(null);

  const { hidden, isPaletteCustom, paletteStyle, paddingClass } =
    getBuiltInSectionStyling(section);

  const { top: topPageBlocks, bottom: bottomPageBlocks } = useMemo(
    () => partitionSection3Blocks(section),
    [section]
  );

  const editorialBlocks = useMemo(() => {
    const resolved = resolveSection3EditorialBlocks(section, activeAssignments);
    return filterHiddenSection3Blocks(resolved, hidden);
  }, [section, activeAssignments, hidden]);

  const clusters = useMemo(
    () => groupSection3RenderClusters(editorialBlocks),
    [editorialBlocks]
  );

  const indexById = useMemo(() => {
    const map = new Map<string, number>();
    editorialBlocks.forEach((b, idx) => map.set(b.id, idx));
    return map;
  }, [editorialBlocks]);

  const mutateBlocks = (
    mutator: (current: PageBlock[]) => PageBlock[],
    options?: {
      clearCopyKey?: string;
      clearMediaKey?: string;
      updateCopy?: { key: string; value: string };
      pushUndo?: boolean;
    }
  ) => {
    if (!ve) return;
    ve.applyDraftChange((prev) => {
      const nextSections = prev.pageSections.map((sec) => {
        if (sec.sectionId !== 'the-problem') return sec;
        const { top, bottom } = partitionSection3Blocks(sec);
        const current = resolveSection3EditorialBlocks(sec, prev.assignments);
        const nextEditorial = mutator(current).map((b) => ({
          ...b,
          placement: 'inline' as const,
          afterElementId: S3_EDITORIAL_ANCHOR,
        }));
        return {
          ...sec,
          blocks: [...top, ...nextEditorial, ...bottom].slice(0, 50),
          updatedAt: Date.now(),
        };
      });

      const nextCopy = { ...prev.copyOverrides };
      if (options?.clearCopyKey) {
        nextCopy[options.clearCopyKey] = '';
      }
      if (options?.updateCopy) {
        nextCopy[options.updateCopy.key] = options.updateCopy.value;
      }

      const nextMediaSettings = { ...prev.mediaSettings };
      if (options?.clearMediaKey) {
        delete nextMediaSettings[options.clearMediaKey];
      }

      return {
        ...prev,
        pageSections: nextSections,
        copyOverrides: nextCopy,
        mediaSettings: nextMediaSettings,
        updatedAt: Date.now(),
      };
    }, options?.pushUndo ?? true);
  };

  const getCopyValue = (copyKey: string): string => {
    switch (copyKey) {
      case 'problem_kicker':
        return landingCopy.problem.kicker;
      case 'problem_headline':
        return landingCopy.problem.headline;
      case 'problem_owner_eyebrow':
        return landingCopy.problem.owner.eyebrow;
      case 'problem_owner_headline':
        return landingCopy.problem.owner.headline;
      case 'problem_owner_name_role':
        return landingCopy.problem.owner.nameRole;
      case 'problem_owner_story':
        return landingCopy.problem.owner.story;
      case 'problem_owner_achievements':
        return (
          ve?.activeCopyOverrides.problem_owner_achievements ??
          landingCopy.problem.owner.achievements.join('\n')
        );
      case 'problem_closing_statement':
        return landingCopy.problem.closingStatement;
      case 'problem_closing_subtext':
        return landingCopy.problem.closingSubtext;
      case 'problem_closing_button':
        return landingCopy.problem.closingButtonLabel;
      default: {
        if (copyKey.startsWith('problem_intro_')) {
          const num = parseInt(copyKey.replace('problem_intro_', ''), 10);
          if (Number.isFinite(num) && num >= 1) {
            return landingCopy.problem.introParagraphs[num - 1] ?? '';
          }
        }
        return ve?.activeCopyOverrides[copyKey] ?? '';
      }
    }
  };

  const handleInsertAfter = (blockId: string, kind: Section3InsertKind) => {
    const created = createSection3CustomBlock(kind);
    mutateBlocks((curr) => insertSection3BlockAfterInList(curr, created, blockId));
    if (kind === 'single-media' && ve) {
      ve.openMediaInspector({
        kind: 'page-block',
        sectionId: 'the-problem',
        blockId: created.id,
        side: 'single',
        title: 'Section 3 Image or Video',
        defaultAspect: 'auto',
        expectedType: 'any',
      });
    }
  };

  const handleCursorMediaInsert = (
    block: PageBlock,
    cursorOffset: number,
    currentText: string
  ) => {
    if (!ve) return;
    let createdMediaId = '';
    const copyKey = block.s3Kind === 'copy-ref' ? block.s3Key : undefined;
    ve.applyDraftChange((prev) => {
      const targetSec = prev.pageSections.find(
        (s) => s.sectionId === 'the-problem'
      );
      const { top, bottom } = partitionSection3Blocks(targetSec);
      const current = resolveSection3EditorialBlocks(
        targetSec,
        prev.assignments
      );
      const res = insertSection3MediaAtCursorInList(
        current,
        block.id,
        cursorOffset,
        currentText
      );
      if (res.insertedMediaBlock) {
        createdMediaId = res.insertedMediaBlock.id;
      }
      const nextSections = prev.pageSections.map((sec) =>
        sec.sectionId === 'the-problem'
          ? {
              ...sec,
              blocks: [...top, ...res.nextBlocks, ...bottom].slice(0, 50),
              updatedAt: Date.now(),
            }
          : sec
      );
      const nextCopy = { ...prev.copyOverrides };
      if (copyKey && res.updatedOriginalCopyValue !== undefined) {
        nextCopy[copyKey] = res.updatedOriginalCopyValue;
      }
      return {
        ...prev,
        pageSections: nextSections,
        copyOverrides: nextCopy,
        updatedAt: Date.now(),
      };
    }, true);

    ve.setSelectedTextId(null);
    if (createdMediaId) {
      ve.openMediaInspector({
        kind: 'page-block',
        sectionId: 'the-problem',
        blockId: createdMediaId,
        side: 'single',
        title: 'Inserted Image or Video',
        defaultAspect: 'auto',
        expectedType: 'any',
      });
    }
  };

  const handleDropBlock = (targetId: string) => {
    if (!isActivelyEditing || !dragBlockId || dragBlockId === targetId) return;
    mutateBlocks((curr) =>
      reorderSection3BlocksInList(curr, dragBlockId, targetId)
    );
    setDragBlockId(null);
  };

  const wrapWithEditChrome = (
    block: PageBlock,
    node: React.ReactNode,
    opts?: { maxWidthClass?: string }
  ) => {
    const spaceCls = getSpaceAfterClass(block.spaceAfter);
    if (!isActivelyEditing) {
      return (
        <div key={block.id} className={spaceCls}>
          {node}
        </div>
      );
    }

    const idx = indexById.get(block.id) ?? 0;
    const total = editorialBlocks.length;
    const label = describeBlockLabel(block);
    const canDup = canDuplicateSection3Block(block);
    const canDel = canDeleteSection3Block(block);
    const maxW = opts?.maxWidthClass || 'max-w-3xl';

    return (
      <div
        key={block.id}
        data-s3-block-id={block.id}
        draggable
        onDragStart={(e) => {
          e.stopPropagation();
          setDragBlockId(block.id);
        }}
        onDragOver={(e) => {
          if (dragBlockId && dragBlockId !== block.id) e.preventDefault();
        }}
        onDrop={(e) => {
          e.stopPropagation();
          handleDropBlock(block.id);
        }}
        onDragEnd={() => setDragBlockId(null)}
        className={`group relative ${spaceCls}`}
      >
        <div
          className={`mx-auto ${maxW} mb-1.5 flex flex-wrap items-center gap-1 rounded-lg border border-[#F5F6F8]/15 bg-[#14182D] px-2.5 py-1 text-[10px] text-[#F5F6F8] sm:opacity-80 group-hover:opacity-100 transition-opacity shadow-md`}
        >
          <span className="inline-flex items-center gap-1 font-mono-num text-[#C8F542] cursor-grab">
            <GripVertical className="h-3 w-3" aria-hidden="true" />
            <span className="uppercase">{label}</span>
          </span>

          <select
            value={block.spaceAfter || 'normal'}
            onChange={(e) =>
              mutateBlocks((curr) =>
                curr.map((b) =>
                  b.id === block.id
                    ? { ...b, spaceAfter: e.target.value as BlockSpaceAfter }
                    : b
                )
              )
            }
            aria-label={`Spacing below ${label}`}
            className="ml-1 rounded border border-white/15 bg-[#0C0E1B] px-1.5 py-0.5 text-[10px] text-white"
          >
            <option value="tight">Space: Tight</option>
            <option value="normal">Space: Normal</option>
            <option value="relaxed">Space: Relaxed</option>
            <option value="spacious">Space: Spacious</option>
          </select>

          <div className="ml-auto flex flex-wrap items-center gap-1">
            <button
              type="button"
              disabled={idx === 0}
              aria-label={`Move ${label} up`}
              title={`Move ${label} up`}
              onClick={() =>
                mutateBlocks((curr) =>
                  moveSection3BlockInList(curr, block.id, 'up')
                )
              }
              className="inline-flex h-6 w-6 items-center justify-center rounded border border-white/15 hover:border-[#C8F542] disabled:opacity-30 cursor-pointer"
            >
              <ArrowUp className="h-3 w-3" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={idx >= total - 1}
              aria-label={`Move ${label} down`}
              title={`Move ${label} down`}
              onClick={() =>
                mutateBlocks((curr) =>
                  moveSection3BlockInList(curr, block.id, 'down')
                )
              }
              className="inline-flex h-6 w-6 items-center justify-center rounded border border-white/15 hover:border-[#C8F542] disabled:opacity-30 cursor-pointer"
            >
              <ArrowDown className="h-3 w-3" aria-hidden="true" />
            </button>
            {canDup && (
              <button
                type="button"
                aria-label={`Duplicate ${label}`}
                title={`Duplicate ${label}`}
                onClick={() =>
                  mutateBlocks((curr) =>
                    duplicateSection3BlockInList(
                      curr,
                      block.id,
                      block.s3Key ? getCopyValue(block.s3Key) : block.text || block.heading || ''
                    )
                  )
                }
                className="inline-flex h-6 w-6 items-center justify-center rounded border border-white/15 hover:border-[#C8F542] cursor-pointer"
              >
                <Copy className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              aria-label={`Add paragraph after ${label}`}
              title="Add paragraph below"
              onClick={() => handleInsertAfter(block.id, 'text')}
              className="inline-flex items-center gap-0.5 rounded border border-white/15 px-1.5 h-6 hover:border-[#C8F542] text-[#C8F542] cursor-pointer"
            >
              <Plus className="h-3 w-3" aria-hidden="true" />
              <span>Para</span>
            </button>
            <button
              type="button"
              aria-label={`Add heading after ${label}`}
              title="Add heading below"
              onClick={() => handleInsertAfter(block.id, 'heading')}
              className="inline-flex items-center gap-0.5 rounded border border-white/15 px-1.5 h-6 hover:border-[#C8F542] cursor-pointer"
            >
              <Type className="h-3 w-3 text-[#C8F542]" aria-hidden="true" />
              <span>Title</span>
            </button>
            <button
              type="button"
              aria-label={`Add media after ${label}`}
              title="Add image or video below"
              onClick={() => handleInsertAfter(block.id, 'single-media')}
              className="inline-flex items-center gap-0.5 rounded border border-white/15 px-1.5 h-6 hover:border-[#C8F542] cursor-pointer"
            >
              <ImageIcon className="h-3 w-3 text-[#C8F542]" aria-hidden="true" />
              <span>Media</span>
            </button>
            {canDel && (
              <button
                type="button"
                aria-label={`Delete ${label}`}
                title={`Delete ${label}`}
                onClick={() => {
                  if (block.s3Kind === 'slot-media' && block.s3Key) {
                    ve?.removeSlotMedia(block.s3Key);
                    return;
                  }
                  mutateBlocks(
                    (curr) => deleteSection3BlockInList(curr, block.id),
                    {
                      ...(block.s3Kind === 'copy-ref' && block.s3Key
                        ? { clearCopyKey: block.s3Key }
                        : {}),
                      ...(block.type === 'single-media'
                        ? { clearMediaKey: `${block.id}_single` }
                        : {}),
                    }
                  );
                }}
                className="inline-flex h-6 w-6 items-center justify-center rounded border border-red-400/35 text-red-300 hover:bg-red-500/20 cursor-pointer"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
        {node}
      </div>
    );
  };

  const renderSingleBlock = (block: PageBlock) => {
    // 1. Built-in editorial copy references (all intro, owner/proof story, closing copy)
    if (block.s3Kind === 'copy-ref' && block.s3Key) {
      const copyKey = block.s3Key;
      const val = getCopyValue(copyKey);
      const hasCustomFormatting =
        Boolean(ve?.activeTextStyles[copyKey]) || /[*_={]/.test(val);

      if (block.s3Variant === 'kicker' || block.s3Variant === 'eyebrow') {
        if (!isActivelyEditing && !val.trim()) return null;
        return wrapWithEditChrome(
          block,
          <div
            className={`mx-auto max-w-2xl text-center ${
              block.s3Variant === 'eyebrow'
                ? 'pt-8 sm:pt-10 border-t border-[#F5F6F8]/10'
                : ''
            }`}
          >
            <EditableRichText
              fieldKey={copyKey}
              value={val}
              as="p"
              multiline={false}
              label={describeBlockLabel(block)}
              spaceAfter={block.spaceAfter}
              onChangeSpaceAfter={(sp) =>
                mutateBlocks((curr) =>
                  curr.map((b) => (b.id === block.id ? { ...b, spaceAfter: sp } : b))
                )
              }
              onAddParagraphAfter={() => handleInsertAfter(block.id, 'text')}
              onAddMedia={(offset, txt) =>
                handleCursorMediaInsert(block, offset, txt)
              }
              onDelete={() =>
                mutateBlocks((curr) => deleteSection3BlockInList(curr, block.id), {
                  clearCopyKey: copyKey,
                })
              }
              className="text-xs font-mono-num font-bold uppercase tracking-[0.2em] text-[#C8F542] text-center"
            />
          </div>
        );
      }

      if (block.s3Variant === 'headline' || block.s3Variant === 'subheadline') {
        if (!isActivelyEditing && !val.trim()) return null;
        const isMainHeadline = block.s3Variant === 'headline';
        return wrapWithEditChrome(
          block,
          <div
            className={`mx-auto max-w-2xl text-center ${
              !isMainHeadline ? 'pt-4 sm:pt-6' : ''
            }`}
          >
            {!isActivelyEditing && !hasCustomFormatting ? (
              <EditorialHeadline
                text={val}
                emphasisRules={
                  isMainHeadline ? PROBLEM_EDITORIAL_PRESET.headlineEmphasis : []
                }
                theme="dark"
                as={isMainHeadline ? 'h2' : 'h3'}
                scale={isMainHeadline ? 'section' : 'compact'}
                align="center"
              />
            ) : (
              <EditableRichText
                fieldKey={copyKey}
                value={val}
                as={isMainHeadline ? 'h2' : 'h3'}
                label={describeBlockLabel(block)}
                spaceAfter={block.spaceAfter}
                onChangeSpaceAfter={(sp) =>
                  mutateBlocks((curr) =>
                    curr.map((b) => (b.id === block.id ? { ...b, spaceAfter: sp } : b))
                  )
                }
                onAddParagraphAfter={() => handleInsertAfter(block.id, 'text')}
                onAddMedia={(offset, txt) =>
                  handleCursorMediaInsert(block, offset, txt)
                }
                onDelete={() =>
                  mutateBlocks((curr) => deleteSection3BlockInList(curr, block.id), {
                    clearCopyKey: copyKey,
                  })
                }
                accentClassName="text-[#C8F542]"
                className={
                  isMainHeadline
                    ? 'font-extrabold tracking-[-0.02em] text-balance text-[26px] sm:text-4xl lg:text-[42px] leading-[1.12] text-[#F5F6F8] text-center'
                    : 'text-2xl sm:text-3xl font-extrabold tracking-tight text-[#F5F6F8] leading-[1.18] text-balance text-center'
                }
              />
            )}
          </div>
        );
      }

      if (block.s3Variant === 'achievements') {
        const items = landingCopy.problem.owner.achievements;
        if (!isActivelyEditing && items.length === 0 && !val.trim()) {
          return null;
        }
        return wrapWithEditChrome(
          block,
          <div className="mx-auto max-w-2xl text-center">
            {isActivelyEditing ? (
              <div className="border-t border-[#F5F6F8]/10 pt-4">
                <p className="mb-1.5 text-[10px] font-mono-num uppercase tracking-wider text-[#9BA3B8]">
                  Student Proof / Highlights (one line per item)
                </p>
                <EditableRichText
                  fieldKey={copyKey}
                  value={val}
                  as="p"
                  label="Student Proof Line"
                  spaceAfter={block.spaceAfter}
                  onChangeSpaceAfter={(sp) =>
                    mutateBlocks((curr) =>
                      curr.map((b) =>
                        b.id === block.id ? { ...b, spaceAfter: sp } : b
                      )
                    )
                  }
                  onAddParagraphAfter={() => handleInsertAfter(block.id, 'text')}
                  onAddMedia={(offset, txt) =>
                    handleCursorMediaInsert(block, offset, txt)
                  }
                  onDelete={() =>
                    mutateBlocks((curr) => deleteSection3BlockInList(curr, block.id), {
                      clearCopyKey: copyKey,
                    })
                  }
                  className="text-sm sm:text-base text-[#E2E6F2] leading-relaxed whitespace-pre-line text-center"
                />
              </div>
            ) : (
              <ul className="mx-auto max-w-xl flex flex-col items-center space-y-2.5">
                {items.map((item, idx) => (
                  <li
                    key={`${idx}-${item}`}
                    className="inline-flex items-start gap-2.5 text-left text-base sm:text-[18px] font-semibold text-[#F5F6F8] leading-relaxed text-balance"
                  >
                    <Check
                      className="w-4 h-4 text-[#C8F542] shrink-0 mt-1.5"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      }

      if (block.s3Variant === 'name-role') {
        if (!isActivelyEditing && !val.trim()) return null;
        return wrapWithEditChrome(
          block,
          <div className="mx-auto max-w-2xl text-center">
            <EditableRichText
              fieldKey={copyKey}
              value={val}
              as="p"
              multiline={false}
              label="Brand Name / Subtitle"
              spaceAfter={block.spaceAfter}
              onChangeSpaceAfter={(sp) =>
                mutateBlocks((curr) =>
                  curr.map((b) => (b.id === block.id ? { ...b, spaceAfter: sp } : b))
                )
              }
              onAddParagraphAfter={() => handleInsertAfter(block.id, 'text')}
              onAddMedia={(offset, txt) =>
                handleCursorMediaInsert(block, offset, txt)
              }
              onDelete={() =>
                mutateBlocks((curr) => deleteSection3BlockInList(curr, block.id), {
                  clearCopyKey: copyKey,
                })
              }
              className="text-xs sm:text-sm font-mono-num uppercase tracking-[0.16em] text-[#9BA3B8] text-center"
            />
          </div>
        );
      }

      if (block.s3Variant === 'closing-subtext') {
        if (!isActivelyEditing && !val.trim()) return null;
        return wrapWithEditChrome(
          block,
          <div className="mx-auto max-w-2xl text-center">
            <EditableRichText
              fieldKey={copyKey}
              value={val}
              as="p"
              label="Closing Bold Line"
              spaceAfter={block.spaceAfter}
              onChangeSpaceAfter={(sp) =>
                mutateBlocks((curr) =>
                  curr.map((b) => (b.id === block.id ? { ...b, spaceAfter: sp } : b))
                )
              }
              onAddParagraphAfter={() => handleInsertAfter(block.id, 'text')}
              onAddMedia={(offset, txt) =>
                handleCursorMediaInsert(block, offset, txt)
              }
              onDelete={() =>
                mutateBlocks((curr) => deleteSection3BlockInList(curr, block.id), {
                  clearCopyKey: copyKey,
                })
              }
              className="text-lg sm:text-xl font-extrabold text-[#C8F542] text-balance leading-snug text-center"
            />
          </div>
        );
      }

      // Standard editorial body / intro / story / closing statement
      if (!isActivelyEditing && !val.trim()) return null;
      const bodyClass =
        block.s3Variant === 'intro-lead'
          ? 'text-[18px] sm:text-[20px] lg:text-[22px] text-[#F5F6F8] font-medium leading-[1.62] text-balance text-center'
          : block.s3Variant === 'intro-turn'
            ? 'text-[17px] sm:text-[19px] text-[#B5BED6] italic leading-[1.64] text-balance text-center'
            : block.s3Variant === 'intro-closing'
              ? 'text-[17px] sm:text-[19px] lg:text-[21px] text-[#F5F6F8] font-semibold leading-[1.62] text-balance text-center'
              : 'text-[17px] sm:text-[19px] text-[#D0D6E8] leading-[1.68] text-balance text-center';

      return wrapWithEditChrome(
        block,
        <div
          className={`mx-auto max-w-2xl text-center ${
            copyKey === 'problem_closing_statement'
              ? 'pt-6 sm:pt-8 border-t border-[#F5F6F8]/10'
              : ''
          }`}
        >
          {!isActivelyEditing && !hasCustomFormatting ? (
            <EditorialStatementStream
              statements={composeEditorialStatements(val, {
                idPrefix: `s3-${copyKey}`,
                emphasisRules: PROBLEM_EDITORIAL_PRESET.emphasisRules,
                curatedOverrides: PROBLEM_EDITORIAL_PRESET.curatedOverrides,
              })}
              theme="dark"
              size="lg"
              align="center"
            />
          ) : (
            <EditableRichText
              fieldKey={copyKey}
              value={val}
              as="p"
              label={describeBlockLabel(block)}
              supportsSplit
              spaceAfter={block.spaceAfter}
              onChangeSpaceAfter={(sp) =>
                mutateBlocks((curr) =>
                  curr.map((b) => (b.id === block.id ? { ...b, spaceAfter: sp } : b))
                )
              }
              onSplitParagraph={(firstPart, secondPart) => {
                const newBlk = createSection3CustomBlock('text', {
                  text: secondPart,
                  align: 'center',
                });
                mutateBlocks(
                  (curr) => insertSection3BlockAfterInList(curr, newBlk, block.id),
                  { updateCopy: { key: copyKey, value: firstPart } }
                );
              }}
              onAddParagraphAfter={() => handleInsertAfter(block.id, 'text')}
              onAddMedia={(offset, txt) =>
                handleCursorMediaInsert(block, offset, txt)
              }
              onDelete={() =>
                mutateBlocks((curr) => deleteSection3BlockInList(curr, block.id), {
                  clearCopyKey: copyKey,
                })
              }
              className={bodyClass}
            />
          )}
        </div>
      );
    }

    // 2. Standalone image / screenshot slot (owner-brand-image, owner-highlight-image-1, etc.)
    if (block.s3Kind === 'slot-media' && block.s3Key) {
      const slotId = block.s3Key;
      const isOptional = slotId === 'owner-brand-image-2';
      const label =
        slotId === 'owner-brand-image'
          ? 'Owner & Brand Visual'
          : slotId === 'owner-brand-image-2'
            ? 'Secondary Brand Image (Optional)'
            : slotId === 'owner-highlight-image-1'
              ? 'Student Proof & Achievements Screenshot'
              : 'Additional Student Proof Screenshot';

      const rec = activeAssignments[slotId];
      const mediaMeta = ve?.activeMediaSettings[slotId];
      const hasContent =
        Boolean(rec?.assignedAssetId && rec?.secureUrl) &&
        rec?.visible !== false &&
        !mediaMeta?.hidden;

      if (!isActivelyEditing && !hasContent) {
        return null;
      }

      return wrapWithEditChrome(
        block,
        <StandaloneSlotMedia
          slotId={slotId}
          assignment={rec}
          assignmentsLoaded={assignmentsLoaded}
          isOptional={isOptional}
          label={label}
          isActivelyEditing={isActivelyEditing}
          onOpenLightbox={setLightbox}
        />,
        { maxWidthClass: 'max-w-3xl' }
      );
    }

    // 3. Closing CTA Button
    if (block.s3Kind === 'closing-cta') {
      const btnText = landingCopy.problem.closingButtonLabel;
      if (!isActivelyEditing && !btnText.trim()) return null;
      return wrapWithEditChrome(
        block,
        <div className="pt-2 flex justify-center">
          <button
            type="button"
            onClick={() => {
              if (isActivelyEditing) return;
              scrollToSection('introducing-weekly-ai-tools');
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-[#C8F542] px-6 py-3.5 text-xs sm:text-sm font-extrabold text-[#101323] hover:bg-[#d4f862] transition-colors cursor-pointer whitespace-nowrap shadow-md"
          >
            <EditableRichText
              fieldKey="problem_closing_button"
              value={btnText}
              as="span"
              label="Closing CTA Button Label"
              multiline={false}
              insideInteractive
            />
            <ArrowDown className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      );
    }

    // 4. Custom added Section 3 Heading block
    if (block.type === 'heading') {
      const val = block.heading || '';
      if (!isActivelyEditing && !val.trim()) return null;
      const Tag = block.headingLevel === 'h2' ? 'h2' : 'h3';
      return wrapWithEditChrome(
        block,
        <div className="mx-auto max-w-2xl text-center">
          <EditableRichText
            styleKey={block.id}
            value={val}
            onChange={(nextVal, push) =>
              mutateBlocks(
                (curr) =>
                  curr.map((b) =>
                    b.id === block.id ? { ...b, heading: nextVal } : b
                  ),
                { pushUndo: push }
              )
            }
            as={Tag}
            label="Section 3 Subheading"
            spaceAfter={block.spaceAfter}
            onChangeSpaceAfter={(sp) =>
              mutateBlocks((curr) =>
                curr.map((b) => (b.id === block.id ? { ...b, spaceAfter: sp } : b))
              )
            }
            onAddParagraphAfter={() => handleInsertAfter(block.id, 'text')}
            onAddMedia={(offset, txt) =>
              handleCursorMediaInsert(block, offset, txt)
            }
            onDelete={() =>
              mutateBlocks((curr) => deleteSection3BlockInList(curr, block.id))
            }
            className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#F5F6F8] leading-[1.2] text-balance text-center"
          />
        </div>
      );
    }

    // 5. Custom added Section 3 Paragraph block
    if (block.type === 'text') {
      const val = block.text || '';
      if (!isActivelyEditing && !val.trim()) return null;
      return wrapWithEditChrome(
        block,
        <div className="mx-auto max-w-2xl text-center">
          <EditableRichText
            styleKey={block.id}
            value={val}
            onChange={(nextVal, push) =>
              mutateBlocks(
                (curr) =>
                  curr.map((b) =>
                    b.id === block.id ? { ...b, text: nextVal } : b
                  ),
                { pushUndo: push }
              )
            }
            as="p"
            label="Sales Letter Paragraph"
            supportsSplit
            spaceAfter={block.spaceAfter}
            onChangeSpaceAfter={(sp) =>
              mutateBlocks((curr) =>
                curr.map((b) => (b.id === block.id ? { ...b, spaceAfter: sp } : b))
              )
            }
            onSplitParagraph={(firstPart, secondPart) => {
              const tail = createSection3CustomBlock('text', {
                text: secondPart,
                align: 'center',
              });
              mutateBlocks((curr) =>
                insertSection3BlockAfterInList(
                  curr.map((b) =>
                    b.id === block.id ? { ...b, text: firstPart } : b
                  ),
                  tail,
                  block.id
                )
              );
            }}
            onAddParagraphAfter={() => handleInsertAfter(block.id, 'text')}
            onAddMedia={(offset, txt) =>
              handleCursorMediaInsert(block, offset, txt)
            }
            onDelete={() =>
              mutateBlocks((curr) => deleteSection3BlockInList(curr, block.id))
            }
            className="text-[17px] sm:text-[19px] text-[#D0D6E8] leading-[1.68] text-balance text-center"
          />
        </div>
      );
    }

    // 6. Custom added Section 3 Media block
    if (block.type === 'single-media') {
      return wrapWithEditChrome(
        block,
        <CustomSingleMediaView
          block={block}
          isActivelyEditing={isActivelyEditing}
          onOpenLightbox={setLightbox}
        />,
        { maxWidthClass: 'max-w-3xl' }
      );
    }

    // 7. Spacer / Divider
    if (block.type === 'spacer') {
      const hCls =
        block.spacerSize === 'lg'
          ? 'py-6 sm:py-10'
          : block.spacerSize === 'sm'
            ? 'py-2 sm:py-3'
            : 'py-4 sm:py-6';
      return wrapWithEditChrome(
        block,
        <div className={`mx-auto max-w-2xl ${hCls}`}>
          {block.showDivider ? (
            <hr className="border-[#F5F6F8]/12" />
          ) : (
            <div aria-hidden="true" className="h-2" />
          )}
        </div>
      );
    }

    return null;
  };

  return (
    <section
      id="the-problem"
      data-section-id="the-problem"
      data-palette-custom={isPaletteCustom ? 'true' : undefined}
      style={paletteStyle as React.CSSProperties | undefined}
      className={`scroll-mt-16 sm:scroll-mt-20 py-16 sm:py-24 bg-[#0C0E1B] border-b border-[#F5F6F8]/10 ${paddingClass}`}
    >
      {topPageBlocks.length > 0 && (
        <div className="mx-auto max-w-5xl px-5 sm:px-8 lg:px-10 mb-8 sm:mb-10">
          <DynamicBlocksRenderer
            sectionId={section.sectionId}
            blocks={topPageBlocks}
            palette={section.palette}
            whatsAppUrl={whatsAppUrl}
            offer={offer}
            deadlineMs={deadlineMs}
            serverClockOffsetMs={serverClockOffsetMs}
            onOpenRecoveryModal={onOpenRecoveryModal}
          />
        </div>
      )}

      <div className="mx-auto max-w-6xl px-5 sm:px-8 lg:px-10">
        {clusters.map((cluster) => {
          if (cluster.kind === 'card-group') {
            const isMulti = cluster.blocks.length >= 2;
            return (
              <div
                key={cluster.key}
                data-problem-card-group="true"
                className={`my-10 sm:my-12 mx-auto ${
                  isMulti
                    ? 'max-w-5xl grid grid-cols-1 md:grid-cols-2 gap-6 overflow-x-hidden'
                    : 'max-w-2xl'
                }`}
              >
                {cluster.blocks.map((cardBlk) => {
                  const point = landingCopy.problem.points.find(
                    (p) => p.id === cardBlk.s3Key
                  );
                  if (!point) return null;
                  const roadblockAssignment = resolveSlotAssignment(
                    point.slotId,
                    point.fallbackSlotId
                  );
                  return wrapWithEditChrome(
                    cardBlk,
                    <RoadblockBackgroundCard
                      point={point}
                      assignment={roadblockAssignment}
                    />,
                    { maxWidthClass: 'max-w-full' }
                  );
                })}
              </div>
            );
          }

          return renderSingleBlock(cluster.blocks[0]);
        })}

        {isActivelyEditing && (
          <div className="mt-8 mx-auto max-w-2xl flex flex-wrap items-center justify-center gap-2 rounded-xl border border-dashed border-[#C8F542]/45 bg-[#121629]/80 px-4 py-3 text-xs text-[#F5F6F8]">
            <span className="font-mono-num text-[11px] uppercase tracking-wider text-[#C8F542] mr-1">
              Add to Section 3:
            </span>
            <button
              type="button"
              onClick={() => {
                const lastId = editorialBlocks[editorialBlocks.length - 1]?.id;
                handleInsertAfter(lastId, 'text');
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#0C0E1B] px-2.5 py-1.5 font-semibold hover:border-[#C8F542] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5 text-[#C8F542]" aria-hidden="true" />
              <span>Paragraph</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const lastId = editorialBlocks[editorialBlocks.length - 1]?.id;
                handleInsertAfter(lastId, 'heading');
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#0C0E1B] px-2.5 py-1.5 font-semibold hover:border-[#C8F542] cursor-pointer"
            >
              <Type className="h-3.5 w-3.5 text-[#C8F542]" aria-hidden="true" />
              <span>Heading</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const lastId = editorialBlocks[editorialBlocks.length - 1]?.id;
                handleInsertAfter(lastId, 'single-media');
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#0C0E1B] px-2.5 py-1.5 font-semibold hover:border-[#C8F542] cursor-pointer"
            >
              <ImageIcon className="h-3.5 w-3.5 text-[#C8F542]" aria-hidden="true" />
              <span>Image / Video</span>
            </button>
          </div>
        )}
      </div>

      {bottomPageBlocks.length > 0 && (
        <div className="mx-auto max-w-5xl px-5 sm:px-8 lg:px-10 mt-10 sm:mt-12">
          <DynamicBlocksRenderer
            sectionId={section.sectionId}
            blocks={bottomPageBlocks}
            palette={section.palette}
            whatsAppUrl={whatsAppUrl}
            offer={offer}
            deadlineMs={deadlineMs}
            serverClockOffsetMs={serverClockOffsetMs}
            onOpenRecoveryModal={onOpenRecoveryModal}
          />
        </div>
      )}

      {lightbox && (
        <MediaLightboxModal
          item={lightbox}
          onClose={() => setLightbox(null)}
        />
      )}
    </section>
  );
};
