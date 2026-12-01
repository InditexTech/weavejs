#!/usr/bin/env node
// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createServer, SERVER_VERSION, type ServerOptions } from './server';

const USAGE = `weave-mcp ${SERVER_VERSION}

Local MCP server (stdio) with the Weave.js documentation for the version a project uses.

Usage: weave-mcp [options]

  --project <dir>         Project to read the lockfile and installed types from (default: working directory)
  --weave-version <ver>   Serve this Weave.js version instead of detecting it
  --docs-url <url>        Documentation site (default: https://inditextech.github.io/weavejs)
  --cache-dir <dir>       Where fetched documentation is cached (default: ~/.cache/weave-mcp)
  --version, -v           Print the version
  --help, -h              Print this help
`;

function parse(argv: string[]): ServerOptions | 'help' | 'version' {
  const options: ServerOptions = {};
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    const value = (): string => {
      const next = argv[(i += 1)];
      if (next === undefined) throw new Error(`${flag} needs a value`);
      return next;
    };
    if (flag === '--help' || flag === '-h') return 'help';
    if (flag === '--version' || flag === '-v') return 'version';
    else if (flag === '--project') options.projectDir = value();
    else if (flag === '--weave-version') options.weaveVersion = value();
    else if (flag === '--docs-url') options.docsUrl = value();
    else if (flag === '--cache-dir') options.cacheDir = value();
    else throw new Error(`Unknown option ${flag}`);
  }
  return options;
}

try {
  const parsed = parse(process.argv.slice(2));
  if (parsed === 'help') console.log(USAGE);
  else if (parsed === 'version') console.log(SERVER_VERSION);
  else {
    // stdout carries the protocol; anything else goes to stderr.
    await createServer(parsed).connect(new StdioServerTransport());
    console.error(`weave-mcp ${SERVER_VERSION} ready`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(2);
}
