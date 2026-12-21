# Tasks

## 1. Title layout

- [x] 1.1 Add `titleSizing: 'legacy' | 'screen'` to `WeaveFrameProperties` and `WEAVE_FRAME_NODE_DEFAULT_CONFIG` (default `'legacy'`) in `code/packages/sdk/src/nodes/frame/{types,constants}.ts`. Verify with `npx tsc --noEmit` in `code/packages/sdk`.
- [x] 1.2 Add a title layout helper (scale factor, font size, strip height, display text with newlines as spaces) in `code/packages/sdk/src/nodes/frame/title-layout.ts` and replace `getFrameTitleHeight`. Verify with new unit tests for both modes and for newlines.
- [x] 1.3 In `frame.ts`, render the title without fixed width, with `wrap: 'none'` and no ellipsis, and add `layoutTitle()` that sets font size, text, strip height, `y`, hit region and clip; expose it as `frame.layoutTitle` (typed in `group-frame.ts`). Verify with `frame.test.ts` title tests.
- [x] 1.4 Call `layoutTitle()` from `onRender`, `onUpdate` and the `onZoomChange` listener. Verify with `frame-edge-selection.test.ts` F.3, F.5 and F.5b, adapted to the new behavior, plus a test that a frame rendered at 25% and at 100% has the same title gap.
- [x] 1.5 Extend `buildFrameHitFunc` with an optional `titleWidth`, and make `getExportClientRect` use `max(containerArea.width, title.width)`. Verify with tests: a click past the right edge of a long title hits, the export width covers the title, and `getClientRect` of the frame does not change.

## 2. Docs and wrap-up

- [x] 2.1 Document `titleSizing` and the full-title behavior in `docs/src/modules/sdk/pages/api-reference/nodes/frame.adoc` (config type, table, defaults) and `docs/src/modules/main/pages/build/nodes/frame.adoc`. Verify with `npm run build` in `docs/`.
- [x] 2.2 Add ledger rows to `AGENTS.md` for both pages. Verify the table format.
- [x] 2.3 Run lint, `tsc --noEmit` and the full SDK suite, and `openspec validate frame-title-sizing --strict`. The PR needs its own issue and `Closes #<n>`; do not edit `code/CHANGELOG.md`.
