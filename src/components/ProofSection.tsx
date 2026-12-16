import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDownRight,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Expand,
  Flame,
  Image as ImageIcon,
  Megaphone,
  MessageSquare,
  Play,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  PROOF_AREAS,
  ProofCreationCategoryKey,
} from '../data/landingContent';
import {
  SectionAssignmentRecord,
  getOptimizedCloudinaryUrl,
  getCloudinaryResponsiveImageAttrs,
  getCloudinaryVideoPosterUrl,
} from '../utils/mediaLibrary';
import { resolveSlotPresentation } from '../utils/websiteMediaManager';
import { buildDualMarqueeRows } from '../utils/creationMarquee';
import {
  resolveLandingCopy,
  type ResolvedLandingCopy,
} from '../utils/landingCopy';
import { ViewportVideo, useMediaQuery } from './ViewportVideo';

export interface ProofSectionProps {
  assignments: Record<string, SectionAssignmentRecord>;
  dynamicFeedbackRecords: SectionAssignmentRecord[];
  dynamicCreationRecords: SectionAssignmentRecord[];
  dynamicScreenshotRecords: SectionAssignmentRecord[];
  whatsAppUrl: string;
  formattedActivePrice: string;
  onInitiateCheckout?: (source: string) => void;
  copy?: ResolvedLandingCopy['proof'];
}

const DEFAULT_PROOF_COPY = resolveLandingCopy().proof;

interface LightboxState {
  url: string;
  title: string;
  caption?: string;
  resourceType?: 'image' | 'video';
}

interface RevealBlockProps {
  children: React.ReactNode;
  delayMs?: number;
  className?: string;
}

const ProofRevealBlock: React.FC<RevealBlockProps> = ({
  children,
  delayMs = 0,
  className = '',
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setVisible(true);
      return;
    }

    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const rect = node.getBoundingClientRect();
    if (rect.top < window.innerHeight + 80 && rect.bottom > -80) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.unobserve(entry.target);
          }
        });
      },
      {
        threshold: 0.01,
        rootMargin: '80px 0px 80px 0px',
      }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      data-revealed={visible ? 'true' : 'false'}
      style={{ transitionDelay: visible ? `${delayMs}ms` : '0ms' }}
      className={`solution-reveal ${
        visible ? 'solution-reveal-visible' : ''
      } ${className}`}
    >
      {children}
    </div>
  );
};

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
  // Ignore auto-generated phone or camera numeric filenames (e.g., "1002412770", "IMG_20250101_123456")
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
  const haystack = `${record.slotLabel} ${record.assetTitle} ${record.recommendedCategory}`.toLowerCase();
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

interface FeedbackCardProps {
  slotId: string;
  assignment?: SectionAssignmentRecord | null;
  title: string;
  placeholderNote: string;
  featured?: boolean;
  onOpenLightbox: (item: LightboxState) => void;
}

