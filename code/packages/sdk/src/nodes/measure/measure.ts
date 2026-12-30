// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import Konva from 'konva';
import {
  type WeaveElementAttributes,
  type WeaveElementInstance,
} from '@inditextech/weave-types';
import { WeaveNode } from '../node';
import {
  WEAVE_MEASURE_NODE_DEFAULT_CONFIG,
  WEAVE_MEASURE_NODE_TYPE,
} from './constants';
import type { WeaveNodesSelectionPluginOnNodesChangeEvent } from '@/plugins/nodes-selection/types';
import type { WeaveNodesSelectionPlugin } from '@/plugins/nodes-selection/nodes-selection';
import type { WeaveStageZoomPluginOnZoomChangeEvent } from '@/plugins/stage-zoom/types';
import type { Vector2d } from 'konva/lib/types';
import type {
  WeaveMeasureNodeParams,
  WeaveMeasureNodeProperties,
  WeaveMeasureInteractionConfig,
  WeaveMeasureEndType,
} from './types';
import { mergeExceptArrays } from '@/utils/utils';
import { WEAVE_NODE_CHANGE_TYPE } from '@inditextech/weave-types';
import {
  distanceBetween,
  getMeasureBase,
  getMeasureBoundsPoints,
  getMeasureLayout,
  measureAngle,
  midPoint,
  normalOf,
  offsetPoint,
  signedDistance,
  type MeasureLayoutParams,
} from './geometry';
import { WeaveMeasureSnapSession } from './snap-session';

// the size of the side handles of a selected shape
const SEPARATION_HANDLE_SIZE = { width: 32, height: 8 };

type DragModifiers = { shift: boolean; bypass: boolean };

export class WeaveMeasureNode extends WeaveNode {
  private readonly config: WeaveMeasureNodeProperties;
  protected nodeType: string = WEAVE_MEASURE_NODE_TYPE;
  protected handlePointCircleRadius: number = 6;
  initialize = undefined;

  constructor(params?: Partial<WeaveMeasureNodeParams>) {
    super();

    this.config = mergeExceptArrays(
      WEAVE_MEASURE_NODE_DEFAULT_CONFIG,
      params?.config ?? {}
    );
  }

  onRender(props: WeaveElementAttributes): WeaveElementInstance {
    const measure = this.buildMeasureGroup(props);

    this.setupDefaultNodeAugmentation(measure);

    measure.getTransformerProperties = function () {
      return {
        resizeEnabled: false,
        rotateEnabled: false,
        borderEnabled: false,
      };
    };

    this.setNodeInstanceListener<WeaveStageZoomPluginOnZoomChangeEvent>(
      measure,
      'onZoomChange',
      () => {
        const selectionPlugin =
          this.instance.getPlugin<WeaveNodesSelectionPlugin>('nodesSelection');
        if (selectionPlugin) {
          const selectedNodes = selectionPlugin.getSelectedNodes();
          if (
            selectedNodes.length === 1 &&
            selectedNodes[0].getAttrs().id === measure.getAttrs().id
          ) {
            this.updateSelectionHandlers(measure);
          }
        }
      }
    );

    this.setNodeInstanceListener<WeaveNodesSelectionPluginOnNodesChangeEvent>(
      measure,
      'onNodesChange',
      () => {
        let isSelected = false;

        const selectionPlugin =
          this.instance.getPlugin<WeaveNodesSelectionPlugin>('nodesSelection');
        if (selectionPlugin) {
          const selectedNodes = selectionPlugin.getSelectedNodes();
          if (
            selectedNodes.length === 1 &&
            selectedNodes[0].getAttrs().id === measure.getAttrs().id
          ) {
            isSelected = true;
            this.createSelectionHandlers(measure);
            this.updateSelectionHandlers(measure);
          }
        }

        if (!isSelected) {
          this.destroySelectionHandlers(measure);
        }
      },
      'measure:onNodesChange'
    );

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    this.setNodeInstanceListener<any>(
      measure,
      'onMeasureReferenceChange',
      ({ unit, unitPerPixel }: { unit: string; unitPerPixel: number }) => {
        measure.setAttrs({
          unit,
          unitPerPixel,
        });
        this.instance.updateNode(
          this.serialize(measure as WeaveElementInstance)
        );
      }
    );

    measure.canBeHovered = function () {
      return false;
    };

    measure.allowedAnchors = function () {
      return [];
    };

    this.setupDefaultNodeEvents(measure);

    measure.getNodeAnchors = function () {
      return [];
    };

    measure.getSnapPoints = function () {
      const transform = this.getAbsoluteTransform(this.getStage() ?? undefined);
      const { fromPoint, toPoint } = this.getAttrs();
      return [transform.point(fromPoint), transform.point(toPoint)];
    };

    return measure;
  }

