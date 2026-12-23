// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import { applyImageAdjustments } from '../kernel';
import {
  checksum,
  createReferencePixels,
  REFERENCE_CASES,
  REFERENCE_HEIGHT,
  REFERENCE_WIDTH,
} from './reference';

// Also run in the browser project: the bytes must be the same in every engine.
describe('applyImageAdjustments reference images', () => {
  for (const reference of REFERENCE_CASES) {
    it(`gives the same bytes: ${reference.name}`, () => {
      const pixels = createReferencePixels();

      applyImageAdjustments(
        pixels,
        REFERENCE_WIDTH,
        REFERENCE_HEIGHT,
        reference.adjustments
      );

      expect(checksum(pixels)).toBe(reference.checksum);
    });
  }
});
