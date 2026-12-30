# Tasks

## 1. Geometry and arrange manager

- [x] 1.1 Add `getDistributeMoves` to `utils/arrange.ts`; verify unit tests for each mode and axis, exact and negative gap, the no-room fallback, a spanning node, ties and a second run moving nothing
- [x] 1.2 Share unit resolution, writing and preview corners between align and distribute; verify the align tests pass unchanged
- [x] 1.3 Add distribute to the arrange manager with selection, parent and per-frame groups; verify the spec scenarios with real Konva and Yjs, including rotated group and frame, skips, refusals and one undo step

## 2. Action and instance API

- [x] 2.1 Add `distributeNodesTool` with `canDistributeSelectedNodes`; verify it through the actions manager
- [x] 2.2 Add `distributeNodes`, `canDistributeNodes`, `previewDistributeNodes`, their types and exports, and `onNodesArranged` for distribute; verify preview matches the result and after `npm run build`

## 3. Docs and checks

- [x] 3.1 Add the build guide and API pages with their navigation and index entries, update the instance API page, `CONTEXT.md` and the `AGENTS.md` ledger; verify with the local docs playbook
- [x] 3.2 Add the distribute section to the release notes of the next version; verify the docs build
- [x] 3.3 Run both renderers in a real browser: each mode, a gap, parent, two frames, undo
- [x] 3.4 Try a local build in the showcase and confirm no lockfile mentions `localhost`
- [x] 3.5 Propose an agent eval run (never run it without confirmation), open a sub-issue of #1339 and a PR that closes it without a release label

## 4. Exact gap in every mode

- [x] 4.1 Apply `gap` to centres and edges, refusing only a non-finite number, also in `canDistributeNodes`; verify each mode and axis, the frame start, two nodes, preview and a second run
- [x] 4.2 Update the distribute pages and release notes; verify the docs build, SDK tests, types, lint and build
