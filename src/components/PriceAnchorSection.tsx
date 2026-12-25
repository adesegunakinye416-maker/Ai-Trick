import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { useOptionalVisualEditor } from '../context/VisualEditorContext';
import {
  DEFAULT_HERO_OFFER_CONFIG,
  type HeroOfferPresentation,
  resolveHeroOfferPresentation,
} from '../utils/heroOffer';
import { resolvePriceAnchorMetrics } from '../utils/priceAnchor';

export interface PriceAnchorSectionProps {
  offer?: HeroOfferPresentation;
  whatsAppUrl: string;
}

export const PriceAnchorSection: React.FC<PriceAnchorSectionProps> = React.memo(
  ({ offer, whatsAppUrl }) => {
    const ve = useOptionalVisualEditor();
    const isActivelyEditing = Boolean(ve?.isActivelyEditing);
    const resolvedOffer =
      offer ||
      resolveHeroOfferPresentation(
        DEFAULT_HERO_OFFER_CONFIG,
        Date.now(),
        null
      );
    const metrics = resolvePriceAnchorMetrics(resolvedOffer);

    return (
      <section
        id="price-tag-anchor"
        data-section-id="price-tag-anchor"
        aria-labelledby="price-tag-anchor-heading"
        className="relative scroll-mt-16 sm:scroll-mt-20 py-16 sm:py-24 lg:py-28 bg-[#101114] text-[#F5F6F8] border-b border-white/10"
      >
        {/* Crisp top accent hairline echoing the featured offer band */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-[#C8F542]"
        />

        <div className="mx-auto max-w-6xl px-4 sm:px-8 lg:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            {/* Left: Dominant Price Contrast Lockup */}
            <div className="lg:col-span-7">
              <p className="text-xs font-mono-num font-semibold uppercase tracking-[0.22em] text-[#C8F542]">
                {metrics.eyebrow}
              </p>

              <h2
                id="price-tag-anchor-heading"
                className="mt-4 text-[28px] sm:text-4xl lg:text-[46px] font-extrabold tracking-[-0.025em] leading-[1.08] text-white text-balance"
              >
                {metrics.headline}
              </h2>

              <div className="mt-7 sm:mt-8 pt-7 border-t border-white/10">
                {metrics.showComparison && (
                  <div className="flex items-baseline gap-3">
                    <span className="text-xs font-mono-num font-semibold uppercase tracking-[0.16em] text-[#9BA3B8]">
                      Regular price
                    </span>
                    <span
                      id="price-anchor-regular"
                      className="text-2xl sm:text-[28px] font-bold tabular-nums text-[#8F93A0] line-through decoration-[#F87171] decoration-2 leading-none"
                    >
                      {metrics.formattedRegularPrice}
                    </span>
                  </div>
                )}

                <div className="mt-2 sm:mt-3 flex flex-wrap items-baseline gap-x-5 gap-y-2">
                  <span
                    id="price-anchor-active"
                    className="text-[64px] sm:text-[84px] lg:text-[98px] font-extrabold tracking-[-0.04em] tabular-nums text-[#C8F542] leading-[0.92]"
                  >
                    {metrics.formattedActivePrice}
                  </span>
                  {metrics.showComparison && metrics.formattedSavingsAmount && (
                    <span className="text-sm sm:text-base font-bold text-white tabular-nums">
                      Save {metrics.formattedSavingsAmount}
                      {metrics.savingsPercent !== null
                        ? ` · ${metrics.savingsPercent}% off`
                        : ''}
                    </span>
                  )}
                </div>

                <p className="mt-4 text-[15px] sm:text-[17px] text-[#C8D0E4] leading-relaxed max-w-[54ch]">
                  {metrics.subline}
                </p>
              </div>
            </div>

            {/* Right: No-Brainer Contrast Ledger + Single Dominant CTA */}
            <div className="lg:col-span-5 lg:border-l lg:border-white/10 lg:pl-12">
              <div className="divide-y divide-white/10 border-y border-white/10">
                {metrics.rows.map((row) => (
                  <div key={row.index} className="py-5 flex items-start gap-4">
                    <span
                      className={`font-mono-num text-xs font-bold pt-1 shrink-0 tabular-nums ${
                        row.tone === 'highlight'
                          ? 'text-[#C8F542]'
                          : 'text-[#8F93A0]'
                      }`}
                    >
                      {row.index}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm sm:text-[15px] font-extrabold leading-snug ${
                          row.tone === 'highlight'
                            ? 'text-[#C8F542]'
                            : 'text-white'
                        }`}
                      >
                        {row.label}
                      </p>
                      <p className="mt-1 text-sm text-[#A5A5A5] leading-relaxed">
                        {row.detail}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-7">
                <a
                  id="price-anchor-cta"
                  href={whatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    if (isActivelyEditing) e.preventDefault();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2.5 min-h-[56px] rounded-xl bg-[#C8F542] px-7 py-4 text-sm sm:text-[15px] font-extrabold tracking-wide text-[#101323] hover:bg-[#d4f862] active:scale-[0.99] transition-all cursor-pointer"
                >
                  <span className="tabular-nums">{metrics.ctaLabel}</span>
                  <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </a>

                <p className="mt-3 text-center text-xs text-[#9BA3B8] leading-relaxed">
                  {metrics.footnote}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }
);

PriceAnchorSection.displayName = 'PriceAnchorSection';
export default PriceAnchorSection;
