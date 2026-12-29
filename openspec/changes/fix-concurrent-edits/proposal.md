# Proposal

## Why

With guide persistence enabled, two users who change guides at the same moment can lose a guide or bring a deleted one back (issue #1421). The code that saves nodes and room metadata has a related flaw: it writes every list again even when it did not change, so moving a node can discard the text, erasures or points another user saved at the same moment (issue #1422).

"At the same moment" means that neither user had received the other's change yet: they saved within the network delay, or one of them was offline.

## What Changes

- Adding, moving or deleting a guide changes only that guide in the shared state, instead of saving all guides again.
- Two users who create the same guide list for the first time (the first guide of a room, of the canvas or of a frame) keep both guides.
- Saving a node or the room metadata leaves a list that did not change untouched. Moving a node, a group or a frame no longer writes their points, blocks or erasures again.
- Guides that are not persisted stay when the room's guides change. Today they disappear.
- The documentation of `persistence.enabled` says it defaults to `false`, which is what the code does. It says `true` today.

No public API changes. The stored format stays the same, with one difference: after its last guide is deleted, a list can stay in `weaveMetadata` empty.

## Capabilities

### New Capabilities

- `guides/persistence`: which guides a room keeps when several users add, move and delete them, and what happens to guides that are not persisted.
- `store/concurrent-edits`: what saving a node or the room metadata keeps when another user changes a different value at the same moment.

### Modified Capabilities

None.

## Impact

- `code/packages/sdk/src/plugins/nodes-snapping/`: `nodes-snapping.custom-guides.ts` and a new `nodes-snapping.guides-storage.ts`, with tests.
- `code/packages/sdk/src/managers/state.ts`: the function shared by `updateNode` and `saveMetadata`, with tests. This changes how every node is saved.
- `docs/`: the Nodes Snapping plugin API page and the documentation ledger in `AGENTS.md`.
- The node and metadata flaw has its own issue, #1422, so that both fixes get a changelog entry.
- Users on earlier versions can still overwrite changes, as they do today.
- Out of scope: merging two edits of the same list or value made at the same moment (one still wins), and everything belonging to the rulers plugin (issue #1324).
