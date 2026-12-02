// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { detectProjectVersion, resolveVersion, type Resolution } from './resolve';
import { buildIndex, search, type SearchHit, type SearchIndex } from './search';
import type { Artifacts } from './source';
import { findDeclaration } from './symbols';
import type { Manifest, ManifestPage, VersionEntry } from './types';

export type ToolContext = {
  artifacts: Artifacts;
  projectDir: string;
  ownVersion: string;
  /** Overrides the version detected from the project. */
  versionOverride?: string;
};

type Loaded = { resolution: Resolution; manifest: Manifest; index: () => Promise<SearchIndex> };
type Result = { content: { type: 'text'; text: string }[]; isError?: boolean };

const MAX_RELEASE_NOTES_CHARS = 20000;

function text(body: string): Result {
  return { content: [{ type: 'text', text: body }] };
}

function failure(error: unknown): Result {
  return { content: [{ type: 'text', text: error instanceof Error ? error.message : String(error) }], isError: true };
}

function header(resolution: Resolution): string {
  const lines = [`Weave.js documentation ${resolution.served}${resolution.fallback ? ' (fallback)' : ''}`];
  if (resolution.notice) lines.push(resolution.notice);
  return lines.join('\n');
}

function searchLine(hit: SearchHit, position: number): string {
  const section = hit.section ? ` > ${hit.section}` : '';
  return `${position + 1}. ${hit.title}${section}  [${hit.page}]\n   ${hit.url}\n   ${hit.snippet}`;
}

function documentedLine(page: ManifestPage): string {
  const deprecated = page.deprecated ? ' (deprecated)' : '';
  const since = page.since ? `, since ${page.since}` : '';
  return `- ${page.title} [${page.id}]${deprecated}${since}`;
}

function versionLine(entry: VersionEntry): string {
  const latest = entry.latest ? ' (latest stable)' : '';
  const prerelease = entry.prerelease ? ' (prerelease)' : '';
  return `- ${entry.version}${latest}${prerelease}`;
}

function originOf(source: Resolution['source']): string {
  if (source === 'own') return 'no Weave.js installed here, using the version of this server';
  const where = source === 'lockfile' ? 'lockfile' : 'installed packages';
  return `from the project's ${where}`;
}

function semver(version: string): number[] | undefined {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : undefined;
}

function compare(a: number[], b: number[]): number {
  for (let i = 0; i < 3; i += 1) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
}

/** Normalizes `main/build/nodes/star.md`, `main:build/nodes/star` or a full manifest id to a manifest id. */
export function toPageId(input: string): string {
  const trimmed = input.trim().replace(/^\/+/, '');
  const withExtension = trimmed.replace(/\.md$/, '').replace(/\.adoc$/, '') + '.adoc';
  if (withExtension.includes(':')) return withExtension;
  const slash = withExtension.indexOf('/');
  return slash === -1 ? withExtension : `${withExtension.slice(0, slash)}:${withExtension.slice(slash + 1)}`;
}

/**
 * Registers the Weave.js documentation tools. The documentation version is resolved on every
 * call, so a project that installs the SDK after the server started is picked up without a restart.
 */
