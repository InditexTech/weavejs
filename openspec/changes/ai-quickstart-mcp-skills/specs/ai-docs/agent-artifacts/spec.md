# Spec Delta

## Purpose

Aligns the agent artifacts requirements with what the docouture 1.5.0 extensions publish, replacing the local extension this site used before.

## ADDED Requirements

### Requirement: Markdown rendition of every page
For every published documentation version, the site SHALL publish a Markdown rendition of each documentation page under that version's `_agent/pages/` path, mirroring the page's module and path, and containing the page's prose, tables and code blocks without site chrome.

#### Scenario: Page rendition exists
- **WHEN** a documentation page exists in a published version
- **THEN** a Markdown file for it is published under that version's `_agent/pages/<module>/<page-path>.md`, and its title and source URL appear at the top

#### Scenario: Code is preserved with language
- **WHEN** a page contains a code block that declares a source language
- **THEN** the Markdown rendition contains that block as a fenced block carrying the same language

### Requirement: Page manifest with optional kind
For every published version the site SHALL publish a manifest listing every page with: stable id, title, description, module, URL, Markdown URL, and any declared `kind`, `since`, `deprecated`, `replaced-by` and `symbols` metadata. A page that declares no kind SHALL still be listed, with no kind.

#### Scenario: Deprecated page flagged
- **WHEN** a page declares itself deprecated and names a replacement
- **THEN** its manifest entry marks it deprecated and carries the URL of the replacing page

#### Scenario: Undeclared metadata
- **WHEN** a page declares none of the optional metadata
- **THEN** its manifest entry is still present and the optional fields are unset rather than invented

#### Scenario: Release notes are identifiable
- **WHEN** a page is a release-notes page
- **THEN** its id starts with `main:release-notes/` so consumers can exclude it from general lookups

## MODIFIED Requirements

### Requirement: Version index
The site SHALL publish a version index at the site root listing every published version of the documented component with its URL, manifest URL and `llms.txt` URL, identifying which one is the latest and which are prereleases.

#### Scenario: Latest identified
- **WHEN** a consumer reads the version index of a site with at least one stable release
- **THEN** exactly one version is marked latest, it is a stable release, and the prerelease channel is marked as prerelease

#### Scenario: No stable release yet
- **WHEN** a site has no stable release (a fresh site or a local build)
- **THEN** the prerelease channel is the only version, it is marked as prerelease, and consumers treat it as a local build

### Requirement: Page metadata authoring
Documentation authors SHALL be able to declare `kind`, `since`, `deprecated`, `replaced-by` and `symbols` on any page using page attributes. The build SHALL report an error for an unknown kind, a malformed `since` or a replacement that does not resolve. Pages whose title says "(deprecated)" SHOULD declare the deprecated metadata explicitly.

#### Scenario: Invalid kind
- **WHEN** a page declares a kind outside the allowed set
- **THEN** the documentation build reports an error naming the page and the allowed kinds

## REMOVED Requirements

### Requirement: Per-page Markdown
**Reason**: The published extension also renders the landing page, so the exclusion no longer holds; the requirement is restated as "Markdown rendition of every page".
**Migration**: None for consumers; the landing page rendition is simply one more page.

### Requirement: Page manifest
**Reason**: Pages without a declared kind are no longer given a default kind; restated as "Page manifest with optional kind", where release notes are identified by id.
**Migration**: Consumers identify release notes by the `main:release-notes/` id prefix instead of the kind.

### Requirement: Agent index within a size budget
**Reason**: The per-version `llms.txt` that docouture publishes lists the pages of one version grouped by module, which is the index agents need, and it is maintained upstream.
**Migration**: Consumers read `<version>/llms.txt` instead of `/_agent/index.md`.
