// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { homedir } from 'node:os';
import { join } from 'node:path';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import pkg from '../package.json' with { type: 'json' };
import { Artifacts, DEFAULT_DOCS_URL, httpFetcher, type Fetcher } from './source';
import { registerTools } from './tools';

export type ServerOptions = {
  /** Project whose lockfile and installed types are read. Defaults to the working directory. */
  projectDir?: string;
  docsUrl?: string;
  cacheDir?: string;
  fetcher?: Fetcher;
  /** Use this Weave.js version instead of detecting it from the project. */
  weaveVersion?: string;
  /** Version of this server, used when the project has no Weave.js installed. */
  ownVersion?: string;
};

export const SERVER_VERSION: string = pkg.version;

export function defaultCacheDir(): string {
  return process.env.WEAVE_MCP_CACHE_DIR ?? join(process.env.XDG_CACHE_HOME ?? join(homedir(), '.cache'), 'weave-mcp');
}

/** Creates the Weave.js documentation MCP server; connect it to a transport to run it. */
export function createServer(options: ServerOptions = {}): McpServer {
  const ownVersion = options.ownVersion ?? SERVER_VERSION;
  const server = new McpServer({ name: 'weave-mcp', version: ownVersion });
  registerTools(server, {
    artifacts: new Artifacts({ baseUrl: options.docsUrl ?? DEFAULT_DOCS_URL, fetcher: options.fetcher ?? httpFetcher(), cacheDir: options.cacheDir ?? defaultCacheDir() }),
    projectDir: options.projectDir ?? process.cwd(),
    ownVersion,
    versionOverride: options.weaveVersion,
  });
  return server;
}
