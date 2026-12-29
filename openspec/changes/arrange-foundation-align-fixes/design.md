# Design

## Context

See `proposal.md` for the motivation and `specs/node-alignment/spec.md` for the behaviour. Relevant current state, from reading the code:

- The action measures with `getClientRect` relative to the stage and adds the difference to the node's local `x` or `y`. Horizontal modes measure the selected node, vertical modes the real node behind it.
- It writes each node with `serialize` and `updateNode`: one transaction per node, every prop rewritten, children included.
- The store draws document changes on the next frame. Its `Y.UndoManager` is private and merges changes made within 250 ms.

## Goals / Non-Goals

**Goals:**

- A base that steps B and C can reuse: pure geometry, one unit resolution and one commit path.
- `triggerAction` stays synchronous.

**Non-Goals:**

- Changing `updateYjsMapFromObject`, keyboard move or transform end.
- Changing the connector node, which needs a rework. A connector inside a frame moves with it; one left on the board while its end nodes are in a group does not follow that group, as when the group is dragged.
- New public API for apps, including a `canBeArranged()` opt-out hook (step B).

## Decisions

### 1. Internal arrange module

Pure functions (boxes and edge in, moves out) plus an internal arrange manager that resolves units, measures and commits. The action only reads the selection and calls it. Nothing is exported yet.

Alternative: fix the six methods in place. Rejected: the logic is already copied six times and B and C need the same steps.

### 2. Order of the steps

1. Flush the pending render.
2. Resolve each selected node to its real node (a frame's selection area becomes the frame).
3. Stop if a selected node is busy or holds a busy node.
4. Drop nodes whose frame or group is also selected.
5. Drop excluded nodes.
6. Stop unless the rest share one parent and are at least two.
7. Measure, plan and commit.

The order matters. Dropping descendants before the parent check lets a frame and its own child be selected together. Dropping excluded nodes before it stops a connector on the board from blocking two nodes in a frame. The action and `canAlignSelectedNodes()` use the same steps 2 to 6, so they cannot disagree again.

### 3. What is excluded

- By type: `connector`, `measure` and `comment`.
- Locked: the node's own `locked` attribute, as the rest of the SDK reads it.
- Hidden: the node or one of its containers has `visible: false`.
- Held: another user holds a mutex lock on the node, one of its containers or one of its descendants. Descendants count, as they do for busy nodes, because moving a container moves what it holds.

### 4. Bounds from `getSnapPoints()`

The box is the axis-aligned box of `getSnapPoints()` in stage coordinates. It is what snapping already uses: no stroke or shadow, frame body only, ink bounds for freehand strokes. A node that offers no snap points is measured by its client rect without stroke and shadow.

Alternative: `getClientRect` with `skipStroke` and `skipShadow`. Rejected: a frame's override adds its border to the box whatever is asked (it does leave the title out), and the result would differ from what snapping uses.

### 5. Delta in parent space

Each move is computed in stage coordinates and converted with the inverse of the parent's absolute transform, applied to the movement vector. All units share a parent after step 6. Moves under `1e-6` are dropped.

### 6. Position-only write

A new internal write sets `x` and `y` on the node's Yjs props and nothing else, then emits `onNodeUpdated` with the node as stored. The Konva node is moved first, so positions are current when `triggerAction` returns. Align does not emit `onUserChange` today and still does not.

Alternative: make `updateYjsMapFromObject` compare before writing and accept partial objects. Rejected for this step: every write in the SDK goes through it.

### 7. One undo step

`WeaveStore` gets a method that closes the current undo step (`stopCapturing`), doing nothing when the store has no undo manager. The commit calls it, runs one `stateTransactional` and calls it again. When nothing moves, neither happens. The method goes on the class, not on `WeaveStoreBase`, so custom stores still compile.

### 8. Flushing the pending render

The store cancels the scheduled timer and runs the pending work at once. Both renderers apply `render()` before it returns (the React reconciler uses a legacy root, which commits synchronously), so the renderers do not change. A test per renderer pins this down.

Alternative: measure the canvas as it is and write relative to the stored position. Rejected: sizes would still come from the stale canvas.

## Risks / Trade-offs

- [Layouts built around today's bounds shift: stroked and shadowed nodes by several pixels, frames by about 2 px] → List every behaviour change in the release notes.
- [The showcase floating toolbar does not call `canAlignSelectedNodes()`, so a click on a mixed selection does nothing] → Follow-up in `weavejs-frontend`.
- [A renderer that applies `render()` later would leave the canvas stale] → Test both renderers; custom renderers are expected to do the same.
- [Apps that relied on `onNodeUpdated` for children of a moved frame or group] → List it in the release notes.
- [The box of rotated ellipses and polygons is loose] → Accepted; tighter bounds per type can follow.

## Migration Plan

No data migration. Only `x` and `y` are written, so rooms with mixed SDK versions keep working. Rollback is reverting the release.

## Open Questions

- Which release notes page lists the changes (5.17.0 or a later version) depends on when this ships.
