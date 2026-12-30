// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import { getGridPositions } from '../arrange';

const size = (width: number, height = 40) => ({ width, height });
const origin = { x: 10, y: 20 };

describe('getGridPositions', () => {
  it('lines the sizes up in columns', () => {
    const sizes = [size(50), size(100, 60), size(80), size(30)];

    expect(getGridPositions(sizes, 2, 5, origin)).toEqual([
      { x: 10, y: 20 },
      { x: 95, y: 20 },
      { x: 10, y: 85 },
      { x: 95, y: 85 },
    ]);
  });

  it('makes one row without a positive number of columns', () => {
    expect(getGridPositions([size(50), size(20)], 0, 5, origin)).toEqual([
      { x: 10, y: 20 },
      { x: 65, y: 20 },
    ]);
  });

  it('gives no positions without sizes', () => {
    expect(getGridPositions([], 4, 5, origin)).toEqual([]);
  });
});
