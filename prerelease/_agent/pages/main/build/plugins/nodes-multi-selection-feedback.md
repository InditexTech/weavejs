# Nodes Multi-selection Feedback

Source: https://inditextech.github.io/weavejs/prerelease/main/build/plugins/nodes-multi-selection-feedback/

![Rectangles are shift clicked one after another and the blue selection box and each red outline appear instantly](https://inditextech.github.io/weavejs/prerelease/main/_images/plugins/nodes-multi-selection-feedback-poster-light.png)

## Introduction

This plugin enables more feedback to users when selecting multiple nodes on the canvas.

## Usage

### Import the Plugin

Start by importing the plugin:

```ts
import { WeaveNodesMultiSelectionFeedbackPlugin } from "@inditextech/weave-sdk";
```

### Register the Plugin

Then register the plugin on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  plugins: [
    ...,
    new WeaveNodesMultiSelectionFeedbackPlugin(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

You can also:

- Customize the transformer style.

For more information check the [WeaveNodesMultiSelectionFeedbackPlugin](../../../sdk/api-reference/plugins/nodes-multi-selection-feedback.md) plugin API.

### Use the plugin

Once the plugin is registered when multi-selection, more feedback is provided to the end user.
