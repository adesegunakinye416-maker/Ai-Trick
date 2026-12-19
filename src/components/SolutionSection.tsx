import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Play, Sparkles } from 'lucide-react';
import { SolutionResourceCard } from '../data/landingContent';
import {
  MediaFocalPosition,
  SectionAssignmentRecord,
  getCloudinaryResponsiveImageAttrs,
} from '../utils/mediaLibrary';
import {
  buildMediaCandidateUrls,
  buildPosterCandidateUrls,
} from '../utils/mediaFallback';
import { resolveSlotPresentation } from '../utils/websiteMediaManager';
import {
  getSolutionCardVideoState,
  isPlayableVideoAssignment,
  pauseSiblingVideoHandles,
  selectActiveSolutionVideo,
} from '../utils/solutionVideoPlayback';
import {
  resolveLandingCopy,
  type ResolvedLandingCopy,
} from '../utils/landingCopy';
import {
  getBuiltInSectionStyling,
  type PageSectionConfig,
} from '../utils/pageBuilder';
import {
  EditorialSalesText,
  EditorialStatementStream,
} from './EditorialSalesText';
import { composeEditorialStatements } from '../utils/editorialTypography';
import { SOLUTION_EDITORIAL_PRESET } from '../utils/editorialPresets';

import aiVideoWorldDesktop from '../assets/images/ai_video_world_1080.webp';
import aiVideoWorldMobile from '../assets/images/ai_video_world_560.webp';
import aiImagePortraitDesktop from '../assets/images/ai_image_portrait_800.webp';
import aiImagePortraitMobile from '../assets/images/ai_image_portrait_480.webp';
import aiAnimatedCharacterDesktop from '../assets/images/ai_animated_character_800.webp';
import aiAnimatedCharacterMobile from '../assets/images/ai_animated_character_480.webp';
import aiLuxuryAdvertisementDesktop from '../assets/images/ai_luxury_advertisement_1080.webp';
import aiLuxuryAdvertisementMobile from '../assets/images/ai_luxury_advertisement_560.webp';

interface LocalResponsiveAsset {
  src: string;
  srcSet: string;
  sizes: string;
  width: number;
  height: number;
}

const GENERATED_SOLUTION_IMAGES: Record<
  SolutionResourceCard['imageKey'],
  LocalResponsiveAsset
> = {
  video: {
    src: aiVideoWorldDesktop,
    srcSet: `${aiVideoWorldMobile} 560w, ${aiVideoWorldDesktop} 1080w`,
    sizes: '(max-width: 1024px) 94vw, 660px',
    width: 1080,
    height: 603,
  },
  image: {
    src: aiImagePortraitDesktop,
    srcSet: `${aiImagePortraitMobile} 480w, ${aiImagePortraitDesktop} 800w`,
    sizes: '(max-width: 1024px) 46vw, 540px',
    width: 800,
    height: 1071,
  },
  animation: {
    src: aiAnimatedCharacterDesktop,
    srcSet: `${aiAnimatedCharacterMobile} 480w, ${aiAnimatedCharacterDesktop} 800w`,
    sizes: '(max-width: 1024px) 46vw, 540px',
    width: 800,
    height: 1071,
  },
  advertisement: {
    src: aiLuxuryAdvertisementDesktop,
    srcSet: `${aiLuxuryAdvertisementMobile} 560w, ${aiLuxuryAdvertisementDesktop} 1080w`,
    sizes: '(max-width: 1024px) 94vw, 660px',
    width: 1080,
    height: 603,
  },
};

export interface SolutionSectionProps {
  assignments: Record<string, SectionAssignmentRecord>;
  whatsAppUrl: string;
  formattedActivePrice: string;
  onInitiateCheckout?: (source: string) => void;
  copy?: ResolvedLandingCopy['solution'];
  sectionConfig?: PageSectionConfig;
  topBlocks?: React.ReactNode;
  bottomBlocks?: React.ReactNode;
}

