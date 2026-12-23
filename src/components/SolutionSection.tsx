import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Pencil, Play, Sparkles } from 'lucide-react';
import { useOptionalVisualEditor } from '../context/VisualEditorContext';
import { SolutionResourceCard } from '../data/landingContent';
import type { HeroOfferPresentation } from '../utils/heroOffer';
import {
  MediaFocalPosition,
  SectionAssignmentRecord,
  getCloudinaryResponsiveImageAttrs,
  resolveCroppedMediaFrame,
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
import { getFocalPositionStyle } from '../utils/visualEditor';
import { InlineBlocksAnchor } from './DynamicBlocksRenderer';
import {
  EditorialSalesText,
  EditorialStatementStream,
} from './EditorialSalesText';
import { EditableRichText } from './visual-editor/EditableRichText';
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
  offer?: HeroOfferPresentation;
  deadlineMs?: number | null;
  serverClockOffsetMs?: number;
  onInitiateCheckout?: (source: string) => void;
  onOpenRecoveryModal?: () => void;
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
  offer,
  deadlineMs,
  serverClockOffsetMs,
  onInitiateCheckout,
  onOpenRecoveryModal,
  copy = DEFAULT_SOLUTION_COPY,
  sectionConfig,
  topBlocks,
  bottomBlocks,
}) => {
  const ve = useOptionalVisualEditor();
  const isActivelyEditing = Boolean(ve?.isActivelyEditing);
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

  const getCardFrameSpec = (card: SolutionResourceCard) => {
    const assigned = assignments[card.slotId];
    const mediaMeta = ve?.activeMediaSettings[card.slotId];
    const hasCustomLiveMedia = Boolean(
      !mediaMeta?.hidden &&
        assigned &&
        assigned.visible !== false &&
        assigned.resourceType !== 'none' &&
        assigned.secureUrl &&
        failedUrls[card.slotId] !== assigned.secureUrl
    );
    const frame = resolveCroppedMediaFrame({
      url: hasCustomLiveMedia ? assigned?.secureUrl : undefined,
      explicitAspectRatio: mediaMeta?.aspectRatio,
      customAspect: mediaMeta?.customAspect,
      explicitObjectFit: mediaMeta?.objectFit || assigned?.objectFit,
      fallbackObjectFit: 'cover',
    });
    return {
      hasCustomLiveMedia,
      isImage: hasCustomLiveMedia && !isPlayableVideoAssignment(assigned),
      frame,
    };
  };

  const renderCardMedia = (
    card: SolutionResourceCard,
    defaultFocalPosition: MediaFocalPosition = 'center'
  ) => {
    const assigned = assignments[card.slotId];
    const mediaMeta = ve?.activeMediaSettings[card.slotId];
    const isMediaHidden = Boolean(mediaMeta?.hidden);
    const { hasCustomLiveMedia, frame } = getCardFrameSpec(card);
    const presentation = resolveSlotPresentation(assigned, {
      focalPosition: mediaMeta?.focalPosition || defaultFocalPosition,
      objectFit: frame.effectiveObjectFit,
      altText: card.imageAlt,
    });
    const effectiveFit = frame.effectiveObjectFit;
    const effectiveFocal =
      mediaMeta?.focalPosition || assigned?.focalPosition || defaultFocalPosition;
    const fallbackAsset = GENERATED_SOLUTION_IMAGES[card.imageKey];

    const openInspector = (e: React.MouseEvent) => {
      if (!isActivelyEditing || !ve) return;
      e.preventDefault();
      e.stopPropagation();
      ve.openMediaInspector({
        kind: 'assignment',
        slotId: card.slotId,
        title: card.title,
        defaultAspect: 'auto',
        expectedType: 'any',
      });
    };

    const editButtonOverlay = isActivelyEditing ? (
      <button
        type="button"
        onClick={openInspector}
        className="absolute top-3 left-3 z-30 inline-flex items-center gap-1.5 rounded-lg border border-[#C8F542] bg-[#101323]/92 px-2.5 py-1 text-[11px] font-bold text-[#C8F542] shadow-md hover:bg-[#101323] cursor-pointer"
      >
        <Pencil className="h-3 w-3" aria-hidden="true" />
        <span>{isMediaHidden ? 'Hidden · Restore' : 'Edit Media'}</span>
      </button>
    ) : null;

    if (isMediaHidden) {
      return (
        <div
          onClick={openInspector}
          className="relative flex h-full w-full items-center justify-center bg-[#14151A] p-4 text-center cursor-pointer"
        >
          {editButtonOverlay}
          <p className="text-xs text-[#9BA3B8]">
            Media hidden. Click Edit Media to restore.
          </p>
        </div>
      );
    }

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
            mediaMeta?.posterUrl ||
            (failedPosters[card.slotId] === assigned.secureUrl
              ? undefined
              : posters[posterIdx]);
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
            <div onClick={openInspector} className="relative h-full w-full">
              {editButtonOverlay}
              <video
                key={activeUrl}
                ref={(el) => {
                  videoRefs.current[card.slotId] = el;
                }}
                data-solution-video={card.slotId}
                data-playing={videoState.isCardPlaying ? 'true' : 'false'}
                src={activeUrl}
                poster={resolvedPosterSrc}
                controls={mediaMeta?.controls ?? videoState.shouldRenderControls}
                muted={mediaMeta?.muted ?? false}
                loop={mediaMeta?.loop ?? false}
                autoPlay={mediaMeta?.autoPlay ?? false}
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
                style={{
                  objectFit: effectiveFit,
                  objectPosition: getFocalPositionStyle(effectiveFocal),
                }}
                className="h-full w-full"
              />
              {videoState.showPlayOverlay && !isActivelyEditing && (
                <>
                  <img
                    src={resolvedPosterSrc}
                    alt={presentation.altText}
                    referrerPolicy="no-referrer"
                    onError={handlePosterError}
                    style={{
                      objectFit: effectiveFit,
                      objectPosition: getFocalPositionStyle(effectiveFocal),
                    }}
                    className="pointer-events-none absolute inset-0 z-10 h-full w-full"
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
          <div
            onClick={openInspector}
            className={`relative w-full ${
              frame.cssAspectRatio ? 'h-full' : ''
            } ${isActivelyEditing ? 'cursor-pointer' : ''}`}
          >
            {editButtonOverlay}
            <img
              src={responsiveImage?.src || activeUrl}
              srcSet={responsiveImage?.srcSet}
              sizes={responsiveImage?.sizes}
              alt={presentation.altText}
              referrerPolicy="no-referrer"
              loading="lazy"
              decoding="async"
              onError={handleMediaError}
              style={{
                objectFit: effectiveFit,
                objectPosition: getFocalPositionStyle(effectiveFocal),
              }}
              className={`${
                frame.cssAspectRatio ? 'block h-full w-full' : 'block w-full h-auto'
              } transition-transform duration-700 ease-out group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100`}
            />
          </div>
        );
      }
    }

    return (
      <div
        onClick={openInspector}
        className={`relative h-full w-full ${isActivelyEditing ? 'cursor-pointer' : ''}`}
      >
        {editButtonOverlay}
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
          style={{
            objectFit: effectiveFit,
            objectPosition: getFocalPositionStyle(effectiveFocal),
          }}
          className="h-full w-full transition-transform duration-700 ease-out group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
      </div>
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
              editableFields={{
                kickerKey: 'solution_kicker',
                headlineKey: 'solution_headline',
                paragraphKeys: copy.paragraphs.map(
                  (_, idx) => `solution_intro_${idx + 1}`
                ),
                sectionId: sectionConfig?.sectionId,
              }}
            />
            {offer && (
              <InlineBlocksAnchor
                section={sectionConfig}
                afterElementId="the-solution-intro-end"
                whatsAppUrl={whatsAppUrl}
                offer={offer}
                deadlineMs={deadlineMs}
                serverClockOffsetMs={serverClockOffsetMs}
                onOpenRecoveryModal={onOpenRecoveryModal}
              />
            )}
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
              className="group h-full rounded-[20px] bg-[#202127] border border-white/10 hover:border-[#C8F542]/55 transition-colors duration-300 overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-center shadow-xl"
            >
              {/* Large Cinematic Image Frame */}
              {(() => {
                const spec = getCardFrameSpec(card01);
                const useNaturalOrCropped = spec.isImage;
                return (
                  <div
                    style={
                      useNaturalOrCropped && spec.frame.cssAspectRatio
                        ? { aspectRatio: spec.frame.cssAspectRatio }
                        : undefined
                    }
                    className={`lg:col-span-7 xl:col-span-8 relative overflow-hidden bg-[#14151A] ${
                      useNaturalOrCropped
                        ? 'w-full lg:self-center'
                        : 'aspect-[16/9] lg:aspect-auto lg:min-h-[410px] lg:h-full'
                    }`}
                  >
                    {renderCardMedia(card01, 'center')}
                    {!isCardPlayingVideo(card01) && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#202127]/65 via-transparent to-transparent lg:bg-gradient-to-r lg:from-transparent lg:via-transparent lg:to-[#202127]/55"
                      />
                    )}
                  </div>
                );
              })()}

              {/* Integrated Dark Information Panel */}
              <div className="lg:col-span-5 xl:col-span-4 p-5 sm:p-8 lg:p-9 flex flex-col justify-center bg-[#202127]">
                <div className="flex items-center justify-between gap-3">
                  <EditableRichText
                    fieldKey={`solution_card_${card01.number}_category`}
                    value={card01.categoryLabel}
                    as="span"
                    label={`Card ${card01.number} Category`}
                    multiline={false}
                    className="text-[11px] sm:text-xs font-mono-num font-bold uppercase tracking-widest text-[#C8F542]"
                  />
                  <span
                    aria-hidden="true"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.03] text-[#B5B5BC] transition-all duration-300 group-hover:border-[#C8F542]/50 group-hover:text-[#C8F542] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0 motion-reduce:group-hover:translate-y-0 shrink-0"
                  >
                    <ArrowUpRight className="w-4 h-4" />
                  </span>
                </div>

                <EditableRichText
                  fieldKey={`solution_card_${card01.number}_title`}
                  value={card01.title}
                  as="h3"
                  label={`Card ${card01.number} Title`}
                  multiline={false}
                  className="mt-4 sm:mt-5 text-2xl sm:text-3xl font-extrabold tracking-tight text-white leading-tight"
                />

                <EditableRichText
                  fieldKey={`solution_card_${card01.number}_short_heading`}
                  value={card01.shortHeading}
                  as="p"
                  label={`Card ${card01.number} Short Heading`}
                  multiline={false}
                  className="mt-2.5 text-sm sm:text-base font-semibold text-white/90 leading-snug"
                />

                <EditableRichText
                  fieldKey={`solution_card_${card01.number}_description`}
                  value={card01.description}
                  as="p"
                  label={`Card ${card01.number} Description`}
                  className="mt-3 text-sm sm:text-[15px] text-[#B5B5BC] leading-relaxed"
                />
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
              {(() => {
                const spec = getCardFrameSpec(card02);
                const useNaturalOrCropped = spec.isImage;
                return (
                  <div
                    style={
                      useNaturalOrCropped && spec.frame.cssAspectRatio
                        ? { aspectRatio: spec.frame.cssAspectRatio }
                        : undefined
                    }
                    className={`relative overflow-hidden bg-[#14151A] ${
                      useNaturalOrCropped
                        ? 'w-full'
                        : 'aspect-[4/5] sm:aspect-[5/5.2] lg:aspect-[4/3.6]'
                    }`}
                  >
                    {renderCardMedia(card02, 'top-center')}
                    {!isCardPlayingVideo(card02) && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#202127] via-[#202127]/15 to-transparent"
                      />
                    )}
                  </div>
                );
              })()}

              <div className="flex-1 p-3.5 sm:p-7 lg:p-8 flex flex-col justify-between bg-[#202127]">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] sm:text-xs font-mono-num font-bold uppercase tracking-wider sm:tracking-widest text-[#C8F542]">
                      {isActivelyEditing ? (
                        <EditableRichText
                          fieldKey={`solution_card_${card02.number}_category`}
                          value={card02.categoryLabel}
                          as="span"
                          label={`Card ${card02.number} Category`}
                          multiline={false}
                        />
                      ) : card02.categoryLabel.trim().length > 0 ? (
                        card02.categoryLabel
                      ) : null}
                    </span>
                    <span
                      aria-hidden="true"
                      className="inline-flex sm:h-8 sm:w-8 items-center justify-center sm:rounded-full sm:border sm:border-white/10 sm:bg-white/[0.03] text-[#B5B5BC] transition-all duration-300 sm:group-hover:border-[#C8F542]/50 group-hover:text-[#C8F542] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0 motion-reduce:group-hover:translate-y-0 shrink-0"
                    >
                      <ArrowUpRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </span>
                  </div>

                  <EditableRichText
                    fieldKey={`solution_card_${card02.number}_title`}
                    value={card02.title}
                    as="h3"
                    label={`Card ${card02.number} Title`}
                    multiline={false}
                    className="mt-2 sm:mt-4 min-h-[2.6em] sm:min-h-0 text-[15px] sm:text-2xl font-extrabold tracking-tight text-white leading-snug"
                  />

                  <EditableRichText
                    fieldKey={`solution_card_${card02.number}_short_heading`}
                    value={card02.shortHeading}
                    as="p"
                    label={`Card ${card02.number} Short Heading`}
                    multiline={false}
                    className="mt-1.5 sm:mt-2 text-xs sm:text-[15px] font-semibold text-white/90 leading-snug"
                  />

                  <EditableRichText
                    fieldKey={`solution_card_${card02.number}_description`}
                    value={card02.description}
                    as="p"
                    label={`Card ${card02.number} Description`}
                    className="mt-2 sm:mt-2.5 text-[11px] sm:text-sm text-[#B5B5BC] leading-relaxed"
                  />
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
              {(() => {
                const spec = getCardFrameSpec(card03);
                const useNaturalOrCropped = spec.isImage;
                return (
                  <div
                    style={
                      useNaturalOrCropped && spec.frame.cssAspectRatio
                        ? { aspectRatio: spec.frame.cssAspectRatio }
                        : undefined
                    }
                    className={`relative overflow-hidden bg-[#14151A] ${
                      useNaturalOrCropped
                        ? 'w-full'
                        : 'aspect-[4/5] sm:aspect-[5/5.2] lg:aspect-[4/3.6]'
                    }`}
                  >
                    {renderCardMedia(card03, 'top-center')}
                    {!isCardPlayingVideo(card03) && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#202127] via-[#202127]/15 to-transparent"
                      />
                    )}
                  </div>
                );
              })()}

              <div className="flex-1 p-3.5 sm:p-7 lg:p-8 flex flex-col justify-between bg-[#202127]">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] sm:text-xs font-mono-num font-bold uppercase tracking-wider sm:tracking-widest text-[#C8F542]">
                      {isActivelyEditing ? (
                        <EditableRichText
                          fieldKey={`solution_card_${card03.number}_category`}
                          value={card03.categoryLabel}
                          as="span"
                          label={`Card ${card03.number} Category`}
                          multiline={false}
                        />
                      ) : card03.categoryLabel.trim().length > 0 ? (
                        card03.categoryLabel
                      ) : null}
                    </span>
                    <span
                      aria-hidden="true"
                      className="inline-flex sm:h-8 sm:w-8 items-center justify-center sm:rounded-full sm:border sm:border-white/10 sm:bg-white/[0.03] text-[#B5B5BC] transition-all duration-300 sm:group-hover:border-[#C8F542]/50 group-hover:text-[#C8F542] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0 motion-reduce:group-hover:translate-y-0 shrink-0"
                    >
                      <ArrowUpRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </span>
                  </div>

                  <EditableRichText
                    fieldKey={`solution_card_${card03.number}_title`}
                    value={card03.title}
                    as="h3"
                    label={`Card ${card03.number} Title`}
                    multiline={false}
                    className="mt-2 sm:mt-4 min-h-[2.6em] sm:min-h-0 text-[15px] sm:text-2xl font-extrabold tracking-tight text-white leading-snug"
                  />

                  <EditableRichText
                    fieldKey={`solution_card_${card03.number}_short_heading`}
                    value={card03.shortHeading}
                    as="p"
                    label={`Card ${card03.number} Short Heading`}
                    multiline={false}
                    className="mt-1.5 sm:mt-2 text-xs sm:text-[15px] font-semibold text-white/90 leading-snug"
                  />

                  <EditableRichText
                    fieldKey={`solution_card_${card03.number}_description`}
                    value={card03.description}
                    as="p"
                    label={`Card ${card03.number} Description`}
                    className="mt-2 sm:mt-2.5 text-[11px] sm:text-sm text-[#B5B5BC] leading-relaxed"
                  />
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
              className="group h-full rounded-[20px] bg-[#202127] border border-white/10 hover:border-[#C8F542]/55 transition-colors duration-300 overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-center shadow-xl"
            >
              {/* Widescreen Commercial Product Frame (Top on Mobile, Right on Desktop for Asymmetric Rhythm) */}
              {(() => {
                const spec = getCardFrameSpec(card04);
                const useNaturalOrCropped = spec.isImage;
                return (
                  <div
                    style={
                      useNaturalOrCropped && spec.frame.cssAspectRatio
                        ? { aspectRatio: spec.frame.cssAspectRatio }
                        : undefined
                    }
                    className={`order-1 lg:order-2 lg:col-span-7 xl:col-span-8 relative overflow-hidden bg-[#14151A] ${
                      useNaturalOrCropped
                        ? 'w-full lg:self-center'
                        : 'aspect-[16/9] lg:aspect-auto lg:min-h-[380px] lg:h-full'
                    }`}
                  >
                    {renderCardMedia(card04, 'center')}
                    {!isCardPlayingVideo(card04) && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#202127]/65 via-transparent to-transparent lg:bg-gradient-to-l lg:from-transparent lg:via-transparent lg:to-[#202127]/60"
                      />
                    )}
                  </div>
                );
              })()}

              {/* Integrated Dark Information Panel */}
              <div className="order-2 lg:order-1 lg:col-span-5 xl:col-span-4 p-5 sm:p-8 lg:p-9 flex flex-col justify-center bg-[#202127]">
                <div className="flex items-center justify-between gap-3">
                  <EditableRichText
                    fieldKey={`solution_card_${card04.number}_category`}
                    value={card04.categoryLabel}
                    as="span"
                    label={`Card ${card04.number} Category`}
                    multiline={false}
                    className="text-[11px] sm:text-xs font-mono-num font-bold uppercase tracking-widest text-[#C8F542]"
                  />
                  <span
                    aria-hidden="true"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.03] text-[#B5B5BC] transition-all duration-300 group-hover:border-[#C8F542]/50 group-hover:text-[#C8F542] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0 motion-reduce:group-hover:translate-y-0 shrink-0"
                  >
                    <ArrowUpRight className="w-4 h-4" />
                  </span>
                </div>

                <EditableRichText
                  fieldKey={`solution_card_${card04.number}_title`}
                  value={card04.title}
                  as="h3"
                  label={`Card ${card04.number} Title`}
                  multiline={false}
                  className="mt-4 sm:mt-5 text-2xl sm:text-3xl font-extrabold tracking-tight text-white leading-tight"
                />

                <EditableRichText
                  fieldKey={`solution_card_${card04.number}_short_heading`}
                  value={card04.shortHeading}
                  as="p"
                  label={`Card ${card04.number} Short Heading`}
                  multiline={false}
                  className="mt-2.5 text-sm sm:text-base font-semibold text-white/90 leading-snug"
                />

                <EditableRichText
                  fieldKey={`solution_card_${card04.number}_description`}
                  value={card04.description}
                  as="p"
                  label={`Card ${card04.number} Description`}
                  className="mt-3 text-sm sm:text-[15px] text-[#B5B5BC] leading-relaxed"
                />
              </div>
            </article>
          </ScrollRevealBlock>
        </div>
        )}

        {offer && (
          <InlineBlocksAnchor
            section={sectionConfig}
            afterElementId="solution-after-grid"
            whatsAppUrl={whatsAppUrl}
            offer={offer}
            deadlineMs={deadlineMs}
            serverClockOffsetMs={serverClockOffsetMs}
            onOpenRecoveryModal={onOpenRecoveryModal}
          />
        )}

        {/* 3. Distinctive Dark-Green / Charcoal Weekly Discovery Panel + Closing Band */}
        {!hidden.has('closingBand') && (
          <>
            {(isActivelyEditing ||
              copy.weeklyDiscovery.label.trim().length > 0 ||
              copy.weeklyDiscovery.headline.trim().length > 0 ||
              copy.weeklyDiscovery.description.trim().length > 0) && (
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
                      {(isActivelyEditing ||
                        copy.weeklyDiscovery.label.trim().length > 0) && (
                        <div className="flex items-center gap-2.5">
                          <Sparkles
                            className="w-4 h-4 text-[#C8F542] shrink-0"
                            aria-hidden="true"
                          />
                          <EditableRichText
                            fieldKey="solution_weekly_label"
                            value={copy.weeklyDiscovery.label}
                            as="p"
                            label="Weekly Discovery Eyebrow"
                            multiline={false}
                            className="text-xs font-mono-num font-bold uppercase tracking-[0.2em] text-[#C8F542]"
                          />
                        </div>
                      )}
                      <EditableRichText
                        fieldKey="solution_weekly_headline"
                        value={copy.weeklyDiscovery.headline}
                        as="h3"
                        label="Weekly Discovery Headline"
                        className="mt-3 text-2xl sm:text-3xl font-extrabold tracking-tight text-white leading-tight"
                      />
                      <EditableRichText
                        fieldKey="solution_weekly_description"
                        value={copy.weeklyDiscovery.description}
                        as="p"
                        label="Weekly Discovery Description"
                        className="mt-3 text-sm sm:text-base text-[#B5B5BC] leading-relaxed"
                      />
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
            )}

            {/* 4. Closing Message & Call to Action */}
            {(isActivelyEditing ||
              copy.closing.message.trim().length > 0 ||
              copy.closing.ctaLabel.trim().length > 0 ||
              copy.closing.subtextTemplate.trim().length > 0) && (
              <ScrollRevealBlock
                delayMs={180}
                className="mt-12 sm:mt-16 pt-8 sm:pt-10 border-t border-white/10 text-center max-w-2xl mx-auto"
              >
                {isActivelyEditing || ve?.activeTextStyles.solution_closing_message ? (
                  <EditableRichText
                    fieldKey="solution_closing_message"
                    value={copy.closing.message}
                    as="p"
                    label="Solution Closing Message"
                    className="text-[17px] sm:text-[19px] lg:text-[21px] text-[#C8D0E4] leading-[1.62] whitespace-pre-line"
                  />
                ) : (
                  copy.closing.message.trim().length > 0 && (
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
                  )
                )}

                {(isActivelyEditing ||
                  copy.closing.ctaLabel.trim().length > 0 ||
                  copy.closing.subtextTemplate.trim().length > 0) && (
                  <div className="mt-6 sm:mt-7 flex flex-col items-center">
                    {(isActivelyEditing ||
                      copy.closing.ctaLabel.trim().length > 0) && (
                      <a
                        id="solution-whatsapp-cta"
                        href={whatsAppUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => {
                          if (isActivelyEditing) {
                            e.preventDefault();
                            return;
                          }
                          if (onInitiateCheckout) {
                            e.preventDefault();
                            onInitiateCheckout('solution');
                          }
                        }}
                        className="inline-flex w-full sm:w-auto sm:min-w-[300px] items-center justify-center min-h-[54px] rounded-xl bg-[#C8F542] px-8 py-3.5 text-sm sm:text-base font-extrabold tracking-wide text-[#101114] hover:bg-[#d4f862] transition-colors shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F542] cursor-pointer"
                      >
                        <EditableRichText
                          fieldKey="solution_closing_cta"
                          value={copy.closing.ctaLabel}
                          as="span"
                          label="Solution CTA Button"
                          multiline={false}
                          insideInteractive
                        />
                      </a>
                    )}

                    {isActivelyEditing ? (
                      <EditableRichText
                        fieldKey="solution_closing_subtext"
                        value={copy.closing.subtextTemplate}
                        as="p"
                        label="Solution CTA Subtext ({PRICE})"
                        multiline={false}
                        className="mt-3.5 text-xs sm:text-sm text-[#B5B5BC]"
                      />
                    ) : (
                      copy.closing.subtextTemplate.trim().length > 0 && (
                        <p className="mt-3.5 text-xs sm:text-sm text-[#B5B5BC]">
                          {subtextPrefix}
                          {hasPriceToken && (
                            <span className="font-mono-num font-semibold text-white">
                              {formattedActivePrice}
                            </span>
                          )}
                          {subtextSuffix}
                        </p>
                      )
                    )}
                  </div>
                )}
              </ScrollRevealBlock>
            )}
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
