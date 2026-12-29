// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type { WeaveStageRulersAxis } from './types';

export type WeaveRulerArea = WeaveStageRulersAxis | 'corner';

export type WeaveRulerGestureHandlers = {
  /** Whether gestures that start on a ruler belong to the rulers. */
  isActive: () => boolean;
  /** The ruler under the pointer: `x` is the top one, `y` the left one. */
  rulerAt: (event: PointerEvent) => WeaveRulerArea | null;
  isOutside: (event: PointerEvent) => boolean;
  onClick: (axis: WeaveStageRulersAxis, event: PointerEvent) => void;
  onDragStart: (axis: WeaveStageRulersAxis, event: PointerEvent) => void;
  isPlacing: () => boolean;
  onCommit: () => void;
  onCancel: () => void;
};

const DRAG_THRESHOLD = 4;

// Events that only repeat a pointer event, so the canvas must not get them
// either for a gesture it did not see start
const COMPANION_EVENTS = [
  'mousedown',
  'mouseup',
  'click',
  'dblclick',
  'contextmenu',
  'touchstart',
  'touchmove',
  'touchend',
];

type Gesture = {
  area: WeaveRulerArea;
  pointerId: number;
  x: number;
  y: number;
  dragging: boolean;
};

const stop = (event: Event) => {
  event.stopPropagation();
  if (event.cancelable) event.preventDefault();
};

/**
 * Takes the gestures that start on a ruler before the canvas gets them. It
 * listens in the capture phase of the container, so nothing bound to the canvas
 * sees them; other gestures are not touched.
 */
export const attachRulerGestures = (
  container: HTMLElement,
  signal: AbortSignal,
  handlers: WeaveRulerGestureHandlers
): void => {
  let gesture: Gesture | null = null;
  let swallow = false;
  let spacePressed = false;

  const cancel = () => {
    if (gesture?.dragging) handlers.onCancel();
    gesture = null;
  };

  const onDown = (event: PointerEvent) => {
    if (gesture && event.pointerId !== gesture.pointerId) {
      cancel();
    }

    swallow = false;
    if (event.button !== 0 || spacePressed || !handlers.isActive()) return;

    const area = handlers.rulerAt(event);
    if (!area) return;

    stop(event);
    swallow = true;
    gesture = {
      area,
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      dragging: false,
    };
    // keeps the gesture when it is released outside the canvas
    (event.target as Element).setPointerCapture?.(event.pointerId);
  };

  const onMove = (event: PointerEvent) => {
    if (!gesture || event.pointerId !== gesture.pointerId) return;
    // the moves of a drag go on to the canvas, where the guide follows them
    if (gesture.dragging) return;

    const distance = Math.hypot(
      event.clientX - gesture.x,
      event.clientY - gesture.y
    );

    if (distance <= DRAG_THRESHOLD || gesture.area === 'corner') {
      stop(event);
      return;
    }

    gesture.dragging = true;
    handlers.onDragStart(gesture.area, event);
  };

  const onUp = (event: PointerEvent) => {
    if (!gesture || event.pointerId !== gesture.pointerId) return;

    const { area, dragging } = gesture;
    gesture = null;
    stop(event);

    if (area === 'corner') return;

    if (!dragging) {
      handlers.onClick(area, event);
    } else if (handlers.isPlacing()) {
      const discard = handlers.isOutside(event) || !!handlers.rulerAt(event);
      if (discard) handlers.onCancel();
      else handlers.onCommit();
    }
  };

  const capture = { capture: true, signal };

  container.addEventListener('pointerdown', onDown, capture);
  container.addEventListener('pointermove', onMove, capture);
  container.addEventListener('pointerup', onUp, capture);
  container.addEventListener('pointercancel', cancel, capture);

  for (const type of COMPANION_EVENTS) {
    container.addEventListener(
      type,
      (event) => {
        if (swallow) stop(event);
      },
      capture
    );
  }

  window.addEventListener('blur', cancel, { signal });
  window.addEventListener(
    'keydown',
    (event) => {
      if (event.code === 'Space') spacePressed = true;
      // once dragging, the guide tool handles the key
      if (event.key === 'Escape' && !gesture?.dragging) gesture = null;
    },
    { signal }
  );
  window.addEventListener(
    'keyup',
    (event) => {
      if (event.code === 'Space') spacePressed = false;
    },
    { signal }
  );
};
