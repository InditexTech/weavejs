# Align Nodes Tool

Source: https://inditextech.github.io/weavejs/prerelease/main/build/actions/align-nodes-tool/

![Three rectangles at different positions are selected with a marquee and aligned to the left with the align bar](https://inditextech.github.io/weavejs/prerelease/main/_images/actions/align-nodes-tool-poster-light.png)

## Introduction

This action enables users to align selected nodes vertically or horizontally.

## What align does

The nodes line up on the left edge, centre, right edge, top edge, middle or bottom edge of a reference box, by default the box that encloses them.

### What nodes align to

The `reference` param says where the nodes go:

| Reference | Result |
| --- | --- |
| None | The box of the selection. One node selected inside a frame aligns to that frame. |
| `'selection'` | Always the box of the selection, so one node does not move. |
| `'parent'` | Each node aligns to the frame that directly holds it. Nothing moves when a node is not directly inside a frame. |
| `{ nodeId }` | The other nodes move to that one, which stays put. It must be one of the selected nodes and may be locked. |
| `{ x, y, width, height }` | Each node aligns to that rectangle, in board coordinates. |

```ts
instance.triggerAction("alignNodesTool", {
  alignTo: ALIGN_NODES_ALIGN_TO.LEFT_HORIZONTAL,
  reference: "parent",
});
```

### Move as a block

By default each node is aligned on its own (`moveAs: 'each'`), so several nodes can end up on top of each other. With `moveAs: 'block'` the box around them is aligned and they all move by the same amount, keeping their layout. For example, to center a set of cards in their frame:

```ts
instance.triggerAction("alignNodesTool", {
  alignTo: ALIGN_NODES_ALIGN_TO.CENTER_HORIZONTAL,
  reference: "parent",
  moveAs: "block",
});
```

| Reference | With `'block'` |
| --- | --- |
| `'parent'` | One block per frame, each inside its own frame. |
| `{ nodeId }` | The other nodes move as a block to the chosen one, which stays put. Across frames, one block per frame. |
| `{ x, y, width, height }` | One block. |
| `'selection'` or none | With several nodes selected nothing moves (`block-needs-reference`): the box around them is already where the selection is. One node behaves as with `'each'`. |

Nodes that stay in place (see below) do not move and do not count for the box of the block.

### Across frames

When the nodes are each directly inside a frame, in two or more frames, they get the same position inside their frames, and none leaves its frame. Positions count from the top-left corner of each frame, also when aligning right or bottom: with frames of different sizes use `'parent'` to reach the right edge of each one. This works with the selection or a chosen node as reference, not with a rectangle.

### Which nodes move

A selected frame or group moves as one node, with its content. A node whose frame or group is also selected is left to it.

These nodes stay where they are, and do not count for the target edge:

- Connectors, measure lines and comments.
- Nodes of a [type that cannot be arranged](../../../sdk/api-reference/nodes/node.md#canbearranged). They cannot be the chosen node either.
- Locked and hidden nodes.
- Nodes another user is editing, and frames and groups holding one.

Nothing moves when:

- Fewer than two nodes may move and the reference is the selection or a chosen node.
- The nodes that may move are in different containers, unless each is directly inside a frame or the reference is `'parent'`.
- The chosen node is not selected, is hidden or is a connector, measure line or comment.
- `moveAs` is `'block'`, the reference is the selection and several nodes are selected.
- A selected node is busy or holds a busy node.

### How nodes are measured

Each node is measured by the box of its shape, without its stroke or shadow. A frame is measured by its body, without its title, and a freehand stroke by its visible ink. Alignment follows the screen, also inside a rotated or scaled group.

### Undo and collaboration

One align is one undo step, apart from the changes made before and after it. Only the position of the moved nodes is written, so other changes to the same nodes, such as a new fill set by a teammate, are kept.

### Align by id

`alignNodes` aligns nodes without selecting them, also on a server. It returns the ids it moved, the ones it skipped and, when it did nothing, why. `canAlignNodes` answers the same question without moving anything.

```ts
const { moved, skipped, reason } = instance.alignNodes(["a", "b"], {
  alignTo: ALIGN_NODES_ALIGN_TO.LEFT_HORIZONTAL,
});
```

Every align, from the action or from `alignNodes`, emits `onNodesArranged` with the same information:

```ts
instance.addEventListener("onNodesArranged", ({ moved, skipped, reason }) => {
  // tell the user what stayed in place
});
```

### Preview an align

`previewAlignNodes` takes the same ids and options as `alignNodes` and returns what it would do, without changing the document. Use it to draw, when the user hovers a button, where each node will land, what it lines up with and what stays in place.

```ts
const { moves, targets, skipped, reason } = instance.previewAlignNodes(ids, {
  alignTo: ALIGN_NODES_ALIGN_TO.LEFT_HORIZONTAL,
});

for (const { id, from, to } of moves) {
  drawGhost(to); // four corners, in board coordinates
}
```

- `moves` lists only the nodes that would move, with the corners of the box align measures, now and after.
- `targets` is what they line up with: the box of the selection, each frame involved, the chosen node or the rectangle. Across frames there is one copy of the target in each frame, with its `frameId`.
- `skipped` and `reason` are what `alignNodes` would return.

All corners are in board coordinates. They are not screen pixels: apply the stage zoom and position to draw over the canvas. Inside a rotated frame the boxes are rotated too, so draw them as polygons.

## Dependencies

This action needs registered on the Weave instance the following elements:

- [Nodes selection](../plugins/nodes-selection.md) plugin

## Usage

### Import the Action

Start by importing the action:

```ts
import { WeaveAlignNodesToolAction } from "@inditextech/weave-sdk";
```

### Register the Action

Then register the action on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  actions: [
    ...,
    new WeaveAlignNodesToolAction(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Setup the action trigger

Setup on a button or any element on the UI the user can interact with on the action event:

```ts
instance.triggerAction("alignNodesTool", {
  alignTo: ALIGN_NODES_ALIGN_TO.LEFT_HORIZONTAL,
});
```

Without `alignTo`, nothing moves.

For example on a button on React:

```tsx
import React from "react";
import { ALIGN_NODES_ALIGN_TO } from "@inditextech/weave-sdk";
import { useWeave } from "@inditextech/weave-react";

const MyAlignNodesToolTriggerComponent = () => {
  const instance = useWeave((state) => state.instance);

  const alignNodesTool = React.useCallback(() => {
    instance.triggerAction("alignNodesTool", {
      alignTo: ALIGN_NODES_ALIGN_TO.TOP_VERTICAL,
    });
  }, [instance]);

  return <button onClick={alignNodesTool}>Align selected nodes to top</button>;
};
```

### Disable the controls

Use `canAlignSelectedNodes()` to disable the align controls. It returns `true` only when align could move one of the selected nodes, so `false` with nothing selected, or with one node that is not in a frame. Pass `{ reference, moveAs }` to check other options.

```ts
import { WeaveAlignNodesToolAction } from "@inditextech/weave-sdk";

const alignNodesTool =
  instance.getActionHandler<WeaveAlignNodesToolAction>("alignNodesTool");

const canAlign = alignNodesTool?.canAlignSelectedNodes() ?? false;
```

### Trigger the action

Finally a final user:

- Select some elements on the stage.
- trigger the UI element that launches the action.

When the tool is triggered automatically the selected nodes will be aligned according to the passed params.
