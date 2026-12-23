// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { z } from 'zod';

export const weaveImageAdjustmentsSchema = z
  .object({
    sharpness: z
      .number()
      .min(-100)
      .max(100)
      .describe('Sharpness, from -100 to 100. Negative values blur'),
    brightness: z
      .number()
      .min(-100)
      .max(100)
      .describe('Brightness, from -100 to 100'),
    contrast: z
      .number()
      .min(-100)
      .max(100)
      .describe('Contrast, from -100 to 100'),
    saturation: z
      .number()
      .min(0)
      .max(400)
      .describe('Saturation, from 0 to 400. 100 is unchanged'),
    temperature: z
      .number()
      .min(1500)
      .max(11500)
      .describe('Temperature in kelvin, from 1500 to 11500. 6500 is unchanged'),
    recolor: z
      .union([
        z.null(),
        z.object({ type: z.enum(['grayscale', 'sepia', 'washout']) }),
        z.object({ type: z.literal('tint'), color: z.string() }),
      ])
      .describe('One-click recolour, or null for none'),
    negate: z.boolean().optional().describe('Whether the colours are inverted'),
    version: z.literal(1),
  })
  .describe(
    'The picture adjustments applied to the image file the node points to'
  );
