import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { useOptionalVisualEditor } from '../context/VisualEditorContext';
import {
  resolveLandingCopy,
  type ResolvedLandingCopy,
} from '../utils/landingCopy';
import { EditableRichText } from './visual-editor/EditableRichText';

export interface BeforeYouJoinSectionProps {
  copy?: ResolvedLandingCopy['beforeYouJoin'];
  whatsAppUrl?: string;
}

const DEFAULT_BEFORE_YOU_JOIN_COPY = resolveLandingCopy().beforeYouJoin;

export const BeforeYouJoinSection: React.FC<BeforeYouJoinSectionProps> = React.memo(
  ({ copy = DEFAULT_BEFORE_YOU_JOIN_COPY, whatsAppUrl = '#pricing-and-offer' }) => {
    const ve = useOptionalVisualEditor();
    const isActivelyEditing = Boolean(ve?.isActivelyEditing);
    const isExternalUrl = /^https?:\/\//i.test(whatsAppUrl);

    return (
      <section
        id="before-you-join"
        data-section-id="before-you-join"
        aria-labelledby="before-you-join-heading"
        className="scroll-mt-16 sm:scroll-mt-20 py-16 sm:py-24 lg:py-28 bg-white text-[#151515] border-b border-[#151515]/10"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-8 lg:px-10">
          {/* Conversational Editorial Opening */}
          <div className="mx-auto max-w-3xl text-center">
            <EditableRichText
              fieldKey="before_you_join_eyebrow"
              value={copy.eyebrow}
              as="p"
              label="Before You Join Eyebrow"
              multiline={false}
              accentClassName="text-[#3A5400]"
              className="text-xs font-mono-num font-bold uppercase tracking-[0.22em] text-[#3A5400]"
            />
            <h2
              id="before-you-join-heading"
              className="mt-4 text-[28px] sm:text-4xl lg:text-[46px] font-extrabold tracking-[-0.025em] leading-[1.12] text-[#151515] text-balance"
            >
              <EditableRichText
                fieldKey="before_you_join_headline"
                value={copy.headline}
                as="span"
                label="Before You Join Headline"
                accentClassName="text-[#3A5400]"
              />
            </h2>
          </div>

          {/* Two Visually Distinct Editorial Storytelling Areas */}
          <div className="mt-12 sm:mt-16 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            {/* Area 1: Weekly AI Tools is for you if... */}
            <div className="lg:col-span-7 relative overflow-hidden rounded-2xl bg-[#F7F8F4] border border-[#151515]/12 p-6 sm:p-9 lg:p-10 flex flex-col">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-[#C8F542]"
              />
              <div>
                <EditableRichText
                  fieldKey="before_you_join_for_heading"
                  value={copy.forYouHeading}
                  as="h3"
                  label="For You Column Heading"
                  accentClassName="text-[#3A5400]"
                  className="text-xl sm:text-2xl font-extrabold tracking-[-0.02em] text-[#151515] leading-snug"
                />
                <EditableRichText
                  fieldKey="before_you_join_for_intro"
                  value={copy.forYouIntro}
                  as="p"
                  label="For You Column Intro"
                  accentClassName="text-[#3A5400]"
                  className="mt-2.5 text-sm sm:text-[15px] text-[#4A4F5C] leading-relaxed max-w-[56ch]"
                />
              </div>

              <ol className="mt-7 divide-y divide-[#151515]/10 border-t border-[#151515]/10 flex-1">
                {copy.forYouItems.map((item, idx) => (
                  <li
                    key={item.number}
                    className="py-5 sm:py-6 last:pb-0 flex items-start gap-4 sm:gap-5"
                  >
                    <span className="font-mono-num text-xs font-bold text-[#3A5400] pt-1.5 shrink-0 tabular-nums">
                      {item.number}
                    </span>
                    <div className="min-w-0 flex-1">
                      <EditableRichText
                        fieldKey={`before_you_join_for_${idx + 1}_title`}
                        value={item.title}
                        as="p"
                        label={`For You Item ${item.number} Title`}
                        accentClassName="text-[#3A5400]"
                        className="text-base sm:text-[17px] font-bold text-[#151515] leading-snug"
                      />
                      <EditableRichText
                        fieldKey={`before_you_join_for_${idx + 1}_desc`}
                        value={item.explanation}
                        as="p"
                        label={`For You Item ${item.number} Description`}
                        accentClassName="text-[#3A5400]"
                        className="mt-2 text-sm sm:text-[15px] text-[#4E5462] leading-[1.68]"
                      />
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            {/* Area 2: This isn't for you if... (calm, respectful matte contrast) */}
            <div className="lg:col-span-5 rounded-2xl bg-[#F4F5F7] border border-[#151515]/10 p-6 sm:p-9 lg:p-10 flex flex-col">
              <div>
                <EditableRichText
                  fieldKey="before_you_join_not_heading"
                  value={copy.notForYouHeading}
                  as="h3"
                  label="Not For You Column Heading"
                  accentClassName="text-[#3A5400]"
                  className="text-xl sm:text-2xl font-extrabold tracking-[-0.02em] text-[#1F2430] leading-snug"
                />
                <EditableRichText
                  fieldKey="before_you_join_not_intro"
                  value={copy.notForYouIntro}
                  as="p"
                  label="Not For You Column Intro"
                  accentClassName="text-[#3A5400]"
                  className="mt-2.5 text-sm sm:text-[15px] text-[#555C6B] leading-relaxed"
                />
              </div>

              <ul className="mt-7 divide-y divide-[#151515]/[0.08] border-t border-[#151515]/[0.08] flex-1">
                {copy.notForYouItems.map((item, idx) => (
                  <li
                    key={item.id}
                    className="py-5 sm:py-6 last:pb-0 flex items-start gap-3.5"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-2.5 h-[1.5px] w-3.5 shrink-0 bg-[#788092]"
                    />
                    <div className="min-w-0 flex-1">
                      <EditableRichText
                        fieldKey={`before_you_join_not_${idx + 1}_title`}
                        value={item.title}
                        as="p"
                        label={`Not For You Item ${idx + 1} Title`}
                        accentClassName="text-[#3A5400]"
                        className="text-[15px] sm:text-base font-semibold text-[#262B38] leading-snug"
                      />
                      <EditableRichText
                        fieldKey={`before_you_join_not_${idx + 1}_note`}
                        value={item.note}
                        as="p"
                        label={`Not For You Item ${idx + 1} Note`}
                        accentClassName="text-[#3A5400]"
                        className="mt-1.5 text-sm text-[#5D6474] leading-[1.65]"
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Personal Closing Message + Primary CTA Button */}
          <div className="mt-12 sm:mt-16 pt-10 sm:pt-12 border-t border-[#151515]/10 mx-auto max-w-3xl text-center">
            <EditableRichText
              fieldKey="before_you_join_closing"
              value={copy.closingMessage}
              as="p"
              label="Before You Join Closing Message"
              accentClassName="text-[#3A5400]"
              className="text-lg sm:text-[22px] lg:text-[24px] font-medium tracking-[-0.01em] text-[#151515] leading-[1.55] text-balance"
            />

            {(isActivelyEditing || copy.ctaLabel.trim().length > 0) && (
              <div className="mt-8 flex justify-center">
                <a
                  id="before-you-join-cta"
                  href={whatsAppUrl}
                  target={isExternalUrl ? '_blank' : undefined}
                  rel={isExternalUrl ? 'noopener noreferrer' : undefined}
                  onClick={(e) => {
                    if (isActivelyEditing) e.preventDefault();
                  }}
                  className="inline-flex min-h-[54px] items-center justify-center gap-2.5 rounded-xl bg-[#101323] px-8 py-4 text-sm sm:text-base font-extrabold uppercase tracking-wider text-[#C8F542] shadow-lg transition-all hover:bg-[#1A203A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#101323] focus-visible:ring-offset-2 whitespace-nowrap cursor-pointer"
                >
                  <EditableRichText
                    fieldKey="before_you_join_cta_label"
                    value={copy.ctaLabel}
                    as="span"
                    label="Before You Join CTA Label"
                    multiline={false}
                    insideInteractive
                  />
                  <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </a>
              </div>
            )}
          </div>
        </div>
      </section>
    );
  }
);

BeforeYouJoinSection.displayName = 'BeforeYouJoinSection';
export default BeforeYouJoinSection;
