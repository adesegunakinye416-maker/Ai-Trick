import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownRight,
  Clapperboard,
  Expand,
  Flame,
  Image as ImageIcon,
  Megaphone,
  Play,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  PROOF_CREATION_CAPABILITY_PILLARS,
  ProofCreationCategoryKey,
} from '../data/landingContent';
import {
  SectionAssignmentRecord,
  getOptimizedCloudinaryUrl,
  getCloudinaryResponsiveImageAttrs,
} from '../utils/mediaLibrary';
import {
  buildMediaCandidateUrls,
  buildPosterCandidateUrls,
  filterDisplayableProofItems,
} from '../utils/mediaFallback';
import { resolveSlotPresentation } from '../utils/websiteMediaManager';
import { buildDualMarqueeRows } from '../utils/creationMarquee';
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
import { AI_SHOWCASE_EDITORIAL_PRESET } from '../utils/editorialPresets';

export interface AiVisualShowcaseSectionProps {
  assignments: Record<string, SectionAssignmentRecord>;
  dynamicCreationRecords: SectionAssignmentRecord[];
  copy?: ResolvedLandingCopy['proof']['aiCreations'];
  sectionConfig?: PageSectionConfig;
  topBlocks?: React.ReactNode;
  bottomBlocks?: React.ReactNode;
}

const DEFAULT_AI_CREATIONS_COPY = resolveLandingCopy().proof.aiCreations;
const FEATURE_AUDIO_SHUFFLE_INTERVAL_MS = 7500;
const FEATURE_AUDIO_BOUNDS_CHECK_MS = 1400;

function hasActiveMedia(
  assignment?: SectionAssignmentRecord | null
): assignment is SectionAssignmentRecord {
  return Boolean(
    assignment &&
      assignment.visible !== false &&
      assignment.assignedAssetId &&
      assignment.secureUrl
  );
}

function resolveCleanDisplayTitle(
  assetTitle: string | undefined,
  fallbackTitle: string
): string {
  const cleaned = (assetTitle || '').trim();
  if (!cleaned) return fallbackTitle;
  if (
    /^\d{4,}$/.test(cleaned) ||
    /^(img|vid|pxl|dsc|mov|whatsapp|screenshot)[-_ ]?\d+/i.test(cleaned)
  ) {
    return fallbackTitle;
  }
  return cleaned;
}

function inferCreationCategoryKey(
  record: SectionAssignmentRecord
): Exclude<ProofCreationCategoryKey, 'all'> {
  const haystack =
    `${record.slotLabel} ${record.assetTitle} ${record.recommendedCategory}`.toLowerCase();
  if (
    haystack.includes('horror') ||
    haystack.includes('thriller') ||
    haystack.includes('suspense') ||
    haystack.includes('scary')
  ) {
    return 'horror';
  }
  if (
    haystack.includes('advert') ||
    haystack.includes('promo') ||
    haystack.includes('commercial') ||
    haystack.includes('brand')
  ) {
    return 'advertisement';
  }
  if (
    haystack.includes('animat') ||
    haystack.includes('character') ||
    haystack.includes('talking')
  ) {
    return 'animation';
  }
  if (
    record.resourceType === 'video' ||
    haystack.includes('video') ||
    haystack.includes('reel') ||
    haystack.includes('film') ||
    haystack.includes('cinema') ||
    haystack.includes('action')
  ) {
    return 'video';
  }
  return 'image';
}

function getCategoryDisplayLabel(
  key: Exclude<ProofCreationCategoryKey, 'all'>
): string {
  switch (key) {
    case 'horror':
      return 'Horror & Suspense';
    case 'advertisement':
      return 'AI Advertisements';
    case 'animation':
      return 'Animated Characters';
    case 'video':
      return 'Cinema & Action';
    case 'image':
      return 'AI Images & Visuals';
  }
}

function renderCreationGenreIcon(
  categoryKey: Exclude<ProofCreationCategoryKey, 'all'>
) {
  switch (categoryKey) {
    case 'horror':
      return <Flame className="w-4 h-4" aria-hidden="true" />;
    case 'advertisement':
      return <Megaphone className="w-4 h-4" aria-hidden="true" />;
    case 'animation':
      return <Sparkles className="w-4 h-4" aria-hidden="true" />;
    case 'image':
      return <ImageIcon className="w-4 h-4" aria-hidden="true" />;
    case 'video':
    default:
      return <Clapperboard className="w-4 h-4" aria-hidden="true" />;
  }
}

function buildShuffledQueue(
  slotIds: string[],
  avoidFirstId: string | null
): string[] {
  const unique = Array.from(new Set(slotIds));
  for (let i = unique.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = unique[i];
    unique[i] = unique[j];
    unique[j] = tmp;
  }
  if (unique.length > 1 && avoidFirstId && unique[0] === avoidFirstId) {
    const swapIdx = 1 + Math.floor(Math.random() * (unique.length - 1));
    const tmp = unique[0];
    unique[0] = unique[swapIdx];
    unique[swapIdx] = tmp;
  }
  return unique;
}

