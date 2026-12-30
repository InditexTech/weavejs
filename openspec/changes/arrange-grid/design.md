# Design

## Context

`WeaveArrangeManager` already resolves which nodes may move, measures their boxes, writes positions in one undo step, reports and previews. Match size extends it in its own file. Geometry is pure in `utils/arrange.ts`.

## Goals / Non-Goals

**Goals:** a grid layout that fits the same API shape as the other operations and leaves room for tidy up and pack.

**Non-Goals:** resizing nodes or frames, alignment options inside a cell, grouping or sorting by a property, any new dependency.

## Decisions

**One action with a `layout` option** (`'grid'` now; tidy up and pack add values). One toolbar entry and one set of methods, instead of an action per layout.

**Wrap is `maxWidth` on the grid,** not a layout of its own, although its columns do not line up.

```ts
type WeaveArrangeNodesOptions = {
  layout: 'grid';
  columns?: number;
  maxWidth?: number;
  gap?: number;                        // 20
  order?: 'position' | 'given';        // 'position'
  reference?: 'selection' | 'parent';  // 'selection'
};
```

**Pure geometry:** `getGridMoves` and `getReadingOrder` take boxes and return moves or indexes. Tidy up will reuse the row detection.

**Row detection by overlap with the average of the row.** Comparing with the topmost node only split rows placed by hand when that node was short and high; comparing with any member would chain a diagonal into one row. Comparing centres would split top-aligned nodes of very different heights, so a second run would move things. For the same reason the gap cannot be negative.

**A new `WeaveArrangeLayoutManager`** in `managers/arrange-layout.ts` extends the arrange manager and reuses `getTopNodes`, `splitSkipped`, `measure`, `move` and `report`; those that are private become protected. Frames are grouped as distribute does.

**Opt-out is `canBeArranged?(node): boolean` on `WeaveNode`,** read in `getSkipReason`. It reports the existing `fixed-type` reason, so no new value is needed in the public type.

**New refusals:** `no-layout`, `invalid-columns`, `invalid-order`. `invalid-gap`, `invalid-size` and `invalid-reference` are reused.

## Risks / Trade-offs

- [A grid can be larger than its frame and be clipped] → documented; the preview shows it before applying.
- [Each written node is searched in the whole document] → 300 nodes on a board of 2,000 took about 0.2 s in the browser, so the lookup is left as it is.
- [Rotated nodes take the cell of their upright bounding box] → same rule as align and distribute.
