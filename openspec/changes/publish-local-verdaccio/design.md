# Design

## Context

`code/` is an npm workspace of 9 packages, all at `5.14.0-SNAPSHOT`, with exact-version internal dependencies (`types` is depended on by every other package, `sdk` by 6). `publish:snapshot` runs per package through Nx with `npm publish --tag next --access public`. `code/docker-compose.yml` already defines a `verdaccio` container on port 4873 with config in `code/verdaccio/config/` (`publish: $all`, proxy to npmjs for everything else), so no credentials are needed. `code/.npmrc` is gitignored and can contain a live registry.npmjs.org token with `always-auth=true`. See proposal.md for motivation (#1334).

npm precedence is CLI flags and `NPM_CONFIG_*` env, then the project `.npmrc` (cwd), then user, then global. Overriding user and global config is therefore not enough: the project file still applies.

## Goals / Non-Goals

**Goals:**
- Make reaching a non-local registry impossible, not merely unlikely, and prove it with a check before the first publish.
- Leave the working tree byte-identical after every run.
- One command for the common path; a clear way back to released versions.

**Non-Goals:**
- Replacing `publish:snapshot`, the release workflow or Nx targets.
- Managing the Verdaccio server config or users.
- Editing consumer repositories (only printing instructions for them).
- Supporting a remote or non-default Verdaccio address.

## Decisions

**1. Local-only by construction: three layers plus an assertion.** Temp npmrc containing only the Verdaccio registry, the `@inditextech` scope registry and a dummy `_authToken`, passed via `NPM_CONFIG_USERCONFIG` and `NPM_CONFIG_GLOBALCONFIG`; `--registry` and `--@inditextech:registry` flags on every npm call (flags outrank the project `.npmrc`); then, from the same cwd the publish will use, `npm config get registry` and `npm config get @inditextech:registry` must both equal `http://localhost:4873/` or the script aborts. Alternatives: copy each package to a temp dir so no project `.npmrc` applies (strictest, but breaks `files`/lifecycle assumptions and complicates restore) or temporarily rename `code/.npmrc` (touches a user file, unsafe on crash). The registry address is a constant, not an option or env var, so it cannot be redirected.

**2. Direct npm in dependency order, not Nx.** The script reads the workspace manifests, orders packages topologically by internal dependencies (`types` first), and runs `npm publish --tag snapshot` from each package directory. This bypasses the Nx cache by construction (#1229) and needs no `nx release`. Alternatives: `nx run-many` with a new target (reintroduces caching and config inheritance) or `npm publish --workspaces` (no guaranteed order, harder error reporting).

**3. Version and manifest rewriting by plain JSON edit.** New version is `<current>.<epoch>` (for `5.14.0-SNAPSHOT` that is `5.14.0-SNAPSHOT.1765432100`), applied to `version` and to every dependency, devDependency and peerDependency entry that names a workspace package. The original file contents are held in memory and written back in `finally`; SIGINT and SIGTERM handlers run the same restore. The lockfile is never read for writing. Alternatives: `npm version` (writes the lockfile) or `nx release version` (what `bump:snapshot` does, touches lockfile and runs `npm ci`). Prerelease ordering means `^5.14.0-SNAPSHOT` ranges do not match the snapshot, so consumers pin the exact version; the printed block does this.

**4. Clean-tree guard instead of stash.** `git status --porcelain -- packages/*/package.json package-lock.json` must be empty. This keeps restore trivial and makes `git checkout -- code/packages/*/package.json` a safe manual fallback after a SIGKILL. Alternative: back up to a temp dir and restore always (hides a user's own edits being overwritten).

**5. Registry lifecycle from the existing compose file.** `local:up` runs `docker compose up -d verdaccio` (creates if missing, starts if stopped) and polls `/-/ping`; `publish:local` calls the same step when the ping fails and Docker is available, otherwise prints the hint. `local:down` runs `docker compose stop verdaccio`. `local:clean` unpublishes through the same isolated npm config, only for workspace package names and versions matching `<version>.<epoch>`. Alternative: wiping `verdaccio/storage` (simple but also drops the proxy cache and anything else stored). A prompt before starting Docker is avoided so the command works non-interactively.

**6. Verification by exact version.** After publishing, `npm view <pkg>@<version> version` through the isolated config must return exactly the published version for every package; a miss fails the run. Exact comparison matters because Verdaccio can answer from its uplink for ranges.

**7. Build guard.** `npm run build` runs unless `--skip-build`; with it, each package's build output directory (from its `files`/`main` fields) must exist, else abort naming the package.

**8. Structure.** `scripts/lib/isolated-npm.mjs` (temp config, env, flags, assertion, version and ordering helpers), `scripts/publish-local.mjs` (flow), `scripts/local-registry.mjs` (`up|down|clean`). Pure helpers (version, ordering, manifest rewrite, config assertion) are unit-tested with `node --test`; the end-to-end behavior is checked against a real Verdaccio.

## Risks / Trade-offs

- [A new npm config source is missed by the isolation] → the assertion runs from the publish cwd and aborts; the acceptance test plants hostile files in `~` and `code/`.
- [Process killed hard, manifests left modified] → clean-tree guard makes the manual restore a single `git checkout`; documented.
- [Consumer commits a lockfile with `localhost:4873` URLs, breaking CI] → printed revert block includes `grep -c localhost package-lock.json` which must print 0; documented in CONTRIBUTING.md.
- [Wrong package set unpublished by `local:clean`] → restricted to workspace names and the `<version>.<epoch>` pattern, local registry only.
- [Anonymous publish accepted by Verdaccio hides auth misconfiguration] → dummy token is intentional; nothing here is authenticated against a real registry.
- [Dependency order drifts as packages are added] → computed from manifests, not hard-coded.

## Migration Plan

Additive. No rollback beyond deleting the scripts and package.json entries. `publish:snapshot` is untouched, and CI is unaffected.
