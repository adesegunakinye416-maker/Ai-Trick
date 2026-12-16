import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, X } from 'lucide-react';
import {
  CourseNotificationsConfig,
  GenuineAccessEvent,
  NOTIFICATION_SECONDARY_LABEL,
  NotificationPoolEntry,
  RotationState,
  advanceNotificationRotation,
  buildNotificationPool,
  computeDisplayDurationSeconds,
  computeNextNotificationDelayMs,
  formatNotificationTimeLabel,
  pickNotificationTimeLabel,
} from '../utils/courseNotifications';

export interface CourseNotificationCardProps {
  entry: NotificationPoolEntry;
  timeLabelOverride?: string;
  nowMs?: number;
  onDismiss?: () => void;
  className?: string;
  isPreview?: boolean;
}

/**
 * Reusable notification card rendered both as the live floating landing-page toast
 * and inside the Admin Dashboard preview panel. Clean text-only layout with no profile avatar.
 */
export const CourseNotificationCard: React.FC<CourseNotificationCardProps> = ({
  entry,
  timeLabelOverride,
  nowMs,
  onDismiss,
  className = '',
  isPreview = false,
}) => {
  const timeLabel =
    timeLabelOverride || formatNotificationTimeLabel(entry, nowMs);

  return (
    <div
      data-testid={
        isPreview
          ? 'course-notification-preview-card'
          : 'course-notification-card'
      }
      data-recipient-name={entry.customerName}
      data-time-label={timeLabel}
      className={`relative flex items-start rounded-2xl border border-white/15 bg-[#181B23] pl-4 pr-3.5 py-3 text-left shadow-[0_18px_44px_rgba(0,0,0,0.68)] ${className}`}
    >
      {/* Subtle lime accent stripe */}
      <span
        aria-hidden="true"
        className="absolute inset-y-2.5 left-0 w-[3px] rounded-r-full bg-[#C8F542]"
      />

      {/* Main notification text and relative access time (no profile avatar) */}
      <div className="min-w-0 flex-1 pr-6">
        <p className="text-[13px] sm:text-[13.5px] leading-snug text-white/95">
          <span className="font-bold text-white">{entry.customerName}</span>{' '}
          just got access to the &quot;AI Trick Weekly Course!&quot;
        </p>

        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] leading-tight">
          <span className="inline-flex items-center gap-1 font-semibold text-[#C8F542]">
            <CheckCircle2
              className="h-3.5 w-3.5 shrink-0 text-[#C8F542]"
              aria-hidden="true"
            />
            <span>{NOTIFICATION_SECONDARY_LABEL}</span>
          </span>
          <span aria-hidden="true" className="text-[#F5F6F8]/25">
            &middot;
          </span>
          <span className="font-mono-num text-[#B6BDCE]">{timeLabel}</span>
        </div>
      </div>

      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss course access notification"
          className="absolute right-2.5 top-2.5 inline-flex h-6 w-6 items-center justify-center rounded-lg text-[#9BA3B8] hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
};

export interface CourseAccessNotificationToastProps {
  config: CourseNotificationsConfig;
  genuineEvents?: GenuineAccessEvent[];
  paused?: boolean;
}

const EXIT_ANIMATION_MS = 540;
const INITIAL_START_DELAY_MS = 1000;
const EMPTY_GENUINE_EVENTS: GenuineAccessEvent[] = [];

function triggerSafeHapticPulse(): void {
  if (typeof navigator === 'undefined') return;
  try {
    const userActivation = (
      navigator as Navigator & {
        userActivation?: { hasBeenActive?: boolean };
      }
    ).userActivation;
    if (
      typeof navigator.vibrate === 'function' &&
      userActivation?.hasBeenActive
    ) {
      navigator.vibrate([45, 35, 45]);
    }
  } catch {
    // Ignore devices or browsers without vibration support
  }
}

export const CourseAccessNotificationToast: React.FC<
  CourseAccessNotificationToastProps
