// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { WEAVE_NO_EDGE_PAN_ATTR } from '@/constants';
import { WeavePlugin } from '@/plugins/plugin';
import {
  WEAVE_STAGE_PANNING_DEFAULT_CONFIG,
  WEAVE_STAGE_PANNING_KEY,
  WEAVE_STAGE_PANNING_WHEEL_IDLE_MS,
} from './constants';
import type { WeaveStageZoomPlugin } from '../stage-zoom/stage-zoom';
import type { WeaveContextMenuPlugin } from '../context-menu/context-menu';
import { MOVE_TOOL_ACTION_NAME } from '@/actions/move-tool/constants';
import {
  getTopmostShadowHost,
  isInShadowDOM,
  mergeExceptArrays,
} from '@/utils/utils';
import type { WeaveNodesSelectionPlugin } from '../nodes-selection/nodes-selection';
import { WEAVE_NODES_SELECTION_KEY } from '../nodes-selection/constants';
import { WEAVE_CONTEXT_MENU_PLUGIN_KEY } from '../context-menu/constants';
import type { WeaveStageGridPlugin } from '../stage-grid/stage-grid';
import Konva from 'konva';
import type {
  WeaveStagePanningPluginConfig,
  WeaveStagePanningPluginParams,
} from './types';
import type { KonvaEventObject } from 'konva/lib/Node';
import { beginStageMotion, endStageMotion } from '@/utils/stage-motion';

export class WeaveStagePanningPlugin extends WeavePlugin {
  private readonly config!: WeaveStagePanningPluginConfig;
  private moveToolActive!: boolean;
  private isMouseLeftButtonPressed!: boolean;
  private isMouseMiddleButtonPressed!: boolean;
  private isDragging!: boolean;
  private enableMove!: boolean;
  private isSpaceKeyPressed!: boolean;
  private pointers!: Map<number, Konva.Vector2d>;
  private panning!: boolean;
  private pendingDx!: number;
  private pendingDy!: number;
  private pendingFrame: number | undefined;
  private wheelIdleTimer: ReturnType<typeof setTimeout> | undefined;
  private edgePanMoving = false;
  protected previousPointer!: string | null;
  protected currentPointer!: Konva.Vector2d | null;
  protected stageScrollInterval: NodeJS.Timeout | undefined;
  protected panEdgeTargets!: Record<string, Konva.Node | undefined>;

  getLayerName = undefined;
  initLayer = undefined;
  onRender: undefined;

  constructor(params?: WeaveStagePanningPluginParams) {
    super();

    this.config = mergeExceptArrays(
      WEAVE_STAGE_PANNING_DEFAULT_CONFIG,
      params?.config ?? {}
    );

    this.initialize();
  }

  initialize(): void {
    this.pointers = new Map<number, { x: number; y: number }>();
    this.panning = false;
    this.pendingDx = 0;
    this.pendingDy = 0;
    this.pendingFrame = undefined;
    this.wheelIdleTimer = undefined;
    this.isDragging = false;
    this.enableMove = false;
    this.enabled = true;
    this.moveToolActive = false;
    this.isMouseLeftButtonPressed = false;
    this.isMouseMiddleButtonPressed = false;
    this.isSpaceKeyPressed = false;
    this.previousPointer = null;
    this.currentPointer = null;
    this.stageScrollInterval = undefined;
    this.panEdgeTargets = {};
  }

  getName(): string {
    return WEAVE_STAGE_PANNING_KEY;
  }

  onInit(): void {
    this.initEvents();
  }

  private setCursor() {
    const stage = this.instance.getStage();
    if (stage.container().style.cursor !== 'grabbing') {
      this.previousPointer = stage.container().style.cursor;
      stage.container().style.cursor = 'grabbing';
    }
  }

  private disableMove() {
    const stage = this.instance.getStage();
    if (stage.container().style.cursor === 'grabbing') {
      stage.container().style.cursor = this.previousPointer ?? 'default';
      this.previousPointer = null;
    }
  }

