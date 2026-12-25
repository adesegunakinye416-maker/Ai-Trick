import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Check,
  Clock,
  Copy,
  Expand,
  GripVertical,
  Image as ImageIcon,
  MessageSquare,
  Pencil,
  Plus,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useOptionalVisualEditor } from '../context/VisualEditorContext';
import type { HeroOfferPresentation } from '../utils/heroOffer';
import {
  getCloudinaryResponsiveImageAttrs,
  getCloudinaryVideoPosterUrl,
  getOptimizedCloudinaryUrl,
  resolveCroppedMediaFrame,
} from '../utils/mediaLibrary';
import {
  createDefaultPageBlock,
  createEmptyMediaSlot,
  type AttachedMediaLayout,
  type BlockSpaceAfter,
  type PageBlock,
  type PageBlockMediaSlot,
  type PageSectionConfig,
  type SectionColorPalette,
} from '../utils/pageBuilder';
import { getFocalPositionStyle } from '../utils/visualEditor';
import { resolveSlotPresentation } from '../utils/websiteMediaManager';
import { EditableRichText } from './visual-editor/EditableRichText';
import { MediaLightboxModal, type LightboxMediaItem } from './MediaLightboxModal';
import { OfferCountdownGrid } from './OfferCountdownGrid';
import { ViewportVideo } from './ViewportVideo';

