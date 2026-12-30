# WeaveStageGridPlugin

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/plugins/stage-grid/

## Overview

The [WeaveStageGridPlugin](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/plugins/stage-grid/stage-grid.ts) class that renders a background grid on the canvas Stage. It provides visual guides that help users align, arrange, and position nodes more precisely, improving layout consistency and the overall user experience.

The plugin can render grids as lines, dots or crosses, in a light or a dark theme. It draws only the visible part of the board, stays sharp while the board moves, is not part of exported images and never takes pointer input.

The room data must have a `gridLayer` layer, which the default initial state creates. Without it nothing is drawn and a warning is logged.

The class extends the [WeavePlugin](plugin.md) class

## Name

This plugin `name` property value is `stageGrid`.

## Import

```shell
import { WeaveStageGridPlugin } from "@inditextech/weave-sdk";
```

## Instantiation

```ts
new WeaveStageGridPlugin(params?: Partial<WeaveStageGridPluginParams>);
```

## TypeScript types

```ts
type WeaveStageGridStyle = {
  gridColor: string;
  gridMajorColor: string;
  gridOriginColor: string;
  gridMajorRatio: number;
  gridStroke: number;
  gridDotRadius: number;
  gridDotRectSize: number;
  gridCrossSize: number;
};

type WeaveStageGridPluginConfig = WeaveStageGridStyle & {
  type: WeaveStageGridType; // "lines" | "dots" | "crosses"
  theme: WeaveStageGridTheme; // "light" | "dark"
  spacingMode: WeaveStageGridSpacingMode; // "adaptive" | "rulers"
  gridSize: number;
  gridMajorEvery: number;
  gridDotType: WeaveStageGridDotType; // "circle" | "square"
};

type WeaveStageGridPluginParams = {
  config?: DeepPartial<WeaveStageGridPluginConfig>;
};

type WeaveStageGridChangeEvent = {
  enabled: boolean;
  type: WeaveStageGridType;
  dotType: WeaveStageGridDotType;
  theme: WeaveStageGridTheme;
  spacingMode: WeaveStageGridSpacingMode;
  gridSize: number;
};
```

## Parameters

For `WeaveStageGridPluginParams`:

| Property | Type | Required | Description |
| --- | --- | --- | --- |
| `config` | `Partial<WeaveStageGridPluginConfig>` |   | Config parameters for the plugin. |

For `WeaveStageGridPluginConfig`. Colors and `gridMajorRatio` have a default per theme and type; a value you set is kept when the theme or type change. Sizes of the marks are screen pixels.

| Property | Type | Default | Description |
| --- | --- | --- | --- |
| `type` | `WeaveStageGridType` | `lines` | Type of the grid. |
| `theme` | `WeaveStageGridTheme` | `light` | Default colors, for light or dark backgrounds. |
| `spacingMode` | `WeaveStageGridSpacingMode` | `adaptive` | How the distance between lines is chosen. See [Spacing](#spacing). |
| `gridSize` | `number` | `20` | Distance between grid lines in board units, in `adaptive` mode. |
| `gridMajorEvery` | `number` | `10` | A major line or mark every N grid lines, in `adaptive` mode. |
| `gridColor` | `string` | by theme and type | Color of lines, dots and crosses. |
| `gridMajorColor` | `string` | by theme and type | Color of the major ones. |
| `gridOriginColor` | `string` | by theme | Color of the origin: two axes with lines, a cross with dots and crosses. |
| `gridMajorRatio` | `number` | `1` lines, `1.75` dots and crosses | Size of the major lines and marks, relative to the others. |
| `gridStroke` | `number` | `1` | Width of the lines. |
| `gridDotType` | `WeaveStageGridDotType` | `circle` | Shape of the dots. |
| `gridDotRadius` | `number` | `1` | Radius of round dots. |
| `gridDotRectSize` | `number` | `2` | Side of square dots. |
| `gridCrossSize` | `number` | `3` | Length of each arm of a cross. |

## Spacing

With `adaptive`, the default, lines are `gridSize` apart, doubled or halved as you zoom so that they stay on screen between `gridSize` and twice `gridSize`. A finer level at half that distance fades in as you zoom in.

With `rulers`, the grid lines are the ticks of the [rulers](stage-rulers.md) and the major lines are the labelled ones. `gridSize` and `gridMajorEvery` are not used. The rulers plugin does not need to be registered.

## Methods

### enable, disable and toggle

```ts
enable(options?: { silent?: boolean }): void
disable(options?: { silent?: boolean }): void
toggle(): void
```

Show or hide the grid. With `silent`, no `onStageGridChange` event is emitted.

### getType and setType

```ts
getType(): WeaveStageGridType
setType(type: WeaveStageGridType): void
```

### getDotsType and setDotsType

```ts
getDotsType(): WeaveStageGridDotType
setDotsType(type: WeaveStageGridDotType): void
```

### getTheme and setTheme

```ts
getTheme(): WeaveStageGridTheme
setTheme(theme: WeaveStageGridTheme): void
```

### getSpacingMode and setSpacingMode

```ts
getSpacingMode(): WeaveStageGridSpacingMode
setSpacingMode(mode: WeaveStageGridSpacingMode): void
```

### getGridSize and setGridSize

```ts
getGridSize(): number
setGridSize(size: number): void
```

Values that are not positive are ignored.

### getStyle and setStyle

```ts
getStyle(): WeaveStageGridStyle
setStyle(style: Partial<WeaveStageGridStyle>): void
```

`setStyle` changes only the values given.

### getSpacing

```ts
getSpacing(): number
```

The distance between grid lines at the current zoom, in board units.

## Events

### onStageGridChange

Emitted with a `WeaveStageGridChangeEvent` when the app enables or disables the grid or changes its settings. Exports hide the grid without emitting it.

```ts
instance.addEventListener(
  "onStageGridChange",
  (event: WeaveStageGridChangeEvent) => {}
);
```