  /** Settings of how measure points and separation behave under the pointer. */
  getInteractionConfig(): WeaveMeasureInteractionConfig {
    return this.config.interaction;
  }

  /**
   * Builds the shapes of a measure without any behavior, to preview one that is
   * not on the canvas yet. Apply new values with {@link updatePreview}.
   *
   * @param props - The measure props.
   * @returns The group with the shapes.
   */
  createPreview(props: WeaveElementAttributes): Konva.Group {
    const preview = this.buildMeasureGroup(props);
    preview.setAttrs({ name: '', listening: false });
    return preview;
  }

  updatePreview(preview: Konva.Group, props: WeaveElementAttributes): void {
    preview.setAttrs(props);
    this.applyLayout(preview, preview.getAttrs());
  }

  private buildMeasureGroup(props: WeaveElementAttributes): Konva.Group {
    const measure = new Konva.Group({
      ...props,
      name: 'node',
      draggable: false,
    });
    const {
      measureLine,
      separationLine,
      label,
      text: textConfig,
    } = this.config.style;

    const shared = (name: string) => ({
      id: `${name}-${props.id}`,
      nodeId: props.id,
      nodeType: WEAVE_MEASURE_NODE_TYPE,
    });
    const extensionLine = (name: string) =>
      new Konva.Line({
        ...shared(name),
        stroke: separationLine.stroke,
        strokeWidth: separationLine.strokeWidth,
        dash: separationLine.dash,
      });
    const { type: endType, size: endSize, fill: endFill } = this.getEndStyle();
    const end = (name: string) => {
      if (endType === 'dot') {
        return new Konva.Circle({
          ...shared(name),
          radius: endSize,
          fill: endFill,
        });
      }
      if (endType === 'arrow') {
        return new Konva.Line({
          ...shared(name),
          points: [0, 0, endSize, -endSize / 3, endSize, endSize / 3],
          closed: true,
          fill: endFill,
        });
      }
      return new Konva.Line({
        ...shared(name),
        points: [0, -endSize / 2, 0, endSize / 2],
        stroke: endFill,
        strokeWidth: measureLine.strokeWidth,
      });
    };
    const line = (name: string) =>
      new Konva.Line({
        ...shared(name),
        dash: measureLine.dash,
        stroke: measureLine.stroke,
        strokeWidth: measureLine.strokeWidth,
      });

    measure.add(
      extensionLine('linePerpFrom'),
      extensionLine('linePerpTo'),
      end('fromCircle'),
      end('toCircle'),
      new Konva.Text({
        ...shared('measureText'),
        fontFamily: textConfig.fontFamily,
        fontSize: textConfig.fontSize,
        verticalAlign: 'middle',
        align: 'center',
        fill: textConfig.fill,
      }),
      line('lineLeft'),
      line('lineRight')
    );

    if (label.enabled) {
      const fill = label.fill ?? measureLine.stroke;
      const box = new Konva.Rect({
        ...shared('measureLabel'),
        fill,
        stroke: label.stroke ?? fill,
        strokeWidth: label.strokeWidth,
        cornerRadius: label.cornerRadius,
      });
      measure.add(box);
      // above the lines, below the text
      measure.findOne(`#measureText-${props.id}`)!.moveToTop();
    }

    this.applyLayout(measure, props);

    return measure;
  }

  private formatText(props: WeaveElementAttributes): string {
    const unit = props.unit ?? 'cms';
    const unitPerPixel = props.unitPerPixel ?? 100;
    const distance = distanceBetween(...this.getBase(props));
    return `${(distance / unitPerPixel).toFixed(2)} ${unit}`;
  }

  private getBase(props: WeaveElementAttributes): [Vector2d, Vector2d] {
    return getMeasureBase(
      props.fromPoint as Vector2d,
      props.toPoint as Vector2d,
      props.orientation ?? -1,
      props.direction
    );
  }

  private getEndStyle(): {
    type: WeaveMeasureEndType;
    size: number;
    fill: string;
  } {
    const { ends, intersectionCircle } = this.config.style;
    const defaultSizes = {
      tick: 9,
      arrow: 8,
      dot: intersectionCircle.radius,
    };
    return {
      type: ends.type,
      size: ends.size ?? defaultSizes[ends.type],
      fill: ends.fill ?? intersectionCircle.fill,
    };
  }

