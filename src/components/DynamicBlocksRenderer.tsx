import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Clock,
  Expand,
  Image as ImageIcon,
  MessageSquare,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { HeroOfferPresentation } from '../utils/heroOffer';
import {
  getCloudinaryResponsiveImageAttrs,
  getCloudinaryVideoPosterUrl,
  getOptimizedCloudinaryUrl,
} from '../utils/mediaLibrary';
import type {
  PageBlock,
  PageBlockMediaSlot,
  PageSectionConfig,
  SectionColorPalette,
} from '../utils/pageBuilder';
import { resolveSlotPresentation } from '../utils/websiteMediaManager';
import { MediaLightboxModal, type LightboxMediaItem } from './MediaLightboxModal';
import { OfferCountdownGrid } from './OfferCountdownGrid';
import { ViewportVideo } from './ViewportVideo';

export interface DynamicBlocksRendererProps {
  blocks: PageBlock[];
  palette: SectionColorPalette;
  whatsAppUrl: string;
  offer: HeroOfferPresentation;
  deadlineMs?: number | null;
  serverClockOffsetMs?: number;
  onOpenRecoveryModal?: () => void;
}

function getAspectClass(ratio?: string): string {
  switch (ratio) {
    case '16:9':
      return 'aspect-video';
    case '4:3':
      return 'aspect-[4/3]';
    case '1:1':
      return 'aspect-square';
    case '9:16':
      return 'aspect-[9/16]';
    case 'auto':
    default:
      return '';
  }
}

interface BlockMediaFrameProps {
  slot?: PageBlockMediaSlot;
  aspectRatio?: string;
  palette: SectionColorPalette;
  compactOnMobile?: boolean;
  onOpenLightbox: (item: LightboxMediaItem) => void;
}

