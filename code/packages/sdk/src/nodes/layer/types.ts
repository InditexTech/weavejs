// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type { DeepPartial } from '@inditextech/weave-types';
import type { WeaveViewportCullingConfig } from '@/utils/viewport-culling';

export type WeaveLayerNodeProperties = {
  performance: {
    viewportCulling: WeaveViewportCullingConfig;
  };
};

export type WeaveLayerNodeParams = {
  config?: DeepPartial<WeaveLayerNodeProperties>;
};
