// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { MEASURE_TOOL_STATE } from './constants';
import type { DeepPartial } from '@inditextech/weave-types';

export type WeaveMeasureToolActionStateKeys = keyof typeof MEASURE_TOOL_STATE;
export type WeaveMeasureToolActionState =
  (typeof MEASURE_TOOL_STATE)[WeaveMeasureToolActionStateKeys];

export type WeaveMeasureToolMode = 'two-click' | 'three-click';

/**
 * `aligned` measures follow the two points, `linear` ones are horizontal or
 * vertical as the points suggest, `horizontal` and `vertical` fix that axis.
 */
export type WeaveMeasureToolDirection =
  | 'aligned'
  | 'linear'
  | 'horizontal'
  | 'vertical';

export type WeaveMeasureToolTriggerParams = {
  /** Overrides the configured direction for this measure. */
  direction?: WeaveMeasureToolDirection;
};

export type WeaveMeasureToolProperties = {
  direction: WeaveMeasureToolDirection;
  /**
   * `two-click` creates the measure on the second point, `three-click` then
   * lets the user place it away from the measured points.
   */
  mode: WeaveMeasureToolMode;
  /**
   * Canvas pixels between the measured points and the measure line in
   * `two-click` mode.
   */
  separation: number;
  style: {
    stroke: string;
  };
};

export type WeaveMeasureToolParams = {
  config: DeepPartial<WeaveMeasureToolProperties>;
};
