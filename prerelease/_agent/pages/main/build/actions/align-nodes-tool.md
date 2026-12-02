# Align Nodes Tool

Source: https://inditextech.github.io/weavejs/prerelease/main/build/actions/align-nodes-tool/

![Three rectangles at different positions are selected with a marquee and aligned to the left with the align bar](https://inditextech.github.io/weavejs/prerelease/main/_images/actions/align-nodes-tool-poster-light.png)

## Introduction

This action enables users to users to align selected nodes vertically or horizontally.

## Dependencies

This action needs registered on the Weave instance the following elements:

- [Nodes selection](../plugins/nodes-selection.md) plugin

## Usage

### Import the Action

Start by importing the action:

```ts
import { WeaveAlignNodesToolAction } from "@inditextech/weave-sdk";
```

### Register the Action

Then register the action on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  actions: [
    ...,
    new WeaveAlignNodesToolAction(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Setup the action trigger

Setup on a button or any element on the UI the user can interact with on the action event:

```ts
instance.triggerAction("alignNodesTool");
```

For example on a button on React:

```tsx
import React from "react";
import { ALIGN_NODES_ALIGN_TO } from "@inditextech/weave-sdk";
import { useWeave } from "@inditextech/weave-react";

const MyAlignNodesToolTriggerComponent = () => {
  const instance = useWeave((state) => state.instance);

  const alignNodesTool = React.useCallback(() => {
    instance.triggerAction("alignNodesTool", {
      alignTo: ALIGN_NODES_ALIGN_TO.TOP_VERTICAL,
    });
  }, [instance]);

  return <button onClick={alignNodesTool}>Align selected nodes to top</button>;
};
```

### Trigger the action

Finally a final user:

- Select some elements on the stage.
- trigger the UI element that launches the action.

When the tool is triggered automatically the selected nodes will be aligned according to the passed params.
