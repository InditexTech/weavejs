# WeaveMatchSizeNodesToolAction

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/actions/match-size-nodes-tool/

## Overview

The [WeaveMatchSizeNodesToolAction](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/actions/match-size-nodes-tool/match-size-nodes-tool.ts) class gives the selected nodes the same width, height or both. For which nodes are resized and how, see [Match Size Nodes Tool](../../../main/build/actions/match-size-nodes-tool.md).

The class extends the [WeaveAction](action.md) class.

## Name

This action `name` property value is `matchSizeNodesTool`.

## Import

```ts
import { WeaveMatchSizeNodesToolAction } from "@inditextech/weave-sdk";
```

## Instantiation

```ts
new WeaveMatchSizeNodesToolAction();
```

## TypeScript types

```ts
type WeaveMatchSizeNodesOptions = {
  dimension: "width" | "height" | "both";
  to?: WeaveMatchSizeTarget;
};

type WeaveMatchSizeTarget =
  | "largest"
  | "smallest"
  | { nodeId: string }
  | { width?: number; height?: number };

type WeaveMatchSizeNodesToolActionTriggerParams = WeaveMatchSizeNodesOptions & {
  triggerSelectionTool?: boolean;
};
```

## Constants

```ts
const MATCH_SIZE_NODES_DIMENSION = {
  ["WIDTH"]: "width",
  ["HEIGHT"]: "height",
  ["BOTH"]: "both",
} as const;
```

## Trigger function params

```ts
trigger(cancelAction: () => void, params?: WeaveMatchSizeNodesToolActionTriggerParams): void;
```

| Property | Type | Required | Description |
| --- | --- | --- | --- |
| `dimension` | `width` | Required | What is matched. Without it, nothing changes. |
| `to` | `WeaveMatchSizeTarget` | Optional | The size the nodes take. Defaults to `"largest"`. |
| `triggerSelectionTool` | `boolean` | Optional | Whether the selection tool is triggered when the action finishes. Defaults to `true`. |

## Methods

### canMatchSizeSelectedNodes

```ts
canMatchSizeSelectedNodes(options?: { to?: WeaveMatchSizeTarget }): boolean;
```

Returns `true` when match size with that target could resize one of the selected nodes. Nodes already of that size count as resizable.
