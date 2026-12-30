# Proposal

## Why

Guides are finished but have no entry point: nothing in the SDK lets a user create one. The rulers (B1, #1430) show positions; this change (B2) lets users create, see and delete guides from them, as design tools do. It completes issue #1324.

## What Changes

With the nodes snapping plugin and the guide tool registered, the rulers gain:

- Dragging from a ruler creates a guide (canvas or frame, taken from where it is released). The previous tool is restored.
- Clicking a ruler creates a guide at that position, in the selected frame when the click is within it, otherwise on the canvas.
- Dragging a guide onto a ruler deletes it.
- A pin on the ruler marks every visible guide, and a tag shows the value of the guide being created or dragged.
- Enabling the rulers shows all guides and disabling them hides them (`linkGuidesVisibility`, default `true`).
- Style tokens for pins, value tag and delete cue.

Changes to existing behavior:

- Rulers now handle primary-button gestures that start on them; other gestures are unaffected. Without the snapping plugin and the guide tool they stay display only.
- **BREAKING** (visual): guides and snap lines are left out of exported images and of the minimap, for every app using the snapping plugin, with or without rulers.

Not in this change: Alt-drag duplicate and snap flash (they need a new issue before #1324 closes), undo of guide changes, a guide tool docs page.

## Capabilities

### New Capabilities

- `stage-rulers/guides`: creating, showing and deleting guides from the rulers, and linked visibility.
- `guides/captures`: guides are not part of exported images or the minimap.

### Modified Capabilities

- `stage-rulers/overlay`: the rulers are no longer purely display only. The spec comes from `add-stage-rulers`, which must be archived first.

## Impact

- `plugins/stage-rulers/`: hit regions, gesture handling, pins, tag.
- `actions/guide-tool/`: discard, restoring the previous tool.
- `plugins/nodes-snapping/`: show or hide a container's guides explicitly, delete on drop, layer flagged as left out of captures.
- `utils/overlay-layers.ts`, export, minimap, stage motion: "left out of captures" and "keeps full resolution" become separate flags.
- Public API additions, semver minor. No change to the stored guide shape; old rooms need no migration.
- Docs, demo, ledger, release notes.
