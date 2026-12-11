# Proposal

## Why

Testing an unreleased Weave.js build in weavejs-frontend or weavejs-backend means publishing it somewhere they can install it from. Today that is manual and risky. `publish:snapshot` runs `npm publish --tag next --access public` with no registry, so it follows whatever npm config is merged on the maintainer's machine. `code/.npmrc` (gitignored) can hold a live registry.npmjs.org token, and `~/.npmrc` can too, so a "local test" can publish a snapshot to public npm. The packages also pin each other at an exact version, so publishing one package breaks the install, `bump:snapshot` rewrites every manifest and the lockfile, and Nx can serve a cached result instead of publishing (#1229). Tracked in InditexTech/weavejs#1334; consumer side in InditexTech/weavejs-frontend#243 and InditexTech/weavejs-backend#213.

## What Changes

- Add `npm run publish:local` in `code/`, backed by `code/scripts/publish-local.mjs`. It builds and publishes every non-private package to a local Verdaccio at `http://localhost:4873/`, and can only ever target that host. (#1334 calls it `publish:verdaccio`; the name is changed to stress that it is local only, and the issue is updated to match.)
- Add `npm run local:up`, `local:down` and `local:clean` in `code/`, backed by `code/scripts/local-registry.mjs`: start the registry from the existing `docker-compose.yml`, stop it, and unpublish the snapshot versions this tooling published. `publish:local` starts the registry itself when it is down and Docker is available.
- Isolate every npm call from the machine's configuration: a temporary npmrc that only knows Verdaccio (dummy token), `NPM_CONFIG_USERCONFIG` and `NPM_CONFIG_GLOBALCONFIG`, explicit `--registry` and `--@inditextech:registry` flags (which also outrank the project `code/.npmrc`), and an assertion, run from the publish working directory, that both registries resolve to `http://localhost:4873/`. Abort before publishing otherwise.
- Refuse to run when any `packages/*/package.json` or `package-lock.json` has uncommitted changes.
- Use a unique version `<current>.<epoch>`, bump every package and its internal dependencies, publish in dependency order with `--tag snapshot` directly through npm (no Nx), and restore only the manifests the script changed, also on failure or signal. The lockfile is never touched.
- Verify each published package with `npm view <pkg>@<version>` against Verdaccio and print the version, plus a ready-to-paste block to consume it and a block to revert the consumer to released versions.
- Document start, publish, consume, revert and clean up in `CONTRIBUTING.md` and `AGENTS.md`, with a warning against running `publish:snapshot` or `npm publish` directly for local testing.

Not changing: `publish:snapshot` (CI keeps using it), `bump:snapshot`, `release:perform`, the Nx targets, `code/.npmrc` and `~/.npmrc` (never read or edited), the lockfile, the Verdaccio server config, and the published package contents. `verdaccio.setup.js` and the `verdaccio:setup` script are left alone.

Non-breaking: tooling only, no package or API change.

## Capabilities

### New Capabilities
- `local-registry/publish`: publishing the monorepo packages to a local Verdaccio in isolation from machine npm configuration, with unique versions, restore of touched files, verification, and the commands to start, stop and clean the registry.

### Modified Capabilities
<!-- None: no existing spec covers publishing or the local registry. -->

## Impact

- `code/package.json`: new scripts `publish:local`, `local:up`, `local:down`, `local:clean`.
- `code/scripts/publish-local.mjs`, `code/scripts/local-registry.mjs` and a shared helper under `code/scripts/lib/` (new), plus node tests for the pure parts.
- `CONTRIBUTING.md` and `AGENTS.md`: documentation of the flow and the warning.
- No dependency changes, no lockfile change, no SDK or docs-site change. The issue is labelled `internal`, so no changelog entry; the PR must close #1334 with `Closes #1334`, and `code/CHANGELOG.md` is not edited.
