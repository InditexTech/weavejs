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

Then the measure node is added to the canvas as a fully functional node. This action integrates seamlessly with Weave.js’s real-time state system, ensuring the new element appears instantly for all connected users.
