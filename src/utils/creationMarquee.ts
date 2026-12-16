export interface DualMarqueeRows<T> {
  topRow: T[];
  bottomRow: T[];
}

/**
 * Splits showcase items into two balanced horizontal rows moving in opposite directions
 * (top row rightwards, bottom row leftwards) and repeats items within each single half-track
 * when needed so ultra-wide screens (>= 1440px) never reveal blank horizontal gaps.
 */
export function buildDualMarqueeRows<T>(
  items: readonly T[],
  minTilesPerHalfTrack = 4
): DualMarqueeRows<T> {
  if (items.length === 0) {
    return { topRow: [], bottomRow: [] };
  }

  let topSeed: T[];
  let bottomSeed: T[];

  if (items.length === 1) {
    topSeed = [items[0]];
    bottomSeed = [items[0]];
  } else if (items.length === 2) {
    topSeed = [items[0], items[1]];
    bottomSeed = [items[1], items[0]];
  } else {
    const splitPoint = Math.ceil(items.length / 2);
    topSeed = items.slice(0, splitPoint);
    bottomSeed = items.slice(splitPoint);
  }

  const fillHalfTrack = (seed: T[]): T[] => {
    const targetCount = Math.max(seed.length, minTilesPerHalfTrack);
    const out: T[] = [];
    while (out.length < targetCount) {
      for (const item of seed) {
        out.push(item);
        if (out.length >= targetCount && out.length % seed.length === 0) {
          break;
        }
      }
      if (out.length >= targetCount) break;
    }
    return out;
  };

  return {
    topRow: fillHalfTrack(topSeed),
    bottomRow: fillHalfTrack(bottomSeed),
  };
}
