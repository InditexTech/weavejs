// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type { WeaveLayerNodeProperties } from './types';

export const WEAVE_LAYER_NODE_TYPE = 'layer';

export const WEAVE_LAYER_NODE_DEFAULT_CONFIG: WeaveLayerNodeProperties = {
  performance: {
    viewportCulling: {
      enabled: true,
      margin: 0.5,
      minChildren: 10,
    },
  },
};
