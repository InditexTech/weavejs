# Measure

Source: https://inditextech.github.io/weavejs/prerelease/main/build/nodes/measure/

![A measure node sits along the top of a rectangle and its end is dragged to the rectangle corner so it reads the rectangle width](https://inditextech.github.io/weavejs/prerelease/main/_images/nodes/measure-poster-light.png)

The Measure node is a complex node used to render a representation of the the distance between two points on the canvas. It needs:

- A measure unit, e.g. meters, centimeters, milimeters, or inches.
- A reference measure. A distance you previously know based on the measure unit.
- A reference distance. The distance between two points on the canvas that represent the reference measure.

## Editing a measure

Select a measure to see its handles:

- The two **endpoint handles** move the measured points. They snap and accept `Shift` and `Cmd`/`Ctrl` like the [Measure Tool](../actions/measure-tool.md). A point dropped on the other one goes back to where it was.
- The **separation handle** moves the measure line away from the measured points. Hold `Shift` to move it in steps.

## Measures and frames

A measure belongs to a [frame](frame.md) only when everything it draws fits inside the frame, so it is never clipped. Otherwise it goes to the main layer, and does not move with the frame. This is checked when the measure is created, when one of its handles is released and when it is flipped. Moving or resizing a frame does not check it again, and a measure inside a group stays in the group.

## Appearance

By default a measure is a solid line with a tick at each end and its distance in a filled box. As in CAD drawings, the extension lines run a little past the measure line. All of it is configured in the `style` of the [Measure node](../../../sdk/api-reference/nodes/measure.md). For the look of earlier versions (dashed line, dots and plain text):

```ts
new WeaveMeasureNode({
  config: {
    style: {
      separationLine: { dash: [], padding: 0 },
      ends: { type: "dot" },
      label: { enabled: false },
      text: { padding: 10, fontSize: 14, fontFamily: "monospace", fill: "#FF3366" },
      measureLine: { dash: [4, 4], strokeWidth: 1 },
    },
  },
});
```

A selected measure turns to the selection color, `style.selection.color`, and shows a handle on each measured point and a grip on the measure line that moves it away from them. On a measure too short for it, the grip sits beyond the line. Exports show the measure as if it were not selected.

## Usage

### Import the Node

Start by importing the node:

```ts
import { WeaveMeasureNode } from "@inditextech/weave-sdk";
```

### Register the Node

Then register the node on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  nodes: [
    ...,
    new WeaveMeasureNode(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Use the node

Once the node is registered you can use it on [Actions](../actions/index.md) or [Plugins](../plugins/index.md) or even other [Nodes](index.md).

We provide an action named [Measure Tool](../actions/measure-tool.md) that allows users to add Measure nodes to the application in a simple way.
