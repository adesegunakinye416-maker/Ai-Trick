import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pencil, Send } from 'lucide-react';
import { useOptionalVisualEditor } from '../context/VisualEditorContext';
import { TELEGRAM_PROOF_CATEGORIES } from '../data/landingContent';
import type { HeroOfferPresentation } from '../utils/heroOffer';
import {
  SectionAssignmentRecord,
  getCloudinaryResponsiveImageAttrs,
  resolveCroppedMediaFrame,
} from '../utils/mediaLibrary';
import {
  buildMediaCandidateUrls,
  buildPosterCandidateUrls,
  filterDisplayableProofItems,
} from '../utils/mediaFallback';
import { resolveSlotPresentation } from '../utils/websiteMediaManager';
import {
  resolveLandingCopy,
  type ResolvedLandingCopy,
} from '../utils/landingCopy';
import { useMediaQuery } from './ViewportVideo';
import {
  getBuiltInSectionStyling,
  type PageSectionConfig,
} from '../utils/pageBuilder';
import { getFocalPositionStyle } from '../utils/visualEditor';
import { InlineBlocksAnchor } from './DynamicBlocksRenderer';
import { EditorialSalesText } from './EditorialSalesText';
import { EditableRichText } from './visual-editor/EditableRichText';
import { TELEGRAM_PROOF_EDITORIAL_PRESET } from '../utils/editorialPresets';

export type TelegramProofFilterKey =
  (typeof TELEGRAM_PROOF_CATEGORIES)[number]['key'];

export interface TelegramCommunityProofSectionProps {
  assignments: Record<string, SectionAssignmentRecord>;
  dynamicScreenshotRecords: SectionAssignmentRecord[];
  whatsAppUrl?: string;
  offer?: HeroOfferPresentation;
  deadlineMs?: number | null;
  serverClockOffsetMs?: number;
  onOpenRecoveryModal?: () => void;
  copy?: ResolvedLandingCopy['proof']['telegramScreenshots'];
  sectionConfig?: PageSectionConfig;
  topBlocks?: React.ReactNode;
  bottomBlocks?: React.ReactNode;
}

const DEFAULT_TELEGRAM_COPY =
  resolveLandingCopy().proof.telegramScreenshots;

