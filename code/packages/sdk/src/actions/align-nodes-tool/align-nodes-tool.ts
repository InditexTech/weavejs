// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { WeaveAction } from '@/actions/action';
import {
  type WeaveAlignNodesToolActionState,
  type WeaveAlignNodesToolActionTriggerParams,
} from './types';
import {
  ALIGN_NODES_TOOL_ACTION_NAME,
  ALIGN_NODES_TOOL_STATE,
} from './constants';
import { WeaveNodesSelectionPlugin } from '@/plugins/nodes-selection/nodes-selection';
import type Konva from 'konva';
import { SELECTION_TOOL_ACTION_NAME } from '../selection-tool/constants';
import { WeaveArrangeManager } from '@/managers/arrange';

export class WeaveAlignNodesToolAction extends WeaveAction {
  protected initialized: boolean = false;
  protected state!: WeaveAlignNodesToolActionState;
  protected triggerSelectionTool!: boolean;
  protected cancelAction!: () => void;
  onPropsChange = undefined;
  onInit = undefined;

  constructor() {
    super();

    this.initialize();
  }

  initialize(): void {
    this.initialized = false;
    this.state = ALIGN_NODES_TOOL_STATE.IDLE;
  }

  getName(): string {
    return ALIGN_NODES_TOOL_ACTION_NAME;
  }

  private setupEvents() {
    this.initialized = true;
  }

  private setState(state: WeaveAlignNodesToolActionState) {
    this.state = state;
  }

  private getSelectedNodes(): Konva.Node[] {
    const selectionPlugin =
      this.instance.getPlugin<WeaveNodesSelectionPlugin>('nodesSelection');

    return selectionPlugin?.getSelectedNodes() ?? [];
  }

  /**
   * Whether the selected nodes can be aligned.
   *
   * @returns `false` when two or more nodes are selected and aligning would
   *   move nothing: fewer than two of them may move, they are in different
   *   containers or one of them is busy. With no node or one node selected,
   *   `true`.
   */
  canAlignSelectedNodes(): boolean {
    const selectedNodes = this.getSelectedNodes();

    return (
      selectedNodes.length < 2 ||
      new WeaveArrangeManager(this.instance).getUnits(selectedNodes) !== null
    );
  }

  trigger(
    cancelAction: () => void,
    params?: WeaveAlignNodesToolActionTriggerParams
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

    this.triggerSelectionTool = params?.triggerSelectionTool ?? true;
    this.cancelAction = cancelAction;

    if (params?.alignTo) {
      new WeaveArrangeManager(this.instance).align(
        this.getSelectedNodes(),
        params.alignTo
      );
    }

    this.cancelAction();
  }

  cleanup(): void {
    if (this.triggerSelectionTool) {
      this.instance.triggerAction(SELECTION_TOOL_ACTION_NAME);
    }

    this.setState(ALIGN_NODES_TOOL_STATE.IDLE);
  }
}