  /** Size of the text together with its box. */
  private getTextBoxSize(textSize: { width: number; height: number }): {
    width: number;
    height: number;
  } {
    const { enabled, paddingX, paddingY } = this.config.style.label;
    return enabled
      ? {
          width: textSize.width + paddingX * 2,
          height: textSize.height + paddingY * 2,
        }
      : { width: textSize.width, height: textSize.height };
  }

  private getLayoutParams(
    props: WeaveElementAttributes,
    textSize: { width: number; height: number }
  ): MeasureLayoutParams {
    return {
      from: props.fromPoint as Vector2d,
      to: props.toPoint as Vector2d,
      separation: props.separation ?? 100,
      orientation: props.orientation ?? -1,
      textSize: this.getTextBoxSize(textSize),
      separationPadding: this.config.style.separationLine.padding,
      // a box covers the line by itself, it needs no extra gap
      textPadding:
        this.config.style.label.enabled &&
        this.config.style.text.position === 'inline'
          ? 0
          : this.config.style.text.padding,
      extensionGap: this.config.style.separationLine.gap,
      textPosition: this.config.style.text.position,
      direction: props.direction,
    };
  }

  private applyLayout(
    measure: Konva.Group,
    props: WeaveElementAttributes
  ): void {
    const find = <T extends Konva.Node>(name: string) =>
      measure.findOne(`#${name}-${props.id}`) as T | undefined;

    const measureText = find<Konva.Text>('measureText')!;
    const text = this.formatText(props);
    const textSize = measureText.measureSize(text);
    const layout = getMeasureLayout(this.getLayoutParams(props, textSize));
    const { fromBase: from, toBase: to } = layout;
    const segment = (a: Vector2d, b: Vector2d) => [a.x, a.y, b.x, b.y];

    find<Konva.Line>('linePerpFrom')?.points(
      segment(layout.fromStart, layout.fromTip)
    );
    find<Konva.Line>('linePerpTo')?.points(
      segment(layout.toStart, layout.toTip)
    );
    // ticks and arrows follow the line, from the first point to the second
    const heading = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
    for (const [name, position, rotation] of [
      ['fromCircle', layout.fromDot, heading],
      ['toCircle', layout.toDot, heading + 180],
    ] as const) {
      find<Konva.Shape>(name)?.position(position);
      find<Konva.Shape>(name)?.rotation(rotation);
    }
    const { type: endType, size: endSize } = this.getEndStyle();
    if (endType === 'tick') {
      // the second end is turned around, so its outer side is the opposite one
      const outer = ((props.orientation ?? -1) * endSize) / 2;
      for (const [name, side] of [
        ['fromCircle', outer],
        ['toCircle', -outer],
      ] as const) {
        find<Konva.Line>(name)?.points([
          0,
          layout.tight ? 0 : -Math.abs(side),
          0,
          layout.tight ? side : Math.abs(side),
        ]);
      }
    }
    find<Konva.Line>('lineLeft')?.points(
      segment(layout.fromDot, layout.leftEnd)
    );
    find<Konva.Line>('lineRight')?.points(
      segment(layout.rightEnd, layout.toDot)
    );

    measureText.text(text);
    measureText.rotation(layout.angle);
    measureText.position(layout.text);
    measureText.offsetX(textSize.width / 2);
    measureText.offsetY(textSize.height / 2);

    const box = this.getTextBoxSize(textSize);
    find<Konva.Rect>('measureLabel')?.setAttrs({
      ...layout.text,
      rotation: layout.angle,
      width: box.width,
      height: box.height,
      offsetX: box.width / 2,
      offsetY: box.height / 2,
    });
  }

  /** Colors a measure as selected, or back as configured. */
  private paintSelection(node: Konva.Group, selected: boolean): void {
    const { measureLine, separationLine, label, text, selection } =
      this.config.style;
    const color = selected ? selection.color : undefined;
    const { type: endType, fill: endFill } = this.getEndStyle();
    const labelFill = color ?? label.fill ?? measureLine.stroke;
    const set = (name: string, attrs: Konva.NodeConfig) =>
      node.findOne(`#${name}-${node.getAttrs().id}`)?.setAttrs(attrs);

    for (const name of ['linePerpFrom', 'linePerpTo']) {
      set(name, { stroke: color ?? separationLine.stroke });
    }
    for (const name of ['lineLeft', 'lineRight']) {
      set(name, { stroke: color ?? measureLine.stroke });
    }
    for (const name of ['fromCircle', 'toCircle']) {
      set(name, { [endType === 'tick' ? 'stroke' : 'fill']: color ?? endFill });
    }
    set('measureLabel', {
      fill: labelFill,
      stroke: color ?? label.stroke ?? labelFill,
    });
    set('measureText', {
      fill: label.enabled ? text.fill : color ?? text.fill,
    });
  }