  private queuePan(dx: number, dy: number) {
    this.pendingDx += dx;
    this.pendingDy += dy;

    // every call keeps the cheap mode going, a pan that stops reporting ends
    // by itself
    beginStageMotion(
      this.instance.getStage(),
      'panning',
      this.config.performance
    );

    if (!this.panning) {
      this.panning = true;
      this.instance.emitEvent('onPanStart');
    }

    this.pendingFrame ??= window.requestAnimationFrame(() => {
      this.pendingFrame = undefined;
      this.flushPan();
    });
  }

  private flushPan() {
    if (this.pendingFrame !== undefined) {
      window.cancelAnimationFrame(this.pendingFrame);
      this.pendingFrame = undefined;
    }

    if (this.pendingDx === 0 && this.pendingDy === 0) {
      return;
    }

    const stage = this.instance.getStage();

    stage.position({
      x: stage.x() + this.pendingDx,
      y: stage.y() + this.pendingDy,
    });
    this.pendingDx = 0;
    this.pendingDy = 0;

    this.instance.emitEvent('onStageMove');
  }

  private endPan() {
    clearTimeout(this.wheelIdleTimer);
    this.wheelIdleTimer = undefined;

    this.flushPan();

    if (!this.panning) {
      return;
    }

    this.panning = false;
    endStageMotion(this.instance.getStage(), 'panning');
    this.instance.emitEvent('onPanEnd');
    this.getZoomPlugin()?.updateMinimumZoomStep();
  }

