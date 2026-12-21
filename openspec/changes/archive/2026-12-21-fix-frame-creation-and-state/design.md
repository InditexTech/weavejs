# Design

## Context

The frame node builds three internal pieces: `${id}-selector` (title group), `${id}-group-internal` (children container) and `${id}-selection-area` (hit rect). No `${id}-selector-area` exists, so the frame tool and `WeaveNode.hide()` look up a dead id. Other tools select their node by its plain id. The first render already sizes the title with `getFrameTitleHeight(measured, margin, zoom)` from `nodes/frame/hit-region.ts`; `onUpdate` re-derives it without the zoom. See proposal.md for motivation.

## Goals / Non-Goals

**Goals:**
- Fix the five defects of issue #1345 with the smallest code change.
- Keep tests and docs in line with the fixed behavior.

**Non-Goals:**
- Per-frame border color or width.
- Changing the frame tool to click-and-drag creation. Docs are corrected to describe single click.

## Decisions

- **Select the frame group, `#${frameId}`.** Matches the other tools. Alternative: select `${id}-selection-area`; rejected, since selection operates on node instances and that rect is an internal child.
- **Select after render when the node is not there yet.** `addNode` only writes the Yjs state and the Konva node renders later, so `cleanup()` waits for `onNodeRenderedAdded` for that id (ignoring the event emitted before the node is attached) and selects the node then. The listener is removed once it matches, and on the next `trigger()` so it cannot leak. Same pattern as the paste plugin.
- **Remove the dead id from `hide()`.** The frame id is already in the filtered list, so nothing replaces it.
- **Event payload `{ nodeId }`.** Same shape as `WeaveImageToolActionOnAddedEvent`. Additive for existing listeners.
- **Drop border writes in `updateNodeState` instead of supporting per-frame borders.** The frame border comes from `this.config`, the hit regions use `borderWidth`, and the drop-target restore logic assumes it. Supporting per-frame borders is a feature and belongs in its own issue. `create` and `addNodeState` still store `borderColor` and `borderWidth` props, so nothing changes for stored state.
- **`onUpdate` keeps the title strip height chosen at the first render and only follows the change in measured text height.** The first render sizes the strip zoom-aware; the `onZoomChange` listener never resizes it, and existing test F.5b requires the title not to move when an update happens at another zoom. Re-deriving the height from the current zoom (alternative) would make the title jump after any zoom change; resizing on zoom change would be a larger change than this bug fix. No new spec delta: this restores the existing "Title position stable" scenario in `frame-node/edge-selection`.

## Risks / Trade-offs

- [Apps that relied on `stroke` holding the title or background from `addNodeState`] → Unlikely, since the value had no visible effect; call it out in the PR.
- [Apps passing `borderColor` to `updateNodeState` expecting a visible change] → It never had one; the values are now ignored instead of polluting `stroke`.
- [Custom guides crash when removing a frame] `extractGuidesFromMetadata` returned `undefined` for metadata without guides, so `onStateMetadataChange` left `customGuides` undefined and `deleteContainerGuides` threw. It now always returns an object. Found while testing this change.
