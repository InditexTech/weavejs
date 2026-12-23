// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { compileFunction } from 'node:vm';

export type WorkerReply = {
  id: number;
  ok: boolean;
  bitmap?: {
    width: number;
    height: number;
    data?: Uint8ClampedArray;
  };
  blob?: Blob;
  error?: { code: string; message: string };
};

export type FakeEnvironment = {
  /** size of the decoded image */
  size: { width: number; height: number };
  /** the pixels the canvas gives back */
  pixels: Uint8ClampedArray | null;
  /** what the canvas was asked to encode */
  encoded: Array<{ type?: string; quality?: number }>;
  /** what was drawn back on the canvas */
  put: Uint8ClampedArray[];
  files: Map<string, Blob>;
  failDecode: boolean;
};

export const createFakeEnvironment = (): FakeEnvironment => ({
  size: { width: 2, height: 1 },
  pixels: null,
  encoded: [],
  put: [],
  files: new Map(),
  failDecode: false,
});

export const bytesOf = (...parts: Array<number | string>): Uint8Array => {
  const bytes: number[] = [];
  for (const part of parts) {
    if (typeof part === 'string') {
      for (const character of part) bytes.push(character.codePointAt(0) ?? 0);
    } else {
      bytes.push(part);
    }
  }
  return new Uint8Array(bytes);
};

export const JPEG = (): Blob =>
  new Blob([bytesOf(0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0)]);

export const PNG = (): Blob =>
  new Blob([
    bytesOf(0x89, 'PNG', 13, 10, 26, 10),
    bytesOf(0, 0, 0, 13, 'IHDR'),
    new Uint8Array(13),
    bytesOf(0, 0, 0, 0),
    bytesOf(0, 0, 0, 0, 'IDAT'),
  ]);

export const APNG = (): Blob =>
  new Blob([
    bytesOf(0x89, 'PNG', 13, 10, 26, 10),
    bytesOf(0, 0, 0, 13, 'IHDR'),
    new Uint8Array(13),
    bytesOf(0, 0, 0, 0),
    bytesOf(0, 0, 0, 8, 'acTL'),
    new Uint8Array(8),
    bytesOf(0, 0, 0, 0),
    bytesOf(0, 0, 0, 0, 'IDAT'),
  ]);

export const WEBP = (animated = false): Blob =>
  new Blob([
    bytesOf('RIFF', 0, 0, 0, 0, 'WEBP', 'VP8X', 10, 0, 0, 0),
    bytesOf(animated ? 0x02 : 0x10),
    new Uint8Array(9),
  ]);

export const GIF = (): Blob => new Blob([bytesOf('GIF89a', 1, 0, 1, 0)]);

/**
 * Runs the source of the worker the way a worker runs it: as a function that
 * only sees `self` and the globals. A name that belongs to a module (and that
 * would not exist in the worker) fails with a `ReferenceError`.
 */
export function runWorkerSource(source: string, env: FakeEnvironment) {
  const posted: WorkerReply[] = [];
  const scope: {
    postMessage: (message: WorkerReply, transfer?: unknown[]) => void;
    onmessage: ((event: { data: Record<string, unknown> }) => unknown) | null;
  } = {
    postMessage: (message) => {
      posted.push(message);
    },
    onmessage: null,
  };

  const fakeFetch = (url: string) => {
    const file = env.files.get(url);
    return Promise.resolve({
      ok: file !== undefined,
      blob: () => Promise.resolve(file as Blob),
    });
  };

  const fakeCreateImageBitmap = (source?: {
    data?: Uint8ClampedArray;
    width: number;
    height: number;
  }) => {
    // the bitmap of an ImageData (a preview) keeps its pixels, to be checked
    if (source?.data) {
      return Promise.resolve({
        width: source.width,
        height: source.height,
        data: source.data,
        close: () => undefined,
      });
    }
    if (env.failDecode) {
      return Promise.reject(new Error('cannot decode'));
    }
    return Promise.resolve({
      width: env.size.width,
      height: env.size.height,
      close: () => undefined,
    });
  };

  class FakeOffscreenCanvas {
    constructor(public width: number, public height: number) {}

    getContext() {
      const { width, height } = this;
      return {
        imageSmoothingQuality: 'low',
        drawImage: () => undefined,
        getImageData: () => ({
          width,
          height,
          data: env.pixels
            ? new Uint8ClampedArray(env.pixels)
            : new Uint8ClampedArray(width * height * 4).fill(100),
        }),
        putImageData: (imageData: { data: Uint8ClampedArray }) => {
          env.put.push(new Uint8ClampedArray(imageData.data));
        },
      };
    }

    convertToBlob(options: { type?: string; quality?: number }) {
      env.encoded.push(options);
      return Promise.resolve(new Blob(['encoded'], { type: options.type }));
    }
  }

  const run = compileFunction(source, [
    'self',
    'fetch',
    'createImageBitmap',
    'OffscreenCanvas',
  ]);
  run(scope, fakeFetch, fakeCreateImageBitmap, FakeOffscreenCanvas);

  return {
    posted,
    send: async (data: Record<string, unknown>) => {
      await scope.onmessage?.({ data });
    },
  };
}
