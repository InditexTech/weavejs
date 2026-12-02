// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import { Artifacts } from '../source';
import { DOCS_URL, makeSite, tempDir } from './fixture';

describe('Artifacts', () => {
  it('reads the version list, manifest, chunks and pages from the published layout', async () => {
    const { fetcher } = makeSite();
    const artifacts = new Artifacts({ baseUrl: DOCS_URL, fetcher });
    expect((await artifacts.versions())?.versions.map((entry) => entry.version)).toEqual(['5.12.0', '5.11.0', 'prerelease']);
    expect((await artifacts.manifest('5.12.0'))?.pages.length).toBe(8);
    expect((await artifacts.chunks('5.12.0'))?.length).toBe(2);
    expect(await artifacts.page('5.12.0', 'main:build/nodes/sticky-note.adoc')).toContain('Sticky notes for 5.12.0');
  });

  it('maps a published chunk heading to the section and keeps the manifest page URLs', async () => {
    const { fetcher } = makeSite();
    const artifacts = new Artifacts({ baseUrl: DOCS_URL, fetcher });
    expect((await artifacts.chunks('5.12.0'))?.[0].section).toBe('Overview');
  });

  it('refuses a schema it does not know, with an upgrade hint', async () => {
    const fetcher = async (url: string): Promise<string | undefined> =>
      url.endsWith('_agent/versions.json') ? JSON.stringify({ schemaVersion: 2, components: {} }) : undefined;
    await expect(new Artifacts({ baseUrl: DOCS_URL, fetcher }).versions()).rejects.toThrow(/schema 2.*Update @inditextech\/weave-mcp/);
  });

  it('returns undefined for a file that does not exist', async () => {
    const { fetcher } = makeSite();
    const artifacts = new Artifacts({ baseUrl: DOCS_URL, fetcher });
    expect(await artifacts.manifest('4.0.0')).toBeUndefined();
    expect(await artifacts.page('5.12.0', 'main:nope.adoc')).toBeUndefined();
  });

  it('does not refetch a cached version, even from a new instance', async () => {
    const { fetcher, calls } = makeSite();
    const cacheDir = tempDir('cache');
    const first = new Artifacts({ baseUrl: DOCS_URL, fetcher, cacheDir });
    await first.manifest('5.12.0');
    await first.chunks('5.12.0');
    await first.manifest('5.12.0');
    expect(calls.filter((url) => url.endsWith('5.12.0/_agent/manifest.json'))).toHaveLength(1);

    const second = new Artifacts({ baseUrl: DOCS_URL, fetcher, cacheDir });
    await second.manifest('5.12.0');
    await second.chunks('5.12.0');
    expect(calls).toHaveLength(2);
  });

  it('refetches the version list and prerelease files after the cache expires', async () => {
    const { fetcher, calls } = makeSite();
    const cacheDir = tempDir('cache');
    let now = Date.now();
    const options = { baseUrl: DOCS_URL, fetcher, cacheDir, ttlMs: 1000, now: (): number => now };
    await new Artifacts(options).versions();
    await new Artifacts(options).versions();
    expect(calls).toHaveLength(1);
    now += 5000;
    await new Artifacts({ ...options, now: () => now + 10_000_000 }).versions();
    expect(calls).toHaveLength(2);
  });

  it('keeps separate caches for separate docs sites', async () => {
    const { fetcher, calls } = makeSite();
    const cacheDir = tempDir('cache');
    await new Artifacts({ baseUrl: DOCS_URL, fetcher, cacheDir }).manifest('5.12.0');
    await new Artifacts({ baseUrl: `${DOCS_URL}/`, fetcher, cacheDir }).manifest('5.12.0');
    expect(calls).toHaveLength(1);
  });
});
