# Measure Tool

Source: https://inditextech.github.io/weavejs/prerelease/main/build/actions/measure-tool/

![The Measure tool clicks point A and point B on a rectangle then the measure is dragged away from the rectangle and a second measure does the same for the height](https://inditextech.github.io/weavejs/prerelease/main/_images/actions/measure-tool-poster-light.png)

## Introduction

This action enables users to create new measure nodes on the canvas.

## Dependencies

This action needs registered on the Weave instance the following element:

- [Measure](../nodes/measure.md) node

## Usage

### Import the Action

Start by importing the action:

```ts
import { WeaveMeasureToolAction } from "@inditextech/weave-sdk";
```

### Register the Action

Then register the action on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  actions: [
    ...,
    new WeaveMeasureToolAction(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Setup the action trigger

Setup on a button or any element on the UI the user can interact with on the action event:

```ts
instance.triggerAction("measureTool");
```

For example on a button on React:

```tsx
import React from "react";
import { useWeave } from "@inditextech/weave-react";

const MyMeasureToolTriggerComponent = () => {
  const instance = useWeave((state) => state.instance);

  const triggerTool = React.useCallback(() => {
    instance.triggerAction("measureTool");
  }, [instance]);

  return <button onClick={triggerTool}>Measure Tool</button>;
};
```

### Trigger the action

Finally a final user trigger the UI element that launches the action.

When active the user can follow this steps:

- **Click** on the canvas, it will define the start point for the measure.
- **Click** on the canvas again, it will define the end point for the measure.

Then the measure node is added to the canvas as a fully functional node. A second click on the start point is ignored.

## Aligned or linear

A measure is aligned by default: it runs parallel to its two points and reads the distance between them. A linear measure is horizontal or vertical, as in CAD drawings, and reads only the width or the height between the points. Choose it for one measure when you trigger the tool, or for all of them with the `direction` option:

```ts
instance.triggerAction("measureTool", { direction: "linear" });

new WeaveMeasureToolAction({ config: { direction: "linear" } });
```

With `linear`, the axis follows the points. In `three-click` mode the pointer picks it: above or below the points measures the width, beside them the height. In `two-click` mode the longer of the two is measured, and holding `Alt` (`Option` on macOS) measures the other one. The measure is previewed while you pick the second point. Each measure keeps its direction.

To always measure one of them, use `horizontal` or `vertical`, for example on a *Width* and a *Height* button. The pointer and `Alt` then do not change the axis, and a second point with nothing to measure along it is ignored.

```ts
instance.triggerAction("measureTool", { direction: "horizontal" });
instance.triggerAction("measureTool", { direction: "vertical" });
```

This measures the distance between two elements by clicking a corner of each, in either creation mode.

## Placement

The measure line is placed 20 canvas px away from the two points, set by the `separation` option. When both points are on the same side of a node, it goes outside that node.

With little or no separation, when it is less than half the height of the label, the label and the ticks are drawn on the outer side of the line, so that they do not cover the measured elements.

### Snapping and keys

Each point snaps, within 5 screen px, to the corners of the nodes and to the endpoints of other measures. With the [Nodes Snapping](../plugins/nodes-snapping.md) plugin registered it also snaps to the edges and centers of the nodes and to the visible custom and static guides. A small square marks where the point will land whenever it snaps, also before the first click.

| Key | While held |
| --- | --- |
| `Shift` | Locks the second point to the nearest of 8 headings (every 45 degrees), still snapping to guides along it. |
| `Alt` (`Option`) | In `two-click` mode with the `linear` direction, measures the other axis. Some Linux desktops capture `Alt` + click: use a fixed direction there. |
| `Cmd` or `Ctrl` | Ignores node corners, edges and centers. Custom and static guides still apply. On macOS use `Cmd`, `Ctrl` + click opens the context menu. |

Snapping can be disabled, or its tolerance changed, in the [Measure node configuration](../../../sdk/api-reference/nodes/measure.md).

### Three-click mode

```ts
new WeaveMeasureToolAction({ config: { mode: "three-click" } });
```

After the two points the measure follows the pointer: **click** a third time to place it on either side of the measured points. Hold `Shift` to move it in steps of 10 canvas px. This action integrates seamlessly with Weave.js’s real-time state system, ensuring the new element appears instantly for all connected users.
