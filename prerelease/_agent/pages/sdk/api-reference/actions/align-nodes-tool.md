# WeaveAlignNodesToolAction

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/actions/align-nodes-tool/

## Overview

The [WeaveAlignNodesToolAction](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/actions/align-nodes-tool/align-nodes-tool.ts) class that allows users to align selected nodes vertically or horizontally. For which nodes move and how they are measured, see [Align Nodes Tool](../../../main/build/actions/align-nodes-tool.md).

The class extends the [WeaveAction](action.md) class.

## Name

This action `name` property value is `alignNodesTool`.

## Import

```shell
import { WeaveAlignNodesToolAction } from "@inditextech/weave-sdk";
```

## Instantiation

```ts
new WeaveAlignNodesToolAction();
```

## TypeScript types

```ts
type WeaveAlignNodesToolActionAlignToKeys = keyof typeof ALIGN_NODES_ALIGN_TO;
type WeaveAlignNodesToolActionAlignTo =
  (typeof ALIGN_NODES_ALIGN_TO)[WeaveAlignNodesToolActionAlignToKeys];

type WeaveAlignNodesToolActionTriggerParams = {
  alignTo: WeaveAlignNodesToolActionAlignTo;
  triggerSelectionTool?: boolean;
};
```

## Constants

```ts
const ALIGN_NODES_ALIGN_TO = {
  ["LEFT_HORIZONTAL"]: "left-horizontal",
  ["CENTER_HORIZONTAL"]: "center-horizontal",
  ["RIGHT_HORIZONTAL"]: "right-horizontal",
  ["TOP_VERTICAL"]: "top-vertical",
  ["CENTER_VERTICAL"]: "center-vertical",
  ["BOTTOM_VERTICAL"]: "bottom-vertical",
} as const;
```

## Trigger function params

```ts
trigger(cancelAction: () => void, params?: WeaveAlignNodesToolActionTriggerParams): void;
```

For `WeaveAlignNodesToolActionTriggerParams`:

| Property | Type | Required | Description |
| --- | --- | --- | --- |
| `alignTo` | `WeaveAlignNodesToolActionAlignTo` | Required | The alignment value for the nodes. Without it, or without params, nothing moves. |
| `triggerSelectionTool` | `boolean` | Optional | Whether the selection tool is triggered when the action finishes. Defaults to `true`. |

## Methods

### canAlignSelectedNodes

```ts
canAlignSelectedNodes(): boolean;
```

Returns `false` when two or more nodes are selected and align would move nothing: fewer than two of them may move, they are in different containers or one of them is busy. With no node or one node selected it returns `true`.
