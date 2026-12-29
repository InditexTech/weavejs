# Tasks

## 1. Groundwork

- [x] 1.1 Move the measure geometry to `nodes/measure/geometry.ts` and use it from `onRender`, `onUpdate` and the handle positions; verify new unit tests and the existing measure tests pass
- [x] 1.2 Reject points less than 1 screen px apart in the tool (keep waiting for the second point) and on handle release (restore the previous point); verify with tests that no `NaN` geometry or node is produced
- [x] 1.3 Compute the separation drag from the current attributes; verify with a test that drags an endpoint and then the separation handle without a jump

## 2. Snap engine

- [x] 2.1 Add the pure point resolver (corners, per-axis guides, 45 degree lock, bypass, tolerance by zoom); verify unit tests cover every scenario of `measure-node/angle-lock` and the resolution cases of `measure-node/snapping`
- [x] 2.2 Add the `getSnapPoints()` node hook with the frame, measure and connector cases; verify tests for a rotated node, a node inside a frame, a titled frame and a measure
- [x] 2.3 Add the public guide methods to the snapping plugin, extracting the existing collection; verify new tests and that the current snapping tests still pass
- [x] 2.4 Document the hook and the plugin methods in the node and snapping plugin API reference pages; verify `docouture build` passes

## 3. Snapping in the tool and handles

- [x] 3.1 Add the `interaction.snapping` config and use the resolver for both clicks and the preview, reacting to `Shift` and `Cmd/Ctrl` without pointer movement; verify with tool tests, including snapping disabled and no snapping plugin
- [x] 3.2 Use the same resolver for the endpoint handles, anchored on the other endpoint; verify with node tests
- [x] 3.3 Show and clear the corner marker and guide lines; verify with tests that release and `Escape` leave nothing behind

## 4. Parenting

- [x] 4.1 Add the "innermost frame that holds all geometry" function and use it when the tool creates a measure; verify tests for every creation scenario of `measure-node/parenting`, including a rotated frame
- [x] 4.2 Re-check on handle release and flip, in one undo step and keeping the selection, skipping grouped measures; verify tests for move out, move in, undo, group and remote update

## 5. Three-click mode and steps

- [x] 5.1 Add the tool `mode` config, the third state and the full preview on the utility layer; verify tool tests for both modes, either side and `Escape`
- [x] 5.2 Add `interaction.separationStep` and `Shift` stepping in three-click mode and on the separation handle; verify tests with the default and a custom step

## 6. Docs

- [x] 6.1 Update the Measure node and tool guide pages (snapping, keys, three-click mode, frame rule) and API reference pages (new config; fix `frontSize`/`frontFamily` to `fontSize`/`fontFamily`); verify `docouture build` passes
- [x] 6.2 Add the changed pages to the documentation ledger in `AGENTS.md` as unreleased; verify each edited page has a row

## 7. Integration

- [x] 7.1 Run the SDK tests, type check, lint and build in `code/`; verify all pass
- [x] 7.2 Try both modes in a running app (`npm run publish:local`), with zoom, a rotated node and a frame, including undo with two users; verify against the four specs

## 8. Follow-ups from testing

- [x] 8.1 Mark the snapped point on guide snaps; verify tests
- [x] 8.2 Start two-click measures outside the measured node with a configurable `separation`; verify tests for the four sides
- [x] 8.3 New default look, configurable ends, box, text position and extension gap; verify tests, docs and a browser check
- [x] 8.4 CAD-style extension lines: overshoot past the measure line by default, configurable gap from the measured points (0 by default); verify tests and docs
- [x] 8.5 Linear (horizontal or vertical) measures, opt-in through the tool `direction`; verify tests, docs and a browser check
- [x] 8.6 Selection state: selection color, ringed handles, grip on the measure line, clean captures; verify tests, docs and a browser check
