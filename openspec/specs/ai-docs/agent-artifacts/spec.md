# ai-docs/agent-artifacts Specification

## Purpose
Defines the agent-consumable artifacts the Weave.js documentation site publishes alongside its HTML, so coding agents can get small, version-correct, code-complete documentation without scraping rendered pages.

## Requirements

### Requirement: Per-page Markdown
For every published documentation version, the site SHALL publish a Markdown rendition of each documentation page under that version's `_agent/pages/` path, mirroring the page's module and path, and containing the page's prose, tables and code blocks without site chrome. The landing page SHALL be excluded.

#### Scenario: Page rendition exists
- **WHEN** a documentation page exists in a published version
- **THEN** a Markdown file for it is published under that version's `_agent/pages/<module>/<page-path>.md`, and its title and source URL appear at the top

#### Scenario: Code is preserved with language
- **WHEN** a page contains a code block that declares a source language
- **THEN** the Markdown rendition contains that block as a fenced block carrying the same language

#### Scenario: Landing page excluded
- **WHEN** artifacts are generated
- **THEN** no Markdown rendition is published for the landing page

### Requirement: Section chunks with code
For every published version the site SHALL publish a chunk file in which each record is one heading-delimited section of one page, including its code blocks, and carrying page title, section heading, ancestor headings, module, page URL with section anchor, and plain Markdown content.

#### Scenario: Code is searchable
- **WHEN** a section contains a code block
- **THEN** the corresponding chunk's content includes that code

#### Scenario: Chunk addresses its source
- **WHEN** a consumer reads a chunk
- **THEN** it can navigate to the exact section of the published page from the chunk's URL

### Requirement: Page manifest
For every published version the site SHALL publish a manifest listing every page with: stable id, title, description, module, URL, Markdown path, kind, and any declared `since`, `deprecated`, `replaced-by` and `symbols` metadata. Pages without a declared kind SHALL still be listed with a default kind derived from their module.

#### Scenario: Deprecated page flagged
- **WHEN** a page declares itself deprecated and names a replacement
- **THEN** its manifest entry marks it deprecated and carries the replacement identifier

#### Scenario: Undeclared metadata
- **WHEN** a page declares none of the optional metadata
- **THEN** its manifest entry is still present and the optional fields are absent rather than invented

#### Scenario: Release notes are distinguishable
- **WHEN** a page is a release-notes page
- **THEN** its manifest kind identifies it as release notes so consumers can exclude it from general lookups

### Requirement: Version index
The site SHALL publish a version index at the site root listing every published version with its URL prefix, identifying which one is the latest stable release (when one exists) and which are prereleases.

#### Scenario: Latest identified
- **WHEN** a consumer reads the version index of a site with at least one stable release
- **THEN** exactly one version is marked as latest stable, and the prerelease channel is marked as prerelease

#### Scenario: No stable release yet
- **WHEN** a site has no stable release (a fresh site or a local build)
- **THEN** no version is marked latest and the prerelease channel is marked as prerelease

### Requirement: Artifacts never mix versions
Every artifact published under a version's path SHALL describe only that version, and every URL inside it SHALL point to that same version.

#### Scenario: Cross-version links
- **WHEN** a version's manifest or chunk file is inspected
- **THEN** all page URLs share that version's prefix

### Requirement: Agent index within a size budget
The site SHALL publish an agent-oriented page index for the latest stable version whose size does not exceed 40 KB, listing page title, URL and description grouped by module, and SHALL NOT include other versions.

#### Scenario: Budget enforced in the build
- **WHEN** the generated index exceeds the size budget
- **THEN** the documentation build fails with a message naming the budget and the actual size

### Requirement: Existing site outputs unaffected
Publishing the agent artifacts SHALL NOT change the URLs, content or behavior of existing HTML pages, the on-site search index or the existing `llms.txt` files.

#### Scenario: Search index unchanged
- **WHEN** the agent artifacts are enabled
- **THEN** the on-site search index content is identical to what it would be without them

### Requirement: Page metadata authoring
Documentation authors SHALL be able to declare `kind`, `since`, `deprecated`, `replaced-by` and `symbols` on any page using page attributes, and pages already marked "(deprecated)" in their title SHALL declare the deprecated metadata explicitly.

#### Scenario: Invalid kind
- **WHEN** a page declares a kind outside the documented set
- **THEN** the documentation build reports an error naming the page and the allowed kinds
