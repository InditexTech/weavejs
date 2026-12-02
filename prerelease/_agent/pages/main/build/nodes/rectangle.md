# Rectangle

Source: https://inditextech.github.io/weavejs/prerelease/main/build/nodes/rectangle/

![A rectangle node on the canvas is selected then moved and resized with its corner handle](https://inditextech.github.io/weavejs/prerelease/main/_images/nodes/rectangle-node-poster-light.png)

The Rectangle node is a simple, versatile primitive shape used to render rectangular elements on the canvas. Built on top of Konva’s [Rect](https://konvajs.org/api/Konva.Rect.html), it supports customizable properties such as position, size, fill color, stroke, corner radius, and more.

Rectangle nodes are often used as building blocks for UI components, layout guides, or user-created nodes. They can also respond to interactions like dragging, resizing, or selection.

## Usage

### Import the Node

Start by importing the node:

```ts
import { WeaveRectangleNode } from "@inditextech/weave-sdk";
```

### Register the Node

Then register the node on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  nodes: [
    ...,
    new WeaveRectangleNode(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Use the node

Once the node is registered you can use it on [Actions](../actions/index.md) or [Plugins](../plugins/index.md) or even other [Nodes](index.md).

We provide an action named [Rectangle Tool](../actions/rectangle-tool.md) that allows users to add Rectangle nodes to the application.
