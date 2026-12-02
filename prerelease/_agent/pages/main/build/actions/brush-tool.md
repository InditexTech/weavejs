# Brush Tool

Source: https://inditextech.github.io/weavejs/prerelease/main/build/actions/brush-tool/

![A freehand stroke is drawn on the canvas: the Brush tool is picked in the toolbar and dragged along a wave then the stroke is selected](https://inditextech.github.io/weavejs/prerelease/main/_images/actions/brush-tool-poster-light.png)

## Introduction

This action enables users to paint freeform strokes on the canvas, similar to a digital brush. Unlike the [Pen Tool](pen-tool.md) action, which focuses on clean vector lines, the **WeaveBrushToolAction** emphasizes style, thickness, and expressive drawing, creating [Line](../nodes/line.md) nodes with a more natural, hand-drawn feel.

It’s ideal for sketching, highlighting, or adding visual flair to collaborative sessions.

## Dependencies

This action needs registered on the Weave instance the following elements:

- [Stroke](../nodes/stroke.md) node, the node the brush creates
- [Nodes selection](../plugins/nodes-selection.md) plugin
- [Stage zoom](../plugins/stage-zoom.md) plugin

## Usage

### Import the Action

Start by importing the action:

```ts
import { WeaveBrushToolAction } from "@inditextech/weave-sdk";
```

### Register the Action

Then register the action on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  actions: [
    ...,
    new WeaveBrushToolAction(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Setup the action trigger

Setup on a button or any element on the UI the user can interact with on the action event:

```ts
instance.triggerAction("brushTool");
```

For example on a button on React:

```tsx
import React from "react";
import { useWeave } from "@inditextech/weave-react";

const MyBrushToolTriggerComponent = () => {
  const instance = useWeave((state) => state.instance);

  const triggerTool = React.useCallback(() => {
    instance.triggerAction("brushTool");
  }, [instance]);

  return <button onClick={triggerTool}>Brush Tool</button>;
};
```

### Trigger the action

Finally a final user trigger the UI element that launches the action.

When active the user:

- **Click-press** or **Touch-press** on the canvas, to define a brush line.

Then the freeform line is added to the canvas as a fully functional node—ready. This action integrates seamlessly with Weave.js’s real-time state system, ensuring the new element appears instantly for all connected users.

## Pens

The tool can draw with a named pen, called an **instrument**. Select one on the action:

```ts
const brush = instance.getActionHandler<WeaveBrushToolAction>("brushTool");

brush.setInstrument("highlighter"); // pencil, pen, brush, fountainPen, fineliner, marker or highlighter
```

New strokes take the look of the selected pen. Compare all seven in the [instrument previews](../../../sdk/api-reference/actions/brush-tool.md#instruments).
