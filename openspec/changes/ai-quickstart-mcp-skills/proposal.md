# Proposal

## Why

Issue #1320 asks for a way to go from nothing to a running Weave.js canvas with a coding agent, now that the `create-weave-*-app` generators are being removed (#1316) and the only other quickstart needs Azure. The `ai-first-docs` change already makes version-correct documentation reachable by agents (`_agent/` Markdown, page metadata, TSDoc, evals) and measured that docs access is the big lever (pass rate 52-57% without docs, 87-100% with). What is still missing is the end-user path that uses it: a Quickstart where the user adds a docs MCP and a skill, sends one prompt, and gets a local Standalone app. The user also wants the MCP, which the earlier evals did not require (no pass-rate gain, about 43% fewer tokens on Sonnet), so this change records it as a product decision.

## What Changes

- New published package `@inditextech/weave-mcp`: a local stdio MCP server, tools only, that serves the docs and signatures of the Weave.js version a project uses. It is installed by the user (docs snippet, or a prompt that asks the user's AI to do it); no skill installs, registers or launches it.
- Skills move to a root `skills/` directory distributed from git (tag-pinned `npx skills add`), never published to npm. The four skills from `ai-first-docs` move out of the SDK package; one new skill, `weave-quickstart`, is added.
- The Quickstart page is rewritten as a three-step guide (MCP, skills, one prompt) that ends with a local Standalone app. No example app is bundled or mirrored; the guide's code lives in one included file that CI type-checks.
- Docs gain: a "Weave.js MCP" page (per-agent setup, an "ask your AI" prompt), the Standalone store in the browser, "Choosing a store", a best-practices page with a dependency matrix, and a refreshed "Use Weave.js with AI" page and README.
- The scaffolder agent-file generation from `ai-first-docs` is dropped (generators are removed in #1316); the AGENTS.md block becomes a short static template written by the quickstart skill.
- Agent evals stay manual. Triggers for proposing a run, and how to run and read it, are documented for agents and maintainers; from-scratch quickstart tasks and an MCP configuration are added; the decision note records the MCP as an override of the earlier rule.
- A new CI workflow runs the cheap, deterministic checks per PR (docs and extension tests, retrieval floor, refs check, skills validator, guide type-check).
- Internal contributor skills are kept out of the user-facing skill listing where we own them, and an allowlist guard covers the generated ones.
- Non-goals: no bundled or verified example app, no skill that installs or runs the MCP, no npm publishing of skills, no MCP remote hosting or telemetry, no real-time collaboration or persistence in the quickstart, no `weave-core` skill, no changes to docouture (its #319 and #321 are tracked and implemented there; the local `_agent/` extension stays until a docouture release is adopted).

## Capabilities

### New Capabilities
- `ai-docs/mcp-server`: the local docs MCP, how it resolves versions and serves docs and signatures, how it is installed and released.
- `ai-docs/agent-skills`: where Weave.js skills live, how they are distributed, validated and listed, and which skills exist.
- `ai-docs/ai-quickstart`: the AI-assisted Quickstart flow and what it leaves in the user's project.
- `ai-docs/agent-eval-process`: when and how agent evals and cheap checks run, and how they are documented and proposed.

### Modified Capabilities

None. `ai-first-docs` has not been archived, so its capabilities are not yet in `openspec/specs/`; the parts of its `agent-instructions` spec that this change supersedes (scaffolder-generated block, SDK-shipped skills) are revised in that change before it is archived (see tasks 1.1).

## Impact

- New `code/packages/weave-mcp` (first publish needs the `NPM_TOKEN` secret because the release job treats new package directories as new packages), `skills/` (root), `.github/workflows/` (new workflow), `.github/scripts/` (skills validator and tests).
- `code/packages/sdk`: skills and their validator leave the package; `files` drops `skills`.
- `code/packages/create-frontend-app`, `create-backend-app`: the uncommitted agent-file changes are reverted, not shipped.
- `docs/`: Quickstart, Standalone store, stores overview, new MCP and best-practices pages, nav, "Use Weave.js with AI", AGENTS.md ledger rows; `docs/evals` (tasks, configs, README); `docs/agents/issue-tracker.md`; root `AGENTS.md`; `REUSE.toml`; `README.md`.
- Skills CLI listing hygiene touches `.agents/skills/weave-demos`, `.agents/skills/stageshow` (via re-add) and `agent/skills/docouture-*`.
- Coordination: #1316 (both touch `quickstart-app/BRIEF.md` and the AGENTS.md ledger row), #1320 (title and body are rewritten to match), docouture #319 (merged, unreleased) and #321 (open).
- Release ordering: nothing here works for users until 5.13.0 ships and its docs publish.
