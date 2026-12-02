# Stage minimap

Source: https://inditextech.github.io/weavejs/prerelease/main/build/plugins/stage-minimap/

![Dragging the canvas moves the visible region outlined on the minimap in the corner](https://inditextech.github.io/weavejs/prerelease/main/_images/plugins/stage-minimap-poster-light.png)

## Introduction

This plugin renders a minimap from the main stage, provides a scaled-down preview of the stage content, useful for quick navigation and orientation. It renders the entire stage (including padding) into a miniature view and overlays a viewport rectangle that indicates the currently visible region.

Features:

- Displays the full stage content, always fitted and centered within the minimap.
- Overlays a live viewport rectangle that updates as the user pans or zooms the stage.

Use it to give users a bird’s-eye view of complex or zoomed-in canvases, making navigation more intuitive.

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
        getContainer: () => HTMLElement; // Function to define where to mount the minimap (3)
        id: string; // Id to identify the container of the minimap (4)
        width: number; // Width of the minimap (5)
        fitToContentPadding: number; // Sets a padding to the stage image generated, useful if you're setting a padding when fit to stage zooming (6)
      } (7)
    }), (8)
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

### Use the plugin

Once the plugin is registered a minimap will be rendered on the provided container.
