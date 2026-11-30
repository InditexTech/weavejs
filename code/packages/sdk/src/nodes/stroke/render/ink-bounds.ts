// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import Konva from 'konva';
import type { WeaveErasureBounds } from './erasure';
import type { PathContext } from './round-outline';

const MAX_SIDE = 1024;
const SAMPLES_PER_SCREEN_PX = 2;

let scratch: HTMLCanvasElement | undefined;

/** Measures the polygons and full circles emitted by the unclipped stroke renderer. */
export function measureOutlineBounds(
  draw: (ctx: PathContext) => void
): WeaveErasureBounds | null {
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  const include = (x: number, y: number) => {
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  };

  draw({
    fillStyle: '#000',
    beginPath() {},
    closePath() {},
    fill() {},
    moveTo: include,
    lineTo: include,
    arc(x, y, radius) {
      include(x - radius, y - radius);
      include(x + radius, y + radius);
    },
  });

  const width = right - left;
  const height = bottom - top;
  return width > 0 &&
    height > 0 &&
    [left, top, width, height].every(Number.isFinite)
    ? { x: left, y: top, width, height }
    : null;
}

function pixelBounds(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): WeaveErasureBounds | null {
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (rgba[(y * width + x) * 4 + 3] === 0) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = y;
    }
  }
  if (right < 0) return null;
  return { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

/** Measures the clipped outline on a bounded, reusable canvas in node space. */
export function measureInkBounds(
  area: WeaveErasureBounds,
  screenScale: number,
  draw: (ctx: CanvasRenderingContext2D) => void
): WeaveErasureBounds | null {
  if (
    area.width <= 0 ||
    area.height <= 0 ||
    !Object.values(area).every(Number.isFinite)
  ) {
    return null;
  }

  const scale = SAMPLES_PER_SCREEN_PX * screenScale;
  const width = Math.max(1, Math.min(MAX_SIDE, Math.ceil(area.width * scale)));
  const height = Math.max(
    1,
    Math.min(MAX_SIDE, Math.ceil(area.height * scale))
  );
  const sx = width / area.width;
  const sy = height / area.height;
  scratch ??= Konva.Util.createCanvasElement();
  if (scratch.width !== width) scratch.width = width;
  if (scratch.height !== height) scratch.height = height;
  const ctx = scratch.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.setTransform(sx, 0, 0, sy, -area.x * sx, -area.y * sy);
  draw(ctx);

  const pixels = pixelBounds(
    ctx.getImageData(0, 0, width, height).data,
    width,
    height
  );
  if (!pixels) return null;
  return {
    x: area.x + pixels.x / sx,
    y: area.y + pixels.y / sy,
    width: pixels.width / sx,
    height: pixels.height / sy,
  };
}
