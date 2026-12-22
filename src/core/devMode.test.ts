/**
 * Dev-build detection and the fixed format vocabulary: public contract pins.
 */

import { isDevBuild } from './devMode';
import { FORMAT_STYLES } from './types';

describe('isDevBuild', () => {
  const originalDev = (globalThis as { __DEV__?: boolean | undefined }).__DEV__;
  const originalNodeEnv = (globalThis as { process?: { env?: Record<string, string | undefined> } })
    .process?.env?.NODE_ENV;

  afterEach(() => {
    (globalThis as { __DEV__?: boolean | undefined }).__DEV__ = originalDev;
    const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
    if (proc?.env) {
      proc.env.NODE_ENV = originalNodeEnv;
    }
    delete (globalThis as { __DEV__?: boolean | undefined }).__DEV__;
  });

  it('defaults to dev when no signal exists', () => {
    delete (globalThis as { __DEV__?: boolean | undefined }).__DEV__;
    expect(isDevBuild()).toBe(true);
  });

  it('honors the React Native __DEV__ global', () => {
    (globalThis as { __DEV__?: boolean | undefined }).__DEV__ = false;
    expect(isDevBuild()).toBe(false);
    (globalThis as { __DEV__?: boolean | undefined }).__DEV__ = true;
    expect(isDevBuild()).toBe(true);
  });

  it('honors NODE_ENV when __DEV__ is absent', () => {
    delete (globalThis as { __DEV__?: boolean | undefined }).__DEV__;
    const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
    if (proc?.env) {
      proc.env.NODE_ENV = 'production';
      expect(isDevBuild()).toBe(false);
      proc.env.NODE_ENV = 'development';
      expect(isDevBuild()).toBe(true);
    }
  });
});

describe('FORMAT_STYLES', () => {
  it('pins the fixed format vocabulary', () => {
    expect(FORMAT_STYLES).toEqual(['bold', 'italic']);
  });
});
