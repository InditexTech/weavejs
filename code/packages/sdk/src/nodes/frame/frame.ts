// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { z } from 'zod';
import Konva from 'konva';
import { WeaveNode } from '../node';
import {
  type WeaveElementAttributes,
  type WeaveElementInstance,
  type WeaveStateElement,
  WEAVE_NODE_CUSTOM_EVENTS,
} from '@inditextech/weave-types';
import {
  WEAVE_FRAME_DEFAULT_BACKGROUND_COLOR,
  WEAVE_FRAME_NODE_DEFAULT_CONFIG,
  WEAVE_FRAME_NODE_DEFAULT_PROPS,
  WEAVE_FRAME_NODE_TYPE,
} from './constants';
import type {
  WeaveFrameAttributes,
  WeaveFrameNodeParams,
  WeaveFrameProperties,
} from './types';
import type { WeaveNodesSelectionPlugin } from '@/plugins/nodes-selection/nodes-selection';
import { mergeExceptArrays } from '@/utils/utils';
import { GroupFrame } from './group-frame';
import { buildFrameHitFunc, getFrameEdgeBand } from './hit-region';
import { getFrameTitleDisplayText, getFrameTitleLayout } from './title-layout';
import { WeaveFrameTitleEditor } from './title-editor';

export class WeaveFrameNode extends WeaveNode {
  private readonly config: WeaveFrameProperties;
  protected nodeType: string = WEAVE_FRAME_NODE_TYPE;
  private titleEditor: WeaveFrameTitleEditor | undefined;
  initialize = undefined;

  constructor(params?: WeaveFrameNodeParams) {
    super();

    const { config } = params ?? {};

    this.config = mergeExceptArrays(WEAVE_FRAME_NODE_DEFAULT_CONFIG, config);
  }

  create(key: string, props: Partial<WeaveFrameAttributes>): WeaveStateElement {
    return {
      key,
      type: this.nodeType,
      props: {
        ...props,
        id: key,
        nodeType: this.nodeType,
        ...this.config,
        ...WEAVE_FRAME_NODE_DEFAULT_PROPS,
        ...(props.title && { title: props.title }),
        ...(props.frameWidth && { frameWidth: props.frameWidth }),
        ...(props.frameHeight && { frameHeight: props.frameHeight }),
        ...(props.frameBackground && {
          frameBackground: props.frameBackground,
        }),
        children: [],
      },
    };
  }

