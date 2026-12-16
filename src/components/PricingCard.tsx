import React from 'react';
import { Check, ArrowUpRight, MessageSquare } from 'lucide-react';
import {
  formatNairaPrice,
  MEMBERSHIP_PRICE_NAIRA,
  PRICING_FEATURES,
} from '../data/landingContent';

export interface PricingCardProps {
  whatsAppUrl: string;
}

export const PricingCard: React.FC<PricingCardProps> = ({ whatsAppUrl }) => {
  const formattedPrice = formatNairaPrice(MEMBERSHIP_PRICE_NAIRA);

  return (
    <div className="rounded-3xl bg-[#161A2E] border border-[#C8F542]/45 p-6 sm:p-10 lg:p-12 shadow-2xl">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
        {/* Left column: Offer Overview & Included Access */}
        <div className="lg:col-span-7 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#9BA3B8]">
              <span className="text-[#C8F542] font-semibold">
                Private Telegram Membership
              </span>
              <span aria-hidden="true">·</span>
              <span>One-Time Payment</span>
              <span aria-hidden="true">·</span>
              <span>Instant Channel Entry</span>
            </div>

            <h3 className="mt-3 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#F5F6F8]">
              Weekly AI Tools Membership
            </h3>

            <p className="mt-3 text-sm sm:text-base text-[#9BA3B8] leading-relaxed">
              Get immediate access to the private Telegram channel for a single{' '}
              {formattedPrice} payment. Explore every published tool breakdown,
              practical tutorial, and creative workflow at your own pace.
            </p>

            <div className="mt-7 border-t border-[#F5F6F8]/10 pt-6">
              <p className="text-xs font-mono-num uppercase tracking-wider text-[#C8F542]">
                Everything Included in Your Membership
              </p>
              <ul className="mt-4 space-y-3.5">
                {PRICING_FEATURES.map((item, index) => (
                  <li
                    key={index}
                    className="flex items-start gap-3 text-sm sm:text-base text-[#F5F6F8]"
                  >
                    <Check
                      className="w-5 h-5 text-[#C8F542] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-8 border-t border-[#F5F6F8]/10 pt-4 text-xs text-[#9BA3B8] flex flex-wrap items-center gap-2">
            <span>Format: Private Telegram Channel</span>
            <span aria-hidden="true">·</span>
            <span>Works on Mobile & Desktop</span>
          </div>
        </div>

        {/* Right column: Straightforward Price & Direct WhatsApp Conversion CTA */}
        <div className="lg:col-span-5 flex flex-col justify-between rounded-2xl bg-[#101323] border border-[#F5F6F8]/15 p-6 sm:p-8">
          <div>
            <div className="flex items-center justify-between text-xs text-[#9BA3B8]">
              <span>Complete Access Fee</span>
              <span className="font-mono-num text-[#C8F542] font-semibold">
                Pay Once
              </span>
            </div>

            <div className="mt-4 flex items-baseline gap-3">
              <span className="font-mono-num text-4xl sm:text-5xl font-extrabold tracking-tight text-[#F5F6F8]">
                {formattedPrice}
              </span>
              <span className="text-sm text-[#9BA3B8]">one-time payment</span>
            </div>

            <p className="mt-3 text-xs sm:text-sm text-[#9BA3B8] leading-relaxed">
              No weekly or monthly renewal. Ongoing access to the private
              Telegram channel while the membership remains operational.
            </p>

            <div className="mt-6 space-y-2.5 border-t border-[#F5F6F8]/10 pt-5 text-xs text-[#9BA3B8]">
              <div className="flex items-center justify-between">
                <span>Membership</span>
                <span className="text-[#F5F6F8] font-medium">
                  Weekly AI Tools Membership
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Renewal</span>
                <span className="text-[#F5F6F8] font-medium">
                  None (One-Time Fee)
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Onboarding</span>
                <span className="text-[#C8F542] font-medium">
                  Direct via WhatsApp
                </span>
              </div>
            </div>
          </div>

          <div className="mt-8">
            <a
              href={whatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2.5 min-h-[52px] rounded-xl bg-[#C8F542] px-6 py-3.5 text-sm sm:text-base font-extrabold text-[#101323] hover:bg-[#d4f862] transition-colors cursor-pointer shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F542]"
            >
              <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Join via WhatsApp ({formattedPrice})</span>
              <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </a>
            <p className="mt-3 text-center text-xs text-[#9BA3B8]">
              Opens WhatsApp with a prefilled membership enquiry message
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
