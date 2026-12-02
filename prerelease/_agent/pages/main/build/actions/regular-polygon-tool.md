# Regular Polygon Tool (deprecated)

Source: https://inditextech.github.io/weavejs/prerelease/main/build/actions/regular-polygon-tool/

> **Deprecated**: Use [Polygon Tool](polygon-tool.md) instead.

> **Warning**
> Deprecated
>
> This action is deprecated. Use the [Polygon Tool](polygon-tool.md) action instead.

![The Regular polygon tool is dragged out as a square box and creates a regular octagon that is selected](https://inditextech.github.io/weavejs/prerelease/main/_images/actions/regular-polygon-tool-poster-light.png)

## Introduction

This action enables users to create new regular polygons nodes on the canvas.

## Dependencies

This action needs registered on the Weave instance the following element:

- [Regular Polygon](../nodes/regular-polygon.md) node

## Usage

### Import the Action

Start by importing the action:

```ts
import { WeaveRegularPolygonToolAction } from "@inditextech/weave-sdk";
```

### Register the Action

Then register the action on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  actions: [
    ...,
    new WeaveRegularPolygonToolAction(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Setup the action trigger

Setup on a button or any element on the UI the user can interact with on the action event:

```ts
instance.triggerAction("regularPolygonTool");
```

For example on a button on React:

```tsx
import React from "react";
import { useWeave } from "@inditextech/weave-react";

const MyRegularPolygonToolTriggerComponent = () => {
  const instance = useWeave((state) => state.instance);

  const triggerTool = React.useCallback(() => {
    instance.triggerAction("regularPolygonTool");
  }, [instance]);

  return <button onClick={triggerTool}>Regular Polygon Tool</button>;
};
```

### Trigger the action

Finally a final user trigger the UI element that launches the action.

When active the user can:

- **Click** on the canvas, it will create a regular polygon with a default size.
- **Touch** on the canvas, it will create a regular polygon with a default size.
- **Click & drag** to create a regular polygon and define its radius.
- Hold **Alt/Option** while dragging to draw outward from the initial click, which stays at the polygon’s center. Regular polygons keep their equal proportions by default.

Once clicked or click-drag finishes, the regular polygon is added to the canvas as a fully functional node—ready. This action integrates seamlessly with Weave.js’s real-time state system, ensuring the new element appears instantly for all connected users.
