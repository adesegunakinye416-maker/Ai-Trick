import React, { useEffect, useState } from 'react';
import { Eye, Image as ImageIcon, Pencil } from 'lucide-react';
import { useOptionalVisualEditor } from '../context/VisualEditorContext';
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

export interface UploadableMediaCardProps {
  slotId: string;
  assignment?: SectionAssignmentRecord | null;
  emptyTitle: string;
  emptySubtitle?: string;
  theme?: 'dark' | 'light';
  aspectClass?: string;
  containerClassName?: string;
  sizes?: string;
  flatFrame?: boolean;
}

export const UploadableMediaCard: React.FC<UploadableMediaCardProps> = ({
  slotId,
  assignment,
  emptyTitle,
  emptySubtitle = 'Upload in Admin Dashboard',
  theme = 'dark',
  aspectClass = 'aspect-[4/3]',
  containerClassName = '',
  sizes = '(max-width: 768px) 50vw, 48vw',
  flatFrame = false,
}) => {
  const ve = useOptionalVisualEditor();
  const isActivelyEditing = Boolean(ve?.isActivelyEditing);
  const mediaMeta = ve?.activeMediaSettings[slotId];

  const [candidateIdx, setCandidateIdx] = useState(0);
  const [exhaustedUrl, setExhaustedUrl] = useState<string | null>(null);

  useEffect(() => {
    setCandidateIdx(0);
    setExhaustedUrl(null);
  }, [assignment?.secureUrl, assignment?.assignedAssetId, mediaMeta?.posterUrl]);

  const handleEditMedia = (e: React.MouseEvent) => {
    if (!isActivelyEditing || !ve) return;
    e.preventDefault();
    e.stopPropagation();
    ve.openMediaInspector({
      kind: 'assignment',
      slotId,
      title: assignment?.assetTitle || emptyTitle,
      expectedType: 'any',
    });
  };

  const isHidden = assignment?.visible === false || mediaMeta?.hidden === true;
  if (isHidden) {
    if (!isActivelyEditing) {
      return null;
    }
    return (
      <div
        data-slot-id={slotId}
        onClick={handleEditMedia}
        className="rounded-xl border border-dashed border-[#C8F542]/50 bg-[#101323]/75 px-4 py-3 text-xs text-[#9BA3B8] flex items-center justify-between gap-2 cursor-pointer"
      >
        <span>Hidden visual: {emptyTitle}</span>
        <span className="inline-flex items-center gap-1 font-bold text-[#C8F542]">
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Show</span>
        </span>
      </div>
    );
  }

  const hasLiveMedia = Boolean(
    assignment &&
      assignment.secureUrl &&
      assignment.resourceType !== 'none' &&
      exhaustedUrl !== assignment.secureUrl
  );

  const isVideo = assignment?.resourceType === 'video';
  const candidates =
    hasLiveMedia && assignment
      ? buildMediaCandidateUrls(assignment, {
          primaryWidth: isVideo ? 960 : 1200,
          fallbackWidths: isVideo ? [720, 640] : [800, 560],
          quality: isVideo ? 'auto:eco' : 'auto',
          resourceType: isVideo ? 'video' : 'image',
        })
      : [];

  const frame = resolveCroppedMediaFrame({
    url: hasLiveMedia ? assignment?.secureUrl : undefined,
    explicitAspectRatio: mediaMeta?.aspectRatio,
    customAspect: mediaMeta?.customAspect,
    fallbackAspectRatio: isVideo ? undefined : 'auto',
    explicitObjectFit: mediaMeta?.objectFit || assignment?.objectFit,
    fallbackObjectFit: 'cover',
  });

  const activeUrl = candidates[candidateIdx];
  const presentation = resolveSlotPresentation(assignment, {
    focalPosition: mediaMeta?.focalPosition || 'center',
    objectFit: frame.effectiveObjectFit,
    altText: emptyTitle,
  });

  const effectiveAspectClass =
    (hasLiveMedia && !isVideo) || frame.hasCustomFrameRatio ? '' : aspectClass;

  const effectiveFit = frame.effectiveObjectFit;
  const effectiveFocal =
    mediaMeta?.focalPosition || assignment?.focalPosition || 'center';
  const widthCls =
    mediaMeta?.maxWidth === 'medium'
      ? 'max-w-2xl mx-auto'
      : mediaMeta?.maxWidth === 'large'
        ? 'max-w-4xl mx-auto'
        : '';

  const handleError = () => {
    if (candidateIdx + 1 < candidates.length) {
      setCandidateIdx((prev) => prev + 1);
    } else if (assignment?.secureUrl) {
      setExhaustedUrl(assignment.secureUrl);
    }
  };

  const isLight = theme === 'light';
  const frameSurfaceClass = isLight
    ? flatFrame
      ? 'bg-[#E9E9E2] text-[#151515]'
      : 'bg-[#E9E9E2] border border-[#151515]/14 text-[#151515]'
    : flatFrame
    ? 'bg-[#14182B] text-[#F5F6F8]'
    : 'bg-[#161A2E]/70 border border-[#F5F6F8]/16 text-[#F5F6F8]';

  const editChromeClass = isActivelyEditing
    ? 'cursor-pointer ring-1 ring-[#C8F542]/45 hover:ring-2 hover:ring-[#C8F542]'
    : '';

  if (hasLiveMedia && activeUrl) {
    if (isVideo) {
      const posters = buildPosterCandidateUrls(assignment, null, 720);
      return (
        <div
          data-slot-id={slotId}
          onClick={handleEditMedia}
          style={frame.cssAspectRatio ? { aspectRatio: frame.cssAspectRatio } : undefined}
          className={`relative w-full overflow-hidden ${frameSurfaceClass} ${effectiveAspectClass} ${widthCls} ${editChromeClass} ${containerClassName}`}
        >
          {isActivelyEditing && (
            <button
              type="button"
              onClick={handleEditMedia}
              className="absolute top-2.5 left-2.5 z-20 inline-flex items-center gap-1 rounded-lg border border-[#C8F542] bg-[#101323]/90 px-2.5 py-1 text-[11px] font-bold text-[#C8F542] cursor-pointer"
            >
              <Pencil className="h-3 w-3" aria-hidden="true" />
              <span>Edit Video</span>
            </button>
          )}
          <video
            key={activeUrl}
            src={activeUrl}
            poster={mediaMeta?.posterUrl || posters[0] || undefined}
            controls={mediaMeta?.controls ?? true}
            autoPlay={mediaMeta?.autoPlay ?? false}
            muted={mediaMeta?.muted ?? false}
            loop={mediaMeta?.loop ?? false}
            playsInline
            preload="metadata"
            onError={handleError}
            style={{
              objectFit: effectiveFit,
              objectPosition: getFocalPositionStyle(effectiveFocal),
            }}
            className={frame.cssAspectRatio || effectiveAspectClass ? 'block h-full w-full' : 'block w-full h-auto'}
          />
        </div>
      );
    }

    const responsive =
      candidateIdx === 0 && assignment?.secureUrl
        ? getCloudinaryResponsiveImageAttrs(assignment.secureUrl, {
            widths: [480, 768, 1200],
            sizes,
          })
        : null;

    return (
      <div
        data-slot-id={slotId}
        onClick={handleEditMedia}
        style={frame.cssAspectRatio ? { aspectRatio: frame.cssAspectRatio } : undefined}
        className={`relative w-full overflow-hidden ${frameSurfaceClass} ${effectiveAspectClass} ${widthCls} ${editChromeClass} ${containerClassName}`}
      >
        {isActivelyEditing && (
          <button
            type="button"
            onClick={handleEditMedia}
            className="absolute top-2.5 left-2.5 z-20 inline-flex items-center gap-1 rounded-lg border border-[#C8F542] bg-[#101323]/90 px-2.5 py-1 text-[11px] font-bold text-[#C8F542] cursor-pointer"
          >
            <Pencil className="h-3 w-3" aria-hidden="true" />
            <span>Edit Image</span>
          </button>
        )}
        <img
          src={responsive?.src || activeUrl}
          srcSet={responsive?.srcSet}
          sizes={responsive?.sizes}
          alt={presentation.altText}
          referrerPolicy="no-referrer"
          loading="lazy"
          decoding="async"
          onError={handleError}
          style={{
            objectFit: effectiveFit,
            objectPosition: getFocalPositionStyle(effectiveFocal),
          }}
          className={frame.cssAspectRatio ? 'block h-full w-full' : 'block w-full h-auto'}
        />
      </div>
    );
  }

  return (
    <div
      data-slot-id={slotId}
      data-slot-empty="true"
      onClick={handleEditMedia}
      className={`relative w-full overflow-hidden ${
        flatFrame ? '' : 'border border-dashed'
      } ${frameSurfaceClass} ${effectiveAspectClass} ${widthCls} ${editChromeClass} ${containerClassName} flex flex-col items-center justify-center p-4 sm:p-6 text-center`}
    >
      <div
        className={`mb-2.5 flex h-10 w-10 items-center justify-center rounded-xl border ${
          isLight
            ? 'border-[#151515]/15 bg-[#F4F4EF] text-[#555555]'
            : 'border-[#F5F6F8]/14 bg-[#101323] text-[#C8F542]'
        }`}
      >
        <ImageIcon className="w-5 h-5" aria-hidden="true" />
      </div>
      <p
        className={`text-xs sm:text-sm font-bold leading-snug ${
          isLight ? 'text-[#151515]' : 'text-[#F5F6F8]'
        }`}
      >
        {emptyTitle}
      </p>
      <p
        className={`mt-1 text-[11px] sm:text-xs ${
          isLight ? 'text-[#555555]' : 'text-[#9BA3B8]'
        }`}
      >
        {isActivelyEditing ? 'Click to upload or choose Cloudinary media' : emptySubtitle}
      </p>
    </div>
  );
};

export default UploadableMediaCard;
