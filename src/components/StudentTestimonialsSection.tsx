import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { MessageSquare, Pencil } from 'lucide-react';
import { useOptionalVisualEditor } from '../context/VisualEditorContext';
import { STUDENT_TESTIMONIAL_CATEGORIES } from '../data/landingContent';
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
import {
  getBuiltInSectionStyling,
  type PageSectionConfig,
} from '../utils/pageBuilder';
import { getFocalPositionStyle } from '../utils/visualEditor';
import { InlineBlocksAnchor } from './DynamicBlocksRenderer';
import { EditorialSalesText } from './EditorialSalesText';
import { EditableRichText } from './visual-editor/EditableRichText';
import { STUDENT_TESTIMONIALS_EDITORIAL_PRESET } from '../utils/editorialPresets';

export type StudentTestimonialFilterKey =
  (typeof STUDENT_TESTIMONIAL_CATEGORIES)[number]['key'];

export interface StudentTestimonialsSectionProps {
  assignments: Record<string, SectionAssignmentRecord>;
  dynamicFeedbackRecords: SectionAssignmentRecord[];
  whatsAppUrl?: string;
  offer?: HeroOfferPresentation;
  deadlineMs?: number | null;
  serverClockOffsetMs?: number;
  onOpenRecoveryModal?: () => void;
  copy?: ResolvedLandingCopy['proof']['studentFeedback'];
  sectionConfig?: PageSectionConfig;
  topBlocks?: React.ReactNode;
  bottomBlocks?: React.ReactNode;
}

const DEFAULT_STUDENT_FEEDBACK_COPY =
  resolveLandingCopy().proof.studentFeedback;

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

function resolveTestimonialCategory(
  slotId: string,
  assignment: SectionAssignmentRecord | undefined,
  badgeLabel: string
): Exclude<StudentTestimonialFilterKey, 'all'> {
  const slotLabel = (assignment?.slotLabel || '').toLowerCase();
  if (slotLabel.startsWith('student comments')) return 'comments';
  if (slotLabel.startsWith('learning experiences')) return 'experiences';
  if (slotLabel.startsWith('whatsapp feedback')) return 'whatsapp';

  const hay = `${badgeLabel} ${assignment?.recommendedCategory || ''} ${
    assignment?.altText || ''
  } ${slotLabel}`.toLowerCase();

  if (hay.includes('comment') || hay.includes('review')) {
    return 'comments';
  }
  if (hay.includes('experience') || slotId.startsWith('proof-experience-')) {
    if (hay.includes('whatsapp')) return 'whatsapp';
    return 'experiences';
  }
  return 'whatsapp';
}

function getCategoryBadgeLabel(
  cat: Exclude<StudentTestimonialFilterKey, 'all'>
): string {
  switch (cat) {
    case 'whatsapp':
      return 'WhatsApp Feedback';
    case 'comments':
      return 'Student Comment';
    case 'experiences':
      return 'Learning Experience';
  }
}

interface TestimonialCardItem {
  key: string;
  slotId: string;
  assignment?: SectionAssignmentRecord;
  categoryKey: Exclude<StudentTestimonialFilterKey, 'all'>;
  title: string;
  hasCustomTitle: boolean;
  badgeLabel: string;
  commentary: string;
  placeholderNote: string;
  featured: boolean;
  displayOrder: number;
}

const CANONICAL_TESTIMONIAL_SLOTS = new Set([
  'proof-feedback-1',
  'proof-feedback-2',
  'proof-experience-1',
  'proof-experience-2',
]);