  onRender(props: WeaveFrameAttributes): WeaveElementInstance {
    const {
      id,
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      zIndex,
      ...restProps
    } = props;

    const {
      fontFamily,
      fontStyle,
      fontSize,
      fontColor,
      titleMargin,
      titleSizing,
      borderColor,
      borderWidth,
      edgeHitWidth,
      onTargetEnter: {
        borderColor: onTargetEnterBorderColor,
        fill: onTargetEnterFill,
      },
      transform: { borderStrokeWidth: targetBorderWidth = 2 },
    } = this.config;

    const frameParams = {
      ...restProps,
    };

    const frame = new GroupFrame({
      ...frameParams,
      id,
      isContainerPrincipal: true,
      containerId: `${id}-group-internal`,
      measureContainerId: `${id}-selection-area`,
      containerOffsetX: 0,
      containerOffsetY: 0,
      containerCompensationX: 0,
      containerCompensationY: 0,
      borderWidth: borderWidth,
      width: props.frameWidth,
      height: props.frameHeight,
      fill: 'transparent',
      draggable: true,
      clip: undefined,
      allowScaling: false,
      name: 'node containerCapable',
    });

    this.setupDefaultNodeAugmentation(frame);

    let isDragging = false;

    const frameInternalGroup = new Konva.Group({
      id: `${id}-selector`,
      x: 0,
      y: 0,
      width: props.frameWidth,
      height: props.frameHeight,
      strokeScaleEnabled: true,
      draggable: false,
    });

    frame.add(frameInternalGroup);

    const background = new Konva.Rect({
      id: `${id}-bg`,
      nodeId: id,
      x: -borderWidth,
      y: -borderWidth,
      onTargetEnter: false,
      width: props.frameWidth + borderWidth * 2,
      height: props.frameHeight + borderWidth * 2,
      stroke: borderColor,
      strokeWidth: 0,
      strokeScaleEnabled: true,
      shadowForStrokeEnabled: false,
      fill: frameParams.frameBackground ?? WEAVE_FRAME_DEFAULT_BACKGROUND_COLOR,
      listening: false,
      draggable: false,
    });

    const backgroundBorder = new Konva.Rect({
      id: `${id}-bg-border`,
      nodeId: id,
      x: -borderWidth / 2,
      y: -borderWidth / 2,
      onTargetEnter: false,
      width: props.frameWidth + borderWidth,
      height: props.frameHeight + borderWidth,
      stroke: borderColor,
      strokeWidth: borderWidth,
      strokeScaleEnabled: true,
      shadowForStrokeEnabled: false,
      fill: 'transparent',
      listening: false,
      draggable: false,
    });

    frameInternalGroup.add(background);
    frameInternalGroup.add(backgroundBorder);

    const stage = this.instance.getStage();

    const text = new Konva.Text({
      id: `${id}-title`,
      x: 0,
      fontSize: fontSize,
      fontFamily,
      fontStyle,
      verticalAlign: 'middle',
      align: 'left',
      wrap: 'none',
      ellipsis: false,
      text: getFrameTitleDisplayText(props.title),
      fill: fontColor,
      strokeWidth: 0,
      strokeScaleEnabled: true,
      listening: false,
      draggable: false,
    });

    frameInternalGroup.add(text);

    const defaultTransformerProperties = this.defaultGetTransformerProperties(
      this.config.transform
    );

    frame.getTransformerProperties = function () {
      return defaultTransformerProperties;
    };

    frame.allowedAnchors = function () {
      return [];
    };

    const frameInternal = new Konva.Group({
      id: `${id}-group-internal`,
      nodeId: id,
      x: 0,
      y: 0,
      width: props.frameWidth,
      height: props.frameHeight,
      strokeWidth: 0,
      strokeScaleEnabled: true,
      listening: true,
      draggable: false,
      canBeTargeted: false,
    });

    frameInternal.clip({
      x: 0 * frameInternal.scaleX(),
      y: 0 * frameInternal.scaleX(),
      width: frameInternal.width() * frameInternal.scaleX(),
      height: frameInternal.height() * frameInternal.scaleY(),
    });

    frame.add(frameInternal);

    const selectionArea = new Konva.Rect({
      ...frameParams,
      x: -borderWidth / 2,
      y: -borderWidth / 2,
      width: props.frameWidth + borderWidth,
      height: props.frameHeight + borderWidth,
      hitFunc: buildFrameHitFunc({
        frameWidth: props.frameWidth,
        frameHeight: props.frameHeight,
        borderWidth,
        edgeHitWidth,
        zoom: stage.scaleX(),
        titleHeight: 0,
      }),
      strokeWidth: 0,
      fill: 'transparent',
      nodeId: id,
      nodeType: undefined,
      id: `${id}-selection-area`,
      listening: true,
      draggable: true,
      isContainerPrincipal: undefined,
      name: undefined,
    });

    const containerArea = new Konva.Rect({
      x: borderWidth,
      y: borderWidth,
      width: props.frameWidth + borderWidth,
      height: props.frameHeight + borderWidth,
      hitFunc: function (ctx, shape) {
        ctx.beginPath();
        ctx.rect(
          -borderWidth / 2,
          -text.height(),
          shape.width(),
          text.height()
        );
        ctx.fillStrokeShape(shape);
      },
      strokeWidth: 0,
      fill: 'transparent',
      nodeId: id,
      id: `${id}-container-area`,
      listening: false,
      draggable: false,
    });

    frameInternal.getExportClientRect = (config) => {
      const containerAreaBox = containerArea.getClientRect(config);
      return {
        x: containerAreaBox.x,
        y: containerAreaBox.y,
        width: containerAreaBox.width,
        height: containerAreaBox.height,
      };
    };

    frame.getExportClientRect = (config) => {
      const textBox = text.getClientRect(config);
      const containerAreaBox = containerArea.getClientRect(config);
      return {
        x: textBox.x,
        y: textBox.y,
        width: Math.max(containerAreaBox.width, textBox.width),
        height: containerAreaBox.height + textBox.height,
      };
    };

    frame.add(containerArea);
    frame.add(selectionArea);
    selectionArea.moveToTop();
    frameInternal.moveToTop();

    this.setupDefaultNodeEvents(selectionArea);

    selectionArea.off('transformstart');
    selectionArea.off('transform');
    selectionArea.off('transformend');
    selectionArea.off('dragstart');
    selectionArea.off('dragmove');
    selectionArea.off('dragend');

    this.setupDefaultNodeEvents(frame);

    let titleWidth = 0;
    let titleStripHeight = 0;
    let baseTitleMetrics:
      | { text: string; width: number; height: number }
      | undefined;

    const measureBaseTitle = (displayText: string) => {
      if (baseTitleMetrics?.text !== displayText) {
        text.fontSize(fontSize);
        const measures = text.measureSize(displayText);
        baseTitleMetrics = {
          text: displayText,
          width: measures.width,
          height: measures.height,
        };
      }
      return baseTitleMetrics;
    };

    const applyClip = () => {
      const { outer } = getFrameEdgeBand(
        borderWidth,
        edgeHitWidth,
        stage.scaleX()
      );
      const pad = Math.max(borderWidth, outer);
      const top = Math.min(text.y(), -pad);
      frame.clip({
        x: -pad,
        y: top,
        width: Math.max(frame.width(), titleWidth) + 2 * pad,
        height: frame.height() + 2 * pad - top,
      });
    };

    const layoutTitle = (forceClip = false) => {
      const displayText = getFrameTitleDisplayText(frame.getAttrs().title);
      const base = measureBaseTitle(displayText);
      const layout = getFrameTitleLayout({
        sizing: titleSizing,
        zoom: stage.scaleX(),
        baseFontSize: fontSize,
        titleMargin,
        baseTextWidth: base.width,
        baseTextHeight: base.height,
      });

      titleWidth = layout.textWidth;
      titleStripHeight = layout.stripHeight;
      text.text(displayText);
      text.fontSize(layout.fontSize);
      text.y(-layout.stripHeight);
      text.height(layout.stripHeight);

      selectionArea.hitFunc(
        buildFrameHitFunc({
          frameWidth: frame.getAttrs().frameWidth,
          frameHeight: frame.getAttrs().frameHeight,
          borderWidth,
          edgeHitWidth,
          zoom: stage.scaleX(),
          titleHeight: layout.stripHeight,
          titleWidth: layout.textWidth,
        })
      );

      if (forceClip || frame.getAttr('clip')) {
        applyClip();
      }
    };

    frame.layoutTitle = () => layoutTitle();

    const isPointerOnTitle = () => {
      const pointer = stage.getPointerPosition();
      if (!pointer) {
        return false;
      }
      const local = frame.getAbsoluteTransform().copy().invert().point(pointer);
      const width = Math.max(
        (frame.getAttrs().frameWidth as number | undefined) ?? 0,
        titleWidth
      );
      return (
        local.x >= 0 &&
        local.x <= width &&
        local.y >= -titleStripHeight &&
        local.y <= 0
      );
    };

    frame.dblClick = () => {
      if (!this.config.titleEdit.enabled) {
        return;
      }
      if (this.getTitleEditor().isEditing()) {
        return;
      }
      if (!(this.isSelecting() && this.isNodeSelected(frame))) {
        return;
      }
      if (!isPointerOnTitle()) {
        return;
      }
      this.openTitleEditor(frame);
    };

    this.setNodeInstanceListener(frame, 'onZoomChange', () => {
      layoutTitle();
    });

    const container = () => this.instance.getStage().container();

    frame.on('dragstart', () => {
      isDragging = true;
      container().style.cursor = 'move';
    });

    frame.on('dragmove', () => {
      if (isDragging) {
        container().style.cursor = 'move';
      }
    });

    frame.on('dragend', () => {
      isDragging = false;
      container().style.cursor = frame.defineMousePointer();
    });

    frame.off('pointerover');

    frame.on(WEAVE_NODE_CUSTOM_EVENTS.onTargetLeave, () => {
      background.setAttrs({
        onTargetEnter: false,
        stroke: borderColor,
        // strokeWidth: borderWidth,
        fill:
          frameParams.frameBackground ?? WEAVE_FRAME_DEFAULT_BACKGROUND_COLOR,
      });
      backgroundBorder.setAttrs({
        onTargetEnter: false,
        stroke: borderColor,
        strokeWidth: borderWidth,
        strokeScaleEnabled: true,
      });
    });

    frame.on(WEAVE_NODE_CUSTOM_EVENTS.onTargetEnter, () => {
      background.setAttrs({
        onTargetEnter: true,
        stroke: onTargetEnterBorderColor,
        // strokeWidth: borderWidth,
        fill: onTargetEnterFill,
      });
      backgroundBorder.setAttrs({
        onTargetEnter: true,
        stroke: onTargetEnterBorderColor,
        strokeWidth: targetBorderWidth,
        strokeScaleEnabled: false,
      });
    });

    // the body only: the title above it is not part of the frame's shape
    frame.getSnapPoints = function () {
      const { frameWidth: width, frameHeight: height } = this.getAttrs();
      const transform = this.getAbsoluteTransform(this.getStage() ?? undefined);
      return [
        { x: 0, y: 0 },
        { x: width, y: 0 },
        { x: width, y: height },
        { x: 0, y: height },
      ].map((point) => transform.point(point));
    };

    frame.canMoveToContainer = function (): boolean {
      return true;
    };

    frame.getNodeAnchors = function () {
      return [];
    };

    layoutTitle(true);

    return frame;
  }

