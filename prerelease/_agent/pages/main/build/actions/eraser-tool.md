# Eraser Tool

Source: https://inditextech.github.io/weavejs/prerelease/main/build/actions/eraser-tool/

![The Eraser tool is picked in the toolbar then dragged across a rectangle and an ellipse which are removed while a squiggle is left](https://inditextech.github.io/weavejs/prerelease/main/_images/actions/eraser-tool-poster-light.png)

## Introduction

This action allows users to erase (delete) elements from the Stage canvas.

## Usage

### Import the Action

Start by importing the action:

```ts
import { WeaveEraserToolAction } from "@inditextech/weave-sdk";
```

### Register the Action

Then register the action on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  actions: [
    ...,
    new WeaveEraserToolAction(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Setup the action trigger

Setup on a button or any element on the UI the user can interact with on the action event:

```ts
instance.triggerAction("eraserTool");
```

For example on a button on React:

```tsx
import React from "react";
import { useWeave } from "@inditextech/weave-react";

const MyEraserToolTriggerComponent = () => {
  const instance = useWeave((state) => state.instance);

  const triggerTool = React.useCallback(() => {
    instance.triggerAction("eraserTool");
  }, [instance]);

  return <button onClick={triggerTool}>Eraser Tool</button>;
};
```

### Trigger the action

Finally a final user trigger the UI element that launches the action.

When enabled the user can click / touch on an element and it will deleted.
