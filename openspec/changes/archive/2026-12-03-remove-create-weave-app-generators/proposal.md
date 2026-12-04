# Proposal

## Why

`create-weave-frontend-app` and `create-weave-backend-app` generate a copy of the showcase apps. The copy drifts from the SDK and from `weavejs-frontend` / `weavejs-backend` (the generator still emits Next.js while the showcase is on TanStack Start), and the generated apps fail today (#1257, #1261). Each generator also carries its own dependency bookkeeping, a second place to update on every release.

Release 5.13.0 shipped the AI-first Quickstart (Docs MCP, skills, `add-to-existing-app`), and the showcase repos are the working, CI-built examples. The generators are now redundant. Tracked in #1316 (PR #1319).

## What Changes

- Delete `code/packages/create-frontend-app` and `code/packages/create-backend-app`.
- Clean every reference to them: `REUSE.toml`, `code/sonar-project.properties`, `code/.eslintignore`, `.github/codeql/codeql-config.yml`, `.github/copilot-instructions.md`, `CONTRIBUTING.md`, and `code/package-lock.json` (regenerated against the public registry).
- Delete the orphaned `quickstart-app` docs demo (`docs/demos/src/demos/quickstart-app/`, its `registry.ts` and `pages.json` entries) and its `AGENTS.md` ledger row. It was sourced from the generator and the Quickstart no longer shows it.
- Docs: replace the `create-weave-backend-app` mention in `server-side-rendering.adoc` with a link to the `weavejs-backend` worker, and add a showcase pointer ("see working examples in `weavejs-frontend` and `weavejs-backend`; an agent can be pointed at them") to `quickstart.adoc`, `build/index.adoc`, `build/server-side-rendering.adoc`, `build/stores/index.adoc`, `build/stores/websockets-store.adoc` and the home pages (`index.adoc`, `index-2-cols.adoc`).
- **BREAKING** (for users of the CLIs): the two npm packages are no longer published. Deprecation of published versions (`npm deprecate`) is done manually by the maintainer, outside this change.

Non-goals: no release or release-notes page now (the removal ships with the next release); no CI job building the showcase repos against the latest SDK; no `code/CHANGELOG.md` edit (#1316 is labelled `internal`); archived openspec changes and `docs/evals/results` are left as history.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. No spec-level behavior changes: this is a package removal plus docs. The change sets `skip_specs: true`.

## Impact

- Monorepo: two workspace packages removed (workspaces use the `packages/*` glob, so no workspace or Nx config edit). Lockfile regenerated.
- Tooling config: REUSE, Sonar, ESLint ignore, CodeQL.
- Docs site: seven pages touched, one demo removed.
- npm: `create-weave-frontend-app` and `create-weave-backend-app` stop receiving versions; deprecation handled by the maintainer.
