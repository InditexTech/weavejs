// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type Konva from 'konva';
import { WeaveAction } from '@/actions/action';
import {
  type WeaveDistributeNodesToolActionState,
  type WeaveDistributeNodesToolActionTriggerParams,
} from './types';
import {
  DISTRIBUTE_NODES_TOOL_ACTION_NAME,
  DISTRIBUTE_NODES_TOOL_STATE,
} from './constants';
import { WeaveNodesSelectionPlugin } from '@/plugins/nodes-selection/nodes-selection';
import { SELECTION_TOOL_ACTION_NAME } from '../selection-tool/constants';
import {
  WeaveArrangeManager,
  type WeaveDistributeNodesOptions,
} from '@/managers/arrange';

export class WeaveDistributeNodesToolAction extends WeaveAction {
  protected initialized: boolean = false;
  protected state!: WeaveDistributeNodesToolActionState;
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
    this.state = DISTRIBUTE_NODES_TOOL_STATE.IDLE;
  }

  getName(): string {
    return DISTRIBUTE_NODES_TOOL_ACTION_NAME;
  }

  private getSelectedNodes(): Konva.Node[] {
    const selectionPlugin =
      this.instance.getPlugin<WeaveNodesSelectionPlugin>('nodesSelection');

    return selectionPlugin?.getSelectedNodes() ?? [];
  }

  /**
   * Whether distributing the selected nodes, with that reference and gap, could
   * move one of them. Nodes already distributed count as movable.
   */
  canDistributeSelectedNodes(
    options?: Pick<WeaveDistributeNodesOptions, 'reference' | 'gap'>
  ): boolean {
    return new WeaveArrangeManager(this.instance).canDistribute(
      this.getSelectedNodes(),
      options
    ).ok;
  }

  trigger(
    cancelAction: () => void,
    params?: WeaveDistributeNodesToolActionTriggerParams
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

    if (params?.axis) {
      new WeaveArrangeManager(this.instance).distribute(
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

    this.state = DISTRIBUTE_NODES_TOOL_STATE.IDLE;
  }
}
