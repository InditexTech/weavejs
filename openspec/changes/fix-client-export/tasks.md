# Tasks

## 1. Exports settle and release their stage

- [x] 1.1 Add `managers/export/__tests__/export.browser.test.ts` with real Konva covering nodes and area in the four return formats, failed conversions and leftover stages; verify it fails with `npm run test:browser` before the fix
- [x] 1.2 Render the six client-side methods with `toCanvas` and destroy the stage in `finally`, converting with `toBlob` and `toDataURL` plus image load handlers; verify the tests of 1.1 pass in Chromium and WebKit
- [x] 1.3 Change the mocks of `export.test.ts` to behave like Konva (no callback from `toCanvas`); verify `npm test` passes in `code/packages/sdk`

## 2. Area export shows its content

- [x] 2.1 Add browser tests that read pixels of an area export with nodes, an empty part, and a zoomed and panned stage; verify they fail before the fix
- [x] 2.2 Place the area background using the stage position and scale and move it to the bottom of the main layer; verify the tests of 2.1 pass

## 3. Export tools

- [x] 3.1 Call `cancelAction` in a `finally` in the export nodes and export stage tools; verify new tests show the tool ends and `trigger` rejects when the export fails

## 4. Documentation

- [x] 4.1 Update `exportNodes` and `exportArea` in `docs/src/modules/sdk/pages/api-reference/weave/index.adoc` (rejection, area in container pixels) and the ledger in `AGENTS.md`; verify `docouture build` passes

## 5. Integration

- [x] 5.1 Run lint, type check, build and both test suites of the SDK; verify all pass
- [ ] 5.2 Open the pull request with `Closes #1441` and `Closes #1443`; verify both issues are linked
