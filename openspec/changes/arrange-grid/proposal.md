# Proposal

## Why

Users and agents can align, distribute and resize elements, but cannot turn a set of them into a grid. "Lay out these 30 sticky notes" still means placing them one by one. This is slice 1 of #1475 (issue #1476).

## What Changes

- New action `arrangeNodesTool` with the layout `'grid'`: a chosen or automatic number of columns, or rows that wrap at a width.
- Inside frames, `reference: 'parent'` places the grid in each frame and wraps at its width.
- New instance methods `arrangeNodes`, `canArrangeNodes` and `previewArrangeNodes`.
- Custom node types can opt out of being arranged, which also applies to align, distribute and match size.
- `onNodesArranged` also reports `operation: 'arrange'`, and new refusal reasons exist. Code that handles every value of those types must add them.

Later slices, not here: tidy up, pack, images tool reusing the grid, keyboard map, demos and exported geometry functions.

## Capabilities

### New Capabilities

- `node-layouts`: placing nodes in a layout, starting with the grid.

### Modified Capabilities

- `node-alignment`: node types can opt out of being arranged.

## Impact

- SDK: a new action, arrange manager code, pure grid geometry, `WeaveNode` hook, instance API, exports.
- Docs: build guide and API pages, instance API page, release notes, `AGENTS.md` ledger.
- No stored data changes: only positions are written.
