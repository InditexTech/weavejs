# WeaveNodesMultiSelectionFeedbackPlugin

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/plugins/nodes-multi-selection-feedback/

## Overview

The [WeaveNodesMultiSelectionFeedbackPlugin](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/plugins/nodes-multi-selection-feedback/nodes-multi-selection-feedback.ts) class that provides feedback to the end-users when multi-selecting nodes on the canvas.

Selection is a critical foundation for enabling further interactions like moving, grouping, deleting, copying, or applying bulk actions on nodes.

The class extends the [WeavePlugin](plugin.md) class

## Name

This plugin `name` property value is `nodesMultiSelectionFeedback`.

## Import

```shell
import { WeaveNodesMultiSelectionFeedbackPlugin } from "@inditextech/weave-sdk";
```

## Instantiation

```ts
new WeaveNodesMultiSelectionFeedbackPlugin(params?: WeaveNodesMultiSelectionFeedbackPluginParams);
```

## TypeScript types

```ts
type WeaveNodesMultiSelectionFeedbackStyle = {
  stroke: string;
  strokeWidth: number;
  fill: string;
};

type WeaveNodesMultiSelectionFeedbackConfig = {
  style: WeaveNodesMultiSelectionFeedbackStyle;
};

type WeaveNodesMultiSelectionFeedbackPluginConfig =
  DeepPartial<WeaveNodesMultiSelectionFeedbackConfig>;

type WeaveNodesMultiSelectionFeedbackPluginParams = {
  config?: WeaveNodesMultiSelectionFeedbackPluginConfig;
};
```

## Parameters

For `WeaveNodesMultiSelectionFeedbackPluginParams`:

| Property | Type | Required | Description |
| --- | --- | --- | --- |
| `config` | `WeaveNodesMultiSelectionFeedbackPluginConfig` |   | Config parameters for the plugin. |

For `WeaveNodesMultiSelectionFeedbackPluginConfig`:

| Property | Type | Required | Description |
| --- | --- | --- | --- |
| `style` | `WeaveNodesMultiSelectionFeedbackStyle` |   | Selector config (Konva Transformer configuration). |

For `WeaveNodesMultiSelectionFeedbackStyle`:

| Property | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `stroke` | `string` |   | `#ff2c2cff` | The color of the stroke (edge) |
| `strokeWidth` | `number` |   | `2` | The width of the stroke (edge) |
| `fill` | `string` |   | `transparent` | The fill of the selector |
