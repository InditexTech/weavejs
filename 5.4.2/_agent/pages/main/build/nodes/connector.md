# Connector

Source: https://inditextech.github.io/weavejs/5.4.2/main/build/nodes/connector/

![Connector on the Weave.js showcase](https://inditextech.github.io/weavejs/5.4.2/main/_images/nodes/connector.png)

The Connector node is a complex node used to render a line between two elements anchors, if the elements move the line also does automatically.

## Usage

### Import the Node

Start by importing the node:

```ts
import { WeaveConnectorNode } from "@inditextech/weave-sdk";
```

### Register the Node

Then register the node on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  nodes: [
    ...,
    new WeaveConnectorNode(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Use the node

Once the node is registered you can use it on [Actions](../actions/index.md) or [Plugins](../plugins/index.md) or even other [Nodes](index.md).

We provide an action named [Connector Tool](../actions/connector-tool.md) that allows users to add Connector nodes to the application in a simple and intuitive way.
