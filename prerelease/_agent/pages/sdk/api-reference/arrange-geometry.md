# Arrange geometry

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/arrange-geometry/

## Overview

The functions the align, distribute and arrange actions use to compute positions. They work on plain boxes, need no Weave instance or canvas and run on a server.

```ts
import { getGridPositions } from "@inditextech/weave-sdk";

const positions = getGridPositions(
  [{ width: 200, height: 120 }, { width: 80, height: 80 }],
  4,
  20,
  { x: 0, y: 0 }
);
```

## Types

```ts
type BoundingBox = { x: number; y: number; width: number; height: number };

// `index` is the position of the box in the given list
type WeaveArrangeMove = { index: number; delta: { x: number; y: number } };
```

## Functions

```ts
getEnclosingBox(boxes: BoundingBox[]): BoundingBox
getAlignMoves(boxes, alignTo, target?): WeaveArrangeMove[]
getDistributeMoves(boxes, options: WeaveDistributeGeometryOptions): WeaveArrangeMove[]
getGridMoves(boxes, options: WeaveGridGeometryOptions): WeaveArrangeMove[]
getGridPositions(sizes, columns, gap, origin): { x: number; y: number }[]
getReadingOrder(boxes, keys?): number[]
getMasonryBoxes(boxes, options: WeaveMasonryGeometryOptions): BoundingBox[]
getMasonryOrder(boxes, columns?, keys?): number[]
getJustifiedBoxes(boxes, options: WeaveJustifiedGeometryOptions): BoundingBox[]
```

- `getAlignMoves` lines boxes up on an edge or centre of `target`, by default the box around them.
- `getDistributeMoves` spaces boxes along an `axis`, by `mode` and `gap`, as [distribute](../../main/build/actions/distribute-nodes-tool.md) does.
- `getGridMoves` takes `gap` and either `columns` or `maxWidth`, and optionally the `origin`.
- `getGridPositions` returns where each size goes in a grid.
- `getReadingOrder` returns the positions of the boxes in the list, ordered by rows from top to bottom and, in a row, from left to right.
- `getMasonryBoxes` and `getJustifiedBoxes` return the new box of each one, keeping its proportions.
- `getMasonryOrder` is the order masonry fills its columns with.

The move functions return only the boxes that change.
