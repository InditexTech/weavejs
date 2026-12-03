# Decision: 2026-12-01

- Results files: `results/2026-12-01-baseline-haiku.json`, `results/2026-12-01-channels-haiku.json`, `results/2026-12-01-confirm-sonnet.json`, `results/2026-12-01-retrieval.json`
- Docs version / SDK version evaluated: `prerelease` docs, tasks graded against `@inditextech/weave-sdk` 5.12.0
- Agent and model: `opencode` (private server, empty config). Haiku 5.5 for the wide run, Sonnet 5.5 for the confirmation. Models are never mixed in one table.
- Repeats: 5 (Haiku, 10 tasks), 3 (Sonnet, 10 tasks)

## Numbers

Haiku 5.5, 50 runs per configuration:

| Configuration | Pass rate | Spread | Mean tokens | Mean cost |
| --- | --- | --- | --- | --- |
| baseline | 52% | 15% | 460,970 | $0.007 |
| markdown-index | 92% | 11% | 182,300 | $0.003 |
| docs-on-disk | 96% | 5% | 127,897 | $0.003 |
| docs-search | 88% | 13% | 102,289 | $0.003 |
| docs-search-skills | 88% | 13% | 99,281 | $0.003 |

Sonnet 5.5, 30 runs per configuration (the strongest model run, so it decides):

| Configuration | Pass rate | Spread | Mean tokens | Mean cost |
| --- | --- | --- | --- | --- |
| baseline | 57% | 6% | 215,168 | $0.048 |
| markdown-index | 100% | - | 93,268 | $0.024 |
| docs-on-disk | 87% | 6% | 62,241 | $0.028 |
| docs-search | 97% | 6% | 53,487 | $0.024 |

Retrieval (`retrieval/check.mjs`): hit@1 56.4%, hit@3 94.9%, MRR 0.741 (39 questions, floor 85%).

## Outcome

**No package (S0).** No `@inditextech/weave-docs` (S1) and no MCP server (S2).

## Why

Rule 1 applies: published Markdown (`markdown-index`) performs about as well as docs on disk (`docs-on-disk`).

- Haiku: 92% vs 96%. The 4-point gap is inside the spread of both (11% and 5%).
- Sonnet, the deciding model: markdown-index scores 100% and docs-on-disk 87%, so on-disk is not better and is in fact lower. The difference comes from `brush-instrument` (docs-on-disk 0%, all three runs did not type-check) and `redis-horizontal-sync`; with 3 repeats this is within noise for a single task but it gives no support for a package.
- Rule 3 does not apply: the search tool is not clearly better. `docs-search` is 88% on Haiku (below docs-on-disk) and 97% on Sonnet (below markdown-index). Search lowers tokens per session on Sonnet (53K vs 93K) but not cost, and not pass rate.
- The large effect is docs vs no docs (52-57% to 87-100%), and the published `_agent` Markdown plus the AGENTS.md block already deliver it. Tasks the baseline fails (sticky note, stroke eraser, brush instrument, server-side rendering) are pass at 100% with docs on Sonnet.
- Skills: `docs-search-skills` equals `docs-search` on Haiku (88%). No measurable benefit on these tasks, which are single-file feature tasks, not the workflow tasks the skills target. They stay, at low cost; their value is not shown by this eval.

Both models agree on the ranking that matters: any docs channel beats none, and no on-disk or search channel beats published Markdown.

Caveats: 10 tasks, 3 to 5 repeats, one agent CLI. `brush-instrument` is the hardest task on every channel (40 to 60% on Haiku); worth checking whether its docs page, not the channel, is the problem.

## Follow-ups

- Revisit if a measured need for offline docs, cross-version search or symbol lookup appears; re-run this harness on those tasks first.
- Upstream: InditexTech/docouture#319 (multi-version `llms.txt`, fence language) and InditexTech/docouture#321 (publish the artifacts format, expose `html-to-markdown`).
- Check the `brush-instrument` docs page for an unclear `setInstrument` example.
- Add a retrieval question for `which-store` and the text-v2 release question that miss.

## Update: the MCP is built by product decision

