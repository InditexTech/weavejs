# WeaveDistributeNodesToolAction

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/actions/distribute-nodes-tool/

## Overview

The [WeaveDistributeNodesToolAction](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/actions/distribute-nodes-tool/distribute-nodes-tool.ts) class spaces the selected nodes horizontally or vertically. For which nodes move and where they go, see [Distribute Nodes Tool](../../../main/build/actions/distribute-nodes-tool.md).

The class extends the [WeaveAction](action.md) class.

## Name

This action `name` property value is `distributeNodesTool`.

## Import

```ts
import { WeaveDistributeNodesToolAction } from "@inditextech/weave-sdk";
```

## Instantiation

```ts
new WeaveDistributeNodesToolAction();
```

## TypeScript types

```ts
type WeaveDistributeNodesOptions = {
  axis: "horizontal" | "vertical";
  mode?: "gaps" | "centers" | "starts" | "ends";
  gap?: number;
  reference?: "selection" | "parent";
};

type WeaveDistributeNodesToolActionTriggerParams = WeaveDistributeNodesOptions & {
  triggerSelectionTool?: boolean;
};
```

## Constants

```ts
const DISTRIBUTE_NODES_AXIS = {
  ["HORIZONTAL"]: "horizontal",
  ["VERTICAL"]: "vertical",
} as const;

const DISTRIBUTE_NODES_MODE = {
  ["GAPS"]: "gaps",
  ["CENTERS"]: "centers",
  ["STARTS"]: "starts",
  ["ENDS"]: "ends",
} as const;
```

## Trigger function params

```ts
trigger(cancelAction: () => void, params?: WeaveDistributeNodesToolActionTriggerParams): void;
```

| Property | Type | Required | Description |
| --- | --- | --- | --- |
| `axis` | `horizontal` | Required | The axis nodes are spaced along. Without it, nothing moves. |
| `mode` | `gaps` | Optional | What is made equal. Defaults to `"gaps"`. |
| `gap` | `number` | Optional | Exact distance between neighbors: the space between them with `"gaps"`, otherwise from center to center or edge to edge. See [Exact gap](../../../main/build/actions/distribute-nodes-tool.md#exact-gap). |
| `reference` | `selection` | Optional | What the nodes are spread over. Defaults to `"selection"`. |
| `triggerSelectionTool` | `boolean` | Optional | Whether the selection tool is triggered when the action finishes. Defaults to `true`. |

## Methods

### canDistributeSelectedNodes

```ts
canDistributeSelectedNodes(options?: {
  reference?: "selection" | "parent";
  gap?: number;
}): boolean;
```

Returns `true` when distribute with those options could move one of the selected nodes. Nodes that are already distributed count as movable.
