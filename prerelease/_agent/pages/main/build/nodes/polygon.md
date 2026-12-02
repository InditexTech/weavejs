# Polygon

Source: https://inditextech.github.io/weavejs/prerelease/main/build/nodes/polygon/

![A regular octagon polygon node on the canvas is selected then moved and resized with its corner handle](https://inditextech.github.io/weavejs/prerelease/main/_images/nodes/polygon-poster-light.png)

The Polygon node is a versatile primitive shape used to render polygon elements on the canvas. Unlike the [Regular Polygon](regular-polygon.md) node, it is based on a set of explicit vertex points and an inner bounding rectangle, enabling arbitrary convex polygons to be rendered with a consistent, inside-stroke border.

It supports customizable properties such as position, fill color, stroke, and an optional inline text label.

They can also respond to interactions like dragging, resizing, or selection.

## Presets

The polygon node ships with six built-in presets, each defining the normalized vertex positions and the largest inscribed axis-aligned rectangle (used for label placement):

| Preset ID | Label | Sides |
| --- | --- | --- |
| `triangle` | Triangle | 3 |
| `diamond` | Diamond | 4 |
| `pentagon` | Pentagon | 5 |
| `hexagon` | Hexagon | 6 |
| `octagon` | Octagon | 8 |
| `decagon` | Decagon | 10 |

## Usage

### Import the Node

Start by importing the node:

```ts
import { WeavePolygonNode } from "@inditextech/weave-sdk";
```

### Register the Node

Then register the node on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  nodes: [
    ...,
    new WeavePolygonNode(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Use the node

Once the node is registered you can use it on [Actions](../actions/index.md) or [Plugins](../plugins/index.md) or even other [Nodes](index.md).

We provide an action named [Polygon Tool](../actions/polygon-tool.md) that allows users to add Polygon nodes to the application.
