# Proposal

## Why

A custom guide is drawn above the elements, so a click or drag meant for an element can select or move the guide. Users need to lock their guides so they can't be changed by accident.

## What Changes

- One lock for all custom guides, local to the user, off by default.
- Locked guides stay visible and keep snapping, but cannot be selected, dragged, moved, edited, deleted or duplicated with the pointer or keyboard, and do not take clicks meant for what is under them.
- Hovering a locked guide still shows its position.
- An event when the lock changes and another when the user tries to drag a locked guide over empty canvas.

## Capabilities

### New Capabilities

- `guides/locking`: what a lock on the custom guides prevents, what still works, and what is reported.

### Modified Capabilities

None.

## Impact

- `code/packages/sdk/src/plugins/nodes-snapping/`: new methods on the plugin and the guides manager, two events.
- No change to stored data.
- Nodes snapping API page, stage rulers page and the 5.18.0 release notes.
