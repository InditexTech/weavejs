// SPDX-FileCopyrightText: 2026 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import Konva from 'konva';
import type { DeepPartial } from '@inditextech/weave-types';
import { WeavePlugin } from '@/plugins/plugin';
import {
  WEAVE_FULL_RESOLUTION_LAYER_ATTR,
  WEAVE_OVERLAY_LAYER_ATTR,
} from '@/constants';
import { WEAVE_FRAME_NODE_TYPE } from '@/nodes/frame/constants';
import { MOVE_TOOL_ACTION_NAME } from '@/actions/move-tool/constants';
import { WEAVE_NODES_SELECTION_KEY } from '@/plugins/nodes-selection/constants';
import type { WeaveNodesSelectionPlugin } from '@/plugins/nodes-selection/nodes-selection';
import {
  WEAVE_STAGE_RULERS_DEFAULT_CONFIG,
  WEAVE_STAGE_RULERS_LAYER_ID,
  WEAVE_STAGE_RULERS_PLUGIN_KEY,
} from './constants';
import { attachRulerGestures, type WeaveRulerArea } from './gestures';
import { GUIDE_NODE_NAME, WeaveStageRulersGuides } from './guides';
import { drawRulers, type WeaveStageRulersDrawState } from './draw';
import { mergeRulersStyle, resolveRulersStyle } from './style';
import type {
  WeaveStageRulersFormatLabel,
  WeaveStageRulersPluginParams,
  WeaveStageRulersStyle,
} from './types';

const REDRAW_EVENTS = [
  'onNodesChange',
  // selections set from code do not emit onNodesChange
  'onSelectionSet',
  'onDrag',
  'onTransform',
  'onStateChange',
  'onFontsLoaded',
  'onAddingGuide',
  'onAddedGuide',
  'onActiveActionChange',
  'snappingManager:onCustomGuidesChange',
  'snappingManager:onCustomGuideSelectedChange',
  'snappingManager:onSnappedGuidesChange',
];

// frames, and the snapping plugin, can show up after the rulers
const GUIDE_SYNC_EVENTS = ['onStateChange', 'snappingManager:onInitialized'];

// the client rect of a frame includes its border
const getFrameBox = (frame: Konva.Node) => {
  const transform = frame.getAbsoluteTransform();
  const corners = [
    { x: 0, y: 0 },
    { x: frame.width(), y: 0 },
    { x: 0, y: frame.height() },
    { x: frame.width(), y: frame.height() },
  ].map((corner) => transform.point(corner));
  const xs = corners.map((corner) => corner.x);
  const ys = corners.map((corner) => corner.y);

  return {
    x: Math.min(...xs),
    y: Math.min(...ys),
    width: Math.max(...xs) - Math.min(...xs),
    height: Math.max(...ys) - Math.min(...ys),
  };
};

/**
 * Draws rulers along the top and left edges of the canvas, with the extent of
 * the selection and the pointer position. It is disabled until the
 * `enabled` config is set or the plugin is enabled.
 *
 * With the nodes snapping plugin and the guide tool registered, guides are
 * created from the rulers, marked on them and deleted by dropping them there.
 *
 * @see https://inditextech.github.io/weavejs/latest/sdk/api-reference/plugins/stage-rulers/
 */
export class WeaveStageRulersPlugin extends WeavePlugin {
  private readonly formatLabel: WeaveStageRulersFormatLabel;
  private style: WeaveStageRulersStyle;
  private resolvedStyle: WeaveStageRulersStyle | null = null;
  private readonly warnedColors = new Set<string>();
  private layer: Konva.Layer | null = null;
  private pointer: { x: number; y: number } | null = null;
  private initialized = false;
  private readonly linkGuidesVisibility: boolean;
  private guides: WeaveStageRulersGuides | null = null;

  constructor(params?: WeaveStageRulersPluginParams) {
    super();

    const { config } = params ?? {};

    this.enabled = config?.enabled ?? WEAVE_STAGE_RULERS_DEFAULT_CONFIG.enabled;
    this.linkGuidesVisibility =
      config?.linkGuidesVisibility ??
      WEAVE_STAGE_RULERS_DEFAULT_CONFIG.linkGuidesVisibility;
    this.formatLabel =
      (config?.formatLabel as WeaveStageRulersFormatLabel | undefined) ??
      WEAVE_STAGE_RULERS_DEFAULT_CONFIG.formatLabel;
    this.style = mergeRulersStyle(
      WEAVE_STAGE_RULERS_DEFAULT_CONFIG.style,
      config?.style
    );
  }

