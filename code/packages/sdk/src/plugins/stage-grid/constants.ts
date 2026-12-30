// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type { WeaveStageGridPluginConfig, WeaveStageGridStyle } from './types';

export const WEAVE_STAGE_GRID_PLUGIN_KEY = 'stageGrid';

export const WEAVE_GRID_TYPES = {
  ['LINES']: 'lines',
  ['DOTS']: 'dots',
  ['CROSSES']: 'crosses',
} as const;

export const WEAVE_GRID_DOT_TYPES = {
  ['SQUARE']: 'square',
  ['CIRCLE']: 'circle',
} as const;

export const WEAVE_GRID_THEMES = {
  ['LIGHT']: 'light',
  ['DARK']: 'dark',
} as const;

export const WEAVE_GRID_SPACING_MODES = {
  /** The spacing doubles or halves with the zoom. */
  ['ADAPTIVE']: 'adaptive',
  /** The grid lines follow the ticks of the rulers. */
  ['RULERS']: 'rulers',
} as const;

const SIZES = {
  gridStroke: 1,
  gridDotRadius: 1,
  gridDotRectSize: 2,
  gridCrossSize: 3,
};

const lines = (ink: string, alpha: number, major: number, origin: string) => ({
  ...SIZES,
  gridColor: `rgba(${ink}, ${alpha})`,
  gridMajorColor: `rgba(${ink}, ${major})`,
  gridOriginColor: origin,
  gridMajorRatio: 1,
});

// dots and crosses cover far less area than lines, they need more opacity
const points = (ink: string, alpha: number, major: number, origin: string) => ({
  ...lines(ink, alpha, major, origin),
  gridMajorRatio: 1.75,
});

const LIGHT_INK = '22, 26, 35';
const LIGHT_ORIGIN = 'rgba(240, 80, 72, 0.6)';
const DARK_INK = '226, 232, 245';
const DARK_ORIGIN = 'rgba(255, 128, 120, 0.6)';

/** Default style of each theme, for lines and for dots and crosses. */
export const WEAVE_GRID_DEFAULT_STYLES: Record<
  'light' | 'dark',
  Record<'lines' | 'points', WeaveStageGridStyle>
> = {
  light: {
    lines: lines(LIGHT_INK, 0.08, 0.17, LIGHT_ORIGIN),
    points: points(LIGHT_INK, 0.28, 0.5, LIGHT_ORIGIN),
  },
  dark: {
    lines: lines(DARK_INK, 0.07, 0.16, DARK_ORIGIN),
    points: points(DARK_INK, 0.25, 0.45, DARK_ORIGIN),
  },
};

export const WEAVE_GRID_DEFAULT_CONFIG: WeaveStageGridPluginConfig = {
  type: WEAVE_GRID_TYPES.LINES,
  theme: WEAVE_GRID_THEMES.LIGHT,
  spacingMode: WEAVE_GRID_SPACING_MODES.ADAPTIVE,
  ...WEAVE_GRID_DEFAULT_STYLES.light.lines,
  gridSize: 20,
  gridMajorEvery: 10,
  gridDotType: WEAVE_GRID_DOT_TYPES.CIRCLE,
};

export const WEAVE_GRID_LAYER_ID = 'gridLayer';