interface CreationShowcaseCardProps {
  instanceId: string;
  slotId: string;
  assignment?: SectionAssignmentRecord | null;
  categoryKey: Exclude<ProofCreationCategoryKey, 'all'>;
  categoryLabel: string;
  title: string;
  hasCustomTitle?: boolean;
  summary: string;
  useCases: string;
  placeholderNote: string;
  className?: string;
  suspendPlayback?: boolean;
  isFeaturedAudio?: boolean;
  onToggleFeaturedAudio?: (
    instanceId: string,
    slotId: string,
    currentlyFeatured: boolean
  ) => void;
  onFeaturedSoundStateChange?: (
    instanceId: string,
    state: { isMuted: boolean; needsInteraction: boolean }
  ) => void;
  onMediaFailed?: (slotId: string) => void;
  onOpenLightbox: (item: LightboxMediaItem) => void;
}

const CreationShowcaseCard: React.FC<CreationShowcaseCardProps> = ({
  instanceId,
  slotId,
  assignment,
  categoryKey,
  categoryLabel,
  title,
  hasCustomTitle = false,
  summary,
  useCases,
  placeholderNote,
  className = '',
  suspendPlayback = false,
  isFeaturedAudio = false,
  onToggleFeaturedAudio,
  onFeaturedSoundStateChange,
  onMediaFailed,
  onOpenLightbox,
}) => {
  const [candidateIndex, setCandidateIndex] = useState(0);
  const [mediaLoadError, setMediaLoadError] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    setCandidateIndex(0);
    setMediaLoadError(false);
  }, [assignment?.secureUrl, assignment?.resourceType]);

  const live = hasActiveMedia(assignment) && !mediaLoadError;
  const isVideo = Boolean(live && assignment?.resourceType === 'video');
  const isMuted = !isFeaturedAudio;

  const mediaCandidates = useMemo(
    () =>
      live && assignment
        ? buildMediaCandidateUrls(assignment, {
            primaryWidth: isVideo ? 640 : 800,
            fallbackWidths: isVideo ? [960, 720] : [560, 480],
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
          widths: [360, 560, 800],
          sizes: '(max-width: 640px) 78vw, 410px',
        })
      : null;
  const posterCandidates = useMemo(
    () =>
      isVideo && assignment
        ? buildPosterCandidateUrls(assignment, null, 640)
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
  const displayTitle = hasCustomTitle
    ? title
    : resolveCleanDisplayTitle(live ? assignment?.assetTitle : undefined, title);
  const hasLiveVisual = Boolean(live && optimizedUrl);
  const presentation = resolveSlotPresentation(assignment, {
    focalPosition: 'center',
    objectFit: 'contain',
    altText: displayTitle,
  });

  const handleCandidateError = () => {
    if (candidateIndex + 1 < mediaCandidates.length) {
      setCandidateIndex((idx) => idx + 1);
      return;
    }
    setMediaLoadError(true);
    onMediaFailed?.(slotId);
  };

  const handleToggleMute = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    const el = videoRef.current;
    if (el) {
      if (isFeaturedAudio) {
        el.muted = true;
      } else {
        el.muted = false;
        el.volume = 1;
        el.play().catch(() => {});
      }
    }
    onToggleFeaturedAudio?.(instanceId, slotId, isFeaturedAudio);
  };

  return (
    <article
      data-slot-id={slotId}
      data-showcase-instance-id={instanceId}
      data-has-video={hasLiveVisual && isVideo ? 'true' : 'false'}
      data-featured-audio={hasLiveVisual && isVideo && isFeaturedAudio ? 'true' : 'false'}
      data-media-state={hasLiveVisual ? 'live-cloudinary' : 'awaiting-upload'}
      data-has-background-media={hasLiveVisual ? 'true' : 'false'}
      className={`group relative overflow-hidden rounded-2xl aspect-[16/10] sm:aspect-[16/9] flex flex-col justify-between select-none transition-all duration-300 ${
        hasLiveVisual
          ? isFeaturedAudio && isVideo
            ? 'bg-[#121622] ring-2 ring-[#C8F542] shadow-[0_12px_34px_rgba(200,245,66,0.28)]'
            : 'bg-[#121622]'
          : 'bg-[#F7F7F4] border border-[#151515]/10'
      } ${className}`}
    >
      {hasLiveVisual && optimizedUrl ? (
        isVideo ? (
          <ViewportVideo
            key={optimizedUrl}
            videoRef={videoRef}
            src={optimizedUrl}
            posterUrl={posterUrl || undefined}
            alt={presentation.altText}
            muted={isMuted}
            preferUnmuted={isFeaturedAudio}
            loop
            autoPlay
            disabled={suspendPlayback}
            priority={isFeaturedAudio ? 'high' : 'low'}
            rootMargin="40px 20px 40px 20px"
            className="absolute inset-0 h-full w-full"
            mediaClassName={`h-full w-full ${presentation.fitClass} ${presentation.focalClass}`}
            onSoundStateChange={(state) => {
              if (isFeaturedAudio) {
                onFeaturedSoundStateChange?.(instanceId, state);
              }
            }}
            onError={handleCandidateError}
          />
        ) : (
          <img
            src={responsiveImage?.src || optimizedUrl}
            srcSet={responsiveImage?.srcSet}
            sizes={responsiveImage?.sizes}
            alt={presentation.altText}
            width={800}
            height={450}
            referrerPolicy="no-referrer"
            loading="lazy"
            decoding="async"
            onError={handleCandidateError}
            className={`absolute inset-0 h-full w-full ${presentation.fitClass} ${presentation.focalClass}`}
          />
        )
      ) : (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full overflow-hidden bg-[#F7F7F4]"
        >
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_86%_16%,rgba(200,245,66,0.34),transparent_52%)]" />
          <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(21,21,21,0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(21,21,21,0.04)_1px,transparent_1px)] bg-[size:32px_32px]" />
        </div>
      )}

      {hasLiveVisual && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/55 via-transparent to-black/15"
        />
      )}

      <div className="relative z-10 flex items-center justify-between gap-2 p-3.5 sm:p-4">
        <span
          className={`inline-flex items-center gap-1.5 text-[11px] font-mono-num font-bold uppercase tracking-[0.12em] min-w-0 truncate ${
            hasLiveVisual
              ? 'text-[#C8F542] [text-shadow:0_1px_8px_rgba(0,0,0,0.85)]'
              : 'text-[#151515]'
          }`}
        >
          {renderCreationGenreIcon(categoryKey)}
          <span className="truncate">{categoryLabel}</span>
        </span>

        <div className="flex items-center gap-2 shrink-0">
          {hasLiveVisual && isVideo && (
            <button
              type="button"
              data-sound-toggle="true"
              onClick={handleToggleMute}
              aria-label={
                isMuted
                  ? `Unmute ${displayTitle} video`
                  : `Mute ${displayTitle} video`
              }
              aria-pressed={!isMuted}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F542] ${
                isFeaturedAudio
                  ? 'bg-[#C8F542] text-[#101323] hover:bg-[#d4f862]'
                  : 'bg-black/60 text-white hover:bg-black/80'
              }`}
            >
              {isMuted ? (
                <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          )}

          {hasLiveVisual && isVideo ? (
            <button
              type="button"
              onClick={() =>
                onOpenLightbox({
                  url: fullUrl || optimizedUrl,
                  title: displayTitle,
                  caption: categoryLabel,
                  resourceType: 'video',
                })
              }
              aria-label={`Watch ${displayTitle} in full screen`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-[#C8F542] hover:bg-black/85 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F542]"
            >
              <Expand className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          ) : !hasLiveVisual ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-mono-num uppercase tracking-wider text-[#555555] shrink-0">
              <Play
                className="w-2.5 h-2.5 fill-current text-[#151515]"
                aria-hidden="true"
              />
              <span>16:9</span>
            </span>
          ) : null}
        </div>
      </div>

      {!hasLiveVisual && (
        <div className="relative z-10 mt-auto p-5 sm:p-6 pt-8 flex flex-col gap-1.5 sm:gap-2 text-left">
          <span
            aria-hidden="true"
            className="inline-block h-[3px] w-7 rounded-full bg-[#C8F542]"
          />

          <h3 className="text-lg sm:text-xl lg:text-[22px] font-extrabold tracking-[-0.015em] leading-[1.2] text-balance text-[#151515]">
            {title}
          </h3>

          <p className="text-xs sm:text-sm leading-relaxed line-clamp-2 max-w-md text-[#555555]">
            {summary}
          </p>

          <p className="pt-1 text-[11px] font-mono-num truncate text-[#555555]/85">
            {useCases || placeholderNote}
          </p>
        </div>
      )}
    </article>
  );
};

interface FeaturedCharactersSpotlightProps {
  assignment?: SectionAssignmentRecord | null;
  copy?: {
    tag: string;
    title: string;
    caption: string;
  };
  onOpenLightbox: (item: LightboxMediaItem) => void;
}

const FeaturedCharactersSpotlight: React.FC<FeaturedCharactersSpotlightProps> = ({
  assignment,
  copy,
}) => {
  const [candidateIndex, setCandidateIndex] = useState(0);
  const [mediaLoadError, setMediaLoadError] = useState(false);

  useEffect(() => {
    setCandidateIndex(0);
    setMediaLoadError(false);
  }, [assignment?.secureUrl, assignment?.resourceType]);

  const live = hasActiveMedia(assignment) && !mediaLoadError;
  const isVideo = Boolean(live && assignment?.resourceType === 'video');
  const mediaCandidates = useMemo(
    () =>
      live && assignment
        ? buildMediaCandidateUrls(assignment, {
            primaryWidth: isVideo ? 1080 : 1440,
            fallbackWidths: isVideo ? [960, 720] : [1080, 800],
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
          widths: [480, 900, 1440],
          sizes: '(max-width: 768px) 94vw, 1080px',
        })
      : null;
  const posterCandidates = useMemo(
    () =>
      isVideo && assignment
        ? buildPosterCandidateUrls(assignment, null, 960)
        : [],
    [isVideo, assignment]
  );
  const posterUrl = posterCandidates[0] || '';
  const presentation = resolveSlotPresentation(assignment, {
    focalPosition: 'center',
    objectFit: 'contain',
    altText:
      copy?.title?.trim() ||
      assignment?.assetTitle?.trim() ||
      'Characters and animation showcase image',
  });

  const handleCandidateError = () => {
    if (candidateIndex + 1 < mediaCandidates.length) {
      setCandidateIndex((idx) => idx + 1);
      return;
    }
    setMediaLoadError(true);
  };

  const tagText = copy?.tag?.trim();
  const titleText = copy?.title?.trim();
  const captionText = copy?.caption?.trim();

  return (
    <div
      id="showcase-characters-image-section"
      data-slot-id="showcase-characters-feature-image"
      data-media-state={live && optimizedUrl ? 'live-cloudinary' : 'awaiting-upload'}
      className="mt-8 sm:mt-10"
    >
      <div className="overflow-hidden rounded-2xl border border-[#151515]/12 bg-[#F7F7F4]">
        {live && optimizedUrl ? (
          <div className="relative w-full bg-[#101323]">
            {isVideo ? (
              <div className="relative aspect-video w-full">
                <ViewportVideo
                  key={optimizedUrl}
                  src={optimizedUrl}
                  posterUrl={posterUrl || undefined}
                  alt={presentation.altText}
                  controls
                  autoPlay={false}
                  muted
                  priority="low"
                  className="h-full w-full"
                  mediaClassName={`h-full w-full ${presentation.fitClass} ${presentation.focalClass}`}
                  onError={handleCandidateError}
                />
              </div>
            ) : (
              <div className="w-full bg-[#101323]">
                <img
                  src={responsiveImage?.src || optimizedUrl}
                  srcSet={responsiveImage?.srcSet}
                  sizes={responsiveImage?.sizes}
                  alt={presentation.altText}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  decoding="async"
                  onError={handleCandidateError}
                  className={`block w-full h-auto ${presentation.fitClass} ${presentation.focalClass}`}
                />
              </div>
            )}
          </div>
        ) : (
          <div className="relative flex flex-col items-center justify-center px-6 py-10 sm:py-14 text-center">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_85%_20%,rgba(200,245,66,0.28),transparent_55%)]"
            />
            <div className="relative z-10 flex h-11 w-11 items-center justify-center rounded-xl border border-[#151515]/15 bg-white text-[#151515]">
              <ImageIcon className="w-5 h-5" aria-hidden="true" />
            </div>
            <p className="relative z-10 mt-3 text-sm sm:text-base font-bold text-[#151515]">
              {titleText || 'Characters & Animation Spotlight Image'}
            </p>
            <p className="relative z-10 mt-1 max-w-md text-xs sm:text-sm text-[#555555]">
              Upload or select an image in Admin Dashboard under Showcase &amp; Proofs to display it directly below &ldquo;04 · Characters &amp; Animation&rdquo;.
            </p>
          </div>
        )}

        {(tagText || titleText || captionText) && live && optimizedUrl && (
          <div className="border-t border-[#151515]/10 bg-white px-5 py-4 sm:px-6 sm:py-5">
            {tagText && (
              <p className="text-[11px] font-mono-num font-bold uppercase tracking-[0.16em] text-[#555555]">
                {tagText}
              </p>
            )}
            {titleText && (
              <h3 className="mt-1 text-base sm:text-lg font-extrabold text-[#151515] leading-snug">
                {titleText}
              </h3>
            )}
            {captionText && (
              <p className="mt-1 text-xs sm:text-sm text-[#555555] leading-relaxed">
                {captionText}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export const AiVisualShowcaseSection: React.FC<AiVisualShowcaseSectionProps> =
  React.memo(({
    assignments,
    dynamicCreationRecords,
    copy = DEFAULT_AI_CREATIONS_COPY,
    sectionConfig,
    topBlocks,
    bottomBlocks,
  }) => {
    const sectionRef = useRef<HTMLElement | null>(null);
    const marqueeContainerRef = useRef<HTMLDivElement | null>(null);
    const shuffleQueueRef = useRef<string[]>([]);
    const lastFeaturedSlotRef = useRef<string | null>(null);

    const [lightbox, setLightbox] = useState<LightboxMediaItem | null>(null);
    const [heldMarqueeRow, setHeldMarqueeRow] = useState<'top' | 'bottom' | null>(
      null
    );
    const [isSectionInView, setIsSectionInView] = useState(false);
    const [isDocVisible, setIsDocVisible] = useState(() =>
      typeof document === 'undefined' ? true : document.visibilityState !== 'hidden'
    );
    const [userMutedShowcase, setUserMutedShowcase] = useState(false);
    const [audioNeedsGesture, setAudioNeedsGesture] = useState(false);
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
    const [featuredSelection, setFeaturedSelection] = useState<{
      instanceId: string;
      slotId: string;
    } | null>(null);

    const { hidden, isPaletteCustom, paletteStyle, paddingClass } =
      getBuiltInSectionStyling(sectionConfig);

    const rawCreationItems = useMemo(
      () => [
        ...copy.slots
          .filter((slot) => assignments[slot.slotId]?.visible !== false)
          .map((slot) => ({
            key: slot.id,
            slotId: slot.slotId,
            assignment: assignments[slot.slotId],
            categoryKey: slot.categoryKey,
            categoryLabel: slot.categoryLabel,
            title: slot.label,
            hasCustomTitle: slot.hasCustomLabel,
            summary: slot.summary,
            useCases: slot.useCases,
            placeholderNote: slot.spec,
          })),
        ...dynamicCreationRecords.map((rec) => {
          const inferredKey = inferCreationCategoryKey(rec);
          return {
            key: rec.slotId,
            slotId: rec.slotId,
            assignment: rec,
            categoryKey: inferredKey,
            categoryLabel: getCategoryDisplayLabel(inferredKey),
            title: resolveCleanDisplayTitle(
              rec.assetTitle,
              getCategoryDisplayLabel(inferredKey)
            ),
            hasCustomTitle: Boolean(rec.assetTitle && rec.assetTitle.trim()),
            summary:
              'Additional AI showcase visual published directly from the Weekly AI Tools library.',
            useCases: 'AI visual showcase · Full-size preview',
            placeholderNote: 'Genuine AI creation showcase',
          };
        }),
      ],
      [copy.slots, assignments, dynamicCreationRecords]
    );

    const horizontalCreationItems = useMemo(
      () => filterDisplayableProofItems(rawCreationItems, failedSlotIds),
      [rawCreationItems, failedSlotIds]
    );

    const { topRow: topCreationRow, bottomRow: bottomCreationRow } = useMemo(
      () => buildDualMarqueeRows(horizontalCreationItems, 4),
      [horizontalCreationItems]
    );

    const liveVideoSlotIds = useMemo(
      () =>
        Array.from(
          new Set(
            horizontalCreationItems
              .filter(
                (item) =>
                  hasActiveMedia(item.assignment) &&
                  item.assignment.resourceType === 'video'
              )
              .map((item) => item.slotId)
          )
        ),
      [horizontalCreationItems]
    );

    // Observe when visitor is actively viewing Section 2 (#ai-visual-showcase)
    useEffect(() => {
      const node = sectionRef.current;
      if (!node) return;

      if (typeof IntersectionObserver === 'undefined') {
        setIsSectionInView(true);
        return;
      }

      const observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (entry) {
            setIsSectionInView(entry.isIntersecting);
          }
        },
        {
          threshold: [0.15, 0.25],
        }
      );

      observer.observe(node);
      return () => observer.disconnect();
    }, []);

    useEffect(() => {
      if (typeof document === 'undefined') return;
      const handleVisibility = () => {
        setIsDocVisible(document.visibilityState !== 'hidden');
      };
      document.addEventListener('visibilitychange', handleVisibility);
      return () =>
        document.removeEventListener('visibilitychange', handleVisibility);
    }, []);

    const isShowcaseActive = Boolean(
      isSectionInView &&
        isDocVisible &&
        !lightbox &&
        !userMutedShowcase &&
        !hidden.has('marqueeGallery') &&
        liveVideoSlotIds.length > 0
    );

    const pickNextFeaturedInstance = useCallback(
      (avoidCurrent: boolean) => {
        if (liveVideoSlotIds.length === 0) {
          setFeaturedSelection(null);
          return;
        }

        const container = marqueeContainerRef.current;
        if (!container) {
          return;
        }

        const containerRect = container.getBoundingClientRect();
        const containerCenter = (containerRect.left + containerRect.right) / 2;

        const videoNodes = Array.from(
          container.querySelectorAll<HTMLElement>(
            '[data-showcase-instance-id][data-has-video="true"]'
          )
        );

        const visibleBySlot = new Map<
          string,
          Array<{ instanceId: string; distance: number }>
        >();
        const allBySlot = new Map<string, string[]>();

        for (const el of videoNodes) {
          const instanceId = el.getAttribute('data-showcase-instance-id');
          const slotId = el.getAttribute('data-slot-id');
          if (!instanceId || !slotId) continue;

          const existingAll = allBySlot.get(slotId) || [];
          existingAll.push(instanceId);
          allBySlot.set(slotId, existingAll);

          const rect = el.getBoundingClientRect();
          const isHorizontallyVisible =
            rect.right > containerRect.left + 20 &&
            rect.left < containerRect.right - 20;

          if (isHorizontallyVisible) {
            const cardCenter = (rect.left + rect.right) / 2;
            const list = visibleBySlot.get(slotId) || [];
            list.push({
              instanceId,
              distance: Math.abs(cardCenter - containerCenter),
            });
            visibleBySlot.set(slotId, list);
          }
        }

        // Refill shuffled queue when empty or stale
        const liveSet = new Set(liveVideoSlotIds);
        shuffleQueueRef.current = shuffleQueueRef.current.filter((id) =>
          liveSet.has(id)
        );
        if (shuffleQueueRef.current.length === 0) {
          shuffleQueueRef.current = buildShuffledQueue(
            liveVideoSlotIds,
            avoidCurrent ? lastFeaturedSlotRef.current : null
          );
        }

        // Pick next shuffled slotId that currently has a card gliding inside the viewport
        let chosenSlotId: string | undefined;
        let queueIdx = shuffleQueueRef.current.findIndex(
          (id) =>
            visibleBySlot.has(id) &&
            (!avoidCurrent ||
              liveVideoSlotIds.length <= 1 ||
              id !== lastFeaturedSlotRef.current)
        );

        if (queueIdx === -1) {
          shuffleQueueRef.current = buildShuffledQueue(
            liveVideoSlotIds,
            avoidCurrent ? lastFeaturedSlotRef.current : null
          );
          queueIdx = shuffleQueueRef.current.findIndex((id) =>
            visibleBySlot.has(id)
          );
        }

        if (queueIdx >= 0) {
          chosenSlotId = shuffleQueueRef.current.splice(queueIdx, 1)[0];
        } else {
          chosenSlotId = shuffleQueueRef.current.shift() || liveVideoSlotIds[0];
        }

        if (!chosenSlotId) return;

        const visibleCandidates = visibleBySlot.get(chosenSlotId);
        let chosenInstanceId: string | undefined;
        if (visibleCandidates && visibleCandidates.length > 0) {
          visibleCandidates.sort((a, b) => a.distance - b.distance);
          chosenInstanceId = visibleCandidates[0].instanceId;
        } else {
          const fallbackInstances = allBySlot.get(chosenSlotId);
          chosenInstanceId = fallbackInstances?.[0];
        }

        if (chosenInstanceId) {
          lastFeaturedSlotRef.current = chosenSlotId;
          setFeaturedSelection({
            instanceId: chosenInstanceId,
            slotId: chosenSlotId,
          });
        }
      },
      [liveVideoSlotIds]
    );

    // Notify Hero MediaContainer to yield audio whenever Section 2 showcase audio is active
    useEffect(() => {
      if (typeof window === 'undefined') return;
      window.dispatchEvent(
        new CustomEvent('weekly-ai-tools-showcase-audio-active', {
          detail: Boolean(isShowcaseActive),
        })
      );
      return () => {
        window.dispatchEvent(
          new CustomEvent('weekly-ai-tools-showcase-audio-active', {
            detail: false,
          })
        );
      };
    }, [isShowcaseActive]);

    // Auto-select & shuffle which scrolling video is unmuted while Section 2 is viewed
    useEffect(() => {
      if (!isShowcaseActive) {
        setFeaturedSelection(null);
        setAudioNeedsGesture(false);
        return;
      }

      const initTimer = window.setTimeout(() => {
        pickNextFeaturedInstance(false);
      }, 60);

      const shuffleTimer = window.setInterval(() => {
        pickNextFeaturedInstance(true);
      }, FEATURE_AUDIO_SHUFFLE_INTERVAL_MS);

      return () => {
        window.clearTimeout(initTimer);
        window.clearInterval(shuffleTimer);
      };
    }, [isShowcaseActive, pickNextFeaturedInstance]);

    // Hand off sound automatically when the currently speaking video scrolls out of view
    useEffect(() => {
      if (!isShowcaseActive || !featuredSelection) return;

      const boundsInterval = window.setInterval(() => {
        const container = marqueeContainerRef.current;
        if (!container) return;
        const activeCard = container.querySelector<HTMLElement>(
          `[data-showcase-instance-id="${featuredSelection.instanceId}"]`
        );
        if (!activeCard) {
          pickNextFeaturedInstance(true);
          return;
        }
        const cRect = container.getBoundingClientRect();
        const r = activeCard.getBoundingClientRect();
        if (r.right <= cRect.left + 12 || r.left >= cRect.right - 12) {
          pickNextFeaturedInstance(true);
        }
      }, FEATURE_AUDIO_BOUNDS_CHECK_MS);

      return () => window.clearInterval(boundsInterval);
    }, [isShowcaseActive, featuredSelection, pickNextFeaturedInstance]);

    const handleToggleFeaturedAudio = useCallback(
      (instanceId: string, slotId: string, currentlyFeatured: boolean) => {
        if (currentlyFeatured) {
          setUserMutedShowcase(true);
          setFeaturedSelection(null);
          setAudioNeedsGesture(false);
        } else {
          setUserMutedShowcase(false);
          setAudioNeedsGesture(false);
          lastFeaturedSlotRef.current = slotId;
          setFeaturedSelection({ instanceId, slotId });
        }
      },
      []
    );

    const handleFeaturedSoundStateChange = useCallback(
      (
        instanceId: string,
        state: { isMuted: boolean; needsInteraction: boolean }
      ) => {
        setFeaturedSelection((curr) => {
          if (!curr || curr.instanceId !== instanceId) return curr;
          setAudioNeedsGesture(state.needsInteraction);
          return curr;
        });
      },
      []
    );

    const charactersFeatureAssignment =
      assignments['showcase-characters-feature-image'];
    const showCharactersFeatureImage =
      !hidden.has('charactersFeatureImage') &&
      charactersFeatureAssignment?.visible !== false;

    return (
      <section
        ref={sectionRef}
        id="ai-visual-showcase"
        data-section-id="ai-visual-showcase"
        data-palette-custom={isPaletteCustom ? 'true' : undefined}
        style={paletteStyle as React.CSSProperties | undefined}
        className={`scroll-mt-16 sm:scroll-mt-20 py-16 sm:py-24 bg-white text-[#151515] border-b border-[#151515]/10 ${paddingClass}`}
      >
        {topBlocks && (
          <div className="mx-auto max-w-6xl px-4 sm:px-8 lg:px-10 mb-8 sm:mb-10">
            {topBlocks}
          </div>
        )}
        <div className="mx-auto max-w-6xl px-4 sm:px-8 lg:px-10">
          {!hidden.has('header') && (
            <div className="flex flex-col items-center gap-5">
              <EditorialSalesText
                kicker={copy.areaTag}
                headline={copy.title}
                headlineEmphasis={AI_SHOWCASE_EDITORIAL_PRESET.headlineEmphasis}
                paragraphs={[copy.leadLine, copy.description]}
                emphasisRules={AI_SHOWCASE_EDITORIAL_PRESET.emphasisRules}
                curatedOverrides={
                  AI_SHOWCASE_EDITORIAL_PRESET.curatedOverrides
                }
                theme="light"
                scale="section"
                statementSize="md"
                align="center"
                idPrefix="showcase-intro"
              />

              {liveVideoSlotIds.length > 0 &&
                audioNeedsGesture &&
                !userMutedShowcase && (
                  <button
                    type="button"
                    data-testid="showcase-unlock-sound-btn"
                    onClick={() => {
                      setUserMutedShowcase(false);
                      setAudioNeedsGesture(false);
                      pickNextFeaturedInstance(false);
                    }}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#151515]/20 bg-[#F7F7F4] px-4 py-2 text-xs font-bold text-[#151515] hover:border-[#151515]/45 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Volume2
                      className="w-4 h-4 text-[#151515]"
                      aria-hidden="true"
                    />
                    <span>Tap for Featured Sound</span>
                  </button>
                )}
            </div>
          )}

          {!hidden.has('marqueeGallery') && (
            <div
              ref={marqueeContainerRef}
              data-horizontal-carousel="ai-creations"
              className="mt-8 sm:mt-10 relative space-y-4 sm:space-y-5 overflow-hidden select-none"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none hidden sm:block absolute inset-y-0 left-0 z-20 w-8 lg:w-12 bg-gradient-to-r from-white to-transparent"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none hidden sm:block absolute inset-y-0 right-0 z-20 w-8 lg:w-12 bg-gradient-to-l from-white to-transparent"
              />

              <div
                data-marquee-row="top"
                data-marquee-direction="right"
                data-paused={
                  Boolean(lightbox) || heldMarqueeRow === 'top' ? 'true' : 'false'
                }
                onPointerDown={() => setHeldMarqueeRow('top')}
                onPointerUp={() => setHeldMarqueeRow(null)}
                onPointerCancel={() => setHeldMarqueeRow(null)}
                onPointerLeave={() =>
                  setHeldMarqueeRow((curr) => (curr === 'top' ? null : curr))
                }
                className="ai-marquee-row overflow-hidden motion-reduce:overflow-x-auto"
              >
                <div className="ai-marquee-track-right flex w-max items-stretch">
                  {[0, 1].map((copyIndex) => (
                    <div
                      key={`top-copy-${copyIndex}`}
                      aria-hidden={copyIndex === 1 ? true : undefined}
                      className="flex shrink-0 items-stretch"
                    >
                      {topCreationRow.map((item, idx) => {
                        const instanceId = `top-${copyIndex}-${item.slotId}-${idx}`;
                        return (
                          <CreationShowcaseCard
                            key={`top-${copyIndex}-${item.key}-${idx}`}
                            instanceId={instanceId}
                            slotId={item.slotId}
                            assignment={item.assignment}
                            categoryKey={item.categoryKey}
                            categoryLabel={item.categoryLabel}
                            title={item.title}
                            hasCustomTitle={item.hasCustomTitle}
                            summary={item.summary}
                            useCases={item.useCases}
                            placeholderNote={item.placeholderNote}
                            suspendPlayback={Boolean(lightbox)}
                            isFeaturedAudio={
                              isShowcaseActive &&
                              featuredSelection?.instanceId === instanceId
                            }
                            onToggleFeaturedAudio={handleToggleFeaturedAudio}
                            onFeaturedSoundStateChange={
                              handleFeaturedSoundStateChange
                            }
                            onMediaFailed={handleMediaFailed}
                            className="mr-4 sm:mr-5 lg:mr-6 w-[78vw] sm:w-[340px] lg:w-[380px] xl:w-[410px] shrink-0"
                            onOpenLightbox={setLightbox}
                          />
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>

              <div
                data-marquee-row="bottom"
                data-marquee-direction="left"
                data-paused={
                  Boolean(lightbox) || heldMarqueeRow === 'bottom'
                    ? 'true'
                    : 'false'
                }
                onPointerDown={() => setHeldMarqueeRow('bottom')}
                onPointerUp={() => setHeldMarqueeRow(null)}
                onPointerCancel={() => setHeldMarqueeRow(null)}
                onPointerLeave={() =>
                  setHeldMarqueeRow((curr) => (curr === 'bottom' ? null : curr))
                }
                className="ai-marquee-row overflow-hidden motion-reduce:overflow-x-auto"
              >
                <div className="ai-marquee-track-left flex w-max items-stretch">
                  {[0, 1].map((copyIndex) => (
                    <div
                      key={`bottom-copy-${copyIndex}`}
                      aria-hidden={copyIndex === 1 ? true : undefined}
                      className="flex shrink-0 items-stretch"
                    >
                      {bottomCreationRow.map((item, idx) => {
                        const instanceId = `bottom-${copyIndex}-${item.slotId}-${idx}`;
                        return (
                          <CreationShowcaseCard
                            key={`bottom-${copyIndex}-${item.key}-${idx}`}
                            instanceId={instanceId}
                            slotId={item.slotId}
                            assignment={item.assignment}
                            categoryKey={item.categoryKey}
                            categoryLabel={item.categoryLabel}
                            title={item.title}
                            hasCustomTitle={item.hasCustomTitle}
                            summary={item.summary}
                            useCases={item.useCases}
                            placeholderNote={item.placeholderNote}
                            suspendPlayback={Boolean(lightbox)}
                            isFeaturedAudio={
                              isShowcaseActive &&
                              featuredSelection?.instanceId === instanceId
                            }
                            onToggleFeaturedAudio={handleToggleFeaturedAudio}
                            onFeaturedSoundStateChange={
                              handleFeaturedSoundStateChange
                            }
                            onMediaFailed={handleMediaFailed}
                            className="mr-4 sm:mr-5 lg:mr-6 w-[78vw] sm:w-[340px] lg:w-[380px] xl:w-[410px] shrink-0"
                            onOpenLightbox={setLightbox}
                          />
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {!hidden.has('pillars') && (
            <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 border-t border-[#151515]/10 pt-7">
              {PROOF_CREATION_CAPABILITY_PILLARS.map((pillar) => (
                <div key={pillar.code} className="space-y-1">
                  <p className="text-xs font-mono-num font-bold text-[#151515]">
                    {pillar.code} · {pillar.title}
                  </p>
                  <p className="text-xs text-[#555555] leading-relaxed">
                    {pillar.detail}
                  </p>
                </div>
              ))}
            </div>
          )}

          {showCharactersFeatureImage && (
            <FeaturedCharactersSpotlight
              assignment={charactersFeatureAssignment}
              copy={copy.charactersAfterImage}
              onOpenLightbox={setLightbox}
            />
          )}

          {!hidden.has('footnoteLink') && (
            <div className="mt-8 pt-6 border-t border-[#151515]/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <p className="text-xs sm:text-sm text-[#555555] leading-relaxed max-w-2xl">
                {copy.stageFootNote}
              </p>
              <a
                href="#the-problem"
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#151515] hover:text-[#444444] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#151515] rounded"
              >
                <span>Why Most People Struggle First</span>
                <ArrowDownRight className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>
          )}
        </div>

        {bottomBlocks && (
          <div className="mx-auto max-w-6xl px-4 sm:px-8 lg:px-10 mt-10 sm:mt-12">
            {bottomBlocks}
          </div>
        )}

        <MediaLightboxModal item={lightbox} onClose={() => setLightbox(null)} />
      </section>
    );
  });

AiVisualShowcaseSection.displayName = 'AiVisualShowcaseSection';
export default AiVisualShowcaseSection;
