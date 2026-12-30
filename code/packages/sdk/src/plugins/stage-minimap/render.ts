// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import Konva from 'konva';
import type { SceneCanvas } from 'konva/lib/Canvas';
import type { Weave } from '@/weave';
import {
  WEAVE_LOW_QUALITY_RENDER_ATTR,
  WEAVE_OVERLAY_LAYER_ATTR,
} from '@/constants';
import { prepareForCapture } from '@/utils/capture';
import { fitScale, unionBoxes, type Box, type MapSize } from './geometry';

export type MinimapPicture = {
  canvas: HTMLCanvasElement;
  /** Area of the board the canvas shows, in main layer coordinates. */
  box: Box;
};

const COMMENT_NODE_TYPE = 'comment';

// temporary shapes of the tools have no type, and overlay items such as guides
// are not content
const boardNodes = (layer: Konva.Layer) =>
  layer.getChildren().filter((node) => {
    const { nodeType, [WEAVE_OVERLAY_LAYER_ATTR]: overlay } = node.getAttrs();
    return (
      !!nodeType &&
      nodeType !== COMMENT_NODE_TYPE &&
      !overlay &&
      node.isVisible()
    );
  });

const contentBox = (
  layer: Konva.Layer,
  nodes: Konva.Node[]
): Box | undefined => {
  let box: Box | undefined;

  for (const node of nodes) {
    const rect = node.getClientRect({ relativeTo: layer, skipShadow: true });
    if (rect.width > 0 || rect.height > 0) {
      box = box ? unionBoxes(box, rect) : rect;
    }
  }

  return box && { ...box, width: box.width || 1, height: box.height || 1 };
};

// Draws each node straight from the live layer, at the size of the map.
const drawNodes = (
  layer: Konva.Layer,
  nodes: Konva.Node[],
  box: Box,
  mapScale: number,
  stageScale: number
): HTMLCanvasElement => {
  const Canvas = layer.getCanvas().constructor as typeof SceneCanvas;

  // shadows are sized from the stage scale times the canvas pixel ratio, so
  // the canvas carries the map scale without the stage one
  const canvas = new Canvas({
    width: box.width * stageScale,
    height: box.height * stageScale,
    pixelRatio: mapScale / stageScale,
  });
  const context = canvas.getContext();
  context.scale(stageScale, stageScale);
  context.translate(-box.x, -box.y);

  for (const node of nodes) {
    (node as Konva.Group).drawScene(canvas, layer);
  }

  return canvas._canvas;
};

/**
 * Draws the content of the main layer so that it fits a map of the given size.
 * The live board is not redrawn or changed. Returns nothing when the board is
 * empty.
 */
export const renderMinimapPicture = (
  instance: Weave,
  size: MapSize,
  padding: number,
  pixelRatio: number
): MinimapPicture | undefined => {
  const stage = instance.getStage();
  const layer = instance.getMainLayer();
  if (!layer) return;

  const nodes = boardNodes(layer);

  const autoDraw = Konva.autoDrawEnabled;
  const useBufferCanvas = Konva.Shape.prototype._useBufferCanvas;
  const lowQuality = stage.getAttr(WEAVE_LOW_QUALITY_RENDER_ATTR);
  let restore: (() => void) | undefined;

  // everything changed here is put back before the browser gets to draw
  Konva.autoDrawEnabled = false;
  // Konva's "perfect draw" composites some shapes through a second canvas. That
  // is very slow in WebKit, loses shapes at negative coordinates and makes no
  // visible difference at the size of a map
  Konva.Shape.prototype._useBufferCanvas = () => false;
  try {
    stage.setAttr(WEAVE_LOW_QUALITY_RENDER_ATTR, true);
    restore = prepareForCapture(instance, nodes);

    const box = contentBox(layer, nodes);
    if (!box) return;

    const mapScale = fitScale(box, size, padding) * pixelRatio;

    return {
      canvas: drawNodes(layer, nodes, box, mapScale, stage.scaleX()),
      box,
    };
  } finally {
    Konva.Shape.prototype._useBufferCanvas = useBufferCanvas;
    restore?.();
    stage.setAttr(WEAVE_LOW_QUALITY_RENDER_ATTR, lowQuality);
    Konva.autoDrawEnabled = autoDraw;
  }
};
