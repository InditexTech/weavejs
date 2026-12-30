// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { v4 as uuidv4 } from 'uuid';
import { WeaveAction } from '@/actions/action';
import Konva from 'konva';
import { WeaveNodesSelectionPlugin } from '@/plugins/nodes-selection/nodes-selection';
import { SELECTION_TOOL_ACTION_NAME } from '../selection-tool/constants';
import type {
  WeaveMeasureToolActionState,
  WeaveMeasureToolDirection,
  WeaveMeasureToolTriggerParams,
  WeaveMeasureToolParams,
  WeaveMeasureToolProperties,
} from './types';
import {
  MEASURE_TOOL_ACTION_NAME,
  MEASURE_TOOL_STATE,
  WEAVE_MEASURE_TOOL_DEFAULT_CONFIG,
} from './constants';
import { mergeExceptArrays } from '@/utils/utils';
import type { WeaveStageZoomPluginOnZoomChangeEvent } from '@/plugins/stage-zoom/types';
import type { WeaveMeasureNode } from '@/nodes/measure/measure';
import { WeaveMeasureSnapSession } from '@/nodes/measure/snap-session';
import {
  distanceBetween,
  getMeasureBase,
  normalOf,
  signedDistance,
  type WeaveMeasureDirection,
} from '@/nodes/measure/geometry';

const PREVIEW_ID = 'measureToolPreview';

export class WeaveMeasureToolAction extends WeaveAction {
  private readonly config!: WeaveMeasureToolProperties;
  protected initialized: boolean = false;
  protected initialCursor: string | null = null;
  protected state!: WeaveMeasureToolActionState;
  protected measureId!: string | null;
  protected fromPoint!: Konva.Vector2d | null;
  protected toPoint!: Konva.Vector2d | null;
  protected direction!: WeaveMeasureToolDirection;
  protected pointer!: Konva.Vector2d | null;
  protected shiftPressed: boolean = false;
  protected bypassPressed: boolean = false;
  protected altPressed: boolean = false;
  /** Side away from the measured node, read on the second point. */
  protected outward: 1 | -1 | undefined;
  protected snapSession!: WeaveMeasureSnapSession | null;
  protected preview!: Konva.Group | null;
  protected crosshairCursor!: Konva.Group | null;
  protected firstPoint!: Konva.Circle | null;
  protected measureLine!: Konva.Line | null;
  protected cancelAction!: () => void;
  onPropsChange = undefined;
  onInit = undefined;

  constructor(params?: WeaveMeasureToolParams) {
    super();

    this.config = mergeExceptArrays(
      WEAVE_MEASURE_TOOL_DEFAULT_CONFIG,
      params?.config ?? {}
    );

    this.initialize();
  }

  initialize(): void {
    this.initialized = false;
    this.state = MEASURE_TOOL_STATE.IDLE;
    this.measureId = null;
    this.fromPoint = null;
    this.toPoint = null;
    this.pointer = null;
    this.shiftPressed = false;
    this.bypassPressed = false;
    this.altPressed = false;
    this.outward = undefined;
    this.snapSession = null;
    this.preview = null;
    this.crosshairCursor = null;
    this.firstPoint = null;
    this.measureLine = null;
    this.props = this.initProps();
  }

  getName(): string {
    return MEASURE_TOOL_ACTION_NAME;
  }

  initProps() {
    return {
      orientation: -1,
      separation: 0,
      unit: 'cm',
      unitPerPixel: 10,
    };
  }

