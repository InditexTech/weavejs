# Proposal

## Why

The repository runs as trunk-based, so every merged pull request that touches the code releases a minor version unless a maintainer remembers to add `skip-release`. Skipping is the normal case (34 of the last 40 merged pull requests), and forgetting the label publishes a release nobody asked for.

## What Changes

- **BREAKING** (contributor workflow): merging a pull request publishes a release only when the pull request has a `release-type/*` label. Without one, nothing is released and its changelog entries wait for the next release.
- **BREAKING** (contributor workflow): the `skip-release` label is removed. It no longer stops a release and no longer waives the linked-issue rule.
- Every pull request must be linked to an issue. Dependabot stays exempt. Work that needs no changelog entry links an issue labelled `internal` or `kind/internal`.
- The changelog report on a pull request says whether merging it releases, or whether its entries wait for the next release.
- The manual release (`workflow_dispatch`) is unchanged.

## Capabilities

### New Capabilities

- `release/explicit-release`: when a merge publishes a release, and which pull requests must be linked to an issue.

### Modified Capabilities

None.

## Impact

- `.github/workflows/code-npm_node-publish-release-and-snapshot.yml`, `code-release_preview.yml`, `code-changelog-check.yml`
- `.github/workflows/docouture-release.yml`, `docouture-release-preview.yml`: remove the `skip-release` checks
- `.github/scripts/changelog-from-prs.mjs` and its test
- `CONTRIBUTING.md`, `.github/workflows/docs/*.md`
- The `skip-release` label on GitHub, deleted by hand after the merge
- No package code, public API or published artifact changes
