// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { v4 as uuidv4 } from 'uuid';
import { FRAME_TOOL_ACTION_NAME, FRAME_TOOL_STATE } from './constants';
import Konva from 'konva';
import { WeaveAction } from '../action';
import { WEAVE_NODE_LAYER_ID } from '@inditextech/weave-types';
import { WeaveNodesSelectionPlugin } from '@/plugins/nodes-selection/nodes-selection';
import {
  type WeaveFrameToolActionOnAddedEvent,
  type WeaveFrameToolActionOnAddingEvent,
  type WeaveFrameToolActionState,
  type WeaveFrameToolActionTriggerParams,
  type WeaveFrameToolProps,
} from './types';
import type { WeaveFrameNode } from '@/nodes/frame/frame';
import { WEAVE_FRAME_NODE_DEFAULT_PROPS } from '@/nodes/frame/constants';
import { SELECTION_TOOL_ACTION_NAME } from '../selection-tool/constants';

export class WeaveFrameToolAction extends WeaveAction {
  protected initialized: boolean = false;
  protected state!: WeaveFrameToolActionState;
  protected frameId!: string | null;
  protected container: Konva.Layer | Konva.Node | undefined;
  protected clickPoint!: Konva.Vector2d | null;
  protected cancelAction!: () => void;
  protected templateId: string | null = null;
  protected editTitleOnCreate: boolean = false;
  protected pendingSelectionListener: ((node: Konva.Node) => void) | null =
    null;
  onPropsChange = undefined;
  onInit = undefined;

  constructor() {
    super();

    this.initialize();
  }

  initialize(): void {
    this.initialized = false;
    this.state = FRAME_TOOL_STATE.IDLE;
    this.frameId = null;
    this.container = undefined;
    this.clickPoint = null;
  }

  getName(): string {
    return FRAME_TOOL_ACTION_NAME;
  }

  initProps(params?: WeaveFrameToolActionTriggerParams): WeaveFrameToolProps {
    return {
      ...params,
      title: params?.title ?? WEAVE_FRAME_NODE_DEFAULT_PROPS.title,
      editing: false,
      opacity: 1,
    };
  }

  setTemplateToUse(templateId: string | null): void {
    this.templateId = templateId;
  }

  private setupEvents() {
    const stage = this.instance.getStage();

    window.addEventListener(
      'keydown',
      (e) => {
        if (
          e.code === 'Escape' &&
          this.instance.getActiveAction() === FRAME_TOOL_ACTION_NAME
        ) {
          this.cancelAction();
          return;
        }
      },
      { signal: this.instance.getEventsController().signal }
    );

    stage.on('pointermove', () => {
      if (this.state === FRAME_TOOL_STATE.IDLE) {
        return;
      }

      this.setCursor();
    });

    stage.on('pointerclick', () => {
      if (this.state === FRAME_TOOL_STATE.IDLE) {
        return;
      }

      if (this.state === FRAME_TOOL_STATE.ADDING && this.templateId === null) {
        this.handleAdding();
        return;
      }
    });

    this.initialized = true;
  }

  private setState(state: WeaveFrameToolActionState) {
    this.state = state;
  }

  private addFrame() {
    this.setCursor();
    this.setFocusStage();

    this.instance.emitEvent<WeaveFrameToolActionOnAddingEvent>('onAddingFrame');

    this.templateId = null;
    this.frameId = null;
    this.clickPoint = null;
    this.setState(FRAME_TOOL_STATE.ADDING);
  }

  private handleAdding() {
    const { mousePoint, container } = this.instance.getMousePointer();

    if (container?.getAttrs().id !== WEAVE_NODE_LAYER_ID) {
      this.cancelAction?.();
      return;
    }

    this.clickPoint = mousePoint;
    this.container = container;

    this.frameId = uuidv4();

    const nodeHandler = this.instance.getNodeHandler<WeaveFrameNode>('frame');

    if (nodeHandler) {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { editTitleOnCreate, ...frameProps } = this.props;
      this.editTitleOnCreate = !!editTitleOnCreate;

      const node = nodeHandler.create(this.frameId, {
        ...frameProps,
        x: this.clickPoint.x,
        y: this.clickPoint.y,
      });

      this.instance.addNode(node, this.container?.getAttrs().id);

      this.instance.emitEvent<WeaveFrameToolActionOnAddedEvent>(
        'onAddedFrame',
        { nodeId: this.frameId }
      );
    }

    this.cancelAction?.();
  }

  trigger(
    cancelAction: () => void,
    params?: WeaveFrameToolActionTriggerParams
  ): void {
    if (!this.instance) {
      throw new Error('Instance not defined');
    }

    if (!this.initialized) {
      this.setupEvents();
    }
    const stage = this.instance.getStage();

    stage.container().tabIndex = 1;
    stage.container().focus();

    this.cancelAction = cancelAction;

    this.clearPendingSelectionListener();

    const selectionPlugin =
      this.instance.getPlugin<WeaveNodesSelectionPlugin>('nodesSelection');
    if (selectionPlugin) {
      selectionPlugin.setSelectedNodes([]);
    }

    this.props = this.initProps(params);
    this.addFrame();
  }

  cleanup(): void {
    const stage = this.instance.getStage();

    stage.container().style.cursor = 'default';

    const selectionPlugin =
      this.instance.getPlugin<WeaveNodesSelectionPlugin>('nodesSelection');
    const editTitle = this.editTitleOnCreate;
    this.editTitleOnCreate = false;

    if (selectionPlugin) {
      const frameId = this.frameId;
      const node = frameId ? stage.findOne(`#${frameId}`) : undefined;
      if (node) {
        selectionPlugin.setSelectedNodes([node]);
      } else if (frameId) {
        // addNode only writes the state: the Konva node renders later.
        this.selectWhenRendered(frameId, selectionPlugin, editTitle);
      }
      this.instance.triggerAction(SELECTION_TOOL_ACTION_NAME);

      if (node && editTitle) {
        this.openTitleEditor(node);
      }
    }

    this.frameId = null;
    this.container = undefined;
    this.clickPoint = null;
    this.templateId = null;
    this.setState(FRAME_TOOL_STATE.IDLE);
  }

  private clearPendingSelectionListener() {
    if (this.pendingSelectionListener) {
      this.instance.removeEventListener(
        'onNodeRenderedAdded',
        this.pendingSelectionListener
      );
      this.pendingSelectionListener = null;
    }
  }

  private openTitleEditor(frame: Konva.Node) {
    this.instance
      .getNodeHandler<WeaveFrameNode>('frame')
      ?.triggerTitleEdit(frame);
  }

  private selectWhenRendered(
    frameId: string,
    selectionPlugin: WeaveNodesSelectionPlugin,
    editTitle: boolean = false
  ) {
    this.clearPendingSelectionListener();

    const onRendered = (rendered: Konva.Node) => {
      // The reconciler also emits the event before the node is attached.
      if (rendered.id() !== frameId || !rendered.getParent()) {
        return;
      }
      this.clearPendingSelectionListener();
      selectionPlugin.setSelectedNodes([rendered]);
      if (editTitle) {
        this.openTitleEditor(rendered);
      }
    };

    this.pendingSelectionListener = onRendered;
    this.instance.addEventListener<Konva.Node>(
      'onNodeRenderedAdded',
      onRendered
    );
  }

  private setCursor() {
    const stage = this.instance.getStage();
    stage.container().style.cursor = 'crosshair';
  }

  private setFocusStage() {
    const stage = this.instance.getStage();
    stage.container().tabIndex = 1;
    stage.container().blur();
    stage.container().focus();
  }
}
