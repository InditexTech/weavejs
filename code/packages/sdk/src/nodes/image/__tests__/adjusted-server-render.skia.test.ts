// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment node

import { beforeAll, describe, it, vi } from 'vitest';
import { Canvas } from 'skia-canvas';
import { setupSkiaBackend } from '@/backend';
import { expectAdjustedFileToRenderAdjusted } from './adjusted-server-render';

vi.mock('@/weave', () => ({ Weave: class MockWeave {} }));

describe('an image node that points to an adjusted file, on the skia backend', () => {
  beforeAll(async () => {
    await setupSkiaBackend();
  });

  it('is drawn with the adjusted pixels', async () => {
    await expectAdjustedFileToRenderAdjusted({
      encodePNG: async (pixels, width, height) => {
        const canvas = new Canvas(width, height);
        const context = canvas.getContext('2d');
        const imageData = context.createImageData(width, height);
        imageData.data.set(pixels);
        context.putImageData(imageData, 0, 0);
        return canvas.toBuffer('png');
      },
    });
  });
});
