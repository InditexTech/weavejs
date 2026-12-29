// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import { getAlignMoves } from '../arrange';

// enclosing box: x 10..310, y 20..220
const boxes = [
  { x: 10, y: 20, width: 100, height: 40 },
  { x: 50, y: 100, width: 20, height: 120 },
  { x: 210, y: 60, width: 100, height: 80 },
];

describe('getAlignMoves', () => {
  it.each([
    ['left-horizontal', 'x', [0, -40, -200]],
    ['center-horizontal', 'x', [100, 100, -100]],
    ['right-horizontal', 'x', [200, 240, 0]],
    ['top-vertical', 'y', [0, -80, -40]],
    ['center-vertical', 'y', [80, -40, 20]],
    ['bottom-vertical', 'y', [160, 0, 80]],
  ] as const)('aligns %s', (alignTo, axis, offsets) => {
    const moves = getAlignMoves(boxes, alignTo);

    expect(moves).toEqual(
      offsets.flatMap((offset, index) =>
        offset === 0 ? [] : [{ index, delta: { x: 0, y: 0, [axis]: offset } }]
      )
    );
  });

  // target box: x 0..1000, y 500..900
  it.each([
    ['left-horizontal', 'x', [-10, -50, -210]],
    ['center-horizontal', 'x', [440, 440, 240]],
    ['right-horizontal', 'x', [890, 930, 690]],
    ['top-vertical', 'y', [480, 400, 440]],
    ['center-vertical', 'y', [660, 540, 600]],
    ['bottom-vertical', 'y', [840, 680, 760]],
  ] as const)('aligns %s to a target box', (alignTo, axis, offsets) => {
    const target = { x: 0, y: 500, width: 1000, height: 400 };

    expect(getAlignMoves(boxes, alignTo, target)).toEqual(
      offsets.map((offset, index) => ({
        index,
        delta: { x: 0, y: 0, [axis]: offset },
      }))
    );
  });

  it('drops the moves under 1e-6', () => {
    const almost = [
      { x: 0.1 + 0.2, y: 0, width: 1, height: 1 },
      { x: 0.3, y: 0, width: 1, height: 1 },
      { x: 0.3 + 2e-6, y: 0, width: 1, height: 1 },
    ];

    expect(getAlignMoves(almost, 'left-horizontal')).toEqual([
      { index: 2, delta: { x: expect.closeTo(-2e-6, 9), y: 0 } },
    ]);
  });

  it('moves nothing without a known alignment', () => {
    expect(getAlignMoves(boxes, undefined as never)).toEqual([]);
    expect(getAlignMoves(boxes, 'left' as never)).toEqual([]);
  });
});
