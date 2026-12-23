# Proposal

## Why

A user can hold one mutex lock at a time, so two background jobs on two images (remove background on one, apply adjustments on another) take each other's lock away. A lock also only stops *other* users: while an image uploads, an app has to turn off `listening`, hide the transformer and deselect by hand on its own client.

## What Changes

- A user can hold several locks at once: `acquireNodesLock(ids, { operation })` returns a handle with `release()`.
- New busy state: `setNodesBusy(ids, { operation, keepSelected })` returns a handle. A busy node cannot be hovered, moved, transformed, cropped, flipped, aligned or deleted from the canvas, by its owner or by anyone else. It cannot be selected either, unless `keepSelected` keeps an existing selection, without handles.
- `isNodeBusy(id)` and a change event, so an app can disable its own controls.
- The lock information sent to collaborators carries the list of locks, and keeps the old single-lock field for older clients.

## Capabilities

### New Capabilities
- `node-locks`: locks on nodes, several per user, and the busy state.

### Modified Capabilities

## Impact

- `managers/mutex`, every internal caller of `setMutexLock` / `releaseMutexLock` (drag, transform, text editing, shape labels, frame title, crop), one shared guard used by selection, hover, keyboard move and delete, eraser, align, context menu and parent frames and groups, `Weave` public API, awareness data.
- Docs: the Weave API reference.
