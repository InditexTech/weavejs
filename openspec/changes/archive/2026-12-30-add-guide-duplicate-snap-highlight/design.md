# Design

## Context

- The guide node handlers in `nodes-snapping.custom-guides.ts` capture the `guide` object at node creation, so it can be stale after an edit.
- `renderGuide` creates a node for any stored visible guide that has none.
- Snap lines are cleared and drawn again from drag, resize, keyboard move and `showPointSnapGuides`.
- Destroying a dragged Konva node fires `dragend` without a pointer event (checked with Konva 10.0.2). With persistence on this happens on every document change (#1457).
- The rulers depend on the snapping plugin, never the reverse, and read state at draw time.

## Goals / Non-Goals

**Goals:** the behavior in the delta spec.

**Non-Goals:** fixing #1457, static guide marks lighting up.

## Decisions

1. **The dragged node becomes the copy.** At `dragstart` it takes a new id and guide data, and rendering draws the original again. Nothing renders or resets the unsaved copy, and pan and zoom need no extra code. Alternative: a stand-in line for the original, which has to be kept in step with the view.
2. **Handlers read the guide from the node**, not from the closure, so a node keeps working after it becomes a copy. The saved copy is rendered as a new node.
3. **A `dragend` without a pointer event discards the copy.** Moves keep today's behavior (#1457).
4. **Switch on the guides manager:** `setDuplicateOnAltDrag(enabled)`, set by the rulers like `setDeleteOnDrop`.
5. **One method draws the snap lines** (clear, draw all, report), used by every caller. It reports custom guides only, compares the set of ids and emits `snappingManager:onSnappedGuidesChange` only when it changes. Alternative: separate match and clear events (#1324), which would fire on every move.
6. **The rulers pull `getSnappedGuides()`** when drawing and redraw on the event.
7. **Style:** `pins.custom.snapped` resolves as ruler style, then the guide `snap` style, then its `selected` style. A lit mark is drawn last, so the selection edge and pointer value do not cover it.

## Risks / Trade-offs

- [A document change interrupts an `Alt` drag and the copy is lost] → Accepted until #1457.
- [A release outside the canvas left snap lines, and a lit mark] → Reproduced in Chromium and WebKit; they are now cleared when the drag or transform ends.
