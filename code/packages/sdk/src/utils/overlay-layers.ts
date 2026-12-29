// SPDX-FileCopyrightText: 2026 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type Konva from 'konva';
import { WEAVE_OVERLAY_LAYER_ATTR } from '@/constants';

export const isOverlayLayer = (layer: Konva.Layer): boolean =>
  layer.getAttr(WEAVE_OVERLAY_LAYER_ATTR) === true;

export const getOverlayLayers = (stage: Konva.Stage): Konva.Layer[] =>
  stage.getLayers().filter(isOverlayLayer);
