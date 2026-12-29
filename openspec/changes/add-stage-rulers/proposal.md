# Proposal

## Why

Weave.js has guides, snapping and selection but no way to read a position on the canvas. Design-tool users expect rulers, and issue #1324 asks for them. This change is the first part (B1): rulers that show information. Creating and editing guides from the rulers is a later change (B2).

## What Changes

- New opt-in `WeaveStageRulersPlugin` (key `stageRulers`), disabled by default.
- Top and left rulers with a corner square, drawn in screen space over the canvas edges, with ticks and labels that adapt to the zoom, world origin at 0 and a `formatLabel(value, axis)` hook.
- A band with its edge values showing the extent of the selection, updated while nodes are dragged or resized.
- A value that follows the pointer along each ruler.
- Styling of every element at construction and at runtime (`setStyle`, `getStyle`), including an `inset` to keep the rulers clear of host UI.
- Rulers are left out of exports and of the minimap, and stay sharp while the stage is panned or zoomed.

Not in this change: any guide feature (create, delete, duplicate, pins, value tag, linked visibility, snap flash) and any pointer handling on the rulers. A click on a ruler acts on the canvas under it.

## Capabilities

### New Capabilities

- `stage-rulers/display`: what the rulers show, when they update, how they are enabled and styled.
- `stage-rulers/overlay`: how the rulers relate to the canvas: pointer events, exports, minimap, layer order and drawing quality.

### Modified Capabilities

None.

## Impact

- New folder `code/packages/sdk/src/plugins/stage-rulers/`; exports added to `index.common.ts`.
- `managers/export/export.ts`, `plugins/stage-minimap/stage-minimap.ts` and `utils/stage-motion.ts` treat flagged overlay layers differently. No change for apps that do not use the rulers.
- New public API, semver minor. Nothing is written to the shared document.
- Docs: build page, API page, navigation, plugin indexes, a live demo, release notes and ledger rows.
- An `enhancement` issue is needed so the pull request gets a changelog entry; #1324 stays open for B2.
