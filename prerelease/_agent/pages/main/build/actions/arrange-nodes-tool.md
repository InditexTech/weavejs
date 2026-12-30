# Arrange Nodes Tool

Source: https://inditextech.github.io/weavejs/prerelease/main/build/actions/arrange-nodes-tool/

## Introduction

This action places the selected nodes in a layout. The only layout for now is `'grid'`.

```ts
instance.triggerAction("arrangeNodesTool", {
  layout: ARRANGE_NODES_LAYOUT.GRID,
});
```

## What the grid does

### Columns

Nodes fill rows from left to right and top to bottom. Each column is as wide as its widest node and each row as tall as its tallest, and each node sits at the top-left of its cell. Without `columns` there are as many as the square root of the number of nodes, rounded up: eleven nodes make rows of four, four and three.

```ts
instance.triggerAction("arrangeNodesTool", { layout: "grid", columns: 3 });
```

### Wrapped rows

With `maxWidth`, nodes are placed one after another and a new row starts when the next one would pass that width, in board units. Columns do not line up. A node wider than `maxWidth` has its own row. Give `columns` or `maxWidth`, not both.

```ts
instance.triggerAction("arrangeNodesTool", { layout: "grid", maxWidth: 800 });
```

### Gap and order

`gap` is the space between columns and between rows: 20 by default, and zero or more.

Nodes fill the grid as they are read now: rows from top to bottom and, in a row, from left to right. A node is in a row when most of its height is in line with the nodes already in it, so a row placed by hand does not have to be exact. With `order: 'given'`, the order of the given nodes is kept, which suits `arrangeNodes` with a list of ids.

Arranging again with the same settings moves nothing.

### Where the grid goes

The grid starts at the top-left corner of the box around the nodes.

With `reference: 'parent'` it starts one gap inside the top-left corner of the frame of the nodes and, without `columns` or `maxWidth`, wraps one gap before its right side. The frame keeps its size, so nodes that do not fit end up outside it.

Nodes in several frames get one grid per frame.

## Which nodes move

A selected frame or group moves as one node, with its content. Connectors, measure lines, comments, locked and hidden nodes, nodes another user is editing and [types that cannot be arranged](../../../sdk/api-reference/nodes/node.md#canbearranged) stay where they are and take no cell. Nodes are measured as in [align](align-nodes-tool.md#how-nodes-are-measured), so a rotated node takes the cell of its upright box.

Nothing moves when:

- Fewer than two nodes may move, or none with `'parent'`.
- The nodes are in different containers, unless each is directly inside a frame.
- The reference is `'parent'` and a node is not in a frame.
- `columns` is not a positive whole number or comes with `maxWidth`, `maxWidth` is not positive or `gap` is negative.
- A selected node is busy or holds a busy node.

## Undo and collaboration

One arrange is one undo step that writes only positions.

## Arrange by id

`arrangeNodes` works without a selection, also on a server. `canArrangeNodes` tells whether it could move anything, and `previewArrangeNodes` returns what it would do, without changing the document, in the same shape as [the align preview](align-nodes-tool.md#preview-an-align).

```ts
const { moved, skipped, reason } = instance.arrangeNodes(ids, {
  layout: "grid",
  columns: 4,
  gap: 16,
  order: "given",
});
```

Every arrange emits `onNodesArranged` with `operation: 'arrange'`.

## Dependencies

This action needs registered on the Weave instance the following elements:

- [Nodes selection](../plugins/nodes-selection.md) plugin

## Usage

Register the action on the [Weave](../../../sdk/api-reference/weave/index.md) class instance:

```ts
import { WeaveArrangeNodesToolAction } from "@inditextech/weave-sdk";

const instance = new Weave({
  ...
  actions: [
    ...,
    new WeaveArrangeNodesToolAction(),
  ]
})
```

Then trigger it from the UI. Without a `layout`, nothing changes. Use `canArrangeSelectedNodes()` to disable the controls:

```ts
const arrange =
  instance.getActionHandler<WeaveArrangeNodesToolAction>("arrangeNodesTool");

const enabled = arrange?.canArrangeSelectedNodes() ?? false;
```
