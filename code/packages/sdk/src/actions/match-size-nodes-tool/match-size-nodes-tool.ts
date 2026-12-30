// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type Konva from 'konva';
import { WeaveAction } from '@/actions/action';
import {
  type WeaveMatchSizeNodesToolActionState,
  type WeaveMatchSizeNodesToolActionTriggerParams,
} from './types';
import {
  MATCH_SIZE_NODES_TOOL_ACTION_NAME,
  MATCH_SIZE_NODES_TOOL_STATE,
} from './constants';
import { WeaveNodesSelectionPlugin } from '@/plugins/nodes-selection/nodes-selection';
import { SELECTION_TOOL_ACTION_NAME } from '../selection-tool/constants';
import {
  WeaveArrangeSizeManager,
  type WeaveMatchSizeNodesOptions,
} from '@/managers/arrange-size';

export class WeaveMatchSizeNodesToolAction extends WeaveAction {
  protected initialized: boolean = false;
  protected state!: WeaveMatchSizeNodesToolActionState;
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
    this.state = MATCH_SIZE_NODES_TOOL_STATE.IDLE;
  }

  getName(): string {
    return MATCH_SIZE_NODES_TOOL_ACTION_NAME;
  }

  private getSelectedNodes(): Konva.Node[] {
    const selectionPlugin =
      this.instance.getPlugin<WeaveNodesSelectionPlugin>('nodesSelection');

    return selectionPlugin?.getSelectedNodes() ?? [];
  }

  /**
   * Whether matching the size of the selected nodes to that target could resize
   * one of them. Nodes already of that size count as resizable.
   */
  canMatchSizeSelectedNodes(
    options?: Pick<WeaveMatchSizeNodesOptions, 'to'>
  ): boolean {
    return new WeaveArrangeSizeManager(this.instance).canMatchSize(
      this.getSelectedNodes(),
      options
    ).ok;
  }

  trigger(
    cancelAction: () => void,
    params?: WeaveMatchSizeNodesToolActionTriggerParams
  ): void {
    if (!this.instance) {
      throw new Error('Instance not defined');
    }

    this.initialized = true;
    const stage = this.instance.getStage();

    stage.container().tabIndex = 1;
    stage.container().focus();

    this.triggerSelectionTool = params?.triggerSelectionTool ?? true;
    this.cancelAction = cancelAction;

    if (params?.dimension) {
      new WeaveArrangeSizeManager(this.instance).matchSize(
        this.getSelectedNodes(),
        params
      );
    }

    this.cancelAction();
  }

  cleanup(): void {
    if (this.triggerSelectionTool) {
      this.instance.triggerAction(SELECTION_TOOL_ACTION_NAME);
    }

    this.state = MATCH_SIZE_NODES_TOOL_STATE.IDLE;
  }
}