  private initEvents() {
    const stage = this.instance.getStage();

    window.addEventListener(
      'keydown',
      (e) => {
        if (e.code === 'Space') {
          this.getContextMenuPlugin()?.disable();
          this.getNodesSelectionPlugin()?.disable();

          this.isSpaceKeyPressed = true;
          this.setCursor();
        }
      },
      { signal: this.instance.getEventsController().signal }
    );

    window.addEventListener(
      'keyup',
      (e) => {
        if (e.code === 'Space') {
          this.getContextMenuPlugin()?.enable();
          this.getNodesSelectionPlugin()?.enable();

          this.isSpaceKeyPressed = false;
          this.disableMove();
        }
      },
      { signal: this.instance.getEventsController().signal }
    );

    let lastPos: Konva.Vector2d | null = null;

    stage.on('pointerdown', (e) => {
      this.pointers.set(e.evt.pointerId, {
        x: e?.evt?.clientX ?? 0,
        y: e?.evt?.clientY ?? 0,
      });

      if (this.pointers.size > 1) {
        return;
      }

      const activeAction = this.instance.getActiveAction();

      this.enableMove = false;

      if (activeAction === MOVE_TOOL_ACTION_NAME) {
        this.moveToolActive = true;
      }

      if (e.evt.pointerType === 'mouse' && e?.evt?.buttons === 1) {
        this.isMouseLeftButtonPressed = true;
      }

      if (e.evt.pointerType === 'mouse' && e?.evt?.buttons === 4) {
        this.isMouseMiddleButtonPressed = true;
      }

      const isTouchOrPen = ['touch', 'pen'].includes(e?.evt?.pointerType);

      if (
        this.enabled &&
        (this.isSpaceKeyPressed ||
          (this.moveToolActive &&
            (this.isMouseLeftButtonPressed || isTouchOrPen)) ||
          this.isMouseMiddleButtonPressed)
      ) {
        this.enableMove = true;
      }

      if (this.enableMove) {
        this.isDragging = true;
        lastPos = stage.getPointerPosition();
        this.setCursor();

        // keeps the pan going, and lets it end, when the pointer leaves the canvas
        try {
          stage.getContent().setPointerCapture(e.evt.pointerId);
        } catch {
          // the pointer is no longer active
        }
      }
    });

    stage.on('pointercancel', (e) => {
      if (e?.evt?.pointerId) {
        this.pointers.delete(e.evt.pointerId);
      }

      lastPos = null;
      this.endPan();
    });

    const handleMouseMove = (
      e: KonvaEventObject<PointerEvent, Konva.Stage>
    ) => {
      const pos = stage.getPointerPosition();
      if (pos) this.currentPointer = pos;

      if (['touch', 'pen'].includes(e.evt.pointerType) && e.evt.buttons !== 1) {
        return;
      }

      this.pointers.set(e.evt.pointerId, {
        x: e.evt.clientX,
        y: e.evt.clientY,
      });

      if (this.pointers.size > 1) {
        return;
      }

      if (this.isSpaceKeyPressed) {
        stage.container().style.cursor = 'grabbing';
      }

      if (!this.isDragging) return;

      this.getContextMenuPlugin()?.cancelLongPressTimer();

      if (pos && lastPos) {
        this.queuePan(pos.x - lastPos.x, pos.y - lastPos.y);
      }

      lastPos = pos;
    };

    stage.on('pointermove', handleMouseMove);

    const finishDrag = (pointerId?: number) => {
      if (pointerId !== undefined) {
        this.pointers.delete(pointerId);
      }

      this.isMouseLeftButtonPressed = false;
      this.isMouseMiddleButtonPressed = false;
      this.moveToolActive = false;
      this.isDragging = false;
      this.enableMove = false;

      this.endPan();

      this.cleanupEdgeMoveIntervals();
    };

    stage.on('pointerup', (e) => {
      finishDrag(e.evt.pointerId);
    });

    stage.getContent().addEventListener(
      'lostpointercapture',
      (e) => {
        if (this.isDragging) {
          finishDrag((e as PointerEvent).pointerId);
        }
      },
      { signal: this.instance.getEventsController().signal }
    );

    // Pan with wheel mouse pressed
    const handleWheel = (e: WheelEvent) => {
      const isCtrlOrMetaPressed = e.ctrlKey || e.metaKey;
      const performPanning = !isCtrlOrMetaPressed && !e.ctrlKey;

      const mouseX = e.clientX;
      const mouseY = e.clientY;

      let elementUnderMouse = document.elementFromPoint(mouseX, mouseY);
      if (isInShadowDOM(stage.container())) {
        const shadowHost = getTopmostShadowHost(stage.container());
        if (shadowHost) {
          elementUnderMouse = shadowHost.elementFromPoint(mouseX, mouseY);
        }
      }

      if (
        !this.enabled ||
        isCtrlOrMetaPressed ||
        e.buttons === 4 ||
        !performPanning ||
        this.instance.getClosestParentWithWeaveId(elementUnderMouse) !==
          stage.container()
      ) {
        return;
      }

      this.getContextMenuPlugin()?.cancelLongPressTimer();

      this.queuePan(-e.deltaX, -e.deltaY);

      clearTimeout(this.wheelIdleTimer);
      this.wheelIdleTimer = setTimeout(
        () => this.endPan(),
        WEAVE_STAGE_PANNING_WHEEL_IDLE_MS
      );
    };

    window.addEventListener('wheel', handleWheel, {
      passive: true,
      signal: this.instance.getEventsController().signal,
    });

    stage.on('dragstart', (e) => {
      const duration = 1000 / 60;

      if (e.target.getAttrs()[WEAVE_NO_EDGE_PAN_ATTR]) {
        return;
      }

      if (this.panEdgeTargets[e.target.getAttrs().id ?? ''] !== undefined) {
        return;
      }

      this.panEdgeTargets[e.target.getAttrs().id ?? ''] = e.target;

      if (this.stageScrollInterval !== undefined) {
        return;
      }

      const speed = this.config.edgePan.speed;

      this.stageScrollInterval = setInterval(() => {
        const pos = stage.getPointerPosition();
        const offset = this.config.edgePan.offset;

        if (!pos) return;

        const { width, height } = stage.size();

        let isNearLeft = false;
        let isNearRight = false;
        let isNearTop = false;
        let isNearBottom = false;

        for (const targetId in this.panEdgeTargets) {
          const target: Konva.Node = this.panEdgeTargets[
            targetId
          ] as Konva.Node;
          isNearLeft = pos.x < offset;
          if (isNearLeft) {
            target.x(target.x() - speed / stage.scaleX());
          }

          isNearRight = pos.x > width - offset;
          if (isNearRight) {
            target.x(target.x() + speed / stage.scaleX());
          }

          isNearTop = pos.y < offset;
          if (isNearTop) {
            target.y(target.y() - speed / stage.scaleY());
          }

          isNearBottom = pos.y > height - offset;
          if (isNearBottom) {
            target.y(target.y() + speed / stage.scaleY());
          }
        }

        this.getStageGridPlugin()?.renderGrid();

        let dx = 0;
        let dy = 0;

        if (isNearLeft) dx = speed;
        else if (isNearRight) dx = -speed;

        if (isNearTop) dy = speed;
        else if (isNearBottom) dy = -speed;

        if (dx || dy) {
          // a node is being dragged: lower the resolution, but keep hit testing
          this.edgePanMoving = true;
          beginStageMotion(stage, 'edge-pan', this.config.performance, {
            pauseHitTesting: false,
          });

          stage.x(stage.x() + dx);
          stage.y(stage.y() + dy);
        }

        this.getStageGridPlugin()?.renderGrid();
      }, duration);
    });

    stage.on('dragend', () => {
      this.cleanupEdgeMoveIntervals();
    });

    stage.container().style.touchAction = 'none';
    stage.container().style.userSelect = 'none';
    stage.container().style.setProperty('-webkit-user-drag', 'none');

    stage.getContent().addEventListener(
      'touchmove',
      function (e) {
        e.preventDefault();
      },
      { passive: false, signal: this.instance.getEventsController().signal }
    );
  }

