// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type { WeaveMeasureToolProperties } from './types';

export const MEASURE_TOOL_ACTION_NAME = 'measureTool';

export const MEASURE_TOOL_STATE = {
  ['IDLE']: 'idle',
  ['SET_FROM']: 'set_from',
  ['SET_TO']: 'set_to',
  ['SET_OFFSET']: 'set_offset',
  ['FINISHED']: 'finished',
} as const;

export const WEAVE_MEASURE_TOOL_DEFAULT_CONFIG: WeaveMeasureToolProperties = {
  mode: 'two-click',
  direction: 'aligned',
  separation: 20,
  style: {
    stroke: '#FF3366',
  },
};