const TestimonialProofCard: React.FC<{
  item: TestimonialCardItem;
  onMediaFailed?: (slotId: string) => void;
}> = ({ item, onMediaFailed }) => {
  const ve = useOptionalVisualEditor();
  const isActivelyEditing = Boolean(ve?.isActivelyEditing);
  const mediaMeta = ve?.activeMediaSettings[item.slotId];
  const [candidateIndex, setCandidateIndex] = useState(0);
  const [mediaLoadError, setMediaLoadError] = useState(false);

  useEffect(() => {
    setCandidateIndex(0);
    setMediaLoadError(false);
  }, [item.assignment?.secureUrl, item.assignment?.resourceType]);

  const isMediaHidden = Boolean(mediaMeta?.hidden);
  const live = !isMediaHidden && hasLiveMedia(item.assignment) && !mediaLoadError;
  const assignment = item.assignment;
  const isVideo = Boolean(live && assignment?.resourceType === 'video');

  const mediaCandidates = useMemo(
    () =>
      live && assignment
        ? buildMediaCandidateUrls(assignment, {
            primaryWidth: isVideo ? 720 : 1080,
            fallbackWidths: isVideo ? [960, 640] : [720, 480],
            quality: isVideo ? 'auto:eco' : 'auto',
            resourceType: isVideo ? 'video' : 'image',
          })
        : [],
    [live, assignment, isVideo]
  );
  const posterCandidates = useMemo(
    () =>
      isVideo && assignment
        ? buildPosterCandidateUrls(assignment, null, 720)
        : [],
    [isVideo, assignment]
  );

  const optimizedUrl = mediaCandidates[candidateIndex] || '';

  const handleCandidateError = () => {
    if (candidateIndex + 1 < mediaCandidates.length) {
      setCandidateIndex((idx) => idx + 1);
      return;
    }
    setMediaLoadError(true);
    onMediaFailed?.(item.slotId);
  };

  const openInspector = (e: React.MouseEvent) => {
    if (!isActivelyEditing || !ve) return;
    e.preventDefault();
    e.stopPropagation();
    ve.openMediaInspector({
      kind: 'assignment',
      slotId: item.slotId,
      title: item.title,
      defaultAspect: item.featured ? '16:9' : '4:3',
      expectedType: 'any',
    });
  };

  const isCanonical = CANONICAL_TESTIMONIAL_SLOTS.has(item.slotId);
  const canonicalPrefix = item.slotId.replace(/-/g, '_');

  if (live && assignment && optimizedUrl) {
    const responsiveImage =
      !isVideo && candidateIndex === 0
        ? getCloudinaryResponsiveImageAttrs(assignment.secureUrl, {
            widths: [400, 720, 1080],
            sizes: '(max-width: 640px) 92vw, 520px',
          })
        : null;
    const videoPosterUrl = mediaMeta?.posterUrl || posterCandidates[0] || '';
    const displayTitle = item.hasCustomTitle
      ? item.title
      : resolveCleanDisplayTitle(assignment.assetTitle, item.title);
    const frame = resolveCroppedMediaFrame({
      url: assignment.secureUrl,
      explicitAspectRatio: mediaMeta?.aspectRatio,
      customAspect: mediaMeta?.customAspect,
      fallbackAspectRatio: 'auto',
      explicitObjectFit: mediaMeta?.objectFit || assignment.objectFit,
      fallbackObjectFit: 'contain',
    });
    const presentation = resolveSlotPresentation(assignment, {
      focalPosition: mediaMeta?.focalPosition || 'center',
      objectFit: frame.effectiveObjectFit,
      altText: displayTitle,
    });
    const effectiveFit = frame.effectiveObjectFit;
    const effectiveFocal =
      mediaMeta?.focalPosition || assignment.focalPosition || 'center';

    return (
      <figure
        data-slot-id={item.slotId}
        data-media-state="live-cloudinary"
        className="break-inside-avoid mb-5 sm:mb-6 group overflow-hidden rounded-[22px] bg-[#F7F7F5] border border-[#151515]/10 shadow-[0_1px_2px_rgba(21,21,21,0.04),0_14px_34px_rgba(21,21,21,0.06)] hover:border-[#151515]/25 transition-all duration-300 flex flex-col p-2.5 sm:p-3"
      >
        <div
          onClick={openInspector}
          style={
            frame.cssAspectRatio
              ? { aspectRatio: frame.cssAspectRatio }
              : undefined
          }
          className={`relative w-full overflow-hidden rounded-[16px] bg-[#101114] ${
            isActivelyEditing
              ? 'cursor-pointer ring-1 ring-[#C8F542]/45 hover:ring-2 hover:ring-[#C8F542]'
              : ''
          }`}
        >
          {isActivelyEditing && (
            <button
              type="button"
              onClick={openInspector}
              className="absolute top-2.5 left-2.5 z-30 inline-flex items-center gap-1 rounded-lg border border-[#C8F542] bg-[#101323]/92 px-2.5 py-1 text-[11px] font-bold text-[#C8F542] shadow-md cursor-pointer"
            >
              <Pencil className="h-3 w-3" aria-hidden="true" />
              <span>Edit Media</span>
            </button>
          )}
          {isVideo ? (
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
              className={
                frame.cssAspectRatio ? 'block w-full h-full' : 'block w-full h-auto'
              }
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
                frame.cssAspectRatio ? 'block w-full h-full' : 'block w-full h-auto'
              }
            />
          )}
        </div>

        {(isActivelyEditing ||
          displayTitle.trim().length > 0 ||
          item.badgeLabel.trim().length > 0 ||
          (item.commentary &&
            item.commentary !== displayTitle &&
            item.commentary.trim().length > 0)) && (
          <figcaption className="px-2.5 pt-3.5 pb-1.5 space-y-1.5">
            {(isActivelyEditing ||
              displayTitle.trim().length > 0 ||
              item.badgeLabel.trim().length > 0) && (
              <div className="flex items-start justify-between gap-3">
                {isCanonical ? (
                  <EditableRichText
                    fieldKey={`${canonicalPrefix}_title`}
                    value={displayTitle}
                    as="span"
                    label="Testimonial Title"
                    multiline={false}
                    className="text-sm font-extrabold text-[#151515] leading-snug"
                  />
                ) : (
                  <EditableRichText
                    styleKey={`testimonial_${item.slotId}_title`}
                    value={displayTitle}
                    onChange={(val) =>
                      ve?.updateSlotAssignment(item.slotId, { assetTitle: val })
                    }
                    as="span"
                    label="Testimonial Title"
                    multiline={false}
                    className="text-sm font-extrabold text-[#151515] leading-snug"
                  />
                )}

                {isCanonical ? (
                  <EditableRichText
                    fieldKey={`${canonicalPrefix}_badge`}
                    value={item.badgeLabel}
                    as="span"
                    label="Badge Label"
                    multiline={false}
                    className="text-[11px] font-mono-num uppercase tracking-wider text-[#555555] whitespace-nowrap shrink-0 pt-0.5"
                  />
                ) : (
                  item.badgeLabel.trim().length > 0 && (
                    <span className="text-[11px] font-mono-num uppercase tracking-wider text-[#555555] whitespace-nowrap shrink-0 pt-0.5">
                      {item.badgeLabel}
                    </span>
                  )
                )}
              </div>
            )}
            {(item.commentary &&
              item.commentary !== displayTitle &&
              item.commentary.trim().length > 0) ||
            isActivelyEditing ? (
              <EditableRichText
                styleKey={`testimonial_${item.slotId}_commentary`}
                value={item.commentary}
                onChange={(val) =>
                  ve?.updateSlotAssignment(item.slotId, { altText: val })
                }
                as="p"
                label="Testimonial Commentary"
                className="text-xs sm:text-sm text-[#4A4E5A] leading-relaxed"
              />
            ) : null}
          </figcaption>
        )}
      </figure>
    );
  }

  return (
    <div
      role="img"
      aria-label={item.title}
      data-slot-id={item.slotId}
      data-media-state="awaiting-upload"
      onClick={openInspector}
      className={`break-inside-avoid mb-5 sm:mb-6 relative overflow-hidden rounded-[22px] bg-[#F7F7F5] border border-[#151515]/10 shadow-[0_1px_2px_rgba(21,21,21,0.03),0_12px_30px_rgba(21,21,21,0.04)] flex flex-col justify-between select-none min-h-[248px] p-5 sm:p-6 ${
        isActivelyEditing
          ? 'cursor-pointer ring-1 ring-[#C8F542]/60 hover:ring-2 hover:ring-[#C8F542]'
          : ''
      }`}
    >
      {isActivelyEditing && (
        <button
          type="button"
          onClick={openInspector}
          className="absolute top-2.5 right-2.5 z-20 inline-flex items-center gap-1 rounded-lg border border-[#C8F542] bg-[#101323] px-2.5 py-1 text-[11px] font-bold text-[#C8F542] cursor-pointer"
        >
          <Pencil className="h-3 w-3" aria-hidden="true" />
          <span>{isMediaHidden ? 'Hidden · Restore' : 'Upload / Select'}</span>
        </button>
      )}
      <div className="flex items-center justify-between gap-2 text-[11px] font-mono-num">
        <span className="uppercase tracking-wider font-bold text-[#151515] whitespace-nowrap shrink-0">
          {item.badgeLabel}
        </span>
        <span className="text-[#555555]/75 truncate min-w-0 text-right">
          {item.slotId}
        </span>
      </div>

      <div className="my-auto py-6 flex flex-col items-start sm:items-center sm:text-center max-w-md sm:mx-auto">
        <div className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-white border border-[#151515]/10 text-[#151515]">
          <MessageSquare className="w-5 h-5" aria-hidden="true" />
        </div>
        <p className="text-sm sm:text-base font-extrabold text-[#151515] leading-snug">
          {item.title}
        </p>
        <p className="mt-1.5 text-xs sm:text-sm text-[#555555] leading-relaxed">
          {isMediaHidden
            ? 'Media hidden. Click Upload / Select to restore.'
            : item.placeholderNote}
        </p>
      </div>

      <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#151515]/8 text-[11px] text-[#555555]">
        <span className="truncate">Empty slot · Upload or select in Visual Editor</span>
        <span className="font-mono-num shrink-0 text-[#151515]/70">
          {item.featured ? '16:9' : '4:3'}
        </span>
      </div>
    </div>
  );
};

