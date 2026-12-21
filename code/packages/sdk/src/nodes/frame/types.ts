// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type {
  WeaveElementAttributes,
  WeaveNodeTransformerProperties,
} from '@inditextech/weave-types';

export type WeaveFrameTitleSizing = 'legacy' | 'screen';

export type WeaveFrameProperties = {
  fontFamily: string;
  fontStyle: string;
  fontSize: number;
  fontColor: string;
  titleMargin: number;
  titleSizing: WeaveFrameTitleSizing;
  borderWidth: number;
  borderColor: string;
  edgeHitWidth: number;
  onTargetEnter: {
    borderColor: string;
    fill: string;
  };
  transform: WeaveNodeTransformerProperties;
};

export type WeaveFrameAttributes = WeaveElementAttributes & {
  title: string;
  frameWidth: number;
  frameHeight: number;
  frameBackground: string;
};

export type WeaveFrameNodeParams = {
  config: Partial<WeaveFrameProperties>;
};
