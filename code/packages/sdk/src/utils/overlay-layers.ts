// SPDX-FileCopyrightText: 2026 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type Konva from 'konva';
import {
  WEAVE_FULL_RESOLUTION_LAYER_ATTR,
  WEAVE_OVERLAY_LAYER_ATTR,
} from '@/constants';

const isOverlay = (node: Konva.Node): boolean =>
  node.getAttr(WEAVE_OVERLAY_LAYER_ATTR) === true;

export const isOverlayLayer = (layer: Konva.Layer): boolean => isOverlay(layer);

/** The overlay layers, and the overlay items of the other layers. */
export const getOverlays = (stage: Konva.Stage): Konva.Node[] =>
  stage
    .getLayers()
    .flatMap<Konva.Node>((layer) =>
      isOverlayLayer(layer)
        ? [layer]
        : (layer.getChildren?.((child) => isOverlay(child)) ?? [])
    );

export const keepsFullResolution = (layer: Konva.Layer): boolean =>
  layer.getAttr(WEAVE_FULL_RESOLUTION_LAYER_ATTR) === true;
