# Eraser Tool

Source: https://inditextech.github.io/weavejs/5.7.0/main/build/actions/eraser-tool/

![Eraser Tool action on use on the Weave.js showcase](https://inditextech.github.io/weavejs/5.7.0/main/_images/actions/eraser-tool.gif)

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
