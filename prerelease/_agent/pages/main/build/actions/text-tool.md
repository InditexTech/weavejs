# Text Tool

Source: https://inditextech.github.io/weavejs/prerelease/main/build/actions/text-tool/

![The Text tool is picked in the toolbar then the canvas is clicked and a text node is typed and selected](https://inditextech.github.io/weavejs/prerelease/main/_images/actions/text-tool-poster-light.png)

## Introduction

This action allows users to add new text nodes to the canvas by clicking or touching on it. Once placed, the node becomes immediately editable, enabling users to type inline and customize the content.

This action is perfect for adding labels, annotations, or descriptions in collaborative environments. Created text nodes are fully interactive, styleable, and synchronized across all connected users in real time.

## Dependencies

This action needs registered on the Weave instance the following element:

- [Text](../nodes/text.md) node, or [Text (native editing)](../nodes/text-v2.md) if you registered `WeaveTextV2Node` instead (both use the `text` type, so register only one)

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

### Plain and rich text tools

With [Text (native editing)](../nodes/text-v2.md) you can register a second tool whose nodes have rich text enabled. Give it another name and the `richText` prop:

```ts
new WeaveTextToolAction({ name: "richTextTool", props: { richText: true } })
```

Trigger it with `instance.triggerAction("richTextTool")`.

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
