import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Crop,
  Eye,
  EyeOff,
  Film,
  Image as ImageIcon,
  Loader2,
  Plus,
  Search,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { useOptionalVisualEditor } from '../../context/VisualEditorContext';
import type { CropApplyResult } from '../ImageCropModal';
import {
  MediaAssetRecord,
  MediaFocalPosition,
  MediaObjectFit,
  inferStandardAspectPreset,
  parseCloudinaryCropFromUrl,
  parseCustomAspectRatio,
  resolveCroppedMediaFrame,
} from '../../utils/mediaLibrary';
import {
  Section2Block,
  Section2StripVideoItem,
  addVideoToStrip,
  moveVideoInStrip,
  removeVideoFromStrip,
  updateSection2Block,
  updateVideoInStrip,
} from '../../utils/section2SalesLetter';
import {
  MediaAspectChoice,
  MediaPresentationOverride,
  MediaWidthChoice,
  getFocalPositionStyle,
} from '../../utils/visualEditor';
import { BlockMediaAspectRatio, PageBlockMediaSlot, createEmptyMediaSlot } from '../../utils/pageBuilder';

const FOCAL_POSITIONS: Array<{ id: MediaFocalPosition; label: string }> = [
  { id: 'top', label: 'Top' },
  { id: 'top-center', label: 'Upper' },
  { id: 'center', label: 'Center' },
  { id: 'bottom', label: 'Bottom' },
  { id: 'left', label: 'Left' },
  { id: 'right', label: 'Right' },
];

