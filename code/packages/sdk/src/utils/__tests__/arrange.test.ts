// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import {
  getAlignMoves,
  getDistributeMoves,
  type DistributeOptions,
} from '../arrange';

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

describe('getDistributeMoves', () => {
  const box = (x: number, width = 10) => ({ x, y: x, width, height: width });

  // where the boxes end up along the axis
  const spread = (
    boxes: ReturnType<typeof box>[],
    options: Partial<DistributeOptions> = {}
  ) => {
    const { axis = 'horizontal' } = options;
    const along = axis === 'horizontal' ? 'x' : 'y';
    const result = boxes.map((item) => ({ ...item }));
    for (const { index, delta } of getDistributeMoves(boxes, {
      ...options,
      axis,
    })) {
      result[index][along] += delta[along];
    }
    return result;
  };
  const xs = (
    boxes: ReturnType<typeof box>[],
    options?: Partial<DistributeOptions>
  ) => spread(boxes, options).map(({ x }) => x);

  const mixed = () => [box(0), box(15, 40), box(100, 20)];

  it.each([
    ['gaps', [0, 35, 100]],
    ['centers', [0, 37.5, 100]],
    ['starts', [0, 50, 100]],
    ['ends', [0, 25, 100]],
  ] as const)('makes %s equal', (mode, expected) => {
    expect(xs(mixed(), { mode })).toEqual(expected);
  });

  it('makes right edges equally spaced', () => {
    const result = spread([box(0, 20), box(25), box(100, 10)], {
      mode: 'ends',
    });

    expect(result.map(({ x, width }) => x + width)).toEqual([20, 65, 110]);
  });

  it('works on the vertical axis only along it', () => {
    const moves = getDistributeMoves([box(0), box(10), box(100)], {
      axis: 'vertical',
    });

    expect(moves).toEqual([{ index: 1, delta: { x: 0, y: 40 } }]);
  });

  it('does not depend on the order of the list', () => {
    expect(xs([box(100), box(10), box(0)])).toEqual([100, 50, 0]);
  });

  it('keeps the outermost ones, leaving out one that spans the rest', () => {
    expect(xs([box(0, 200), box(10), box(30), box(90)])).toEqual([
      0, 10, 50, 90,
    ]);
  });

  it('spaces the centres when the boxes leave no room', () => {
    const boxes = [box(0), box(8, 50), box(50)];

    expect(xs(boxes)).toEqual([0, 5, 50]);
    expect(getDistributeMoves(spread(boxes), { axis: 'horizontal' })).toEqual(
      []
    );
  });

  it('spaces exactly, from the first one', () => {
    expect(xs([box(50), box(0), box(200)], { gap: 24 })).toEqual([34, 0, 68]);
    expect(xs([box(0), box(50)], { gap: -4 })).toEqual([0, 6]);
  });

  describe.each(['horizontal', 'vertical'] as const)(
    'with a gap, %s',
    (axis) => {
      // 0..10, 15..55, 100..120
      const along = axis === 'horizontal' ? 'x' : 'y';
      const run = (options: Partial<DistributeOptions>) =>
        spread(mixed(), { ...options, axis }).map((item) => item[along]);

      it.each([
        ['gaps', [0, 34, 98]],
        ['centers', [0, 9, 43]],
        ['starts', [0, 24, 48]],
        ['ends', [0, -6, 38]],
      ] as const)('puts it between %s', (mode, expected) => {
        expect(run({ mode, gap: 24 })).toEqual(expected);
      });

      it.each([
        ['centers', [0, -15, -5]],
        ['starts', [0, 0, 0]],
        ['ends', [0, -30, -10]],
      ] as const)('stacks %s with none', (mode, expected) => {
        expect(run({ mode, gap: 0 })).toEqual(expected);
      });
    }
  );

  it.each([
    ['centers', [0, -4, -8]],
    ['starts', [0, -4, -8]],
    ['ends', [0, -4, -8]],
  ] as const)('takes a negative distance between %s', (mode, expected) => {
    expect(xs([box(0), box(50), box(90)], { mode, gap: -4 })).toEqual(expected);
  });

  it.each(['centers', 'ends'] as const)(
    'keeps first the one that leads by %s, not the one that starts first',
    (mode) => {
      // the wide box starts first, the narrow one has the first centre and end
      const boxes = [box(0, 100), box(20)];

      expect(xs(boxes, { mode, gap: 50 })).toEqual(
        // centre 25 or end 30 stays, the wide one goes 50 further
        mode === 'centers' ? [25, 20] : [-20, 20]
      );
    }
  );

  it.each([
    ['gaps', [0, 34]],
    ['centers', [0, 4]],
    ['starts', [0, 24]],
    ['ends', [0, -16]],
  ] as const)(
    'starts the first at the start of the bounds: %s',
    (mode, expected) => {
      const bounds = { start: 0, end: 500 };

      expect(xs([box(20), box(30, 50)], { mode, bounds, gap: 24 })).toEqual(
        expected
      );
    }
  );

  it.each(['centers', 'ends'] as const)(
    'keeps everything inside the bounds when %s stack',
    (mode) => {
      const bounds = { start: 0, end: 500 };
      const boxes = [box(20), box(30, 50)];
      const once = spread(boxes, { mode, bounds, gap: 0 });

      expect(Math.min(...once.map(({ x }) => x))).toBe(0);
      expect(
        getDistributeMoves(once, { axis: 'horizontal', mode, bounds, gap: 0 })
      ).toEqual([]);
    }
  );

  it.each(['gaps', 'centers', 'starts', 'ends'] as const)(
    'moves two boxes by %s with a gap',
    (mode) => {
      expect(xs([box(0), box(90)], { mode, gap: 30 })[1]).toBe(
        mode === 'gaps' ? 40 : 30
      );
    }
  );

  it('spreads over given bounds', () => {
    const bounds = { start: 0, end: 100 };

    expect(xs([box(20), box(30)], { bounds })).toEqual([0, 90]);
    expect(xs([box(20), box(30), box(40)], { bounds })).toEqual([0, 45, 90]);
    expect(xs([box(20), box(30)], { bounds, gap: 5 })).toEqual([0, 15]);
  });

  it('breaks ties with the keys', () => {
    const moves = getDistributeMoves([box(0), box(0)], {
      axis: 'horizontal',
      gap: 0,
      keys: ['b', 'a'],
    });

    expect(moves).toEqual([{ index: 0, delta: { x: 10, y: 0 } }]);
  });

  it.each([
    ['gaps', undefined],
    ['centers', undefined],
    ['starts', undefined],
    ['ends', undefined],
    ['gaps', 8],
    ['centers', 8],
    ['starts', 8],
    ['ends', 8],
    ['centers', 0],
    ['ends', 0],
  ] as const)('moves nothing a second time: %s, gap %s', (mode, gap) => {
    const once = spread(mixed(), { mode, gap });

    expect(getDistributeMoves(once, { axis: 'horizontal', mode, gap })).toEqual(
      []
    );
  });

  it('needs two boxes', () => {
    expect(getDistributeMoves([box(3)], { axis: 'horizontal' })).toEqual([]);
  });
});
