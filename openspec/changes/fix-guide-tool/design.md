# Design

## Context

See proposal.md - Why. The causes are:

- `guide-tool.ts` adds its window `keydown` listener once and never checks whether the tool is active: `Escape` always cancels, `Enter` always calls `preventDefault()`.
- `cleanup()` destroys the preview line only in the `NOT_ADDED` and `ADDED` states. Switching tools cancels the action while it is still `ADDING`.
- Both the creation path and the drag-end path read the line position with `getClientRect()`, which includes the stroke. The line is `strokeWidth / zoom` wide, so the result is off by half of that.
- Both paths apply `Math.abs` to frame-relative values.
- `addGuide()` uses `getMousePointer().mousePoint`, which is relative to the container under the pointer, as a stage coordinate. `moveGuide()` already uses the stage-relative position over frames.

## Goals / Non-Goals

**Goals:**
- Fix the five behaviors with the smallest change that keeps the stored data as it is.

**Non-Goals:**
- Migrating guides already saved with an offset value.
- A shared helper for guide world values, or public methods on the tool. They belong to the rulers change.
- Concurrent edits of guide metadata.

## Decisions

- **Gate both keys on "active action is the guide tool and state is `ADDING`".** Other tools gate on the active action; the state check also covers the time after the tool finished. Alternative: add and remove the listener per use. Rejected: more lifecycle for the same result.
- **In `cleanup()`, treat any state other than `ADDED` as discarded.** One branch covers cancel and tool switch. Alternative: handle `ADDING` separately. Rejected: same work twice.
- **Read line positions with `skipStroke: true`** in both paths. This is what `getNodeRect` in the snapping utils already does. Alternative: compute from `points()` plus node position. Rejected: more code, same number.
- **Remove `Math.abs`.** Rendering already adds the value to the frame origin, so negative values draw correctly, including on clients that predate this change. Alternatives: clamp to the frame edge, or move the guide to the canvas. Rejected by the issue author in favor of keeping the signed value.
- **Use the stage-relative pointer position in `addGuide()` over frames,** as `moveGuide()` does.

## Risks / Trade-offs

- [A frame guide outside its frame is drawn outside the frame's area] → Accepted: it is where the user dropped it.
- [Guides saved before the fix keep their offset] → Accepted: the true position cannot be recovered.
- [Hosts may rely on `Escape` returning to the selection tool after using the guide tool] → That only happened as a side effect; other tools handle `Escape` themselves.
- [Uncommitted measure work also edits the snapping plugin] → This change does not touch those files; branch from `main`.
