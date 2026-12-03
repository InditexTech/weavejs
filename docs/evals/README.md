# Agent channel evals

Measures how well the channels that give coding agents the Weave.js documentation work (published Markdown, the Weave.js Docs MCP, the skills), and keeps the evidence for those decisions. Internal and **not published**: it lives outside `code/packages` on purpose, because the code release job checks every directory under `code/packages` against npm.

## Setup

```sh
cd docs && npm ci && npm run build   # builds the site, including build/site/<version>/_agent
cd evals && npm install              # installs the SDK 5.12.0 types the tasks are graded against
```

Unit tests of the harness: `npm test` (in `docs/evals`).

## Retrieval (cheap, run it on every docs build)

```sh
node retrieval/check.mjs                      # --site ../build/site --version prerelease
```

`retrieval/questions.json` holds the golden questions, each with the pages that answer it. The check reports hit@1, hit@3 and MRR over the version's `chunks.jsonl`, lists the misses and exits non-zero when hit@3 is below the floor in `retrieval/config.json`. Add a question whenever a real one misses; move the floor up as retrieval improves.

## Agent tasks

`tasks/tasks.mjs` has fourteen tasks. Ten are features from recent releases (sticky note, native text, stroke eraser, brush instruments, image flip, frame edge selection, polygon presets, Redis horizontal sync, server-side export). Four cover the workflow skills: `quickstart-scratch` (a Vite + React app from an empty repository, graded by pins, registration, `npm install`, `npm run build` and a run check that serves the build, opens it in headless Chrome, drags with the Rectangle tool and checks the canvas changed; it needs Chrome or Chromium, set `EVAL_CHROME` when it is not in a usual place, or `EVAL_SKIP_BROWSER=1` to skip it), `custom-node`, `upgrade-deprecated` and `persist-rooms`. A task with a `skill` field is run with the prompt prefixed by "Use the <skill> skill." in the skills configurations. Tasks are graded without a human: the solution must type-check against the installed SDK (so invented APIs fail) and pass structural checks. `npm run tasks:known-good` proves the graders: every task's known-good solution passes and an empty one fails.

Channel configurations (`lib/configs.mjs`), the same tasks under each:

| Name | What the agent gets |
| --- | --- |
| `baseline` | Nothing: today's docs, no guidance |
| `markdown-index` | The published Markdown pages and the `llms.txt` index, fetched over HTTP (a local server serves the built site) |
| `docs-on-disk` | The pages unpacked in the project plus the instruction block with an index (this is S1) |
| `docs-search` | `docs-on-disk` plus a search command over the chunks (the throwaway stand-in for an MCP search tool) |
| `docs-search-skills` | `docs-search` plus the workflow skills shipped with the SDK |
| `skills` | `markdown-index` plus the skills of the root `skills/` folder installed in the project |
| `mcp` | The built Weave.js Docs MCP registered in the project, serving the local docs build; no skills |
| `mcp-skills` | The MCP and the skills |

The `mcp` configurations need the MCP built (`npm run build` in `code/packages/weave-mcp`). The local docs build is a `prerelease`, whose pages say `next`; the runner rewrites that to `--weave-version` (default `5.12.0`), a published release, so the agent can install what the pages tell it to.

```sh
# dry run with a stand-in agent, to check the plumbing
node runner/run.mjs --agent stub:known-good --repeat 1

# a real run with opencode: a private server with an empty config, so none of your own
# plugins, skills, MCP servers or AGENTS.md reach the agent; tokens and cost come from its JSON output
node runner/run.mjs --agent opencode --model github-copilot/claude-haiku-5.5 --repeat 3 \
  --configs baseline --out results/<date>-baseline-haiku.json

# any other agent CLI: the prompt is in $EVAL_PROMPT, the command runs in the workspace
EVAL_AGENT_CMD='<agent cli> "$EVAL_PROMPT"' EVAL_MODEL_LABEL='<model>' node runner/run.mjs --agent cmd ...

node runner/report.mjs results/<date>-baseline-haiku.json --write
```

`--agent opencode` runs with `--auto`, which approves every permission that is not denied, and nothing is sandboxed beyond the throwaway workspace. Never mix models inside one comparison: the report keeps one section per model.

### Cost and when to run

Model-backed runs need your own login, cost money and are never run by CI. Measured with Haiku through OpenCode, one task session costs about $0.003 to $0.007; with Sonnet, about $0.024 to $0.048. A full run is tasks x configurations x repeats sessions, so multiply before you start (for example 14 tasks x 3 configurations x 3 repeats is 126 sessions). An agent that thinks a run is warranted proposes it with the estimate and the exact command, and waits for a yes (the triggers are in `docs/agents/issue-tracker.md`).

CI does run the cheap, model-free checks (`.github/workflows/docs-ai-checks.yml`): the retrieval floor, the repository references, the skills validators and the type-check of the Quickstart code.

### Reading a result

Agent runs are not deterministic: use `--repeat` 3 or more and read the spread (the std dev column) before drawing a conclusion. Every run records the agent, the model label, the docs version, repeats, per-run pass/fail with the reason, duration and tokens when the agent prints them. `results/` holds the dated files that are committed.

## Package decision rule

After a full run across all configurations (with repeats), apply this and write a decision note from `decisions/TEMPLATE.md`:

1. If published Markdown (`markdown-index`) performs about as well as docs on disk (`docs-on-disk`): **build no package**. Stay on S0.
2. If docs on disk is at least as good as adding a search tool (`docs-search`): build the docs-on-disk package (**S1**, `@inditextech/weave-docs`).
3. If the search tool is clearly better on search-heavy tasks (cross-version, symbol lookup): build an **MCP**, as part of the docs package when offline use matters.

With several models, the outcome must hold for the strongest one that was run; if the models disagree, say so in the decision note.

"About as well", "at least as good" and "clearly better" mean outside the run-to-run spread; if the difference is inside it, run more repeats before deciding.

### Regression rule

A configuration regressed when its pass rate drops by more than the spread of the earlier run (the std dev across repeats, at least the difference of one pass in the repeats) on the same model and tasks. Inside the spread, repeat with more runs before acting. Only compare results of the same model, and judge by the strongest model that was run.

## The MCP is a product decision

The Weave.js Docs MCP is built although this rule found no pass-rate gain from search over plain Markdown: it removes the need to read pages by URL and gives exact signatures from the installed types. Its measured effect (pass rate, tokens and cost with and without it) is recorded in the decision note under `decisions/`.
