import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pencil, Play, Sparkles } from 'lucide-react';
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
  resolveStoryVideoFrameSpec,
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
  const [naturalSizes, setNaturalSizes] = useState<
    Record<string, { width: number; height: number }>
  >({});
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});

  const recordNaturalSize = useCallback(
    (slotId: string, width: number, height: number) => {
      if (!(width > 0 && height > 0)) return;
      setNaturalSizes((prev) => {
        const current = prev[slotId];
        if (current && current.width === width && current.height === height) {
          return prev;
        }
        return { ...prev, [slotId]: { width, height } };
      });
    },
    []
  );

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
      fallbackObjectFit: 'contain',
    });
    const fallbackAsset = GENERATED_SOLUTION_IMAGES[card.imageKey];
    const detected = naturalSizes[card.slotId];
    const storyFrame = resolveStoryVideoFrameSpec({
      naturalWidth: hasCustomLiveMedia
        ? detected?.width
        : fallbackAsset.width,
      naturalHeight: hasCustomLiveMedia
        ? detected?.height
        : fallbackAsset.height,
      explicitAspectRatio: frame.cssAspectRatio,
      fallbackAspectRatio: card.aspectRatio,
    });
    return {
      hasCustomLiveMedia,
      isImage: hasCustomLiveMedia && !isPlayableVideoAssignment(assigned),
      frame,
      storyFrame,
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
                onLoadedMetadata={(e) =>
                  recordNaturalSize(
                    card.slotId,
                    e.currentTarget.videoWidth,
                    e.currentTarget.videoHeight
                  )
                }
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
                className="block h-full w-full"
              />
              {videoState.showPlayOverlay && !isActivelyEditing && (
                <>
                  <img
                    src={resolvedPosterSrc}
                    alt={presentation.altText}
                    referrerPolicy="no-referrer"
                    onLoad={(e) =>
                      recordNaturalSize(
                        card.slotId,
                        e.currentTarget.naturalWidth,
                        e.currentTarget.naturalHeight
                      )
                    }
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
                    className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2.5 bg-black/25 hover:bg-black/35 transition-colors cursor-pointer group/play focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F542]"
                  >
                    <span className="flex h-16 w-16 sm:h-[72px] sm:w-[72px] items-center justify-center rounded-full bg-[#C8F542] text-[#101323] shadow-2xl transition-transform duration-200 group-hover/play:scale-105">
                      <Play className="w-6 h-6 sm:w-7 sm:h-7 fill-current ml-0.5" aria-hidden="true" />
                    </span>
                    <span className="text-xs font-bold tracking-wide text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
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
            className={`relative h-full w-full ${isActivelyEditing ? 'cursor-pointer' : ''}`}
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
              onLoad={(e) =>
                recordNaturalSize(
                  card.slotId,
                  e.currentTarget.naturalWidth,
                  e.currentTarget.naturalHeight
                )
              }
              onError={handleMediaError}
              style={{
                objectFit: effectiveFit,
                objectPosition: getFocalPositionStyle(effectiveFocal),
              }}
              className="block h-full w-full"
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

        {/* 2. Personal Storytelling Video Sequence (Prominent Video on Top + Conversational Message Underneath) */}
        {!hidden.has('resourceCards') && (
          <div
            id="solution-editorial-grid"
            className="mt-14 sm:mt-20 lg:mt-24 max-w-4xl mx-auto"
          >
            {copy.cards.map((card, index) => {
              const spec = getCardFrameSpec(card);
              const defaultFocal: MediaFocalPosition =
                card.aspectRatio === '4:5' ? 'top-center' : 'center';
              const hasCategory = card.categoryLabel.trim().length > 0;
              const hasTitle = card.title.trim().length > 0;
              const hasShortHeading = card.shortHeading.trim().length > 0;
              const hasDescription = card.description.trim().length > 0;

              return (
                <ScrollRevealBlock
                  key={card.id}
                  delayMs={Math.min(index * 60, 180)}
                  className={
                    index > 0
                      ? 'mt-16 pt-16 sm:mt-24 sm:pt-24 lg:mt-28 lg:pt-28 border-t border-white/10'
                      : ''
                  }
                >
                  <article
                    id={card.id}
                    data-slot-id={card.slotId}
                    data-story-layout="video-then-message"
                    data-media-orientation={spec.storyFrame.orientation}
                    className="flex flex-col items-center"
                  >
                    {/* 1. Prominent Video Displayed at the Top */}
                    <div
                      style={{ aspectRatio: spec.storyFrame.aspectRatioCss }}
                      className={`relative w-full ${spec.storyFrame.maxWidthClass} mx-auto overflow-hidden rounded-2xl bg-[#14151A] ring-1 ring-white/10 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.75)]`}
                    >
                      {renderCardMedia(card, defaultFocal)}
                    </div>

                    {/* 2. Personal, Conversational Message Immediately Underneath */}
                    {(isActivelyEditing ||
                      hasCategory ||
                      hasTitle ||
                      hasShortHeading ||
                      hasDescription) && (
                      <div className="mt-7 sm:mt-9 lg:mt-10 w-full max-w-[60ch] mx-auto px-1 sm:px-2">
                        {(isActivelyEditing || hasCategory) && (
                          <div className="mb-3">
                            <EditableRichText
                              fieldKey={`solution_card_${card.number}_category`}
                              value={card.categoryLabel}
                              as="p"
                              label={`Card ${card.number} Category`}
                              multiline={false}
                              className="text-[11px] sm:text-xs font-mono-num font-semibold uppercase tracking-[0.16em] text-[#C8F542]/90"
                            />
                          </div>
                        )}

                        {(isActivelyEditing || hasTitle) && (
                          <EditableRichText
                            fieldKey={`solution_card_${card.number}_title`}
                            value={card.title}
                            as="h3"
                            label={`Card ${card.number} Title`}
                            multiline={false}
                            className="text-[22px] sm:text-[26px] lg:text-[28px] font-bold tracking-[-0.02em] text-white leading-[1.22] text-balance"
                          />
                        )}

                        {(isActivelyEditing || hasShortHeading) && (
                          <EditableRichText
                            fieldKey={`solution_card_${card.number}_short_heading`}
                            value={card.shortHeading}
                            as="p"
                            label={`Card ${card.number} Short Heading`}
                            multiline={false}
                            className="mt-4 text-[17px] sm:text-[18.5px] font-medium text-[#EEF1F7] leading-[1.55]"
                          />
                        )}

                        {(isActivelyEditing || hasDescription) && (
                          <EditableRichText
                            fieldKey={`solution_card_${card.number}_description`}
                            value={card.description}
                            as="p"
                            label={`Card ${card.number} Description`}
                            className="mt-4 text-[15.5px] sm:text-[16.5px] lg:text-[17px] text-[#B8C0CF] leading-[1.82] whitespace-pre-line"
                          />
                        )}
                      </div>
                    )}
                  </article>
                </ScrollRevealBlock>
              );
            })}
          </div>
        )}

        {/* Dynamic Extra Showcase Media added via Admin */}
        {(() => {
          const extraMediaRecords = Object.values(assignments)
            .filter((rec) => {
              if (!rec || !rec.slotId.startsWith('solution-extra-media-')) {
                return false;
              }
              const meta = ve?.activeMediaSettings[rec.slotId];
              if (meta?.hidden && !isActivelyEditing) return false;
              if (rec.visible === false && !isActivelyEditing) return false;
              if (!rec.secureUrl && !isActivelyEditing) return false;
              if (failedUrls[rec.slotId] === rec.secureUrl && !isActivelyEditing) {
                return false;
              }
              return true;
            })
            .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));

          if (extraMediaRecords.length === 0) return null;

          return (
            <div
              id="solution-extra-media-gallery"
              className="mt-16 pt-16 sm:mt-24 sm:pt-24 border-t border-white/10 max-w-4xl mx-auto space-y-14 sm:space-y-20"
            >
              {extraMediaRecords.map((rec, idx) => {
                const meta = ve?.activeMediaSettings[rec.slotId];
                const isVideo = isPlayableVideoAssignment(rec);
                const isHidden = Boolean(meta?.hidden) || rec.visible === false;
                const displayTitle =
                  rec.assetTitle && rec.assetTitle !== rec.slotLabel
                    ? rec.assetTitle
                    : '';
                const displayCaption =
                  rec.altText && rec.altText !== rec.slotLabel ? rec.altText : '';
                const frame = resolveCroppedMediaFrame({
                  url: rec.secureUrl || undefined,
                  explicitAspectRatio: meta?.aspectRatio,
                  customAspect: meta?.customAspect,
                  fallbackAspectRatio: 'auto',
                  explicitObjectFit: meta?.objectFit || rec.objectFit,
                  fallbackObjectFit: isVideo ? 'cover' : 'contain',
                });
                const focalPos = getFocalPositionStyle(
                  meta?.focalPosition || rec.focalPosition || 'center'
                );

                const openExtraInspector = (e: React.MouseEvent) => {
                  if (!isActivelyEditing || !ve) return;
                  e.preventDefault();
                  e.stopPropagation();
                  ve.openMediaInspector({
                    kind: 'assignment',
                    slotId: rec.slotId,
                    title: displayTitle || `Extra Showcase Media ${idx + 1}`,
                    defaultAspect: 'auto',
                    expectedType: 'any',
                  });
                };

                const candidates = rec.secureUrl
                  ? buildMediaCandidateUrls(rec, {
                      primaryWidth: isVideo ? 960 : 960,
                      fallbackWidths: isVideo ? [720, 640] : [720, 480],
                      quality: isVideo ? 'auto:eco' : 'auto',
                      resourceType: isVideo ? 'video' : 'image',
                    })
                  : [];
                const candidateIdx = candidateIndices[rec.slotId] ?? 0;
                const activeUrl = candidates[candidateIdx];

                const handleExtraError = () => {
                  if (candidateIdx + 1 < candidates.length) {
                    setCandidateIndices((prev) => ({
                      ...prev,
                      [rec.slotId]: candidateIdx + 1,
                    }));
                    return;
                  }
                  setFailedUrls((prev) => ({
                    ...prev,
                    [rec.slotId]: rec.secureUrl,
                  }));
                };

                const responsiveImg =
                  !isVideo && rec.secureUrl && candidateIdx === 0
                    ? getCloudinaryResponsiveImageAttrs(rec.secureUrl, {
                        widths: [420, 680, 960],
                        sizes: '(max-width: 768px) 92vw, 768px',
                      })
                    : null;

                const posters = isVideo && rec.secureUrl
                  ? buildPosterCandidateUrls(rec, null, 720)
                  : [];
                const posterIdx = posterIndices[rec.slotId] ?? 0;
                const activePoster =
                  meta?.posterUrl ||
                  (failedPosters[rec.slotId] === rec.secureUrl
                    ? undefined
                    : posters[posterIdx]);
                const videoState = getSolutionCardVideoState(
                  rec.slotId,
                  playingSlotId,
                  true
                );

                return (
                  <ScrollRevealBlock key={rec.slotId} delayMs={60}>
                    <article
                      data-slot-id={rec.slotId}
                      data-extra-solution-media="true"
                      className="flex flex-col items-center"
                    >
                      <div
                        onClick={openExtraInspector}
                        style={
                          frame.cssAspectRatio
                            ? { aspectRatio: frame.cssAspectRatio }
                            : undefined
                        }
                        className={`relative w-full max-w-3xl mx-auto overflow-hidden rounded-2xl bg-[#14151A] ring-1 ring-white/10 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.75)] ${
                          isActivelyEditing ? 'cursor-pointer' : ''
                        }`}
                      >
                        {isActivelyEditing && (
                          <button
                            type="button"
                            onClick={openExtraInspector}
                            className="absolute top-3 left-3 z-30 inline-flex items-center gap-1.5 rounded-lg border border-[#C8F542] bg-[#101323]/92 px-2.5 py-1 text-[11px] font-bold text-[#C8F542] shadow-md cursor-pointer"
                          >
                            <Pencil className="h-3 w-3" aria-hidden="true" />
                            <span>{isHidden ? 'Hidden · Restore' : 'Edit Media'}</span>
                          </button>
                        )}

                        {!rec.secureUrl || isHidden ? (
                          <div className="flex min-h-[180px] items-center justify-center p-6 text-center text-xs text-[#9BA3B8]">
                            {isHidden
                              ? 'Hidden extra media. Click Edit Media to restore.'
                              : 'Empty extra media slot. Upload an image or video in Admin or click Edit Media.'}
                          </div>
                        ) : isVideo && activeUrl ? (
                          <div className="relative w-full">
                            <video
                              key={activeUrl}
                              ref={(el) => {
                                videoRefs.current[rec.slotId] = el;
                              }}
                              data-solution-video={rec.slotId}
                              data-playing={videoState.isCardPlaying ? 'true' : 'false'}
                              src={activeUrl}
                              poster={activePoster}
                              controls={meta?.controls ?? videoState.shouldRenderControls}
                              muted={meta?.muted ?? false}
                              loop={meta?.loop ?? false}
                              autoPlay={meta?.autoPlay ?? false}
                              playsInline
                              preload="metadata"
                              onPlay={() => handleNativeVideoPlay(rec.slotId)}
                              onPause={() =>
                                setPlayingSlotId((prev) =>
                                  selectActiveSolutionVideo(prev, rec.slotId, 'pause')
                                )
                              }
                              onEnded={() =>
                                setPlayingSlotId((prev) =>
                                  selectActiveSolutionVideo(prev, rec.slotId, 'ended')
                                )
                              }
                              onError={handleExtraError}
                              style={{
                                objectFit: frame.effectiveObjectFit,
                                objectPosition: focalPos,
                              }}
                              className={`block w-full ${
                                frame.cssAspectRatio ? 'h-full' : 'h-auto max-h-[82vh]'
                              }`}
                            />
                            {videoState.showPlayOverlay && !isActivelyEditing && (
                              <button
                                type="button"
                                aria-label={`Play ${displayTitle || 'video'}`}
                                onClick={() => handlePlayCardVideo(rec.slotId)}
                                className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2.5 bg-black/25 hover:bg-black/35 transition-colors cursor-pointer group/play focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F542]"
                              >
                                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#C8F542] text-[#101323] shadow-2xl transition-transform duration-200 group-hover/play:scale-105">
                                  <Play className="w-6 h-6 fill-current ml-0.5" aria-hidden="true" />
                                </span>
                                <span className="text-xs font-bold tracking-wide text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
                                  Play Video
                                </span>
                              </button>
                            )}
                          </div>
                        ) : activeUrl ? (
                          <img
                            src={responsiveImg?.src || activeUrl}
                            srcSet={responsiveImg?.srcSet}
                            sizes={responsiveImg?.sizes}
                            alt={displayCaption || displayTitle || `Showcase visual ${idx + 1}`}
                            referrerPolicy="no-referrer"
                            loading="lazy"
                            decoding="async"
                            onError={handleExtraError}
                            style={{
                              objectFit: frame.effectiveObjectFit,
                              objectPosition: focalPos,
                            }}
                            className={`block w-full ${
                              frame.cssAspectRatio ? 'h-full' : 'h-auto'
                            }`}
                          />
                        ) : null}
                      </div>

                      {(displayTitle || displayCaption) && (
                        <div className="mt-5 w-full max-w-[60ch] mx-auto px-1 text-center">
                          {displayTitle && (
                            <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                              {displayTitle}
                            </h3>
                          )}
                          {displayCaption && (
                            <p className="mt-2 text-sm sm:text-base text-[#B8C0CF] leading-relaxed">
                              {displayCaption}
                            </p>
                          )}
                        </div>
                      )}
                    </article>
                  </ScrollRevealBlock>
                );
              })}
            </div>
          );
        })()}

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
