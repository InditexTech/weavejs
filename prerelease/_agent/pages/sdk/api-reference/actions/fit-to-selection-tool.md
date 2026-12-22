# WeaveFitToSelectionToolAction

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/actions/fit-to-selection-tool/

## Overview

The [WeaveFitToSelectionToolAction](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/actions/fit-to-selection-tool/fit-to-selection-tool.ts) class that automatically zooms and pans the canvas to fit the currently selected nodes within the visible viewport. It helps users focus on specific elements of their work quickly, especially in large or complex canvases.

This action is the “fit to selection” counterpart of the broader WeaveFitToScreenToolAction, offering precise control and workflow efficiency.

The class extends the [WeaveAction](action.md) class.

## Name

This action `name` property value is `fitToSelectionTool`.

## Import

```shell
import { WeaveFitToSelectionToolAction } from "@inditextech/weave-sdk";
```

## Instantiation

```ts
new WeaveFitToSelectionToolAction();
```

## TypeScript types

```ts
type WeaveFitToScreenToolActionParams = {
  previousAction: string;
  smartZoom?: boolean;
  onlyIfNeeded?: boolean;
};
```

## Trigger function params

```ts
trigger(cancelAction: () => void, params?: WeaveFitToSelectionToolActionParams): void;
```

For `WeaveFitToSelectionToolActionParams`:

| Property | Type | Required | Description |
| --- | --- | --- | --- |
| `previousAction` | `string` | Required | The action to trigger after the fit-to-selection action is completed. |
| `smartZoom` | `boolean` |   | If true, when fit-zooming we will only tri to zoom if nodes bounding box is overflowing stage bounding box, if not, we just center the stage on the nodes selected. |
| `onlyIfNeeded` | `boolean` |   | `false`. With `smartZoom`, if true the stage does not move when the nodes, plus the fit padding, are already inside the viewport. |