  private setupEvents() {
    const stage = this.instance.getStage();

    const onModifier = (e: KeyboardEvent) => {
      if (
        !['Shift', 'Control', 'Meta', 'Alt'].includes(e.key) ||
        this.instance.getActiveAction() !== MEASURE_TOOL_ACTION_NAME ||
        this.state === MEASURE_TOOL_STATE.IDLE
      ) {
        return;
      }
      if (e.key === 'Alt') {
        // keeps the browser menu from taking the focus
        e.preventDefault();
      }
      this.shiftPressed = !!e.shiftKey;
      this.bypassPressed = !!(e.ctrlKey || e.metaKey);
      this.altPressed = !!e.altKey;
      this.refreshPreview();
    };

    window.addEventListener(
      'keydown',
      (e) => {
        if (
          e.code === 'Escape' &&
          this.instance.getActiveAction() === MEASURE_TOOL_ACTION_NAME
        ) {
          this.cancelAction();
          return;
        }
        onModifier(e);
      },
      { signal: this.instance.getEventsController().signal }
    );
    window.addEventListener('keyup', onModifier, {
      signal: this.instance.getEventsController().signal,
    });

    stage.on('pointermove', (e) => {
      if (this.state === MEASURE_TOOL_STATE.IDLE) return;

      this.readPointer(e);
      this.refreshPreview();
      this.setCursor();
    });

    stage.on('pointerclick', (e) => {
      if (this.state === MEASURE_TOOL_STATE.IDLE) {
        return;
      }

      this.readPointer(e);

      if (this.state === MEASURE_TOOL_STATE.SET_FROM) {
        this.handleSetFrom();
        return;
      }

      if (this.state === MEASURE_TOOL_STATE.SET_TO) {
        this.handleSetTo();
        return;
      }

      if (this.state === MEASURE_TOOL_STATE.SET_OFFSET) {
        this.createMeasure(this.getOffset());
      }
    });

    this.initialized = true;
  }

  private setState(state: WeaveMeasureToolActionState) {
    this.state = state;
  }

  private addMeasure() {
    const selectionPlugin =
      this.instance.getPlugin<WeaveNodesSelectionPlugin>('nodesSelection');
    if (selectionPlugin) {
      const tr = selectionPlugin.getTransformer();
      tr.hide();
    }

    this.instance.addEventListener<WeaveStageZoomPluginOnZoomChangeEvent>(
      'onZoomChange',
      () => {
        if (this.crosshairCursor) {
          const stage = this.instance.getStage();
          this.crosshairCursor.scale({
            x: 1 / stage.scaleX(),
            y: 1 / stage.scaleY(),
          });
        }
      }
    );

    this.buildCrosshairCursor();
    this.setCursor();
    this.setFocusStage();

    this.fromPoint = null;
    this.toPoint = null;
    this.pointer = null;
    this.shiftPressed = false;
    this.bypassPressed = false;
    this.altPressed = false;
    this.outward = undefined;

    const interaction = this.getNodeHandler()?.getInteractionConfig();
    this.snapSession = interaction
      ? new WeaveMeasureSnapSession(
          this.instance,
          interaction,
          undefined,
          this.config.style.stroke
        )
      : null;

    this.setState(MEASURE_TOOL_STATE.SET_FROM);
  }

  private buildCrosshairCursor(): void {
    const stage = this.instance.getStage();
    const { mousePoint } = this.instance.getMousePointer();

    this.crosshairCursor = new Konva.Group({
      x: mousePoint?.x,
      y: mousePoint?.y,
      scale: { x: 1 / stage.scaleX(), y: 1 / stage.scaleY() },
      listening: false,
      draggable: false,
    });

    const crosshairSize = 60;

    const lineH = new Konva.Line({
      points: [0, 0, crosshairSize, 0],
      x: -1 * (crosshairSize / 2),
      y: 0,
      stroke: this.config.style.stroke,
      strokeWidth: 1,
    });

    const lineV = new Konva.Line({
      points: [0, 0, 0, crosshairSize],
      x: 0,
      y: (-1 * crosshairSize) / 2,
      stroke: this.config.style.stroke,
      strokeWidth: 1,
    });

    this.crosshairCursor.add(lineH);
    this.crosshairCursor.add(lineV);

    this.instance.getStage().on('pointermove.measureTool', () => {
      const pos = this.instance.getStage().getRelativePointerPosition();
      if (this.crosshairCursor && pos) {
        this.crosshairCursor.position(pos);
        this.crosshairCursor.moveToTop();
      }
    });

    this.instance.getUtilityLayer()?.add(this.crosshairCursor);
  }

  private getNodeHandler() {
    return this.instance.getNodeHandler<WeaveMeasureNode>('measure');
  }

