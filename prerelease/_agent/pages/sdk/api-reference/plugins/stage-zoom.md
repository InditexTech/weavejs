# WeaveStageZoomPlugin

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/plugins/stage-zoom/

## Overview

The [WeaveStageZoomPlugin](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/plugins/stage-zoom/stage-zoom.ts) class that adds zooming capabilities to the canvas Stage. It allows users to zoom in and out using gestures like the mouse wheel, trackpad, or programmatic controls, enabling smooth navigation across large or detailed workspaces.

Zooming makes it easier for users to focus on fine details or get a high-level overview of complex visual layouts during collaboration.

The class extends the [WeavePlugin](plugin.md) class

## Name

This plugin `name` property value is `stageZoom`.

## Import

```shell
import { WeaveStageZoomPlugin } from "@inditextech/weave-sdk";
```

## Instantiation

```ts
new WeaveStageZoomPlugin(params?: WeaveStageZoomPluginConfig);
```

## TypeScript types

```ts
type WeaveStageZoomChanged = {
  scale: number;
  zoomSteps: number[];
  actualStep: number;
  onDefaultStep: boolean;
  canZoomIn: boolean;
  canZoomOut: boolean;
};

type WeaveStageZoomPluginOnZoomChangeEvent = WeaveStageZoomChanged;

type WeaveStageZoomPluginConfig = {
  zoomSteps: number[];
  defaultZoom: number;
  fitToScreen: {
    padding: number;
  };
  fitToSelection: {
    padding: number;
  };
  zoomInertia: {
    enabled: boolean;
    friction: number;
    mouseWheelStep: number;
    trackpadStep: number;
  };
  performance: {
    lowResolutionWhileMoving: {
      enabled: boolean;
      pixelRatioFactor: number;
    };
    stepSettleMs: number;
  };
};

type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object
    ? T[P] extends Function
      ? T[P]
      : DeepPartial<T[P]>
    : T[P];
};

type WeaveStageZoomPluginParams = {
  config?: DeepPartial<WeaveStageZoomPluginConfig>;
};
```

## Parameters

For `WeaveStageZoomPluginConfig`:

| Property | Type | Required | Description |
| --- | --- | --- | --- |
| `config` | `Partial<WeaveStageZoomPluginConfig>` |   | Config parameters for the plugin. |

For `WeaveStageZoomPluginConfig`:

| Property | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `zoomSteps` | `number[]` |   | `[ 0.1` | An array that defines the zooming steps of the plugin. |
| `defaultZoom` | `number` |   | `1` | The default zoom when loading the stage (canvas). |
| `fitToScreen.padding` | `number` |   | `40` | The default padding zoom when fitting elements to screen (in px). |
| `fitToSelection.padding` | `number` |   | `40` | The default padding zoom when fitting elements to selection (in px). |
| `zoomInertia.enabled` | `boolean` |   | `true` | When `false` the zoom stops as soon as the wheel stops, with no glide. Each wheel event still zooms by the amount the glide would have added up to. |
| `zoomInertia.friction` | `number` |   | `0.9` | The friction applied to the zoom inertia feature. This smooths the stop of the zoom. A value closer to `1` makes the glide longer. |
| `zoomInertia.mouseWheelStep` | `number` |   | `0.025` | How much each unit of wheel movement zooms, when using a mouse wheel. A wheel notch (`deltaY` of 100) counts as one unit and zooms about 25%. Raise it to zoom more per movement. |
| `zoomInertia.trackpadStep` | `number` |   | `0.1` | The same as `mouseWheelStep`, for trackpads and pinch gestures (wheel events with a small `deltaY`). |
| `performance.lowResolutionWhileMoving.enabled` | `boolean` |   | `true` | Draws the layers at a lower resolution while the stage zooms, and stops drawing their hit canvases. They return to full quality, and are redrawn once, when the zoom ends. |
| `performance.lowResolutionWhileMoving.pixelRatioFactor` | `number` |   | `0.5` | The fraction of the pixel ratio used while the stage moves. The pixel ratio never goes below `1`, so screens with a pixel ratio of `1` are not affected. |
| `performance.stepSettleMs` | `number` |   | `150` | For single zoom steps (zoom buttons, fit to screen) the stage stays in the lower resolution until this many milliseconds pass without another step. |

## Methods

### canZoomOut

```ts
canZoomOut(): boolean
```

Returns true if zoom-out is possible with the defined steps and actual step, return false otherwise.

### canZoomIn

```ts
canZoomIn(): boolean
```

Returns true if zoom-in is possible with the defined steps and actual step, return false otherwise.

### zoomToStep

```ts
zoomToStep(index: number): void
```

This method set the defined step index as zoom.

### setZoom

```ts
setZoom(scale: number, centered: boolean = true, pointer?: Konva.Vector2d): void
```

This method set the defined zoom as scale, the zoom by default is centered on screen and if a pointer is provided will use that pointer as zoom center.

### fitToScreen

```ts
fitToScreen(options?: { overrideZoom: boolean }): void
```

This method fits the zoom so all elements on the canvas are visible on the user screen or viewport. By default it overrides zoom steps, pass `overrideZoom` to `false` to clamp to zoom steps minimum and maximum values.

### fitToNodes

```ts
fitToNodes(nodes: string[], options?: { smartZoom?: boolean; overrideZoom?: boolean; onlyIfNeeded?: boolean }): void
```

This method fits the zoom so all elements Id defined on the `nodes` parameter are visible on the user screen or viewport. If `smartZoom` is true, no scaling is done, only panning to the center of the defined elements, and the the `onlyIfNeeded` option (default `false`) makes the camera not move at all when the elements, plus the fit padding, are already inside the viewport. By default it overrides zoom steps, pass `overrideZoom` to `false` to clamp to zoom steps minimum and maximum values.

### fitToSelection

```ts
fitToSelection(options?: { smartZoom?: boolean; overrideZoom?: boolean; onlyIfNeeded?: boolean }): void
```

This method fits the zoom so all selected elements (uses the WeaveNodesSelectionPlugin) are visible on the user screen or viewport. If `smartZoom` is true, no scaling is done, only panning to the center of the defined elements, and the `onlyIfNeeded` option (default `false`) makes the camera not move at all when they, plus the fit padding, are already inside the viewport. By default it overrides zoom steps, pass `overrideZoom` to `false` to clamp to zoom steps minimum and maximum values.

## Events

### onZoomChange

```ts
onZoomChange: WeaveStageZoomPluginOnZoomChangeEvent;
```

The `onZoomChange` event is called when the the zoom of the stage is changed.
