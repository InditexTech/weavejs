# ai-docs/agent-evals Specification

## Purpose
Defines how agent-facing documentation channels are measured for Weave.js, how a baseline is captured before channels are built, and the decision rule that determines whether a new package (docs-on-disk or MCP) is justified.

## Requirements

### Requirement: Retrieval golden set
The repository SHALL contain a golden set of at least 30 realistic developer questions, each with the page(s) that answer it, and a runnable check that reports hit@1, hit@3 and mean reciprocal rank of the agent page index and chunks against that set.

#### Scenario: Retrieval report
- **WHEN** the retrieval check runs against a built version's artifacts
- **THEN** it prints hit@1, hit@3 and MRR and lists the questions that missed

#### Scenario: Regression gate
- **WHEN** hit@3 falls below the configured floor
- **THEN** the check exits non-zero

### Requirement: Agent task evaluations
The repository SHALL contain at least 10 agent tasks targeting APIs introduced in recent releases (including sticky note, text-v2, stroke eraser, Redis horizontal sync and server-side export), each graded automatically by type-check, build or test in a fixture project.

#### Scenario: Task graded without a human
- **WHEN** a task run finishes
- **THEN** pass or fail is determined by automated checks and recorded with the configuration used

### Requirement: Channel configurations are comparable
The harness SHALL run every task under each of these configurations: today's docs without guidance (baseline), published Markdown pages with the latest-only page index, docs unpacked on disk with an instruction block index, the same plus a stdio search tool, and the same plus skills.

#### Scenario: Same tasks, different channels
- **WHEN** a full evaluation is run
- **THEN** each task has a result for every configuration, and results are reported side by side with pass rate and token usage

### Requirement: Baseline before channels
A baseline result for the baseline configuration SHALL be captured and recorded in the repository before the instruction block, skills or any package work is considered complete.

#### Scenario: Baseline recorded
- **WHEN** the baseline is run
- **THEN** a dated result file is stored in the repository

### Requirement: Package decision rule
The repository SHALL record the decision rule: if published Markdown performs about as well as docs on disk, no package is built; if docs on disk is at least as good as adding a search tool, the docs-on-disk package is chosen; if the search tool is clearly better on search-heavy tasks, an MCP is chosen, as part of the docs package when offline use matters.

#### Scenario: Decision documented
- **WHEN** an evaluation run completes
- **THEN** a decision note referencing that run states which outcome applies

### Requirement: Harness stays unpublished and outside the release set
The evaluation harness SHALL NOT be located under the code workspace's package directory and SHALL NOT be published.

#### Scenario: Release check unaffected
- **WHEN** the release job enumerates workspace packages
- **THEN** the harness is not among them
