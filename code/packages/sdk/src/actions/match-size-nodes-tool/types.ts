// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type { WeaveMatchSizeNodesOptions } from '@/managers/arrange-size';
import {
  MATCH_SIZE_NODES_DIMENSION,
  MATCH_SIZE_NODES_TOOL_STATE,
} from './constants';

export type WeaveMatchSizeNodesToolActionStateKeys =
  keyof typeof MATCH_SIZE_NODES_TOOL_STATE;
export type WeaveMatchSizeNodesToolActionState =
  (typeof MATCH_SIZE_NODES_TOOL_STATE)[WeaveMatchSizeNodesToolActionStateKeys];

export type WeaveMatchSizeNodesToolActionDimensionKeys =
  keyof typeof MATCH_SIZE_NODES_DIMENSION;
export type WeaveMatchSizeNodesToolActionDimension =
  (typeof MATCH_SIZE_NODES_DIMENSION)[WeaveMatchSizeNodesToolActionDimensionKeys];

export type WeaveMatchSizeNodesToolActionTriggerParams =
  WeaveMatchSizeNodesOptions & {
    triggerSelectionTool?: boolean;
  };
