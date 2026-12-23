# Tasks

## 1. Pixel function and types

- [x] 1.1 Add `nodes/image/adjustments/{types,constants}.ts` with `WeaveImageAdjustments`, ranges, neutral values, clamping and rounding, and the integer Kelvin gain table; verify `npm run types:check` passes in `code/packages/sdk`
- [x] 1.2 Implement the self-contained `kernel.ts` (`applyImageAdjustments`): temperature, saturation, recolour, brightness and contrast in one pass, then sharpness with integer box blur and unsharp mask; verify unit tests for neutral identity, alpha untouched, each control, each recolour, wrong buffer size and out-of-range clamping pass
- [x] 1.3 Add the seeded reference-image test with stored checksums; verify it passes in Node and that sharpness of a half-size copy stays within the documented tolerance
- [x] 1.4 Add Vitest browser mode with Playwright (Chromium and WebKit), a `test:browser` script in `code/packages/sdk` and a CI job in `.github/workflows/code-npm_node-PR_verify.yml`; verify the reference test passes in both browsers locally, and that `grep -c jfrog package-lock.json` prints 0
- [x] 1.5 Export `applyImageAdjustments` and the types from `index.common.ts` (and so `sdk.node`); verify an import from the built `dist/sdk.node.js` works in Node
- [x] 1.6 Document the function and the values in `sdk:api-reference/nodes/image.adoc` and add ledger rows to `AGENTS.md`; verify `docouture build` passes

## 2. Node props and lifecycle

- [x] 2.1 Add `adjustments`, `originalImageId`, `originalImageURL` to `ImageProps`, the schema, `addNodeState` and `updateNodeState`; verify state tests show the fields persisted and absent when unset
- [x] 2.2 Make `onUpdate` set the three props from `nextProps` (undefined when absent); verify a test where undo of the first Apply, then a move, writes a state without the props, and that crop and flip are unchanged
- [x] 2.3 Keep the `image-adjust` lock when a drag or transform ends: release only a `node-drag` or `node-transform` lock, read with `getUserMutexLock`; verify tests in `nodes/__tests__` for drag with and without `image-adjust` held
- [x] 2.4 Document the props, the original-and-reset flow and the lock in `sdk:api-reference/nodes/image.adoc`; verify `docouture build` passes

## 3. Render the adjusted image

- [x] 3.1 Extend the worker source with a render message (fetch, full-size decode, kernel, `convertToBlob`) generated from the same kernel text; verify a test that evaluates the generated worker source in isolation and runs it, and a check against the built `dist` bundle
- [x] 3.2 Add `renderAdjustedImage` to the image node with the original's pixel size, default type, quality 0.92, real blob type, `adjustments.maxPixels` limit, animated-format and load errors, and cancellation; verify unit tests for each scenario in the spec
- [x] 3.3 Compute from `originalImageURL ?? imageURL` after `urlTransformer`, made absolute; verify a test with and without an original, and a test with a relative URL
- [x] 3.4 Run one render in a real browser project test (JPEG and PNG with transparency); verify size, type and alpha in Chromium and WebKit
- [x] 3.5 Add a server-side export test where an image node points to an adjusted file and the exported pixels match; verify it passes with the skia and node-canvas backends
- [x] 3.6 Document `renderAdjustedImage`, its limits and errors in `sdk:api-reference/nodes/image.adoc` and `main:build/nodes/image.adoc`, with the upload-and-`updateNode` example; verify `docouture build` passes and add ledger rows

## 4. Live preview

- [x] 4.1 Extend the worker with preview sessions (open, adjust, close) and the main-thread fallback; verify tests with a fake worker for latest-wins ordering and closing of superseded bitmaps
- [x] 4.2 Split `lod.attach` so the draw function is always installed in the browser and `pickSource` returns the preview bitmap first; verify the existing `lod` tests still pass and new tests show clones, exports and the minimap draw the original
- [x] 4.3 Add `previewAdjustments(node, adjustments | null)` with crop scaling, node-cache handling and no-op on the server; verify tests with downscale on and off, cropped, flipped and rotated nodes, and cache enabled
- [x] 4.4 Clear the preview on `null`, `onDestroy`, deselection and `imageURL` change, and compute from the original so previews do not stack; verify a test for each lifetime scenario and for an already adjusted node
- [x] 4.5 Verify no cost without adjustments: a test that a never-adjusted image creates no worker session and its state has none of the new props
- [x] 4.6 Verify in a browser with a manual check or a Playwright script that the preview shows on this canvas only, and that `exportNodes` of the page ignores it; record the result in the PR
- [x] 4.7 Document `previewAdjustments`, its configuration and lifetime in `sdk:api-reference/nodes/image.adoc` and write the image guide section in `main:build/nodes/image.adoc` (preview, Apply, Reset, server-side exports, CORS requirement); verify `docouture build` passes and add ledger rows

## 5. Integration

- [x] 5.1 Run `npm run verify` in `code/packages/sdk` (lint, tsdoc check, tests, build) and `npm run test:browser`; verify they pass
- [ ] 5.2 Try the build in `weavejs-frontend` with `npm run publish:local` as described in `CONTRIBUTING.md`; verify a manual Adjust, Apply, undo and server export round trip, and that `grep -c localhost package-lock.json` prints 0 in the consumer
- [x] 5.3 Open the PR with `Closes #1363` in the description; verify the linked issue shows in the Development sidebar

## 6. Negate

- [x] 6.1 Add `negate` to the adjustments (type, schema, pixel function, neutral check) and its docs; verify unit tests and reference checksums pass in Node, Chromium and WebKit
- [x] 6.2 Add a rendered-pixel browser test of the preview on a cropped and flipped image; verify it passes in Chromium and WebKit

## 7. Helpers asked by the showcase

- [x] 7.1 Add `areImageAdjustmentsEqual`; verify unit tests pass
- [x] 7.2 Add `canAdjust` on the image node, in the worker with a main-thread fallback, and its docs; verify unit tests pass
- [x] 7.3 Keep other locks when several nodes are dragged or transformed, and unlock the nodes of a half-failed lock; verify unit tests pass
