# Align Nodes Tool

Source: https://inditextech.github.io/weavejs/prerelease/main/build/actions/align-nodes-tool/

![Three rectangles at different positions are selected with a marquee and aligned to the left with the align bar](https://inditextech.github.io/weavejs/prerelease/main/_images/actions/align-nodes-tool-poster-light.png)

## Introduction

This action enables users to align selected nodes vertically or horizontally.

## What align does

The nodes line up on the left edge, centre, right edge, top edge, middle or bottom edge of the box that encloses them.

### Which nodes move

A selected frame or group moves as one node, with its content. A node whose frame or group is also selected is left to it.

These nodes stay where they are, and do not count for the target edge:

- Connectors, measure lines and comments.
- Locked and hidden nodes.
- Nodes another user is editing, and frames and groups holding one.

Nothing moves when:

- Fewer than two nodes may move.
- The nodes that may move are in different containers. They must all be on the open board, in the same frame or in the same group.
- A selected node is busy or holds a busy node.

### How nodes are measured

Each node is measured by the box of its shape, without its stroke or shadow. A frame is measured by its body, without its title, and a freehand stroke by its visible ink. Alignment follows the screen, also inside a rotated or scaled group.

### Undo and collaboration

One align is one undo step, apart from the changes made before and after it. Only the position of the moved nodes is written, so other changes to the same nodes, such as a new fill set by a teammate, are kept.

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

Use `canAlignSelectedNodes()` to disable the align controls. It returns `false` when two or more nodes are selected and align would move nothing.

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
