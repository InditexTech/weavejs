# Tasks

Commands run in `code/packages/sdk`.

## 1. Configuration and static states

- [x] 1.1 Add `style.loading` types and defaults (`enabled: false`, colours); verify with `npm run types:check` and a test that partial colours keep the other defaults
- [x] 1.2 Create `nodes/image/loading.ts` with the derived visual state (waiting, loading, failed, ready) and hook the failure and new-load points in `image.ts`; verify with tests for retry, exhausted retries, invalid image, no URL and a later success
- [x] 1.3 Draw the static skeleton, glyph and error card on screen only, including the `lod.ts` placeholder callback; verify with tests that off-screen canvases, server side and the disabled flag draw as before

## 2. Thumbnail and fade

- [x] 2.1 Draw the thumbnail underlay and static spinner, with constant screen size and no mirroring when flipped; verify with tests for thumbnail pending, flip and crop
- [x] 2.2 Fade in at the readiness point; verify with tests that readiness events keep their timing, and that re-renders and URL replacement do not fade
- [x] 2.3 Skip node caching while effects are active and cache once settled; verify with a test with caching enabled

## 3. Animation

- [x] 3.1 Add `isStageMoving` to `utils/stage-motion.ts`; verify with a unit test
- [x] 3.2 Add the shared animation (30 fps, in view only, still while moving, 60 s limit) and stop it on destroy, cleanup and re-initialise; verify with fake-timer tests that no frames run when nothing needs them
- [x] 3.3 Honour `prefers-reduced-motion`; verify with a test with the media query mocked
- [x] 3.4 Measure frame time with 50 loading images against the 8 ms budget in design.md; record the numbers in the PR

- [x] 3.5 Show the loading cursor for every state drawn as loading; verify with tests for no URL, failed and the flag off

- [x] 3.6 Stop a finished load from forcing the cursor; verify with tests for a loading cursor, a tool cursor and a pointer elsewhere

- [x] 3.7 Add `renderLoading`, `renderPending`, `renderError` and `fadeMs`, export the built-in drawings and document them; verify with tests for fallback, flip, a throwing function and a fade of 0

- [x] 3.8 Scale the icons with the image and keep the animation within a time budget, silent during input; verify with unit tests and a 100-image run

- [x] 3.9 Let a low quality clone of the stage draw the downscaled bitmaps, so thumbnails do not decode the originals; verify with unit tests and in a room with 100 large images

## 4. Documentation and checks

- [x] 4.1 Document `style.loading` in `docs/src/modules/main/pages/build/nodes/image.adoc` and `docs/src/modules/sdk/pages/api-reference/nodes/image.adoc` and update the ledger in `AGENTS.md`; verify with `docouture build`
- [x] 4.2 Run `npm run verify` and check all scenarios by hand in a local app, with the flag on and off
