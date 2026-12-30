# Stage minimap

Source: https://inditextech.github.io/weavejs/prerelease/main/build/plugins/stage-minimap/

![Dragging the canvas moves the visible region outlined on the minimap in the corner](https://inditextech.github.io/weavejs/prerelease/main/_images/plugins/stage-minimap-poster-light.png)

## Introduction

This plugin shows a small map of the board, with an outline of the area the user is looking at. Users can move around the board from it.

Features:

- Shows the content of the board. The grid, selection handles, comments, remote pointers, rulers and snapping guides are left out.
- Outlines the visible area as the user pans or zooms. The map always covers both the content and that area, so the outline never gets lost.
- Click the map to center the view there, or drag the outline to move it.
- Has any size and shape, or follows the aspect ratio of the stage when no height is set.

The picture of the board is drawn at the size of the map, and is refreshed only while the board is not being panned, zoomed, dragged or drawn on, at most twice a second. Moving the view only moves the outline.

### Import the Plugin

Start by importing the plugin:

```ts
import { WeaveStageMinimapPlugin } from "@inditextech/weave-sdk";
```

### Register the Plugin

Then register the plugin on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  plugins: [
    ...,
    new WeaveStageMinimapPlugin({ (1)
      config: { (2)
        getContainer: () => HTMLElement, // Function to define where to mount the minimap (3)
        id: string, // Id to identify the container of the minimap (4)
        width: number, // Width of the minimap (5)
        height?: number, // Fixed height, without it the stage ratio is followed (6)
        fitToContentPadding: number, // Empty margin inside the map, in pixels (7)
      } (8)
    }), (9)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |
| **2** | Added in this step. |
| **3** | Added in this step. |
| **4** | Added in this step. |
| **5** | Added in this step. |
| **6** | Added in this step. |
| **7** | Added in this step. |
| **8** | Added in this step. |
| **9** | Added in this step. |

### Use the plugin

Once the plugin is registered a minimap is rendered on the provided container. No other plugin is needed.

### Change the size

Change the size at any time, for example when the map moves from a sidebar to a card in a corner:

```ts
const minimap = instance.getPlugin<WeaveStageMinimapPlugin>("stageMinimap");

minimap?.setSize(320, 180); // exactly 320 x 180
minimap?.setSize(240); // follows the aspect ratio of the stage again
```

Use `disable()` to hide the map and stop refreshing it, and `enable()` to show it again.