function hasLiveMedia(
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

function resolveTelegramCategory(
  rec: SectionAssignmentRecord | undefined,
  fallbackCaption: string
): Exclude<TelegramProofFilterKey, 'all'> {
  const hay = `${fallbackCaption} ${rec?.slotLabel || ''} ${
    rec?.assetTitle || ''
  } ${rec?.altText || ''}`.toLowerCase();

  if (
    hay.includes('conversation') ||
    hay.includes('chat') ||
    hay.includes('discussion') ||
    hay.includes('q&a')
  ) {
    return 'conversations';
  }
  if (
    hay.includes('resource') ||
    hay.includes('drop') ||
    hay.includes('tutorial') ||
    hay.includes('weekly')
  ) {
    return 'resources';
  }
  return 'channel';
}

interface TelegramDeviceItem {
  key: string;
  slotId: string;
  assignment?: SectionAssignmentRecord;
  categoryKey: Exclude<TelegramProofFilterKey, 'all'>;
  caption: string;
  title: string;
  note: string;
  placeholderNote: string;
  elevated: boolean;
  displayOrder: number;
}

const TelegramScreenCard: React.FC<{
  device: TelegramDeviceItem;
  canonicalIndex?: number;
  onMediaFailed?: (slotId: string) => void;
}> = ({ device, canonicalIndex, onMediaFailed }) => {
  const ve = useOptionalVisualEditor();
  const isActivelyEditing = Boolean(ve?.isActivelyEditing);
  const mediaMeta = ve?.activeMediaSettings[device.slotId];
  const [candidateIndex, setCandidateIndex] = useState(0);
  const [mediaLoadError, setMediaLoadError] = useState(false);

  useEffect(() => {
    setCandidateIndex(0);
    setMediaLoadError(false);
  }, [device.assignment?.secureUrl, device.assignment?.resourceType]);

  const assignment = device.assignment;
  const isMediaHidden = Boolean(mediaMeta?.hidden);
  const live = !isMediaHidden && hasLiveMedia(assignment) && !mediaLoadError;
  const isVideo = Boolean(live && assignment?.resourceType === 'video');

  const mediaCandidates = useMemo(
    () =>
      live && assignment
        ? buildMediaCandidateUrls(assignment, {
            primaryWidth: isVideo ? 540 : 640,
            fallbackWidths: isVideo ? [720, 480] : [480, 320],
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
          widths: [320, 480, 640],
          sizes: '(max-width: 768px) 74vw, 292px',
        })
      : null;
  const posterCandidates = useMemo(
    () =>
      isVideo && assignment
        ? buildPosterCandidateUrls(assignment, null, 640)
        : [],
    [isVideo, assignment]
  );
  const videoPosterUrl = mediaMeta?.posterUrl || posterCandidates[0] || '';
  const displayTitle = resolveCleanDisplayTitle(
    live ? assignment?.assetTitle : undefined,
    device.title
  );
  const frame = resolveCroppedMediaFrame({
    url: assignment?.secureUrl,
    explicitAspectRatio: mediaMeta?.aspectRatio,
    customAspect: mediaMeta?.customAspect,
    fallbackAspectRatio: isVideo ? '9:16' : 'auto',
    explicitObjectFit: mediaMeta?.objectFit || assignment?.objectFit,
    fallbackObjectFit: 'contain',
  });
  const presentation = resolveSlotPresentation(assignment, {
    focalPosition: mediaMeta?.focalPosition || 'center',
    objectFit: frame.effectiveObjectFit,
    altText: displayTitle,
  });
  const effectiveFit = frame.effectiveObjectFit;
  const effectiveFocal =
    mediaMeta?.focalPosition || assignment?.focalPosition || 'center';

  const handleCandidateError = () => {
    if (candidateIndex + 1 < mediaCandidates.length) {
      setCandidateIndex((idx) => idx + 1);
      return;
    }
    setMediaLoadError(true);
    onMediaFailed?.(device.slotId);
  };

  const openInspector = (e: React.MouseEvent) => {
    if (!isActivelyEditing || !ve) return;
    e.preventDefault();
    e.stopPropagation();
    ve.openMediaInspector({
      kind: 'assignment',
      slotId: device.slotId,
      title: device.caption || device.title,
      defaultAspect: 'auto',
      expectedType: 'any',
    });
  };

  const canonicalCaptionKey =
    canonicalIndex !== undefined && canonicalIndex >= 0
      ? `proof_telegram_caption_${canonicalIndex + 1}`
      : undefined;

  return (
    <figure
      data-slot-id={device.slotId}
      data-media-state={
        live && optimizedUrl ? 'live-cloudinary' : 'awaiting-upload'
      }
      className={`flex flex-col items-center transition-transform duration-300 ${
        device.elevated ? 'md:-translate-y-2' : ''
      }`}
    >
      {/* Matte-obsidian mobile phone frame */}
      <div className="w-full max-w-[292px] rounded-[36px] bg-[#141519] p-2.5 shadow-[0_22px_50px_rgba(16,17,20,0.18)] border border-[#151515]/20">
        <div
          aria-hidden="true"
          className="mx-auto mb-2 flex items-center justify-center gap-1.5 pt-0.5"
        >
          <span className="h-1.5 w-12 rounded-full bg-white/15" />
          <span className="h-1.5 w-1.5 rounded-full bg-white/20" />
        </div>

        <div
          onClick={openInspector}
          style={
            live && frame.cssAspectRatio
              ? { aspectRatio: frame.cssAspectRatio }
              : undefined
          }
          className={`relative w-full overflow-hidden rounded-[26px] border border-white/10 ${
            live && !isVideo
              ? frame.cssAspectRatio
                ? 'bg-[#101323]'
                : 'bg-transparent'
              : live && isVideo && frame.cssAspectRatio
                ? 'bg-[#101323]'
                : 'aspect-[9/15] bg-[#F7F7F3]'
          } ${
            isActivelyEditing
              ? 'cursor-pointer ring-1 ring-[#C8F542]/45 hover:ring-2 hover:ring-[#C8F542]'
              : ''
          }`}
        >
          {isActivelyEditing && (
            <button
              type="button"
              onClick={openInspector}
              className="absolute top-2.5 left-2.5 z-30 inline-flex items-center gap-1 rounded-lg border border-[#C8F542] bg-[#101323]/92 px-2 py-1 text-[10px] font-bold text-[#C8F542] shadow-md cursor-pointer"
            >
              <Pencil className="h-3 w-3" aria-hidden="true" />
              <span>{isMediaHidden ? 'Restore' : 'Edit Screen'}</span>
            </button>
          )}
          {live && optimizedUrl ? (
            isVideo ? (
              <video
                key={optimizedUrl}
                src={optimizedUrl}
                poster={videoPosterUrl || undefined}
                controls={mediaMeta?.controls ?? true}
                autoPlay={mediaMeta?.autoPlay ?? false}
                muted={mediaMeta?.muted ?? false}
                loop={mediaMeta?.loop ?? false}
                playsInline
                preload="none"
                onError={handleCandidateError}
                style={{
                  objectFit: effectiveFit,
                  objectPosition: getFocalPositionStyle(effectiveFocal),
                }}
                className="block h-full w-full"
              />
            ) : (
              <img
                src={responsiveImage?.src || optimizedUrl}
                srcSet={responsiveImage?.srcSet}
                sizes={responsiveImage?.sizes}
                alt={presentation.altText}
                referrerPolicy="no-referrer"
                loading="lazy"
                decoding="async"
                onError={handleCandidateError}
                style={{
                  objectFit: effectiveFit,
                  objectPosition: getFocalPositionStyle(effectiveFocal),
                }}
                className={
                  frame.cssAspectRatio
                    ? 'block h-full w-full'
                    : 'block w-full h-auto'
                }
              />
            )
          ) : (
            <div
              role="img"
              aria-label={device.title}
              className="h-full w-full flex flex-col justify-between p-4 sm:p-5 bg-white select-none"
            >
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#151515]/8">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#101114] text-[#C8F542]">
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                  <span className="text-[11px] font-bold text-[#151515] truncate">
                    Telegram Community
                  </span>
                </div>
                <span className="text-[10px] font-mono-num text-[#555555] shrink-0">
                  9:16
                </span>
              </div>

              <div className="my-auto py-4 px-2.5 rounded-2xl border border-dashed border-[#151515]/15 bg-[#F4F4EF]/75 text-center flex flex-col items-center">
                <p className="text-xs sm:text-sm font-extrabold text-[#151515] leading-snug">
                  {device.title}
                </p>
                <p className="mt-1.5 text-[11px] text-[#555555] leading-relaxed">
                  {isMediaHidden
                    ? 'Screen hidden. Click Restore to show.'
                    : isActivelyEditing
                      ? 'Click to upload or pick Telegram screenshot'
                      : device.placeholderNote}
                </p>
              </div>

              <div className="pt-2.5 border-t border-[#151515]/8 flex items-center justify-between gap-2 text-[10px] font-mono-num text-[#555555]">
                <span className="truncate">{device.slotId}</span>
                <span className="shrink-0 text-[#151515] font-semibold">
                  Empty slot
                </span>
              </div>
            </div>
          )}
        </div>

        <div
          aria-hidden="true"
          className="mx-auto mt-2.5 h-1 w-20 rounded-full bg-white/20"
        />
      </div>

      {(() => {
        const noteValue =
          typeof device.assignment?.altText === 'string'
            ? device.note
            : live
              ? displayTitle
              : 'Private Weekly AI Tools Telegram Channel';
        if (
          !isActivelyEditing &&
          !device.caption.trim() &&
          !noteValue.trim()
        ) {
          return null;
        }
        return (
          <figcaption className="mt-4 text-center max-w-[280px] space-y-1">
            {canonicalCaptionKey ? (
              <EditableRichText
                fieldKey={canonicalCaptionKey}
                value={device.caption}
                as="p"
                label="Screen Caption"
                multiline={false}
                className="text-sm font-extrabold text-[#151515]"
              />
            ) : (
              <EditableRichText
                styleKey={`telegram_${device.slotId}_caption`}
                value={device.caption}
                onChange={(val) =>
                  ve?.updateSlotAssignment(device.slotId, { assetTitle: val })
                }
                as="p"
                label="Screen Caption"
                multiline={false}
                className="text-sm font-extrabold text-[#151515]"
              />
            )}
            <EditableRichText
              styleKey={`telegram_${device.slotId}_note`}
              value={noteValue}
              onChange={(val) =>
                ve?.updateSlotAssignment(device.slotId, { altText: val })
              }
              as="p"
              label="Screen Sub-Note"
              multiline={false}
              className="text-xs text-[#555555] leading-relaxed"
            />
          </figcaption>
        );
      })()}
    </figure>
  );
};

export const TelegramCommunityProofSection: React.FC<TelegramCommunityProofSectionProps> =
  React.memo(
    ({
      assignments,
      dynamicScreenshotRecords,
      whatsAppUrl = '#pricing-and-offer',
      offer,
      deadlineMs,
      serverClockOffsetMs,
      onOpenRecoveryModal,
      copy = DEFAULT_TELEGRAM_COPY,
      sectionConfig,
      topBlocks,
      bottomBlocks,
    }) => {
      const ve = useOptionalVisualEditor();
      const isActivelyEditing = Boolean(ve?.isActivelyEditing);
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

      const isMdUp = useMediaQuery('(min-width: 768px)', true);
      const carouselRef = useRef<HTMLDivElement | null>(null);
      const { hidden, isPaletteCustom, paletteStyle, paddingClass } =
        getBuiltInSectionStyling(sectionConfig);

      const canonicalSlotIndexMap = useMemo(() => {
        const m = new Map<string, number>();
        copy.slots.forEach((s, idx) => m.set(s.slotId, idx));
        return m;
      }, [copy.slots]);

      const allDevices: TelegramDeviceItem[] = useMemo(() => {
        const canonical = copy.slots
          .filter(
            (slot) =>
              isActivelyEditing || assignments[slot.slotId]?.visible !== false
          )
          .map((slot, index) => {
            const rec = assignments[slot.slotId];
            const catKey = resolveTelegramCategory(rec, slot.screenCaption);
            const rawAlt = (rec?.altText || '').trim();
            return {
              key: slot.id,
              slotId: slot.slotId,
              assignment: rec,
              categoryKey: catKey,
              caption: slot.screenCaption,
              title: slot.label,
              note:
                rawAlt && rawAlt !== rec?.slotLabel && !rawAlt.startsWith('http')
                  ? rawAlt
                  : '',
              placeholderNote: slot.spec,
              elevated: index === 1,
              displayOrder: rec?.displayOrder ?? 11 + index,
            };
          });

        const dynamic = dynamicScreenshotRecords.map((rec, idx) => {
          const catKey = resolveTelegramCategory(rec, rec.slotLabel);
          const rawAlt = (rec.altText || '').trim();
          return {
            key: rec.slotId,
            slotId: rec.slotId,
            assignment: rec,
            categoryKey: catKey,
            caption:
              typeof rec.assetTitle === 'string'
                ? rec.assetTitle.trim()
                : rec.slotLabel || 'Channel Capture',
            title: rec.assetTitle || rec.slotLabel,
            note:
              rawAlt && rawAlt !== rec.slotLabel && !rawAlt.startsWith('http')
                ? rawAlt
                : '',
            placeholderNote: 'Genuine Telegram community screenshot',
            elevated: false,
            displayOrder: rec.displayOrder ?? 14 + idx,
          };
        });

        const sorted = [...canonical, ...dynamic].sort(
          (a, b) => a.displayOrder - b.displayOrder
        );
        const displayable = isActivelyEditing
          ? sorted
          : filterDisplayableProofItems(sorted, failedSlotIds);
        return displayable.map((item, idx) => ({
          ...item,
          elevated: idx === 1,
        }));
      }, [
        assignments,
        copy.slots,
        dynamicScreenshotRecords,
        failedSlotIds,
        isActivelyEditing,
      ]);

      const filteredDevices = allDevices;

      return (
        <section
          id="telegram-community-proof"
          data-section-id="telegram-community-proof"
          data-palette-custom={isPaletteCustom ? 'true' : undefined}
          style={paletteStyle as React.CSSProperties | undefined}
          className={`scroll-mt-16 sm:scroll-mt-20 py-16 sm:py-24 lg:py-28 bg-[#F4F4EF] text-[#151515] border-b border-[#151515]/10 ${paddingClass}`}
        >
          {topBlocks && (
            <div className="mx-auto max-w-6xl px-4 sm:px-8 lg:px-10 mb-8 sm:mb-10">
              {topBlocks}
            </div>
          )}
          <div className="mx-auto max-w-6xl px-4 sm:px-8 lg:px-10">
            {!hidden.has('header') && (
              <div className="flex flex-col items-center gap-6">
                <EditorialSalesText
                  kicker={copy.areaTag}
                  headline={copy.title}
                  headlineEmphasis={
                    TELEGRAM_PROOF_EDITORIAL_PRESET.headlineEmphasis
                  }
                  paragraphs={[copy.description, copy.secondaryParagraph]}
                  emphasisRules={
                    TELEGRAM_PROOF_EDITORIAL_PRESET.emphasisRules
                  }
                  curatedOverrides={
                    TELEGRAM_PROOF_EDITORIAL_PRESET.curatedOverrides
                  }
                  theme="light"
                  scale="section"
                  statementSize="md"
                  align="center"
                  idPrefix="telegram-proof-intro"
                  editableFields={{
                    kickerKey: 'proof_telegram_tag',
                    headlineKey: 'proof_telegram_title',
                    paragraphKeys: [
                      'proof_telegram_description',
                      'proof_telegram_secondary',
                    ],
                    sectionId: sectionConfig?.sectionId,
                  }}
                />
                {offer && (
                  <InlineBlocksAnchor
                    section={sectionConfig}
                    afterElementId="telegram-community-proof-intro-end"
                    whatsAppUrl={whatsAppUrl}
                    offer={offer}
                    deadlineMs={deadlineMs}
                    serverClockOffsetMs={serverClockOffsetMs}
                    onOpenRecoveryModal={onOpenRecoveryModal}
                  />
                )}
              </div>
            )}

            {!hidden.has('gallery') && (
              <div className="mt-10 rounded-[26px] bg-white border border-[#151515]/10 px-4 py-8 sm:px-8 sm:py-12 lg:px-10 shadow-sm">
                {filteredDevices.length === 0 ? (
                  <div className="py-10 text-center">
                    <p className="text-sm font-bold text-[#151515]">
                      No Telegram captures published under this filter yet.
                    </p>
                    <p className="mt-1 text-xs text-[#555555]">
                      Upload authentic Telegram screenshots in the Admin Student Proof Manager.
                    </p>
                  </div>
                ) : !isMdUp ? (
                  <div
                    ref={carouselRef}
                    data-mobile-carousel="telegram-screens"
                    className="flex overflow-x-auto snap-x snap-mandatory gap-5 pb-2 no-scrollbar"
                  >
                    {filteredDevices.map((device) => (
                      <div
                        key={`mobile-${device.key}`}
                        className="w-[74vw] max-w-[280px] shrink-0 snap-center"
                      >
                        <TelegramScreenCard
                          device={device}
                          canonicalIndex={canonicalSlotIndexMap.get(device.slotId)}
                          onMediaFailed={handleMediaFailed}
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="grid md:grid-cols-3 gap-6 lg:gap-8 items-end pt-3">
                    {filteredDevices.map((device) => (
                      <TelegramScreenCard
                        key={device.key}
                        device={device}
                        canonicalIndex={canonicalSlotIndexMap.get(device.slotId)}
                        onMediaFailed={handleMediaFailed}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            {offer && (
              <InlineBlocksAnchor
                section={sectionConfig}
                afterElementId="telegram-community-proof-after-gallery"
                whatsAppUrl={whatsAppUrl}
                offer={offer}
                deadlineMs={deadlineMs}
                serverClockOffsetMs={serverClockOffsetMs}
                onOpenRecoveryModal={onOpenRecoveryModal}
              />
            )}
          </div>

          {bottomBlocks && (
            <div className="mx-auto max-w-6xl px-4 sm:px-8 lg:px-10 mt-10 sm:mt-12">
              {bottomBlocks}
            </div>
          )}
        </section>
      );
    }
  );

TelegramCommunityProofSection.displayName = 'TelegramCommunityProofSection';
export default TelegramCommunityProofSection;