> = ({ config, genuineEvents = EMPTY_GENUINE_EVENTS, paused = false }) => {
  const [activeToast, setActiveToast] = useState<{
    entry: NotificationPoolEntry;
    timeLabel: string;
    instanceKey: number;
  } | null>(null);
  const [phase, setPhase] = useState<'hidden' | 'visible' | 'exiting'>('hidden');
  const [isTabVisible, setIsTabVisible] = useState<boolean>(() =>
    typeof document === 'undefined'
      ? true
      : document.visibilityState === 'visible'
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const pool = useMemo(
    () => buildNotificationPool(config.recipientNames, genuineEvents),
    [config.recipientNames, genuineEvents]
  );

  const poolRef = useRef<NotificationPoolEntry[]>(pool);
  poolRef.current = pool;

  const dismissTimerRef = useRef<number | null>(null);
  const lastTimeLabelRef = useRef<string | null>(null);
  const instanceCounterRef = useRef<number>(0);

  const rotationRef = useRef<RotationState>({
    queue: [],
    lastDisplayedKey: null,
    completedCycles: 0,
  });

  const baseIntervalSeconds = Math.max(3, config.intervalSeconds);
  const displayDurationMs =
    computeDisplayDurationSeconds(
      config.intervalSeconds,
      config.displayDurationSeconds
    ) * 1000;

  // Track browser tab visibility so notifications pause completely when tab is inactive
  useEffect(() => {
    const handleVisibilityChange = () => {
      setIsTabVisible(document.visibilityState === 'visible');
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  const shouldRun =
    config.enabled && !paused && isTabVisible && pool.length > 0;

  useEffect(() => {
    if (!shouldRun) {
      if (dismissTimerRef.current !== null) {
        window.clearTimeout(dismissTimerRef.current);
        dismissTimerRef.current = null;
      }
      setPhase('hidden');
      setActiveToast(null);
      return;
    }

    let nextCycleTimer: number | null = null;
    let hideTimer: number | null = null;
    let clearTimer: number | null = null;
    let isCancelled = false;

    const clearAllTimers = () => {
      if (nextCycleTimer !== null) {
        window.clearTimeout(nextCycleTimer);
        nextCycleTimer = null;
      }
      if (hideTimer !== null) {
        window.clearTimeout(hideTimer);
        hideTimer = null;
      }
      if (clearTimer !== null) {
        window.clearTimeout(clearTimer);
        clearTimer = null;
      }
      if (dismissTimerRef.current !== null) {
        window.clearTimeout(dismissTimerRef.current);
        dismissTimerRef.current = null;
      }
    };

    const showNextNotification = () => {
      if (isCancelled) return;
      if (dismissTimerRef.current !== null) {
        window.clearTimeout(dismissTimerRef.current);
        dismissTimerRef.current = null;
      }
      const currentPool = poolRef.current;
      if (currentPool.length === 0) {
        setPhase('hidden');
        setActiveToast(null);
        return;
      }

      const { nextEntry, nextState } = advanceNotificationRotation(
        currentPool,
        rotationRef.current
      );
      rotationRef.current = nextState;

      if (!nextEntry) {
        setPhase('hidden');
        setActiveToast(null);
        return;
      }

      const now = Date.now();
      const chosenTimeLabel = pickNotificationTimeLabel(
        nextEntry,
        lastTimeLabelRef.current,
        now
      );
      lastTimeLabelRef.current = chosenTimeLabel;
      instanceCounterRef.current += 1;

      setNowMs(now);
      setActiveToast({
        entry: nextEntry,
        timeLabel: chosenTimeLabel,
        instanceKey: instanceCounterRef.current,
      });
      setPhase('visible');
      triggerSafeHapticPulse();

      // Display, then gently swipe out to the left
      hideTimer = window.setTimeout(() => {
        if (isCancelled) return;
        setPhase('exiting');

        clearTimer = window.setTimeout(() => {
          if (isCancelled) return;
          setPhase('hidden');
          setActiveToast(null);
        }, EXIT_ANIMATION_MS);
      }, displayDurationMs);

      // Schedule next notification within 10s-13s (baseIntervalSeconds to base+3s)
      const nextDelayMs = computeNextNotificationDelayMs(baseIntervalSeconds);
      nextCycleTimer = window.setTimeout(() => {
        showNextNotification();
      }, nextDelayMs);
    };

    // Start first notification cleanly shortly after landing / resuming tab
    nextCycleTimer = window.setTimeout(() => {
      showNextNotification();
    }, INITIAL_START_DELAY_MS);

    return () => {
      isCancelled = true;
      clearAllTimers();
    };
  }, [shouldRun, baseIntervalSeconds, displayDurationMs]);

  const handleDismissCurrent = () => {
    setPhase('exiting');
    if (dismissTimerRef.current !== null) {
      window.clearTimeout(dismissTimerRef.current);
    }
    dismissTimerRef.current = window.setTimeout(() => {
      dismissTimerRef.current = null;
      setPhase('hidden');
      setActiveToast(null);
    }, EXIT_ANIMATION_MS);
  };

  if (!shouldRun || !activeToast || phase === 'hidden') {
    return null;
  }

  const toastNode = (
    <aside
      aria-live="polite"
      aria-atomic="true"
      aria-label="Course access notification"
      data-testid="course-access-toast-region"
      data-phase={phase}
      className="pointer-events-none fixed inset-x-3 top-[max(4.5rem,calc(env(safe-area-inset-top)+4.25rem))] z-[45] isolate flex justify-center [transform:translateZ(0)] sm:inset-x-auto sm:top-20 sm:left-6 sm:justify-start"
    >
      <div
        key={activeToast.instanceKey}
        className={`pointer-events-auto w-full max-w-[368px] sm:w-[376px] ${
          phase === 'exiting' ? 'course-toast-exit' : 'course-toast-enter'
        }`}
      >
        <CourseNotificationCard
          entry={activeToast.entry}
          timeLabelOverride={activeToast.timeLabel}
          nowMs={nowMs}
          onDismiss={handleDismissCurrent}
        />
      </div>
    </aside>
  );

  if (typeof document !== 'undefined' && document.body) {
    return createPortal(toastNode, document.body);
  }

  return toastNode;
};

const MemoizedCourseAccessNotificationToast = React.memo(
  CourseAccessNotificationToast
);
MemoizedCourseAccessNotificationToast.displayName =
  'CourseAccessNotificationToast';
export default MemoizedCourseAccessNotificationToast;
