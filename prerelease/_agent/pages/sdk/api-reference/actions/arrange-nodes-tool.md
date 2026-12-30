# WeaveArrangeNodesToolAction

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/actions/arrange-nodes-tool/

## Overview

The [WeaveArrangeNodesToolAction](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/actions/arrange-nodes-tool/arrange-nodes-tool.ts) class places the selected nodes in a layout. For which nodes move and how, see [Arrange Nodes Tool](../../../main/build/actions/arrange-nodes-tool.md).

The class extends the [WeaveAction](action.md) class.

## Name

This action `name` property value is `arrangeNodesTool`.

## Import

```ts
import { WeaveArrangeNodesToolAction } from "@inditextech/weave-sdk";
```

## Instantiation

```ts
new WeaveArrangeNodesToolAction();
```

## TypeScript types

```ts
type WeaveArrangeNodesOptions = {
  layout: "grid" | "masonry" | "justified";
  columns?: number;
  maxWidth?: number;
  columnWidth?: number;
  rowHeight?: number;
  gap?: number;
  order?: "position" | "given";
  reference?: "selection" | "parent";
};

type WeaveArrangeNodesToolActionTriggerParams = WeaveArrangeNodesOptions & {
  triggerSelectionTool?: boolean;
};
```

## Constants

```ts
const ARRANGE_NODES_LAYOUT = {
  ["GRID"]: "grid",
  ["MASONRY"]: "masonry",
  ["JUSTIFIED"]: "justified",
} as const;

const ARRANGE_NODES_ORDER = {
  ["POSITION"]: "position",
  ["GIVEN"]: "given",
} as const;

const ARRANGE_NODES_DEFAULT_GAP = 20;
```

## Trigger function params

```ts
trigger(cancelAction: () => void, params?: WeaveArrangeNodesToolActionTriggerParams): void;
```

| Property | Type | Required | Description |
| --- | --- | --- | --- |
| `layout` | `grid` | Required | The layout. Without it, nothing changes. |
| `columns` | `number` | Optional | Columns of the grid or the masonry. Defaults to the square root of the number of nodes, rounded up. |
| `maxWidth` | `number` | Optional | Width at which grid rows wrap, instead of columns, or that justified rows fill. |
| `columnWidth` | `number` | Optional | Width of the masonry columns. Defaults to the median width. |
| `rowHeight` | `number` | Optional | Height justified rows aim for. Defaults to the median height. |
| `gap` | `number` | Optional | Space between columns and rows. Defaults to `20`. |
| `order` | `position` | Optional | Current reading order (default) or the order the nodes are given in. |
| `reference` | `selection` | Optional | `"parent"` lays each node out inside its frame. |
| `triggerSelectionTool` | `boolean` | Optional | Whether the selection tool is triggered when the action finishes. Defaults to `true`. |

## Methods

### canArrangeSelectedNodes

```ts
canArrangeSelectedNodes(options?: Partial<WeaveArrangeNodesOptions>): boolean;
```

Returns `true` when arranging with those options could move one of the selected nodes. Nodes already arranged count as movable.
