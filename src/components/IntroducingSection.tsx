import React from 'react';
import { ArrowUpRight, Plus, Trash2 } from 'lucide-react';
import { useOptionalVisualEditor } from '../context/VisualEditorContext';
import { SectionAssignmentRecord } from '../utils/mediaLibrary';
import type { HeroOfferPresentation } from '../utils/heroOffer';
import {
  resolveLandingCopy,
  type ResolvedLandingCopy,
} from '../utils/landingCopy';
import {
  getBuiltInSectionStyling,
  type PageSectionConfig,
} from '../utils/pageBuilder';
import { InlineBlocksAnchor } from './DynamicBlocksRenderer';
import { EditorialSalesText } from './EditorialSalesText';
import { INTRODUCING_EDITORIAL_PRESET } from '../utils/editorialPresets';
import { UploadableMediaCard } from './UploadableMediaCard';
import { EditableRichText } from './visual-editor/EditableRichText';
import {
  MAX_BEFORE_AFTER_COPY_PAIRS,
  collectAfterProofCards,
  collectBeforeProofCards,
  isProofCardVisiblePublic,
  resolveProofCardCopy,
  type ProofGalleryCard,
  type ProofPhase,
} from '../utils/beforeAfterPairs';

export interface IntroducingSectionProps {
  assignments: Record<string, SectionAssignmentRecord>;
  whatsAppUrl: string;
  offer?: HeroOfferPresentation;
  deadlineMs?: number | null;
  serverClockOffsetMs?: number;
  copy?: ResolvedLandingCopy['introducing'];
  sectionConfig?: PageSectionConfig;
  topBlocks?: React.ReactNode;
  bottomBlocks?: React.ReactNode;
}

const DEFAULT_INTRODUCING_COPY = resolveLandingCopy().introducing;

