// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type Konva from 'konva';
import type { KonvaEventObject } from 'konva/lib/Node';
import type { Weave } from '@/weave';
import { SELECTION_TOOL_ACTION_NAME } from '@/actions/selection-tool/constants';
import { GUIDE_KIND, GUIDE_ORIENTATION } from './constants';
import type {
  Guide,
  WeaveNodesSnappingOnLockedGuideDragAttemptEvent,
} from './types';

const EVENTS_NAMESPACE = '.lockedGuides';

// a finger moves more than a mouse during a tap
const DRAG_THRESHOLD = 4;
const TOUCH_DRAG_THRESHOLD = 8;

type Handlers = {
  isLocked: () => boolean;
  onHover: (guide: Guide | null) => void;
};

/**
 * Locked guides do not listen to the pointer, so that it reaches what is under
 * them. Hovering one and trying to drag it are detected here from the position
 * of the pointer.
 */
export class WeaveNodesSnappingLockedGuides {
  private events: AbortController | null = null;
  private attempt: AbortController | null = null;
  private spacePressed = false;

  constructor(
    private readonly instance: Weave,
    private readonly layer: Konva.Layer,
    private readonly handlers: Handlers
  ) {}

  attach(): void {
    this.detach();
    const events = new AbortController();
    this.events = events;
    const options = { signal: events.signal };
    // the listeners on the window go with the instance
    this.instance.getEventsController().signal.addEventListener(
      'abort',
      () => {
        this.cancelAttempt();
        events.abort();
      },
      options
    );
    const stage = this.instance.getStage();

    stage.on(`pointerdown${EVENTS_NAMESPACE}`, (e) => this.onPointerDown(e));
    stage.on(`pointermove${EVENTS_NAMESPACE}`, (e) => this.onPointerMove(e));
    stage.container().addEventListener(
      'pointerleave',
      () => {
        if (this.handlers.isLocked()) this.handlers.onHover(null);
      },
      options
    );

    for (const type of ['keydown', 'keyup'] as const) {
      window.addEventListener(
        type,
        (e) => {
          if (e.code === 'Space') this.spacePressed = type === 'keydown';
        },
        options
      );
    }
  }

  detach(): void {
    if (!this.events) return;

    this.cancelAttempt();
    this.events.abort();
    this.events = null;
    this.instance
      .getStage()
      .off(`pointerdown${EVENTS_NAMESPACE} pointermove${EVENTS_NAMESPACE}`);
  }

  cancelAttempt(): void {
    this.attempt?.abort();
    this.attempt = null;
  }

  private onPointerMove(e: KonvaEventObject<PointerEvent>): void {
    if (!this.handlers.isLocked() || e.evt.pointerType === 'touch') return;

    // with a button pressed something else is being done
    this.handlers.onHover(e.evt.buttons ? null : this.findGuide());
  }

  private onPointerDown(e: KonvaEventObject<PointerEvent>): void {
    // also ends an attempt when a second finger lands
    this.cancelAttempt();

    if (!this.handlers.isLocked() || !this.canAttempt(e)) return;

    const guide = this.findGuide();
    if (!guide) return;

    const { pointerId, pointerType, clientX, clientY } = e.evt;
    const threshold =
      pointerType === 'mouse' ? DRAG_THRESHOLD : TOUCH_DRAG_THRESHOLD;

    this.attempt = new AbortController();
    const options = { capture: true, signal: this.attempt.signal };

    window.addEventListener(
      'pointermove',
      (move) => {
        if (move.pointerId !== pointerId) return;
        const distance = Math.hypot(
          move.clientX - clientX,
          move.clientY - clientY
        );
        if (distance <= threshold) return;

        this.cancelAttempt();
        this.report(guide, move);
      },
      options
    );
    for (const type of ['pointerup', 'pointercancel'] as const) {
      window.addEventListener(type, () => this.cancelAttempt(), options);
    }
  }

  // a press on empty canvas, with nothing else that the drag could be for
  private canAttempt(e: KonvaEventObject<PointerEvent>): boolean {
    const { button, isPrimary } = e.evt;
    const action = this.instance.getActiveAction();
    const { isContainerPrincipal } = e.target.getAttrs();

    return (
      button === 0 &&
      isPrimary !== false &&
      !this.spacePressed &&
      (!action || action === SELECTION_TOOL_ACTION_NAME) &&
      (e.target === this.instance.getStage() || isContainerPrincipal === false)
    );
  }

  private report(guide: Guide, e: PointerEvent): void {
    const { left, top } = this.instance
      .getStage()
      .container()
      .getBoundingClientRect();

    this.instance.emitEvent<WeaveNodesSnappingOnLockedGuideDragAttemptEvent>(
      'snappingManager:onLockedGuideDragAttempt',
      {
        guideId: guide.guideId,
        containerId: guide.containerId,
        position: { x: e.clientX - left, y: e.clientY - top },
      }
    );
  }

  // the custom guide closest to the pointer, within the width that picks it
  private findGuide(): Guide | null {
    const pointer = this.instance.getStage().getRelativePointerPosition();
    if (!pointer) return null;

    let found: Guide | null = null;
    let closest = Infinity;

    for (const line of this.layer.find<Konva.Line>('.custom-snap-guide')) {
      const guide = line.getAttr('guide') as Guide;
      if (guide.kind !== GUIDE_KIND.CUSTOM) continue;

      const [x1, y1, x2, y2] = line.points();
      const vertical = guide.orientation === GUIDE_ORIENTATION.VERTICAL;
      const distance = Math.abs(vertical ? pointer.x - x1 : pointer.y - y1);
      const within = vertical
        ? pointer.y >= y1 && pointer.y <= y2
        : pointer.x >= x1 && pointer.x <= x2;

      if (
        within &&
        distance <= Number(line.hitStrokeWidth()) / 2 &&
        distance < closest
      ) {
        found = guide;
        closest = distance;
      }
    }

    return found;
  }
}
