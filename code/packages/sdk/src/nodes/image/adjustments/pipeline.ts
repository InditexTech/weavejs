// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type {
  WeaveImageAdjustmentsNormalized,
  WeaveImagePixels,
} from './types';

// Like the functions in kernel.ts, the functions in this file are copied as
// text into the Web Worker, so each one is self-contained: it only uses its
// arguments and globals. The ones that need another one get it as an argument.

type Kernel = (
  pixels: WeaveImagePixels,
  width: number,
  height: number,
  n: WeaveImageAdjustmentsNormalized,
  kelvin: readonly number[]
) => void;

type Sniff = (file: Blob) => Promise<{ kind: string; animated: boolean }>;

/**
 * Reads the first bytes of an image file to tell its format and whether it is
 * animated, as the type of a download is not always right. Fails with the
 * cause `UnsupportedImageFormat` when it is a GIF or another animated image,
 * that would be flattened to one frame.
 */
export async function sniffImageFileSource(
  file: Blob
): Promise<{ kind: string; animated: boolean }> {
  const head = new Uint8Array(await file.slice(0, 65536).arrayBuffer());
  const ascii = (from: number, length: number): string =>
    String.fromCharCode(...head.subarray(from, from + length));

  let kind = 'unknown';
  if (head[0] === 0xff && head[1] === 0xd8) {
    kind = 'jpeg';
  } else if (head[0] === 0x89 && ascii(1, 3) === 'PNG') {
    kind = 'png';
  } else if (ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP') {
    kind = 'webp';
  } else if (ascii(0, 3) === 'GIF') {
    kind = 'gif';
  }

  let animated = kind === 'gif';
  if (kind === 'webp' && ascii(12, 4) === 'VP8X') {
    animated = (head[20] & 0x02) !== 0;
  }
  if (kind === 'png') {
    let position = 8;
    while (position + 8 <= head.length) {
      const length =
        head[position] * 16777216 +
        (head[position + 1] << 16) +
        (head[position + 2] << 8) +
        head[position + 3];
      const name = ascii(position + 4, 4);
      if (name === 'acTL') {
        animated = true;
        break;
      }
      if (name === 'IDAT') {
        break;
      }
      position += 12 + length;
    }
  }

  if (animated) {
    throw new Error(
      kind === 'gif'
        ? 'GIF images are not supported: they would be flattened to one frame'
        : 'Animated images are not supported: they would be flattened to one frame',
      { cause: 'UnsupportedImageFormat' }
    );
  }

  return { kind, animated };
}

/**
 * Makes the adjusted picture from the file of an image: decodes it at its full
 * size, applies the adjustments to its pixels and encodes it again. It runs in
 * a worker, or on the main thread when workers are not available.
 *
 * Fails, with the reason as the `cause` of the error, when the file is a GIF or
 * another animated image (`UnsupportedImageFormat`), it cannot be decoded
 * (`InvalidImage`), it has more pixels than `maxPixels` (`ImageTooLarge`) or
 * there is no canvas to draw on (`RenderUnavailable`).
 */
