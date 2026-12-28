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
  adjustments?: WeaveImageAdjustments;
  originalImageId?: string;
  originalImageURL?: string;
};

type WeaveImageFlipAxis = "horizontal" | "vertical";

type WeaveImageFlipOptions = {
  axis: WeaveImageFlipAxis;
};

type WeaveImageDisplayReadyEvent = {
  id: string;
  bitmap: boolean;
  error: boolean;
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

type WeaveImageDownscaleConfig = {
  enabled: boolean;
  minSourceWidth: number;
  settleMs: number;
};

type WeaveImageCursors = {
  loading: string;
};

type WeaveImageLoadingColors = {
  background: string;
  highlight: string;
  icon: string;
  errorBackground: string;
  errorIcon: string;
};

type WeaveImageLoadingRenderInfo = {
  id: string;
  width: number;
  height: number;
  state: "waiting" | "loading" | "failed";
  colors: WeaveImageLoadingColors;
  time: number;
  scale: { x: number; y: number };
  animate: boolean;
};

type WeaveImageLoadingRender = (
  ctx: Konva.Context,
  info: WeaveImageLoadingRenderInfo,
) => void;

type WeaveImageLoadingConfig = {
  enabled: boolean;
  colors: WeaveImageLoadingColors;
  fadeMs: number;
  renderLoading?: WeaveImageLoadingRender;
  renderPending?: WeaveImageLoadingRender;
  renderError?: WeaveImageLoadingRender;
};

type WeaveImageProperties = {
  cleanup: {
    intervalMs: number;
  };
  performance: {
    cache: WeaveImageCache;
    downscale: WeaveImageDownscaleConfig;
  };
  style: {
    placeholder: {
      fill: string;
    };
    cursor: WeaveImageCursors;
    loading?: WeaveImageLoadingConfig;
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

When an image has been adjusted (see [Image adjustments](#_image_adjustments)), the node state can also contain:

| Property | Type | Description |
| --- | --- | --- |
| `adjustments` | `WeaveImageAdjustments` | The adjustments applied to the file that `imageURL` points to. Nested, so it never collides with drawing attributes such as `brightness` or `contrast` of Konva. |
| `originalImageId` | `string` | The id of the image before any adjustment, set by the first adjustment and kept after it. |
| `originalImageURL` | `string` | The URL of the image before any adjustment, set by the first adjustment and kept after it. |

The properties are optional and are only in the state of an image that has been adjusted. They do not change the size of the image, `imageInfo`, the crop or the flip.

The properties follow the state: when a state update has none of them, the node on the canvas loses them too. That is what makes an undo of the first adjustment, or a Reset, leave no stale values that a later move or resize would write back.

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
| `performance.downscale.enabled` | `boolean` |   | `true` | Draws images on the screen from a bitmap matched to the size they have on screen, instead of from the full-resolution file. Panning and zooming boards with many large images get much lighter. Exports always use the original image. It needs the browser to support `createImageBitmap`, and the image server to allow CORS requests for the image files. |
| `performance.downscale.minSourceWidth` | `number` |   | `1024` | Images narrower than this (in pixels) are always drawn from the original. |
| `performance.downscale.settleMs` | `number` |   | `150` | How long the size an image needs must stay the same before a new bitmap is created, so zooming does not create one for every step. |
| `adjustments.previewMaxSide` | `number` |   | `1600` | The longest side, in pixels, of the reduced copy of the image that `previewAdjustments` adjusts. A larger value gives a sharper preview and takes more memory and time per change. |
| `adjustments.maxPixels` | `number` |   | `16777216` | The most pixels an image can have to be rendered adjusted with `renderAdjustedImage`. The default is the largest canvas iOS Safari creates, and above it a canvas comes back blank. Raise it if your users do not use iOS. |
| `style.placeholder.fill` | `string` |   | `#aaaaaa` | Fill color of the placeholder rectangle to paint while the image is loaded. |
| `style.loading.enabled` | `boolean` |   | `false` | Shows the loading effects. See [Loading effects](#loading-effects). |
| `style.loading.colors.background` | `string` |   | `#e6e6ea` | Fill of the loading skeleton. |
| `style.loading.colors.highlight` | `string` |   | `rgba(255` | Light that sweeps across the skeleton. |
| `style.loading.colors.icon` | `string` |   | `#b4b4be` | Picture glyph of the skeleton. |
| `style.loading.colors.errorBackground` | `string` |   | `#f3e4e4` | Fill of the broken-picture card. |
| `style.loading.colors.errorIcon` | `string` |   | `#b4453c` | Glyph of the broken-picture card. |
| `style.loading.fadeMs` | `number` |   | `350` | Duration of the fade-in of a ready image. `0` swaps it at once. |
| `style.loading.renderLoading` | `WeaveImageLoadingRender` |   |   | Draws an image with nothing to show yet. See [Custom drawing](#custom-drawing). |
| `style.loading.renderPending` | `WeaveImageLoadingRender` |   |   | Draws over the thumbnail while the final image is pending. |
| `style.loading.renderError` | `WeaveImageLoadingRender` |   |   | Draws an image that could not be loaded. |
| `crossOrigin` | `ImageCrossOrigin` |   | `anonymous` | Value of the property crossOrigin for the HTMLImageElement DOM element. Useful for CORS support. |
| `transform` | `object` |   |   | Setup the transform properties for the image (if can be resized, rotated, anchors, etc.). |
| `urlTransformer` | `(url: string) ⇒ string` |   |   | Function that receives the actual image node URL, and returns an URL. Useful for transformations of the URL. |
| `imageFallback.enabled` | `boolean` |   |   | Defines if we use the image fallback mechanism to provide an image fallback to the node while the real image is loading. When there is no stored fallback for an image (`getDataURL` returns an empty value), the real image is loaded directly, instead of loading it once as its own fallback and again as the real image. With a stored fallback, the real image starts loading as soon as the fallback is shown; `imageLoading.retryDelayMs` only applies to retries after a failed load. |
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
    loading: {
      enabled: false,
      fadeMs: 350,
      colors: {
        background: "#e6e6ea",
        highlight: "rgba(255,255,255,0.75)",
        icon: "#b4b4be",
        errorBackground: "#f3e4e4",
        errorIcon: "#b4453c",
      },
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

## Loading effects

With `style.loading.enabled` set to `true`, an image node shows the state of its image:

- **Loading**: a skeleton with a picture glyph and a light sweeping across it, also between retries and while a node has no `imageURL` yet (an upload in progress).
- **Thumbnail shown** (`imageFallback`): the thumbnail with a small spinner until the real image is ready.
- **Ready**: the image fades in over `style.loading.fadeMs`. Events and the loading of async elements are not delayed.
- **Failed**: a broken-picture card, once all the retries have failed and there is nothing else to show.

Hovering an image shown as loading displays the `style.cursor.loading` cursor, also while it has no `imageURL` yet.

Changing the `imageURL` of a loaded image keeps the previous image, with no effects.

The effects are only drawn on the screen of each client: they are not saved, and exports, clones, the minimap and server-side rendering draw as without them. The sweep and the spinner stay still while the stage is panned or zoomed and while the user scrolls or drags, stop after 60 seconds, and only run for images in view. Each animation frame redraws the layer, so the more that costs the fewer frames are drawn; on a layer that takes longer than 16 ms to draw, the effects are still and images swap without fade. The icons follow the size of the image on screen, up to 40 pixels, and are omitted under 32. With the `prefers-reduced-motion` setting of the user there is no sweep, spin or fade. With `performance.cache` enabled, an image is cached once it has settled.

```ts
new WeaveImageNode({
  config: {
    style: {
      loading: { enabled: true },
    },
  },
});
```

### Custom drawing

Each state has a built-in look, and can be drawn by the application instead. Set only the functions to replace: the others keep the built-in look. The built-in functions are exported as `defaultImageLoadingRender`, `defaultImagePendingRender` and `defaultImageErrorRender`, so a function can add to them.

```ts
import {
  defaultImageLoadingRender,
  WeaveImageNode,
} from "@inditextech/weave-sdk";

new WeaveImageNode({
  config: {
    style: {
      loading: {
        enabled: true,
        renderLoading: (ctx, info) => {
          defaultImageLoadingRender(ctx, info);
          drawMyLogo(ctx, info);
        },
        renderError: (ctx, { width, height }) => {
          ctx.setAttr("fillStyle", "#ffcc00");
          ctx.fillRect(0, 0, width, height);
        },
      },
    },
  },
});
```

A function draws in the coordinates of the image, from `0, 0` to `width, height`, never mirrored, even on a flipped image. The canvas state is saved and restored around it. `scale` is the size on screen of one unit, to keep something a constant size. `time` drives an animation, and `animate` is `false` while the stage moves, with reduced motion and after 60 seconds: draw a still frame then. `renderError` is drawn once, without animation. The functions run on every frame, so keep them light. If one throws, the built-in look is drawn and a warning is logged once.

`colors` is used by the built-in functions, and is passed to custom ones.

## Downscaled drawing

With `performance.downscale` enabled, an image node keeps the original image and draws the screen from a bitmap created with `createImageBitmap` (decoded off the main thread, from the image file in the browser cache), in power-of-two widths from 256 pixels. Images near the visible area get the width they need, and images far from it keep a small bitmap, so they can be drawn right away when they come back into view. While a larger bitmap is being created, the smaller one is drawn, a little soft for a moment. A large image that has no bitmap yet (for example right after it loads) shows the placeholder (`style.placeholder.fill`), or the thumbnail or skeleton with [Loading effects](#loading-effects) enabled, until its first bitmap is ready, a fraction of a second, instead of decoding the original on the main thread. The bitmaps of the images in or near the view are made first, up to six at a time. When about the whole image is needed, a full-size bitmap is created (up to 64 million pixels), and above that the original is drawn.

The bitmaps are made in Web Workers: a worker fetches the image file again (normally from the browser cache, as the `<img>` just loaded it), keeps it, up to 256 MB, so zooming does not download it once per size, decodes it and sends back the finished bitmap. The main thread only sends the URL and receives the bitmap. The same file always goes to the same worker. If workers are not available (the browser does not support them, or a Content Security Policy blocks them), the bitmap is made on the main thread, with the file fetched there.

The bitmap of an image is started as soon as the image loads, without waiting for it to be drawn, so images out of the view have their small bitmap too.

Renders that do not need the full quality, like the minimap, can set the stage attribute `weaveLowQualityRender` to `true` while they render, and the images are then drawn from the bitmaps that already exist instead of from the original images.

Bitmaps are only used for the nodes on the stage, drawn on the screen. Exports, clones of nodes (used for thumbnails and exports), cached nodes and server-side rendering use the original image.

An application that renders a clone of the stage for a picture that does not need the full quality, such as a page thumbnail, should ask for the bitmaps. Otherwise every large original is decoded on the main thread, which freezes the page on a board with many of them. The attribute has to be passed to `clone`, as the clone draws while it is being made:

```ts
const clonedStage = instance.getStage().clone({
  [WEAVE_LOW_QUALITY_RENDER_ATTR]: true,
});
```

A large image that has no bitmap is drawn in that clone from its stored thumbnail (`imageFallback`), or as the placeholder when there is none: the original is never decoded for it. If `createImageBitmap` fails or is not available, the node draws from the original, as before.

## Image adjustments

Sharpness, brightness, contrast, saturation, temperature and one-click recolour can be applied to the pixels of an image with `applyImageAdjustments`. The function is pure: it uses no canvas, DOM or Konva, so it can run in a browser, in a Web Worker, in Node (it is also exported from `@inditextech/weave-sdk/server`) and in tests.

```ts
import { applyImageAdjustments } from "@inditextech/weave-sdk";

const adjustments: WeaveImageAdjustments = {
  sharpness: 20,
  brightness: 12,
  contrast: 10,
  saturation: 100,
  temperature: 5200,
  recolor: null,
  version: 1,
};

// RGBA pixels, for example the data of an ImageData
applyImageAdjustments(pixels, width, height, adjustments);
```

```ts
applyImageAdjustments<T extends Uint8ClampedArray | Uint8Array>(
  pixels: T,
  width: number,
  height: number,
  adjustments: Partial<WeaveImageAdjustments> | null | undefined
): T

isNeutralImageAdjustments(
  adjustments: Partial<WeaveImageAdjustments> | null | undefined
): boolean

areImageAdjustmentsEqual(
  first: Partial<WeaveImageAdjustments> | null | undefined,
  second: Partial<WeaveImageAdjustments> | null | undefined
): boolean

type WeaveImageRecolor =
  | { type: "grayscale" | "sepia" | "washout" }
  | { type: "tint"; color: string };

type WeaveImageAdjustedRenderOptions = {
  type?: "image/jpeg" | "image/png" | "image/webp";
  quality?: number;
  signal?: AbortSignal;
};

type WeaveImageAdjustments = {
  sharpness: number;
  brightness: number;
  contrast: number;
  saturation: number;
  temperature: number;
  recolor: WeaveImageRecolor | null;
  negate?: boolean;
  version: 1;
};
```

`areImageAdjustmentsEqual` compares two adjustments as they would be applied: missing values are the unchanged ones, out-of-range values are clamped and tint colours are compared whatever their notation. Use it to know whether the controls differ from what the node has.

The pixels are changed in place and the same array is returned. The alpha channel is never changed. It throws a `RangeError` when the length of `pixels` is not `width * height * 4` (the pixels are then left as they were), or when the colour of a tint is not a hex colour (`#rgb` or `#rrggbb`).

| Value | Range | Unchanged | Description |
| --- | --- | --- | --- |
| `sharpness` | -100 to 100 | 0 | A positive value sharpens with an unsharp mask. A negative value blurs. The radius of the effect is proportional to the long side of the image, so a reduced copy and the full-size image look the same at the same displayed size. |
| `brightness` | -100 to 100 | 0 | -100 gives black and 100 gives white. |
| `contrast` | -100 to 100 | 0 | -100 gives a flat grey. |
| `saturation` | 0 to 400 | 100 | 0 gives the luminance of each pixel (black and white). |
| `temperature` | 1500 to 11500 (kelvin) | 6500 | The colour temperature of the light of the picture: a lower value is warmer (more orange), a higher value is cooler (more blue). The luminance is kept. Values are rounded to 100 K. |
| `recolor` | `null` or a preset | `null` | `grayscale` uses the luminance, `sepia` the standard sepia transform, `washout` gives a lighter, flatter and less saturated picture, and `tint` keeps the luminance of each pixel and takes hue and saturation from the colour. It replaces the colours of the saturation and temperature steps. |
| `negate` | `boolean` | `false` | Inverts red, green and blue, giving the negative of the picture. It is separate from `recolor`, so it combines with black and white, sepia or a tint. |

Values out of range are clamped, fractional values are rounded, and missing or invalid values are read as unchanged. Neutral adjustments leave the pixels exactly as they were.

The order is: temperature, saturation, recolour, negate, brightness and contrast (one pass over the pixels), and then sharpness.

### Same result everywhere

The function uses only integer arithmetic and constant tables, so the same input gives the same bytes in Chromium, WebKit and Node. The guarantee is for the pixels: decoding and encoding an image file (JPEG, PNG) is done by the browser and is not byte-identical between engines.

The sharpness of an image reduced to half its size, enlarged back, differs from the full-size result by less than 3 levels on average.

### Original, re-edit and reset

An adjusted image is a normal image file (`imageURL`) made from the original. The app keeps the original in `originalImageId` and `originalImageURL` the first time it adjusts the image, and does not overwrite them after that, so editing again always starts from the original and quality never degrades from stacked edits.

Reset is an `updateNode` that puts the original back in `imageId` and `imageURL` and leaves out `adjustments`, `originalImageId` and `originalImageURL`. It is one undo step.

### Lock while adjusting

While a user adjusts an image, the app should hold a node lock with the `image-adjust` operation, as the crop mode does with `image-crop`, so that two users do not adjust the same image at once:

```ts
const lock = instance.acquireNodesLock([imageNode.id()], {
  operation: "image-adjust",
});
// null when the image is already locked
// ...
lock?.release();
```

Moving or resizing the image while it is locked does not release the lock: each lock is released on its own.

## Methods

### triggerCrop

```ts
triggerCrop(imageNode: Konva.Group, options: WeaveImageTriggerCropOptions): void
```

Function that when is called triggers the image cropping on the specified node.

While cropping, Enter applies and Escape cancels. Opening the crop gives the keyboard focus to the canvas, and a key pressed while a control of your application has the focus (a button, a field, a menu item) is left to that control.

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

### canAdjust

```ts
canAdjust(imageNode: Konva.Group): Promise<
  | { canAdjust: true }
  | { canAdjust: false; reason: WeaveImageAdjustmentErrorCause; message: string }
>
```

Tells whether an image can be adjusted, to disable the controls before the user starts. It checks the picture the adjustments start from (`originalImageURL` when the node has one), and never rejects. The `reason` is one of the causes of [renderAdjustedImage](#_renderadjustedimage): `UnsupportedImageFormat` (GIF and other animated images), `ImageTooLarge`, `ErrorLoadingImage`, `InvalidImage`, `InvalidImageNode` or `RenderUnavailable` (on the server).

The format is read from the first bytes of the file, because nodes do not store it and a server can send a wrong content type. The preview and the render reuse the downloaded file.

### previewAdjustments

```ts
previewAdjustments(
  imageNode: Konva.Group,
  adjustments: Partial<WeaveImageAdjustments> | null
): void
```

Shows a preview of the adjustments on the image, to be called for every change of the values of the controls (sliders, recolour). The preview is drawn on this client only and nothing is saved: other clients, copy and paste, clones, and the client and server-side exports do not see it. `null` removes it.

- It is computed from the original picture (`originalImageURL` when the node has one, otherwise `imageURL`), so previews never stack on an earlier adjustment, and the preview is what `renderAdjustedImage` makes with the same values, at a smaller size.
- The work runs in the same Web Worker as the downscaled drawing: the first call downloads the original once and reduces it to `adjustments.previewMaxSide` pixels on its long side, and every change of the values adjusts a copy of it, a few milliseconds each. When workers are not available it runs on the main thread. The image server has to allow CORS requests for the image files.
- When the values change faster than they can be computed, only the newest values are computed: the ones that did not start are skipped.
- It is drawn with the crop, the flip and the rotation of the node, with downscaled drawing enabled and disabled, and with `performance.cache` enabled (the cache of the node is not made while the preview is shown).
- Neutral values show the original, which is useful to compare, and when the node was adjusted already it shows the original and not the adjusted picture.
- It does nothing on the server, and when the preview cannot be computed (a GIF, an image that cannot be loaded): the image stays as it is, and a warning is logged.
- It throws an `Error` with the cause `InvalidImageNode` when the element is not an image node, and a `RangeError` when the tint colour is not a hex colour.

The preview is removed when:

- it is called with `null`,
- the node is removed,
- the node is not selected any more,
- the `imageURL` of the node changes (after Apply, undo, redo or a remote update), once the new image has loaded or has failed to load, so that replacing the file does not show the unadjusted picture for a moment. Calling it with `null` while the image is being replaced waits in the same way, so it is safe to call it right after `updateNode`.

### renderAdjustedImage

```ts
renderAdjustedImage(
  imageNode: Konva.Group,
  adjustments: Partial<WeaveImageAdjustments>,
  options?: WeaveImageAdjustedRenderOptions
): Promise<Blob>
```

Renders the adjusted picture of an image node at full resolution and returns it as a `Blob`, for the app to upload and then swap into the node (`imageURL`, `imageId`, `adjustments`, `originalImageId` and `originalImageURL`) with one `updateNode`. The node is not changed. See [Image adjustments](#_image_adjustments) for the values.

- It is computed from `originalImageURL` when the node has one, otherwise from `imageURL` (after `urlTransformer`, made absolute), so edits never stack.
- The result has the pixel size of the original, so `imageInfo`, crop and flip stay valid.
- `type` is the type of the file. When it is not given, the type of the original is used (JPEG, PNG or WebP), and PNG for any other. `quality`, from 0 to 1, is used for JPEG and WebP and is 0.92 when it is not given. PNG keeps the alpha channel.
- The `type` of the returned `Blob` is the one the browser encoded, which can differ from the requested one when the browser cannot encode it (WebP in Safari).
- It runs in a Web Worker with the same file cache as the downscaled drawing. When workers are not available (the browser does not support them, or a Content Security Policy blocks them), it runs on the main thread. The image server has to allow CORS requests for the image files.
- A new call for the same node cancels the render that is not finished, and a `signal` cancels a render. A cancelled render rejects with the cause `Cancelled`.
- It is not available on the server: it rejects with the cause `RenderUnavailable`. Backends render the file the node points to, or use `applyImageAdjustments` on pixels.

It rejects with an `Error` whose `cause` is one of:

| Cause | When |
| --- | --- |
| `ImageTooLarge` | The image has more pixels than `adjustments.maxPixels` (16,777,216 by default). The message has both numbers. |
| `UnsupportedImageFormat` | The original is a GIF or another animated image (animated PNG or WebP), that would be flattened to one frame. |
| `ErrorLoadingImage` | The node has no image, or the file could not be downloaded. |
| `InvalidImage` | The file could not be decoded. |
| `InvalidImageNode` | The first argument is not an image node. |
| `RenderUnavailable` | There is no canvas to draw on, or it runs on the server. |
| `RenderFailed` | The picture could not be encoded. |
| `Cancelled` | The render was cancelled. |

It also rejects with a `RangeError` when the tint colour is not a hex colour. In every failure the node is unchanged and nothing is returned, never a blank or partial image.

### flipImage

```ts
flipImage(imageNode: Konva.Group, options: WeaveImageFlipOptions): void
```

Toggles the flip of the image on the given axis (`horizontal` toggles `flipX`, `vertical` toggles `flipY`). Both axes are independent and composable, and flipping the same axis twice restores the original orientation. The flip is applied on the image local axes, so position, center, size, rotation, z-order and styles are unchanged. Each call is a single state update, so it is one undo / redo step.

The call has no effect while the image is in crop mode.

The same operation is available at Weave level through `weave.flipImage(imageNode, options)`.

### addImageThumbnail

```ts
addImageThumbnail(params: WeaveElementAttributes, dataURL: string): void;
```

Uses a small data URL as the image fallback of a node that is being added. It is persisted through `imageFallback.onPersist` only when there is no fallback stored for the image. Does nothing when `imageFallback` is disabled. The image tools call it for the `thumbnail` of an image.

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

### onImageDisplayReady

```ts
onImageDisplayReady: WeaveImageDisplayReadyEvent;
```

The `onImageDisplayReady` event is called when an image is ready to be displayed, and not only loaded. It is called:

- when the real image has loaded and is drawn from the original image (`bitmap` is `false`): images narrower than `performance.downscale.minSourceWidth`, the downscaling disabled or not available, or an image too large for a full-size bitmap,
- when the first downscaled bitmap of a large image is ready (`bitmap` is `true`), which is when the placeholder is replaced by the image,
- when the image ends in the error state (`error` is `true`).

Loading the image fallback does not call it. It can be called again if the node loads the image again.

The loading events of the async elements (`onAsyncElementsLoading` and `onAsyncElementsLoaded`) count an image as loaded when it is attached to the node, which is before this event for the large images. Use this event to know when the images are visible, for example for a loading progress.
