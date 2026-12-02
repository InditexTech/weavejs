# Video

Source: https://inditextech.github.io/weavejs/prerelease/main/build/nodes/video/

![A video node on the canvas is selected then played and its progress bar advances](https://inditextech.github.io/weavejs/prerelease/main/_images/nodes/video-poster-light.png)

The Video Node allows you to render and play videos directly onto the canvas. Built on top of Konva’s [Image](https://konvajs.org/api/Konva.Image.html) shape, and [Konva Animation](https://konvajs.org/api/Konva.Animation.html) it supports properties play, pause and progress tracking.

## Usage

### Import the Node

Start by importing the node:

```ts
import { WeaveVideoNode } from "@inditextech/weave-sdk";
```

### Register the Node

Then register the node on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  nodes: [
    ...,
    new WeaveVideoNode(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Use the node

Once the node is registered you can use it on [Actions](../actions/index.md) or [Plugins](../plugins/index.md) or even other [Nodes](index.md).

We provide an action named [Video Tool](../actions/video-tool.md) that allows users to add Video (one-by-one) nodes to the application.
