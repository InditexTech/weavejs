# Design

## Context

Images are drawn by the image node (`nodes/image/image.ts`). Downscaled bitmaps are made by `lod.ts` through `bitmap-worker.ts`, a Web Worker built from a source string (a Blob URL), so the worker cannot import modules. `lod.ts` installs a `sceneFunc` on the internal Konva image only when downscaled drawing is enabled; it already draws a replacement bitmap only for the live stage's layer canvas, so clones (exports, thumbnails) and the minimap keep drawing the original. `onUpdate` merges new props with `setAttrs`, so a prop absent from the next state stays on the live node. The drag and transform handlers in `nodes/node.ts` call `releaseMutexLock()`, which releases whatever lock the user holds. 5.14.0 reloads an image node when its `imageURL` changes.

See proposal.md for the approach: preview live, commit a real image.

## Goals / Non-Goals

**Goals:**
- One pixel implementation used by the preview, by the render and by apps and backends.
- Identical bytes from that implementation in every supported browser and in Node, proven in CI.
- No cost for images that are never adjusted.

**Non-Goals:**
- UI, upload, storage, the image library (app and backend concerns).
- A filter applied at draw time in renderers, GPU or WebGL paths, artistic effects.
- Tiled processing of images above the canvas limit.

## Decisions

- **In-house maths, no dependency.** The operations are a colour matrix, lookup tables and an unsharp mask. Konva filters lack temperature, sharpen, washout and tint and use floating point. wasm-vips (about 12 MB, 0.0.x) and photon (WASM, 0.3.x) add weight for every SDK user and a binary to load inside the worker. The public function is the same if this changes later.
- **Layout.** `nodes/image/adjustments/` with `types.ts`, `constants.ts` (ranges, Kelvin table), `kernel.ts` (the pixel function), `preview.ts` (preview sessions and drawing), `render.ts` (render and limits) and `worker-source.ts` (message handlers). `image.ts` only delegates, as it is already about 2,000 lines.
- **Kernel is one self-contained function.** It declares every helper inside itself and imports nothing, so its source text (`Function.prototype.toString`) is placed into the worker source next to the existing code. The module exports the same function for the main thread, Node and tests. A test evaluates the generated worker source in isolation to prove it has no outside reference. Alternatives: bundle the worker at build time (changes `tsdown` and `vitest` configuration), or ship a separate worker file (the app would have to serve it, which the Blob approach avoids).
- **Determinism by integer maths.** Values are clamped and rounded to integers first. Colour matrices use Q16 fixed point. Brightness and contrast are one 256-entry table per channel built with integers. Temperature uses a constant table of integer gains per 100 K step from 1500 to 11500 K, normalised to keep luminance, instead of a `log`/`pow` curve, because engines may differ in the last bit of those. Blur is three integer box passes with a radius of `round(longSide * 0.004)` (minimum 1), and the unsharp mask is `orig + amount * (orig - blur) / 100` with integer division. The guarantee covers the kernel only; JPEG and PNG decode and encode are not byte-identical across engines, so tests compare kernel output on raw pixels.
- **Reference test without binary fixtures.** A seeded integer generator builds a small RGBA image; a checksum and sample pixels of each adjustment are stored in the test. The same test file runs in Node (default project) and in Vitest browser mode (Chromium and WebKit through Playwright). The browser project is a separate `test:browser` script and CI job so the unit run stays fast.
- **Preview computes from the original, in the worker.** A new message opens a preview session: the worker fetches `originalImageURL ?? imageURL` (URL after `urlTransformer`, made absolute), decodes it reduced to at most 1600 px on the long side (configurable) and keeps the pixels. Each slider change posts only the adjustment; the worker runs the kernel on a copy and transfers an `ImageBitmap` back. The main thread keeps one preview per node and numbers requests, so only the latest result is drawn and older ones are closed. Files go to the same worker as before (`hash(url)`), which already holds the downloaded blob. Without a worker or `OffscreenCanvas` the same steps run on the main thread; if that is not possible the preview does nothing.
- **Preview drawing hooks into the existing draw function.** `lod.attach` is split: the draw function is always installed in the browser, `pickSource` returns the preview bitmap first (same live-stage and layer-canvas conditions, and only for the shape the preview is for, not for a clone that shares the draw function, so clones, exports and the minimap keep the original) and the downscale logic stays gated by `isEnabled()`. A preview bitmap has the original's aspect ratio, so the existing crop-ratio scaling in `attach` is reused; flip is a node transform and needs nothing. While a node has a preview, node caching is skipped and its cache cleared, because a cache canvas is not the layer canvas.
- **Preview lifetime.** Cleared by `previewAdjustments(node, null)`, `onDestroy`, deselection (a listener of `onNodesChange` that checks `isNodeSelected`) and `onUpdate` when `imageURL` changes. A change of `imageURL`, and `null` while the image is being replaced, do not clear at once: the preview is marked and goes when the new image has loaded or failed, because clearing at the update would show the unadjusted previous image until the adjusted file loads. Not on `onSelectionCleared`, which only fires for Ctrl/Cmd pointer-down. Values that arrive while one is computed are replaced by the newest; a finished computation is always drawn, so a continuous drag is never starved.
- **Render in the worker.** A render message fetches the original, decodes it at full size, draws it into an `OffscreenCanvas` of the same size, runs the kernel on `getImageData`, and returns `convertToBlob({ type, quality })`. A pixel limit (default 16,777,216, configurable as `adjustments.maxPixels`) is checked right after the decode and before any canvas is created, because iOS Safari silently returns a blank canvas above it (the header is not read, so the decode of a huge image is not avoided). Animated images (any GIF, animated PNG and animated WebP, found by reading the first bytes of the file, as a download can have a wrong content type) are rejected. If the requested type is not produced, the real `blob.type` is returned and documented, with no silent re-encode. When `type` is omitted the original's JPEG, PNG or WebP type is used, and PNG for any other.
- **Props lifecycle.** `onUpdate` sets `adjustments`, `originalImageId` and `originalImageURL` explicitly from `nextProps` (undefined when absent), as it already does for `cropInfo`, so undo, Reset and remote updates clear them. The schema, `addNodeState` and `updateNodeState` list the new fields.
- **Lock.** Drag and transform release only a lock whose operation is `node-drag` or `node-transform`, read with `getUserMutexLock` for the current user. A drag that cannot take the lock because `image-adjust` is held already runs without one, as today.
- **Alternatives rejected for the product approach:** a draw-time filter (every render path needs it; node-canvas has no `filter`, Safari ignores it, older backends miss it) and a server job (no live preview). Detail in InditexTech/weavejs#1363.

## Risks / Trade-offs

- [`Function.toString` output is changed by a minifier or by `keepNames` helpers] → the isolation test runs against the built bundle (`dist`) as well as the source; keep the kernel free of class and decorator syntax.
- [Content Security Policy blocks Blob workers] → main-thread fallback for preview; render rejects with a clear error when neither path works.
- [A 12 MP render occupies one pool worker for about a second and delays downscaled bitmaps hashed to it] → accept in the first version; measure, and give render its own worker if needed.
- [Cross-origin images cannot be read] → the worker fetch uses `cors` like the existing one; a failure rejects with the existing error shape. The app must serve images from a CORS-enabled origin, documented.
- [Default pixel limit is low for desktop] → configurable through `adjustments.maxPixels`; documented with the reason.
- [Different engines still differ in JPEG decode or encode] → the guarantee and the tests are about the kernel; the docs say so.
- [Adds Playwright and a browser to CI] → separate job; the lockfile is regenerated against the public registry (`grep -c jfrog package-lock.json` must print 0).
- [WebP encode unsupported in Safari] → the real blob type is returned and documented.
