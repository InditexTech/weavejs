// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Konva from 'konva';
import { WeaveImageNode } from '../image';
import { WEAVE_IMAGE_ADJUSTMENTS_NEUTRAL } from '../adjustments/constants';
import type { WeaveImageAdjustments } from '../adjustments/types';
import { Blob as NodeBlob } from 'node:buffer';
import { createFakeEnvironment } from '../adjustments/__tests__/worker-harness';

vi.mock('@/weave', () => ({ Weave: class MockWeave {} }));

const adjustments: WeaveImageAdjustments = {
  ...WEAVE_IMAGE_ADJUSTMENTS_NEUTRAL,
  brightness: 12,
  temperature: 5200,
};

type Reply = {
  ok: boolean;
  blob?: Blob;
  error?: { code: string; message: string };
};

type WorkerPrivate = {
  request: (
    url: string,
    message: Record<string, unknown>,
    timeoutMs?: number
  ) => Promise<Reply | undefined>;
};

function setup(
  props: Record<string, unknown> = {},
  config: ConstructorParameters<typeof WeaveImageNode>[0] = { config: {} },
  serverSide = false
) {
  const node = new WeaveImageNode(config);
  Object.assign(node as unknown as Record<string, unknown>, {
    instance: { isServerSide: () => serverSide },
  });

  const group = new Konva.Group({
    id: 'img',
    nodeType: 'image',
    imageURL: 'https://example.com/adjusted.jpg',
    ...props,
  });

  const worker = (node as unknown as { bitmapWorker: WorkerPrivate })
    .bitmapWorker;
  const request = vi.spyOn(worker, 'request');

  return { node, group, request };
}

const okReply = (type = 'image/jpeg'): Reply => ({
  ok: true,
  blob: new Blob(['x'], { type }),
});

