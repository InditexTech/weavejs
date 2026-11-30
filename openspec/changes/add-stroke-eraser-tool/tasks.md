# Tasks

## 1. Safety net and public geometry

- [x] 1.1 Add golden tests of the current draw output of a stroke with no look, with a legacy-outline look and with a round-outline look (points and look in, drawn path out) and verify they pass on unchanged code
- [x] 1.2 Expose the rendered centerline and half-widths from `WeaveStrokeNode` for strokes with and without a look, reusing `lookGeometry` and the legacy spline path, and verify unit tests that the result equals what is drawn for each case at two zoom levels, plus that 1.1 still passes
- [x] 1.3 Document the accessor in the SDK API reference for the stroke node (`nodes/stroke.adoc`), add its ledger row in `AGENTS.md`, and verify the docs build

## 2. The pure erasure module

- [x] 2.1 Create `nodes/stroke/render/erasure.ts` with the types of an erasure, `readErasures` that leaves out what is not well formed, the holes of an erasure and whether a hole holds a point, and verify unit tests for every shape, for malformed entries, and that the holes are kept until the erasure grows
- [x] 2.2 Add `clipOutHoles`, one even-odd clip for each hole that reaches an area, and verify tests that each hole is one clip, that holes out of the area are left out and that no call is made when none reaches it
- [x] 2.3 Add `visibleExtent` and `touchesInk`, which look along the centerline at steps of a screen pixel, also within a long straight stretch, and verify tests for the middle erased, an end erased, a stroke covered, a broad stroke covered only by several passes, a sliver that shows, a stroke of two points, and a hole that only crosses the box of a diagonal line
- [x] 2.4 Add `simplifyPoints`, `compactErasure` and `scaleErasure`, and verify tests that no sample is farther than the tolerance from the reduced path, that a straight path is two points and a click one, and that a square follows a scale exactly while a circle takes the mean scale

## 3. Erasures in the stroke renderer

- [x] 3.1 Draw the stroke inside the clips of its saved erasures and of the local mask, in every draw path, drawing exactly as before when none reaches the ink, and verify pixel tests with a real canvas
- [x] 3.2 Add the non-serialized erase mask attribute to the stroke node, keep it out of `serialize`, and verify a serialize test
- [x] 3.3 Make the box and pick area of a stroke with saved erasures follow the clipped ink, and verify tests with real Konva
- [x] 3.4 Scale the erasures in `scaleReset` with the points, and verify tests for a uniform and an uneven resize and for a stroke without erasures
- [x] 3.5 Document the saved field, the local mask, the box and the pick area in the stroke node API reference, and verify the docs build

## 4. The action

- [x] 4.1 Create `WeaveStrokeEraserToolAction` with state, constants and types, registered separately from `eraserTool`, and verify the action triggers, activates and cleans up
- [x] 4.2 Add the `shape` and `size` props, convert a circle and a square into the space of a node, show a ring of the shape, rebuild it when `updateProps` changes either, and verify tests
- [x] 4.3 Implement pointer handling: size converted per sample with the zoom, one path for each stretch of a drag over a stroke, and Esc cancel; verify tests for zoom changes, fast drags, a stroke reached late in a drag and that Esc leaves no mask and writes nothing
- [x] 4.4 Implement the preview: filter to `nodeType === 'stroke'`, skip locked and mutex-locked nodes, set and clear masks; verify tests
- [x] 4.5 Implement the commit in one `stateTransactional` under a mutex lock, and verify tests
- [x] 4.6 Export the action and the erasure types from the SDK and verify the public index test and a type check

## 5. Pieces

- [x] 5.1 Add `render/visible-range.ts`: the cut type and its reader (`readVisibleRange`, which leaves out what is not well formed), the arc position of a cut (`arcOfCut`, which uses `at` where a line crosses itself), the slice of the line between two cuts (`sliceLine`), the window of a piece (`windowOf`) with a plane at each cut, and `scaleRange`; verify 39 unit tests
- [x] 5.2 Build the keep region of a piece (`keepRegionOf`): a polygon for each step of its simplified line, a 32-sided disc at each vertex, and the discs near a cut trimmed by its plane, wound the same way; verify tests for the ink, the margin, the ends, the corners, the cut planes and the winding
- [x] 5.3 Plan the pieces (`planPieces`): the stretches of the window that show once the erasures are out, a cut in the middle of each gap, stretches under a pixel not kept, a single stretch not split; verify tests
- [x] 5.4 Stroke node: draw a piece's stretch with its keep region before the erasure clips, the box and pick area of a piece, `getVisibleWindow` and `getPiecePlan`, the cuts scaled by `scaleReset`, and `seedId` for the variation (`seedOf`); verify box, pick, save and resize tests, and pixel tests that the pieces together draw the stroke as it is drawn whole for every look, for every brush instrument at three zooms, with dash, with variance seeded and not, cut again, resized, and for a line that crosses itself
- [x] 5.5 Tool: the commit writes each changed stroke as its pieces, in one transaction: the first keeps the id and place, the others are added after it with new ids and the seed of the stroke, each keeps the erasures that reach its ink, and a stroke with nothing left is removed; verify tool tests for the split, the undo step, the order of the pieces, a second cut, an end trim, several strokes in one transaction, locks and failures
- [x] 5.6 Export the cut and range types from the SDK entry point
- [x] 5.7 Check in the playground and Showcase: erase across a Brush stroke with a circle and square, select and move one piece independently, resize and erase it again, and verify undo and redo of the split

## 6. Docs, specs and integration

- [x] 6.1 Write the API reference page `sdk:api-reference/actions/stroke-eraser-tool.adoc` and the build page `main:build/actions/stroke-eraser-tool.adoc` for the pieces and the documented limits, and add the visible range section to the stroke node page
- [x] 6.2 Add the ledger rows for the new module in `AGENTS.md`, and verify `docouture doctor` passes
- [x] 6.3 Update the OpenSpec change (proposal, design, specs and tasks) to the split model, and verify `openspec validate add-stroke-eraser-tool --strict` passes
- [x] 6.4 Update the body of issue #1313 to describe the pieces and the documented limits
- [x] 6.5 Run the SDK test suite, lint, type check and the docs build, then make one signed commit and push once

## 7. Review follow-ups

- [x] 7.1 Set `touch-action: none` while the tool is active and restore it, count only the pointer that began the erase, drop an erase when a pinch begins, and verify tests for each, and for a browser cancelling the pointer
- [x] 7.2 Catch failures of the write inside the lock callback, take the previews off and log, and verify tests that no lock is held after a failed write and that the next erase works
- [x] 7.3 Skip a stroke as a target while its last erase is landing, and verify tests for a quick second erase and for a host that never answers
- [x] 7.4 Look along the centerline, not only at its points, to decide whether the eraser reaches the ink and what is left, which a straight stroke of two points showed in a browser, and verify tests at the unit level and through the action
- [x] 7.5 Verify in Showcase that a cut piece's selection frame hugs its ink, and verify with Konva that the gap and former padding cannot select either piece
