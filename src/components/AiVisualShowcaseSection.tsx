import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Expand,
  Film,
  GripVertical,
  Image as ImageIcon,
  Pencil,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import { useOptionalVisualEditor } from '../context/VisualEditorContext';
import {
  SectionAssignmentRecord,
  getCloudinaryResponsiveImageAttrs,
  getCloudinaryVideoPosterUrl,
  getOptimizedCloudinaryUrl,
  resolveCroppedMediaFrame,
} from '../utils/mediaLibrary';
import {
  buildSeamlessStripLoop,
  createDefaultSection2SalesLetter,
  createNewSection2Block,
  deleteSection2Block,
  duplicateSection2Block,
  insertSection2BlockAfter,
  insertSection2MediaAtCursor,
  moveSection2Block,
  parseInlineSalesTypography,
  reorderSection2Blocks,
  updateSection2Block,
  type Section2AttachedMedia,
  type Section2AttachedMediaLayout,
  type Section2Block,
  type Section2BlockSpaceAfter,
  type Section2SalesLetterDocument,
  type Section2StripVideoItem,
} from '../utils/section2SalesLetter';
import { getFocalPositionStyle } from '../utils/visualEditor';
import { EditableRichText } from './visual-editor/EditableRichText';
import { ViewportVideo } from './ViewportVideo';
import { LightboxMediaItem, MediaLightboxModal } from './MediaLightboxModal';
import {
  getBuiltInSectionStyling,
  type PageSectionConfig,
} from '../utils/pageBuilder';

function getSection2SpaceAfterClass(space?: Section2BlockSpaceAfter): string {
  switch (space) {
    case 'tight':
      return 'mb-2 sm:mb-3';
    case 'relaxed':
      return 'mb-10 sm:mb-12';
    case 'spacious':
      return 'mb-14 sm:mb-20';
    case 'normal':
    default:
      return '';
  }
}

export interface AiVisualShowcaseSectionProps {
  salesLetter?: Section2SalesLetterDocument | null;
  assignments?: Record<string, SectionAssignmentRecord>;
  dynamicCreationRecords?: SectionAssignmentRecord[];
  copy?: unknown;
  sectionConfig?: PageSectionConfig;
  topBlocks?: React.ReactNode;
  bottomBlocks?: React.ReactNode;
  isPreviewMode?: boolean;
}

const SalesLetterRichText: React.FC<{
  text: string;
  highlightPhrase?: string;
}> = ({ text, highlightPhrase }) => {
  const spans = useMemo(
    () => parseInlineSalesTypography(text, highlightPhrase),
    [text, highlightPhrase]
  );

  return (
    <>
      {spans.map((span, idx) => {
        if (span.style === 'accent') {
          return (
            <span
              key={idx}
              className="text-[#101323] font-extrabold underline decoration-[#98C810] decoration-[2.5px] underline-offset-[5px]"
            >
              {span.text}
            </span>
          );
        }
        if (span.style === 'bold') {
          return (
            <strong key={idx} className="font-bold text-[#151515]">
              {span.text}
            </strong>
          );
        }
        if (span.style === 'italic') {
          return (
            <em key={idx} className="italic text-[#454854]">
              {span.text}
            </em>
          );
        }
        return <React.Fragment key={idx}>{span.text}</React.Fragment>;
      })}
    </>
  );
};

interface StripVideoCardProps {
  item: Section2StripVideoItem;
  suspendPlayback: boolean;
  onOpenLightbox: (lightboxItem: LightboxMediaItem) => void;
}

