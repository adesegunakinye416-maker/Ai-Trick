import React, { type ComponentType } from 'react';

const RELOAD_COOLDOWN_KEY = 'weekly_ai_tools_chunk_reload_at_v1';
const RELOAD_COOLDOWN_MS = 10_000;

export function isDynamicImportError(error: unknown): boolean {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : String(error ?? '');
  const lower = message.toLowerCase();
  return (
    lower.includes('failed to fetch dynamically imported module') ||
    lower.includes('error loading dynamically imported module') ||
    lower.includes('importing a module script failed') ||
    lower.includes('loading chunk') ||
    lower.includes('chunkloaderror') ||
    lower.includes('unable to preload css')
  );
}

export function attemptDynamicImportRecoveryReload(
  storage: Pick<Storage, 'getItem' | 'setItem'> | null | undefined =
    typeof window !== 'undefined' ? window.sessionStorage : null,
  reloadFn: () => void = () => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  },
  nowMs: number = Date.now()
): boolean {
  try {
    if (storage) {
      const prevRaw = storage.getItem(RELOAD_COOLDOWN_KEY);
      const prevTs = prevRaw ? Number(prevRaw) : 0;
      if (Number.isFinite(prevTs) && prevTs > 0 && nowMs - prevTs < RELOAD_COOLDOWN_MS) {
        return false;
      }
      storage.setItem(RELOAD_COOLDOWN_KEY, String(nowMs));
    }
  } catch {
    // Ignore storage restriction errors and still attempt a reload
  }

  reloadFn();
  return true;
}

export interface LoadModuleWithRetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  onPersistentDynamicError?: () => boolean;
}

function waitMs(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export async function loadModuleWithRetry<T>(
  importer: () => Promise<T>,
  options: LoadModuleWithRetryOptions = {}
): Promise<T> {
  const maxRetries = options.maxRetries ?? 2;
  const baseDelayMs = options.baseDelayMs ?? 250;

  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      return await importer();
    } catch (err) {
      lastError = err;
      if (!isDynamicImportError(err) || attempt === maxRetries) {
        break;
      }
      await waitMs(baseDelayMs * (attempt + 1));
    }
  }

  if (isDynamicImportError(lastError)) {
    const reloadHandler =
      options.onPersistentDynamicError ??
      (() => attemptDynamicImportRecoveryReload());
    const reloaded = reloadHandler();
    if (reloaded) {
      // Keep the Promise pending briefly while the browser reloads to avoid flashing an error UI
      await waitMs(2500);
    }
  }

  throw lastError;
}

export function lazyWithRetry<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>,
  options?: LoadModuleWithRetryOptions
): React.LazyExoticComponent<T> {
  return React.lazy(() => loadModuleWithRetry(importer, options));
}