  /** Captures show a selected measure as any other. */
  prepareForCapture(node: Konva.Node): (() => void) | void {
    // the inner shapes of a measure share its node type
    if (!(node instanceof Konva.Group)) {
      return;
    }
    const measure = node;
    const id = measure.getAttrs().id;
    const handles = ['moveFromCircle', 'moveToCircle', 'moveSeparationRect']
      .map((name) => measure.findOne(`#${name}-${id}`))
      .filter((handle): handle is Konva.Node => !!handle?.visible());
    if (handles.length === 0) {
      return;
    }
    handles.forEach((handle) => handle.visible(false));
    this.paintSelection(measure, false);
    return () => {
      handles.forEach((handle) => handle.visible(true));
      this.paintSelection(measure, true);
    };
  }

  private getSeparationHandle(node: Konva.Group) {
    const measureText = node.findOne(
      `#measureText-${node.getAttrs().id}`
    ) as Konva.Text;
    const textSize = measureText.measureSize(measureText.text());
    const params = this.getLayoutParams(node.getAttrs(), textSize);
    const { height } = this.getTextBoxSize(textSize);
    const layout = getMeasureLayout(params);
    const { textFits, angle, fromBase, toBase } = layout;
    const scale = this.instance.getStage().scaleX();

    // on the measure line, when the part beside the text has room for it
    const besideText =
      (distanceBetween(layout.fromDot, layout.toDot) -
        this.getTextBoxSize(textSize).width) /
      2;
    const handleWidth = SEPARATION_HANDLE_SIZE.width;
    if (textFits && besideText * scale >= handleWidth * 1.5) {
      const share = besideText / 2 / distanceBetween(fromBase, toBase);
      return {
        position: {
          x: layout.fromDot.x + (layout.toDot.x - layout.fromDot.x) * share,
          y: layout.fromDot.y + (layout.toDot.y - layout.fromDot.y) * share,
        },
        angle,
        offset: 0,
      };
    }

    const multiplier = textFits
      ? this.config.style.handler.spaceSeparationMultiplier
      : this.config.style.handler.noSpaceSeparationMultiplier;
    /** Distance of the handle beyond the measure line. */
    const offset = multiplier * height;
    const position = offsetPoint(
      midPoint(fromBase, toBase),
      normalOf(fromBase, toBase),
      (params.separation + offset) * params.orientation
    );

    return { position, angle, offset };
  }

