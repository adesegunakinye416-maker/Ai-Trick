import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Layers, Play, FileText, Image as ImageIcon, Pencil, Eye, Volume2, VolumeX } from 'lucide-react';
import { useOptionalVisualEditor } from '../context/VisualEditorContext';
import {
  SectionAssignmentRecord,
  getCloudinaryResponsiveImageAttrs,
  resolveCroppedMediaFrame,
} from '../utils/mediaLibrary';
import {
  buildMediaCandidateUrls,
  buildPosterCandidateUrls,
} from '../utils/mediaFallback';
import { getFocalPositionStyle } from '../utils/visualEditor';
import { resolveSlotPresentation } from '../utils/websiteMediaManager';
import { ViewportVideo } from './ViewportVideo';
import heroFallbackDesktop from '../assets/images/ai_video_world_1080.webp';
import heroFallbackMobile from '../assets/images/ai_video_world_560.webp';

export interface MediaContainerProps {
  slotId?: string;
  assignment?: SectionAssignmentRecord | null;
  posterAssignment?: SectionAssignmentRecord | null;
  label: string;
  specification?: string;
  aspectRatio?: '16:9' | '4:3' | '1:1' | '9:16';
  mediaType?: 'video' | 'preview' | 'document' | 'capture';
  accent?: 'lime' | 'violet' | 'neutral';
  theme?: 'dark' | 'light';
  annotation?: string;
  edgeToEdgeMobile?: boolean;
  autoPlayMuted?: boolean;
  allowSoundOnEntry?: boolean;
  blendEdges?: boolean;
  priority?: 'high' | 'normal';
  onMediaFailed?: (slotId: string) => void;
  className?: string;
}

