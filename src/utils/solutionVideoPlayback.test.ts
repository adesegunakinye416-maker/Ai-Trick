import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getSolutionCardVideoState,
  isPlayableVideoAssignment,
  pauseSiblingVideoHandles,
  selectActiveSolutionVideo,
  type VideoLikeHandle,
} from './solutionVideoPlayback';
import type { SectionAssignmentRecord } from './mediaLibrary';

function makeAssignment(
  overrides: Partial<SectionAssignmentRecord> = {}
): SectionAssignmentRecord {
  return {
    slotId: 'resource-ai-video-tools',
    sectionId: 'the-solution',
    sectionName: 'Solution Section',
    slotLabel: 'AI Video Creation',
    expectedType: 'any',
    recommendedCategory: 'AI Video Examples',
    assignedAssetId: 'asset_vid_1',
    publicId: 'weekly_ai_tools/vid_1',
    secureUrl: 'https://res.cloudinary.com/demo/video/upload/v1/vid_1.mp4',
    posterUrl: '',
    resourceType: 'video',
    assetTitle: 'Demo Video',
    visible: true,
    displayOrder: 1,
    updatedByUid: 'admin_1',
    ...overrides,
  };
}

test('selectActiveSolutionVideo ensures only one card plays at a time', () => {
  let active: string | null = null;

  active = selectActiveSolutionVideo(active, 'resource-ai-video-tools', 'play');
  assert.equal(active, 'resource-ai-video-tools');

  // Playing a second card switches active slot immediately
  active = selectActiveSolutionVideo(active, 'resource-ai-image-generation', 'play');
  assert.equal(active, 'resource-ai-image-generation');

  // Ending an inactive card does not interrupt the current active card
  active = selectActiveSolutionVideo(active, 'resource-ai-video-tools', 'ended');
  assert.equal(active, 'resource-ai-image-generation');

  // Toggling the active card pauses it
  active = selectActiveSolutionVideo(active, 'resource-ai-image-generation', 'toggle');
  assert.equal(active, null);

  // Toggling a new card activates it cleanly
  active = selectActiveSolutionVideo(active, 'resource-ai-advertisement', 'toggle');
  assert.equal(active, 'resource-ai-advertisement');
});

test('getSolutionCardVideoState separates image fallbacks from playable video cards', () => {
  const imageState = getSolutionCardVideoState(
    'resource-ai-video-tools',
    'resource-ai-video-tools',
    false
  );
  assert.equal(imageState.isCardPlaying, false);
  assert.equal(imageState.showPlayOverlay, false);
  assert.equal(imageState.shouldRenderControls, false);

  const idleVideoState = getSolutionCardVideoState(
    'resource-ai-video-tools',
    'resource-animation-portraits',
    true
  );
  assert.equal(idleVideoState.isCardPlaying, false);
  assert.equal(idleVideoState.showPlayOverlay, true);
  assert.equal(idleVideoState.shouldRenderControls, false);

  const activeVideoState = getSolutionCardVideoState(
    'resource-ai-video-tools',
    'resource-ai-video-tools',
    true
  );
  assert.equal(activeVideoState.isCardPlaying, true);
  assert.equal(activeVideoState.showPlayOverlay, false);
  assert.equal(activeVideoState.shouldRenderControls, true);
});

test('pauseSiblingVideoHandles pauses every playing sibling except the active slot', () => {
  let pauseCalls: Record<string, number> = {
    'resource-ai-video-tools': 0,
    'resource-ai-image-generation': 0,
    'resource-animation-portraits': 0,
  };

  const handles: Record<string, VideoLikeHandle> = {
    'resource-ai-video-tools': {
      paused: false,
      pause: () => {
        pauseCalls['resource-ai-video-tools'] += 1;
      },
    },
    'resource-ai-image-generation': {
      paused: true,
      pause: () => {
        pauseCalls['resource-ai-image-generation'] += 1;
      },
    },
    'resource-animation-portraits': {
      paused: false,
      pause: () => {
        pauseCalls['resource-animation-portraits'] += 1;
      },
    },
  };

  const paused = pauseSiblingVideoHandles(handles, 'resource-animation-portraits');
  assert.deepEqual(paused, ['resource-ai-video-tools']);
  assert.equal(pauseCalls['resource-ai-video-tools'], 1);
  assert.equal(pauseCalls['resource-ai-image-generation'], 0);
  assert.equal(pauseCalls['resource-animation-portraits'], 0);
});

test('isPlayableVideoAssignment requires visible non-empty video assignment', () => {
  assert.equal(isPlayableVideoAssignment(makeAssignment()), true);
  assert.equal(
    isPlayableVideoAssignment(makeAssignment({ resourceType: 'image' })),
    false
  );
  assert.equal(
    isPlayableVideoAssignment(makeAssignment({ visible: false })),
    false
  );
  assert.equal(isPlayableVideoAssignment(makeAssignment({ secureUrl: '' })), false);
  assert.equal(isPlayableVideoAssignment(undefined), false);
});

test('resolveStoryVideoFrameSpec sizes landscape, portrait, and square videos cleanly', async () => {
  const { resolveStoryVideoFrameSpec } = await import('./solutionVideoPlayback');

  const landscape = resolveStoryVideoFrameSpec({
    naturalWidth: 960,
    naturalHeight: 540,
  });
  assert.equal(landscape.orientation, 'landscape');
  assert.equal(landscape.aspectRatioCss, '960 / 540');

  const portrait = resolveStoryVideoFrameSpec({
    naturalWidth: 576,
    naturalHeight: 1024,
  });
  assert.equal(portrait.orientation, 'portrait');
  assert.equal(portrait.aspectRatioCss, '576 / 1024');
  assert.match(portrait.maxWidthClass, /420px/);

  const square = resolveStoryVideoFrameSpec({
    naturalWidth: 1080,
    naturalHeight: 1080,
  });
  assert.equal(square.orientation, 'square');
  assert.equal(square.aspectRatioCss, '1080 / 1080');

  const overridden = resolveStoryVideoFrameSpec({
    naturalWidth: 576,
    naturalHeight: 1024,
    explicitAspectRatio: '16 / 9',
  });
  assert.equal(overridden.orientation, 'landscape');
  assert.equal(overridden.aspectRatioCss, '16 / 9');

  const fallbackPortrait = resolveStoryVideoFrameSpec({
    fallbackAspectRatio: '4:5',
  });
  assert.equal(fallbackPortrait.orientation, 'portrait');
  assert.equal(fallbackPortrait.aspectRatioCss, '4 / 5');
});

