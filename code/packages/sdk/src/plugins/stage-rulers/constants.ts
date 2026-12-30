// SPDX-FileCopyrightText: 2026 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type {
  WeaveStageRulersPluginConfig,
  WeaveStageRulersStyle,
} from './types';

export const WEAVE_STAGE_RULERS_PLUGIN_KEY = 'stageRulers';

export const WEAVE_STAGE_RULERS_LAYER_ID = 'rulersLayer';

export const WEAVE_STAGE_RULERS_DEFAULT_STYLE: WeaveStageRulersStyle = {
  strip: {
    size: 20,
    background: '#ffffff',
    borderColor: '#d5d7dc',
    borderWidth: 1,
    opacity: 1,
  },
  corner: { background: '#ffffff', borderColor: '#d5d7dc' },
  ticks: {
    color: '#c4c6cc',
    width: 1,
    majorLength: 8,
    minorLength: 4,
    origin: { color: '#9a9ea7' },
  },
  labels: {
    color: '#70747d',
    fontFamily: 'Arial',
    fontSize: 10,
    fontStyle: 'normal',
    offset: 3,
    minSpacing: 60,
  },
  selection: {
    background: 'rgba(13, 153, 255, 0.18)',
    edgeColor: '#0d99ff',
    label: {
      color: '#ffffff',
      background: '#0d99ff',
      fontSize: 10,
      radius: 3,
      padding: 3,
    },
  },
  hover: {
    tickColor: '#3c3f46',
    label: {
      color: '#ffffff',
      background: '#3c3f46',
      fontSize: 10,
      radius: 3,
      padding: 3,
    },
  },
  inset: { top: 0, left: 0 },
  pins: {
    size: 6,
    custom: { default: {}, selected: {}, snapped: {} },
    static: { default: {}, selected: {} },
  },
  tag: { padding: 3 },
  deleteCue: { background: 'rgba(255, 59, 48, 0.3)', color: '#ff3b30' },
};

export const WEAVE_STAGE_RULERS_DEFAULT_CONFIG: WeaveStageRulersPluginConfig = {
  enabled: false,
  linkGuidesVisibility: true,
  formatLabel: (value) => `${value}`,
  style: WEAVE_STAGE_RULERS_DEFAULT_STYLE,
};
