# Tasks

## 1. Repo hygiene and consumer README (no dependencies)

- [x] 1.1 Resolve the five dead references in root `AGENTS.md` (`CONTEXT.md`, `docs/agents/issue-tracker.md`, `triage-labels.md`, `domain.md`, `docs/adr`) by creating the files or removing the references; verify with a script that every path referenced from `AGENTS.md` exists
- [x] 1.2 Rewrite `code/packages/sdk/README.md` as consumer-facing (what it is, install, minimal usage, docs links) and add `keywords` to its `package.json`; verify `npm pack --dry-run` lists the README and the README has no monorepo build steps

## 2. TSDoc on core extension points

- [x] 2.1 Add doc comments (purpose, params, returns, `@see` latest-stable docs link) to public members of `Weave` in `weave.ts`; verify the coverage script reports none missing for the class
- [x] 2.2 Do the same for `WeaveNode` (`nodes/node.ts`), `WeaveAction` (`actions/action.ts`), `WeavePlugin` (`plugins/plugin.ts`)
- [x] 2.3 Add the documentation-coverage script for the four classes and wire it into the SDK lint/check; verify it fails on a removed comment and passes otherwise
- [x] 2.4 Verify built `.d.ts` keeps the comments and that declarations are identical to before when comments are stripped (diff check)

## 3. Page metadata

- [x] 3.1 Define the allowed `:page-kind:` set and default-by-path rules in the extension config; add unit tests for defaults and for the unknown-kind error
- [x] 3.2 Add explicit `:page-deprecated:` / `:page-replaced-by:` to the 14 pages whose titles say "(deprecated)"; verify with a grep/test that every "(deprecated)" title has the attribute
- [x] 3.3 Add `:page-since:` and `:page-symbols:` to node, action, plugin and store pages where the release notes/ledger give the introducing version; verify manifest entries show them for a sample page set
- [x] 3.4 Document the attributes in the docs authoring guidance used in this repo (AGENTS.md documentation-state section) and verify the text matches the implemented names

## 4. Agent artifacts extension

- [x] 4.1 Scaffold `docs/extensions/agent-artifacts/` with unit tests (node:test, no new test dependency) and an import-smoke test for the docouture `html-to-markdown` deep import; verify tests run in `docs/`
- [x] 4.2 Implement per-page Markdown output under `/<version>/_agent/pages/<module>/<page>.md` with language-tagged fences (apply `data-lang` fix locally), landing page excluded; verify unit tests for fence language and exclusion
- [x] 4.3 Implement section chunks (`chunks.jsonl`) including code, ancestor headings and anchored URLs; verify a test shows a code block present in its chunk
- [x] 4.4 Implement `manifest.json` from page metadata with default kinds and absent-not-invented optional fields; verify deprecated/replaced-by and release-notes cases
- [x] 4.5 Implement `/_agent/versions.json` (latest stable, prerelease flag) and the per-version-only URL rule; verify a multi-version fixture build has no cross-version URLs
- [x] 4.6 Implement `/_agent/index.md` (latest stable only, grouped by module, release notes excluded) with the 40 KB build-failing budget; verify the failure message with an oversized fixture
- [x] 4.7 Register the extension in `antora-playbook.yml` and `antora-playbook.local.yml`; run `npm run build` in `docs/` and verify artifacts appear, existing HTML, search index and `llms*.txt` are byte-identical to a build without the extension, and the build time delta is recorded (local build 42.2s -> 44.8s, +2.6s; outputs compared by content because Antora's page order, and so `llms*.txt` and the search index order, differs even between two builds without the extension, and sitemap `lastmod` is a timestamp)
- [x] 4.8 Add the "Use Weave.js with AI" page, nav entry and AGENTS.md ledger row; verify the Antora build passes with no broken xrefs

## 5. Evals harness and baseline

- [x] 5.1 Create `docs/evals/` as an unpublished sub-project (own `package.json`, outside `code/packages`); verify the release job's package enumeration (`packages/*`) is unaffected
- [x] 5.2 Write the retrieval golden set (at least 30 questions with answer pages) and the checker reporting hit@1, hit@3, MRR, misses and a floor gate; verify it runs against the built `_agent/` artifacts
- [x] 5.3 Create fixture projects and at least 10 automatically graded agent tasks on recent APIs (sticky note, text-v2, stroke eraser, Redis horizontal sync, server-side export); verify each task's grader passes against a known-good solution
- [x] 5.4 Implement the five channel configurations (baseline, markdown + index, docs-on-disk simulation, + throwaway stdio search tool, + skills) and result reporting with pass rate, token usage and variance across repeats; verify a dry run on one task produces a side-by-side report
- [x] 5.5 Capture and commit the baseline result (dated file) before tasks 6 and 7 are marked complete; verify the file exists
- [x] 5.6 Record the package decision rule and a decision-note template in `docs/evals/README.md`

## 6. Scaffolder agent files

- [x] 6.1 Create the shared instruction-block template and renderer (version, docs index from the manifest, deprecated list, skill router, 8 KB cap with failing generator) with unit tests for size cap, marker replacement preserving surrounding content, and fallback note **Superseded by `ai-quickstart-mcp-skills`: reverted before archive.**
- [x] 6.2 Integrate into `create-frontend-app` `create-app.ts` (AGENTS.md + CLAUDE.md pointer, opt-out prompt/flag); verify a scaffold run in a temp dir produces both files and an opt-out run produces neither **Superseded by `ai-quickstart-mcp-skills`: reverted before archive.**
- [x] 6.3 Integrate into `create-backend-app` the same way; verify with a scaffold run **Superseded by `ai-quickstart-mcp-skills`: reverted before archive.**
- [x] 6.4 Verify the packed scaffolder tarballs include the new template files (including renamed dotfiles) via `npm pack --dry-run` **Superseded by `ai-quickstart-mcp-skills`: reverted before archive.**

## 7. Workflow skills

- [x] 7.1 Author skills `weave-custom-node`, `weave-upgrade`, `weave-debug-sync`, `weave-ssr-export` under `code/packages/sdk/skills/<name>/SKILL.md` (procedure only, pointing to docs for facts); verify each passes the validator **Location moved to root `skills/` by `ai-quickstart-mcp-skills`.**
- [x] 7.2 Add the skills validator (name = directory, description <=1,024 chars, <=500 lines) to SDK lint/test, add `skills` to the package `files`; verify `npm pack --dry-run` lists every skill and a malformed skill fails validation **Validator moved to `.github/scripts` and SDK `files` no longer lists `skills` (`ai-quickstart-mcp-skills`).**
- [x] 7.3 Make the router in the instruction block enumerate the skills found in the SDK package; verify a test that adds a skill and sees it in the generated block **Superseded by `ai-quickstart-mcp-skills`: reverted before archive.**

## 8. Integration and decision

- [x] 8.1 Run the full evaluation across all configurations with repeats, publish the results file, and write the decision note applying the recorded rule (S1 / S2 / none)
- [x] 8.2 Verify end-to-end: scaffold a fresh app, confirm the block's links resolve against the built docs artifacts, and confirm docs build, lint, tests and the release package enumeration all pass
- [x] 8.3 Open the upstream docouture enhancement issue for the artifacts format and record the follow-up change for the package decision