export async function renderAdjustedBlobSource(
  file: Blob,
  n: WeaveImageAdjustmentsNormalized,
  kelvin: readonly number[],
  kernel: Kernel,
  sniff: Sniff,
  options: { type?: string; quality?: number; maxPixels: number }
): Promise<Blob> {
  const fail = (message: string, cause: string): Error =>
    new Error(message, { cause });

  const { kind } = await sniff(file);

  let type = options.type;
  if (!type) {
    type =
      kind === 'jpeg'
        ? 'image/jpeg'
        : kind === 'webp'
        ? 'image/webp'
        : 'image/png';
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw fail('The image could not be decoded', 'InvalidImage');
  }

  const width = bitmap.width;
  const height = bitmap.height;
  if (width * height > options.maxPixels) {
    bitmap.close();
    throw fail(
      `The image has ${width * height} pixels, and the limit is ${
        options.maxPixels
      }`,
      'ImageTooLarge'
    );
  }

  let canvas: OffscreenCanvas | HTMLCanvasElement;
  let context:
    | OffscreenCanvasRenderingContext2D
    | CanvasRenderingContext2D
    | null;
  if (typeof OffscreenCanvas === 'function') {
    canvas = new OffscreenCanvas(width, height);
    context = canvas.getContext('2d', { willReadFrequently: true });
  } else if (typeof document !== 'undefined') {
    canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    context = canvas.getContext('2d', { willReadFrequently: true });
  } else {
    bitmap.close();
    throw fail('There is no canvas to draw the image on', 'RenderUnavailable');
  }

  if (!context) {
    bitmap.close();
    throw fail('There is no canvas to draw the image on', 'RenderUnavailable');
  }

  context.drawImage(bitmap, 0, 0);
  bitmap.close();

  const imageData = context.getImageData(0, 0, width, height);
  kernel(imageData.data, width, height, n, kelvin);
  context.putImageData(imageData, 0, 0);

  const quality =
    type === 'image/png'
      ? undefined
      : options.quality === undefined
      ? 0.92
      : options.quality;

  let result: Blob | null;
  if ('convertToBlob' in canvas) {
    result = await canvas.convertToBlob({ type, quality });
  } else {
    const htmlCanvas = canvas;
    result = await new Promise<Blob | null>((resolve) => {
      htmlCanvas.toBlob(resolve, type, quality);
    });
  }

  if (!result) {
    throw fail('The adjusted image could not be encoded', 'RenderFailed');
  }

  return result;
}

/**
 * Tells whether the file of an image can be adjusted: fails, as the render
 * would, when it is animated, cannot be decoded or has more pixels than
 * `maxPixels`. It only decodes the file when its size is not known already.
 */
export async function inspectImageFileSource(
  file: Blob,
  pixels: number,
  maxPixels: number,
  sniff: Sniff
): Promise<void> {
  const fail = (message: string, cause: string): Error =>
    new Error(message, { cause });

  await sniff(file);

  let total = pixels;
  if (!total) {
    let bitmap: ImageBitmap;
    try {
      bitmap = await createImageBitmap(file);
    } catch {
      throw fail('The image could not be decoded', 'InvalidImage');
    }
    total = bitmap.width * bitmap.height;
    bitmap.close();
  }

  if (total > maxPixels) {
    throw fail(
      `The image has ${total} pixels, and the limit is ${maxPixels}`,
      'ImageTooLarge'
    );
  }
}

/**
 * Decodes the file of an image and reduces it to at most `maxSide` pixels on
 * its long side, for the live preview. The pixels are kept to adjust them
 * again and again as the values change.
 */
export async function openPreviewSourceSource(
  file: Blob,
  maxSide: number,
  sniff: Sniff
): Promise<{ width: number; height: number; pixels: Uint8ClampedArray }> {
  const fail = (message: string, cause: string): Error =>
    new Error(message, { cause });

  await sniff(file);

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw fail('The image could not be decoded', 'InvalidImage');
  }

  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  let context:
    | OffscreenCanvasRenderingContext2D
    | CanvasRenderingContext2D
    | null = null;
  if (typeof OffscreenCanvas === 'function') {
    context = new OffscreenCanvas(width, height).getContext('2d', {
      willReadFrequently: true,
    });
  } else if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    context = canvas.getContext('2d', { willReadFrequently: true });
  }

  if (!context) {
    bitmap.close();
    throw fail('There is no canvas to draw the image on', 'RenderUnavailable');
  }

  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  return {
    width,
    height,
    pixels: context.getImageData(0, 0, width, height).data,
  };
}

/**
 * Adjusts a copy of the pixels of the preview source and makes a bitmap with
 * them. The source is not changed, so it can be adjusted again.
 */
export function renderPreviewBitmapSource(
  source: { width: number; height: number; pixels: Uint8ClampedArray },
  n: WeaveImageAdjustmentsNormalized,
  kelvin: readonly number[],
  kernel: Kernel
): Promise<ImageBitmap> {
  const pixels = new Uint8ClampedArray(source.pixels);
  kernel(pixels, source.width, source.height, n, kelvin);

  return createImageBitmap(new ImageData(pixels, source.width, source.height));
}
