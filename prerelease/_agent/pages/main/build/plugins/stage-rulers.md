# Stage Rulers

Source: https://inditextech.github.io/weavejs/prerelease/main/build/plugins/stage-rulers/

![Rulers along the top and left edges showing the extent of a dragged rectangle and the pointer position](https://inditextech.github.io/weavejs/prerelease/main/_images/plugins/stage-rulers-poster-light.png)

## Introduction

This plugin draws a ruler along the top and left edges of the canvas. The scale is in canvas coordinates and follows pan and zoom, so a user can read where things are.

On each ruler it also shows:

- A band covering the extent of the selected nodes, with the value of both edges. It follows the selection while it is dragged, resized or changed by a peer.
- The canvas coordinate under the pointer.

The rulers are display only: they do not receive pointer events, so a click or a drag on a ruler acts on the canvas under it. They are not part of the document, peers do not see them, and they are left out of exported images and of the minimap.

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
