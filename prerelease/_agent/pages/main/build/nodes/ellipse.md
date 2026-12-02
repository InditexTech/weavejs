# Ellipse

Source: https://inditextech.github.io/weavejs/prerelease/main/build/nodes/ellipse/

![A ellipse node on the canvas is selected then moved and resized with its corner handle](https://inditextech.github.io/weavejs/prerelease/main/_images/nodes/ellipse-poster-light.png)

The Ellipse node is a simple, versatile primitive shape used to render ellipse elements on the canvas. Built on top of Konva’s [Ellipse](https://konvajs.org/api/Konva.Ellipse.html), it supports customizable properties such as position, axis radius, fill color, stroke, radius (on both axis), and more.

They can also respond to interactions like dragging, resizing, or selection.

## Usage

### Import the Node

Start by importing the node:

```ts
import { WeaveEllipseNode } from "@inditextech/weave-sdk";
```

### Register the Node

Then register the node on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  nodes: [
    ...,
    new WeaveEllipseNode(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Use the node

Once the node is registered you can use it on [Actions](../actions/index.md) or [Plugins](../plugins/index.md) or even other [Nodes](index.md).

We provide an action named [Ellipse Tool](../actions/ellipse-tool.md) that allows users to add Ellipse nodes to the application.
