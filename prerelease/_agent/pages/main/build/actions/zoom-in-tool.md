# Zoom In Tool

Source: https://inditextech.github.io/weavejs/prerelease/main/build/actions/zoom-in-tool/

![The Zoom in button is clicked twice and the canvas and grid zoom in step by step](https://inditextech.github.io/weavejs/prerelease/main/_images/actions/zoom-in-tool-poster-light.png)

## Introduction

This action allows users to incrementally zoom into the canvas, providing a more detailed view of the content. It adjusts the Stage’s scale smoothly and centers the zoom on the current viewport or a specific focal point.

## Dependencies

This action needs registered on the Weave instance the following element:

- [Stage zoom](../plugins/stage-zoom.md) plugin

## Usage

### Import the Action

Start by importing the action:

```ts
import { WeaveZoomInToolAction } from "@inditextech/weave-sdk";
```

### Register the Action

Then register the action on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  actions: [
    ...,
    new WeaveZoomInToolAction(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Setup the action trigger

Setup on a button or any element on the UI the user can interact with on the action event:

```ts
instance.triggerAction("zoomInTool");
```

For example on a button on React:

```tsx
import React from "react";
import { useWeave } from "@inditextech/weave-react";

const MyZoomInToolTriggerComponent = () => {
  const instance = useWeave((state) => state.instance);

  const triggerTool = React.useCallback(() => {
    instance.triggerAction("zoomInTool");
  }, [instance]);

  return <button onClick={triggerTool}>Zoom In Tool</button>;
};
```

### Trigger the action

Finally a final user trigger the UI element that launches the action.

When triggered increases the zoom level of the canvas by one step.
