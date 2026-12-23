// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import Konva from 'konva';
import type { WeaveImageProperties } from './types';
import { WEAVE_IMAGE_ADJUSTMENTS_DEFAULT_CONFIG } from './adjustments/constants';

export const WEAVE_IMAGE_NODE_TYPE = 'image';

export const WEAVE_IMAGE_ADJUSTMENT_PROPS = [
  'adjustments',
  'originalImageId',
  'originalImageURL',
] as const;

export const WEAVE_STAGE_IMAGE_CROPPING_MODE = 'image-cropping';

export const WEAVE_IMAGE_CROP_END_TYPE = {
  ['ACCEPT']: 'accept',
  ['CANCEL']: 'cancel',
};

export const WEAVE_IMAGE_CROP_ANCHOR_POSITION = {
  ['TOP_LEFT']: 'top-left',
  ['TOP_RIGHT']: 'top-right',
  ['BOTTOM_LEFT']: 'bottom-left',
  ['BOTTOM_RIGHT']: 'bottom-right',
  ['TOP_CENTER']: 'top-center',
  ['MIDDLE_LEFT']: 'middle-left',
  ['MIDDLE_RIGHT']: 'middle-right',
  ['BOTTOM_CENTER']: 'bottom-center',
} as const;

export const WEAVE_IMAGE_DEFAULT_CONFIG: WeaveImageProperties = {
  cleanup: {
    intervalMs: 60 * 1000, // 1 minute
  },
  performance: {
    cache: {
      enabled: false,
    },
    downscale: {
      enabled: true,
      minSourceWidth: 1024,
      settleMs: 150,
    },
  },
  adjustments: WEAVE_IMAGE_ADJUSTMENTS_DEFAULT_CONFIG,
  style: {
    placeholder: {
      fill: '#aaaaaa',
    },
    cursor: {
      loading: 'wait',
    },
    loading: {
      enabled: false,
      fadeMs: 350,
      colors: {
        background: '#e6e6ea',
        highlight: 'rgba(255,255,255,0.75)',
        icon: '#b4b4be',
        errorBackground: '#f3e4e4',
        errorIcon: '#b4453c',
      },
    },
  },
  imageLoading: {
    maxRetryAttempts: 3,
    retryDelayMs: 2000,
  },
  crossOrigin: 'anonymous',
  imageFallback: {
    enabled: false,
  },
  cropMode: {
    enabled: true,
    triggers: {
      ctrlCmd: true,
    },
    gridLines: {
      enabled: true,
    },
    overlay: {
      fill: 'rgba(0,0,0,0.2)',
    },
    selection: {
      enabledAnchors: [
        'top-left',
        'top-center',
        'top-right',
        'middle-right',
        'middle-left',
        'bottom-left',
        'bottom-center',
        'bottom-right',
      ],
      borderStroke: '#1a1aff',
      borderStrokeWidth: 2,
      anchorStyleFunc: (anchor: Konva.Rect) => {
        anchor.width(12);
        anchor.height(12);
        anchor.offsetX(6);
        anchor.offsetY(6);
        anchor.fill('white');
        anchor.stroke('black');
        anchor.strokeWidth(1);
        anchor.cornerRadius(0);
      },
    },
  },
};
