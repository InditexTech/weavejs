# WeaveNodesSelectionPlugin

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/plugins/nodes-selection/

## Overview

The [WeaveNodesSelectionPlugin](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/plugins/nodes-selection/nodes-selection.ts) class that provides node selection capabilities on the canvas. It allows users to click to select individual nodes, multi-select with modifier keys, or drag-select multiple elements at once using a selection rectangle (marquee).

Selection is a critical foundation for enabling further interactions like moving, grouping, deleting, copying, or applying bulk actions on nodes.

The class extends the [WeavePlugin](plugin.md) class

## Name

This plugin `name` property value is `nodesSelection`.

## Import

```shell
import { WeaveNodesSelectionPlugin } from "@inditextech/weave-sdk";
```

## Instantiation

```ts
new WeaveNodesSelectionPlugin(params: WeaveNodesSelectionPluginParams);
```

## TypeScript types

```ts
type WeaveElementAttributes = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
  id?: string;
  nodeType?: string;
  children?: WeaveStateElement[];
};

type WeaveStateElement = {
  key: string;
  type: string;
  props: WeaveElementAttributes;
};

type WeaveSelection = {
  instance: Konva.Shape | Konva.Group;
  node: WeaveStateElement;
};

type WeaveNodesSelectionPluginOnSelectionStateEvent = boolean;
type WeaveNodesSelectionPluginOnNodesChangeEvent = WeaveSelection[];
type WeaveNodesSelectionPluginOnStageSelectionEvent = undefined;
type WeaveNodesSelectionPluginOnGroupContextChangeEvent = string | null;

type WeaveNodesSelectionOnSelectionParams = {
  resizeEnabled: boolean;
  rotateEnabled: boolean;
  enabledAnchors: string[];
};

type WeaveNodesSelectionBehaviorsConfig = {
  singleSelection: {
    enabled: boolean;
  };
  multipleSelection: {
    enabled: boolean;
  };
  onMultipleSelection?: (
    selectedNodes: Konva.Node[]
  ) => Partial<WeaveNodesSelectionOnSelectionParams>;
};

type WeaveNodesSelectionPanningOnSelectionConfig = {
  edgeThreshold: number;
  minScrollSpeed: number;
  maxScrollSpeed: number;
};

type WeaveNodesSelectionMode = 'intersects' | 'contains';

type WeaveNodesSelectionConfig = {
  selection: Konva.TransformerConfig;
  hover: Konva.TransformerConfig;
  selectionArea: Konva.RectConfig;
  panningWhenSelection: WeaveNodesSelectionPanningOnSelectionConfig;
  behaviors: WeaveNodesSelectionBehaviorsConfig;
  selectionMode: WeaveNodesSelectionMode;
};

type WeaveNodesSelectionPluginConfig = Partial<WeaveNodesSelectionConfig>;

type WeaveNodesSelectionPluginParams = {
  config?: WeaveNodesSelectionPluginConfig;
};
```

## Parameters

For `WeaveNodesSelectionPluginParams`:

| Property | Type | Required | Description |
| --- | --- | --- | --- |
| `config` | `WeaveNodesSelectionPluginConfig` |   | Config parameters for the plugin. |

For `WeaveNodesSelectionPluginConfig`:

| Property | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `selection` | `Konva.TransformerConfig` |   |   | Selector config (Konva Transformer configuration). |
| `hover` | `Konva.TransformerConfig` |   |   | Hover config (Konva Transformer configuration). |
| `selectionArea` | `Konva.RectConfig` |   |   | Selection Area style (Konva Rect configuration). |
| `panningWhenSelection` | `WeaveNodesSelectionPanningOnSelectionConfig` |   |   | Panning when selecting by are configuration. |
| `behaviors` | `WeaveNodesSelectionBehaviorsConfig` |   |   | Selection anchors behaviors configuration. |
| `selectionMode` | `WeaveNodesSelectionMode` |   | `intersects` | Drag-selection (marquee) hit-test mode. `'intersects'` selects any node whose bounding box overlaps the selection rectangle (default, matches prior behavior). `'contains'` selects a node only if its bounding box is fully enclosed by the selection rectangle; for a group node, containment is checked against the group’s own outer bounding box, not per child. Frame nodes are always selected by containment regardless of this setting. |

