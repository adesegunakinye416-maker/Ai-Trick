import React, { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { HeroOfferPresentation } from '../utils/heroOffer';
import {
  resolveLandingCopy,
  type ResolvedLandingCopy,
} from '../utils/landingCopy';
import {
  getBuiltInSectionStyling,
  type PageSectionConfig,
} from '../utils/pageBuilder';
import { EditorialHeadline } from './EditorialSalesText';
import { PRICING_EDITORIAL_PRESET } from '../utils/editorialPresets';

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

interface RevealProps {
  children: React.ReactNode;
  delayMs?: number;
  className?: string;
}

const PricingRevealBlock: React.FC<RevealProps> = ({
  children,
  delayMs = 0,
  className = '',
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setVisible(true);
      return;
    }

    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const rect = node.getBoundingClientRect();
    if (rect.top < window.innerHeight + 80 && rect.bottom > -80) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.unobserve(entry.target);
          }
        });
      },
      {
        threshold: 0.01,
        rootMargin: '80px 0px 80px 0px',
      }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      data-revealed={visible ? 'true' : 'false'}
      style={{ transitionDelay: visible ? `${delayMs}ms` : '0ms' }}
      className={`solution-reveal ${
        visible ? 'solution-reveal-visible' : ''
      } ${className}`}
    >
      {children}
    </div>
  );
};

