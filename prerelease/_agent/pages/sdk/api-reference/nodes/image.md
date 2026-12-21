# WeaveImageNode

Source: https://inditextech.github.io/weavejs/prerelease/sdk/api-reference/nodes/image/

## Overview

The [WeaveImageNode](https://github.com/InditexTech/weavejs/blob/main/code/packages/sdk/src/nodes/image/image.ts) class represents an image element on the Weave.js collaborative canvas. It allows users to upload, display, and manipulate images within a real-time shared environment, making it a key building block for visual storytelling, design workspaces, and multimedia collaboration.

Built on top of Konva’s [Image](https://konvajs.org/api/Konva.Image.html) class shape under the hood, the WeaveImageNode handles image loading (via callbacks), scaling, positioning, and real-time synchronization, ensuring a smooth collaborative experience even when working with dynamic media content.

Images are ideal for:

- Allowing users to import visual references, mockups, icons, or photos into a collaborative canvas.
- Building rich multimedia design spaces or creative whiteboards.
- Enhancing collaborative diagrams with visual context and assets.

The class extends the [WeaveNode](node.md) class

## Type

This node `nodeType` property value is `image`.

## Import

```shell
import { WeaveImageNode } from "@inditextech/weave-sdk";
```

## Instantiation

```ts
new WeaveImageNode(params?: WeaveImageNodeParams);
```

## TypeScript types

```ts
type ImageProps = WeaveElementAttributes & {
  id: string;
  width?: number;
  height?: number;
  imageURL?: string;
  imageInfo?: {
    width: number;
    height: number;
  };
  flipX?: boolean;
  flipY?: boolean;
};

type WeaveImageFlipAxis = "horizontal" | "vertical";

type WeaveImageFlipOptions = {
  axis: WeaveImageFlipAxis;
};

type WeaveImageState = {
  status: "loaded" | "loading" | "error-fallback" | "error" | "idle";
  loaded: boolean;
  error: boolean;
};

type WeaveImageCache =
  | {
      enabled: false;
    }
  | {
      enabled: true;
      pixelRatio: number;
    };

type WeaveImageCursors = {
  loading: string;
};

type WeaveImageProperties = {
  cleanup: {
    intervalMs: number;
  };
  performance: {
    cache: WeaveImageCache;
  };
  style: {
    placeholder: {
      fill: string;
    };
    cursor: WeaveImageCursors;
  };
  imageLoading: {
    maxRetryAttempts: number;
    retryDelayMs: number;
  };
  crossOrigin: ImageCrossOrigin;
  transform?: WeaveNodeTransformerProperties;
  urlTransformer?: URLTransformerFunction;
  imageFallback:
    | {
        enabled: true;
        getId: (params: WeaveElementAttributes) => string;
        getDataURL: (imageFallbackId: string) => string;
        onPersist: (params: WeaveElementAttributes, dataURL: string) => void;
      }
    | {
        enabled: false;
      };
  onDblClick?: (instance: WeaveImageNode, node: Konva.Group) => void;
  cropMode: {
    enabled: boolean;
    triggers: {
      ctrlCmd: boolean;
    };
    gridLines: {
      enabled: boolean;
    };
    overlay: {
      fill: string;
    };
    selection: {
      enabledAnchors: WeaveImageCropAnchorPosition[];
      borderStroke: string;
      borderStrokeWidth: number;
      anchorStyleFunc: (
        node: Konva.Rect,
        position: WeaveImageCropAnchorPosition,
      ) => void;
    };
  };
};

type WeaveImageNodeParams = {
  config: DeepPartial<WeaveImageProperties>;
};

type WeaveImageCropEndTypeKeys = keyof typeof WEAVE_IMAGE_CROP_END_TYPE;
type WeaveImageCropEndType =
  (typeof WEAVE_IMAGE_CROP_END_TYPE)[WeaveImageCropEndTypeKeys];

type WeaveImageOnCropStartEvent = {
  instance: Konva.Group;
  cmdCtrlTriggered: boolean;
};

type WeaveImageOnCropEndEvent = {
  instance: Konva.Group;
};

type WeaveImageCropAnchorPositionKeys =
  keyof typeof WEAVE_IMAGE_CROP_ANCHOR_POSITION;
type WeaveImageCropAnchorPosition =
  (typeof WEAVE_IMAGE_CROP_ANCHOR_POSITION)[WeaveImageCropAnchorPositionKeys];

type WeaveImageTriggerCropOptions = {
  cmdCtrl:
    | {
        triggered: true;
        corner: WeaveImageCropAnchorPosition;
      }
    | {
        triggered: false;
      };
};
```

## Serialized properties

Besides the common properties, the image node state can contain the following flip properties:

| Property | Type | Default | Description |
| --- | --- | --- | --- |
| `flipX` | `boolean` | `false` | The image is flipped horizontally. |
| `flipY` | `boolean` | `false` | The image is flipped vertically. |

The flip is never stored as negative `width`, `height` or scale. The properties are only added to the node state when a flip is applied, so images created before this capability are treated as not flipped and are unchanged. The crop information (`cropInfo`) is always stored in the unflipped source image space.

## Parameters

For `WeaveImageNodeParams`:

| Property | Type | Required | Description |
| --- | --- | --- | --- |
| `config` | `Partial<WeaveImageProperties>` | Required | Config parameters for the node. |

For `WeaveImageProperties`:

| Property | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `performance.cache.enabled` | `boolean` |   | `false` | Boolean that enables image nodes caching, increasing the performance of the canvas. |
| `performance.cache.pixelRatio` | `number` |   |   | Pixel ratio of the generated cache image, recommended value is 2. |
| `style.placeholder.fill` | `string` |   | `#aaaaaa` | Fill color of the placeholder rectangle to paint while the image is loaded. |
| `crossOrigin` | `ImageCrossOrigin` |   | `anonymous` | Value of the property crossOrigin for the HTMLImageElement DOM element. Useful for CORS support. |
| `transform` | `object` |   |   | Setup the transform properties for the image (if can be resized, rotated, anchors, etc.). |
| `urlTransformer` | `(url: string) ⇒ string` |   |   | Function that receives the actual image node URL, and returns an URL. Useful for transformations of the URL. |
| `imageFallback.enabled` | `boolean` |   |   | Defines if we use the image fallback mechanism to provide an image fallback to the node while the real image is loading. |
| `imageFallback.getId` | `(params: WeaveElementAttributes) ⇒ string` |   |   | Function that provided a specific node parameters, returns the resource id used by that node. |
| `imageFallback.getDataURL` | `boolean` |   |   | Function that provided a resource id, returns de image fallback in data URL format for that resource. |
| `imageFallback.onPersist` | `(params: WeaveElementAttributes` |   |   | Function that provided a specific node parameters and a data URL as the image fallback for that node, allows developers to persist the mapping (id, data URL) to an external service, in order to later on use it on imageFallback.getDataURL |
| `onDblClick` | `(instance: WeaveImageNode` |   |   | Setup an callback that is called when an user double-click (or double tap) on the node |
| `cropMode.gridLines.enabled` | `boolean` |   | `true` | Enables / disables the rendering of the internal grid lines when cropping mode is activated |
| `cropMode.selection.enabledAnchors` | `WeaveImageCropAnchorPosition[]` |   | `['top-left'` | List of active anchors for cropping |
| `cropMode.selection.borderStroke` | `string` |   | `#1a1aff` | Crop anchor stroke color |
| `cropMode.selection.borderStrokeWidth` | `number` |   | `2` | Crop anchor stroke width (px) |
| `cropMode.selection.anchorStyleFunc` | `(anchor: Konva.Rect` |   |   | Function that allows to fully customize an anchor, it receives the anchor to customize and it’s position |

## Default values

```ts
const WEAVE_IMAGE_NODE_TYPE = "image";

const WEAVE_IMAGE_CROP_END_TYPE = {
  ["ACCEPT"]: "accept",
  ["CANCEL"]: "cancel",
};

const WEAVE_IMAGE_CROP_ANCHOR_POSITION = {
  ["TOP_LEFT"]: "top-left",
  ["TOP_RIGHT"]: "top-right",
  ["BOTTOM_LEFT"]: "bottom-left",
  ["BOTTOM_RIGHT"]: "bottom-right",
  ["TOP_CENTER"]: "top-center",
  ["MIDDLE_LEFT"]: "middle-left",
  ["MIDDLE_RIGHT"]: "middle-right",
  ["BOTTOM_CENTER"]: "bottom-center",
} as const;

const WEAVE_IMAGE_DEFAULT_CONFIG: WeaveImageProperties = {
  performance: {
    cache: {
      enabled: false,
    },
  },
  style: {
    placeholder: {
      fill: "#aaaaaa",
    },
  },
  crossOrigin: "anonymous",
  cropMode: {
    gridLines: {
      enabled: true,
    },
    selection: {
      enabledAnchors: [
        "top-left",
        "top-center",
        "top-right",
        "middle-right",
        "middle-left",
        "bottom-left",
        "bottom-center",
        "bottom-right",
      ],
      borderStroke: "#1a1aff",
      borderStrokeWidth: 2,
      anchorStyleFunc: (anchor: Konva.Rect) => {
        anchor.width(12);
        anchor.height(12);
        anchor.offsetX(6);
        anchor.offsetY(6);
        anchor.fill("white");
        anchor.stroke("black");
        anchor.strokeWidth(1);
        anchor.cornerRadius(0);
      },
    },
  },
};
```

## Methods

### triggerCrop

```ts
triggerCrop(imageNode: Konva.Group, options: WeaveImageTriggerCropOptions): void
```

Function that when is called triggers the image cropping on the specified node.

### closeCrop

```ts
closeCrop(imageNode: Konva.Group, type: WeaveImageCropEndType): void
```

Function that when is called closes (accepted or canceled) the image cropping.

### resetCrop

```ts
resetCrop(imageNode: Konva.Group): void
```

Function that when is called reset the image cropping to its original size.

### flipImage

```ts
flipImage(imageNode: Konva.Group, options: WeaveImageFlipOptions): void
```

Toggles the flip of the image on the given axis (`horizontal` toggles `flipX`, `vertical` toggles `flipY`). Both axes are independent and composable, and flipping the same axis twice restores the original orientation. The flip is applied on the image local axes, so position, center, size, rotation, z-order and styles are unchanged. Each call is a single state update, so it is one undo / redo step.

The call has no effect while the image is in crop mode.

The same operation is available at Weave level through `weave.flipImage(imageNode, options)`.

### forceLoadFallbackImage

```ts
forceLoadFallbackImage(nodeInstance: WeaveElementInstance, dataURL: string): void
```

Forces a fallback image to load on the given node instance using the provided data URL. Cancels any pending retry timers for that node and immediately caches and loads the fallback image. Useful when you want to programmatically supply a local data URL as a replacement for an image that failed to load from its remote URL.

### Changing `imageURL`

When `imageURL` changes from one non-empty value to a different one, every client loads the new image once. The stored strings are compared before `urlTransformer`, so changes to position, size, crop or flip never reload the image. Setting `imageURL` from empty to a URL keeps loading as before.

- The previous bitmap is drawn until the new one has loaded. If the new URL fails to load, the previous bitmap stays and the error state is set (the error fallback is not drawn).
- The pending delayed load of the old URL is cancelled and its retry counter is reset. The result of a superseded load is ignored.
- If the local user has a crop open on the node, it is cancelled before the reload. Other clients only reload.
- The node’s geometry and crop are kept and the image is drawn into the existing `imageInfo` box. When the new image has a different aspect ratio, update `width`, `height`, `imageInfo` and `uncroppedImage`, or reset the crop, in the same update.

## Konva.Node Augmentation

This Node extends the `Konva.Node` class to define several functions:

### triggerCrop

```ts
triggerCrop(): void
```

Function that when is called triggers the image cropping.

### flipHorizontal

```ts
flipHorizontal(): void
```

Function that when is called toggles the horizontal flip of the image (see `flipImage`).

### flipVertical

```ts
flipVertical(): void
```

Function that when is called toggles the vertical flip of the image (see `flipImage`).

### dblClick

```ts
dblClick(): void
```

Function that when double click (or tap) is triggered triggers the image cropping.

### closeCrop

```ts
closeCrop(type: WeaveImageCropEndType): void
```

Function that when is called closes the image cropping, depending on the `type`:

- `accept`: accepts the cropping configuration and crops the image.
- `cancel`: cancel the cropping configuration without changes to the image.

### cropImageWithReference

```ts
cropImageWithReference(image: Konva.Group, reference: Konva.Node): void
```

Function that apply a crop to an image given a reference element bounding box. Both elements provided, image and reference must have the same rotation applied. When calling the method it can raise errors with the following causes:

- `InvalidImageNode`: if the first argument of the method is not a valid Weave Image node.
- `RotationNotAligned`: if the image element and the reference element doesn’t have the same rotation angle.

### resetCrop

```ts
resetCrop(): void
```

Function that when is called resets the cropping properties of an image.

## Events

### onImageCropStart

```ts
onImageCropStart: WeaveImageOnCropStartEvent;
```

The `onImageCropStart` event is called when an image enters on the cropping edition mode.

### onImageCropEnd

```ts
onImageCropEnd: WeaveImageOnCropEndEvent;
```

The `onImageCropEnd` event is called when an image closes the cropping edition mode.
