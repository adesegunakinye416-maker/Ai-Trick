import type { SectionAssignmentRecord } from './mediaLibrary.ts';

export type SectionAssignmentWithSync = SectionAssignmentRecord & {
  _localPublishAt?: number;
};

/**
 * Converts a Firestore Timestamp, { seconds, nanoseconds } object, epoch ms number,
 * or ISO date string into epoch milliseconds.
 */
export function toAssignmentTimestampMs(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return raw;
  }
  if (raw && typeof raw === 'object') {
    const obj = raw as {
      toMillis?: () => number;
      seconds?: number;
      nanoseconds?: number;
    };
    if (typeof obj.toMillis === 'function') {
      const ms = obj.toMillis();
      return Number.isFinite(ms) ? ms : 0;
    }
    if (typeof obj.seconds === 'number' && Number.isFinite(obj.seconds)) {
      const ns =
        typeof obj.nanoseconds === 'number' && Number.isFinite(obj.nanoseconds)
          ? obj.nanoseconds
          : 0;
      return obj.seconds * 1000 + Math.floor(ns / 1_000_000);
    }
  }
  if (typeof raw === 'string') {
    const parsed = Date.parse(raw);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

/**
 * Returns the latest known publish/update timestamp for a section assignment record.
 */
export function getAssignmentEffectiveTimestampMs(
  rec: SectionAssignmentWithSync | undefined
): number {
  if (!rec) return 0;
  return Math.max(
    toAssignmentTimestampMs(rec._localPublishAt),
    toAssignmentTimestampMs(rec.updatedAt)
  );
}

/**
 * Merges server-cached assignments (/api/section-assignments) with a Firestore snapshot
 * so stale Firestore snapshots never overwrite newer server-published uploads.
 */
export function mergeServerAndFirestoreAssignments(
  apiMap: Record<string, SectionAssignmentWithSync>,
  firestoreMap: Record<string, SectionAssignmentWithSync>
): Record<string, SectionAssignmentWithSync> {
  const merged: Record<string, SectionAssignmentWithSync> = { ...firestoreMap };

  for (const [slotId, serverRec] of Object.entries(apiMap)) {
    if (!serverRec || serverRec.visible === false || !serverRec.secureUrl) {
      continue;
    }
    const cloudRec = firestoreMap[slotId];
    if (!cloudRec) {
      if (toAssignmentTimestampMs(serverRec._localPublishAt) > 0) {
        merged[slotId] = serverRec;
      }
      continue;
    }
    const serverMs = getAssignmentEffectiveTimestampMs(serverRec);
    const cloudMs = getAssignmentEffectiveTimestampMs(cloudRec);
    if (serverMs > cloudMs) {
      merged[slotId] = serverRec;
    }
  }

  return merged;
}
