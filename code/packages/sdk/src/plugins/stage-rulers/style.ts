// SPDX-FileCopyrightText: 2026 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type { DeepPartial } from '@inditextech/weave-types';
import { mergeExceptArrays } from '@/utils/utils';
import { WEAVE_STAGE_RULERS_DEFAULT_STYLE } from './constants';
import type { WeaveStageRulersStyle } from './types';

export type WeaveStageRulersColorContext = {
  fillStyle: string | CanvasGradient | CanvasPattern;
};

const COLOR_KEY = /(color|background)$/i;

// A canvas ignores an invalid colour, so a valid one reads the same whatever
// was set before it.
const isValidColor = (
  context: WeaveStageRulersColorContext,
  color: string
): boolean => {
  context.fillStyle = '#000000';
  context.fillStyle = color;
  const first = context.fillStyle;
  context.fillStyle = '#ffffff';
  context.fillStyle = color;
  return first === context.fillStyle;
};

export const mergeRulersStyle = (
  base: WeaveStageRulersStyle,
  partial?: DeepPartial<WeaveStageRulersStyle>
): WeaveStageRulersStyle =>
  mergeExceptArrays(structuredClone(base), partial ?? {});

export const resolveRulersStyle = (
  style: WeaveStageRulersStyle,
  context: WeaveStageRulersColorContext | null,
  onInvalid?: (path: string, value: unknown) => void
): WeaveStageRulersStyle => {
  const resolved = structuredClone(style);

  if (!context) return resolved;

  const visit = (
    target: Record<string, unknown>,
    defaults: Record<string, unknown>,
    path: string
  ) => {
    for (const [key, value] of Object.entries(target)) {
      const keyPath = path ? `${path}.${key}` : key;

      if (value && typeof value === 'object') {
        visit(
          value as Record<string, unknown>,
          defaults[key] as Record<string, unknown>,
          keyPath
        );
      } else if (
        COLOR_KEY.test(key) &&
        !isValidColor(context, value as string)
      ) {
        onInvalid?.(keyPath, value);
        target[key] = defaults[key];
      }
    }
  };

  visit(resolved, WEAVE_STAGE_RULERS_DEFAULT_STYLE, '');

  return resolved;
};
