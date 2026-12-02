// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { describe, expect, it } from 'vitest';
import { createServer } from '../server';
import { Artifacts, type Fetcher } from '../source';
import { tempDir } from './fixture';

// Runs against a real local docs build (`cd docs && npx antora antora-playbook.local.yml`) when
// one exists, so the adapter is checked against what the extension really publishes.
const here = dirname(fileURLToPath(import.meta.url));
const site = resolve(here, '../../../../../docs/build/site');
const built = existsSync(join(site, 'prerelease/_agent/manifest.json'));
const codeRoot = resolve(here, '../../../..');
const sdkTypes = join(codeRoot, 'node_modules/@inditextech/weave-sdk/dist/types.d.ts');

const fetcher: Fetcher = async (url) => {
  const path = url.replace('https://docs.test/', '');
  const file = join(site, path);
  return existsSync(file) ? readFileSync(file, 'utf8') : undefined;
};

describe.skipIf(!built)('against a real local docs build', () => {
  it('reads the published version list, manifest, chunks and pages', async () => {
    const artifacts = new Artifacts({ baseUrl: 'https://docs.test', fetcher });
    expect((await artifacts.versions())?.versions.some((entry) => entry.version === 'prerelease')).toBe(true);
    const manifest = await artifacts.manifest('prerelease');
    expect(manifest?.schemaVersion).toBe(1);
    expect(manifest?.pages.length).toBeGreaterThan(200);
    expect((await artifacts.chunks('prerelease'))?.length).toBeGreaterThan(1000);
    const page = await artifacts.page('prerelease', 'main:build/nodes/sticky-note.adoc');
    expect(page).toContain('```');
  });

  it('answers the tools from it', async () => {
    const server = createServer({ projectDir: tempDir('project'), docsUrl: 'https://docs.test', fetcher, cacheDir: tempDir('cache'), weaveVersion: 'prerelease' });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    const client = new Client({ name: 'test', version: '1.0.0' });
    await client.connect(clientTransport);
    const call = async (name: string, args: Record<string, unknown> = {}): Promise<string> => {
      const result = (await client.callTool({ name, arguments: args })) as { content: { text: string }[] };
      return result.content.map((part) => part.text).join('\n');
    };
    expect(await call('search_docs', { query: 'How do I let users add sticky notes to the canvas?' })).toMatch(/sticky-note\.adoc/);
    expect(await call('list_deprecated')).toContain('Regular Polygon');
    expect(await call('get_symbol', { name: 'WeaveRectangleToolAction' })).toContain('main:build/actions/rectangle-tool.adoc');
  });

  it.skipIf(!existsSync(sdkTypes))('returns the real signature from the built SDK types', async () => {
    const server = createServer({ projectDir: codeRoot, docsUrl: 'https://docs.test', fetcher, cacheDir: tempDir('cache'), weaveVersion: 'prerelease' });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    const client = new Client({ name: 'test', version: '1.0.0' });
    await client.connect(clientTransport);
    const result = (await client.callTool({ name: 'get_symbol', arguments: { name: 'WeaveStickyNoteToolAction' } })) as { content: { text: string }[] };
    const text = result.content[0].text;
    expect(text).toContain('Declaration from @inditextech/weave-sdk/dist/');
    expect(text).toMatch(/class WeaveStickyNoteToolAction/);
  });
});