function useProofViewportCols(): 1 | 2 | 3 {
  const getCols = (): 1 | 2 | 3 => {
    if (typeof window === 'undefined') return 3;
    if (window.innerWidth < 640) return 1;
    if (window.innerWidth < 1024) return 2;
    return 3;
  };
  const [cols, setCols] = React.useState<1 | 2 | 3>(getCols);
  React.useEffect(() => {
    const handleResize = () => {
      const next = getCols();
      setCols((prev) => (prev === next ? prev : next));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);
  return cols;
}

function renderBalancedColumns(
  cards: ProofGalleryCard[],
  viewportCols: 1 | 2 | 3,
  renderCard: (card: ProofGalleryCard) => React.ReactNode
): React.ReactNode {
  if (cards.length <= 1 || viewportCols === 1) {
    return (
      <div
        className={`${
          cards.length <= 1 ? 'max-w-2xl' : 'max-w-xl'
        } mx-auto flex flex-col gap-5 sm:gap-6`}
      >
        {cards.map(renderCard)}
      </div>
    );
  }

  const effectiveCols: 2 | 3 =
    viewportCols === 2 || cards.length === 2 || cards.length === 4 ? 2 : 3;
  const maxWidthClass = effectiveCols === 2 ? 'max-w-5xl' : 'max-w-6xl';
  const gridColsClass = effectiveCols === 2 ? 'grid-cols-2' : 'grid-cols-3';

  const cols: ProofGalleryCard[][] = Array.from(
    { length: effectiveCols },
    () => []
  );
  cards.forEach((card, idx) => {
    cols[idx % effectiveCols].push(card);
  });

  return (
    <div
      className={`${maxWidthClass} mx-auto grid ${gridColsClass} gap-5 sm:gap-6 items-start`}
    >
      {cols.map((colCards, colIdx) => (
        <div key={colIdx} className="flex flex-col gap-5 sm:gap-6 min-w-0">
          {colCards.map(renderCard)}
        </div>
      ))}
    </div>
  );
}

export const IntroducingSection: React.FC<IntroducingSectionProps> = React.memo(
  ({
    assignments,
    whatsAppUrl,
    offer,
    deadlineMs,
    serverClockOffsetMs,
    copy = DEFAULT_INTRODUCING_COPY,
    sectionConfig,
    topBlocks,
    bottomBlocks,
  }) => {
    const ve = useOptionalVisualEditor();
    const viewportCols = useProofViewportCols();
    const isActivelyEditing = Boolean(ve?.isActivelyEditing);
    const { hidden, isPaletteCustom, paletteStyle, paddingClass } =
      getBuiltInSectionStyling(sectionConfig);
    const showArchiveImages = !hidden.has('archiveImages');

    const baCopy = copy.beforeAfter;
    const beforeCards = collectBeforeProofCards([], assignments);
    const afterCards = collectAfterProofCards([], assignments);
    const visibleBeforeCards = isActivelyEditing
      ? beforeCards
      : beforeCards.filter((card) => isProofCardVisiblePublic(card, assignments));
    const visibleAfterCards = isActivelyEditing
      ? afterCards
      : afterCards.filter((card) => isProofCardVisiblePublic(card, assignments));

    const renderProofGallery = (
      phase: ProofPhase,
      cards: ProofGalleryCard[],
      header: {
        eyebrowKey: string;
        eyebrowValue: string;
        eyebrowLabel: string;
        headlineKey: string;
        headlineValue: string;
        headlineLabel: string;
        descriptionKey: string;
        descriptionValue: string;
        descriptionLabel: string;
        emptyTitle: string;
        emptySubtitle: string;
        addLabel: string;
      }
    ) => {
      if (cards.length === 0 && !isActivelyEditing) return null;

      return (
        <div
          data-proof-section={phase}
          className={
            phase === 'after'
              ? 'mt-12 sm:mt-16 pt-12 sm:pt-16 border-t border-[#F5F6F8]/12'
              : ''
          }
        >
          {(isActivelyEditing ||
            header.eyebrowValue.trim().length > 0 ||
            header.headlineValue.trim().length > 0 ||
            header.descriptionValue.trim().length > 0) && (
            <div className="mx-auto max-w-4xl px-4 sm:px-8 pb-7 sm:pb-10 text-center">
              <EditableRichText
                fieldKey={header.eyebrowKey}
                value={header.eyebrowValue}
                as="p"
                label={header.eyebrowLabel}
                multiline={false}
                className="text-[11px] sm:text-xs font-mono-num font-bold uppercase tracking-[0.2em] text-[#C8F542]"
              />
              <EditableRichText
                fieldKey={header.headlineKey}
                value={header.headlineValue}
                as="h3"
                label={header.headlineLabel}
                className="mt-2.5 text-xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-[#FFFFFF] leading-[1.12]"
              />
              {(header.descriptionValue.trim() || isActivelyEditing) && (
                <EditableRichText
                  fieldKey={header.descriptionKey}
                  value={header.descriptionValue}
                  as="p"
                  label={header.descriptionLabel}
                  className="mt-3 mx-auto max-w-xl text-xs sm:text-base text-[#9BA3B8] leading-relaxed"
                />
              )}
            </div>
          )}

          {cards.length > 0 && (
            <div className="px-3 sm:px-8">
              {renderBalancedColumns(cards, viewportCols, (card) => {
                const assignment = assignments[card.slotId];
                const hasLiveMedia = Boolean(
                  assignment?.secureUrl && assignment.resourceType !== 'none'
                );
                const cardCopy = resolveProofCardCopy(card, baCopy);
                const allowCaptionEdit =
                  card.itemNumber <= MAX_BEFORE_AFTER_COPY_PAIRS;
                const showCaption =
                  cardCopy.title.trim().length > 0 ||
                  cardCopy.description.trim().length > 0 ||
                  (isActivelyEditing && allowCaptionEdit);

                return (
                  <div
                    key={card.itemKey}
                    data-proof-card={`${phase}-${card.itemNumber}`}
                    data-proof-slot={card.slotId}
                    className="relative w-full rounded-2xl overflow-hidden border border-[#F5F6F8]/15 bg-[#151828] shadow-lg"
                  >
                    {isActivelyEditing && ve && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          ve.removeSlotMedia(card.slotId);
                        }}
                        aria-label={`Delete ${phase === 'before' ? 'Before' : 'After'} Proof ${card.itemNumber}`}
                        className="absolute top-2.5 right-2.5 z-20 inline-flex items-center gap-1 rounded-lg border border-red-400/60 bg-[#101323]/92 px-2 py-1 text-[11px] font-bold text-red-300 hover:bg-red-500/25 transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    )}

                    <UploadableMediaCard
                      slotId={card.slotId}
                      assignment={assignment}
                      emptyTitle={header.emptyTitle}
                      emptySubtitle={header.emptySubtitle}
                      theme="dark"
                      flatFrame
                      aspectClass={hasLiveMedia ? '' : 'min-h-[180px]'}
                      containerClassName="rounded-none border-0"
                      sizes="(max-width: 640px) 94vw, (max-width: 1024px) 46vw, 360px"
                    />

                    {showCaption && (
                      <div className="px-4 py-3 sm:px-5 sm:py-3.5 bg-[#121526] border-t border-[#F5F6F8]/10 text-left">
                        <EditableRichText
                          fieldKey={cardCopy.titleKey}
                          value={cardCopy.title}
                          as="h4"
                          label={`${phase === 'before' ? 'Before' : 'After'} Proof ${card.itemNumber} Title`}
                          multiline={false}
                          className="text-sm font-extrabold text-[#FFFFFF] leading-snug"
                        />
                        <EditableRichText
                          fieldKey={cardCopy.descriptionKey}
                          value={cardCopy.description}
                          as="p"
                          label={`${phase === 'before' ? 'Before' : 'After'} Proof ${card.itemNumber} Note`}
                          className="mt-1 text-xs text-[#9BA3B8] leading-relaxed"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {isActivelyEditing && ve && (
            <div className="mt-6 px-3 sm:px-8 flex justify-center">
              <button
                type="button"
                data-add-proof-button={phase}
                onClick={() => ve.addProofSlot(phase)}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#C8F542]/50 bg-[#C8F542]/12 px-4 py-2.5 text-xs sm:text-sm font-extrabold text-[#C8F542] hover:bg-[#C8F542]/20 transition-colors cursor-pointer"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{header.addLabel}</span>
              </button>
            </div>
          )}
        </div>
      );
    };

    return (
      <section
        id="introducing-weekly-ai-tools"
        data-section-id="introducing-weekly-ai-tools"
        data-palette-custom={isPaletteCustom ? 'true' : undefined}
        style={paletteStyle as React.CSSProperties | undefined}
        className={`scroll-mt-16 sm:scroll-mt-20 pt-16 pb-20 sm:pt-24 sm:pb-28 lg:pt-28 lg:pb-32 bg-[#F4F4EF] text-[#151515] border-b border-[#151515]/10 ${paddingClass}`}
      >
        {topBlocks && (
          <div className="mx-auto max-w-6xl px-4 sm:px-8 lg:px-10 mb-8 sm:mb-10">
            {topBlocks}
          </div>
        )}

        <div className="mx-auto max-w-4xl px-4 sm:px-8 lg:px-10">
          {!hidden.has('header') && (
            <div className="mb-10 sm:mb-12">
              <EditorialSalesText
                kicker={copy.kicker}
                headline={copy.headline}
                headlineEmphasis={
                  INTRODUCING_EDITORIAL_PRESET.headlineEmphasis
                }
                paragraphs={copy.paragraphs}
                emphasisRules={INTRODUCING_EDITORIAL_PRESET.emphasisRules}
                curatedOverrides={
                  INTRODUCING_EDITORIAL_PRESET.curatedOverrides
                }
                theme="light"
                scale="section"
                statementSize="md"
                align="center"
                idPrefix="introducing-intro"
                editableFields={{
                  kickerKey: 'introducing_kicker',
                  headlineKey: 'introducing_headline',
                  paragraphKeys: [
                    'introducing_paragraph_1',
                    'introducing_paragraph_2',
                  ],
                  sectionId: sectionConfig?.sectionId,
                }}
              />
              {offer && (
                <InlineBlocksAnchor
                  section={sectionConfig}
                  afterElementId="introducing-weekly-ai-tools-intro-end"
                  whatsAppUrl={whatsAppUrl}
                  offer={offer}
                  deadlineMs={deadlineMs}
                  serverClockOffsetMs={serverClockOffsetMs}
                />
              )}
            </div>
          )}

          {offer && (
            <InlineBlocksAnchor
              section={sectionConfig}
              afterElementId="intro-after-pillars"
              whatsAppUrl={whatsAppUrl}
              offer={offer}
              deadlineMs={deadlineMs}
              serverClockOffsetMs={serverClockOffsetMs}
            />
          )}
        </div>

        {/* Stacked Before Proof & After Proof Galleries — Cards Follow Exact Image Dimensions */}
        {showArchiveImages &&
          (visibleBeforeCards.length > 0 ||
            visibleAfterCards.length > 0 ||
            isActivelyEditing) && (
            <div
              id="introducing-archive-media-row"
              data-comparison-stage="before-after"
              className="mt-10 sm:mt-14 mb-14 sm:mb-20 py-10 sm:py-14 lg:py-16 w-full overflow-x-clip bg-[#101323] text-[#F5F6F8] border-y border-[#151515]/20"
            >
              {renderProofGallery('before', visibleBeforeCards, {
                eyebrowKey: 'introducing_ba_eyebrow',
                eyebrowValue: baCopy.eyebrow,
                eyebrowLabel: 'Before Proof Eyebrow',
                headlineKey: 'introducing_ba_headline',
                headlineValue: baCopy.headline,
                headlineLabel: 'Before Proof Headline',
                descriptionKey: 'introducing_ba_description',
                descriptionValue: baCopy.description,
                descriptionLabel: 'Before Proof Description',
                emptyTitle: 'Before Proof Screenshot',
                emptySubtitle: 'Upload a student screenshot before Weekly AI Tools',
                addLabel: 'Add Before Proof Screenshot',
              })}

              {renderProofGallery('after', visibleAfterCards, {
                eyebrowKey: 'introducing_after_eyebrow',
                eyebrowValue: baCopy.afterEyebrow || 'AFTER PROOF',
                eyebrowLabel: 'After Proof Eyebrow',
                headlineKey: 'introducing_after_headline',
                headlineValue:
                  baCopy.afterHeadline ||
                  'What Students Created After Getting Access',
                headlineLabel: 'After Proof Headline',
                descriptionKey: 'introducing_after_description',
                descriptionValue:
                  baCopy.afterDescription ||
                  'See what students created once they got access to the tools, prompts, and guidance inside Weekly AI Tools.',
                descriptionLabel: 'After Proof Description',
                emptyTitle: 'After Proof Result',
                emptySubtitle: 'Upload what a student created after Weekly AI Tools',
                addLabel: 'Add After Proof Result',
              })}
            </div>
          )}

        {offer && (
          <div className="mx-auto max-w-4xl px-4 sm:px-8 lg:px-10">
            <InlineBlocksAnchor
              section={sectionConfig}
              afterElementId="intro-after-comparison"
              whatsAppUrl={whatsAppUrl}
              offer={offer}
              deadlineMs={deadlineMs}
              serverClockOffsetMs={serverClockOffsetMs}
            />
          </div>
        )}

        {!hidden.has('cta') &&
          (isActivelyEditing ||
            copy.ctaLabel.trim().length > 0 ||
            copy.subtext.trim().length > 0) && (
            <div className="mx-auto max-w-4xl px-4 sm:px-8 lg:px-10 mt-10 sm:mt-14 pt-2 sm:pt-4 flex flex-col items-center text-center gap-3.5">
              {(isActivelyEditing || copy.ctaLabel.trim().length > 0) && (
                <a
                  id="introducing-whatsapp-cta"
                  href={whatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    if (isActivelyEditing) e.preventDefault();
                  }}
                  data-palette-cta="true"
                  className="inline-flex items-center justify-center gap-2 min-h-[54px] rounded-xl bg-[#101323] px-7 py-3.5 text-sm sm:text-base font-extrabold tracking-wide text-[#C8F542] hover:bg-[#1B2038] transition-colors cursor-pointer whitespace-nowrap shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#101323]"
                >
                  <EditableRichText
                    fieldKey="introducing_cta_label"
                    value={copy.ctaLabel}
                    as="span"
                    label="Introducing CTA Label"
                    multiline={false}
                    insideInteractive
                  />
                  <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </a>
              )}
              {(isActivelyEditing || copy.subtext.trim().length > 0) && (
                <EditableRichText
                  fieldKey="introducing_subtext"
                  value={copy.subtext}
                  as="p"
                  label="Introducing Subtext"
                  multiline={false}
                  className="text-xs sm:text-sm text-[#555555] font-medium"
                />
              )}
            </div>
          )}

        {bottomBlocks && (
          <div className="mx-auto max-w-6xl px-4 sm:px-8 lg:px-10 mt-10 sm:mt-12">
            {bottomBlocks}
          </div>
        )}
      </section>
    );
  }
);

IntroducingSection.displayName = 'IntroducingSection';
export default IntroducingSection;
