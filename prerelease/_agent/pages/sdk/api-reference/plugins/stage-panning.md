# WeaveStagePanningPlugin

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/plugins/stage-panning/

## Overview

The [WeaveStagePanningPlugin](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/plugins/stage-panning/stage-panning.ts) class that enables panning the Stage by dragging the canvas background. It allows users to move across large workspaces easily, improving navigation and usability, especially in collaborative and zoomable environments.

This plugin provides a smooth, intuitive drag-to-move experience, essential for exploring detailed or expansive canvases.

The class extends the [WeavePlugin](plugin.md) class

## Name

This plugin `name` property value is `stagePanning`.

## Import

```shell
import { WeaveStagePanningPlugin } from "@inditextech/weave-sdk";
```

## Instantiation

```ts
new WeaveStagePanningPlugin(params?: WeaveStagePanningPluginParams);
```

## TypeScript types

```ts
type WeaveStagePanningPluginParams = {
  config?: Partial<WeaveStagePanningPluginConfig>;
};

type WeaveStagePanningPluginConfig = {
  edgePan: {
    offset: number;
    speed: number;
  };
  performance: {
    lowResolutionWhileMoving: {
      enabled: boolean;
      pixelRatioFactor: number;
    };
  };
};
```

## Parameters

For `WeaveStagePanningPluginParams`:

| Property | Type | Required | Description |
| --- | --- | --- | --- |
| `config` | `WeaveStagePanningPluginConfig` | Required | Config parameters for the plugin. |

For `WeaveStagePanningPluginConfig`:

| Property | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `edgePan.offset` | `number` |   | `25` | The offset from stage borders where auto-panning happens when dragging nodes. In pixels. |
| `edgePan.speed` | `number` |   | `20` | The speed of the auto-panning. In pixels. |
| `performance.lowResolutionWhileMoving.enabled` | `boolean` |   | `true` | Draws the layers at a lower resolution while the stage pans, and stops drawing their hit canvases. They return to full quality, and are redrawn once, when the pan ends. |
| `performance.lowResolutionWhileMoving.pixelRatioFactor` | `number` |   | `0.5` | The fraction of the pixel ratio used while the stage moves. The pixel ratio never goes below `1`, so screens with a pixel ratio of `1` are not affected. |

## Panning behavior

The stage position is updated once per animation frame, adding up everything the pointer or the wheel moved since the previous frame, so panning follows the input at the display’s frame rate. Dragging keeps going when the pointer leaves the canvas, and ends when the button is released anywhere.

While the stage pans, the layers stop listening (no hit testing and no hit canvas drawing, so hover feedback pauses) and are drawn at a lower resolution, see `performance.lowResolutionWhileMoving`. When the pan ends they are restored and redrawn once. A pan made with the wheel or a trackpad ends after 150 ms without wheel events. The auto-panning that happens when a node is dragged near the edge of the stage also lowers the resolution, but keeps hit testing, because something is being dragged.

Layers with no children are not drawn while the stage moves, and the hit canvases are not even cleared.

## Methods

### isPanning

```ts
isPanning(): boolean
```

Returns `true` while the stage is being panned.

### getPerformanceConfig

```ts
getPerformanceConfig(): WeaveStagePanningPluginConfig["performance"]
```

Returns how the stage is drawn while it moves. The minimap plugin uses it so that moving the view from the map behaves like panning.

## Events

### onPanStart

```ts
onPanStart: undefined;
```

The `onPanStart` event is called when the stage starts to pan.

### onPanEnd

```ts
onPanEnd: undefined;
```

The `onPanEnd` event is called when the stage stops panning.
