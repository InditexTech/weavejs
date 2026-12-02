# Stroke

Source: https://inditextech.github.io/weavejs/prerelease/main/build/nodes/stroke/

![A freehand stroke node with an irregular hand drawn path is selected then moved and resized with its corner handle](https://inditextech.github.io/weavejs/prerelease/main/_images/nodes/stroke-poster-light.png)

The Stroke node represents a customizable free-line on the canvas. It supports features like stroke color, width, dash patterns.

## Usage

### Import the Node

Start by importing the node:

```ts
import { WeaveStrokeNode } from "@inditextech/weave-sdk";
```

### Register the Node

Then register the node on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  nodes: [
    ...,
    new WeaveStrokeNode(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Use the node

Once the node is registered you can use it on [Actions](../actions/index.md) or [Plugins](../plugins/index.md) or even other [Nodes](index.md).

We provide a single action:

- [Brush Tool](../actions/brush-tool.md) that allows users to add free-line nodes.
