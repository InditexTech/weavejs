# Tasks

## 1. References

- [x] 1.1 Add an optional target box to `getAlignMoves` and verify its unit tests cover every alignment with and without it
- [x] 1.2 Split the arrange manager into plan and apply, with refusal and skip reasons; verify the existing align tests pass unchanged
- [x] 1.3 Add the `'selection'`, `'parent'`, `{ nodeId }` and rectangle references and the single-node default; verify each scenario of those requirements with real Konva and Yjs
- [x] 1.4 Align across frames in frame coordinates; verify the scenarios with rotated and scaled frames and one undo step
- [x] 1.5 Pass `reference` through `alignNodesTool` and update `canAlignSelectedNodes(options)`; verify the availability scenarios

## 2. Instance API and event

- [x] 2.1 Add `alignNodes`, `canAlignNodes` and their types to `Weave` and the package exports; verify on an instance without a selection plugin and after `npm run build`
- [x] 2.2 Emit `onNodesArranged`; verify it fires once per align from both entry points, also when refused

## 3. Selection events

- [x] 3.1 Emit `onNodesChange` from the code-facing selection methods as specified; verify the `selection-events` scenarios
- [x] 3.2 Review every internal caller of those methods and every `onNodesChange` listener; verify with tests for text editing, shape labels, measure drawing and paste, and the full SDK suite

## 4. Docs and checks

- [x] 4.1 Update the align build guide and API page, the instance and nodes selection API pages, `CONTEXT.md` (reference) and the `AGENTS.md` ledger; verify the docs build
- [x] 4.2 Add `release-notes/5.18.0.adoc` with its nav and index entries, including the outline fix of #1431; verify the docs build
- [x] 4.3 Run both renderers in a real browser: each reference, across frames, one undo step and a selection set from code
- [ ] 4.4 Try a local build in the showcase and confirm no lockfile mentions `localhost`
- [x] 4.5 Propose an agent eval run for the new API (never run it without confirmation), open a sub-issue of #1339 and a PR that closes it without a release label

## 5. Preview

- [x] 5.1 Add `previewAlignNodes` on the shared plan and moves, with its types and exports; verify preview boxes match `alignNodes` for every reference and direction, with frames, rotation, skips and refusals
- [x] 5.2 Update the align build guide, instance API page, 5.18.0 release notes and `AGENTS.md` ledger; verify the pages with the local docs playbook

## 6. Block

- [x] 6.1 Add `moveAs` to the action, `alignNodes`, `canAlignNodes`, `canAlignSelectedNodes` and `previewAlignNodes`; verify each reference rule, rotation, skipped nodes, undo and preview against the result
- [x] 6.2 Update the align build guide, API pages, 5.18.0 release notes and `AGENTS.md` ledger; verify the pages with the local docs playbook
