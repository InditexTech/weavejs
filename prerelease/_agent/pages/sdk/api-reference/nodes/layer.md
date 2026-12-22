# WeaveLayerNode

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/nodes/layer/

## Overview

The [WeaveLayerNode](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/nodes/layer/layer.ts) class represents a logical and visual container within the Weave.js canvas, built directly on top of Konva’s [Layer](https://konvajs.org/api/Konva.Layer.html) class. It serves as an organizational unit for grouping nodes together, improving rendering performance, and structuring complex scenes in a manageable way.

Layers are useful for:

- Improving performance by isolating redraws, only the layers with changes are re-rendered, minimizing canvas work.
- Helps managing the visual stacking order also known as z-index (in terms of layers).
- Specific layers can be used by plugins, for example, a grid plugin uses a grid layer to render the grid isolated from the main layer where the user add the nodes of their application.

> **Warning**
> Amount of layers
>
> As specified on [Konva.js documentation](https://konvajs.org/docs/performance/Layer_Management.html), in terms of performance, we should take into account the amount of layers we create (this mainly because each layer is a separate instance of a canvas), the maximum amount of layers shouldn’t exceed 5.

The class extends the [WeaveNode](node.md) class

## Type

This node `nodeType` property value is `layer`.

## Import

```shell
import { WeaveLayerNode } from "@inditextech/weave-sdk";
```

## Instantiation

> **Note**
> Don’t directly use
>
> We don’t recommend to use this node directly. To define the application Stage, use the stores `initialState` configuration property on server-side.

```ts
new WeaveLayerNode(params?: WeaveLayerNodeParams);
```

## TypeScript types

```ts
type WeaveViewportCullingConfig = {
  enabled: boolean;
  margin: number;
  minChildren: number;
};

type WeaveLayerNodeProperties = {
  performance: {
    viewportCulling: WeaveViewportCullingConfig;
  };
};

type WeaveLayerNodeParams = {
  config?: DeepPartial<WeaveLayerNodeProperties>;
};
```

## Parameters

For `WeaveLayerNodeParams`:

| Property | Type | Required | Description |
| --- | --- | --- | --- |
| `config` | `DeepPartial<WeaveLayerNodeProperties>` |   | Config parameters for the node. |

For `WeaveLayerNodeProperties`:

| Property | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `performance.viewportCulling.enabled` | `boolean` |   | `true` | When the layer draws on the screen, it skips the nodes (its direct children) that are out of the visible area, so the cost of a frame depends on what is visible and not on how many nodes the board has. |
| `performance.viewportCulling.margin` | `number` |   | `0.5` | How far outside the visible area nodes are still drawn, as a fraction of the stage width and height. |
| `performance.viewportCulling.minChildren` | `number` |   | `10` | Layers with fewer children than this are always drawn whole. |

## Viewport culling

Only draws into the layer’s own canvases (scene and hit) are culled. Exports, clones of nodes, thumbnails and anything drawn on another canvas get every node, so they are not affected. Nodes are tested with their client rectangle, which includes strokes and shadows, plus the margin.
