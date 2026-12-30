# Design

## Context

See proposal.md - Why. Today each update calls `stage.toCanvas()` at full board size, hides live layers, and sends the bitmap to a worker to be encoded as PNG.

Facts that shape the approach:

- Konva draws shapes with fill, stroke and opacity or shadow through a temporary "buffer canvas". In `toCanvas()` that buffer starts at stage coordinate 0, so such shapes are lost at negative coordinates. Reproduced with Konva 10.0.2 in Node.
- `stage.setAttr()` requests a redraw of every live layer, so setting the low quality flag costs a full frame.
- Cloning nodes (as `exportThumbnail` does) is several times slower than drawing them: about 470 ms to clone 2,000 nodes against about 100 ms to draw them, both in Node.
- Plugins have no destroy hook, and `switchRoom()` keeps plugin instances and their instance event listeners.
- The image draw functions already draw no loading effects and no adjustment preview on a canvas that is not the layer's own.

## Goals / Non-Goals

**Goals:**

- Redraw cost bounded by the map size and the node count, under 50 ms at 2,000 nodes.
- No change to the live board while drawing the map.

**Non-Goals:**

- Batched or incremental drawing, unless the target is missed.
- New configuration options or a new core API.
- Keyboard navigation of the map.
- Fixing the same Konva buffer limit in other `toCanvas()` users.

## Decisions

### Draw the live nodes into our own canvas

For each visible child of the main layer that has a `nodeType` and is not a comment, call `child.drawScene(mapCanvas, mainLayer)`.

- The map canvas has pixel ratio `k / s` and is transformed by `scale(s)` and `translate(-box)`, where `k` is the board-to-map scale and `s` the stage scale. This keeps shadows at the right size.
- Konva's buffer canvas is switched off while drawing: `Konva.Shape.prototype._useBufferCanvas` returns `false` and is restored in the same `finally`. The buffer is very slow in WebKit, its difference is not visible at map size, and without it no shape is lost at negative coordinates. An offset buffer canvas of our own was tried first and dropped for the speed. Setting `perfectDrawEnabled` on each shape was rejected because it writes to the live nodes.

Alternatives: `mainLayer.toCanvas()` at a small pixel ratio (loses shapes at negative coordinates, and allocates a huge buffer for far content); cloning into an offscreen stage (too slow).

### One synchronous capture with automatic redraws off

Set `Konva.autoDrawEnabled = false`, set the low quality flag, apply `prepareForCapture`, compute the content box, draw, restore everything in `finally`. The flag makes images use their downscaled bitmaps; `prepareForCapture` makes titles, measures and video bars independent of the zoom. No redraw of the live board is requested.

### Dirty flag and a throttled scheduler

`onRender`, `onAsyncElementChange`, stage size changes and `enable()` mark the picture dirty. A timer runs the draw when at least 500 ms passed since the last one and the board is still: no `isStageMoving`, no `Konva.isDragging()`, and no pointer held down on the stage. Otherwise it tries again later. `onStateChange` is dropped, so one edit draws once. Pointer state is cleared on `pointerup`, `pointercancel` and window `blur`.

### Cached content box and one transform

The content box, in board coordinates, is stored by each draw. With `view` the visible board rectangle, `p` the padding and `mw x mh` the map size:

```text
world = union(content box, view)          (view alone when the board is empty)
k     = min((mw - 2p) / world.w, (mh - 2p) / world.h)
map   = (board - world.origin) * k + centering offset
```

The picture and the outline are both placed with it. Stage `x`, `y`, `scale`, `width` and `height` changes are coalesced into one animation frame and never redraw the picture. The picture is rendered to fit the content alone, so it is only ever scaled down.

The alternative of covering the content plus only the view center keeps the board larger when zoomed out, but clips the outline.

### Size

`config.width` and `config.height` hold the wanted size; `setSize` writes them. A missing height means the stage ratio. Applying a size resizes the element and the map stage, sets the canvas pixel ratio to the current `devicePixelRatio` (Konva reads it once, at import), ends any press on the map (its frozen transform belongs to the old size) and, from `setSize`, draws synchronously without waiting for the board to be still: it is an explicit call. A fixed size is never changed by stage resizes. Pointer positions are converted to map pixels per axis, so an unevenly CSS-scaled element stays accurate.

### Navigation

```text
down outside outline --> center view there --+
                                             v
down inside outline ---------------------> drag (transform frozen) --> up: re-fit
                                             |
        up after moving less than 4 px ------+--> center on the pressed point
```

The transform is frozen from pointer down to pointer up; otherwise dragging outward grows the map and the view runs away. Pointer capture keeps the drag outside the map, and the container sets `touch-action: none`. While dragging, the plugin uses `beginStageMotion` with the panning plugin's performance settings (its defaults when it is not registered), emits `onStageMove`, and on release calls `endStageMotion` and the zoom plugin's `updateMinimumZoomStep()`.

### Lifecycle

Setup runs in `onInit` and is retried on `onRender` while the container is missing. Cleanup runs on the `abort` of `getEventsController().signal`, which fires for both `destroy()` and `switchRoom()`: remove instance listeners, cancel timers and frames, destroy the map stage and remove the element the plugin created. The stage may already be destroyed at that point. Nothing runs server side.

## Risks / Trade-offs

- [`_useBufferCanvas` is a Konva internal] → Browser tests check that it is off while the map draws, restored afterwards, and the pixels of semi-transparent shapes at negative coordinates.
- [Images never seen on screen have no downscaled bitmap, so the map decodes the original] → Measure an image-heavy board; draw a flat placeholder for large ones only if it misses the target.
- [The earlier measurements used no images and Node timings are not browser timings] → Benchmark in a real browser before closing the change.
- [A missed pointer release would block refreshes] → Cleared on cancel and blur.
- [HTML text and title editors may not follow a view moved from the map] → Check during navigation work.

## Measurements

One refresh, headless, device pixel ratio 1. The first run had the Konva buffer canvas on:

| Board (2,000 nodes) | Chromium, buffer on | WebKit, buffer on | Chromium, buffer off | WebKit, buffer off |
|---|---|---|---|---|
| Semi-transparent stroked rects | 72 ms | 662 ms | 8 ms | 10 ms |
| Mixed (a third texts, one rect in five semi-transparent) | 28 ms | 232 ms | 15 ms | 17 ms |

With the buffer off, the mixed board takes 2 to 3 ms at 200 nodes and 6 to 9 ms at 1,000. 40 unseen 2048 px images took 278 ms the first time and about 1 ms afterwards in Chromium.

The 50 ms target at 2,000 nodes is met in both browsers.

## Manual checks

With a text editor or a frame title editor open, a click on the map closes the editor and then moves the view, so no overlay is left out of place. The grid follows the move.

