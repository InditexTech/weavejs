# Proposal

## Why

The stage minimap costs grow with the board, not with the map: one update of a 10000x6000 board takes 1.7 s and about 2.1 GB of canvas memory. It also shows wrong or stale pictures, leaks resources, and cannot be used to move around. See [#1428](https://github.com/InditexTech/weavejs/issues/1428).

## What Changes

- The map is drawn from the main layer only, at map size (width x device pixel ratio). The worker, PNG encoding, blob URLs and hiding of live layers are removed.
- The picture is refreshed only when the board is still, at most every 500 ms. Moving the view updates only the outline.
- The map always covers the content plus the current view, with one transform for picture and outline.
- Users can click the map to jump, and drag the outline to move the view. On by default, with no new option.
- The map takes the aspect ratio of the stage and follows its size, unless a `height` is configured. `setSize(width, height?)` changes the size at runtime.
- Fixes: misaligned outline with `fitToContentPadding`, leaked blob URLs, layers left hidden on very large boards, stale picture after deleting everything or after images load, `disable()` doing nothing, map only appearing with the zoom or resize plugin, remote cursors and guides in the picture, listeners and worker never cleaned up, and semi-transparent or shadowed shapes missing from the picture when the board is panned past them.
- `fitToContentPadding` now means the empty margin inside the map, in map pixels.

## Capabilities

### New Capabilities

- `stage-minimap/rendering`: what the map shows, its size, when it refreshes, how the outline lines up with it, and its lifecycle.
- `stage-minimap/navigation`: moving the view by clicking and dragging on the map.

### Modified Capabilities

None.

## Impact

- `code/packages/sdk/src/plugins/stage-minimap/` rewritten; `stage-minimap.worker.ts` and its `tsdown.config.ts` entry removed.
- Public API: optional `height` in the plugin config, and `setSize()` on the plugin.
- Real browser tests (Chromium and WebKit) replace the tests that mock Konva.
- Docs: plugin guide, API page, demo brief, 5.18.0 release notes and the ledger in `AGENTS.md`.
- Follow-up outside this repository: enable the minimap again in the `weavejs-frontend` showcase.
