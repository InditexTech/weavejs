# Line Tool (deprecated)

Source: https://inditextech.github.io/weavejs/prerelease/main/build/actions/line-tool/

> **Deprecated**

![A line is created on the canvas: the Line tool is picked in the toolbar and used with the crosshair and the new node is selected with its end handles](https://inditextech.github.io/weavejs/prerelease/main/_images/actions/line-tool-poster-light.png)

## Introduction

This action allows users to draw a simple line on the canvas by click-and-drag. Also when the user press shift, the line is snapped to a defined set of angles.

Each line is captured as a Line Node with configurable styling, and is instantly synchronized across all connected users.

## Dependencies

This action needs registered on the Weave instance the following elements:

- [Line](../nodes/line.md) node

## Usage

### Import the Action

Start by importing the action:

```ts
import { WeaveLineToolAction } from "@inditextech/weave-sdk";
```

### Register the Action

Then register the action on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  actions: [
    ...,
    new WeaveLineToolAction(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Setup the action trigger

Setup on a button or any element on the UI the user can interact with on the action event:

```ts
instance.triggerAction("lineTool");
```

For example on a button on React:

```tsx
import React from "react";
import { useWeave } from "@inditextech/weave-react";

const MyLineToolTriggerComponent = () => {
  const instance = useWeave((state) => state.instance);

  const triggerTool = React.useCallback(() => {
    instance.triggerAction("lineTool");
  }, [instance]);

  return <button onClick={triggerTool}>Line Tool</button>;
};
```

### Trigger the action

Finally a final user trigger the UI element that launches the action.

When active the user will follow this steps:

- **Click** or **Touch** on the canvas and drag to define the line.
- Release **Click** or **Touch** to add the defined line to the canvas.

You can also press **Shift** to snap the line to a set of predefined angles.

This action integrates seamlessly with Weave.js’s real-time state system, ensuring the new element appears instantly for all connected users.
