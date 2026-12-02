# Use Weave.js with AI

Source: https://inditextech.github.io/weavejs/5.13.0/main/use-with-ai/

AI coding agents write Weave.js code from their training data, which is almost always older than the version you installed. Weave.js ships regularly, so an agent working from memory can suggest APIs that were removed, or miss tools and nodes that exist today. This page lists what Weave.js gives an agent so it reads the documentation for your version instead.

To start a new project with an agent, follow the [Quickstart](quickstart.md).

## The version rule

Always point the agent at the documentation for the version of `@inditextech/weave-sdk` your project has installed.

- The `prerelease` documentation describes unreleased code. Do not use it for an installed release.
- Documentation is published after a version reaches npm, so a very recent release may not have its documentation yet. In that case use the latest stable version and read its [release notes](release-notes/index.md) for what changed.
- Only versions built with this feature publish the `_agent` files described below. For older versions, only the HTML pages exist.

## Three channels

| Channel | What it gives the agent |
| --- | --- |
| [Weave.js MCP](weave-mcp.md) | A local server with tools that search the documentation of your version, read a page, look up the exact signature of an exported symbol from your installed types, list deprecated APIs and read release notes. The best channel when your agent supports MCP. |
| Published Markdown | The documentation as Markdown pages, for any agent that can read a URL. See below. |
| Skills | Short procedures for tasks that go wrong often: setting up a new app, creating a custom node, upgrading, diagnosing sync problems and server-side rendering. See below. |

## Published Markdown

Every documented version publishes agent-ready files next to the HTML pages. The base URL is `https://inditextech.github.io/weavejs`.

| File | What it is |
| --- | --- |
| `/<version>/llms.txt` | The index of that version: a page list grouped by module, with every link pointing to the Markdown page. Start here. `llms-full.txt` next to it holds the whole documentation in one file. |
| `/_agent/versions.json` | Every published version under `components.ROOT.versions`, which one is the latest stable release (`components.ROOT.latest`), and which are prereleases. |
| `/<version>/_agent/pages/<module>/<page>.md` | The Markdown rendition of a documentation page, with its code blocks and their language. It is much smaller than the HTML page. |
| `/<version>/_agent/manifest.json` | Every page of that version with its title, description, module, the version that introduced it (`since`), whether it is deprecated and the URL of what replaces it, and the exported names it documents (`symbols`). Pages may also declare a `kind`. |
| `/<version>/_agent/chunks.jsonl` | One record per page section (`heading`), code included, for tools that search the documentation. |

Every file describes only its own version, and every URL inside it points to that same version.

## Skills

The Weave.js skills live in the repository and are installed with the [skills CLI](https://github.com/vercel-labs/skills), which needs Node.js `22.20.0` or later. Install them in your project, pinned to the release you use:

```bash
npx skills add InditexTech/weavejs@5.13.0 --skill 'weave-*'
```

| Skill | Use it to |
| --- | --- |
| `weave-quickstart` | Set up a new local Weave.js app. |
| `weave-custom-node` | Create a custom node. |
| `weave-upgrade` | Upgrade between Weave.js versions. |
| `weave-debug-sync` | Diagnose store and synchronization problems. |
| `weave-ssr-export` | Render and export a room on the server. |

Skills describe procedures and point to the documentation for facts. Name the skill in your prompt, because agents do not always pick one on their own.

## Existing projects

The `weave-quickstart` skill writes a short block in the project’s `AGENTS.md` that tells every future session which version the project uses and where to read its documentation. For a project that already exists, add the same block yourself, with your installed version in place of `<version>`:

```markdown
## Weave.js

This project uses Weave.js <version> (`@inditextech/weave-sdk`). What you remember about Weave.js is likely out of date.
Before writing Weave.js code, read the documentation of this version instead of relying on memory:

- Use the Weave.js MCP tools when they are available: `search_docs`, `get_page`, `get_symbol`, `list_deprecated`, `release_notes`.
- Otherwise read the pages of this version at https://inditextech.github.io/weavejs/<version>/_agent/pages/<module>/<page>.md
- Do not use APIs marked deprecated.
- After writing or changing Weave.js code, run the project's type check or build and fix every error before you finish. Do not guess a signature: look it up with `get_symbol` or in the installed `.d.ts`.
```
