import React, { useEffect, useMemo, useState } from 'react';
import { Smartphone, Layers, FileText, Play } from 'lucide-react';
import { useOptionalVisualEditor } from '../context/VisualEditorContext';
import {
  SectionAssignmentRecord,
  resolveCroppedMediaFrame,
} from '../utils/mediaLibrary';
import {
  buildMediaCandidateUrls,
  buildPosterCandidateUrls,
  resolveMockupScreenAssignment,
} from '../utils/mediaFallback';
import { getFocalPositionStyle } from '../utils/visualEditor';
import { resolveSlotPresentation } from '../utils/websiteMediaManager';

export interface SmartphoneMockupProps {
  assignments?: Record<string, SectionAssignmentRecord>;
}

interface ScreenSlot {
  id: string;
  slotId: string;
  tabLabel: string;
  slotTitle: string;
  slotRatio: string;
  slotDescription: string;
  footerLabel: string;
}

const CANONICAL_SCREEN_SLOTS: ScreenSlot[] = [
  {
    id: 'feed-slot',
    slotId: 'mockup-screen-feed',
    tabLabel: 'Channel Feed',
    slotTitle: 'Telegram Channel Feed',
    slotRatio: '9:16 Mobile Screen Container',
    slotDescription:
      'Preview of the private Weekly AI Tools Telegram channel feed showing curated posts and pinned navigation.',
    footerLabel: 'Awaiting Telegram feed capture',
  },
  {
    id: 'tutorial-slot',
    slotId: 'mockup-screen-tutorial',
    tabLabel: 'Tutorial Post',
    slotTitle: 'In-Channel Tutorial & Guide',
    slotRatio: '9:16 Mobile Screen Container',
    slotDescription:
      'Preview showing how video walkthroughs and step-by-step instructions appear inside Telegram.',
    footerLabel: 'Awaiting tutorial post capture',
  },
  {
    id: 'discovery-slot',
    slotId: 'mockup-screen-discovery',
    tabLabel: 'Weekly Discovery',
    slotTitle: 'Weekly AI Discovery Post',
    slotRatio: '9:16 Mobile Screen Container',
    slotDescription:
      'Preview of a weekly discovery release post inside the private Telegram channel.',
    footerLabel: 'Awaiting weekly drop capture',
  },
];

