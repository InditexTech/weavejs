# Brief: stage-rulers

- **Page:** `main:build/plugins/stage-rulers.adoc` (top of the page)
- **Registry key:** `stage-rulers`
- **Size:** 960x540 (16:9). The canvas fills the stage, so the PNG posters are opaque; there is no plate or window.
- **Poster alpha:** not required (it fills its stage)
- **Look:** Weave (`weaveTokens(theme)`), light and dark.
- **Chrome:** none. Toolbar, canvas and the two rulers. Every node is shown whole.
- **Gold example:** `freeform-drag` (keep: grab offset, a drag that reports each frame; change: rulers instead of a grid slot).
- **Cursor:** kit cursor, `real` style with `ripple`.
- **Behavior source:** `code/packages/sdk/src/plugins/stage-rulers/`

## Story

The rulers show where the selection and the pointer are, and give guides.

Beats (about 20 s):

1. Rulers on a canvas with two nodes; the pointer value follows the cursor.
2. The cursor selects the rectangle: a band and its two edge values appear on each ruler.
3. It drags the rectangle: band and values follow.
4. The cursor moves to empty canvas, the pointer value parts from the selection values.
5. Payoff: a horizontal guide is dragged out of the top ruler; its value and its mark show on the left ruler (holds 1.6 s).
6. The guide is dragged back onto the ruler, which turns red, and is deleted.
7. Reset with a cause: the rectangle is dragged back and a click on empty canvas deselects it.

## Screen

Real strings: the ruler numbers only.

Focal object: the rulers.

## Crop

Rulers on the top and left edges, toolbar one gutter in, every node whole.

## Poster

The first frame of the loop, exported with `?frame=initial`.

## Out of scope

Vertical and frame guides, click to create, zoom, styling.
