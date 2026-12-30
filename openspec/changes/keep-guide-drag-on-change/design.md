# Design

## Context

- The `onStateMetadataChange` listener in `nodes-snapping.custom-guides.ts` reloads the guides, destroys every guide node (`hideAllCustomGuides`) and renders them again. The store emits the event on every change, whether or not the metadata changed.
- Konva 10.0.2: `remove()` calls `stopDrag()` on a dragging node, which fires `dragend` without a pointer event, and drops a pressed node's pending drag.
- `renderGuide` already updates an existing node in place, but resets `x`, `y` and `points`. It also runs on pan, zoom and selection.
- Reproduced in Chromium (task 1.2), with and without rulers: a peer change during a drag saves the half-way position, and one between press and movement stops the drag.
- The store emits `onStateMetadataChange` before `instance.render()`, but events are delivered after the render: a frame moved by a peer takes its guides, with both renderers. No frame lag.
- PR #1459 makes the node handlers read the guide from the node instead of the closure, and turns the dragged node into an unsaved copy for `Alt` drags.

## Goals / Non-Goals

**Goals:** the behavior in the delta spec.

**Non-Goals:** fewer `onStateMetadataChange` events; clearing the selected guide when another user deletes it; changes to the guide tool or the stored format.

## Decisions

1. **Update guide nodes, do not rebuild them.** Rendering a container removes the nodes whose guide is no longer in its list (custom or static) and updates or creates the rest. The metadata listener no longer calls `hideAllCustomGuides`. Alternatives:
   - Redraw only when the stored guides changed: a peer's guide change still cuts the drag, and frame guides stop following.
   - Defer the redraw until release: needs a flag that also covers press without movement, and freezes frame guides during the drag.
   - Skip only the node that `isDragging()`: a pressed node is not dragging yet.
2. **The pointer owns the dragged node's position.** For a dragging node, a redraw leaves `x`, `y` and the coordinate across the line as they are and updates only the line's extent. The value tag is not drawn during a drag. The distance to the pointer is taken at the press and applied on every move and redraw: Konva keeps it in screen pixels, so a zoom mid-drag left the line away from the pointer (found in the browser check).
3. **A `dragend` the user did not cause writes nothing:** one without a pointer event, or from `touchcancel`. No save and no delete on drop. It covers every remaining way a dragged node is destroyed, and extends the rule #1459 has for copies to moves.
4. **The unsaved copy is kept by an explicit mark on its node**, as its id is in no list. The mark is removed when it is saved. A copy whose frame is deleted is removed like any other guide of that frame.
5. **A deleted guide is destroyed while still dragged.** Its `dragend` has no pointer event (decision 3), so nothing is written and the event still reaches the stage. Alternative: keep it until release, which shows a guide that no longer exists and needs the removal delayed past `dragend`.
6. **No extra redraw on `onRender`.** The frame lag did not reproduce.

## Risks / Trade-offs

- [A stale node survives because rendering no longer clears everything] → Removal is tested for a peer deletion, a deleted frame and hidden static guides.
- [Removing a node inside its own `dragend` keeps the event from the stage, and edge panning never stops] → The only removal there stays deferred to a microtask.
- [The mocked Konva in the existing tests cannot show this bug] → The new tests use the real Konva.
