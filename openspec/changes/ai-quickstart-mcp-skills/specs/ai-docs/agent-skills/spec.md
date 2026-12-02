# Spec Delta

## Purpose

Defines where Weave.js agent skills live, how users get them, how they are validated and which ones exist, so skills stay workflow-only, version-independent of npm and easy to find.

## ADDED Requirements

### Requirement: Skills live in a root directory and are not published to npm
Weave.js skills SHALL live under a root `skills/` directory and SHALL be distributed from git through the skills CLI, pinned to a release tag. They SHALL NOT be included in any published npm package.

#### Scenario: Install from a tag
- **WHEN** a user runs the documented install command for a release tag
- **THEN** the skills of that tag are installed

#### Scenario: No skills in the SDK tarball
- **WHEN** the SDK package is packed
- **THEN** it contains no skill files

### Requirement: One install covers every Weave.js skill
The documentation SHALL show one install command that installs all Weave.js skills by name pattern, and SHALL show how to install a single skill.

#### Scenario: Install all
- **WHEN** a user runs the documented install command with the `weave-*` pattern
- **THEN** every Weave.js skill is installed

### Requirement: Skills carry procedures, not facts
A skill SHALL describe a workflow and point to the documentation and the MCP tools for facts. A skill SHALL cite only documentation paths that exist in the built manifest.

#### Scenario: Citation check
- **WHEN** the skills check runs against a built manifest
- **THEN** it fails if a skill cites a documentation path that the manifest does not contain

#### Scenario: Frontmatter validity
- **WHEN** the skills check runs
- **THEN** it fails for a skill whose name differs from its directory, without a description, with a description over 1,024 characters or over 500 lines

### Requirement: Initial skill set
The repository SHALL ship these skills: `weave-quickstart` (new Standalone app), `weave-custom-node`, `weave-upgrade`, `weave-debug-sync` and `weave-ssr-export`. Any further skill SHALL be added only together with an eval task that fails without it.

#### Scenario: New skill without an eval task
- **WHEN** a pull request adds a skill without an eval task
- **THEN** review rejects it per the documented rule

### Requirement: Listing shows only user-facing skills
Contributor-only skills that the project owns SHALL be marked internal, and a guard SHALL fail when the skills listing of the repository contains a skill that is neither user-facing nor internal nor on a documented allowlist of generated skills.

#### Scenario: New contributor skill
- **WHEN** a contributor skill without the internal flag appears in the listing
- **THEN** the guard fails and names it

#### Scenario: Skill folders that fail validation
- **WHEN** the listing runs
- **THEN** it reports no skipped-skill warnings caused by Weave.js directories