describe('WeaveImageNode.renderAdjustedImage', () => {
  beforeEach(() => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('no network'));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('what it renders', () => {
    it('renders the image the node points to when it has no original', async () => {
      const { node, group, request } = setup();
      request.mockResolvedValue(okReply());

      const blob = await node.renderAdjustedImage(group, adjustments);

      expect(blob.type).toBe('image/jpeg');
      expect(request).toHaveBeenCalledTimes(1);
      const [url, message] = request.mock.calls[0];
      expect(url).toBe('https://example.com/adjusted.jpg');
      expect(message).toMatchObject({
        type: 'render',
        url: 'https://example.com/adjusted.jpg',
        adjustments: {
          brightness: 12,
          temperature: 5200,
          sharpness: 0,
          contrast: 0,
          saturation: 100,
          recolor: 0,
        },
        options: { maxPixels: 16_777_216 },
      });
    });

    it('renders the original when the node has one, so edits never stack', async () => {
      const { node, group, request } = setup({
        originalImageURL: 'https://example.com/original.jpg',
        originalImageId: 'o',
        adjustments,
      });
      request.mockResolvedValue(okReply());

      await node.renderAdjustedImage(group, { ...adjustments, contrast: 30 });

      expect(request.mock.calls[0][0]).toBe('https://example.com/original.jpg');
      expect(request.mock.calls[0][1]).toMatchObject({
        url: 'https://example.com/original.jpg',
        adjustments: { brightness: 12, contrast: 30 },
      });
    });

    it('uses the type and the quality that are given', async () => {
      const { node, group, request } = setup();
      request.mockResolvedValue(okReply('image/webp'));

      await node.renderAdjustedImage(group, adjustments, {
        type: 'image/webp',
        quality: 0.7,
      });

      expect(request.mock.calls[0][1]).toMatchObject({
        options: { type: 'image/webp', quality: 0.7 },
      });
    });

    it('uses the limit of the configuration', async () => {
      const { node, group, request } = setup(
        {},
        { config: { adjustments: { maxPixels: 1000 } } }
      );
      request.mockResolvedValue(okReply());

      await node.renderAdjustedImage(group, adjustments);

      expect(request.mock.calls[0][1]).toMatchObject({
        options: { maxPixels: 1000 },
      });
    });

    it('applies the urlTransformer to the URL', async () => {
      const { node, group, request } = setup(
        { originalImageURL: '/api/images/7' },
        { config: { urlTransformer: (url: string) => `${url}?signed=1` } }
      );
      request.mockResolvedValue(okReply());

      await node.renderAdjustedImage(group, adjustments);

      expect(request.mock.calls[0][0]).toBe(
        'http://localhost:3000/api/images/7?signed=1'
      );
    });

    it('makes a relative URL absolute, as the worker has no base URL', async () => {
      const { node, group, request } = setup({ imageURL: '/api/images/7' });
      request.mockResolvedValue(okReply());

      await node.renderAdjustedImage(group, adjustments);

      expect(request.mock.calls[0][0]).toBe(
        'http://localhost:3000/api/images/7'
      );
    });
  });

  describe('when it cannot render', () => {
    const cause = async (promise: Promise<unknown>) => {
      try {
        await promise;
      } catch (error) {
        return (error as Error).cause;
      }
      return undefined;
    };

    it('rejects an element that is not an image node', async () => {
      const { node, request } = setup();
      const group = new Konva.Group({ id: 'x', nodeType: 'rectangle' });

      expect(await cause(node.renderAdjustedImage(group, adjustments))).toBe(
        'InvalidImageNode'
      );
      expect(request).not.toHaveBeenCalled();
    });

    it('rejects a node without an image', async () => {
      const { node, group } = setup({ imageURL: '' });

      expect(await cause(node.renderAdjustedImage(group, adjustments))).toBe(
        'ErrorLoadingImage'
      );
    });

    it('rejects on the server', async () => {
      const { node, group, request } = setup({}, { config: {} }, true);

      expect(await cause(node.renderAdjustedImage(group, adjustments))).toBe(
        'RenderUnavailable'
      );
      expect(request).not.toHaveBeenCalled();
    });

    it('rejects a tint that is not a colour, before any work', async () => {
      const { node, group, request } = setup();

      await expect(
        node.renderAdjustedImage(group, {
          ...adjustments,
          recolor: { type: 'tint', color: 'blue' },
        })
      ).rejects.toThrow(RangeError);
      expect(request).not.toHaveBeenCalled();
    });

    it.each([
      ['ImageTooLarge', 'The image has 48000000 pixels'],
      ['UnsupportedImageFormat', 'GIF images are not supported'],
      ['InvalidImage', 'The image could not be decoded'],
      ['ErrorLoadingImage', 'The image could not be downloaded'],
    ])(
      'rejects with the reason the worker gives: %s',
      async (code, message) => {
        const { node, group, request } = setup();
        request.mockResolvedValue({ ok: false, error: { code, message } });

        let error: Error | undefined;
        try {
          await node.renderAdjustedImage(group, adjustments);
        } catch (thrown) {
          error = thrown as Error;
        }

        expect(error?.cause).toBe(code);
        expect(error?.message).toBe(message);
        // an answer of the worker is final: it is not done again on the main thread
        expect(globalThis.fetch).not.toHaveBeenCalled();
      }
    );
  });

  describe('without a worker', () => {
    it('downloads the file and renders it on the main thread', async () => {
      const { node, group, request } = setup();
      request.mockResolvedValue(undefined);
      vi.mocked(globalThis.fetch).mockResolvedValue({
        ok: true,
        // the Blob of jsdom has no arrayBuffer
        blob: async () =>
          new NodeBlob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])]),
      } as unknown as Response);
      const env = createFakeEnvironment();
      vi.stubGlobal('createImageBitmap', async () => ({
        width: 2,
        height: 1,
        close: () => undefined,
      }));
      class Canvas {
        constructor(public width: number, public height: number) {}
        getContext() {
          return {
            drawImage: () => undefined,
            getImageData: () => ({
              data: new Uint8ClampedArray(this.width * this.height * 4).fill(
                100
              ),
            }),
            putImageData: (imageData: { data: Uint8ClampedArray }) => {
              env.put.push(new Uint8ClampedArray(imageData.data));
            },
          };
        }
        async convertToBlob(options: { type: string }) {
          return new Blob(['y'], { type: options.type });
        }
      }
      vi.stubGlobal('OffscreenCanvas', Canvas);

      const blob = await node.renderAdjustedImage(group, {
        ...adjustments,
        brightness: 100,
      });

      expect(globalThis.fetch).toHaveBeenCalledWith(
        'https://example.com/adjusted.jpg',
        { mode: 'cors', cache: 'force-cache' }
      );
      expect(blob.type).toBe('image/jpeg');
      expect(Array.from(env.put[0].slice(0, 4))).toEqual([255, 255, 255, 100]);
      vi.unstubAllGlobals();
    });

    it('rejects when the file cannot be downloaded', async () => {
      const { node, group, request } = setup();
      request.mockResolvedValue(undefined);
      vi.mocked(globalThis.fetch).mockResolvedValue({
        ok: false,
        status: 404,
      } as Response);

      await expect(
        node.renderAdjustedImage(group, adjustments)
      ).rejects.toMatchObject({ cause: 'ErrorLoadingImage' });
    });
  });

  describe('cancelling', () => {
    const pending = () => {
      let resolve!: (reply: Reply) => void;
      const promise = new Promise<Reply>((done) => {
        resolve = done;
      });
      return { promise, resolve };
    };

    it('rejects as cancelled when the signal is aborted', async () => {
      const { node, group, request } = setup();
      const first = pending();
      request.mockReturnValue(first.promise);
      const controller = new AbortController();

      const result = node.renderAdjustedImage(group, adjustments, {
        signal: controller.signal,
      });
      controller.abort();

      await expect(result).rejects.toMatchObject({ cause: 'Cancelled' });
    });

    it('rejects as cancelled when the signal was aborted already', async () => {
      const { node, group, request } = setup();
      request.mockReturnValue(pending().promise);
      const controller = new AbortController();
      controller.abort();

      await expect(
        node.renderAdjustedImage(group, adjustments, {
          signal: controller.signal,
        })
      ).rejects.toMatchObject({ cause: 'Cancelled' });
    });

    it('cancels the render that a new one of the same node supersedes', async () => {
      const { node, group, request } = setup();
      const first = pending();
      const second = pending();
      request
        .mockReturnValueOnce(first.promise)
        .mockReturnValueOnce(second.promise);

      const one = node.renderAdjustedImage(group, adjustments);
      const two = node.renderAdjustedImage(group, {
        ...adjustments,
        contrast: 5,
      });
      second.resolve(okReply());

      await expect(one).rejects.toMatchObject({ cause: 'Cancelled' });
      await expect(two).resolves.toBeInstanceOf(Blob);
    });

    it('does not cancel a render of another node', async () => {
      const { node, group, request } = setup();
      const other = new Konva.Group({
        id: 'other',
        nodeType: 'image',
        imageURL: 'https://example.com/other.jpg',
      });
      const first = pending();
      const second = pending();
      request
        .mockReturnValueOnce(first.promise)
        .mockReturnValueOnce(second.promise);

      const one = node.renderAdjustedImage(group, adjustments);
      const two = node.renderAdjustedImage(other, adjustments);
      first.resolve(okReply());
      second.resolve(okReply());

      await expect(one).resolves.toBeInstanceOf(Blob);
      await expect(two).resolves.toBeInstanceOf(Blob);
    });

    it('lets a later render run after one has finished', async () => {
      const { node, group, request } = setup();
      request.mockResolvedValue(okReply());

      await node.renderAdjustedImage(group, adjustments);
      await expect(
        node.renderAdjustedImage(group, adjustments)
      ).resolves.toBeInstanceOf(Blob);
    });
  });
});

