# Tasks

## 1. Cost check

- [x] 1.1 In a throwaway harness, measure memory and pan/zoom frame time of a large board at pixel ratio 2 with and without an extra full-resolution layer; record the numbers in `design.md` and stop for a decision if the frame time grows by more than 2 ms

## 2. Ticks and style

- [x] 2.1 Add `ticks.ts` with tests written first (step ladder, zoom extremes, negative ranges, float precision); verify they pass
- [x] 2.2 Add `constants.ts`, `types.ts` and style merge and colour validation with tests written first (partial merge, invalid colour fallback); verify they pass

## 3. Plugin

- [x] 3.1 Add `WeaveStageRulersPlugin` lifecycle and layer (disabled by default, create and destroy, not listening, overlay flag, stays on top, none server side) with tests written first; verify they pass
- [x] 3.2 Draw strips, corner, ticks and labels, with inset, `formatLabel`, upscale sizing and redraw on fonts and `setStyle`; verify with draw tests
- [x] 3.3 Add the selection band and pointer value with tests written first (multiple nodes, no selection plugin, drag, pointer leave); verify they pass
- [x] 3.4 Export the plugin, types and constants from `index.common.ts`; verify `npm run types:check` and `npm run build`

## 4. Existing code

- [x] 4.1 Destroy overlay layers in the export clone; verify with a new export test
- [x] 4.2 Hide and restore overlay layers in the minimap; verify with a new minimap test
- [x] 4.3 Keep overlay layers at full resolution during stage motion; verify with a new stage-motion test

## 5. Documentation

- [x] 5.1 Write the build page and API page (display-only note, style table with defaults, dark theme example, `:page-symbols:`, `:page-since:`), nav and plugin index entries; verify `docouture build`
- [x] 5.2 Add the live demo with the `weave-demos` skill (brief, rehearsal, both posters); verify the rehearsal gate passes
- [x] 5.3 Add `AGENTS.md` ledger rows; verify `docouture build`. The release notes page is written when the release is prepared, per `AGENTS.md`

## 6. Integration

- [x] 6.1 Run the SDK tests, lint and types check; verify all pass
- [x] 6.2 Check in a browser: pan, zoom, selection drag, export, minimap, upscale mode and a click on a ruler; record the results for the pull request
- [x] 6.3 With the user's approval, open the `enhancement` issue and the pull request that closes it
