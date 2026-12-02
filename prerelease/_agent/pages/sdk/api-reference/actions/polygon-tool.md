# WeavePolygonToolAction

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/actions/polygon-tool/

## Overview

The [WeavePolygonToolAction](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/actions/polygon-tool/polygon-tool.ts) class allows users to place a polygon node on the canvas by clicking or touching it. Users can also drag to set its size.

The shape is selected via a **preset** — one of the six built-in polygon definitions shipped with the SDK. The preset can be set at construction time, changed programmatically, or overridden per-trigger via the `presetId` trigger parameter.

Each interaction results in the creation of a [WeavePolygonNode](../nodes/polygon.md), added to the shared state and synchronized across all users.

While dragging, hold `Shift` to preserve the preset’s default proportions, `Alt`/`Option` to draw from the initial point as the center, or both to combine the behaviors.

The class extends the [WeaveAction](action.md) class.

## Name

This action `name` property value is `polygonTool`.

## Import

```shell
import { WeavePolygonToolAction } from "@inditextech/weave-sdk";
```

## Instantiation

```ts
new WeavePolygonToolAction(preset?: string);
```

### Parameters

| Property | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `preset` | `string` |   | `pentagon` | The default preset ID to use when the action is triggered. Defaults to `'pentagon'`. |

## Trigger parameters

```ts
type WeavePolygonToolActionTriggerParams = {
  presetId?: string;
};
```

| Property | Type | Required | Description |
| --- | --- | --- | --- |
| `presetId` | `string` |   | Override the active preset ID for this trigger invocation. |

## Events

| Event | Payload | Description |
| --- | --- | --- |
| `onAddingPolygon` | `undefined` | Fired when the action enters the adding state (user is about to place the polygon). |
| `onAddedPolygon` | `undefined` | Fired once after the pointer is released and the polygon’s dragged size has been committed. It is not fired when the placement is cancelled before pointer release. |

## Methods

### getPolygonsPresets

```ts
getPolygonsPresets(): Record<string, WeavePolygonPresetDef>
```

Returns all available polygon presets. The built-in presets are: `triangle`, `diamond`, `pentagon`, `hexagon`, `octagon`, `decagon`.

### getPolygonPreset

```ts
getPolygonPreset(): string
```

Returns the currently active preset ID.

### setPolygonPreset

```ts
setPolygonPreset(preset: string): void
```

Sets the active preset ID. Takes effect on the next `trigger` call (unless `presetId` is supplied via trigger params, which takes precedence).
