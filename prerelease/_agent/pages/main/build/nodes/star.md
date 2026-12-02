# Star

Source: https://inditextech.github.io/weavejs/prerelease/main/build/nodes/star/

![A five point star node on the canvas in a square box is selected then moved and resized with its corner handle](https://inditextech.github.io/weavejs/prerelease/main/_images/nodes/star-poster-light.png)

The Star node is a simple, versatile primitive shape used to render star elements on the canvas. Built on top of Konva’s [Star](https://konvajs.org/api/Konva.Star.html), it supports customizable properties such as amount of points, position, inner and outer radius, fill color, stroke, radius (on both axis), and more.

They can also respond to interactions like dragging, resizing, or selection.

## Usage

### Import the Node

Start by importing the node:

```ts
import { WeaveStarNode } from "@inditextech/weave-sdk";
```

### Register the Node

Then register the node on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  nodes: [
    ...,
    new WeaveStarNode(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Use the node

Once the node is registered you can use it on [Actions](../actions/index.md) or [Plugins](../plugins/index.md) or even other [Nodes](index.md).

We provide two actions:

- [Star Tool](../actions/text-tool.md) that allows users to add Star nodes to the application.
