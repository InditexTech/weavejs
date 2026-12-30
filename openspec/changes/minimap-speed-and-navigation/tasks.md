# Tasks

## 1. Drawing the picture

- [x] 1.1 Add `stage-minimap.browser.test.ts` against real Konva with failing cases for canvas size, semi-transparent shapes at negative coordinates and live layers staying untouched; verify they fail on the current code
- [x] 1.2 Draw the main layer children into the plugin's own canvas with the Konva buffer canvas off, using the low quality flag and `prepareForCapture` with automatic redraws off; verify the tests of 1.1 and the zoom-independence case pass in Chromium and WebKit
- [x] 1.3 Remove the worker, its test and its `tsdown.config.ts` entry, and replace the Konva-mocking test; verify `npm run build` and the sdk tests pass and no reference to `stage-minimap.worker` remains

## 2. Refresh and lifecycle

- [x] 2.1 Add the dirty flag and the 500 ms scheduler that waits for a still board; verify tests for a change during a held pointer, an image finishing loading, a single draw per edit and an emptied board
- [x] 2.2 Set up from `onInit` with retry, and implement `disable()` and `enable()`; verify tests with no zoom or resize plugin and with a late container
- [x] 2.3 Clean up on the events controller `abort`; verify tests that `destroy()` removes the element and that `switchRoom()` leaves one map and no extra listeners

## 3. View and outline

- [x] 3.1 Place picture and outline with one transform over content plus view, with the cached content box and one update per frame; verify alignment tests with padding, far view, zoomed out and no redraw on pan
- [x] 3.2 Follow the stage aspect ratio and size changes; verify a resize test

## 4. Navigation

- [x] 4.1 Implement click to jump and drag with the frozen transform, pointer capture and `touch-action: none`; verify browser tests for each scenario of `stage-minimap/navigation`
- [x] 4.2 Move the view like panning (motion mode, `onStageMove`, minimum zoom step); verify the grid follows, and check by hand with a text editor and a frame title editor open, recording the result in the pull request

## 5. Documentation and checks

- [x] 5.1 Update the plugin guide and API page (navigation, sizing, `fitToContentPadding`), add the change to the 5.18.0 release notes and add the ledger rows in `AGENTS.md`; verify the docs build succeeds
- [x] 5.2 Update the minimap demo brief and demo so clicking the map is no longer out of scope, following the `weave-demos` skill; verify the demo runs and the posters are exported
- [x] 5.3 Benchmark one refresh in a real browser at 200, 1,000 and 2,000 nodes and with an image-heavy board; verify it is under 50 ms at 2,000 nodes or record the result and agree the next step

## 6. Any size and shape

- [x] 6.1 Write failing unit and browser tests for `height`, `setSize`, fitting, navigation on shapes that differ and the detached container
- [x] 6.2 Implement `height` and `setSize`; verify tests, types, lint and build
- [x] 6.3 Update the API page, guide, 5.18.0 release notes and ledger
- [x] 6.4 Publish a snapshot to the local Verdaccio
