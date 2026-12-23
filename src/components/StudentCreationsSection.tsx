import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Clapperboard,
  Expand,
  Film,
  Megaphone,
  Pencil,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useOptionalVisualEditor } from '../context/VisualEditorContext';
import { STUDENT_CREATION_CATEGORIES } from '../data/landingContent';
import type { HeroOfferPresentation } from '../utils/heroOffer';
import {
  SectionAssignmentRecord,
  getCloudinaryResponsiveImageAttrs,
  getOptimizedCloudinaryUrl,
  resolveCroppedMediaFrame,
} from '../utils/mediaLibrary';
import {
  buildMediaCandidateUrls,
  buildPosterCandidateUrls,
  filterDisplayableProofItems,
} from '../utils/mediaFallback';
import { resolveSlotPresentation } from '../utils/websiteMediaManager';
import {
  resolveLandingCopy,
  type ResolvedLandingCopy,
} from '../utils/landingCopy';
import { ViewportVideo } from './ViewportVideo';
import { LightboxMediaItem, MediaLightboxModal } from './MediaLightboxModal';
import {
  getBuiltInSectionStyling,
  type PageSectionConfig,
} from '../utils/pageBuilder';
import { getFocalPositionStyle } from '../utils/visualEditor';
import { InlineBlocksAnchor } from './DynamicBlocksRenderer';
import { EditorialSalesText } from './EditorialSalesText';
import { EditableRichText } from './visual-editor/EditableRichText';
import { STUDENT_CREATIONS_EDITORIAL_PRESET } from '../utils/editorialPresets';

export type StudentCreationFilterKey =
  (typeof STUDENT_CREATION_CATEGORIES)[number]['key'];

export interface StudentCreationsSectionProps {
  assignments: Record<string, SectionAssignmentRecord>;
  dynamicStudentCreationRecords: SectionAssignmentRecord[];
  whatsAppUrl?: string;
  offer?: HeroOfferPresentation;
  deadlineMs?: number | null;
  serverClockOffsetMs?: number;
  onOpenRecoveryModal?: () => void;
  copy?: ResolvedLandingCopy['studentCreations'];
  sectionConfig?: PageSectionConfig;
  topBlocks?: React.ReactNode;
  bottomBlocks?: React.ReactNode;
}

const DEFAULT_STUDENT_CREATIONS_COPY = resolveLandingCopy().studentCreations;

function hasLiveMedia(
  assignment?: SectionAssignmentRecord | null
): assignment is SectionAssignmentRecord {
  return Boolean(
    assignment &&
      assignment.visible !== false &&
      assignment.assignedAssetId &&
      assignment.secureUrl
  );
}

function resolveProjectCategory(
  rec: SectionAssignmentRecord | undefined,
  fallback: Exclude<StudentCreationFilterKey, 'all'>
): Exclude<StudentCreationFilterKey, 'all'> {
  if (!rec) return fallback;
  const hay =
    `${rec.recommendedCategory} ${rec.slotLabel} ${rec.assetTitle} ${rec.altText || ''}`.toLowerCase();
  if (
    hay.includes('ad') ||
    hay.includes('commercial') ||
    hay.includes('promo') ||
    hay.includes('brand')
  ) {
    return 'ai-ads';
  }
  if (
    hay.includes('image') ||
    hay.includes('animat') ||
    hay.includes('portrait') ||
    hay.includes('character') ||
    hay.includes('artwork')
  ) {
    return 'images-animations';
  }
  if (rec.resourceType === 'video' || hay.includes('video') || hay.includes('film')) {
    return 'ai-videos';
  }
  return fallback;
}

function getFilterLabel(key: Exclude<StudentCreationFilterKey, 'all'>): string {
  switch (key) {
    case 'ai-videos':
      return 'AI Videos';
    case 'images-animations':
      return 'Images & Animations';
    case 'ai-ads':
      return 'AI Ads & Projects';
  }
}

function renderFilterIcon(key: Exclude<StudentCreationFilterKey, 'all'>) {
  switch (key) {
    case 'ai-ads':
      return <Megaphone className="w-3.5 h-3.5" aria-hidden="true" />;
    case 'images-animations':
      return <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />;
    case 'ai-videos':
    default:
      return <Film className="w-3.5 h-3.5" aria-hidden="true" />;
  }
}

