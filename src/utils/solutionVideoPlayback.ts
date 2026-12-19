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
