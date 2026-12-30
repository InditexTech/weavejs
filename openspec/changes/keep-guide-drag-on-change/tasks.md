# Tasks

## 1. Baseline

- [x] 1.1 Branch from a `main` that contains PR #1459; verify `setDuplicateOnAltDrag` exists in `nodes-snapping.custom-guides.ts`
- [x] 1.2 Reproduce in a browser with two users: drag cut off by a peer change, and a frame guide after a peer moves the frame; record both results in `design.md`

## 2. Keep the drag

- [x] 2.1 Add a test file with the real Konva for a change during a press, a change during a drag and a peer moving the dragged guide; verify the tests fail before the fix
- [x] 2.2 Make rendering remove only the nodes without a guide and stop the metadata listener from hiding all guides; verify the 2.1 tests pass and tests for a peer deletion, a deleted frame and hidden static guides leave no node
- [x] 2.3 Keep the position of a dragging node on redraw and draw no value tag during a drag; verify with tests for pan, zoom and a frame moved during the drag
- [x] 2.4 Make a `dragend` without a pointer event write nothing, updating existing tests that call `dragend` without an event; verify with tests for hidden guides and a pointer over a ruler
- [x] 2.5 Keep the unsaved `Alt` copy through a redraw; verify with tests that a change mid-drag still creates the copy and a deleted frame creates none

## 3. Frame guides

- [x] 3.1 Not needed: 1.2 did not reproduce the lag (see `design.md`)

## 4. Integration

- [x] 4.1 Add the fix to `docs/src/modules/main/pages/release-notes/5.18.0.adoc`; verify the docs build passes
- [x] 4.2 Run the SDK tests, type check and lint; verify they pass
- [x] 4.3 Check the delta spec scenarios in a browser with two users, with the rulers enabled and disabled
