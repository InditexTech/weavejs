// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

export const DEFAULT_THROTTLE_MS = 50;

export const DEFAULT_ADD_NODE_OPTIONS = {
  emitUserChangeEvent: false,
};

export const DEFAULT_UPDATE_NODE_OPTIONS = {
  emitUserChangeEvent: false,
};

export const DEFAULT_REMOVE_NODE_OPTIONS = {
  emitUserChangeEvent: false,
};

export const DEFAULT_MOVE_NODE_OPTIONS = {
  emitUserChangeEvent: false,
};

export const WEAVE_DEFAULT_CONFIG = {
  behaviors: {
    axisLockThreshold: 5,
  },
  performance: {
    upscale: {
      enabled: false,
    },
  },
};

/**
 * Stage attribute that, while true, lets images render from the bitmaps that
 * are already made instead of from the original images. For renders that do
 * not need the full quality, like the minimap.
 */
export const WEAVE_LOW_QUALITY_RENDER_ATTR = 'weaveLowQualityRender';

/**
 * Attribute of a layer that is drawn over the canvas for the user only: it is
 * left out of exports and the minimap, and keeps its resolution while the stage
 * moves.
 */
export const WEAVE_OVERLAY_LAYER_ATTR = 'weaveOverlayLayer';
