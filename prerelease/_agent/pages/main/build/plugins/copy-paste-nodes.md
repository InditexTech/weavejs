# Copy &amp; Paste Nodes

Source: https://inditextech.github.io/weavejs/prerelease/main/build/plugins/copy-paste-nodes/

![A rectangle is selected and copied with Control C then the cursor moves and Control V pastes the copy with its top left corner at the cursor](https://inditextech.github.io/weavejs/prerelease/main/_images/plugins/copy-paste-nodes-poster-light.png)

## Introduction

This plugin enables users to copy & paste selected nodes.

Using familiar keyboard shortcuts like Ctrl / Cmd + C and Ctrl / Cmd + V, or through options in a context-menu. It preserves node structure, styles, and metadata, allowing for quick reuse and layout iteration.

Supports multi-node copy & copy & paste between tabs. It integrates seamlessly with the selection and action systems, making it a natural part of the collaborative editing workflow.

## Usage

### Import the Plugin

Start by importing the plugin:

```ts
import { WeaveCopyPasteNodesPlugin } from "@inditextech/weave-sdk";
```

### Register the Plugin

Then register the plugin on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  plugins: [
    ...,
    new WeaveCopyPasteNodesPlugin(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Use the plugin

Once the plugin is registered final users can now copy & paste nodes freely, but the copy & paste mus be triggered using the API provided by the plugin.

#### Public API

- To copy just select a node (or nodes), and trigger the `copy()` function: ```ts const copyPastePlugin = this.instance.getPlugin<WeaveCopyPasteNodesPlugin>("copyPasteNodes"); if (copyPastePlugin) { await copyPastePlugin.copy(); } ```
- To paste, after copy something to the clipboard just trigger the `paste()` function: ```ts const copyPastePlugin = this.instance.getPlugin<WeaveCopyPasteNodesPlugin>("copyPasteNodes"); if (copyPastePlugin) { copyPastePlugin.paste(); } ```
- To paste at a point, for example a "Paste here" entry of a context menu, pass the pointer position and the same point in stage coordinates: ```ts await copyPastePlugin.paste(pointerPosition, stagePoint, { fit: false }); ``` The top-left corner of the pasted nodes lands on that point, on the canvas or inside a frame, and `paddingOnPaste` is not applied. Pass `fit: false` (or set `fitOnPaste: false` in the plugin config) to keep the camera where it is. By default the camera fits the pasted nodes: a plain paste recentres on them, and a paste at a point does not move the camera when they are already visible.

To learn more check the [WeaveCopyPasteNodesPlugin](../../../sdk/api-reference/plugins/copy-paste-nodes.md) plugin.

#### Events

You can also add some listeners with the [Weave](../../../sdk/api-reference/weave/index.md) instance [Events API](../../../sdk/api-reference/weave/index.md#events) that listen to the following provided events:

- `onCopy`: triggers when an user copy something onto the clipboard. ```ts // Import types import type { WeaveCopyPasteNodesPlugin, WeaveCopyPasteNodesPluginOnCopyEvent, } from "@inditextech/weave-sdk"; instance.addEventListener<WeaveCopyPasteNodesPluginOnCopyEvent>( "onCopy", () => { console.log("copy operation performed"); } ); ```
- `onPaste`: triggers when an user paste something from the clipboard onto the stage. ```ts // Import types import type { WeaveCopyPasteNodesPlugin, WeaveCopyPasteNodesPluginOnPasteEvent, } from "@inditextech/weave-sdk"; instance.addEventListener<WeaveCopyPasteNodesPluginOnPasteEvent>( "onPaste", () => { console.log("paste operation performed"); } ); ```
- `onPasteExternal`: triggers when an user paste something from external sources (not from the same application). You receive an object as parameter with: **`position`: a `Vector2d` element, that represents the position on the stage that user pasted.** `item`: a `ClipboardItem` structure with the elements on the clipboard. + ```ts // Import types import type { WeaveCopyPasteNodesPlugin, WeaveCopyPasteNodesPluginOnPasteExternalEvent, } from "@inditextech/weave-sdk"; instance.addEventListener<WeaveCopyPasteNodesPluginOnPasteExternalEvent>( "onPasteExternal", ({ position, item }) => { console.log("external paste operation performed"); console.log("you're responsible to add something external to the app."); } ); ```