export const MediaContainer: React.FC<MediaContainerProps> = React.memo(({
  slotId,
  assignment,
  posterAssignment,
  label,
  specification = 'Temporary Media Placeholder · Replaceable with real asset',
  aspectRatio = '16:9',
  mediaType = 'preview',
  accent = 'lime',
  theme = 'dark',
  annotation,
  edgeToEdgeMobile = false,
  autoPlayMuted = false,
  allowSoundOnEntry = false,
  blendEdges = false,
  priority = 'normal',
  onMediaFailed,
  className = '',
}) => {
  const ve = useOptionalVisualEditor();
  const mediaMeta = slotId ? ve?.activeMediaSettings[slotId] : undefined;
  const isActivelyEditing = Boolean(ve?.isActivelyEditing && slotId);

  const [candidateIndex, setCandidateIndex] = useState(0);
  const [posterIndex, setPosterIndex] = useState(0);
  const [mediaLoadError, setMediaLoadError] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  // null = auto (tries unmuted immediately when allowSoundOnEntry is true)
  // true / false = explicit manual choice by visitor
  const [userChoiceMuted, setUserChoiceMuted] = useState<boolean | null>(null);
  const [soundState, setSoundState] = useState<{
    isMuted: boolean;
    needsInteraction: boolean;
  }>(() => ({
    isMuted: !allowSoundOnEntry,
    needsInteraction: false,
  }));
  const [showcaseAudioActive, setShowcaseAudioActive] = useState(false);
  const isLight = theme === 'light';
  const isHeroPriority =
    priority === 'high' || slotId === 'hero-primary-video';

  useEffect(() => {
    setCandidateIndex(0);
    setPosterIndex(0);
    setMediaLoadError(false);
  }, [assignment?.secureUrl, assignment?.resourceType, posterAssignment?.secureUrl, mediaMeta?.posterUrl]);

  useEffect(() => {
    if (!allowSoundOnEntry || typeof window === 'undefined') return;
    const handleShowcaseAudio = (event: Event) => {
      const detail = (event as CustomEvent<boolean>).detail;
      setShowcaseAudioActive(Boolean(detail));
    };
    window.addEventListener(
      'weekly-ai-tools-showcase-audio-active',
      handleShowcaseAudio
    );
    return () => {
      window.removeEventListener(
        'weekly-ai-tools-showcase-audio-active',
        handleShowcaseAudio
      );
    };
  }, [allowSoundOnEntry]);

  const aspectClasses: Record<
    NonNullable<MediaContainerProps['aspectRatio']> | 'auto',
    string
  > = {
    auto: '',
    '16:9': 'aspect-video',
    '4:3': 'aspect-[4/3]',
    '1:1': 'aspect-square',
    '9:16': 'aspect-[9/16]',
  };

  const effectiveAspect = mediaMeta?.aspectRatio || aspectRatio;
  const maxWidthClass =
    mediaMeta?.maxWidth === 'medium'
      ? 'max-w-2xl mx-auto'
      : mediaMeta?.maxWidth === 'large'
        ? 'max-w-4xl mx-auto'
        : '';

  const isVideoAssignment = assignment?.resourceType === 'video';
  const mediaCandidates = useMemo(
    () =>
      buildMediaCandidateUrls(assignment, {
        primaryWidth: isHeroPriority ? 960 : isVideoAssignment ? 960 : 1200,
        fallbackWidths: isVideoAssignment ? [960, 720, 640] : [800],
        quality: isVideoAssignment ? 'auto:eco' : 'auto',
        resourceType: isVideoAssignment ? 'video' : 'image',
      }),
    [assignment, isHeroPriority, isVideoAssignment]
  );

  const posterCandidates = useMemo(
    () =>
      buildPosterCandidateUrls(
        assignment,
        posterAssignment,
        isHeroPriority ? 960 : 720
      ),
    [assignment, posterAssignment, isHeroPriority]
  );

  const isSlotHidden = Boolean(
    mediaMeta?.hidden || (assignment && assignment.visible === false)
  );

  const hasLiveMedia =
    Boolean(
      assignment &&
        assignment.visible !== false &&
        assignment.assignedAssetId &&
        assignment.secureUrl
    ) && !mediaLoadError;

  const activeMediaUrl = mediaCandidates[candidateIndex];
  const activePosterUrl = mediaMeta?.posterUrl || posterCandidates[posterIndex];
  const isHeroFallbackVisual =
    slotId === 'hero-primary-video' &&
    assignment?.visible !== false &&
    (!hasLiveMedia || !activeMediaUrl);

  const handleCandidateError = () => {
    if (candidateIndex + 1 < mediaCandidates.length) {
      setCandidateIndex((idx) => idx + 1);
      return;
    }
    setMediaLoadError(true);
    if (slotId && onMediaFailed) {
      onMediaFailed(slotId);
    }
  };

  const handleOpenMediaEditor = (e: React.MouseEvent) => {
    if (!isActivelyEditing || !ve || !slotId) return;
    if ((e.target as HTMLElement).closest('[data-preserve-overlay="true"]')) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    ve.openMediaInspector({
      kind: 'assignment',
      slotId,
      title: assignment?.assetTitle || label,
      expectedType: mediaType === 'video' ? 'video' : 'any',
      defaultAspect: aspectRatio,
    });
  };

  if (isSlotHidden) {
    if (!isActivelyEditing) {
      return null;
    }
    return (
      <div
        data-slot-id={slotId}
        onClick={handleOpenMediaEditor}
        className="rounded-xl border border-dashed border-[#C8F542]/50 bg-[#101323]/75 px-4 py-3 text-xs text-[#9BA3B8] flex items-center justify-between gap-3 cursor-pointer hover:border-[#C8F542]"
      >
        <span>Hidden visual: {label}</span>
        <span className="inline-flex items-center gap-1 font-bold text-[#C8F542]">
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Click to Restore</span>
        </span>
      </div>
    );
  }

  if ((hasLiveMedia && assignment && activeMediaUrl) || isHeroFallbackVisual) {
    const isVideo = Boolean(hasLiveMedia && assignment && isVideoAssignment);
    const responsiveImage =
      hasLiveMedia && assignment && !isVideo && candidateIndex === 0
        ? getCloudinaryResponsiveImageAttrs(assignment.secureUrl, {
            widths: [480, 768, 1200],
            sizes: '(max-width: 640px) 100vw, (max-width: 1024px) 92vw, 960px',
          })
        : null;
    const hasCustomPoster = Boolean(
      posterAssignment &&
        posterAssignment.visible !== false &&
        posterAssignment.secureUrl
    );
    const responsivePoster =
      !mediaMeta?.posterUrl && hasCustomPoster && posterAssignment && posterIndex === 0
        ? getCloudinaryResponsiveImageAttrs(posterAssignment.secureUrl, {
            widths: [480, 768, 1080],
            sizes: '(max-width: 640px) 100vw, (max-width: 1024px) 92vw, 960px',
          })
        : null;

    const frame = resolveCroppedMediaFrame({
      url: assignment?.secureUrl,
      explicitAspectRatio: mediaMeta?.aspectRatio,
      customAspect: mediaMeta?.customAspect,
      fallbackAspectRatio: aspectRatio,
      explicitObjectFit: mediaMeta?.objectFit || assignment?.objectFit,
      fallbackObjectFit: isVideo || isHeroFallbackVisual ? 'cover' : 'contain',
    });

    const presentation = resolveSlotPresentation(assignment, {
      focalPosition: mediaMeta?.focalPosition || 'center',
      objectFit: frame.effectiveObjectFit,
      altText: label,
    });
    const effectiveFit = frame.effectiveObjectFit;
    const effectiveFocal =
      mediaMeta?.focalPosition || assignment?.focalPosition || 'center';

    const frameShapeClass = blendEdges
      ? 'rounded-none border-0'
      : edgeToEdgeMobile
      ? 'rounded-none sm:rounded-2xl border-y border-x-0 sm:border'
      : 'rounded-xl border';
    const surfaceClass = blendEdges
      ? 'bg-[#101323]'
      : isLight
      ? 'bg-[#E9ECF2] border-[#101323]/15'
      : 'bg-[#0C0E1B] border-[#F5F6F8]/15';

    const useImageCustomRatio = !isVideo && !isHeroFallbackVisual && frame.hasCustomFrameRatio;
    const containerAspectClass =
      isVideo || isHeroFallbackVisual
        ? aspectClasses[effectiveAspect]
        : frame.effectiveAspectRatio !== 'auto'
          ? aspectClasses[frame.effectiveAspectRatio]
          : '';

    return (
      <div
        data-slot-id={slotId}
        data-media-state={
          isHeroFallbackVisual ? 'hero-fallback-visual' : 'live-cloudinary'
        }
        data-blend-edges={blendEdges ? 'true' : 'false'}
        onClick={handleOpenMediaEditor}
        style={
          useImageCustomRatio && frame.cssAspectRatio
            ? { aspectRatio: frame.cssAspectRatio }
            : undefined
        }
        className={`relative w-full overflow-hidden ${frameShapeClass} ${surfaceClass} ${containerAspectClass} ${maxWidthClass} ${
          isActivelyEditing
            ? 'group cursor-pointer ring-1 ring-[#C8F542]/45 hover:ring-2 hover:ring-[#C8F542]'
            : ''
        } ${className}`}
      >
        {isActivelyEditing && (
          <button
            type="button"
            onClick={handleOpenMediaEditor}
            className="absolute top-2.5 left-2.5 z-30 inline-flex items-center gap-1.5 rounded-lg border border-[#C8F542] bg-[#101323]/92 px-2.5 py-1 text-[11px] font-bold text-[#C8F542] shadow-lg hover:bg-[#161A2E] cursor-pointer"
          >
            <Pencil className="h-3 w-3" aria-hidden="true" />
            <span>Edit Media</span>
          </button>
        )}

        <div
          className={`relative h-full w-full ${
            blendEdges ? 'hero-video-blend-mask' : ''
          }`}
        >
          {isHeroFallbackVisual ? (
            <img
              src={activePosterUrl || heroFallbackDesktop}
              srcSet={
                activePosterUrl
                  ? undefined
                  : `${heroFallbackMobile} 560w, ${heroFallbackDesktop} 1080w`
              }
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 92vw, 960px"
              alt={presentation.altText}
              width={1080}
              height={603}
              referrerPolicy="no-referrer"
              loading={isHeroPriority ? 'eager' : 'lazy'}
              decoding="async"
              onError={() => {
                if (posterIndex + 1 < posterCandidates.length) {
                  setPosterIndex((idx) => idx + 1);
                }
              }}
              style={{
                objectFit: effectiveFit,
                objectPosition: getFocalPositionStyle(effectiveFocal),
              }}
              className="block h-full w-full"
            />
          ) : isVideo ? (
            <ViewportVideo
              key={activeMediaUrl}
              videoRef={videoRef}
              src={activeMediaUrl}
              posterUrl={activePosterUrl}
              posterSrcSet={responsivePoster?.srcSet}
              posterSizes={responsivePoster?.sizes}
              alt={presentation.altText}
              controls={mediaMeta?.controls !== undefined ? mediaMeta.controls : !blendEdges}
              autoPlay={
                mediaMeta?.autoPlay !== undefined
                  ? mediaMeta.autoPlay
                  : allowSoundOnEntry || autoPlayMuted
              }
              muted={
                mediaMeta?.muted !== undefined
                  ? mediaMeta.muted
                  : showcaseAudioActive
                    ? true
                    : userChoiceMuted !== null
                      ? userChoiceMuted
                      : allowSoundOnEntry
                        ? false
                        : autoPlayMuted
              }
              preferUnmuted={
                mediaMeta?.muted === false ||
                (allowSoundOnEntry &&
                  !showcaseAudioActive &&
                  userChoiceMuted !== true)
              }
              loop={
                mediaMeta?.loop !== undefined
                  ? mediaMeta.loop
                  : allowSoundOnEntry || autoPlayMuted
              }
              priority={isHeroPriority ? 'high' : 'normal'}
              rootMargin={allowSoundOnEntry ? '0px' : '60px 40px 60px 40px'}
              className="relative h-full w-full"
              mediaClassName={`block h-full w-full ${presentation.fitClass} ${presentation.focalClass}`}
              onSoundStateChange={setSoundState}
              onError={handleCandidateError}
            />
          ) : (
            <img
              src={responsiveImage?.src || activeMediaUrl}
              srcSet={responsiveImage?.srcSet}
              sizes={responsiveImage?.sizes}
              alt={presentation.altText}
              width={1200}
              height={675}
              referrerPolicy="no-referrer"
              loading={isHeroPriority ? 'eager' : 'lazy'}
              fetchPriority={isHeroPriority ? 'high' : 'auto'}
              decoding={isHeroPriority ? 'sync' : 'async'}
              onError={handleCandidateError}
              style={{
                objectFit: effectiveFit,
                objectPosition: getFocalPositionStyle(effectiveFocal),
              }}
              className={`block w-full ${
                frame.cssAspectRatio ? 'h-full' : 'h-auto max-h-[720px]'
              }`}
            />
          )}
        </div>

        {/* Feathered Gaussian blur + ambient #101323 dissolve bands so video edges melt seamlessly into the hero background */}
        {blendEdges && (
          <>
            <div
              aria-hidden="true"
              className="hero-edge-blur-top pointer-events-none absolute inset-x-0 top-0 z-10 h-16 sm:h-24 backdrop-blur-[10px] bg-gradient-to-b from-[#101323] via-[#101323]/65 to-transparent"
            />
            <div
              aria-hidden="true"
              className="hero-edge-blur-bottom pointer-events-none absolute inset-x-0 bottom-0 z-10 h-20 sm:h-28 backdrop-blur-[10px] bg-gradient-to-t from-[#101323] via-[#101323]/72 to-transparent"
            />
            <div
              aria-hidden="true"
              className="hero-edge-blur-left pointer-events-none hidden sm:block absolute inset-y-0 left-0 z-10 w-20 lg:w-28 backdrop-blur-[8px] bg-gradient-to-r from-[#101323] via-[#101323]/55 to-transparent"
            />
            <div
              aria-hidden="true"
              className="hero-edge-blur-right pointer-events-none hidden sm:block absolute inset-y-0 right-0 z-10 w-20 lg:w-28 backdrop-blur-[8px] bg-gradient-to-l from-[#101323] via-[#101323]/55 to-transparent"
            />
          </>
        )}

        {/* Crisp sound control button positioned above feathered blur bands so visitors can unmute or mute anytime */}
        {isVideo && allowSoundOnEntry && (
          <button
            type="button"
            data-testid="hero-sound-toggle"
            data-sound-toggle="true"
            data-preserve-overlay="true"
            aria-label={
              soundState.isMuted ? 'Enable video sound' : 'Mute video sound'
            }
            aria-pressed={!soundState.isMuted}
            onClick={(e) => {
              e.stopPropagation();
              const el = videoRef.current;
              const currentlyMuted = el ? el.muted : soundState.isMuted;
              if (currentlyMuted) {
                setUserChoiceMuted(false);
                if (el) {
                  el.muted = false;
                  el.volume = 1;
                  el.play().catch(() => {});
                }
                setSoundState({ isMuted: false, needsInteraction: false });
              } else {
                setUserChoiceMuted(true);
                if (el) {
                  el.muted = true;
                }
                setSoundState({ isMuted: true, needsInteraction: false });
              }
            }}
            className={`absolute bottom-3 right-3 sm:bottom-5 sm:right-6 z-20 inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold shadow-[0_10px_28px_rgba(0,0,0,0.48)] backdrop-blur-md transition-colors cursor-pointer ${
              soundState.isMuted
                ? 'bg-[#101323]/92 border border-[#C8F542]/75 text-[#F5F6F8] hover:border-[#C8F542]'
                : 'bg-[#101323]/80 border border-[#F5F6F8]/20 text-[#F5F6F8] hover:border-[#C8F542]/60'
            }`}
          >
            {soundState.isMuted ? (
              <>
                <VolumeX
                  className="w-4 h-4 text-[#C8F542] shrink-0"
                  aria-hidden="true"
                />
                <span>Tap for Sound</span>
              </>
            ) : (
              <>
                <Volume2
                  className="w-4 h-4 text-[#C8F542] shrink-0"
                  aria-hidden="true"
                />
                <span>Sound On</span>
              </>
            )}
          </button>
        )}
      </div>
    );
  }

  const accentBorder: Record<
    NonNullable<MediaContainerProps['accent']>,
    string
  > = isLight
    ? {
        lime: 'border-[#101323]/25',
        violet: 'border-[#8B5CF6]/45',
        neutral: 'border-[#101323]/20',
      }
    : {
        lime: 'border-[#C8F542]/25',
        violet: 'border-[#8B5CF6]/30',
        neutral: 'border-[#F5F6F8]/15',
      };

  const accentIconColor: Record<
    NonNullable<MediaContainerProps['accent']>,
    string
  > = isLight
    ? {
        lime: 'text-[#101323]',
        violet: 'text-[#6D28D9]',
        neutral: 'text-[#101323]/75',
      }
    : {
        lime: 'text-[#C8F542]',
        violet: 'text-[#8B5CF6]',
        neutral: 'text-[#F5F6F8]/70',
      };

  const renderIcon = () => {
    const iconClass = `w-5 h-5 ${accentIconColor[accent]}`;
    switch (mediaType) {
      case 'video':
        return <Play className={iconClass} aria-hidden="true" />;
      case 'document':
        return <FileText className={iconClass} aria-hidden="true" />;
      case 'capture':
        return <ImageIcon className={iconClass} aria-hidden="true" />;
      default:
        return <Layers className={iconClass} aria-hidden="true" />;
    }
  };

  const containerSurface = isLight
    ? 'bg-[#E9ECF2] text-[#101323]'
    : 'bg-[#0C0E1B] text-[#F5F6F8]';

  const gridOverlay = isLight
    ? 'bg-[linear-gradient(to_right,rgba(16,19,35,0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(16,19,35,0.04)_1px,transparent_1px)]'
    : 'bg-[linear-gradient(to_right,rgba(245,246,248,0.03)_1px,transparent_1px),linear-gradient(to_bottom,rgba(245,246,248,0.03)_1px,transparent_1px)]';

  return (
    <div
      role="img"
      aria-label={label}
      data-slot-id={slotId}
      data-media-state="placeholder"
      className={`relative w-full overflow-hidden rounded-xl border border-dashed ${containerSurface} ${accentBorder[accent]} ${aspectClasses[aspectRatio]} flex flex-col justify-between gap-4 p-5 sm:p-6 select-none ${className}`}
    >
      {/* Subtle architectural frame lines */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 ${gridOverlay} bg-[size:24px_24px]`}
      />

      {/* Top row: unboxed technical metadata */}
      <div
        className={`relative z-10 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs ${
          isLight ? 'text-[#4A5268]' : 'text-[#9BA3B8]'
        }`}
      >
        <div className="flex items-center gap-1.5 font-mono-num whitespace-nowrap">
          <span>Placeholder Asset</span>
          <span aria-hidden="true">·</span>
          <span>Ratio {aspectRatio}</span>
        </div>
        <span
          className={`font-mono-num truncate max-w-full ${
            isLight ? 'text-[#101323]/70' : 'text-[#F5F6F8]/60'
          }`}
        >
          {slotId ? `Slot: ${slotId}` : 'Replaceable Slot'}
        </span>
      </div>

      {/* Center focal identification */}
      <div className="relative z-10 my-auto py-2 flex flex-col items-start sm:items-center sm:text-center max-w-md sm:mx-auto">
        <div
          className={`mb-3 flex h-10 w-10 items-center justify-center rounded-lg border ${
            isLight
              ? 'bg-white border-[#101323]/15'
              : 'bg-[#161A2E] border-[#F5F6F8]/10'
          }`}
        >
          {renderIcon()}
        </div>
        <p
          className={`text-sm sm:text-base font-bold leading-snug ${
            isLight ? 'text-[#101323]' : 'text-[#F5F6F8]'
          }`}
        >
          {label}
        </p>
        <p
          className={`mt-1.5 text-xs leading-relaxed ${
            isLight ? 'text-[#4A5268]' : 'text-[#9BA3B8]'
          }`}
        >
          {specification}
        </p>
      </div>

      {/* Bottom row: optional annotation */}
      <div
        className={`relative z-10 flex items-center justify-between gap-2 border-t pt-3 text-xs ${
          isLight
            ? 'border-[#101323]/10 text-[#4A5268]'
            : 'border-[#F5F6F8]/10 text-[#9BA3B8]'
        }`}
      >
        <span className="truncate">
          {annotation || 'Assign your asset in Admin Media Library (/admin)'}
        </span>
        <span
          className={`font-mono-num shrink-0 whitespace-nowrap ${
            isLight ? 'text-[#101323]/60' : 'text-[#F5F6F8]/50'
          }`}
        >
          Cloudinary Ready
        </span>
      </div>
    </div>
  );
});

MediaContainer.displayName = 'MediaContainer';
