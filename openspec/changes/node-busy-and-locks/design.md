# Design

## Context

`WeaveMutexManager` keeps `userMutexLocked` (one entry per user) and `nodeMutexLocked`. It publishes one object in the awareness field `userMutexLock`, and reacts to a remote user only when that field goes from absent to present or back, so a change of lock in between is not seen. Selection, hover, area selection and the stroke eraser check `mutexUserId !== me`. A drag or transform already releases only its own operation.

## Goals / Non-Goals

**Goals:** several locks per user; a busy state that also holds its owner; rooms with old and new clients keep working.

**Non-Goals:** enforcing locks on the server or on API calls; queueing lock requests.

## Decisions

- **Locks have an id.** `userId -> Map<lockId, lock>`; `nodeMutexLocked` keeps pointing to the owner and the lock id. `setMutexLock` still returns a boolean; a new `acquireNodesLock(ids, { operation })` returns `{ release() }`, or `null` when any of the nodes is already held, by anyone (same for `setNodesBusy`). Internal callers move to `acquireNodesLock`, so none releases by user.
- **The name is not `lockNodes`** because `Weave.lockNodes(nodes)` already sets the saved `locked` attribute.
- **`releaseMutexLock()` releases only the `setMutexLock` lock.** No other code can unprotect a node held by a handle. Today there is only that lock, so existing apps behave the same.
- **Busy is a kind of lock**, not a second mechanism: the same map and awareness data with `busy: true`. The node gets a transient `busy` attribute, dropped by every `serialize()`, and every interaction refuses it, whoever the owner is.
- **One shared guard** answers whether a node can be interacted with; hover, selection, area selection, drag, transform, keyboard move, delete, crop, flip, eraser, align and context menu all call it. A frame or group with a busy descendant cannot be moved or deleted. Today each place checks on its own, which is how the gaps appeared.
- **`keepSelected: true`** keeps the selection and hides the transformer handles, so app panels and `previewAdjustments` stay. Going busy cancels an open crop or drag on the node.
- **`isNodeBusy(id)`** and a change event let an app disable its own controls.
- **Awareness:** publish `userMutexLocks: Lock[]` and also `userMutexLock` with the oldest one. New clients read the list when present, else the old field, and apply the difference between the list they had and the new one. Old clients see one lock per user and may keep showing it until the user holds none.
- **API calls are not blocked**, because the app that marked the node busy has to write the result.

## Risks / Trade-offs

- [Undo can still move or remove a busy node] → not blocked, documented; an app discards a result whose node changed.
- [An app's toolbar or layers tree calls the API] → it must check `isNodeBusy`.
- [An app forgets to release] → busy state is not persisted, so a reload clears it; `release()` is safe to call twice.
- [Old clients can edit a node that is the second lock of a new client] → accepted for mixed versions; documented.
- [Many internal callers to move] → one test per caller that another lock survives it.