The outcome above stands for the evidence it covers, but `@inditextech/weave-mcp` is built anyway, as a product decision: the AI-assisted Quickstart (issue #1320) wants one local server that gives any agent the docs of the installed version and exact signatures from its types. It is a local stdio server, tools only, with no hosting or telemetry. The decision rule is not the reason, so this is an override, not a reversal.

The effect of the MCP is measured with the `skills` (published Markdown plus the skills, no MCP) and `mcp-skills` (the MCP plus the skills) configurations on the same fourteen tasks, including the from-scratch Quickstart (graded by pins, registration, `npm install`, `npm run build` and a headless-Chrome check that a rectangle can be drawn) and one task per workflow skill. OpenCode, 3 repeats per task, docs from the local `prerelease` build, tasks graded against SDK 5.12.0. Results: `results/2026-12-02-mcp-haiku.json` and `results/2026-12-02-mcp-sonnet.json`. Models are not mixed; Sonnet, the strongest, decides.

| Configuration | Model | Runs | Pass rate | Spread | Mean tokens | Mean cost | Total cost |
| --- | --- | --- | --- | --- | --- | --- | --- |
| skills | Haiku 5.5 | 42 | 98% | 4% | 210,638 | $0.004 | $0.17 |
| mcp-skills | Haiku 5.5 | 42 | 90% | 4% | 93,249 | $0.002 | $0.10 |
| skills | Sonnet 5.5 | 42 | 100% | - | 76,614 | $0.025 | $1.05 |
| mcp-skills | Sonnet 5.5 | 42 | 90% | 4% | 69,264 | $0.027 | $1.15 |

What the numbers say:

- **No pass-rate gain from the MCP.** It is lower on both models, and the whole gap is two tasks: `brush-instrument` (0% with the MCP, 100% without, on both models) and `image-flip` (67% with the MCP, 100% without, on both models). Every other task is equal.
- **Tokens:** the MCP halves them on Haiku (93K against 211K) and saves 10% on Sonnet; cost is lower on Haiku and 8% higher on Sonnet.
- **The Quickstart acceptance passed in every run:** `quickstart-scratch` built and let a rectangle be drawn in all 12 sessions (2 configurations x 2 models x 3 repeats).
- **Why the MCP arm fails those two tasks:** the failures are all type errors (`getActionHandler` returns `T | undefined`, a `Group | Shape` passed where a `Group` is expected). Without the MCP the agents work in a shell and end by running `npx tsc --noEmit`, which catches both. With the MCP they write the file and stop without compiling. The MCP returned the right signatures; the agents did not check their code against them.
- **Grading fix:** an agent that runs `npm install` replaces the shared `node_modules`, which made every type-check fail on a missing `@types/node`. Grading now restores it (`restoreNodeModules`) and `runner/regrade.mjs` re-graded the kept workspaces: 10 Sonnet verdicts changed from fail to pass (`ssr-export`, `redis-horizontal-sync`), none on Haiku. The table uses the corrected verdicts.

The MCP stays by product decision. These results ask for a guidance change, not for removing it: the project guidance block and the skills should tell the agent to run the type check or build after writing Weave.js code and fix every error before finishing.

### Follow-up: the verify line

The guidance block, the `weave-ssr-export` and `weave-debug-sync` skills and both eval arms now say "after writing or changing Weave.js code, run the project's type check or build and fix every error before you finish". Only the two tasks that differed were re-run, both arms, 3 repeats per model (`results/2026-12-02-verify-line-haiku.json`, `results/2026-12-02-verify-line-sonnet.json`, $0.38 in total):

| Configuration | Model | Runs | Pass rate | Mean tokens | Mean cost |
| --- | --- | --- | --- | --- | --- |
| skills | Haiku 5.5 | 6 | 83% | 453,224 | $0.007 |
| mcp-skills | Haiku 5.5 | 6 | 100% | 161,458 | $0.003 |
| skills | Sonnet 5.5 | 6 | 100% | 105,411 | $0.027 |
| mcp-skills | Sonnet 5.5 | 6 | 100% | 74,546 | $0.026 |

With the line, `brush-instrument` and `image-flip` pass in every MCP run on both models (before: 0% and 67%). The one failure is a no-MCP Haiku run that did not activate the brush tool. The runs are few (6 per cell), so read this as the gap closing, not as the MCP being better: the full 14-task table above was not repeated.
