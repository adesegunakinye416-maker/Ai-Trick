import type { SectionAssignmentRecord } from './mediaLibrary';

export interface SolutionVideoControlState {
  activeSlotId: string | null;
  isCardPlaying: boolean;
  shouldRenderControls: boolean;
  showPlayOverlay: boolean;
}

/**
 * Pure state reducer for exclusive single-video playback across Solution cards.
 * Requesting playback on a card stops any previously playing card so only one
 * video can play at a time.
 */
export function selectActiveSolutionVideo(
  currentActiveSlotId: string | null,
  targetSlotId: string,
  action: 'play' | 'pause' | 'toggle' | 'ended'
): string | null {
  if (!targetSlotId) return currentActiveSlotId;

  if (action === 'play') {
    return targetSlotId;
  }

  if (action === 'pause' || action === 'ended') {
    return currentActiveSlotId === targetSlotId ? null : currentActiveSlotId;
  }

  // toggle
  return currentActiveSlotId === targetSlotId ? null : targetSlotId;
}

export function getSolutionCardVideoState(
  slotId: string,
  activeSlotId: string | null,
  hasUploadedVideo: boolean
): SolutionVideoControlState {
  if (!hasUploadedVideo) {
    return {
      activeSlotId,
      isCardPlaying: false,
      shouldRenderControls: false,
      showPlayOverlay: false,
    };
  }

  const isCardPlaying = activeSlotId === slotId;
  return {
    activeSlotId,
    isCardPlaying,
    shouldRenderControls: isCardPlaying,
    showPlayOverlay: !isCardPlaying,
  };
}

/**
 * Returns whether an assigned slot holds an active playable video asset.
 */
export function isPlayableVideoAssignment(
  assignment?: SectionAssignmentRecord | null
): boolean {
  return Boolean(
    assignment &&
      assignment.visible !== false &&
      assignment.assignedAssetId &&
      assignment.secureUrl &&
      assignment.resourceType === 'video'
  );
}

export interface VideoLikeHandle {
  paused?: boolean;
  pause: () => void;
}

/**
 * Pauses every registered sibling video handle except `activeSlotId`.
 */
export function pauseSiblingVideoHandles(
  handles: Record<string, VideoLikeHandle | null | undefined>,
  activeSlotId: string | null
): string[] {
  const pausedIds: string[] = [];
  for (const [slotId, handle] of Object.entries(handles)) {
    if (!handle || slotId === activeSlotId) continue;
    if (handle.paused !== true) {
      handle.pause();
      pausedIds.push(slotId);
    }
  }
  return pausedIds;
}

export type StoryMediaOrientation = 'landscape' | 'portrait' | 'square';

export interface StoryVideoFrameSpec {
  orientation: StoryMediaOrientation;
  aspectRatioCss: string;
  maxWidthClass: string;
}

/**
 * Determines natural orientation and tasteful max-width framing for a
 * prominent storytelling video block so portrait videos stay crisp and tall
 * without stretching past a comfortable desktop reading height, while
 * landscape videos fill the full story column cleanly.
 */
export function resolveStoryVideoFrameSpec(input: {
  naturalWidth?: number | null;
  naturalHeight?: number | null;
  explicitAspectRatio?: string | null;
  fallbackAspectRatio?: '16:9' | '4:5';
}): StoryVideoFrameSpec {
  let width = 0;
  let height = 0;

  if (
    typeof input.explicitAspectRatio === 'string' &&
    input.explicitAspectRatio.includes('/')
  ) {
    const [rawW, rawH] = input.explicitAspectRatio.split('/').map((n) => Number(n.trim()));
    if (Number.isFinite(rawW) && Number.isFinite(rawH) && rawW > 0 && rawH > 0) {
      width = rawW;
      height = rawH;
    }
  }

  if (
    !(width > 0 && height > 0) &&
    typeof input.naturalWidth === 'number' &&
    typeof input.naturalHeight === 'number' &&
    input.naturalWidth > 0 &&
    input.naturalHeight > 0
  ) {
    width = input.naturalWidth;
    height = input.naturalHeight;
  }

  if (!(width > 0 && height > 0)) {
    if (input.fallbackAspectRatio === '4:5') {
      width = 4;
      height = 5;
    } else {
      width = 16;
      height = 9;
    }
  }

  const ratio = width / height;
  const aspectRatioCss = `${width} / ${height}`;

  if (ratio >= 1.15) {
    return {
      orientation: 'landscape',
      aspectRatioCss,
      maxWidthClass: 'max-w-full sm:max-w-[760px] lg:max-w-[840px]',
    };
  }

  if (ratio <= 0.88) {
    return {
      orientation: 'portrait',
      aspectRatioCss,
      maxWidthClass: 'max-w-[380px] sm:max-w-[400px] lg:max-w-[420px]',
    };
  }

  return {
    orientation: 'square',
    aspectRatioCss,
    maxWidthClass: 'max-w-[480px] sm:max-w-[520px] lg:max-w-[560px]',
  };
}

