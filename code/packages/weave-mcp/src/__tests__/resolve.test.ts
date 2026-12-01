// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { detectProjectVersion, resolveVersion } from '../resolve';
import type { VersionsFile } from '../types';
import { tempDir, write } from './fixture';

const versions: VersionsFile = {
  schema: 1,
  versions: [
    { component: 'ROOT', version: '5.12.0', prerelease: false, latest: true, url: '', manifest: '' },
    { component: 'ROOT', version: '5.11.0', prerelease: false, latest: false, url: '', manifest: '' },
    { component: 'ROOT', version: 'prerelease', prerelease: true, latest: false, url: '', manifest: '' },
  ],
};

describe('detectProjectVersion', () => {
  it('reads an npm lockfile', () => {
    const dir = tempDir('npm');
    write(dir, 'package-lock.json', JSON.stringify({ packages: { 'node_modules/@inditextech/weave-sdk': { version: '5.11.0' } } }));
    expect(detectProjectVersion(dir)).toEqual({ version: '5.11.0', source: 'lockfile' });
  });

  it('reads a pnpm lockfile', () => {
    const dir = tempDir('pnpm');
    write(dir, 'pnpm-lock.yaml', "packages:\n  '@inditextech/weave-sdk@5.10.2':\n    resolution: {integrity: x}\n");
    expect(detectProjectVersion(dir)?.version).toBe('5.10.2');
  });

  it('reads a yarn classic lockfile', () => {
    const dir = tempDir('yarn');
    write(dir, 'yarn.lock', '"@inditextech/weave-sdk@^5.9.0":\n  version "5.9.3"\n  resolved "x"\n');
    expect(detectProjectVersion(dir)?.version).toBe('5.9.3');
  });

  it('reads a yarn berry lockfile', () => {
    const dir = tempDir('berry');
    write(dir, 'yarn.lock', '"@inditextech/weave-sdk@npm:^5.9.0":\n  version: 5.9.4\n  resolution: x\n');
    expect(detectProjectVersion(dir)?.version).toBe('5.9.4');
  });

  it('falls back to the installed package when there is no lockfile entry', () => {
    const dir = tempDir('installed');
    write(dir, 'node_modules/@inditextech/weave-sdk/package.json', JSON.stringify({ version: '5.8.1' }));
    expect(detectProjectVersion(dir)).toEqual({ version: '5.8.1', source: 'installed' });
  });

  it('prefers the lockfile over the installed package', () => {
    const dir = tempDir('both');
    write(dir, 'package-lock.json', JSON.stringify({ packages: { 'node_modules/@inditextech/weave-sdk': { version: '5.11.0' } } }));
    write(dir, 'node_modules/@inditextech/weave-sdk/package.json', JSON.stringify({ version: '5.8.1' }));
    expect(detectProjectVersion(dir)?.version).toBe('5.11.0');
  });

  it('walks up to the repository root from a subdirectory', () => {
    const dir = tempDir('walk');
    write(dir, 'package-lock.json', JSON.stringify({ packages: { 'node_modules/@inditextech/weave-sdk': { version: '5.12.0' } } }));
    write(dir, 'apps/web/package.json', '{}');
    expect(detectProjectVersion(join(dir, 'apps/web'))?.version).toBe('5.12.0');
  });

  it('ignores an unreadable lockfile', () => {
    const dir = tempDir('broken');
    write(dir, 'package-lock.json', '{ not json');
    expect(detectProjectVersion(dir)).toBeUndefined();
  });
});

describe('resolveVersion', () => {
  it('serves a version that has published documentation', () => {
    const result = resolveVersion({ detected: { version: '5.11.0', source: 'lockfile' }, ownVersion: '5.12.0', versions });
    expect(result).toEqual({ requested: '5.11.0', source: 'lockfile', served: '5.11.0', fallback: false });
  });

  it('uses the version of the server when Weave.js is not installed', () => {
    const result = resolveVersion({ detected: undefined, ownVersion: '5.12.0', versions });
    expect(result).toMatchObject({ requested: '5.12.0', source: 'own', served: '5.12.0', fallback: false });
  });

  it('falls back to the latest stable version and says so when documentation is not published', () => {
    const result = resolveVersion({ detected: { version: '5.13.0', source: 'installed' }, ownVersion: '5.12.0', versions });
    expect(result.served).toBe('5.12.0');
    expect(result.fallback).toBe(true);
    expect(result.notice).toContain('5.13.0 is not published yet');
    expect(result.notice).toContain('5.12.0');
  });

  it('falls back for an unpublished snapshot of the server itself', () => {
    const result = resolveVersion({ detected: undefined, ownVersion: '5.13.0-SNAPSHOT', versions });
    expect(result).toMatchObject({ served: '5.12.0', fallback: true });
  });

  it('fails clearly when no version list is available', () => {
    expect(() => resolveVersion({ detected: undefined, ownVersion: '5.12.0', versions: undefined })).toThrow(/No published documentation/);
  });
});