  /**
   * Returns how the stage is drawn while it moves, so that other ways of moving
   * it behave like panning.
   *
   * @returns The performance configuration of the plugin.
   */
  getPerformanceConfig(): WeaveStagePanningPluginConfig['performance'] {
    return this.config.performance;
  }

  isPanning(): boolean {
    return this.panning;
  }

  getDistance(p1: Konva.Vector2d, p2: Konva.Vector2d): number {
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    return Math.hypot(dx, dy);
  }

  getTouchCenter(): { x: number; y: number } | null {
    const points = Array.from(this.pointers.values());
    if (points.length !== 2) return null;

    const [p1, p2] = points;
    return {
      x: (p1.x + p2.x) / 2,
      y: (p1.y + p2.y) / 2,
    };
  }

  getZoomPlugin() {
    const zoomPlugin =
      this.instance.getPlugin<WeaveStageZoomPlugin>('stageZoom');
    return zoomPlugin;
  }

  getContextMenuPlugin() {
    const contextMenuPlugin = this.instance.getPlugin<WeaveContextMenuPlugin>(
      WEAVE_CONTEXT_MENU_PLUGIN_KEY
    );
    return contextMenuPlugin;
  }

  getNodesSelectionPlugin() {
    const selectionPlugin = this.instance.getPlugin<WeaveNodesSelectionPlugin>(
      WEAVE_NODES_SELECTION_KEY
    );
    return selectionPlugin;
  }

  getStageGridPlugin() {
    const gridPlugin =
      this.instance.getPlugin<WeaveStageGridPlugin>('stageGrid');
    return gridPlugin;
  }

  getCurrentPointer() {
    return this.currentPointer;
  }

  cleanupEdgeMoveIntervals() {
    this.panEdgeTargets = {};
    clearInterval(this.stageScrollInterval);
    this.stageScrollInterval = undefined;

    if (this.edgePanMoving) {
      this.edgePanMoving = false;
      endStageMotion(this.instance.getStage(), 'edge-pan');
    }
  }

  enable(): void {
    this.enabled = true;
  }

  disable(): void {
    this.enabled = false;
  }
}
