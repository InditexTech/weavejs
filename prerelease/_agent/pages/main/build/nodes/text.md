# Text

Source: https://inditextech.github.io/weavejs/prerelease/main/build/nodes/text/

![A text node on the canvas is selected moved and edited by double clicking it](https://inditextech.github.io/weavejs/prerelease/main/_images/nodes/text-poster-light.png)

The Text node is used to display editable or static text on the canvas. Based on Konva’s [Text](https://konvajs.org/api/Konva.Text.html) shape, it supports rich styling options including font size, family, color, alignment, and line height.

Text Nodes are essential for labels, annotations, or any UI elements that require readable content. They can be fully interactive—allowing selection, dragging, and inline editing.

## Usage

### Import the Node

Start by importing the node:

```ts
import { WeaveTextNode } from "@inditextech/weave-sdk";
```

### Register the Node

Then register the node on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  nodes: [
    ...,
    new WeaveTextNode(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Use the node

Once the node is registered you can use it on [Actions](../actions/index.md) or [Plugins](../plugins/index.md) or even other [Nodes](index.md).

We provide the action named [Text Tool](../actions/text-tool.md) that allows users to add Text nodes to the application.

When the Text node is added to the stage it can behave by three different ways defined by the property `layout`:

- `auto-all`: makes the node auto-adjust its size (width & height) accordingly to the text that it contains.
- `auto-height`: makes the node auto-adjust its height accordingly to the text that it contains. The width is fixed and defined by the end user.
- `fixed`: makes the node fixed on both its width & height.

## Native on-canvas editing

This node edits through a DOM textarea overlay. To edit directly on the canvas, use [Text (native editing)](text-v2.md), a drop-in replacement for this node.
