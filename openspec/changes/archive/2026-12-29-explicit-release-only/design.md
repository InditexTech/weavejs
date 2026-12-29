# Design

## Context

The publish workflow releases on merge when there is no `skip-release` label and either a `release-type/*` label exists or `vars.DEVELOPMENT_FLOW` is `trunk-based-development`, which it is here. `skip-release` also bypasses the linked-issue rule in `changelog-from-prs.mjs`. See proposal.md for the motivation.

## Goals / Non-Goals

**Goals:**
- One signal decides a release on merge: the `release-type/*` label.
- No trace of `skip-release` in workflows, script or docs.

**Non-Goals:**
- Changing how the version is computed, published or tagged.
- Triggering releases from pushed git tags.
- Changing snapshot publishing or the manual release.
- Changing `DEVELOPMENT_FLOW`.

## Decisions

**Change the release condition, not the repository variable.** Setting `DEVELOPMENT_FLOW` to another value would also require labels, but it changes the merge strategy advice in the preview and enables the develop sync steps, including a failure comment when no `develop` branch exists.

**Remove the default-to-minor fallbacks.** With a label required, the steps that assume `release-type/minor` for an unlabelled pull request can never run.

**No replacement waiver label.** A second label such as `no-issue` would keep a second rule to remember. An issue labelled `internal` already gives "linked, but no entry". The alternative is cheaper for one-off chores, and was rejected.

**Edit the docouture workflows too.** Their `skip-release` checks would be harmless once the label is gone, but they would describe a label that does not exist. A later `docouture upgrade` may bring them back; that is harmless.

**Keep the release preview comments as they are.** The "no release" comment stays limited to non trunk-based flows, so unlabelled pull requests get no comment on every push. The changelog report already states that nothing is released.

## Risks / Trade-offs

- [A release is forgotten and changes pile up] -> the manual release publishes them at any time.
- [Open pull requests that relied on `skip-release` fail the check] -> link an issue to them after the merge.
- [The pull request that makes this change releases itself] -> label it `skip-release` while the old rule may still apply, and link an `internal` issue.
- [The workflows are synced from an organization template and get overwritten] -> confirm with the maintainers before merging.

## Migration Plan

1. Merge the change with `skip-release` and a linked `internal` issue.
2. Check that the publish run for that merge skipped the release job.
3. Delete the `skip-release` label on GitHub.

Rollback: revert the commit and recreate the label.
