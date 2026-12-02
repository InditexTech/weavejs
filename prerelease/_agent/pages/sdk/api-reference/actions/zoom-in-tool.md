# WeaveZoomInToolAction

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/actions/zoom-in-tool/

## Overview

The [WeaveZoomInToolAction](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/actions/zoom-in-tool/zoom-in-tool.ts) class that allows users to incrementally zoom in on the canvas Stage. It provides a simple, user-friendly way to enlarge the view, helping users focus on fine details within a complex visual environment.

This action works in coordination with the [WeaveStageZoomPlugin](../plugins/stage-zoom.md) plugin and ensures a smooth zooming experience without disrupting the layout or collaboration session.

The class extends the [WeaveAction](action.md) class.

## Name

This action `name` property value is `zoomInTool`.

## Import

```shell
import { WeaveZoomInToolAction } from "@inditextech/weave-sdk";
```

## Instantiation

```ts
new WeaveZoomInToolAction();
```

## TypeScript types

```ts
type WeaveZoomInToolActionParams = {
  previousAction: string;
};
```

## Trigger function params

```ts
trigger(cancelAction: () => void, params?: WeaveZoomInToolActionParams): void;
```

For `WeaveZoomInToolActionParams`:

| Property | Type | Required | Description |
| --- | --- | --- | --- |
| `previousAction` | `string` | Required | The action to trigger after the zoom-in action is completed. |
