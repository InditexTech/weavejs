# Spec Delta

## Purpose

Defines the AI-assisted Quickstart: the three steps a user follows and what they end up with, so a person with a coding agent reaches a running local Standalone canvas without Azure or a backend.

## ADDED Requirements

### Requirement: Three-step Quickstart
The Quickstart page SHALL present, in order, adding the Weave.js MCP, installing the skills, and sending one prompt, and SHALL give a path for readers without an agent. It SHALL state the prerequisites, including the Node.js version the skills CLI needs.

#### Scenario: Reader with an agent
- **WHEN** a user follows the three steps in an empty repository
- **THEN** the agent produces a running local Standalone canvas

#### Scenario: Reader without an agent
- **WHEN** a user has no coding agent
- **THEN** the page shows the same steps by hand

### Requirement: Result of the Quickstart
The produced app SHALL be a browser app on the Standalone store with select, rectangle and text tools, zoom and pan, using the Weave.js versions and peer pins the SDK requires. It SHALL need no backend and no cloud service. State SHALL be in memory only and the page SHALL say so.

#### Scenario: Draw and type
- **WHEN** the user opens the running app
- **THEN** they can draw a rectangle, type text, zoom and pan

#### Scenario: Persistence limit
- **WHEN** the user refreshes the page
- **THEN** the canvas is empty and the page documents this limit

### Requirement: Skill behavior
The `weave-quickstart` skill SHALL require a clean repository, scaffold the app into `./<app-name>`, use the exact pins and the minimal registration set from the guide, and never create the project from a generic framework template whose defaults break the pins. It SHALL use the MCP tools when registered and otherwise read the published Markdown pages of the version. It SHALL NOT install, register or launch the MCP and SHALL tell the user where the docs explain adding it.

#### Scenario: Non-clean repository
- **WHEN** the repository already has a `package.json` or `src/`
- **THEN** the skill stops and points to the existing-project documentation

#### Scenario: MCP not registered
- **WHEN** the MCP tools are not available
- **THEN** the skill continues from the published Markdown pages and tells the user how to add the MCP

### Requirement: Project guidance written by the skill
The skill SHALL write a short AGENTS.md block (version, how to get documentation through the MCP or the published index, where the skills are installed) and a CLAUDE.md pointer, merging with existing files and never overwriting README or unrelated content.

#### Scenario: Existing AGENTS.md
- **WHEN** an AGENTS.md already exists
- **THEN** only the managed block is added or replaced

### Requirement: Guide code is checked
The code shown in the Quickstart SHALL live in one file included by the page and SHALL be type-checked in CI against the workspace packages. No example app SHALL be bundled in a skill or mirrored.

#### Scenario: SDK change breaks the snippet
- **WHEN** a pull request changes an API that the Quickstart code uses
- **THEN** the CI type-check fails

### Requirement: Version-pinned commands and release ordering
Versioned docs SHALL print the install and MCP commands pinned to their own version. The Quickstart SHALL NOT be advertised as working for a version until that version's npm packages and docs are published.

#### Scenario: Versioned page
- **WHEN** a user reads the 5.13.0 docs
- **THEN** every command pins 5.13.0
