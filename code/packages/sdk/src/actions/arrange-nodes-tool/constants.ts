// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

export const ARRANGE_NODES_TOOL_ACTION_NAME = 'arrangeNodesTool';

export const ARRANGE_NODES_LAYOUT = {
  ['GRID']: 'grid',
  ['MASONRY']: 'masonry',
  ['JUSTIFIED']: 'justified',
} as const;

export const ARRANGE_NODES_ORDER = {
  ['POSITION']: 'position',
  ['GIVEN']: 'given',
} as const;

export const ARRANGE_NODES_DEFAULT_GAP = 20;

export const ARRANGE_NODES_TOOL_STATE = {
  ['IDLE']: 'idle',
} as const;
