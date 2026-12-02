# Zoom Out Tool

Source: https://inditextech.github.io/weavejs/prerelease/main/build/actions/zoom-out-tool/

![The Zoom out button is clicked twice and the canvas and grid zoom out step by step](https://inditextech.github.io/weavejs/prerelease/main/_images/actions/zoom-out-tool-poster-light.png)

## Introduction

This action allows users to incrementally zoom out the canvas, providing a more general view of the content. It adjusts the Stage’s scale smoothly and centers the zoom on the current viewport or a specific focal point.

## Dependencies

This action needs registered on the Weave instance the following element:

- [Stage zoom](../plugins/stage-zoom.md) plugin

## Usage

### Import the Action

Start by importing the action:

```ts
import { WeaveZoomOutToolAction } from "@inditextech/weave-sdk";
```

### Register the Action

Then register the action on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  actions: [
    ...,
    new WeaveZoomOutToolAction(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Setup the action trigger

Setup on a button or any element on the UI the user can interact with on the action event:

```ts
instance.triggerAction("zoomOutTool");
```

For example on a button on React:

```tsx
import React from "react";
import { useWeave } from "@inditextech/weave-react";

const MyZoomOutToolTriggerComponent = () => {
  const instance = useWeave((state) => state.instance);

  const triggerTool = React.useCallback(() => {
    instance.triggerAction("zoomOutTool");
  }, [instance]);

  return <button onClick={triggerTool}>Zoom Out Tool</button>;
};
```

### Trigger the action

Finally a final user trigger the UI element that launches the action.

When triggered decreases the zoom level of the canvas by one step.
