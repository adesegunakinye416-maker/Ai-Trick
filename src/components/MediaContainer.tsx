import React, { useEffect, useState } from 'react';
import { Layers, Play, FileText, Image as ImageIcon } from 'lucide-react';
import {
  SectionAssignmentRecord,
  getOptimizedCloudinaryUrl,
  getCloudinaryResponsiveImageAttrs,
  getCloudinaryVideoPosterUrl,
} from '../utils/mediaLibrary';
import { resolveSlotPresentation } from '../utils/websiteMediaManager';
import { ViewportVideo } from './ViewportVideo';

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
  blendEdges?: boolean;
  priority?: 'high' | 'normal';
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
  blendEdges = false,
  priority = 'normal',
  className = '',
}) => {
  const [mediaLoadError, setMediaLoadError] = useState(false);
  const isLight = theme === 'light';
  const isHeroPriority =
    priority === 'high' || slotId === 'hero-primary-video';

  useEffect(() => {
    setMediaLoadError(false);
  }, [assignment?.secureUrl, assignment?.resourceType]);

  const aspectClasses: Record<
    NonNullable<MediaContainerProps['aspectRatio']>,
    string
  > = {
    '16:9': edgeToEdgeMobile
      ? 'aspect-video'
      : 'min-h-[220px] sm:aspect-video',
    '4:3': 'min-h-[220px] sm:aspect-[4/3]',
    '1:1': 'min-h-[240px] sm:aspect-square',
    '9:16': 'min-h-[320px] sm:aspect-[9/16]',
  };

  // Check if an active, visible Cloudinary assignment is available for this slot
  const hasLiveMedia =
    Boolean(
      assignment &&
        assignment.visible &&
        assignment.assignedAssetId &&
        assignment.secureUrl
    ) && !mediaLoadError;

  if (hasLiveMedia && assignment) {
    const isVideo = assignment.resourceType === 'video';
    const isMobileViewport =
      typeof window !== 'undefined' && window.innerWidth < 768;
    const optimizedUrl = getOptimizedCloudinaryUrl(assignment.secureUrl, {
      width: isVideo ? (isMobileViewport ? 640 : 960) : 1200,
      quality: isVideo ? 'auto:eco' : 'auto',
      resourceType: isVideo ? 'video' : 'image',
    });
    const responsiveImage = !isVideo
      ? getCloudinaryResponsiveImageAttrs(assignment.secureUrl, {
          widths: [480, 768, 1200],
          sizes: '(max-width: 640px) 100vw, (max-width: 1024px) 92vw, 960px',
        })
      : null;
    const hasCustomPoster = Boolean(
      posterAssignment &&
        posterAssignment.visible &&
        posterAssignment.secureUrl
    );
    const responsivePoster =
      hasCustomPoster && posterAssignment
        ? getCloudinaryResponsiveImageAttrs(posterAssignment.secureUrl, {
            widths: [480, 768, 1080],
            sizes: '(max-width: 640px) 100vw, (max-width: 1024px) 92vw, 960px',
          })
        : null;
    const generatedPoster480 =
      !responsivePoster && isVideo
        ? getCloudinaryVideoPosterUrl(assignment.secureUrl, { width: 480 })
        : '';
    const generatedPoster768 =
      !responsivePoster && isVideo
        ? getCloudinaryVideoPosterUrl(assignment.secureUrl, { width: 768 })
        : '';
    const generatedPoster960 =
      !responsivePoster && isVideo
        ? getCloudinaryVideoPosterUrl(assignment.secureUrl, { width: 960 })
        : '';
    const generatedPosterSrcSet =
      generatedPoster480 && generatedPoster768 && generatedPoster960
        ? `${generatedPoster480} 480w, ${generatedPoster768} 768w, ${generatedPoster960} 960w`
        : undefined;
    const optimizedPosterUrl = responsivePoster?.src
      ? responsivePoster.src
      : isVideo
      ? (isMobileViewport ? generatedPoster480 : generatedPoster960) || undefined
      : undefined;

    if (optimizedUrl) {
      const presentation = resolveSlotPresentation(assignment, {
        focalPosition: 'center',
        objectFit: 'cover',
        altText: label,
      });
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

      return (
        <div
          data-slot-id={slotId}
          data-media-state="live-cloudinary"
          data-blend-edges={blendEdges ? 'true' : 'false'}
          className={`relative w-full overflow-hidden ${frameShapeClass} ${surfaceClass} ${aspectClasses[aspectRatio]} ${className}`}
        >
          <div
            className={`relative h-full w-full ${
              blendEdges ? 'hero-video-blend-mask' : ''
            }`}
          >
            {isVideo ? (
              <ViewportVideo
                src={optimizedUrl}
                posterUrl={optimizedPosterUrl}
                posterSrcSet={responsivePoster?.srcSet || generatedPosterSrcSet}
                posterSizes={
                  responsivePoster?.sizes ||
                  (generatedPosterSrcSet
                    ? '(max-width: 640px) 100vw, (max-width: 1024px) 92vw, 960px'
                    : undefined)
                }
                alt={presentation.altText}
                controls={!blendEdges}
                autoPlay={autoPlayMuted}
                muted={autoPlayMuted}
                loop={autoPlayMuted}
                priority={isHeroPriority ? 'high' : 'normal'}
                className="relative h-full w-full"
                mediaClassName={`block h-full w-full ${presentation.fitClass} ${presentation.focalClass}`}
                onError={() => setMediaLoadError(true)}
              />
            ) : (
              <img
                src={responsiveImage?.src || optimizedUrl}
                srcSet={responsiveImage?.srcSet}
                sizes={responsiveImage?.sizes}
                alt={presentation.altText}
                width={1200}
                height={675}
                referrerPolicy="no-referrer"
                loading={isHeroPriority ? 'eager' : 'lazy'}
                fetchPriority={isHeroPriority ? 'high' : 'auto'}
                decoding={isHeroPriority ? 'sync' : 'async'}
                onError={() => setMediaLoadError(true)}
                className={`block h-full w-full ${presentation.fitClass} ${presentation.focalClass}`}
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
        </div>
      );
    }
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
