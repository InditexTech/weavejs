# Brief: image-loading

- **Page:** `main:build/nodes/image.adoc` (section "Loading effects")
- **Registry key:** `image-loading`
- **Size:** 960x540 (16:9). The canvas fills the stage, so the PNG posters are opaque; there is no plate or window.
- **Poster alpha:** not required (it fills its stage)
- **Look:** Weave (`weaveTokens(theme)`), light and dark.
- **Chrome:** none. Two halves of a canvas, split by a line, so both images have the same room.
- **Gold example:** `loading` (skeleton at the content's own geometry).
- **Cursor:** none.
- **Behavior source:** `code/packages/sdk/src/nodes/image/loading.ts`

## Story

The same image loads with the loading effects off and on.

Beats:

1. Both load: a flat grey box on the left, a skeleton with a light sweep on the right.
2. Both are ready: the left one swaps at once, the right one fades in.
3. Payoff (holds about 3 s).
4. Reset with a cause: both images are removed and added again.

## Screen

Two labels, "Default" and "Loading effects". The loaded image is a flat illustration (sun and mountains in color), not the `ImageNode` placeholder, which looks too much like the skeleton.

## Poster

The first frame (both loading), also used under reduced motion, where the two states differ the most.

## Out of scope

Thumbnail spinner, broken-picture card (listed in the text of the API reference).
