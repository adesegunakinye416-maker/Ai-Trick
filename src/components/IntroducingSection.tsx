import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { SectionAssignmentRecord } from '../utils/mediaLibrary';
import {
  resolveLandingCopy,
  type ResolvedLandingCopy,
} from '../utils/landingCopy';
import {
  getBuiltInSectionStyling,
  type PageSectionConfig,
} from '../utils/pageBuilder';
import { EditorialSalesText } from './EditorialSalesText';
import { INTRODUCING_EDITORIAL_PRESET } from '../utils/editorialPresets';
import { UploadableMediaCard } from './UploadableMediaCard';

export interface IntroducingSectionProps {
  assignments: Record<string, SectionAssignmentRecord>;
  whatsAppUrl: string;
  copy?: ResolvedLandingCopy['introducing'];
  sectionConfig?: PageSectionConfig;
  topBlocks?: React.ReactNode;
  bottomBlocks?: React.ReactNode;
}

const DEFAULT_INTRODUCING_COPY = resolveLandingCopy().introducing;

export const IntroducingSection: React.FC<IntroducingSectionProps> = React.memo(
  ({
    assignments,
    whatsAppUrl,
    copy = DEFAULT_INTRODUCING_COPY,
    sectionConfig,
    topBlocks,
    bottomBlocks,
  }) => {
    const { hidden, isPaletteCustom, paletteStyle, paddingClass } =
      getBuiltInSectionStyling(sectionConfig);
    const showArchiveImages = !hidden.has('archiveImages');

    return (
      <section
        id="introducing-weekly-ai-tools"
        data-section-id="introducing-weekly-ai-tools"
        data-palette-custom={isPaletteCustom ? 'true' : undefined}
        style={paletteStyle as React.CSSProperties | undefined}
        className={`scroll-mt-16 sm:scroll-mt-20 py-16 sm:py-24 lg:py-28 bg-[#F4F4EF] text-[#151515] border-b border-[#151515]/10 ${paddingClass}`}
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
              />
            </div>
          )}

          {!hidden.has('pillars') && (
            <div className="max-w-3xl mx-auto divide-y divide-[#151515]/10 border-t border-b border-[#151515]/10">
              {copy.pillars.map((pillar) => (
                <div
                  key={pillar.number}
                  className="py-4 sm:py-5 flex items-start gap-4"
                >
                  <span className="font-mono-num text-xs font-extrabold text-[#151515] pt-1 shrink-0">
                    {pillar.number}
                  </span>
                  <div>
                    <h3 className="text-base sm:text-lg font-extrabold text-[#151515] leading-snug">
                      {pillar.title}
                    </h3>
                    <p className="mt-1 text-sm text-[#555555] leading-relaxed">
                      {pillar.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Full-Width 2-Card Media Row Directly Under "03 · Searchable Telegram Archive" */}
        {showArchiveImages && (
          <div
            id="introducing-archive-media-row"
            className="mt-8 sm:mt-10 w-full overflow-hidden"
          >
            <div className="grid grid-cols-2 gap-1.5 sm:gap-2.5 lg:gap-3 w-full">
              <UploadableMediaCard
                slotId="introducing-archive-image-1"
                assignment={assignments['introducing-archive-image-1']}
                emptyTitle="Archive Visual 01"
                emptySubtitle="Upload image in Admin"
                theme="light"
                aspectClass="aspect-[4/3] sm:aspect-[16/10]"
                containerClassName="rounded-none border-x-0"
                sizes="50vw"
              />
              <UploadableMediaCard
                slotId="introducing-archive-image-2"
                assignment={assignments['introducing-archive-image-2']}
                emptyTitle="Archive Visual 02"
                emptySubtitle="Upload image in Admin"
                theme="light"
                aspectClass="aspect-[4/3] sm:aspect-[16/10]"
                containerClassName="rounded-none border-x-0"
                sizes="50vw"
              />
            </div>
          </div>
        )}

        {!hidden.has('cta') && (
          <div className="mx-auto max-w-4xl px-4 sm:px-8 lg:px-10 mt-8 sm:mt-10 flex flex-col items-center text-center gap-3.5">
            <a
              id="introducing-whatsapp-cta"
              href={whatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-palette-cta="true"
              className="inline-flex items-center justify-center gap-2 min-h-[54px] rounded-xl bg-[#101323] px-7 py-3.5 text-sm sm:text-base font-extrabold tracking-wide text-[#C8F542] hover:bg-[#1B2038] transition-colors cursor-pointer whitespace-nowrap shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#101323]"
            >
              <span>{copy.ctaLabel}</span>
              <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </a>
            <p className="text-xs sm:text-sm text-[#555555] font-medium">
              {copy.subtext}
            </p>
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
