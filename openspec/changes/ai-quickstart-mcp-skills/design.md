# Design

## Context

- `ai-first-docs` (complete, not archived) delivers the `_agent/` artifacts through a local Antora extension (`docs/extensions/agent-artifacts`, 70 tests), page metadata (`:page-kind:`, `:page-since:`, `:page-deprecated:`, `:page-replaced-by:`, `:page-symbols:`), TSDoc, four skills in `code/packages/sdk/skills`, scaffolder agent-file generation, and `docs/evals` (retrieval check, 10 graded tasks, 5 channel configurations, manual opencode runner). Its measured result: published Markdown pages 92% (Haiku) and 100% (Sonnet) against 52% and 57% with no docs; a search tool used about 43% fewer tokens on Sonnet at equal cost and no better pass rate.
- All work is uncommitted on branch `feature/GH-1320-…` (draft PR #1321, empty). `check-agents-refs`, the extension tests, the retrieval check and the evals tests do not run in CI today; only the docs build does. `reuse lint` currently fails on five files (`CONTEXT.md` and four `SKILL.md`).
- The release job loops over every directory under `code/packages/*/`, queries the npm registry for its name, and switches all publishes to `NPM_TOKEN` when any name is unknown. `workspaces` is `packages/*`. Five files list the packages (CONTRIBUTING, copilot-instructions, codeql config, REUSE.toml, sonar).
- The skills CLI discovers skills in `skills/`, `.agents/skills`, `.claude/skills` and many more; only `metadata.internal` hides a skill, apart from names recorded in `skills-lock.json` (34 of 43 contributor skills). It needs Node 22.20 or later (docs say 18.18). `add` copies the whole skill folder into the user's repo and writes `skills-lock.json`.
- The Standalone store has a browser entry (`./client`) that the docs do not mention; `WeaveProvider` requires `renderer`; the showcase uses `WeaveKonvaBaseRenderer`; `WeaveTextV2Node` shares the `text` node type with `WeaveTextNode`, so only one can be registered; pins are react `>=18.2 <19`, konva 10.0.2, yjs 13.6.27.
- docouture: #319 is merged but unreleased (latest 1.4.1, our pin); #321 has an empty draft PR #322. Neither can be consumed yet.
- 5.12.0 has no `_agent/` files and no skills; nothing in this change works for users before 5.13.0 and its docs are published (docs publish after npm).

## Goals / Non-Goals

**Goals:**
- A Quickstart that a user completes with an agent, the docs MCP and skills in a few minutes, ending in a local Standalone app.
- One distribution channel for skills (git), one for docs (published `_agent/` files, read by the MCP or directly).
- Evidence for each addition, gathered manually, with cheap deterministic checks in CI.

**Non-Goals:**
- Bundling, mirroring or Playwright-testing an example app.
- A skill or CLI that installs the MCP; MCP config writers.
- Collaboration, persistence or `weave-core`/`weave-collaboration`/`weave-review` skills (later, each gated by an eval task).
- Moving artifact generation into docouture here (decided at merge, see below).

## Decisions

**1. Skills in root `skills/`, unpublished, installed from git.**
The consumption moment is "before or without a project", where only git works; npm shipping couples skill fixes to SDK releases and leaves projects on 5.12 or older with nothing. Alternatives: skills inside the SDK tarball (rejected above); an unpublished private package under `code/packages` (rejected: the release job's registry check has no `private` filter, so it would force `NPM_TOKEN` on every release, and it adds to the five package lists #1316 is removing); unpublished inside the SDK directory with `skills.sh.json` (works and gets CI for free, rejected because quickstart and MCP skills are not SDK concerns and a `files` slip would publish them). Root `skills/` is also what #1320 specifies and needs no discovery config. The validator moves to `.github/scripts/` (the pattern used by `check-agents-refs` and the changelog script) and runs in the new workflow.

**2. The MCP is user-installed; skills never run it.**
Setup is step 1 of the Quickstart, before the agent session starts, which also avoids the "restart to see new tools" problem. The docs give per-agent snippets (verified against each agent's docs when written) and a prompt for users to ask their own AI. Alternatives: a skill that writes MCP config or runs an `init` command (rejected by the product owner; agent-specific and restart-dependent); a CLI fallback (dropped: the fallback is the published Markdown index, already measured at 92-100%).

**3. MCP scope: tools only, one `_agent` adapter.**
Tools: `search_docs`, `get_page`, `get_symbol`, `list_deprecated`, `release_notes`, `list_versions`. One module reads `manifest.json`, `chunks.jsonl`, `versions.json` and `pages/*.md`; if docouture later publishes a different layout, only that module changes. Search starts from the lexical search in `docs/evals/lib/search.mjs`. `get_symbol` reads the project's installed `.d.ts` first, because the eval's remaining failures (brush instrument 10 of 20) are type errors from wrong signatures. Version resolution: lockfile, then installed SDK, then the MCP's own version; missing docs fall back to the latest stable and say so. Artifacts are cached per version (about 1.5 MB). The package lives in `code/packages/weave-mcp`, released in lockstep; first publish uses `NPM_TOKEN`, then trusted publishing is configured. Project-level config is recommended so the server's working directory is the project.

**3b. MCP is a product decision, not an eval outcome.**
The earlier decision rule said no package. The decision note is updated to record the override, with measured pass rate, tokens and cost for MCP versus no MCP on the from-scratch tasks.

**4. No example app; verified guide code.**
The guide's code is one file in the Antora examples family, included by the page and type-checked in CI against workspace packages (installed from `npm pack` tarballs to catch packaging problems). This keeps the #1257 class of drift out without a bundled app, mirror or browser job. Acceptance of the whole flow is the manual three-agent run, not CI. Alternatives: bundled app in the skill with a drift-checked mirror (rejected by the product owner), skill fetching files at runtime (needs network, agents botch it).

**5. Quickstart app shape.**
Vite, React 18, TypeScript, `WeaveKonvaBaseRenderer`, `WeaveStoreStandalone` from `/client`, created inside an effect so React StrictMode double mounting works. Registration: stage, layer, group, rectangle and one text node (never both text nodes); selection, rectangle and text actions with move and selection tools; zoom, panning and selection plugins. The guide states the pins and the `text` type trap. No persistence.

**6. Project guidance block is a static template in the skill.**
About 15 lines: Weave.js version, "use the MCP tools, else read the published index for this version", where the skills are installed. No deprecated list (the MCP lists them), no SDK skills router, no docs-build `agents-block.md` artifact, no scaffolder renderer. The `ai-first-docs` scaffolder code (`agent-files.ts` in both generators, `skills-index`, sync and router tests) is not committed.

**7. Evals stay manual; cheap checks run per PR.**
Model-backed runs need credentials (today the maintainer's Copilot login via `opencode`), cost money and vary 5-15% between repeats, so they run by hand: at release, when the agent-facing surface changes, and when a non-trivial API changes. The agent proposes, never runs. Documentation lives in `docs/evals/README.md`, `docs/agents/issue-tracker.md` and a pointer in root `AGENTS.md`. A separate workflow (not an edit to `docouture-*.yml`, which docouture manages) runs the extension tests, the retrieval floor, `check-agents-refs`, the skills validator and the guide type-check.

**8. docouture.**
Develop against the local extension now; at merge, if a docouture release with #319 and #321 exists, the same PR bumps the five pins and deletes `docs/extensions/agent-artifacts`, its playbook lines and `node-html-parser`; otherwise merge and swap later. The contract that keeps the swap small: the `:page-*:` attribute names, the `_agent/` layout and `schema: 1`. The local extension and its tests are offered as reference and acceptance suite for #322. No new asks are filed on docouture.

**9. Supersedes parts of `ai-first-docs`.**
Before `ai-first-docs` is archived, its `agent-instructions` spec is revised (task 1.1) to drop the scaffolder block and SDK-shipped skills and to point at this change's capabilities. This change adds no MODIFIED deltas for that reason.

## Risks / Trade-offs

- [Nothing works until 5.13.0 and its docs are published; 5.12.0 has no `_agent/`] → versioned docs print pinned commands only for versions that have them; the Quickstart is not linked from release notes before docs publish.
- [New package forces `NPM_TOKEN` on its first release] → document it, confirm the secret exists before the release, switch to trusted publishing afterwards.
- [Agent config formats for the MCP are unverified and differ per agent] → verify each against the agent's documentation before writing its snippet; document only verified agents.
- [Skills CLI needs Node 22.20, our docs say 18.18; `add` clones the monorepo (about 28 MB) and leaves a skill folder and `skills-lock.json` in the user's repo] → state it in the Quickstart; the skill removes itself at the end or the docs tell users to; provide the by-hand path.
- [Without a bundled app the agent writes code from the guide, so drift or agent mistakes are possible] → exact pins and registration in the guide, type-check in CI, three-agent acceptance run, an eval task per release.
- [`openspec-*` skills are regenerated by `openspec update`, which drops an internal flag] → allowlist guard on the listing instead of a flag; an upstream request is optional.
- [#1316 and this change both edit `quickstart-app/BRIEF.md`, the AGENTS.md ledger row, `CONTRIBUTING.md` and the Quickstart page] → whichever merges second rebases; keep this change's edits to those files minimal and listed.
- [PR size: 273 uncommitted files] → commit in chunks (hygiene, TSDoc and README, extension, page metadata, evals, skills, MCP, docs) so each builds on its own.
- [Weave.js ships roughly monthly and the skills/MCP can lag] → eval triggers on API changes and release preparation.

## Migration Plan

1. Snapshot the working tree outside the repo, revert the scaffolder changes, move the skills, fix REUSE, commit in chunks.
2. Revise `ai-first-docs` `agent-instructions` and archive it so its specs reach `openspec/specs/`.
3. Land the MCP package and docs; then the skill and Quickstart; then evals and the workflow.
4. Release: confirm `NPM_TOKEN`, publish 5.13.0, publish its docs, then adopt the pinned commands. `npm deprecate` of the generators (reversible with an empty message) only after the Quickstart ships and with the owner's go-ahead.
Rollback: the Quickstart page and skills can be reverted independently; the MCP package, once published, is deprecated rather than unpublished.

## Open Questions

- Which agents get documented MCP setup besides Claude Code and OpenCode, and which third agent runs the acceptance test (only opencode and claude are installed locally).
- Whether the docs site should later publish skills at a well-known endpoint (would avoid cloning the monorepo); deferred, unverified.
- Whether `weave-collaboration`, `weave-extend` and `weave-review` are needed; decided by eval tasks after this change.
