# Selection Tool

Source: https://inditextech.github.io/weavejs/prerelease/main/build/actions/selection-tool/

![Rectangles are selected by clicking by shift clicking and by dragging a marquee over empty canvas](https://inditextech.github.io/weavejs/prerelease/main/_images/actions/selection-tool-poster-light.png)

## Introduction

This action toggles the selection of nodes within the canvas on or off.

## Dependencies

This action needs registered on the Weave instance the following element:

- [Nodes selection](../plugins/nodes-selection.md) plugin

## Usage

### Import the Action

Start by importing the action:

```ts
import { WeaveSelectionToolAction } from "@inditextech/weave-sdk";
```

### Register the Action

Then register the action on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  actions: [
    ...,
    new WeaveSelectionToolAction(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Setup the action trigger

Setup on a button or any element on the UI the user can interact with on the action event:

```ts
instance.triggerAction("selectionTool");
```

For example on a button on React:

```tsx
import React from "react";
import { useWeave } from "@inditextech/weave-react";

const MySelectionToolTriggerComponent = () => {
  const instance = useWeave((state) => state.instance);

  const triggerTool = React.useCallback(() => {
    instance.triggerAction("selectionTool");
  }, [instance]);

  return <button onClick={triggerTool}>Selection Tool</button>;
};
```

### Trigger the action

Finally a final user trigger the UI element that launches the action.

When enabled, it allows users to interactively select nodes using the [Nodes Selection](../plugins/nodes-selection.md) plugin. This action doesn’t handle selection logic itself—instead, it simply activates or deactivates selection capabilities in the UI.
