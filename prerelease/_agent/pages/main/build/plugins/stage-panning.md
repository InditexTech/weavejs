# Stage Panning

Source: https://inditextech.github.io/weavejs/prerelease/main/build/plugins/stage-panning/

![The hand tool drags the canvas and the grid and nodes follow the pointer](https://inditextech.github.io/weavejs/prerelease/main/_images/plugins/stage-panning-poster-light.png)

## Introduction

This plugin enables users to navigate the canvas by dragging to move around the Stage. It enhances the user experience by allowing intuitive exploration of large or zoomed-in workspaces, especially in collaborative or diagram-heavy environments.

This plugin handles input events like mouse drag or touch gestures, and smoothly updates the Stage’s position. It integrates seamlessly with other plugins like zoom, grid, and selection—ensuring fluid and natural canvas navigation.

## Dependencies

This plugin needs also registered on the Weave instance the following:

- [Move tool](../actions/move-tool.md) action.

## Usage

### Import the Plugin

Start by importing the plugin:

```ts
import { WeaveStagePanningPlugin } from "@inditextech/weave-sdk";
```

### Register the Plugin

Then register the plugin on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  plugins: [
    ...,
    new WeaveStagePanningPlugin(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Use the plugin

Once the plugin is registered you can pan the stage by:

- Pressing the `Space` key and using the mouse to move.
- Toggling on/off the `Move Tool` action, when enabled you can freely move the canvas.
