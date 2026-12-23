// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import {
  applyImageAdjustments,
  areImageAdjustmentsEqual,
  isNeutralImageAdjustments,
  normalizeAdjustmentsSource,
} from '../kernel';
import { WEAVE_IMAGE_ADJUSTMENTS_NEUTRAL } from '../constants';
import type { WeaveImageAdjustments } from '../types';
import {
  createReferencePixels,
  REFERENCE_HEIGHT,
  REFERENCE_WIDTH,
} from './reference';

const adj = (
  values: Partial<WeaveImageAdjustments>
): WeaveImageAdjustments => ({
  ...WEAVE_IMAGE_ADJUSTMENTS_NEUTRAL,
  ...values,
});

const one = (r: number, g: number, b: number, a = 255) =>
  new Uint8ClampedArray([r, g, b, a]);

const run = (
  pixels: Uint8ClampedArray,
  values: Partial<WeaveImageAdjustments>,
  width = 1,
  height = 1
) => applyImageAdjustments(pixels, width, height, adj(values));

describe('applyImageAdjustments', () => {
  describe('neutral values', () => {
    it('return the pixels unchanged', () => {
      const pixels = createReferencePixels();
      const before = Array.from(pixels);

      const result = applyImageAdjustments(
        pixels,
        REFERENCE_WIDTH,
        REFERENCE_HEIGHT,
        WEAVE_IMAGE_ADJUSTMENTS_NEUTRAL
      );

      expect(result).toBe(pixels);
      expect(Array.from(pixels)).toEqual(before);
    });

    it('are the values used for missing ones', () => {
      const pixels = createReferencePixels();
      const before = Array.from(pixels);

      applyImageAdjustments(pixels, REFERENCE_WIDTH, REFERENCE_HEIGHT, {});
      applyImageAdjustments(pixels, REFERENCE_WIDTH, REFERENCE_HEIGHT, null);

      expect(Array.from(pixels)).toEqual(before);
      expect(isNeutralImageAdjustments(undefined)).toBe(true);
    });

    it('are told apart from a change', () => {
      expect(isNeutralImageAdjustments(WEAVE_IMAGE_ADJUSTMENTS_NEUTRAL)).toBe(
        true
      );
      expect(isNeutralImageAdjustments(adj({ contrast: 1 }))).toBe(false);
      expect(
        isNeutralImageAdjustments(adj({ recolor: { type: 'sepia' } }))
      ).toBe(false);
    });
  });

  describe('values', () => {
    it('are clamped to their range', () => {
      const high = run(one(100, 100, 100), { brightness: 250 });
      const max = run(one(100, 100, 100), { brightness: 100 });
      expect(Array.from(high)).toEqual(Array.from(max));

      const low = run(one(100, 100, 100), { saturation: -50, contrast: -400 });
      const min = run(one(100, 100, 100), { saturation: 0, contrast: -100 });
      expect(Array.from(low)).toEqual(Array.from(min));
    });

    it('are rounded to integers', () => {
      const fraction = run(one(100, 100, 100), { brightness: 12.4 });
      const whole = run(one(100, 100, 100), { brightness: 12 });
      expect(Array.from(fraction)).toEqual(Array.from(whole));
    });

    it('are read as unchanged when they are not numbers', () => {
      const n = normalizeAdjustmentsSource({
        brightness: Number.NaN,
        contrast: 'x' as unknown as number,
        temperature: Infinity,
      });
      expect(n.brightness).toBe(0);
      expect(n.contrast).toBe(0);
      expect(n.temperature).toBe(6500);
    });

    it('round the temperature to 100 K', () => {
      expect(
        normalizeAdjustmentsSource({ temperature: 5249 }).temperature
      ).toBe(5200);
      expect(
        normalizeAdjustmentsSource({ temperature: 5251 }).temperature
      ).toBe(5300);
    });

    it('reject a tint that is not a hex colour', () => {
      expect(() =>
        run(one(1, 2, 3), { recolor: { type: 'tint', color: 'blue' } })
      ).toThrow(RangeError);
    });

    it('accept short hex colours', () => {
      const short = run(one(120, 130, 140), {
        recolor: { type: 'tint', color: '#fa0' },
      });
      const long = run(one(120, 130, 140), {
        recolor: { type: 'tint', color: '#ffaa00' },
      });
      expect(Array.from(short)).toEqual(Array.from(long));
    });
  });

  describe('alpha', () => {
    it('is not changed', () => {
      const pixels = createReferencePixels();
      const alphaBefore = Array.from(pixels).filter((_, i) => i % 4 === 3);

      run(
        pixels,
        {
          sharpness: 80,
          brightness: 20,
          contrast: 30,
          saturation: 300,
          temperature: 3000,
          recolor: { type: 'tint', color: '#27466e' },
        },
        REFERENCE_WIDTH,
        REFERENCE_HEIGHT
      );

      expect(Array.from(pixels).filter((_, i) => i % 4 === 3)).toEqual(
        alphaBefore
      );
    });

    it('is 128 for a pixel with alpha 128', () => {
      const [, , , a] = run(one(10, 200, 90, 128), { brightness: 50 });
      expect(a).toBe(128);
    });
  });

  describe('brightness and contrast', () => {
    it('brightness raises a mid-grey and never goes above 255', () => {
      const [r, g, b] = run(one(128, 128, 128), { brightness: 30 });
      expect([r, g, b]).toEqual([205, 205, 205]);

      const [w] = run(one(250, 250, 250), { brightness: 100 });
      expect(w).toBe(255);
    });

    it('brightness -100 gives black and +100 gives white', () => {
      expect(Array.from(run(one(120, 40, 200), { brightness: -100 }))).toEqual([
        0, 0, 0, 255,
      ]);
      expect(Array.from(run(one(120, 40, 200), { brightness: 100 }))).toEqual([
        255, 255, 255, 255,
      ]);
    });

    it('contrast -100 gives a flat grey', () => {
      expect(Array.from(run(one(10, 128, 250), { contrast: -100 }))).toEqual([
        128, 128, 128, 255,
      ]);
    });

    it('positive contrast moves values away from the middle', () => {
      const [dark, , bright] = run(one(100, 128, 160), { contrast: 50 });
      expect(dark).toBeLessThan(100);
      expect(bright).toBeGreaterThan(160);
    });
  });

  describe('saturation', () => {
    it('0 gives the luminance of the pixel', () => {
      const [r, g, b] = run(one(200, 100, 50), { saturation: 0 });
      expect(r).toBe(g);
      expect(g).toBe(b);
      expect(r).toBe(Math.round(0.2126 * 200 + 0.7152 * 100 + 0.0722 * 50));
    });

    it('400 moves the colours away from the luminance', () => {
      const [r, , b] = run(one(150, 120, 100), { saturation: 400 });
      expect(r).toBeGreaterThan(150);
      expect(b).toBeLessThan(100);
    });

    it('leaves greys alone', () => {
      expect(Array.from(run(one(90, 90, 90), { saturation: 350 }))).toEqual([
        90, 90, 90, 255,
      ]);
    });
  });

  describe('temperature', () => {
    it('a lower temperature is warmer', () => {
      const [r, , b] = run(one(128, 128, 128), { temperature: 3000 });
      expect(r).toBeGreaterThan(128);
      expect(b).toBeLessThan(128);
    });

    it('a higher temperature is cooler', () => {
      const [r, , b] = run(one(128, 128, 128), { temperature: 10000 });
      expect(r).toBeLessThan(128);
      expect(b).toBeGreaterThan(128);
    });

    it('keeps the luminance of a grey close to the original', () => {
      for (const temperature of [2000, 4000, 9000, 11500]) {
        const [r, g, b] = run(one(128, 128, 128), { temperature });
        const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        expect(Math.abs(luminance - 128)).toBeLessThan(2);
      }
    });
  });

  describe('recolour', () => {
    it('black and white gives equal channels', () => {
      const [r, g, b] = run(one(200, 100, 50), {
        recolor: { type: 'grayscale' },
      });
      expect(r).toBe(g);
      expect(g).toBe(b);
    });

    it('sepia is warm: red above green above blue', () => {
      const [r, g, b] = run(one(100, 150, 200), { recolor: { type: 'sepia' } });
      expect(r).toBeGreaterThan(g);
      expect(g).toBeGreaterThan(b);
    });

    it('washout keeps every channel between 96 and 240', () => {
      for (const pixel of [one(0, 0, 0), one(255, 255, 255), one(255, 0, 30)]) {
        const [r, g, b] = run(pixel, { recolor: { type: 'washout' } });
        for (const channel of [r, g, b]) {
          expect(channel).toBeGreaterThanOrEqual(96);
          expect(channel).toBeLessThanOrEqual(240);
        }
      }
    });

    it('a tint keeps the luminance and takes the hue of the colour', () => {
      for (const luminance of [40, 128, 210]) {
        const [r, g, b] = run(one(luminance, luminance, luminance), {
          recolor: { type: 'tint', color: '#27466e' },
        });
        expect(b).toBeGreaterThan(r);
        expect(
          Math.abs(0.2126 * r + 0.7152 * g + 0.0722 * b - luminance)
        ).toBeLessThan(3);
      }
    });

    it('a tint stays inside 0..255 for black and white pixels', () => {
      for (const value of [0, 255]) {
        const out = run(one(value, value, value), {
          recolor: { type: 'tint', color: '#ff0000' },
        });
        for (const channel of Array.from(out).slice(0, 3)) {
          expect(channel).toBeGreaterThanOrEqual(0);
          expect(channel).toBeLessThanOrEqual(255);
        }
      }
    });

    it('combines with brightness', () => {
      const plain = run(one(100, 150, 200), { recolor: { type: 'grayscale' } });
      const bright = run(one(100, 150, 200), {
        recolor: { type: 'grayscale' },
        brightness: 20,
      });
      expect(bright[0]).toBeGreaterThan(plain[0]);
    });
  });

  describe('negate', () => {
    it('inverts the colours and keeps the alpha', () => {
      expect(Array.from(run(one(10, 128, 250, 90), { negate: true }))).toEqual([
        245, 127, 5, 90,
      ]);
    });

    it('applied twice gives the original', () => {
      const pixels = createReferencePixels();
      const before = Array.from(pixels);

      run(pixels, { negate: true }, REFERENCE_WIDTH, REFERENCE_HEIGHT);
      run(pixels, { negate: true }, REFERENCE_WIDTH, REFERENCE_HEIGHT);

      expect(Array.from(pixels)).toEqual(before);
    });

    it('combines with black and white', () => {
      const [gray] = run(one(200, 100, 50), {
        recolor: { type: 'grayscale' },
      });
      const [r, g, b] = run(one(200, 100, 50), {
        recolor: { type: 'grayscale' },
        negate: true,
      });
      expect([r, g, b]).toEqual([255 - gray, 255 - gray, 255 - gray]);
    });

    it('comes before brightness, so brightness still brightens', () => {
      const [plain] = run(one(200, 200, 200), { negate: true });
      const [bright] = run(one(200, 200, 200), {
        negate: true,
        brightness: 20,
      });
      expect(bright).toBeGreaterThan(plain);
    });

    it('is not neutral', () => {
      expect(isNeutralImageAdjustments(adj({ negate: true }))).toBe(false);
      expect(isNeutralImageAdjustments(adj({ negate: false }))).toBe(true);
    });
  });

  describe('areImageAdjustmentsEqual', () => {
    it('takes missing values as unchanged', () => {
      expect(areImageAdjustmentsEqual({}, null)).toBe(true);
      expect(
        areImageAdjustmentsEqual(undefined, WEAVE_IMAGE_ADJUSTMENTS_NEUTRAL)
      ).toBe(true);
      expect(areImageAdjustmentsEqual({ negate: false }, {})).toBe(true);
    });

    it('compares values as they are applied', () => {
      expect(
        areImageAdjustmentsEqual({ brightness: 100 }, { brightness: 250 })
      ).toBe(true);
      expect(
        areImageAdjustmentsEqual(
          { recolor: { type: 'tint', color: '#FA0' } },
          { recolor: { type: 'tint', color: '#ffaa00' } }
        )
      ).toBe(true);
    });

    it.each<Partial<WeaveImageAdjustments>>([
      { sharpness: 1 },
      { brightness: 1 },
      { contrast: 1 },
      { saturation: 101 },
      { temperature: 6600 },
      { negate: true },
      { recolor: { type: 'sepia' } },
    ])('tells %o apart from no change', (change) => {
      expect(areImageAdjustmentsEqual(change, {})).toBe(false);
    });

    it('tells two tints apart', () => {
      expect(
        areImageAdjustmentsEqual(
          { recolor: { type: 'tint', color: '#27466e' } },
          { recolor: { type: 'tint', color: '#27466f' } }
        )
      ).toBe(false);
    });
  });

  describe('sharpness', () => {
    const edge = (width = 20, height = 4) => {
      const pixels = new Uint8ClampedArray(width * height * 4);
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const i = (y * width + x) * 4;
          const value = x < width / 2 ? 80 : 180;
          pixels.set([value, value, value, 255], i);
        }
      }
      return pixels;
    };

    it('positive values increase the contrast around an edge', () => {
      const pixels = edge();
      run(pixels, { sharpness: 100 }, 20, 4);
      const before = pixels[9 * 4];
      const after = pixels[10 * 4];
      expect(before).toBeLessThanOrEqual(80);
      expect(after).toBeGreaterThanOrEqual(180);
      expect(before).toBeLessThan(80);
      expect(after).toBeGreaterThan(180);
    });

    it('negative values blur an edge', () => {
      const pixels = edge();
      run(pixels, { sharpness: -100 }, 20, 4);
      expect(pixels[9 * 4]).toBeGreaterThan(80);
      expect(pixels[10 * 4]).toBeLessThan(180);
    });

    it('do not change a flat area', () => {
      const pixels = new Uint8ClampedArray(30 * 30 * 4).fill(90);
      for (let i = 3; i < pixels.length; i += 4) pixels[i] = 255;
      const before = Array.from(pixels);
      run(pixels, { sharpness: 100 }, 30, 30);
      expect(Array.from(pixels)).toEqual(before);
      run(pixels, { sharpness: -100 }, 30, 30);
      expect(Array.from(pixels)).toEqual(before);
    });

    it('look the same on a half-size copy', () => {
      const width = 400;
      const height = 300;
      const full = new Uint8ClampedArray(width * height * 4);
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const i = (y * width + x) * 4;
          const smooth = (x * 255) / width;
          const stripe = Math.floor(x / 50) % 2 === 0 ? 60 : 0;
          const value = Math.min(
            255,
            smooth * 0.5 + stripe + (y > 150 ? 70 : 0)
          );
          full.set([value, value * 0.9, value * 0.8, 255], i);
        }
      }
      const half = new Uint8ClampedArray((width / 2) * (height / 2) * 4);
      for (let y = 0; y < height / 2; y++) {
        for (let x = 0; x < width / 2; x++) {
          for (let c = 0; c < 4; c++) {
            const at = (xx: number, yy: number) =>
              full[(yy * width + xx) * 4 + c];
            half[(y * (width / 2) + x) * 4 + c] =
              (at(2 * x, 2 * y) +
                at(2 * x + 1, 2 * y) +
                at(2 * x, 2 * y + 1) +
                at(2 * x + 1, 2 * y + 1) +
                2) >>
              2;
          }
        }
      }

      run(full, { sharpness: 60 }, width, height);
      run(half, { sharpness: 60 }, width / 2, height / 2);

      let difference = 0;
      let count = 0;
      for (let y = 0; y < height / 2; y++) {
        for (let x = 0; x < width / 2; x++) {
          for (let c = 0; c < 3; c++) {
            const reduced =
              (full[(2 * y * width + 2 * x) * 4 + c] +
                full[(2 * y * width + 2 * x + 1) * 4 + c] +
                full[((2 * y + 1) * width + 2 * x) * 4 + c] +
                full[((2 * y + 1) * width + 2 * x + 1) * 4 + c]) /
              4;
            difference += Math.abs(
              reduced - half[(y * (width / 2) + x) * 4 + c]
            );
            count++;
          }
        }
      }

      expect(difference / count).toBeLessThan(3);
    });
  });

  describe('a wrong buffer', () => {
    it('throws and leaves the pixels as they were', () => {
      const pixels = new Uint8ClampedArray([1, 2, 3, 4, 5, 6, 7, 8]);

      expect(() =>
        applyImageAdjustments(pixels, 3, 1, adj({ brightness: 50 }))
      ).toThrow(RangeError);
      expect(Array.from(pixels)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    });

    it('throws for sizes that are not whole numbers', () => {
      expect(() =>
        applyImageAdjustments(new Uint8ClampedArray(8), 1.5, 1, adj({}))
      ).toThrow(RangeError);
    });
  });

  it('works on a plain Uint8Array', () => {
    const pixels = new Uint8Array([100, 100, 100, 255]);
    applyImageAdjustments(pixels, 1, 1, adj({ brightness: 100 }));
    expect(Array.from(pixels)).toEqual([255, 255, 255, 255]);
  });

  it('works on an empty image', () => {
    expect(() =>
      applyImageAdjustments(
        new Uint8ClampedArray(0),
        0,
        0,
        adj({ sharpness: 50 })
      )
    ).not.toThrow();
  });
});
