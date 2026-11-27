// Whether the app can already play without internet. On the first visit the service
// worker downloads everything (about 15 MB, mostly recordings) in the background; until
// it has, closing the connection could leave the app without sounds. The parent sees
// which it is (Parent.tsx). A worker that has finished installing holds a complete copy:
// its install fails as a whole if a single file is missing.

import { useSyncExternalStore } from 'react';

export type OfflineState =
  /** not known yet, or no service worker by design (the dev server) */
  | 'unknown'
  /** the browser keeps no offline copy (no service worker) */
  | 'unsupported'
  | 'downloading'
  | 'ready'
  /** the download stopped (the connection went); it starts again the next time the app opens online */
  | 'failed';

type WorkerState = 'parsed' | 'installing' | 'installed' | 'activating' | 'activated' | 'redundant';

interface Registration {
  active: { state: WorkerState } | null;
  installing: { state: WorkerState } | null;
  waiting: { state: WorkerState } | null;
}

/** What a registration says: any finished worker is a complete copy, even while a newer one downloads. */
export function offlineStateOf(reg: Registration): OfflineState {
  if (reg.active || reg.waiting) return 'ready';
  const state = reg.installing?.state;
  if (state === 'installed' || state === 'activating' || state === 'activated') return 'ready';
  if (state === 'redundant') return 'failed';
  return 'downloading';
}

let current: OfflineState = 'unknown';
const listeners = new Set<() => void>();

function set(state: OfflineState): void {
  if (state === current) return;
  current = state;
  listeners.forEach((l) => l());
}

/** Starts following a registration: its first download, and a retry after a failed one. */
export function watchOffline(registration: ServiceWorkerRegistration): void {
  const follow = (worker: ServiceWorker | null) => {
    worker?.addEventListener('statechange', () => {
      // a redundant worker has already left the registration: say so directly
      set(worker.state === 'redundant' && !registration.active && !registration.waiting ? 'failed' : offlineStateOf(registration));
    });
  };
  set(offlineStateOf(registration));
  follow(registration.installing);
  registration.addEventListener('updatefound', () => {
    if (current !== 'ready') set('downloading');
    follow(registration.installing);
  });
}

export function markOfflineUnsupported(): void {
  set('unsupported');
}

export function useOfflineState(): OfflineState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
  );
}
