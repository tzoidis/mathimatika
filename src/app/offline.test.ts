import { describe, expect, it } from 'vitest';
import { offlineStateOf } from './offline.ts';

const worker = (state: 'installing' | 'installed' | 'activating' | 'activated' | 'redundant') => ({ state });

describe('offline readiness', () => {
  it('is downloading while the first worker installs', () => {
    expect(offlineStateOf({ active: null, waiting: null, installing: worker('installing') })).toBe('downloading');
    expect(offlineStateOf({ active: null, waiting: null, installing: null })).toBe('downloading');
  });

  it('is ready once a worker has installed: its copy is complete', () => {
    expect(offlineStateOf({ active: null, waiting: null, installing: worker('installed') })).toBe('ready');
    expect(offlineStateOf({ active: worker('activated'), waiting: null, installing: null })).toBe('ready');
  });

  it('stays ready while a new version downloads', () => {
    expect(offlineStateOf({ active: worker('activated'), waiting: null, installing: worker('installing') })).toBe('ready');
  });

  it('says so when the first download stopped', () => {
    expect(offlineStateOf({ active: null, waiting: null, installing: worker('redundant') })).toBe('failed');
  });
});
