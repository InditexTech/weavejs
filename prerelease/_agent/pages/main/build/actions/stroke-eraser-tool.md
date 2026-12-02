# Stroke Eraser Tool

Source: https://inditextech.github.io/weavejs/prerelease/main/build/actions/stroke-eraser-tool/

## Introduction

This action allows users to erase part of a stroke. The user drags the eraser, a circle or a square, over a stroke drawn with the [Brush Tool](brush-tool.md) and the parts it covers disappear, to the edge of the eraser; what is left of the stroke stays on the canvas exactly as it was drawn.

It does not replace the [Eraser Tool](eraser-tool.md), which deletes a whole element with a click. Register the one that fits, or both.

Only strokes are erased. Any other element under the eraser is left as it is, and so is a stroke that is locked or that another user is working on.

## Dependencies

This action needs registered on the Weave instance the following elements:

- [Stroke](../nodes/stroke.md) node, the strokes it erases
- [Nodes selection](../plugins/nodes-selection.md) plugin
- [Stage zoom](../plugins/stage-zoom.md) plugin

## Usage

### Import the Action

Start by importing the action:

```ts
import { WeaveStrokeEraserToolAction } from "@inditextech/weave-sdk";
```

### Register the Action

Then register the action on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  actions: [
    ...,
    new WeaveStrokeEraserToolAction({ config: { size: 24, shape: "circle" } }), (1)
  ]
})
```

| **1** | Added in this step. The size is the diameter of a circular eraser, or the side of a square one, in screen pixels. The shape is `"circle"` or `"square"`. |
| --- | --- |

### Setup the action trigger

Setup on a button or any element on the UI the user can interact with on the action event:

```ts
instance.triggerAction("strokeEraserTool");
```

For example on a button on React:

```tsx
import React from "react";
import { useWeave } from "@inditextech/weave-react";

const MyStrokeEraserToolTriggerComponent = () => {
  const instance = useWeave((state) => state.instance);

  const triggerTool = React.useCallback(() => {
    instance.triggerAction("strokeEraserTool");
  }, [instance]);

  return <button onClick={triggerTool}>Stroke Eraser</button>;
};
```

### Let the user choose the shape

The shape and the size can be changed at any time, also while the tool is in use, and the ring that shows the eraser follows at once. Setup a button, or any element, that changes them with `updateProps`:

```tsx
import React from "react";
import { useWeave } from "@inditextech/weave-react";
import type { WeaveStrokeEraserToolAction } from "@inditextech/weave-sdk";

const MyStrokeEraserShapeToggle = () => {
  const instance = useWeave((state) => state.instance);
  const [shape, setShape] = React.useState<"circle" | "square">("circle");

  const toggle = React.useCallback(() => {
    const next = shape === "circle" ? "square" : "circle";
    instance
      .getActionHandler<WeaveStrokeEraserToolAction>("strokeEraserTool")
      ?.updateProps({ shape: next });
    setShape(next);
  }, [instance, shape]);

  return <button onClick={toggle}>Eraser: {shape}</button>;
};
```

### Trigger the action

Finally a final user trigger the UI element that launches the action.

When enabled, a ring shows the shape and size of the eraser. The user presses and drags over a stroke and the part under the ring disappears from their screen. When the user lets go the change is saved and shared with everyone, as a single step: one undo brings back everything the drag erased. Pressing `Escape` while dragging cancels the erase and leaves the strokes as they were.

> **Note**
> The eraser keeps the same size on screen at any zoom level.

## Things to know

- The edge of the erase is the edge of the eraser: a click with the circle leaves a round bite, a drag across a line leaves a gap with straight sides, and a drag at an angle cuts at that angle. The ends of what is left are not rounded and not shortened.
- An erase that cuts a stroke in two makes two strokes: each is selected, moved and deleted on its own, and they are not joined again. What was erased is saved with the pieces, and the erased ink stays in their data.
- An eraser that does not cover the whole width of a stroke leaves the part it did not cover, so use a larger one to wipe a broad stroke in one pass. A stroke that has nothing left to see is removed.
- The frame of a selection, snapping and aligning follow what is left of a stroke.
- It works with a finger or a pen as it does with a mouse. A pinch, or a second finger, does not erase.
- Viewers of a release before the stroke eraser draw an erased stroke in full, so the erased parts show again there, and each piece of a cut stroke in full on top of the others. Use this release or a later one wherever strokes are drawn, a server-side render included.
- If two people erase the same stroke at the same moment, one of the two erases can be lost.

See the [API reference](../../../sdk/api-reference/actions/stroke-eraser-tool.md) for the options.
