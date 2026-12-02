# Stage Resize

Source: https://inditextech.github.io/weavejs/prerelease/main/build/plugins/stage-resize/

![A window holding the canvas on a black desktop is resized by dragging its corner and the stage inside follows the window size](https://inditextech.github.io/weavejs/prerelease/main/_images/plugins/stage-resize-poster-light.png)

## Introduction

This plugin automatically adjusts the canvas size to fit its container or the browser window, ensuring a responsive and adaptive user experience. It listens to window or container resize events and updates the Stage dimensions accordingly.

This plugin is essential for maintaining a seamless layout across different screen sizes and devices, especially in collaborative environments where flexibility and visibility are key.

## Usage

### Import the Plugin

Start by importing the plugin:

```ts
import { WeaveStageResizePlugin } from "@inditextech/weave-sdk";
```

### Register the Plugin

Then register the plugin on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  plugins: [
    ...,
    new WeaveStageResizePlugin(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Use the plugin

Once the plugin is registered the canvas is automatically resized when the browser windows changes size.
