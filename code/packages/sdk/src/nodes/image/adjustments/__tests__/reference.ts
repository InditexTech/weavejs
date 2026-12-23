// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type { WeaveImageAdjustments } from '../types';

export const REFERENCE_WIDTH = 96;
export const REFERENCE_HEIGHT = 64;

// A small RGBA image made only with integers: smooth gradients, hard edges, a
// noisy area and pixels with transparency.
export function createReferencePixels(): Uint8ClampedArray {
  const pixels = new Uint8ClampedArray(REFERENCE_WIDTH * REFERENCE_HEIGHT * 4);
  let seed = 0x2545f491;
  const next = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return seed >>> 0;
  };

  for (let y = 0; y < REFERENCE_HEIGHT; y++) {
    for (let x = 0; x < REFERENCE_WIDTH; x++) {
      const i = (y * REFERENCE_WIDTH + x) * 4;
      let r = (x * 255) / (REFERENCE_WIDTH - 1);
      let g = (y * 255) / (REFERENCE_HEIGHT - 1);
      let b = 255 - (x * 255) / (REFERENCE_WIDTH - 1);
      if (x > 30 && x < 60 && y > 20 && y < 44) {
        r = 230;
        g = 40;
        b = 40;
      }
      if (x >= 64 && y >= 40) {
        const noise = next() & 63;
        r = 100 + noise;
        g = 120 + noise;
        b = 140 + noise;
      }
      pixels[i] = r;
      pixels[i + 1] = g;
      pixels[i + 2] = b;
      pixels[i + 3] = y < 4 ? 128 : 255;
    }
  }

  return pixels;
}

export function checksum(bytes: ArrayLike<number>): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) {
    hash ^= bytes[i];
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

const base: WeaveImageAdjustments = {
  sharpness: 0,
  brightness: 0,
  contrast: 0,
  saturation: 100,
  temperature: 6500,
  recolor: null,
  version: 1,
};

export const REFERENCE_CASES: Array<{
  name: string;
  adjustments: WeaveImageAdjustments;
  checksum: number;
}> = [
  { name: 'neutral', adjustments: base, checksum: 3129879020 },
  {
    name: 'issue example',
    adjustments: {
      ...base,
      sharpness: 20,
      brightness: 12,
      contrast: 10,
      temperature: 5200,
    },
    checksum: 644316036,
  },
  {
    name: 'warm and saturated',
    adjustments: { ...base, saturation: 250, temperature: 3000 },
    checksum: 4247305316,
  },
  {
    name: 'cool, low contrast',
    adjustments: {
      ...base,
      temperature: 10000,
      contrast: -40,
      brightness: -15,
    },
    checksum: 3845704498,
  },
  {
    name: 'blur',
    adjustments: { ...base, sharpness: -70 },
    checksum: 3885733506,
  },
  {
    name: 'strong sharpen',
    adjustments: { ...base, sharpness: 100, contrast: 30 },
    checksum: 1036483907,
  },
  {
    name: 'grayscale',
    adjustments: { ...base, recolor: { type: 'grayscale' }, brightness: 10 },
    checksum: 1828479904,
  },
  {
    name: 'sepia',
    adjustments: { ...base, recolor: { type: 'sepia' }, sharpness: 30 },
    checksum: 1696940554,
  },
  {
    name: 'washout',
    adjustments: { ...base, recolor: { type: 'washout' } },
    checksum: 1145308066,
  },
  {
    name: 'negative black and white',
    adjustments: {
      ...base,
      recolor: { type: 'grayscale' },
      negate: true,
      contrast: 20,
    },
    checksum: 1113857204,
  },
  {
    name: 'tint',
    adjustments: { ...base, recolor: { type: 'tint', color: '#27466e' } },
    checksum: 123252241,
  },
];
