export const COURSE_NOTIFICATIONS_STORAGE_KEY =
  'weekly_ai_tools_course_notifications_v2';
export const COURSE_NOTIFICATIONS_UPDATED_EVENT =
  'weekly-ai-tools-notifications-updated';
export const COURSE_NOTIFICATIONS_DOC_ID = 'courseAccessNotifications';

export const MIN_NOTIFICATION_INTERVAL_SECONDS = 3;
export const MAX_NOTIFICATION_INTERVAL_SECONDS = 60;
export const DEFAULT_NOTIFICATION_INTERVAL_SECONDS = 10;
export const NOTIFICATION_INTERVAL_JITTER_SECONDS = 3;
export const DEFAULT_NOTIFICATION_DISPLAY_SECONDS = 4;
export const MAX_RECIPIENT_COUNT = 200;
export const MAX_RECIPIENT_NAME_LENGTH = 80;

/**
 * Supplied initial list of 40 course access recipients.
 */
export const INITIAL_COURSE_RECIPIENTS: readonly string[] = [
  // Yoruba names (1-10)
  'Bolatito Adebayo',
  'Temitope Adeyemi',
  'Damilola Akinwale',
  'Bisola Ogunleye',
  'Oluwaseun Olatunji',
  'Tobi Afolayan',
  'Morenike Ajayi',
  'Seyi Bakare',
  'Abiola Bankole',
  'Yetunde Oladipo',
  // Igbo names (11-20)
  'Chiamaka Okafor',
  'Chinedu Nwosu',
  'Amarachi Eze',
  'Somto Obi',
  'Ebuka Nnamani',
  'Adaora Umeh',
  'Kelechi Okonkwo',
  'Chioma Nwachukwu',
  'Ifeanyi Madu',
  'Nneka Opara',
  // Christian names (21-30)
  'Favour Chukwudi',
  'Esther Okoro',
  'Emmanuel Adebayo',
  'Deborah Nwachukwu',
  'Praise Olatunji',
  'Miracle Eze',
  'Samuel Adekunle',
  'Grace Nnamdi',
  'Victor Chukwu',
  'Precious Akinola',
  // Muslim names (31-40)
  'Rukayat Bello',
  'Aisha Suleiman',
  'Abdulrahman Musa',
  'Zainab Abdullahi',
  'Mariam Sani',
  'Ibrahim Lawal',
  'Khadijah Balogun',
  'Yusuf Mohammed',
  'Halimah Usman',
  'Mubarak Adamu',
] as const;

export interface CourseNotificationsConfig {
  enabled: boolean;
  intervalSeconds: number;
  displayDurationSeconds: number;
  recipientNames: string[];
  updatedAt: number;
}

export interface GenuineAccessEvent {
  id: string;
  customerName: string;
  confirmedAtMs: number;
}

export interface NotificationPoolEntry {
  id: string;
  customerName: string;
  source: 'supplied' | 'database';
  confirmedAtMs?: number;
}

export interface RotationState {
  queue: NotificationPoolEntry[];
  lastDisplayedKey: string | null;
  completedCycles: number;
}

export const DEFAULT_COURSE_NOTIFICATIONS_CONFIG: CourseNotificationsConfig = {
  enabled: true,
  intervalSeconds: DEFAULT_NOTIFICATION_INTERVAL_SECONDS,
  displayDurationSeconds: DEFAULT_NOTIFICATION_DISPLAY_SECONDS,
  recipientNames: [...INITIAL_COURSE_RECIPIENTS],
  updatedAt: 0,
};

/**
 * Normalizes and trims a recipient name. Rejects blank strings and enforces max length.
 */
export function sanitizeRecipientName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\s+/g, ' ').trim().slice(0, MAX_RECIPIENT_NAME_LENGTH);
}

/**
 * Deduplicates recipient names case-insensitively while preserving order and casing.
 */
export function sanitizeRecipientList(rawList: unknown): string[] {
  if (!Array.isArray(rawList)) {
    return [...INITIAL_COURSE_RECIPIENTS];
  }

  const seen = new Set<string>();
  const cleaned: string[] = [];

  for (const item of rawList) {
    if (cleaned.length >= MAX_RECIPIENT_COUNT) break;
    const name = sanitizeRecipientName(item);
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    cleaned.push(name);
  }

  return cleaned;
}

