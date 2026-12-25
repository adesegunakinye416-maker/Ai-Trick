import React from 'react';
import { Check } from 'lucide-react';
import { useOptionalVisualEditor } from '../context/VisualEditorContext';
import { tokenizeEditorialEmphasis } from '../utils/editorialTypography';
import { HeroOfferPresentation } from '../utils/heroOffer';
import {
  resolveLandingCopy,
  type ResolvedLandingCopy,
} from '../utils/landingCopy';
import {
  getBuiltInSectionStyling,
  type PageSectionConfig,
} from '../utils/pageBuilder';
import { InlineBlocksAnchor } from './DynamicBlocksRenderer';
import { EditorialHeadline, EditorialInlineText } from './EditorialSalesText';
import { PRICING_EDITORIAL_PRESET } from '../utils/editorialPresets';
import { EditableRichText } from './visual-editor/EditableRichText';

export interface PricingSectionProps {
  offer: HeroOfferPresentation;
  deadlineMs?: number | null;
  serverClockOffsetMs?: number;
  onInitiateCheckout?: (source: string) => void;
  onOpenRecoveryModal?: () => void;
  copy?: ResolvedLandingCopy['pricing'];
  sectionConfig?: PageSectionConfig;
  topBlocks?: React.ReactNode;
  bottomBlocks?: React.ReactNode;
}

const DEFAULT_PRICING_COPY = resolveLandingCopy().pricing;

