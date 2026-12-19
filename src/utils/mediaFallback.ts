import type { SectionAssignmentRecord } from './mediaLibrary';
import {
  getCloudinaryVideoPosterUrl,
  getOptimizedCloudinaryUrl,
  stripCloudinaryCropFromUrl,
} from './mediaLibrary';

export interface MediaCandidateOptions {
  primaryWidth?: number;
  fallbackWidths?: number[];
  quality?: 'auto' | 'auto:eco';
  resourceType?: 'image' | 'video';
}

function pushUniqueHttpsUrl(list: string[], url?: string | null): void {
  if (!url || typeof url !== 'string') return;
  const trimmed = url.trim();
  if (!trimmed.startsWith('https://')) return;
  if (!list.includes(trimmed)) {
    list.push(trimmed);
  }
}

/**
 * Builds an ordered, deduplicated list of HTTPS candidate URLs for an assigned media record.
 * Ensures failed crop variants or missing resized widths automatically fall back to uncropped
 * widths and the raw Cloudinary secureUrl before entering an error state.
 */
export function buildMediaCandidateUrls(
  assignment?: Partial<SectionAssignmentRecord> | null,
  options: MediaCandidateOptions = {}
): string[] {
  if (!assignment || !assignment.secureUrl) return [];
  const rawUrl = assignment.secureUrl.trim();
  if (!rawUrl.startsWith('https://')) return [];

  const isVideo =
    options.resourceType === 'video' || assignment.resourceType === 'video';
  const quality = options.quality ?? (isVideo ? 'auto:eco' : 'auto');
  const primaryWidth = options.primaryWidth ?? (isVideo ? 960 : 1200);
  const extraWidths = options.fallbackWidths ?? (isVideo ? [960, 720, 640] : [800]);

  const candidates: string[] = [];

  pushUniqueHttpsUrl(
    candidates,
    getOptimizedCloudinaryUrl(rawUrl, {
      width: primaryWidth,
      quality,
      resourceType: isVideo ? 'video' : 'image',
    })
  );

  for (const w of extraWidths) {
    if (w && w !== primaryWidth) {
      pushUniqueHttpsUrl(
        candidates,
        getOptimizedCloudinaryUrl(rawUrl, {
          width: w,
          quality,
          resourceType: isVideo ? 'video' : 'image',
        })
      );
    }
  }

  const uncroppedRaw = stripCloudinaryCropFromUrl(rawUrl);
  if (uncroppedRaw && uncroppedRaw !== rawUrl) {
    pushUniqueHttpsUrl(
      candidates,
      getOptimizedCloudinaryUrl(uncroppedRaw, {
        width: primaryWidth,
        quality,
        resourceType: isVideo ? 'video' : 'image',
      })
    );
  }

  pushUniqueHttpsUrl(candidates, rawUrl);
  pushUniqueHttpsUrl(candidates, uncroppedRaw);

  return candidates;
}

/**
 * Builds ordered poster image URLs for video slots (explicit custom poster first, then Cloudinary first-frame).
 */
export function buildPosterCandidateUrls(
  assignment?: Partial<SectionAssignmentRecord> | null,
  posterAssignment?: Partial<SectionAssignmentRecord> | null,
  width = 720
): string[] {
  const candidates: string[] = [];

  if (
    posterAssignment &&
    posterAssignment.visible !== false &&
    posterAssignment.secureUrl
  ) {
    for (const url of buildMediaCandidateUrls(posterAssignment, {
      primaryWidth: width,
      fallbackWidths: [640],
      quality: 'auto',
      resourceType: 'image',
    })) {
      pushUniqueHttpsUrl(candidates, url);
    }
  }

  if (assignment?.posterUrl) {
    pushUniqueHttpsUrl(
      candidates,
      getOptimizedCloudinaryUrl(assignment.posterUrl, {
        width,
        quality: 'auto',
        resourceType: 'image',
      })
    );
    pushUniqueHttpsUrl(candidates, assignment.posterUrl);
  }

  if (assignment?.secureUrl) {
    pushUniqueHttpsUrl(
      candidates,
      getCloudinaryVideoPosterUrl(assignment.secureUrl, { width })
    );
    if (width !== 640) {
      pushUniqueHttpsUrl(
        candidates,
        getCloudinaryVideoPosterUrl(assignment.secureUrl, { width: 640 })
      );
    }
  }

  return candidates;
}

/**
 * Checks whether an assignment record represents an active, visible media entry.
 */
export function isLiveAssignment(
  assignment?: SectionAssignmentRecord | null
): assignment is SectionAssignmentRecord {
  return Boolean(
    assignment &&
      assignment.visible !== false &&
      assignment.assignedAssetId &&
      assignment.secureUrl &&
      assignment.resourceType !== 'none'
  );
}

/**
 * Resolves smartphone mockup fallback assignments when canonical mockup-screen-* slots are empty,
 * borrowing existing live Telegram channel captures without overwriting explicit mockup uploads.
 */
export function resolveMockupScreenAssignment(
  slotId: string,
  canonicalIndex: number,
  assignments: Record<string, SectionAssignmentRecord>,
  failedSlotIds: ReadonlySet<string> = new Set()
): SectionAssignmentRecord | undefined {
  const direct = assignments[slotId];
  if (isLiveAssignment(direct) && !failedSlotIds.has(slotId)) {
    return direct;
  }

  const telegramFallbackPool = Object.values(assignments)
    .filter(
      (rec) =>
        isLiveAssignment(rec) &&
        !failedSlotIds.has(rec.slotId) &&
        (rec.slotId.startsWith('proof-telegram-screenshot-') ||
          rec.recommendedCategory === 'Telegram Screenshots')
    )
    .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));

  if (telegramFallbackPool.length === 0) {
    return direct;
  }

  // Prioritize working extra captures cleanly before any missing slots, cycling smoothly across 3 screens
  const preferred = telegramFallbackPool.filter((rec) =>
    rec.slotId.includes('-extra-')
  );
  const pool =
    preferred.length >= 3 || preferred.length > 0 && canonicalIndex < preferred.length
      ? preferred
      : telegramFallbackPool;

  return pool[canonicalIndex % pool.length];
}

/**
 * Filters brand showcase slots in the Problem section so optional secondary slots
 * never render empty wireframe "Placeholder Asset" cards on the public landing page.
 */
export function selectDisplayedBrandSlots<
  T extends { slotId: string; isOptional?: boolean }
>(
  defs: T[],
  assignments: Record<string, SectionAssignmentRecord>,
  assignmentsReady: boolean
): T[] {
  return defs.filter((item) => {
    const rec = assignments[item.slotId];
    if (rec?.visible === false) return false;
    const live = isLiveAssignment(rec);
    if (item.isOptional) {
      return live;
    }
    if (!assignmentsReady) {
      return live;
    }
    return live;
  });
}

/**
 * Filters gallery/proof items so that when live items exist, failed/unassigned empty slots
 * are hidden from public view rather than showing developer placeholder boxes in front of real media.
 */
export function filterDisplayableProofItems<
  T extends { slotId: string; assignment?: SectionAssignmentRecord | null }
>(
  items: T[],
  failedSlotIds: ReadonlySet<string>
): T[] {
  const workingLive = items.filter(
    (item) => isLiveAssignment(item.assignment) && !failedSlotIds.has(item.slotId)
  );
  if (workingLive.length > 0) {
    return workingLive;
  }
  return items.filter((item) => !failedSlotIds.has(item.slotId));
}
