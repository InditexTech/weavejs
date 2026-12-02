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

The effect of the MCP is measured with the `mcp`, `skills` and `mcp-skills` configurations on the same tasks (now fourteen, including the from-scratch Quickstart and one task per workflow skill). Pass rate, tokens and cost with and without the MCP go in the table below once the runs exist; one Haiku pilot (`mcp-skills` on `custom-node`, 1 run) passed and used both the skill and the MCP tools, which is not a measurement.

| Configuration | Model | Runs | Pass rate | Mean tokens | Mean cost |
| --- | --- | --- | --- | --- | --- |
| pending | | | | | |