const BlockMediaFrame: React.FC<BlockMediaFrameProps> = ({
  slot,
  aspectRatio = '4:3',
  palette,
  compactOnMobile = false,
  onOpenLightbox,
}) => {
  const [loadError, setLoadError] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    setLoadError(false);
    setIsMuted(true);
  }, [slot?.secureUrl, slot?.resourceType]);

  const hasLive = Boolean(slot?.secureUrl && !loadError);
  const isVideo = hasLive && slot?.resourceType === 'video';

  const optimizedUrl = hasLive
    ? getOptimizedCloudinaryUrl(slot!.secureUrl, {
        width: isVideo ? 1080 : 1400,
        quality: isVideo ? 'auto:eco' : 'auto',
      })
    : '';
  const posterUrl =
    isVideo && slot
      ? slot.posterUrl ||
        getCloudinaryVideoPosterUrl(slot.secureUrl, { width: 720 })
      : '';
  const responsiveAttrs =
    hasLive && !isVideo && optimizedUrl
      ? getCloudinaryResponsiveImageAttrs(slot!.secureUrl, {
          widths: [400, 760, 1200],
          sizes: compactOnMobile
            ? '(max-width: 640px) 46vw, 48vw'
            : '(max-width: 768px) 94vw, 900px',
        })
      : null;

  const presentation = resolveSlotPresentation(
    slot
      ? {
          focalPosition: slot.focalPosition,
          objectFit: 'contain',
          altText: slot.caption || slot.title,
        }
      : undefined,
    {
      focalPosition: 'center',
      objectFit: 'contain',
      altText: slot?.title || 'Weekly AI Tools visual',
    }
  );

  const aspectCls = getAspectClass(aspectRatio);

  const toggleSound = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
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
    <figure className="space-y-2">
      <div
        style={{
          backgroundColor: palette.surface,
          borderColor: palette.borderColor,
        }}
        className={`relative w-full overflow-hidden border ${
          compactOnMobile ? 'rounded-xl sm:rounded-2xl' : 'rounded-2xl'
        } ${hasLive && !isVideo ? 'flex items-center justify-center' : aspectCls || 'min-h-[180px]'}`}
      >
        {hasLive && optimizedUrl ? (
          isVideo ? (
            <ViewportVideo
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
              onError={() => setLoadError(true)}
            />
          ) : (
            <img
              src={responsiveAttrs?.src || optimizedUrl}
              srcSet={responsiveAttrs?.srcSet}
              sizes={responsiveAttrs?.sizes}
              alt={presentation.altText}
              referrerPolicy="no-referrer"
              loading="lazy"
              decoding="async"
              onError={() => setLoadError(true)}
              className="block w-full h-auto max-h-[640px] object-contain"
            />
          )
        ) : (
          <div className="flex h-full min-h-[150px] flex-col items-center justify-center p-4 text-center">
            <ImageIcon
              className="w-6 h-6 opacity-60 mb-1.5"
              style={{ color: palette.accent }}
              aria-hidden="true"
            />
            <p
              className="text-xs font-medium"
              style={{ color: palette.mutedText }}
            >
              Upload media in Page Builder
            </p>
          </div>
        )}

        {hasLive && optimizedUrl && isVideo && (
          <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1.5 z-20 media-overlay-control">
            <button
              type="button"
              onClick={toggleSound}
              aria-label={isMuted ? 'Unmute video' : 'Mute video'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-black/75 border border-white/20 text-white hover:bg-black cursor-pointer"
            >
              {isMuted ? (
                <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={() =>
                onOpenLightbox({
                  url: optimizedUrl,
                  title: slot?.title || 'Media Preview',
                  caption: slot?.caption || '',
                  resourceType: 'video',
                })
              }
              aria-label={`Open ${slot?.title || 'media'} fullscreen`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-black/75 border border-white/20 text-white hover:bg-black cursor-pointer"
            >
              <Expand className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {(slot?.title || slot?.caption) && (
        <figcaption className="px-0.5 space-y-0.5">
          {slot?.title && (
            <p
              className={`${
                compactOnMobile ? 'text-xs sm:text-sm' : 'text-sm sm:text-base'
              } font-bold leading-snug`}
              style={{ color: palette.text }}
            >
              {slot.title}
            </p>
          )}
          {slot?.caption && (
            <p
              className="text-xs sm:text-sm leading-relaxed"
              style={{ color: palette.mutedText }}
            >
              {slot.caption}
            </p>
          )}
        </figcaption>
      )}
    </figure>
  );
};

export const DynamicBlocksRenderer: React.FC<DynamicBlocksRendererProps> = ({
  blocks,
  palette,
  whatsAppUrl,
  offer,
  deadlineMs = null,
  serverClockOffsetMs = 0,
  onOpenRecoveryModal,
}) => {
  const [lightbox, setLightbox] = useState<LightboxMediaItem | null>(null);

  if (!blocks || blocks.length === 0) {
    return null;
  }

  return (
    <>
      <div className="space-y-6 sm:space-y-8">
        {blocks.map((block) => {
          if (block.type === 'heading') {
            const centered = block.align === 'center';
            return (
              <div
                key={block.id}
                data-block-id={block.id}
                data-block-type="heading"
                className={centered ? 'mx-auto max-w-3xl text-center' : 'max-w-3xl text-left'}
              >
                {block.kicker && (
                  <p
                    className="text-xs font-mono-num font-bold uppercase tracking-[0.2em]"
                    style={{ color: palette.accent }}
                  >
                    {block.kicker}
                  </p>
                )}
                {block.heading &&
                  (block.headingLevel === 'h3' ? (
                    <h3
                      className="mt-2.5 text-xl sm:text-2xl font-extrabold tracking-tight leading-snug text-balance"
                      style={{ color: palette.text }}
                    >
                      {block.heading}
                    </h3>
                  ) : (
                    <h2
                      className="mt-2.5 text-2xl sm:text-4xl font-extrabold tracking-tight leading-[1.14] text-balance"
                      style={{ color: palette.text }}
                    >
                      {block.heading}
                    </h2>
                  ))}
              </div>
            );
          }

          if (block.type === 'text') {
            const centered = block.align === 'center';
            if (block.tone === 'highlight-card') {
              return (
                <div
                  key={block.id}
                  data-block-id={block.id}
                  data-block-type="text"
                  style={{
                    backgroundColor: palette.surface,
                    borderColor: palette.borderColor,
                    color: palette.text,
                  }}
                  className={`rounded-2xl border p-5 sm:p-7 ${
                    centered ? 'mx-auto max-w-3xl text-center' : 'text-left'
                  }`}
                >
                  <p className="text-sm sm:text-base leading-relaxed whitespace-pre-line">
                    {block.text}
                  </p>
                </div>
              );
            }

            return (
              <p
                key={block.id}
                data-block-id={block.id}
                data-block-type="text"
                style={{
                  color:
                    block.tone === 'lead' ? palette.text : palette.mutedText,
                }}
                className={`whitespace-pre-line leading-relaxed ${
                  centered ? 'mx-auto max-w-3xl text-center' : 'max-w-3xl text-left'
                } ${
                  block.tone === 'lead'
                    ? 'text-base sm:text-lg font-medium'
                    : 'text-sm sm:text-base'
                }`}
              >
                {block.text}
              </p>
            );
          }

          if (block.type === 'single-media') {
            const widthCls =
              block.maxWidth === 'medium'
                ? 'mx-auto max-w-2xl'
                : block.maxWidth === 'large'
                ? 'mx-auto max-w-4xl'
                : 'w-full';
            return (
              <div
                key={block.id}
                data-block-id={block.id}
                data-block-type="single-media"
                className={widthCls}
              >
                <BlockMediaFrame
                  slot={block.media}
                  aspectRatio={block.aspectRatio || '16:9'}
                  palette={palette}
                  onOpenLightbox={setLightbox}
                />
              </div>
            );
          }

          if (block.type === 'paired-images') {
            return (
              <div
                key={block.id}
                data-block-id={block.id}
                data-block-type="paired-images"
                className="space-y-2.5"
              >
                {/* Always 2-up paired grid even on narrow 390px mobile viewports */}
                <div className="grid grid-cols-2 gap-2.5 sm:gap-5 items-start">
                  <BlockMediaFrame
                    slot={block.leftMedia}
                    aspectRatio={block.pairedAspectRatio || '4:3'}
                    palette={palette}
                    compactOnMobile
                    onOpenLightbox={setLightbox}
                  />
                  <BlockMediaFrame
                    slot={block.rightMedia}
                    aspectRatio={block.pairedAspectRatio || '4:3'}
                    palette={palette}
                    compactOnMobile
                    onOpenLightbox={setLightbox}
                  />
                </div>
                {block.pairedCaption && (
                  <p
                    className="text-xs sm:text-sm leading-relaxed"
                    style={{ color: palette.mutedText }}
                  >
                    {block.pairedCaption}
                  </p>
                )}
              </div>
            );
          }

          if (block.type === 'countdown') {
            if (!offer.showCountdown) return null;
            return (
              <div
                key={block.id}
                data-block-id={block.id}
                data-block-type="countdown"
                style={{
                  backgroundColor: palette.surface,
                  borderColor: offer.isExpired ? '#EF4444' : palette.borderColor,
                }}
                className="mx-auto max-w-xl rounded-2xl border p-5 sm:p-6 space-y-3"
              >
                <div className="flex items-center gap-2">
                  <Clock
                    className="w-4 h-4 shrink-0"
                    style={{ color: offer.isExpired ? '#F87171' : palette.accent }}
                    aria-hidden="true"
                  />
                  <p
                    className="text-xs font-mono-num font-bold uppercase tracking-[0.16em]"
                    style={{ color: offer.isExpired ? '#F87171' : palette.text }}
                  >
                    {block.countdownHeading || offer.countdownHeading}
                  </p>
                </div>

                {!offer.isExpired ? (
                  <OfferCountdownGrid
                    id={`block-countdown-${block.id}`}
                    deadlineMs={deadlineMs}
                    serverClockOffsetMs={serverClockOffsetMs}
                    initialCountdown={offer.countdown}
                    variant="pricing"
                  />
                ) : (
                  <div className="rounded-xl bg-red-950/35 border border-red-500/45 px-4 py-3">
                    <span className="block font-mono-num text-xs font-extrabold uppercase tracking-[0.12em] text-red-400">
                      {offer.expiredStatusMessage}
                    </span>
                    <span className="mt-1 block font-mono-num text-base font-bold tracking-widest text-red-200/80">
                      00 : 00 : 00
                    </span>
                  </div>
                )}

                {block.countdownNote && (
                  <p className="text-xs leading-relaxed" style={{ color: palette.mutedText }}>
                    {block.countdownNote}
                  </p>
                )}

                {offer.canClaimRecovery && onOpenRecoveryModal && (
                  <button
                    type="button"
                    onClick={onOpenRecoveryModal}
                    style={{
                      borderColor: palette.accent,
                      color: palette.accent,
                    }}
                    className="inline-flex w-full items-center justify-center rounded-xl border px-4 py-2 text-xs font-extrabold uppercase tracking-wider cursor-pointer"
                  >
                    Claim One-Time Last Chance ({offer.recoveryDurationMinutes}m)
                  </button>
                )}
              </div>
            );
          }

          if (block.type === 'cta') {
            const centered = block.align === 'center';
            const mode = block.ctaMode || 'whatsapp';
            const href =
              mode === 'whatsapp'
                ? whatsAppUrl
                : mode === 'section'
                ? block.ctaHref && block.ctaHref.startsWith('#')
                  ? block.ctaHref
                  : '#pricing-and-offer'
                : block.ctaHref && block.ctaHref.startsWith('https://')
                ? block.ctaHref
                : whatsAppUrl;
            const openExternal = mode !== 'section';

            const btnStyle: React.CSSProperties =
              block.ctaStyle === 'outline'
                ? {
                    backgroundColor: 'transparent',
                    color: palette.text,
                    borderColor: palette.borderColor,
                  }
                : block.ctaStyle === 'surface'
                ? {
                    backgroundColor: palette.surface,
                    color: palette.text,
                    borderColor: palette.borderColor,
                  }
                : {
                    backgroundColor: palette.accent,
                    color: palette.accentText,
                    borderColor: palette.accent,
                  };

            return (
              <div
                key={block.id}
                data-block-id={block.id}
                data-block-type="cta"
                className={centered ? 'flex justify-center' : 'flex justify-start'}
              >
                <a
                  href={href}
                  target={openExternal ? '_blank' : undefined}
                  rel={openExternal ? 'noopener noreferrer' : undefined}
                  style={btnStyle}
                  className="inline-flex w-full sm:w-auto sm:min-w-[260px] items-center justify-center gap-2.5 min-h-[52px] rounded-xl border px-7 py-3.5 text-sm sm:text-base font-extrabold tracking-wide shadow-md transition-opacity hover:opacity-90 whitespace-nowrap cursor-pointer"
                >
                  {mode === 'whatsapp' && (
                    <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{block.ctaLabel || 'GET ACCESS NOW'}</span>
                  <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </a>
              </div>
            );
          }

          if (block.type === 'bullet-list') {
            const items = block.items || [];
            if (items.length === 0) return null;
            return (
              <ul
                key={block.id}
                data-block-id={block.id}
                data-block-type="bullet-list"
                style={{
                  backgroundColor: palette.surface,
                  borderColor: palette.borderColor,
                }}
                className="rounded-2xl border divide-y p-5 sm:p-6"
              >
                {items.map((item, idx) => (
                  <li
                    key={`${block.id}-item-${idx}`}
                    style={{ borderColor: palette.borderColor }}
                    className="py-3 first:pt-0 last:pb-0 flex items-start gap-3 text-sm sm:text-base leading-snug"
                  >
                    {block.listStyle === 'numbered' ? (
                      <span
                        className="font-mono-num text-xs font-extrabold pt-0.5 shrink-0"
                        style={{ color: palette.accent }}
                      >
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                    ) : (
                      <Check
                        className="w-4 h-4 shrink-0 mt-0.5"
                        style={{ color: palette.accent }}
                        aria-hidden="true"
                      />
                    )}
                    <span style={{ color: palette.text }}>{item}</span>
                  </li>
                ))}
              </ul>
            );
          }

          if (block.type === 'spacer') {
            const padCls =
              block.spacerSize === 'lg'
                ? 'py-8'
                : block.spacerSize === 'sm'
                ? 'py-2'
                : 'py-4';
            return (
              <div
                key={block.id}
                data-block-id={block.id}
                data-block-type="spacer"
                className={padCls}
                aria-hidden="true"
              >
                {block.showDivider !== false && (
                  <hr
                    style={{ borderColor: palette.borderColor }}
                    className="border-t"
                  />
                )}
              </div>
            );
          }

          return null;
        })}
      </div>

      <MediaLightboxModal item={lightbox} onClose={() => setLightbox(null)} />
    </>
  );
};

export interface CustomPageSectionProps {
  section: PageSectionConfig;
  whatsAppUrl: string;
  offer: HeroOfferPresentation;
  deadlineMs?: number | null;
  serverClockOffsetMs?: number;
  onOpenRecoveryModal?: () => void;
}

export const CustomPageSection: React.FC<CustomPageSectionProps> = ({
  section,
  whatsAppUrl,
  offer,
  deadlineMs = null,
  serverClockOffsetMs = 0,
  onOpenRecoveryModal,
}) => {
  const padCls =
    section.padding === 'compact'
      ? 'py-10 sm:py-14'
      : section.padding === 'spacious'
      ? 'py-20 sm:py-32'
      : 'py-16 sm:py-24';

  return (
    <section
      id={section.sectionId}
      data-section-id={section.sectionId}
      data-section-kind="custom"
      style={{
        backgroundColor: section.palette.background,
        color: section.palette.text,
        borderColor: section.palette.borderColor,
      }}
      className={`scroll-mt-16 sm:scroll-mt-20 border-b ${padCls}`}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-8 lg:px-10">
        <DynamicBlocksRenderer
          blocks={section.blocks}
          palette={section.palette}
          whatsAppUrl={whatsAppUrl}
          offer={offer}
          deadlineMs={deadlineMs}
          serverClockOffsetMs={serverClockOffsetMs}
          onOpenRecoveryModal={onOpenRecoveryModal}
        />
      </div>
    </section>
  );
};
