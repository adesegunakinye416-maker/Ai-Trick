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
import { useOptionalVisualEditor } from '../context/VisualEditorContext';
import { PricingBenefitItem } from '../data/landingContent';
import {
  DEFAULT_HERO_OFFER_CONFIG,
  HeroOfferPresentation,
  resolveHeroOfferPresentation,
} from '../utils/heroOffer';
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
import { BENEFITS_EDITORIAL_PRESET } from '../utils/editorialPresets';
import { EditableRichText } from './visual-editor/EditableRichText';

export interface WhatMembersReceiveSectionProps {
  copy?: ResolvedLandingCopy['pricing'];
  sectionConfig?: PageSectionConfig;
  topBlocks?: React.ReactNode;
  bottomBlocks?: React.ReactNode;
  whatsAppUrl?: string;
  offer?: HeroOfferPresentation;
  deadlineMs?: number | null;
  serverClockOffsetMs?: number;
  onOpenRecoveryModal?: () => void;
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
    whatsAppUrl = '#pricing-and-offer',
    offer,
    deadlineMs = null,
    serverClockOffsetMs = 0,
    onOpenRecoveryModal,
  }) => {
    const ve = useOptionalVisualEditor();
    const isActivelyEditing = Boolean(ve?.isActivelyEditing);
    const resolvedOffer =
      offer ||
      resolveHeroOfferPresentation(DEFAULT_HERO_OFFER_CONFIG, Date.now(), null);
    const { hidden, isPaletteCustom, paletteStyle, paddingClass } =
      getBuiltInSectionStyling(sectionConfig);
    const visibleBenefits = copy.benefitsItems.filter(
      (benefit) =>
        isActivelyEditing ||
        benefit.title.trim().length > 0 ||
        benefit.description.trim().length > 0
    );
    const hasTelegramEyebrow =
      isActivelyEditing || copy.telegramEyebrow.trim().length > 0;
    const hasTelegramLeft =
      hasTelegramEyebrow ||
      copy.telegramHeading.trim().length > 0 ||
      copy.telegramDescription.trim().length > 0;
    const visibleTelegramHighlights = copy.telegramHighlights
      .map((item, idx) => ({ item, idx }))
      .filter(({ item }) => isActivelyEditing || item.trim().length > 0);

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
              kicker={copy.benefitsEyebrow}
              headline={copy.benefitsHeading}
              headlineEmphasis={BENEFITS_EDITORIAL_PRESET.headlineEmphasis}
              theme="dark"
              scale="section"
              align="center"
              idPrefix="benefits-intro"
              editableFields={{
                kickerKey: 'pricing_benefits_eyebrow',
                headlineKey: 'pricing_benefits_heading',
                sectionId: sectionConfig?.sectionId || 'what-members-receive',
              }}
            />
          )}

          <InlineBlocksAnchor
            section={sectionConfig}
            afterElementId="what-members-receive-intro-end"
            whatsAppUrl={whatsAppUrl}
            offer={resolvedOffer}
            deadlineMs={deadlineMs}
            serverClockOffsetMs={serverClockOffsetMs}
            onOpenRecoveryModal={onOpenRecoveryModal}
          />

          {!hidden.has('benefits') && visibleBenefits.length > 0 && (
            <div className="mt-10 border-t border-white/10 grid grid-cols-1 md:grid-cols-2">
              {visibleBenefits.map((benefit, index) => {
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
                          <div className="min-w-0 flex-1">
                            <EditableRichText
                              fieldKey={`pricing_benefit_${benefit.number}_title`}
                              value={benefit.title}
                              as="h3"
                              label={`Benefit ${benefit.number} Title`}
                              multiline={false}
                              className="text-base sm:text-[17px] font-extrabold text-white leading-snug"
                            />
                          </div>
                        </div>
                        <EditableRichText
                          fieldKey={`pricing_benefit_${benefit.number}_description`}
                          value={benefit.description}
                          as="p"
                          label={`Benefit ${benefit.number} Description`}
                          className="mt-2 text-sm sm:text-[15px] text-[#A5A5A5] leading-relaxed"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <InlineBlocksAnchor
            section={sectionConfig}
            afterElementId="what-members-receive-after-benefits"
            whatsAppUrl={whatsAppUrl}
            offer={resolvedOffer}
            deadlineMs={deadlineMs}
            serverClockOffsetMs={serverClockOffsetMs}
            onOpenRecoveryModal={onOpenRecoveryModal}
          />

          {/* Telegram Delivery Architecture Panel */}
          {!hidden.has('telegramPanel') &&
            (hasTelegramLeft || visibleTelegramHighlights.length > 0) && (
              <div
                id="telegram-delivery-reassurance"
                className="mt-14 sm:mt-16 rounded-[20px] bg-[#16171D] border border-white/10 p-6 sm:p-9 lg:p-11"
              >
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-12 items-start">
                  {hasTelegramLeft && (
                    <div
                      className={
                        visibleTelegramHighlights.length > 0
                          ? 'lg:col-span-7'
                          : 'lg:col-span-12'
                      }
                    >
                      {hasTelegramEyebrow && (
                        <div className="flex items-center gap-2 text-xs font-mono-num font-semibold uppercase tracking-[0.18em] text-[#C8F542]">
                          <Send
                            className="w-3.5 h-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <EditableRichText
                            fieldKey="pricing_telegram_eyebrow"
                            value={copy.telegramEyebrow}
                            as="span"
                            label="Telegram Delivery Eyebrow"
                            multiline={false}
                          />
                        </div>
                      )}

                      <EditableRichText
                        fieldKey="pricing_telegram_heading"
                        value={copy.telegramHeading}
                        as="h3"
                        label="Telegram Delivery Heading"
                        className="mt-3 text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-white leading-[1.18]"
                      />

                      <EditableRichText
                        fieldKey="pricing_telegram_description"
                        value={copy.telegramDescription}
                        as="p"
                        label="Telegram Delivery Description"
                        className="mt-3.5 text-sm sm:text-[15px] text-[#A5A5A5] leading-relaxed"
                      />
                    </div>
                  )}

                  {visibleTelegramHighlights.length > 0 && (
                    <div
                      className={
                        hasTelegramLeft
                          ? 'lg:col-span-5 border-t border-white/10 pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-10'
                          : 'lg:col-span-12'
                      }
                    >
                      <ul className="divide-y divide-white/10">
                        {visibleTelegramHighlights.map(({ item, idx }) => (
                          <li
                            key={`tg-hl-${idx}`}
                            className="py-3 first:pt-0 last:pb-0 flex items-start gap-3 text-sm text-white/90 leading-snug"
                          >
                            <Check
                              className="w-4 h-4 text-[#C8F542] shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <div className="min-w-0 flex-1">
                              <EditableRichText
                                fieldKey={`pricing_telegram_highlight_${idx + 1}`}
                                value={item}
                                as="span"
                                label={`Telegram Reassurance Bullet ${idx + 1}`}
                                multiline={false}
                              />
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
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