  private readPointer(e?: Konva.KonvaEventObject<PointerEvent>): void {
    this.pointer = this.instance.getStage().getRelativePointerPosition();
    if (e?.evt) {
      this.shiftPressed = !!e.evt.shiftKey;
      this.bypassPressed = !!(e.evt.ctrlKey || e.evt.metaKey);
      this.altPressed = !!e.evt.altKey;
    }
  }

  private resolvePoint(): Konva.Vector2d {
    const pointer = this.pointer ?? { x: 0, y: 0 };
    const locking = this.state === MEASURE_TOOL_STATE.SET_TO;

    return (
      this.snapSession?.resolve(pointer, {
        anchor: locking ? this.fromPoint ?? undefined : undefined,
        shift: this.shiftPressed,
        bypass: this.bypassPressed,
      }) ?? pointer
    );
  }

  private refreshPreview(): void {
    if (!this.pointer) {
      return;
    }

    if (this.state === MEASURE_TOOL_STATE.SET_OFFSET) {
      this.updatePreview();
      return;
    }

    if (
      this.state !== MEASURE_TOOL_STATE.SET_FROM &&
      this.state !== MEASURE_TOOL_STATE.SET_TO
    ) {
      return;
    }

    const point = this.resolvePoint();

    if (this.state === MEASURE_TOOL_STATE.SET_TO && this.measureLine) {
      const stage = this.instance.getStage();
      this.measureLine.points([
        0,
        0,
        (point.x - this.measureLine.x()) * stage.scaleX(),
        (point.y - this.measureLine.y()) * stage.scaleY(),
      ]);
      this.previewSecondPoint(point);
    }
  }

  private getFixedAxis(): WeaveMeasureDirection | undefined {
    return this.direction === 'horizontal' || this.direction === 'vertical'
      ? this.direction
      : undefined;
  }

  /** Whether two points are apart enough to be measured. */
  private canMeasure(from: Konva.Vector2d, to: Konva.Vector2d): boolean {
    const [a, b] = getMeasureBase(from, to, 1, this.getFixedAxis());
    return distanceBetween(a, b) * this.instance.getStage().scaleX() >= 1;
  }

  /** Shows a linear measure as it would be created on `to`. */
  private previewSecondPoint(to: Konva.Vector2d): void {
    if (this.config.mode === 'three-click' || this.direction === 'aligned') {
      return;
    }

    const from = this.fromPoint!;
    const visible = this.canMeasure(from, to);
    if (visible) {
      this.outward = this.snapSession?.getOutwardOrientation(from, to);
      this.showPreview(to, this.getDefaultPlacement(from, to));
    }
    this.preview?.visible(visible);
    this.measureLine?.visible(!visible);
  }

  private handleSetFrom() {
    const stage = this.instance.getStage();
    const point = this.resolvePoint();

    this.fromPoint = point;

    this.firstPoint = new Konva.Circle({
      x: point.x,
      y: point.y,
      radius: 6,
      fill: '#FFFFFF',
      stroke: '#000000',
      scale: { x: 1 / stage.scaleX(), y: 1 / stage.scaleY() },
      strokeWidth: 1,
      listening: false,
      draggable: false,
    });

    this.measureLine = new Konva.Line({
      x: point.x,
      y: point.y,
      points: [0, 0],
      scale: { x: 1 / stage.scaleX(), y: 1 / stage.scaleY() },
      stroke: this.config.style.stroke,
      dashed: [4, 4],
      strokeWidth: 1,
      listening: false,
      draggable: false,
    });

    this.instance.getUtilityLayer()?.add(this.firstPoint);
    this.instance.getUtilityLayer()?.add(this.measureLine);

    this.firstPoint.moveToTop();
    this.measureLine.moveToBottom();

    this.setState(MEASURE_TOOL_STATE.SET_TO);
  }