/**
 * Computes a safe display duration (in seconds) that fits cleanly inside the interval
 * so each notification displays for approximately 3 seconds with a smooth gap before the next.
 */
export function computeDisplayDurationSeconds(
  intervalSeconds: number,
  requestedDisplaySeconds?: number
): number {
  const safeInterval = clampIntervalSeconds(intervalSeconds);
  const rawDisplay =
    typeof requestedDisplaySeconds === 'number' &&
    Number.isFinite(requestedDisplaySeconds)
      ? requestedDisplaySeconds
      : DEFAULT_NOTIFICATION_DISPLAY_SECONDS;

  // Keep display duration roughly 3s by default, always leaving room for fade-out before the next toast
  const maxAllowed = Math.max(2, safeInterval - 0.8);
  const clamped = Math.min(Math.max(2, rawDisplay), Math.min(10, maxAllowed));
  return Math.round(clamped * 10) / 10;
}

export function clampIntervalSeconds(raw: unknown): number {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num)) return DEFAULT_NOTIFICATION_INTERVAL_SECONDS;
  return Math.min(
    MAX_NOTIFICATION_INTERVAL_SECONDS,
    Math.max(MIN_NOTIFICATION_INTERVAL_SECONDS, Math.round(num))
  );
}

/**
 * Computes the next notification delay in milliseconds within [base, base + 3] seconds
 * (defaulting to a natural 10s-13s interval between notifications).
 */
export function computeNextNotificationDelayMs(
  baseIntervalSeconds: number,
  rng: () => number = Math.random
): number {
  const safeBase = clampIntervalSeconds(baseIntervalSeconds);
  const maxSeconds = Math.min(
    MAX_NOTIFICATION_INTERVAL_SECONDS,
    safeBase + NOTIFICATION_INTERVAL_JITTER_SECONDS
  );
  const spanSeconds = Math.max(0, maxSeconds - safeBase);
  const jitteredSeconds = safeBase + rng() * spanSeconds;
  return Math.round(jitteredSeconds * 1000);
}

/**
 * Validates and sanitizes a CourseNotificationsConfig payload from Firestore, API, or localStorage.
 */
export function validateCourseNotificationsConfig(raw: unknown): {
  valid: boolean;
  errors: string[];
  sanitized: CourseNotificationsConfig;
} {
  const errors: string[] = [];
  const obj =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};

  const enabled =
    typeof obj.enabled === 'boolean'
      ? obj.enabled
      : DEFAULT_COURSE_NOTIFICATIONS_CONFIG.enabled;

  const rawInterval =
    obj.intervalSeconds !== undefined
      ? Number(obj.intervalSeconds)
      : DEFAULT_NOTIFICATION_INTERVAL_SECONDS;
  if (
    !Number.isFinite(rawInterval) ||
    rawInterval < MIN_NOTIFICATION_INTERVAL_SECONDS ||
    rawInterval > MAX_NOTIFICATION_INTERVAL_SECONDS
  ) {
    errors.push(
      `Notification interval must be between ${MIN_NOTIFICATION_INTERVAL_SECONDS} and ${MAX_NOTIFICATION_INTERVAL_SECONDS} seconds.`
    );
  }
  const intervalSeconds = clampIntervalSeconds(rawInterval);

  const displayDurationSeconds = computeDisplayDurationSeconds(
    intervalSeconds,
    typeof obj.displayDurationSeconds === 'number'
      ? obj.displayDurationSeconds
      : undefined
  );

  let recipientNames: string[];
  if (Array.isArray(obj.recipientNames)) {
    recipientNames = sanitizeRecipientList(obj.recipientNames);
    if (obj.recipientNames.length > MAX_RECIPIENT_COUNT) {
      errors.push(
        `Recipient list cannot exceed ${MAX_RECIPIENT_COUNT} names.`
      );
    }
  } else {
    recipientNames = [...INITIAL_COURSE_RECIPIENTS];
  }

  const updatedAt =
    typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt)
      ? obj.updatedAt
      : 0;

  return {
    valid: errors.length === 0,
    errors,
    sanitized: {
      enabled,
      intervalSeconds,
      displayDurationSeconds,
      recipientNames,
      updatedAt,
    },
  };
}

