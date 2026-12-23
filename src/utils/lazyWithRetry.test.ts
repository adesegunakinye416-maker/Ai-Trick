import test from 'node:test';
import assert from 'node:assert/strict';
import {
  attemptDynamicImportRecoveryReload,
  isDynamicImportError,
  loadModuleWithRetry,
} from './lazyWithRetry.ts';

test('isDynamicImportError matches dynamic import and chunk failures across browsers', () => {
  assert.equal(
    isDynamicImportError(
      new TypeError(
        'Failed to fetch dynamically imported module: https://example.com/src/components/AdminDashboard.tsx'
      )
    ),
    true
  );
  assert.equal(
    isDynamicImportError(new Error('Importing a module script failed.')),
    true
  );
  assert.equal(
    isDynamicImportError(new Error('Loading chunk 14 failed.')),
    true
  );
  assert.equal(isDynamicImportError(new Error('Invalid form input')), false);
});

test('loadModuleWithRetry recovers automatically when a transient dynamic import failure succeeds on retry', async () => {
  let calls = 0;
  const loaded = await loadModuleWithRetry(
    async () => {
      calls += 1;
      if (calls < 2) {
        throw new TypeError(
          'Failed to fetch dynamically imported module: https://example.com/src/components/AdminDashboard.tsx'
        );
      }
      return { ok: true };
    },
    { maxRetries: 2, baseDelayMs: 0 }
  );

  assert.equal(calls, 2);
  assert.deepEqual(loaded, { ok: true });
});

test('loadModuleWithRetry does not retry non-chunk runtime errors', async () => {
  let calls = 0;
  await assert.rejects(
    loadModuleWithRetry(
      async () => {
        calls += 1;
        throw new SyntaxError('Unexpected token');
      },
      { maxRetries: 2, baseDelayMs: 0 }
    ),
    /Unexpected token/
  );
  assert.equal(calls, 1);
});

test('attemptDynamicImportRecoveryReload reloads once within cooldown and prevents reload loops', () => {
  const store = new Map<string, string>();
  const memoryStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
  };

  let reloadCount = 0;
  const doReload = () => {
    reloadCount += 1;
  };

  const first = attemptDynamicImportRecoveryReload(memoryStorage, doReload, 100_000);
  const second = attemptDynamicImportRecoveryReload(memoryStorage, doReload, 102_000);
  const thirdAfterCooldown = attemptDynamicImportRecoveryReload(
    memoryStorage,
    doReload,
    115_000
  );

  assert.equal(first, true);
  assert.equal(second, false);
  assert.equal(thirdAfterCooldown, true);
  assert.equal(reloadCount, 2);
});