const StripVideoCard: React.FC<StripVideoCardProps> = ({
  item,
  suspendPlayback,
  onOpenLightbox,
}) => {
  const [failed, setFailed] = useState(false);
  const [naturalRatioCss, setNaturalRatioCss] = useState<string>('16 / 9');
  const isVideo = item.resourceType === 'video';
  const optimizedUrl = useMemo(
    () =>
      getOptimizedCloudinaryUrl(item.secureUrl, {
        width: isVideo ? 640 : 800,
        quality: isVideo ? 'auto:eco' : 'auto',
      }) || item.secureUrl,
    [item.secureUrl, isVideo]
  );
  const fullUrl = useMemo(
    () =>
      getOptimizedCloudinaryUrl(item.secureUrl, {
        width: isVideo ? 1440 : 2000,
      }) || item.secureUrl,
    [item.secureUrl, isVideo]
  );
  const posterUrl = useMemo(() => {
    if (item.posterUrl) return item.posterUrl;
    if (isVideo) {
      return getCloudinaryVideoPosterUrl(item.secureUrl, { width: 640 });
    }
    return '';
  }, [item.posterUrl, item.secureUrl, isVideo]);

  const responsiveImage =
    !isVideo && item.secureUrl.startsWith('https://')
      ? getCloudinaryResponsiveImageAttrs(item.secureUrl, {
          widths: [360, 560, 800],
          sizes: '(max-width: 640px) 76vw, 380px',
        })
      : null;

  return (
    <button
      type="button"
      data-video-strip-card="true"
      onClick={() =>
        onOpenLightbox({
          url: fullUrl || optimizedUrl,
          title: item.title || 'AI Showcase Clip',
          caption: item.caption || undefined,
          resourceType: isVideo ? 'video' : 'image',
        })
      }
      aria-label={`Open ${item.title || 'AI Showcase Clip'} in full viewer`}
      style={isVideo ? { aspectRatio: naturalRatioCss } : undefined}
      className={`group relative block text-left overflow-hidden rounded-2xl ${
        isVideo
          ? 'h-[230px] sm:h-[260px] lg:h-[285px] w-auto shrink-0'
          : 'h-[230px] sm:h-[260px] lg:h-[285px] w-auto min-w-[140px] max-w-[82vw] shrink-0'
      } mr-4 sm:mr-5 lg:mr-6 bg-[#121622] border border-[#151515]/10 shadow-sm hover:shadow-md transition-shadow cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#151515]`}
    >
      {!failed && optimizedUrl ? (
        isVideo ? (
          <ViewportVideo
            key={optimizedUrl}
            src={optimizedUrl}
            posterUrl={posterUrl || undefined}
            alt={item.title || 'AI Showcase Video'}
            muted
            preferUnmuted={false}
            loop
            autoPlay
            disabled={suspendPlayback}
            priority="low"
            rootMargin="40px 20px 40px 20px"
            className="absolute inset-0 h-full w-full"
            mediaClassName="h-full w-full object-cover"
            onNaturalRatio={(css) => setNaturalRatioCss(css)}
            onError={() => setFailed(true)}
          />
        ) : (
          <img
            src={responsiveImage?.src || optimizedUrl}
            srcSet={responsiveImage?.srcSet}
            sizes={responsiveImage?.sizes}
            alt={item.title || 'AI Showcase Visual'}
            referrerPolicy="no-referrer"
            loading="lazy"
            decoding="async"
            onError={() => setFailed(true)}
            className="block h-full w-auto max-w-none"
          />
        )
      ) : (
        <div
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center bg-[#181C2E] text-white/60"
        >
          <Play className="w-7 h-7" />
        </div>
      )}

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/10 opacity-80 group-hover:opacity-100 transition-opacity"
      />

      {item.caption?.trim() ||
      (item.title && !/^\d{4,}$/.test(item.title.trim())) ? (
        <span className="pointer-events-none absolute bottom-3 left-3.5 right-12 truncate text-xs font-semibold text-white/95 drop-shadow">
          {item.caption?.trim() || item.title}
        </span>
      ) : null}

      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-2.5 right-3 inline-flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-[#C8F542] backdrop-blur-xs transition-transform group-hover:scale-105"
      >
        {isVideo ? (
          <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
        ) : (
          <Expand className="w-3.5 h-3.5" />
        )}
      </span>
    </button>
  );
};

const EmptyStripPlaceholderCard: React.FC<{
  index: number;
  directionLabel: string;
}> = ({ index, directionLabel }) => (
  <div
    aria-hidden="true"
    className="relative overflow-hidden rounded-2xl aspect-[16/10] sm:aspect-[16/9] w-[76vw] sm:w-[330px] lg:w-[380px] shrink-0 mr-4 sm:mr-5 lg:mr-6 bg-[#F4F5F7] border border-[#151515]/10 flex flex-col items-center justify-center gap-2.5 px-6 text-center"
  >
    <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#151515]/8 text-[#151515]">
      <Play className="w-4 h-4 fill-current ml-0.5" />
    </div>
    <span className="text-xs font-semibold text-[#151515]/80">
      Showcase Reel 0{index + 1}
    </span>
    <span className="text-[11px] font-mono-num text-[#555555]">
      {directionLabel}
    </span>
  </div>
);

interface AnimatedVideoStripBlockProps {
  block: Section2Block;
  heldStripId: string | null;
  setHeldStripId: React.Dispatch<React.SetStateAction<string | null>>;
  suspendPlayback: boolean;
  isActivelyEditing: boolean;
  onEditStrip: (block: Section2Block) => void;
  onUpdateCaption: (blockId: string, caption: string, push?: boolean) => void;
  onOpenLightbox: (item: LightboxMediaItem) => void;
}

const AnimatedVideoStripBlock: React.FC<AnimatedVideoStripBlockProps> = ({
  block,
  heldStripId,
  setHeldStripId,
  suspendPlayback,
  isActivelyEditing,
  onEditStrip,
  onUpdateCaption,
  onOpenLightbox,
}) => {
  const videos = block.videos || [];
  const hasVideos = videos.length > 0;
  const isRtl = block.direction !== 'ltr';
  const trackAnimClass = isRtl
    ? 'ai-marquee-track-left'
    : 'ai-marquee-track-right';
  const speedClass =
    block.speed === 'slow'
      ? 'ai-strip-speed-slow'
      : block.speed === 'fast'
        ? 'ai-strip-speed-fast'
        : 'ai-strip-speed-normal';

  const repeatedItems = useMemo(
    () => (hasVideos ? buildSeamlessStripLoop(videos, 4) : []),
    [hasVideos, videos]
  );

  return (
    <div
      data-video-strip-id={block.id}
      data-strip-key={block.stripKey || block.id}
      data-strip-direction={block.direction || 'rtl'}
      data-strip-speed={block.speed || 'normal'}
      className="my-10 sm:my-14 mx-auto max-w-6xl px-0 sm:px-6 lg:px-8"
    >
      {isActivelyEditing && (
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 px-4 sm:px-0">
          <span className="text-[11px] font-mono-num uppercase tracking-wider text-[#4A4E5A]">
            {block.label || (isRtl ? 'Strip (Right → Left)' : 'Strip (Left → Right)')} ·{' '}
            {videos.length} clip{videos.length === 1 ? '' : 's'}
          </span>
          <button
            type="button"
            onClick={() => onEditStrip(block)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#101323] bg-[#101323] px-3 py-1.5 text-xs font-bold text-[#C8F542] shadow-sm hover:bg-[#1B2038] cursor-pointer"
          >
            <Film className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Manage Strip Videos & Motion</span>
          </button>
        </div>
      )}

      <div className="relative overflow-hidden select-none">
        <div
          aria-hidden="true"
          className="pointer-events-none hidden sm:block absolute inset-y-0 left-0 z-20 w-10 lg:w-14 bg-gradient-to-r from-white to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none hidden sm:block absolute inset-y-0 right-0 z-20 w-10 lg:w-14 bg-gradient-to-l from-white to-transparent"
        />

        <div
          data-marquee-row={block.stripKey || block.id}
          data-marquee-direction={isRtl ? 'left' : 'right'}
          data-paused={
            suspendPlayback || heldStripId === block.id ? 'true' : 'false'
          }
          onPointerDown={() => setHeldStripId(block.id)}
          onPointerUp={() => setHeldStripId(null)}
          onPointerCancel={() => setHeldStripId(null)}
          onPointerLeave={() =>
            setHeldStripId((curr) => (curr === block.id ? null : curr))
          }
          onFocusCapture={() => setHeldStripId(block.id)}
          onBlurCapture={() =>
            setHeldStripId((curr) => (curr === block.id ? null : curr))
          }
          className="ai-marquee-row overflow-hidden motion-reduce:overflow-x-auto no-scrollbar"
        >
          <div className={`${trackAnimClass} ${speedClass} flex w-max items-stretch`}>
            {[0, 1].map((copyIdx) => (
              <div
                key={`${block.id}-copy-${copyIdx}`}
                aria-hidden={copyIdx === 1 ? true : undefined}
                className="flex shrink-0 items-stretch"
              >
                {hasVideos
                  ? repeatedItems.map((item, itemIdx) => (
                      <StripVideoCard
                        key={`${block.id}-${copyIdx}-${item.id}-${itemIdx}`}
                        item={item}
                        suspendPlayback={suspendPlayback}
                        onOpenLightbox={
                          isActivelyEditing
                            ? () => onEditStrip(block)
                            : onOpenLightbox
                        }
                      />
                    ))
                  : [0, 1, 2, 3].map((placeholderIdx) => (
                      <EmptyStripPlaceholderCard
                        key={`${block.id}-ph-${copyIdx}-${placeholderIdx}`}
                        index={placeholderIdx}
                        directionLabel={
                          isRtl ? 'Right → Left Loop' : 'Left → Right Loop'
                        }
                      />
                    ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      {(block.caption || isActivelyEditing) && (
        <div className="mt-3.5 px-4 text-center">
          <EditableRichText
            styleKey={`s2_${block.id}_caption`}
            value={block.caption || ''}
            onChange={(nextVal, push) => onUpdateCaption(block.id, nextVal, push)}
            as="p"
            label="Strip Caption"
            className="text-xs sm:text-sm text-[#555555]"
          />
        </div>
      )}
    </div>
  );
};

const StandaloneMediaBlock: React.FC<{
  block: Section2Block;
  suspendPlayback: boolean;
  isActivelyEditing: boolean;
  onEditMedia: (block: Section2Block) => void;
  onUpdateCaption: (blockId: string, caption: string, push?: boolean) => void;
  onOpenLightbox: (item: LightboxMediaItem) => void;
}> = ({
  block,
  suspendPlayback,
  isActivelyEditing,
  onEditMedia,
  onUpdateCaption,
  onOpenLightbox,
}) => {
  const ve = useOptionalVisualEditor();
  const mediaMeta = ve?.activeMediaSettings[`s2_${block.id}`];

  const [failed, setFailed] = useState(false);
  const url = block.secureUrl || '';
  const isVideo = block.resourceType === 'video';
  const optimizedUrl = useMemo(
    () =>
      url
        ? getOptimizedCloudinaryUrl(url, {
            width: isVideo ? 1080 : 1400,
            quality: isVideo ? 'auto:eco' : 'auto',
          }) || url
        : '',
    [url, isVideo]
  );
  const fullUrl = useMemo(
    () =>
      url
        ? getOptimizedCloudinaryUrl(url, {
            width: isVideo ? 1600 : 2000,
          }) || url
        : '',
    [url, isVideo]
  );
  const posterUrl = useMemo(() => {
    if (mediaMeta?.posterUrl) return mediaMeta.posterUrl;
    if (block.posterUrl) return block.posterUrl;
    if (isVideo && url) {
      return getCloudinaryVideoPosterUrl(url, { width: 960 });
    }
    return '';
  }, [mediaMeta?.posterUrl, block.posterUrl, isVideo, url]);

  if (mediaMeta?.hidden && !isActivelyEditing) {
    return null;
  }

  const frame = resolveCroppedMediaFrame({
    url,
    explicitAspectRatio: mediaMeta?.aspectRatio,
    customAspect: mediaMeta?.customAspect,
    fallbackAspectRatio: isVideo
      ? block.aspectRatio && block.aspectRatio !== 'auto'
        ? block.aspectRatio
        : '16:9'
      : 'auto',
    explicitObjectFit: mediaMeta?.objectFit,
    fallbackObjectFit: isVideo ? 'cover' : 'contain',
  });

  const widthClass =
    mediaMeta?.maxWidth === 'medium'
      ? 'max-w-xl'
      : mediaMeta?.maxWidth === 'large'
        ? 'max-w-4xl'
        : 'max-w-3xl';

  const effectiveFit = frame.effectiveObjectFit;
  const effectiveFocal = getFocalPositionStyle(mediaMeta?.focalPosition);

  if (!optimizedUrl || failed) {
    if (!isActivelyEditing) {
      return null;
    }
    return (
      <div
        data-section2-media-block={block.id}
        onClick={isActivelyEditing ? () => onEditMedia(block) : undefined}
        className={`mx-auto ${widthClass} px-4 sm:px-6 my-8 sm:my-12 ${
          isActivelyEditing ? 'cursor-pointer' : ''
        }`}
      >
        <div className="rounded-2xl border border-dashed border-[#151515]/25 bg-[#F7F7F4] py-12 px-6 flex flex-col items-center justify-center text-center gap-2 hover:border-[#101323]">
          <ImageIcon className="w-6 h-6 text-[#555555]" aria-hidden="true" />
          <p className="text-sm font-semibold text-[#151515]">
            {block.title || 'Editorial Media Showcase'}
          </p>
          {isActivelyEditing && (
            <span className="text-xs font-bold text-[#4A4E5A]">
              Click to upload or select image / video from Cloudinary
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <figure
      data-section2-media-block={block.id}
      className={`mx-auto ${widthClass} px-4 sm:px-6 my-8 sm:my-12`}
    >
      <div
        style={frame.cssAspectRatio ? { aspectRatio: frame.cssAspectRatio } : undefined}
        className={`relative overflow-hidden rounded-2xl border border-[#151515]/12 shadow-sm ${
          !isVideo && !frame.cssAspectRatio ? 'bg-transparent' : 'bg-[#121622]'
        } ${
          isActivelyEditing ? 'ring-1 ring-[#C8F542]/70' : ''
        }`}
      >
        {isActivelyEditing && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEditMedia(block);
            }}
            className="absolute top-3 left-3 z-20 inline-flex items-center gap-1.5 rounded-lg border border-[#C8F542] bg-[#101323]/92 px-2.5 py-1 text-[11px] font-bold text-[#C8F542] shadow-lg cursor-pointer"
          >
            <Pencil className="h-3 w-3" aria-hidden="true" />
            <span>Edit Media</span>
          </button>
        )}

        {isVideo ? (
          <button
            type="button"
            onClick={() =>
              isActivelyEditing
                ? onEditMedia(block)
                : onOpenLightbox({
                    url: fullUrl || optimizedUrl,
                    title: block.title || 'AI Showcase Video',
                    caption: block.caption || undefined,
                    resourceType: 'video',
                  })
            }
            aria-label={`Play ${block.title || 'showcase video'} in full screen`}
            className="group relative block w-full h-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#151515]"
          >
            <ViewportVideo
              key={optimizedUrl}
              src={optimizedUrl}
              posterUrl={posterUrl || undefined}
              alt={block.title || 'AI Showcase Video'}
              muted={mediaMeta?.muted ?? true}
              preferUnmuted={false}
              loop={mediaMeta?.loop ?? true}
              autoPlay={mediaMeta?.autoPlay ?? true}
              controls={mediaMeta?.controls ?? false}
              disabled={suspendPlayback}
              priority="low"
              className="w-full h-full"
              mediaClassName={`w-full h-full ${
                effectiveFit === 'contain' ? 'object-contain' : 'object-cover'
              }`}
              onError={() => setFailed(true)}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/15 group-hover:bg-black/25 transition-colors"
            >
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-black/70 text-[#C8F542] shadow-lg transition-transform group-hover:scale-105">
                <Play className="w-5 h-5 fill-current ml-0.5" />
              </span>
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() =>
              isActivelyEditing
                ? onEditMedia(block)
                : onOpenLightbox({
                    url: fullUrl || optimizedUrl,
                    title: block.title || 'AI Showcase Image',
                    caption: block.caption || undefined,
                    resourceType: 'image',
                  })
            }
            aria-label={`View ${block.title || 'image'} larger`}
            className="group relative block w-full h-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#151515]"
          >
            <img
              src={optimizedUrl}
              alt={block.title || 'AI Showcase Image'}
              referrerPolicy="no-referrer"
              loading="lazy"
              decoding="async"
              onError={() => setFailed(true)}
              style={{
                objectFit: effectiveFit,
                objectPosition: effectiveFocal,
              }}
              className={`block w-full ${
                frame.cssAspectRatio ? 'h-full' : 'h-auto'
              }`}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-3 right-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white opacity-85 group-hover:opacity-100 transition-opacity"
            >
              <Expand className="w-4 h-4" />
            </span>
          </button>
        )}
      </div>

      {(block.caption || isActivelyEditing) && (
        <figcaption className="mt-3 text-center">
          <EditableRichText
            styleKey={`s2_${block.id}_caption`}
            value={block.caption || ''}
            onChange={(nextVal, push) => onUpdateCaption(block.id, nextVal, push)}
            as="p"
            label="Media Caption"
            className="text-xs sm:text-sm text-[#555555] leading-relaxed"
          />
        </figcaption>
      )}
    </figure>
  );
};

interface Section2AttachedVisualProps {
  blockId: string;
  attached: Section2AttachedMedia;
  suspendPlayback: boolean;
  isActivelyEditing: boolean;
  onEditMedia: () => void;
  onChangeLayout: (layout: Section2AttachedMediaLayout) => void;
  onRemoveMedia: () => void;
  onOpenLightbox: (item: LightboxMediaItem) => void;
}

const Section2AttachedVisual: React.FC<Section2AttachedVisualProps> = ({
  blockId,
  attached,
  suspendPlayback,
  isActivelyEditing,
  onEditMedia,
  onChangeLayout,
  onRemoveMedia,
  onOpenLightbox,
}) => {
  const ve = useOptionalVisualEditor();
  const [failed, setFailed] = useState(false);
  const mediaMeta = ve?.activeMediaSettings[`s2_${blockId}_attached`];

  if (mediaMeta?.hidden && !isActivelyEditing) {
    return null;
  }

  const url = attached.secureUrl || '';
  const isVideo = attached.resourceType === 'video';
  const optimizedUrl = useMemo(
    () =>
      url
        ? getOptimizedCloudinaryUrl(url, {
            width: isVideo ? 1080 : 1200,
            quality: isVideo ? 'auto:eco' : 'auto',
          }) || url
        : '',
    [url, isVideo]
  );
  const posterUrl = useMemo(() => {
    if (mediaMeta?.posterUrl) return mediaMeta.posterUrl;
    if (attached.posterUrl) return attached.posterUrl;
    if (isVideo && url) {
      return getCloudinaryVideoPosterUrl(url, { width: 720 });
    }
    return '';
  }, [mediaMeta?.posterUrl, attached.posterUrl, isVideo, url]);

  const frame = resolveCroppedMediaFrame({
    url,
    explicitAspectRatio: mediaMeta?.aspectRatio,
    customAspect: mediaMeta?.customAspect,
    fallbackAspectRatio: isVideo
      ? attached.aspectRatio && attached.aspectRatio !== 'auto'
        ? attached.aspectRatio
        : '16:9'
      : 'auto',
    explicitObjectFit: mediaMeta?.objectFit || attached.objectFit,
    fallbackObjectFit: isVideo ? 'cover' : 'contain',
  });
  const effectiveFit = frame.effectiveObjectFit;
  const effectiveFocal = getFocalPositionStyle(
    mediaMeta?.focalPosition || attached.focalPosition || 'center'
  );
  const layout: Section2AttachedMediaLayout = attached.layout || 'below';

  return (
    <figure className="space-y-2 min-w-0">
      {!optimizedUrl || failed ? (
        <div
          onClick={isActivelyEditing ? onEditMedia : undefined}
          className={`rounded-2xl border border-dashed border-[#151515]/25 bg-[#F7F7F4] py-8 px-4 flex flex-col items-center justify-center text-center gap-1.5 ${
            isActivelyEditing ? 'cursor-pointer hover:border-[#101323]' : ''
          }`}
        >
          <ImageIcon className="h-5 w-5 text-[#555555]" aria-hidden="true" />
          <p className="text-xs font-semibold text-[#151515]">
            {attached.title || 'Attached Write-Up Media'}
          </p>
          {isActivelyEditing && (
            <span className="text-[11px] text-[#4A4E5A]">
              Click to upload or pick image / video from Cloudinary
            </span>
          )}
        </div>
      ) : (
        <div
          style={frame.cssAspectRatio ? { aspectRatio: frame.cssAspectRatio } : undefined}
          className={`relative overflow-hidden rounded-2xl border border-[#151515]/12 shadow-sm ${
            !isVideo && !frame.cssAspectRatio ? 'bg-transparent' : 'bg-[#121622]'
          } ${
            isActivelyEditing ? 'ring-1 ring-[#C8F542]/70' : ''
          }`}
        >
          {isActivelyEditing && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEditMedia();
              }}
              className="absolute top-2.5 left-2.5 z-20 inline-flex items-center gap-1 rounded-lg border border-[#C8F542] bg-[#101323]/92 px-2.5 py-1 text-[11px] font-bold text-[#C8F542] shadow-lg cursor-pointer"
            >
              <Pencil className="h-3 w-3" aria-hidden="true" />
              <span>Edit Media</span>
            </button>
          )}

          {isVideo ? (
            <button
              type="button"
              onClick={() =>
                isActivelyEditing
                  ? onEditMedia()
                  : onOpenLightbox({
                      url: url || optimizedUrl,
                      title: attached.title || 'Write-Up Video',
                      caption: attached.caption || undefined,
                      resourceType: 'video',
                    })
              }
              aria-label={`Play ${attached.title || 'write-up video'}`}
              className="group relative block w-full h-full cursor-pointer"
            >
              <ViewportVideo
                key={optimizedUrl}
                src={optimizedUrl}
                posterUrl={posterUrl || undefined}
                alt={attached.title || 'Write-Up Video'}
                muted={mediaMeta?.muted ?? true}
                loop={mediaMeta?.loop ?? true}
                autoPlay={mediaMeta?.autoPlay ?? true}
                controls={mediaMeta?.controls ?? false}
                disabled={suspendPlayback}
                priority="low"
                className="w-full h-full"
                mediaClassName={`w-full h-full ${
                  effectiveFit === 'contain' ? 'object-contain' : 'object-cover'
                }`}
                onError={() => setFailed(true)}
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/15 group-hover:bg-black/25 transition-colors"
              >
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-black/70 text-[#C8F542] shadow-lg">
                  <Play className="w-5 h-5 fill-current ml-0.5" />
                </span>
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                isActivelyEditing
                  ? onEditMedia()
                  : onOpenLightbox({
                      url: url || optimizedUrl,
                      title: attached.title || 'Write-Up Image',
                      caption: attached.caption || undefined,
                      resourceType: 'image',
                    })
              }
              aria-label={`View ${attached.title || 'write-up image'} larger`}
              className="group relative block w-full h-full cursor-pointer"
            >
              <img
                src={optimizedUrl}
                alt={attached.title || 'Write-Up Image'}
                referrerPolicy="no-referrer"
                loading="lazy"
                decoding="async"
                onError={() => setFailed(true)}
                style={{
                  objectFit: effectiveFit,
                  objectPosition: effectiveFocal,
                }}
                className={`block w-full ${
                  frame.cssAspectRatio ? 'h-full' : 'h-auto'
                }`}
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-2.5 right-2.5 inline-flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white opacity-85 group-hover:opacity-100"
              >
                <Expand className="w-3.5 h-3.5" />
              </span>
            </button>
          )}
        </div>
      )}

      {attached.caption && (
        <figcaption className="text-xs text-[#555555] text-center leading-relaxed">
          {attached.caption}
        </figcaption>
      )}

      {isActivelyEditing && (
        <div className="flex flex-wrap items-center gap-1 text-[10px]">
          <span className="text-[#4A4E5A] font-semibold mr-1">Media layout:</span>
          {(['below', 'above', 'left', 'right'] as const).map((pos) => (
            <button
              key={pos}
              type="button"
              onClick={() => onChangeLayout(pos)}
              className={`rounded px-1.5 py-0.5 capitalize font-semibold border cursor-pointer ${
                layout === pos
                  ? 'border-[#101323] bg-[#101323] text-[#C8F542]'
                  : 'border-[#151515]/20 bg-white text-[#151515] hover:border-[#101323]'
              }`}
            >
              {pos}
            </button>
          ))}
          <button
            type="button"
            onClick={onRemoveMedia}
            className="ml-auto rounded border border-red-500/35 bg-red-500/10 px-1.5 py-0.5 font-semibold text-red-700 hover:bg-red-500/20 cursor-pointer"
          >
            Remove Media
          </button>
        </div>
      )}
    </figure>
  );
};

export const AiVisualShowcaseSection: React.FC<AiVisualShowcaseSectionProps> =
  React.memo(({
    salesLetter,
    assignments,
    dynamicCreationRecords,
    sectionConfig,
    topBlocks,
    bottomBlocks,
    isPreviewMode = false,
  }) => {
    const ve = useOptionalVisualEditor();
    const isActivelyEditing = Boolean(ve?.isActivelyEditing && !isPreviewMode);

    const [lightbox, setLightbox] = useState<LightboxMediaItem | null>(null);
    const [heldStripId, setHeldStripId] = useState<string | null>(null);
    const [dragBlockId, setDragBlockId] = useState<string | null>(null);

    const { isPaletteCustom, paletteStyle, paddingClass } =
      getBuiltInSectionStyling(sectionConfig);

    const resolvedDoc = useMemo(
      () =>
        salesLetter && Array.isArray(salesLetter.blocks) && salesLetter.blocks.length > 0
          ? salesLetter
          : createDefaultSection2SalesLetter({
              assignments,
              dynamicCreationRecords,
            }),
      [salesLetter, assignments, dynamicCreationRecords]
    );

    const updateDoc = (
      updater: (prev: Section2SalesLetterDocument) => Section2SalesLetterDocument,
      pushUndo = true
    ) => {
      if (!ve) return;
      ve.updateSection2Document(updater, pushUndo);
    };

    const handleDropSection2Block = (targetId: string) => {
      if (!isActivelyEditing || !dragBlockId || dragBlockId === targetId) return;
      updateDoc((prev) => {
        const fromIdx = prev.blocks.findIndex((b) => b.id === dragBlockId);
        const toIdx = prev.blocks.findIndex((b) => b.id === targetId);
        return {
          ...prev,
          blocks: reorderSection2Blocks(prev.blocks, fromIdx, toIdx),
        };
      });
      setDragBlockId(null);
    };

    const wrapBlockWithEditorChrome = (
      block: Section2Block,
      index: number,
      total: number,
      node: React.ReactNode
    ) => {
      const extraSpaceClass = getSection2SpaceAfterClass(block.spaceAfter);
      if (!isActivelyEditing) {
        return extraSpaceClass ? (
          <div key={block.id} className={extraSpaceClass}>
            {node}
          </div>
        ) : (
          node
        );
      }

      const openAttachedMediaForBlock = () => {
        if (!ve) return;
        if (!block.attachedMedia) {
          updateDoc((prev) => ({
            ...prev,
            blocks: updateSection2Block(prev.blocks, block.id, {
              attachedMedia: {
                assetId: '',
                publicId: '',
                secureUrl: '',
                posterUrl: '',
                resourceType: 'none',
                title: '',
                caption: '',
                aspectRatio: '16:9',
                layout: 'below',
              },
            }),
          }));
        }
        ve.openMediaInspector({
          kind: 'section2-attached',
          blockId: block.id,
          title: block.attachedMedia?.title || 'Write-Up Image or Video',
          defaultAspect: '16:9',
          expectedType: 'any',
        });
      };

      return (
        <div
          key={block.id}
          draggable
          onDragStart={() => setDragBlockId(block.id)}
          onDragOver={(e) => {
            if (dragBlockId && dragBlockId !== block.id) e.preventDefault();
          }}
          onDrop={() => handleDropSection2Block(block.id)}
          onDragEnd={() => setDragBlockId(null)}
          className={`group relative mx-auto max-w-6xl px-2 sm:px-4 ${extraSpaceClass}`}
        >
          <div className="mx-auto max-w-3xl mb-1 flex flex-wrap items-center gap-1 rounded-lg border border-[#101323]/15 bg-[#101323] px-2.5 py-1 text-[10px] text-[#F5F6F8] sm:opacity-75 group-hover:opacity-100 transition-opacity shadow-sm">
            <span className="inline-flex items-center gap-1 font-mono-num text-[#C8F542] cursor-grab">
              <GripVertical className="h-3 w-3" aria-hidden="true" />
              <span className="uppercase">{block.type}</span>
            </span>

            {block.type === 'paragraph' && (
              <select
                value={block.variant || 'body'}
                onChange={(e) =>
                  updateDoc((prev) => ({
                    ...prev,
                    blocks: updateSection2Block(prev.blocks, block.id, {
                      variant: e.target.value as Section2Block['variant'],
                    }),
                  }))
                }
                aria-label="Paragraph tone"
                className="ml-1 rounded border border-white/15 bg-[#161A2E] px-1.5 py-0.5 text-[10px] text-white"
              >
                <option value="body">Body</option>
                <option value="lead">Lead</option>
                <option value="bold-statement">Bold Beat</option>
                <option value="italic-beat">Italic Beat</option>
                <option value="quote">Callout Quote</option>
              </select>
            )}

            <select
              value={block.spaceAfter || 'normal'}
              onChange={(e) =>
                updateDoc((prev) => ({
                  ...prev,
                  blocks: updateSection2Block(prev.blocks, block.id, {
                    spaceAfter: e.target.value as Section2BlockSpaceAfter,
                  }),
                }))
              }
              aria-label="Spacing below block"
              title="Spacing below block"
              className="ml-1 rounded border border-white/15 bg-[#161A2E] px-1.5 py-0.5 text-[10px] text-white"
            >
              <option value="tight">Space: Tight</option>
              <option value="normal">Space: Normal</option>
              <option value="relaxed">Space: Relaxed</option>
              <option value="spacious">Space: Spacious</option>
            </select>

            <div className="ml-auto flex flex-wrap items-center gap-1">
              <button
                type="button"
                disabled={index === 0}
                onClick={() =>
                  updateDoc((prev) => ({
                    ...prev,
                    blocks: moveSection2Block(prev.blocks, block.id, 'up'),
                  }))
                }
                title="Move block up"
                className="inline-flex h-6 w-6 items-center justify-center rounded border border-white/15 hover:border-[#C8F542] disabled:opacity-30 cursor-pointer"
              >
                <ArrowUp className="h-3 w-3" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={index === total - 1}
                onClick={() =>
                  updateDoc((prev) => ({
                    ...prev,
                    blocks: moveSection2Block(prev.blocks, block.id, 'down'),
                  }))
                }
                title="Move block down"
                className="inline-flex h-6 w-6 items-center justify-center rounded border border-white/15 hover:border-[#C8F542] disabled:opacity-30 cursor-pointer"
              >
                <ArrowDown className="h-3 w-3" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() =>
                  updateDoc((prev) => ({
                    ...prev,
                    blocks: duplicateSection2Block(prev.blocks, block.id),
                  }))
                }
                title="Duplicate block"
                className="inline-flex h-6 w-6 items-center justify-center rounded border border-white/15 hover:border-[#C8F542] cursor-pointer"
              >
                <Copy className="h-3 w-3" aria-hidden="true" />
              </button>
              {(block.type === 'paragraph' || block.type === 'heading') && (
                <button
                  type="button"
                  onClick={openAttachedMediaForBlock}
                  title="Attach image or video to this write-up"
                  className="inline-flex items-center gap-0.5 rounded border border-[#C8F542]/45 bg-[#C8F542]/10 px-1.5 h-6 hover:bg-[#C8F542]/20 text-[#C8F542] cursor-pointer"
                >
                  <ImageIcon className="h-3 w-3" aria-hidden="true" />
                  <span>+ Attach</span>
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  updateDoc((prev) => ({
                    ...prev,
                    blocks: insertSection2BlockAfter(
                      prev.blocks,
                      block.id,
                      createNewSection2Block('paragraph')
                    ),
                  }))
                }
                title="Insert paragraph below"
                className="inline-flex items-center gap-0.5 rounded border border-white/15 px-1.5 h-6 hover:border-[#C8F542] text-[#C8F542] cursor-pointer"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                <span>Para</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const mediaBlk = createNewSection2Block('media');
                  updateDoc((prev) => ({
                    ...prev,
                    blocks: insertSection2BlockAfter(
                      prev.blocks,
                      block.id,
                      mediaBlk
                    ),
                  }));
                  ve?.openMediaInspector({
                    kind: 'section2-media',
                    blockId: mediaBlk.id,
                    title: 'Editorial Media Showcase',
                    expectedType: 'any',
                  });
                }}
                title="Insert media block below"
                className="inline-flex items-center gap-0.5 rounded border border-white/15 px-1.5 h-6 hover:border-[#C8F542] cursor-pointer"
              >
                <Plus className="h-3 w-3 text-[#C8F542]" aria-hidden="true" />
                <span>Media</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  updateDoc((prev) => ({
                    ...prev,
                    blocks: deleteSection2Block(prev.blocks, block.id),
                  }))
                }
                title="Delete block"
                className="inline-flex h-6 w-6 items-center justify-center rounded border border-red-400/35 text-red-300 hover:bg-red-500/20 cursor-pointer"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>
          </div>
          {node}
        </div>
      );
    };

    const renderBlock = (block: Section2Block, index: number, total: number) => {
      const openBlockAttachedMedia = () => {
        if (!ve) return;
        if (!block.attachedMedia) {
          updateDoc((prev) => ({
            ...prev,
            blocks: updateSection2Block(prev.blocks, block.id, {
              attachedMedia: {
                assetId: '',
                publicId: '',
                secureUrl: '',
                posterUrl: '',
                resourceType: 'none',
                title: '',
                caption: '',
                aspectRatio: '16:9',
                layout: 'below',
              },
            }),
          }));
        }
        ve.openMediaInspector({
          kind: 'section2-attached',
          blockId: block.id,
          title: block.attachedMedia?.title || 'Write-Up Image or Video',
          defaultAspect: '16:9',
          expectedType: 'any',
        });
      };

      const insertMediaAtCursorInSection2 = (
        cursorOffset: number,
        currentText: string
      ) => {
        if (!ve) return;
        let createdMedia: Section2Block | null = null;
        updateDoc((prev) => {
          const res = insertSection2MediaAtCursor(
            prev.blocks,
            block.id,
            cursorOffset,
            currentText
          );
          if (!res.insertedMediaBlock) return prev;
          createdMedia = res.insertedMediaBlock;
          return {
            ...prev,
            blocks: res.nextBlocks,
          };
        });
        ve.setSelectedTextId(null);
        if (createdMedia) {
          const mediaBlk: Section2Block = createdMedia;
          ve.openMediaInspector({
            kind: 'section2-media',
            blockId: mediaBlk.id,
            title: 'Write-Up Image or Video',
            defaultAspect: '16:9',
            expectedType: 'any',
          });
        }
      };

      const renderBlockWithOptionalMedia = (textNode: React.ReactNode) => {
        const attached = block.attachedMedia;
        const shouldRenderMedia = Boolean(
          attached && (attached.secureUrl || isActivelyEditing)
        );
        if (!shouldRenderMedia || !attached) return textNode;

        const mediaEl = (
          <Section2AttachedVisual
            blockId={block.id}
            attached={attached}
            suspendPlayback={Boolean(lightbox)}
            isActivelyEditing={isActivelyEditing}
            onEditMedia={openBlockAttachedMedia}
            onChangeLayout={(layout) =>
              updateDoc((prev) => ({
                ...prev,
                blocks: updateSection2Block(prev.blocks, block.id, {
                  attachedMedia: { ...attached, layout },
                }),
              }))
            }
            onRemoveMedia={() =>
              updateDoc((prev) => ({
                ...prev,
                blocks: updateSection2Block(prev.blocks, block.id, {
                  attachedMedia: undefined,
                }),
              }))
            }
            onOpenLightbox={setLightbox}
          />
        );

        const layout = attached.layout || 'below';
        if (layout === 'left' || layout === 'right') {
          return (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              {layout === 'left' && <div className="md:col-span-6">{mediaEl}</div>}
              <div className="md:col-span-6 min-w-0">{textNode}</div>
              {layout === 'right' && <div className="md:col-span-6">{mediaEl}</div>}
            </div>
          );
        }

        if (layout === 'above') {
          return (
            <div className="space-y-4">
              {mediaEl}
              {textNode}
            </div>
          );
        }

        return (
          <div className="space-y-4">
            {textNode}
            {mediaEl}
          </div>
        );
      };

      const hasAttached = Boolean(
        block.attachedMedia && (block.attachedMedia.secureUrl || isActivelyEditing)
      );

      if (block.type === 'heading') {
        if (
          !isActivelyEditing &&
          !(block.text || '').trim() &&
          !block.attachedMedia?.secureUrl
        ) {
          return null;
        }
        const alignClass =
          block.align === 'left' || hasAttached ? 'text-left' : 'text-center mx-auto';
        const Tag = block.level === 'h3' ? 'h3' : 'h2';
        const headingSize =
          block.level === 'h3'
            ? 'text-[22px] sm:text-[28px] lg:text-[32px] leading-[1.2]'
            : 'text-[28px] sm:text-4xl lg:text-[42px] leading-[1.12]';

        return wrapBlockWithEditorChrome(
          block,
          index,
          total,
          <div
            key={block.id}
            data-section2-block={block.id}
            data-block-type="heading"
            className={`mx-auto ${hasAttached ? 'max-w-4xl' : 'max-w-2xl'} px-4 sm:px-6 pt-3 pb-2`}
          >
            {renderBlockWithOptionalMedia(
              <EditableRichText
                styleKey={`s2_${block.id}`}
                value={block.text || ''}
                onChange={(nextVal, push) =>
                  updateDoc(
                    (prev) => ({
                      ...prev,
                      blocks: updateSection2Block(prev.blocks, block.id, {
                        text: nextVal,
                      }),
                    }),
                    push
                  )
                }
                as={Tag}
                label="Sales Letter Heading"
                accentClassName="text-[#101323] font-extrabold underline decoration-[#98C810]"
                onAddParagraphAfter={() =>
                  updateDoc((prev) => ({
                    ...prev,
                    blocks: insertSection2BlockAfter(
                      prev.blocks,
                      block.id,
                      createNewSection2Block('paragraph')
                    ),
                  }))
                }
                onAddMedia={insertMediaAtCursorInSection2}
                spaceAfter={block.spaceAfter}
                onChangeSpaceAfter={(sp) =>
                  updateDoc((prev) => ({
                    ...prev,
                    blocks: updateSection2Block(prev.blocks, block.id, {
                      spaceAfter: sp,
                    }),
                  }))
                }
                onDelete={() =>
                  updateDoc((prev) => ({
                    ...prev,
                    blocks: deleteSection2Block(prev.blocks, block.id),
                  }))
                }
                className={`font-extrabold tracking-[-0.02em] text-balance text-[#151515] ${headingSize} ${alignClass}`}
                renderReadContent={(txt, defaultNode) => {
                  if (/[*_={]/.test(txt) || ve?.activeTextStyles[`s2_${block.id}`]) {
                    return defaultNode;
                  }
                  return (
                    <SalesLetterRichText
                      text={txt}
                      highlightPhrase={block.highlightPhrase}
                    />
                  );
                }}
              />
            )}
          </div>
        );
      }

      if (block.type === 'paragraph') {
        const alignClass =
          block.align === 'left' || hasAttached ? 'text-left' : 'text-center mx-auto';
        let variantClass =
          'text-[16px] sm:text-[18px] text-[#3F434F] font-normal leading-[1.7]';
        if (block.variant === 'lead') {
          variantClass =
            'text-[18px] sm:text-[20px] lg:text-[21px] text-[#151515] font-semibold leading-[1.6]';
        } else if (block.variant === 'bold-statement') {
          variantClass =
            'text-[18px] sm:text-[21px] lg:text-[22px] text-[#151515] font-extrabold leading-[1.52]';
        } else if (block.variant === 'italic-beat') {
          variantClass =
            'text-[17px] sm:text-[19px] text-[#454854] italic leading-[1.68]';
        } else if (block.variant === 'quote') {
          variantClass =
            'text-[17px] sm:text-[19px] text-[#151515] font-medium leading-[1.68] border-l-4 border-[#98C810] pl-5 py-1';
        }

        const rawText = block.text || '';
        const hasNonEmptyLines = rawText.trim().length > 0;

        if (!hasNonEmptyLines && !isActivelyEditing && !block.attachedMedia?.secureUrl) {
          return null;
        }

        return wrapBlockWithEditorChrome(
          block,
          index,
          total,
          <div
            key={block.id}
            data-section2-block={block.id}
            data-block-type="paragraph"
            className={`mx-auto ${hasAttached ? 'max-w-4xl' : 'max-w-2xl'} px-4 sm:px-6 my-5 sm:my-6 space-y-3`}
          >
            {renderBlockWithOptionalMedia(
              <EditableRichText
                styleKey={`s2_${block.id}`}
                value={rawText}
                onChange={(nextVal, push) =>
                  updateDoc(
                    (prev) => ({
                      ...prev,
                      blocks: updateSection2Block(prev.blocks, block.id, {
                        text: nextVal,
                      }),
                    }),
                    push
                  )
                }
                as="div"
                label="Sales Letter Paragraph"
                accentClassName="text-[#101323] font-bold underline decoration-[#98C810]"
                supportsSplit
                onSplitParagraph={(firstPart, secondPart) =>
                  updateDoc((prev) => {
                    const updated = updateSection2Block(prev.blocks, block.id, {
                      text: firstPart,
                    });
                    const nextBlk = createNewSection2Block('paragraph');
                    nextBlk.text = secondPart;
                    nextBlk.variant = block.variant;
                    nextBlk.align = block.align;
                    return {
                      ...prev,
                      blocks: insertSection2BlockAfter(updated, block.id, nextBlk),
                    };
                  })
                }
                onAddParagraphAfter={() =>
                  updateDoc((prev) => ({
                    ...prev,
                    blocks: insertSection2BlockAfter(
                      prev.blocks,
                      block.id,
                      createNewSection2Block('paragraph')
                    ),
                  }))
                }
                onAddMedia={insertMediaAtCursorInSection2}
                spaceAfter={block.spaceAfter}
                onChangeSpaceAfter={(sp) =>
                  updateDoc((prev) => ({
                    ...prev,
                    blocks: updateSection2Block(prev.blocks, block.id, {
                      spaceAfter: sp,
                    }),
                  }))
                }
                onDelete={() =>
                  updateDoc((prev) => ({
                    ...prev,
                    blocks: deleteSection2Block(prev.blocks, block.id),
                  }))
                }
                className={`${variantClass} ${
                  block.variant === 'quote' ? 'text-left' : alignClass
                }`}
                renderReadContent={(txt, defaultNode) => {
                  if (/[*_={]/.test(txt) || ve?.activeTextStyles[`s2_${block.id}`]) {
                    return defaultNode;
                  }
                  const rawLines = txt.split('\n');
                  return (
                    <div className="space-y-3">
                      {rawLines.map((rawLine, lineIdx) => {
                        const trimmed = rawLine.trim();
                        if (!trimmed) {
                          return (
                            <div
                              key={`${block.id}-gap-${lineIdx}`}
                              className="h-3 sm:h-4"
                              aria-hidden="true"
                            />
                          );
                        }
                        return (
                          <p key={`${block.id}-line-${lineIdx}`} className="text-pretty">
                            <SalesLetterRichText
                              text={trimmed}
                              highlightPhrase={block.highlightPhrase}
                            />
                          </p>
                        );
                      })}
                    </div>
                  );
                }}
              />
            )}
          </div>
        );
      }

      if (block.type === 'media') {
        return wrapBlockWithEditorChrome(
          block,
          index,
          total,
          <StandaloneMediaBlock
            key={block.id}
            block={block}
            suspendPlayback={Boolean(lightbox)}
            isActivelyEditing={isActivelyEditing}
            onEditMedia={(blk) =>
              ve?.openMediaInspector({
                kind: 'section2-media',
                blockId: blk.id,
                title: blk.title || 'Editorial Media Showcase',
                expectedType: 'any',
              })
            }
            onUpdateCaption={(blkId, caption, push) =>
              updateDoc(
                (prev) => ({
                  ...prev,
                  blocks: updateSection2Block(prev.blocks, blkId, { caption }),
                }),
                push
              )
            }
            onOpenLightbox={setLightbox}
          />
        );
      }

      if (block.type === 'video-strip') {
        return wrapBlockWithEditorChrome(
          block,
          index,
          total,
          <AnimatedVideoStripBlock
            key={block.id}
            block={block}
            heldStripId={heldStripId}
            setHeldStripId={setHeldStripId}
            suspendPlayback={Boolean(lightbox)}
            isActivelyEditing={isActivelyEditing}
            onEditStrip={(blk) =>
              ve?.openMediaInspector({
                kind: 'section2-strip',
                blockId: blk.id,
                title: blk.label || 'Animated Video Strip',
              })
            }
            onUpdateCaption={(blkId, caption, push) =>
              updateDoc(
                (prev) => ({
                  ...prev,
                  blocks: updateSection2Block(prev.blocks, blkId, { caption }),
                }),
                push
              )
            }
            onOpenLightbox={setLightbox}
          />
        );
      }

      return null;
    };

    return (
      <section
        id={isPreviewMode ? undefined : 'ai-visual-showcase'}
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

        <div className="w-full">
          {((resolvedDoc.kicker || '').trim() || isActivelyEditing) && (
            <div className="mx-auto max-w-2xl px-4 sm:px-6 mb-4 text-center">
              <EditableRichText
                styleKey="section2_kicker"
                value={resolvedDoc.kicker || ''}
                onChange={(nextVal, push) =>
                  updateDoc(
                    (prev) => ({ ...prev, kicker: nextVal }),
                    push
                  )
                }
                as="p"
                label="Section 2 Kicker"
                multiline={false}
                className="text-xs font-mono-num font-bold uppercase tracking-[0.2em] text-[#4A4E5A]"
              />
            </div>
          )}

          <div>
            {resolvedDoc.blocks.map((blk, idx) =>
              renderBlock(blk, idx, resolvedDoc.blocks.length)
            )}
          </div>

          {isActivelyEditing && (
            <div className="mx-auto max-w-2xl px-4 sm:px-6 mt-6 flex flex-wrap items-center justify-center gap-2 rounded-xl border border-dashed border-[#101323]/25 bg-[#F4F4EF] p-3">
              <button
                type="button"
                onClick={() =>
                  updateDoc((prev) => ({
                    ...prev,
                    blocks: [
                      ...prev.blocks,
                      createNewSection2Block('paragraph'),
                    ],
                  }))
                }
                className="inline-flex items-center gap-1 rounded-lg bg-[#101323] px-3 py-1.5 text-xs font-bold text-[#C8F542] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Paragraph</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  updateDoc((prev) => ({
                    ...prev,
                    blocks: [...prev.blocks, createNewSection2Block('heading')],
                  }))
                }
                className="inline-flex items-center gap-1 rounded-lg border border-[#101323]/20 bg-white px-3 py-1.5 text-xs font-bold text-[#101323] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Heading</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const mediaBlk = createNewSection2Block('media');
                  updateDoc((prev) => ({
                    ...prev,
                    blocks: [...prev.blocks, mediaBlk],
                  }));
                  ve?.openMediaInspector({
                    kind: 'section2-media',
                    blockId: mediaBlk.id,
                    title: 'Editorial Media Showcase',
                    expectedType: 'any',
                  });
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-[#101323]/20 bg-white px-3 py-1.5 text-xs font-bold text-[#101323] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Media</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  updateDoc((prev) => ({
                    ...prev,
                    blocks: [
                      ...prev.blocks,
                      createNewSection2Block('video-strip', {
                        direction: 'rtl',
                      }),
                    ],
                  }))
                }
                className="inline-flex items-center gap-1 rounded-lg border border-[#101323]/20 bg-white px-3 py-1.5 text-xs font-bold text-[#101323] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Video Strip</span>
              </button>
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