  private getTitleEditor(): WeaveFrameTitleEditor {
    if (!this.titleEditor) {
      this.titleEditor = new WeaveFrameTitleEditor(this.instance);
    }
    return this.titleEditor;
  }

  private openTitleEditor(frame: GroupFrame): boolean {
    return this.getTitleEditor().open({
      frame,
      config: this.config,
      commit: (title) => {
        const live = this.instance
          .getStage()
          .findOne<GroupFrame>(`#${frame.id()}`);
        if (!live) {
          return;
        }
        live.setAttr('title', title);
        this.instance.updateNode(this.serialize(live));
      },
    });
  }

  /**
   * Opens the in-place title editor on a frame, for example from a "Rename"
   * entry of the app UI. It does nothing when `titleEdit.enabled` is not set,
   * when another title is being edited or when the frame is locked.
   *
   * @param frame - The frame instance.
   * @returns `true` when the editor opened.
   */
  triggerTitleEdit(frame: Konva.Node): boolean {
    if (!this.config.titleEdit.enabled) {
      return false;
    }
    return this.openTitleEditor(frame as GroupFrame);
  }

  onDestroy(nodeInstance: WeaveElementInstance): void {
    const id = nodeInstance.getAttrs().id as string | undefined;
    if (id && this.titleEditor?.isEditingFrame(id)) {
      this.titleEditor.cancel();
    }
    super.onDestroy(nodeInstance);
  }

