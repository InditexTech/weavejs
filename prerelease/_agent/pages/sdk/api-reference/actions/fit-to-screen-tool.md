# WeaveFitToScreenToolAction

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/actions/fit-to-screen-tool/

## Overview

The [WeaveFitToScreenToolAction](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/actions/fit-to-screen-tool/fit-to-screen-tool.ts) class that automatically adjusts the canvas viewport so that all visible content (nodes) is centered and scaled to fit within the current view. It provides users with a convenient way to reorient the canvas, especially after zooming or panning extensively.

This action is commonly used as a “reset view” or “zoom to fit” feature in collaborative or design tools.

The class extends the [WeaveAction](action.md) class.

## Name

This action `name` property value is `fitToScreenTool`.

## Import

```shell
import { WeaveFitToScreenToolAction } from "@inditextech/weave-sdk";
```

## Instantiation

```ts
new WeaveFitToScreenToolAction();
```

## TypeScript types

```ts
type WeaveFitToScreenToolActionParams = {
  previousAction: string;
};
```

## Trigger function params

```ts
trigger(cancelAction: () => void, params?: WeaveFitToScreenToolActionParams): void;
```

For `WeaveFitToScreenToolActionParams`:

| Property | Type | Required | Description |
| --- | --- | --- | --- |
| `previousAction` | `string` | Required | The action to trigger after the fit-to-screen action is completed. |
