// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { afterAll, describe, expect, it, vi } from 'vitest';
import { WeaveBitmapWorker } from '../../bitmap-worker';
import { WeaveImageAdjuster } from '../adjuster';
import { WEAVE_IMAGE_ADJUSTMENTS_DEFAULT_CONFIG } from '../constants';
import { applyImageAdjustments, normalizeAdjustmentsSource } from '../kernel';
import type { WeaveImageAdjustments } from '../types';

const WIDTH = 64;
const HEIGHT = 48;

const adjustments: WeaveImageAdjustments = {
  sharpness: 20,
  brightness: 12,
  contrast: 10,
  saturation: 120,
  temperature: 5200,
  recolor: null,
  version: 1,
};

const toBlob = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('no blob'))),
      type,
      quality
    );
  });

// an image with smooth colours, an edge, and a fully transparent corner
async function createSource(type: string) {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext('2d')!;
  const data = context.createImageData(WIDTH, HEIGHT);
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const i = (y * WIDTH + x) * 4;
      const edge = x > 30 && x < 50 && y > 10 && y < 30;
      data.data[i] = edge ? 220 : (x * 255) / WIDTH;
      data.data[i + 1] = edge ? 60 : (y * 255) / HEIGHT;
      data.data[i + 2] = edge ? 60 : 200 - (x * 100) / WIDTH;
      data.data[i + 3] = type === 'image/png' && x < 8 && y < 8 ? 0 : 255;
    }
  }
  context.putImageData(data, 0, 0);
  return toBlob(canvas, type, 1);
}

async function decode(blob: Blob) {
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(bitmap, 0, 0);
  const { width, height } = bitmap;
  bitmap.close();
  return {
    width,
    height,
    data: context.getImageData(0, 0, width, height).data,
  };
}

const worker = new WeaveBitmapWorker();
const urls: string[] = [];
const adjuster = new WeaveImageAdjuster(
  worker,
  () => WEAVE_IMAGE_ADJUSTMENTS_DEFAULT_CONFIG
);

const urlOf = (blob: Blob) => {
  const url = URL.createObjectURL(blob);
  urls.push(url);
  return url;
};

afterAll(() => {
  worker.destroy();
  for (const url of urls) URL.revokeObjectURL(url);
});

describe('renderAdjustedImage in a browser', () => {
  it('renders a PNG with its size, its type and its alpha', async () => {
    const source = await createSource('image/png');
    const request = vi.spyOn(worker, 'request');

    const result = await adjuster.render({
      nodeId: 'png',
      url: urlOf(source),
      adjustments,
      options: {},
    });

    // it was the worker that rendered it, not the main thread
    expect(await request.mock.results[0].value).toMatchObject({ ok: true });
    request.mockRestore();

    expect(result.type).toBe('image/png');
    const original = await decode(source);
    const adjusted = await decode(result);
    expect(adjusted.width).toBe(WIDTH);
    expect(adjusted.height).toBe(HEIGHT);

    // the transparent corner is still transparent
    expect(adjusted.data[3]).toBe(0);
    expect(adjusted.data[((HEIGHT - 1) * WIDTH + WIDTH - 1) * 4 + 3]).toBe(255);

    // the opaque pixels are exactly what the function gives for the original
    const expected = applyImageAdjustments(
      new Uint8ClampedArray(original.data),
      WIDTH,
      HEIGHT,
      adjustments
    );
    let different = 0;
    for (let y = 10; y < HEIGHT; y++) {
      for (let x = 10; x < WIDTH; x++) {
        const i = (y * WIDTH + x) * 4;
        for (let c = 0; c < 4; c++) {
          if (adjusted.data[i + c] !== expected[i + c]) different++;
        }
      }
    }
    expect(different).toBe(0);
  });

  it('renders a JPEG with its size and its type, and changes the pixels', async () => {
    const source = await createSource('image/jpeg');

    const result = await adjuster.render({
      nodeId: 'jpeg',
      url: urlOf(source),
      adjustments: { ...adjustments, brightness: 60 },
      options: {},
    });

    expect(result.type).toBe('image/jpeg');
    const original = await decode(source);
    const adjusted = await decode(result);
    expect(adjusted.width).toBe(WIDTH);
    expect(adjusted.height).toBe(HEIGHT);
    const middle = ((HEIGHT / 2) * WIDTH + WIDTH / 2) * 4;
    expect(adjusted.data[middle + 1]).toBeGreaterThan(
      original.data[middle + 1]
    );
  });

  it('uses a lower quality when it is asked for', async () => {
    const source = await createSource('image/jpeg');
    const url = urlOf(source);

    const normal = await adjuster.render({
      nodeId: 'q',
      url,
      adjustments,
      options: { type: 'image/jpeg' },
    });
    const low = await adjuster.render({
      nodeId: 'q',
      url,
      adjustments,
      options: { type: 'image/jpeg', quality: 0.2 },
    });

    expect(low.size).toBeLessThan(normal.size);
  });

  it('rejects an image over the limit', async () => {
    const source = await createSource('image/png');
    const small = new WeaveImageAdjuster(worker, () => ({
      ...WEAVE_IMAGE_ADJUSTMENTS_DEFAULT_CONFIG,
      maxPixels: WIDTH * HEIGHT - 1,
    }));

    await expect(
      small.render({
        nodeId: 'big',
        url: urlOf(source),
        adjustments,
        options: {},
      })
    ).rejects.toMatchObject({ cause: 'ImageTooLarge' });
  });

  it('rejects a GIF', async () => {
    const gif = new Blob(
      [
        Uint8Array.from(
          atob('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'),
          (character) => character.charCodeAt(0)
        ),
      ],
      { type: 'image/gif' }
    );

    await expect(
      adjuster.render({
        nodeId: 'gif',
        url: urlOf(gif),
        adjustments,
        options: {},
      })
    ).rejects.toMatchObject({ cause: 'UnsupportedImageFormat' });
  });

  it('gives the same pixels for the same adjustments through the worker', async () => {
    const source = await createSource('image/png');
    const url = urlOf(source);
    const values = normalizeAdjustmentsSource(adjustments);

    const first = await decode(
      await adjuster.render({ nodeId: 'a', url, adjustments, options: {} })
    );
    const second = await decode(
      await adjuster.render({ nodeId: 'b', url, adjustments, options: {} })
    );

    expect(values.brightness).toBe(12);
    expect(Array.from(first.data)).toEqual(Array.from(second.data));
  });
});
