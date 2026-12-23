# Proposal

## Why

Issue #1345: frames created with the frame tool are not selected, apps cannot tell which frame was created, frames built through `WeaveFrameNode.addNodeState` (e.g. the backend MCP `add-node` tool) lose their title and background, and a frame's title moves when it is updated at a zoom other than 100%. These are bugs in code that already has intended behavior, and they block apps that want to focus a title field or show a properties panel right after creation.

## What Changes

- Frame tool selects the frame it creates (`#${frameId}`) instead of looking up the non-existent `#${frameId}-selector-area`.
- `WeaveNode.hide()` stops filtering the non-existent `${id}-selector-area` id.
- `onAddedFrame` carries `{ nodeId }`, like `onAddedImage`. `WeaveFrameToolActionOnAddedEvent` changes from `undefined` to `{ nodeId: string }`.
- `WeaveFrameNode.addNodeState` writes `title` and `frameBackground` to their own props instead of `stroke`.
- `WeaveFrameNode.updateNodeState` stops writing `borderColor` to `stroke` and `borderWidth` to `strokeWidth` (the frame border comes from the node config, so these had no visible effect). Per-frame borders are out of scope.
- `WeaveFrameNode.onUpdate` keeps the title strip height from the first render (zoom aware) and only follows the change in text height, so the title stays put (already required by the `frame-node/edge-selection` spec).
- Tests assert the fixed behavior (`frame-tool.test.ts`, `frame.test.ts` 13.2 and 13.3) and add a regression test for title stability at low zoom.
- Docs: frame tool pages describe single-click creation (not click-and-drag) and gain an Events section; ledger rows added to `AGENTS.md`.

## Capabilities

### New Capabilities
- `frame-node/creation`: what happens when a frame is created, with the frame tool or through `addNodeState`: selection, `onAddedFrame` payload, and title/background preserved.

### Modified Capabilities

None. The title stability fix restores behavior the existing `frame-node/edge-selection` spec already requires ("Title position stable").

## Impact

- `code/packages/sdk/src/actions/frame-tool/{frame-tool,types}.ts`
- `code/packages/sdk/src/nodes/frame/frame.ts`
- `code/packages/sdk/src/nodes/node.ts` (`hide()`)
- Tests: `actions/frame-tool/__tests__/frame-tool.test.ts`, `nodes/frame/__tests__/frame.test.ts`
- Docs: `docs/src/modules/main/pages/build/actions/frame-tool.adoc`, `docs/src/modules/sdk/pages/api-reference/actions/frame-tool.adoc`, `AGENTS.md` ledger
- Public type change: `onAddedFrame` payload goes from none to `{ nodeId }`; additive for listeners.
- No changelog edit: the release job builds it from the issue title and labels.
