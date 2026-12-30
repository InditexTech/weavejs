// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type { WeaveNodesSnappingPluginConfig } from './types';

export const GUIDE_NAME = 'snap-guide';
export const GUIDE_DISTANCE_NAME = 'snap-distance-guide';

export const WEAVE_NODES_SNAPPING_PLUGIN_KEY = 'nodesSnapping';

export const GUIDE_STATE = {
  DEFAULT: 'default',
  SELECTED: 'selected',
} as const;

export const GUIDE_KIND = {
  STATIC: 'static',
  CUSTOM: 'custom',
  EQUAL_DISTANCE: 'equal-distance',
  CENTERED_HORIZONTAL: 'centered-horizontal',
  CENTERED_VERTICAL: 'centered-vertical',
} as const;

export const GUIDE_ORIENTATION = {
  ['HORIZONTAL']: 'H',
  ['VERTICAL']: 'V',
} as const;

export const GUIDE_DISTANCE_ORIGIN = {
  FROM: 'from',
  TO: 'to',
} as const;

export const MOVE_ORIENTATION = {
  ['UP']: 'up',
  ['DOWN']: 'down',
  ['LEFT']: 'left',
  ['RIGHT']: 'right',
} as const;

export const DEFAULT_SNAPPING_MANAGER_CONFIG: WeaveNodesSnappingPluginConfig = {
  snap: {
    tolerance: 5,
  },
  persistence: {
    enabled: false,
  },
  movement: {
    delta: 0.5,
    shiftDelta: 10,
  },
  staticGuidesVisibility: 'always',
  style: {
    [GUIDE_KIND.CUSTOM]: {
      default: {
        stroke: '#7C4DFF',
        strokeWidth: 1.2,
        dash: [],
        opacity: 0.9,
      },
      hover: {
        stroke: '#7C4DFF',
        strokeWidth: 2.2,
        dash: [],
        opacity: 1,
      },
      selected: {
        stroke: '#7C4DFF',
        strokeWidth: 2,
        dash: [],
        opacity: 1,
      },
      snap: {
        stroke: '#FF2D87',
        strokeWidth: 1.5,
        dash: [],
        opacity: 1,
      },
    },
    [GUIDE_KIND.STATIC]: {
      default: {
        stroke: '#8A8F98',
        strokeWidth: 1.5,
        dash: [1, 4],
        opacity: 1,
        lineCap: 'round',
      },
      selected: {
        stroke: '#8A8F98',
        strokeWidth: 2,
        dash: [1, 4],
        opacity: 1,
        lineCap: 'round',
      },
      snap: {
        stroke: '#FF2D87',
        strokeWidth: 1.5,
        dash: [4, 4],
        opacity: 1,
      },
    },
  },
  targetDistanceStyle: {
    target: {
      stroke: '#FF2D87',
      strokeWidth: 1,
      dash: [],
      opacity: 1,
    },
    distance: {
      opacity: 1,
      line: {
        stroke: '#FF2D87',
        strokeWidth: 1,
        dash: [],
        opacity: 1,
      },
      text: {
        fill: '#ffffff',
        fontSize: 10,
        fontFamily: 'monospace',
        opacity: 1,
      },
      background: {
        fill: '#FF2D87',
        cornerRadius: 4,
        stroke: '#FF2D87',
        strokeWidth: 0,
        opacity: 1,
      },
    },
  },
};
