# Stage Rulers

Source: https://inditextech.github.io/weavejs/prerelease/main/build/plugins/stage-rulers/

![Rulers along the top and left edges showing the extent of a dragged rectangle and the pointer position](https://inditextech.github.io/weavejs/prerelease/main/_images/plugins/stage-rulers-poster-light.png)

## Introduction

This plugin draws a ruler along the top and left edges of the canvas. The scale is in canvas coordinates and follows pan and zoom, so a user can read where things are.

On each ruler it also shows:

- A band covering the extent of the selected nodes, with the value of both edges. It follows the selection while it is dragged, resized or changed by a peer.
- The canvas coordinate under the pointer.

With the guide features set up, the rulers also create, mark and delete [guides](#guides).

The rulers are not part of the document, peers do not see them, and they are left out of exported images and of the minimap.

## Usage

### Register the Plugin

Register the plugin on the [Weave](../../../sdk/api-reference/weave/index.md) class instance. The selection band needs the [Nodes Selection](nodes-selection.md) plugin.

```ts
import { WeaveStageRulersPlugin } from "@inditextech/weave-sdk";

const instance = new Weave({
  ...
  plugins: [
    ...,
    new WeaveStageRulersPlugin(), (1)
  ]
})
```

| **1** | Added in this step. The rulers are disabled until you enable them. |
| --- | --- |

### Show and hide the rulers

```ts
instance.enablePlugin("stageRulers");
instance.disablePlugin("stageRulers");
```

To show them from the start, set `config.enabled` to `true`.

### Create guides from the rulers

The guide features need the [Nodes Snapping](nodes-snapping.md) plugin and the guide tool action. Register them in any order. Without them the rulers are display only: a click or a drag on a ruler acts on the canvas under it.

```ts
import {
  WeaveGuideToolAction,
  WeaveNodesSnappingPlugin,
  WeaveStageRulersPlugin,
} from "@inditextech/weave-sdk";

const instance = new Weave({
  ...
  actions: [
    ...,
    new WeaveGuideToolAction(), (1)
  ],
  plugins: [
    ...,
    new WeaveNodesSnappingPlugin({
      config: { persistence: { enabled: true } }, (2)
    }),
    new WeaveStageRulersPlugin(),
  ]
})
```

| **1** | Places the guide that is dragged out of a ruler. |
| --- | --- |
| **2** | Saves the guides and shares them with other users. It is disabled by default. |

Then, with the rulers enabled:

| Gesture | Result |
| --- | --- |
| Drag from a ruler | A guide parallel to it: horizontal from the top ruler, vertical from the left one. It belongs to the frame it is released over, otherwise to the canvas. Releasing on a ruler or outside the canvas, or pressing `Escape`, cancels. The tool you were using stays active. |
| Click a ruler | A guide perpendicular to it at that position. It belongs to the selected frame when the position is within the frame, otherwise to the canvas. |
| Drag a guide onto a ruler | The guide is deleted. Both rulers change color while releasing would delete it. |
| Drag a guide holding `Alt` | A copy of the guide, in the same canvas or frame. The original stays. Hold `Alt` when the drag starts; releasing it on a ruler creates nothing. |

Each ruler marks the guides that cross it, and shows the value of the guide being placed or dragged, with the value within its frame too. While something snaps to a custom guide, the mark of that guide is lit.

Gestures that start on the canvas are not affected, also when they cross or end on a ruler. The middle button, the space bar and the move tool still pan from a ruler. While the rulers are enabled, the canvas does not pan at its edges when you drag a guide.

Enabling the rulers shows the guides of the canvas and of every frame, and disabling them hides them. Set `config.linkGuidesVisibility` to `false` to manage their visibility yourself.

### Lock the guides

To keep guides from being moved or deleted by accident, lock them:

```ts
const snapping = instance.getPlugin<WeaveNodesSnappingPlugin>("nodesSnapping");

snapping?.setCustomGuidesLocked(true); (1)

instance.addEventListener(
  "snappingManager:onLockedGuideDragAttempt",
  ({ position }) => offerToUnlock(position), (2)
);
```

| **1** | For this user only. The rulers still create guides, which are locked at once. |
| --- | --- |
| **2** | Your own UI: the user tried to drag a locked guide. |

See [Nodes Snapping](../../../sdk/api-reference/plugins/nodes-snapping.md) for what a lock prevents.

### Style the rulers

Every part of the rulers can be styled, when the plugin is created or at runtime with `setStyle`. Sizes are in screen pixels, at any zoom. Use `inset` to keep the rulers clear of your own UI that covers the top or left edge of the canvas.

```ts
const rulers = instance.getPlugin<WeaveStageRulersPlugin>("stageRulers");

// a dark theme
rulers?.setStyle({
  strip: { background: "#1e1e1e", borderColor: "#333333" },
  corner: { background: "#1e1e1e", borderColor: "#333333" },
  ticks: { color: "#555555" },
  labels: { color: "#a0a0a0" },
});
```

Colors are any color the canvas understands. The canvas cannot read CSS variables such as `var(--color)`: resolve them first. An invalid color is replaced with the default one.

For all the options check the [WeaveStageRulersPlugin](../../../sdk/api-reference/plugins/stage-rulers.md) plugin API.