  getResizedProps(node: Konva.Node, scale: Konva.Vector2d) {
    const { frameWidth, frameHeight } = node.getAttrs();

    const size = {
      width: frameWidth * scale.x,
      height: frameHeight * scale.y,
    };

    return { ...size, frameWidth: size.width, frameHeight: size.height };
  }

  // the parts of a frame are sized when it is rendered: keep them in step
  private applyFrameSize(frame: Konva.Group): void {
    const { id, frameWidth: width, frameHeight: height } = frame.getAttrs();
    const body = frame.findOne<Konva.Group>(`#${id}-group-internal`);
    if (!body || (body.width() === width && body.height() === height)) return;

    const borderWidth = this.config.borderWidth!;
    const parts: [string, number][] = [
      ['selector', 0],
      ['bg', borderWidth * 2],
      ['bg-border', borderWidth],
      ['selection-area', borderWidth],
      ['container-area', borderWidth],
    ];
    for (const [part, extra] of parts) {
      frame
        .findOne(`#${id}-${part}`)
        ?.size({ width: width + extra, height: height + extra });
    }
    frame.size({ width, height });
    body.size({ width, height });
    body.clip({ x: 0, y: 0, width, height });
  }

  onUpdate(
    nodeInstance: WeaveElementInstance,
    nextProps: WeaveElementAttributes
  ): void {
    const stage = this.instance.getStage();

    const newProps = { ...nextProps };

    nodeInstance.setAttrs({
      ...newProps,
      name: 'node containerCapable',
      containerOffsetX: 0,
      containerOffsetY: 0,
      clip: undefined,
    });

    this.applyFrameSize(nodeInstance as Konva.Group);

    const title: Konva.Text | undefined = stage.findOne(
      `#${newProps.id}-title`
    );

    const background: Konva.Text | undefined = stage.findOne(
      `#${newProps.id}-bg`
    );

    const selectionArea: Konva.Rect | undefined = stage.findOne(
      `#${newProps.id}-selection-area`
    );

    if (background && !newProps.onTargetEnter) {
      background.setAttrs({
        fill: newProps.frameBackground ?? WEAVE_FRAME_DEFAULT_BACKGROUND_COLOR,
      });
    }

    if (title && selectionArea) {
      (nodeInstance as GroupFrame).layoutTitle?.();
    }

    const nodesSelectionPlugin =
      this.instance.getPlugin<WeaveNodesSelectionPlugin>('nodesSelection');

    if (nodesSelectionPlugin) {
      nodesSelectionPlugin.getTransformer()?.forceUpdate();
    }
  }

