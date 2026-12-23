// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import {
  type DeepPartial,
  type ImageCrossOrigin,
  type URLTransformerFunction,
  type WeaveElementAttributes,
  type WeaveNodeTransformerProperties,
} from '@inditextech/weave-types';
import type Konva from 'konva';
import type {
  WEAVE_IMAGE_CROP_ANCHOR_POSITION,
  WEAVE_IMAGE_CROP_END_TYPE,
} from './constants';
import type { WeaveImageNode } from './image';
import type {
  WeaveImageAdjustments,
  WeaveImageAdjustmentsConfig,
} from './adjustments/types';

export type ImageProps = WeaveElementAttributes & {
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
  /** The adjustments applied to the file `imageURL` points to. */
  adjustments?: WeaveImageAdjustments;
  /** The id of the image before any adjustment, kept to reset or re-edit. */
  originalImageId?: string;
  /** The URL of the image before any adjustment, kept to reset or re-edit. */
  originalImageURL?: string;
};

export type WeaveImageFlipAxis = 'horizontal' | 'vertical';

export type WeaveImageFlipOptions = {
  axis: WeaveImageFlipAxis;
};

export type WeaveImageDisplayReadyEvent = {
  id: string;
  /** The image will be drawn from a downscaled bitmap. */
  bitmap: boolean;
  /** The image could not be loaded, and shows the error state. */
  error: boolean;
};

export type WeaveImageState = {
  status: 'loaded' | 'loading' | 'error-fallback' | 'error' | 'idle';
  loaded: boolean;
  error: boolean;
};

export type WeaveImageCache =
  | {
      enabled: false;
    }
  | {
      enabled: true;
      pixelRatio: number;
    };

export type WeaveImageDownscaleConfig = {
  enabled: boolean;
  minSourceWidth: number;
  settleMs: number;
};

export type WeaveImageCursors = {
  loading: string;
};

export type WeaveImageLoadingColors = {
  /** Fill of the skeleton. */
  background: string;
  /** Light that sweeps across the skeleton. */
  highlight: string;
  /** Picture glyph of the skeleton. */
  icon: string;
  errorBackground: string;
  errorIcon: string;
};

export type WeaveImageLoadingRenderInfo = {
  /** The id of the image node. */
  id: string;
  /** Size of the image, in its own coordinates, from `0, 0`. */
  width: number;
  height: number;
  /** `waiting` is an image with no URL yet, as while it is uploaded. */
  state: 'waiting' | 'loading' | 'failed';
  colors: WeaveImageLoadingColors;
  /** Milliseconds, to compute the frame of an animation. */
  time: number;
  /** Size on screen of one unit of the image, to keep things a constant size. */
  scale: { x: number; y: number };
  /**
   * False while the stage moves, with reduced motion and after 60 seconds:
   * draw a still frame.
   */
  animate: boolean;
};

export type WeaveImageLoadingRender = (
  ctx: Konva.Context,
  info: WeaveImageLoadingRenderInfo
) => void;

export type WeaveImageLoadingConfig = {
  enabled: boolean;
  colors: WeaveImageLoadingColors;
  /** Duration of the fade-in of a ready image. `0` swaps it at once. */
  fadeMs: number;
  /** Draws an image with nothing to show yet. */
  renderLoading?: WeaveImageLoadingRender;
  /** Draws over the thumbnail while the final image is pending. */
  renderPending?: WeaveImageLoadingRender;
  /** Draws an image that could not be loaded. */
  renderError?: WeaveImageLoadingRender;
};

export type WeaveImageProperties = {
  cleanup: {
    intervalMs: number;
  };
  performance: {
    cache: WeaveImageCache;
    downscale: WeaveImageDownscaleConfig;
  };
  adjustments: WeaveImageAdjustmentsConfig;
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
        position: WeaveImageCropAnchorPosition
      ) => void;
    };
  };
};

export type WeaveImageNodeParams = {
  config: DeepPartial<WeaveImageProperties>;
};

export type WeaveImageCropEndTypeKeys = keyof typeof WEAVE_IMAGE_CROP_END_TYPE;
export type WeaveImageCropEndType =
  (typeof WEAVE_IMAGE_CROP_END_TYPE)[WeaveImageCropEndTypeKeys];

export type WeaveImageOnCropStartEvent = {
  instance: Konva.Group;
  cmdCtrlTriggered: boolean;
};

export type WeaveImageOnCropEndEvent = {
  instance: Konva.Group;
};

export type WeaveImageCropAnchorPositionKeys =
  keyof typeof WEAVE_IMAGE_CROP_ANCHOR_POSITION;
export type WeaveImageCropAnchorPosition =
  (typeof WEAVE_IMAGE_CROP_ANCHOR_POSITION)[WeaveImageCropAnchorPositionKeys];

export type WeaveImageTriggerCropOptions = {
  cmdCtrl:
    | {
        triggered: true;
        corner: WeaveImageCropAnchorPosition;
      }
    | {
        triggered: false;
      };
};
