# Rectangle Tool

Source: https://inditextech.github.io/weavejs/prerelease/main/build/actions/rectangle-tool/

![A rectangle is drawn on the canvas: the Rectangle tool is picked in the toolbar and dragged out with the crosshair and the new shape is selected with its handles](https://inditextech.github.io/weavejs/prerelease/main/_images/actions/rectangle-tool-poster-light.png)

## Introduction

This action enables users to create new rectangle nodes on the canvas.

## Dependencies

This action needs registered on the Weave instance the following element:

- [Rectangle](../nodes/rectangle.md) node

## Usage

### Import the Action

Start by importing the action:

```ts
import { WeaveRectangleToolAction } from "@inditextech/weave-sdk";
```

### Register the Action

Then register the action on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  actions: [
    ...,
    new WeaveRectangleToolAction(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Setup the action trigger

Setup on a button or any element on the UI the user can interact with on the action event:

```ts
instance.triggerAction("rectangleTool");
```

For example on a button on React:

```tsx
import React from "react";
import { useWeave } from "@inditextech/weave-react";

const MyRectangleToolTriggerComponent = () => {
  const instance = useWeave((state) => state.instance);

  const triggerTool = React.useCallback(() => {
    instance.triggerAction("rectangleTool");
  }, [instance]);

  return <button onClick={triggerTool}>Rectangle Tool</button>;
};
```

### Trigger the action

Finally a final user trigger the UI element that launches the action.

When active the user can:

- **Click** on the canvas, it will create a rectangle with a default size.
- **Touch** on the canvas, it will create a rectangle with a default size.
- **Click & drag** to create a rectangle and define its size.
- Hold **Shift** while dragging to constrain it to a square.
- Hold **Alt/Option** while dragging to draw outward from the initial click, which stays at the rectangle’s center.
- Hold **Shift + Alt/Option** to draw a centered square.

Once clicked or click-drag finishes, the rectangle is added to the canvas as a fully functional node—ready. This action integrates seamlessly with Weave.js’s real-time state system, ensuring the new element appears instantly for all connected users.