  getName(): string {
    return WEAVE_STAGE_RULERS_PLUGIN_KEY;
  }

  getLayerName(): string {
    return WEAVE_STAGE_RULERS_LAYER_ID;
  }

  onInit(): void {
    const stage = this.instance.getStage();

    for (const event of REDRAW_EVENTS) {
      this.instance.addEventListener(event, () => this.redraw());
    }

    this.guides = new WeaveStageRulersGuides(
      this.instance,
      this.linkGuidesVisibility,
      this.formatLabel
    );
    this.initGuideEvents();

    stage.on('pointermove', () => {
      if (!this.layer) return;
      this.pointer = stage.getPointerPosition();
      this.redraw();
    });

    stage.container().addEventListener(
      'pointerleave',
      () => {
        this.pointer = null;
        this.redraw();
      },
      { signal: this.instance.getEventsController().signal }
    );

    // other plugins add their layers after this one
    stage.on('add', () => this.keepOnTop());

    this.initialized = true;

    if (this.enabled) {
      this.createLayer();
      this.activateGuides();
    }
  }

  private initGuideEvents(): void {
    const stage = this.instance.getStage();

    for (const event of GUIDE_SYNC_EVENTS) {
      this.instance.addEventListener(event, () => this.activateGuides());
    }

    stage.on('dragmove', (e) => {
      if (!this.layer || !e.target.hasName(GUIDE_NODE_NAME)) return;
      this.guides?.onDragMove(e.target);
      this.redraw();
    });
    stage.on('dragend', () => {
      this.guides?.onDragEnd();
      this.redraw();
    });

    attachRulerGestures(
      stage.container(),
      this.instance.getEventsController().signal,
      {
        isActive: () =>
          !!this.layer &&
          !!this.guides?.isAvailable() &&
          this.instance.getActiveAction() !== MOVE_TOOL_ACTION_NAME,
        rulerAt: (event) => this.getRulerAt(event),
        isOutside: (event) => this.isOutside(event),
        onClick: (axis, event) => {
          stage.setPointersPositions(event);
          const position = stage.getRelativePointerPosition();
          if (position) this.guides?.createAt(axis, position[axis]);
        },
        onDragStart: (axis, event) => {
          // the canvas has not seen the pointer since it left the ruler
          stage.setPointersPositions(event);
          this.guides?.startDrag(axis);
        },
        isPlacing: () => !!this.guides?.isPlacing(),
        onCommit: () => this.guides?.commit(),
        onCancel: () => this.guides?.cancel(),
      }
    );
  }

  private activateGuides(): void {
    if (!this.layer) return;
    this.guides?.activate(() => this.isPointerOverRuler());
  }

  private getRulerAt(event: PointerEvent): WeaveRulerArea | null {
    const stage = this.instance.getStage();
    stage.setPointersPositions(event);
    return this.getRulerAtPosition(stage.getPointerPosition());
  }

  private isOutside(event: PointerEvent): boolean {
    const stage = this.instance.getStage();
    stage.setPointersPositions(event);
    const position = stage.getPointerPosition();

    return (
      !position ||
      position.x < 0 ||
      position.y < 0 ||
      position.x > stage.width() ||
      position.y > stage.height()
    );
  }

  private isPointerOverRuler(): boolean {
    return !!this.getRulerAtPosition(
      this.instance.getStage().getPointerPosition()
    );
  }

  private getRulerAtPosition(
    position: { x: number; y: number } | null
  ): WeaveRulerArea | null {
    if (!position) return null;

    const upscale = this.instance.getStage().getAttr('upscaleScale') || 1;
    const style = this.getResolvedStyle();
    const size = style.strip.size / upscale;
    const x = position.x - style.inset.left / upscale;
    const y = position.y - style.inset.top / upscale;

    if (x < 0 || y < 0) return null;
    if (x < size && y < size) return 'corner';
    if (y < size) return 'x';
    return x < size ? 'y' : null;
  }

