# Tasks

## 1. Isolated npm helpers

- [x] 1.1 Add `code/scripts/lib/isolated-npm.mjs`: temp npmrc and env/flags builder for `http://localhost:4873/`, config assertion, workspace discovery, topological ordering, version and manifest rewrite helpers. Verify with `node --test` unit tests covering ordering (`types` before `sdk`), version `<current>.<epoch>`, rewrite of internal deps only, and assertion failure on a mismatching registry.
- [x] 1.2 Test the isolation against hostile config: with a fake `~/.npmrc` (via a temp HOME) and a fake project `.npmrc` pointing at registry.npmjs.org with a token, assert the helper's resolved registry and scope registry are `http://localhost:4873/`. Verify the test passes and fails when the flags are removed.

## 2. Registry lifecycle

- [x] 2.1 Add `code/scripts/local-registry.mjs` with `up` (compose up, poll `/-/ping`), `down` (compose stop) and `clean` (unpublish workspace packages at `<version>.<epoch>` through the isolated config), and the `local:up`, `local:down`, `local:clean` scripts in `code/package.json`. Verify manually: `local:down` then `local:up` makes `curl localhost:4873/-/ping` answer, and `local:clean` removes only snapshot versions.
- [x] 2.2 Verify the no-Docker path: with `docker` absent from PATH, `up` exits with a message that says how to start the registry.

## 3. Publish command

- [x] 3.1 Add `code/scripts/publish-local.mjs` and the `publish:local` script: ping (auto-start when down), clean-tree guard, build with `--skip-build` and build-output check, assertion, rewrite, ordered `npm publish --tag snapshot`, `finally` and SIGINT/SIGTERM restore, `npm view` verification. Verify with a run against a real Verdaccio: all non-private packages are found at the printed version and `git status` is clean under `code/`.
- [x] 3.2 Print the consume block (exact-version install with `--@inditextech:registry=http://localhost:4873/`) and the revert block (install released versions, `grep -c localhost package-lock.json` must print 0). Verify the output of 3.1 contains both blocks and the commands work in a scratch project.
- [x] 3.3 Verify failure behavior: a dirty manifest aborts before build; a forced failure on the second package restores all manifests and exits non-zero; SIGINT during publish restores manifests; `--skip-build` with a missing `dist` names the package.
- [x] 3.4 Acceptance run with hostile `~/.npmrc` and hostile `code/.npmrc`: observe traffic (for example a proxy or `NODE_DEBUG`) and verify no request to registry.npmjs.org, and that manifests and the lockfile are byte-identical to before.

## 4. Documentation

- [x] 4.1 Document the flow in `CONTRIBUTING.md`: start, publish, consume, revert (including the lockfile check), clean up, and a warning against running `publish:snapshot` or `npm publish` directly for local testing. Verify by following it from scratch.
- [x] 4.2 Add the commands and the warning to `AGENTS.md` for agents. Verify that `AGENTS.md` points to the CONTRIBUTING section and that `grep -c jfrog code/package-lock.json` still prints 0.
- [x] 4.3 Update #1334 title and body to `publish:local` and link the consumer issues. Verify on GitHub.
