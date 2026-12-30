# Design

## Context

Arrange so far only moves nodes. Resizing is done by the transformer: it scales a node and the type's `scaleReset` turns the scale into its own size attributes (`width`/`height`, ellipse radii, star radii, polygon points, image crop). `allowedAnchors()` says which handles a node has; corner-only means proportional. Frames have no handles (`resizeEnabled: false`) and keep their size in `frameWidth`/`frameHeight`.

## Goals / Non-Goals

**Goals:**
- A matched node is the same as one resized by hand to that size.
- Target, skips, undo, preview and events behave as in align and distribute.

**Non-Goals:**
- Resizing text, strokes, lines, arrows or groups.
- Adding resize handles to frames.

## Decisions

**Each type says which props resize it.** `getResizedProps(node, scale)` returns the size props without touching the canvas, so only size and position are written and preview needs no copy of the node. A test per type compares them with `scaleReset`, the hand-resize path.

**Types opt in** by implementing that method; custom node types stay `not-resizable`.

**Frames redraw their parts on a new size.** `onUpdate` ignored `frameWidth`/`frameHeight`, as frames were never resized.

**Render before closing the undo step,** so a label that grows its node while drawing is part of it.

**Proportional nodes come from `allowedAnchors()`** (corner-only), including ellipses with `keepAspectRatio`, so no second list of types.

**Options:** `{ dimension: 'width' | 'height' | 'both', to?: 'largest' | 'smallest' | { nodeId } | { width?, height? } }`.

**Sizes are compared in board units,** so nodes in containers with different scales end up the same size on screen. Containers need not be shared, since nothing is aligned.

**Frames keep content at its top-left offset.** Only the frame is written.

## Risks / Trade-offs

- [Each type turns scale into size differently] → one test per type with real Konva, comparing with a hand resize.
- [Sticky notes and shape labels may grow to fit their text, ending bigger than the target] → report what was applied; verify in tests.
- [A frame resized around its centre carries its content with it, and content can end up clipped] → accepted for now; to confirm.
- [Writes size, so a teammate's concurrent resize is overwritten] → only size and position are written.
