# Tasks

## 1. Preparation and cleanup

- [x] 1.1 Snapshot the working tree to a tarball outside the repo, revise the `agent-instructions` spec of `ai-first-docs` (remove scaffolder-generated block and SDK-shipped skills, point to this change) and its tasks 6.x/7.x notes with `openspec-update-change`, then archive it; verify `openspec validate ai-first-docs --strict` passes and its specs appear under `openspec/specs/ai-docs/`
- [x] 1.2 Revert the uncommitted changes in `create-frontend-app` and `create-backend-app` and delete `.github/scripts/check-agent-files-sync.test.mjs` and `check-skills-router.test.mjs`; verify `git status` shows no change under those packages and the remaining script tests pass
- [x] 1.3 Move the four skills from `code/packages/sdk/skills` to root `skills/`, remove `skills` from the SDK `files` and the SDK `check:skills` script, and update `docs/evals/lib/configs.mjs`; verify `npm pack --dry-run` in the SDK lists no skill file and the eval config unit tests pass
- [x] 1.4 Move the skills validator and its tests to `.github/scripts/` (frontmatter checks plus a check that every cited `main/...` path exists in a built manifest); verify `node --test .github/scripts/check-skills.test.mjs` passes and the check fails on a skill that cites a missing page
- [x] 1.5 Fix `reuse lint` by adding `CONTEXT.md` and `skills/**` to the agents-files annotation in `REUSE.toml`; verify `reuse lint` reports no missing files
- [x] 1.6 Skills listing hygiene: mark `weave-demos` internal, re-add `stageshow` through `npx skills add` so the lock records it, fix or remove `agent/skills/docouture-*` (no `name`, duplicates of `.agents/skills`), and add an allowlist guard test over the repository skill listing; verify the guard passes and fails when an unflagged contributor skill is added, and `npx skills add . --list` shows no skipped-skill warnings
- [x] 1.7 Commit the ai-first-docs work in chunks (hygiene, TSDoc and SDK README, extension and build wiring, page metadata, evals, skills, openspec) so each commit builds; verify the docs build exits 0 and `npm run verify` checks for the SDK pass at the last commit

## 2. Issue alignment

- [ ] 2.1 With the owner's confirmation, rewrite the #1320 title and body (MCP, skills, AI quickstart; foundations delivered; no verified example app and no `weave-core`; acceptance criteria updated to this change's specs) and retitle PR #1321; verify the issue shows the new title and the PR still says `Closes #1320`

## 3. MCP package

- [x] 3.1 Scaffold `code/packages/weave-mcp` (package.json with lockstep version and `bin`, tsdown build, Nx `verify`, license headers) and add it to the package lists in CONTRIBUTING, copilot-instructions, codeql config, REUSE.toml and sonar properties; verify `npm run build` and `verify` for the package pass and `reuse lint` is clean
- [x] 3.2 Implement the `_agent` adapter (versions, manifest, chunks, pages) with per-version caching and tests against a fixture site and against a real local docs build; verify cached versions are not refetched in a test
- [x] 3.3 Implement version resolution (lockfile, installed SDK, own version, latest-stable fallback with a visible notice) with tests for each case; verify the scenarios in `specs/ai-docs/mcp-server`
- [x] 3.4 Implement the tools `search_docs`, `get_page`, `list_deprecated`, `release_notes`, `list_versions` over stdio; verify with an MCP client test that each tool is listed and answers from a fixture
- [x] 3.5 Implement `get_symbol` reading the installed `.d.ts` and joining the docs page through the manifest `symbols`; verify it returns the declaration and page for `WeaveRectangleToolAction` and degrades to docs only when no types are installed
- [x] 3.6 Write the package README and the "Weave.js MCP" docs page (tool list, version resolution, cache, no telemetry, project-level config) and add it to the nav and AGENTS.md ledger; verify the docs build exits 0
- [ ] 3.7 Verify per-agent setup snippets against each agent's own documentation (Claude Code, OpenCode, and the third agent chosen) and add them, plus the "ask your AI to add it" prompt, to the MCP page; verify each snippet works by registering the built package in that agent and listing its tools

