// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import {
  WEAVE_IMAGE_ADJUSTMENTS_KELVIN_GAINS,
  WEAVE_IMAGE_ADJUSTMENTS_NEUTRAL,
} from './constants';
import type {
  WeaveImageAdjustments,
  WeaveImageAdjustmentsNormalized,
  WeaveImagePixels,
} from './types';

// The two functions below are copied as text into the Web Worker, so each one
// has to be self-contained: no imports, no module-level values, no helpers
// outside of its own body. Only integer arithmetic (and `Math.round`, `min`,
// `max`, `floor`, which are exact) is used, so that the same input gives the
// same bytes in every engine.

/**
 * Reads the adjustments: missing or invalid values are the unchanged ones,
 * values out of range are clamped and the rest are rounded to integers.
 * Throws when the tint colour is not a hex colour.
 */
export function normalizeAdjustmentsSource(
  input: Partial<WeaveImageAdjustments> | null | undefined
): WeaveImageAdjustmentsNormalized {
  const read = (
    value: unknown,
    min: number,
    max: number,
    neutral: number,
    step: number
  ): number => {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      return neutral;
    }
    const clamped = Math.min(max, Math.max(min, value));
    return Math.min(
      max,
      Math.max(min, min + Math.round((clamped - min) / step) * step)
    );
  };

  const source = input ?? {};
  const result: WeaveImageAdjustmentsNormalized = {
    sharpness: read(source.sharpness, -100, 100, 0, 1),
    brightness: read(source.brightness, -100, 100, 0, 1),
    contrast: read(source.contrast, -100, 100, 0, 1),
    saturation: read(source.saturation, 0, 400, 100, 1),
    temperature: read(source.temperature, 1500, 11500, 6500, 100),
    recolor: 0,
    tint: [0, 0, 0],
    negate: source.negate === true,
  };

  const recolor = source.recolor;
  if (recolor && typeof recolor === 'object') {
    if (recolor.type === 'grayscale') {
      result.recolor = 1;
    } else if (recolor.type === 'sepia') {
      result.recolor = 2;
    } else if (recolor.type === 'washout') {
      result.recolor = 3;
    } else if (recolor.type === 'tint') {
      const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(
        String(recolor.color ?? '')
      );
      if (!match) {
        throw new RangeError('The tint colour must be a hex colour');
      }
      let hex = match[1];
      if (hex.length === 3) {
        hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
      }
      result.recolor = 4;
      result.tint = [
        Number.parseInt(hex.slice(0, 2), 16),
        Number.parseInt(hex.slice(2, 4), 16),
        Number.parseInt(hex.slice(4, 6), 16),
      ];
    }
  }

  return result;
}

/**
 * Applies normalised adjustments to RGBA pixels in place: temperature,
 * saturation, recolour, negate, brightness and contrast in one pass, then
 * sharpness.
 * The alpha channel is not touched. `kelvin` is the table of gains.
 */
