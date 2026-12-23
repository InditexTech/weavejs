# Tasks

## 1. Frame tool selection and event

- [x] 1.1 In `code/packages/sdk/src/actions/frame-tool/frame-tool.ts`, select `#${this.frameId}` in `cleanup()` and emit `onAddedFrame` with `{ nodeId: this.frameId }`; type `WeaveFrameToolActionOnAddedEvent` as `{ nodeId: string }` in `types.ts`. Verify with `npx tsc --noEmit` in `code/packages/sdk`.
- [x] 1.2 In `code/packages/sdk/src/nodes/node.ts` `hide()`, remove the `${id}-selector-area` id. Verify the existing node tests still pass.
- [x] 1.3 Update `actions/frame-tool/__tests__/frame-tool.test.ts` (around lines 414-424) to assert the frame id lookup, the selection, and the `{ nodeId }` payload. Verify the frame-tool test file passes.
- [x] 1.4 Docs: in `docs/src/modules/main/pages/build/actions/frame-tool.adoc` and `docs/src/modules/sdk/pages/api-reference/actions/frame-tool.adoc`, describe creation on single click and add an Events section (`onAddingFrame`, `onAddedFrame` with `{ nodeId }`) modelled on `image-tool.adoc`. Verify with `docouture build` in the repo root.

## 2. Frame node state and title

- [x] 2.1 In `code/packages/sdk/src/nodes/frame/frame.ts`, make `addNodeState` write `title` and `frameBackground` to their own props, and remove the `borderColor`/`borderWidth` writes to `stroke`/`strokeWidth` from `updateNodeState`. Verify with the updated unit tests in 2.3.
- [x] 2.2 In `onUpdate`, keep the current title strip height and only add the change in measured text height. Verify with the regression test in 2.3 and `frame-edge-selection.test.ts` F.5b.
- [x] 2.3 Update `nodes/frame/__tests__/frame.test.ts` (13.2 and 13.3, around lines 747-761) to assert the fixed behavior, and add a test that updating the title at 25% zoom keeps the title `y` and hit height equal to the first render. Verify the frame test files pass and `npm run lint` is clean in `code/packages/sdk`.

## 3. Wrap-up

- [x] 3.1 Add ledger rows to `AGENTS.md` for `main:build/actions/frame-tool.adoc` and `sdk:api-reference/actions/frame-tool.adoc` (derived from `code/packages/sdk/src/actions/frame-tool/*`, `code/packages/sdk/src/nodes/frame/frame.ts`). Verify the rows follow the table format.
- [x] 3.2 Run the SDK test suite and confirm the issue's four reproduction steps now behave as expected. Do not edit `code/CHANGELOG.md`; the PR must say `Closes #1345`.

## 4. Follow-ups found testing the snapshot

- [x] 4.1 Make `cleanup()` of the frame tool select the frame once it is rendered (`onNodeRenderedAdded`) when `findOne` finds nothing yet. Verify with frame-tool tests 10.1 and 10.2-10.2e.
- [x] 4.2 Make `WeaveNodesSnappingCustomGuides.extractGuidesFromMetadata` always return an object so removing a frame no longer throws. Verify with the two new tests in `nodes-snapping.custom-guides.test.ts`, which fail without the fix.