  serialize(instance: WeaveElementInstance): WeaveStateElement {
    const stage = this.instance.getStage();
    const attrs = instance.getAttrs();

    const mainNode = instance as Konva.Group | undefined;

    const frameInternal: Konva.Group | undefined = stage.findOne(
      `#${attrs.containerId}`
    );

    const childrenMapped: WeaveStateElement[] = [];
    if (frameInternal) {
      const children: WeaveElementInstance[] = [
        ...(frameInternal as Konva.Group).getChildren(),
      ];
      for (const node of children) {
        const handler = this.instance.getNodeHandler<WeaveNode>(
          node.getAttr('nodeType')
        );
        if (!handler) {
          continue;
        }
        childrenMapped.push(handler.serialize(node));
      }
    }

    const realAttrs = mainNode?.getAttrs();

    const cleanedAttrs = { ...realAttrs };
    delete cleanedAttrs.mutexLocked;
    delete cleanedAttrs.mutexUserId;
    delete cleanedAttrs.draggable;
    delete cleanedAttrs.onTargetEnter;
    delete cleanedAttrs.overridesMouseControl;
    delete cleanedAttrs.dragBoundFunc;

    return {
      key: realAttrs?.id ?? '',
      type: realAttrs?.nodeType,
      props: {
        ...cleanedAttrs,
        isCloned: undefined,
        isCloneOrigin: undefined,
        id: realAttrs?.id ?? '',
        nodeType: realAttrs?.nodeType,
        children: childrenMapped,
      },
    };
  }

  scaleReset(): void {
    // don't change anything
  }

  prepareForCapture(
    node: Konva.Node,
    options?: { hideFrameTitles?: boolean }
  ): (() => void) | void {
    const hide = options?.hideFrameTitles === true;
    if (!hide && this.config.titleSizing !== 'screen') {
      return;
    }

    const frame = node as Konva.Group;
    const title = frame.findOne?.(`#${frame.id()}-title`) as
      | Konva.Text
      | undefined;
    if (!title) {
      return;
    }

    const { fontSize, titleMargin, titleSizing, borderWidth, edgeHitWidth } =
      this.config;
    const previous = {
      fontSize: title.fontSize(),
      y: title.y(),
      height: title.height(),
    };
    const previousClip = frame.getAttr('clip');

    if (hide) {
      const text = title.text();
      const visible = title.visible();
      title.setAttrs({ text: '', visible: false, y: 0, height: 0 });
      return () => title.setAttrs({ ...previous, text, visible });
    }

    title.fontSize(fontSize);
    const measures = title.measureSize(title.text());
    const layout = getFrameTitleLayout({
      sizing: titleSizing,
      zoom: 1,
      baseFontSize: fontSize,
      titleMargin,
      baseTextWidth: measures.width,
      baseTextHeight: measures.height,
    });
    title.setAttrs({
      fontSize: layout.fontSize,
      y: -layout.stripHeight,
      height: layout.stripHeight,
    });

    if (previousClip) {
      const { outer } = getFrameEdgeBand(borderWidth, edgeHitWidth, 1);
      const pad = Math.max(borderWidth, outer);
      const top = Math.min(-layout.stripHeight, -pad);
      frame.clip({
        x: -pad,
        y: top,
        width: Math.max(frame.width(), layout.textWidth) + 2 * pad,
        height: frame.height() + 2 * pad - top,
      });
    }

    return () => {
      title.setAttrs(previous);
      if (previousClip) {
        frame.setAttr('clip', previousClip);
      }
    };
  }

