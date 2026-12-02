// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { createHash } from 'node:crypto';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { Chunk, Manifest, VersionEntry, VersionsFile } from './types';

/** Returns the body of a URL, or `undefined` when it does not exist (404). Throws on other failures. */
export type Fetcher = (url: string) => Promise<string | undefined>;

export const DEFAULT_DOCS_URL: string = 'https://inditextech.github.io/weavejs';

const HOUR_MS = 60 * 60 * 1000;
const SUPPORTED_SCHEMA = 1;

type PublishedVersions = {
  schemaVersion: number;
  components: Record<string, { latest?: string; versions: VersionEntry[] }>;
};

function checkSchema(file: string, schemaVersion: number | undefined): void {
  if (schemaVersion !== SUPPORTED_SCHEMA) {
    throw new Error(`The published ${file} has schema ${schemaVersion ?? 'unknown'}, this server reads schema ${SUPPORTED_SCHEMA}. Update @inditextech/weave-mcp.`);
  }
}

/** The published file lists every component; Weave.js documents one, `ROOT`. */
export function normalizeVersions(raw: PublishedVersions): VersionsFile {
  checkSchema('versions.json', raw.schemaVersion);
  const names = Object.keys(raw.components ?? {});
  const name = names.includes('ROOT') ? 'ROOT' : names[0];
  return { versions: name ? (raw.components[name]?.versions ?? []) : [] };
}

export function httpFetcher(): Fetcher {
  return async (url: string): Promise<string | undefined> => {
    const response = await fetch(url, { headers: { accept: 'text/markdown, application/json, text/plain' } });
    if (response.status === 404) return undefined;
    if (!response.ok) throw new Error(`Could not fetch ${url}: HTTP ${response.status}`);
    return await response.text();
  };
}

export type ArtifactsOptions = {
  baseUrl: string;
  fetcher: Fetcher;
  cacheDir?: string;
  /** How long the version list and the `prerelease` files stay valid in the cache. */
  ttlMs?: number;
  now?: () => number;
};

/**
 * Reads the agent artifacts the Weave.js docs site publishes under `_agent/`: the version
 * list, and per version the manifest, the section chunks and the Markdown pages. Everything
 * the server knows about the published layout lives in this class; files are cached on disk
 * per version and never refetched while valid.
 */
export class Artifacts {
  private readonly baseUrl: string;
  private readonly fetcher: Fetcher;
  private readonly cacheDir: string | undefined;
  private readonly ttlMs: number;
  private readonly now: () => number;
  private readonly memo: Map<string, Promise<string | undefined>> = new Map();

  constructor(options: ArtifactsOptions) {
    this.baseUrl = options.baseUrl.replace(/\/$/, '');
    this.fetcher = options.fetcher;
    this.cacheDir = options.cacheDir ? join(options.cacheDir, createHash('sha1').update(this.baseUrl).digest('hex').slice(0, 8)) : undefined;
    this.ttlMs = options.ttlMs ?? HOUR_MS;
    this.now = options.now ?? Date.now;
  }

  async versions(): Promise<VersionsFile | undefined> {
    const text = await this.read('_agent/versions.json', true);
    return text ? normalizeVersions(JSON.parse(text) as PublishedVersions) : undefined;
  }

  async manifest(version: string): Promise<Manifest | undefined> {
    const text = await this.read(`${version}/_agent/manifest.json`, version === 'prerelease');
    if (!text) return undefined;
    const manifest = JSON.parse(text) as Manifest;
    checkSchema('manifest.json', manifest.schemaVersion);
    return manifest;
  }

  async chunks(version: string): Promise<Chunk[] | undefined> {
    const text = await this.read(`${version}/_agent/chunks.jsonl`, version === 'prerelease');
    if (text === undefined) return undefined;
    return text
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        const { heading, ...chunk } = JSON.parse(line) as Chunk & { heading?: string | null };
        return { ...chunk, section: heading ?? undefined } as Chunk;
      });
  }

  /** Markdown of a page, by manifest id (`module:path/to/page.adoc`). */
  async page(version: string, pageId: string): Promise<string | undefined> {
    const separator = pageId.indexOf(':');
    const module = pageId.slice(0, separator);
    const relative = pageId.slice(separator + 1).replace(/\.adoc$/, '.md');
    return await this.read(`${version}/_agent/pages/${module}/${relative}`, version === 'prerelease');
  }

  private read(path: string, expires: boolean): Promise<string | undefined> {
    const known = this.memo.get(path);
    if (known) return known;
    const loading = this.load(path, expires);
    this.memo.set(path, loading);
    loading.catch(() => this.memo.delete(path));
    return loading;
  }

  private async load(path: string, expires: boolean): Promise<string | undefined> {
    const file = this.cacheDir ? join(this.cacheDir, path) : undefined;
    if (file) {
      const cached = await readCached(file, expires ? this.ttlMs : undefined, this.now());
      if (cached !== undefined) return cached;
    }
    const body = await this.fetcher(`${this.baseUrl}/${path}`);
    if (body !== undefined && file) {
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, body);
    }
    return body;
  }
}

async function readCached(file: string, ttlMs: number | undefined, now: number): Promise<string | undefined> {
  try {
    if (ttlMs !== undefined) {
      const { mtimeMs } = await stat(file);
      if (now - mtimeMs > ttlMs) return undefined;
    }
    return await readFile(file, 'utf8');
  } catch {
    return undefined;
  }
}
