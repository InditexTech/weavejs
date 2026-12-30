// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type Konva from 'konva';
import { WeaveAction } from '@/actions/action';
import {
  type WeaveArrangeNodesToolActionState,
  type WeaveArrangeNodesToolActionTriggerParams,
} from './types';
import {
  ARRANGE_NODES_TOOL_ACTION_NAME,
  ARRANGE_NODES_TOOL_STATE,
} from './constants';
import { WeaveNodesSelectionPlugin } from '@/plugins/nodes-selection/nodes-selection';
import { SELECTION_TOOL_ACTION_NAME } from '../selection-tool/constants';
import {
  WeaveArrangeLayoutManager,
  type WeaveArrangeNodesOptions,
} from '@/managers/arrange-layout';

export class WeaveArrangeNodesToolAction extends WeaveAction {
  protected initialized: boolean = false;
  protected state!: WeaveArrangeNodesToolActionState;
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
    this.state = ARRANGE_NODES_TOOL_STATE.IDLE;
  }

  getName(): string {
    return ARRANGE_NODES_TOOL_ACTION_NAME;
  }

  private getSelectedNodes(): Konva.Node[] {
    const selectionPlugin =
      this.instance.getPlugin<WeaveNodesSelectionPlugin>('nodesSelection');

    return selectionPlugin?.getSelectedNodes() ?? [];
  }

  /**
   * Whether arranging the selected nodes with those options could move one of
   * them. Nodes already arranged count as movable.
   */
  canArrangeSelectedNodes(
    options?: Partial<WeaveArrangeNodesOptions>
  ): boolean {
    return new WeaveArrangeLayoutManager(this.instance).canArrange(
      this.getSelectedNodes(),
      options
    ).ok;
  }

  trigger(
    cancelAction: () => void,
    params?: WeaveArrangeNodesToolActionTriggerParams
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

    if (params?.layout) {
      new WeaveArrangeLayoutManager(this.instance).arrange(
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

    this.state = ARRANGE_NODES_TOOL_STATE.IDLE;
  }
}
