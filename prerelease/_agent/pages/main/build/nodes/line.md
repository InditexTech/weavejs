# Line (deprecated)

Source: https://inditextech.github.io/weavejs/prerelease/main/build/nodes/line/

> **Deprecated**

![A line node on the canvas is selected then moved and stretched from its end handle](https://inditextech.github.io/weavejs/prerelease/main/_images/nodes/line-poster-light.png)

The Line node represents a customizable straight or curved line on the canvas. Built on top of Konva’s [Line](https://konvajs.org/api/Konva.Line.html), it supports features like multiple points, stroke color, width, dash patterns, and smoothing options.

Line Nodes are ideal for drawing connectors, paths, or annotations between elements. They can be static or interactive, and are often used in diagramming tools, flow editors, and visual programming interfaces.

## Usage

### Import the Node

Start by importing the node:

```ts
import { WeaveLineNode } from "@inditextech/weave-sdk";
```

### Register the Node

Then register the node on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  nodes: [
    ...,
    new WeaveLineNode(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Use the node

Once the node is registered you can use it on [Actions](../actions/index.md) or [Plugins](../plugins/index.md) or even other [Nodes](index.md).

We provide two actions:

- [Pen Tool](../actions/pen-tool.md) that allows users to add Line nodes, to the application by specifying all segments one-by-one (a line is a collection of points, and lines are rendered among them).
- [Brush Tool](../actions/brush-tool.md) that allows users to add Line nodes, to the application by free-hand (mouse or digital pencil).
