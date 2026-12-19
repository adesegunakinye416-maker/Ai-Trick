import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Clapperboard,
  Expand,
  Film,
  Megaphone,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { STUDENT_CREATION_CATEGORIES } from '../data/landingContent';
import {
  SectionAssignmentRecord,
  getCloudinaryResponsiveImageAttrs,
  getOptimizedCloudinaryUrl,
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
import { EditorialSalesText } from './EditorialSalesText';
import { STUDENT_CREATIONS_EDITORIAL_PRESET } from '../utils/editorialPresets';

export type StudentCreationFilterKey =
  (typeof STUDENT_CREATION_CATEGORIES)[number]['key'];

export interface StudentCreationsSectionProps {
  assignments: Record<string, SectionAssignmentRecord>;
  dynamicStudentCreationRecords: SectionAssignmentRecord[];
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
  const [candidateIndex, setCandidateIndex] = useState(0);
  const [mediaLoadError, setMediaLoadError] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    setCandidateIndex(0);
    setMediaLoadError(false);
  }, [item.assignment?.secureUrl, item.assignment?.resourceType]);

  const live = hasLiveMedia(item.assignment) && !mediaLoadError;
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
  const posterUrl = posterCandidates[0] || '';
  const fullUrl =
    live && assignment
      ? getOptimizedCloudinaryUrl(assignment.secureUrl, {
          width: isVideo ? 1440 : 2000,
        }) || assignment.secureUrl
      : '';

  const presentation = resolveSlotPresentation(assignment, {
    focalPosition: 'center',
    objectFit: 'contain',
    altText: item.title,
  });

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

  return (
    <article
      data-slot-id={item.slotId}
      data-media-state={live && optimizedUrl ? 'live-cloudinary' : 'awaiting-upload'}
      className="group overflow-hidden rounded-[22px] bg-[#1E2235] border border-white/10 hover:border-[#C8F542]/45 transition-colors flex flex-col justify-between shadow-lg"
    >
      <div
        className={`relative w-full overflow-hidden bg-[#101323] ${
          live && !isVideo ? 'flex items-center justify-center' : 'aspect-[16/10]'
        }`}
      >
        {live && optimizedUrl ? (
          isVideo ? (
            <ViewportVideo
              key={optimizedUrl}
              videoRef={videoRef}
              src={optimizedUrl}
              posterUrl={posterUrl || undefined}
              alt={presentation.altText}
              muted={isMuted}
              loop
              autoPlay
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
              className={`block w-full h-auto max-h-[560px] ${presentation.fitClass} ${presentation.focalClass}`}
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
              {item.spec}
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
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/65 text-white hover:bg-black/85 transition-colors cursor-pointer"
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
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/65 text-[#C8F542] hover:bg-black/85 transition-colors cursor-pointer"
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

        <h3 className="text-lg font-extrabold text-[#F5F6F8] leading-snug">
          {item.title}
        </h3>

        <p className="text-sm text-[#9BA3B8] leading-relaxed">
          {item.caption}
        </p>
      </div>
    </article>
  );
};

export const StudentCreationsSection: React.FC<StudentCreationsSectionProps> =
  React.memo(
    ({
      assignments,
      dynamicStudentCreationRecords,
      copy = DEFAULT_STUDENT_CREATIONS_COPY,
      sectionConfig,
      topBlocks,
      bottomBlocks,
    }) => {
      const [activeFilter, setActiveFilter] =
        useState<StudentCreationFilterKey>('all');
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
          .filter((slot) => assignments[slot.slotId]?.visible !== false)
          .map((slot, idx) => {
            const rec = assignments[slot.slotId];
            const catKey = resolveProjectCategory(rec, slot.categoryKey);
            return {
              key: slot.id,
              slotId: slot.slotId,
              assignment: rec,
              categoryKey: catKey,
              categoryLabel: getFilterLabel(catKey),
              title: rec?.assetTitle?.trim() || slot.label,
              caption: rec?.altText?.trim() || slot.caption,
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
              rec.assetTitle?.trim() ||
              rec.slotLabel ||
              `Student Project ${canonical.length + idx + 1}`,
            caption:
              rec.altText?.trim() ||
              'Student project shared from inside Weekly AI Tools.',
            spec: 'Uploaded via Student Proof Manager',
            displayOrder: rec.displayOrder ?? canonical.length + idx + 1,
          };
        });

        const sorted = [...canonical, ...dynamic].sort(
          (a, b) => a.displayOrder - b.displayOrder
        );
        return filterDisplayableProofItems(sorted, failedSlotIds);
      }, [assignments, copy.slots, dynamicStudentCreationRecords, failedSlotIds]);

      const filteredProjects =
        activeFilter === 'all'
          ? allProjects
          : allProjects.filter((item) => item.categoryKey === activeFilter);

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
            {(!hidden.has('header') || !hidden.has('filters')) && (
              <div className="flex flex-col items-center gap-6">
                {!hidden.has('header') && (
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
                  />
                )}

                {/* Category Filter Controls */}
                {!hidden.has('filters') && (
                  <div
                    role="tablist"
                    aria-label="Filter student projects by category"
                    className="flex flex-wrap justify-center gap-2"
                  >
                    {STUDENT_CREATION_CATEGORIES.map((cat) => {
                      const isSelected = activeFilter === cat.key;
                      return (
                        <button
                          key={cat.key}
                          role="tab"
                          type="button"
                          aria-selected={isSelected}
                          onClick={() => setActiveFilter(cat.key)}
                          className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            isSelected
                              ? 'bg-[#C8F542] text-[#101323]'
                              : 'bg-[#1E2235] border border-white/10 text-[#9BA3B8] hover:text-white'
                          }`}
                        >
                          {cat.label}
                        </button>
                      );
                    })}
                  </div>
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
