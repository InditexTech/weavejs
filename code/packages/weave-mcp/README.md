<!--
SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)

SPDX-License-Identifier: Apache-2.0
-->

# @inditextech/weave-mcp

The Weave.js Docs MCP: a local [MCP](https://modelcontextprotocol.io/) server that gives AI coding agents the [Weave.js](https://inditextech.github.io/weavejs/latest/) documentation and exported type signatures for the version your project uses, so they stop writing Weave.js code from stale memory.

It only serves documentation: it does not connect to a room or read or change a canvas. It runs on your machine over stdio. It has no hosted service and no telemetry; the only requests it makes are for documentation files from the public docs site, which it caches.

## Add it to your agent

Pin the version to the Weave.js version you use (or the latest release), and add it at project level so it can read your lockfile and installed types.

```sh
# OpenCode
opencode mcp add weave-docs -- npx -y @inditextech/weave-mcp@<version>

# Claude Code
claude mcp add --scope project weave-docs -- npx -y @inditextech/weave-mcp@<version>

# Codex (user-level; the guide shows the project-level config.toml)
codex mcp add weave-docs -- npx -y @inditextech/weave-mcp@<version>
```

GitHub Copilot CLI reads a `.mcp.json` in the project root, the file Claude Code writes; the guide has its snippet.

Any other MCP client: a stdio server with command `npx` and arguments `-y @inditextech/weave-mcp@<version>`. The documentation has the full setup, a prompt that asks your AI to do it for you, and troubleshooting: <https://inditextech.github.io/weavejs/latest/main/weave-mcp/>

## Tools

| Tool | What it does |
| --- | --- |
| `search_docs` | Searches the documentation of your version and returns the best pages with a snippet |
| `get_page` | Returns a documentation page as Markdown, with its code |
| `get_symbol` | Returns the declaration of an exported symbol from your installed types, plus the pages that document it |
| `list_deprecated` | Lists deprecated APIs with their replacement when one is named |
| `release_notes` | Returns the release notes between two versions |
| `list_versions` | Shows your version, the version being served and every published version |

## Which version it serves

On every call the server reads your project's lockfile (npm, pnpm or yarn) and then the installed `@inditextech/weave-sdk`, walking up to the repository root, so installing Weave.js after the server started works without a restart. With no Weave.js installed it serves the version of the server itself. When that version's documentation is not published yet it serves the latest stable version and says so in every response.

## Options

```
weave-mcp [--project <dir>] [--weave-version <ver>] [--docs-url <url>] [--cache-dir <dir>]
```

The cache lives in `~/.cache/weave-mcp` (or `$XDG_CACHE_HOME/weave-mcp`, or `$WEAVE_MCP_CACHE_DIR`). Published versions are cached for good; the version list and `prerelease` files are refreshed after an hour.

## License

Apache-2.0
