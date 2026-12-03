# Spec Delta

## Purpose

Defines the local Weave.js docs MCP server: what it serves, how it picks the documentation version, how a user installs it and how it is released, so an agent gets version-correct docs and signatures without hosting or telemetry.

## ADDED Requirements

### Requirement: Local stdio server, tools only
The package `@inditextech/weave-mcp` SHALL run as a local stdio MCP server and SHALL expose tools only: searching the docs, fetching a page, looking up an exported symbol, listing deprecated symbols, fetching release notes between two versions, and listing published versions. It SHALL NOT require network services operated by the project beyond the public docs site, and SHALL NOT collect telemetry.

#### Scenario: Tools are listed
- **WHEN** an MCP client connects over stdio
- **THEN** the server lists the search, page, symbol, deprecated, release-notes and versions tools with descriptions an agent can act on

#### Scenario: No telemetry
- **WHEN** the server runs
- **THEN** it makes no requests other than fetching documentation files from the published docs site

### Requirement: Version resolution
The server SHALL serve documentation for the Weave.js version the project uses, resolved from the project's lockfile or installed `@inditextech/weave-sdk`. With no Weave.js installed it SHALL serve the version it was released with. When the resolved version has no published documentation it SHALL serve the latest stable version and say so in every response.

#### Scenario: Project has Weave.js installed
- **WHEN** the working directory has a lockfile that pins `@inditextech/weave-sdk` 5.12.0
- **THEN** every tool answers from the 5.12.0 documentation

#### Scenario: Clean repository
- **WHEN** no Weave.js package is installed
- **THEN** the server answers from the documentation of the version in its own package version

#### Scenario: Documentation not published yet
- **WHEN** the resolved version has no published documentation
- **THEN** responses come from the latest stable version and state the fallback

### Requirement: Docs and signatures come from the published agent artifacts and the local types
The server SHALL read pages, chunks, the manifest and the version list from the published `_agent/` files of the docs site and cache them locally per version. For symbol lookups it SHALL prefer the exported declaration in the project's installed `.d.ts` and add the docs page that documents the symbol.

#### Scenario: Cached after first use
- **WHEN** a version's artifacts were already fetched
- **THEN** later calls for that version do not refetch them

#### Scenario: Symbol lookup
- **WHEN** an agent asks for `WeaveRectangleToolAction`
- **THEN** the response contains its declaration from the installed types and the page that documents it

#### Scenario: Deprecated symbols
- **WHEN** an agent lists deprecated symbols
- **THEN** the response contains each deprecated page with its replacement when the manifest names one

### Requirement: Installed by the user, never by a skill
The documentation SHALL describe how a user adds the server to each supported agent and SHALL provide a prompt that asks the user's own AI agent to add it. No skill SHALL install, register or launch the server.

#### Scenario: Setup instructions per agent
- **WHEN** a user reads the Weave.js MCP page
- **THEN** it shows the setup for each supported agent, taken from that agent's own documentation, pinned to a version, plus the "ask your AI" prompt

#### Scenario: Project-level configuration
- **WHEN** the page recommends where to put the configuration
- **THEN** it recommends project-level configuration so the server can read the project's lockfile and types

### Requirement: Released with the other packages
The package SHALL be versioned and released together with the other Weave.js packages, and its first publish SHALL be documented as requiring the `NPM_TOKEN` secret.

#### Scenario: Release job
- **WHEN** a release runs
- **THEN** the package is built, verified and published in the same run as the other packages
