// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { afterEach, describe, expect, it, vi } from 'vitest';
import { WORKER_SOURCE } from '../../bitmap-worker';
import { normalizeAdjustmentsSource } from '../kernel';
import { WEAVE_IMAGE_ADJUSTMENTS_NEUTRAL } from '../constants';
import type { WeaveImageAdjustments } from '../types';
import {
  APNG,
  createFakeEnvironment,
  GIF,
  JPEG,
  PNG,
  runWorkerSource,
  WEBP,
} from './worker-harness';

const OPTIONS = { maxPixels: 16_777_216 };

const adjust = (values: Partial<WeaveImageAdjustments>) =>
  normalizeAdjustmentsSource({ ...WEAVE_IMAGE_ADJUSTMENTS_NEUTRAL, ...values });

describe('the source of the worker', () => {
  it('has everything it needs: it runs with only its own scope', async () => {
    const env = createFakeEnvironment();
    env.files.set('https://example.com/a.jpg', JPEG());
    env.pixels = new Uint8ClampedArray([10, 20, 30, 255, 40, 50, 60, 200]);
    const worker = runWorkerSource(WORKER_SOURCE, env);

    await worker.send({
      id: 1,
      type: 'render',
      url: 'https://example.com/a.jpg',
      adjustments: adjust({ brightness: 100, sharpness: 50, saturation: 150 }),
      options: OPTIONS,
    });

    expect(worker.posted).toHaveLength(1);
    expect(worker.posted[0].ok).toBe(true);
    // the kernel ran in the worker: brightness 100 is white, alpha is as it was
    expect(Array.from(env.put[0])).toEqual([
      255, 255, 255, 255, 255, 255, 255, 200,
    ]);
  });

  it('still makes bitmaps for a message without a type', async () => {
    const env = createFakeEnvironment();
    env.files.set('https://example.com/a.jpg', JPEG());
    const worker = runWorkerSource(WORKER_SOURCE, env);

    await worker.send({ id: 7, url: 'https://example.com/a.jpg', width: 1 });

    expect(worker.posted).toHaveLength(1);
    expect(worker.posted[0]).toMatchObject({ id: 7, ok: true });
    expect(worker.posted[0].bitmap).toBeDefined();
  });

  describe('render', () => {
    const render = async (
      env: ReturnType<typeof createFakeEnvironment>,
      options: Record<string, unknown> = {},
      adjustments = adjust({})
    ) => {
      const worker = runWorkerSource(WORKER_SOURCE, env);
      await worker.send({
        id: 1,
        type: 'render',
        url: 'https://example.com/a',
        adjustments,
        options: { ...OPTIONS, ...options },
      });
      return worker.posted[0];
    };

    it('keeps the type of a JPEG original and uses quality 0.92', async () => {
      const env = createFakeEnvironment();
      env.files.set('https://example.com/a', JPEG());

      const reply = await render(env);

      expect(reply.ok).toBe(true);
      expect(reply.blob?.type).toBe('image/jpeg');
      expect(env.encoded).toEqual([{ type: 'image/jpeg', quality: 0.92 }]);
    });

    it('keeps the type of a PNG original, with no quality', async () => {
      const env = createFakeEnvironment();
      env.files.set('https://example.com/a', PNG());

      const reply = await render(env);

      expect(reply.blob?.type).toBe('image/png');
      expect(env.encoded[0].type).toBe('image/png');
      expect(env.encoded[0].quality).toBeUndefined();
    });

    it('keeps the alpha channel of a PNG', async () => {
      const env = createFakeEnvironment();
      env.files.set('https://example.com/a', PNG());
      env.pixels = new Uint8ClampedArray([200, 100, 50, 0, 10, 20, 30, 128]);

      await render(env, {}, adjust({ contrast: 40, temperature: 4000 }));

      expect(env.put[0][3]).toBe(0);
      expect(env.put[0][7]).toBe(128);
    });

    it('uses the type and the quality that are requested', async () => {
      const env = createFakeEnvironment();
      env.files.set('https://example.com/a', PNG());

      const reply = await render(env, { type: 'image/webp', quality: 0.5 });

      expect(reply.blob?.type).toBe('image/webp');
      expect(env.encoded).toEqual([{ type: 'image/webp', quality: 0.5 }]);
    });

    it('rejects an image over the limit', async () => {
      const env = createFakeEnvironment();
      env.files.set('https://example.com/a', JPEG());
      env.size = { width: 8000, height: 6000 };

      const reply = await render(env);

      expect(reply.ok).toBe(false);
      expect(reply.error?.code).toBe('ImageTooLarge');
      expect(reply.error?.message).toContain('16777216');
      expect(env.encoded).toHaveLength(0);
    });

    it('renders an image that is at the limit', async () => {
      const env = createFakeEnvironment();
      env.files.set('https://example.com/a', JPEG());
      env.size = { width: 4096, height: 4096 };

      const reply = await render(env);

      expect(reply.ok).toBe(true);
    });

    it.each([
      ['a GIF', GIF],
      ['an animated PNG', APNG],
      ['an animated WebP', () => WEBP(true)],
    ])('rejects %s', async (_, file) => {
      const env = createFakeEnvironment();
      env.files.set('https://example.com/a', file());

      const reply = await render(env);

      expect(reply.ok).toBe(false);
      expect(reply.error?.code).toBe('UnsupportedImageFormat');
      expect(reply.error?.message).toContain('not supported');
    });

    it('renders a WebP that is not animated', async () => {
      const env = createFakeEnvironment();
      env.files.set('https://example.com/a', WEBP(false));

      const reply = await render(env);

      expect(reply.ok).toBe(true);
      expect(reply.blob?.type).toBe('image/webp');
    });

    it('rejects a file that cannot be downloaded', async () => {
      const env = createFakeEnvironment();

      const reply = await render(env);

      expect(reply.ok).toBe(false);
      expect(reply.error?.code).toBe('ErrorLoadingImage');
    });

    it('rejects a file that cannot be decoded', async () => {
      const env = createFakeEnvironment();
      env.files.set('https://example.com/a', JPEG());
      env.failDecode = true;

      const reply = await render(env);

      expect(reply.ok).toBe(false);
      expect(reply.error?.code).toBe('InvalidImage');
    });

    it('answers an unknown message with an error', async () => {
      const worker = runWorkerSource(WORKER_SOURCE, createFakeEnvironment());

      await worker.send({ id: 3, type: 'nope' });

      expect(worker.posted[0]).toMatchObject({ id: 3, ok: false });
    });
  });

  describe('preview', () => {
    class FakeImageData {
      constructor(
        public data: Uint8ClampedArray,
        public width: number,
        public height: number
      ) {}
    }

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    const open = (
      worker: ReturnType<typeof runWorkerSource>,
      session = 's1',
      maxSide = 1600
    ) =>
      worker.send({
        id: 1,
        type: 'preview-open',
        url: 'https://example.com/a.jpg',
        session,
        maxSide,
      });

    const adjustPreview = (
      worker: ReturnType<typeof runWorkerSource>,
      id: number,
      values: Partial<WeaveImageAdjustments>,
      session = 's1'
    ) =>
      worker.send({
        id,
        type: 'preview-adjust',
        session,
        adjustments: adjust(values),
      });

    it('keeps the pixels once and adjusts a copy of them each time', async () => {
      vi.stubGlobal('ImageData', FakeImageData);
      const env = createFakeEnvironment();
      env.files.set('https://example.com/a.jpg', JPEG());
      env.pixels = new Uint8ClampedArray([10, 20, 30, 255, 40, 50, 60, 200]);
      const worker = runWorkerSource(WORKER_SOURCE, env);

      await open(worker);
      await adjustPreview(worker, 2, { brightness: 100 });
      await adjustPreview(worker, 3, { brightness: -100 });
      await adjustPreview(worker, 4, {});

      expect(worker.posted.map((reply) => [reply.id, reply.ok])).toEqual([
        [1, true],
        [2, true],
        [3, true],
        [4, true],
      ]);
      expect(Array.from(worker.posted[1].bitmap!.data!)).toEqual([
        255, 255, 255, 255, 255, 255, 255, 200,
      ]);
      expect(Array.from(worker.posted[2].bitmap!.data!)).toEqual([
        0, 0, 0, 255, 0, 0, 0, 200,
      ]);
      // the pixels that were kept were not changed by the others
      expect(Array.from(worker.posted[3].bitmap!.data!)).toEqual([
        10, 20, 30, 255, 40, 50, 60, 200,
      ]);
    });

    it('reduces a large image to the size of the preview', async () => {
      vi.stubGlobal('ImageData', FakeImageData);
      const env = createFakeEnvironment();
      env.files.set('https://example.com/a.jpg', JPEG());
      env.size = { width: 4000, height: 6000 };
      const worker = runWorkerSource(WORKER_SOURCE, env);

      await open(worker, 's1', 1500);
      await adjustPreview(worker, 2, { brightness: 10 });

      expect(worker.posted[1].bitmap).toMatchObject({
        width: 1000,
        height: 1500,
      });
    });

    it('does not enlarge a small image', async () => {
      vi.stubGlobal('ImageData', FakeImageData);
      const env = createFakeEnvironment();
      env.files.set('https://example.com/a.jpg', JPEG());
      env.size = { width: 300, height: 200 };
      const worker = runWorkerSource(WORKER_SOURCE, env);

      await open(worker);
      await adjustPreview(worker, 2, { brightness: 10 });

      expect(worker.posted[1].bitmap).toMatchObject({
        width: 300,
        height: 200,
      });
    });

    it('answers an adjust for a session that is not there with SessionLost', async () => {
      vi.stubGlobal('ImageData', FakeImageData);
      const worker = runWorkerSource(WORKER_SOURCE, createFakeEnvironment());

      await adjustPreview(worker, 2, { brightness: 10 }, 'nothing');

      expect(worker.posted[0].ok).toBe(false);
      expect(worker.posted[0].error?.code).toBe('SessionLost');
    });

    it('forgets a session that is closed, and does not answer', async () => {
      vi.stubGlobal('ImageData', FakeImageData);
      const env = createFakeEnvironment();
      env.files.set('https://example.com/a.jpg', JPEG());
      const worker = runWorkerSource(WORKER_SOURCE, env);

      await open(worker);
      await worker.send({ id: 9, type: 'preview-close', session: 's1' });
      await adjustPreview(worker, 2, { brightness: 10 });

      expect(worker.posted.map((reply) => reply.id)).toEqual([1, 2]);
      expect(worker.posted[1].error?.code).toBe('SessionLost');
    });

    it('keeps only the latest sessions', async () => {
      vi.stubGlobal('ImageData', FakeImageData);
      const env = createFakeEnvironment();
      env.files.set('https://example.com/a.jpg', JPEG());
      const worker = runWorkerSource(WORKER_SOURCE, env);

      for (let i = 1; i <= 5; i++) {
        await open(worker, `s${i}`);
      }
      await adjustPreview(worker, 10, { brightness: 10 }, 's1');
      await adjustPreview(worker, 11, { brightness: 10 }, 's5');

      expect(worker.posted.at(-2)?.error?.code).toBe('SessionLost');
      expect(worker.posted.at(-1)?.ok).toBe(true);
    });

    it('rejects a GIF and an image that cannot be downloaded or decoded', async () => {
      vi.stubGlobal('ImageData', FakeImageData);
      const env = createFakeEnvironment();
      env.files.set('https://example.com/gif', GIF());
      env.files.set('https://example.com/broken', JPEG());
      const worker = runWorkerSource(WORKER_SOURCE, env);
      const openUrl = (id: number, url: string) =>
        worker.send({
          id,
          type: 'preview-open',
          url,
          session: 's',
          maxSide: 1600,
        });

      await openUrl(1, 'https://example.com/gif');
      await openUrl(2, 'https://example.com/missing');
      env.failDecode = true;
      await openUrl(3, 'https://example.com/broken');

      expect(worker.posted.map((reply) => reply.error?.code)).toEqual([
        'UnsupportedImageFormat',
        'ErrorLoadingImage',
        'InvalidImage',
      ]);
    });
  });

  describe('inspect', () => {
    const inspect = async (
      env: ReturnType<typeof createFakeEnvironment>,
      pixels = 0,
      maxPixels = 16_777_216
    ) => {
      const worker = runWorkerSource(WORKER_SOURCE, env);
      await worker.send({
        id: 1,
        type: 'inspect',
        url: 'https://example.com/a',
        pixels,
        maxPixels,
      });
      return worker.posted[0];
    };

    const withFile = (file: Blob) => {
      const env = createFakeEnvironment();
      env.files.set('https://example.com/a', file);
      return env;
    };

    it('accepts a still image within the limit', async () => {
      expect((await inspect(withFile(JPEG()), 100)).ok).toBe(true);
    });

    it('does not decode the file when its size is known', async () => {
      const env = withFile(JPEG());
      env.failDecode = true;

      expect((await inspect(env, 100)).ok).toBe(true);
    });

    it('decodes it when the size is not known', async () => {
      const env = withFile(JPEG());
      env.size = { width: 8000, height: 6000 };

      expect((await inspect(env)).error?.code).toBe('ImageTooLarge');
    });

    it.each([
      ['UnsupportedImageFormat', GIF],
      ['UnsupportedImageFormat', APNG],
    ])('refuses with %s', async (code, file) => {
      expect((await inspect(withFile(file()), 100)).error?.code).toBe(code);
    });

    it('refuses a known size over the limit, and a missing file', async () => {
      expect((await inspect(withFile(JPEG()), 101, 100)).error?.code).toBe(
        'ImageTooLarge'
      );
      expect((await inspect(createFakeEnvironment())).error?.code).toBe(
        'ErrorLoadingImage'
      );
    });
  });
});
