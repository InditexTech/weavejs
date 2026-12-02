# Proposal

## Why

Coding agents write Weave.js code from stale training data: the library ships roughly monthly, and recent APIs (sticky note 5.9, text-v2 5.7, stroke eraser 5.11, Redis horizontal sync 5.12) post-date most model cutoffs. The docs site already advertises AI readiness (`llms.txt`, a search index) but it does not work for agents: the published `llms.txt` is 446 KB and `llms-full.txt` 17 MB with 15 versions merged, the search index drops all code, pages have no Markdown form (HTML is 80-100 KB per page against a ~2 KB median as Markdown), the core SDK classes carry almost no TSDoc, and scaffolded apps give agents no guidance. We want agents to get version-correct facts cheaply and we want to measure whether that works, before deciding whether any new npm package (docs-on-disk, MCP) is justified.

## What Changes

- Docs build publishes agent-ready artifacts per version (per-page Markdown with code and language-tagged fences, section chunks, manifest with page metadata, `versions.json`) via a local Antora extension in `docs/`, under a dedicated `_agent/` path so it does not collide with docouture's own `llms.txt` until docouture issue #319 ships.
- Docs pages declare agent-facing metadata (`kind`, `since`, `deprecated`, `replaced-by`, `symbols`) that flows into the manifest; the 14 pages currently flagged "(deprecated)" only in their titles are migrated.
- Core SDK public API (`Weave`, `WeaveNode`, `WeaveAction`, `WeavePlugin`) gets TSDoc so it appears in the shipped `.d.ts`; the SDK npm README becomes consumer-facing and the package gets `keywords`.
- A small set of thin workflow skills (custom node, upgrade, store/sync debugging, SSR export) is authored; where they live and how they are distributed is specified by `ai-quickstart-mcp-skills` (root `skills/`, not shipped in the SDK package). The scaffolder agent-file generation originally planned here was dropped because #1316 removes the generators.
- A "Use Weave.js with AI" docs page documents the channels.
- An eval harness under `docs/evals` measures retrieval and agent-task success across channel configurations, with a baseline captured before channels are built. Its results gate the later S1 (`@inditextech/weave-docs`) vs S2 (`@inditextech/weave-mcp`) vs no-package decision.
- Repo hygiene: AGENTS.md's five dead references (`CONTEXT.md`, `docs/agents/*.md`, `docs/adr`) are resolved.
- Non-goals: no new published npm package, no MCP server, no remote hosting, no change to docouture itself (tracked in InditexTech/docouture#319), no docs in the SDK tarball.

## Capabilities

### New Capabilities
- `ai-docs/agent-artifacts`: the docs build publishes version-scoped, agent-consumable Markdown, chunks, manifest and version index, driven by page metadata.
- `ai-docs/agent-instructions`: what the SDK package and the docs site give an agent on first contact (consumer README, "Use with AI" page).
- `ai-docs/code-surface`: the minimum documentation the shipped SDK type declarations must carry for the core extension points.
- `ai-docs/agent-evals`: how agent-facing channels are evaluated and the baseline/gate that decides whether a package is built.

### Modified Capabilities

None.

## Impact

- `docs/`: new `docs/extensions/` (Antora extension), `docs/antora-playbook.yml` and `antora-playbook.local.yml` (register extension), `docs/package.json` and lockfile (`node-html-parser` pinned as a direct dev dependency, `test` script), `.adoc` front-matter attributes across ~254 pages, new "Use with AI" page + nav + AGENTS.md ledger rows, new `docs/evals/` sub-project (kept outside `code/packages`, so the release job's npm-registry check is unaffected).
- `code/packages/sdk`: TSDoc in `weave.ts`, `nodes/node.ts`, `actions/action.ts`, `plugins/plugin.ts`; `README.md`; `package.json` (`keywords`, `files` adds `skills`); new `skills/`.
- Root `AGENTS.md`: dead references fixed.
- Dependencies: docouture 1.4.1 internals (`html-to-markdown`) are deep-imported by the local extension until upstreamed; follow-up bump when #319 lands.
