// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

export const WEAVE_STAGE_MINIMAP_KEY = 'stageMinimap';

/** Shortest time between two redraws of the picture of the map. */
export const STAGE_MINIMAP_REFRESH_MS = 500;

/** Time to wait before trying again when the board is not still. */
export const STAGE_MINIMAP_RETRY_MS = 100;

/** Distance in map pixels up to which a press counts as a click. */
export const STAGE_MINIMAP_CLICK_DISTANCE = 4;

export const STAGE_MINIMAP_DEFAULT_CONFIG = {
  fitToContentPadding: 0,
  style: {
    viewportReference: {
      fill: 'rgba(0,0,0,0.2)',
      strokeScaleEnabled: true,
      stroke: '#e12d3c',
      strokeWidth: 1,
    },
  },
};