export function registerTools(server: McpServer, context: ToolContext): void {
  const loaded = new Map<string, Promise<Loaded>>();

  async function load(): Promise<Loaded> {
    const versions = await context.artifacts.versions();
    const detected = context.versionOverride ? { version: context.versionOverride, source: 'installed' as const } : detectProjectVersion(context.projectDir);
    const resolution = resolveVersion({ detected, ownVersion: context.ownVersion, versions });
    const key = resolution.served;
    let entry = loaded.get(key);
    if (!entry) {
      entry = (async (): Promise<Loaded> => {
        const manifest = await context.artifacts.manifest(key);
        if (!manifest) throw new Error(`The documentation index for ${key} could not be found.`);
        let index: Promise<SearchIndex> | undefined;
        return {
          resolution,
          manifest,
          index: () => {
            index ??= context.artifacts.chunks(key).then((chunks) => buildIndex(chunks ?? [], manifest.pages));
            return index;
          },
        };
      })();
      loaded.set(key, entry);
      entry.catch(() => loaded.delete(key));
    }
    const result = await entry;
    return { ...result, resolution };
  }

  server.registerTool(
    'search_docs',
    {
      title: 'Search the Weave.js documentation',
      description: 'Search the Weave.js documentation of the version this project uses. Returns the best matching pages with a snippet; read one with get_page. Use it before writing Weave.js code instead of relying on memory.',
      inputSchema: { query: z.string().min(2).describe('What to look for, for example "add sticky notes" or "WeaveStoreStandalone"'), limit: z.number().int().min(1).max(10).optional() },
    },
    async ({ query, limit }): Promise<Result> => {
      try {
        const { resolution, index } = await load();
        const hits = search(await index(), query, limit ?? 5);
        if (!hits.length) return text(`${header(resolution)}\n\nNo page matches "${query}". Try other words, or list pages with list_versions and get_page.`);
        const lines = hits.map((hit, position) => searchLine(hit, position));
        return text(`${header(resolution)}\n\n${lines.join('\n\n')}\n\nRead a page with get_page using the id in brackets.`);
      } catch (error) {
        return failure(error);
      }
    }
  );

  server.registerTool(
    'get_page',
    {
      title: 'Read a Weave.js documentation page',
      description: 'Return a documentation page as Markdown, with its code blocks. The id is the one search_docs prints, for example "main:build/nodes/sticky-note.adoc"; "main/build/nodes/sticky-note" also works.',
      inputSchema: { id: z.string().min(3) },
    },
    async ({ id }): Promise<Result> => {
      try {
        const { resolution, manifest, index } = await load();
        const pageId = toPageId(id);
        const page = manifest.pages.find((candidate) => candidate.id === pageId);
        if (!page) {
          const close = search(await index(), id.replace(/[:/._-]+/g, ' '), 5);
          const suggestion = close.length ? ` Closest pages: ${close.map((hit) => hit.page).join(', ')}.` : '';
          return { ...text(`No page "${pageId}" in the ${resolution.served} documentation.${suggestion}`), isError: true };
        }
        const markdown = await context.artifacts.page(resolution.served, page.id);
        if (markdown === undefined) return { ...text(`The page ${page.id} is listed but could not be fetched.`), isError: true };
        return text(`${header(resolution)}\n\n${markdown}`);
      } catch (error) {
        return failure(error);
      }
    }
  );

  server.registerTool(
    'get_symbol',
    {
      title: 'Look up a Weave.js exported symbol',
      description: 'Return the declaration of an exported Weave.js class, type or constant from the types installed in this project (exact signatures for the installed version), plus the documentation pages that document it.',
      inputSchema: { name: z.string().regex(/^[A-Za-z_$][\w$]*$/).describe('Exported name, for example WeaveRectangleToolAction') },
    },
    async ({ name }): Promise<Result> => {
      try {
        const { resolution, manifest } = await load();
        const declaration = findDeclaration(context.projectDir, name);
        const pages = manifest.pages.filter((page) => page.symbols?.includes(name));
        if (!declaration && !pages.length) {
          return text(`${header(resolution)}\n\n"${name}" is not declared in the installed Weave.js types and no documentation page lists it. Check the spelling, or use search_docs.`);
        }
        const parts = [header(resolution)];
        if (declaration) {
          parts.push(`Declaration from ${declaration.source}${declaration.truncated ? ' (truncated)' : ''}:\n\n\`\`\`ts\n${declaration.text}\n\`\`\``);
        } else {
          parts.push('Not found in the installed types (no Weave.js package is installed in this project, or it does not export this name). Documentation only:');
        }
        if (pages.length) {
          parts.push(`Documented in:\n${pages.map(documentedLine).join('\n')}`);
        }
        return text(parts.join('\n\n'));
      } catch (error) {
        return failure(error);
      }
    }
  );

  server.registerTool(
    'list_deprecated',
    {
      title: 'List deprecated Weave.js APIs',
      description: 'List the documentation pages marked deprecated for this version, with the replacement when one is named. Do not use these APIs in new code.',
      inputSchema: {},
    },
    async (): Promise<Result> => {
      try {
        const { resolution, manifest } = await load();
        const deprecated = manifest.pages.filter((page) => page.deprecated);
        const idByUrl = new Map(manifest.pages.map((page) => [page.url.replace(/\/$/, ''), page.id]));
        const replacement = (url: string): string => idByUrl.get(url.replace(/\/$/, '')) ?? url;
        if (!deprecated.length) return text(`${header(resolution)}\n\nNothing is deprecated in this version.`);
        const lines = deprecated.map((page) => {
          const advice = page.replacedBy ? `-> use ${replacement(page.replacedBy)}` : '-> no replacement named';
          return `- ${page.title} [${page.id}] ${advice}`;
        });
        return text(`${header(resolution)}\n\nDeprecated, do not use in new code:\n${lines.join('\n')}`);
      } catch (error) {
        return failure(error);
      }
    }
  );

  server.registerTool(
    'release_notes',
    {
      title: 'Read Weave.js release notes',
      description: 'Return the release notes of the versions after `from` (default: the version this project uses) up to `to` (default: the latest stable). Use it when upgrading or when an API seems to have changed.',
      inputSchema: { from: z.string().optional().describe('Version to start after, for example 5.9.0'), to: z.string().optional().describe('Last version to include') },
    },
    async ({ from, to }): Promise<Result> => {
      try {
        const { resolution } = await load();
        const versions = await context.artifacts.versions();
        const latest = versions?.versions.find((entry) => entry.latest)?.version ?? resolution.served;
        const manifest = await context.artifacts.manifest(latest);
        if (!manifest) return { ...text(`The ${latest} documentation index could not be found.`), isError: true };
        const lower = semver(from ?? resolution.requested);
        const upper = semver(to ?? latest);
        const notes = manifest.pages
          .map((page) => ({ page, version: semver(/^main:release-notes\/(\d+\.\d+\.\d+)\.adoc$/.exec(page.id)?.[1] ?? '') }))
          .filter((entry): entry is { page: (typeof manifest.pages)[number]; version: number[] } => Boolean(entry.version))
          .filter((entry) => (!lower || compare(entry.version, lower) > 0) && (!upper || compare(entry.version, upper) <= 0))
          .sort((a, b) => compare(a.version, b.version));
        if (!notes.length) return text(`No release notes pages between ${from ?? resolution.requested} and ${to ?? latest}. Releases without user-facing changes have no page; see the changelog.`);
        const sections: string[] = [];
        let size = 0;
        const omitted: string[] = [];
        const pages = await Promise.all(notes.map(({ page }) => context.artifacts.page(latest, page.id)));
        for (const [position, markdown] of pages.entries()) {
          const { page } = notes[position];
          if (markdown === undefined) continue;
          if (size + markdown.length > MAX_RELEASE_NOTES_CHARS && sections.length) {
            omitted.push(page.id);
            continue;
          }
          sections.push(markdown);
          size += markdown.length;
        }
        const tail = omitted.length ? `\n\nOmitted for length, read them with get_page: ${omitted.join(', ')}` : '';
        return text(`Weave.js release notes from the ${latest} documentation\n\n${sections.join('\n\n---\n\n')}${tail}`);
      } catch (error) {
        return failure(error);
      }
    }
  );

  server.registerTool(
    'list_versions',
    {
      title: 'List published Weave.js documentation versions',
      description: 'Show which Weave.js version this project uses, which documentation version is being served, and every published version.',
      inputSchema: {},
    },
    async (): Promise<Result> => {
      try {
        const { resolution } = await load();
        const versions = await context.artifacts.versions();
        const lines = (versions?.versions ?? []).map(versionLine);
        const origin = originOf(resolution.source);
        return text(`${header(resolution)}\n\nProject version: ${resolution.requested} (${origin})\nServed: ${resolution.served}\n\nPublished versions:\n${lines.join('\n')}`);
      } catch (error) {
        return failure(error);
      }
    }
  );
}