const DEFAULT_SOLUTION_COPY = resolveLandingCopy().solution;

interface RevealWrapperProps {
  children: React.ReactNode;
  delayMs?: number;
  className?: string;
}

const ScrollRevealBlock: React.FC<RevealWrapperProps> = ({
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
        threshold: 0.12,
        rootMargin: '0px 0px -24px 0px',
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

export const SolutionSection: React.FC<SolutionSectionProps> = React.memo(({
  assignments,
  whatsAppUrl,
  formattedActivePrice,
  onInitiateCheckout,
  copy = DEFAULT_SOLUTION_COPY,
  sectionConfig,
  topBlocks,
  bottomBlocks,
}) => {
  const [candidateIndices, setCandidateIndices] = useState<Record<string, number>>({});
  const [posterIndices, setPosterIndices] = useState<Record<string, number>>({});
  const [failedPosters, setFailedPosters] = useState<Record<string, string>>({});
  const [failedUrls, setFailedUrls] = useState<Record<string, string>>({});
  const [playingSlotId, setPlayingSlotId] = useState<string | null>(null);
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});

  const { hidden, isPaletteCustom, paletteStyle, paddingClass } =
    getBuiltInSectionStyling(sectionConfig);

  const handlePlayCardVideo = useCallback((slotId: string) => {
    pauseSiblingVideoHandles(videoRefs.current, slotId);
    setPlayingSlotId((prev) => selectActiveSolutionVideo(prev, slotId, 'play'));
    const videoEl = videoRefs.current[slotId];
    if (videoEl) {
      videoEl.muted = false;
      const playPromise = videoEl.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // If browser policy blocks unmuted play without prior gesture, retry muted cleanly
          if (videoRefs.current[slotId]) {
            videoRefs.current[slotId]!.muted = true;
            void videoRefs.current[slotId]!.play().catch(() => {});
          }
        });
      }
    }
  }, []);

  const handleNativeVideoPlay = useCallback((slotId: string) => {
    pauseSiblingVideoHandles(videoRefs.current, slotId);
    setPlayingSlotId((prev) => selectActiveSolutionVideo(prev, slotId, 'play'));
  }, []);

  const card01 = copy.cards[0];
  const card02 = copy.cards[1];
  const card03 = copy.cards[2];
  const card04 = copy.cards[3];

  const isCardPlayingVideo = (card: SolutionResourceCard) => {
    const assigned = assignments[card.slotId];
    return isPlayableVideoAssignment(assigned) && playingSlotId === card.slotId;
  };

  const renderCardMedia = (
    card: SolutionResourceCard,
    defaultFocalPosition: MediaFocalPosition = 'center'
  ) => {
    const assigned = assignments[card.slotId];
    const hasCustomLiveMedia = Boolean(
      assigned &&
        assigned.visible !== false &&
        assigned.assignedAssetId &&
        assigned.secureUrl &&
        failedUrls[card.slotId] !== assigned.secureUrl
    );
    const presentation = resolveSlotPresentation(assigned, {
      focalPosition: defaultFocalPosition,
      objectFit: 'cover',
      altText: card.imageAlt,
    });
    const fallbackAsset = GENERATED_SOLUTION_IMAGES[card.imageKey];

    if (hasCustomLiveMedia && assigned) {
      const isVideo = isPlayableVideoAssignment(assigned);
      const candidates = buildMediaCandidateUrls(assigned, {
        primaryWidth: isVideo ? 960 : 1080,
        fallbackWidths: isVideo ? [720, 640] : [720, 560],
        quality: isVideo ? 'auto:eco' : 'auto',
        resourceType: isVideo ? 'video' : 'image',
      });
      const candidateIdx = candidateIndices[card.slotId] ?? 0;
      const activeUrl = candidates[candidateIdx];

      const handleMediaError = () => {
        if (candidateIdx + 1 < candidates.length) {
          setCandidateIndices((prev) => ({
            ...prev,
            [card.slotId]: candidateIdx + 1,
          }));
          return;
        }
        setFailedUrls((prev) => ({
          ...prev,
          [card.slotId]: assigned.secureUrl,
        }));
      };

      if (activeUrl) {
        if (isVideo) {
          const posters = buildPosterCandidateUrls(assigned, null, 720);
          const posterIdx = posterIndices[card.slotId] ?? 0;
          const activePosterCandidate =
            failedPosters[card.slotId] === assigned.secureUrl
              ? undefined
              : posters[posterIdx];
          const resolvedPosterSrc = activePosterCandidate || fallbackAsset.src;
          const videoState = getSolutionCardVideoState(
            card.slotId,
            playingSlotId,
            true
          );

          const handlePosterError = () => {
            if (posterIdx + 1 < posters.length) {
              setPosterIndices((prev) => ({
                ...prev,
                [card.slotId]: posterIdx + 1,
              }));
              return;
            }
            setFailedPosters((prev) => ({
              ...prev,
              [card.slotId]: assigned.secureUrl,
            }));
          };

          return (
            <div className="relative h-full w-full">
              <video
                key={activeUrl}
                ref={(el) => {
                  videoRefs.current[card.slotId] = el;
                }}
                data-solution-video={card.slotId}
                data-playing={videoState.isCardPlaying ? 'true' : 'false'}
                src={activeUrl}
                poster={resolvedPosterSrc}
                controls={videoState.shouldRenderControls}
                playsInline
                preload="metadata"
                onPlay={() => handleNativeVideoPlay(card.slotId)}
                onPause={() =>
                  setPlayingSlotId((prev) =>
                    selectActiveSolutionVideo(prev, card.slotId, 'pause')
                  )
                }
                onEnded={() =>
                  setPlayingSlotId((prev) =>
                    selectActiveSolutionVideo(prev, card.slotId, 'ended')
                  )
                }
                onError={handleMediaError}
                className={`h-full w-full ${presentation.fitClass} ${presentation.focalClass}`}
              />
              {videoState.showPlayOverlay && (
                <>
                  <img
                    src={resolvedPosterSrc}
                    alt={presentation.altText}
                    referrerPolicy="no-referrer"
                    onError={handlePosterError}
                    className={`pointer-events-none absolute inset-0 z-10 h-full w-full ${presentation.fitClass} ${presentation.focalClass}`}
                  />
                  <button
                    type="button"
                    data-solution-play-btn={card.slotId}
                    aria-label={`Play ${card.title} video`}
                    onClick={() => handlePlayCardVideo(card.slotId)}
                    className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-black/30 hover:bg-black/40 transition-colors cursor-pointer group/play focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F542]"
                  >
                    <span className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full bg-[#C8F542] text-[#101323] shadow-xl transition-transform duration-200 group-hover/play:scale-105">
                      <Play className="w-6 h-6 fill-current ml-0.5" aria-hidden="true" />
                    </span>
                    <span className="text-[11px] sm:text-xs font-bold tracking-wide text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                      Play Video
                    </span>
                  </button>
                </>
              )}
            </div>
          );
        }

        const responsiveImage =
          candidateIdx === 0
            ? getCloudinaryResponsiveImageAttrs(assigned.secureUrl, {
                widths: [480, 768, 1080],
                sizes: fallbackAsset.sizes,
              })
            : null;

        return (
          <img
            src={responsiveImage?.src || activeUrl}
            srcSet={responsiveImage?.srcSet}
            sizes={responsiveImage?.sizes}
            alt={presentation.altText}
            width={fallbackAsset.width}
            height={fallbackAsset.height}
            referrerPolicy="no-referrer"
            loading="lazy"
            decoding="async"
            onError={handleMediaError}
            className={`h-full w-full ${presentation.fitClass} ${presentation.focalClass} transition-transform duration-700 ease-out group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100`}
          />
        );
      }
    }

    return (
      <img
        src={fallbackAsset.src}
        srcSet={fallbackAsset.srcSet}
        sizes={fallbackAsset.sizes}
        alt={presentation.altText}
        width={fallbackAsset.width}
        height={fallbackAsset.height}
        referrerPolicy="no-referrer"
        loading="lazy"
        decoding="async"
        className={`h-full w-full ${presentation.fitClass} ${presentation.focalClass} transition-transform duration-700 ease-out group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100`}
      />
    );
  };

  const hasPriceToken = copy.closing.subtextTemplate.includes('{PRICE}');
  const [subtextPrefix, subtextSuffix] = hasPriceToken
    ? copy.closing.subtextTemplate.split('{PRICE}')
    : [copy.closing.subtextTemplate, ''];

  return (
    <section
      id="the-solution"
      data-section-id="the-solution"
      data-palette-custom={isPaletteCustom ? 'true' : undefined}
      style={paletteStyle as React.CSSProperties | undefined}
      className={`scroll-mt-16 sm:scroll-mt-20 py-16 sm:py-24 lg:py-28 bg-[#101114] text-white border-b border-white/10 ${paddingClass}`}
    >
      {topBlocks && (
        <div className="mx-auto max-w-6xl px-4 sm:px-8 lg:px-10 mb-8 sm:mb-10">
          {topBlocks}
        </div>
      )}
      <div className="mx-auto max-w-6xl px-4 sm:px-8 lg:px-10">
        {/* 1. Section Introduction */}
        {!hidden.has('header') && (
          <ScrollRevealBlock>
            <EditorialSalesText
              kicker={copy.kicker}
              headline={copy.headline}
              headlineEmphasis={SOLUTION_EDITORIAL_PRESET.headlineEmphasis}
              paragraphs={copy.paragraphs}
              emphasisRules={SOLUTION_EDITORIAL_PRESET.emphasisRules}
              curatedOverrides={SOLUTION_EDITORIAL_PRESET.curatedOverrides}
              theme="dark"
              scale="section"
              statementSize="lg"
              align="center"
              idPrefix="solution-intro"
            />
          </ScrollRevealBlock>
        )}

        {/* 2. Asymmetric Editorial Grid (Desktop: Featured Row 1, Balanced Portrait Pair Row 2, Wide Showcase Row 3 | Mobile: 1 Full, 2&3 Side-by-Side, 4 Full) */}
        {!hidden.has('resourceCards') && (
          <div
            id="solution-editorial-grid"
            className="mt-10 sm:mt-14 grid grid-cols-2 lg:grid-cols-12 gap-3.5 sm:gap-6 items-stretch"
          >
          {/* RESOURCE CARD 01 — Large Featured Card */}
          <ScrollRevealBlock
            delayMs={0}
            className="col-span-2 lg:col-span-12"
          >
            <article
              id={card01.id}
              data-slot-id={card01.slotId}
              className="group h-full rounded-[20px] bg-[#202127] border border-white/10 hover:border-[#C8F542]/55 transition-colors duration-300 overflow-hidden grid grid-cols-1 lg:grid-cols-12 shadow-xl"
            >
              {/* Large Cinematic 16:9 Image Frame */}
              <div className="lg:col-span-7 xl:col-span-8 relative aspect-[16/9] lg:aspect-auto lg:min-h-[410px] overflow-hidden bg-[#14151A]">
                {renderCardMedia(card01, 'center')}
                {!isCardPlayingVideo(card01) && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#202127]/65 via-transparent to-transparent lg:bg-gradient-to-r lg:from-transparent lg:via-transparent lg:to-[#202127]/55"
                  />
                )}
              </div>

              {/* Integrated Dark Information Panel */}
              <div className="lg:col-span-5 xl:col-span-4 p-5 sm:p-8 lg:p-9 flex flex-col justify-center bg-[#202127]">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[11px] sm:text-xs font-mono-num font-bold uppercase tracking-widest text-[#C8F542]">
                    {card01.categoryLabel}
                  </span>
                  <span
                    aria-hidden="true"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.03] text-[#B5B5BC] transition-all duration-300 group-hover:border-[#C8F542]/50 group-hover:text-[#C8F542] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0 motion-reduce:group-hover:translate-y-0 shrink-0"
                  >
                    <ArrowUpRight className="w-4 h-4" />
                  </span>
                </div>

                <h3 className="mt-4 sm:mt-5 text-2xl sm:text-3xl font-extrabold tracking-tight text-white leading-tight">
                  {card01.title}
                </h3>

                <p className="mt-2.5 text-sm sm:text-base font-semibold text-white/90 leading-snug">
                  {card01.shortHeading}
                </p>

                <p className="mt-3 text-sm sm:text-[15px] text-[#B5B5BC] leading-relaxed">
                  {card01.description}
                </p>
              </div>
            </article>
          </ScrollRevealBlock>

          {/* RESOURCE CARD 02 — Vertical Editorial Portrait (Side-by-Side with Card 03) */}
          <ScrollRevealBlock
            delayMs={90}
            className="col-span-1 lg:col-span-6"
          >
            <article
              id={card02.id}
              data-slot-id={card02.slotId}
              className="group h-full rounded-[20px] bg-[#202127] border border-white/10 hover:border-[#C8F542]/55 transition-colors duration-300 overflow-hidden flex flex-col shadow-lg"
            >
              <div className="relative aspect-[4/5] sm:aspect-[5/5.2] lg:aspect-[4/3.6] overflow-hidden bg-[#14151A]">
                {renderCardMedia(card02, 'top-center')}
                {!isCardPlayingVideo(card02) && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#202127] via-[#202127]/15 to-transparent"
                  />
                )}
              </div>

              <div className="flex-1 p-3.5 sm:p-7 lg:p-8 flex flex-col justify-between bg-[#202127]">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] sm:text-xs font-mono-num font-bold uppercase tracking-wider sm:tracking-widest text-[#C8F542]">
                      <span className="sm:hidden">{card02.number} · AI Image</span>
                      <span className="hidden sm:inline">{card02.categoryLabel}</span>
                    </span>
                    <span
                      aria-hidden="true"
                      className="inline-flex sm:h-8 sm:w-8 items-center justify-center sm:rounded-full sm:border sm:border-white/10 sm:bg-white/[0.03] text-[#B5B5BC] transition-all duration-300 sm:group-hover:border-[#C8F542]/50 group-hover:text-[#C8F542] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0 motion-reduce:group-hover:translate-y-0 shrink-0"
                    >
                      <ArrowUpRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </span>
                  </div>

                  <h3 className="mt-2 sm:mt-4 min-h-[2.6em] sm:min-h-0 text-[15px] sm:text-2xl font-extrabold tracking-tight text-white leading-snug">
                    {card02.title}
                  </h3>

                  <p className="mt-1.5 sm:mt-2 text-xs sm:text-[15px] font-semibold text-white/90 leading-snug">
                    {card02.shortHeading}
                  </p>

                  <p className="mt-2 sm:mt-2.5 text-[11px] sm:text-sm text-[#B5B5BC] leading-relaxed">
                    {card02.description}
                  </p>
                </div>
              </div>
            </article>
          </ScrollRevealBlock>

          {/* RESOURCE CARD 03 — Vertical 3D Animated Character (Side-by-Side with Card 02) */}
          <ScrollRevealBlock
            delayMs={170}
            className="col-span-1 lg:col-span-6"
          >
            <article
              id={card03.id}
              data-slot-id={card03.slotId}
              className="group h-full rounded-[20px] bg-[#202127] border border-white/10 hover:border-[#C8F542]/55 transition-colors duration-300 overflow-hidden flex flex-col shadow-lg"
            >
              <div className="relative aspect-[4/5] sm:aspect-[5/5.2] lg:aspect-[4/3.6] overflow-hidden bg-[#14151A]">
                {renderCardMedia(card03, 'top-center')}
                {!isCardPlayingVideo(card03) && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#202127] via-[#202127]/15 to-transparent"
                  />
                )}
              </div>

              <div className="flex-1 p-3.5 sm:p-7 lg:p-8 flex flex-col justify-between bg-[#202127]">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] sm:text-xs font-mono-num font-bold uppercase tracking-wider sm:tracking-widest text-[#C8F542]">
                      <span className="sm:hidden">{card03.number} · Animation</span>
                      <span className="hidden sm:inline">{card03.categoryLabel}</span>
                    </span>
                    <span
                      aria-hidden="true"
                      className="inline-flex sm:h-8 sm:w-8 items-center justify-center sm:rounded-full sm:border sm:border-white/10 sm:bg-white/[0.03] text-[#B5B5BC] transition-all duration-300 sm:group-hover:border-[#C8F542]/50 group-hover:text-[#C8F542] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0 motion-reduce:group-hover:translate-y-0 shrink-0"
                    >
                      <ArrowUpRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </span>
                  </div>

                  <h3 className="mt-2 sm:mt-4 min-h-[2.6em] sm:min-h-0 text-[15px] sm:text-2xl font-extrabold tracking-tight text-white leading-snug">
                    {card03.title}
                  </h3>

                  <p className="mt-1.5 sm:mt-2 text-xs sm:text-[15px] font-semibold text-white/90 leading-snug">
                    {card03.shortHeading}
                  </p>

                  <p className="mt-2 sm:mt-2.5 text-[11px] sm:text-sm text-[#B5B5BC] leading-relaxed">
                    {card03.description}
                  </p>
                </div>
              </div>
            </article>
          </ScrollRevealBlock>

          {/* RESOURCE CARD 04 — Wide Showcase Card Underneath */}
          <ScrollRevealBlock
            delayMs={120}
            className="col-span-2 lg:col-span-12"
          >
            <article
              id={card04.id}
              data-slot-id={card04.slotId}
              className="group h-full rounded-[20px] bg-[#202127] border border-white/10 hover:border-[#C8F542]/55 transition-colors duration-300 overflow-hidden grid grid-cols-1 lg:grid-cols-12 shadow-xl"
            >
              {/* Widescreen 16:9 Commercial Product Frame (Top on Mobile, Right on Desktop for Asymmetric Rhythm) */}
              <div className="order-1 lg:order-2 lg:col-span-7 xl:col-span-8 relative aspect-[16/9] lg:aspect-auto lg:min-h-[380px] overflow-hidden bg-[#14151A]">
                {renderCardMedia(card04, 'center')}
                {!isCardPlayingVideo(card04) && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#202127]/65 via-transparent to-transparent lg:bg-gradient-to-l lg:from-transparent lg:via-transparent lg:to-[#202127]/60"
                  />
                )}
              </div>

              {/* Integrated Dark Information Panel */}
              <div className="order-2 lg:order-1 lg:col-span-5 xl:col-span-4 p-5 sm:p-8 lg:p-9 flex flex-col justify-center bg-[#202127]">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[11px] sm:text-xs font-mono-num font-bold uppercase tracking-widest text-[#C8F542]">
                    {card04.categoryLabel}
                  </span>
                  <span
                    aria-hidden="true"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.03] text-[#B5B5BC] transition-all duration-300 group-hover:border-[#C8F542]/50 group-hover:text-[#C8F542] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0 motion-reduce:group-hover:translate-y-0 shrink-0"
                  >
                    <ArrowUpRight className="w-4 h-4" />
                  </span>
                </div>

                <h3 className="mt-4 sm:mt-5 text-2xl sm:text-3xl font-extrabold tracking-tight text-white leading-tight">
                  {card04.title}
                </h3>

                <p className="mt-2.5 text-sm sm:text-base font-semibold text-white/90 leading-snug">
                  {card04.shortHeading}
                </p>

                <p className="mt-3 text-sm sm:text-[15px] text-[#B5B5BC] leading-relaxed">
                  {card04.description}
                </p>
              </div>
            </article>
          </ScrollRevealBlock>
        </div>
        )}

        {/* 3. Distinctive Dark-Green / Charcoal Weekly Discovery Panel + Closing Band */}
        {!hidden.has('closingBand') && (
          <>
            <ScrollRevealBlock delayMs={140} className="mt-6 sm:mt-8">
              <div
                id="weekly-discovery-panel"
                className="relative overflow-hidden rounded-[20px] border border-[#C8F542]/25 bg-gradient-to-br from-[#142019] via-[#17211C] to-[#1B1D23] p-6 sm:p-9 lg:p-11"
                data-palette-surface="true"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-[#C8F542]/10 blur-3xl"
                />
                <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                  <div className="max-w-2xl">
                    <div className="flex items-center gap-2.5">
                      <Sparkles
                        className="w-4 h-4 text-[#C8F542] shrink-0"
                        aria-hidden="true"
                      />
                      <p className="text-xs font-mono-num font-bold uppercase tracking-[0.2em] text-[#C8F542]">
                        {copy.weeklyDiscovery.label}
                      </p>
                    </div>
                    <h3 className="mt-3 text-2xl sm:text-3xl font-extrabold tracking-tight text-white leading-tight">
                      {copy.weeklyDiscovery.headline}
                    </h3>
                    <p className="mt-3 text-sm sm:text-base text-[#B5B5BC] leading-relaxed">
                      {copy.weeklyDiscovery.description}
                    </p>
                  </div>

                  <div
                    aria-hidden="true"
                    className="hidden sm:flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-[#C8F542]/25 bg-[#101114]/60 text-[#C8F542]"
                  >
                    <Sparkles className="w-7 h-7" />
                  </div>
                </div>
              </div>
            </ScrollRevealBlock>

            {/* 4. Closing Message & Call to Action */}
            <ScrollRevealBlock
              delayMs={180}
              className="mt-12 sm:mt-16 pt-8 sm:pt-10 border-t border-white/10 text-center max-w-2xl mx-auto"
            >
              <EditorialStatementStream
                statements={composeEditorialStatements(copy.closing.message, {
                  idPrefix: 'solution-closing',
                  emphasisRules: SOLUTION_EDITORIAL_PRESET.emphasisRules,
                  curatedOverrides:
                    SOLUTION_EDITORIAL_PRESET.curatedOverrides,
                })}
                theme="dark"
                size="lg"
                align="center"
              />

              <div className="mt-6 sm:mt-7 flex flex-col items-center">
                <a
                  id="solution-whatsapp-cta"
                  href={whatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    if (onInitiateCheckout) {
                      e.preventDefault();
                      onInitiateCheckout('solution');
                    }
                  }}
                  className="inline-flex w-full sm:w-auto sm:min-w-[300px] items-center justify-center min-h-[54px] rounded-xl bg-[#C8F542] px-8 py-3.5 text-sm sm:text-base font-extrabold tracking-wide text-[#101114] hover:bg-[#d4f862] transition-colors shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F542] cursor-pointer"
                >
                  <span>{copy.closing.ctaLabel}</span>
                </a>

                <p className="mt-3.5 text-xs sm:text-sm text-[#B5B5BC]">
                  {subtextPrefix}
                  {hasPriceToken && (
                    <span className="font-mono-num font-semibold text-white">
                      {formattedActivePrice}
                    </span>
                  )}
                  {subtextSuffix}
                </p>
              </div>
            </ScrollRevealBlock>
          </>
        )}
      </div>
      {bottomBlocks && (
        <div className="mx-auto max-w-6xl px-4 sm:px-8 lg:px-10 mt-10 sm:mt-12">
          {bottomBlocks}
        </div>
      )}
    </section>
  );
});

SolutionSection.displayName = 'SolutionSection';