  private createSelectionHandlers(node: Konva.Group) {
    const props = node.getAttrs();

    const fromPoint = props.fromPoint as { x: number; y: number };
    const toPoint = props.toPoint as { x: number; y: number };

    const names = [
      'moveToCircle',
      'crosshairFrom',
      'moveFromCircle',
      'crosshairTo',
      'moveSeparationRect',
    ];
    if (names.every((name) => node.findOne(`#${name}-${props.id}`))) {
      return;
    }

    const angle = measureAngle(...this.getBase(props));
    const { selection } = this.config.style;
    this.paintSelection(node, true);

    const endpointHandle = (name: string, point: Vector2d) =>
      new Konva.Circle({
        id: `${name}-${props.id}`,
        ownsDrag: true,
        edgeDistanceDisableOnDrag: true,
        edgeSnappingDisableOnDrag: true,
        x: point.x,
        y: point.y,
        radius: this.handlePointCircleRadius,
        fill: selection.handleFill,
        stroke: selection.handleStroke,
        strokeWidth: selection.handleStrokeWidth,
        draggable: true,
      });

    const moveFromCircle = endpointHandle('moveFromCircle', fromPoint);
    const moveToCircle = endpointHandle('moveToCircle', toPoint);
    const crosshairFrom = this.buildCrosshair(
      'crosshairFrom',
      node,
      fromPoint,
      angle
    );
    const crosshairTo = this.buildCrosshair(
      'crosshairTo',
      node,
      toPoint,
      angle
    );

    const moveSeparationRect = new Konva.Rect({
      id: `moveSeparationRect-${props.id}`,
      ownsDrag: true,
      edgeDistanceDisableOnDrag: true,
      edgeSnappingDisableOnDrag: true,
      ...this.getSeparationHandle(node).position,
      ...SEPARATION_HANDLE_SIZE,
      offsetX: SEPARATION_HANDLE_SIZE.width / 2,
      offsetY: SEPARATION_HANDLE_SIZE.height / 2,
      cornerRadius: SEPARATION_HANDLE_SIZE.height / 2,
      rotation: angle,
      fill: selection.handleFill,
      stroke: selection.handleStroke,
      strokeWidth: selection.handleStrokeWidth,
      draggable: true,
    });

    node.add(moveFromCircle);
    node.add(crosshairFrom);
    node.add(moveToCircle);
    node.add(crosshairTo);
    node.add(moveSeparationRect);
    moveFromCircle.moveToTop();
    crosshairFrom.moveToBottom();
    moveToCircle.moveToTop();
    crosshairTo.moveToBottom();
    moveSeparationRect.moveToTop();

    const handles = [moveFromCircle, moveToCircle, moveSeparationRect];
    this.setupEndpointDrag(
      node,
      moveFromCircle,
      crosshairFrom,
      'fromPoint',
      handles
    );
    this.setupEndpointDrag(node, moveToCircle, crosshairTo, 'toPoint', handles);
    this.setupSeparationDrag(node, moveSeparationRect);
  }

  /** Runs `apply` again when a modifier is pressed or released mid-drag. */
  private watchModifiers(
    modifiers: DragModifiers,
    apply: () => void
  ): () => void {
    const controller = new AbortController();
    const onKey = (event: KeyboardEvent) => {
      if (!['Shift', 'Control', 'Meta'].includes(event.key)) {
        return;
      }
      modifiers.shift = !!event.shiftKey;
      modifiers.bypass = !!(event.ctrlKey || event.metaKey);
      apply();
    };
    if (typeof window !== 'undefined') {
      window.addEventListener?.('keydown', onKey, {
        signal: controller.signal,
      });
      window.addEventListener?.('keyup', onKey, { signal: controller.signal });
    }
    return () => controller.abort();
  }

  private setupEndpointDrag(
    node: Konva.Group,
    handle: Konva.Circle,
    crosshair: Konva.Group,
    pointName: 'fromPoint' | 'toPoint',
    handles: Konva.Node[]
  ) {
    const otherName = pointName === 'fromPoint' ? 'toPoint' : 'fromPoint';
    const modifiers: DragModifiers = { shift: false, bypass: false };
    let original: Vector2d | undefined;
    let pointer: Vector2d | undefined;
    let session: WeaveMeasureSnapSession | undefined;
    let unwatch: (() => void) | undefined;

    const toStage = () =>
      node.getAbsoluteTransform(this.instance.getStage()).copy();

    const snap = () => {
      session ??= new WeaveMeasureSnapSession(
        this.instance,
        this.config.interaction,
        node.id()
      );
      return session;
    };

    // returns false when the point would fall on the other one
    const apply = (): boolean => {
      if (!pointer) {
        return false;
      }
      const transform = toStage();
      const anchor = transform.point(node.getAttrs()[otherName]);
      const point = snap().resolve(pointer, { anchor, ...modifiers });
      const scale = this.instance.getStage().scaleX();
      const [a, b] = getMeasureBase(
        point,
        anchor,
        -1,
        node.getAttrs().direction
      );
      if (distanceBetween(a, b) * scale < 1) {
        return false;
      }
      const local = transform.invert().point(point);
      handle.position(local);
      node.setAttrs({ [pointName]: { x: local.x, y: local.y } });
      this.onUpdate(
        node as WeaveElementInstance,
        this.serialize(node as WeaveElementInstance).props
      );
      return true;
    };

    const read = (e: Konva.KonvaEventObject<DragEvent>) => {
      modifiers.shift = !!e.evt?.shiftKey;
      modifiers.bypass = !!(e.evt?.ctrlKey || e.evt?.metaKey);
      pointer = toStage().point(handle.position());
    };

    const finish = () => {
      unwatch?.();
      unwatch = undefined;
      session?.clear();
      session = undefined;
      pointer = undefined;
    };

    handle.on('dragstart', (e) => {
      e.cancelBubble = true;

      original = { ...node.getAttrs()[pointName] };
      handles.forEach((h) => h.visible(false));
      crosshair.visible(true);
      unwatch = this.watchModifiers(modifiers, apply);
    });

    handle.on('dragmove', (e) => {
      e.cancelBubble = true;

      read(e as Konva.KonvaEventObject<DragEvent>);
      apply();
    });

    handle.on('dragend', (e) => {
      e.cancelBubble = true;

      handles.forEach((h) => h.visible(true));
      crosshair.visible(false);

      read(e as Konva.KonvaEventObject<DragEvent>);
      const applied = apply();
      finish();

      if (!applied && original) {
        handle.position(original);
        node.setAttrs({ [pointName]: original });
        this.onUpdate(
          node as WeaveElementInstance,
          this.serialize(node as WeaveElementInstance).props
        );
      }

      this.commitEdit(node);
    });

    handle.on('destroy', finish);
  }

