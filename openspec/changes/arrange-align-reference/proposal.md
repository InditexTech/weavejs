# Proposal

## Why

Align only lines nodes up with each other. It does nothing for one node in a frame, for nodes spread across frames, or to keep one node fixed and bring the others to it, and apps cannot call it without a selection or learn what it moved. This is step B of [#1339](https://github.com/InditexTech/weavejs/issues/1339).

## What Changes

- Align takes a **reference**: the box of the selection, the frame of each node (`'parent'`), a selected node that stays put (`{ nodeId }`) or a rectangle in board coordinates.
- With no reference, one node selected inside a frame aligns to that frame.
- `moveAs: 'block'` aligns several nodes as one, keeping their layout; `'each'`, the default, aligns every node on its own.
- With no reference, nodes in two or more frames align to the same position inside each frame. Nothing leaves its frame.
- New instance methods `alignNodes(ids, options)` and `canAlignNodes(ids, options)`, which need no selection and work server-side.
- New event `onNodesArranged`, with the nodes moved and the nodes skipped and why.
- New instance method `previewAlignNodes(ids, options)`, so an app can show the result before aligning.
- `onNodesChange` is also emitted when the selection is set from code.
- **Behaviour change:** selections that moved nothing now move (one node in a frame, nodes in several frames).
- **Behaviour change:** `canAlignSelectedNodes()` returns `false` with no selection, and with one node unless it is in a frame.
- **Behaviour change:** apps that listen to `onNodesChange` receive it for their own `setSelectedNodes`, `selectAll` and `selectNone` calls.

No API is removed and no saved data changes. `ALIGN_NODES_ALIGN_TO` and the current trigger params keep working.

## Capabilities

### New Capabilities

- `selection-events`: when the change of the selected nodes is announced to the app.

### Modified Capabilities

- `node-alignment`: references, single node, several frames, align by id, the arrange event and the availability check.

## Impact

- `code/packages/sdk`: arrange manager and geometry, `alignNodesTool`, `Weave` API, nodes selection plugin, types.
- Internal listeners of `onNodesChange` (image, line, connector, measure, node defaults) now also react to selections set from code.
- Docs: align build guide and API pages, instance and selection plugin API pages, 5.18.0 release notes, `CONTEXT.md`.
- `weavejs-frontend` can offer the new references; nothing is required of it.