export interface DynamicBlocksRendererProps {
  sectionId?: string;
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

function getSpaceAfterClass(space?: BlockSpaceAfter): string {
  switch (space) {
    case 'tight':
      return 'mb-2 sm:mb-3';
    case 'relaxed':
      return 'mb-10 sm:mb-12';
    case 'spacious':
      return 'mb-14 sm:mb-20';
    case 'normal':
    default:
      return 'mb-6 sm:mb-8';
  }
}

interface BlockMediaFrameProps {
  sectionId?: string;
  blockId: string;
  side: 'single' | 'left' | 'right' | 'attached';
  slot?: PageBlockMediaSlot;
  aspectRatio?: string;
  palette: SectionColorPalette;
  compactOnMobile?: boolean;
  onOpenLightbox: (item: LightboxMediaItem) => void;
}

const BlockMediaFrame: React.FC<BlockMediaFrameProps> = ({
  sectionId,
  blockId,
  side,
  slot,
  aspectRatio = 'auto',
  palette,
  compactOnMobile = false,
  onOpenLightbox,
}) => {
  const ve = useOptionalVisualEditor();
  const isActivelyEditing = Boolean(ve?.isActivelyEditing && sectionId);
  const mediaKey = `${blockId}_${side}`;
  const mediaMeta = ve?.activeMediaSettings[mediaKey];

  const [loadError, setLoadError] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    setLoadError(false);
    setIsMuted(true);
  }, [slot?.secureUrl, slot?.resourceType, mediaMeta?.posterUrl]);

  if (mediaMeta?.hidden && !isActivelyEditing) {
    return null;
  }

  const hasLive = Boolean(slot?.secureUrl && !loadError);
  if ((side === 'single' || side === 'attached') && !hasLive && !isActivelyEditing) {
    return null;
  }
  const isVideo = hasLive && slot?.resourceType === 'video';

  const optimizedUrl = hasLive
    ? getOptimizedCloudinaryUrl(slot!.secureUrl, {
        width: isVideo ? 1080 : 1400,
        quality: isVideo ? 'auto:eco' : 'auto',
      })
    : '';
  const posterUrl =
    isVideo && slot
      ? mediaMeta?.posterUrl ||
        slot.posterUrl ||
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

  const frame = resolveCroppedMediaFrame({
    url: hasLive ? slot?.secureUrl : undefined,
    explicitAspectRatio:
      mediaMeta?.aspectRatio ||
      (isVideo && aspectRatio !== 'auto' ? aspectRatio : undefined),
    customAspect: mediaMeta?.customAspect,
    fallbackAspectRatio: isVideo ? '16:9' : 'auto',
    explicitObjectFit: mediaMeta?.objectFit || slot?.objectFit,
    fallbackObjectFit: isVideo ? 'cover' : 'contain',
  });

  const presentation = resolveSlotPresentation(
    slot
      ? {
          focalPosition: mediaMeta?.focalPosition || slot.focalPosition,
          objectFit: frame.effectiveObjectFit,
          altText: slot.caption || slot.title,
        }
      : undefined,
    {
      focalPosition: 'center',
      objectFit: frame.effectiveObjectFit,
      altText: slot?.title || 'Weekly AI Tools visual',
    }
  );

  const effectiveAspect = frame.effectiveAspectRatio;
  const aspectCls = getAspectClass(effectiveAspect);
  const effectiveFit = frame.effectiveObjectFit;
  const effectiveFocal = mediaMeta?.focalPosition || slot?.focalPosition || 'center';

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

  const handleOpenInspector = (e: React.MouseEvent) => {
    if (!isActivelyEditing || !ve || !sectionId) return;
    if ((e.target as HTMLElement).closest('.media-overlay-control')) return;
    e.preventDefault();
    e.stopPropagation();
    ve.openMediaInspector({
      kind: 'page-block',
      sectionId,
      blockId,
      side,
      title: slot?.title || `Block Media (${side})`,
      expectedType: 'any',
    });
  };

  return (
    <figure className="space-y-2">
      <div
        onClick={handleOpenInspector}
        style={{
          backgroundColor:
            hasLive && !isVideo && !frame.cssAspectRatio
              ? 'transparent'
              : palette.surface,
          borderColor: palette.borderColor,
          ...(hasLive && !isVideo && frame.cssAspectRatio
            ? { aspectRatio: frame.cssAspectRatio }
            : {}),
        }}
        className={`relative w-full overflow-hidden border ${
          compactOnMobile ? 'rounded-xl sm:rounded-2xl' : 'rounded-2xl'
        } ${
          hasLive && !isVideo && frame.cssAspectRatio
            ? aspectCls
            : hasLive && !isVideo && (!aspectCls || effectiveAspect === 'auto')
              ? ''
              : aspectCls || 'min-h-[180px]'
        } ${
          isActivelyEditing
            ? 'cursor-pointer ring-1 ring-[#C8F542]/45 hover:ring-2 hover:ring-[#C8F542]'
            : ''
        }`}
      >
        {isActivelyEditing && (
          <button
            type="button"
            onClick={handleOpenInspector}
            className="absolute top-2.5 left-2.5 z-30 inline-flex items-center gap-1 rounded-lg border border-[#C8F542] bg-[#101323]/92 px-2.5 py-1 text-[11px] font-bold text-[#C8F542] cursor-pointer"
          >
            <Pencil className="h-3 w-3" aria-hidden="true" />
            <span>Edit Media</span>
          </button>
        )}

        {hasLive && optimizedUrl ? (
          isVideo ? (
            <ViewportVideo
              videoRef={videoRef}
              src={optimizedUrl}
              posterUrl={posterUrl || undefined}
              alt={presentation.altText}
              muted={mediaMeta?.muted ?? isMuted}
              loop={mediaMeta?.loop ?? true}
              autoPlay={mediaMeta?.autoPlay ?? true}
              controls={mediaMeta?.controls ?? false}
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
              style={{
                objectFit: effectiveFit,
                objectPosition: getFocalPositionStyle(effectiveFocal),
              }}
              className={`block w-full ${
                frame.cssAspectRatio ? 'h-full' : 'h-auto'
              }`}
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
              {isActivelyEditing
                ? 'Click to upload or select image / video'
                : 'Upload media in Page Builder'}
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
              onClick={(e) => {
                e.stopPropagation();
                onOpenLightbox({
                  url: optimizedUrl,
                  title: slot?.title || 'Media Preview',
                  caption: slot?.caption || '',
                  resourceType: 'video',
                });
              }}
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
  sectionId,
  blocks,
  palette,
  whatsAppUrl,
  offer,
  deadlineMs = null,
  serverClockOffsetMs = 0,
  onOpenRecoveryModal,
}) => {
  const ve = useOptionalVisualEditor();
  const isActivelyEditing = Boolean(ve?.isActivelyEditing && sectionId);
  const [lightbox, setLightbox] = useState<LightboxMediaItem | null>(null);
  const [dragBlockId, setDragBlockId] = useState<string | null>(null);

  if (!blocks || blocks.length === 0) {
    return null;
  }

  const handleDropBlock = (targetBlockId: string) => {
    if (!isActivelyEditing || !ve || !sectionId || !dragBlockId || dragBlockId === targetBlockId) {
      return;
    }
    const sec = ve.activePageSections.find((s) => s.sectionId === sectionId);
    if (!sec) return;
    ve.reorderPageBlocks(sectionId, dragBlockId, targetBlockId);
    setDragBlockId(null);
  };

  return (
    <>
      <div className="flex flex-col">
        {blocks.map((block, index) => {
          const isLastBlock = index === blocks.length - 1;
          const spaceBottomClass =
            isLastBlock && (!block.spaceAfter || block.spaceAfter === 'normal')
              ? 'mb-0'
              : getSpaceAfterClass(block.spaceAfter);

          const openAttachedMediaInspector = () => {
            if (!sectionId || !ve) return;
            if (!block.attachedMedia) {
              ve.updatePageBlock(sectionId, block.id, {
                attachedMedia: createEmptyMediaSlot(),
                mediaLayout: block.mediaLayout || 'below',
                mediaAspectRatio: block.mediaAspectRatio || 'auto',
              });
            }
            ve.openMediaInspector({
              kind: 'page-block',
              sectionId,
              blockId: block.id,
              side: 'attached',
              title: block.attachedMedia?.title || 'Write-Up Image or Video',
              defaultAspect: 'auto',
              expectedType: 'any',
            });
          };

          const hasAttachedVisual = Boolean(
            block.attachedMedia?.secureUrl ||
              (isActivelyEditing && block.attachedMedia)
          );

          const renderAttachedVisualWrapper = (textNode: React.ReactNode) => {
            if (!hasAttachedVisual) return textNode;
            const layout: AttachedMediaLayout = block.mediaLayout || 'below';
            const mediaNode = (
              <div className="space-y-1.5 min-w-0">
                <BlockMediaFrame
                  sectionId={sectionId}
                  blockId={block.id}
                  side="attached"
                  slot={block.attachedMedia}
                  aspectRatio={block.mediaAspectRatio || 'auto'}
                  palette={palette}
                  onOpenLightbox={setLightbox}
                />
                {isActivelyEditing && sectionId && ve && (
                  <div className="flex flex-wrap items-center gap-1 text-[10px]">
                    <span className="text-[#9BA3B8] font-medium mr-1">Layout:</span>
                    {(['below', 'above', 'left', 'right'] as const).map((pos) => (
                      <button
                        key={pos}
                        type="button"
                        onClick={() =>
                          ve.updatePageBlock(sectionId, block.id, { mediaLayout: pos })
                        }
                        className={`rounded px-1.5 py-0.5 capitalize font-semibold border cursor-pointer ${
                          layout === pos
                            ? 'border-[#C8F542] bg-[#C8F542] text-[#101323]'
                            : 'border-white/20 bg-[#101323]/80 text-[#F5F6F8] hover:border-[#C8F542]'
                        }`}
                      >
                        {pos}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        ve.updatePageBlock(sectionId, block.id, {
                          attachedMedia: undefined,
                        })
                      }
                      className="ml-auto rounded border border-red-400/40 bg-red-500/15 px-1.5 py-0.5 text-red-200 hover:bg-red-500/25 cursor-pointer"
                    >
                      Remove Media
                    </button>
                  </div>
                )}
              </div>
            );

            if (layout === 'left' || layout === 'right') {
              return (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-5 sm:gap-6 items-start">
                  {layout === 'left' && (
                    <div className="md:col-span-6">{mediaNode}</div>
                  )}
                  <div className="md:col-span-6 min-w-0">{textNode}</div>
                  {layout === 'right' && (
                    <div className="md:col-span-6">{mediaNode}</div>
                  )}
                </div>
              );
            }

            if (layout === 'above') {
              return (
                <div className="space-y-4">
                  {mediaNode}
                  {textNode}
                </div>
              );
            }

            return (
              <div className="space-y-4">
                {textNode}
                {mediaNode}
              </div>
            );
          };

          const wrapWithEditorControls = (content: React.ReactNode) => {
            if (!isActivelyEditing || !ve || !sectionId) {
              return (
                <div key={block.id} className={spaceBottomClass}>
                  {content}
                </div>
              );
            }
            return (
              <div
                key={block.id}
                draggable
                onDragStart={() => setDragBlockId(block.id)}
                onDragOver={(e) => {
                  if (dragBlockId && dragBlockId !== block.id) e.preventDefault();
                }}
                onDrop={() => handleDropBlock(block.id)}
                onDragEnd={() => setDragBlockId(null)}
                className={`group relative rounded-xl border border-dashed border-transparent p-1 -m-1 transition-colors hover:border-[#C8F542]/55 ${spaceBottomClass}`}
              >
                <div className="mb-1.5 flex flex-wrap items-center gap-1 rounded-lg border border-[#C8F542]/35 bg-[#101323]/92 px-2 py-1 text-[10px] text-[#F5F6F8] sm:opacity-85 group-hover:opacity-100">
                  <span className="inline-flex items-center gap-1 font-mono-num text-[#C8F542] cursor-grab">
                    <GripVertical className="h-3 w-3" aria-hidden="true" />
                    <span className="uppercase">{block.type}</span>
                  </span>
                  <select
                    value={block.spaceAfter || 'normal'}
                    onChange={(e) =>
                      ve.updatePageBlock(sectionId, block.id, {
                        spaceAfter: e.target.value as BlockSpaceAfter,
                      })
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
                      onClick={() => ve.movePageBlock(sectionId, block.id, 'up')}
                      title="Move up"
                      className="inline-flex h-6 w-6 items-center justify-center rounded border border-white/15 hover:border-[#C8F542] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="h-3 w-3" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={index === blocks.length - 1}
                      onClick={() => ve.movePageBlock(sectionId, block.id, 'down')}
                      title="Move down"
                      className="inline-flex h-6 w-6 items-center justify-center rounded border border-white/15 hover:border-[#C8F542] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="h-3 w-3" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => ve.duplicatePageBlock(sectionId, block.id)}
                      title="Duplicate block"
                      className="inline-flex h-6 w-6 items-center justify-center rounded border border-white/15 hover:border-[#C8F542] cursor-pointer"
                    >
                      <Copy className="h-3 w-3" aria-hidden="true" />
                    </button>
                    {(block.type === 'text' || block.type === 'heading') && (
                      <button
                        type="button"
                        onClick={openAttachedMediaInspector}
                        title="Attach image or video to this write-up"
                        className="inline-flex items-center gap-0.5 rounded border border-[#C8F542]/45 bg-[#C8F542]/10 px-1.5 h-6 hover:bg-[#C8F542]/20 text-[#C8F542] cursor-pointer"
                      >
                        <ImageIcon className="h-3 w-3" aria-hidden="true" />
                        <span>+ Media</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const newBlk = createDefaultPageBlock(
                          'text',
                          block.placement,
                          block.afterElementId
                        );
                        ve.insertPageBlock(sectionId, newBlk, block.id);
                      }}
                      title="Add paragraph below"
                      className="inline-flex items-center gap-0.5 rounded border border-white/15 px-1.5 h-6 hover:border-[#C8F542] text-[#C8F542] cursor-pointer"
                    >
                      <Plus className="h-3 w-3" aria-hidden="true" />
                      <span>Text</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => ve.deletePageBlock(sectionId, block.id)}
                      title="Delete block"
                      className="inline-flex h-6 w-6 items-center justify-center rounded border border-red-400/35 text-red-300 hover:bg-red-500/20 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                {content}
              </div>
            );
          };

          if (block.type === 'heading') {
            if (
              !isActivelyEditing &&
              !(block.kicker || '').trim() &&
              !(block.heading || '').trim() &&
              !hasAttachedVisual
            ) {
              return null;
            }
            const centered = block.align === 'center' && !hasAttachedVisual;
            const headingCore = (
              <div>
                {(block.kicker || isActivelyEditing) && (
                  <div style={{ color: palette.accent }}>
                    <EditableRichText
                      styleKey={`blk_${block.id}_kicker`}
                      value={block.kicker || ''}
                      onChange={(nextVal, push) =>
                        sectionId &&
                        ve?.updatePageBlock(sectionId, block.id, { kicker: nextVal }, push)
                      }
                      as="p"
                      label="Block Kicker"
                      multiline={false}
                      className="text-xs font-mono-num font-bold uppercase tracking-[0.2em]"
                    />
                  </div>
                )}
                {(block.heading || isActivelyEditing) && (
                  <div style={{ color: palette.text }}>
                    <EditableRichText
                      styleKey={`blk_${block.id}_heading`}
                      value={block.heading || ''}
                      onChange={(nextVal, push) =>
                        sectionId &&
                        ve?.updatePageBlock(sectionId, block.id, { heading: nextVal }, push)
                      }
                      as={block.headingLevel === 'h3' ? 'h3' : 'h2'}
                      label="Block Heading"
                      onAddMedia={
                        sectionId && ve
                          ? (cursorOffset, currentText) =>
                              ve.splitPageBlockAndInsertMediaAtCursor(
                                sectionId,
                                block.id,
                                cursorOffset,
                                currentText,
                                'Write-Up Image or Video'
                              )
                          : undefined
                      }
                      spaceAfter={block.spaceAfter}
                      onChangeSpaceAfter={(sp) =>
                        sectionId &&
                        ve?.updatePageBlock(sectionId, block.id, { spaceAfter: sp })
                      }
                      className={
                        block.headingLevel === 'h3'
                          ? 'mt-2.5 text-xl sm:text-2xl font-extrabold tracking-tight leading-snug text-balance'
                          : 'mt-2.5 text-2xl sm:text-4xl font-extrabold tracking-tight leading-[1.14] text-balance'
                      }
                    />
                  </div>
                )}
              </div>
            );
            return wrapWithEditorControls(
              <div
                data-block-id={block.id}
                data-block-type="heading"
                className={
                  hasAttachedVisual
                    ? 'mx-auto max-w-5xl'
                    : centered
                      ? 'mx-auto max-w-3xl text-center'
                      : 'max-w-3xl text-left'
                }
              >
                {renderAttachedVisualWrapper(headingCore)}
              </div>
            );
          }

          if (block.type === 'text') {
            if (
              !isActivelyEditing &&
              !(block.text || '').trim() &&
              !hasAttachedVisual
            ) {
              return null;
            }
            const centered = block.align === 'center';
            const handleSplitTextBlock =
              sectionId && ve
                ? (firstPart: string, secondPart: string) => {
                    ve.updatePageBlock(sectionId, block.id, { text: firstPart }, true);
                    const nextBlk = createDefaultPageBlock(
                      'text',
                      block.placement,
                      block.afterElementId
                    );
                    nextBlk.text = secondPart;
                    nextBlk.align = block.align;
                    nextBlk.tone = block.tone;
                    ve.insertPageBlock(sectionId, nextBlk, block.id);
                  }
                : undefined;

            const handleAddAfter =
              sectionId && ve
                ? () => {
                    const nextBlk = createDefaultPageBlock(
                      'text',
                      block.placement,
                      block.afterElementId
                    );
                    ve.insertPageBlock(sectionId, nextBlk, block.id);
                  }
                : undefined;

            const handleDeleteBlock =
              sectionId && ve
                ? () => ve.deletePageBlock(sectionId, block.id)
                : undefined;

            if (block.tone === 'highlight-card') {
              const cardText = (
                <EditableRichText
                  styleKey={`blk_${block.id}_text`}
                  value={block.text || ''}
                  onChange={(nextVal, push) =>
                    sectionId &&
                    ve?.updatePageBlock(sectionId, block.id, { text: nextVal }, push)
                  }
                  as="p"
                  label="Highlight Card Text"
                  supportsSplit
                  onSplitParagraph={handleSplitTextBlock}
                  onAddParagraphAfter={handleAddAfter}
                  spaceAfter={block.spaceAfter}
                  onChangeSpaceAfter={(sp) =>
                    sectionId &&
                    ve?.updatePageBlock(sectionId, block.id, { spaceAfter: sp })
                  }
                  onDelete={handleDeleteBlock}
                  className="text-sm sm:text-base leading-relaxed whitespace-pre-line"
                />
              );

              return wrapWithEditorControls(
                <div
                  data-block-id={block.id}
                  data-block-type="text"
                  style={{
                    backgroundColor: palette.surface,
                    borderColor: palette.borderColor,
                    color: palette.text,
                  }}
                  className={`rounded-2xl border p-5 sm:p-7 ${
                    hasAttachedVisual
                      ? 'mx-auto max-w-5xl'
                      : centered
                        ? 'mx-auto max-w-3xl text-center'
                        : 'text-left'
                  }`}
                >
                  {renderAttachedVisualWrapper(cardText)}
                </div>
              );
            }

            const paraText = (
              <EditableRichText
                styleKey={`blk_${block.id}_text`}
                value={block.text || ''}
                onChange={(nextVal, push) =>
                  sectionId &&
                  ve?.updatePageBlock(sectionId, block.id, { text: nextVal }, push)
                }
                as="p"
                label="Paragraph"
                supportsSplit
                onSplitParagraph={handleSplitTextBlock}
                onAddParagraphAfter={handleAddAfter}
                onAddMedia={
                  sectionId && ve
                    ? (cursorOffset, currentText) =>
                        ve.splitPageBlockAndInsertMediaAtCursor(
                          sectionId,
                          block.id,
                          cursorOffset,
                          currentText,
                          'Write-Up Image or Video'
                        )
                    : undefined
                }
                spaceAfter={block.spaceAfter}
                onChangeSpaceAfter={(sp) =>
                  sectionId &&
                  ve?.updatePageBlock(sectionId, block.id, { spaceAfter: sp })
                }
                onDelete={handleDeleteBlock}
                className={`whitespace-pre-line leading-relaxed ${
                  block.tone === 'lead'
                    ? 'text-base sm:text-lg font-medium'
                    : 'text-sm sm:text-base'
                }`}
              />
            );

            return wrapWithEditorControls(
              <div
                data-block-id={block.id}
                data-block-type="text"
                style={{
                  color:
                    block.tone === 'lead' ? palette.text : palette.mutedText,
                }}
                className={
                  hasAttachedVisual
                    ? 'mx-auto max-w-5xl'
                    : centered
                      ? 'mx-auto max-w-3xl text-center'
                      : 'max-w-3xl text-left'
                }
              >
                {renderAttachedVisualWrapper(paraText)}
              </div>
            );
          }

          if (block.type === 'single-media') {
            const mediaMeta = ve?.activeMediaSettings[`${block.id}_single`];
            const widthChoice = mediaMeta?.maxWidth || block.maxWidth;
            const widthCls =
              widthChoice === 'medium'
                ? 'mx-auto max-w-2xl'
                : widthChoice === 'large'
                  ? 'mx-auto max-w-4xl'
                  : 'w-full';
            return wrapWithEditorControls(
              <div
                key={block.id}
                data-block-id={block.id}
                data-block-type="single-media"
                className={widthCls}
              >
                <BlockMediaFrame
                  sectionId={sectionId}
                  blockId={block.id}
                  side="single"
                  slot={block.media}
                  aspectRatio={block.aspectRatio || 'auto'}
                  palette={palette}
                  onOpenLightbox={setLightbox}
                />
              </div>
            );
          }

          if (block.type === 'paired-images') {
            return wrapWithEditorControls(
              <div
                key={block.id}
                data-block-id={block.id}
                data-block-type="paired-images"
                className="space-y-2.5"
              >
                {/* Always 2-up paired grid even on narrow 390px mobile viewports */}
                <div className="grid grid-cols-2 gap-2.5 sm:gap-5 items-start">
                  <BlockMediaFrame
                    sectionId={sectionId}
                    blockId={block.id}
                    side="left"
                    slot={block.leftMedia}
                    aspectRatio={block.pairedAspectRatio || '4:3'}
                    palette={palette}
                    compactOnMobile
                    onOpenLightbox={setLightbox}
                  />
                  <BlockMediaFrame
                    sectionId={sectionId}
                    blockId={block.id}
                    side="right"
                    slot={block.rightMedia}
                    aspectRatio={block.pairedAspectRatio || '4:3'}
                    palette={palette}
                    compactOnMobile
                    onOpenLightbox={setLightbox}
                  />
                </div>
                {(block.pairedCaption || isActivelyEditing) && (
                  <div style={{ color: palette.mutedText }}>
                    <EditableRichText
                      styleKey={`blk_${block.id}_paired_caption`}
                      value={block.pairedCaption || ''}
                      onChange={(nextVal, push) =>
                        sectionId &&
                        ve?.updatePageBlock(
                          sectionId,
                          block.id,
                          { pairedCaption: nextVal },
                          push
                        )
                      }
                      as="p"
                      label="Paired Image Caption"
                      className="text-xs sm:text-sm leading-relaxed"
                    />
                  </div>
                )}
              </div>
            );
          }

          if (block.type === 'countdown') {
            if (!offer.showCountdown) return null;
            return wrapWithEditorControls(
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
            if (!isActivelyEditing && !(block.ctaLabel || '').trim()) {
              return null;
            }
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

            return wrapWithEditorControls(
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
                  onClick={(e) => {
                    if (isActivelyEditing) e.preventDefault();
                  }}
                  style={btnStyle}
                  className="inline-flex w-full sm:w-auto sm:min-w-[260px] items-center justify-center gap-2.5 min-h-[52px] rounded-xl border px-7 py-3.5 text-sm sm:text-base font-extrabold tracking-wide shadow-md transition-opacity hover:opacity-90 whitespace-nowrap cursor-pointer"
                >
                  {mode === 'whatsapp' && (
                    <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <EditableRichText
                    styleKey={`blk_${block.id}_cta_label`}
                    value={block.ctaLabel ?? ''}
                    onChange={(nextVal, push) =>
                      sectionId &&
                      ve?.updatePageBlock(sectionId, block.id, { ctaLabel: nextVal }, push)
                    }
                    as="span"
                    label="Button Label"
                    multiline={false}
                    insideInteractive
                  />
                  <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </a>
              </div>
            );
          }

          if (block.type === 'bullet-list') {
            const items = block.items || [];
            if (items.length === 0) return null;
            if (!isActivelyEditing && items.every((it) => !it.trim())) {
              return null;
            }
            return wrapWithEditorControls(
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
                {items.map((item, idx) =>
                  !isActivelyEditing && !item.trim() ? null : (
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
                      <div className="flex-1 min-w-0" style={{ color: palette.text }}>
                        <EditableRichText
                          styleKey={`blk_${block.id}_item_${idx}`}
                          value={item}
                          onChange={(nextVal, push) => {
                            if (!sectionId || !ve) return;
                            const nextItems = [...items];
                            nextItems[idx] = nextVal;
                            ve.updatePageBlock(
                              sectionId,
                              block.id,
                              { items: nextItems },
                              push
                            );
                          }}
                          as="span"
                          label={`List Item ${idx + 1}`}
                          multiline={false}
                        />
                      </div>
                    </li>
                  )
                )}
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
            return wrapWithEditorControls(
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

export interface InlineBlocksAnchorProps {
  section?: PageSectionConfig;
  afterElementId: string;
  whatsAppUrl: string;
  offer: HeroOfferPresentation;
  deadlineMs?: number | null;
  serverClockOffsetMs?: number;
  onOpenRecoveryModal?: () => void;
  className?: string;
}

export const InlineBlocksAnchor: React.FC<InlineBlocksAnchorProps> = ({
  section,
  afterElementId,
  whatsAppUrl,
  offer,
  deadlineMs = null,
  serverClockOffsetMs = 0,
  onOpenRecoveryModal,
  className = '',
}) => {
  const ve = useOptionalVisualEditor();
  if (!section) return null;

  const inlineBlocks = section.blocks.filter(
    (b) => b.placement === 'inline' && b.afterElementId === afterElementId
  );

  const isActivelyEditing = Boolean(ve?.isActivelyEditing);
  if (inlineBlocks.length === 0 && !isActivelyEditing) {
    return null;
  }

  return (
    <div
      data-inline-anchor={afterElementId}
      className={`${inlineBlocks.length > 0 ? 'my-5 space-y-5' : 'my-2'} ${className}`}
    >
      {inlineBlocks.length > 0 && (
        <DynamicBlocksRenderer
          sectionId={section.sectionId}
          blocks={inlineBlocks}
          palette={section.palette}
          whatsAppUrl={whatsAppUrl}
          offer={offer}
          deadlineMs={deadlineMs}
          serverClockOffsetMs={serverClockOffsetMs}
          onOpenRecoveryModal={onOpenRecoveryModal}
        />
      )}

      {isActivelyEditing && ve && (
        <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#C8F542]/45 bg-[#101323]/65 px-3 py-1.5 text-[11px] opacity-80 hover:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={() =>
              ve.addInlineParagraphBlock(section.sectionId, afterElementId, '')
            }
            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold text-[#C8F542] hover:bg-white/10 cursor-pointer"
          >
            <Plus className="h-3 w-3" aria-hidden="true" />
            <span>Insert Paragraph Here</span>
          </button>
          <button
            type="button"
            onClick={() =>
              ve.insertInlineMediaAndInspect(
                section.sectionId,
                afterElementId,
                'Insert Image or Video'
              )
            }
            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold text-[#F5F6F8] hover:bg-white/10 cursor-pointer"
          >
            <Plus className="h-3 w-3 text-[#C8F542]" aria-hidden="true" />
            <span>Media</span>
          </button>
          <button
            type="button"
            onClick={() =>
              ve.insertPageBlock(
                section.sectionId,
                createDefaultPageBlock('cta', 'inline', afterElementId)
              )
            }
            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold text-[#F5F6F8] hover:bg-white/10 cursor-pointer"
          >
            <Plus className="h-3 w-3 text-[#C8F542]" aria-hidden="true" />
            <span>Button</span>
          </button>
        </div>
      )}
    </div>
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
          sectionId={section.sectionId}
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
