# Proposal

## Why

Grids leave holes between elements of different shapes, which image boards are full of. Slice 3 of #1475 (issue #1485).

## What Changes

- `arrangeNodesTool` and `arrangeNodes` take the layouts `'masonry'` and `'justified'`, which also resize elements, keeping their proportions.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `node-layouts`: the two new layouts.

## Impact

- SDK: two layout values, `columnWidth` and `rowHeight` options, pure geometry. No new stored data.
