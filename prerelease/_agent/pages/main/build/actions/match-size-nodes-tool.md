# Match Size Nodes Tool

Source: https://inditextech.github.io/weavejs/prerelease/main/build/actions/match-size-nodes-tool/

![Three rectangles of different sizes are selected and take the size of the largest](https://inditextech.github.io/weavejs/prerelease/main/_images/actions/match-size-nodes-tool-poster-light.png)

## Introduction

This action gives the selected nodes the same width, height or both, as set by `dimension`.

```ts
instance.triggerAction("matchSizeNodesTool", {
  dimension: MATCH_SIZE_NODES_DIMENSION.WIDTH,
});
```

## What match size does

### Where the size comes from

The `to` param says which size the nodes take:

| `to` | Size |
| --- | --- |
| `'largest'` (default) | The largest width and the largest height among the nodes, which can come from different ones. |
| `'smallest'` | The smallest width and height. |
| `{ nodeId }` | That of one of the selected nodes, which does not change. It may be locked. |
| `{ width, height }` | Exact numbers in board units, at least 5. Give the sides named in `dimension`. |

A size is that of the node’s shape along its own sides, as drawn on the board, so a rotated node keeps its rotation.

### What stays in place

Each node keeps the center of its shape. A frame grows or shrinks around its center and its content keeps its place from the top-left corner of the frame, so content can end up outside a smaller frame.

### Proportions

Nodes that only have corner handles keep their proportions: images, videos, stars, regular polygons and ellipses with `keepAspectRatio`. Matching one side changes the other too, and with `'both'` they take the largest size that fits inside the target.

### Which nodes are resized

Rectangles, ellipses, polygons, regular polygons, stars, sticky notes, images, videos and frames. Text, strokes, lines, arrows, groups and custom node types are left as they are and reported as `not-resizable`. Locked and hidden nodes, nodes another user is editing, connectors, measure lines and comments are skipped as in [align](align-nodes-tool.md#which-nodes-move). Skipped nodes do not count for the largest or smallest size.

A node with a label or note text that does not fit grows downward to hold it, so it can end up taller than the target, with its center lower.

Nothing changes when:

- Fewer than two nodes may be resized with `'largest'` or `'smallest'`, or none with another target.
- The chosen node is not selected, is hidden or is a connector, measure line or comment.
- A number is missing for a side asked for, or is not positive.
- A selected node is busy or holds a busy node.

### Undo and collaboration

One match is one undo step that writes only the size and position of the resized nodes.

### Match size by id

`matchSizeNodes` works without a selection, also on a server. `canMatchSizeNodes` tells whether it could resize anything, and `previewMatchSizeNodes` returns what it would do, without changing the document, in the same shape as [the align preview](align-nodes-tool.md#preview-an-align). Its targets are the nodes the size comes from.

```ts
const { moves, targets, skipped, reason } = instance.previewMatchSizeNodes(ids, {
  dimension: MATCH_SIZE_NODES_DIMENSION.BOTH,
  to: { nodeId: ids[0] },
});
```

Every match emits `onNodesArranged` with `operation: 'match-size'`; `moved` lists the resized nodes.

## Dependencies

This action needs registered on the Weave instance the following elements:

- [Nodes selection](../plugins/nodes-selection.md) plugin

## Usage

Register the action on the [Weave](../../../sdk/api-reference/weave/index.md) class instance:

```ts
import { WeaveMatchSizeNodesToolAction } from "@inditextech/weave-sdk";

const instance = new Weave({
  ...
  actions: [
    ...,
    new WeaveMatchSizeNodesToolAction(),
  ]
})
```

Then trigger it from the UI. Without a `dimension`, nothing changes. Use `canMatchSizeSelectedNodes()` to disable the controls, passing `{ to }` when you use it:

```ts
const matchSize =
  instance.getActionHandler<WeaveMatchSizeNodesToolAction>("matchSizeNodesTool");

const enabled = matchSize?.canMatchSizeSelectedNodes() ?? false;
```
