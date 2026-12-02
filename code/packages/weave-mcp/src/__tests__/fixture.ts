// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { Fetcher } from '../source';

export function tempDir(label: string): string {
  return mkdtempSync(join(tmpdir(), `weave-mcp-${label}-`));
}

export function write(root: string, path: string, contents: string): void {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), contents);
}

const page = (id: string, title: string, extra: Record<string, unknown> = {}): Record<string, unknown> => ({
  id,
  title,
  module: id.split(':')[0],
  kind: null,
  url: `https://example.test/${id}`,
  markdown: `https://example.test/_agent/${id}`,
  ...extra,
});

export type FixtureSite = { dir: string; fetcher: Fetcher; calls: string[] };

/** A docs site with versions 5.12.0 (latest stable), 5.11.0 and prerelease, served from a temp directory. */
export function makeSite(): FixtureSite {
  const dir = tempDir('site');
  const versions = [
    { version: '5.12.0', prerelease: false, latest: true, url: 'x', manifest: 'x' },
    { version: '5.11.0', prerelease: false, latest: false, url: 'x', manifest: 'x' },
    { version: 'prerelease', prerelease: true, latest: false, url: 'x', manifest: 'x' },
  ];
  write(dir, '_agent/versions.json', JSON.stringify({ schemaVersion: 1, components: { ROOT: { title: 'Weave.js', latest: '5.12.0', versions } } }));
  for (const version of ['5.12.0', '5.11.0']) {
    const pages = [
      page('main:build/nodes/sticky-note.adoc', 'Sticky Note', { symbols: ['WeaveStickyNoteNode'], since: '5.9.0' }),
      page('main:build/actions/rectangle-tool.adoc', 'Rectangle Tool', { symbols: ['WeaveRectangleToolAction'] }),
      page('main:build/actions/brush-tool.adoc', 'Brush Tool'),
      page('main:build/actions/pen-tool.adoc', 'Pen Tool (deprecated)', { deprecated: true, replacedBy: 'https://example.test/main:build/actions/brush-tool.adoc' }),
      page('main:build/actions/line-tool.adoc', 'Line Tool (deprecated)', { deprecated: true }),
      page('main:release-notes/5.9.0.adoc', 'v5.9.0'),
      page('main:release-notes/5.11.0.adoc', 'v5.11.0'),
      page('main:release-notes/5.12.0.adoc', 'v5.12.0'),
    ];
    write(dir, `${version}/_agent/manifest.json`, JSON.stringify({ schemaVersion: 1, component: 'ROOT', version, prerelease: false, pages }));
    const chunk = (pageId: string, title: string, section: string, content: string): string =>
      JSON.stringify({ id: `${pageId}#x`, page: pageId, title, heading: section, hierarchy: ['Framework'], module: 'main', kind: null, url: `https://example.test/${pageId}#x`, content });
    write(
      dir,
      `${version}/_agent/chunks.jsonl`,
      [
        chunk('main:build/nodes/sticky-note.adoc', 'Sticky Note', 'Overview', 'Add interactive sticky notes to the canvas.'),
        chunk('main:build/actions/rectangle-tool.adoc', 'Rectangle Tool', 'Overview', 'Draw rectangles by dragging on the canvas.'),
      ].join('\n') + '\n'
    );
    write(dir, `${version}/_agent/pages/main/build/nodes/sticky-note.md`, `# Sticky Note\n\nSticky notes for ${version}.\n`);
    write(dir, `${version}/_agent/pages/main/build/actions/rectangle-tool.md`, '# Rectangle Tool\n\nDraw rectangles.\n');
    write(dir, `${version}/_agent/pages/main/release-notes/5.9.0.md`, '# v5.9.0\n\nSticky note added.\n');
    write(dir, `${version}/_agent/pages/main/release-notes/5.11.0.md`, '# v5.11.0\n\nStroke eraser added.\n');
    write(dir, `${version}/_agent/pages/main/release-notes/5.12.0.md`, '# v5.12.0\n\nRedis sync needs ioredis.\n');
  }
  const calls: string[] = [];
  const fetcher: Fetcher = async (url) => {
    calls.push(url);
    const path = url.replace('https://docs.test/', '');
    try {
      return readFileSync(join(dir, path), 'utf8');
    } catch {
      return undefined;
    }
  };
  return { dir, fetcher, calls };
}

export const DOCS_URL = 'https://docs.test';