  private handleSetTo() {
    if (!this.fromPoint) {
      return;
    }

    const point = this.resolvePoint();

    // wait for a second point that leaves something to measure
    if (!this.canMeasure(this.fromPoint, point)) {
      return;
    }

    this.toPoint = point;
    this.outward = this.snapSession?.getOutwardOrientation(
      this.fromPoint,
      point
    );

    if (this.config.mode !== 'three-click') {
      this.createMeasure(this.getDefaultPlacement(this.fromPoint, point));
      return;
    }

    this.snapSession?.clear();
    this.firstPoint?.destroy();
    this.measureLine?.destroy();
    this.firstPoint = null;
    this.measureLine = null;
    this.setState(MEASURE_TOOL_STATE.SET_OFFSET);
    this.updatePreview();
  }

  /** A linear axis along which the two points do not coincide. */
  private getAxis(
    from: Konva.Vector2d,
    to: Konva.Vector2d,
    preferred: WeaveMeasureDirection
  ): WeaveMeasureDirection {
    const scale = this.instance.getStage().scaleX();
    if (Math.abs(to.x - from.x) * scale < 1) return 'vertical';
    if (Math.abs(to.y - from.y) * scale < 1) return 'horizontal';
    return preferred;
  }

  /** The longer side, or the other one while `Alt` is held. */
  private getSuggestedAxis(
    from: Konva.Vector2d,
    to: Konva.Vector2d
  ): WeaveMeasureDirection {
    const wider = Math.abs(to.x - from.x) >= Math.abs(to.y - from.y);
    return this.getAxis(
      from,
      to,
      wider !== this.altPressed ? 'horizontal' : 'vertical'
    );
  }

  /** Placement of a measure that is not placed with the pointer. */
  private getDefaultPlacement(
    from: Konva.Vector2d,
    to: Konva.Vector2d,
    axis?: WeaveMeasureDirection
  ): {
    separation: number;
    orientation: number;
    direction?: WeaveMeasureDirection;
  } {
    const { separation } = this.config;
    const outward = this.outward;

    if (this.direction === 'aligned') {
      return { separation, orientation: outward ?? -1 };
    }

    const direction =
      axis ?? this.getFixedAxis() ?? this.getSuggestedAxis(from, to);
    const normal = normalOf(...getMeasureBase(from, to, 1, direction));
    // away from the measured node, else above or left of the points
    const side = outward ? normalOf(from, to) : { x: -1, y: -1 };
    const dot = (side.x * normal.x + side.y * normal.y) * (outward ?? 1);

    return { separation, orientation: dot > 0 ? 1 : -1, direction };
  }

  /** Where the measure line goes: through the pointer, on its side. */
  private getOffset(): {
    separation: number;
    orientation: number;
    direction?: WeaveMeasureDirection;
  } {
    const from = this.fromPoint!;
    const to = this.toPoint!;
    const pointer = this.pointer ?? from;

    let direction = this.getFixedAxis();
    if (this.direction === 'linear') {
      // above or below the points measures the width, beside them the height
      const outside = (axis: 'x' | 'y') =>
        Math.max(
          Math.min(from[axis], to[axis]) - pointer[axis],
          pointer[axis] - Math.max(from[axis], to[axis]),
          0
        );
      direction = this.getAxis(
        from,
        to,
        outside('y') >= outside('x') ? 'horizontal' : 'vertical'
      );
    }

    const [a, b] = getMeasureBase(from, to, 1, direction);
    const orientation = signedDistance(a, b, pointer) > 0 ? 1 : -1;
    const base = getMeasureBase(from, to, orientation, direction);
    let separation = Math.max(
      0,
      signedDistance(...base, pointer) * orientation
    );

    const step =
      this.getNodeHandler()?.getInteractionConfig().separationStep ?? 0;
    if (this.shiftPressed && step > 0) {
      separation = Math.round(separation / step) * step;
    }

    // on the measured segment the pointer is on neither side of it
    if (separation * this.instance.getStage().scaleX() < 1) {
      return {
        ...this.getDefaultPlacement(from, to, direction),
        separation: 0,
      };
    }

    return { separation, orientation, direction };
  }

  private updatePreview(): void {
    if (!this.fromPoint || !this.toPoint) {
      return;
    }
    this.showPreview(this.toPoint, this.getOffset());
  }