  private setupSeparationDrag(node: Konva.Group, handle: Konva.Rect) {
    const modifiers: DragModifiers = { shift: false, bypass: false };
    let pointer: Vector2d | undefined;
    let unwatch: (() => void) | undefined;

    const apply = () => {
      if (!pointer) {
        return;
      }
      const { orientation = -1 } = node.getAttrs();
      const [fromBase, toBase] = this.getBase(node.getAttrs());
      const { offset } = this.getSeparationHandle(node);
      // the measure line stays on its side of the measured points
      let separation = Math.max(
        0,
        signedDistance(fromBase, toBase, pointer) * orientation - offset
      );
      if (modifiers.shift) {
        const step = this.config.interaction.separationStep;
        separation = Math.round(separation / step) * step;
      }
      node.setAttrs({ separation });
      this.onUpdate(
        node as WeaveElementInstance,
        this.serialize(node as WeaveElementInstance).props
      );
    };

    const read = (e: Konva.KonvaEventObject<DragEvent>) => {
      modifiers.shift = !!e.evt?.shiftKey;
      pointer = { ...handle.position() };
    };

    handle.on('dragstart', (e) => {
      e.cancelBubble = true;

      unwatch = this.watchModifiers(modifiers, apply);
    });

    handle.on('dragmove', (e) => {
      e.cancelBubble = true;

      read(e as Konva.KonvaEventObject<DragEvent>);
      apply();
    });

    handle.on('dragend', (e) => {
      e.cancelBubble = true;

      read(e as Konva.KonvaEventObject<DragEvent>);
      apply();
      unwatch?.();
      unwatch = undefined;
      pointer = undefined;

      this.commitEdit(node);
    });
  }

  private updateSelectionHandlers(node: Konva.Group) {
    const stage = this.instance.getStage();

    const scale = stage.scaleX();

    const moveToCircle = node.findOne(
      `#moveToCircle-${node.getAttrs().id}`
    ) as Konva.Circle;
    const crosshairFrom = node.findOne(
      `#crosshairFrom-${node.getAttrs().id}`
    ) as Konva.Group;
    const moveFromCircle = node.findOne(
      `#moveFromCircle-${node.getAttrs().id}`
    ) as Konva.Circle;
    const crosshairTo = node.findOne(
      `#crosshairTo-${node.getAttrs().id}`
    ) as Konva.Group;
    const moveSeparationRect = node.findOne(
      `#moveSeparationRect-${node.getAttrs().id}`
    ) as Konva.Rect;

    if (moveToCircle) {
      moveToCircle.scale({ x: 1 / scale, y: 1 / scale });
    }

    if (crosshairFrom) {
      crosshairFrom.scale({ x: 1 / scale, y: 1 / scale });
    }

    if (moveFromCircle) {
      moveFromCircle.scale({ x: 1 / scale, y: 1 / scale });
    }

    if (crosshairTo) {
      crosshairTo.scale({ x: 1 / scale, y: 1 / scale });
    }

    if (moveSeparationRect) {
      const { position, angle } = this.getSeparationHandle(node);
      moveSeparationRect.position(position);
      moveSeparationRect.rotation(angle);
      moveSeparationRect.scale({ x: 1 / scale, y: 1 / scale });
    }
  }

