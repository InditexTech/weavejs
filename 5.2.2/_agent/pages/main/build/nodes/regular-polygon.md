# Regular Polygon (deprecated)

Source: https://inditextech.github.io/weavejs/5.2.2/main/build/nodes/regular-polygon/

> **Warning**
> Deprecated
>
> This node is deprecated. Use the [Polygon](polygon.md) node instead.

![Regular Polygon on Weave.js showcase](https://inditextech.github.io/weavejs/5.2.2/main/_images/nodes/regular-polygon.png)

The Regular Polygon node is a simple, versatile primitive shape used to render star elements on the canvas. Built on top of Konva’s [RegularPolygon](https://konvajs.org/api/Konva.RegularPolygon.html), it supports customizable properties such as amount of sides, position, radius, fill color, stroke, radius (on both axis), and more.

They can also respond to interactions like dragging, resizing, or selection.

## Usage

### Import the Node

Start by importing the node:

```ts
import { WeaveRegularPolygonNode } from "@inditextech/weave-sdk";
```

### Register the Node

Then register the node on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  nodes: [
    ...,
    new WeaveRegularPolygonNode(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Use the node

Once the node is registered you can use it on [Actions](../actions/index.md) or [Plugins](../plugins/index.md) or even other [Nodes](index.md).

We provide an action named [Regular Polygon Tool](../actions/regular-polygon-tool.md) that allows users to add Regular Polygon nodes to the application.
