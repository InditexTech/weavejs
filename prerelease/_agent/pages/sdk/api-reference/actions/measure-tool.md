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

type WeaveMeasureToolProperties = {
  mode: WeaveMeasureToolMode;
  direction: "aligned" | "linear";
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
| `direction` | `aligned` |   | `aligned` | `aligned` measures follow the two points, `linear` ones are horizontal or vertical |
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