export const SmartphoneMockup: React.FC<SmartphoneMockupProps> = ({
  assignments = {},
}) => {
  const ve = useOptionalVisualEditor();
  const [failedSlots, setFailedSlots] = useState<Set<string>>(() => new Set());
  const [candidateIndex, setCandidateIndex] = useState(0);

  // Include any dynamic carousel screens added in the Admin Dashboard
  const dynamicSlots: ScreenSlot[] = Object.values(assignments)
    .filter(
      (rec) =>
        rec.slotId.startsWith('mockup-screen-extra-') &&
        rec.visible !== false &&
        rec.assignedAssetId &&
        rec.secureUrl &&
        !failedSlots.has(rec.slotId)
    )
    .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0))
    .map((rec, idx) => ({
      id: rec.slotId,
      slotId: rec.slotId,
      tabLabel: rec.assetTitle || `Screen ${idx + 4}`,
      slotTitle: rec.slotLabel,
      slotRatio: '9:16 Mobile Screen Container',
      slotDescription:
        'Additional Telegram channel screenshot assigned from the Admin Media Library.',
      footerLabel: `Live Screenshot: ${rec.assetTitle}`,
    }));

  const allScreenSlots = [...CANONICAL_SCREEN_SLOTS, ...dynamicSlots];

  const [activeSlotId, setActiveSlotId] = useState<string>(
    allScreenSlots[0].id
  );
  const activeSlotIndex = Math.max(
    0,
    allScreenSlots.findIndex((s) => s.id === activeSlotId)
  );
  const activeSlot = allScreenSlots[activeSlotIndex] || allScreenSlots[0];

  const liveAssignment = useMemo(() => {
    if (activeSlot.slotId.startsWith('mockup-screen-extra-')) {
      const rec = assignments[activeSlot.slotId];
      if (rec && !failedSlots.has(rec.slotId)) return rec;
      return undefined;
    }
    return resolveMockupScreenAssignment(
      activeSlot.slotId,
      activeSlotIndex,
      assignments,
      failedSlots
    );
  }, [activeSlot.slotId, activeSlotIndex, assignments, failedSlots]);

  const isVideo = liveAssignment?.resourceType === 'video';
  const mediaCandidates = useMemo(
    () =>
      buildMediaCandidateUrls(liveAssignment, {
        primaryWidth: isVideo ? 640 : 800,
        fallbackWidths: isVideo ? [720, 540] : [640, 480],
        quality: isVideo ? 'auto:eco' : 'auto',
        resourceType: isVideo ? 'video' : 'image',
      }),
    [liveAssignment, isVideo]
  );
  const posterCandidates = useMemo(
    () =>
      isVideo && liveAssignment
        ? buildPosterCandidateUrls(liveAssignment, null, 640)
        : [],
    [isVideo, liveAssignment]
  );

  useEffect(() => {
    setCandidateIndex(0);
  }, [activeSlot.id, liveAssignment?.secureUrl]);

  const activeMediaUrl = mediaCandidates[candidateIndex];
  const hasLiveScreenshot = Boolean(
    liveAssignment &&
      liveAssignment.visible !== false &&
      liveAssignment.assignedAssetId &&
      liveAssignment.secureUrl &&
      activeMediaUrl
  );

  const handleMediaError = () => {
    if (candidateIndex + 1 < mediaCandidates.length) {
      setCandidateIndex((idx) => idx + 1);
      return;
    }
    if (liveAssignment?.slotId) {
      setFailedSlots((prev) => {
        const next = new Set(prev);
        next.add(liveAssignment.slotId);
        return next;
      });
    }
  };

  const activeMediaMeta = liveAssignment
    ? ve?.activeMediaSettings[liveAssignment.slotId]
    : undefined;
  const frame = resolveCroppedMediaFrame({
    url: liveAssignment?.secureUrl,
    explicitAspectRatio: activeMediaMeta?.aspectRatio,
    customAspect: activeMediaMeta?.customAspect,
    fallbackAspectRatio: 'auto',
    explicitObjectFit:
      activeMediaMeta?.objectFit || liveAssignment?.objectFit,
    fallbackObjectFit: 'contain',
  });
  const effectiveFocal = getFocalPositionStyle(
    activeMediaMeta?.focalPosition || liveAssignment?.focalPosition || 'center'
  );
  const presentation = resolveSlotPresentation(liveAssignment, {
    focalPosition: activeMediaMeta?.focalPosition || 'center',
    objectFit: frame.effectiveObjectFit,
    altText: liveAssignment?.assetTitle || activeSlot.slotTitle,
  });

  return (
    <div className="flex flex-col items-center">
      {/* Interactive screen slot selector */}
      <div
        role="tablist"
        aria-label="Smartphone mockup screen slots"
        className="mb-5 flex flex-wrap items-center justify-center gap-1.5 rounded-xl bg-[#101323] p-1.5 border border-[#101323]/15"
      >
        {allScreenSlots.map((slot) => {
          const isSelected = slot.id === activeSlot.id;
          return (
            <button
              key={slot.id}
              role="tab"
              type="button"
              aria-selected={isSelected}
              onClick={() => setActiveSlotId(slot.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isSelected
                  ? 'bg-[#C8F542] text-[#101323]'
                  : 'text-[#F5F6F8]/75 hover:text-[#F5F6F8]'
              }`}
            >
              {slot.tabLabel}
            </button>
          );
        })}
      </div>

      {/* Realistic Smartphone Hardware Frame */}
      <div className="relative mx-auto w-full max-w-[310px] sm:max-w-[330px]">
        {/* Side hardware button accents */}
        <div
          aria-hidden="true"
          className="absolute -left-[3px] top-24 h-8 w-[3px] rounded-l bg-[#2D334D]"
        />
        <div
          aria-hidden="true"
          className="absolute -left-[3px] top-36 h-12 w-[3px] rounded-l bg-[#2D334D]"
        />
        <div
          aria-hidden="true"
          className="absolute -right-[3px] top-32 h-14 w-[3px] rounded-r bg-[#2D334D]"
        />

        {/* Outer device chassis */}
        <div className="rounded-[2.5rem] bg-[#101323] p-3 shadow-2xl border-2 border-[#2A304C]">
          {/* Inner viewport screen */}
          <div className="relative overflow-hidden rounded-[2rem] bg-[#0C0E1B] border border-[#F5F6F8]/10 min-h-[500px] flex flex-col justify-between">
            {/* Blueprint grid background */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(245,246,248,0.03)_1px,transparent_1px),linear-gradient(to_bottom,rgba(245,246,248,0.03)_1px,transparent_1px)] bg-[size:20px_20px]"
            />

            {/* Top Smartphone Status Bar & Dynamic Island Cutout */}
            <div className="relative z-10 pt-3 px-5 pb-2.5 border-b border-[#F5F6F8]/10 bg-[#13172B]">
              <div className="mx-auto mb-2.5 h-4 w-24 rounded-full bg-[#070810] border border-[#F5F6F8]/10 flex items-center justify-end px-2.5">
                <div className="h-1.5 w-1.5 rounded-full bg-[#1C223B]" />
              </div>
              <div className="flex items-center justify-between text-xs">
                <div>
                  <p className="font-bold text-[#F5F6F8] leading-tight">
                    Weekly AI Tools
                  </p>
                  <p className="text-[11px] text-[#9BA3B8]">
                    Private Telegram Channel
                  </p>
                </div>
                <Smartphone
                  className="w-4 h-4 text-[#C8F542] shrink-0"
                  aria-hidden="true"
                />
              </div>
            </div>

            {/* Central Screen Body: Either live assigned Telegram screenshot or structured placeholder */}
            {hasLiveScreenshot && liveAssignment && activeMediaUrl ? (
              <div
                data-slot-id={liveAssignment.slotId}
                data-media-state="live-cloudinary"
                className="relative z-10 flex-1 overflow-hidden bg-[#0C0E1B] flex items-center justify-center"
              >
                {isVideo ? (
                  <video
                    key={activeMediaUrl}
                    src={activeMediaUrl}
                    poster={posterCandidates[0] || undefined}
                    controls
                    playsInline
                    preload="none"
                    onError={handleMediaError}
                    style={{
                      objectFit: frame.effectiveObjectFit,
                      objectPosition: effectiveFocal,
                    }}
                    className="h-full w-full"
                  />
                ) : frame.cssAspectRatio ? (
                  <div
                    style={{ aspectRatio: frame.cssAspectRatio }}
                    className="w-full overflow-hidden"
                  >
                    <img
                      src={activeMediaUrl}
                      alt={presentation.altText}
                      referrerPolicy="no-referrer"
                      onError={handleMediaError}
                      style={{
                        objectFit: frame.effectiveObjectFit,
                        objectPosition: effectiveFocal,
                      }}
                      className="block w-full h-full"
                    />
                  </div>
                ) : (
                  <img
                    src={activeMediaUrl}
                    alt={presentation.altText}
                    referrerPolicy="no-referrer"
                    onError={handleMediaError}
                    style={{
                      objectFit: frame.effectiveObjectFit,
                      objectPosition: effectiveFocal,
                    }}
                    className="block w-full h-auto max-h-[540px]"
                  />
                )}
              </div>
            ) : (
              <div className="relative z-10 flex-1 p-5 flex flex-col justify-between gap-4">
                <div className="rounded-xl border border-dashed border-[#C8F542]/35 bg-[#13172B]/90 p-4">
                  <div className="flex items-center justify-between text-[11px] font-mono-num text-[#9BA3B8] mb-2">
                    <span>Slot: {activeSlot.slotId}</span>
                    <span className="text-[#C8F542]">9:16 Viewport</span>
                  </div>
                  <div className="flex items-center gap-2.5 mb-2">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#101323] border border-[#F5F6F8]/10">
                      {activeSlot.id === 'tutorial-slot' ? (
                        <Play
                          className="w-4 h-4 text-[#C8F542]"
                          aria-hidden="true"
                        />
                      ) : activeSlot.id === 'discovery-slot' ? (
                        <FileText
                          className="w-4 h-4 text-[#8B5CF6]"
                          aria-hidden="true"
                        />
                      ) : (
                        <Layers
                          className="w-4 h-4 text-[#C8F542]"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <p className="text-xs font-bold text-[#F5F6F8] leading-snug">
                      {activeSlot.slotTitle}
                    </p>
                  </div>
                  <p className="text-xs text-[#9BA3B8] leading-relaxed">
                    {activeSlot.slotDescription}
                  </p>
                </div>

                <div className="rounded-xl border border-dashed border-[#F5F6F8]/15 bg-[#13172B]/60 p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-mono-num text-[#9BA3B8]">
                    <span>Telegram Post Slot 01</span>
                    <span>Cloudinary Ready</span>
                  </div>
                  <div className="h-2 w-3/4 rounded bg-[#F5F6F8]/15" />
                  <div className="h-2 w-1/2 rounded bg-[#F5F6F8]/10" />
                </div>

                <div className="rounded-xl border border-dashed border-[#8B5CF6]/30 bg-[#13172B]/60 p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-mono-num text-[#9BA3B8]">
                    <span>Telegram Media Slot 02</span>
                    <span>Cloudinary Ready</span>
                  </div>
                  <div className="h-2 w-4/5 rounded bg-[#F5F6F8]/15" />
                  <div className="h-2 w-2/3 rounded bg-[#F5F6F8]/10" />
                </div>
              </div>
            )}

            {/* Bottom Smartphone Home Indicator Bar */}
            <div className="relative z-10 border-t border-[#F5F6F8]/10 bg-[#13172B] px-4 py-3 text-center">
              <p className="text-[11px] font-mono-num text-[#9BA3B8] truncate">
                {hasLiveScreenshot && liveAssignment
                  ? `Inside Telegram: ${liveAssignment.assetTitle || activeSlot.slotTitle}`
                  : activeSlot.footerLabel}
              </p>
              <div className="mx-auto mt-2 h-1 w-24 rounded-full bg-[#F5F6F8]/25" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
