# Design

## Context

`onUpdate` reads the old `imageURL` before `setAttrs(nextProps)`. `forceLoadImage` already clears `imageTryoutIds` and loads without the fallback. `onUpdate`'s "Loaded" branch never sets `internalImage.image`, so the old bitmap stays until `loadImage`'s `onLoad` swaps it. The crop mutex lock is advisory: `updateNode`, undo and MCP do not check it.

## Decisions

- **Trigger**: `actual !== '' && next !== '' && actual !== next`, on raw strings. Moves, resizes, crops and flips keep the string, so they never reload. The local upload sets the attribute first, so it sees no change.
- **Stale loads**: `preloadImage` captures the element it created and ignores `onload`/`onerror` if `this.imageSource[id]` is no longer that element. Clearing the tryout timer alone does not stop a late A.
- **Retries**: reset `imageTryoutAttempts[id]` on URL change.
- **Failure keeps the old bitmap**: a reload that fails while a previous bitmap is drawn sets `error: true` and a `reloadFailed` marker; `onUpdate` skips the corrupted-image branch while it is set. A successful load clears it.
- **Open crop**: only the owner (`this.imageCrop` set and `cropping` true on the node) runs `closeCrop(CANCEL)`, then `forceLoadImage`. Other clients just reload and receive `cropping: false` from the owner. Blocking URL changes during a crop is out of scope (the lock is advisory).

## Risks

- Cancelling a crop discards the owner's crop work, which is invalid against a new bitmap anyway.
- A different pixel size relies on the existing `imageInfo` crop handling; callers should update `imageInfo` and `uncroppedImage`, or reset the crop (documented).
