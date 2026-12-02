# Ellipse Tool

Source: https://inditextech.github.io/weavejs/prerelease/main/build/actions/ellipse-tool/

![A ellipse is drawn on the canvas: the Ellipse tool is picked in the toolbar and dragged out with the crosshair and the new shape is selected with its handles](https://inditextech.github.io/weavejs/prerelease/main/_images/actions/ellipse-tool-poster-light.png)

## Introduction

This action enables users to create new ellipses nodes on the canvas.

## Dependencies

This action needs registered on the Weave instance the following elements:

- [Ellipse](../nodes/ellipse.md) node

## Usage

### Import the Action

Start by importing the action:

```ts
import { WeaveEllipseToolAction } from "@inditextech/weave-sdk";
```

### Register the Action

Then register the action on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  actions: [
    ...,
    new WeaveEllipseToolAction(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Setup the action trigger

Setup on a button or any element on the UI the user can interact with on the action event:

```ts
instance.triggerAction("ellipseTool");
```

For example on a button on React:

```tsx
import React from "react";
import { useWeave } from "@inditextech/weave-react";

const MyEllipseToolTriggerComponent = () => {
  const instance = useWeave((state) => state.instance);

  const triggerTool = React.useCallback(() => {
    instance.triggerAction("ellipseTool");
  }, [instance]);

  return <button onClick={triggerTool}>Ellipse Tool</button>;
};
```

### Trigger the action

Finally a final user trigger the UI element that launches the action.

When active the user can:

- **Click** on the canvas, it will create a ellipse with a default size.
- **Touch** on the canvas, it will create a ellipse with a default size.
- **Click & drag** to create a ellipse and define its radius on both axis (X axis control the x-radius and y axis controls the y-radius, if both radius are the same you have a circle).
- Hold **Shift** while dragging to constrain it to a circle.
- Hold **Alt/Option** while dragging to draw outward from the initial click, which stays at the ellipse’s center.
- Hold **Shift + Alt/Option** to draw a centered circle.

Once clicked or click-drag finishes, the ellipse is added to the canvas as a fully functional node—ready. This action integrates seamlessly with Weave.js’s real-time state system, ensuring the new element appears instantly for all connected users.
