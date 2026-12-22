// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type Konva from 'konva';

export type WeaveViewportCullingConfig = {
  enabled: boolean;
  /** Margin around the visible area that is still drawn, as a fraction of the stage size. */
  margin: number;
  /** Layers with fewer children than this are always drawn whole. */
  minChildren: number;
};

type DrawChildren = (
  this: Konva.Layer,
  drawMethod: string,
  canvas: unknown,
  top?: unknown,
  bufferCanvas?: unknown
) => void;

/**
 * Makes a layer skip the children that are out of the visible area when it
 * draws on the screen (both its scene and its hit canvas), so the cost of a
 * frame depends on what is visible, not on how many nodes the board has.
 *
 * Only the draws into the layer's own canvases are culled: exports, clones
 * and anything drawn on another canvas get every child. The margin keeps what
 * is drawn just outside the view (shadows, titles, strokes) in place.
 */
export const enableViewportCulling = (
  layer: Konva.Layer,
  getLiveStage: () => Konva.Stage | null | undefined,
  getConfig: () => WeaveViewportCullingConfig
) => {
  const prototype = Object.getPrototypeOf(layer) as {
    _drawChildren: DrawChildren;
  };

  (layer as unknown as { _drawChildren: DrawChildren })._drawChildren =
    function (this, drawMethod, canvas, top, bufferCanvas) {
      const config = getConfig();
      const stage = this.getStage();
      const children = this.children;

      if (
        !config.enabled ||
        top !== undefined ||
        !children ||
        children.length < config.minChildren ||
        !stage ||
        stage !== getLiveStage() ||
        (canvas !== this.getCanvas() && canvas !== this.getHitCanvas())
      ) {
        return prototype._drawChildren.call(
          this,
          drawMethod,
          canvas,
          top,
          bufferCanvas
        );
      }

      const marginX = stage.width() * config.margin;
      const marginY = stage.height() * config.margin;
      const left = -marginX;
      const top_ = -marginY;
      const right = stage.width() + marginX;
      const bottom = stage.height() + marginY;

      const inView = children.filter((child) => {
        if (!child.isVisible()) {
          return false;
        }
        const rect = child.getClientRect();
        return (
          rect.x + rect.width >= left &&
          rect.x <= right &&
          rect.y + rect.height >= top_ &&
          rect.y <= bottom
        );
      });

      this.children = inView;
      try {
        prototype._drawChildren.call(
          this,
          drawMethod,
          canvas,
          top,
          bufferCanvas
        );
      } finally {
        this.children = children;
      }
    };
};
