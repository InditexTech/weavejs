# Tasks

## 1. Remove the packages

- [x] 1.1 Delete `code/packages/create-frontend-app` and `code/packages/create-backend-app`
- [x] 1.2 Remove their entries from `REUSE.toml` (lines 24-25)
- [x] 1.3 Remove them from `code/sonar-project.properties` (`sonar.coverage.exclusions` and `sonar.cpd.exclusions`)
- [x] 1.4 Remove the two template lines from `code/.eslintignore`
- [x] 1.5 Remove the two template paths from `.github/codeql/codeql-config.yml`
- [x] 1.6 Remove the two package lines from `.github/copilot-instructions.md` and `CONTRIBUTING.md`
- [x] 1.7 Regenerate `code/package-lock.json` with `--registry=https://registry.npmjs.org/`; confirm `grep -c jfrog code/package-lock.json` prints `0` and no `create-*-app` entries remain

## 2. Remove the quickstart-app demo

- [x] 2.1 Delete `docs/demos/src/demos/quickstart-app/`
- [x] 2.2 Remove the `quickstart-app` entries from `docs/demos/src/registry.ts` and `docs/demos/pages.json`
- [x] 2.3 Remove the `main:quickstart.adoc (demo)` row from the `AGENTS.md` ledger
- [x] 2.4 Build the demos (`docs/demos`) and confirm nothing else references `quickstart-app`

## 3. Docs: point to the showcase

- [x] 3.1 `build/server-side-rendering.adoc`: replace the `create-weave-backend-app` sentence (line ~249) with a link to the `weavejs-backend` worker (`code/src/workers/workers.ts`, `code/src/api/v1/controllers/workers/`)
- [x] 3.2 `quickstart.adoc`: add a "Next steps" bullet linking `weavejs-frontend` and `weavejs-backend`, noting an agent can be pointed at them
- [x] 3.3 `build/index.adoc`: add a "where to find examples" line
- [x] 3.4 `build/stores/index.adoc` and `build/stores/websockets-store.adoc`: note that the showcase repos use the websockets store
- [x] 3.5 `ROOT/pages/index.adoc` and `index-2-cols.adoc`: add an explicit "Examples" link to both repos
- [x] 3.6 Add or update `AGENTS.md` ledger rows for pages touched

## 4. Verify

- [x] 4.1 `docouture build` passes (no broken xrefs)
- [x] 4.2 `npm ci` and `npm run build` in `code/` pass
- [x] 4.3 `grep -rn "create-weave-\|create-frontend-app\|create-backend-app"` finds only `openspec/changes/archive`, this change and `docs/evals/results`
- [x] 4.4 PR description contains `Closes #1316`

## 5. Outside this change

- [ ] 5.1 Maintainer runs `npm deprecate` on both `create-weave-*-app` packages after merge, pointing to the showcase repos
