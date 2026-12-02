# Star Tool

Source: https://inditextech.github.io/weavejs/prerelease/main/build/actions/star-tool/

![A star is drawn on the canvas: the Star tool is picked in the toolbar and dragged out with the crosshair and the new shape is selected with its handles](https://inditextech.github.io/weavejs/prerelease/main/_images/actions/star-tool-poster-light.png)

## Introduction

This action enables users to create new star nodes on the canvas.

## Dependencies

This action needs registered on the Weave instance the following element:

- [Star](../nodes/star.md) node

## Usage

### Import the Action

Start by importing the action:

```ts
import { WeaveStarToolAction } from "@inditextech/weave-sdk";
```

### Register the Action

Then register the action on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  actions: [
    ...,
    new WeaveStarToolAction(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Setup the action trigger

Setup on a button or any element on the UI the user can interact with on the action event:

```ts
instance.triggerAction("starTool");
```

For example on a button on React:

```tsx
import React from "react";
import { useWeave } from "@inditextech/weave-react";

const MyStarToolTriggerComponent = () => {
  const instance = useWeave((state) => state.instance);

  const triggerTool = React.useCallback(() => {
    instance.triggerAction("starTool");
  }, [instance]);

  return <button onClick={triggerTool}>Star Tool</button>;
};
```

### Trigger the action

Finally a final user trigger the UI element that launches the action.

When active the user can:

- **Click** on the canvas, it will create a star with a default size.
- **Touch** on the canvas, it will create a star with a default size.
- **Click & drag** to create a star and define its radius on both axis (X axis control the outer-radius and y axis controls the inner-radius).

Once clicked or click-drag finishes, the star is added to the canvas as a fully functional node—ready. This action integrates seamlessly with Weave.js’s real-time state system, ensuring the new element appears instantly for all connected users.