/**
 * Builds a unified notification pool combining genuine database access events
 * (when present) and the configured supplied recipient list without duplicates.
 */
export function buildNotificationPool(
  recipientNames: readonly string[],
  genuineEvents: readonly GenuineAccessEvent[] = []
): NotificationPoolEntry[] {
  const entries: NotificationPoolEntry[] = [];
  const seenNames = new Set<string>();

  for (const event of genuineEvents) {
    const cleanName = sanitizeRecipientName(event.customerName);
    if (!cleanName) continue;
    const key = cleanName.toLowerCase();
    if (seenNames.has(key)) continue;
    seenNames.add(key);
    entries.push({
      id: `db:${event.id || key}`,
      customerName: cleanName,
      source: 'database',
      confirmedAtMs:
        typeof event.confirmedAtMs === 'number' &&
        Number.isFinite(event.confirmedAtMs) &&
        event.confirmedAtMs > 0
          ? event.confirmedAtMs
          : undefined,
    });
  }

  for (const rawName of recipientNames) {
    const cleanName = sanitizeRecipientName(rawName);
    if (!cleanName) continue;
    const key = cleanName.toLowerCase();
    if (seenNames.has(key)) continue;
    seenNames.add(key);
    entries.push({
      id: `supplied:${key}`,
      customerName: cleanName,
      source: 'supplied',
    });
  }

  return entries;
}

/**
 * Fisher-Yates shuffle that guarantees the first item in the new cycle does NOT
 * match `lastDisplayedKey` when pool length > 1 (preventing consecutive repeats across cycles).
 */
export function shufflePoolForCycle(
  pool: readonly NotificationPoolEntry[],
  lastDisplayedKey: string | null,
  rng: () => number = Math.random
): NotificationPoolEntry[] {
  const copy = [...pool];
  if (copy.length <= 1) {
    return copy;
  }

  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const temp = copy[i];
    copy[i] = copy[j];
    copy[j] = temp;
  }

  if (
    lastDisplayedKey &&
    copy[0].customerName.toLowerCase() === lastDisplayedKey
  ) {
    const swapIdx = copy.findIndex(
      (item, idx) =>
        idx > 0 && item.customerName.toLowerCase() !== lastDisplayedKey
    );
    if (swapIdx > 0) {
      const temp = copy[0];
      copy[0] = copy[swapIdx];
      copy[swapIdx] = temp;
    }
  }

  return copy;
}

/**
 * Advances the full-cycle rotation by one item.
 * Completes every single name in the shuffled pool before starting a freshly shuffled cycle,
 * and never returns the same name twice consecutively.
 */
export function advanceNotificationRotation(
  pool: readonly NotificationPoolEntry[],
  state: RotationState,
  rng: () => number = Math.random
): {
  nextEntry: NotificationPoolEntry | null;
  nextState: RotationState;
} {
  if (pool.length === 0) {
    return {
      nextEntry: null,
      nextState: {
        queue: [],
        lastDisplayedKey: state.lastDisplayedKey,
        completedCycles: state.completedCycles,
      },
    };
  }

  // Keep only queued items that still exist in the current pool (handles admin edits/removals)
  const poolByKey = new Map<string, NotificationPoolEntry>();
  for (const entry of pool) {
    poolByKey.set(entry.customerName.toLowerCase(), entry);
  }

  let activeQueue: NotificationPoolEntry[] = [];
  for (const queued of state.queue) {
    const refreshed = poolByKey.get(queued.customerName.toLowerCase());
    if (refreshed) {
      activeQueue.push(refreshed);
    }
  }

  let completedCycles = state.completedCycles;
  if (activeQueue.length === 0) {
    if (state.lastDisplayedKey !== null) {
      completedCycles += 1;
    }
    activeQueue = shufflePoolForCycle(pool, state.lastDisplayedKey, rng);
  }

  // Final safety guard against consecutive duplicates even after dynamic pool edits
  if (
    state.lastDisplayedKey &&
    activeQueue.length > 1 &&
    activeQueue[0].customerName.toLowerCase() === state.lastDisplayedKey
  ) {
    const swapIdx = activeQueue.findIndex(
      (item, idx) =>
        idx > 0 && item.customerName.toLowerCase() !== state.lastDisplayedKey
    );
    if (swapIdx > 0) {
      const temp = activeQueue[0];
      activeQueue[0] = activeQueue[swapIdx];
      activeQueue[swapIdx] = temp;
    }
  }

  const [nextEntry, ...remainingQueue] = activeQueue;

  return {
    nextEntry,
    nextState: {
      queue: remainingQueue,
      lastDisplayedKey: nextEntry.customerName.toLowerCase(),
      completedCycles,
    },
  };
}

