# WeaveStageKeyboardMovePlugin

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/plugins/stage-keyboard-move/

## Overview

The [WeaveStageKeyboardMovePlugin](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/plugins/stage-keyboard-move/stage-keyboard-move.ts) class that enables the movement of nodes by a delta (by default 5) when pressing shift + keyboard arrow keys.

The class extends the [WeavePlugin](plugin.md) class

## Name

This plugin `name` property value is `stageKeyboardMove`.

## Import

```shell
import { WeaveStageKeyboardMovePlugin } from "@inditextech/weave-sdk";
```

## Instantiation

```ts
new WeaveStageKeyboardMovePlugin(params?: WeaveStageKeyboardMovePluginParams);
```

## TypeScript types

```ts
type WeaveMoveOrientation = "up" | "down" | "left" | "right";

type WeaveStageKeyboardMovePluginConfig = {
  movementDelta: number;
};

type WeaveStageKeyboardMovePluginParams = {
  config?: WeaveStageKeyboardMovePluginConfig;
};
```

## Parameters

For `WeaveStageKeyboardMovePluginParams`:

| Property | Type | Required | Description |
| --- | --- | --- | --- |
| `config` | `WeaveStageKeyboardMovePluginConfig` |   | Config parameters for the plugin. |

For `WeaveStageKeyboardMovePluginConfig`:

| Property | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `movementDelta` | `number` |   | `5` | Delta to move the selected nodes. |