export const MediaInspectorModal: React.FC = () => {
  const ve = useOptionalVisualEditor();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const posterInputRef = useRef<HTMLInputElement | null>(null);
  const stripVideoInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<'media' | 'library' | 'settings'>('media');
  const [libraryFilter, setLibraryFilter] = useState<'all' | 'image' | 'video'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [uploadingPct, setUploadingPct] = useState<number | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [pickingPosterMode, setPickingPosterMode] = useState(false);
  const [isDragOverStage, setIsDragOverStage] = useState(false);

  const target = ve?.selectedMediaTarget || null;

  useEffect(() => {
    if (!target || !ve) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        ve.closeMediaInspector();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [target, ve]);

  const currentInfo = useMemo(() => {
    if (!ve || !target) return null;

    if (target.kind === 'assignment') {
      const rec = ve.activeAssignments[target.slotId];
      const meta = ve.activeMediaSettings[target.slotId] || {};
      const url = rec?.secureUrl || '';
      const resolvedFrame = resolveCroppedMediaFrame({
        url,
        explicitAspectRatio: meta.aspectRatio,
        customAspect: meta.customAspect,
        fallbackAspectRatio: target.defaultAspect || '16:9',
        explicitObjectFit: meta.objectFit || rec?.objectFit,
        fallbackObjectFit: 'contain',
      });
      return {
        mediaKey: target.slotId,
        resourceType:
          rec?.resourceType === 'video'
            ? ('video' as const)
            : rec?.resourceType === 'image'
              ? ('image' as const)
              : ('none' as const),
        secureUrl: url,
        posterUrl: meta.posterUrl || rec?.posterUrl || '',
        title: rec?.assetTitle || target.title,
        altText: rec?.altText || '',
        visible: rec ? rec.visible !== false : true,
        aspectRatio: resolvedFrame.effectiveAspectRatio as MediaAspectChoice,
        cssAspectRatio: resolvedFrame.cssAspectRatio,
        objectFit: resolvedFrame.effectiveObjectFit,
        focalPosition: (meta.focalPosition || rec?.focalPosition || 'center') as MediaFocalPosition,
        maxWidth: (meta.maxWidth || 'full') as MediaWidthChoice,
        autoPlay: meta.autoPlay ?? true,
        muted: meta.muted ?? true,
        loop: meta.loop ?? true,
        controls: meta.controls ?? true,
      };
    }

    if (target.kind === 'page-block') {
      const sec = ve.activePageSections.find((s) => s.sectionId === target.sectionId);
      const blk = sec?.blocks.find((b) => b.id === target.blockId);
      const slot: PageBlockMediaSlot =
        target.side === 'left'
          ? blk?.leftMedia || createEmptyMediaSlot()
          : target.side === 'right'
            ? blk?.rightMedia || createEmptyMediaSlot()
            : target.side === 'attached'
              ? blk?.attachedMedia || createEmptyMediaSlot()
              : blk?.media || createEmptyMediaSlot();
      const mediaKey = `${target.blockId}_${target.side}`;
      const meta = ve.activeMediaSettings[mediaKey] || {};
      const blockAspect =
        target.side === 'single'
          ? blk?.aspectRatio
          : target.side === 'attached'
            ? blk?.mediaAspectRatio
            : blk?.pairedAspectRatio;
      const resolvedFrame = resolveCroppedMediaFrame({
        url: slot.secureUrl || '',
        explicitAspectRatio: meta.aspectRatio || blockAspect,
        customAspect: meta.customAspect,
        fallbackAspectRatio: '16:9',
        explicitObjectFit: meta.objectFit || slot.objectFit,
        fallbackObjectFit: 'contain',
      });
      return {
        mediaKey,
        resourceType: slot.resourceType,
        secureUrl: slot.secureUrl || '',
        posterUrl: meta.posterUrl || slot.posterUrl || '',
        title: slot.title || target.title,
        altText: slot.caption || '',
        visible: !meta.hidden,
        aspectRatio: resolvedFrame.effectiveAspectRatio as MediaAspectChoice,
        cssAspectRatio: resolvedFrame.cssAspectRatio,
        objectFit: resolvedFrame.effectiveObjectFit,
        focalPosition: (meta.focalPosition || slot.focalPosition || 'center') as MediaFocalPosition,
        maxWidth: (meta.maxWidth || blk?.maxWidth || 'full') as MediaWidthChoice,
        autoPlay: meta.autoPlay ?? true,
        muted: meta.muted ?? true,
        loop: meta.loop ?? true,
        controls: meta.controls ?? true,
      };
    }

    if (target.kind === 'section2-media') {
      const blk = ve.activeSection2SalesLetter.blocks.find(
        (b) => b.id === target.blockId
      );
      const mediaKey = `s2_${target.blockId}`;
      const meta = ve.activeMediaSettings[mediaKey] || {};
      const resolvedFrame = resolveCroppedMediaFrame({
        url: blk?.secureUrl || '',
        explicitAspectRatio: meta.aspectRatio || blk?.aspectRatio,
        customAspect: meta.customAspect,
        fallbackAspectRatio: '16:9',
        explicitObjectFit: meta.objectFit,
        fallbackObjectFit: 'contain',
      });
      return {
        mediaKey,
        resourceType: blk?.secureUrl
          ? blk.resourceType === 'video'
            ? ('video' as const)
            : ('image' as const)
          : ('none' as const),
        secureUrl: blk?.secureUrl || '',
        posterUrl: meta.posterUrl || blk?.posterUrl || '',
        title: blk?.title || target.title,
        altText: blk?.caption || '',
        visible: !meta.hidden,
        aspectRatio: resolvedFrame.effectiveAspectRatio as MediaAspectChoice,
        cssAspectRatio: resolvedFrame.cssAspectRatio,
        objectFit: resolvedFrame.effectiveObjectFit,
        focalPosition: (meta.focalPosition || 'center') as MediaFocalPosition,
        maxWidth: (meta.maxWidth || 'full') as MediaWidthChoice,
        autoPlay: meta.autoPlay ?? false,
        muted: meta.muted ?? true,
        loop: meta.loop ?? true,
        controls: meta.controls ?? true,
      };
    }

    if (target.kind === 'section2-attached') {
      const blk = ve.activeSection2SalesLetter.blocks.find(
        (b) => b.id === target.blockId
      );
      const att = blk?.attachedMedia;
      const mediaKey = `s2_${target.blockId}_attached`;
      const meta = ve.activeMediaSettings[mediaKey] || {};
      const resolvedFrame = resolveCroppedMediaFrame({
        url: att?.secureUrl || '',
        explicitAspectRatio: meta.aspectRatio || att?.aspectRatio,
        customAspect: meta.customAspect,
        fallbackAspectRatio: '16:9',
        explicitObjectFit: meta.objectFit || att?.objectFit,
        fallbackObjectFit: 'contain',
      });
      return {
        mediaKey,
        resourceType: att?.secureUrl
          ? att.resourceType === 'video'
            ? ('video' as const)
            : ('image' as const)
          : ('none' as const),
        secureUrl: att?.secureUrl || '',
        posterUrl: meta.posterUrl || att?.posterUrl || '',
        title: att?.title || target.title,
        altText: att?.caption || '',
        visible: !meta.hidden,
        aspectRatio: resolvedFrame.effectiveAspectRatio as MediaAspectChoice,
        cssAspectRatio: resolvedFrame.cssAspectRatio,
        objectFit: resolvedFrame.effectiveObjectFit,
        focalPosition: (meta.focalPosition || att?.focalPosition || 'center') as MediaFocalPosition,
        maxWidth: (meta.maxWidth || 'full') as MediaWidthChoice,
        autoPlay: meta.autoPlay ?? true,
        muted: meta.muted ?? true,
        loop: meta.loop ?? true,
        controls: meta.controls ?? true,
      };
    }

    if (target.kind === 'inline-text-media') {
      const meta = ve.activeMediaSettings[target.mediaKey] || {};
      const resolvedFrame = resolveCroppedMediaFrame({
        url: meta.inlineMediaUrl || '',
        explicitAspectRatio: meta.aspectRatio,
        customAspect: meta.customAspect,
        fallbackAspectRatio: target.defaultAspect || '16:9',
        explicitObjectFit: meta.objectFit,
        fallbackObjectFit: 'contain',
      });
      return {
        mediaKey: target.mediaKey,
        resourceType: meta.inlineMediaUrl
          ? meta.inlineResourceType === 'video'
            ? ('video' as const)
            : ('image' as const)
          : ('none' as const),
        secureUrl: meta.inlineMediaUrl || '',
        posterUrl: meta.posterUrl || '',
        title: meta.inlineTitle || target.title,
        altText: meta.inlineCaption || '',
        visible: !meta.hidden,
        aspectRatio: resolvedFrame.effectiveAspectRatio as MediaAspectChoice,
        cssAspectRatio: resolvedFrame.cssAspectRatio,
        objectFit: resolvedFrame.effectiveObjectFit,
        focalPosition: (meta.focalPosition || 'center') as MediaFocalPosition,
        maxWidth: (meta.maxWidth || 'full') as MediaWidthChoice,
        autoPlay: meta.autoPlay ?? true,
        muted: meta.muted ?? true,
        loop: meta.loop ?? true,
        controls: meta.controls ?? true,
      };
    }

    return null;
  }, [ve, target]);

  const stripBlock: Section2Block | null = useMemo(() => {
    if (!ve || !target || target.kind !== 'section2-strip') return null;
    return (
      ve.activeSection2SalesLetter.blocks.find((b) => b.id === target.blockId) ||
      null
    );
  }, [ve, target]);

  const filteredAssets = useMemo(() => {
    if (!ve) return [];
    const q = searchQuery.trim().toLowerCase();
    return ve.mediaLibraryAssets.filter((asset) => {
      if (pickingPosterMode && asset.resourceType !== 'image') return false;
      if (
        !pickingPosterMode &&
        target?.kind === 'section2-strip' &&
        libraryFilter !== 'all' &&
        asset.resourceType !== libraryFilter
      ) {
        return false;
      }
      if (
        !pickingPosterMode &&
        target &&
        target.kind !== 'section2-strip' &&
        target.expectedType !== 'any' &&
        asset.resourceType !== target.expectedType
      ) {
        return false;
      }
      if (!pickingPosterMode && libraryFilter !== 'all' && asset.resourceType !== libraryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        asset.title.toLowerCase().includes(q) ||
        asset.category.toLowerCase().includes(q) ||
        asset.publicId.toLowerCase().includes(q)
      );
    });
  }, [ve, searchQuery, pickingPosterMode, libraryFilter, target]);

  if (!ve || !target) {
    return null;
  }

  const applyAssetToTarget = (asset: MediaAssetRecord, cropMeta?: CropApplyResult) => {
    setLocalError(null);
    if (pickingPosterMode) {
      if (target.kind === 'assignment') {
        ve.updateSlotAssignment(target.slotId, { posterUrl: asset.secureUrl });
        ve.updateMediaSettings(target.slotId, { posterUrl: asset.secureUrl });
      } else if (target.kind === 'page-block') {
        ve.updateMediaSettings(`${target.blockId}_${target.side}`, {
          posterUrl: asset.secureUrl,
        });
      } else if (target.kind === 'section2-media') {
        ve.updateSection2Document((prev) => ({
          ...prev,
          blocks: updateSection2Block(prev.blocks, target.blockId, {
            posterUrl: asset.secureUrl,
          }),
        }));
      } else if (target.kind === 'section2-attached') {
        ve.updateSection2Document((prev) => {
          const existing = prev.blocks.find((b) => b.id === target.blockId)?.attachedMedia;
          if (!existing) return prev;
          return {
            ...prev,
            blocks: updateSection2Block(prev.blocks, target.blockId, {
              attachedMedia: { ...existing, posterUrl: asset.secureUrl },
            }),
          };
        });
      } else if (target.kind === 'inline-text-media') {
        ve.updateMediaSettings(target.mediaKey, { posterUrl: asset.secureUrl });
      }
      setPickingPosterMode(false);
      setActiveTab('settings');
      return;
    }

    const existingUrlCrop =
      asset.resourceType === 'image' ? parseCloudinaryCropFromUrl(asset.secureUrl) : null;
    const cropPatch: Partial<MediaPresentationOverride> = cropMeta
      ? {
          aspectRatio: cropMeta.isReset
            ? asset.resourceType === 'video'
              ? '16:9'
              : 'auto'
            : cropMeta.matchedAspectRatio,
          customAspect: cropMeta.isReset ? '' : cropMeta.customAspect || '',
          objectFit: (cropMeta.isReset
            ? asset.resourceType === 'video'
              ? 'cover'
              : 'contain'
            : 'cover') as MediaObjectFit,
        }
      : existingUrlCrop
        ? {
            aspectRatio: inferStandardAspectPreset(
              existingUrlCrop.width,
              existingUrlCrop.height
            ),
            customAspect: `${existingUrlCrop.width} / ${existingUrlCrop.height}`,
            objectFit: 'cover' as MediaObjectFit,
          }
        : {
            aspectRatio: asset.resourceType === 'video' ? '16:9' : 'auto',
            customAspect: '',
            objectFit: (asset.resourceType === 'video' ? 'cover' : 'contain') as MediaObjectFit,
          };

    if (target.kind === 'assignment') {
      ve.updateSlotAssignment(target.slotId, {
        assignedAssetId: asset.id,
        publicId: asset.publicId,
        secureUrl: asset.secureUrl,
        resourceType: asset.resourceType,
        assetTitle: asset.title,
        altText: asset.altText || asset.title,
        visible: true,
        ...(cropPatch.objectFit ? { objectFit: cropPatch.objectFit } : {}),
      });
      ve.updateMediaSettings(target.slotId, { hidden: false, ...cropPatch });
      setActiveTab('media');
      return;
    }

    if (target.kind === 'page-block') {
      const sec = ve.activePageSections.find((s) => s.sectionId === target.sectionId);
      const blk = sec?.blocks.find((b) => b.id === target.blockId);
      const prevSlot =
        target.side === 'left'
          ? blk?.leftMedia || createEmptyMediaSlot()
          : target.side === 'right'
            ? blk?.rightMedia || createEmptyMediaSlot()
            : target.side === 'attached'
              ? blk?.attachedMedia || createEmptyMediaSlot()
              : blk?.media || createEmptyMediaSlot();
      const nextSlot: PageBlockMediaSlot = {
        ...prevSlot,
        assetId: asset.id,
        publicId: asset.publicId,
        secureUrl: asset.secureUrl,
        resourceType: asset.resourceType,
        title: asset.title,
        caption: prevSlot.caption || asset.altText || '',
        ...(cropPatch.objectFit ? { objectFit: cropPatch.objectFit } : {}),
      };
      ve.updatePageBlock(target.sectionId, target.blockId, {
        ...(target.side === 'left'
          ? { leftMedia: nextSlot }
          : target.side === 'right'
            ? { rightMedia: nextSlot }
            : target.side === 'attached'
              ? {
                  attachedMedia: nextSlot,
                  mediaLayout: blk?.mediaLayout || 'below',
                  mediaAspectRatio:
                    (cropPatch.aspectRatio as BlockMediaAspectRatio) || 'auto',
                }
              : {
                  media: nextSlot,
                  ...(cropPatch.aspectRatio
                    ? { aspectRatio: cropPatch.aspectRatio as BlockMediaAspectRatio }
                    : {}),
                }),
        ...(cropPatch.aspectRatio &&
        (target.side === 'left' || target.side === 'right') &&
        cropPatch.aspectRatio !== 'auto'
          ? { pairedAspectRatio: cropPatch.aspectRatio }
          : {}),
      });
      ve.updateMediaSettings(`${target.blockId}_${target.side}`, cropPatch);
      setActiveTab('media');
      return;
    }

    if (target.kind === 'section2-media') {
      ve.updateSection2Document((prev) => ({
        ...prev,
        blocks: updateSection2Block(prev.blocks, target.blockId, {
          assetId: asset.id,
          publicId: asset.publicId,
          secureUrl: asset.secureUrl,
          resourceType: asset.resourceType,
          title: asset.title,
          caption: asset.altText || '',
          ...(cropPatch.aspectRatio ? { aspectRatio: cropPatch.aspectRatio } : {}),
        }),
      }));
      ve.updateMediaSettings(`s2_${target.blockId}`, cropPatch);
      setActiveTab('media');
      return;
    }

    if (target.kind === 'section2-attached') {
      ve.updateSection2Document((prev) => {
        const existing = prev.blocks.find((b) => b.id === target.blockId)?.attachedMedia;
        return {
          ...prev,
          blocks: updateSection2Block(prev.blocks, target.blockId, {
            attachedMedia: {
              assetId: asset.id,
              publicId: asset.publicId,
              secureUrl: asset.secureUrl,
              posterUrl: existing?.posterUrl || '',
              resourceType: asset.resourceType,
              title: asset.title,
              caption: existing?.caption || asset.altText || '',
              aspectRatio:
                cropPatch.aspectRatio || (asset.resourceType === 'video' ? '16:9' : 'auto'),
              layout: existing?.layout || 'below',
              objectFit: cropPatch.objectFit || (asset.resourceType === 'video' ? 'cover' : 'contain'),
              focalPosition: existing?.focalPosition || 'center',
            },
          }),
        };
      });
      ve.updateMediaSettings(`s2_${target.blockId}_attached`, cropPatch);
      setActiveTab('media');
      return;
    }

    if (target.kind === 'inline-text-media') {
      ve.updateMediaSettings(target.mediaKey, {
        inlineMediaUrl: asset.secureUrl,
        inlinePublicId: asset.publicId,
        inlineResourceType: asset.resourceType,
        inlineTitle: asset.title,
        hidden: false,
        ...cropPatch,
      });
      setActiveTab('media');
      return;
    }

    if (target.kind === 'section2-strip') {
      ve.updateSection2Document((prev) => ({
        ...prev,
        blocks: addVideoToStrip(prev.blocks, target.blockId, {
          assetId: asset.id,
          publicId: asset.publicId,
          secureUrl: asset.secureUrl,
          posterUrl: '',
          resourceType: asset.resourceType,
          title: asset.title,
        }),
      }));
      setActiveTab('media');
    }
  };

  const handleUploadSelection = async (
    file: File,
    forcedType?: 'image' | 'video'
  ) => {
    setLocalError(null);
    const detectedType: 'image' | 'video' =
      forcedType || (file.type.startsWith('video/') ? 'video' : 'image');

    if (
      !pickingPosterMode &&
      target.kind !== 'section2-strip' &&
      target.expectedType !== 'any' &&
      detectedType !== target.expectedType
    ) {
      setLocalError(
        `This slot expects a ${target.expectedType}. Please select a ${target.expectedType} file.`
      );
      return;
    }

    setUploadingPct(3);
    const res = await ve.uploadMediaFile({
      file,
      resourceType: detectedType,
      category:
        detectedType === 'video' ? 'AI Video Examples' : 'General Website Media',
      title: file.name.replace(/\.[^/.]+$/, ''),
      onProgress: (pct) => setUploadingPct(pct),
    });
    setUploadingPct(null);

    if (!res.ok || !res.asset) {
      setLocalError(res.error || 'Upload failed.');
      return;
    }
    applyAssetToTarget(res.asset);
  };

  const handleOpenCropper = () => {
    if (!currentInfo || currentInfo.resourceType !== 'image' || !currentInfo.secureUrl) {
      return;
    }

    const defaultCropAspect =
      currentInfo.aspectRatio === 'auto'
        ? undefined
        : currentInfo.aspectRatio;

    ve.openCropModal({
      title: currentInfo.title,
      imageUrl: currentInfo.secureUrl,
      defaultAspect: defaultCropAspect,
      applyCroppedUrl: (nextUrl, cropMeta) => {
        const nextCrop = parseCloudinaryCropFromUrl(nextUrl);
        const resolvedAspect: MediaAspectChoice = cropMeta?.isReset
          ? currentInfo.resourceType === 'video'
            ? '16:9'
            : 'auto'
          : cropMeta?.matchedAspectRatio ||
            (nextCrop
              ? inferStandardAspectPreset(nextCrop.width, nextCrop.height)
              : currentInfo.aspectRatio);
        const resolvedCustomAspect = cropMeta?.isReset
          ? ''
          : cropMeta?.customAspect ||
            (nextCrop && resolvedAspect === 'auto'
              ? `${nextCrop.width} / ${nextCrop.height}`
              : '');
        const resolvedFit: MediaObjectFit = cropMeta?.isReset
          ? currentInfo.resourceType === 'video'
            ? 'cover'
            : 'contain'
          : 'cover';

        if (target.kind === 'assignment') {
          ve.updateSlotAssignment(target.slotId, {
            secureUrl: nextUrl,
            objectFit: resolvedFit,
          });
          ve.updateMediaSettings(target.slotId, {
            aspectRatio: resolvedAspect,
            customAspect: resolvedCustomAspect,
            objectFit: resolvedFit,
          });
        } else if (target.kind === 'page-block') {
          const sec = ve.activePageSections.find(
            (s) => s.sectionId === target.sectionId
          );
          const blk = sec?.blocks.find((b) => b.id === target.blockId);
          const prevSlot =
            target.side === 'left'
              ? blk?.leftMedia || createEmptyMediaSlot()
              : target.side === 'right'
                ? blk?.rightMedia || createEmptyMediaSlot()
                : target.side === 'attached'
                  ? blk?.attachedMedia || createEmptyMediaSlot()
                  : blk?.media || createEmptyMediaSlot();
          const updatedSlot = {
            ...prevSlot,
            secureUrl: nextUrl,
            objectFit: resolvedFit,
          };
          ve.updatePageBlock(target.sectionId, target.blockId, {
            ...(target.side === 'left'
              ? { leftMedia: updatedSlot }
              : target.side === 'right'
                ? { rightMedia: updatedSlot }
                : target.side === 'attached'
                  ? {
                      attachedMedia: updatedSlot,
                      mediaAspectRatio: resolvedAspect as BlockMediaAspectRatio,
                    }
                  : {
                      media: updatedSlot,
                      aspectRatio: resolvedAspect as BlockMediaAspectRatio,
                    }),
            ...(target.side === 'left' || target.side === 'right'
              ? resolvedAspect !== 'auto'
                ? { pairedAspectRatio: resolvedAspect }
                : {}
              : {}),
          });
          ve.updateMediaSettings(`${target.blockId}_${target.side}`, {
            aspectRatio: resolvedAspect,
            customAspect: resolvedCustomAspect,
            objectFit: resolvedFit,
          });
        } else if (target.kind === 'section2-media') {
          ve.updateSection2Document((prev) => ({
            ...prev,
            blocks: updateSection2Block(prev.blocks, target.blockId, {
              secureUrl: nextUrl,
              aspectRatio: resolvedAspect,
            }),
          }));
          ve.updateMediaSettings(`s2_${target.blockId}`, {
            aspectRatio: resolvedAspect,
            customAspect: resolvedCustomAspect,
            objectFit: resolvedFit,
          });
        } else if (target.kind === 'section2-attached') {
          ve.updateSection2Document((prev) => {
            const existing = prev.blocks.find((b) => b.id === target.blockId)?.attachedMedia;
            if (!existing) return prev;
            return {
              ...prev,
              blocks: updateSection2Block(prev.blocks, target.blockId, {
                attachedMedia: {
                  ...existing,
                  secureUrl: nextUrl,
                  aspectRatio: resolvedAspect,
                  objectFit: resolvedFit,
                },
              }),
            };
          });
          ve.updateMediaSettings(`s2_${target.blockId}_attached`, {
            aspectRatio: resolvedAspect,
            customAspect: resolvedCustomAspect,
            objectFit: resolvedFit,
          });
        } else if (target.kind === 'inline-text-media') {
          ve.updateMediaSettings(target.mediaKey, {
            inlineMediaUrl: nextUrl,
            aspectRatio: resolvedAspect,
            customAspect: resolvedCustomAspect,
            objectFit: resolvedFit,
          });
        }
      },
      uploadCroppedFile: async (file, cropMeta) => {
        const up = await ve.uploadMediaFile({
          file,
          resourceType: 'image',
          title: `${currentInfo.title} (Cropped)`,
        });
        if (!up.ok || !up.asset) {
          return { ok: false, error: up.error || 'Could not upload cropped image.' };
        }
        applyAssetToTarget(up.asset, cropMeta);
        return { ok: true };
      },
    });
  };

  const handlePatchSettings = (patch: Partial<MediaPresentationOverride>) => {
    if (!currentInfo) return;
    ve.updateMediaSettings(currentInfo.mediaKey, patch);

    if (target.kind === 'assignment') {
      ve.updateSlotAssignment(target.slotId, {
        ...(patch.focalPosition ? { focalPosition: patch.focalPosition } : {}),
        ...(patch.objectFit ? { objectFit: patch.objectFit } : {}),
        ...(patch.hidden !== undefined ? { visible: !patch.hidden } : {}),
      });
    } else if (target.kind === 'page-block') {
      const sec = ve.activePageSections.find((s) => s.sectionId === target.sectionId);
      const blk = sec?.blocks.find((b) => b.id === target.blockId);
      const slot =
        target.side === 'left'
          ? blk?.leftMedia || createEmptyMediaSlot()
          : target.side === 'right'
            ? blk?.rightMedia || createEmptyMediaSlot()
            : target.side === 'attached'
              ? blk?.attachedMedia || createEmptyMediaSlot()
              : blk?.media || createEmptyMediaSlot();
      const updatedSlot = {
        ...slot,
        ...(patch.focalPosition ? { focalPosition: patch.focalPosition } : {}),
        ...(patch.objectFit ? { objectFit: patch.objectFit } : {}),
      };
      ve.updatePageBlock(target.sectionId, target.blockId, {
        ...(target.side === 'left'
          ? { leftMedia: updatedSlot }
          : target.side === 'right'
            ? { rightMedia: updatedSlot }
            : target.side === 'attached'
              ? { attachedMedia: updatedSlot }
              : { media: updatedSlot }),
        ...(patch.aspectRatio && target.side === 'single'
          ? { aspectRatio: patch.aspectRatio as BlockMediaAspectRatio }
          : {}),
        ...(patch.aspectRatio && target.side === 'attached'
          ? { mediaAspectRatio: patch.aspectRatio as BlockMediaAspectRatio }
          : {}),
        ...(patch.aspectRatio &&
        (target.side === 'left' || target.side === 'right') &&
        patch.aspectRatio !== 'auto'
          ? { pairedAspectRatio: patch.aspectRatio }
          : {}),
        ...(patch.maxWidth && target.side === 'single'
          ? { maxWidth: patch.maxWidth }
          : {}),
      });
    } else if (target.kind === 'section2-media') {
      if (
        patch.aspectRatio === '16:9' ||
        patch.aspectRatio === '4:3' ||
        patch.aspectRatio === '1:1' ||
        patch.aspectRatio === '9:16' ||
        patch.aspectRatio === 'auto'
      ) {
        ve.updateSection2Document((prev) => ({
          ...prev,
          blocks: updateSection2Block(prev.blocks, target.blockId, {
            aspectRatio: patch.aspectRatio,
          }),
        }));
      }
    } else if (target.kind === 'section2-attached') {
      ve.updateSection2Document((prev) => {
        const existing = prev.blocks.find((b) => b.id === target.blockId)?.attachedMedia;
        if (!existing) return prev;
        return {
          ...prev,
          blocks: updateSection2Block(prev.blocks, target.blockId, {
            attachedMedia: {
              ...existing,
              ...(patch.aspectRatio ? { aspectRatio: patch.aspectRatio } : {}),
              ...(patch.focalPosition ? { focalPosition: patch.focalPosition } : {}),
              ...(patch.objectFit ? { objectFit: patch.objectFit } : {}),
            },
          }),
        };
      });
    }
  };

  const expectedMediaType =
    target.kind === 'section2-strip' ? 'any' : target.expectedType;

  const uploadActionLabel = pickingPosterMode
    ? 'Upload Poster Image'
    : expectedMediaType === 'image'
      ? currentInfo?.secureUrl
        ? 'Upload Replacement Image'
        : 'Upload Image'
      : expectedMediaType === 'video'
        ? currentInfo?.secureUrl
          ? 'Upload Replacement Video'
          : 'Upload Video'
        : currentInfo?.secureUrl
          ? 'Upload Replacement'
          : 'Upload Image / Video';

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Edit Media: ${target.title}`}
      data-testid="media-inspector-modal"
      className="fixed inset-0 z-[150] flex items-center justify-center bg-black/80 p-3 sm:p-6 backdrop-blur-sm"
      onClick={ve.closeMediaInspector}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#161A2E] text-[#F5F6F8] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5">
          <div className="min-w-0">
            <p className="text-[10px] font-mono-num uppercase tracking-wider text-[#C8F542]">
              {target.kind === 'section2-strip'
                ? 'Animated Video Strip Manager'
                : 'Visual Media Editor'}
            </p>
            <h3 className="truncate text-base font-bold text-[#F5F6F8]">
              {target.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={ve.closeMediaInspector}
            aria-label="Close media editor"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-[#101323] text-[#9BA3B8] hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        {target.kind !== 'section2-strip' && (
          <div className="flex items-center gap-1.5 border-b border-white/10 bg-[#101323]/70 px-5 py-2">
            {(
              [
                { id: 'media', label: 'Preview & Upload' },
                { id: 'library', label: 'Cloudinary Library' },
                { id: 'settings', label: 'Framing & Playback' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setPickingPosterMode(false);
                  setActiveTab(tab.id);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'bg-[#C8F542] text-[#101323]'
                    : 'text-[#9BA3B8] hover:bg-white/5 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {target.kind !== 'section2-strip' && (
            <input
              ref={fileInputRef}
              type="file"
              accept={
                pickingPosterMode || target.expectedType === 'image'
                  ? 'image/*'
                  : target.expectedType === 'video'
                    ? 'video/*'
                    : 'image/*,video/*'
              }
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  handleUploadSelection(f, pickingPosterMode ? 'image' : undefined);
                }
                e.target.value = '';
              }}
            />
          )}

          {localError && (
            <div className="rounded-xl border border-red-400/40 bg-red-500/15 px-3.5 py-2.5 text-xs text-red-200">
              {localError}
            </div>
          )}

          {uploadingPct !== null && (
            <div className="rounded-xl border border-[#C8F542]/40 bg-[#101323] p-3">
              <div className="flex items-center justify-between text-xs font-semibold text-[#C8F542]">
                <span className="flex items-center gap-1.5">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Uploading to Cloudinary...</span>
                </span>
                <span>{uploadingPct}%</span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full bg-[#C8F542] transition-all"
                  style={{ width: `${uploadingPct}%` }}
                />
              </div>
            </div>
          )}

          {/* SECTION 2 ANIMATED VIDEO STRIP EDITOR */}
          {target.kind === 'section2-strip' && stripBlock && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-semibold text-[#9BA3B8] mb-1">
                    Direction
                  </label>
                  <select
                    value={stripBlock.direction || 'rtl'}
                    onChange={(e) =>
                      ve.updateSection2Document((prev) => ({
                        ...prev,
                        blocks: updateSection2Block(prev.blocks, stripBlock.id, {
                          direction: e.target.value as 'rtl' | 'ltr',
                        }),
                      }))
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#101323] px-3 py-2 text-xs text-white"
                  >
                    <option value="rtl">Right to Left (Continuous)</option>
                    <option value="ltr">Left to Right (Continuous)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#9BA3B8] mb-1">
                    Motion Speed
                  </label>
                  <select
                    value={stripBlock.speed || 'normal'}
                    onChange={(e) =>
                      ve.updateSection2Document((prev) => ({
                        ...prev,
                        blocks: updateSection2Block(prev.blocks, stripBlock.id, {
                          speed: e.target.value as 'slow' | 'normal' | 'fast',
                        }),
                      }))
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#101323] px-3 py-2 text-xs text-white"
                  >
                    <option value="slow">Slow & Cinematic</option>
                    <option value="normal">Balanced Editorial</option>
                    <option value="fast">Energetic</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={stripVideoInputRef}
                  type="file"
                  accept="video/*,image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUploadSelection(f);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => stripVideoInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8F542] px-3.5 py-2 text-xs font-bold text-[#101323] hover:bg-[#d6f868] cursor-pointer"
                >
                  <UploadCloud className="h-3.5 w-3.5" />
                  <span>Upload Video / Visual</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setActiveTab(activeTab === 'library' ? 'media' : 'library')
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#101323] px-3.5 py-2 text-xs font-semibold text-white hover:border-[#C8F542] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5 text-[#C8F542]" />
                  <span>
                    {activeTab === 'library'
                      ? 'Show Strip Videos'
                      : 'Add From Cloudinary Library'}
                  </span>
                </button>
              </div>

              {activeTab === 'library' ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {filteredAssets.map((asset) => (
                    <button
                      key={asset.id}
                      type="button"
                      onClick={() => applyAssetToTarget(asset)}
                      className="group overflow-hidden rounded-xl border border-white/15 bg-[#101323] p-1.5 text-left hover:border-[#C8F542] cursor-pointer"
                    >
                      <div className="aspect-video w-full overflow-hidden rounded-lg bg-black">
                        {asset.resourceType === 'video' ? (
                          <video
                            src={asset.secureUrl}
                            muted
                            playsInline
                            preload="metadata"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <img
                            src={asset.secureUrl}
                            alt={asset.title}
                            className="h-full w-full object-cover"
                          />
                        )}
                      </div>
                      <p className="mt-1.5 truncate text-[11px] font-semibold">
                        {asset.title}
                      </p>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="space-y-2">
                  {(stripBlock.videos || []).map(
                    (vid: Section2StripVideoItem, idx: number) => (
                      <div
                        key={vid.id}
                        className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#101323] p-2.5"
                      >
                        <div className="h-14 w-20 shrink-0 overflow-hidden rounded-lg bg-black">
                          {vid.resourceType === 'video' ? (
                            <video
                              src={vid.secureUrl}
                              poster={vid.posterUrl || undefined}
                              muted
                              playsInline
                              preload="metadata"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <img
                              src={vid.secureUrl}
                              alt={vid.title}
                              className="h-full w-full object-cover"
                            />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <input
                            type="text"
                            value={vid.title}
                            onChange={(e) =>
                              ve.updateSection2Document((prev) => ({
                                ...prev,
                                blocks: updateVideoInStrip(
                                  prev.blocks,
                                  stripBlock.id,
                                  vid.id,
                                  { title: e.target.value }
                                ),
                              }))
                            }
                            className="w-full rounded border border-white/10 bg-[#161A2E] px-2 py-1 text-xs font-semibold text-white"
                          />
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() =>
                              ve.updateSection2Document((prev) => ({
                                ...prev,
                                blocks: moveVideoInStrip(
                                  prev.blocks,
                                  stripBlock.id,
                                  vid.id,
                                  'left'
                                ),
                              }))
                            }
                            className="inline-flex h-7 w-7 items-center justify-center rounded border border-white/15 text-xs disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowLeft className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === (stripBlock.videos?.length || 1) - 1}
                            onClick={() =>
                              ve.updateSection2Document((prev) => ({
                                ...prev,
                                blocks: moveVideoInStrip(
                                  prev.blocks,
                                  stripBlock.id,
                                  vid.id,
                                  'right'
                                ),
                              }))
                            }
                            className="inline-flex h-7 w-7 items-center justify-center rounded border border-white/15 text-xs disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              ve.updateSection2Document((prev) => ({
                                ...prev,
                                blocks: removeVideoFromStrip(
                                  prev.blocks,
                                  stripBlock.id,
                                  vid.id
                                ),
                              }))
                            }
                            className="inline-flex h-7 w-7 items-center justify-center rounded border border-red-400/30 text-red-300 hover:bg-red-500/20 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    )
                  )}
                  {(stripBlock.videos || []).length === 0 && (
                    <p className="rounded-xl border border-dashed border-white/15 p-4 text-center text-xs text-[#9BA3B8]">
                      No clips in this strip yet. Upload videos or pick from your Cloudinary library above.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 1: PREVIEW & UPLOAD */}
          {target.kind !== 'section2-strip' && currentInfo && activeTab === 'media' && (
            <div className="space-y-4">
              {/* Live Stage */}
              <div className="overflow-hidden rounded-xl border border-white/15 bg-[#0C0E1B] p-3">
                {currentInfo.secureUrl ? (() => {
                  const parsedStageRatio =
                    currentInfo.cssAspectRatio && currentInfo.resourceType === 'image'
                      ? parseCustomAspectRatio(currentInfo.cssAspectRatio)
                      : null;
                  const numericStageRatio = parsedStageRatio
                    ? parsedStageRatio.width / parsedStageRatio.height
                    : null;
                  const hasStageRatio = Boolean(
                    currentInfo.cssAspectRatio &&
                      currentInfo.resourceType === 'image' &&
                      numericStageRatio
                  );
                  return (
                  <div
                    data-testid="media-inspector-stage-frame"
                    className={`relative mx-auto overflow-hidden rounded-lg bg-black flex items-center justify-center ${
                      hasStageRatio ? '' : 'max-h-[260px]'
                    }`}
                    style={
                      hasStageRatio && numericStageRatio
                        ? {
                            aspectRatio: currentInfo.cssAspectRatio,
                            width: `min(100%, 460px, ${Math.max(
                              80,
                              Math.round(260 * numericStageRatio)
                            )}px)`,
                          }
                        : undefined
                    }
                  >
                    {currentInfo.resourceType === 'video' ? (
                      <video
                        key={currentInfo.secureUrl}
                        src={currentInfo.secureUrl}
                        poster={currentInfo.posterUrl || undefined}
                        controls
                        muted={currentInfo.muted}
                        loop={currentInfo.loop}
                        playsInline
                        className="max-h-[250px] w-full object-contain"
                      />
                    ) : (
                      <img
                        src={currentInfo.secureUrl}
                        alt={currentInfo.altText || currentInfo.title}
                        referrerPolicy="no-referrer"
                        className={
                          currentInfo.cssAspectRatio
                            ? 'block h-full w-full'
                            : 'max-h-[250px] w-full'
                        }
                        style={{
                          objectFit: currentInfo.objectFit,
                          objectPosition: getFocalPositionStyle(
                            currentInfo.focalPosition
                          ),
                        }}
                      />
                    )}
                  </div>
                  );
                })() : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragOverStage(true);
                    }}
                    onDragLeave={() => setIsDragOverStage(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDragOverStage(false);
                      const f = e.dataTransfer.files?.[0];
                      if (f) handleUploadSelection(f);
                    }}
                    className={`flex w-full flex-col items-center justify-center rounded-lg border-2 border-dashed py-10 text-center transition-colors cursor-pointer ${
                      isDragOverStage
                        ? 'border-[#C8F542] bg-[#C8F542]/10 text-[#C8F542]'
                        : 'border-white/15 text-[#9BA3B8] hover:border-[#C8F542]/60 hover:text-white'
                    }`}
                  >
                    <UploadCloud className="h-8 w-8 text-[#C8F542] mb-2" />
                    <p className="text-xs font-bold text-[#F5F6F8]">
                      Click or drag & drop to upload
                    </p>
                    <p className="mt-1 text-[11px] text-[#9BA3B8]">
                      {target.expectedType === 'image'
                        ? 'Supports JPG, PNG, WebP, GIF'
                        : target.expectedType === 'video'
                          ? 'Supports MP4, WebM, MOV'
                          : 'Upload any image or video directly'}
                    </p>
                  </button>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="media-inspector-upload-btn"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8F542] px-4 py-2 text-xs font-bold text-[#101323] hover:bg-[#d6f868] cursor-pointer"
                >
                  <UploadCloud className="h-3.5 w-3.5" />
                  <span>{uploadActionLabel}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPickingPosterMode(false);
                    setActiveTab('library');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#101323] px-3.5 py-2 text-xs font-semibold text-white hover:border-[#C8F542] cursor-pointer"
                >
                  <ImageIcon className="h-3.5 w-3.5 text-[#C8F542]" />
                  <span>Choose From Cloudinary</span>
                </button>

                {currentInfo.resourceType === 'image' && currentInfo.secureUrl && (
                  <button
                    type="button"
                    data-testid="media-inspector-crop-btn"
                    onClick={handleOpenCropper}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#C8F542]/45 bg-[#C8F542]/10 px-3.5 py-2 text-xs font-bold text-[#C8F542] hover:bg-[#C8F542]/20 cursor-pointer"
                  >
                    <Crop className="h-3.5 w-3.5" />
                    <span>Crop & Reposition</span>
                  </button>
                )}

                {target.kind === 'assignment' && (
                  <button
                    type="button"
                    onClick={() =>
                      handlePatchSettings({ hidden: currentInfo.visible })
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#101323] px-3 py-2 text-xs font-semibold text-[#9BA3B8] hover:text-white cursor-pointer"
                  >
                    {currentInfo.visible ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" />
                        <span>Hide</span>
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5 text-[#C8F542]" />
                        <span>Show</span>
                      </>
                    )}
                  </button>
                )}

                {(currentInfo.secureUrl ||
                  target.kind === 'inline-text-media' ||
                  target.kind === 'page-block' ||
                  target.kind === 'section2-media') && (
                  <button
                    type="button"
                    data-testid="media-inspector-remove-btn"
                    onClick={() => {
                      if (target.kind === 'assignment') {
                        ve.removeSlotMedia(target.slotId);
                      } else if (target.kind === 'page-block') {
                        if (target.side === 'single') {
                          ve.deletePageBlock(target.sectionId, target.blockId);
                        } else if (target.side === 'attached') {
                          ve.updatePageBlock(target.sectionId, target.blockId, {
                            attachedMedia: undefined,
                            mediaAspectRatio: 'auto',
                          });
                          ve.updateMediaSettings(`${target.blockId}_attached`, {
                            aspectRatio: 'auto',
                            customAspect: '',
                            objectFit: 'contain',
                          });
                        } else {
                          ve.updatePageBlock(target.sectionId, target.blockId, {
                            ...(target.side === 'left'
                              ? { leftMedia: createEmptyMediaSlot() }
                              : { rightMedia: createEmptyMediaSlot() }),
                          });
                          ve.updateMediaSettings(`${target.blockId}_${target.side}`, {
                            aspectRatio: 'auto',
                            customAspect: '',
                            objectFit: 'contain',
                          });
                        }
                      } else if (target.kind === 'section2-media') {
                        ve.updateSection2Document((prev) => ({
                          ...prev,
                          blocks: prev.blocks.filter((b) => b.id !== target.blockId),
                        }));
                      } else if (target.kind === 'section2-attached') {
                        ve.updateSection2Document((prev) => ({
                          ...prev,
                          blocks: updateSection2Block(prev.blocks, target.blockId, {
                            attachedMedia: undefined,
                          }),
                        }));
                        ve.updateMediaSettings(`s2_${target.blockId}_attached`, {
                          aspectRatio: 'auto',
                          customAspect: '',
                          objectFit: 'contain',
                        });
                      } else if (target.kind === 'inline-text-media') {
                        ve.removeInlineMedia(target.mediaKey);
                      }
                      ve.closeMediaInspector();
                    }}
                    className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-200 hover:bg-red-500/20 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Remove</span>
                  </button>
                )}
              </div>

              {/* Alt text & Title */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-semibold text-[#9BA3B8] mb-1">
                    Alt Text / Description
                  </label>
                  <input
                    type="text"
                    value={currentInfo.altText}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (target.kind === 'assignment') {
                        ve.updateSlotAssignment(target.slotId, { altText: val });
                      } else if (target.kind === 'page-block') {
                        const sec = ve.activePageSections.find(
                          (s) => s.sectionId === target.sectionId
                        );
                        const blk = sec?.blocks.find((b) => b.id === target.blockId);
                        const slot =
                          target.side === 'left'
                            ? blk?.leftMedia || createEmptyMediaSlot()
                            : target.side === 'right'
                              ? blk?.rightMedia || createEmptyMediaSlot()
                              : target.side === 'attached'
                                ? blk?.attachedMedia || createEmptyMediaSlot()
                                : blk?.media || createEmptyMediaSlot();
                        ve.updatePageBlock(target.sectionId, target.blockId, {
                          ...(target.side === 'left'
                            ? { leftMedia: { ...slot, caption: val } }
                            : target.side === 'right'
                              ? { rightMedia: { ...slot, caption: val } }
                              : target.side === 'attached'
                                ? { attachedMedia: { ...slot, caption: val } }
                                : { media: { ...slot, caption: val } }),
                        });
                      } else if (target.kind === 'section2-media') {
                        ve.updateSection2Document((prev) => ({
                          ...prev,
                          blocks: updateSection2Block(prev.blocks, target.blockId, {
                            caption: val,
                          }),
                        }));
                      } else if (target.kind === 'section2-attached') {
                        ve.updateSection2Document((prev) => {
                          const existing = prev.blocks.find((b) => b.id === target.blockId)?.attachedMedia;
                          if (!existing) return prev;
                          return {
                            ...prev,
                            blocks: updateSection2Block(prev.blocks, target.blockId, {
                              attachedMedia: { ...existing, caption: val },
                            }),
                          };
                        });
                      } else if (target.kind === 'inline-text-media') {
                        ve.updateMediaSettings(target.mediaKey, { inlineCaption: val });
                      }
                    }}
                    placeholder="Accessible description or caption"
                    className="w-full rounded-lg border border-white/15 bg-[#101323] px-3 py-2 text-xs text-white focus:border-[#C8F542] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#9BA3B8] mb-1">
                    Title
                  </label>
                  <input
                    type="text"
                    value={currentInfo.title}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (target.kind === 'assignment') {
                        ve.updateSlotAssignment(target.slotId, { assetTitle: val });
                      } else if (target.kind === 'page-block') {
                        const sec = ve.activePageSections.find(
                          (s) => s.sectionId === target.sectionId
                        );
                        const blk = sec?.blocks.find((b) => b.id === target.blockId);
                        const slot =
                          target.side === 'left'
                            ? blk?.leftMedia || createEmptyMediaSlot()
                            : target.side === 'right'
                              ? blk?.rightMedia || createEmptyMediaSlot()
                              : target.side === 'attached'
                                ? blk?.attachedMedia || createEmptyMediaSlot()
                                : blk?.media || createEmptyMediaSlot();
                        ve.updatePageBlock(target.sectionId, target.blockId, {
                          ...(target.side === 'left'
                            ? { leftMedia: { ...slot, title: val } }
                            : target.side === 'right'
                              ? { rightMedia: { ...slot, title: val } }
                              : target.side === 'attached'
                                ? { attachedMedia: { ...slot, title: val } }
                                : { media: { ...slot, title: val } }),
                        });
                      } else if (target.kind === 'section2-media') {
                        ve.updateSection2Document((prev) => ({
                          ...prev,
                          blocks: updateSection2Block(prev.blocks, target.blockId, {
                            title: val,
                          }),
                        }));
                      } else if (target.kind === 'section2-attached') {
                        ve.updateSection2Document((prev) => {
                          const existing = prev.blocks.find((b) => b.id === target.blockId)?.attachedMedia;
                          if (!existing) return prev;
                          return {
                            ...prev,
                            blocks: updateSection2Block(prev.blocks, target.blockId, {
                              attachedMedia: { ...existing, title: val },
                            }),
                          };
                        });
                      } else if (target.kind === 'inline-text-media') {
                        ve.updateMediaSettings(target.mediaKey, { inlineTitle: val });
                      }
                    }}
                    className="w-full rounded-lg border border-white/15 bg-[#101323] px-3 py-2 text-xs text-white focus:border-[#C8F542] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: CLOUDINARY LIBRARY PICKER */}
          {target.kind !== 'section2-strip' && activeTab === 'library' && (
            <div className="space-y-3">
              {pickingPosterMode && (
                <div className="flex items-center justify-between rounded-xl border border-[#C8F542]/40 bg-[#C8F542]/10 px-3 py-2 text-xs text-[#C8F542]">
                  <span>Selecting a Poster Image for your Video</span>
                  <button
                    type="button"
                    onClick={() => setPickingPosterMode(false)}
                    className="underline cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[160px]">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9BA3B8]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search Cloudinary media..."
                    className="w-full rounded-lg border border-white/15 bg-[#101323] pl-8 pr-3 py-1.5 text-xs text-white focus:border-[#C8F542] focus:outline-none"
                  />
                </div>
                <div className="flex items-center gap-1">
                  {(['all', 'image', 'video'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setLibraryFilter(t)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold capitalize cursor-pointer ${
                        libraryFilter === t
                          ? 'bg-[#C8F542] text-[#101323]'
                          : 'border border-white/15 text-[#9BA3B8]'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  data-testid="media-inspector-library-upload-btn"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8F542] px-3 py-1.5 text-xs font-bold text-[#101323] hover:bg-[#d6f868] cursor-pointer whitespace-nowrap"
                >
                  <UploadCloud className="h-3.5 w-3.5" />
                  <span>Upload New</span>
                </button>
              </div>

              {ve.loadingLibrary ? (
                <div className="flex items-center justify-center py-8 text-xs text-[#9BA3B8] gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Loading Cloudinary Media Library...</span>
                </div>
              ) : filteredAssets.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/15 p-6 text-center space-y-3">
                  <p className="text-xs text-[#9BA3B8]">
                    No matching assets found in Cloudinary Library.
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8F542] px-4 py-2 text-xs font-bold text-[#101323] hover:bg-[#d6f868] cursor-pointer"
                  >
                    <UploadCloud className="h-3.5 w-3.5" />
                    <span>{uploadActionLabel}</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {filteredAssets.map((asset) => (
                    <button
                      key={asset.id}
                      type="button"
                      onClick={() => applyAssetToTarget(asset)}
                      className="group overflow-hidden rounded-xl border border-white/15 bg-[#101323] p-1.5 text-left transition-colors hover:border-[#C8F542] cursor-pointer"
                    >
                      <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-black">
                        {asset.resourceType === 'video' ? (
                          <video
                            src={asset.secureUrl}
                            muted
                            playsInline
                            preload="metadata"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <img
                            src={asset.secureUrl}
                            alt={asset.title}
                            className="h-full w-full object-cover"
                          />
                        )}
                        <span className="absolute top-1.5 right-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                          {asset.resourceType}
                        </span>
                      </div>
                      <p className="mt-1.5 truncate text-[11px] font-semibold text-[#F5F6F8]">
                        {asset.title}
                      </p>
                      <p className="truncate text-[10px] text-[#9BA3B8]">
                        {asset.category}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: FRAMING, ASPECT RATIO & VIDEO PLAYBACK SETTINGS */}
          {target.kind !== 'section2-strip' && currentInfo && activeTab === 'settings' && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-semibold text-[#9BA3B8] mb-1">
                    Aspect Ratio
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {(['auto', '16:9', '4:3', '1:1', '9:16'] as const).map((ratio) => (
                      <button
                        key={ratio}
                        type="button"
                        onClick={() => handlePatchSettings({ aspectRatio: ratio })}
                        className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                          currentInfo.aspectRatio === ratio
                            ? 'bg-[#C8F542] text-[#101323]'
                            : 'border border-white/15 bg-[#101323] text-[#9BA3B8]'
                        }`}
                      >
                        {ratio === 'auto' ? 'Natural' : ratio}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#9BA3B8] mb-1">
                    Image / Video Fit
                  </label>
                  <div className="flex gap-2">
                    {(
                      [
                        { id: 'contain', label: 'Show Full (Contain)' },
                        { id: 'cover', label: 'Fill Frame (Cover)' },
                      ] as const
                    ).map((fit) => (
                      <button
                        key={fit.id}
                        type="button"
                        onClick={() => handlePatchSettings({ objectFit: fit.id })}
                        className={`flex-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                          currentInfo.objectFit === fit.id
                            ? 'bg-[#C8F542] text-[#101323]'
                            : 'border border-white/15 bg-[#101323] text-[#9BA3B8]'
                        }`}
                      >
                        {fit.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#9BA3B8] mb-1">
                  Focal Position
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {FOCAL_POSITIONS.map((fp) => (
                    <button
                      key={fp.id}
                      type="button"
                      onClick={() => handlePatchSettings({ focalPosition: fp.id })}
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                        currentInfo.focalPosition === fp.id
                          ? 'bg-[#C8F542] text-[#101323]'
                          : 'border border-white/15 bg-[#101323] text-[#9BA3B8]'
                      }`}
                    >
                      {fp.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#9BA3B8] mb-1">
                  Container Width
                </label>
                <div className="flex gap-2">
                  {(
                    [
                      { id: 'full', label: 'Full Width' },
                      { id: 'large', label: 'Large' },
                      { id: 'medium', label: 'Compact' },
                    ] as const
                  ).map((sz) => (
                    <button
                      key={sz.id}
                      type="button"
                      onClick={() => handlePatchSettings({ maxWidth: sz.id })}
                      className={`flex-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                        currentInfo.maxWidth === sz.id
                          ? 'bg-[#C8F542] text-[#101323]'
                          : 'border border-white/15 bg-[#101323] text-[#9BA3B8]'
                      }`}
                    >
                      {sz.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Video Poster & Playback Settings */}
              {(currentInfo.resourceType === 'video' || target.expectedType === 'video' || target.expectedType === 'any') && (
                <div className="rounded-xl border border-white/15 bg-[#101323] p-4 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#C8F542]">
                    <Film className="h-3.5 w-3.5" />
                    <span>Video Poster & Playback Controls</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={posterInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) {
                          setPickingPosterMode(true);
                          handleUploadSelection(f, 'image');
                        }
                        e.target.value = '';
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => posterInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#161A2E] px-3 py-1.5 text-xs font-semibold hover:border-[#C8F542] cursor-pointer"
                    >
                      <UploadCloud className="h-3.5 w-3.5 text-[#C8F542]" />
                      <span>Upload Poster Image</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPickingPosterMode(true);
                        setActiveTab('library');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#161A2E] px-3 py-1.5 text-xs font-semibold hover:border-[#C8F542] cursor-pointer"
                    >
                      <ImageIcon className="h-3.5 w-3.5 text-[#C8F542]" />
                      <span>Choose Poster From Library</span>
                    </button>
                    {currentInfo.posterUrl && (
                      <button
                        type="button"
                        onClick={() => handlePatchSettings({ posterUrl: '' })}
                        className="text-xs text-red-300 underline cursor-pointer"
                      >
                        Clear Poster
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(
                      [
                        { key: 'autoPlay', label: 'Autoplay' },
                        { key: 'muted', label: 'Muted' },
                        { key: 'loop', label: 'Loop' },
                        { key: 'controls', label: 'Controls' },
                      ] as const
                    ).map((opt) => (
                      <label
                        key={opt.key}
                        className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#161A2E] px-3 py-2 text-xs cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(currentInfo[opt.key])}
                          onChange={(e) =>
                            handlePatchSettings({ [opt.key]: e.target.checked })
                          }
                          className="accent-[#C8F542]"
                        />
                        <span>{opt.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-white/10 bg-[#101323] px-5 py-3">
          <button
            type="button"
            onClick={ve.closeMediaInspector}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8F542] px-4 py-2 text-xs font-bold text-[#101323] hover:bg-[#d6f868] cursor-pointer"
          >
            <Check className="h-3.5 w-3.5" />
            <span>Apply to Draft</span>
          </button>
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
};
