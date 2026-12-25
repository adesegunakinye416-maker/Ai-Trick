import type { SectionAssignmentRecord } from './mediaLibrary';

export const HERO_SWIPE_SLOT_PREFIX = 'hero-swipe-media-';
export const HERO_SWIPE_INTERVAL_MS = 4500;
export const HERO_SWIPE_TRANSITION_MS = 650;

/**
 * Returns the next slide index wrapping cleanly from the last slide back to 0.
 */
export function getNextSwipeIndex(currentIndex: number, total: number): number {
  if (total <= 1) return 0;
  const safeCurrent = ((currentIndex % total) + total) % total;
  return (safeCurrent + 1) % total;
}

/**
 * Selects visible hero swipe image assignments in displayOrder.
 * When actively editing, hidden or empty slots remain available for management.
 */
export function filterHeroSwipeRecords(
  assignments: Record<string, SectionAssignmentRecord>,
  options: { includeHidden?: boolean; hiddenSlotIds?: Record<string, boolean> } = {}
): SectionAssignmentRecord[] {
  const { includeHidden = false, hiddenSlotIds = {} } = options;
  return Object.values(assignments)
    .filter((rec) => {
      if (!rec || !rec.slotId || !rec.slotId.startsWith(HERO_SWIPE_SLOT_PREFIX)) {
        return false;
      }
      if (!includeHidden) {
        if (rec.visible === false || hiddenSlotIds[rec.slotId]) return false;
        if (!rec.secureUrl || rec.resourceType === 'none') return false;
      }
      return true;
    })
    .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));
}
