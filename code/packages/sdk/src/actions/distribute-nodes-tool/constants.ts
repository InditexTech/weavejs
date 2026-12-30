// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

export const DISTRIBUTE_NODES_TOOL_ACTION_NAME = 'distributeNodesTool';

export const DISTRIBUTE_NODES_AXIS = {
  ['HORIZONTAL']: 'horizontal',
  ['VERTICAL']: 'vertical',
} as const;

export const DISTRIBUTE_NODES_MODE = {
  ['GAPS']: 'gaps',
  ['CENTERS']: 'centers',
  ['STARTS']: 'starts',
  ['ENDS']: 'ends',
} as const;

export const DISTRIBUTE_NODES_TOOL_STATE = {
  ['IDLE']: 'idle',
} as const;