export function adjustmentsKernelSource(
  pixels: WeaveImagePixels,
  width: number,
  height: number,
  n: WeaveImageAdjustmentsNormalized,
  kelvin: readonly number[]
): void {
  const length = width * height * 4;
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 0 ||
    height < 0 ||
    pixels.length !== length
  ) {
    throw new RangeError(
      'The pixels must be RGBA with a length of width * height * 4'
    );
  }

  // red, green and blue weights of the luminance, 16-bit fixed point
  const WR = 13933;
  const WG = 46871;
  const WB = 4732;

  const clamp = (value: number): number =>
    Math.min(255, Math.max(0, value));

  const temperatureIndex = (n.temperature - 1500) / 100;
  const temperatureOn = n.temperature !== 6500;
  const saturationOn = n.saturation !== 100;
  const levelsOn = n.brightness !== 0 || n.contrast !== 0;

  if (
    length > 0 &&
    (temperatureOn || saturationOn || n.recolor !== 0 || n.negate || levelsOn)
  ) {
    const gainR = kelvin[temperatureIndex * 3];
    const gainG = kelvin[temperatureIndex * 3 + 1];
    const gainB = kelvin[temperatureIndex * 3 + 2];
    const saturation = Math.floor((n.saturation * 256 + 50) / 100);

    const levels = new Uint8Array(256);
    if (levelsOn) {
      const factor =
        n.contrast <= 0
          ? Math.floor(((100 + n.contrast) * 256) / 100)
          : 256 + Math.floor((n.contrast * 768 + 50) / 100);
      const offset = Math.round((n.brightness * 255) / 100);
      for (let value = 0; value < 256; value++) {
        levels[value] = clamp(
          (((value - 128) * factor + 128) >> 8) + 128 + offset
        );
      }
    }

    const tintLuminance =
      (WR * n.tint[0] + WG * n.tint[1] + WB * n.tint[2] + 32768) >> 16;

    for (let i = 0; i < length; i += 4) {
      let r = pixels[i];
      let g = pixels[i + 1];
      let b = pixels[i + 2];

      if (temperatureOn) {
        r = clamp((r * gainR + 2048) >> 12);
        g = clamp((g * gainG + 2048) >> 12);
        b = clamp((b * gainB + 2048) >> 12);
      }

      if (saturationOn) {
        const l = (WR * r + WG * g + WB * b + 32768) >> 16;
        r = clamp(l + (((r - l) * saturation + 128) >> 8));
        g = clamp(l + (((g - l) * saturation + 128) >> 8));
        b = clamp(l + (((b - l) * saturation + 128) >> 8));
      }

      if (n.recolor === 1) {
        const l = (WR * r + WG * g + WB * b + 32768) >> 16;
        r = l;
        g = l;
        b = l;
      } else if (n.recolor === 2) {
        const sr = (25756 * r + 50397 * g + 12386 * b + 32768) >> 16;
        const sg = (22872 * r + 44958 * g + 11010 * b + 32768) >> 16;
        const sb = (17826 * r + 34996 * g + 8585 * b + 32768) >> 16;
        r = clamp(sr);
        g = clamp(sg);
        b = clamp(sb);
      } else if (n.recolor === 3) {
        // less saturated, then lighter and flatter: 0..255 becomes 96..240
        const l = (WR * r + WG * g + WB * b + 32768) >> 16;
        r = 96 + ((clamp(l + (((r - l) * 154 + 128) >> 8)) * 145 + 128) >> 8);
        g = 96 + ((clamp(l + (((g - l) * 154 + 128) >> 8)) * 145 + 128) >> 8);
        b = 96 + ((clamp(l + (((b - l) * 154 + 128) >> 8)) * 145 + 128) >> 8);
      } else if (n.recolor === 4) {
        // the luminance of the pixel, with the hue and saturation of the tint
        const l = (WR * r + WG * g + WB * b + 32768) >> 16;
        const d = l - tintLuminance;
        r = n.tint[0] + d;
        g = n.tint[1] + d;
        b = n.tint[2] + d;
        const lum = (WR * r + WG * g + WB * b + 32768) >> 16;
        const low = Math.min(r, g, b);
        const high = Math.max(r, g, b);
        if (low < 0) {
          r = lum + Math.trunc(((r - lum) * lum) / (lum - low));
          g = lum + Math.trunc(((g - lum) * lum) / (lum - low));
          b = lum + Math.trunc(((b - lum) * lum) / (lum - low));
        }
        if (high > 255) {
          const room = 255 - lum;
          r = lum + Math.trunc(((r - lum) * room) / (high - lum));
          g = lum + Math.trunc(((g - lum) * room) / (high - lum));
          b = lum + Math.trunc(((b - lum) * room) / (high - lum));
        }
        r = clamp(r);
        g = clamp(g);
        b = clamp(b);
      }

      if (n.negate) {
        r = 255 - r;
        g = 255 - g;
        b = 255 - b;
      }

      if (levelsOn) {
        r = levels[r];
        g = levels[g];
        b = levels[b];
      }

      pixels[i] = r;
      pixels[i + 1] = g;
      pixels[i + 2] = b;
    }
  }

  if (n.sharpness === 0 || length === 0) {
    return;
  }

  // sharpness: blur with three box passes in each direction, then mix
  const radius = Math.max(1, Math.round(Math.max(width, height) / 250));
  const size = radius * 2 + 1;
  const half = size >> 1;
  const source = new Uint8Array(length);
  const target = new Uint8Array(length);
  source.set(pixels);

  const boxPass = (
    from: Uint8Array,
    to: Uint8Array,
    count: number,
    lineLength: number,
    stepInLine: number,
    stepBetweenLines: number
  ): void => {
    for (let line = 0; line < count; line++) {
      const start = line * stepBetweenLines;
      for (let channel = 0; channel < 3; channel++) {
        const first = start + channel;
        let sum = 0;
        for (let k = -radius; k <= radius; k++) {
          const at = Math.min(lineLength - 1, Math.max(0, k));
          sum += from[first + at * stepInLine];
        }
        for (let position = 0; position < lineLength; position++) {
          to[first + position * stepInLine] = Math.trunc((sum + half) / size);
          const add = position + radius + 1;
          const remove = position - radius;
          sum +=
            from[
              first + Math.min(add, lineLength - 1) * stepInLine
            ] - from[first + Math.max(remove, 0) * stepInLine];
        }
      }
    }
  };

  for (let pass = 0; pass < 3; pass++) {
    boxPass(source, target, height, width, 4, width * 4);
    boxPass(target, source, width, height, width * 4, 4);
  }

  const amount = n.sharpness;
  for (let i = 0; i < length; i += 4) {
    for (let channel = 0; channel < 3; channel++) {
      const original = pixels[i + channel];
      const blurred = source[i + channel];
      if (amount > 0) {
        const x = (original - blurred) * amount * 2;
        pixels[i + channel] = clamp(
          original + Math.trunc((x + (x >= 0 ? 50 : -50)) / 100)
        );
      } else {
        const x = (blurred - original) * -amount;
        pixels[i + channel] = clamp(
          original + Math.trunc((x + (x >= 0 ? 50 : -50)) / 100)
        );
      }
    }
  }
}

