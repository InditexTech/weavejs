# Spec Delta

## Purpose

Defines when agent evals run, how they are run and documented, and what cheap checks run on every pull request, so evidence about the agent channels stays current without running paid, noisy tasks on every change.

## ADDED Requirements

### Requirement: Agent task evals are run manually
Evals that call a model SHALL be run manually by a maintainer, SHALL record the model and configuration with each result, and SHALL be documented with the commands, expected cost and how to read the spread between repeats.

#### Scenario: Documented run
- **WHEN** a maintainer reads the evals README
- **THEN** it explains how to run a configuration, what it costs and when a result counts as a regression

### Requirement: Agents propose evals on the right issues
The repository guidance for agents SHALL say when to propose an eval run and that an agent proposes it, with a cost estimate and the exact command, and never runs it without the user's confirmation. The triggers SHALL be: a change to the quickstart, a skill, the MCP, the project guidance block or the agent artifacts; a non-trivial user-facing API addition, change or deprecation; release preparation; and rewriting a guide that answers common questions. Typo, styling, demo, refactor and dependency changes SHALL be excluded.

#### Scenario: Skill change
- **WHEN** an agent works on an issue that changes a skill
- **THEN** it proposes running the affected tasks and waits for confirmation

#### Scenario: Typo fix
- **WHEN** an agent works on a typo issue
- **THEN** it does not propose an eval run

### Requirement: From-scratch and MCP coverage
The task set SHALL include from-scratch quickstart tasks graded by build and run checks, one workflow task per skill that fails without that skill, and a configuration that registers the MCP, so MCP and no-MCP can be compared on the same tasks. The Quickstart SHALL document setup for OpenCode, Claude Code, Codex and GitHub Copilot CLI, and SHALL be accepted only after an agent completes it from an empty directory on OpenCode, with and without the MCP.

#### Scenario: Acceptance
- **WHEN** an agent on OpenCode follows the Quickstart from an empty directory, with and without the MCP
- **THEN** it produces an app whose build passes and in which a rectangle can be drawn, and the results are recorded

### Requirement: MCP decision is recorded as an override
The decision note SHALL state that the MCP is built by product decision although the earlier decision rule found no pass-rate gain, and SHALL record the measured token and pass-rate difference once the MCP configuration has been run.

#### Scenario: Decision note
- **WHEN** the MCP configuration results exist
- **THEN** the note lists pass rate, tokens and cost with and without the MCP

### Requirement: Cheap checks run on every pull request
A dedicated workflow SHALL run, on pull requests touching docs, skills or the quickstart code, the docs extension tests, the retrieval check against its floor, the repository references check, the skills validator and the guide type-check. It SHALL NOT call a model.

#### Scenario: Retrieval regression
- **WHEN** a docs change drops retrieval hit@3 below the floor
- **THEN** the workflow fails
