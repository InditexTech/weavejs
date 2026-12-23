# Design

## Context

See proposal.md. Facts from the current code that shape the approach:

- The image node is a group with a placeholder rect, an internal image and a crop group. The placeholder is destroyed as soon as a thumbnail or the final image is shown. Children are not serialized.
- The internal image's draw function is replaced by the downscaling code (`lod.ts`), which draws a flat placeholder while a bitmap is being made.
- With no thumbnail and no URL, `loadImage` reaches the error state at once and recovers when the URL arrives.
- A failed attempt can set the error state while retries are still scheduled.
- The internal image is mirrored with a negative scale when flipped.

## Goals / Non-Goals

**Goals:** all effects behind one flag, in one module; no change to the load state machine, events or saved state.

**Non-Goals:** video node, upload progress, text in the canvas, blur-up (mockup option B), changing the cursor.

## Decisions

1. **Draw in the scene functions, add no nodes.** A new `loading.ts` wraps the draw functions of the placeholder and the internal image. It draws effects only when the canvas is the layer's on-screen canvas of the live stage, the same test `lod.ts` uses, so exports, clones, the minimap and the server fall through to today's drawing. Alternatives: extra Konva nodes (leak into clones and exports); DOM overlay with CSS (breaks stacking order).

2. **Visual state is derived, not stored in `imageState`.** `waiting` when there is no URL; `failed` only from a separate set filled where the retries are exhausted and cleared when a new load starts; `loading` otherwise. Changing `imageState` would alter events and async element resolution.

3. **The bitmap wait draws the same effects.** `lod.attach` takes a "draw placeholder" callback instead of a fill colour. With effects on, it draws the thumbnail if there is one, else the skeleton, so there is no flat flash between thumbnail and final image.

4. **The fade starts where readiness is announced** (`onImageDisplayReady`), only for ids that were drawn as loading. It uses the canvas alpha while drawing; node opacity is untouched.

5. **One animation per image node handler**, redrawing the image's layer at about 30 fps for sweep and spinner and full rate during a fade. It stops when no live, in-view image needs it. While the stage moves (new `isStageMoving` in `stage-motion.ts`) it skips frames. Alternative: a tween per node, which multiplies redraws.

6. **No caching while effects are active.** A cached group draws to its cache canvas and would freeze the effect. The cache is cleared on entering a loading state and made when the image settles.

7. **Spinner and glyph have a size on screen that follows the image**, up to 40 px, are omitted under 32 px, and undo the flip so they are never mirrored.

8. **The hover cursor stays `style.cursor.loading`** and follows the visual state, so it also covers an upload with no URL. `progress` or the normal cursor were considered; keeping it respects what apps already configure.

9. **Each state has a replaceable draw function** (`renderLoading`, `renderPending`, `renderError`), like `cropMode.selection.anchorStyleFunc`. The library is headless, so the look must not be fixed. The effects module keeps the lifecycle, the animation and the screen-only rule; the built-in drawing lives in `loading-renderers.ts` and is exported. More settings alone, or only reporting the state for the app to draw its own overlay, were considered.

10. **Config:** `style.loading = { enabled, colors: { background, highlight, icon, errorBackground, errorIcon } }`, merged with defaults like the rest of the node config. Timings are constants.

## Risks / Trade-offs

- [Animating redraws the whole layer, so a full board with many loading images could not be panned or zoomed] → Animation frames draw the scene canvas only, are spaced to ten times what a draw costs, stop above 16 ms per draw (retried after 5 s), and are skipped during input.
- [An upload that never finishes looks like loading] → Same as today's grey box; the sweep stops after 60 s.
- [PR #1368 changes the same draw function] → The wrapper composes around whatever `lod.ts` installs; an adjustment preview takes precedence over effects.
