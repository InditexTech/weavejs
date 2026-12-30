# Tasks

## 1. Preparation

- [x] 1.1 Archive `add-stage-rulers` and verify `openspec/specs/stage-rulers/` exists and `openspec validate --all --strict` passes
- [x] 1.2 Reproduce in a browser that area export and minimap draw visible guides today, and record the result in `design.md`

## 2. Guides left out of captures

- [x] 2.1 Split the overlay flag into captures and resolution flags, test first; existing ruler export, minimap and motion tests pass
- [x] 2.2 Flag `snappingLayer`; tests show guides absent from area export and minimap and still visible on canvas

## 3. Existing pieces the rulers need

- [x] 3.1 Add `returnTo` and `discard()` to the guide tool, test first, including `Escape` and tool switching; document both in its API page or types
- [x] 3.2 Add `setCustomGuidesVisible` and the delete-on-drop callback to the guides manager, test first, including persisted delete in one transaction; update the snapping API page and fix its `persistence.enabled` default

## 4. Ruler features

- [x] 4.1 Pins and linked visibility; tests for peer and static guides, frames added later, opt-out and missing dependencies
- [x] 4.2 Hit regions and gesture ownership; tests for every scenario of "Pointer ownership"
- [x] 4.3 Drag to create; tests for canvas, frame, each cancel case and tool restore
- [x] 4.4 Click to create; tests for the selected-frame rule and the persistence warning
- [x] 4.5 Drop to delete with its cue, and the value tag; tests including a concurrent change mid-drag
- [x] 4.6 Style tokens for pins, tag and cue with fallback to the guide style; tests pass

## 5. Docs

- [x] 5.1 Update the rulers build and API pages: setup, gestures, linked visibility, style table; `docouture build` passes
- [x] 5.2 Update the rulers demo (drag a guide out, pin, tag, delete); rehearsal gate passes light and dark, posters exported
- [x] 5.3 Add rulers and the export change to the release notes of the shipping version, and update the `AGENTS.md` ledger

## 6. Integration

- [x] 6.1 SDK tests, lint, types check and build pass
- [x] 6.2 Browser check with mouse and touch: marquee and rectangle tool crossing a ruler, pan from a ruler, drag, click, delete, frames, two users
