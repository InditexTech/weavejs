# Proposal

## Why

The frame title has three problems:
- Its distance to the frame depends on the zoom at the moment the frame is rendered. A frame created while zoomed out shows a different gap than after a refresh at 100%.
- A title longer than the frame is wrapped and silently cut, with no ellipsis.
- It shrinks on screen when zooming out, and apps that want a constant on-screen size (relative to 100% zoom) cannot get it.

## What Changes

- The title is always rendered fully on one line, also when it is wider than the frame. Newlines in the title are shown as spaces; the stored title is unchanged.
- **BREAKING (visual)**: in the existing behavior (`legacy`), the title strip no longer depends on the zoom at first render. It uses the base margin, as at 100% zoom. Long titles stop wrapping and cutting.
- New frame config option `titleSizing: 'legacy' | 'screen'` (default `'legacy'`).
  - `legacy`: the title has a constant size in canvas units, as today.
  - `screen`: font size, margin and strip height scale by `1/zoom`, so the title keeps its 100%-zoom size on screen at every zoom.
- The title hit region, the frame clip and the export rectangle grow to cover the full title. The selection outline, hover, snapping and drop-target detection keep using the frame body only.
- Title layout is recomputed on render, on update, and on zoom change from one place.
- Docs: frame node pages document `titleSizing` and the full-title behavior; `AGENTS.md` ledger rows.

## Capabilities

### New Capabilities
- `frame-node/title`: how the frame title is laid out and rendered: full single line, zoom-independent spacing, `titleSizing`, hit region and export extent.

### Modified Capabilities

None. The existing `frame-node/edge-selection` requirements (title and edges selectable, "Title position stable") keep holding and are not changed.

## Impact

- `code/packages/sdk/src/nodes/frame/{frame,types,constants,hit-region,group-frame}.ts` and a new title layout helper.
- Tests: `frame.test.ts`, `frame-edge-selection.test.ts`, new layout helper tests.
- Docs: `docs/src/modules/main/pages/build/nodes/frame.adoc`, `docs/src/modules/sdk/pages/api-reference/nodes/frame.adoc`, `AGENTS.md` ledger.
- Public API: new optional config option; no removed API apart from the internal `getFrameTitleHeight` helper.
- No changelog edit; the PR needs its own issue linked with `Closes #<n>`.