  private destroySelectionHandlers(node: Konva.Group) {
    this.paintSelection(node, false);

    const moveToCircle = node.findOne(`#moveToCircle-${node.getAttrs().id}`);
    const crosshairFrom = node.findOne(`#crosshairFrom-${node.getAttrs().id}`);
    const moveFromCircle = node.findOne(
      `#moveFromCircle-${node.getAttrs().id}`
    );
    const crosshairTo = node.findOne(`#crosshairTo-${node.getAttrs().id}`);
    const moveSeparationRect = node.findOne(
      `#moveSeparationRect-${node.getAttrs().id}`
    );

    if (moveToCircle) {
      moveToCircle.destroy();
    }
    if (crosshairFrom) {
      crosshairFrom.destroy();
    }
    if (moveFromCircle) {
      moveFromCircle.destroy();
    }
    if (crosshairTo) {
      crosshairTo.destroy();
    }
    if (moveSeparationRect) {
      moveSeparationRect.destroy();
    }
  }

  onUpdate(
    nodeInstance: WeaveElementInstance,
    nextProps: WeaveElementAttributes
  ): void {
    nodeInstance.setAttrs({
      ...nextProps,
    });

    const measure = nodeInstance as Konva.Group;
    const fromPoint = nextProps.fromPoint as Vector2d;
    const toPoint = nextProps.toPoint as Vector2d;

    this.applyLayout(measure, nextProps);

    const find = (name: string) =>
      measure.findOne(`#${name}-${measure.getAttrs().id}`);
    const angle = measureAngle(...this.getBase(nextProps));

    for (const [name, point] of [
      ['crosshairFrom', fromPoint],
      ['crosshairTo', toPoint],
    ] as const) {
      find(name)?.position(point);
      find(name)?.rotation(angle);
    }
    find('moveFromCircle')?.position(fromPoint);
    find('moveToCircle')?.position(toPoint);

    const moveSeparationRect = find('moveSeparationRect');
    if (moveSeparationRect) {
      const handle = this.getSeparationHandle(measure);
      moveSeparationRect.position(handle.position);
      moveSeparationRect.rotation(handle.angle);
    }
  }

  /**
   * Finds where a measure belongs: the innermost frame whose body holds
   * everything it draws, else the main layer.
   *
   * @param props - The measure props, with its points in stage coordinates.
   * @returns The container, or `undefined` without a main layer.
   */
  findContainer(
    props: WeaveElementAttributes
  ): Konva.Layer | Konva.Group | undefined {
    const mainLayer = this.instance.getMainLayer();
    if (!mainLayer) {
      return undefined;
    }

    const text = this.formatText(props);
    const textSize = new Konva.Text({
      fontFamily: this.config.style.text.fontFamily,
      fontSize: this.config.style.text.fontSize,
    }).measureSize(text);
    const stage = this.instance.getStage();

    const depth = (node: Konva.Node): number => {
      const parent = node.getParent();
      return parent ? depth(parent) + 1 : 0;
    };

    const fits = (frame: Konva.Node) => {
      // a linear measure follows the canvas axes, not those of a rotated frame
      if (props.direction && frame.getAbsoluteRotation() % 360 !== 0) {
        return false;
      }
      const toFrame = frame.getAbsoluteTransform(stage).copy().invert();
      const width = frame.getAttrs().frameWidth ?? frame.width();
      const height = frame.getAttrs().frameHeight ?? frame.height();
      const points = getMeasureBoundsPoints(
        this.getLayoutParams(
          {
            ...props,
            fromPoint: toFrame.point(props.fromPoint as Vector2d),
            toPoint: toFrame.point(props.toPoint as Vector2d),
          },
          textSize
        ),
        this.getEndStyle().type === 'dot'
          ? this.getEndStyle().size
          : this.getEndStyle().size / 2
      );
      const margin = 0.01;
      return points.every(
        (p) =>
          p.x >= -margin &&
          p.x <= width + margin &&
          p.y >= -margin &&
          p.y <= height + margin
      );
    };

    let container: Konva.Group | undefined;
    for (const node of mainLayer.find('.containerCapable') as Konva.Group[]) {
      if (
        node.getAttrs().isContainerPrincipal &&
        node.isVisible() &&
        fits(node) &&
        (!container || depth(node) >= depth(container))
      ) {
        container = node;
      }
    }

    return container ?? (mainLayer as Konva.Layer);
  }