const FeedbackScreenshotCard: React.FC<FeedbackCardProps> = ({
  slotId,
  assignment,
  title,
  placeholderNote,
  featured = false,
  onOpenLightbox,
}) => {
  const [mediaLoadError, setMediaLoadError] = useState(false);

  useEffect(() => {
    setMediaLoadError(false);
  }, [assignment?.secureUrl, assignment?.resourceType]);

  const live = hasActiveMedia(assignment) && !mediaLoadError;

  const aspectClass = featured
    ? 'aspect-[16/10] sm:aspect-[16/9]'
    : 'aspect-[4/3]';

  if (live && assignment) {
    const isVideo = assignment.resourceType === 'video';
    const optimizedUrl = getOptimizedCloudinaryUrl(assignment.secureUrl, {
      width: isVideo ? 720 : featured ? 1280 : 800,
      quality: isVideo ? 'auto:eco' : 'auto',
      resourceType: isVideo ? 'video' : 'image',
    });
    const responsiveImage = !isVideo
      ? getCloudinaryResponsiveImageAttrs(assignment.secureUrl, {
          widths: featured ? [480, 800, 1280] : [360, 640, 900],
          sizes: featured
            ? '(max-width: 640px) 84vw, 92vw'
            : '(max-width: 640px) 84vw, 31vw',
        })
      : null;
    const videoPosterUrl = isVideo
      ? assignment.posterUrl
        ? getOptimizedCloudinaryUrl(assignment.posterUrl, { width: 720 })
        : getCloudinaryVideoPosterUrl(assignment.secureUrl, { width: 720 })
      : '';
    const fullUrl = getOptimizedCloudinaryUrl(assignment.secureUrl, {
      width: 2000,
    });
    const displayTitle = resolveCleanDisplayTitle(assignment.assetTitle, title);
    const presentation = resolveSlotPresentation(assignment, {
      focalPosition: 'center',
      objectFit: 'cover',
      altText: displayTitle,
    });

    if (optimizedUrl) {
      return (
        <figure
          data-slot-id={slotId}
          data-media-state="live-cloudinary"
          className={`group overflow-hidden rounded-[22px] bg-white border border-[#151515]/10 shadow-[0_1px_2px_rgba(21,21,21,0.04),0_14px_34px_rgba(21,21,21,0.06)] hover:border-[#151515]/25 transition-all duration-300 flex flex-col ${
            featured ? 'p-2.5 sm:p-3.5' : 'p-2'
          }`}
        >
          <div
            className={`relative w-full overflow-hidden rounded-[16px] bg-[#101114] ${aspectClass}`}
          >
            {isVideo ? (
              <video
                src={optimizedUrl}
                poster={videoPosterUrl || undefined}
                controls
                playsInline
                preload="none"
                onError={() => setMediaLoadError(true)}
                className={`block h-full w-full ${presentation.fitClass} ${presentation.focalClass}`}
              />
            ) : (
              <button
                type="button"
                onClick={() =>
                  onOpenLightbox({
                    url: fullUrl || optimizedUrl,
                    title: displayTitle,
                    caption: featured
                      ? 'Featured Member Experience'
                      : 'Member Experience',
                  })
                }
                aria-label={`Inspect ${displayTitle} full size`}
                className="relative block h-full w-full text-left cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#151515]"
              >
                <img
                  src={responsiveImage?.src || optimizedUrl}
                  srcSet={responsiveImage?.srcSet}
                  sizes={responsiveImage?.sizes}
                  alt={presentation.altText}
                  width={featured ? 1280 : 800}
                  height={featured ? 720 : 600}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  decoding="async"
                  onError={() => setMediaLoadError(true)}
                  className={`block h-full w-full ${presentation.fitClass} ${presentation.focalClass} transition-transform duration-700 ease-out group-hover:scale-[1.025] motion-reduce:transition-none motion-reduce:group-hover:scale-100`}
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-3.5 right-3.5 inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#101114]/80 text-[#C8F542] opacity-0 group-hover:opacity-100 transition-opacity duration-200"
                >
                  <Expand className="w-4 h-4" />
                </span>
              </button>
            )}
          </div>

          <figcaption className="px-3 pt-3.5 pb-1.5 flex items-center justify-between gap-3">
            <span className="text-xs sm:text-sm font-bold text-[#151515] truncate">
              {displayTitle}
            </span>
            <span className="text-[11px] font-mono-num uppercase tracking-wider text-[#555555] whitespace-nowrap shrink-0">
              {featured ? 'Featured Capture' : 'Member Feedback'}
            </span>
          </figcaption>
        </figure>
      );
    }
  }

  return (
    <div
      role="img"
      aria-label={title}
      data-slot-id={slotId}
      data-media-state="awaiting-upload"
      className={`relative overflow-hidden rounded-[22px] bg-white border border-[#151515]/10 shadow-[0_1px_2px_rgba(21,21,21,0.03),0_12px_30px_rgba(21,21,21,0.04)] flex flex-col justify-between select-none h-full min-h-[268px] ${
        featured
          ? 'p-5 sm:p-8 sm:aspect-[16/9]'
          : 'p-5 sm:aspect-[4/3]'
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(200,245,66,0.22),transparent_48%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-3 sm:inset-4 rounded-[16px] border border-dashed border-[#151515]/14"
      />

      <div className="relative z-10 flex items-center justify-between gap-2 px-1.5 pt-1 text-[11px] font-mono-num">
        <span className="uppercase tracking-wider font-bold text-[#151515] whitespace-nowrap shrink-0">
          {featured ? 'Featured Screenshot' : 'Member Capture'}
        </span>
        <span className="text-[#555555]/75 truncate min-w-0 text-right">
          {slotId}
        </span>
      </div>

      <div className="relative z-10 my-auto px-2 py-4 flex flex-col items-start sm:items-center sm:text-center max-w-md sm:mx-auto">
        <div
          className={`mb-3 inline-flex items-center justify-center rounded-2xl bg-[#F4F4EF] border border-[#151515]/10 text-[#151515] ${
            featured ? 'h-12 w-12 sm:h-13 sm:w-13' : 'h-11 w-11'
          }`}
        >
          <MessageSquare
            className={featured ? 'w-5 h-5 sm:w-6 sm:h-6' : 'w-5 h-5'}
            aria-hidden="true"
          />
        </div>
        <p
          className={`font-extrabold text-[#151515] leading-snug ${
            featured ? 'text-base sm:text-xl' : 'text-sm sm:text-base'
          }`}
        >
          {title}
        </p>
        <p className="mt-1.5 text-xs sm:text-sm text-[#555555] leading-relaxed">
          {placeholderNote}
        </p>
      </div>

      <div className="relative z-10 flex items-center justify-between gap-2 px-1.5 pb-1 pt-2.5 border-t border-[#151515]/8 text-[11px] text-[#555555]">
        <span className="truncate">Empty media slot · Admin Media Library</span>
        <span className="font-mono-num shrink-0 text-[#151515]/70">
          {featured ? '16:9' : '4:3'}
        </span>
      </div>
    </div>
  );
};

interface CreationShowcaseCardProps {
  slotId: string;
  assignment?: SectionAssignmentRecord | null;
  categoryKey: Exclude<ProofCreationCategoryKey, 'all'>;
  categoryLabel: string;
  title: string;
  summary: string;
  useCases: string;
  placeholderNote: string;
  className?: string;
  suspendPlayback?: boolean;
  onOpenLightbox: (item: LightboxState) => void;
}

const CreationShowcaseCard: React.FC<CreationShowcaseCardProps> = ({
  slotId,
  assignment,
  categoryKey,
  categoryLabel,
  title,
  summary,
  useCases,
  placeholderNote,
  className = '',
  suspendPlayback = false,
  onOpenLightbox,
}) => {
  const [mediaLoadError, setMediaLoadError] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    setMediaLoadError(false);
    setIsMuted(true);
  }, [assignment?.secureUrl, assignment?.resourceType]);

  const live = hasActiveMedia(assignment) && !mediaLoadError;
  const isVideo = Boolean(live && assignment?.resourceType === 'video');
  const optimizedUrl =
    live && assignment
      ? getOptimizedCloudinaryUrl(assignment.secureUrl, {
          width: isVideo ? 640 : 800,
          quality: isVideo ? 'auto:eco' : 'auto',
          resourceType: isVideo ? 'video' : 'image',
        })
      : '';
  const responsiveImage =
    live && assignment && !isVideo
      ? getCloudinaryResponsiveImageAttrs(assignment.secureUrl, {
          widths: [360, 560, 800],
          sizes: '(max-width: 640px) 78vw, 410px',
        })
      : null;
  const posterUrl =
    isVideo && assignment
      ? assignment.posterUrl
        ? getOptimizedCloudinaryUrl(assignment.posterUrl, { width: 640 })
        : getCloudinaryVideoPosterUrl(assignment.secureUrl, { width: 640 })
      : '';
  const fullUrl =
    live && assignment
      ? getOptimizedCloudinaryUrl(assignment.secureUrl, {
          width: isVideo ? 1440 : 2000,
        })
      : '';
  const displayTitle = resolveCleanDisplayTitle(
    live ? assignment?.assetTitle : undefined,
    title
  );
  const hasLiveVisual = Boolean(live && optimizedUrl);
  const presentation = resolveSlotPresentation(assignment, {
    focalPosition: 'center',
    objectFit: 'cover',
    altText: displayTitle,
  });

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
      data-slot-id={slotId}
      data-media-state={hasLiveVisual ? 'live-cloudinary' : 'awaiting-upload'}
      data-has-background-media={hasLiveVisual ? 'true' : 'false'}
      className={`group relative overflow-hidden rounded-2xl aspect-[16/10] sm:aspect-[16/9] flex flex-col justify-between select-none transition-transform duration-300 ${
        hasLiveVisual
          ? 'bg-[#121622]'
          : 'bg-[#F7F7F4] border border-[#151515]/10'
      } ${className}`}
    >
      {/* 1. Full-Bleed Background Video / Image or Clean Light Canvas */}
      {hasLiveVisual && optimizedUrl ? (
        isVideo ? (
          <ViewportVideo
            videoRef={videoRef}
            src={optimizedUrl}
            posterUrl={posterUrl || undefined}
            alt={presentation.altText}
            muted={isMuted}
            loop
            autoPlay
            disabled={suspendPlayback}
            priority={!isMuted ? 'high' : 'low'}
            rootMargin="40px 20px 40px 20px"
            className="absolute inset-0 h-full w-full"
            mediaClassName={`h-full w-full ${presentation.fitClass} ${presentation.focalClass}`}
            onError={() => setMediaLoadError(true)}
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
            onError={() => setMediaLoadError(true)}
            className={`absolute inset-0 h-full w-full ${presentation.fitClass} ${presentation.focalClass} transition-transform duration-700 ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100`}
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

      {/* 2. Subtle Top Gradient Scrim for Clean Controls Legibility */}
      {hasLiveVisual && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/55 via-transparent to-black/15"
        />
      )}

      {/* 3. Top Strip: Minimal Category Label + Video Controls */}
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
              onClick={handleToggleMute}
              aria-label={
                isMuted
                  ? `Unmute ${displayTitle} video`
                  : `Mute ${displayTitle} video`
              }
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F542]"
            >
              {isMuted ? (
                <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Volume2
                  className="w-3.5 h-3.5 text-[#C8F542]"
                  aria-hidden="true"
                />
              )}
            </button>
          )}

          {hasLiveVisual ? (
            <button
              type="button"
              onClick={() =>
                onOpenLightbox({
                  url: fullUrl || optimizedUrl,
                  title: displayTitle,
                  caption: categoryLabel,
                  resourceType: isVideo ? 'video' : 'image',
                })
              }
              aria-label={`Watch ${displayTitle} in full screen`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-[#C8F542] hover:bg-black/85 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F542]"
            >
              <Expand className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 text-[10px] font-mono-num uppercase tracking-wider text-[#555555] shrink-0">
              <Play className="w-2.5 h-2.5 fill-current text-[#151515]" aria-hidden="true" />
              <span>16:9</span>
            </span>
          )}
        </div>
      </div>

      {/* 4. Placeholder Copy Only When Slot Has No Uploaded Media Yet */}
      {!hasLiveVisual && (
        <div className="relative z-10 mt-auto p-5 sm:p-6 pt-8 flex flex-col gap-1.5 sm:gap-2 text-left">
          <span
            aria-hidden="true"
            className="inline-block h-[3px] w-7 rounded-full bg-[#C8F542]"
          />

          <h4 className="text-lg sm:text-xl lg:text-[22px] font-extrabold tracking-[-0.015em] leading-[1.2] text-balance text-[#151515]">
            {title}
          </h4>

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

interface TelegramDeviceFrameProps {
  slotId: string;
  assignment?: SectionAssignmentRecord | null;
  caption: string;
  title: string;
  placeholderNote: string;
  elevated?: boolean;
  onOpenLightbox: (item: LightboxState) => void;
}

const TelegramDeviceFrame: React.FC<TelegramDeviceFrameProps> = ({
  slotId,
  assignment,
  caption,
  title,
  placeholderNote,
  elevated = false,
  onOpenLightbox,
}) => {
  const [mediaLoadError, setMediaLoadError] = useState(false);

  useEffect(() => {
    setMediaLoadError(false);
  }, [assignment?.secureUrl, assignment?.resourceType]);

  const live = hasActiveMedia(assignment) && !mediaLoadError;

  const isVideo = Boolean(live && assignment?.resourceType === 'video');
  const optimizedUrl = live && assignment
    ? getOptimizedCloudinaryUrl(assignment.secureUrl, {
        width: isVideo ? 540 : 640,
        quality: isVideo ? 'auto:eco' : 'auto',
        resourceType: isVideo ? 'video' : 'image',
      })
    : '';
  const responsiveImage =
    live && assignment && !isVideo
      ? getCloudinaryResponsiveImageAttrs(assignment.secureUrl, {
          widths: [320, 480, 640],
          sizes: '(max-width: 768px) 74vw, 292px',
        })
      : null;
  const videoPosterUrl =
    isVideo && assignment
      ? assignment.posterUrl
        ? getOptimizedCloudinaryUrl(assignment.posterUrl, { width: 640 })
        : getCloudinaryVideoPosterUrl(assignment.secureUrl, { width: 640 })
      : '';
  const fullUrl = live && assignment
    ? getOptimizedCloudinaryUrl(assignment.secureUrl, { width: 1600 })
    : '';
  const displayTitle = resolveCleanDisplayTitle(
    live ? assignment?.assetTitle : undefined,
    title
  );
  const shortSlotLabel = slotId.replace(/^proof-telegram-/, '');
  const presentation = resolveSlotPresentation(assignment, {
    focalPosition: 'top',
    objectFit: 'cover',
    altText: displayTitle,
  });

  return (
    <figure
      data-slot-id={slotId}
      data-media-state={live && optimizedUrl ? 'live-cloudinary' : 'awaiting-upload'}
      className={`flex flex-col items-center transition-transform duration-300 ${
        elevated ? 'md:-translate-y-3' : ''
      }`}
    >
      {/* Realistic matte-obsidian mobile device bezel */}
      <div className="w-full max-w-[292px] rounded-[36px] bg-[#141519] p-2.5 shadow-[0_22px_50px_rgba(16,17,20,0.18)] border border-[#151515]/20">
        {/* Subtle top speaker bar */}
        <div
          aria-hidden="true"
          className="mx-auto mb-2 flex items-center justify-center gap-1.5 pt-0.5"
        >
          <span className="h-1.5 w-12 rounded-full bg-white/15" />
          <span className="h-1.5 w-1.5 rounded-full bg-white/20" />
        </div>

        {/* Screen viewport */}
        <div className="relative w-full aspect-[9/15] overflow-hidden rounded-[26px] bg-[#F7F7F3] border border-white/10">
          {live && optimizedUrl ? (
            isVideo ? (
              <video
                src={optimizedUrl}
                poster={videoPosterUrl || undefined}
                controls
                playsInline
                preload="none"
                onError={() => setMediaLoadError(true)}
                className={`block h-full w-full ${presentation.fitClass} ${presentation.focalClass}`}
              />
            ) : (
              <button
                type="button"
                onClick={() =>
                  onOpenLightbox({
                    url: fullUrl || optimizedUrl,
                    title: displayTitle,
                    caption: `Telegram Channel · ${caption}`,
                  })
                }
                aria-label={`Inspect ${displayTitle} full size`}
                className="group relative block h-full w-full text-left cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#C8F542]"
              >
                <img
                  src={responsiveImage?.src || optimizedUrl}
                  srcSet={responsiveImage?.srcSet}
                  sizes={responsiveImage?.sizes}
                  alt={presentation.altText}
                  width={360}
                  height={600}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  decoding="async"
                  onError={() => setMediaLoadError(true)}
                  className={`block h-full w-full ${presentation.fitClass} ${presentation.focalClass} transition-transform duration-500 ease-out group-hover:scale-[1.02] motion-reduce:transition-none`}
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-3 right-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#101114]/80 text-[#C8F542] opacity-0 group-hover:opacity-100 transition-opacity duration-200"
                >
                  <Expand className="w-3.5 h-3.5" />
                </span>
              </button>
            )
          ) : (
            <div
              role="img"
              aria-label={title}
              className="h-full w-full flex flex-col justify-between p-4 sm:p-5 bg-white select-none"
            >
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#151515]/8">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#101114] text-[#C8F542]">
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                  <span className="text-[11px] font-bold text-[#151515] truncate">
                    Telegram Channel
                  </span>
                </div>
                <span className="text-[10px] font-mono-num text-[#555555] shrink-0">
                  9:16
                </span>
              </div>

              <div className="my-auto py-4 px-2.5 rounded-2xl border border-dashed border-[#151515]/15 bg-[#F4F4EF]/75 text-center flex flex-col items-center">
                <p className="text-xs sm:text-sm font-extrabold text-[#151515] leading-snug">
                  {title}
                </p>
                <p className="mt-1.5 text-[11px] text-[#555555] leading-relaxed">
                  {placeholderNote}
                </p>
              </div>

              <div className="pt-2.5 border-t border-[#151515]/8 flex items-center justify-between gap-2 text-[10px] font-mono-num text-[#555555]">
                <span className="truncate">{shortSlotLabel}</span>
                <span className="shrink-0 text-[#151515] font-semibold">
                  Empty slot
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Bottom home indicator */}
        <div
          aria-hidden="true"
          className="mx-auto mt-2.5 h-1 w-20 rounded-full bg-white/20"
        />
      </div>

      <figcaption className="mt-4 text-center">
        <p className="text-sm font-bold text-[#151515]">{caption}</p>
        <p className="mt-0.5 text-xs text-[#555555]">
          {live
            ? resolveCleanDisplayTitle(
                assignment?.assetTitle,
                'Private Weekly AI Tools Channel'
              )
            : 'Private Weekly AI Tools Channel'}
        </p>
      </figcaption>
    </figure>
  );
};

export const ProofSection: React.FC<ProofSectionProps> = React.memo(({
  assignments,
  dynamicFeedbackRecords,
  dynamicCreationRecords,
  dynamicScreenshotRecords,
  whatsAppUrl,
  onInitiateCheckout,
  copy = DEFAULT_PROOF_COPY,
}) => {
  const [lightbox, setLightbox] = useState<LightboxState | null>(null);
  const [heldMarqueeRow, setHeldMarqueeRow] = useState<'top' | 'bottom' | null>(
    null
  );
  const isSmUp = useMediaQuery('(min-width: 640px)', true);
  const isMdUp = useMediaQuery('(min-width: 768px)', true);

  const feedbackCarouselRef = useRef<HTMLDivElement | null>(null);
  const telegramCarouselRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!lightbox) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setLightbox(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightbox]);

  const scrollCarousel = (
    ref: React.RefObject<HTMLDivElement | null>,
    direction: 'prev' | 'next'
  ) => {
    const el = ref.current;
    if (!el) return;
    const step = Math.max(300, Math.round(el.clientWidth * 0.72));
    el.scrollBy({
      left: direction === 'next' ? step : -step,
      behavior: 'smooth',
    });
  };

  // Block 01 items: What AI Can Create (all canonical genres + dynamic uploads split into 2 opposite rows)
  const canonicalCreationSlots = copy.aiCreations.slots;

  const horizontalCreationItems = [
    ...canonicalCreationSlots.map((slot) => ({
      key: slot.id,
      slotId: slot.slotId,
      assignment: assignments[slot.slotId],
      categoryKey: slot.categoryKey,
      categoryLabel: slot.categoryLabel,
      title: slot.label,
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
        summary:
          'Additional AI showcase visual published directly from the Weekly AI Tools library.',
        useCases: 'AI visual showcase · Full-size preview',
        placeholderNote: 'Genuine AI creation showcase',
      };
    }),
  ];

  const { topRow: topCreationRow, bottomRow: bottomCreationRow } =
    buildDualMarqueeRows(horizontalCreationItems, 4);

  // Block 02 items: Member Experiences / Student Proofs
  const featuredFeedbackSlot = PROOF_AREAS.studentFeedback.slots[0];
  const supportingFeedbackSlots = [
    ...PROOF_AREAS.studentFeedback.slots.slice(1),
    ...PROOF_AREAS.memberExperiences.slots,
  ];
  const allMobileFeedbackItems = [
    {
      key: featuredFeedbackSlot.id,
      slotId: featuredFeedbackSlot.slotId,
      assignment: assignments[featuredFeedbackSlot.slotId],
      title: featuredFeedbackSlot.label,
      placeholderNote: featuredFeedbackSlot.spec,
      featured: true,
    },
    ...supportingFeedbackSlots.map((slot) => ({
      key: slot.id,
      slotId: slot.slotId,
      assignment: assignments[slot.slotId],
      title: slot.label,
      placeholderNote: slot.spec,
      featured: false,
    })),
    ...dynamicFeedbackRecords.map((rec) => ({
      key: rec.slotId,
      slotId: rec.slotId,
      assignment: rec,
      title: rec.assetTitle || rec.slotLabel,
      placeholderNote: 'Genuine member feedback capture',
      featured: false,
    })),
  ];

  // Block 03 items: 3 canonical Telegram device screens + dynamic uploads
  const allTelegramDevices = [
    ...copy.telegramScreenshots.slots.map((slot, index) => ({
      key: slot.id,
      slotId: slot.slotId,
      assignment: assignments[slot.slotId],
      caption: slot.screenCaption,
      title: slot.label,
      placeholderNote: slot.spec,
      elevated: index === 1,
    })),
    ...dynamicScreenshotRecords.map((rec) => ({
      key: rec.slotId,
      slotId: rec.slotId,
      assignment: rec,
      caption: rec.slotLabel || 'Channel Capture',
      title: rec.assetTitle || rec.slotLabel,
      placeholderNote: 'Genuine Telegram channel screenshot',
      elevated: false,
    })),
  ];

  return (
    <section
      id="testimonials-and-proof"
      data-section-id="testimonials-and-proof"
      className="scroll-mt-16 sm:scroll-mt-20 py-20 sm:py-28 lg:py-32 bg-white text-[#151515] border-b border-[#151515]/10"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-8 lg:px-10">
        {/* SECTION INTRODUCTION (immediately visible for zero-latency anchor jumps) */}
        <div className="max-w-3xl">
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="inline-block h-[3px] w-8 rounded-full bg-[#C8F542] ring-1 ring-[#151515]/15"
            />
            <p className="text-xs font-mono-num font-bold uppercase tracking-[0.2em] text-[#151515]">
              {copy.kicker}
            </p>
          </div>

          <h2 className="mt-4 text-3xl sm:text-4xl lg:text-[44px] font-extrabold tracking-[-0.02em] text-[#151515] leading-[1.12] text-balance">
            {copy.headline}
          </h2>

          <p className="mt-6 text-base sm:text-lg font-bold text-[#151515] leading-snug">
            {copy.leadLine}
          </p>

          <p className="mt-3 text-sm sm:text-base lg:text-[17px] text-[#555555] leading-relaxed">
            {copy.subheadline}
          </p>
        </div>

        {/* BLOCK 1 — WHAT AI CAN CREATE (CLEAN WHITE BACKGROUND, NO EXTERNAL CARDS, ALL HORIZONTAL SCROLLING) */}
        <div
          id={copy.aiCreations.areaId}
          className="scroll-mt-24 mt-16 sm:mt-24 pt-12 sm:pt-16 border-t border-[#151515]/12"
        >
          <ProofRevealBlock className="max-w-3xl">
            <p className="text-xs font-mono-num font-bold uppercase tracking-[0.18em] text-[#555555]">
              {copy.aiCreations.areaTag}
            </p>
            <h3 className="mt-3 text-2xl sm:text-3xl lg:text-[36px] font-extrabold tracking-[-0.02em] text-[#151515] leading-[1.14] text-balance">
              {copy.aiCreations.title}
            </h3>
            <p className="mt-4 text-base sm:text-lg font-bold text-[#151515] leading-snug">
              {copy.aiCreations.leadLine}
            </p>
            <p className="mt-2.5 text-sm sm:text-base text-[#555555] leading-relaxed">
              {copy.aiCreations.description}
            </p>
          </ProofRevealBlock>

          {/* Dual Opposite-Scrolling Auto-Play Marquee Rows (Top -> Right, Bottom -> Left) */}
          <ProofRevealBlock delayMs={60} className="mt-8 sm:mt-10">
            <div
              data-horizontal-carousel="ai-creations"
              className="relative space-y-4 sm:space-y-5 overflow-hidden select-none"
            >
              {/* Soft edge gradients into the white section background (not a card box) */}
              <div
                aria-hidden="true"
                className="pointer-events-none hidden sm:block absolute inset-y-0 left-0 z-20 w-8 lg:w-12 bg-gradient-to-r from-white to-transparent"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none hidden sm:block absolute inset-y-0 right-0 z-20 w-8 lg:w-12 bg-gradient-to-l from-white to-transparent"
              />

              {/* Top Row: Moving Slowly to the Right */}
              <div
                data-marquee-row="top"
                data-marquee-direction="right"
                data-paused={
                  Boolean(lightbox) || heldMarqueeRow === 'top'
                    ? 'true'
                    : 'false'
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
                      {topCreationRow.map((item, idx) => (
                        <CreationShowcaseCard
                          key={`top-${copyIndex}-${item.key}-${idx}`}
                          slotId={item.slotId}
                          assignment={item.assignment}
                          categoryKey={item.categoryKey}
                          categoryLabel={item.categoryLabel}
                          title={item.title}
                          summary={item.summary}
                          useCases={item.useCases}
                          placeholderNote={item.placeholderNote}
                          suspendPlayback={Boolean(lightbox)}
                          className="mr-4 sm:mr-5 lg:mr-6 w-[78vw] sm:w-[340px] lg:w-[380px] xl:w-[410px] shrink-0"
                          onOpenLightbox={setLightbox}
                        />
                      ))}
                    </div>
                  ))}
                </div>
              </div>

              {/* Bottom Row: Moving Slowly to the Left (Opposite Top Row) */}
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
                      {bottomCreationRow.map((item, idx) => (
                        <CreationShowcaseCard
                          key={`bottom-${copyIndex}-${item.key}-${idx}`}
                          slotId={item.slotId}
                          assignment={item.assignment}
                          categoryKey={item.categoryKey}
                          categoryLabel={item.categoryLabel}
                          title={item.title}
                          summary={item.summary}
                          useCases={item.useCases}
                          placeholderNote={item.placeholderNote}
                          suspendPlayback={Boolean(lightbox)}
                          className="mr-4 sm:mr-5 lg:mr-6 w-[78vw] sm:w-[340px] lg:w-[380px] xl:w-[410px] shrink-0"
                          onOpenLightbox={setLightbox}
                        />
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </ProofRevealBlock>

          {/* Clean Narrative Bridge into Block 02 (Student Proofs / Member Experiences) */}
          <ProofRevealBlock
            delayMs={100}
            className="mt-8 pt-6 border-t border-[#151515]/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
          >
            <p className="text-xs sm:text-sm text-[#555555] leading-relaxed max-w-2xl">
              {copy.aiCreations.stageFootNote}
            </p>
            <a
              href={`#${copy.studentFeedback.areaId}`}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#151515] hover:text-[#444444] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#151515] rounded"
            >
              <span>{copy.aiCreations.nextLinkLabel}</span>
              <ArrowDownRight className="w-4 h-4" aria-hidden="true" />
            </a>
          </ProofRevealBlock>
        </div>

        {/* BLOCK 2 — MEMBER EXPERIENCES / STUDENT PROOFS (NOW AFTER WHAT AI CAN CREATE) */}
        <div
          id={copy.studentFeedback.areaId}
          className="scroll-mt-24 mt-20 sm:mt-28 pt-12 sm:pt-16 border-t border-[#151515]/12"
        >
          <ProofRevealBlock className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-6">
            <div className="max-w-3xl">
              <p className="text-xs font-mono-num font-bold uppercase tracking-[0.18em] text-[#555555]">
                {copy.studentFeedback.areaTag}
              </p>
              <h3 className="mt-3 text-2xl sm:text-3xl lg:text-[34px] font-extrabold tracking-[-0.015em] text-[#151515] leading-[1.15] text-balance">
                {copy.studentFeedback.title}
              </h3>
              <p className="mt-4 text-sm sm:text-base text-[#555555] leading-relaxed">
                {copy.studentFeedback.description}
              </p>
            </div>

            {/* Mobile horizontal swipe controls */}
            <div className="flex sm:hidden items-center justify-between gap-3">
              <span className="text-xs font-mono-num uppercase tracking-wider text-[#555555]">
                Swipe to explore captures
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => scrollCarousel(feedbackCarouselRef, 'prev')}
                  aria-label="Scroll member feedback left"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white border border-[#151515]/15 text-[#151515] active:scale-95 transition cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollCarousel(feedbackCarouselRef, 'next')}
                  aria-label="Scroll member feedback right"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#151515] text-[#C8F542] active:scale-95 transition cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </ProofRevealBlock>

          {/* Render only the active viewport layout so hidden mobile/desktop trees never double-mount media */}
          {!isSmUp ? (
            <ProofRevealBlock delayMs={70} className="mt-6">
              <div
                ref={feedbackCarouselRef}
                data-mobile-carousel="member-feedback"
                className="flex overflow-x-auto snap-x snap-mandatory gap-4 pb-3 no-scrollbar"
              >
                {allMobileFeedbackItems.map((item) => (
                  <div
                    key={`mobile-${item.key}`}
                    className="w-[82vw] max-w-[330px] shrink-0 snap-start"
                  >
                    <FeedbackScreenshotCard
                      slotId={item.slotId}
                      assignment={item.assignment}
                      title={item.title}
                      placeholderNote={item.placeholderNote}
                      featured={item.featured}
                      onOpenLightbox={setLightbox}
                    />
                  </div>
                ))}
              </div>
            </ProofRevealBlock>
          ) : (
            <ProofRevealBlock delayMs={80} className="mt-10 space-y-6">
              <FeedbackScreenshotCard
                slotId={featuredFeedbackSlot.slotId}
                assignment={assignments[featuredFeedbackSlot.slotId]}
                title={featuredFeedbackSlot.label}
                placeholderNote={featuredFeedbackSlot.spec}
                featured
                onOpenLightbox={setLightbox}
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 lg:gap-6">
                {supportingFeedbackSlots.map((slot) => (
                  <FeedbackScreenshotCard
                    key={slot.id}
                    slotId={slot.slotId}
                    assignment={assignments[slot.slotId]}
                    title={slot.label}
                    placeholderNote={slot.spec}
                    onOpenLightbox={setLightbox}
                  />
                ))}
                {dynamicFeedbackRecords.map((rec) => (
                  <FeedbackScreenshotCard
                    key={rec.slotId}
                    slotId={rec.slotId}
                    assignment={rec}
                    title={rec.assetTitle || rec.slotLabel}
                    placeholderNote="Genuine member feedback capture"
                    onOpenLightbox={setLightbox}
                  />
                ))}
              </div>
            </ProofRevealBlock>
          )}
        </div>

        {/* BLOCK 3 — INSIDE THE CHANNEL (DEVICE-INSPIRED GALLERY) */}
        <div
          id={copy.telegramScreenshots.areaId}
          className="scroll-mt-24 mt-20 sm:mt-28 pt-12 sm:pt-16 border-t border-[#151515]/12"
        >
          <ProofRevealBlock className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
            <div className="max-w-3xl">
              <p className="text-xs font-mono-num font-bold uppercase tracking-[0.18em] text-[#555555]">
                {copy.telegramScreenshots.areaTag}
              </p>
              <h3 className="mt-3 text-2xl sm:text-3xl lg:text-[34px] font-extrabold tracking-[-0.015em] text-[#151515] leading-[1.15]">
                {copy.telegramScreenshots.title}
              </h3>
              <p className="mt-4 text-sm sm:text-base text-[#555555] leading-relaxed">
                {copy.telegramScreenshots.description}
              </p>
              <p className="mt-3 text-sm sm:text-base font-bold text-[#151515] leading-snug">
                {copy.telegramScreenshots.secondaryParagraph}
              </p>
            </div>

            {/* Mobile swipe controls for device gallery */}
            <div className="flex md:hidden items-center justify-between gap-3">
              <span className="text-xs font-mono-num uppercase tracking-wider text-[#555555]">
                Swipe channel screens
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => scrollCarousel(telegramCarouselRef, 'prev')}
                  aria-label="Scroll channel screens left"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white border border-[#151515]/15 text-[#151515] active:scale-95 transition cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollCarousel(telegramCarouselRef, 'next')}
                  aria-label="Scroll channel screens right"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#151515] text-[#C8F542] active:scale-95 transition cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </ProofRevealBlock>

          {/* Subtle off-white stage framing the device gallery */}
          <ProofRevealBlock
            delayMs={80}
            className="mt-8 sm:mt-12 rounded-[26px] bg-[#F7F7F5] border border-[#151515]/10 px-4 py-8 sm:px-8 sm:py-12 lg:px-10"
          >
            {!isMdUp ? (
              <div
                ref={telegramCarouselRef}
                data-mobile-carousel="telegram-screens"
                className="flex overflow-x-auto snap-x snap-mandatory gap-5 pb-2 no-scrollbar"
              >
                {allTelegramDevices.map((device) => (
                  <div
                    key={`mobile-${device.key}`}
                    className="w-[74vw] max-w-[280px] shrink-0 snap-center"
                  >
                    <TelegramDeviceFrame
                      slotId={device.slotId}
                      assignment={device.assignment}
                      caption={device.caption}
                      title={device.title}
                      placeholderNote={device.placeholderNote}
                      onOpenLightbox={setLightbox}
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid md:grid-cols-3 gap-6 lg:gap-8 items-end pt-3">
                {allTelegramDevices.map((device) => (
                  <TelegramDeviceFrame
                    key={device.key}
                    slotId={device.slotId}
                    assignment={device.assignment}
                    caption={device.caption}
                    title={device.title}
                    placeholderNote={device.placeholderNote}
                    elevated={device.elevated}
                    onOpenLightbox={setLightbox}
                  />
                ))}
              </div>
            )}
          </ProofRevealBlock>
        </div>

        {/* FINAL CONVERSION PANEL (#101114 DARK ANCHOR) */}
        <ProofRevealBlock delayMs={100} className="mt-20 sm:mt-28">
          <div
            id="proof-closing-cta"
            className="scroll-mt-24 relative overflow-hidden rounded-[24px] bg-[#101114] text-white px-6 py-11 sm:px-12 sm:py-16 lg:px-16 text-center shadow-[0_24px_60px_rgba(16,17,20,0.18)] border border-[#151515]/15"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-28 -right-24 h-72 w-72 rounded-full bg-[#C8F542]/12 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-28 -left-24 h-64 w-64 rounded-full bg-[#C8F542]/8 blur-3xl"
            />

            <div className="relative z-10 mx-auto max-w-2xl">
              <div
                aria-hidden="true"
                className="mx-auto mb-6 h-[3px] w-14 rounded-full bg-[#C8F542]"
              />

              <h3 className="text-2xl sm:text-3xl lg:text-[36px] font-extrabold tracking-[-0.015em] text-white leading-[1.15]">
                {copy.closing.headline}
              </h3>

              <p className="mt-4 text-sm sm:text-base lg:text-[17px] text-[#B5B5BC] leading-relaxed text-balance">
                {copy.closing.questionParagraph}
              </p>

              <p className="mt-2.5 text-sm sm:text-base font-semibold text-white leading-relaxed">
                {copy.closing.actionParagraph}
              </p>

              <div className="mt-8 flex flex-col items-center">
                <a
                  id="proof-whatsapp-cta"
                  href={whatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    if (onInitiateCheckout) {
                      e.preventDefault();
                      onInitiateCheckout('proof');
                    }
                  }}
                  className="inline-flex w-full sm:w-auto sm:min-w-[300px] items-center justify-center min-h-[56px] rounded-xl bg-[#C8F542] px-8 py-3.5 text-sm sm:text-base font-extrabold tracking-wide text-[#101114] hover:bg-[#d4f862] transition-colors shadow-[0_12px_32px_rgba(200,245,66,0.22)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F542] cursor-pointer"
                >
                  <span>{copy.closing.ctaLabel}</span>
                </a>

                <p className="mt-5 text-sm font-semibold text-white">
                  {copy.closing.priceSuffix}
                </p>

                <p className="mt-1 text-xs sm:text-sm text-[#B5B5BC]">
                  {copy.closing.renewalNote}
                </p>
              </div>
            </div>
          </div>
        </ProofRevealBlock>
      </div>

      {/* Accessible Full-Size Image Lightbox for Live Uploaded Captures */}
      {lightbox && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightbox.title}
          onClick={() => setLightbox(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 sm:p-8 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-5xl w-full overflow-hidden rounded-[22px] bg-[#141519] border border-white/15 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-white/10">
              <div className="min-w-0">
                <p className="text-sm font-bold text-white truncate">
                  {lightbox.title}
                </p>
                {lightbox.caption && (
                  <p className="text-xs font-mono-num text-[#C8F542]">
                    {lightbox.caption}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setLightbox(null)}
                aria-label="Close full-size image preview"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white hover:bg-white/10 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F542]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-[78vh] overflow-auto bg-[#0B0C10] flex items-center justify-center p-3 sm:p-5">
              {lightbox.resourceType === 'video' ? (
                <video
                  src={lightbox.url}
                  controls
                  autoPlay
                  playsInline
                  className="max-h-[72vh] w-full max-w-4xl rounded-lg bg-black object-contain"
                />
              ) : (
                <img
                  src={lightbox.url}
                  alt={lightbox.title}
                  referrerPolicy="no-referrer"
                  className="max-h-[72vh] w-auto max-w-full rounded-lg object-contain"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
});

ProofSection.displayName = 'ProofSection';
export default ProofSection;
