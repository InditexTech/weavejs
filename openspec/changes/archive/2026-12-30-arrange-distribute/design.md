# Design

## Context

`WeaveArrangeManager` resolves layout units (skips, containers, busy), measures their boxes on the board or inside a frame, writes positions in one undo step, previews in board corners and emits `onNodesArranged`. `utils/arrange.ts` holds the pure align geometry.

## Goals / Non-Goals

**Goals:**
- Distribute behaves like align wherever the question is the same: which nodes move, measuring, coordinates, result, preview and undo.
- Geometry stays pure and testable without a canvas.

**Non-Goals:**
- Changing align behaviour.
- A generic `arrangeNodes(op)` API.

## Decisions

**Pure geometry per group.** `getDistributeMoves(boxes, { axis, mode, gap, bounds })` returns moves; `bounds` is the frame span for `'parent'`. The manager only decides the groups: one for the container, or one per frame.

**Unit resolution is shared, not copied.** The part of `plan` that resolves and skips nodes, and the writing and corner code, move to what both operations call. The align tests stay unchanged and guard it.

**Order is by what the mode spaces.** `'gaps'` and `'centers'` order by centre, `'starts'` by start, `'ends'` by end, with the id as tie-break, so every client and a repeated call give the same result.

**Fallback to even centres only without a gap.** An explicit negative gap is what the user asked for.

**A gap between centres or edges keeps the mode's order.** The first node in that order stays. Keeping the one that starts first, as `'gaps'` does, would reorder a wide node and move it again on a second run.

**One frame or one group uses screen axes; several frames or `'parent'` use frame axes.** The same rule as align.

**Preview reuses the align types.** `moves`, `targets` (`'selection'` or `'frame'`), `skipped`, `reason`, so an app draws both the same way.

**Refusals reuse the align names,** plus `invalid-gap`. A missing or unknown axis or mode is `no-direction`.

## Risks / Trade-offs

- [Splitting `plan` could change align] → align and preview tests run unchanged.
- [`operation` gains a value, so an app that assumes `'align'` would mislabel a distribute] → noted in the release notes.
- [With a gap, nodes can leave their frame] → intended: the gap is exact; reparenting is out of scope.
- [A second distribute with `'parent'` or uneven sizes must write nothing] → tolerance as in align, tested.