  /** Saves an edit, moving the measure into or out of a frame when needed. */
  private commitEdit(node: Konva.Group): void {
    const serialize = () => this.serialize(node as WeaveElementInstance);

    const isGrouped = (current: Konva.Node | null): boolean =>
      !!current &&
      (current.getAttrs().nodeType === 'group' ||
        isGrouped(current.getParent()));

    const parent = node.getParent();
    if (!parent || isGrouped(parent) || this.isLocked(node)) {
      this.instance.updateNode(serialize());
      return;
    }

    const stage = this.instance.getStage();
    const toStage = node.getAbsoluteTransform(stage);
    const fromPoint = toStage.point(node.getAttrs().fromPoint);
    const toPoint = toStage.point(node.getAttrs().toPoint);

    const target = this.findContainer({
      ...node.getAttrs(),
      fromPoint,
      toPoint,
    });
    const currentId = parent.getAttrs().nodeId ?? parent.id();

    if (!target || target.id() === currentId) {
      this.instance.updateNode(serialize());
      return;
    }

    const toTarget = target.getAbsoluteTransform(stage).copy().invert();
    const oldState = serialize();
    const newState = serialize();
    newState.props = {
      ...newState.props,
      x: 0,
      y: 0,
      rotation: 0,
      fromPoint: toTarget.point(fromPoint),
      toPoint: toTarget.point(toPoint),
    };

    const id = node.id();
    const targetId = target.id();
    const selectionPlugin =
      this.instance.getPlugin<WeaveNodesSelectionPlugin>('nodesSelection');
    const wasSelected = selectionPlugin
      ?.getSelectedNodes()
      .some((selected) => selected.id() === id);

    if (selectionPlugin && wasSelected) {
      selectionPlugin.setSelectedNodes([]);

      // moving a node renders it anew: select it again once it is there
      const reselect = (added: Konva.Node) => {
        if (added.id() !== id) {
          return;
        }
        this.instance.removeEventListener('onNodeRenderedAdded', reselect);
        selectionPlugin.setSelectedNodes([added]);
        selectionPlugin.triggerSelectedNodesEvent();
      };
      this.instance.addEventListener('onNodeRenderedAdded', reselect);
    }

    node.destroy();

    this.instance.stateTransactional(() => {
      this.instance.removeNodeNT(oldState, { emitUserChangeEvent: false });
      this.instance.addNodeNT(newState, targetId, {
        overrideUserChangeType: WEAVE_NODE_CHANGE_TYPE.UPDATE,
      });
    });
  }

  private buildCrosshair(
    name: string,
    node: Konva.Group,
    point: Vector2d,
    angle: number
  ) {
    const props = node.getAttrs();

    const crosshairSize = 60;

    const crosshair = new Konva.Group({
      id: `${name}-${props.id}`,
      x: point.x,
      y: point.y,
      rotation: angle,
      visible: false,
      listening: false,
      draggable: false,
    });

    const horizontalLineFrom = new Konva.Line({
      points: [0, 0, crosshairSize, 0],
      x: -1 * (crosshairSize / 2),
      y: 0,
      stroke: '#CC0000',
      strokeWidth: 1,
    });

    const verticalLineFrom = new Konva.Line({
      points: [0, 0, 0, crosshairSize],
      x: 0,
      y: (-1 * crosshairSize) / 2,
      stroke: '#CC0000',
      strokeWidth: 1,
    });

    crosshair.add(horizontalLineFrom);
    crosshair.add(verticalLineFrom);

    return crosshair;
  }

  flipOrientation(node: Konva.Group): void {
    this.destroySelectionHandlers(node);

    const currentOrientation = node.getAttrs().orientation ?? -1;
    node.setAttrs({
      orientation: currentOrientation * -1,
    });
    this.applyLayout(node, node.getAttrs());

    const hadParent = node.getParent() !== null;
    this.commitEdit(node);

    // a moved measure was destroyed, its new instance makes its own handlers
    if (!hadParent || node.getParent() !== null) {
      this.createSelectionHandlers(node);
      this.updateSelectionHandlers(node);
    }
  }

  getNormalizedDistance(node: Konva.Group): number {
    const stage = this.instance.getStage();
    const scale = stage.scaleX();

    const fromCircle = node.findOne(
      `#fromCircle-${node.getAttrs().id}`
    ) as Konva.Circle;
    const toCircle = node.findOne(
      `#toCircle-${node.getAttrs().id}`
    ) as Konva.Circle;

    if (fromCircle && toCircle) {
      const fromPoint = fromCircle.getAbsolutePosition();
      const toPoint = toCircle.getAbsolutePosition();

      return (
        Math.hypot(toPoint.x - fromPoint.x, toPoint.y - fromPoint.y) / scale
      );
    }

    return 0;
  }
}
