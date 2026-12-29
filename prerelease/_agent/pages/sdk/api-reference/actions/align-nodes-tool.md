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
  reference?: WeaveArrangeReference;
  moveAs?: "each" | "block";
};

type WeaveArrangeReference =
  | "selection"
  | "parent"
  | { nodeId: string }
  | { x: number; y: number; width: number; height: number };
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
| `reference` | `WeaveArrangeReference` | Optional | What the nodes align to. See [What nodes align to](../../../main/build/actions/align-nodes-tool.md#what-nodes-align-to). |
| `moveAs` | `each` | Optional | Whether each node is aligned on its own or all move together. Defaults to `"each"`. See [Move as a block](../../../main/build/actions/align-nodes-tool.md#move-as-a-block). |

## Methods

### canAlignSelectedNodes

```ts
canAlignSelectedNodes(options?: {
  reference?: WeaveArrangeReference;
  moveAs?: "each" | "block";
}): boolean;
```

Returns `true` when align with those options could move one of the selected nodes. Nodes that are already aligned count as movable.
