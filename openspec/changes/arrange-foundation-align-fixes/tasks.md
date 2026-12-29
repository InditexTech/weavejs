# Tasks

## 1. Write, undo and render

- [x] 1.1 Add the position-only write to the state manager and verify with real Yjs that only `x` and `y` change, other props are kept and `onNodeUpdated` is emitted once
- [x] 1.2 Add the undo step boundary to `WeaveStore` and verify with a real `Y.UndoManager` that edit, boundary, write, boundary, edit gives three steps, and that it does nothing without an undo manager
- [x] 1.3 Add the pending render flush to the store and verify with a test per renderer that `render()` leaves the canvas current when it returns

## 2. Arrange module

- [x] 2.1 Add the pure align geometry and verify unit tests cover the six edges and drop moves under `1e-6`
- [x] 2.2 Add unit resolution (real node, descendants, exclusions, shared parent, at least two) and verify a unit test for each rule and for the order cases in `design.md` decision 2
- [x] 2.3 Add measuring and parent-space deltas and verify with real Konva a rotated and scaled group, a stroked rectangle, a sticky note, a frame with a title and a freehand stroke

## 3. Align action

- [x] 3.1 Move the action to the arrange module, keeping its name, values, params and busy refusal, replace the tests of private methods with behaviour tests on real Konva and Yjs, and verify the spec scenarios for alignment, excluded nodes, containers, undo and writes pass
- [x] 3.2 Accept a missing params object or `alignTo` and verify `triggerAction('alignNodesTool')` moves nothing and does not throw
- [x] 3.3 Make `canAlignSelectedNodes()` use the same resolution and verify its scenarios, including `true` with no node or one node selected

## 5. Documentation

- [x] 5.1 Update the align build and SDK API reference pages with what moves, what is measured and undo, fix the example without params, and verify `docouture build` passes
- [x] 5.2 Add the behaviour changes of `proposal.md` to the release notes page of the version that ships them and update the `AGENTS.md` ledger rows, and verify both list the change
- [x] 5.3 Add the term "layout unit" to `CONTEXT.md` and verify it matches the spec
- [x] 5.4 Check the align demo still shows correct behaviour and verify its poster needs no update, or export it again

## 6. Integration checks

- [x] 6.1 Run `npm run test`, `npm run types:check` and `npm run lint` in `code/packages/sdk`, and the tests of both renderer packages, and verify all pass
- [ ] 6.2 Try a local build in the showcase (`CONTRIBUTING.md`, "Testing a build in another repository") and verify align in a rotated group, one undo step and a mixed selection, then confirm no lockfile mentions `localhost`
- [x] 6.3 Propose an agent eval run if `docs/agents/issue-tracker.md` calls for one, and verify none is run without the user's confirmation
- [x] 6.4 Ask the user before creating the sub-issue of #1339, and verify the PR closes it
