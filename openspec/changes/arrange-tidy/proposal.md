# Proposal

## Why

Boards filled by hand end up with ragged rows and uneven gaps. A grid cleans them but changes which row each element is in. Slice 2 of #1475.

## What Changes

- `arrangeNodesTool` and `arrangeNodes` accept the layout `'tidy'`: it keeps rows and order, lines the rows up and evens the gaps.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `node-layouts`: adds tidy up; the default gap of 20 applies to grids only.

## Impact

- SDK: a new layout value and pure geometry. No stored data changes.
- Docs: arrange pages and release notes.