interface StudentProjectItem {
  key: string;
  slotId: string;
  assignment?: SectionAssignmentRecord;
  categoryKey: Exclude<StudentCreationFilterKey, 'all'>;
  categoryLabel: string;
  title: string;
  caption: string;
  spec: string;
  displayOrder: number;
}

interface StudentCreationCardProps {
  item: StudentProjectItem;
  onMediaFailed?: (slotId: string) => void;
  onOpenLightbox: (item: LightboxMediaItem) => void;
}

const StudentCreationCard: React.FC<StudentCreationCardProps> = ({
  item,
  onMediaFailed,
  onOpenLightbox,
}) => {
  const ve = useOptionalVisualEditor();
  const isActivelyEditing = Boolean(ve?.isActivelyEditing);
  const mediaMeta = ve?.activeMediaSettings[item.slotId];
  const [candidateIndex, setCandidateIndex] = useState(0);
  const [mediaLoadError, setMediaLoadError] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    setCandidateIndex(0);
    setMediaLoadError(false);
  }, [item.assignment?.secureUrl, item.assignment?.resourceType]);

  const isHiddenMedia = Boolean(mediaMeta?.hidden);
  const live = !isHiddenMedia && hasLiveMedia(item.assignment) && !mediaLoadError;
  const assignment = item.assignment;
  const isVideo = Boolean(live && assignment?.resourceType === 'video');

  const mediaCandidates = useMemo(
    () =>
      live && assignment
        ? buildMediaCandidateUrls(assignment, {
            primaryWidth: isVideo ? 720 : 1000,
            fallbackWidths: isVideo ? [960, 640] : [720, 480],
            quality: isVideo ? 'auto:eco' : 'auto',
            resourceType: isVideo ? 'video' : 'image',
          })
        : [],
    [live, assignment, isVideo]
  );
  const optimizedUrl = mediaCandidates[candidateIndex] || '';

  const responsiveImage =
    live && assignment && !isVideo && candidateIndex === 0
      ? getCloudinaryResponsiveImageAttrs(assignment.secureUrl, {
          widths: [400, 720, 1000],
          sizes: '(max-width: 640px) 92vw, 540px',
        })
      : null;
  const posterCandidates = useMemo(
    () =>
      isVideo && assignment
        ? buildPosterCandidateUrls(assignment, null, 720)
        : [],
    [isVideo, assignment]
  );
  const posterUrl = mediaMeta?.posterUrl || posterCandidates[0] || '';
  const fullUrl =
    live && assignment
      ? getOptimizedCloudinaryUrl(assignment.secureUrl, {
          width: isVideo ? 1440 : 2000,
        }) || assignment.secureUrl
      : '';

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
    altText: item.title,
  });
  const effectiveFit = frame.effectiveObjectFit;
  const effectiveFocal =
    mediaMeta?.focalPosition || assignment?.focalPosition || 'center';

  const handleCandidateError = () => {
    if (candidateIndex + 1 < mediaCandidates.length) {
      setCandidateIndex((idx) => idx + 1);
      return;
    }
    setMediaLoadError(true);
    onMediaFailed?.(item.slotId);
  };

  const handleToggleMute = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (videoRef.current) {
      videoRef.current.muted = nextMuted;
      if (!nextMuted) {
        videoRef.current.play().catch(() => {});
      }
    }
  };

  const handleOpenMediaInspector = (e: React.MouseEvent) => {
    if (!isActivelyEditing || !ve) return;
    if ((e.target as HTMLElement).closest('button.student-playback-ctrl')) return;
    e.preventDefault();
    e.stopPropagation();
    ve.openMediaInspector({
      kind: 'assignment',
      slotId: item.slotId,
      title: item.title,
      defaultAspect: 'auto',
      expectedType: 'any',
    });
  };

  return (
    <article
      data-slot-id={item.slotId}
      data-media-state={live && optimizedUrl ? 'live-cloudinary' : 'awaiting-upload'}
      className="group overflow-hidden rounded-[22px] bg-[#1E2235] border border-white/10 hover:border-[#C8F542]/45 transition-colors flex flex-col justify-between shadow-lg"
    >
      <div
        onClick={handleOpenMediaInspector}
        style={
          live
            ? frame.cssAspectRatio
              ? { aspectRatio: frame.cssAspectRatio }
              : isVideo
                ? { aspectRatio: '16 / 10' }
                : undefined
            : undefined
        }
        className={`relative w-full overflow-hidden bg-[#101323] ${
          live && !isVideo
            ? ''
            : live && isVideo && frame.cssAspectRatio
              ? ''
              : 'aspect-[16/10]'
        } ${
          isActivelyEditing
            ? 'cursor-pointer ring-1 ring-[#C8F542]/35 hover:ring-2 hover:ring-[#C8F542]'
            : ''
        }`}
      >
        {isActivelyEditing && (
          <button
            type="button"
            onClick={handleOpenMediaInspector}
            className="absolute top-3 left-3 z-30 inline-flex items-center gap-1.5 rounded-lg border border-[#C8F542] bg-[#101323]/92 px-2.5 py-1 text-[11px] font-bold text-[#C8F542] shadow-md cursor-pointer"
          >
            <Pencil className="h-3 w-3" aria-hidden="true" />
            <span>{isHiddenMedia ? 'Hidden · Restore' : 'Edit Media'}</span>
          </button>
        )}

        {live && optimizedUrl ? (
          isVideo ? (
            <ViewportVideo
              key={optimizedUrl}
              videoRef={videoRef}
              src={optimizedUrl}
              posterUrl={posterUrl || undefined}
              alt={presentation.altText}
              muted={mediaMeta?.muted ?? isMuted}
              loop={mediaMeta?.loop ?? true}
              autoPlay={mediaMeta?.autoPlay ?? true}
              controls={mediaMeta?.controls ?? false}
              priority="low"
              className="h-full w-full"
              mediaClassName={`h-full w-full ${presentation.fitClass} ${presentation.focalClass}`}
              onError={handleCandidateError}
            />
          ) : (
            <img
              src={responsiveImage?.src || optimizedUrl}
              srcSet={responsiveImage?.srcSet}
              sizes={responsiveImage?.sizes}
              alt={presentation.altText}
              referrerPolicy="no-referrer"
              loading="lazy"
              decoding="async"
              onError={handleCandidateError}
              style={{
                objectFit: effectiveFit,
                objectPosition: getFocalPositionStyle(effectiveFocal),
              }}
              className={
                frame.cssAspectRatio ? 'block w-full h-full' : 'block w-full h-auto'
              }
            />
          )
        ) : (
          <div className="h-full w-full flex flex-col items-center justify-center p-6 text-center bg-[#141729] border-b border-dashed border-white/10">
            <div className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#101323] border border-white/10 text-[#C8F542]">
              <Clapperboard className="w-5 h-5" aria-hidden="true" />
            </div>
            <p className="text-xs font-mono-num uppercase tracking-wider text-[#9BA3B8]">
              {item.slotId}
            </p>
            <p className="mt-1.5 text-xs text-[#9BA3B8]/80 max-w-xs leading-relaxed">
              {isHiddenMedia
                ? 'Media hidden. Click Edit Media to restore.'
                : isActivelyEditing
                  ? 'Click to upload or select image / video'
                  : item.spec}
            </p>
          </div>
        )}

        {/* Controls Overlay Strictly for Video Playback */}
        {live && optimizedUrl && isVideo && (
          <div className="absolute top-3 right-3 z-10 flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={isMuted ? 'Unmute project video' : 'Mute project video'}
              className="student-playback-ctrl inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/65 text-white hover:bg-black/85 transition-colors cursor-pointer"
            >
              {isMuted ? (
                <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-[#C8F542]" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={() =>
                onOpenLightbox({
                  url: fullUrl || optimizedUrl,
                  title: item.title,
                  caption: item.caption || item.categoryLabel,
                  resourceType: 'video',
                })
              }
              aria-label={`Open ${item.title} in fullscreen preview`}
              className="student-playback-ctrl inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/65 text-[#C8F542] hover:bg-black/85 transition-colors cursor-pointer"
            >
              <Expand className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {/* Caption & Work Description Footer */}
      <div className="p-5 sm:p-6 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2 text-[11px] font-mono-num uppercase tracking-wider text-[#C8F542]">
          <span className="inline-flex items-center gap-1.5">
            {renderFilterIcon(item.categoryKey)}
            <span>{item.categoryLabel}</span>
          </span>
          <span className="text-[#9BA3B8]">
            {live ? (isVideo ? 'AI Video' : 'Project') : 'Awaiting Upload'}
          </span>
        </div>

        <EditableRichText
          styleKey={`student_creation_${item.slotId}_title`}
          value={item.title}
          onChange={(val) =>
            ve?.updateSlotAssignment(item.slotId, { assetTitle: val })
          }
          as="h3"
          label="Project Title"
          multiline={false}
          className="text-lg font-extrabold text-[#F5F6F8] leading-snug"
        />

        <EditableRichText
          styleKey={`student_creation_${item.slotId}_caption`}
          value={item.caption}
          onChange={(val) =>
            ve?.updateSlotAssignment(item.slotId, { altText: val })
          }
          as="p"
          label="Project Caption"
          className="text-sm text-[#9BA3B8] leading-relaxed"
        />
      </div>
    </article>
  );
};

export const StudentCreationsSection: React.FC<StudentCreationsSectionProps> =
  React.memo(
    ({
      assignments,
      dynamicStudentCreationRecords,
      whatsAppUrl = '#pricing-and-offer',
      offer,
      deadlineMs,
      serverClockOffsetMs,
      onOpenRecoveryModal,
      copy = DEFAULT_STUDENT_CREATIONS_COPY,
      sectionConfig,
      topBlocks,
      bottomBlocks,
    }) => {
      const ve = useOptionalVisualEditor();
      const isActivelyEditing = Boolean(ve?.isActivelyEditing);
      const [lightbox, setLightbox] = useState<LightboxMediaItem | null>(null);
      const [failedSlotIds, setFailedSlotIds] = useState<Set<string>>(
        () => new Set()
      );
      const handleMediaFailed = useCallback((failedId: string) => {
        setFailedSlotIds((prev) => {
          if (prev.has(failedId)) return prev;
          const next = new Set(prev);
          next.add(failedId);
          return next;
        });
      }, []);

      const { hidden, isPaletteCustom, paletteStyle, paddingClass } =
        getBuiltInSectionStyling(sectionConfig);

      const allProjects: StudentProjectItem[] = useMemo(() => {
        const canonical = copy.slots
          .filter(
            (slot) =>
              isActivelyEditing || assignments[slot.slotId]?.visible !== false
          )
          .map((slot, idx) => {
            const rec: SectionAssignmentRecord | undefined =
              assignments[slot.slotId];
            const catKey = resolveProjectCategory(rec, slot.categoryKey);
            return {
              key: slot.id,
              slotId: slot.slotId,
              assignment: rec,
              categoryKey: catKey,
              categoryLabel: getFilterLabel(catKey),
              title:
                typeof rec?.assetTitle === 'string'
                  ? rec.assetTitle.trim()
                  : slot.label,
              caption:
                typeof rec?.altText === 'string'
                  ? rec.altText.trim()
                  : slot.caption,
              spec: slot.spec,
              displayOrder: rec?.displayOrder ?? idx + 1,
            };
          });

        const dynamic = dynamicStudentCreationRecords.map((rec, idx) => {
          const catKey = resolveProjectCategory(rec, 'ai-videos');
          return {
            key: rec.slotId,
            slotId: rec.slotId,
            assignment: rec,
            categoryKey: catKey,
            categoryLabel: getFilterLabel(catKey),
            title:
              typeof rec.assetTitle === 'string'
                ? rec.assetTitle.trim()
                : rec.slotLabel || `Student Project ${canonical.length + idx + 1}`,
            caption:
              typeof rec.altText === 'string'
                ? rec.altText.trim()
                : 'Student project shared from inside Weekly AI Tools.',
            spec: 'Uploaded via Student Proof Manager',
            displayOrder: rec.displayOrder ?? canonical.length + idx + 1,
          };
        });

        const sorted = [...canonical, ...dynamic].sort(
          (a, b) => a.displayOrder - b.displayOrder
        );
        return isActivelyEditing
          ? sorted
          : filterDisplayableProofItems(sorted, failedSlotIds);
      }, [
        assignments,
        copy.slots,
        dynamicStudentCreationRecords,
        failedSlotIds,
        isActivelyEditing,
      ]);

      const filteredProjects = allProjects;

      return (
        <section
          id="student-creations"
          data-section-id="student-creations"
          data-palette-custom={isPaletteCustom ? 'true' : undefined}
          style={paletteStyle as React.CSSProperties | undefined}
          className={`scroll-mt-16 sm:scroll-mt-20 py-16 sm:py-24 lg:py-28 bg-[#141625] text-[#F5F6F8] border-b border-white/10 ${paddingClass}`}
        >
          {topBlocks && (
            <div className="mx-auto max-w-6xl px-4 sm:px-8 lg:px-10 mb-8 sm:mb-10">
              {topBlocks}
            </div>
          )}
          <div className="mx-auto max-w-6xl px-4 sm:px-8 lg:px-10">
            {!hidden.has('header') && (
              <div className="flex flex-col items-center">
                <EditorialSalesText
                  kicker={copy.areaTag}
                  headline={copy.title}
                  headlineEmphasis={
                    STUDENT_CREATIONS_EDITORIAL_PRESET.headlineEmphasis
                  }
                  paragraphs={copy.description}
                  emphasisRules={
                    STUDENT_CREATIONS_EDITORIAL_PRESET.emphasisRules
                  }
                  curatedOverrides={
                    STUDENT_CREATIONS_EDITORIAL_PRESET.curatedOverrides
                  }
                  theme="dark"
                  scale="section"
                  statementSize="md"
                  align="center"
                  idPrefix="student-creations-intro"
                  editableFields={{
                    kickerKey: 'student_creations_tag',
                    headlineKey: 'student_creations_title',
                    paragraphKeys: ['student_creations_description'],
                    sectionId: sectionConfig?.sectionId,
                  }}
                />
                {offer && (
                  <InlineBlocksAnchor
                    section={sectionConfig}
                    afterElementId="student-creations-intro-end"
                    whatsAppUrl={whatsAppUrl}
                    offer={offer}
                    deadlineMs={deadlineMs}
                    serverClockOffsetMs={serverClockOffsetMs}
                    onOpenRecoveryModal={onOpenRecoveryModal}
                  />
                )}
              </div>
            )}

            {!hidden.has('gallery') && (
              filteredProjects.length > 0 ? (
                <div
                  data-gallery="student-creations"
                  className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6"
                >
                  {filteredProjects.map((item) => (
                    <StudentCreationCard
                      key={item.key}
                      item={item}
                      onMediaFailed={handleMediaFailed}
                      onOpenLightbox={setLightbox}
                    />
                  ))}
                </div>
              ) : (
                <div className="mt-10 rounded-2xl border border-white/10 bg-[#1E2235]/60 p-8 text-center">
                  <p className="text-sm font-semibold text-[#F5F6F8]">
                    No student projects published under this category yet.
                  </p>
                  <p className="mt-1 text-xs text-[#9BA3B8]">{copy.emptyNote}</p>
                </div>
              )
            )}

            {offer && (
              <InlineBlocksAnchor
                section={sectionConfig}
                afterElementId="student-creations-after-gallery"
                whatsAppUrl={whatsAppUrl}
                offer={offer}
                deadlineMs={deadlineMs}
                serverClockOffsetMs={serverClockOffsetMs}
                onOpenRecoveryModal={onOpenRecoveryModal}
              />
            )}
          </div>

          {bottomBlocks && (
            <div className="mx-auto max-w-6xl px-4 sm:px-8 lg:px-10 mt-10 sm:mt-12">
              {bottomBlocks}
            </div>
          )}

          <MediaLightboxModal
            item={lightbox}
            onClose={() => setLightbox(null)}
          />
        </section>
      );
    }
  );

StudentCreationsSection.displayName = 'StudentCreationsSection';
export default StudentCreationsSection;
