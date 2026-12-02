# Stage Keyboard Move

Source: https://inditextech.github.io/weavejs/prerelease/main/build/plugins/stage-keyboard-move/

![A selected rectangle moves in instant steps with Shift and the arrow keys](https://inditextech.github.io/weavejs/prerelease/main/_images/plugins/stage-keyboard-move-poster-light.png)

## Introduction

This plugin automatically allows to move the selected nodes by a defined delta (by default 5) when pressing shift + keyboard arrows (up, down, left or right). The selected nodes WeaveEllipseToolAction move by the define delta each time a shift + keyboard arrow key is pressed.

## Usage

### Import the Plugin

Start by importing the plugin:

```ts
import { WeaveStageKeyboardMovePlugin } from "@inditextech/weave-sdk";
```

### Register the Plugin

Then register the plugin on the [Weave](../../../sdk/api-reference/weave/index.md) class instance.

```ts
const instance = new Weave({
  ...
  plugins: [
    ...,
    new WeaveStageKeyboardMovePlugin(), (1)
  ]
})
```

| **1** | Added in this step. |
| --- | --- |

### Use the plugin

Once the plugin is registered, select the nodes you want and use shift + keyboard arrows to move then by the defined delta (by default 5).
