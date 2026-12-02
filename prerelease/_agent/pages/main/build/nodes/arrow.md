# Arrow (deprecated)

Source: https://inditextech.github.io/weavejs/prerelease/main/build/nodes/arrow/

> **Deprecated**

![A arrow node on the canvas is selected then moved and stretched from its end handle](https://inditextech.github.io/weavejs/prerelease/main/_images/nodes/arrow-poster-light.png)

The Arrow node is a simple, versatile primitive shape used to render arrow elements on the canvas. Built on top of Konva’s [Arrow](https://konvajs.org/api/Konva.Arrow.html), it supports customizable properties such as position, several segments, fill color, stroke and more.

They can also respond to interactions like dragging, resizing, or selection.

## Usage

### Import the Node

Start by importing the node:

```ts
import { WeaveArrowNode } from "@inditextech/weave-sdk";
```

### Register the Node

Then register the node on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  nodes: [
    ...,
    new WeaveArrowNode(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Use the node

Once the node is registered you can use it on [Actions](../actions/index.md) or [Plugins](../plugins/index.md) or even other [Nodes](index.md).

We provide an action named [Arrow Tool](../actions/arrow-tool.md) that allows users to add Arrow nodes to the application.
