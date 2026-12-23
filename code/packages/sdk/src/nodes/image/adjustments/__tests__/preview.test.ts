// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Blob as NodeBlob } from 'node:buffer';
import type { WeaveBitmapWorker } from '../../bitmap-worker';
import { WeaveImagePreview } from '../preview';
import { WEAVE_IMAGE_ADJUSTMENTS_DEFAULT_CONFIG } from '../constants';
import type { WeaveImageAdjustments } from '../types';
import { WEAVE_IMAGE_ADJUSTMENTS_NEUTRAL } from '../constants';

const URL_A = 'https://example.com/a.jpg';
const URL_B = 'https://example.com/b.jpg';

type Message = Record<string, unknown> & { type: string };
type Reply = {
  ok: boolean;
  bitmap?: ImageBitmap;
  error?: { code: string; message: string };
};

const bitmap = (label: string) =>
  ({ label, close: vi.fn() } as unknown as ImageBitmap & {
    label: string;
    close: ReturnType<typeof vi.fn>;
  });

const values = (extra: Partial<WeaveImageAdjustments>) => ({
  ...WEAVE_IMAGE_ADJUSTMENTS_NEUTRAL,
  ...extra,
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function setup() {
  const requests: Array<{ url: string; message: Message }> = [];
  const posts: Array<{ url: string; message: Message }> = [];
  let handler: (message: Message) => Promise<Reply | undefined> = async () => ({
    ok: true,
  });

  const worker = {
    request: vi.fn(async (url: string, message: Message) => {
      requests.push({ url, message });
      return handler(message);
    }),
    post: vi.fn((url: string, message: Message) => {
      posts.push({ url, message });
    }),
  } as unknown as WeaveBitmapWorker;

  const onChange = vi.fn();
  const onError = vi.fn();
  const preview = new WeaveImagePreview(
    worker,
    () => WEAVE_IMAGE_ADJUSTMENTS_DEFAULT_CONFIG,
    onChange,
    onError
  );

  return {
    preview,
    requests,
    posts,
    onChange,
    onError,
    answer: (next: (message: Message) => Promise<Reply | undefined>) => {
      handler = next;
    },
    adjustRequests: () =>
      requests.filter((r) => r.message.type === 'preview-adjust'),
    openRequests: () =>
      requests.filter((r) => r.message.type === 'preview-open'),
  };
}

const flush = async () => {
  for (let i = 0; i < 20; i++) {
    await Promise.resolve();
  }
};

describe('WeaveImagePreview', () => {
  describe('with a worker', () => {
    it('opens the image once and then only sends the values', async () => {
      const t = setup();
      let count = 0;
      t.answer(async (message) =>
        message.type === 'preview-adjust'
          ? { ok: true, bitmap: bitmap(`b${++count}`) }
          : { ok: true }
      );

      t.preview.set('n', URL_A, values({ brightness: 10 }));
      await flush();
      t.preview.set('n', URL_A, values({ brightness: 20 }));
      await flush();

      expect(t.openRequests()).toHaveLength(1);
      expect(t.openRequests()[0].message).toMatchObject({
        url: URL_A,
        maxSide: WEAVE_IMAGE_ADJUSTMENTS_DEFAULT_CONFIG.previewMaxSide,
      });
      expect(t.adjustRequests()).toHaveLength(2);
      expect(t.adjustRequests()[1].message.adjustments).toMatchObject({
        brightness: 20,
      });
      expect((t.preview.get('n') as unknown as { label: string }).label).toBe(
        'b2'
      );
      // the first bitmap was replaced and let go
      expect(t.onChange).toHaveBeenCalledTimes(2);
    });

    it('goes to the worker that holds the file of the image', async () => {
      const t = setup();
      t.answer(async () => ({ ok: true, bitmap: bitmap('b') }));

      t.preview.set('n', URL_A, values({ contrast: 5 }));
      await flush();

      expect(t.requests.every((r) => r.url === URL_A)).toBe(true);
    });

    it('computes only the newest values when they arrive faster', async () => {
      const t = setup();
      const first = deferred<Reply>();
      let call = 0;
      t.answer(async (message) => {
        if (message.type !== 'preview-adjust') return { ok: true };
        call++;
        return call === 1
          ? first.promise
          : { ok: true, bitmap: bitmap('last') };
      });

      for (let brightness = 1; brightness <= 10; brightness++) {
        t.preview.set('n', URL_A, values({ brightness }));
        await flush();
      }
      first.resolve({ ok: true, bitmap: bitmap('first') });
      await flush();

      expect(t.adjustRequests()).toHaveLength(2);
      expect(t.adjustRequests()[0].message.adjustments).toMatchObject({
        brightness: 1,
      });
      expect(t.adjustRequests()[1].message.adjustments).toMatchObject({
        brightness: 10,
      });
      expect((t.preview.get('n') as unknown as { label: string }).label).toBe(
        'last'
      );
    });

    it('closes the bitmaps that are replaced and the one it ends with', async () => {
      const t = setup();
      const made: Array<ReturnType<typeof bitmap>> = [];
      t.answer(async (message) => {
        if (message.type !== 'preview-adjust') return { ok: true };
        const next = bitmap(`b${made.length}`);
        made.push(next);
        return { ok: true, bitmap: next };
      });

      t.preview.set('n', URL_A, values({ brightness: 1 }));
      await flush();
      t.preview.set('n', URL_A, values({ brightness: 2 }));
      await flush();
      t.preview.set('n', URL_A, values({ brightness: 3 }));
      await flush();

      expect(made).toHaveLength(3);
      expect(made[0].close).toHaveBeenCalledTimes(1);
      expect(made[1].close).toHaveBeenCalledTimes(1);
      expect(made[2].close).not.toHaveBeenCalled();

      t.preview.clear('n');

      expect(made[2].close).toHaveBeenCalledTimes(1);
    });

    it('closes a bitmap that arrives after the preview was removed', async () => {
      const t = setup();
      const pending = deferred<Reply>();
      t.answer(async (message) =>
        message.type === 'preview-adjust' ? pending.promise : { ok: true }
      );

      t.preview.set('n', URL_A, values({ brightness: 1 }));
      await flush();
      t.preview.clear('n');
      const late = bitmap('late');
      pending.resolve({ ok: true, bitmap: late });
      await flush();

      expect(late.close).toHaveBeenCalledTimes(1);
      expect(t.preview.get('n')).toBeUndefined();
    });

    it('tells the worker to let the image go when it is removed', async () => {
      const t = setup();
      t.answer(async () => ({ ok: true, bitmap: bitmap('b') }));
      t.preview.set('n', URL_A, values({ brightness: 1 }));
      await flush();

      t.preview.clear('n');

      expect(t.posts).toHaveLength(1);
      expect(t.posts[0].url).toBe(URL_A);
      expect(t.posts[0].message).toMatchObject({ type: 'preview-close' });
      expect(t.preview.has('n')).toBe(false);
      expect(t.onChange).toHaveBeenLastCalledWith('n');
    });

    it('does not send anything for a preview that was never opened', () => {
      const t = setup();
      t.answer(() => new Promise(() => undefined));

      t.preview.set('n', URL_A, values({ brightness: 1 }));
      t.preview.clear('n');

      expect(t.posts).toHaveLength(0);
    });

    it('opens the new image when the URL of the node changes', async () => {
      const t = setup();
      t.answer(async () => ({ ok: true, bitmap: bitmap('b') }));

      t.preview.set('n', URL_A, values({ brightness: 1 }));
      await flush();
      t.preview.set('n', URL_B, values({ brightness: 1 }));
      await flush();

      expect(t.openRequests().map((r) => r.url)).toEqual([URL_A, URL_B]);
      expect(t.posts[0].message).toMatchObject({ type: 'preview-close' });
      const sessions = t.openRequests().map((r) => r.message.session);
      expect(sessions[0]).not.toBe(sessions[1]);
    });

    it('keeps the previews of different nodes apart', async () => {
      const t = setup();
      t.answer(async (message) =>
        message.type === 'preview-adjust'
          ? { ok: true, bitmap: bitmap(String(message.session)) }
          : { ok: true }
      );

      t.preview.set('one', URL_A, values({ brightness: 1 }));
      t.preview.set('two', URL_A, values({ brightness: 2 }));
      await flush();
      t.preview.clear('one');

      expect(t.preview.has('one')).toBe(false);
      expect(t.preview.get('two')).toBeDefined();
    });

    it('opens the image again when the worker lost it', async () => {
      const t = setup();
      let adjusts = 0;
      t.answer(async (message) => {
        if (message.type !== 'preview-adjust') return { ok: true };
        adjusts++;
        return adjusts === 1
          ? { ok: false, error: { code: 'SessionLost', message: 'lost' } }
          : { ok: true, bitmap: bitmap('again') };
      });

      t.preview.set('n', URL_A, values({ brightness: 4 }));
      await flush();

      expect(t.openRequests()).toHaveLength(2);
      expect(t.adjustRequests()).toHaveLength(2);
      expect(t.adjustRequests()[1].message.adjustments).toMatchObject({
        brightness: 4,
      });
      expect((t.preview.get('n') as unknown as { label: string }).label).toBe(
        'again'
      );
    });

    it('reports an image that cannot be previewed, once, and keeps the image as it is', async () => {
      const t = setup();
      t.answer(async () => ({
        ok: false,
        error: {
          code: 'UnsupportedImageFormat',
          message: 'GIF images are not supported',
        },
      }));

      t.preview.set('n', URL_A, values({ brightness: 4 }));
      await flush();
      t.preview.set('n', URL_A, values({ brightness: 5 }));
      await flush();

      expect(t.onError).toHaveBeenCalledTimes(1);
      expect(t.onError.mock.calls[0][1]).toMatchObject({
        cause: 'UnsupportedImageFormat',
      });
      expect(t.preview.get('n')).toBeUndefined();
      expect(t.requests).toHaveLength(1);
    });

    it('rejects a tint that is not a colour, before any work', () => {
      const t = setup();

      expect(() =>
        t.preview.set(
          'n',
          URL_A,
          values({ recolor: { type: 'tint', color: 'blue' } })
        )
      ).toThrow(RangeError);
      expect(t.preview.has('n')).toBe(false);
      expect(t.requests).toHaveLength(0);
    });

    it('previews neutral values too, so the original can be seen', async () => {
      const t = setup();
      t.answer(async () => ({ ok: true, bitmap: bitmap('neutral') }));

      t.preview.set('n', URL_A, WEAVE_IMAGE_ADJUSTMENTS_NEUTRAL);
      await flush();

      expect(t.adjustRequests()).toHaveLength(1);
      expect(t.preview.get('n')).toBeDefined();
    });
  });

  describe('lifetime', () => {
    const ready = async () => {
      const t = setup();
      t.answer(async () => ({ ok: true, bitmap: bitmap('b') }));
      t.preview.set('n', URL_A, values({ brightness: 1 }));
      await flush();
      return t;
    };

    it('waits for the new image to load when it is told so', async () => {
      const t = await ready();

      t.preview.clearWhenLoaded('n');

      expect(t.preview.has('n')).toBe(true);
      t.preview.imageLoaded('n');
      expect(t.preview.has('n')).toBe(false);
    });

    it('is removed at once when the image has loaded already', async () => {
      const t = await ready();

      t.preview.clearWhenLoaded('n', true);

      expect(t.preview.has('n')).toBe(false);
    });

    it('stays when an image loads and it was not told to wait', async () => {
      const t = await ready();

      t.preview.imageLoaded('n');

      expect(t.preview.has('n')).toBe(true);
    });

    it('stays when new values arrive while it waits', async () => {
      const t = await ready();

      t.preview.clearWhenLoaded('n');
      t.preview.set('n', URL_A, values({ brightness: 9 }));
      await flush();
      t.preview.imageLoaded('n');

      expect(t.preview.has('n')).toBe(true);
    });

    it('is not an error to remove a node that has no preview', () => {
      const t = setup();

      expect(() => t.preview.clear('nothing')).not.toThrow();
      expect(() => t.preview.imageLoaded('nothing')).not.toThrow();
      expect(() => t.preview.clearWhenLoaded('nothing')).not.toThrow();
      expect(t.preview.hasAny()).toBe(false);
    });

    it('removes everything', async () => {
      const t = await ready();
      t.preview.set('two', URL_B, values({ brightness: 3 }));
      await flush();

      t.preview.clearAll();

      expect(t.preview.hasAny()).toBe(false);
    });
  });

  describe('without a worker', () => {
    let fetchMock: ReturnType<typeof vi.fn>;
    const puts: Uint8ClampedArray[] = [];

    beforeEach(() => {
      puts.length = 0;
      fetchMock = vi.fn(async () => ({
        ok: true,
        blob: async () =>
          new NodeBlob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0])]),
      }));
      vi.stubGlobal('fetch', fetchMock);
      vi.stubGlobal('createImageBitmap', async (source: unknown) => {
        if (source && (source as { pixels?: unknown }).pixels) {
          puts.push((source as { pixels: Uint8ClampedArray }).pixels);
          return bitmap('local');
        }
        return { width: 4000, height: 2000, close: vi.fn() };
      });
      vi.stubGlobal(
        'ImageData',
        class {
          constructor(
            public pixels: Uint8ClampedArray,
            public width: number,
            public height: number
          ) {}
        }
      );
      vi.stubGlobal(
        'OffscreenCanvas',
        class {
          constructor(public width: number, public height: number) {}
          getContext() {
            const { width, height } = this;
            return {
              imageSmoothingQuality: 'low',
              drawImage: () => undefined,
              getImageData: () => ({
                data: new Uint8ClampedArray(width * height * 4).fill(100),
              }),
            };
          }
        }
      );
    });

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it('reduces the image and adjusts it on the main thread', async () => {
      const t = setup();
      t.answer(async () => undefined);

      t.preview.set('n', URL_A, values({ brightness: 100 }));
      await flush();
      t.preview.set('n', URL_A, values({ brightness: -100 }));
      await flush();

      // the file is fetched once, and reduced to the size of the preview
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(fetchMock).toHaveBeenCalledWith(URL_A, {
        mode: 'cors',
        cache: 'force-cache',
      });
      expect(puts).toHaveLength(2);
      // 4000 x 2000 reduced to 1600 on its long side is 1600 x 800
      expect(puts[0]).toHaveLength(1600 * 800 * 4);
      expect(Array.from(puts[0].slice(0, 4))).toEqual([255, 255, 255, 100]);
      expect(Array.from(puts[1].slice(0, 4))).toEqual([0, 0, 0, 100]);
      expect(t.preview.get('n')).toBeDefined();
    });

    it('reports a file that cannot be downloaded', async () => {
      const t = setup();
      t.answer(async () => undefined);
      fetchMock.mockResolvedValue({ ok: false, status: 404 });

      t.preview.set('n', URL_A, values({ brightness: 1 }));
      await flush();

      expect(t.onError).toHaveBeenCalledTimes(1);
      expect(t.onError.mock.calls[0][1]).toMatchObject({
        cause: 'ErrorLoadingImage',
      });
      expect(t.preview.get('n')).toBeUndefined();
    });
  });
});
