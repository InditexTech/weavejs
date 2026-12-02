# WeaveBrushToolAction

Source: https://inditextech.github.io/weavejs/5.4.0/sdk/api-reference/actions/brush-tool/

## Overview

The [WeaveBrushToolAction](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/actions/brush-tool/brush-tool.ts) class that enables users to draw freeform strokes on the canvas using a brush tool. It lets users click and drag across the canvas to create a smooth, continuous path—perfect for sketching, annotating, or freehand drawing within a collaborative environment.

Each stroke is recorded as a [WeaveLineNode](../nodes/line.md), synchronized across all connected users in real time.

The class extends the [WeaveAction](action.md) class.

## Name

This action `name` property value is `brushTool`.

## Type

This node `nodeType` property value is `stroke`.

## Import

```shell
import { WeaveBrushToolAction } from "@inditextech/weave-sdk";
```

## Instantiation

```ts
new WeaveBrushToolAction(params?: WeaveBrushToolActionParams);
```

## TypeScript types

```ts
type WeaveBrushToolActionProperties = {
  interpolationSteps: number; // Number of steps for interpolation
};

type WeaveBrushToolActionParams = {
  config: Partial<WeaveBrushToolActionProperties>;
};
```

## Parameters

For `WeaveBrushToolActionParams`:

| Property | Type | Required | Description |
| --- | --- | --- | --- |
| `config` | `Partial<WeaveBrushToolActionParams>` | Required | Config parameters for the tool. |

For `WeaveBrushToolActionParams`:

| Property | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `interpolationSteps` | `number` |   | `10` | Number of interpolation steps for smooth curve on touch devices. |

## Default values

```ts
const BRUSH_TOOL_DEFAULT_CONFIG = {
  interpolationSteps: 10,
};
```