For `WeaveNodesSelectionPanningOnSelectionConfig`:

| Property | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `edgeThreshold` | `number` |   | `50` | Stage edge threshold when to start panning when selecting by area. |
| `minScrollSpeed` | `number` |   | `1` | Panning minimum speed when scrolling on selecting by area. |
| `maxScrollSpeed` | `number` |   | `15` | Panning maximum speed when scrolling on selecting by area. |

For `WeaveNodesSelectionBehaviorsConfig`:

| Property | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `singleSelection.enabled` | `boolean` |   | `true` | Enables transformer anchor handles on single selection. |
| `multipleSelection.enabled` | `boolean` |   | `false` | Enables transformer anchor handles on multiple selection. |
| `onMultipleSelection` | `(selectedNodes: Konva.Node[]) ⇒ Partial<WeaveNodesSelectionOnSelectionParams>` |   |   | Function that allows to define the transformer behavior when multi-selecting nodes |

## Methods

### getTransformer

```ts
getTransformer(): Konva.Transformer
```

This method returns the underlying Transformer of the plugin.

### setSelectedNodes

```ts
setSelectedNodes(nodes: Konva.Node[]): void
```

This method set the specified nodes as selected on the underlying Transformer of the plugin.

### getSelectedNodes

```ts
getSelectedNodes(): (Konva.Group | Konva.Shape)[]
```

This method returns the selected nodes from the underlying Transformer of the plugin.

### getSelectedNodesExtended

```ts
getSelectedNodesExtended(): WeaveSelection[]
```

This method returns the selected nodes but using the WeaveSelection format from the underlying Transformer of the plugin.

### selectAll

```ts
selectAll(): void
```

This method selects all nodes using the underlying Transformer of the plugin.

### selectNone

```ts
selectNone(): void
```

This method selects no nodes (0) using the underlying Transformer of the plugin.

### removeSelectedNodes

```ts
removeSelectedNodes(): void
```

This method removes the selected nodes of the underlying Transformer of the plugin.

## Group context

### getActiveGroupContext

```ts
getActiveGroupContext(): string | null
```

This method returns the ID of the group currently in edit context, or `null` if no group context is active.

### enterGroupContext

```ts
enterGroupContext(groupId: string): void
```

This method enters edit context for the group with the given ID. Direct children of the group become individually draggable and the current selection is cleared. An `onGroupContextChange` event is emitted with the `groupId`.

### exitGroupContext

```ts
exitGroupContext(): void
```

This method exits the active group edit context, restoring children to their default non-draggable state and clearing the selection. An `onGroupContextChange` event is emitted with `null`.

## Events

### onSelectionState

```ts
onSelectionState: WeaveNodesSelectionPluginOnSelectionStateEvent;
```

The `onSelectionState` event is called when the user is selecting (true) or not selecting (false).

### onNodesChange

```ts
onNodesChange: WeaveNodesSelectionPluginOnNodesChangeEvent;
```

The `onNodesChange` event is called when the selected nodes changed, by the user or through `setSelectedNodes`, `selectAll`, `selectNone` or `selectNodesByKey`.

A change made from code is reported on the next frame, and only when the set of selected nodes differs from the last one reported, so a listener can set the selection without looping.

### onStageSelection

```ts
onStageSelection: WeaveNodesSelectionPluginOnStageSelectionEvent;
```

The `onStageSelection` event is called when an user selected the stage, meaning there is no nodes selected.

### onGroupContextChange

```ts
onGroupContextChange: WeaveNodesSelectionPluginOnGroupContextChangeEvent;
```

The `onGroupContextChange` event is called when the active group edit context changes. The payload is the `groupId` of the group that was entered, or `null` when the context was exited.
