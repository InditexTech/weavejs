# Proposal

## Why

With guide persistence enabled, every document change, local or remote, destroys and rebuilds all guide nodes, including one the user is pressing or dragging (#1457). The drag is cut off, and the half-way position is saved, or the guide is deleted when the pointer is over a ruler.

## What Changes

- A press or drag on a guide survives document changes and lasts until the user releases it.
- A drag that ends without the user releasing it saves and deletes nothing.
- When another user deletes the guide being dragged, the line disappears and the drag ends.
- Frame guides follow a frame that another user moves, also during a drag.

## Capabilities

### New Capabilities

- `guides/dragging`: how a drag on a guide behaves while the document or the view changes, and when it writes its result.

### Modified Capabilities

None. `guides/persistence` keeps its requirements, including that a deletion wins over a move.

## Impact

- `code/packages/sdk/src/plugins/nodes-snapping/nodes-snapping.custom-guides.ts` and its tests.
- No API, configuration or stored data change.
- Builds on PR #1459 (Alt-drag duplicate, #1447), which changes the same handlers. Its rule that an interrupted drag creates no copy stays.
- `docs/src/modules/main/pages/release-notes/5.18.0.adoc`.
