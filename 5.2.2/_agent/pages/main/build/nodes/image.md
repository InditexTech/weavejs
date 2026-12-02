# Image

Source: https://inditextech.github.io/weavejs/5.2.2/main/build/nodes/image/

![Image on Weave.js showcase](https://inditextech.github.io/weavejs/5.2.2/main/_images/nodes/image.png)

The Image Node allows you to render images directly onto the canvas. Built on top of Konva’s [Image](https://konvajs.org/api/Konva.Image.html) shape, it supports properties like position, scale, opacity, and filters.

Image nodes are perfect for adding visual references, icons, or user-uploaded media to your collaborative canvas. They supporting selection, resizing, and drag-and-drop—and and can be extended with plugins for features like cropping, masking, or annotations.

## Usage

### Import the Node

Start by importing the node:

```ts
import { WeaveImageNode } from "@inditextech/weave-sdk";
```

### Register the Node

Then register the node on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  nodes: [
    ...,
    new WeaveImageNode(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Use the node

Once the node is registered you can use it on [Actions](../actions/index.md) or [Plugins](../plugins/index.md) or even other [Nodes](index.md).

We provide an action named [Image Tool](../actions/image-tool.md) that allows users to add Image (one-by-one) nodes to the application.
