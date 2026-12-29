# Tasks

## 1. Release trigger

- [x] 1.1 In `code-npm_node-publish-release-and-snapshot.yml`, require a `release-type/*` label for the release job on merge, removing the `skip-release` check and the trunk-based fallback; verify by reading the condition against the scenarios in the spec
- [x] 1.2 Remove the default-to-minor fallbacks that can no longer run; verify `actionlint` reports no new problem and `workflow_dispatch` still sets the version from its input
- [x] 1.3 Remove the `skip-release` checks from `docouture-release.yml` and `docouture-release-preview.yml`, including comments; verify a `docs/release` merge without `release-type/*` still releases the docs and one with it still waits for the code release
- [x] 1.4 Update the `skip-release` footer in `code-release_preview.yml` to say the label decides the release; verify the text matches the new behavior
- [x] 1.5 Update `.github/workflows/docs/code-npm_node-publish-release-and-snapshot.md` and `code-release_preview.md`; verify they describe the new condition

## 2. Linked-issue rule

- [x] 2.1 Remove the `skip-release` bypass from `changelog-from-prs.mjs` and make the pull request report depend on the `release-type/*` label; update the tests to cover the spec scenarios and verify `node --test .github/scripts/changelog-from-prs.test.mjs` passes
- [x] 2.2 Update the comments in `code-changelog-check.yml` and `.github/workflows/docs/code-changelog-check.md`, keeping the `labeled`/`unlabeled` triggers because the report depends on labels
- [x] 2.3 Update `CONTRIBUTING.md`: releases are explicit, every pull request links an issue, chores use an `internal` issue; verify the label list has no `skip-release`

## 3. Rollout

- [x] 3.1 Verify `grep -rn "skip-release" .github CONTRIBUTING.md` returns nothing
- [ ] 3.2 Confirm the workflows are not overwritten by an organization template sync
- [x] 3.3 Merge with the `skip-release` label and a linked `internal` issue; verify the release job is skipped
- [x] 3.4 Delete the `skip-release` label on GitHub; verify `gh label list` no longer shows it
