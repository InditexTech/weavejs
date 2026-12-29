// SPDX-FileCopyrightText: 2026 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type { DeepPartial } from '@inditextech/weave-types';

export type WeaveStageRulersAxis = 'x' | 'y';

export type WeaveStageRulersLabelStyle = {
  color: string;
  background: string;
  fontSize: number;
  radius: number;
  padding: number;
};

export type WeaveStageRulersStyle = {
  strip: {
    size: number;
    background: string;
    borderColor: string;
    borderWidth: number;
    opacity: number;
  };
  corner: { background: string; borderColor: string };
  ticks: {
    color: string;
    width: number;
    majorLength: number;
    minorLength: number;
    origin: { color: string };
  };
  labels: {
    color: string;
    fontFamily: string;
    fontSize: number;
    fontStyle: string;
    offset: number;
    minSpacing: number;
  };
  selection: {
    background: string;
    edgeColor: string;
    label: WeaveStageRulersLabelStyle;
  };
  hover: {
    tickColor: string;
    label: WeaveStageRulersLabelStyle;
  };
  inset: { top: number; left: number };
};

export type WeaveStageRulersFormatLabel = (
  value: number,
  axis: WeaveStageRulersAxis
) => string;

export type WeaveStageRulersPluginConfig = {
  enabled: boolean;
  formatLabel: WeaveStageRulersFormatLabel;
  style: WeaveStageRulersStyle;
};

export type WeaveStageRulersPluginParams = {
  config?: DeepPartial<WeaveStageRulersPluginConfig>;
};
