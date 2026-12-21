// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type { WeaveFrameTitleSizing } from './types';

export type FrameTitleLayoutParams = {
  sizing: WeaveFrameTitleSizing;
  zoom: number;
  baseFontSize: number;
  titleMargin: number;
  baseTextWidth: number;
  baseTextHeight: number;
};

export type FrameTitleLayout = {
  fontSize: number;
  stripHeight: number;
  textWidth: number;
};

export function getFrameTitleScale(
  sizing: WeaveFrameTitleSizing,
  zoom: number
): number {
  return sizing === 'screen' ? 1 / (zoom || 1) : 1;
}

export function getFrameTitleLayout({
  sizing,
  zoom,
  baseFontSize,
  titleMargin,
  baseTextWidth,
  baseTextHeight,
}: FrameTitleLayoutParams): FrameTitleLayout {
  const scale = getFrameTitleScale(sizing, zoom);

  return {
    fontSize: baseFontSize * scale,
    stripHeight: (baseTextHeight + 2 * titleMargin) * scale,
    textWidth: baseTextWidth * scale,
  };
}

// The title is drawn on one line: a line break is shown as a space.
export function getFrameTitleDisplayText(title: string | undefined): string {
  return (title ?? '').replace(/\s*[\r\n]+\s*/g, ' ');
}
