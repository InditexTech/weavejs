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

/** Mark of a guide. Unset values follow the guide style of the snapping plugin. */
export type WeaveStageRulersPinStyle = {
  color?: string;
  opacity?: number;
};

export type WeaveStageRulersPinKindStyle = {
  default: WeaveStageRulersPinStyle;
  selected: WeaveStageRulersPinStyle;
};

/**
 * Value of the guide being placed. Unset values follow the distance label style
 * of the snapping plugin.
 */
export type WeaveStageRulersTagStyle = {
  background?: string;
  color?: string;
  fontFamily?: string;
  fontSize?: number;
  radius?: number;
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
  pins: {
    size: number;
    custom: WeaveStageRulersPinKindStyle & {
      /** While something is snapped to the guide. */
      snapped: WeaveStageRulersPinStyle;
    };
    static: WeaveStageRulersPinKindStyle;
  };
  tag: WeaveStageRulersTagStyle;
  deleteCue: { background: string; color: string };
};

export type WeaveStageRulersFormatLabel = (
  value: number,
  axis: WeaveStageRulersAxis
) => string;

export type WeaveStageRulersPluginConfig = {
  enabled: boolean;
  /** Shows the guides while the rulers are enabled and hides them otherwise. */
  linkGuidesVisibility: boolean;
  formatLabel: WeaveStageRulersFormatLabel;
  style: WeaveStageRulersStyle;
};

export type WeaveStageRulersPluginParams = {
  config?: DeepPartial<WeaveStageRulersPluginConfig>;
};
