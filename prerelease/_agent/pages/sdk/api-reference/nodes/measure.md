# WeaveMeasureNode

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/nodes/measure/

## Overview

The [WeaveMeasureNode](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/nodes/measure/measure.ts) class represents visually the distance (scaled) between two points on a Weave.js canvas.

In order to render a scaled distance from pixels to real distance on the real world, it needs:

- A measure unit, e.g. meters, centimeters, milimeters, or inches.
- A reference measure. A distance you previously know based on the measure unit.
- A reference distance. The distance between two points on the canvas that represent the reference

The class extends the [WeaveNode](node.md) class

## Type

This node `nodeType` property value is `measure`.

## Import

```shell
import { WeaveMeasureNode } from "@inditextech/weave-sdk";
```

## Instantiation

```ts
new WeaveMeasureNode(params?: WeaveMeasureNodeParams);
```

## Tight separation

When the separation of a measure is less than half the height of its label box, the text is drawn beside the line on the outer side whatever `style.text.position` says, the line is not broken and ticks are drawn outward only. The measure line stays at its separation. Arrow and dot ends are not changed.

## TypeScript types

```ts
type WeaveMeasureInteractionConfig = {
  snapping: {
    enabled: boolean;
    tolerance: number;
  };
  separationStep: number;
};

type WeaveMeasureNodeProperties = {
  interaction: WeaveMeasureInteractionConfig;
  style: {
    separationLine: {
      padding: number;
      strokeWidth: number;
      dash: number[];
      stroke: string;
      gap: number;
    };
    ends: {
      type: "tick" | "arrow" | "dot";
      size?: number;
      fill?: string;
    };
    label: {
      enabled: boolean;
      fill?: string;
      stroke?: string;
      strokeWidth: number;
      cornerRadius: number;
      paddingX: number;
      paddingY: number;
    };
    text: {
      position: "inline" | "above";
      padding: number;
      fontSize: number;
      fontFamily: string;
      fill: string;
    };
    intersectionCircle: {
      radius: number;
      fill: string;
    };
    measureLine: {
      stroke: string;
      dash: number[];
      strokeWidth: number;
    };
    selection: {
      color: string;
      handleFill: string;
      handleStroke: string;
      handleStrokeWidth: number;
    };
    handler: {
      noSpaceSeparationMultiplier: number;
      spaceSeparationMultiplier: number;
    };
  };
};

type WeaveMeasureNodeParams = {
  config: DeepPartial<WeaveMeasureNodeProperties>;
};
```

## Parameters

For `WeaveMeasureNodeParams`:

| Property | Type | Required | Description |
| --- | --- | --- | --- |
| `config` | `Partial<WeaveMeasureProperties>` | Required | Config parameters for the node. |

For `WeaveMeasureProperties`:

| Property | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `interaction.snapping.enabled` | `boolean` |   | `true` | Snaps measure points to node corners and alignment guides |
| `interaction.snapping.tolerance` | `number` |   | `5` | Distance in screen px within which a point snaps |
| `interaction.separationStep` | `number` |   | `10` | Canvas px the separation moves by while `Shift` is held |
| `style.separationLine.gap` | `number` |   | `0` | Space between a measured point and the start of its extension line |
| `style.ends.type` | `string` |   | `tick` | Shape at both ends of the measure line: `tick`, `arrow` or `dot` |
| `style.ends.size` | `number` |   | `-` | Size of the ends. Defaults to 9 for a tick, 8 for an arrow and the circle radius for a dot |
| `style.ends.fill` | `string` |   | `-` | Color of the ends. Defaults to `style.intersectionCircle.fill` |
| `style.label.enabled` | `boolean` |   | `true` | Draws a box behind the text |
| `style.label.fill` | `string` |   | `-` | Box color. Defaults to `style.measureLine.stroke` |
| `style.label.stroke` | `string` |   | `-` | Box border color. Defaults to the box color |
| `style.label.strokeWidth` | `number` |   | `1` | Box border width |
| `style.label.cornerRadius` | `number` |   | `4` | Box corner radius |
| `style.label.paddingX` | `number` |   | `6` | Horizontal space around the text inside the box |
| `style.label.paddingY` | `number` |   | `3` | Vertical space around the text inside the box |
| `style.text.position` | `string` |   | `inline` | `inline` breaks the line around the text, `above` keeps it whole with the text beside it |
| `style.selection.color` | `string` |   | `#1a1aff` | Color of a selected measure |
| `style.selection.handleFill` | `string` |   | `#FFFFFF` | Fill of the handles |
| `style.selection.handleStroke` | `string` |   | `#27272a` | Border color of the handles |
| `style.selection.handleStrokeWidth` | `number` |   | `1` | Border width of the handles |
| `style.separationLine.padding` | `number` |   | `8` | Defines the padding (in px) from the separator end to put the measure line |
| `style.separationLine.strokeWidth` | `number` |   | `1` | Width of the separation line |
| `style.separationLine.dash` | `number[]` |   | `[3` | Defines the dashing properties of the separation line as Konva does |
| `style.separationLine.stroke` | `string` |   | `#FF3366` | Defines the line color |
| `style.text.padding` | `number` |   | `6` | Defines the padding from the measure line to the measure text |
| `style.text.fontSize` | `number` |   | `12` | Defines the measure text font size |
| `style.text.fontFamily` | `string` |   | `sans-serif` | Defines the measure text font family |
| `style.text.fill` | `string` |   | `#FFFFFF` | Defines the measure text color |
| `style.intersectionCircle.radius` | `number` |   | `3` | Defines the intersection circle between the separator line and the measure line radius |
| `style.intersectionCircle.fill` | `string` |   | `#FF3366` | Defines the intersection circle between the separator line and the measure line color |
| `style.measureLine.stroke` | `string` |   | `#FF3366` | Defines the measure line color |
| `style.measureLine.dash` | `number[]` |   | `[]` | Defines the dashing properties of the measure line as Konva does |
| `style.measureLine.strokeWidth` | `number` |   | `1.5` | Width of the measure line |
| `style.handler.noSpaceSeparationMultiplier` | `number` |   | `2.5` | Multiplier of separation for the separation handler when the text doesn’t fit on the measure line space |
| `style.handler.spaceSeparationMultiplier` | `number` |   | `1.5` | Multiplier of separation for the separation handler when the text fit on the measure line space |

## Default values

```ts
const WEAVE_MEASURE_NODE_DEFAULT_CONFIG: WeaveMeasureNodeProperties = {
  interaction: {
    snapping: {
      enabled: true,
      tolerance: 5,
    },
    separationStep: 10,
  },
  style: {
    separationLine: {
      padding: 8,
      strokeWidth: 1,
      dash: [3, 3],
      stroke: "#FF3366",
      gap: 0,
    },
    ends: {
      type: "tick",
    },
    label: {
      enabled: true,
      strokeWidth: 1,
      cornerRadius: 4,
      paddingX: 6,
      paddingY: 3,
    },
    text: {
      position: "inline",
      padding: 6,
      fontSize: 12,
      fontFamily: "sans-serif",
      fill: "#FFFFFF",
    },
    intersectionCircle: {
      radius: 3,
      fill: "#FF3366",
    },
    measureLine: {
      stroke: "#FF3366",
      dash: [],
      strokeWidth: 1.5,
    },
    selection: {
      color: "#1a1aff",
      handleFill: "#FFFFFF",
      handleStroke: "#27272a",
      handleStrokeWidth: 1,
    },
    handler: {
      noSpaceSeparationMultiplier: 2.5,
      spaceSeparationMultiplier: 1.5,
    },
  },
};
```
