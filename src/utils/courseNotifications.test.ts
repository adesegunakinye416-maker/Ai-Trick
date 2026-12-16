import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_COURSE_RECIPIENTS,
  DEFAULT_COURSE_NOTIFICATIONS_CONFIG,
  NOTIFICATION_SECONDARY_LABEL,
  RELATIVE_ACCESS_TIME_LABELS,
  buildNotificationPool,
  shufflePoolForCycle,
  advanceNotificationRotation,
  computeNextNotificationDelayMs,
  getRecipientInitials,
  formatNotificationTimeLabel,
  pickNotificationTimeLabel,
  formatNotificationHeadline,
  validateCourseNotificationsConfig,
  type RotationState,
} from './courseNotifications';

function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

test('INITIAL_COURSE_RECIPIENTS contains all 40 exact supplied names without duplicates', () => {
  assert.equal(INITIAL_COURSE_RECIPIENTS.length, 40);
  const uniqueNames = new Set(INITIAL_COURSE_RECIPIENTS.map((n) => n.toLowerCase()));
  assert.equal(uniqueNames.size, 40);

  // Spot check all four groups (Yoruba, Igbo, Christian, Muslim)
  assert.equal(INITIAL_COURSE_RECIPIENTS[0], 'Bolatito Adebayo');
  assert.equal(INITIAL_COURSE_RECIPIENTS[9], 'Yetunde Oladipo');
  assert.equal(INITIAL_COURSE_RECIPIENTS[10], 'Chiamaka Okafor');
  assert.equal(INITIAL_COURSE_RECIPIENTS[19], 'Nneka Opara');
  assert.equal(INITIAL_COURSE_RECIPIENTS[20], 'Favour Chukwudi');
  assert.equal(INITIAL_COURSE_RECIPIENTS[29], 'Precious Akinola');
  assert.equal(INITIAL_COURSE_RECIPIENTS[30], 'Rukayat Bello');
  assert.equal(INITIAL_COURSE_RECIPIENTS[39], 'Mubarak Adamu');
});

test('full rotation displays all 40 unique names before repeating and never repeats consecutively', () => {
  const pool = buildNotificationPool(INITIAL_COURSE_RECIPIENTS);
  assert.equal(pool.length, 40);

  const rng = createSeededRng(42);
  let state: RotationState = {
    queue: [],
    lastDisplayedKey: null,
    completedCycles: 0,
  };

  let previousName: string | null = null;

  // Run 5 full rotations (200 notifications)
  for (let cycle = 0; cycle < 5; cycle += 1) {
    const seenInCycle = new Set<string>();
    for (let step = 0; step < 40; step += 1) {
      const result = advanceNotificationRotation(pool, state, rng);
      assert.ok(result.nextEntry, 'Expected a notification entry');
      const currentName = result.nextEntry.customerName;

      // Never display the same name twice consecutively (including across cycle boundaries)
      assert.notEqual(
        currentName,
        previousName,
        `Consecutive duplicate detected at cycle ${cycle}, step ${step}: ${currentName}`
      );
      assert.equal(
        seenInCycle.has(currentName),
        false,
        `Repeated name within cycle ${cycle}: ${currentName}`
      );

      seenInCycle.add(currentName);
      previousName = currentName;
      state = result.nextState;
    }

    assert.equal(seenInCycle.size, 40);
  }

  assert.equal(state.completedCycles, 4);
});

test('shufflePoolForCycle avoids placing lastDisplayedKey at index 0 even with a small 2-item pool', () => {
  const twoPool = buildNotificationPool(['Bolatito Adebayo', 'Chiamaka Okafor']);
  // Force RNG that always returns 0
  const zeroRng = () => 0;
  const shuffled = shufflePoolForCycle(twoPool, 'chiamaka okafor', zeroRng);
  assert.notEqual(shuffled[0].customerName.toLowerCase(), 'chiamaka okafor');
  assert.equal(shuffled[0].customerName, 'Bolatito Adebayo');
});

