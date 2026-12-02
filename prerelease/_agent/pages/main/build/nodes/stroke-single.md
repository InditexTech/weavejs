# Stroke Single

Source: https://inditextech.github.io/weavejs/prerelease/main/build/nodes/stroke-single/

![A single stroke is a plain line and its start becomes a dot and its end becomes an arrow from the tip picker and then the line is moved](https://inditextech.github.io/weavejs/prerelease/main/_images/nodes/stroke-single-poster-light.png)

The Single Stroke node represents a customizable straight single-segment line on the canvas. It supports features like stroke color, width, dash patterns, and the possibility to define the line tips as: arrow, circle or square.

## Usage

### Import the Node

Start by importing the node:

```ts
import { WeaveStrokeSingleNode } from "@inditextech/weave-sdk";
```

### Register the Node

Then register the node on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  nodes: [
    ...,
    new WeaveStrokeSingleNode(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Use the node

Once the node is registered you can use it on [Actions](../actions/index.md) or [Plugins](../plugins/index.md) or even other [Nodes](index.md).

We provide a single action:

- [Stroke Tool](../actions/stroke-tool.md) that allows users to add single-stroke nodes, to the application by click-and-drag.
