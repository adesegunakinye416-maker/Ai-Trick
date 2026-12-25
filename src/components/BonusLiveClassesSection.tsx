import React from 'react';
import { Check } from 'lucide-react';
import { BONUS_LIVE_CLASSES_COPY } from '../data/editorialOfferSections';

export const BonusLiveClassesSection: React.FC = React.memo(() => {
  return (
    <section
      id="bonus-live-classes"
      data-section-id="bonus-live-classes"
      aria-labelledby="bonus-live-classes-heading"
      className="relative scroll-mt-16 sm:scroll-mt-20 py-20 sm:py-28 lg:py-32 bg-[#0C0E1B] text-[#F5F6F8] border-b border-white/10"
    >
      {/* Crisp top accent hairline separating the bonus reveal from the offer */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-[#C8F542]"
      />

      <div className="mx-auto max-w-2xl px-5 sm:px-8">
        <h2
          id="bonus-live-classes-heading"
          className="text-[30px] sm:text-[42px] lg:text-[48px] font-extrabold tracking-[-0.03em] leading-[1.06] text-[#C8F542] text-balance"
        >
          {BONUS_LIVE_CLASSES_COPY.headline}
        </h2>

        <p className="mt-6 sm:mt-7 text-[17px] sm:text-[19px] text-[#D6DCEB] leading-[1.68] max-w-[58ch]">
          {BONUS_LIVE_CLASSES_COPY.intro}
        </p>

        <div className="mt-10 sm:mt-12">
          <p className="text-sm sm:text-base font-extrabold tracking-[0.02em] text-white">
            {BONUS_LIVE_CLASSES_COPY.listLeadIn}
          </p>

          <ul className="mt-5 divide-y divide-white/10 border-y border-white/10">
            {BONUS_LIVE_CLASSES_COPY.items.map((item) => (
              <li
                key={item}
                className="py-5 sm:py-6 flex items-start gap-4"
              >
                <span
                  aria-hidden="true"
                  className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#C8F542]/12 text-[#C8F542]"
                >
                  <Check className="w-4 h-4 stroke-[2.75]" />
                </span>
                <span className="text-[17px] sm:text-[20px] font-bold tracking-[-0.01em] text-white leading-[1.4]">
                  {item}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="mt-9 sm:mt-11 text-[16px] sm:text-[18px] font-semibold text-[#C8D0E4] leading-[1.6]">
          {BONUS_LIVE_CLASSES_COPY.closingLine}
        </p>
      </div>
    </section>
  );
});

BonusLiveClassesSection.displayName = 'BonusLiveClassesSection';
export default BonusLiveClassesSection;