/**
 * Applies picture adjustments to RGBA pixels, in place, and returns them. Pure
 * and deterministic: the same input gives the same bytes in every browser and
 * in Node. The alpha channel is not changed, and neutral adjustments return
 * the pixels as they were.
 *
 * @param pixels - RGBA pixels, `width * height * 4` values.
 * @param width - Width of the image in pixels.
 * @param height - Height of the image in pixels.
 * @param adjustments - The adjustments to apply.
 * @returns The same `pixels` array.
 * @throws RangeError when the length of `pixels` does not match, or the tint
 * colour is not a hex colour.
 */
export function applyImageAdjustments<T extends WeaveImagePixels>(
  pixels: T,
  width: number,
  height: number,
  adjustments: Partial<WeaveImageAdjustments> | null | undefined
): T {
  const normalized = normalizeAdjustmentsSource(adjustments);
  adjustmentsKernelSource(
    pixels,
    width,
    height,
    normalized,
    WEAVE_IMAGE_ADJUSTMENTS_KELVIN_GAINS
  );
  return pixels;
}

/**
 * Tells whether two adjustments give the same picture. Missing values are the
 * unchanged ones, and values are clamped and rounded as when they are applied,
 * so there is no need to compare them one by one.
 *
 * @param first - Some adjustments, or none.
 * @param second - Some adjustments, or none.
 * @throws RangeError when a tint colour is not a hex colour.
 */
export function areImageAdjustmentsEqual(
  first: Partial<WeaveImageAdjustments> | null | undefined,
  second: Partial<WeaveImageAdjustments> | null | undefined
): boolean {
  const a = normalizeAdjustmentsSource(first);
  const b = normalizeAdjustmentsSource(second);

  // every field of the normalised form, so that a new one is compared too
  return (Object.keys(a) as Array<keyof typeof a>).every(
    (key) => String(a[key]) === String(b[key])
  );
}

/**
 * Tells whether the adjustments leave an image unchanged.
 *
 * @param adjustments - The adjustments to check.
 */
export function isNeutralImageAdjustments(
  adjustments: Partial<WeaveImageAdjustments> | null | undefined
): boolean {
  return areImageAdjustmentsEqual(adjustments, WEAVE_IMAGE_ADJUSTMENTS_NEUTRAL);
}
