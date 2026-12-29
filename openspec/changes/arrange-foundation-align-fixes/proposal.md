# Proposal

## Why

Align (`alignNodesTool`) can move the wrong nodes, leave edges visibly apart, merge into the previous undo step and overwrite a teammate's edit. [Issue #1339](https://github.com/InditexTech/weavejs/issues/1339) adds distribute and more alignment references on top of it, so align has to be correct first.

This change is step A of the agreed plan: A fixes align, B adds the choice of reference, C adds distribute. Match size is handled separately and #1339 stays the tracking issue.

## What Changes

The six directions, the action name and its params stay as they are.

Fixes:

- Nodes inside rotated or scaled groups end up aligned on screen.
- One align is one undo step, separate from the edits before and after it.
- Only the position of moved nodes is written, so a teammate's change to another property survives.
- `triggerAction('alignNodesTool')` without params does nothing instead of throwing.
- `canAlignSelectedNodes()` agrees with what the action does when two or more nodes are selected.

Behaviour changes, to be listed in the release notes:

- Nodes are measured by their shape: stroke and shadow no longer count. The right and bottom edges of a frame move in by about 2 px, its border.
- Connectors, measure lines, comments, locked nodes, hidden nodes and nodes another user is editing do not move and do not set the target edge.
- A selection with nodes in different containers, for example inside and outside a frame, moves nothing. Today the nodes outside frames move.
- `onNodeUpdated` is emitted once for each node that moved, not for the children of moved frames and groups.

No breaking API or saved-data changes.

Out of scope: alignment references, aligning by node id, the `onNodesArranged` event (step B), distribute (step C), match size, rows and grids, auto layout.

## Capabilities

### New Capabilities

- `node-alignment`: which selected nodes align moves, how they are measured, what is written to the shared document and how it is undone.

### Modified Capabilities

None. The busy node rule that align already follows does not change.

## Impact

- SDK: the align action, a new internal arrange module, the state manager and the store.
- Public API: no new exports meant for apps. The additions to the `Weave` and `WeaveStore` classes keep custom stores compiling.
- Docs: the align build and API reference pages, release notes, `CONTEXT.md` and the `AGENTS.md` ledger.
- Follow-up outside this repository: the floating toolbar in `weavejs-frontend` should disable the align items when `canAlignSelectedNodes()` returns `false`.
- The PR needs its own sub-issue of #1339, because the changelog entry is the title of the issue a PR closes.
