# Nodes Selection

Source: https://inditextech.github.io/weavejs/prerelease/main/build/plugins/nodes-selection/

![Two rectangles are selected with a marquee moved together and deleted from the context menu](https://inditextech.github.io/weavejs/prerelease/main/_images/plugins/nodes-selection-poster-light.png)

## Introduction

This plugin enables users to select one or multiple nodes on the canvas through clicks (touch), shift-clicks, or drag-selection (marquee). It provides the foundation for interactions like moving, grouping, editing, or deleting elements.

It handles selection state, visual highlighting, and integrates with other plugins (like keyboard shortcuts or transformation tools) to enable rich, interactive workflows. It’s essential for building intuitive, user-friendly collaborative interfaces.

## Usage

### Import the Plugin

Start by importing the plugin:

```ts
import { WeaveNodesSelectionPlugin } from "@inditextech/weave-sdk";
```

### Register the Plugin

Then register the plugin on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  plugins: [
    ...,
    new WeaveNodesSelectionPlugin(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

You can also:

- Customize the transformer style.
- Define if the user can multiple select or not.
- Switch drag-selection (marquee) to only select nodes that are fully enclosed by the selection rectangle, instead of the default overlap behavior.

For more information check the [WeaveNodesSelectionPlugin](../../../sdk/api-reference/plugins/nodes-selection.md) plugin API.

### Use the plugin

Once the plugin is registered nodes are selectable.
