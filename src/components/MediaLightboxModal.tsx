import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export interface LightboxMediaItem {
  url: string;
  title: string;
  caption?: string;
  resourceType?: 'image' | 'video';
}

export interface MediaLightboxModalProps {
  item: LightboxMediaItem | null;
  onClose: () => void;
}

export const MediaLightboxModal: React.FC<MediaLightboxModalProps> = ({
  item,
  onClose,
}) => {
  useEffect(() => {
    if (!item) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [item, onClose]);

  if (!item) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={item.title}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 sm:p-8 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative max-w-5xl w-full overflow-hidden rounded-[22px] bg-[#141519] border border-white/15 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-white/10">
          <div className="min-w-0">
            <p className="text-sm font-bold text-white truncate">{item.title}</p>
            {item.caption && (
              <p className="text-xs font-mono-num text-[#C8F542] truncate">
                {item.caption}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close full-size media preview"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white hover:bg-white/10 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F542]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[78vh] overflow-auto bg-[#0B0C10] flex items-center justify-center p-3 sm:p-5">
          {item.resourceType === 'video' ? (
            <video
              src={item.url}
              controls
              autoPlay
              playsInline
              className="max-h-[72vh] w-full max-w-4xl rounded-lg bg-black object-contain"
            />
          ) : (
            <img
              src={item.url}
              alt={item.title}
              referrerPolicy="no-referrer"
              className="max-h-[72vh] w-auto max-w-full rounded-lg object-contain"
            />
          )}
        </div>
      </div>
    </div>
  );
};
