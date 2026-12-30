# WeaveStageMinimapPlugin

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/plugins/stage-minimap/

## Overview

The [WeaveStageMinimapPlugin](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/plugins/stage-minimap/stage-minimap.ts) class renders a small map of the content of the main layer on a DOM node, with an outline of the visible area, and lets users move the view from it.

- A click on the map centers the view there. Dragging moves the view; while the pointer is down the map keeps its scale. Moving the view from the map emits `onStageMove`.
- The map covers both the content and the visible area, fitted inside it, centred and never stretched.
- With a `height` the map has that fixed size. Without it, it follows the aspect ratio of the stage.
- The picture is refreshed after the content changes or finishes loading, once the board is not being panned, zoomed, dragged or pressed, at most every 500 ms.
- `disable()` hides the map and stops refreshing it, and `enable()` restores it.

The class extends the [WeavePlugin](plugin.md) class

## Name

This plugin `name` property value is `stageMinimap`.

## Import

```shell
import { WeaveStageMinimapPlugin } from "@inditextech/weave-sdk";
```

## Instantiation

```ts
new WeaveStageMinimapPlugin(params: WeaveStageMinimapPluginParams);
```

## TypeScript types

```ts
type WeaveStageMinimapPluginStyle = {
  viewportReference: Konva.RectConfig;
};

type WeaveStageMinimapPluginConfig = {
  getContainer: () => HTMLElement;
  id: string;
  width: number;
  height?: number;
  fitToContentPadding: number;
  style: WeaveStageMinimapPluginStyle;
};

type WeaveStageMinimapPluginParams = {
  config: Pick<
    WeaveStageMinimapPluginConfig,
    "getContainer" | "id" | "width" | "height" | "fitToContentPadding"
  > &
    DeepPartial<Pick<WeaveStageMinimapPluginConfig, "style">>;
};
```

## Parameters

For `WeaveStageMinimapPluginParams`:

| Property | Type | Required | Description |
| --- | --- | --- | --- |
| `config` | `WeaveStageMinimapPluginConfig` | Required | Config parameters for the plugin. |

For `WeaveStageMinimapPluginConfig`:

| Property | Type | Required | Description |
| --- | --- | --- | --- |
| `getContainer` | `() ⇒ HTMLElement` | Required | A function that determines the DOM node where to render the minimap. |
| `id` | `string` | Required | The id of the DOM element of the minimap. It is created in the container when it does not exist. |
| `width` | `number` | Required | The width of the minimap, in pixels. |
| `height` | `number` |   | A fixed height, in pixels. Without it the height follows the aspect ratio of the stage. |
| `fitToContentPadding` | `number` | Required | Empty margin inside the map, in pixels. |
| `style` | `WeaveStageMinimapPluginStyle` |   | Style configuration for the minimap |

## Methods

### setSize

```ts
setSize(width: number, height?: number): void
```

Changes the size of the map and redraws it at once. Without a `height` the map follows the aspect ratio of the stage again. It can be called before the map is created. The call does nothing when a value is not finite and positive.
