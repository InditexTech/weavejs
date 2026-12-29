# Design

## Context

See `proposal.md` for the motivation.

- Guides live in `weaveMetadata` as `guides`: a map from container id (the main layer or a frame) to a list of guides.
- `persistGuides()` builds that whole map from the local copy and passes all metadata to `saveMetadata()`.
- `saveMetadata()` and `updateNode()` share `updateYjsMapFromObject()` (`managers/state.ts`). It already writes a scalar only when it differs, but writes every array again as a new Yjs array.
- `updateNode()` also walks `props.children`, so saving a group or a frame saves every node inside it.
- Node locks keep two users from editing the same node in the UI, but not from moving a frame or group that holds a node another user is editing. `holdsBusy` blocks that only for busy locks.
- The `guides` map and each list are created on first use. In Yjs, two users who create a value under the same key at once keep only one of them, with everything inside it.
- The undo manager tracks the `weave` map only, so guide changes are not part of undo.

## Goals / Non-Goals

**Goals:**

- Fix concurrent guide changes without a new storage format, a migration or a public API change.
- Keep users on earlier versions able to read and write the same guides.

**Non-Goals:**

- Merging two changes to the same list or value. One still wins.
- Protecting against saves made by earlier versions.
- Changing when the application or the SDK saves a node.

## Decisions

### Keep the stored format and write it more precisely

Alternatives considered: a new top-level map for guides (rejected: metadata stays the place to store this), and a `guidesV2` format with a migration triggered from the application. The second protects new guides from earlier versions, but the two sets of users stop seeing each other's guide changes, going back to an earlier version loses changes, and it needs a migration that cannot be undone.

### Write one guide at a time

A new `nodes-snapping.guides-storage.ts` owns the shared representation: add a guide, update a guide, remove a guide and remove a container's guides. Each runs inside `stateTransactional`, so the transaction origin is the user, as today. The plugin keeps its local copy and its events, and stops calling `saveMetadata()`.

- Add appends to the container's list.
- Update sets the changed fields on the stored guide, and does nothing when the guide is not stored, so a deletion wins. A guide that becomes persisted is added, and one that stops being persisted is removed, which today happens at the next guide change.
- Remove deletes the guide from the list and leaves the list in place, even when empty. Deleting the key would discard a guide another user adds to that list at the same moment.
- Removing a frame's guides deletes the frame's key.

Loading drops empty lists, so the public guide lists look as they do today.

### Create the map and the lists with a fixed id

Two users must create the same Yjs item, not two that compete. The storage module writes the creation on a temporary copy of the room document whose client id is a hash of the parent, the key and the id of the value previously stored under that key, then applies the difference to the room document. Both users produce identical changes and Yjs merges them.

- The id range starts at 2^22, above the ranges `stores/initial-state.ts` reserves.
- The previous value's id is part of the hash, so a list deleted with its frame and created again gets a new id.
- A `guides` value that is not a map (guides stored as JSON text) is replaced by a map created already filled with the parsed guides, so two users converting at once do not duplicate them.
- The copy gets its client id before the room's content. If that content already holds changes under the id (a hash collision), Yjs gives the copy a random id, so the value is still stored.
- `applyUpdate` marks the running transaction as remote, and Yjs then changes the user's client id if the same transaction also has local writes. The module restores the flag, so creating a list and adding to it stay one change.

Alternatives considered: creating the containers when a room or frame is created (rooms and frames that already exist would still be exposed, and two server instances would create them twice), and one key per guide (a new format).

### Do not rewrite unchanged arrays

In `updateYjsMapFromObject`, an array is left alone when the stored value is a Yjs array whose JSON equals the new value (`lodash/isEqual`). This applies the rule scalars already follow, and fixes both `saveMetadata()` and `updateNode()`, including the children of a moved container.

Alternative considered: writing only the changed entries of an array. It would also merge two edits of one list, but needs an identity per entry, which points and blocks do not have.

### Keep local guides across reloads

When the room metadata changes, the plugin replaces the persisted guides with the stored ones and keeps its own guides with `persist: false`, dropping those whose container is no longer in the shared document. The canvas cannot answer that: a deletion by another user does not run the removal hook, and the canvas is rendered after the metadata event.

## Risks / Trade-offs

- Fixed ids read Yjs internals (`_item`, `_map`) → `yjs` is pinned at 13.6.27 and the two-document tests fail if the behavior changes.
- Creating a list copies the whole room document (about 22 ms with 1,000 nodes, 270 ms with 10,000) → it happens once per list per room.
- A save that changes nothing no longer sends an update, emits a state change or adds an undo step → the one place found that waits for the next state change (`selectRenderedNode` in `managers/groups.ts`) follows a structural change, and the full test suite is run.
- The comparison is with the shared document, not with what the user last saw: if another user's change arrived but the local canvas has not applied it, the save still overwrites it → same as today, and scalars behave this way already.
- An empty list can remain in `weaveMetadata` → only visible to code that reads the raw metadata.

## Migration Plan

Nothing to migrate. Users on the new and on earlier versions share the same data. A rollback restores today's behavior.