export const PricingSection: React.FC<PricingSectionProps> = React.memo(({
  offer,
  deadlineMs = null,
  serverClockOffsetMs = 0,
  onInitiateCheckout,
  onOpenRecoveryModal,
  copy = DEFAULT_PRICING_COPY,
  sectionConfig,
  topBlocks,
  bottomBlocks,
}) => {
  const ve = useOptionalVisualEditor();
  const isActivelyEditing = Boolean(ve?.isActivelyEditing);
  const { hidden, isPaletteCustom, paletteStyle, paddingClass } =
    getBuiltInSectionStyling(sectionConfig);
  const savingsPercent =
    !offer.isExpired && !offer.isPurchased && offer.futurePrice > 0 && offer.savingsAmount > 0
      ? Math.round((offer.savingsAmount / offer.futurePrice) * 100)
      : null;

  const savingsCopy = offer.formattedSavingsAmount
    ? copy.savingsTemplate.replace(
        /\{SAVINGS\}/g,
        savingsPercent
          ? `${offer.formattedSavingsAmount} (${savingsPercent}% off)`
          : offer.formattedSavingsAmount
      )
    : null;

  return (
    <section
      id="pricing-and-offer"
      data-section-id="pricing-and-offer"
      data-offer-state={offer.offerState}
      data-offer-expired={offer.isExpired ? 'true' : 'false'}
      data-palette-custom={isPaletteCustom ? 'true' : undefined}
      style={paletteStyle as React.CSSProperties | undefined}
      className={`scroll-mt-16 sm:scroll-mt-20 py-16 sm:py-24 lg:py-28 bg-[#DDE0DC] text-[#121315] border-b border-[#121315]/15 ${paddingClass}`}
    >
      {topBlocks && (
        <div className="mx-auto max-w-6xl px-4 sm:px-8 lg:px-10 mb-8 sm:mb-10">
          {topBlocks}
        </div>
      )}
      <div className="mx-auto max-w-6xl px-4 sm:px-8 lg:px-10">
        {/* 1. OFFER INTRODUCTION (Immediate zero-latency render) */}
        {!hidden.has('header') && (
          <div className="mx-auto max-w-2xl text-center space-y-4">
            <p
              data-palette-accent="true"
              className="text-xs font-mono-num font-bold uppercase tracking-[0.2em] text-[#285200]"
            >
              {offer.offerBadgeLabel}
            </p>

            {offer.isRecoveryActive && !isActivelyEditing ? (
              <EditorialHeadline
                text="YOUR LAST CHANCE IS HERE!"
                emphasisRules={[
                  {
                    phrase: 'LAST CHANCE',
                    emphasis: 'underline-accent',
                  },
                ]}
                theme="light"
                scale="section"
                align="center"
              />
            ) : (
              <EditableRichText
                fieldKey="pricing_headline"
                value={copy.headline}
                as="h2"
                label="Pricing Section Headline"
                accentClassName="text-[#285200]"
                className="font-extrabold tracking-[-0.02em] text-balance text-[26px] sm:text-4xl lg:text-[42px] leading-[1.12] text-[#121315] text-center mx-auto"
                renderReadContent={(txt, defaultNode) => {
                  if (/[*_={]/.test(txt) || ve?.activeTextStyles.pricing_headline) {
                    return defaultNode;
                  }
                  return (
                    <EditorialInlineText
                      segments={tokenizeEditorialEmphasis(
                        txt,
                        PRICING_EDITORIAL_PRESET.headlineEmphasis
                      )}
                      theme="light"
                    />
                  );
                }}
              />
            )}

            <div
              data-pricing-intro-copy="true"
              className={`pricing-light-ash-accent text-[16px] sm:text-lg text-[#121315] leading-[1.62] text-balance ${
                /^#f{3,6}$/i.test(
                  (ve?.activeTextStyles.pricing_intro_lead?.color || '').trim()
                )
                  ? '[&>*]:!text-[#121315]'
                  : ''
              }`}
            >
              <EditableRichText
                fieldKey="pricing_intro_lead"
                value={copy.introLead}
                as="span"
                label="Pricing Intro Lead Sentence"
              />
            </div>
          </div>
        )}

        {/* 2. FEATURED PRICING CARD — Visual Centerpiece (Zero-Latency Visibility) */}
        {!hidden.has('offerCard') && (
          <div className="mt-8 sm:mt-12">
            <div
              id="featured-pricing-card"
              className="relative overflow-hidden rounded-[22px] bg-[#202127] text-white border border-[#151515]/15 p-5 sm:p-9 lg:p-12 shadow-[0_20px_50px_rgba(16,17,20,0.2)]"
            >
            {/* Signature crisp top electric-lime hairline edge */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] ${
                offer.isExpired ? 'bg-red-500' : 'bg-[#C8F542]'
              }`}
            />

            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-stretch">
              {/* Left Column: Dominant Price Anchor, Future Price Comparison, Savings & Payment Terms */}
              <div className="lg:col-span-7 flex flex-col justify-between">
                <div>
                  {(isActivelyEditing || copy.cardTopTag.trim().length > 0) && (
                    <div className="mb-4 flex flex-wrap items-center justify-end gap-2">
                      <EditableRichText
                        fieldKey="pricing_card_top_tag"
                        value={copy.cardTopTag}
                        as="span"
                        label="Pricing Card Top Tag"
                        multiline={false}
                        className="text-xs text-[#A5A5A5]"
                      />
                    </div>
                  )}

                  {/* Dominant Price Lockup */}
                  <div className="flex flex-wrap items-end gap-x-6 gap-y-2.5">
                    <div>
                      <p className="text-xs font-medium text-[#A5A5A5]">
                        {offer.isPurchased
                          ? 'Confirmed One-Time Payment'
                          : offer.isRecoveryActive
                            ? 'One-Time Recovery Price'
                            : offer.isExpired
                              ? 'Regular Membership Price'
                              : 'Introductory Membership Price'}
                      </p>
                      <p
                        id="pricing-active-price"
                        className="mt-1.5 text-[52px] sm:text-6xl lg:text-[72px] font-extrabold tracking-[-0.035em] tabular-nums text-white leading-[0.95]"
                      >
                        {offer.formattedActivePrice}
                      </p>
                    </div>

                    {offer.showReferencePrice && (
                      <div className="pb-1">
                        <p
                          id="pricing-future-price"
                          className="text-2xl sm:text-[28px] font-bold tabular-nums text-[#8F93A0] line-through decoration-[#8F93A0]/85 decoration-2 leading-none"
                        >
                          {offer.formattedFuturePrice}
                        </p>
                        {offer.regularPriceLine && !isActivelyEditing ? (
                          <p className="mt-1.5 text-xs text-[#A5A5A5]">
                            {offer.regularPriceLine}
                          </p>
                        ) : (
                          <EditableRichText
                            fieldKey="pricing_card_future_label"
                            value={copy.futurePriceLabel}
                            as="p"
                            label="Regular Price Label"
                            multiline={false}
                            className="mt-1.5 text-xs text-[#A5A5A5]"
                          />
                        )}
                      </div>
                    )}
                  </div>

                  {/* Savings / Status Notice */}
                  {(offer.isPurchased ||
                    offer.isRecoveryActive ||
                    offer.isExpired ||
                    isActivelyEditing ||
                    Boolean(savingsCopy && savingsCopy.trim().length > 0)) && (
                    <div className="mt-4 sm:mt-5">
                      {offer.isPurchased && !isActivelyEditing ? (
                        <p
                          id="pricing-purchased-message"
                          className="text-sm sm:text-base font-bold text-[#C8F542] leading-snug"
                        >
                          {offer.statusSubheadline ||
                            'Your membership payment has been verified.'}
                        </p>
                      ) : offer.isRecoveryActive && !isActivelyEditing ? (
                        <p
                          id="pricing-recovery-message"
                          className="text-sm sm:text-base font-bold text-[#C8F542] leading-snug"
                        >
                          YOUR LAST CHANCE IS HERE! Your one-time introductory offer is active again.
                        </p>
                      ) : isActivelyEditing ? (
                        <EditableRichText
                          fieldKey="pricing_card_savings_template"
                          value={copy.savingsTemplate}
                          as="p"
                          label="Savings Notice Template (use {SAVINGS})"
                          multiline={false}
                          className="text-sm sm:text-base font-bold text-[#C8F542] leading-snug"
                        />
                      ) : !offer.isExpired && savingsCopy && savingsCopy.trim().length > 0 ? (
                        <EditableRichText
                          fieldKey="pricing_card_savings_template"
                          value={savingsCopy}
                          as="p"
                          multiline={false}
                          className="text-sm sm:text-base font-bold text-[#C8F542] leading-snug"
                        />
                      ) : offer.isExpired ? (
                        <p
                          id="pricing-expired-message"
                          className="text-sm sm:text-base font-medium text-[#A5A5A5] leading-snug"
                        >
                          {offer.countdownExplanatoryCopy}
                        </p>
                      ) : null}
                    </div>
                  )}

                  {/* 4 Key Membership Guarantees / Terms */}
                  {(() => {
                    const visibleHighlights = copy.highlights
                      .map((item, idx) => ({ item, idx }))
                      .filter(
                        ({ item }) =>
                          isActivelyEditing || item.trim().length > 0
                      );
                    if (visibleHighlights.length === 0) return null;
                    return (
                      <ul className="mt-6 pt-6 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 sm:gap-y-3.5">
                        {visibleHighlights.map(({ item, idx }) => (
                          <li
                            key={`highlight-${idx}`}
                            className="flex items-start gap-2.5 text-sm text-white/90 leading-snug"
                          >
                            <Check
                              className="w-4 h-4 text-[#C8F542] shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <div className="min-w-0 flex-1">
                              <EditableRichText
                                fieldKey={`pricing_card_highlight_${idx + 1}`}
                                value={item}
                                as="span"
                                label={`Guarantee Bullet ${idx + 1}`}
                                multiline={false}
                              />
                            </div>
                          </li>
                        ))}
                      </ul>
                    );
                  })()}
                </div>
              </div>

              {/* Right Column: Primary Conversion CTA */}
              <div className="lg:col-span-5 flex flex-col justify-center border-t border-white/10 pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-10">
                <div>
                  <a
                    id="pricing-card-whatsapp-cta"
                    href={offer.whatsAppUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => {
                      if (isActivelyEditing) {
                        e.preventDefault();
                        return;
                      }
                      if (onInitiateCheckout && !offer.isPurchased) {
                        e.preventDefault();
                        onInitiateCheckout('pricing-card');
                      }
                    }}
                    className="inline-flex w-full items-center justify-center min-h-[56px] rounded-xl bg-[#C8F542] px-6 py-4 text-sm sm:text-base font-extrabold tracking-wide text-[#101114] hover:bg-[#d4f862] active:scale-[0.99] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F542] focus-visible:ring-offset-2 focus-visible:ring-offset-[#202127] cursor-pointer whitespace-nowrap"
                  >
                    <span>{offer.ctaButtonText}</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
        )}

        <InlineBlocksAnchor
          section={sectionConfig}
          afterElementId="pricing-after-card"
          whatsAppUrl={offer.whatsAppUrl}
          offer={offer}
          deadlineMs={deadlineMs}
          serverClockOffsetMs={serverClockOffsetMs}
          onOpenRecoveryModal={onOpenRecoveryModal}
        />
      </div>
      {bottomBlocks && (
        <div className="mx-auto max-w-6xl px-4 sm:px-8 lg:px-10 mt-10 sm:mt-12">
          {bottomBlocks}
        </div>
      )}
    </section>
  );
});

PricingSection.displayName = 'PricingSection';
export default PricingSection;

