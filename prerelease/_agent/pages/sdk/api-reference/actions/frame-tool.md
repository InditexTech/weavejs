# WeaveFrameToolAction

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/actions/frame-tool/

## Overview

The [WeaveFrameToolAction](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/actions/frame-tool/frame-tool.ts) class that allows users to create a new Frame node by clicking on the canvas. A frame acts as a visual container for organizing other nodes and structuring the workspace—similar to sections, groups, or modules in visual editors.

This action creates a frame of a predefined size at the click point and selects it. The frame is immediately editable and collaborative.

Each interaction results in the creation of a [WeaveFrameNode](../nodes/frame.md), which can be moved and synchronized across all connected users.

The class extends the [WeaveAction](action.md) class.

## Name

This action `name` property value is `frameTool`.

## Import

```shell
import { WeaveFrameToolAction } from "@inditextech/weave-sdk";
```

## Instantiation

```ts
new WeaveFrameToolAction();
```

## TypeScript types

```ts
type WeaveFrameToolActionTriggerParams = {
  title?: string;
  frameWidth?: number;
  frameHeight?: number;
  frameOrientation?: string;
  frameType?: string;
  editTitleOnCreate?: boolean;
};
```

## Trigger function params

```ts
trigger(cancelAction: () => void, params?: WeaveFrameToolActionTriggerParams): void;
```

For `WeaveFrameToolActionTriggerParams`:

| Property | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `title` | `string` |   | `Frame XXX` | The title of the Frame. |
| `frameWidth` | `number` |   | `1485` | The frame format width (px) for the Frame. |
| `frameHeight` | `number` |   | `1050` | The frame format height (px) for the Frame. |
| `frameOrientation` | `string` |   | `landscape` | The frame format orientation (landscape or portrait) for the Frame. |
| `frameType` | `string` |   | `A4` | The frame format type (A1, A2, A3, A4 or custom) for the Frame. |
| `editTitleOnCreate` | `boolean` |   | `false` | Opens the title editor of the [Frame](../nodes/frame.md) on the created frame, once it is selected, so it is named in one go. It has no effect when `titleEdit.enabled` is not set on the node. It is not saved as a property of the frame. |

## Events

### onAddingFrame

```ts
onAddingFrame: WeaveFrameToolActionOnAddingEvent;
```

The `onAddingFrame` event is called when the tool is triggered, before the frame is added to the canvas.

### onAddedFrame

```ts
onAddedFrame: WeaveFrameToolActionOnAddedEvent;
```

The `onAddedFrame` event is called when the frame is added to the canvas. Its payload is the id of the new frame:

```ts
type WeaveFrameToolActionOnAddedEvent = {
  nodeId: string;
};
```
