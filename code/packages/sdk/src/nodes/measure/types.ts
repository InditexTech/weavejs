// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type { DeepPartial } from '@inditextech/weave-types';

export type WeaveMeasureInteractionConfig = {
  snapping: {
    enabled: boolean;
    /** Screen pixels. */
    tolerance: number;
  };
  /** Canvas pixels the separation moves by while `Shift` is held. */
  separationStep: number;
};

export type { WeaveMeasureDirection } from './geometry';

export type WeaveMeasureEndType = 'tick' | 'arrow' | 'dot';

export type WeaveMeasureTextPosition = 'inline' | 'above';

export type WeaveMeasureNodeProperties = {
  interaction: WeaveMeasureInteractionConfig;
  style: {
    separationLine: {
      padding: number;
      strokeWidth: number;
      dash: number[];
      stroke: string;
      /** Space between a measured point and the start of its extension line. */
      gap: number;
    };
    /** Shapes at both ends of the measure line. */
    ends: {
      type: WeaveMeasureEndType;
      /** Defaults to 9 for a tick, 8 for an arrow and the circle radius for a dot. */
      size?: number;
      /** Defaults to `intersectionCircle.fill`. */
      fill?: string;
    };
    /** Box behind the text. */
    label: {
      enabled: boolean;
      /** Defaults to `measureLine.stroke`. */
      fill?: string;
      /** Defaults to the fill. */
      stroke?: string;
      strokeWidth: number;
      cornerRadius: number;
      paddingX: number;
      paddingY: number;
    };
    text: {
      position: WeaveMeasureTextPosition;
      padding: number;
      fontSize: number;
      fontFamily: string;
      fill: string;
    };
    intersectionCircle: {
      radius: number;
      fill: string;
    };
    measureLine: {
      stroke: string;
      dash: number[];
      strokeWidth: number;
    };
    /** How a selected measure and its handles look. */
    selection: {
      color: string;
      handleFill: string;
      handleStroke: string;
      handleStrokeWidth: number;
    };
    handler: {
      noSpaceSeparationMultiplier: number;
      spaceSeparationMultiplier: number;
    };
  };
};

export type WeaveMeasureNodeParams = {
  config: DeepPartial<WeaveMeasureNodeProperties>;
};
