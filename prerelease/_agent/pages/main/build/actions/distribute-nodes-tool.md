# Distribute Nodes Tool

Source: https://inditextech.github.io/weavejs/prerelease/main/build/actions/distribute-nodes-tool/

![Three rectangles with uneven gaps are selected and distributed so the gaps are equal](https://inditextech.github.io/weavejs/prerelease/main/_images/actions/distribute-nodes-tool-poster-light.png)

## Introduction

This action spaces the selected nodes horizontally or vertically. Nodes move only along the chosen `axis`.

```ts
instance.triggerAction("distributeNodesTool", {
  axis: DISTRIBUTE_NODES_AXIS.HORIZONTAL,
});
```

## What distribute does

The node that starts first and the one that ends last stay, and the others are placed between them, in the order of their current positions. It needs at least three nodes. A node that starts first and also ends last stays, and the others are spread among themselves.

### Modes

The `mode` param says what is made equal:

| Mode | What is equal |
| --- | --- |
| `'gaps'` (default) | The space between neighbors. |
| `'centers'` | The distance between centers. |
| `'starts'` | The distance between left edges, or top edges. |
| `'ends'` | The distance between right edges, or bottom edges. |

When the nodes are too big to have equal gaps without overlapping, their centers are spaced evenly instead.

### Exact gap

With `gap`, what the mode makes equal is exactly that far apart, along the axis:

| Mode | The gap is |
| --- | --- |
| `'gaps'` (default) | The empty space from one node to the next. |
| `'centers'` | From center to center. |
| `'starts'` | From left edge to left edge, or top to top. |
| `'ends'` | From right edge to right edge, or bottom to bottom. |

One node stays and the rest follow it: with `'gaps'` the one that starts first, with the other modes the one with the first center or edge. Two nodes are enough. Nodes overlap when the gap is smaller than they are, and can end up outside their frame or group. A negative gap places each node before the previous one, so distributing again moves them again.

```ts
instance.triggerAction("distributeNodesTool", {
  axis: DISTRIBUTE_NODES_AXIS.VERTICAL,
  gap: 24,
});
```

### Spread over a frame

With `reference: 'parent'` the first node goes against the left or top side of its frame and the last against the right or bottom side, with the others between them. Two nodes are enough. With a `gap`, the left or top side of the first node goes against the start of the frame and the rest follow. With `'centers'` or `'ends'`, a later node bigger than the first can still start before the frame; with a gap of `0` the biggest one goes against the start.

### Nodes in several frames

When the nodes are each directly inside a frame, in two or more frames, each frame’s nodes are distributed among themselves, along the axes of that frame. A frame with too few nodes is left as it is.

### Which nodes move

As with [align](align-nodes-tool.md#which-nodes-move), a selected frame or group moves as one node, and connectors, measure lines, comments, locked and hidden nodes and nodes another user is editing stay where they are and are not counted. Nodes are measured as for align.

Nothing moves when:

- Too few nodes may move: three, or two with a `gap` or `'parent'`.
- The nodes that may move are in different containers, unless each is directly inside a frame.
- The reference is `'parent'` and a node is not directly inside a frame.
- A `gap` is not a finite number.
- A selected node is busy or holds a busy node.

### Undo and collaboration

One distribute is one undo step that writes only the position of the moved nodes. Nodes already distributed are not written.

### Distribute by id

`distributeNodes` distributes nodes without selecting them, also on a server. `canDistributeNodes` tells whether it could move anything, and `previewDistributeNodes` returns what it would do, without changing the document, in the same shape as [the align preview](align-nodes-tool.md#preview-an-align).

```ts
const { moves, targets, skipped, reason } = instance.previewDistributeNodes(
  ids,
  { axis: DISTRIBUTE_NODES_AXIS.HORIZONTAL }
);
```

The targets are the room the nodes take once spread, or each frame with `'parent'`. Every distribute emits `onNodesArranged` with `operation: 'distribute'`.

## Dependencies

This action needs registered on the Weave instance the following elements:

- [Nodes selection](../plugins/nodes-selection.md) plugin

## Usage

Register the action on the [Weave](../../../sdk/api-reference/weave/index.md) class instance:

```ts
import { WeaveDistributeNodesToolAction } from "@inditextech/weave-sdk";

const instance = new Weave({
  ...
  actions: [
    ...,
    new WeaveDistributeNodesToolAction(),
  ]
})
```

Then trigger it from the UI. Without an `axis`, nothing moves. Use `canDistributeSelectedNodes()` to disable the controls, passing `{ reference, gap }` when you use them:

```ts
const distribute =
  instance.getActionHandler<WeaveDistributeNodesToolAction>("distributeNodesTool");

const enabled = distribute?.canDistributeSelectedNodes() ?? false;
```
