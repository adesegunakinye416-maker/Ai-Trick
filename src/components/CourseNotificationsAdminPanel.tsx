import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  Search,
  Shuffle,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  CourseNotificationsConfig,
  DEFAULT_NOTIFICATION_DISPLAY_SECONDS,
  INITIAL_COURSE_RECIPIENTS,
  MAX_NOTIFICATION_INTERVAL_SECONDS,
  MAX_RECIPIENT_COUNT,
  MAX_RECIPIENT_NAME_LENGTH,
  MIN_NOTIFICATION_INTERVAL_SECONDS,
  NotificationPoolEntry,
  RotationState,
  advanceNotificationRotation,
  buildNotificationPool,
  computeDisplayDurationSeconds,
  computeNextNotificationDelayMs,
  NOTIFICATION_INTERVAL_JITTER_SECONDS,
  pickNotificationTimeLabel,
  sanitizeRecipientName,
  validateCourseNotificationsConfig,
} from '../utils/courseNotifications';
import { CourseNotificationCard } from './CourseAccessNotificationToast';
import { Button } from './Button';

export interface CourseNotificationsAdminPanelProps {
  savedConfig: CourseNotificationsConfig;
  saving: boolean;
  isCloudAdmin: boolean;
  onPublishConfig: (
    nextConfig: CourseNotificationsConfig
  ) => Promise<{ ok: boolean; message: string }>;
}

const INTERVAL_PRESETS = [10, 12, 15, 20];

export const CourseNotificationsAdminPanel: React.FC<
  CourseNotificationsAdminPanelProps