  static defaultState(nodeId: string): WeaveStateElement {
    return {
      ...super.defaultState(nodeId),
      type: WEAVE_FRAME_NODE_TYPE,
      props: {
        ...super.defaultState(nodeId).props,
        nodeType: WEAVE_FRAME_NODE_TYPE,
        x: 0,
        y: 0,
        width: WEAVE_FRAME_NODE_DEFAULT_PROPS.frameWidth,
        height: WEAVE_FRAME_NODE_DEFAULT_PROPS.frameHeight,
        title: WEAVE_FRAME_NODE_DEFAULT_PROPS.title,
        frameWidth: WEAVE_FRAME_NODE_DEFAULT_PROPS.frameWidth,
        frameHeight: WEAVE_FRAME_NODE_DEFAULT_PROPS.frameHeight,
        frameBackground: WEAVE_FRAME_NODE_DEFAULT_PROPS.frameBackground,
        borderWidth: WEAVE_FRAME_NODE_DEFAULT_CONFIG.borderWidth,
        borderColor: WEAVE_FRAME_NODE_DEFAULT_CONFIG.borderColor,
        stroke: 'transparent',
        strokeWidth: 0,
        strokeScaleEnabled: true,
        rotation: 0,
        zIndex: 1,
        children: [],
      },
    };
  }

  static addNodeState(
    defaultNodeState: WeaveStateElement,
    props: WeaveElementAttributes
  ): WeaveStateElement {
    return mergeExceptArrays(defaultNodeState, {
      props: {
        x: props.x,
        y: props.y,
        width: props.width,
        height: props.height,
        ...(props.title && { title: props.title }),
        frameWidth: props.frameWidth,
        frameHeight: props.frameHeight,
        ...(props.frameBackground && {
          frameBackground: props.frameBackground,
        }),
        rotation: props.rotation,
        ...(props.borderColor && {
          borderColor: props.borderColor,
        }),
        ...(props.borderWidth && {
          borderWidth: props.borderWidth,
        }),
      },
    });
  }

  static updateNodeState(
    prevNodeState: WeaveStateElement,
    nextProps: WeaveElementAttributes
  ): WeaveStateElement {
    return mergeExceptArrays(prevNodeState, {
      props: {
        x: nextProps.x,
        y: nextProps.y,
        width: nextProps.width,
        height: nextProps.height,
        rotation: nextProps.rotation,
        title: nextProps.title,
        ...(nextProps.frameBackground && {
          frameBackground: nextProps.frameBackground,
        }),
      },
    });
  }

  static getSchema() {
    const baseSchema = super.getSchema();

    const nodeSchema = baseSchema.extend({
      type: z
        .literal(WEAVE_FRAME_NODE_TYPE)
        .describe(
          `Type of the node, for a frame node it will always be "${WEAVE_FRAME_NODE_TYPE}"`
        ),
      props: baseSchema.shape.props.extend({
        nodeType: z
          .literal(WEAVE_FRAME_NODE_TYPE)
          .describe(
            `Type of the node, for a frame node it will always be "${WEAVE_FRAME_NODE_TYPE}"`
          ),

        borderColor: z
          .string()
          .default('#000000ff')
          .describe(
            'Border color of the frame in hex format with alpha channel (e.g. #RRGGBBAA)'
          ),
        borderWidth: z
          .number()
          .default(1)
          .describe(
            'Border width of the frame in hex format with alpha channel (e.g. #RRGGBBAA)'
          ),

        title: z.string().default('Frame').describe('Title of the frame'),
        frameWidth: z.number().describe('Width of the frame in pixels'),
        frameHeight: z.number().describe('Height of the frame in pixels'),
        frameBackground: z
          .string()
          .default(WEAVE_FRAME_DEFAULT_BACKGROUND_COLOR)
          .describe(
            'Background color of the frame in hex format with alpha channel (e.g. #RRGGBBAA)'
          ),

        children: z.array(z.any()).default([]),
      }),
    });

    return nodeSchema;
  }
}