describe('WeaveImageNode.canAdjust', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('asks the worker about the original picture', async () => {
    const { node, group, request } = setup({
      originalImageURL: 'https://example.com/original.jpg',
    });
    request.mockResolvedValue({ ok: true });

    await expect(node.canAdjust(group)).resolves.toEqual({ canAdjust: true });

    expect(request.mock.calls[0][0]).toBe('https://example.com/original.jpg');
    expect(request.mock.calls[0][1]).toMatchObject({
      type: 'inspect',
      pixels: 0,
      maxPixels: 16_777_216,
    });
  });

  it('gives the reason of the worker', async () => {
    const { node, group, request } = setup();
    request.mockResolvedValue({
      ok: false,
      error: { code: 'UnsupportedImageFormat', message: 'No GIFs' },
    });

    await expect(node.canAdjust(group)).resolves.toEqual({
      canAdjust: false,
      reason: 'UnsupportedImageFormat',
      message: 'No GIFs',
    });
  });

  it('refuses without doing any work when it can', async () => {
    const other = new Konva.Group({ id: 'x', nodeType: 'rectangle' });
    const server = setup({}, { config: {} }, true);
    const empty = setup({ imageURL: '' });

    await expect(empty.node.canAdjust(other)).resolves.toMatchObject({
      reason: 'InvalidImageNode',
    });
    await expect(server.node.canAdjust(server.group)).resolves.toMatchObject({
      reason: 'RenderUnavailable',
    });
    await expect(empty.node.canAdjust(empty.group)).resolves.toMatchObject({
      reason: 'ErrorLoadingImage',
    });
    expect(server.request).not.toHaveBeenCalled();
    expect(empty.request).not.toHaveBeenCalled();
  });

  it('checks on the main thread when there is no worker', async () => {
    const { node, group, request } = setup();
    request.mockResolvedValue(undefined);
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: false,
      status: 404,
    } as Response);

    await expect(node.canAdjust(group)).resolves.toMatchObject({
      canAdjust: false,
      reason: 'ErrorLoadingImage',
    });
  });
});