  onRender(): void {
    this.redraw();
  }

  enable(): void {
    this.enabled = true;
    if (this.initialized) {
      this.createLayer();
      this.activateGuides();
    }
  }

  disable(): void {
    this.enabled = false;
    if (this.layer) this.guides?.deactivate();
    this.layer?.destroy();
    this.layer = null;
    this.pointer = null;
  }

  /**
   * Changes some values of the style and redraws the rulers.
   *
   * @param style - The values to change. The others keep their value.
   */
  setStyle(style: DeepPartial<WeaveStageRulersStyle>): void {
    this.style = mergeRulersStyle(this.style, style);
    this.resolvedStyle = null;
    this.redraw();
  }

  /**
   * Returns the configured style of the rulers.
   *
   * @returns A copy of the style.
   */
  getStyle(): WeaveStageRulersStyle {
    return structuredClone(this.style);
  }

  private createLayer(): void {
    if (this.layer || this.instance.isServerSide()) return;

    const layer = new Konva.Layer({
      id: this.getLayerName(),
      listening: false,
      [WEAVE_OVERLAY_LAYER_ATTR]: true,
      [WEAVE_FULL_RESOLUTION_LAYER_ATTR]: true,
    });

    layer.add(
      new Konva.Shape({
        listening: false,
        sceneFunc: (context) => this.paint(context._context),
      })
    );

    this.layer = layer;
    this.instance.getStage().add(layer);
    this.redraw();
  }

  private keepOnTop(): void {
    if (!this.layer) return;

    const layers = this.instance.getStage().getLayers();
    if (layers.at(-1) !== this.layer) {
      this.layer.moveToTop();
    }
  }

  private redraw(): void {
    if (!this.layer) return;

    this.keepOnTop();
    this.layer.batchDraw();
  }

  private paint(context: CanvasRenderingContext2D): void {
    if (!this.layer) return;

    const stage = this.instance.getStage();
    const pixelRatio = this.layer.getCanvas().getPixelRatio();
    const view = { x: stage.x(), y: stage.y(), scale: stage.scaleX() };

    context.save();
    // screen space: the stage transform does not apply to the rulers
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    drawRulers(context, {
      width: stage.width(),
      height: stage.height(),
      view,
      upscale: stage.getAttr('upscaleScale') || 1,
      style: this.getResolvedStyle(),
      formatLabel: this.formatLabel,
      selection: this.getSelectionExtent(view),
      pointer: this.pointer,
      pins: this.guides?.getPins(this.getResolvedStyle()),
      tag: this.guides?.getTag(this.getResolvedStyle()),
      deleteCue: !!this.guides?.isDragging() && this.isPointerOverRuler(),
    });
    context.restore();
  }

  private getResolvedStyle(): WeaveStageRulersStyle {
    this.resolvedStyle ??= resolveRulersStyle(
      this.style,
      document.createElement('canvas').getContext('2d'),
      (path, value) => {
        const warning = `${path}: ${value}`;
        if (this.warnedColors.has(warning)) return;
        this.warnedColors.add(warning);
        this.getLogger().warn(
          `Invalid ruler color [${warning}], using the default`
        );
      }
    );

    return this.resolvedStyle;
  }

  private getSelectionExtent(
    view: WeaveStageRulersDrawState['view']
  ): WeaveStageRulersDrawState['selection'] {
    const nodes = this.instance
      .getPlugin<WeaveNodesSelectionPlugin>(WEAVE_NODES_SELECTION_KEY)
      ?.getSelectedNodes();

    if (!nodes?.length) return null;

    const boxes = nodes.map((node) =>
      node.getAttr('nodeType') === WEAVE_FRAME_NODE_TYPE
        ? getFrameBox(node)
        : node.getClientRect({ skipShadow: true, skipStroke: true })
    );
    const left = Math.min(...boxes.map((box) => box.x));
    const top = Math.min(...boxes.map((box) => box.y));
    const right = Math.max(...boxes.map((box) => box.x + box.width));
    const bottom = Math.max(...boxes.map((box) => box.y + box.height));

    return {
      x: (left - view.x) / view.scale,
      y: (top - view.y) / view.scale,
      width: (right - left) / view.scale,
      height: (bottom - top) / view.scale,
    };
  }
}
