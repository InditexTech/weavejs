# Text Tool

Source: https://inditextech.github.io/weavejs/5.2.2/main/build/actions/text-tool/

![Text Tool action on use on the Weave.js showcase](https://inditextech.github.io/weavejs/5.2.2/main/_images/actions/text-tool.gif)

## Introduction

This action allows users to add new text nodes to the canvas by clicking or touching on it. Once placed, the node becomes immediately editable, enabling users to type inline and customize the content.

This action is perfect for adding labels, annotations, or descriptions in collaborative environments. Created text nodes are fully interactive, styleable, and synchronized across all connected users in real time.

## Dependencies

This action needs registered on the Weave instance the following element:

- [Text](../nodes/text.md) node

## Usage

### Import the Action

Start by importing the action:

```ts
import { WeaveTextToolAction } from "@inditextech/weave-sdk";
```

### Register the Action

Then register the action on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  actions: [
    ...,
    new WeaveTextToolAction(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Setup the action trigger

Setup on a button or any element on the UI the user can interact with on the action event:

```ts
instance.triggerAction("textTool");
```

For example on a button on React:

```tsx
import React from "react";
import { useWeave } from "@inditextech/weave-react";

const MyTextToolTriggerComponent = () => {
  const instance = useWeave((state) => state.instance);

  const triggerTool = React.useCallback(() => {
    instance.triggerAction("textTool");
  }, [instance]);

  return <button onClick={triggerTool}>Text Tool</button>;
};
```

### Trigger the action

Finally a final user trigger the UI element that launches the action.

When active the user can:

- **Click** on the canvas, it will create a new text node.

After the node is added it can be edited by **double-click** or **double-touch** on it.
