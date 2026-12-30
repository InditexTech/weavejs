# Stage Grid

Source: https://inditextech.github.io/weavejs/prerelease/main/build/plugins/stage-grid/

![The grid switches from none to lines and to dots behind two nodes from a selector padded from the top and right](https://inditextech.github.io/weavejs/prerelease/main/_images/plugins/stage-grid-poster-light.png)

## Introduction

This plugin adds a visual background grid to the canvas stage, helping users align and position elements more precisely. The grid can be rendered as lines, dots or crosses, in a light or a dark theme, and supports customizable spacing, color, and style.

Is especially useful for diagramming tools, design interfaces, or any application where spatial structure improves usability. It integrates seamlessly with zoom and pan behaviors to ensure the grid remains consistent and responsive during interactions.

## Usage

### Import the Plugin

Start by importing the plugin:

```ts
import { WeaveStageGridPlugin } from "@inditextech/weave-sdk";
```

### Register the Plugin

Then register the plugin on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  plugins: [
    ...,
    new WeaveStageGridPlugin(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

You can also define:

- The type of the grid (lines by default, also dots or crosses).
- The theme (light by default, or dark).
- The style of the grid (visual colors and appearance).
- The separation of the grid cells, or following the ticks of the [rulers](stage-rulers.md).

For more information check the [WeaveStageGridPlugin](../../../sdk/api-reference/plugins/stage-grid.md) plugin API.

### Use the plugin

Once the plugin is registered the final user should be able to see the reference grid.

The plugin also provides a public API to:

- Enable / disable the grid.
- Change the grid type, theme, style and size while the board is open.
- Get notified of changes with the `onStageGridChange` event.

The grid needs the `gridLayer` layer of the room data, which the default initial state creates. It is not part of exported images.
