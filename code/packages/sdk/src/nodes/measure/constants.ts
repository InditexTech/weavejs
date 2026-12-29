// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type { WeaveMeasureNodeProperties } from './types';

export const WEAVE_MEASURE_NODE_TYPE = 'measure';

export const WEAVE_MEASURE_SNAP_MARKER_NAME = 'measureSnapMarker';

export const WEAVE_MEASURE_NODE_DEFAULT_CONFIG: WeaveMeasureNodeProperties = {
  interaction: {
    snapping: {
      enabled: true,
      tolerance: 5,
    },
    separationStep: 10,
  },
  style: {
    separationLine: {
      padding: 8,
      strokeWidth: 1,
      dash: [3, 3],
      stroke: '#FF3366',
      gap: 0,
    },
    ends: {
      type: 'tick',
    },
    label: {
      enabled: true,
      strokeWidth: 1,
      cornerRadius: 4,
      paddingX: 6,
      paddingY: 3,
    },
    text: {
      position: 'inline',
      padding: 6,
      fontSize: 12,
      fontFamily: 'sans-serif',
      fill: '#FFFFFF',
    },
    intersectionCircle: {
      radius: 3,
      fill: '#FF3366',
    },
    measureLine: {
      stroke: '#FF3366',
      dash: [],
      strokeWidth: 1.5,
    },
    selection: {
      color: '#1a1aff',
      handleFill: '#FFFFFF',
      handleStroke: '#27272a',
      handleStrokeWidth: 1,
    },
    handler: {
      noSpaceSeparationMultiplier: 2.5,
      spaceSeparationMultiplier: 1.5,
    },
  },
};
