# Brief: distribute-nodes-tool

- **Page:** `main:build/actions/distribute-nodes-tool.adoc` (top of the page)
- **Registry key:** `distribute-nodes-tool`
- **Size:** 960x540 (16:9). The canvas fills the stage, so the PNG posters are opaque.
- **Poster alpha:** not required (it fills its stage)
- **Look:** Weave (`weaveTokens(theme)`), light and dark.
- **Chrome:** none. Toolbar and a corner of the canvas, every node whole.
- **Scene:** `ArrangeToolScene` (`weave-ui/scenes`), kind `distribute`.
- **Cursor:** kit cursor, `real` style with `ripple`.
- **Behavior source:** `code/packages/sdk/src/utils/arrange.ts` (`getDistributeMoves`)

## Story

Beats (about 10 s): a marquee selects three rectangles with uneven horizontal gaps; a bar appears; the cursor presses Distribute horizontally; the middle rectangle slides so both gaps are equal; the outer two stay; the result holds; the selection clears and the rectangles go back.

## Screen

No real strings. The bar is icons.

## Poster

The first frame of the loop, exported with `?frame=initial`.

## Out of scope

Other modes and axes, compact layout.
