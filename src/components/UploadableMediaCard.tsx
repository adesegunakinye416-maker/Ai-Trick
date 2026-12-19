import React, { useEffect, useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import {
  SectionAssignmentRecord,
  getCloudinaryResponsiveImageAttrs,
} from '../utils/mediaLibrary';
import {
  buildMediaCandidateUrls,
  buildPosterCandidateUrls,
} from '../utils/mediaFallback';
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
}) => {
  const [candidateIdx, setCandidateIdx] = useState(0);
  const [exhaustedUrl, setExhaustedUrl] = useState<string | null>(null);

  useEffect(() => {
    setCandidateIdx(0);
    setExhaustedUrl(null);
  }, [assignment?.secureUrl, assignment?.assignedAssetId]);

  if (assignment?.visible === false) {
    return null;
  }

  const hasLiveMedia = Boolean(
    assignment &&
      assignment.assignedAssetId &&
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

  const activeUrl = candidates[candidateIdx];
  const presentation = resolveSlotPresentation(assignment, {
    focalPosition: 'center',
    objectFit: 'cover',
    altText: emptyTitle,
  });

  const handleError = () => {
    if (candidateIdx + 1 < candidates.length) {
      setCandidateIdx((prev) => prev + 1);
    } else if (assignment?.secureUrl) {
      setExhaustedUrl(assignment.secureUrl);
    }
  };

  const isLight = theme === 'light';
  const frameSurfaceClass = isLight
    ? 'bg-[#E9E9E2] border-[#151515]/14 text-[#151515]'
    : 'bg-[#161A2E]/70 border-[#F5F6F8]/16 text-[#F5F6F8]';

  if (hasLiveMedia && activeUrl) {
    if (isVideo) {
      const posters = buildPosterCandidateUrls(assignment, null, 720);
      return (
        <div
          data-slot-id={slotId}
          className={`relative w-full overflow-hidden border ${frameSurfaceClass} ${aspectClass} ${containerClassName}`}
        >
          <video
            key={activeUrl}
            src={activeUrl}
            poster={posters[0] || undefined}
            controls
            playsInline
            preload="metadata"
            onError={handleError}
            className={`h-full w-full ${presentation.fitClass} ${presentation.focalClass}`}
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
        className={`relative w-full overflow-hidden border ${frameSurfaceClass} ${aspectClass} ${containerClassName}`}
      >
        <img
          src={responsive?.src || activeUrl}
          srcSet={responsive?.srcSet}
          sizes={responsive?.sizes}
          alt={presentation.altText}
          referrerPolicy="no-referrer"
          loading="lazy"
          decoding="async"
          onError={handleError}
          className={`h-full w-full ${presentation.fitClass} ${presentation.focalClass}`}
        />
      </div>
    );
  }

  return (
    <div
      data-slot-id={slotId}
      data-slot-empty="true"
      className={`relative w-full overflow-hidden border border-dashed ${frameSurfaceClass} ${aspectClass} ${containerClassName} flex flex-col items-center justify-center p-4 sm:p-6 text-center`}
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
        {emptySubtitle}
      </p>
    </div>
  );
};

export default UploadableMediaCard;
