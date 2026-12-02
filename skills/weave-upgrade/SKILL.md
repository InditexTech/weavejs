---
name: weave-upgrade
description: Upgrade a project between Weave.js versions. Use when asked to move to a newer version or to check what a release changes.
---

# Upgrade between Weave.js versions

## Find the versions

1. Read the installed version from the lockfile. All `@inditextech/weave-*` packages are released with the same version: they must be upgraded together.
2. Read the published versions: `https://inditextech.github.io/weavejs/_agent/versions.json`. The target is `components.ROOT.latest` unless the user names another. Never target `prerelease`.

## Read what changed

1. For every version after the installed one up to the target, read its release notes: `<version>/_agent/pages/main/release-notes/<version>.md`. Not every version has a page; the changelog page (`main/changelog`) lists all of them.
2. List what is deprecated in the target version: pages with `"deprecated": true` in `<version>/_agent/manifest.json`, with `replacedBy` when it names a replacement.
3. Search the project for the `symbols` of each deprecated page. Where the manifest names no replacement, say so and ask rather than guessing one.

## Upgrade

1. Check the peer dependencies of the target version (`npm view @inditextech/weave-sdk@<version> peerDependencies`) and meet them.
2. Upgrade every `@inditextech/weave-*` package to the target in one change, with the package manager the project uses.
3. Run the type-check, then the tests. Fix what the compiler reports using the documentation for the target version, not memory.
4. Apply the renames and replacements found above.

## Report

Summarize for the user: from and to versions, the release-note items that affect this project, what you changed, what is deprecated but still used, and what you could not verify. Link the pages you relied on.
