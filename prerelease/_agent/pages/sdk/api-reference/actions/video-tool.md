# WeaveVideoToolAction

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/actions/video-tool/

## Overview

The [WeaveVideoToolAction](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/actions/video-tool/video-tool.ts) class that enables users to insert video nodes into the canvas. It provides an intuitive way to add visual content—either by selecting a video file, dragging and dropping, or integrating with an video picker—allowing users to enhance their collaborative workspace with rich media.

Each interaction results in the creation of a [WeaveVideoNode](../nodes/video.md), which can be resized, moved, and synchronized across all connected users.

The class extends the [WeaveAction](action.md) class.

## Name

This action `name` property value is `videoTool`.

## Import

```shell
import { WeaveVideoToolAction } from "@inditextech/weave-sdk";
```

## Instantiation

```ts
new WeaveVideoToolAction();
```

## TypeScript types

```ts
type WeaveVideoToolActionStateKeys = keyof typeof VIDEO_TOOL_STATE;
type WeaveVideoToolActionState =
  (typeof VIDEO_TOOL_STATE)[WeaveVideoToolActionStateKeys];

type WeaveVideoToolDragParams = {
  placeholderUrl: string;
  url: string;
  width: number;
  height: number;
};

type WeaveVideoToolActionTriggerParams = {
  videoId?: string;
  videoParams?: WeaveVideoToolDragParams;
  position?: Vector2d;
  forceMainContainer?: boolean;
};

type WeaveVideoToolActionTriggerReturn =
  | {
      finishUploadCallback: (
        videoParams: WeaveVideoToolDragParams,
        position?: Vector2d,
      ) => void;
    }
  | undefined;

type WeaveVideoToolActionOnAddingEvent = { videoURL: string };
type WeaveVideoToolActionOnAddedEvent = {
  videoURL: string;
  nodeId: string;
};
```

## Trigger function params

```ts
trigger(cancelAction: () => void, params?: WeaveVideoToolActionTriggerParams): WeaveVideoToolActionTriggerReturn
```

For `WeaveVideoToolActionTriggerParams`:

| Property | Type | Required | Description |
| --- | --- | --- | --- |
| `videoId` | `string` |   | An id to relate the video outside Weave.js |
| `videoParams` | `WeaveVideoToolDragParams` |   | Parameters for the video, for a video to be inserted, you need to define the video URL, video placeholder URL and its default width and height. |
| `position` | `Vector2d` |   | Position the content at this point. Without a `container`, the point is in stage coordinates and is converted to the coordinates of the frame under it, so the content lands at that point inside the frame. With a `container` (for example on a stage drop), the point is local to that container. |
| `forceMainContainer` | `boolean` |   | Force the image to be added in the main container and not on the container identified by the pointer. |

### Drag & Drop from the same application

When you implement drag & drop of a video loaded on a HTMLVideoElement that is located on the same application, on the `onDragStart` event you must call the `setDragAndDropProperties` method of the tool and define the following properties:

- `videoId`: the video id (external resource id) associated to the image.
- `videoParams`: the video parameters: video placeholder URL, video URL, video width and video height

## Events

### onAddingVideo

```ts
onAddingVideo: WeaveNodesSelectionPluginOnNodesChangeEvent;
```

The `onAddingVideo` event is called when the tool is ready to add a video.

### onAddedVideo

```ts
onAddedVideo: WeaveVideoToolActionOnAddedEvent;
```

The `onAddedVideo` event is called when the video has been added to the canvas.

## Methods

### setDragAndDropProperties

```ts
setDragAndDropProperties(properties: WeaveVideoToolDragAndDropProperties): void
```

The `setDragAndDropProperties` method set the necessary properties when drag & drop videos that are inside the application.
