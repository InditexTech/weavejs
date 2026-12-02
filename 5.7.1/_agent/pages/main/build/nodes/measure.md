# Measure

Source: https://inditextech.github.io/weavejs/5.7.1/main/build/nodes/measure/

![Measure on the Weave.js showcase](https://inditextech.github.io/weavejs/5.7.1/main/_images/nodes/measure.png)

The Measure node is a complex node used to render a representation of the the distance between two points on the canvas. It needs:

- A measure unit, e.g. meters, centimeters, milimeters, or inches.
- A reference measure. A distance you previously know based on the measure unit.
- A reference distance. The distance between two points on the canvas that represent the reference measure.

## Usage

### Import the Node

Start by importing the node:

```ts
import { WeaveMeasureNode } from "@inditextech/weave-sdk";
```

### Register the Node

Then register the node on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  nodes: [
    ...,
    new WeaveMeasureNode(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Use the node

Once the node is registered you can use it on [Actions](../actions/index.md) or [Plugins](../plugins/index.md) or even other [Nodes](index.md).

We provide an action named [Measure Tool](../actions/measure-tool.md) that allows users to add Measure nodes to the application in a simple way.
