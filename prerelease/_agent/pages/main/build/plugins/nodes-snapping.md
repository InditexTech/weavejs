# Nodes Snapping

Source: https://inditextech.github.io/weavejs/prerelease/main/build/plugins/nodes-snapping/

![A rectangle snaps to another with a red guide across the whole stage then a third rectangle snaps to equal spacing with the same distance shown in both gaps](https://inditextech.github.io/weavejs/prerelease/main/_images/plugins/nodes-snapping-poster-light.png)

## Introduction

This plugin adds smart alignment assistance by enabling nodes to snap to guides or other nodes as they are moved or resized. It helps users place elements with precision, improving layout consistency and visual structure.

It’s especially useful in design tools, diagram editors, and any interface where visual alignment matters.

## Dependencies

This plugin needs also registered on the Weave instance the following:

- [Nodes selection](nodes-selection.md) plugin.

## Usage

### Import the Plugin

Start by importing the plugin:

```ts
import { WeaveNodesSnappingPlugin } from "@inditextech/weave-sdk";
```

### Register the Plugin

Then register the plugin on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  plugins: [
    ...,
    new WeaveNodesSnappingPlugin(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Use the plugin

Once the plugin is registered the final user now can snap the nodes when moved or resized relative to other nodes or some guides like the center of the relative canvas.
