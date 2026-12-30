# Tasks

## 1. Sizing and arrange manager

- [x] 1.1 Let node handlers say whether their type takes a size and apply it; verify each covered type matches a hand resize, including crop, radii, points and labels
- [x] 1.2 Add target resolution and match size to the arrange manager; verify every spec scenario with real Konva and Yjs, including rotation, frames, skips, refusals and one undo step

## 2. Action and instance API

- [x] 2.1 Add `matchSizeNodesTool` with `canMatchSizeSelectedNodes`; verify it through the actions manager
- [x] 2.2 Add `matchSizeNodes`, `canMatchSizeNodes`, `previewMatchSizeNodes`, types, exports and `onNodesArranged`; verify preview matches the result and after `npm run build`

## 3. Docs and checks

- [x] 3.1 Add the build guide and API pages with navigation and index entries, update the instance API page, `CONTEXT.md` and the `AGENTS.md` ledger; verify with the local docs playbook
- [x] 3.2 Add the section to the release notes of the next version; verify the docs build
- [x] 3.3 Run both renderers in a real browser: each type, target and dimension, and undo
- [x] 3.4 Try a local build in the showcase and confirm no lockfile mentions `localhost`
- [x] 3.5 Propose an agent eval run (never run it without confirmation), open a sub-issue of #1339 and a PR that closes it without a release label
