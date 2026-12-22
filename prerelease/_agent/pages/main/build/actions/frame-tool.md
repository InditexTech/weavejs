# Frame Tool

Source: https://inditextech.github.io/weavejs/prerelease/main/build/actions/frame-tool/

![The Frame tool is picked then a single click on the canvas creates a frame of a predefined size at that spot and selects it](https://inditextech.github.io/weavejs/prerelease/main/_images/actions/frame-tool-poster-light.png)

## Introduction

This action allows users to create frame nodes by clicking on the canvas. The frame is created at the click point and selected. A frame acts as a visual container for organizing other nodes, often used to group related content, define sections, or build modular layouts.

## Dependencies

This action needs registered on the Weave instance the following elements:

- [Frame](../nodes/frame.md) node

## Usage

### Import the Action

Start by importing the action:

```ts
import { WeaveFrameToolAction } from "@inditextech/weave-sdk";
```

### Register the Action

Then register the action on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  actions: [
    ...,
    new WeaveFrameToolAction(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Setup the action trigger

Setup on a button or any element on the UI the user can interact with on the action event:

```ts
instance.triggerAction("frameTool");
```

You can also optionally pass information to the tool as:

- Frame title.
- Frame width and height.
- Frame orientation (portrait or landscape).
- Whether to open the title editor on the new frame (`editTitleOnCreate`).

To lean more check the [WeaveFrameToolAction](../../../sdk/api-reference/actions/frame-tool.md) plugin API.

For example on a button on React:

```tsx
import React from "react";
import { useWeave } from "@inditextech/weave-react";

const MyFrameToolTriggerComponent = () => {
  const instance = useWeave((state) => state.instance);

  const triggerTool = React.useCallback(() => {
    instance.triggerAction("frameTool");
  }, [instance]);

  return <button onClick={triggerTool}>Frame Tool</button>;
};
```

### Trigger the action

Finally a final user trigger the UI element that launches the action.

When active the user:

- Click on an empty stage space to add a frame.

Then the frame is added to the canvas, selected, as a fully functional node—ready. The `onAddedFrame` event carries the `nodeId` of the new frame, for example to focus its title field. To name a frame as soon as it is created, enable the title editor on the [Frame](../nodes/frame.md) node (`titleEdit: { enabled: true }`) and trigger the tool with `editTitleOnCreate`:

```ts
instance.triggerAction("frameTool", { title: "Moodboard", editTitleOnCreate: true });
```

Once the frame is created and selected, an input opens over its title so the user can type the name. Nothing opens when title editing is not enabled on the node.

This action integrates seamlessly with Weave.js’s real-time state system, ensuring the new element appears instantly for all connected users.
