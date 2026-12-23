// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type Konva from 'konva';
import type { WeaveImageLoadingRender } from './types';

const SWEEP_PERIOD_MS = 1600;
// sizes on screen
const ICON_MIN_SIDE = 32;
const ICON_MAX_WIDTH = 40;
const ICON_SIDE_RATIO = 0.22;
const ICON_MIN_LINE = 1.5;
const GLYPH_WIDTH = 68;

// Moves to the center of the image, in screen units.
const toScreenUnits = (
  ctx: Konva.Context,
  {
    width,
    height,
    scale,
  }: { width: number; height: number; scale: { x: number; y: number } }
) => {
  ctx.translate(width / 2, height / 2);
  ctx.scale(1 / scale.x, 1 / scale.y);

  return { width: width * scale.x, height: height * scale.y };
};

const drawGlyph = (
  ctx: Konva.Context,
  info: Parameters<WeaveImageLoadingRender>[1],
  color: string,
  broken: boolean
) => {
  ctx.save();
  const { width, height } = toScreenUnits(ctx, info);

  const side = Math.min(width, height);

  if (side >= ICON_MIN_SIDE) {
    const size = Math.min(ICON_MAX_WIDTH, side * ICON_SIDE_RATIO) / GLYPH_WIDTH;
    ctx.scale(size, size);
    ctx.setAttr('strokeStyle', color);
    ctx.setAttr('lineWidth', Math.max(4, ICON_MIN_LINE / size));
    ctx.setAttr('lineJoin', 'round');
    ctx.setAttr('lineCap', 'round');

    ctx.beginPath();
    ctx.rect(-34, -27, 68, 54);
    ctx.moveTo(-26, 18);
    ctx.lineTo(-8, -2);
    ctx.lineTo(4, 10);
    ctx.lineTo(14, 1);
    ctx.lineTo(26, 14);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(14, -12, 5, 0, Math.PI * 2, false);
    ctx.stroke();

    if (broken) {
      ctx.beginPath();
      ctx.moveTo(-40, 34);
      ctx.lineTo(40, -34);
      ctx.stroke();
    }
  }

  ctx.restore();
};

/**
 * The built-in drawing of a loading image: a skeleton with a picture glyph and,
 * while `animate` is true, a light sweeping across it.
 */
export const defaultImageLoadingRender: WeaveImageLoadingRender = (
  ctx,
  info
) => {
  const { width, height, colors, time, animate } = info;

  ctx.setAttr('fillStyle', colors.background);
  ctx.fillRect(0, 0, width, height);

  drawGlyph(ctx, info, colors.icon, false);

  if (!animate) {
    return;
  }

  // all images sweep in phase
  const phase = (time % SWEEP_PERIOD_MS) / SWEEP_PERIOD_MS;
  const band = width * 0.4;
  const center = -band + phase * (width + band * 2);
  const gradient = ctx.createLinearGradient(center - band, 0, center + band, 0);
  gradient.addColorStop(0, 'rgba(255,255,255,0)');
  gradient.addColorStop(0.5, colors.highlight);
  gradient.addColorStop(1, 'rgba(255,255,255,0)');

  ctx.setAttr('fillStyle', gradient);
  ctx.fillRect(0, 0, width, height);
};

/**
 * The built-in indicator drawn over the thumbnail while the final image is
 * pending: a small spinner in the bottom right corner.
 */
export const defaultImagePendingRender: WeaveImageLoadingRender = (
  ctx,
  info
) => {
  const angle = info.animate ? (info.time / 200) % 7 : 0;
  const { width, height } = toScreenUnits(ctx, info);

  const side = Math.min(width, height);
  if (side < ICON_MIN_SIDE) {
    return;
  }

  const size = Math.min(1, Math.max(0.45, side / 200));
  ctx.translate(width / 2 - 24 * size, height / 2 - 24 * size);
  ctx.scale(size, size);

  ctx.setAttr('fillStyle', 'rgba(15,15,22,0.72)');
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2, false);
  ctx.fill();

  ctx.setAttr('strokeStyle', '#ffffff');
  ctx.setAttr('lineWidth', 2.5);
  ctx.setAttr('lineCap', 'round');
  ctx.beginPath();
  ctx.arc(0, 0, 7, angle, angle + 4.4, false);
  ctx.stroke();
};

/** The built-in drawing of an image that failed: a broken-picture card. */
export const defaultImageErrorRender: WeaveImageLoadingRender = (ctx, info) => {
  ctx.setAttr('fillStyle', info.colors.errorBackground);
  ctx.fillRect(0, 0, info.width, info.height);

  drawGlyph(ctx, info, info.colors.errorIcon, true);
};
