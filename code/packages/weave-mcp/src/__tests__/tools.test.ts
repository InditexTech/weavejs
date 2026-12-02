// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { describe, expect, it } from 'vitest';
import { createServer } from '../server';
import { toPageId } from '../tools';
import { DOCS_URL, makeSite, tempDir, write } from './fixture';

async function connect(options: { projectDir?: string; ownVersion?: string; weaveVersion?: string } = {}): Promise<{ call: (name: string, args?: Record<string, unknown>) => Promise<{ text: string; isError: boolean }>; client: Client; calls: string[]; projectDir: string }> {
  const site = makeSite();
  const projectDir = options.projectDir ?? tempDir('project');
  const server = createServer({ projectDir, docsUrl: DOCS_URL, fetcher: site.fetcher, cacheDir: tempDir('cache'), ownVersion: options.ownVersion ?? '5.12.0', weaveVersion: options.weaveVersion });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await server.connect(serverTransport);
  const client = new Client({ name: 'test', version: '1.0.0' });
  await client.connect(clientTransport);
  const call = async (name: string, args: Record<string, unknown> = {}): Promise<{ text: string; isError: boolean }> => {
    const result = (await client.callTool({ name, arguments: args })) as { content: { type: string; text: string }[]; isError?: boolean };
    return { text: result.content.map((part) => part.text).join('\n'), isError: Boolean(result.isError) };
  };
  return { call, client, calls: site.calls, projectDir };
}

describe('tools', () => {
  it('lists the documentation tools with descriptions', async () => {
    const { client } = await connect();
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name).sort()).toEqual(['get_page', 'get_symbol', 'list_deprecated', 'list_versions', 'release_notes', 'search_docs']);
    for (const tool of tools) expect(tool.description?.length).toBeGreaterThan(40);
  });

  it('search_docs ranks the page about the query first and names the version', async () => {
    const { call } = await connect();
    const result = await call('search_docs', { query: 'how do I add sticky notes' });
    expect(result.isError).toBe(false);
    expect(result.text).toContain('Weave.js documentation 5.12.0');
    expect(result.text).toContain('1. Sticky Note > Overview  [main:build/nodes/sticky-note.adoc]');
  });

  it('get_page returns the Markdown of the served version', async () => {
    const { call } = await connect({ weaveVersion: '5.11.0' });
    const result = await call('get_page', { id: 'main/build/nodes/sticky-note' });
    expect(result.text).toContain('Sticky notes for 5.11.0');
  });

  it('get_page suggests close pages for an unknown id', async () => {
    const { call } = await connect();
    const result = await call('get_page', { id: 'main:build/nodes/sticky-notes.adoc' });
    expect(result.isError).toBe(true);
    expect(result.text).toContain('Closest pages');
    expect(result.text).toContain('main:build/nodes/sticky-note.adoc');
  });

  it('list_deprecated shows replacements and pages with none', async () => {
    const { call } = await connect();
    const result = await call('list_deprecated');
    expect(result.text).toContain('Pen Tool (deprecated) [main:build/actions/pen-tool.adoc] -> use main:build/actions/brush-tool.adoc');
    expect(result.text).toContain('Line Tool (deprecated) [main:build/actions/line-tool.adoc] -> no replacement named');
  });

  it('release_notes returns the notes after the project version up to the latest stable', async () => {
    const { call } = await connect({ weaveVersion: '5.9.0' });
    const result = await call('release_notes');
    expect(result.text).toContain('Stroke eraser added.');
    expect(result.text).toContain('Redis sync needs ioredis.');
    expect(result.text).not.toContain('Sticky note added.');
  });

  it('release_notes honours explicit bounds', async () => {
    const { call } = await connect();
    const result = await call('release_notes', { from: '5.8.0', to: '5.9.0' });
    expect(result.text).toContain('Sticky note added.');
    expect(result.text).not.toContain('Stroke eraser added.');
  });

  it('list_versions reports where the version came from and every published version', async () => {
    const { call } = await connect();
    const result = await call('list_versions');
    expect(result.text).toContain('no Weave.js installed here');
    expect(result.text).toContain('- 5.12.0 (latest stable)');
    expect(result.text).toContain('- prerelease (prerelease)');
  });

  it('says so in every response when it serves the latest stable version as a fallback', async () => {
    const { call } = await connect({ ownVersion: '5.13.0-SNAPSHOT' });
    for (const [tool, args] of [['search_docs', { query: 'sticky notes' }], ['list_deprecated', {}], ['list_versions', {}]] as const) {
      const result = await call(tool, args);
      expect(result.text).toContain('(fallback)');
      expect(result.text).toContain('5.13.0-SNAPSHOT is not published yet');
    }
  });

  it('follows the project when Weave.js is installed after the server started', async () => {
    const { call, projectDir } = await connect();
    expect((await call('list_versions')).text).toContain('Project version: 5.12.0 (no Weave.js installed here');
    write(projectDir, 'package-lock.json', JSON.stringify({ packages: { 'node_modules/@inditextech/weave-sdk': { version: '5.11.0' } } }));
    const after = await call('get_page', { id: 'main:build/nodes/sticky-note.adoc' });
    expect(after.text).toContain('Sticky notes for 5.11.0');
  });

  it('get_symbol returns the installed declaration and the pages that document it', async () => {
    const projectDir = tempDir('types');
    write(projectDir, 'node_modules/@inditextech/weave-sdk/dist/types.d.ts', '/** Draws rectangles. */\ndeclare class WeaveRectangleToolAction {\n  getName(): string;\n}\n');
    const { call } = await connect({ projectDir });
    const result = await call('get_symbol', { name: 'WeaveRectangleToolAction' });
    expect(result.text).toContain('Declaration from @inditextech/weave-sdk/dist/types.d.ts');
    expect(result.text).toContain('declare class WeaveRectangleToolAction');
    expect(result.text).toContain('Rectangle Tool [main:build/actions/rectangle-tool.adoc]');
  });

  it('get_symbol degrades to the documentation when no types are installed', async () => {
    const { call } = await connect();
    const result = await call('get_symbol', { name: 'WeaveStickyNoteNode' });
    expect(result.text).toContain('Documentation only');
    expect(result.text).toContain('Sticky Note [main:build/nodes/sticky-note.adoc], since 5.9.0');
  });

  it('get_symbol says when nothing is known about a name', async () => {
    const { call } = await connect();
    expect((await call('get_symbol', { name: 'WeaveMissing' })).text).toContain('is not declared');
  });

  it('does not fetch anything except documentation files', async () => {
    const { call, calls } = await connect();
    await call('search_docs', { query: 'sticky notes' });
    await call('get_page', { id: 'main:build/nodes/sticky-note.adoc' });
    expect(calls.length).toBeGreaterThan(0);
    for (const url of calls) expect(url).toMatch(/^https:\/\/docs\.test\/(_agent\/versions\.json|[\w.-]+\/_agent\/)/);
  });
});

describe('toPageId', () => {
  it('accepts manifest ids and documentation paths', () => {
    expect(toPageId('main:build/nodes/star.adoc')).toBe('main:build/nodes/star.adoc');
    expect(toPageId('main/build/nodes/star.md')).toBe('main:build/nodes/star.adoc');
    expect(toPageId('/sdk/api-reference/weave/index')).toBe('sdk:api-reference/weave/index.adoc');
  });
});
