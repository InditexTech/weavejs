# Export Node Tool

Source: https://inditextech.github.io/weavejs/prerelease/main/build/actions/export-node-tool/

![A rectangle is selected and exported with the Export node button of the app toolbar then the downloaded image is opened in the OS and shows the rectangle](https://inditextech.github.io/weavejs/prerelease/main/_images/actions/export-node-tool-poster-light.png)

## Introduction

This action allows users to capture and download a node as an image file (jpeg, png or gif). It moves the node to a safe layer, preserving the visual state of the, styling, and layout.

## Dependencies

This action needs registered on the Weave instance the following elements:

- [Nodes selection](../plugins/nodes-selection.md) plugin

## Usage

### Import the Action

Start by importing the action:

```ts
import { WeaveExportNodeToolAction } from "@inditextech/weave-sdk";
```

### Register the Action

Then register the action on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  actions: [
    ...,
    new WeaveExportNodeToolAction(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Setup the action trigger

Setup on a button or any element on the UI the user can interact with on the action event:

```ts
instance.triggerAction("exportNodeTool", {
  node: aNodeInstance, // the node to export as image
  options: {
    padding: 20, // the exported image should have a 20px padding
    pixelRatio: 2, // the exported image should have 2x resolution
  },
});
```

For example on a button on React:

```tsx
import React from "react";
import { useWeave } from "@inditextech/weave-react";

const MyExportNodeToolTriggerComponent = () => {
  const instance = useWeave((state) => state.instance);
  const selectedNodes = useWeave((state) => state.selection.nodes);

  const triggerTool = React.useCallback(() => {
    instance.triggerAction("exportNodeTool", {
      node: selectedNodes[0].instance,
      options: {
        padding: 20,
        pixelRatio: 2,
      },
    });
  }, [instance, selectedNodes]);

  return <button onClick={triggerTool}>Export Node Tool</button>;
};
```

### Trigger the action

Finally a final user trigger the UI element that launches the action.

When triggered the selected node is cloned on a special layer of the canvas, fit zoom to it and center on its and then proceed to generate an image from it. Allowing to download it.
