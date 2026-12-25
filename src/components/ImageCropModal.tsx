import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Crop, Loader2, RotateCcw, X } from 'lucide-react';
import {
  CloudinaryCropRect,
  StandardAspectPreset,
  applyCloudinaryCropToUrl,
  inferStandardAspectPreset,
  parseCloudinaryCropFromUrl,
  stripCloudinaryCropFromUrl,
} from '../utils/mediaLibrary';

export type CropAspectPreset = 'free' | '1:1' | '4:3' | '16:9' | '9:16';

export interface CropApplyResult {
  aspectPreset: CropAspectPreset;
  matchedAspectRatio: 'auto' | StandardAspectPreset;
  customAspect?: string;
  width: number;
  height: number;
  isReset: boolean;
}

export interface ImageCropModalProps {
  title: string;
  imageUrl: string;
  defaultAspect?: '16:9' | '4:3' | '1:1' | '9:16';
  onClose: () => void;
  onApplyCloudinaryCrop: (
    nextCroppedUrl: string,
    cropMeta?: CropApplyResult
  ) => Promise<{ ok: boolean; error?: string }>;
  onUploadCroppedFile?: (
    croppedFile: File,
    cropMeta?: CropApplyResult
  ) => Promise<{ ok: boolean; error?: string }>;
}

interface NormalizedBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

type DragMode =
  | 'move'
  | 'nw'
  | 'ne'
  | 'sw'
  | 'se'
  | 'n'
  | 's'
  | 'e'
  | 'w'
  | null;

const ASPECT_RATIO_VALUES: Record<Exclude<CropAspectPreset, 'free'>, number> = {
  '1:1': 1,
  '4:3': 4 / 3,
  '16:9': 16 / 9,
  '9:16': 9 / 16,
};

