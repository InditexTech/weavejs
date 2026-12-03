# Issue tracker: GitHub

Issues and PRDs for this repo live as GitHub issues in `InditexTech/weavejs`. Use the `gh` CLI for all operations.

## Conventions

- **Create an issue**: `gh issue create --title "..." --body "..."`. Use a heredoc for multi-line bodies.
- **Read an issue**: `gh issue view <number> --comments`, filtering comments by `jq` and also fetching labels.
- **List issues**: `gh issue list --state open --json number,title,body,labels,comments --jq '[.[] | {number, title, body, labels: [.labels[].name], comments: [.comments[].body]}]'` with appropriate `--label` and `--state` filters.
- **Comment on an issue**: `gh issue comment <number> --body "..."`
- **Apply / remove labels**: `gh issue edit <number> --add-label "..."` / `--remove-label "..."`
- **Close**: `gh issue close <number> --comment "..."`

Infer the repo from `git remote -v`; `gh` does this automatically when run inside a clone.

## Weave.js specifics

- Every PR must be linked to its issue with `Closes #<n>` (description or Development sidebar). A plain `#<n>` mention does not count.
- The changelog entry is the issue title, verbatim, and its section comes from the issue labels (see `AGENTS.md`). Write titles as changelog entries.

## When a skill says "publish to the issue tracker"

Create a GitHub issue.

## When a skill says "fetch the relevant ticket"

Run `gh issue view <number> --comments`.

## Proposing agent evals

The agent evals in `docs/evals` call a model, cost money and vary between repeats, so they are run by hand (see `docs/evals/README.md`). An agent working on an issue **proposes** a run, with a cost estimate and the exact command, and **never runs it without the user's confirmation**.

Propose a run when the issue:

- changes the Quickstart, a skill in `skills/`, the Weave.js Docs MCP, the project guidance block or the agent artifacts (the `_agent` output of the docs build and its page metadata);
- adds, changes or deprecates a non-trivial user-facing API;
- prepares a release;
- rewrites a guide that answers common questions.

Do not propose a run for typo, styling, demo, refactor or dependency changes.
