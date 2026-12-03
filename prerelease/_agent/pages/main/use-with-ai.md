# Use Weave.js with AI

Source: https://inditextech.github.io/weavejs/prerelease/main/use-with-ai/

AI coding agents write Weave.js code from their training data, which is almost always older than the version you installed. Weave.js ships regularly, so an agent working from memory can suggest APIs that were removed, or miss tools and nodes that exist today.

Weave.js gives the agent three ways to read the documentation of your version instead, and a way to tell every future session to use them.

> **Tip**
> To start a new project with an agent, follow the [Quickstart](quickstart.md). It sets up the Docs MCP and the skills for you.

## Choose how your agent reads the docs

| Channel | What it gives the agent | Use it when |
| --- | --- | --- |
| [Weave.js Docs MCP](weave-docs-mcp.md) | A local server with tools to search the documentation of your version, read a page, look up the exact signature of an exported symbol from your installed types, list deprecated APIs and read release notes. | Your agent supports MCP. This is the best channel, because the agent checks signatures against the types you have installed. |
| [Skills](skills.md) | Short procedures for tasks that go wrong often: setting up a new app, creating a custom node, upgrading, diagnosing sync problems and server-side rendering. | You want the agent to follow a tested procedure. Skills work with or without the MCP. |
| [Published Markdown](#published-markdown) | The documentation as Markdown pages, with an index and a manifest, published for every version. | Your agent cannot run an MCP server, but can read a URL. |

The Docs MCP and the skills work best together: the skills describe the steps, and the MCP supplies the facts, such as versions, class names and signatures.

## The version rule

Always point the agent at the documentation for the version of `@inditextech/weave-sdk` your project has installed.

- The `prerelease` documentation describes unreleased code. Do not use it for an installed release.
- Documentation is published after a version reaches npm, so a very recent release may not have its documentation yet. Use the latest stable version and read its [release notes](release-notes/index.md) for what changed.
- Only versions built with this feature publish the `_agent` files. For older versions, only the HTML pages exist.

The Docs MCP applies the rule for you: it reads your lockfile and installed packages to pick the version.

## Published Markdown

Every documented version publishes files made for AI agents next to the HTML pages, so any agent that can read a URL can use them without installing anything. The base URL is `https://inditextech.github.io/weavejs`. The [Weave.js Docs MCP](weave-docs-mcp.md) reads these same files for you.

| File | What it is |
| --- | --- |
| `/<version>/llms.txt` | The index of that version: a page list grouped by module, with every link pointing to the Markdown page. Start here. `llms-full.txt` next to it holds the whole documentation in one file. |
| `/_agent/versions.json` | Every published version under `components.ROOT.versions`, which one is the latest stable release (`components.ROOT.latest`), and which are prereleases. |
| `/<version>/_agent/pages/<module>/<page>.md` | The Markdown rendition of a documentation page, with its code blocks and their language. It is much smaller than the HTML page. |
| `/<version>/_agent/manifest.json` | Every page of that version with its title, description, module, the version that introduced it (`since`), whether it is deprecated and the URL of what replaces it, and the exported names it documents (`symbols`). Pages may also declare a `kind`. |
| `/<version>/_agent/chunks.jsonl` | One record per page section (`heading`), code included, for tools that search the documentation. |

Every file describes only its own version, and every URL inside it points to that same version.

## Tell every session to use the docs

An agent only uses these channels if it knows they exist. The `weave-quickstart` skill writes a short block in the project’s `AGENTS.md` that names the version your project uses and where to read its documentation. For a project that already exists, add the same block yourself, with your installed version in place of `<version>`:

```markdown
<!-- BEGIN:weave-agent-rules -->
## Weave.js

This project uses Weave.js <version> (`@inditextech/weave-sdk`). What you remember about Weave.js is likely out of date.
Before writing Weave.js code, read the documentation of this version instead of relying on memory:

- Use the Weave.js Docs MCP tools when they are available: `search_docs`, `get_page`, `get_symbol`, `list_deprecated`, `release_notes`.
- Otherwise read the pages of this version at `https://inditextech.github.io/weavejs/<version>/_agent/pages/<module>/<page>.md`.
  The pages of a version are listed in `https://inditextech.github.io/weavejs/<version>/llms.txt`.
- Do not use APIs marked deprecated.
- After writing or changing Weave.js code, run the project's type check or build and fix every error before you finish. Do not guess a signature: look it up with `get_symbol` or in the installed `.d.ts`.
- Keep every `@inditextech/weave-*` package on the same version, and keep the pinned `konva`, `yjs` and React versions.
- Workflow skills: `npx skills add InditexTech/weavejs@<version> --skill 'weave-*'`.
<!-- END:weave-agent-rules -->
```

Most agents read `AGENTS.md` themselves. Claude Code reads `CLAUDE.md`, so create one that contains `@AGENTS.md` if your project has none. Update the version in the block when you upgrade Weave.js.

## Next steps

- Add the [Weave.js Docs MCP](weave-docs-mcp.md) to your agent.
- Install the [skills](skills.md).
- Upgrading Weave.js? Ask your agent to use the `weave-upgrade` skill.
