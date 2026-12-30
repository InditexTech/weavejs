// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type { WeaveDistributeNodesOptions } from '@/managers/arrange';
import {
  DISTRIBUTE_NODES_AXIS,
  DISTRIBUTE_NODES_MODE,
  DISTRIBUTE_NODES_TOOL_STATE,
} from './constants';

export type WeaveDistributeNodesToolActionStateKeys =
  keyof typeof DISTRIBUTE_NODES_TOOL_STATE;
export type WeaveDistributeNodesToolActionState =
  (typeof DISTRIBUTE_NODES_TOOL_STATE)[WeaveDistributeNodesToolActionStateKeys];

export type WeaveDistributeNodesToolActionAxisKeys =
  keyof typeof DISTRIBUTE_NODES_AXIS;
export type WeaveDistributeNodesToolActionAxis =
  (typeof DISTRIBUTE_NODES_AXIS)[WeaveDistributeNodesToolActionAxisKeys];

export type WeaveDistributeNodesToolActionModeKeys =
  keyof typeof DISTRIBUTE_NODES_MODE;
export type WeaveDistributeNodesToolActionMode =
  (typeof DISTRIBUTE_NODES_MODE)[WeaveDistributeNodesToolActionModeKeys];

export type WeaveDistributeNodesToolActionTriggerParams =
  WeaveDistributeNodesOptions & {
    triggerSelectionTool?: boolean;
  };
