# Stage

Source: https://inditextech.github.io/weavejs/prerelease/main/build/nodes/stage/

The Stage node is the root canvas container in Weave.js. Based on Konva’s [Stage](https://konvajs.org/api/Konva.Stage.html), it serves as the entry point for rendering all other visual or layout Nodes and manages the overall coordinate system.

All Nodes are rendered within the Stage, making it the central hub for your visual collaborative experience. It’s also where global behaviors—like grid rendering, selection, or snapping—are initialized and managed.

## Usage

### Import the Node

Start by importing the node:

```ts
import { WeaveStageNode } from "@inditextech/weave-sdk";
```

### Register the Node

Then register the node on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  nodes: [
    ...,
    new WeaveStageNode(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Use the node

> **Warning**
> Don’t use this node directly.

The Stage node is a layering node, it doesn’t render anything visual per-se to the end user.

To define your application structure: Stage and Layers, use the stores `initialState` configuration property on server-side. You can find more information on this links:

- [Websockets Store](../../../store-websockets/api-reference/server/weave-websockets-server.md#shared-state-initial-value)
- [Azure Web PubSub Store](../../../store-azure-web-pubsub/api-reference/server/weave-azure-web-pubsub-server.md#shared-state-initial-value)
