# Tasks

## 1. Alt-drag duplicate

- [x] 1.1 Add `setDuplicateOnAltDrag` and the duplicate drag to the guides manager, test first; tests cover every scenario of "Alt-drag duplicates a guide" with persistence on and off, and one stored write per copy
- [x] 1.2 Turn it on and off with the rulers; tests show a move when the rulers are disabled

## 2. Snapped guides

- [x] 2.1 Route all snap line drawing through one method and add `getSnappedGuides` and `snappingManager:onSnappedGuidesChange`, test first; tests cover drag, resize, keyboard move, clear and no event while the set is unchanged
- [x] 2.2 Light the ruler mark with the `pins.custom.snapped` style; drawing and style fallback tests pass

## 3. Docs

- [x] 3.1 Update the rulers build and API pages and the nodes snapping API page; `docouture build` passes
- [x] 3.2 Add both features to the 5.18.0 release notes and update the `AGENTS.md` ledger

## 4. Integration

- [x] 4.1 SDK tests, lint, types check and build pass
- [x] 4.2 Browser check: `Alt` drag of canvas and frame guides, two users, lit mark on drag and resize, release outside the canvas
- [x] 4.3 Propose an agent eval run with its cost and command (new public API); run only if confirmed
