// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type { WeaveArrangeNodesOptions } from '@/managers/arrange-layout';
import {
  ARRANGE_NODES_LAYOUT,
  ARRANGE_NODES_ORDER,
  ARRANGE_NODES_TOOL_STATE,
} from './constants';

export type WeaveArrangeNodesToolActionStateKeys =
  keyof typeof ARRANGE_NODES_TOOL_STATE;
export type WeaveArrangeNodesToolActionState =
  (typeof ARRANGE_NODES_TOOL_STATE)[WeaveArrangeNodesToolActionStateKeys];

export type WeaveArrangeNodesToolActionLayoutKeys =
  keyof typeof ARRANGE_NODES_LAYOUT;
export type WeaveArrangeNodesToolActionLayout =
  (typeof ARRANGE_NODES_LAYOUT)[WeaveArrangeNodesToolActionLayoutKeys];

export type WeaveArrangeNodesToolActionOrderKeys =
  keyof typeof ARRANGE_NODES_ORDER;
export type WeaveArrangeNodesToolActionOrder =
  (typeof ARRANGE_NODES_ORDER)[WeaveArrangeNodesToolActionOrderKeys];

export type WeaveArrangeNodesToolActionTriggerParams =
  WeaveArrangeNodesOptions & {
    triggerSelectionTool?: boolean;
  };
