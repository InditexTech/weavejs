# WeaveMeasureToolAction

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/actions/measure-tool/

## Overview

The [WeaveMeasureToolAction](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/actions/measure-tool/measure-tool.ts) class that allows users to add measure to the canvas by click-and-click to define the measure points.

The class extends the [WeaveAction](action.md) class.

## Name

This action `name` property value is `measureTool`.

## Import

```shell
import { WeaveMeasureToolAction } from "@inditextech/weave-sdk";
```

## Instantiation

```ts
new WeaveMeasureToolAction(params?: WeaveMeasureToolActionParams);
```

## TypeScript types

```ts
type WeaveMeasureToolActionStateKeys = keyof typeof MEASURE_TOOL_STATE;
type WeaveMeasureToolActionState =
  (typeof MEASURE_TOOL_STATE)[WeaveMeasureToolActionStateKeys];

type WeaveMeasureToolMode = "two-click" | "three-click";

type WeaveMeasureToolDirection =
  | "aligned"
  | "linear"
  | "horizontal"
  | "vertical";

type WeaveMeasureToolProperties = {
  mode: WeaveMeasureToolMode;
  direction: WeaveMeasureToolDirection;
  separation: number;
  style: {
    stroke: string;
  };
};

type WeaveMeasureToolParams = {
  config: DeepPartial<WeaveMeasureToolProperties>;
};
```

## Parameters

For `WeaveMeasureToolActionParams`:

| Property | Type | Required | Description |
| --- | --- | --- | --- |
| `config` | `Partial<WeaveMeasureToolActionProperties>` | Required | Config parameters for the tool. |

For `WeaveMeasureToolActionProperties`:

| Property | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `mode` | `WeaveMeasureToolMode` |   | `two-click` | `two-click` creates the measure on the second point, `three-click` then lets the user place it away from the measured points |
| `direction` | `WeaveMeasureToolDirection` |   | `aligned` | `aligned` measures follow the two points, `linear` ones are horizontal or vertical as the points suggest, `horizontal` and `vertical` fix that axis. Can also be passed when the action is triggered |
| `separation` | `number` |   | `20` | Canvas px between the measured points and the measure line in `two-click` mode |
| `style.stroke` | `string` |   | `#FF3366` | Color for the crosshair cursor |

## Default values

```ts
const WEAVE_MEASURE_TOOL_DEFAULT_CONFIG: WeaveMeasureToolProperties = {
  mode: "two-click",
  direction: "aligned",
  separation: 20,
  style: {
    stroke: "#FF3366",
  },
};
```

## Keys

While a point is being picked, `Shift` locks it to one of 8 headings from the first point, `Cmd` or `Ctrl` ignores the nodes when snapping and, in `two-click` mode with the `linear` direction, `Alt` measures the other axis. See the [Measure Tool](../../../main/build/actions/measure-tool.md) guide.
