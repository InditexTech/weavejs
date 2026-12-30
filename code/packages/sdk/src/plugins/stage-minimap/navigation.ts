// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type { Weave } from '@/weave';
import type { WeaveStagePanningPlugin } from '@/plugins/stage-panning/stage-panning';
import {
  WEAVE_STAGE_PANNING_DEFAULT_CONFIG,
  WEAVE_STAGE_PANNING_KEY,
} from '@/plugins/stage-panning/constants';
import type { WeaveStageZoomPlugin } from '@/plugins/stage-zoom/stage-zoom';
import { WEAVE_STAGE_ZOOM_KEY } from '@/plugins/stage-zoom/constants';
import { beginStageMotion, endStageMotion } from '@/utils/stage-motion';
import { STAGE_MINIMAP_CLICK_DISTANCE } from './constants';
import type { Box, MapSize, MapTransform } from './geometry';

const MOTION_REASON = 'minimap';

type Point = { x: number; y: number };

type Press = {
  pointerId: number;
  /** Frozen while pressed, or the map would grow under the pointer. */
  transform: MapTransform;
  start: Point;
  /** From the center of the view to the grabbed point, in board units. */
  offset: Point;
  insideOutline: boolean;
  moved: boolean;
};

export type MinimapNavigationParams = {
  signal: AbortSignal;
  isEnabled: () => boolean;
  getTransform: () => MapTransform;
  getView: () => Box;
  getMapSize: () => MapSize;
  hold: (transform: MapTransform | undefined) => void;
};

/**
 * Click the map to center the view there, or drag to move it. `cancel` ends a
 * press, leaving the view where it is.
 */
export const setupMinimapNavigation = (
  element: HTMLElement,
  instance: Weave,
  params: MinimapNavigationParams
) => {
  const { signal } = params;
  let press: Press | undefined;

  element.style.touchAction = 'none';
  element.style.userSelect = 'none';
  element.style.cursor = 'pointer';

  const mapPoint = (event: PointerEvent): Point => {
    const rect = element.getBoundingClientRect();
    // the map may be scaled by CSS, not always evenly
    const { width, height } = params.getMapSize();
    return {
      x: ((event.clientX - rect.left) * width) / (rect.width || width),
      y: ((event.clientY - rect.top) * height) / (rect.height || height),
    };
  };

  const boardPoint = (point: Point, { scale, x, y }: MapTransform): Point => ({
    x: (point.x - x) / scale,
    y: (point.y - y) / scale,
  });

  const centerView = (center: Point) => {
    const stage = instance.getStage();
    stage.position({
      x: stage.width() / 2 - center.x * stage.scaleX(),
      y: stage.height() / 2 - center.y * stage.scaleY(),
    });
    instance.emitEvent('onStageMove');
  };

  const move = (point: Point, { transform, offset }: Press) => {
    const board = boardPoint(point, transform);
    centerView({ x: board.x - offset.x, y: board.y - offset.y });
  };

  const finish = (cancelled: boolean) => {
    if (!press) return;

    const released = press;
    press = undefined;

    if (!cancelled && !released.moved && released.insideOutline) {
      centerView(boardPoint(released.start, released.transform));
    }

    if (released.moved) {
      endStageMotion(instance.getStage(), MOTION_REASON);
    }

    element.style.cursor = 'pointer';
    params.hold(undefined);
    instance
      .getPlugin<WeaveStageZoomPlugin>(WEAVE_STAGE_ZOOM_KEY)
      ?.updateMinimumZoomStep();
  };

  const end = (event: PointerEvent, cancelled: boolean) => {
    if (event.pointerId === press?.pointerId) finish(cancelled);
  };

  element.addEventListener(
    'pointerdown',
    (event) => {
      if (press || event.button !== 0 || !params.isEnabled()) return;

      event.preventDefault();
      element.setPointerCapture?.(event.pointerId);

      const transform = params.getTransform();
      const start = mapPoint(event);
      const board = boardPoint(start, transform);
      const view = params.getView();
      const insideOutline =
        board.x >= view.x &&
        board.x <= view.x + view.width &&
        board.y >= view.y &&
        board.y <= view.y + view.height;

      press = {
        pointerId: event.pointerId,
        transform,
        start,
        offset: insideOutline
          ? {
              x: board.x - (view.x + view.width / 2),
              y: board.y - (view.y + view.height / 2),
            }
          : { x: 0, y: 0 },
        insideOutline,
        moved: false,
      };

      params.hold(transform);

      if (!insideOutline) {
        centerView(board);
      }
    },
    { signal }
  );

  element.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerId !== press?.pointerId) return;

      const point = mapPoint(event);
      const distance = Math.hypot(
        point.x - press.start.x,
        point.y - press.start.y
      );

      if (!press.moved && distance < STAGE_MINIMAP_CLICK_DISTANCE) return;

      press.moved = true;
      element.style.cursor = 'grabbing';
      beginStageMotion(
        instance.getStage(),
        MOTION_REASON,
        instance
          .getPlugin<WeaveStagePanningPlugin>(WEAVE_STAGE_PANNING_KEY)
          ?.getPerformanceConfig() ??
          WEAVE_STAGE_PANNING_DEFAULT_CONFIG.performance
      );
      move(point, press);
    },
    { signal }
  );

  element.addEventListener('pointerup', (event) => end(event, false), {
    signal,
  });
  element.addEventListener('pointercancel', (event) => end(event, true), {
    signal,
  });
  // only ours: the capture a touch gives the canvas is lost when we take it
  element.addEventListener(
    'lostpointercapture',
    (event) => {
      if (event.target === element) end(event, true);
    },
    { signal }
  );

  signal.addEventListener('abort', () => {
    if (press?.moved && instance.getStage()) {
      endStageMotion(instance.getStage(), MOTION_REASON);
    }
    press = undefined;
  });

  return { cancel: () => finish(true) };
};
