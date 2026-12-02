# WeaveStageDropAreaPlugin

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/plugins/stage-drop-area/

## Overview

The [WeaveStageDropAreaPlugin](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/plugins/stage-drop-area/stage-drop-area.ts) class that enables drag-and-drop support on the canvas Stage. It lets users drop files, assets, or custom elements directly onto the canvas, triggering configurable actions like creating new nodes, importing images, or inserting custom components.

This plugin enhances usability by providing a natural, intuitive way for users to bring external content into a Weave.js collaborative environment.

The class extends the [WeavePlugin](plugin.md) class

## Name

This plugin `name` property value is `stageDropArea`.

## Import

```shell
import { WeaveStageDropAreaPlugin } from "@inditextech/weave-sdk";
```

## Instantiation

```ts
new WeaveStageDropAreaPlugin();
```

## TypeScript types

```ts
type WeaveStageDropPluginOnStageDropEvent = DragEvent;
```

## Events

### onStageDrop

```ts
onStageDrop: WeaveStageDropPluginOnStageDropEvent;
```

The `onStageDrop` event is called when the user drops an element on the stage.
