// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type { DeepPartial } from '@inditextech/weave-types';
import {
  WEAVE_GRID_DOT_TYPES,
  WEAVE_GRID_SPACING_MODES,
  WEAVE_GRID_THEMES,
  WEAVE_GRID_TYPES,
} from './constants';

/** The values that only change how the grid looks. Sizes are screen pixels. */
export type WeaveStageGridStyle = {
  gridColor: string;
  gridMajorColor: string;
  gridOriginColor: string;
  gridMajorRatio: number;
  gridStroke: number;
  gridDotRadius: number;
  gridDotRectSize: number;
  /** Length of each arm of a cross. */
  gridCrossSize: number;
};

export type WeaveStageGridPluginConfig = WeaveStageGridStyle & {
  type: WeaveStageGridType;
  theme: WeaveStageGridTheme;
  spacingMode: WeaveStageGridSpacingMode;
  gridSize: number;
  gridMajorEvery: number;
  gridDotType: WeaveStageGridDotType;
};

export type WeaveStageGridPluginParams = {
  config?: DeepPartial<WeaveStageGridPluginConfig>;
};

/** Payload of the `onStageGridChange` event. */
export type WeaveStageGridChangeEvent = {
  enabled: boolean;
  type: WeaveStageGridType;
  dotType: WeaveStageGridDotType;
  theme: WeaveStageGridTheme;
  spacingMode: WeaveStageGridSpacingMode;
  gridSize: number;
};

export type WeaveStageGridDotTypeKeys = keyof typeof WEAVE_GRID_DOT_TYPES;
export type WeaveStageGridDotType =
  (typeof WEAVE_GRID_DOT_TYPES)[WeaveStageGridDotTypeKeys];

export type WeaveStageGridTypeKeys = keyof typeof WEAVE_GRID_TYPES;
export type WeaveStageGridType =
  (typeof WEAVE_GRID_TYPES)[WeaveStageGridTypeKeys];

export type WeaveStageGridTheme =
  (typeof WEAVE_GRID_THEMES)[keyof typeof WEAVE_GRID_THEMES];

export type WeaveStageGridSpacingMode =
  (typeof WEAVE_GRID_SPACING_MODES)[keyof typeof WEAVE_GRID_SPACING_MODES];
