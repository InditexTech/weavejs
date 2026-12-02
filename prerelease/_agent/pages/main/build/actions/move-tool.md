# Move Tool

Source: https://inditextech.github.io/weavejs/prerelease/main/build/actions/move-tool/

![The Move tool is picked in the toolbar then the canvas is dragged and pans with its nodes and grid](https://inditextech.github.io/weavejs/prerelease/main/_images/actions/move-tool-poster-light.png)

## Introduction

This action allows users enable/disable the panning of Stage canvas.

## Dependencies

This action needs registered on the Weave instance the following element:

- [Stage panning](../plugins/stage-panning.md) plugin

## Usage

### Import the Action

Start by importing the action:

```ts
import { WeaveMoveToolAction } from "@inditextech/weave-sdk";
```

### Register the Action

Then register the action on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  actions: [
    ...,
    new WeaveMoveToolAction(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Setup the action trigger

Setup on a button or any element on the UI the user can interact with on the action event:

```ts
instance.triggerAction("moveTool");
```

For example on a button on React:

```tsx
import React from "react";
import { useWeave } from "@inditextech/weave-react";

const MyMoveToolTriggerComponent = () => {
  const instance = useWeave((state) => state.instance);

  const triggerTool = React.useCallback(() => {
    instance.triggerAction("moveTool");
  }, [instance]);

  return <button onClick={triggerTool}>Move Tool</button>;
};
```

### Trigger the action

Finally a final user trigger the UI element that launches the action.

When enabled the user can:

- Via the **mouse**, pan while maintain pressed the main button and moving the mouse.
- Via **touch**, on touch-support devices, pan while touch-drag.
- Via the **mouse** + **keyboard**, by maintaining the Space key pressed and moving the mouse.

If the user device, posses a **touchpad** device (i.e. Mac laptops), use the two-finger swipe gesture to pan without the need to enable the action.