## 4. Docs and quickstart skill

- [x] 4.1 Document the Standalone store in the browser (the `/client` entry, correct dependencies) and add "Choosing a store" to the stores overview; verify the retrieval check no longer misses `which-store` and the docs build exits 0
- [x] 4.2 Add the best-practices page and a dependency matrix (including the shared `text` node type and per-action dependencies); verify the pages appear in the manifest with the intended `kind`
- [x] 4.3 Put the Quickstart code in one Antora example file and add a CI-runnable type-check that installs workspace packages from `npm pack` tarballs; verify it passes and fails when a used API is renamed
- [x] 4.4 Rewrite the Quickstart as the three-step guide (MCP, skills, prompt, by-hand path, prerequisites including Node 22.20, pinned commands via `{page-component-version}`, in-memory limit) and align the README Quickstart; verify the docs build exits 0 and no page still references the generators except #1316's scope
- [x] 4.5 Write the `weave-quickstart` skill (clean-repo precondition, `./<app-name>`, exact pins, never a generic framework template, MCP tools or published Markdown, short static AGENTS.md block and CLAUDE.md pointer, self-removal) with the block template in `references/`; verify the skills validator passes and the cited paths exist
- [x] 4.6 Update the "Use Weave.js with AI" page (MCP, skills install, no scaffolder section, existing-project note) and the AGENTS.md ledger; verify the docs build exits 0 and `check-agents-refs` passes
- [x] 4.7 Review the `quickstart-app` demo poster against the new flow and either regenerate it with the `weave-demos` skill or drop it from the page; verify the Quickstart renders with no broken image

## 5. Evals and CI

- [x] 5.1 Add from-scratch quickstart tasks (graded by install, build and a run check), one workflow task per skill that fails without it, and an `mcp` configuration that registers the built server in the isolated agent config; verify the harness unit tests pass and known-good solutions pass the graders
- [x] 5.2 Document the evals (commands, cost, reading the spread, regression rule) in `docs/evals/README.md` and the agent triggers in `docs/agents/issue-tracker.md` with a pointer in root `AGENTS.md`; verify `check-agents-refs` passes and the text matches the triggers in `specs/ai-docs/agent-eval-process`
- [x] 5.3 Add the new workflow (extension tests, retrieval floor, refs check, skills validator, guide type-check; no model calls) as a separate file; verify it passes on the PR and fails when hit@3 is forced below the floor in a test run
- [ ] 5.4 (owner: user, manual) Run the acceptance test manually: three agents from an empty directory follow the Quickstart with and without the MCP; record results under `docs/evals/results/` and iterate on the guide and skill until each build passes and a rectangle can be drawn
- [ ] 5.5 Update the decision note with the MCP override and the measured pass rate, tokens and cost with and without the MCP; verify the note matches the result files

## 6. Release and coordination

- [ ] 6.1 Confirm the `NPM_TOKEN` secret exists for the first publish of `@inditextech/weave-mcp` and note the switch to trusted publishing afterwards; verify the release preview run lists the new package
- [ ] 6.2 Coordinate with #1316 on `quickstart-app/BRIEF.md`, the AGENTS.md ledger row, `CONTRIBUTING.md` and the Quickstart page, and rebase whichever merges second; verify no conflict markers and the docs build exits 0
- [ ] 6.3 (docouture 1.5.0 is out but its `_agent` format differs from ours: `schemaVersion` and a `components` map in `versions.json`, no `_agent/index.md`, relative page links, `kind` not defaulted; adopting needs the MCP, skills and checks adapted, so it is deferred unless the owner decides otherwise) At merge, adopt a docouture release that contains #319 and #321 if available (bump the five pins, delete `docs/extensions/agent-artifacts`, its playbook lines and `node-html-parser`, drop the fence workaround) or record the deferral; verify the `_agent/` output is unchanged for a sample page and the retrieval check still passes
- [ ] 6.4 After the release and docs publish, check that the pinned commands in the versioned docs work from an empty directory and, with the owner's go-ahead, run `npm deprecate` on both generators pointing to the Quickstart; verify `npm view` shows the deprecation message
