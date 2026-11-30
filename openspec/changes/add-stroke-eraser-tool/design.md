# Design

## Context

See proposal.md for motivation. Facts from the code that shape the approach:

- A `stroke` node stores `strokeElements` (`{x, y, pressure}`) relative to its own `x, y`, with `width`/`height` equal to the points' bounding box (at least the stroke width). Its area of pick is that rectangle.
- Rendering goes through three paths: the legacy ribbon with no look, the legacy ribbon with a look, and the round outline. A stroke with no look is what the brush draws by default, and what every document made before looks has.
- `lookGeometry()` returns `{centerline, halfWidths}` for a look, cached per `strokeElements` array identity plus a key of look, width, zoom, seed and point count. A stroke that the brush saved often has very few points: a straight line is two.
- Tapers, `variance` (seeded from the stroke's seed and arc length) and the dash pattern depend on the stroke as a whole, so a piece of a stroke must be drawn from the whole stroke's points, not from its own.
- `scaleReset` is the only place besides the brush that writes the points of a stroke: it bakes a resize into them.
- `eraserTool` is click-only and removes whole nodes.

## Goals / Non-Goals

**Goals:**
- What is left of an erased stroke is the stroke as it was drawn, to the edge of the eraser.
- A line cut in two becomes two independent strokes that can be selected, moved and deleted one by one, as in the drawing tools that split on erase.
- Preview and result come from the same drawing code, so they cannot disagree.
- One undo step and one transaction per gesture.
- A circle or a square, switched at any time.

**Non-Goals:**
- Erasing other node types, `stroke-single`, or part of a node of any kind other than `stroke`.
- Joining pieces back into one stroke.
- Conflict resolution beyond the mutex.
- Changing `eraserTool` or the brush tool.

## Decisions

**D1. Erasures are saved on the stroke; a stroke cut in two becomes pieces.** The stroke keeps its points and gets an optional `erasures` list: each entry is one stretch of a drag over it, in the space of the stroke, `{shape: 'circle', radius, points}` or `{shape: 'square', axes, points}`. `axes` are the vectors from the centre to the middle of two neighbouring sides, which keeps a square exact when the node is rotated or scaled into a parallelogram.
- When the erasures leave more than one stretch of the line visible, each stretch becomes a piece: a node with the same points, look, width and colour, and an optional `visibleRange` naming its stretch by one cut at each end that is not the end of the stroke. The first piece keeps the stroke's id and place; the others are added after it with new ids.
- Alternatives rejected: (a) cutting the points into pieces that each end in a cap (v1 of this change): a cap changes what is left, a square cut leaves a different edge from the eraser's, and tapers, variance and the dash pattern depend on the whole line, so a piece would not draw what the stroke drew; (b) one node that keeps all the pieces under a mask (v2 of this change): the halves cannot be selected or moved apart, which is what drawing tools that split are expected to do.

**D2. Cuts.** A cut is a place of the line where the erasures cover the whole width of the stroke. The line is sampled every screen pixel and across its width at half a screen pixel. Each cut is placed in the middle of its gap. Each cut stores its point in the space of the stroke and its position along the line as a fraction `at`, which tells apart the places of a line that crosses itself. A stretch shorter than one screen pixel is not kept as a piece.

**D3. What a piece draws (the keep region).** A piece draws its own stretch of the rendered line, with the same look, width and dash as the stroke. The region it may draw in is built from the piece's simplified line (Douglas-Peucker with a tolerance of half a screen pixel, in position and width): a polygon for each step, `half-width + 2 px` wide, and a 32-sided disc at each vertex so that the joins are covered. A disc whose centre is within its own radius of a cut is trimmed by the plane of that cut. Trimming only near cuts is what keeps the rest of a stroke that comes back across a cut plane. The erasures are then clipped out as before, so the edge is the eraser's.

**D4. Commit.** One `stateTransactional` for the whole gesture. Each stroke the drag touched is planned with `getPiecePlan`: its stretches are computed from its own window (its visible range) and all its erasures; the first piece updates the stroke, the others are added with `addNodeNT`, in the order of the line. A piece keeps only the erasures whose area reaches its own ink. Nothing left to see removes the stroke. Re-erasing a piece splits only within its own stretch, and the cuts it already had stay.

**D5. Seeds.** The width variation of a stroke is seeded from `seedId`, else `exportSourceId` (the export clones), else `id`. A piece takes the seed of the stroke it came from, so its variation is the same as before the cut. This is the only change to the three places that seeded from `exportSourceId ?? id`.

**D6. Box and pick area.** Selection frames, snapping, and export crops use the bounds of the rendered ink without nominal stroke-width padding. Multi-selection halos read the same bounds from the original node; a Konva clone loses its custom bounds methods. For untouched strokes, the renderer can calculate bounds directly from its path; for trimmed strokes and split pieces, it measures the clipped outline on a bounded, reusable canvas. The bounds are cached until the outline, clipping, or zoom changes. Erased strokes and split pieces can be picked only where ink remains. Untouched multi-point strokes allow a three-screen-pixel tolerance around their outline, and untouched dots retain their larger click target.

**D7. Resize.** `scaleReset` scales the erasures and the cut points with the points by the same factors; a circle takes the mean of the two scales, a square follows exactly. The position of a cut along the line (`at`) does not change under a uniform scale.

**D8. Size, shape and ring.** Unchanged: the settings are read at each sample, the ring follows `updateProps`, and a square is converted exactly into the node's space.

**D9. Preview.** While the pointer is down, the erasures being made are set in the non-serialized `eraseMask` attribute, drawn with the saved ones. The preview is released when the host has rendered the saved erase (`erasuresChange` on the node), or after a bounded number of frames.

**D10. Failure, touch and locks.** Unchanged from the previous decisions: the write runs in a callback that catches its own errors, the mutex lock is always released, the previews are taken off on failure; `touch-action: none` while the tool is active; a locked stroke, or one locked by another user, is skipped.

**D11. Known, documented effects.** A viewer of an earlier release does not know `erasures` or `visibleRange`, so it draws each stroke in full: an erased part shows again, and each piece of a split stroke is drawn in full over the others (a translucent colour darkens). Each piece holds all the points of its stroke, so the data grows with the number of pieces. What was erased stays in the saved data. Two users erasing the same stroke within the mutex propagation latency can lose one erase. An eraser that does not cover the whole width of a stroke leaves a sliver of what it did not cover.

## Risks / Trade-offs

- [Older viewers draw each piece in full] → documented; the split needs this release or a later one wherever strokes are drawn, including a server-side render.
- [Data grows with the number of pieces, since each keeps the points] → typical strokes have a few pieces and about a hundred points; a later change can trim the points of a piece that has no taper, variance or dash.
- [Drawing cost of a stroke with many holes or pieces] → holes that do not reach the stroke are left out, paths are reduced at commit, and pieces that are shorter than a pixel are not kept; the keep region is cached per stroke.
- [Clip edges differ between backends by a few levels of alpha] → the pixel tests count a visible difference as more than 24 levels and allow edge noise on at most 1% of drawn pixels; real gaps are far larger.
- [A stroke with several passes of the eraser over its ends] → each cut is placed where the erasures cover the full width, so a pass that leaves a sliver keeps the stroke whole rather than cutting it.
- [A stroke saved by another client with malformed fields] → `readErasures` and `readVisibleRange` leave out what is not valid; the stroke is drawn with the rest.

## Migration Plan

Additive. No migration: optional fields are added to stroke data, the action is opt-in per host, and removing the action leaves documents valid.
