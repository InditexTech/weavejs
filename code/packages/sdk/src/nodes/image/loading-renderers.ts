// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type Konva from 'konva';
import type { WeaveImageLoadingRender } from './types';

const SWEEP_PERIOD_MS = 1600;
const GLYPH_MIN_WIDTH = 100;
const GLYPH_MIN_HEIGHT = 80;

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

  if (width >= GLYPH_MIN_WIDTH && height >= GLYPH_MIN_HEIGHT) {
    ctx.setAttr('strokeStyle', color);
    ctx.setAttr('lineWidth', 4);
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

  if (width < GLYPH_MIN_WIDTH || height < GLYPH_MIN_HEIGHT) {
    return;
  }

  const x = width / 2 - 24;
  const y = height / 2 - 24;

  ctx.setAttr('fillStyle', 'rgba(15,15,22,0.72)');
  ctx.beginPath();
  ctx.arc(x, y, 14, 0, Math.PI * 2, false);
  ctx.fill();

  ctx.setAttr('strokeStyle', '#ffffff');
  ctx.setAttr('lineWidth', 2.5);
  ctx.setAttr('lineCap', 'round');
  ctx.beginPath();
  ctx.arc(x, y, 7, angle, angle + 4.4, false);
  ctx.stroke();
};

/** The built-in drawing of an image that failed: a broken-picture card. */
export const defaultImageErrorRender: WeaveImageLoadingRender = (ctx, info) => {
  ctx.setAttr('fillStyle', info.colors.errorBackground);
  ctx.fillRect(0, 0, info.width, info.height);

  drawGlyph(ctx, info, info.colors.errorIcon, true);
};
