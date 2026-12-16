import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Clapperboard,
  Clock,
  Compass,
  Film,
  Image as ImageIcon,
  Megaphone,
  Send,
  SlidersHorizontal,
} from 'lucide-react';
import { PricingBenefitItem } from '../data/landingContent';
import { HeroOfferPresentation } from '../utils/heroOffer';
import {
  resolveLandingCopy,
  type ResolvedLandingCopy,
} from '../utils/landingCopy';
import { OfferCountdownGrid } from './OfferCountdownGrid';

export interface PricingSectionProps {
  offer: HeroOfferPresentation;
  deadlineMs?: number | null;
  serverClockOffsetMs?: number;
  onInitiateCheckout?: (source: string) => void;
  onOpenRecoveryModal?: () => void;
  copy?: ResolvedLandingCopy['pricing'];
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

export const PricingSection: React.FC<PricingSectionProps> = React.memo(({
  offer,
  deadlineMs = null,
  serverClockOffsetMs = 0,
  onInitiateCheckout,
  onOpenRecoveryModal,
  copy = DEFAULT_PRICING_COPY,
}) => {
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

  const belowCtaLine = copy.finalBelowCtaTemplate.replace(
    /\{PRICE\}/g,
    offer.formattedActivePrice
  );

  return (
    <section
      id="pricing-and-offer"
      data-section-id="pricing-and-offer"
      data-offer-state={offer.offerState}
      data-offer-expired={offer.isExpired ? 'true' : 'false'}
      className="scroll-mt-16 sm:scroll-mt-20 py-16 sm:py-24 lg:py-28 bg-[#101114] text-white border-b border-white/10"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-8 lg:px-10">
        {/* 1. OFFER INTRODUCTION (Immediate zero-latency render) */}
        <div className="max-w-3xl">
          <p className="text-xs font-mono-num font-semibold uppercase tracking-[0.2em] text-[#C8F542]">
            {offer.offerBadgeLabel}
          </p>

          <h2 className="mt-3 text-[28px] sm:text-4xl lg:text-[44px] font-extrabold tracking-[-0.025em] text-white leading-[1.12]">
            {offer.isRecoveryActive
              ? 'YOUR LAST CHANCE IS HERE!'
              : copy.headline}
          </h2>

          <p className="mt-4 text-[15px] sm:text-base lg:text-[17px] text-[#A5A5A5] leading-relaxed">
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
                <span className="tabular-nums font-bold text-white">
                  just {offer.formattedActivePrice}
                </span>{' '}
                before the membership price increases to{' '}
                <span className="tabular-nums font-semibold text-white">
                  {offer.formattedFuturePrice}
                </span>
                .
              </>
            )}
          </p>
        </div>

        {/* 2. FEATURED PRICING CARD — Visual Centerpiece (Zero-Latency Visibility) */}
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

              {/* Right Column: Persisted Countdown & Primary Conversion CTA */}
              <div className="lg:col-span-5 flex flex-col justify-between border-t border-white/10 pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-10">
                <div>
                  {offer.isPurchased ? (
                    <div
                      id="pricing-countdown-panel"
                      className="rounded-xl bg-[#101114] border border-[#C8F542]/35 p-4"
                    >
                      <p className="text-xs font-mono-num font-bold uppercase tracking-[0.16em] text-[#C8F542]">
                        MEMBERSHIP CONFIRMED
                      </p>
                      <p className="mt-2 text-sm text-[#A5A5A5] leading-relaxed">
                        {offer.countdownExplanatoryCopy}
                      </p>
                    </div>
                  ) : offer.showCountdown ? (
                    <div id="pricing-countdown-panel">
                      <div className="flex items-center gap-2 text-xs font-mono-num font-bold uppercase tracking-[0.14em] text-white">
                        <Clock
                          className={`w-3.5 h-3.5 shrink-0 ${
                            offer.isExpired ? 'text-red-400' : 'text-[#C8F542]'
                          }`}
                          aria-hidden="true"
                        />
                        <span
                          id="pricing-countdown-label"
                          className={offer.isExpired ? 'text-red-400' : 'text-white'}
                        >
                          {offer.countdownHeading}
                        </span>
                      </div>

                      {!offer.isExpired ? (
                        <OfferCountdownGrid
                          id="pricing-countdown-timer"
                          deadlineMs={deadlineMs}
                          serverClockOffsetMs={serverClockOffsetMs}
                          initialCountdown={offer.countdown}
                          variant="pricing"
                        />
                      ) : (
                        <div
                          id="pricing-countdown-timer"
                          data-countdown-stopped="true"
                          aria-live="polite"
                          className={`mt-3.5 rounded-xl bg-red-950/35 border border-red-500/45 px-4 py-4 text-center ${
                            offer.isInitialExpired ? 'offer-expired-pulse' : ''
                          }`}
                        >
                          <p className="font-mono-num text-sm font-extrabold uppercase tracking-[0.12em] text-red-400">
                            {offer.expiredStatusMessage}
                          </p>
                          <p className="mt-1.5 font-mono-num text-lg font-bold tracking-widest text-red-200/80">
                            00 : 00 : 00
                          </p>
                        </div>
                      )}

                      <p
                        id="pricing-countdown-consequence"
                        className="mt-3 text-xs text-[#A5A5A5] leading-relaxed"
                      >
                        {offer.countdownExplanatoryCopy}
                      </p>

                      {offer.canClaimRecovery && onOpenRecoveryModal && (
                        <button
                          type="button"
                          onClick={onOpenRecoveryModal}
                          className="mt-3 w-full rounded-xl border border-[#C8F542]/45 bg-[#C8F542]/10 px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#C8F542] hover:bg-[#C8F542]/20 transition-colors cursor-pointer"
                        >
                          Claim One-Time Last Chance ({offer.recoveryDurationMinutes}m)
                        </button>
                      )}
                    </div>
                  ) : (
                    <div>
                      <p className="text-xs font-mono-num font-bold uppercase tracking-[0.16em] text-white">
                        DIRECT MEMBERSHIP ACCESS
                      </p>
                      <p className="mt-2.5 text-sm text-[#A5A5A5] leading-relaxed">
                        Complete your one-time payment via WhatsApp to receive
                        your private Telegram invite instructions.
                      </p>
                    </div>
                  )}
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

        {/* 3. MEMBERSHIP BENEFITS (Clean 2-Column Editorial Matrix — Zero Boxed-Icon Clutter) */}
        <div
          id="pricing-benefits"
          className="scroll-mt-24 mt-16 sm:mt-24 pt-12 sm:pt-14 border-t border-white/10"
        >
          <PricingRevealBlock className="max-w-3xl">
            <p className="text-xs font-mono-num font-semibold uppercase tracking-[0.18em] text-[#C8F542]">
              {copy.benefitsEyebrow}
            </p>
            <h3 className="mt-3 text-2xl sm:text-3xl lg:text-[34px] font-extrabold tracking-[-0.02em] text-white leading-[1.15]">
              {copy.benefitsHeading}
            </h3>
          </PricingRevealBlock>

          <PricingRevealBlock
            delayMs={60}
            className="mt-9 border-t border-white/10 grid grid-cols-1 md:grid-cols-2"
          >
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
                        <h4 className="text-base sm:text-[17px] font-extrabold text-white leading-snug">
                          {benefit.title}
                        </h4>
                      </div>
                      <p className="mt-2 text-sm sm:text-[15px] text-[#A5A5A5] leading-relaxed">
                        {benefit.description}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </PricingRevealBlock>
        </div>

        {/* 4. TELEGRAM ACCESS REASSURANCE PANEL (Directly Answers Why Telegram Is Used) */}
        <PricingRevealBlock delayMs={50} className="mt-14 sm:mt-20">
          <div
            id="pricing-telegram-reassurance"
            className="scroll-mt-24 rounded-[20px] bg-[#16171D] border border-white/10 p-6 sm:p-9 lg:p-11"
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
        </PricingRevealBlock>

        {/* 5. HOW TO JOIN (Unified 3-Step Payment & Access Sequence) */}
        <div
          id="pricing-how-to-join"
          className="scroll-mt-24 mt-16 sm:mt-24 pt-12 sm:pt-14 border-t border-white/10"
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

        {/* 6. FINAL CONVERSION BAND (Quiet Architectural Close — Keeps Pricing Card as Centerpiece) */}
        <PricingRevealBlock delayMs={60} className="mt-16 sm:mt-24">
          <div
            id="pricing-final-conversion"
            className="scroll-mt-24 rounded-[22px] bg-[#16171D] border border-white/12 px-6 py-10 sm:px-12 sm:py-14 lg:px-16 text-center"
          >
            <div className="mx-auto max-w-2xl">
              <p className="text-xs font-mono-num font-semibold uppercase tracking-[0.18em] text-[#C8F542]">
                {offer.isRecoveryActive
                  ? 'LAST-CHANCE PRIVATE ACCESS'
                  : 'PRIVATE TELEGRAM MEMBERSHIP'}
              </p>

              <h3 className="mt-3 text-2xl sm:text-3xl lg:text-[36px] font-extrabold tracking-[-0.02em] text-white leading-[1.15]">
                {copy.finalHeadline}
              </h3>

              <p className="mt-4 text-sm sm:text-base lg:text-[17px] text-[#A5A5A5] leading-relaxed">
                {copy.finalDescription.replace(
                  /\{PRICE\}/g,
                  offer.formattedActivePrice
                )}
              </p>

              <div className="mt-7 flex flex-col items-center">
                <a
                  id="pricing-final-whatsapp-cta"
                  href={offer.whatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    if (onInitiateCheckout) {
                      e.preventDefault();
                      onInitiateCheckout('pricing-final');
                    }
                  }}
                  className="inline-flex w-full sm:w-auto sm:min-w-[300px] items-center justify-center min-h-[56px] rounded-xl bg-[#C8F542] px-8 py-4 text-sm sm:text-base font-extrabold tracking-wide text-[#101114] hover:bg-[#d4f862] active:scale-[0.99] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F542] focus-visible:ring-offset-2 focus-visible:ring-offset-[#16171D] cursor-pointer whitespace-nowrap"
                >
                  <span>{copy.finalCtaLabel}</span>
                </a>

                <p
                  id="pricing-final-below-cta"
                  className="mt-3.5 text-xs sm:text-sm tabular-nums text-[#A5A5A5]"
                >
                  {belowCtaLine}
                </p>
              </div>
            </div>
          </div>
        </PricingRevealBlock>
      </div>
    </section>
  );
});

PricingSection.displayName = 'PricingSection';
export default PricingSection;
