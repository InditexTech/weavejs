# WeaveStageRulersPlugin

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/plugins/stage-rulers/

## Overview

The [WeaveStageRulersPlugin](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/plugins/stage-rulers/stage-rulers.ts) class draws rulers along the top and left edges of the canvas. It is disabled by default.

With the [nodes snapping](nodes-snapping.md) plugin and the guide tool action registered, it also creates, marks and deletes guides, see [Create guides from the rulers](../../../main/build/plugins/stage-rulers.md#guides).

The class extends the [WeavePlugin](plugin.md) class

## Name

This plugin `name` property value is `stageRulers`.

## Import

```shell
import { WeaveStageRulersPlugin } from "@inditextech/weave-sdk";
```

## Instantiation

```ts
new WeaveStageRulersPlugin(params?: WeaveStageRulersPluginParams);
```

## TypeScript types

```ts
type WeaveStageRulersAxis = "x" | "y";

type WeaveStageRulersFormatLabel = (
  value: number,
  axis: WeaveStageRulersAxis
) => string;

type WeaveStageRulersPluginConfig = {
  enabled: boolean;
  linkGuidesVisibility: boolean;
  formatLabel: WeaveStageRulersFormatLabel;
  style: WeaveStageRulersStyle;
};

type WeaveStageRulersPluginParams = {
  config?: DeepPartial<WeaveStageRulersPluginConfig>;
};
```

## Parameters

For `WeaveStageRulersPluginConfig`:

| Property | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `enabled` | `boolean` |   | `false` | Shows the rulers from the start. |
| `linkGuidesVisibility` | `boolean` |   | `true` | Shows all guides while the rulers are enabled and hides them otherwise. |
| `formatLabel` | `WeaveStageRulersFormatLabel` |   | the number | Text of every value on the rulers. |
| `style` | `DeepPartial<WeaveStageRulersStyle>` |   | see [Style](#style) | Style of the rulers. |

## Style

Sizes are screen pixels.

| Property | Type | Default | Description |
| --- | --- | --- | --- |
| `strip.size` | `number` | `20` | Thickness of the rulers. |
| `strip.background` | `string` | `#ffffff` | Background of the rulers. |
| `strip.borderColor` | `string` | `#d5d7dc` | Color of the border on the canvas side. |
| `strip.borderWidth` | `number` | `1` | Width of that border. `0` removes it. |
| `strip.opacity` | `number` | `1` | Opacity of the background. |
| `corner.background` | `string` | `#ffffff` | Background of the corner square. |
| `corner.borderColor` | `string` | `#d5d7dc` | Border of the corner square. |
| `ticks.color` | `string` | `#c4c6cc` | Color of the ticks. |
| `ticks.width` | `number` | `1` | Width of the ticks. |
| `ticks.majorLength` | `number` | `8` | Length of the labelled ticks. |
| `ticks.minorLength` | `number` | `4` | Length of the other ticks. |
| `ticks.origin.color` | `string` | `#9a9ea7` | Color of the tick at 0. |
| `labels.color` | `string` | `#70747d` | Color of the tick labels. |
| `labels.fontFamily` | `string` | `Arial` | Font of every ruler text. |
| `labels.fontSize` | `number` | `10` | Size of the tick labels. |
| `labels.fontStyle` | `string` | `normal` | Style of every ruler text. |
| `labels.offset` | `number` | `3` | Distance of a label from its tick and from the edge. |
| `labels.minSpacing` | `number` | `60` | Smallest distance between labelled ticks. |
| `selection.background` | `string` | `rgba(13` | Color of the selection band. |
| `selection.edgeColor` | `string` | `#0d99ff` | Color of the lines at the edges of the band. |
| `selection.label` | `WeaveStageRulersLabelStyle` | `white on #0d99ff` | Labels with the edge values: `color`, `background`, `fontSize` (10), `radius` (3) and `padding` (3). |
| `hover.tickColor` | `string` | `#3c3f46` | Color of the line at the pointer. |
| `hover.label` | `WeaveStageRulersLabelStyle` | `white on #3c3f46` | Label with the pointer value, same properties as `selection.label`. |
| `inset.top` | `number` | `0` | Distance of the top ruler from the top edge. |
| `inset.left` | `number` | `0` | Distance of the left ruler from the left edge. |
| `pins.size` | `number` | `6` | Size of the guide marks. |
| `pins.custom`, `pins.static` | `object` | guide style | `default` and `selected`, each with `color` and `opacity`. Unset values are those of the guide in the nodes snapping plugin. |
| `pins.custom.snapped` | `object` | guide snap style | `color` and `opacity` of the lit mark of a guide something is snapped to. Unset values are those of the guide’s `snap` style, or `selected` without it. |
| `tag.background`, `tag.color`, `tag.fontFamily`, `tag.fontSize`, `tag.radius` | `string \| number` | distance label style | Value of the guide being placed or dragged. The unset background is the custom guide color, and the other unset values are those of `targetDistanceStyle.distance` in the nodes snapping plugin. |
| `tag.padding` | `number` | `3` | Padding of that value. |
| `deleteCue.background` | `string` | `rgba(255` | Tint of the rulers while releasing would delete the guide. |
| `deleteCue.color` | `string` | `#ff3b30` | Color of the border while releasing would delete the guide. |

## Methods

### setStyle

```ts
setStyle(style: DeepPartial<WeaveStageRulersStyle>): void
```

Changes some values of the style and redraws the rulers. The other values are kept. It can be called while the rulers are disabled.

### getStyle

```ts
getStyle(): WeaveStageRulersStyle
```

Returns a copy of the configured style.

### enable

```ts
enable(): void
```

Shows the rulers.

### disable

```ts
disable(): void
```

Hides the rulers and removes their canvas layer.
