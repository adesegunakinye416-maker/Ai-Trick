import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image as ImageIcon, Pencil } from 'lucide-react';
import { useOptionalVisualEditor } from '../context/VisualEditorContext';
import {
  HERO_SWIPE_INTERVAL_MS,
  HERO_SWIPE_TRANSITION_MS,
  filterHeroSwipeRecords,
  getNextSwipeIndex,
} from '../utils/heroSwipeShowcase';
import {
  SectionAssignmentRecord,
  getCloudinaryResponsiveImageAttrs,
} from '../utils/mediaLibrary';

export interface HeroSwipeShowcaseSectionProps {
  assignments: Record<string, SectionAssignmentRecord>;
  whatsAppUrl: string;
  onInitiateCheckout?: (source: string) => void;
}

export const HeroSwipeShowcaseSection: React.FC<HeroSwipeShowcaseSectionProps> = React.memo(({
  assignments,
  whatsAppUrl,
  onInitiateCheckout,
}) => {
  const ve = useOptionalVisualEditor();
  const isActivelyEditing = Boolean(ve?.isActivelyEditing);

  const hiddenSlotIds = useMemo(() => {
    const map: Record<string, boolean> = {};
    if (!ve?.activeMediaSettings) return map;
    for (const [k, v] of Object.entries(ve.activeMediaSettings)) {
      if (v?.hidden) map[k] = true;
    }
    return map;
  }, [ve?.activeMediaSettings]);

  const records = useMemo(
    () =>
      filterHeroSwipeRecords(assignments, {
        includeHidden: false,
        hiddenSlotIds,
      }),
    [assignments, hiddenSlotIds]
  );

  const [activeIndex, setActiveIndex] = useState(0);
  const [exitingIndex, setExitingIndex] = useState<number | null>(null);
  const [failedUrls, setFailedUrls] = useState<Record<string, string>>({});
  const exitTimerRef = useRef<number | null>(null);

  const visibleRecords = useMemo(
    () => records.filter((rec) => failedUrls[rec.slotId] !== rec.secureUrl),
    [records, failedUrls]
  );

  useEffect(() => {
    if (activeIndex >= visibleRecords.length) {
      setActiveIndex(0);
      setExitingIndex(null);
    }
  }, [activeIndex, visibleRecords.length]);

  useEffect(() => {
    if (visibleRecords.length <= 1 || isActivelyEditing) return;

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => {
        const next = getNextSwipeIndex(prev, visibleRecords.length);
        setExitingIndex(prev);
        if (exitTimerRef.current) {
          window.clearTimeout(exitTimerRef.current);
        }
        exitTimerRef.current = window.setTimeout(() => {
          setExitingIndex(null);
        }, HERO_SWIPE_TRANSITION_MS + 40);
        return next;
      });
    }, HERO_SWIPE_INTERVAL_MS);

    return () => {
      window.clearInterval(timer);
      if (exitTimerRef.current) {
        window.clearTimeout(exitTimerRef.current);
      }
    };
  }, [visibleRecords.length, isActivelyEditing]);

  const activeRecord = visibleRecords[activeIndex] || null;
  const exitingRecord =
    exitingIndex !== null && exitingIndex !== activeIndex
      ? visibleRecords[exitingIndex] || null
      : null;

  const renderSlideImage = (
    rec: SectionAssignmentRecord,
    animationClass: string,
    isExiting = false
  ) => {
    const responsive = getCloudinaryResponsiveImageAttrs(rec.secureUrl, {
      widths: [480, 768, 1080],
      sizes: '(max-width: 768px) 92vw, 820px',
    });

    const openInspector = (e: React.MouseEvent) => {
      if (!isActivelyEditing || !ve) return;
      e.preventDefault();
      e.stopPropagation();
      ve.openMediaInspector({
        kind: 'assignment',
        slotId: rec.slotId,
        title: rec.slotLabel || 'Hero Swipe Image',
        defaultAspect: 'auto',
        expectedType: 'image',
      });
    };

    return (
      <div
        key={`${rec.slotId}-${isExiting ? 'exit' : 'enter'}-${activeIndex}`}
        data-hero-swipe-slide={isExiting ? 'exiting' : 'active'}
        onClick={openInspector}
        className={`w-full flex items-center justify-center ${
          isExiting
            ? 'absolute inset-0 z-10 pointer-events-none'
            : 'relative z-20'
        } ${animationClass} ${isActivelyEditing ? 'cursor-pointer' : ''}`}
      >
        <div className="relative inline-flex max-w-full overflow-hidden rounded-2xl border border-white/12 bg-[#14151A] shadow-[0_24px_60px_-24px_rgba(0,0,0,0.85)]">
          {isActivelyEditing && !isExiting && (
            <button
              type="button"
              onClick={openInspector}
              className="absolute top-3 left-3 z-30 inline-flex items-center gap-1.5 rounded-lg border border-[#C8F542] bg-[#101323]/92 px-2.5 py-1 text-[11px] font-bold text-[#C8F542] shadow-md cursor-pointer"
            >
              <Pencil className="h-3 w-3" aria-hidden="true" />
              <span>Edit Image</span>
            </button>
          )}
          <img
            src={responsive?.src || rec.secureUrl}
            srcSet={responsive?.srcSet}
            sizes={responsive?.sizes}
            alt={rec.altText || rec.assetTitle || 'Showcase visual'}
            referrerPolicy="no-referrer"
            loading="eager"
            decoding="async"
            onError={() =>
              setFailedUrls((prev) => ({
                ...prev,
                [rec.slotId]: rec.secureUrl,
              }))
            }
            className="block max-w-full w-auto h-auto max-h-[72vh] object-contain"
          />
        </div>
      </div>
    );
  };

  return (
    <section
      id="hero-swipe-showcase"
      data-section-id="hero-swipe-showcase"
      aria-label="Featured Visuals"
      className="relative bg-[#101114] border-b border-white/10 py-10 sm:py-14 overflow-x-clip"
    >
      <div className="mx-auto max-w-5xl px-4 sm:px-8 flex flex-col items-center">
        <div className="relative w-full min-h-[220px] flex items-center justify-center overflow-hidden">
          {visibleRecords.length === 0 ? (
            <div className="w-full max-w-2xl rounded-2xl border border-dashed border-white/20 bg-[#14151A] px-6 py-14 sm:py-16 flex flex-col items-center justify-center gap-3 text-center">
              <ImageIcon className="h-8 w-8 text-[#C8F542]/80" aria-hidden="true" />
              {isActivelyEditing && (
                <p className="text-xs font-semibold text-[#C8F542]">
                  Admin → Pricing, FAQ &amp; Footer → Swipe Images Below FAQ
                </p>
              )}
            </div>
          ) : (
            <>
              {exitingRecord &&
                renderSlideImage(
                  exitingRecord,
                  'hero-swipe-exit-left',
                  true
                )}
              {activeRecord &&
                renderSlideImage(
                  activeRecord,
                  visibleRecords.length > 1
                    ? 'hero-swipe-enter-right'
                    : 'hero-swipe-single-cycle',
                  false
                )}
            </>
          )}
        </div>

        <div className="mt-8 sm:mt-10 flex justify-center w-full">
          <a
            id="hero-swipe-join-cta"
            href={whatsAppUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => {
              if (isActivelyEditing) {
                e.preventDefault();
                return;
              }
              if (onInitiateCheckout) {
                e.preventDefault();
                onInitiateCheckout('hero-swipe');
              }
            }}
            className="inline-flex w-full sm:w-auto sm:min-w-[300px] items-center justify-center min-h-[54px] rounded-xl bg-[#C8F542] px-8 py-3.5 text-sm sm:text-base font-extrabold tracking-wide text-[#101114] hover:bg-[#d4f862] transition-colors shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F542] cursor-pointer"
          >
            I&apos;m Ready to join Now
          </a>
        </div>
      </div>
    </section>
  );
});

HeroSwipeShowcaseSection.displayName = 'HeroSwipeShowcaseSection';
