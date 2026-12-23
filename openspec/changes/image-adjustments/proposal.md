# Proposal

## Why

Moodboard apps built on Weave.js need the picture adjustments users know from Office: sharpness, brightness, contrast, saturation and temperature, plus one-click recolour (black and white, sepia, washout, tint) and negate. The result must show wherever the image shows, including server-side exports (skia and node-canvas), thumbnails, Safari and backends pinned to older SDK versions. A filter applied at draw time would have to be added to every render path, so the SDK commits a real image: preview live on the client, then render the adjusted picture at full resolution and let the app upload it. This is possible now because 5.14.0 reloads an image node when its `imageURL` changes. See InditexTech/weavejs#1363.

## What Changes

- New pure pixel function `applyImageAdjustments(pixels, width, height, adjustments)` and the `WeaveImageAdjustments` type, exported from the SDK. Neutral values return the input unchanged. Same bytes in browsers and Node.
- New `WeaveImageNode.previewAdjustments(node, adjustments | null)`: a display-only preview on the local canvas. It is not part of the state and is ignored by clones, copy and paste, `exportNodes` and `exportNodesServerSide`. It is computed from the original image, so edits never stack.
- New `WeaveImageNode.renderAdjustedImage(node, adjustments, { type, quality })`: renders the adjusted picture at the original's pixel size in a Web Worker and returns a `Blob`. The app uploads it.
- Optional, typed node props `adjustments`, `originalImageId` and `originalImageURL`, in the schema and in `addNodeState` / `updateNodeState`.
- `onUpdate` clears `adjustments`, `originalImageId` and `originalImageURL` from the live node when the next state has none (undo of the first Apply, Reset), so stale values are not written back by the next move or resize.
- The `image-adjust` mutex lock held while adjusting survives moving or resizing the image.
- The adjustment code is written in-house: no new dependency.
- Not in scope: UI, upload and storage (the app owns them), artistic effects, adjusting several images at once, animated GIFs.

## Capabilities

### New Capabilities
- `image-node/adjustments`: adjustment values and pixel maths, local preview, full-resolution render, node props and their lifecycle (apply, re-edit, reset, undo).

### Modified Capabilities

## Impact

- `code/packages/sdk/src/nodes/image/`: new files for the pixel maths and the render worker; changes in `image.ts` (`onUpdate`, schema, state helpers, preview draw hook, lock), `lod.ts`, `bitmap-worker.ts`, `types.ts`, `constants.ts`; exports in `index.common.ts`.
- Tests in `code/packages/sdk/src/nodes/image/__tests__/`, plus a browser-mode test project (Vitest browser mode with Playwright) added to the SDK and to CI to prove identical bytes in a browser and in Node.
- Docs: `main:build/nodes/image.adoc`, `sdk:api-reference/nodes/image.adoc`, ledger rows in `AGENTS.md`.
- Related, out of this repository: weavejs-frontend#266 (UI, upload, Apply and Reset) and weavejs-backend#227 (library link between versions). Server-side exports need no backend change.
- Depends on `image-url-reload` (already in 5.14.0).
