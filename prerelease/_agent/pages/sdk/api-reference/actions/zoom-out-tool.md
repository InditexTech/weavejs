# WeaveZoomOutToolAction

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/actions/zoom-out-tool/

## Overview

The [WeaveZoomOutToolAction](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/actions/zoom-out-tool/zoom-out-tool.ts) class that allows users to incrementally zoom out from the canvas Stage. It enables users to widen their view, making it easier to see more of the canvas at once and navigate large collaborative spaces efficiently.

This action works in coordination with the [WeaveStageZoomPlugin](../plugins/stage-zoom.md) plugin and ensures a smooth zooming experience without disrupting the layout or collaboration session.

The class extends the [WeaveAction](action.md) class.

## Name

This action `name` property value is `zoomOutTool`.

## Import

```shell
import { WeaveZoomOutToolAction } from "@inditextech/weave-sdk";
```

## Instantiation

```ts
new WeaveZoomOutToolAction();
```

## TypeScript types

```ts
type WeaveZoomOutToolActionParams = {
  previousAction: string;
};
```

## Trigger function params

```ts
trigger(cancelAction: () => void, params?: WeaveZoomOutToolActionParams): void;
```

For `WeaveZoomOutToolActionParams`:

| Property | Type | Required | Description |
| --- | --- | --- | --- |
| `previousAction` | `string` | Required | The action to trigger after the zoom-out action is completed. |
