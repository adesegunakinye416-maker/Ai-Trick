import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pencil } from 'lucide-react';
import { useOptionalVisualEditor } from '../context/VisualEditorContext';
import { ProblemPoint, splitHighlightedTitle } from '../data/landingContent';
import {
  SectionAssignmentRecord,
  getCloudinaryResponsiveImageAttrs,
  resolveCroppedMediaFrame,
} from '../utils/mediaLibrary';
import {
  buildMediaCandidateUrls,
  buildPosterCandidateUrls,
} from '../utils/mediaFallback';
import { getFocalPositionStyle } from '../utils/visualEditor';
import { resolveSlotPresentation } from '../utils/websiteMediaManager';
import { EditableRichText } from './visual-editor/EditableRichText';
import { ViewportVideo } from './ViewportVideo';

export interface RoadblockBackgroundCardProps {
  point: ProblemPoint;
  assignment?: SectionAssignmentRecord | null;
}

export const RoadblockBackgroundCard: React.FC<RoadblockBackgroundCardProps> = React.memo(({
  point,
  assignment,
}) => {
  const ve = useOptionalVisualEditor();
  const isActivelyEditing = Boolean(ve?.isActivelyEditing);
  const mediaMeta = ve?.activeMediaSettings[point.slotId];

  const cardRef = useRef<HTMLElement | null>(null);
  const [hasEntered, setHasEntered] = useState(false);
  const [candidateIndex, setCandidateIndex] = useState(0);
  const [mediaLoadError, setMediaLoadError] = useState(false);
  const [naturalAspectRatio, setNaturalAspectRatio] = useState<string | undefined>(
    undefined
  );

  useEffect(() => {
    setCandidateIndex(0);
    setMediaLoadError(false);
    setNaturalAspectRatio(undefined);
  }, [assignment?.secureUrl, assignment?.resourceType, mediaMeta?.posterUrl]);

  useEffect(() => {
    const node = cardRef.current;
    if (!node) return;

    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setHasEntered(true);
      return;
    }

    if (typeof IntersectionObserver === 'undefined') {
      setHasEntered(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setHasEntered(true);
            observer.unobserve(entry.target);
          }
        });
      },
      {
        threshold: 0.14,
        rootMargin: '0px 0px -24px 0px',
      }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const hasLiveMedia =
    Boolean(
      assignment &&
        assignment.visible !== false &&
        !mediaMeta?.hidden &&
        assignment.assignedAssetId &&
        assignment.secureUrl
    ) && !mediaLoadError;

  const isVideo = Boolean(hasLiveMedia && assignment?.resourceType === 'video');
  const mediaCandidates = useMemo(
    () =>
      hasLiveMedia && assignment
        ? buildMediaCandidateUrls(assignment, {
            primaryWidth: isVideo ? 720 : 1080,
            fallbackWidths: isVideo ? [960, 640] : [720, 560],
            quality: isVideo ? 'auto:eco' : 'auto',
            resourceType: isVideo ? 'video' : 'image',
          })
        : [],
    [hasLiveMedia, assignment, isVideo]
  );
  const activeMediaUrl = mediaCandidates[candidateIndex] || '';

  const responsiveImage =
    hasLiveMedia && assignment && !isVideo && candidateIndex === 0
      ? getCloudinaryResponsiveImageAttrs(assignment.secureUrl, {
          widths: [360, 560, 960],
          sizes: '(max-width: 768px) 92vw, 48vw',
        })
      : null;

  const posterCandidates = useMemo(
    () => (isVideo && assignment ? buildPosterCandidateUrls(assignment, null, 720) : []),
    [isVideo, assignment]
  );
  const optimizedPoster = mediaMeta?.posterUrl || posterCandidates[0] || '';

  const frame = resolveCroppedMediaFrame({
    url: hasLiveMedia && !isVideo ? assignment?.secureUrl : undefined,
    explicitAspectRatio: mediaMeta?.aspectRatio,
    customAspect: mediaMeta?.customAspect,
    fallbackAspectRatio: 'auto',
    explicitObjectFit: mediaMeta?.objectFit || assignment?.objectFit,
    fallbackObjectFit: 'cover',
  });

  const presentation = resolveSlotPresentation(assignment, {
    focalPosition: mediaMeta?.focalPosition || 'center',
    objectFit: frame.effectiveObjectFit,
    altText: point.title,
  });

  const effectiveFocal = getFocalPositionStyle(
    mediaMeta?.focalPosition || assignment?.focalPosition || 'center'
  );
  const resolvedCardAspectRatio =
    hasLiveMedia && !isVideo ? frame.cssAspectRatio || naturalAspectRatio : undefined;

  const handleCandidateError = () => {
    if (candidateIndex + 1 < mediaCandidates.length) {
      setCandidateIndex((idx) => idx + 1);
      return;
    }
    setMediaLoadError(true);
  };

  const isLime = point.accent === 'lime';
  const accentRuleClass = isLime ? 'bg-[#C8F542]' : 'bg-[#8B5CF6]';
  const borderAccentClass = isLime
    ? 'border-[#F5F6F8]/15 hover:border-[#C8F542]/45'
    : 'border-[#F5F6F8]/15 hover:border-[#8B5CF6]/45';
  const titleParts = splitHighlightedTitle(point.title, point.highlightText);

  const entranceClass = hasEntered
    ? 'roadblock-card-entered'
    : point.entranceDirection === 'left'
    ? 'roadblock-card-from-left'
    : 'roadblock-card-from-right';

  return (
    <article
      ref={cardRef}
      id={point.id}
      data-slot-id={point.slotId}
      data-entrance-direction={point.entranceDirection}
      data-entered={hasEntered ? 'true' : 'false'}
      data-has-background-image={hasLiveMedia && Boolean(activeMediaUrl) ? 'true' : 'false'}
      style={
        resolvedCardAspectRatio
          ? { aspectRatio: resolvedCardAspectRatio }
          : undefined
      }
      className={`roadblock-card-motion relative overflow-hidden rounded-2xl bg-[#121629] border ${borderAccentClass} ${
        resolvedCardAspectRatio
          ? ''
          : 'min-h-[280px] sm:min-h-[320px] lg:min-h-[348px]'
      } flex flex-col justify-between shadow-lg ${entranceClass}`}
    >
      {/* 1. Full-Bleed Background Media or Atmospheric Editorial Surface */}
      {hasLiveMedia && assignment && activeMediaUrl ? (
        isVideo ? (
          <ViewportVideo
            key={activeMediaUrl}
            src={activeMediaUrl}
            posterUrl={optimizedPoster || undefined}
            alt={presentation.altText}
            autoPlay={mediaMeta?.autoPlay ?? true}
            muted={mediaMeta?.muted ?? true}
            loop={mediaMeta?.loop ?? true}
            controls={mediaMeta?.controls ?? false}
            priority="normal"
            className="absolute inset-0 h-full w-full"
            mediaClassName={`h-full w-full ${presentation.fitClass} ${presentation.focalClass}`}
            onError={handleCandidateError}
          />
        ) : (
          <img
            src={responsiveImage?.src || activeMediaUrl}
            srcSet={responsiveImage?.srcSet}
            sizes={responsiveImage?.sizes}
            alt={presentation.altText}
            referrerPolicy="no-referrer"
            loading="lazy"
            decoding="async"
            onLoad={(e) => {
              const img = e.currentTarget;
              if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                setNaturalAspectRatio(`${img.naturalWidth} / ${img.naturalHeight}`);
              }
            }}
            onError={handleCandidateError}
            style={{
              objectFit:
                !frame.cssAspectRatio && naturalAspectRatio
                  ? 'cover'
                  : frame.effectiveObjectFit,
              objectPosition: effectiveFocal,
            }}
            className="absolute inset-0 h-full w-full"
          />
        )
      ) : (
        <div
          aria-hidden="true"
          className="absolute inset-0 h-full w-full overflow-hidden bg-[#13182E]"
        >
          {/* Subtle atmospheric lighting & fine architectural grid across the card */}
          <div
            className={`absolute inset-0 ${
              isLime
                ? 'bg-[radial-gradient(circle_at_82%_18%,rgba(200,245,66,0.16),transparent_56%),radial-gradient(circle_at_14%_26%,rgba(139,92,246,0.12),transparent_60%)]'
                : 'bg-[radial-gradient(circle_at_82%_18%,rgba(139,92,246,0.22),transparent_56%),radial-gradient(circle_at_14%_26%,rgba(200,245,66,0.10),transparent_60%)]'
            }`}
          />
          <div className="absolute inset-0 opacity-20 bg-[linear-gradient(to_right,rgba(245,246,248,0.08)_1px,transparent_1px),linear-gradient(to_bottom,rgba(245,246,248,0.08)_1px,transparent_1px)] bg-[size:36px_36px]" />
        </div>
      )}

      {/* 2. High-Contrast Dark Gradient Scrim for Effortless Headline Legibility */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#050711] via-[#070A16]/86 to-[#070A16]/20"
      />

      {isActivelyEditing && (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            ve?.openMediaInspector({
              kind: 'assignment',
              slotId: point.slotId,
              title: `${point.title} Background`,
              expectedType: 'any',
              defaultAspect: 'auto',
            });
          }}
          className="relative z-20 m-3 self-end inline-flex items-center gap-1.5 rounded-lg border border-[#C8F542] bg-[#101323]/92 px-2.5 py-1 text-[11px] font-bold text-[#C8F542] shadow-lg cursor-pointer"
        >
          <Pencil className="h-3 w-3" aria-hidden="true" />
          <span>Edit Background Media</span>
        </button>
      )}

      {/* Top breathing space */}
      <div aria-hidden="true" className="pt-4 sm:pt-5" />

      {/* 3. Bottom-Left Editorial Copy Overlay */}
      {(isActivelyEditing ||
        point.title.trim().length > 0 ||
        point.description.trim().length > 0) && (
        <div className="relative z-10 mt-auto p-5 sm:p-7 lg:p-8 pt-10 sm:pt-14 text-left max-w-xl">
          <span
            aria-hidden="true"
            className={`block h-1 w-9 rounded-full ${accentRuleClass}`}
          />

          <EditableRichText
            fieldKey={`problem_card_${point.number}_title`}
            value={point.title}
            as="h3"
            label={`Card ${point.number} Title`}
            multiline={false}
            className="mt-3.5 text-xl sm:text-2xl lg:text-[26px] font-extrabold tracking-tight text-white leading-[1.2] [text-shadow:0_2px_16px_rgba(0,0,0,0.75)] text-balance"
            renderReadContent={(txt, defaultNode) => {
              if (/[*_={]/.test(txt)) return defaultNode;
              return (
                <>
                  {titleParts.before}
                  {titleParts.highlight && (
                    <span className="text-[#C8F542]">{titleParts.highlight}</span>
                  )}
                  {titleParts.after}
                </>
              );
            }}
          />

          <EditableRichText
            fieldKey={`problem_card_${point.number}_description`}
            value={point.description}
            as="p"
            label={`Card ${point.number} Description`}
            className="mt-3 text-sm sm:text-[15px] text-[#E6EAF4]/92 leading-relaxed [text-shadow:0_1px_10px_rgba(0,0,0,0.65)]"
          />
        </div>
      )}
    </article>
  );
});

RoadblockBackgroundCard.displayName = 'RoadblockBackgroundCard';
