# Layer

Source: https://inditextech.github.io/weavejs/prerelease/main/build/nodes/layer/

The Layer node is a logical container within the Stage. Based on Konva’s [Layer](https://konvajs.org/api/Konva.Layer.html), it allows you to separate visual elements—for example, background grids, interactive elements, or UI overlays—into distinct rendering layers.

Layers improve rendering control, enabling selective updates, independent z-index management, and cleaner composition of complex scenes. Nodes rendered within a Layer share the same coordinate space but can be managed and updated independently.

## Usage

### Import the Node

Start by importing the node:

```ts
import { WeaveLayerNode } from "@inditextech/weave-sdk";
```

### Register the Node

Then register the node on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  nodes: [
    ...,
    new WeaveLayerNode(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Use the node

> **Warning**
> Don’t use this node directly.

The Layer node is a layering node, it doesn’t render anything visual per-se to the end user.

To define your application structure: Stage and Layers, use the stores `initialState` configuration property on server-side. You can find more information on this links:

- [Websockets Store](../../../store-websockets/api-reference/server/weave-websockets-server.md#shared-state-initial-value)
- [Azure Web PubSub Store](../../../store-azure-web-pubsub/api-reference/server/weave-azure-web-pubsub-server.md#shared-state-initial-value)