  private showPreview(
    toPoint: Konva.Vector2d,
    placement: {
      separation: number;
      orientation: number;
      direction?: WeaveMeasureDirection;
    }
  ): void {
    const nodeHandler = this.getNodeHandler();
    if (!nodeHandler) {
      return;
    }

    const props = {
      ...this.props,
      ...placement,
      id: PREVIEW_ID,
      fromPoint: this.fromPoint,
      toPoint,
    };

    if (this.preview) {
      nodeHandler.updatePreview(this.preview, props);
      return;
    }

    this.preview = nodeHandler.createPreview(props);
    this.instance.getUtilityLayer()?.add(this.preview);
  }

  private createMeasure(offset: {
    separation: number;
    orientation: number;
    direction?: WeaveMeasureDirection;
  }): void {
    const nodeHandler = this.getNodeHandler();
    if (!nodeHandler || !this.fromPoint || !this.toPoint) {
      return;
    }

    const stage = this.instance.getStage();
    const measureId = uuidv4();
    this.measureId = measureId;

    const props = {
      ...this.props,
      ...offset,
      id: measureId,
      fromPoint: this.fromPoint,
      toPoint: this.toPoint,
    };

    const container = nodeHandler.findContainer(props);
    const mainLayer = this.instance.getMainLayer();
    const toContainer =
      container && container.id() !== mainLayer?.id()
        ? container.getAbsoluteTransform(stage).copy().invert()
        : undefined;

    const node = nodeHandler.create(measureId, {
      ...props,
      x: 0,
      y: 0,
      fromPoint: toContainer?.point(this.fromPoint) ?? this.fromPoint,
      toPoint: toContainer?.point(this.toPoint) ?? this.toPoint,
      draggable: true,
    });

    const onRendered = (child: Konva.Node) => {
      if (child.getAttrs().id !== measureId) {
        return;
      }
      this.instance.removeEventListener('onNodeRenderedAdded', onRendered);
      this.cancelAction();
    };
    this.instance.addEventListener('onNodeRenderedAdded', onRendered);

    this.setState(MEASURE_TOOL_STATE.FINISHED);
    this.instance.addNode(
      node,
      toContainer ? container?.id() ?? 'mainLayer' : 'mainLayer'
    );
  }

  trigger(
    cancelAction: () => void,
    params?: WeaveMeasureToolTriggerParams
  ): void {
    if (!this.instance) {
      throw new Error('Instance not defined');
    }

    if (!this.initialized) {
      this.setupEvents();
    }

    this.cancelAction = cancelAction;

    const selectionPlugin =
      this.instance.getPlugin<WeaveNodesSelectionPlugin>('nodesSelection');
    if (selectionPlugin) {
      selectionPlugin.setSelectedNodes([]);
    }

    this.props = this.initProps();
    this.direction = params?.direction ?? this.config.direction;
    this.addMeasure();
  }

  cleanup(): void {
    const stage = this.instance.getStage();

    stage.container().style.cursor = 'default';

    this.instance.getStage().off('pointermove.measureTool');

    const selectionPlugin =
      this.instance.getPlugin<WeaveNodesSelectionPlugin>('nodesSelection');
    if (selectionPlugin) {
      const node = stage.findOne(`#${this.measureId}`);
      if (node) {
        selectionPlugin.setSelectedNodes([node]);
      }
      this.instance.triggerAction(SELECTION_TOOL_ACTION_NAME);
    }

    this.snapSession?.clear();
    this.preview?.destroy();

    if (this.crosshairCursor) {
      this.crosshairCursor.destroy();
    }
    if (this.firstPoint) {
      this.firstPoint.destroy();
    }
    if (this.measureLine) {
      this.measureLine.destroy();
    }

    this.initialCursor = null;
    this.measureId = null;
    this.snapSession = null;
    this.preview = null;
    this.fromPoint = null;
    this.toPoint = null;
    this.pointer = null;
    this.firstPoint = null;
    this.measureLine = null;
    this.setState(MEASURE_TOOL_STATE.IDLE);
  }

  private setCursor() {
    const stage = this.instance.getStage();
    stage.container().style.cursor = 'none';
  }

  private setFocusStage() {
    const stage = this.instance.getStage();
    stage.container().tabIndex = 1;
    stage.container().blur();
    stage.container().focus();
  }
}
