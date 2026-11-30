# Proposal

## Why

`eraserTool` can only delete a whole node. Erasing a stroke for a small mistake is destructive, and area erase is what drawing tools are expected to offer. Tracks InditexTech/weavejs#1313.

## What Changes

- Add a new action, `strokeEraserTool`, separate from `eraserTool`. While the pointer is dragged it erases an area of `stroke` nodes. Other node types, including `stroke-single`, are never touched.
- The eraser is a circle or a square. The `shape` prop sets it (default `circle`), also while the tool is in use, and the ring cursor shows it. The size is in screen pixels (the diameter of a circle, the side of a square) and is converted per sample with the stage zoom. A square stays aligned with the screen, whatever the rotation of the stroke it erases. The eraser path is the area it sweeps between consecutive pointer samples, so fast drags do not skip strokes.
- What an erase takes off is saved on the stroke as `erasures`: for each stretch of a drag over it, the eraser (the radius of a circle, or the axes of a square) and the path of its centre, in the space of the stroke, reduced to a tenth of a screen pixel. The renderer draws the stroke as it always does, with those areas clipped out, so what is left is the stroke as it was drawn, to the edge of the eraser. No round or square end is added at an erase, and no point, look or width changes.
- An erase that leaves more than one stretch of a stroke visible cuts it into pieces: one stroke node per stretch. The first piece keeps the stroke's id and place; the others are added right after it with new ids. Every piece keeps the points, look, width and colour of the stroke, and the seed of its width variation, and draws only its own stretch of the line (`visibleRange`, one or two cuts). Together the pieces draw what the stroke drew. A stretch shorter than a screen pixel is not kept.
- The preview while dragging is local and not serialized: the same erasures, still being made, in an `eraseMask` attribute that the renderer applies together with the saved ones, so the preview and the result are drawn by the same code. Nothing reaches the store or other users. The commit happens on pointer-up and Esc cancels.
- The commit is ONE `stateTransactional`: each stroke the drag touched is updated or split into its pieces, and a stroke with nothing left to see is removed. One undo step per gesture. A drag that never touches the ink of a stroke writes nothing.
- Nodes that are `locked`, or mutex-locked by another user, are skipped. A mutex is taken around the commit.
- The box and the pick area of a stroke follow what it shows: the frame of a selection, snapping, aligning and the area the stroke can be picked in. Resizing a stroke rescales its erasures and cuts with its points.
- Works with a finger or a pen: the page is not scrolled or zoomed by the drag, only the pointer that began the erase counts, and a pinch drops it.
- A failed write takes the previews off, leaves nothing locked, and the tool carries on. A stroke whose last erase the host has not yet taken is not erased again until it has.
- Known limitations, documented: a viewer of a release before this one knows neither `erasures` nor `visibleRange`, so it draws each stroke in full: an erased part shows again, and each piece of a split stroke is drawn in full on top of the others (a translucent colour darkens), a server-side renderer included; each piece holds all the points of its stroke, and what was erased stays in the saved data; two users erasing the same stroke within the mutex propagation latency can lose one of the two erases, the last write winning; an eraser that does not cover the whole width of a stroke leaves a sliver of what it did not cover; the pieces of a split stroke are separate nodes, selected, moved and deleted one by one.
- Non-breaking: `eraserTool` is unchanged and the new action is registered separately by hosts. Two optional fields are added to stroke data, `erasures` and `visibleRange`, with `seedId` on pieces. Documents without erased strokes are unaffected, and a stroke without them is drawn exactly as before.

## Capabilities

### New Capabilities
- `stroke-eraser/tool`: the `strokeEraserTool` action: pointer input, size and shape in screen pixels, the swept path, preview, commit, skipping locked nodes, cancel, scope of node types.
- `stroke-eraser/erasure`: what an erase saves and what it does to a stroke: the erasures, the exact edge, the compact path, the split of a stroke into pieces, what follows a resize, removal of a stroke with nothing left, no write for a drag that touches no ink.

### Modified Capabilities
- `stroke-node/rendering`: a public accessor for the rendered centerline and half-widths, saved erasures and the local erase mask clipped out of the stroke in every draw path, a visible range that draws only one stretch of the line, the box and pick area of a stroke follow what it shows, and a resize rescales the erasures and the cuts.

## Impact

- `code/packages/sdk/src/actions/stroke-eraser-tool/` (new: action, constants, types, node-space conversion, the split when writing, tests).
- `code/packages/sdk/src/nodes/stroke/` (`stroke.ts`: public geometry accessor, the clip of erasures and the keep region in the draw paths, the visible window, the box and pick area, `scaleReset`, serialize deny-list of the local mask; `render/erasure.ts`: the erasures; `render/visible-range.ts`: cuts, windows, keep regions and the planning of pieces).
- `code/packages/sdk/src/actions/brush-tool/stages/refine.ts` is consumed by the brush tool only (see the change `brush-faithful-finish`).
- SDK exports for the new action and the erasure and range types.
- Docs: SDK API reference and build pages for the new tool and the stroke node, ledger rows in `AGENTS.md`.
- Downstream: weavejs-frontend#237, weavejs-backend#193.