export const StudentTestimonialsSection: React.FC<StudentTestimonialsSectionProps> =
  React.memo(
    ({
      assignments,
      dynamicFeedbackRecords,
      whatsAppUrl = '#pricing-and-offer',
      offer,
      deadlineMs,
      serverClockOffsetMs,
      onOpenRecoveryModal,
      copy = DEFAULT_STUDENT_FEEDBACK_COPY,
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

      const { hidden, isPaletteCustom, paletteStyle, paddingClass } =
        getBuiltInSectionStyling(sectionConfig);

      const allFeedbackItems: TestimonialCardItem[] = useMemo(() => {
        const canonicalFallbackOrder: Record<string, number> = {
          'proof-feedback-1': 7,
          'proof-feedback-2': 8,
          'proof-experience-1': 9,
          'proof-experience-2': 10,
        };

        const canonical = copy.slots
          .filter(
            (slot) =>
              isActivelyEditing || assignments[slot.slotId]?.visible !== false
          )
          .map((slot, idx) => {
            const rec = assignments[slot.slotId];
            const catKey = resolveTestimonialCategory(
              slot.slotId,
              rec,
              slot.badgeLabel
            );
            const rawAlt = (rec?.altText || '').trim();
            const commentary =
              rawAlt &&
              rawAlt !== rec?.slotLabel &&
              !rawAlt.startsWith('http')
                ? rawAlt
                : '';
            return {
              key: slot.id,
              slotId: slot.slotId,
              assignment: rec,
              categoryKey: catKey,
              title: slot.label,
              hasCustomTitle: slot.hasCustomLabel,
              badgeLabel: slot.badgeLabel,
              commentary,
              placeholderNote: slot.spec,
              featured: slot.featured,
              displayOrder:
                rec?.displayOrder ??
                canonicalFallbackOrder[slot.slotId] ??
                7 + idx,
            };
          });

        const dynamic = dynamicFeedbackRecords.map((rec, idx) => {
          const hasExplicitAltText = typeof rec.altText === 'string';
          const rawBadge =
            rec.altText &&
            rec.altText.trim().length > 0 &&
            rec.altText.trim().length <= 28 &&
            !rec.altText.startsWith('http')
              ? rec.altText.trim()
              : '';
          const catKey = resolveTestimonialCategory(rec.slotId, rec, rawBadge);
          const rawAlt = (rec.altText || '').trim();
          const commentary =
            rawAlt &&
            rawAlt !== rec.slotLabel &&
            rawAlt !== rawBadge &&
            !rawAlt.startsWith('http')
              ? rawAlt
              : '';
          const hasExplicitTitle = typeof rec.assetTitle === 'string';
          return {
            key: rec.slotId,
            slotId: rec.slotId,
            assignment: rec,
            categoryKey: catKey,
            title: hasExplicitTitle
              ? resolveCleanDisplayTitle(rec.assetTitle, '')
              : resolveCleanDisplayTitle(
                  rec.assetTitle,
                  rec.slotLabel || `Member Experience ${idx + 5}`
                ),
            hasCustomTitle: hasExplicitTitle,
            badgeLabel: hasExplicitAltText
              ? rawBadge
              : rawBadge || getCategoryBadgeLabel(catKey),
            commentary,
            placeholderNote: 'Genuine member feedback capture',
            featured: false,
            displayOrder: rec.displayOrder ?? 11 + idx,
          };
        });

        const sorted = [...canonical, ...dynamic].sort(
          (a, b) => a.displayOrder - b.displayOrder
        );
        return isActivelyEditing
          ? sorted
          : filterDisplayableProofItems(sorted, failedSlotIds);
      }, [
        assignments,
        copy.slots,
        dynamicFeedbackRecords,
        failedSlotIds,
        isActivelyEditing,
      ]);

      const filteredFeedback = allFeedbackItems;

      return (
        <section
          id="student-testimonials"
          data-section-id="student-testimonials"
          data-palette-custom={isPaletteCustom ? 'true' : undefined}
          style={paletteStyle as React.CSSProperties | undefined}
          className={`scroll-mt-16 sm:scroll-mt-20 py-16 sm:py-24 lg:py-28 bg-white text-[#151515] border-b border-[#151515]/10 ${paddingClass}`}
        >
          {topBlocks && (
            <div className="mx-auto max-w-6xl px-4 sm:px-8 lg:px-10 mb-8 sm:mb-10">
              {topBlocks}
            </div>
          )}
          <div className="mx-auto max-w-6xl px-4 sm:px-8 lg:px-10">
            {!hidden.has('header') && (
              <div className="flex flex-col items-center">
                <EditorialSalesText
                  kicker={copy.areaTag}
                  headline={copy.title}
                  headlineEmphasis={
                    STUDENT_TESTIMONIALS_EDITORIAL_PRESET.headlineEmphasis
                  }
                  paragraphs={copy.description}
                  emphasisRules={
                    STUDENT_TESTIMONIALS_EDITORIAL_PRESET.emphasisRules
                  }
                  curatedOverrides={
                    STUDENT_TESTIMONIALS_EDITORIAL_PRESET.curatedOverrides
                  }
                  theme="light"
                  scale="section"
                  statementSize="md"
                  align="center"
                  idPrefix="student-testimonials-intro"
                  editableFields={{
                    kickerKey: 'proof_feedback_tag',
                    headlineKey: 'proof_feedback_title',
                    paragraphKeys: ['proof_feedback_description'],
                    sectionId: sectionConfig?.sectionId,
                  }}
                />
                {offer && (
                  <InlineBlocksAnchor
                    section={sectionConfig}
                    afterElementId="student-testimonials-intro-end"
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
              filteredFeedback.length > 0 ? (
                <div
                  data-vertical-gallery="student-testimonials"
                  className="mt-10 columns-1 sm:columns-2 gap-5 sm:gap-6"
                >
                  {filteredFeedback.map((item) => (
                    <TestimonialProofCard
                      key={item.key}
                      item={item}
                      onMediaFailed={handleMediaFailed}
                    />
                  ))}
                </div>
              ) : (
                <div className="mt-10 rounded-2xl border border-[#151515]/10 bg-[#F7F7F5] p-8 text-center">
                  <p className="text-sm font-bold text-[#151515]">
                    No testimonials published in this category yet.
                  </p>
                  <p className="mt-1 text-xs text-[#555555]">
                    Upload genuine WhatsApp feedback or member comments in the Admin Student Proof Manager.
                  </p>
                </div>
              )
            )}

            {offer && (
              <InlineBlocksAnchor
                section={sectionConfig}
                afterElementId="student-testimonials-after-gallery"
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

StudentTestimonialsSection.displayName = 'StudentTestimonialsSection';
export default StudentTestimonialsSection;
