# Frame

Source: https://inditextech.github.io/weavejs/prerelease/main/build/nodes/frame/

![An element is dragged into a frame that highlights and the frame is then selected by its title and by its border and moved with everything inside](https://inditextech.github.io/weavejs/prerelease/main/_images/nodes/frame-poster-light.png)

The Frame node is a container-like visual element used to group and organize other nodes within a pre-defined boundary. It functions as a structured layout region, often used to represent panels, sections, or modular components on the canvas.

Built using a combination of primitive shapes, the Frame node can include a title, background, border, and optional interactive handles. It supports nesting of child Nodes, making it ideal for modular UIs, flow sections, or structured diagrams.

## The frame title

The title is always drawn fully on one line, also when it is wider than the frame, where it extends past the right edge. Line breaks in the title are shown as spaces. The whole visible title can be clicked to select the frame, while the selection outline, snapping and drop targets keep using the frame body.

The distance between the title and the frame is the same whatever the zoom is when the frame is created or loaded. By default (`titleSizing: "legacy"`) the title has a constant size in canvas units, so it gets smaller on screen when zooming out. With `titleSizing: "screen"` the title keeps on screen the size it has at 100% zoom, at every zoom:

```ts
new WeaveFrameNode({ config: { titleSizing: "screen" } });
```

See the [Frame API reference](../../../sdk/api-reference/nodes/frame.md) for details.

## Selecting and moving a frame

A frame can be selected by clicking its title or any of its four edges. The clickable band along the edges is measured in screen pixels (see `edgeHitWidth` in the [Frame API reference](../../../sdk/api-reference/nodes/frame.md)), so edges remain easy to hit when the canvas is zoomed out. Clicking the empty inside of a frame does not select it. Once selected, the frame can be dragged from its title or edges, and the pointer shows the `move` cursor while dragging.

While a node is dragged over a frame, its border is highlighted with the `onTargetEnter` color. The highlight uses the same width as the selection outline (`transform.borderStrokeWidth`) at any zoom level.

Hover and selection feedback uses the colors of the [Nodes Selection](../plugins/nodes-selection.md) plugin, as for any other node.

## Usage

### Import the Node

Start by importing the node:

```ts
import { WeaveFrameNode } from "@inditextech/weave-sdk";
```

### Register the Node

Then register the node on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  nodes: [
    ...,
    new WeaveFrameNode(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Use the node

Once the node is registered you can use it on [Actions](../actions/index.md) or [Plugins](../plugins/index.md) or even other [Nodes](index.md).

We provide an action named [Frame Tool](../actions/ellipse-tool.md) that allows users to add Frame nodes to the application.
