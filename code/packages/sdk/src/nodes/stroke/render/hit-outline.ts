// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type { Context } from 'konva/lib/Context';
import type { PathContext } from './round-outline';

const TOLERANCE_PX = 3;

export function drawHitOutline(
  ctx: Context,
  color: string,
  draw: (ctx: PathContext) => void
): void {
  const ratio = ctx.getCanvas().getPixelRatio();
  ctx.save();
  try {
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2 * TOLERANCE_PX;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    draw({
      fillStyle: color,
      beginPath: () => ctx.beginPath(),
      closePath: () => ctx.closePath(),
      moveTo: (x, y) => ctx.moveTo(x, y),
      lineTo: (x, y) => ctx.lineTo(x, y),
      arc: (x, y, r, a0, a1, ccw) => ctx.arc(x, y, r, a0, a1, ccw),
      fill() {
        ctx.fill();
        // The path is already transformed. Draw its margin in screen units.
        ctx.save();
        try {
          ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
          ctx.stroke();
        } finally {
          ctx.restore();
        }
      },
    });
  } finally {
    ctx.restore();
  }
}
