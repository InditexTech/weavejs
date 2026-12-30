# Tasks

## 1. Geometry and manager

- [x] 1.1 Add reading order and grid and wrap geometry to `utils/arrange.ts`; verify with unit tests, including running it twice
- [x] 1.2 Add the layout manager; verify every `node-layouts` scenario with real Konva and Yjs
- [x] 1.3 Add the `canBeArranged` hook; verify it with align, distribute, match size and grid

## 2. Action and instance API

- [x] 2.1 Add `arrangeNodesTool` with `canArrangeSelectedNodes`; verify it through the actions manager
- [x] 2.2 Add `arrangeNodes`, `canArrangeNodes`, `previewArrangeNodes`, types, exports and `onNodesArranged`; verify preview matches the result, and lint, types, TSDoc check and build

## 3. Docs and checks

- [x] 3.1 Add the build guide and API pages with navigation and index entries, update the instance API page, the align opt-out note, `CONTEXT.md` and the `AGENTS.md` ledger; verify the docs build
- [x] 3.2 Add the release notes page of the next version; verify the docs build
- [x] 3.3 Run both renderers in a real browser: columns, wrap, in a frame, undo, and time 300 nodes
- [x] 3.4 Try a local build in the showcase and confirm no lockfile mentions `localhost`
- [x] 3.5 Propose an agent eval run (never run it without confirmation) and open a PR that closes #1476 without a release label