test('relative time labels produce realistic recent access timestamps and avoid consecutive duplicates', () => {
  const nowMs = 1_750_000_000_000;

  const suppliedEntry = {
    id: 'supplied:bolatito adebayo',
    customerName: 'Bolatito Adebayo',
    source: 'supplied' as const,
  };
  assert.ok(
    RELATIVE_ACCESS_TIME_LABELS.includes(
      formatNotificationTimeLabel(suppliedEntry, nowMs)
    )
  );

  const rng = createSeededRng(7);
  const firstLabel = pickNotificationTimeLabel(suppliedEntry, null, nowMs, rng);
  const secondLabel = pickNotificationTimeLabel(
    suppliedEntry,
    firstLabel,
    nowMs,
    rng
  );
  assert.ok(RELATIVE_ACCESS_TIME_LABELS.includes(firstLabel));
  assert.ok(RELATIVE_ACCESS_TIME_LABELS.includes(secondLabel));
  assert.notEqual(secondLabel, firstLabel);

  const justNowDb = {
    id: 'db:chk_0',
    customerName: 'Adeleke Ridwan',
    source: 'database' as const,
    confirmedAtMs: nowMs - 2_000,
  };
  assert.equal(formatNotificationTimeLabel(justNowDb, nowMs), 'just now');

  const secondsDb = {
    id: 'db:chk_s',
    customerName: 'Tunde Balogun',
    source: 'database' as const,
    confirmedAtMs: nowMs - 5_000,
  };
  assert.equal(formatNotificationTimeLabel(secondsDb, nowMs), '5 seconds ago');

  const recentDbEntry = {
    id: 'db:chk_1',
    customerName: 'Tunde Balogun',
    source: 'database' as const,
    confirmedAtMs: nowMs - 4 * 60_000,
  };
  assert.equal(formatNotificationTimeLabel(recentDbEntry, nowMs), '4 minutes ago');

  const oneMinDbEntry = {
    id: 'db:chk_2',
    customerName: 'Ngozi Eze',
    source: 'database' as const,
    confirmedAtMs: nowMs - 65_000,
  };
  assert.equal(formatNotificationTimeLabel(oneMinDbEntry, nowMs), '1 minute ago');
});

test('computeNextNotificationDelayMs schedules strictly within 10s-13s for default 10s base', () => {
  assert.equal(computeNextNotificationDelayMs(10, () => 0), 10_000);
  assert.equal(computeNextNotificationDelayMs(10, () => 0.5), 11_500);
  assert.equal(computeNextNotificationDelayMs(10, () => 1), 13_000);
});

test('notification copy formatting and initials generation match exact specification', () => {
  assert.equal(
    formatNotificationHeadline('Bolatito Adebayo'),
    'Bolatito Adebayo just got access to the "AI Trick Weekly Course!"'
  );
  assert.equal(NOTIFICATION_SECONDARY_LABEL, 'AI Trick Weekly Access Confirmed');
  assert.equal(getRecipientInitials('Bolatito Adebayo'), 'BA');
  assert.equal(getRecipientInitials('Chiamaka Okafor'), 'CO');
  assert.equal(getRecipientInitials('Mubarak'), 'MU');
});

test('validateCourseNotificationsConfig enforces bounds and sanitizes recipient list', () => {
  const defaults = validateCourseNotificationsConfig(DEFAULT_COURSE_NOTIFICATIONS_CONFIG);
  assert.equal(defaults.valid, true);
  assert.equal(defaults.sanitized.enabled, true);
  assert.equal(defaults.sanitized.intervalSeconds, 10);
  assert.equal(defaults.sanitized.displayDurationSeconds, 4);
  assert.equal(defaults.sanitized.recipientNames.length, 40);

  const invalidInterval = validateCourseNotificationsConfig({
    enabled: false,
    intervalSeconds: 1,
    recipientNames: ['  Tobi Afolayan  ', 'tobi afolayan', '', 'Aisha Suleiman'],
  });
  assert.equal(invalidInterval.valid, false);
  assert.equal(invalidInterval.sanitized.enabled, false);
  assert.equal(invalidInterval.sanitized.intervalSeconds, 3);
  assert.deepEqual(invalidInterval.sanitized.recipientNames, [
    'Tobi Afolayan',
    'Aisha Suleiman',
  ]);
});
