import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { MessageSquare } from 'lucide-react';
import { STUDENT_TESTIMONIAL_CATEGORIES } from '../data/landingContent';
import {
  SectionAssignmentRecord,
  getCloudinaryResponsiveImageAttrs,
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
import { EditorialSalesText } from './EditorialSalesText';
import { STUDENT_TESTIMONIALS_EDITORIAL_PRESET } from '../utils/editorialPresets';

export type StudentTestimonialFilterKey =
  (typeof STUDENT_TESTIMONIAL_CATEGORIES)[number]['key'];

export interface StudentTestimonialsSectionProps {
  assignments: Record<string, SectionAssignmentRecord>;
  dynamicFeedbackRecords: SectionAssignmentRecord[];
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

const TestimonialProofCard: React.FC<{
  item: TestimonialCardItem;
  onMediaFailed?: (slotId: string) => void;
}> = ({ item, onMediaFailed }) => {
  const [candidateIndex, setCandidateIndex] = useState(0);
  const [mediaLoadError, setMediaLoadError] = useState(false);

  useEffect(() => {
    setCandidateIndex(0);
    setMediaLoadError(false);
  }, [item.assignment?.secureUrl, item.assignment?.resourceType]);

  const live = hasLiveMedia(item.assignment) && !mediaLoadError;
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

  if (live && assignment && optimizedUrl) {
    const responsiveImage =
      !isVideo && candidateIndex === 0
        ? getCloudinaryResponsiveImageAttrs(assignment.secureUrl, {
            widths: [400, 720, 1080],
            sizes: '(max-width: 640px) 92vw, 520px',
          })
        : null;
    const videoPosterUrl = posterCandidates[0] || '';
    const displayTitle = item.hasCustomTitle
      ? item.title
      : resolveCleanDisplayTitle(assignment.assetTitle, item.title);
    const presentation = resolveSlotPresentation(assignment, {
      focalPosition: 'center',
      objectFit: 'contain',
      altText: displayTitle,
    });

    return (
      <figure
        data-slot-id={item.slotId}
        data-media-state="live-cloudinary"
        className="break-inside-avoid mb-5 sm:mb-6 group overflow-hidden rounded-[22px] bg-[#F7F7F5] border border-[#151515]/10 shadow-[0_1px_2px_rgba(21,21,21,0.04),0_14px_34px_rgba(21,21,21,0.06)] hover:border-[#151515]/25 transition-all duration-300 flex flex-col p-2.5 sm:p-3"
      >
        <div className="relative w-full overflow-hidden rounded-[16px] bg-[#101114]">
          {isVideo ? (
            <video
              key={optimizedUrl}
              src={optimizedUrl}
              poster={videoPosterUrl || undefined}
              controls
              playsInline
              preload="none"
              onError={handleCandidateError}
              className="block w-full h-auto"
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
              className={`block w-full h-auto ${presentation.fitClass} ${presentation.focalClass}`}
            />
          )}
        </div>

        <figcaption className="px-2.5 pt-3.5 pb-1.5 space-y-1.5">
          <div className="flex items-start justify-between gap-3">
            <span className="text-sm font-extrabold text-[#151515] leading-snug">
              {displayTitle}
            </span>
            <span className="text-[11px] font-mono-num uppercase tracking-wider text-[#555555] whitespace-nowrap shrink-0 pt-0.5">
              {item.badgeLabel}
            </span>
          </div>
          {item.commentary && item.commentary !== displayTitle && (
            <p className="text-xs sm:text-sm text-[#4A4E5A] leading-relaxed">
              {item.commentary}
            </p>
          )}
        </figcaption>
      </figure>
    );
  }

  return (
    <div
      role="img"
      aria-label={item.title}
      data-slot-id={item.slotId}
      data-media-state="awaiting-upload"
      className="break-inside-avoid mb-5 sm:mb-6 relative overflow-hidden rounded-[22px] bg-[#F7F7F5] border border-[#151515]/10 shadow-[0_1px_2px_rgba(21,21,21,0.03),0_12px_30px_rgba(21,21,21,0.04)] flex flex-col justify-between select-none min-h-[248px] p-5 sm:p-6"
    >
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
          {item.placeholderNote}
        </p>
      </div>

      <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#151515]/8 text-[11px] text-[#555555]">
        <span className="truncate">Empty slot · Upload in Student Proof Manager</span>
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
      copy = DEFAULT_STUDENT_FEEDBACK_COPY,
      sectionConfig,
      topBlocks,
      bottomBlocks,
    }) => {
      const [activeFilter, setActiveFilter] =
        useState<StudentTestimonialFilterKey>('all');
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
          .filter((slot) => assignments[slot.slotId]?.visible !== false)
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
              badgeLabel:
                (slot.badgeLabel || '').trim() || getCategoryBadgeLabel(catKey),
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
          return {
            key: rec.slotId,
            slotId: rec.slotId,
            assignment: rec,
            categoryKey: catKey,
            title: resolveCleanDisplayTitle(
              rec.assetTitle,
              rec.slotLabel || `Member Experience ${idx + 5}`
            ),
            hasCustomTitle: Boolean(rec.assetTitle && rec.assetTitle.trim()),
            badgeLabel: rawBadge || getCategoryBadgeLabel(catKey),
            commentary,
            placeholderNote: 'Genuine member feedback capture',
            featured: false,
            displayOrder: rec.displayOrder ?? 11 + idx,
          };
        });

        const sorted = [...canonical, ...dynamic].sort(
          (a, b) => a.displayOrder - b.displayOrder
        );
        return filterDisplayableProofItems(sorted, failedSlotIds);
      }, [assignments, copy.slots, dynamicFeedbackRecords, failedSlotIds]);

      const filteredFeedback =
        activeFilter === 'all'
          ? allFeedbackItems
          : allFeedbackItems.filter((item) => item.categoryKey === activeFilter);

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
            {(!hidden.has('header') || !hidden.has('filters')) && (
              <div className="flex flex-col items-center gap-6">
                {!hidden.has('header') && (
                  <EditorialSalesText
                    kicker="07 · STUDENT TESTIMONIALS"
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
                  />
                )}

                {!hidden.has('filters') && (
                  <div
                    role="tablist"
                    aria-label="Filter student testimonials by source"
                    className="flex flex-wrap justify-center gap-2"
                  >
                    {STUDENT_TESTIMONIAL_CATEGORIES.map((cat) => {
                      const isSelected = activeFilter === cat.key;
                      return (
                        <button
                          key={cat.key}
                          role="tab"
                          type="button"
                          aria-selected={isSelected}
                          onClick={() => setActiveFilter(cat.key)}
                          data-palette-cta={isSelected ? 'true' : undefined}
                          className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            isSelected
                              ? 'bg-[#101323] text-[#C8F542]'
                              : 'bg-[#F4F4EF] border border-[#151515]/10 text-[#555555] hover:text-[#151515]'
                          }`}
                        >
                          {cat.label}
                        </button>
                      );
                    })}
                  </div>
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