> = ({ savedConfig, saving, isCloudAdmin, onPublishConfig }) => {
  const [draft, setDraft] = useState<CourseNotificationsConfig>(savedConfig);
  const [newRecipientInput, setNewRecipientInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editingValue, setEditingValue] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Interactive preview state (lets admin preview notifications before publishing)
  const [previewAutoPlay, setPreviewAutoPlay] = useState(false);
  const [previewPhase, setPreviewPhase] = useState<'visible' | 'exiting'>(
    'visible'
  );
  const [previewEntry, setPreviewEntry] = useState<NotificationPoolEntry>(() => ({
    id: 'preview:initial',
    customerName:
      savedConfig.recipientNames[0] || INITIAL_COURSE_RECIPIENTS[0],
    source: 'supplied',
  }));
  const [previewTimeLabel, setPreviewTimeLabel] = useState<string>('just now');
  const [previewNonce, setPreviewNonce] = useState<number>(0);
  const previewRotationRef = useRef<RotationState>({
    queue: [],
    lastDisplayedKey: null,
    completedCycles: 0,
  });

  // Sync draft when remote savedConfig updates cleanly (only if no unsaved edits or initial load)
  const lastSavedUpdatedAtRef = useRef<number>(savedConfig.updatedAt);
  useEffect(() => {
    if (savedConfig.updatedAt !== lastSavedUpdatedAtRef.current) {
      lastSavedUpdatedAtRef.current = savedConfig.updatedAt;
      setDraft(savedConfig);
    }
  }, [savedConfig]);

  const draftPool = useMemo(
    () => buildNotificationPool(draft.recipientNames),
    [draft.recipientNames]
  );

  const hasUnsavedChanges = useMemo(() => {
    if (draft.enabled !== savedConfig.enabled) return true;
    if (draft.intervalSeconds !== savedConfig.intervalSeconds) return true;
    if (draft.recipientNames.length !== savedConfig.recipientNames.length) {
      return true;
    }
    return draft.recipientNames.some(
      (name, idx) => name !== savedConfig.recipientNames[idx]
    );
  }, [draft, savedConfig]);

  const stepPreviewNext = () => {
    if (draftPool.length === 0) return;
    const { nextEntry, nextState } = advanceNotificationRotation(
      draftPool,
      previewRotationRef.current
    );
    previewRotationRef.current = nextState;
    if (nextEntry) {
      setPreviewPhase('visible');
      setPreviewEntry(nextEntry);
      setPreviewTimeLabel((prev) => pickNotificationTimeLabel(nextEntry, prev));
      setPreviewNonce((n) => n + 1);
    }
  };

  // Optional live preview loop inside the Admin preview stage
  useEffect(() => {
    if (!previewAutoPlay || draftPool.length === 0) return;

    const displayMs =
      computeDisplayDurationSeconds(
        draft.intervalSeconds,
        draft.displayDurationSeconds
      ) * 1000;

    let cycleTimer: number | null = null;
    let fadeTimer: number | null = null;
    let cancelled = false;

    const runPreviewStep = () => {
      if (cancelled) return;
      const { nextEntry, nextState } = advanceNotificationRotation(
        draftPool,
        previewRotationRef.current
      );
      previewRotationRef.current = nextState;
      if (nextEntry) {
        setPreviewEntry(nextEntry);
        setPreviewTimeLabel((prev) =>
          pickNotificationTimeLabel(nextEntry, prev)
        );
        setPreviewNonce((n) => n + 1);
        setPreviewPhase('visible');
      }

      fadeTimer = window.setTimeout(() => {
        if (!cancelled) setPreviewPhase('exiting');
      }, displayMs);

      const nextDelayMs = computeNextNotificationDelayMs(draft.intervalSeconds);
      cycleTimer = window.setTimeout(() => {
        runPreviewStep();
      }, nextDelayMs);
    };

    runPreviewStep();

    return () => {
      cancelled = true;
      if (cycleTimer !== null) window.clearTimeout(cycleTimer);
      if (fadeTimer !== null) window.clearTimeout(fadeTimer);
    };
  }, [
    previewAutoPlay,
    draftPool,
    draft.intervalSeconds,
    draft.displayDurationSeconds,
  ]);

  // Keep preview card valid if the displayed name was edited or removed
  useEffect(() => {
    if (draftPool.length === 0) return;
    const stillExists = draftPool.some(
      (item) =>
        item.customerName.toLowerCase() ===
        previewEntry.customerName.toLowerCase()
    );
    if (!stillExists) {
      setPreviewEntry(draftPool[0]);
      setPreviewPhase('visible');
    }
  }, [draftPool, previewEntry.customerName]);

  const filteredRecipients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return draft.recipientNames
      .map((name, index) => ({ name, index }))
      .filter((item) => (!q ? true : item.name.toLowerCase().includes(q)));
  }, [draft.recipientNames, searchQuery]);

  const handleToggleEnabled = () => {
    setFormError(null);
    setStatusBanner(null);
    setDraft((prev) => ({
      ...prev,
      enabled: !prev.enabled,
    }));
  };

  const handleIntervalChange = (rawVal: number) => {
    setFormError(null);
    setStatusBanner(null);
    const nextInterval = Number.isFinite(rawVal)
      ? Math.round(rawVal)
      : draft.intervalSeconds;
    setDraft((prev) => ({
      ...prev,
      intervalSeconds: nextInterval,
      displayDurationSeconds: computeDisplayDurationSeconds(
        nextInterval,
        DEFAULT_NOTIFICATION_DISPLAY_SECONDS
      ),
    }));
  };

  const handleAddRecipient = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setStatusBanner(null);

    const cleanName = sanitizeRecipientName(newRecipientInput);
    if (!cleanName) {
      setFormError('Enter a recipient full name before adding.');
      return;
    }

    if (draft.recipientNames.length >= MAX_RECIPIENT_COUNT) {
      setFormError(
        `Maximum of ${MAX_RECIPIENT_COUNT} recipients reached. Remove a name before adding another.`
      );
      return;
    }

    const exists = draft.recipientNames.some(
      (name) => name.toLowerCase() === cleanName.toLowerCase()
    );
    if (exists) {
      setFormError(`"${cleanName}" is already in the course recipient list.`);
      return;
    }

    setDraft((prev) => ({
      ...prev,
      recipientNames: [cleanName, ...prev.recipientNames],
    }));
    setPreviewEntry({
      id: `preview:${cleanName.toLowerCase()}`,
      customerName: cleanName,
      source: 'supplied',
    });
    setPreviewPhase('visible');
    setNewRecipientInput('');
  };

  const handleStartEdit = (index: number, currentName: string) => {
    setFormError(null);
    setStatusBanner(null);
    setEditingIndex(index);
    setEditingValue(currentName);
  };

  const handleSaveEdit = (index: number) => {
    const cleanName = sanitizeRecipientName(editingValue);
    if (!cleanName) {
      setFormError('Recipient name cannot be empty.');
      return;
    }

    const duplicate = draft.recipientNames.some(
      (name, idx) =>
        idx !== index && name.toLowerCase() === cleanName.toLowerCase()
    );
    if (duplicate) {
      setFormError(`"${cleanName}" already exists in the recipient list.`);
      return;
    }

    setDraft((prev) => {
      const updated = [...prev.recipientNames];
      updated[index] = cleanName;
      return {
        ...prev,
        recipientNames: updated,
      };
    });
    setPreviewEntry({
      id: `preview:${cleanName.toLowerCase()}`,
      customerName: cleanName,
      source: 'supplied',
    });
    setPreviewPhase('visible');
    setEditingIndex(null);
    setEditingValue('');
    setFormError(null);
  };

  const handleRemoveRecipient = (index: number) => {
    setFormError(null);
    setStatusBanner(null);
    if (editingIndex === index) {
      setEditingIndex(null);
      setEditingValue('');
    }
    setDraft((prev) => ({
      ...prev,
      recipientNames: prev.recipientNames.filter((_, idx) => idx !== index),
    }));
  };

  const handleRestoreDefaults = () => {
    setFormError(null);
    setStatusBanner(null);
    setEditingIndex(null);
    setDraft((prev) => ({
      ...prev,
      recipientNames: [...INITIAL_COURSE_RECIPIENTS],
    }));
  };

  const handlePublish = async () => {
    setFormError(null);
    setStatusBanner(null);

    const validation = validateCourseNotificationsConfig({
      ...draft,
      updatedAt: Date.now(),
    });

    if (!validation.valid) {
      setFormError(validation.errors.join(' '));
      return;
    }

    const result = await onPublishConfig(validation.sanitized);
    if (result.ok) {
      setDraft(validation.sanitized);
      setStatusBanner({ type: 'success', text: result.message });
    } else {
      setStatusBanner({ type: 'error', text: result.message });
    }
  };

  const computedDisplaySec = computeDisplayDurationSeconds(
    draft.intervalSeconds,
    draft.displayDurationSeconds
  );

  return (
    <div id="admin-course-notifications-panel" className="space-y-6">
      {/* Top Status & Publish Bar */}
      <section className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-mono-num uppercase tracking-wider text-[#C8F542]">
              Landing Page Social Proof &middot; Shuffled Full-Cycle Rotation
            </p>
            <h2 className="mt-1 text-lg sm:text-xl font-extrabold text-[#F5F6F8]">
              Course Access Notifications
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#9BA3B8] max-w-2xl">
              Manage the floating course-access notifications shown to landing
              page visitors. All names are combined into one shuffled pool,
              displayed one at a time without consecutive repeats, and paused
              automatically when a visitor&apos;s browser tab is inactive.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <span
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-mono-num font-bold ${
                draft.enabled
                  ? 'border-[#C8F542]/40 bg-[#C8F542]/12 text-[#C8F542]'
                  : 'border-white/15 bg-white/5 text-[#9BA3B8]'
              }`}
            >
              <Bell className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{draft.enabled ? 'Enabled' : 'Disabled'}</span>
            </span>

            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={handlePublish}
              disabled={saving}
              data-testid="publish-notifications-btn"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>
                {saving
                  ? 'Publishing...'
                  : hasUnsavedChanges
                    ? 'Publish Changes'
                    : 'Save Settings'}
              </span>
            </Button>
          </div>
        </div>

        {statusBanner && (
          <div
            role="status"
            className={`mt-4 flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm ${
              statusBanner.type === 'success'
                ? 'border-[#C8F542]/35 bg-[#C8F542]/10 text-[#E9F9B6]'
                : 'border-red-500/35 bg-red-500/10 text-red-200'
            }`}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{statusBanner.text}</span>
          </div>
        )}

        {formError && (
          <div
            role="alert"
            className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs sm:text-sm text-red-200"
          >
            <span>{formError}</span>
            <button
              type="button"
              onClick={() => setFormError(null)}
              aria-label="Dismiss error"
              className="text-red-200 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </section>

      {/* Controls + Live Preview Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left: Settings Controls */}
        <section className="xl:col-span-5 rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-5 sm:p-6 space-y-5">
          <div>
            <h3 className="text-base font-bold text-[#F5F6F8]">
              Display &amp; Rotation Controls
            </h3>
            <p className="mt-1 text-xs text-[#9BA3B8]">
              Control visibility and how often a new notification slides in on
              the landing page.
            </p>
          </div>

          {/* Enable / Disable Switch */}
          <div className="flex items-center justify-between gap-4 rounded-xl border border-[#F5F6F8]/10 bg-[#101323] p-4">
            <div>
              <label
                htmlFor="course-notifications-enabled-toggle"
                className="block text-sm font-bold text-[#F5F6F8]"
              >
                Show Floating Notifications
              </label>
              <p className="mt-0.5 text-xs text-[#9BA3B8]">
                Turn landing page social-proof notifications on or off.
              </p>
            </div>
            <button
              id="course-notifications-enabled-toggle"
              type="button"
              role="switch"
              aria-checked={draft.enabled}
              aria-label="Enable floating course access notifications"
              onClick={handleToggleEnabled}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                draft.enabled
                  ? 'border-[#C8F542] bg-[#C8F542]'
                  : 'border-white/20 bg-white/10'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-[#101323] shadow transition-transform ${
                  draft.enabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Interval Control */}
          <div className="rounded-xl border border-[#F5F6F8]/10 bg-[#101323] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="course-notifications-interval-input"
                className="flex items-center gap-1.5 text-sm font-bold text-[#F5F6F8]"
              >
                <Clock className="h-4 w-4 text-[#C8F542]" aria-hidden="true" />
                <span>Notification Interval (seconds)</span>
              </label>
              <span className="font-mono-num text-xs font-bold text-[#C8F542]">
                Every {draft.intervalSeconds}s&ndash;
                {Math.min(
                  MAX_NOTIFICATION_INTERVAL_SECONDS,
                  draft.intervalSeconds + NOTIFICATION_INTERVAL_JITTER_SECONDS
                )}
                s
              </span>
            </div>

            <div className="flex items-center gap-3">
              <input
                id="course-notifications-interval-input"
                type="number"
                min={MIN_NOTIFICATION_INTERVAL_SECONDS}
                max={MAX_NOTIFICATION_INTERVAL_SECONDS}
                value={draft.intervalSeconds}
                onChange={(e) => handleIntervalChange(Number(e.target.value))}
                className="w-24 rounded-xl border border-[#F5F6F8]/15 bg-[#161A2E] px-3 py-2 font-mono-num text-sm font-bold text-[#F5F6F8] focus:border-[#C8F542] focus:outline-none"
              />
              <div className="flex flex-wrap gap-1.5">
                {INTERVAL_PRESETS.map((sec) => {
                  const active = draft.intervalSeconds === sec;
                  return (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => handleIntervalChange(sec)}
                      className={`rounded-lg border px-2.5 py-1.5 font-mono-num text-xs font-bold transition-colors cursor-pointer ${
                        active
                          ? 'border-[#C8F542] bg-[#C8F542]/15 text-[#C8F542]'
                          : 'border-[#F5F6F8]/12 bg-[#161A2E] text-[#9BA3B8] hover:text-white'
                      }`}
                    >
                      {sec}s&ndash;{sec + NOTIFICATION_INTERVAL_JITTER_SECONDS}s
                    </button>
                  );
                })}
              </div>
            </div>

            <p className="text-xs text-[#9BA3B8] leading-relaxed">
              Each notification pops in at the top with a subtle message
              vibration, stays visible for approximately{' '}
              <span className="font-mono-num font-semibold text-[#F5F6F8]">
                {computedDisplaySec}s
              </span>
              , swipes gently to the left, and rotates through all{' '}
              <span className="font-mono-num font-semibold text-[#F5F6F8]">
                {draft.recipientNames.length}
              </span>{' '}
              names before repeating.
            </p>
          </div>

          {/* Relative Time Label Notice & Persistence Status */}
          <div className="rounded-xl border border-[#F5F6F8]/10 bg-[#101323] p-4 space-y-1.5 text-xs text-[#9BA3B8]">
            <p className="font-semibold text-[#F5F6F8]">
              Recent Access Timestamps Active
            </p>
            <p className="leading-relaxed">
              Notifications display clean text-only cards without profile
              avatars, paired with recent access times such as{' '}
              <span className="font-mono-num text-[#F5F6F8]">just now</span>,{' '}
              <span className="font-mono-num text-[#F5F6F8]">
                5 seconds ago
              </span>
              ,{' '}
              <span className="font-mono-num text-[#F5F6F8]">
                2 minutes ago
              </span>
              , or{' '}
              <span className="font-mono-num text-[#F5F6F8]">
                10 minutes ago
              </span>
              .
            </p>
            <p className="pt-1 font-mono-num text-[11px] text-[#9BA3B8]">
              Storage target:{' '}
              {isCloudAdmin
                ? 'Firestore Cloud Database + Server Sync'
                : 'Workspace Server Sync (Sign in with Google to sync Firestore)'}
            </p>
          </div>
        </section>

        {/* Right: Live Preview Stage */}
        <section className="xl:col-span-7 rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-5 sm:p-6 flex flex-col gap-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Eye className="h-4 w-4 text-[#C8F542]" aria-hidden="true" />
                <h3 className="text-base font-bold text-[#F5F6F8]">
                  Live Notification Preview
                </h3>
              </div>
              <p className="mt-1 text-xs text-[#9BA3B8]">
                Inspect the exact top-of-page appearance, vibration entrance,
                and gentle left swipe before publishing.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={stepPreviewNext}
                disabled={draftPool.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#F5F6F8]/15 bg-[#101323] px-3 py-2 text-xs font-semibold text-[#F5F6F8] hover:border-[#C8F542]/50 hover:text-[#C8F542] disabled:opacity-45 transition-colors cursor-pointer"
              >
                <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Preview Next</span>
              </button>

              <button
                type="button"
                onClick={() => setPreviewAutoPlay((prev) => !prev)}
                disabled={draftPool.length === 0}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-45 ${
                  previewAutoPlay
                    ? 'border-[#C8F542] bg-[#C8F542]/15 text-[#C8F542]'
                    : 'border-[#F5F6F8]/15 bg-[#101323] text-[#F5F6F8] hover:border-[#C8F542]/50'
                }`}
              >
                {previewAutoPlay ? (
                  <>
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Stop Live Preview</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Test Live Rotation</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Simulated Top-of-Page Viewport Stage */}
          <div className="relative flex-1 min-h-[210px] rounded-2xl border border-[#F5F6F8]/10 bg-gradient-to-br from-[#0C0E1B] via-[#101323] to-[#161A2E] p-5 flex flex-col justify-between overflow-hidden">
            <div className="space-y-4">
              <div className="flex items-center justify-between text-[11px] font-mono-num text-[#9BA3B8]">
                <span>Landing Page Top Preview</span>
                <span>
                  {draft.enabled
                    ? `Active · ${draft.intervalSeconds}s-${Math.min(
                        MAX_NOTIFICATION_INTERVAL_SECONDS,
                        draft.intervalSeconds +
                          NOTIFICATION_INTERVAL_JITTER_SECONDS
                      )}s interval`
                    : 'Paused (Disabled in draft)'}
                </span>
              </div>

              <div className="flex items-start justify-start">
                {draftPool.length > 0 ? (
                  <div
                    key={`${previewEntry.id}-${previewNonce}-${previewPhase}`}
                    className={`w-full max-w-[376px] ${
                      previewPhase === 'exiting'
                        ? 'course-toast-exit'
                        : 'course-toast-enter'
                    }`}
                  >
                    <CourseNotificationCard
                      entry={previewEntry}
                      timeLabelOverride={previewTimeLabel}
                      isPreview
                    />
                  </div>
                ) : (
                  <p className="rounded-xl border border-dashed border-[#F5F6F8]/20 px-4 py-3 text-xs text-[#9BA3B8]">
                    Add at least one recipient name below to preview
                    notifications.
                  </p>
                )}
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#9BA3B8]">
              <span>
                Position: Top of page below header &middot; Motion: Vibrate
                pop-in &amp; gentle left swipe
              </span>
              {hasUnsavedChanges && (
                <span className="font-mono-num font-bold text-[#C8F542]">
                  Unsaved draft changes
                </span>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Recipient Pool Management */}
      <section className="rounded-2xl bg-[#161A2E] border border-[#F5F6F8]/12 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#F5F6F8]/10 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#C8F542]" aria-hidden="true" />
              <h3 className="text-base font-bold text-[#F5F6F8]">
                Course Access Recipient List ({draft.recipientNames.length})
              </h3>
            </div>
            <p className="mt-1 text-xs text-[#9BA3B8]">
              Add new course recipients, edit existing names, or remove names
              from the rotation pool.
            </p>
          </div>

          <button
            type="button"
            onClick={handleRestoreDefaults}
            className="inline-flex items-center gap-1.5 self-start md:self-auto rounded-xl border border-[#F5F6F8]/15 bg-[#101323] px-3 py-2 text-xs font-semibold text-[#9BA3B8] hover:border-[#C8F542]/40 hover:text-white transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Restore Initial 40 Names</span>
          </button>
        </div>

        {/* Add New Recipient Form + Search Bar */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <form
            onSubmit={handleAddRecipient}
            className="lg:col-span-7 flex flex-col sm:flex-row gap-2.5"
          >
            <label htmlFor="new-course-recipient-input" className="sr-only">
              New course recipient full name
            </label>
            <input
              id="new-course-recipient-input"
              type="text"
              maxLength={MAX_RECIPIENT_NAME_LENGTH}
              placeholder="Add new course recipient (e.g. Tunde Balogun)"
              value={newRecipientInput}
              onChange={(e) => setNewRecipientInput(e.target.value)}
              className="flex-1 rounded-xl border border-[#F5F6F8]/15 bg-[#101323] px-3.5 py-2.5 text-sm text-[#F5F6F8] placeholder:text-[#9BA3B8]/70 focus:border-[#C8F542] focus:outline-none"
            />
            <Button
              type="submit"
              variant="primary"
              size="sm"
              className="shrink-0"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Recipient</span>
            </Button>
          </form>

          <div className="lg:col-span-5 relative">
            <label htmlFor="search-course-recipients-input" className="sr-only">
              Search course recipients
            </label>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9BA3B8]"
              aria-hidden="true"
            />
            <input
              id="search-course-recipients-input"
              type="search"
              placeholder="Search recipients..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-[#F5F6F8]/15 bg-[#101323] pl-10 pr-3.5 py-2.5 text-sm text-[#F5F6F8] placeholder:text-[#9BA3B8]/70 focus:border-[#C8F542] focus:outline-none"
            />
          </div>
        </div>

        {/* Recipient List Grid */}
        {filteredRecipients.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#F5F6F8]/15 bg-[#101323]/60 px-4 py-8 text-center text-sm text-[#9BA3B8]">
            {draft.recipientNames.length === 0
              ? 'No recipients in the list yet. Add a name above or restore the initial 40 names.'
              : `No recipients match "${searchQuery}".`}
          </div>
        ) : (
          <div
            data-testid="course-recipients-list"
            className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[460px] overflow-y-auto pr-1"
          >
            {filteredRecipients.map(({ name, index }) => {
              const isEditing = editingIndex === index;

              return (
                <div
                  key={`${index}-${name}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#F5F6F8]/10 bg-[#101323] px-3.5 py-2.5"
                >
                  {isEditing ? (
                    <div className="flex flex-1 items-center gap-2">
                      <label
                        htmlFor={`edit-recipient-${index}`}
                        className="sr-only"
                      >
                        Edit recipient name
                      </label>
                      <input
                        id={`edit-recipient-${index}`}
                        type="text"
                        maxLength={MAX_RECIPIENT_NAME_LENGTH}
                        value={editingValue}
                        onChange={(e) => setEditingValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleSaveEdit(index);
                          } else if (e.key === 'Escape') {
                            setEditingIndex(null);
                            setEditingValue('');
                          }
                        }}
                        autoFocus
                        className="flex-1 rounded-lg border border-[#C8F542]/60 bg-[#161A2E] px-2.5 py-1.5 text-sm text-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(index)}
                        aria-label={`Save name for ${name}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#C8F542] text-[#101323] hover:bg-[#d4f862] cursor-pointer"
                      >
                        <Check className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingIndex(null);
                          setEditingValue('');
                        }}
                        aria-label={`Cancel editing ${name}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 text-[#9BA3B8] hover:text-white cursor-pointer"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-mono-num text-[11px] text-[#9BA3B8] w-6 shrink-0">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <span className="truncate text-sm font-medium text-[#F5F6F8]">
                          {name}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            const nextItem: NotificationPoolEntry = {
                              id: `preview:${name.toLowerCase()}`,
                              customerName: name,
                              source: 'supplied',
                            };
                            setPreviewEntry(nextItem);
                            setPreviewTimeLabel((prev) =>
                              pickNotificationTimeLabel(nextItem, prev)
                            );
                            setPreviewNonce((n) => n + 1);
                            setPreviewPhase('visible');
                          }}
                          aria-label={`Preview notification for ${name}`}
                          title="Preview notification"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#9BA3B8] hover:bg-white/10 hover:text-[#C8F542] transition-colors cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStartEdit(index, name)}
                          aria-label={`Edit ${name}`}
                          title="Edit recipient name"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#9BA3B8] hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveRecipient(index)}
                          aria-label={`Remove ${name}`}
                          title="Remove recipient"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#9BA3B8] hover:bg-red-500/15 hover:text-red-300 transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
