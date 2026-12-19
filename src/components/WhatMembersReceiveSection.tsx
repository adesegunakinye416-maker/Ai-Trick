import React from 'react';
import {
  Check,
  Clapperboard,
  Compass,
  Film,
  Image as ImageIcon,
  Megaphone,
  Send,
  SlidersHorizontal,
} from 'lucide-react';
import { PricingBenefitItem } from '../data/landingContent';
import {
  resolveLandingCopy,
  type ResolvedLandingCopy,
} from '../utils/landingCopy';
import {
  getBuiltInSectionStyling,
  type PageSectionConfig,
} from '../utils/pageBuilder';
import { EditorialSalesText } from './EditorialSalesText';
import { BENEFITS_EDITORIAL_PRESET } from '../utils/editorialPresets';

export interface WhatMembersReceiveSectionProps {
  copy?: ResolvedLandingCopy['pricing'];
  sectionConfig?: PageSectionConfig;
  topBlocks?: React.ReactNode;
  bottomBlocks?: React.ReactNode;
}

const DEFAULT_PRICING_COPY = resolveLandingCopy().pricing;

function renderBenefitIcon(iconKey: PricingBenefitItem['iconKey']) {
  const cls =
    'w-[18px] h-[18px] text-[#9BA3B8] group-hover:text-[#C8F542] transition-colors duration-200 shrink-0';
  switch (iconKey) {
    case 'video':
      return <Film className={cls} aria-hidden="true" />;
    case 'image':
      return <ImageIcon className={cls} aria-hidden="true" />;
    case 'animation':
      return <Clapperboard className={cls} aria-hidden="true" />;
    case 'advertisement':
      return <Megaphone className={cls} aria-hidden="true" />;
    case 'prompting':
      return <SlidersHorizontal className={cls} aria-hidden="true" />;
    case 'discoveries':
    default:
      return <Compass className={cls} aria-hidden="true" />;
  }
}

export const WhatMembersReceiveSection: React.FC<WhatMembersReceiveSectionProps> =
  React.memo(({
    copy = DEFAULT_PRICING_COPY,
    sectionConfig,
    topBlocks,
    bottomBlocks,
  }) => {
    const { hidden, isPaletteCustom, paletteStyle, paddingClass } =
      getBuiltInSectionStyling(sectionConfig);

    return (
      <section
        id="what-members-receive"
        data-section-id="what-members-receive"
        data-palette-custom={isPaletteCustom ? 'true' : undefined}
        style={paletteStyle as React.CSSProperties | undefined}
        className={`scroll-mt-16 sm:scroll-mt-20 py-16 sm:py-24 lg:py-28 bg-[#0C0E1B] text-white border-b border-white/10 ${paddingClass}`}
      >
        {topBlocks && (
          <div className="mx-auto max-w-6xl px-4 sm:px-8 lg:px-10 mb-8 sm:mb-10">
            {topBlocks}
          </div>
        )}
        <div className="mx-auto max-w-6xl px-4 sm:px-8 lg:px-10">
          {!hidden.has('header') && (
            <EditorialSalesText
              kicker={`10 · ${copy.benefitsEyebrow}`}
              headline={copy.benefitsHeading}
              headlineEmphasis={BENEFITS_EDITORIAL_PRESET.headlineEmphasis}
              theme="dark"
              scale="section"
              align="center"
              idPrefix="benefits-intro"
            />
          )}

          {!hidden.has('benefits') && (
            <div className="mt-10 border-t border-white/10 grid grid-cols-1 md:grid-cols-2">
              {copy.benefitsItems.map((benefit, index) => {
                const isLeftColumn = index % 2 === 0;
                return (
                  <div
                    key={benefit.id}
                    className={`group py-6 sm:py-7 border-b border-white/10 transition-colors duration-150 ${
                      isLeftColumn
                        ? 'md:pr-10 md:border-r md:border-white/10'
                        : 'md:pl-10'
                    }`}
                  >
                    <div className="flex items-start gap-3.5">
                      <span className="font-mono-num text-xs font-bold text-[#A5A5A5] group-hover:text-[#C8F542] transition-colors pt-1 shrink-0">
                        {benefit.number}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2.5">
                          {renderBenefitIcon(benefit.iconKey)}
                          <h3 className="text-base sm:text-[17px] font-extrabold text-white leading-snug">
                            {benefit.title}
                          </h3>
                        </div>
                        <p className="mt-2 text-sm sm:text-[15px] text-[#A5A5A5] leading-relaxed">
                          {benefit.description}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Telegram Delivery Architecture Panel */}
          {!hidden.has('telegramPanel') && (
            <div
              id="telegram-delivery-reassurance"
              className="mt-14 sm:mt-16 rounded-[20px] bg-[#16171D] border border-white/10 p-6 sm:p-9 lg:p-11"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-12 items-start">
                <div className="lg:col-span-7">
                  <div className="flex items-center gap-2 text-xs font-mono-num font-semibold uppercase tracking-[0.18em] text-[#C8F542]">
                    <Send className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{copy.telegramEyebrow}</span>
                  </div>

                  <h3 className="mt-3 text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-white leading-[1.18]">
                    {copy.telegramHeading}
                  </h3>

                  <p className="mt-3.5 text-sm sm:text-[15px] text-[#A5A5A5] leading-relaxed">
                    {copy.telegramDescription}
                  </p>
                </div>

                <div className="lg:col-span-5 border-t border-white/10 pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-10">
                  <ul className="divide-y divide-white/10">
                    {copy.telegramHighlights.map((item, idx) => (
                      <li
                        key={`${idx}-${item}`}
                        className="py-3 first:pt-0 last:pb-0 flex items-start gap-3 text-sm text-white/90 leading-snug"
                      >
                        <Check
                          className="w-4 h-4 text-[#C8F542] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
        {bottomBlocks && (
          <div className="mx-auto max-w-6xl px-4 sm:px-8 lg:px-10 mt-10 sm:mt-12">
            {bottomBlocks}
          </div>
        )}
      </section>
    );
  });

WhatMembersReceiveSection.displayName = 'WhatMembersReceiveSection';
export default WhatMembersReceiveSection;
