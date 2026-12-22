// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

export const WEAVE_STAGE_PANNING_KEY = 'stagePanning';

export const WEAVE_STAGE_PANNING_THROTTLE_MS = 20;

export const WEAVE_STAGE_PANNING_WHEEL_IDLE_MS = 150;

export const WEAVE_STAGE_PANNING_DEFAULT_CONFIG = {
  edgePan: { offset: 25, speed: 20 },
  performance: {
    lowResolutionWhileMoving: { enabled: true, pixelRatioFactor: 0.5 },
  },
};
