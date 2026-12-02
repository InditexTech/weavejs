# ai-docs/agent-instructions Specification

## Purpose
Defines what a coding agent finds on first contact with a Weave.js package or docs site: a consumer-facing package README and a docs page explaining the agent channels, so agents prefer retrieval over stale memory. Project guidance blocks, skills and the MCP are specified by the `ai-quickstart-mcp-skills` change.

## Requirements

### Requirement: Consumer-facing package README
The SDK package README SHALL describe what the package is, how to install it, a minimal usage example, and where to find documentation (site, Markdown artifacts, agent guidance), and SHALL NOT consist of monorepo build instructions; the package SHALL declare discovery keywords.

#### Scenario: README content
- **WHEN** a reader opens the published package README
- **THEN** it contains install, minimal usage and documentation links, and no monorepo build steps

### Requirement: "Use Weave.js with AI" page
The documentation site SHALL include a page explaining the available agent channels (published Markdown and page index, the docs MCP, skills), how to enable them in a project, and the version-matching rule.

#### Scenario: Page discoverable
- **WHEN** a reader browses the navigation
- **THEN** the page is reachable from it and has a ledger entry in the repository's documentation-state ledger

### Requirement: Repository agent guidance resolves
Every file path referenced from the repository's root `AGENTS.md` SHALL exist.

#### Scenario: No dangling references
- **WHEN** each path referenced from `AGENTS.md` is checked
- **THEN** all of them resolve to existing files or directories