export const PricingSection: React.FC<PricingSectionProps> = React.memo(({
  offer,
  onInitiateCheckout,
  copy = DEFAULT_PRICING_COPY,
  sectionConfig,
  topBlocks,
  bottomBlocks,
}) => {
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
      className={`scroll-mt-16 sm:scroll-mt-20 py-16 sm:py-24 lg:py-28 bg-[#101114] text-white border-b border-white/10 ${paddingClass}`}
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
              className="text-xs font-mono-num font-semibold uppercase tracking-[0.2em] text-[#C8F542]"
            >
              {offer.offerBadgeLabel}
            </p>

            <EditorialHeadline
              text={
                offer.isRecoveryActive
                  ? 'YOUR LAST CHANCE IS HERE!'
                  : copy.headline
              }
              emphasisRules={
                offer.isRecoveryActive
                  ? [
                      {
                        phrase: 'LAST CHANCE',
                        emphasis: 'underline-accent',
                      },
                    ]
                  : PRICING_EDITORIAL_PRESET.headlineEmphasis
              }
              theme="dark"
              scale="section"
              align="center"
            />

            <p className="text-[16px] sm:text-lg text-[#C8D0E4] leading-[1.62] text-balance">
              {copy.introLead}{' '}
              {offer.isPurchased ? (
                <>
                  Your membership payment (
                  <span className="tabular-nums font-bold text-white">
                    {offer.formattedActivePrice}
                  </span>
                  ) has been verified.
                </>
              ) : offer.isExpired ? (
                <>
                  Regular membership access is{' '}
                  <span className="tabular-nums font-bold text-white">
                    {offer.formattedActivePrice}
                  </span>{' '}
                  for a single one-time payment with no recurring renewal.
                </>
              ) : offer.isRecoveryActive ? (
                <>
                  Your one-time introductory offer is active again at{' '}
                  <span className="tabular-nums font-bold text-[#C8F542]">
                    {offer.formattedActivePrice}
                  </span>{' '}
                  before the regular price of{' '}
                  <span className="tabular-nums font-semibold text-white">
                    {offer.formattedFuturePrice}
                  </span>{' '}
                  applies permanently.
                </>
              ) : (
                <>
                  Right now, you can join for{' '}
                  <span className="tabular-nums font-bold text-[#C8F542]">
                    just {offer.formattedActivePrice}
                  </span>{' '}
                  before the membership price increases to{' '}
                  <span className="tabular-nums font-semibold text-white underline decoration-white/75 underline-offset-[5px]">
                    {offer.formattedFuturePrice}
                  </span>
                  .
                </>
              )}
            </p>
          </div>
        )}

        {/* 2. FEATURED PRICING CARD — Visual Centerpiece (Zero-Latency Visibility) */}
        {!hidden.has('offerCard') && (
          <div className="mt-8 sm:mt-12">
            <div
              id="featured-pricing-card"
              className="relative overflow-hidden rounded-[22px] bg-[#202127] border border-white/15 p-5 sm:p-9 lg:p-12 shadow-[0_24px_64px_rgba(0,0,0,0.48)]"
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
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-mono-num font-bold uppercase tracking-[0.18em] text-[#C8F542]">
                      {offer.offerBadgeLabel}
                    </p>
                    <span className="text-xs text-[#A5A5A5]">
                      {copy.cardTopTag}
                    </span>
                  </div>

                  {/* Dominant Price Lockup */}
                  <div className="mt-5 sm:mt-6 flex flex-wrap items-end gap-x-6 gap-y-2.5">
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
                        <p className="mt-1.5 text-xs text-[#A5A5A5]">
                          {offer.regularPriceLine || copy.futurePriceLabel}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Savings / Status Notice */}
                  <div className="mt-4 sm:mt-5">
                    {offer.isPurchased ? (
                      <p
                        id="pricing-purchased-message"
                        className="text-sm sm:text-base font-bold text-[#C8F542] leading-snug"
                      >
                        {offer.statusSubheadline ||
                          'Your membership payment has been verified.'}
                      </p>
                    ) : offer.isRecoveryActive ? (
                      <p
                        id="pricing-recovery-message"
                        className="text-sm sm:text-base font-bold text-[#C8F542] leading-snug"
                      >
                        YOUR LAST CHANCE IS HERE! Your one-time introductory offer is active again.
                      </p>
                    ) : !offer.isExpired && savingsCopy ? (
                      <p
                        id="pricing-savings-message"
                        className="text-sm sm:text-base font-bold text-[#C8F542] leading-snug"
                      >
                        {savingsCopy}
                      </p>
                    ) : (
                      <p
                        id="pricing-expired-message"
                        className="text-sm sm:text-base font-medium text-[#A5A5A5] leading-snug"
                      >
                        {offer.countdownExplanatoryCopy}
                      </p>
                    )}
                  </div>

                  {/* 4 Key Membership Guarantees / Terms */}
                  <ul className="mt-6 pt-6 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 sm:gap-y-3.5">
                    {copy.highlights.map((item, idx) => (
                      <li
                        key={`${idx}-${item}`}
                        className="flex items-start gap-2.5 text-sm text-white/90 leading-snug"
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

              {/* Right Column: Clean Direct Membership Access & Primary Conversion CTA */}
              <div className="lg:col-span-5 flex flex-col justify-center border-t border-white/10 pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-10">
                <div>
                  <p className="text-xs font-mono-num font-bold uppercase tracking-[0.16em] text-white">
                    {offer.isPurchased
                      ? 'MEMBERSHIP CONFIRMED'
                      : 'DIRECT MEMBERSHIP ACCESS'}
                  </p>
                  <p className="mt-2.5 text-sm text-[#A5A5A5] leading-relaxed">
                    {offer.isPurchased
                      ? offer.countdownExplanatoryCopy
                      : 'Complete your one-time payment via WhatsApp to receive your private Telegram invite instructions.'}
                  </p>
                </div>

                <div className="mt-6 lg:mt-7">
                  <a
                    id="pricing-card-whatsapp-cta"
                    href={offer.whatsAppUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => {
                      if (onInitiateCheckout && !offer.isPurchased) {
                        e.preventDefault();
                        onInitiateCheckout('pricing-card');
                      }
                    }}
                    className="inline-flex w-full items-center justify-center min-h-[56px] rounded-xl bg-[#C8F542] px-6 py-4 text-sm sm:text-base font-extrabold tracking-wide text-[#101114] hover:bg-[#d4f862] active:scale-[0.99] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F542] focus-visible:ring-offset-2 focus-visible:ring-offset-[#202127] cursor-pointer whitespace-nowrap"
                  >
                    <span>{offer.ctaButtonText}</span>
                  </a>

                  <p className="mt-3 text-center text-xs text-[#A5A5A5]">
                    <span className="tabular-nums font-semibold text-white">
                      {offer.formattedActivePrice}
                    </span>{' '}
                    {copy.belowCtaNote}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
        )}

        {/* 3. HOW TO JOIN (Unified 3-Step Payment & Access Sequence) */}
        {!hidden.has('joinSteps') && (
          <div
            id="pricing-how-to-join"
            className="scroll-mt-24 mt-14 sm:mt-20 pt-10 sm:pt-12 border-t border-white/10"
          >
            <PricingRevealBlock className="max-w-2xl">
              <p className="text-xs font-mono-num font-semibold uppercase tracking-[0.18em] text-[#C8F542]">
                {copy.stepsEyebrow}
              </p>
              <h3 className="mt-3 text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-white leading-[1.18]">
                {copy.stepsHeading}
              </h3>
            </PricingRevealBlock>

            <PricingRevealBlock delayMs={60} className="mt-8">
              <ol className="rounded-[20px] bg-[#16171D] border border-white/10 grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-white/10">
                {copy.steps.map((step) => {
                  const resolvedDescription = step.description.replace(
                    /\{PRICE\}/g,
                    offer.formattedActivePrice
                  );
                  return (
                    <li
                      key={step.id}
                      className="p-6 sm:p-7 flex flex-col justify-start"
                    >
                      <span className="font-mono-num text-xs font-bold uppercase tracking-[0.18em] text-[#A5A5A5]">
                        {step.stepLabel}
                      </span>
                      <h4 className="mt-3 text-lg font-extrabold text-white leading-snug">
                        {step.title}
                      </h4>
                      <p className="mt-2 text-sm text-[#A5A5A5] leading-relaxed">
                        {resolvedDescription}
                      </p>
                    </li>
                  );
                })}
              </ol>
            </PricingRevealBlock>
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

PricingSection.displayName = 'PricingSection';
export default PricingSection;
