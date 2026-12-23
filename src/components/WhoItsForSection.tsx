import React from 'react';
import { ArrowUpRight, Compass, Layers, ShieldAlert, Users } from 'lucide-react';
import { useOptionalVisualEditor } from '../context/VisualEditorContext';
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
import { WHO_ITS_FOR_EDITORIAL_PRESET } from '../utils/editorialPresets';
import { EditableRichText } from './visual-editor/EditableRichText';

export interface WhoItsForSectionProps {
  whatsAppUrl: string;
  copy?: ResolvedLandingCopy['whoItsFor'];
  sectionConfig?: PageSectionConfig;
  topBlocks?: React.ReactNode;
  bottomBlocks?: React.ReactNode;
  offer?: HeroOfferPresentation;
  deadlineMs?: number | null;
  serverClockOffsetMs?: number;
  onOpenRecoveryModal?: () => void;
}

const DEFAULT_WHO_ITS_FOR_COPY = resolveLandingCopy().whoItsFor;

function renderProfileIcon(index: number) {
  const cls = 'w-5 h-5 text-[#C8F542] shrink-0';
  switch (index) {
    case 0:
      return <Compass className={cls} aria-hidden="true" />;
    case 1:
      return <Layers className={cls} aria-hidden="true" />;
    case 2:
      return <Users className={cls} aria-hidden="true" />;
    default:
      return <Compass className={cls} aria-hidden="true" />;
  }
}

export const WhoItsForSection: React.FC<WhoItsForSectionProps> = React.memo(
  ({
    whatsAppUrl,
    copy = DEFAULT_WHO_ITS_FOR_COPY,
    sectionConfig,
    topBlocks,
    bottomBlocks,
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
    const showHonestNote = !hidden.has('honestNote');
    const showCta = !hidden.has('cta');
    const visibleProfiles = copy.profiles
      .map((profile, idx) => ({ profile, idx }))
      .filter(
        ({ profile }) =>
          isActivelyEditing ||
          profile.title.trim().length > 0 ||
          profile.description.trim().length > 0
      );
    const hasHonestContent =
      isActivelyEditing ||
      copy.honestNoteTitle.trim().length > 0 ||
      copy.honestNote.trim().length > 0;
    const hasCtaContent =
      isActivelyEditing || copy.ctaLabel.trim().length > 0;

    return (
      <section
        id="who-its-for"
        data-section-id="who-its-for"
        data-palette-custom={isPaletteCustom ? 'true' : undefined}
        style={paletteStyle as React.CSSProperties | undefined}
        className={`scroll-mt-16 sm:scroll-mt-20 py-16 sm:py-24 lg:py-28 bg-[#101323] text-[#F5F6F8] border-b border-[#F5F6F8]/10 ${paddingClass}`}
      >
        {topBlocks && (
          <div className="mx-auto max-w-6xl px-4 sm:px-8 lg:px-10 mb-8 sm:mb-10">
            {topBlocks}
          </div>
        )}
        <div className="mx-auto max-w-6xl px-4 sm:px-8 lg:px-10">
          {!hidden.has('header') && (
            <EditorialSalesText
              kicker={copy.kicker}
              headline={copy.headline}
              headlineEmphasis={WHO_ITS_FOR_EDITORIAL_PRESET.headlineEmphasis}
              paragraphs={copy.subheadline}
              emphasisRules={WHO_ITS_FOR_EDITORIAL_PRESET.emphasisRules}
              curatedOverrides={WHO_ITS_FOR_EDITORIAL_PRESET.curatedOverrides}
              theme="dark"
              scale="section"
              statementSize="lg"
              align="center"
              idPrefix="who-its-for-intro"
              editableFields={{
                kickerKey: 'who_for_kicker',
                headlineKey: 'who_for_headline',
                paragraphKeys: ['who_for_subheadline'],
                sectionId: sectionConfig?.sectionId || 'who-its-for',
              }}
            />
          )}

          <InlineBlocksAnchor
            section={sectionConfig}
            afterElementId="who-its-for-intro-end"
            whatsAppUrl={whatsAppUrl}
            offer={resolvedOffer}
            deadlineMs={deadlineMs}
            serverClockOffsetMs={serverClockOffsetMs}
            onOpenRecoveryModal={onOpenRecoveryModal}
          />

          {!hidden.has('profiles') && visibleProfiles.length > 0 && (
            <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
              {visibleProfiles.map(({ profile, idx }) => (
                <div
                  key={profile.number}
                  className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/10 p-6 sm:p-7 flex flex-col justify-between gap-4 hover:border-[#C8F542]/40 transition-colors"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#101323] border border-[#C8F542]/25">
                      {renderProfileIcon(idx)}
                    </div>
                    <span className="font-mono-num text-xs font-bold text-[#9BA3B8]">
                      {profile.number}
                    </span>
                  </div>

                  <div>
                    <EditableRichText
                      fieldKey={`who_for_profile_${profile.number}_title`}
                      value={profile.title}
                      as="h3"
                      label={`Audience Profile ${profile.number} Title`}
                      multiline={false}
                      className="text-lg sm:text-xl font-extrabold text-[#F5F6F8]"
                    />
                    <EditableRichText
                      fieldKey={`who_for_profile_${profile.number}_description`}
                      value={profile.description}
                      as="p"
                      label={`Audience Profile ${profile.number} Description`}
                      className="mt-2 text-sm sm:text-[15px] text-[#9BA3B8] leading-relaxed"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          <InlineBlocksAnchor
            section={sectionConfig}
            afterElementId="who-its-for-after-profiles"
            whatsAppUrl={whatsAppUrl}
            offer={resolvedOffer}
            deadlineMs={deadlineMs}
            serverClockOffsetMs={serverClockOffsetMs}
            onOpenRecoveryModal={onOpenRecoveryModal}
          />

          {/* Grounded Expectation Note + Direct CTA */}
          {((showHonestNote && hasHonestContent) || (showCta && hasCtaContent)) && (
            <div className="mt-10 rounded-2xl bg-[#161A2E]/85 border border-[#8B5CF6]/35 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              {showHonestNote && hasHonestContent && (
                <div className="flex items-start gap-4 max-w-2xl">
                  <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#8B5CF6]/15 border border-[#8B5CF6]/40 text-[#C8F542]">
                    <ShieldAlert className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <EditableRichText
                      fieldKey="who_for_honest_title"
                      value={copy.honestNoteTitle}
                      as="h3"
                      label="Expectation Note Heading"
                      multiline={false}
                      className="text-base sm:text-lg font-extrabold text-white"
                    />
                    <EditableRichText
                      fieldKey="who_for_honest_note"
                      value={copy.honestNote}
                      as="p"
                      label="Expectation Note Text"
                      className="mt-1.5 text-sm text-[#9BA3B8] leading-relaxed"
                    />
                  </div>
                </div>
              )}

              {showCta && hasCtaContent && (
                <a
                  id="who-its-for-whatsapp-cta"
                  href={whatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    if (isActivelyEditing) e.preventDefault();
                  }}
                  className="inline-flex items-center justify-center gap-2 min-h-[52px] rounded-xl bg-[#C8F542] px-6 py-3.5 text-sm font-extrabold tracking-wide text-[#101323] hover:bg-[#d4f862] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <EditableRichText
                    fieldKey="who_for_cta_label"
                    value={copy.ctaLabel}
                    as="span"
                    label="Who It's For CTA Label"
                    multiline={false}
                    insideInteractive
                  />
                  <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </a>
              )}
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
  }
);

WhoItsForSection.displayName = 'WhoItsForSection';
export default WhoItsForSection;

