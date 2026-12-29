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

The rulers show where the selection and the pointer are.

Beats (about 13 s):

1. Rulers on a canvas with two nodes; the pointer value follows the cursor.
2. The cursor selects the rectangle: a band and its two edge values appear on each ruler.
3. It drags the rectangle: band and values follow.
4. Payoff: the cursor moves to empty canvas, the pointer value parts from the selection values (holds 1.8 s).
5. Reset with a cause: the rectangle is dragged back and a click on empty canvas deselects it.

## Screen

Real strings: the ruler numbers only.

Focal object: the rulers.

## Crop

Rulers on the top and left edges, toolbar one gutter in, every node whole.

## Poster

The first frame of the loop, exported with `?frame=initial`.

## Out of scope

Guides, zoom, styling.