const MIN_NORM_SIZE = 0.08;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export const ImageCropModal: React.FC<ImageCropModalProps> = ({
  title,
  imageUrl,
  defaultAspect,
  onClose,
  onApplyCloudinaryCrop,
  onUploadCroppedFile,
}) => {
  const isCloudinary =
    imageUrl.includes('res.cloudinary.com') && imageUrl.includes('/upload/');
  const originalUrl = useMemo(
    () => (isCloudinary ? stripCloudinaryCropFromUrl(imageUrl) : imageUrl),
    [imageUrl, isCloudinary]
  );
  const initialCropRect = useMemo(
    () => (isCloudinary ? parseCloudinaryCropFromUrl(imageUrl) : null),
    [imageUrl, isCloudinary]
  );

  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(
    null
  );
  const [imageLoadFailed, setImageLoadFailed] = useState(false);
  const [aspectPreset, setAspectPreset] = useState<CropAspectPreset>(() => {
    if (initialCropRect) {
      const inferred = inferStandardAspectPreset(
        initialCropRect.width,
        initialCropRect.height
      );
      if (inferred !== 'auto') return inferred;
    }
    return 'free';
  });
  const [box, setBox] = useState<NormalizedBox>({ x: 0.05, y: 0.05, w: 0.9, h: 0.9 });
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragStateRef = useRef<{
    mode: DragMode;
    startClientX: number;
    startClientY: number;
    startBox: NormalizedBox;
  } | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, saving]);

  const handleImageLoaded = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    const nw = img.naturalWidth || 1000;
    const nh = img.naturalHeight || 1000;
    setNaturalSize({ w: nw, h: nh });
    setImageLoadFailed(false);

    if (initialCropRect && nw > 0 && nh > 0) {
      const nx = clamp(initialCropRect.x / nw, 0, 1 - MIN_NORM_SIZE);
      const ny = clamp(initialCropRect.y / nh, 0, 1 - MIN_NORM_SIZE);
      const nwNorm = clamp(initialCropRect.width / nw, MIN_NORM_SIZE, 1 - nx);
      const nhNorm = clamp(initialCropRect.height / nh, MIN_NORM_SIZE, 1 - ny);
      setBox({ x: nx, y: ny, w: nwNorm, h: nhNorm });
      const inferred = inferStandardAspectPreset(
        initialCropRect.width,
        initialCropRect.height
      );
      if (inferred !== 'auto') {
        setAspectPreset(inferred);
      }
    } else {
      setBox({ x: 0, y: 0, w: 1, h: 1 });
    }
  };

  const applyAspectPreset = useCallback(
    (preset: CropAspectPreset) => {
      setAspectPreset(preset);
      if (preset === 'free' || !naturalSize) return;

      const targetRatio = ASPECT_RATIO_VALUES[preset];
      const imgAspect = naturalSize.w / naturalSize.h;
      const normRatio = targetRatio / imgAspect;

      let w = 0.85;
      let h = w / normRatio;
      if (h > 0.88) {
        h = 0.88;
        w = h * normRatio;
      }
      if (w > 0.92) {
        w = 0.92;
        h = w / normRatio;
      }
      const x = clamp((1 - w) / 2, 0, 1 - w);
      const y = clamp((1 - h) / 2, 0, 1 - h);
      setBox({ x, y, w, h });
    },
    [naturalSize]
  );

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const drag = dragStateRef.current;
      const stage = stageRef.current;
      if (!drag || !stage) return;

      const rect = stage.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const dx = (e.clientX - drag.startClientX) / rect.width;
      const dy = (e.clientY - drag.startClientY) / rect.height;
      const sb = drag.startBox;

      if (drag.mode === 'move') {
        const nextX = clamp(sb.x + dx, 0, 1 - sb.w);
        const nextY = clamp(sb.y + dy, 0, 1 - sb.h);
        setBox({ ...sb, x: nextX, y: nextY });
        return;
      }

      const imgAspect =
        naturalSize && naturalSize.h > 0 ? naturalSize.w / naturalSize.h : 1;
      const lockedNormRatio =
        aspectPreset !== 'free'
          ? ASPECT_RATIO_VALUES[aspectPreset] / imgAspect
          : null;

      let left = sb.x;
      let top = sb.y;
      let right = sb.x + sb.w;
      let bottom = sb.y + sb.h;

      if (drag.mode?.includes('w')) {
        left = clamp(sb.x + dx, 0, right - MIN_NORM_SIZE);
      }
      if (drag.mode?.includes('e')) {
        right = clamp(sb.x + sb.w + dx, left + MIN_NORM_SIZE, 1);
      }
      if (drag.mode?.includes('n')) {
        top = clamp(sb.y + dy, 0, bottom - MIN_NORM_SIZE);
      }
      if (drag.mode?.includes('s')) {
        bottom = clamp(sb.y + sb.h + dy, top + MIN_NORM_SIZE, 1);
      }

      if (lockedNormRatio && lockedNormRatio > 0) {
        let nextW = right - left;
        let nextH = bottom - top;

        if (drag.mode === 'n' || drag.mode === 's') {
          nextW = nextH * lockedNormRatio;
          if (left + nextW > 1) {
            nextW = 1 - left;
            nextH = nextW / lockedNormRatio;
          }
          right = left + nextW;
          if (drag.mode === 'n') top = bottom - nextH;
          else bottom = top + nextH;
        } else {
          nextH = nextW / lockedNormRatio;
          if (drag.mode?.includes('n')) {
            if (bottom - nextH < 0) {
              nextH = bottom;
              nextW = nextH * lockedNormRatio;
            }
            top = bottom - nextH;
            if (drag.mode.includes('w')) left = right - nextW;
            else right = left + nextW;
          } else {
            if (top + nextH > 1) {
              nextH = 1 - top;
              nextW = nextH * lockedNormRatio;
            }
            bottom = top + nextH;
            if (drag.mode?.includes('w')) left = right - nextW;
            else right = left + nextW;
          }
        }
      }

      setBox({
        x: clamp(left, 0, 1 - MIN_NORM_SIZE),
        y: clamp(top, 0, 1 - MIN_NORM_SIZE),
        w: clamp(right - left, MIN_NORM_SIZE, 1),
        h: clamp(bottom - top, MIN_NORM_SIZE, 1),
      });
    };

    const handlePointerUp = () => {
      dragStateRef.current = null;
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [aspectPreset, naturalSize]);

  const startDrag = (mode: DragMode, e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragStateRef.current = {
      mode,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startBox: { ...box },
    };
  };

  const pixelRect: CloudinaryCropRect | null = useMemo(() => {
    if (!naturalSize) return null;
    const x = Math.max(0, Math.round(box.x * naturalSize.w));
    const y = Math.max(0, Math.round(box.y * naturalSize.h));
    const width = Math.max(10, Math.min(naturalSize.w - x, Math.round(box.w * naturalSize.w)));
    const height = Math.max(10, Math.min(naturalSize.h - y, Math.round(box.h * naturalSize.h)));
    return { x, y, width, height };
  }, [box, naturalSize]);

  const isFullImage =
    box.x <= 0.005 && box.y <= 0.005 && box.w >= 0.99 && box.h >= 0.99;

  const handleResetCrop = async () => {
    setAspectPreset('free');
    setBox({ x: 0, y: 0, w: 1, h: 1 });
    setErrorMsg(null);
    if (isCloudinary && initialCropRect) {
      setSaving(true);
      const resetUrl = applyCloudinaryCropToUrl(originalUrl, null);
      const resetMeta: CropApplyResult = {
        aspectPreset: 'free',
        matchedAspectRatio: 'auto',
        width: naturalSize?.w || 0,
        height: naturalSize?.h || 0,
        isReset: true,
      };
      const res = await onApplyCloudinaryCrop(resetUrl, resetMeta);
      setSaving(false);
      if (res.ok) {
        onClose();
      } else {
        setErrorMsg(res.error || 'Could not reset crop.');
      }
    }
  };

  const handleApplyCrop = async () => {
    if (!pixelRect || !naturalSize) {
      setErrorMsg('Wait for the image to finish loading before applying a crop.');
      return;
    }

    const matchedAspectRatio: CropApplyResult['matchedAspectRatio'] =
      aspectPreset !== 'free'
        ? aspectPreset
        : inferStandardAspectPreset(pixelRect.width, pixelRect.height);

    const cropMeta: CropApplyResult = {
      aspectPreset,
      matchedAspectRatio,
      customAspect:
        matchedAspectRatio === 'auto'
          ? `${pixelRect.width} / ${pixelRect.height}`
          : undefined,
      width: pixelRect.width,
      height: pixelRect.height,
      isReset: false,
    };

    setErrorMsg(null);
    setSaving(true);

    try {
      if (isCloudinary) {
        const nextUrl = isFullImage
          ? applyCloudinaryCropToUrl(originalUrl, null)
          : applyCloudinaryCropToUrl(originalUrl, pixelRect);
        const res = await onApplyCloudinaryCrop(nextUrl, cropMeta);
        setSaving(false);
        if (res.ok) {
          onClose();
        } else {
          setErrorMsg(res.error || 'Failed to save cropped image.');
        }
        return;
      }

      if (onUploadCroppedFile && imgRef.current) {
        const canvas = document.createElement('canvas');
        canvas.width = pixelRect.width;
        canvas.height = pixelRect.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('Browser canvas cropping is unavailable.');
        }
        ctx.drawImage(
          imgRef.current,
          pixelRect.x,
          pixelRect.y,
          pixelRect.width,
          pixelRect.height,
          0,
          0,
          pixelRect.width,
          pixelRect.height
        );

        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, 'image/webp', 0.92)
        );
        if (!blob) {
          throw new Error('Could not export cropped image.');
        }
        const safeSlug = title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')
          .slice(0, 40) || 'cropped-image';
        const file = new File([blob], `${safeSlug}-cropped.webp`, {
          type: 'image/webp',
        });
        const res = await onUploadCroppedFile(file, cropMeta);
        setSaving(false);
        if (res.ok) {
          onClose();
        } else {
          setErrorMsg(res.error || 'Could not upload cropped image.');
        }
        return;
      }

      setSaving(false);
      setErrorMsg('Upload the image to Cloudinary first to crop and save it.');
    } catch (err) {
      setSaving(false);
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to apply crop to this image.'
      );
    }
  };

  const modalNode = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Crop image for ${title}`}
      className="fixed inset-0 z-[170] flex items-center justify-center bg-black/85 p-3 sm:p-6 backdrop-blur-sm"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#F5F6F8]/15 bg-[#161A2E] text-[#F5F6F8] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#F5F6F8]/10 px-5 py-4">
          <div className="min-w-0">
            <p className="text-[11px] font-mono-num uppercase tracking-wider text-[#C8F542]">
              Interactive Image Cropper
            </p>
            <h3 className="truncate text-base sm:text-lg font-bold text-[#F5F6F8]">
              {title}
            </h3>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Close image cropper"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#F5F6F8]/15 bg-[#101323] text-[#9BA3B8] hover:text-[#F5F6F8] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Aspect Ratio Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F5F6F8]/10 bg-[#101323]/70 px-5 py-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-semibold text-[#9BA3B8]">
              Frame Ratio:
            </span>
            {(['free', '1:1', '4:3', '16:9', '9:16'] as const).map((preset) => {
              const active = aspectPreset === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => applyAspectPreset(preset)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#C8F542] text-[#101323]'
                      : 'border border-[#F5F6F8]/15 bg-[#161A2E] text-[#9BA3B8] hover:text-[#F5F6F8]'
                  }`}
                >
                  {preset === 'free' ? 'Free' : preset}
                  {defaultAspect && defaultAspect === preset ? ' (Slot)' : ''}
                </button>
              );
            })}
          </div>

          {pixelRect && (
            <span className="text-[11px] font-mono-num text-[#C8F542]">
              {pixelRect.width} x {pixelRect.height} px
            </span>
          )}
        </div>

        {/* Interactive Stage */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 flex flex-col items-center justify-center bg-[#0C0E1B]">
          {imageLoadFailed ? (
            <div className="rounded-xl border border-red-500/40 bg-[#161A2E] p-6 text-center max-w-md">
              <p className="text-sm font-bold text-red-300">
                Could not load image preview for cropping
              </p>
              <p className="mt-1 text-xs text-[#9BA3B8]">
                Check the image URL or upload a fresh file first.
              </p>
            </div>
          ) : (
            <div
              ref={stageRef}
              className="relative inline-block max-w-full select-none overflow-hidden rounded-lg border border-[#F5F6F8]/20 bg-[#101323] touch-none"
            >
              <img
                ref={imgRef}
                src={originalUrl}
                alt={title}
                referrerPolicy="no-referrer"
                onLoad={handleImageLoaded}
                onError={() => setImageLoadFailed(true)}
                draggable={false}
                className="block max-h-[52vh] w-auto max-w-full select-none object-contain"
              />

              {naturalSize && (
                <>
                  {/* Dimmed outer mask regions */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 bg-black/65"
                    style={{ height: `${box.y * 100}%` }}
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/65"
                    style={{ top: `${(box.y + box.h) * 100}%` }}
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute left-0 bg-black/65"
                    style={{
                      top: `${box.y * 100}%`,
                      height: `${box.h * 100}%`,
                      width: `${box.x * 100}%`,
                    }}
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute right-0 bg-black/65"
                    style={{
                      top: `${box.y * 100}%`,
                      height: `${box.h * 100}%`,
                      left: `${(box.x + box.w) * 100}%`,
                    }}
                  />

                  {/* Active Draggable Crop Box */}
                  <div
                    data-testid="crop-selection-box"
                    onPointerDown={(e) => startDrag('move', e)}
                    className="absolute cursor-move border-2 border-[#C8F542] shadow-[0_0_0_1px_rgba(16,19,35,0.85)]"
                    style={{
                      left: `${box.x * 100}%`,
                      top: `${box.y * 100}%`,
                      width: `${box.w * 100}%`,
                      height: `${box.h * 100}%`,
                    }}
                  >
                    {/* Rule-of-thirds grid lines */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-1/3 w-px bg-white/30"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-2/3 w-px bg-white/30"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-1/3 h-px bg-white/30"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-2/3 h-px bg-white/30"
                    />

                    {/* Corner Resize Handles */}
                    <button
                      type="button"
                      aria-label="Resize crop from top-left"
                      onPointerDown={(e) => startDrag('nw', e)}
                      className="absolute -left-2 -top-2 h-4 w-4 rounded-sm border border-[#101323] bg-[#C8F542] cursor-nwse-resize"
                    />
                    <button
                      type="button"
                      aria-label="Resize crop from top-right"
                      onPointerDown={(e) => startDrag('ne', e)}
                      className="absolute -right-2 -top-2 h-4 w-4 rounded-sm border border-[#101323] bg-[#C8F542] cursor-nesw-resize"
                    />
                    <button
                      type="button"
                      aria-label="Resize crop from bottom-left"
                      onPointerDown={(e) => startDrag('sw', e)}
                      className="absolute -bottom-2 -left-2 h-4 w-4 rounded-sm border border-[#101323] bg-[#C8F542] cursor-nesw-resize"
                    />
                    <button
                      type="button"
                      aria-label="Resize crop from bottom-right"
                      onPointerDown={(e) => startDrag('se', e)}
                      className="absolute -bottom-2 -right-2 h-4 w-4 rounded-sm border border-[#101323] bg-[#C8F542] cursor-nwse-resize"
                    />
                  </div>
                </>
              )}
            </div>
          )}

          {naturalSize && !imageLoadFailed && pixelRect && (
            <div className="mt-4 flex flex-col items-center gap-1.5 w-full">
              <p className="text-[11px] font-mono-num uppercase tracking-wider text-[#9BA3B8]">
                Live Crop Preview ({pixelRect.width} x {pixelRect.height} px)
              </p>
              <div
                data-testid="live-crop-preview"
                className="relative overflow-hidden rounded-xl border border-[#C8F542]/50 bg-[#101323] shadow-lg"
                style={{
                  width:
                    pixelRect.width >= pixelRect.height
                      ? 'min(220px, 60vw)'
                      : `${Math.max(96, Math.round(140 * (pixelRect.width / pixelRect.height)))}px`,
                  aspectRatio: `${pixelRect.width} / ${pixelRect.height}`,
                }}
              >
                <img
                  src={originalUrl}
                  alt={`${title} crop preview`}
                  referrerPolicy="no-referrer"
                  draggable={false}
                  className="pointer-events-none max-w-none select-none"
                  style={{
                    position: 'absolute',
                    width: `${(1 / Math.max(0.01, box.w)) * 100}%`,
                    height: `${(1 / Math.max(0.01, box.h)) * 100}%`,
                    left: `${-(box.x / Math.max(0.01, box.w)) * 100}%`,
                    top: `${-(box.y / Math.max(0.01, box.h)) * 100}%`,
                  }}
                />
              </div>
            </div>
          )}

          {errorMsg && (
            <p className="mt-3 text-xs font-medium text-red-300 text-center">
              {errorMsg}
            </p>
          )}
        </div>

        {/* Footer Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F5F6F8]/10 bg-[#161A2E] px-5 py-4">
          <button
            type="button"
            disabled={saving}
            onClick={handleResetCrop}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#F5F6F8]/15 bg-[#101323] px-3.5 py-2 text-xs font-semibold text-[#9BA3B8] hover:text-[#F5F6F8] cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset to Full Image</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="rounded-xl border border-[#F5F6F8]/15 px-4 py-2 text-xs font-semibold text-[#9BA3B8] hover:text-[#F5F6F8] cursor-pointer whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving || imageLoadFailed || !naturalSize}
              onClick={handleApplyCrop}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8F542] px-4 py-2 text-xs font-bold text-[#101323] hover:bg-[#d4f862] disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Crop className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{saving ? 'Applying Crop...' : 'Apply & Save Crop'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalNode, document.body);
  }
  return modalNode;
};
