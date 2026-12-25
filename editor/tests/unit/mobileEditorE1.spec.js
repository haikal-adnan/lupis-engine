import { describe, it, expect, afterEach } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import OPFSHelper from '@core/Util/opfsHelper.js';
import { useProjectActions } from '@/features/projects/useProjectActions.js';
import { useOPFSActions } from '@/features/opfs/useOPFSActions.js';

describe('Mobile Editor Phase E1 — OPFS Secure Context Guards', () => {
  const origStorage = Object.getOwnPropertyDescriptor(navigator, 'storage');
  const origSecure = Object.getOwnPropertyDescriptor(window, 'isSecureContext');

  afterEach(() => {
    if (origStorage) Object.defineProperty(navigator, 'storage', origStorage);
    if (origSecure) Object.defineProperty(window, 'isSecureContext', origSecure);
  });

  function mockInsecureNoStorage(isSecureContext) {
    Object.defineProperty(navigator, 'storage', { value: undefined, configurable: true });
    Object.defineProperty(window, 'isSecureContext', { value: isSecureContext, configurable: true });
  }

  it('throws clear HTTPS/localhost message on insecure context', async () => {
    setActivePinia(createPinia());
    mockInsecureNoStorage(false);

    const expected = 'OPFS requires a secure context (HTTPS or localhost).';
    await expect(OPFSHelper.getProjectAssetsDir('p1')).rejects.toThrow(expected);
    await expect(useProjectActions().getProjects()).rejects.toThrow(expected);
    await expect(useOPFSActions().getUserDirectory()).rejects.toThrow(expected);
  });

  it('throws browser unsupported message when secure context lacks OPFS', async () => {
    setActivePinia(createPinia());
    mockInsecureNoStorage(true);

    const expected = 'Your browser does not support OPFS.';
    await expect(OPFSHelper.getProjectAssetsDir('p1')).rejects.toThrow(expected);
    await expect(useProjectActions().getProjects()).rejects.toThrow(expected);
    await expect(useOPFSActions().getUserDirectory()).rejects.toThrow(expected);
  });
});