/**
 * Extracts 2-letter uppercase initials for the rounded profile avatar.
 */
export function getRecipientInitials(customerName: string): string {
  const clean = sanitizeRecipientName(customerName);
  if (!clean) return 'AI';
  const parts = clean.split(' ').filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Natural relative access time labels shown on notifications.
 */
export const RELATIVE_ACCESS_TIME_LABELS: readonly string[] = [
  'just now',
  '5 seconds ago',
  '12 seconds ago',
  '1 minute ago',
  '2 minutes ago',
  '5 minutes ago',
  '7 minutes ago',
  '10 minutes ago',
] as const;

/**
 * Picks a relative access time label for a notification display event.
 * - Genuine database events with real timestamps compute their actual relative time.
 * - Supplied list entries pick a varied natural label (e.g. "just now", "5 seconds ago",
 *   "2 minutes ago", "5 minutes ago", "10 minutes ago") avoiding immediate repeats.
 */
export function pickNotificationTimeLabel(
  entry: NotificationPoolEntry,
  previousLabel: string | null = null,
  nowMs: number = Date.now(),
  rng: () => number = Math.random
): string {
  if (entry.source === 'database' && entry.confirmedAtMs) {
    return formatNotificationTimeLabel(entry, nowMs);
  }

  const candidates =
    previousLabel && RELATIVE_ACCESS_TIME_LABELS.length > 1
      ? RELATIVE_ACCESS_TIME_LABELS.filter((label) => label !== previousLabel)
      : RELATIVE_ACCESS_TIME_LABELS;
  const idx = Math.min(
    candidates.length - 1,
    Math.max(0, Math.floor(rng() * candidates.length))
  );
  return candidates[idx] || 'just now';
}

/**
 * Formats a relative time label for a course access notification.
 */
export function formatNotificationTimeLabel(
  entry: NotificationPoolEntry,
  nowMs: number = Date.now()
): string {
  if (entry.source !== 'database' || !entry.confirmedAtMs) {
    // Deterministic fallback per entry when no pre-picked label is supplied
    let hash = 0;
    for (let i = 0; i < entry.customerName.length; i += 1) {
      hash = (hash * 31 + entry.customerName.charCodeAt(i)) >>> 0;
    }
    return RELATIVE_ACCESS_TIME_LABELS[
      hash % RELATIVE_ACCESS_TIME_LABELS.length
    ];
  }

  const elapsedMs = nowMs - entry.confirmedAtMs;
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) {
    return 'just now';
  }

  const elapsedSeconds = Math.floor(elapsedMs / 1000);
  if (elapsedSeconds < 5) {
    return 'just now';
  }
  if (elapsedSeconds < 60) {
    return `${elapsedSeconds} seconds ago`;
  }

  const elapsedMinutes = Math.floor(elapsedSeconds / 60);
  if (elapsedMinutes === 1) {
    return '1 minute ago';
  }
  if (elapsedMinutes < 60) {
    return `${elapsedMinutes} minutes ago`;
  }

  const elapsedHours = Math.floor(elapsedMinutes / 60);
  if (elapsedHours === 1) {
    return '1 hour ago';
  }
  if (elapsedHours < 24) {
    return `${elapsedHours} hours ago`;
  }

  return 'just now';
}

/**
 * Builds the headline copy for a notification.
 */
export function formatNotificationHeadline(customerName: string): string {
  return `${customerName} just got access to the "AI Trick Weekly Course!"`;
}

export const NOTIFICATION_SECONDARY_LABEL = 'AI Trick Weekly Access Confirmed';
