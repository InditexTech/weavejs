// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment jsdom

import 'vitest-canvas-mock';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  WeaveArrangeManager,
  type WeaveArrangeMoveAs,
  type WeaveArrangeReference,
} from '../arrange';
import { ALIGN_NODES_ALIGN_TO } from '@/actions/align-nodes-tool/constants';
import { setupArrange, TEAMMATE } from './arrange.test-helpers';

vi.mock('@/weave', () => ({ Weave: class MockWeave {} }));

let t: ReturnType<typeof setupArrange>;
let arrange: WeaveArrangeManager;

beforeEach(() => {
  t = setupArrange();
  arrange = new WeaveArrangeManager(t.weave);
});

type AlignTo = Parameters<typeof arrange.align>[1]['alignTo'];

const align = (
  ids: string[],
  reference?: WeaveArrangeReference,
  alignTo: AlignTo = 'left-horizontal',
  moveAs: WeaveArrangeMoveAs = 'block'
) => arrange.alignNodes(ids, { alignTo, reference, moveAs });

const positions = (...ids: string[]) =>
  ids.map((id) => [t.stored(id).x, t.stored(id).y]);

describe('a block aligned to the frame', () => {
  beforeEach(() => {
    t.add.frame('f', { x: 100, y: 100 });
    t.add.frame('f2', { x: 400, frameWidth: 300 });
    t.add.rect('a', { x: 20, y: 10 }, 'f');
    t.add.rect('b', { x: 50, y: 30 }, 'f');
    t.add.rect('c', { x: 5, y: 40 }, 'f2');
    t.add.rect('d', { x: 45, y: 60 }, 'f2');
  });

  it('keeps the places of the nodes among themselves', () => {
    align(['a', 'b'], 'parent', 'center-horizontal');

    // the block is 40 wide in a frame of 200
    expect(positions('a', 'b')).toEqual([
      [80, 10],
      [110, 30],
    ]);
  });

  it('is one block per frame, each inside its own frame', () => {
    const result = align(['a', 'c', 'b', 'd'], 'parent', 'right-horizontal');

    expect(positions('a', 'b', 'c', 'd')).toEqual([
      [160, 10],
      [190, 30],
      [250, 40],
      [290, 60],
    ]);
    expect([...result.moved].sort()).toEqual(['a', 'b', 'c', 'd']);
  });

  it('is the same as each for one node', () => {
    align(['a'], undefined, 'bottom-vertical');

    expect(positions('a')).toEqual([[20, 90]]);
  });

  it('is one undo step', () => {
    align(['a', 'b', 'c', 'd'], 'parent', 'center-vertical');

    t.store.undoStateStep();

    expect(positions('a', 'b', 'c', 'd')).toEqual([
      [20, 10],
      [50, 30],
      [5, 40],
      [45, 60],
    ]);
  });

  it('writes only positions', () => {
    const before = t.stored('b');

    align(['a', 'b'], 'parent');

    expect(t.stored('b')).toEqual({ ...before, x: 30 });
  });

  it.each([
    ['locked', { locked: true }],
    ['hidden', { visible: false }],
    ['a connector', { nodeType: 'connector' }],
    ['held by another user', {}],
  ])('neither moves nor counts a node that is %s', (name, attrs) => {
    t.add.rect('out', { x: 0, ...attrs }, 'f');
    if (name === 'held by another user') {
      t.locks.set('out', { user: { id: TEAMMATE } });
    }

    const result = align(['a', 'b', 'out'], 'parent');

    expect(positions('a', 'b', 'out')).toEqual([
      [0, 10],
      [30, 30],
      [0, 0],
    ]);
    expect(result.skipped.map(({ id }) => id)).toEqual(['out']);
  });
});

describe('a block in a rotated frame', () => {
  beforeEach(() => {
    t.add.frame('f', { x: 500, y: 200, rotation: 30, scaleX: 2 });
    t.add.rect('a', { x: 20, y: 10 }, 'f');
    t.add.rect('b', { x: 50, y: 30 }, 'f');
  });

  it('follows the axes of the frame', () => {
    align(['a', 'b'], 'parent', 'left-horizontal');

    expect(t.stored('a').x).toBeCloseTo(0);
    expect(t.stored('b').x).toBeCloseTo(30);
    expect(t.stored('b').y).toBeCloseTo(30);
  });
});

describe('a block aligned to a chosen node', () => {
  it('moves the others together and leaves the anchor', () => {
    t.add.rect('anchor', { x: 200, y: 100, locked: true });
    t.add.rect('a', { x: 10, y: 5 });
    t.add.rect('b', { x: 40, y: 25 });

    align(['anchor', 'a', 'b'], { nodeId: 'anchor' }, 'right-horizontal');

    expect(positions('anchor', 'a', 'b')).toEqual([
      [200, 100],
      [170, 5],
      [200, 25],
    ]);
  });

  it('is one block per frame across frames', () => {
    t.add.frame('f', { x: 100, y: 100 });
    t.add.frame('f2', { x: 400 });
    t.add.rect('anchor', { x: 100 }, 'f');
    t.add.rect('same', { x: 10, y: 20 }, 'f');
    t.add.rect('same2', { x: 30, y: 40 }, 'f');
    t.add.rect('other', { x: 60, y: 20 }, 'f2');
    t.add.rect('other2', { x: 90, y: 40 }, 'f2');

    align(['anchor', 'same', 'same2', 'other', 'other2'], { nodeId: 'anchor' });

    expect(positions('anchor', 'same', 'same2', 'other', 'other2')).toEqual([
      [100, 0],
      [100, 20],
      [120, 40],
      [100, 20],
      [130, 40],
    ]);
  });
});

describe('a block aligned to a rectangle', () => {
  it('moves as one', () => {
    t.add.rect('a', { x: 40, y: 10 });
    t.add.rect('b', { x: 90, y: 50 });

    align(['a', 'b'], { x: 0, y: 0, width: 300, height: 200 });

    expect(positions('a', 'b')).toEqual([
      [0, 10],
      [50, 50],
    ]);
  });
});

describe('a block with only the selection', () => {
  beforeEach(() => {
    t.add.rect('a', { x: 10 });
    t.add.rect('b', { x: 90 });
    t.add.rect('locked', { locked: true });
  });

  it.each([undefined, 'selection' as const])(
    'is refused with the reference %s',
    (reference) => {
      const result = align(['a', 'b', 'locked'], reference);

      expect(result).toEqual({
        moved: [],
        skipped: [{ id: 'locked', reason: 'locked' }],
        reason: 'block-needs-reference',
      });
      expect(positions('a', 'b')).toEqual([
        [10, 0],
        [90, 0],
      ]);
    }
  );

  it('is refused for one node as each would be', () => {
    expect(align(['a']).reason).toBe('not-enough-nodes');
    expect(align(['a'], 'selection').reason).toBe('not-enough-nodes');
  });

  it('can be asked beforehand', () => {
    expect(arrange.canAlignNodes(['a', 'b'], undefined, 'block')).toEqual({
      ok: false,
      reason: 'block-needs-reference',
    });
    expect(arrange.canAlignNodes(['a', 'b'], undefined, 'each')).toEqual({
      ok: true,
    });
  });
});

describe('preview of a block', () => {
  const scene = () => {
    t.add.frame('f', { x: 100, y: 100 });
    t.add.frame('f2', { x: 600, y: 300, rotation: 30, scaleX: 2 });
    t.add.rect('a', { x: 20, y: 10 }, 'f');
    t.add.rect('b', { x: 50, y: 30 }, 'f');
    t.add.rect('c', { x: 80, y: 50 }, 'f2');
    t.add.rect('d', { x: 120, y: 20 }, 'f2');
    t.add.rect('locked', { locked: true }, 'f');
    return ['a', 'b', 'c', 'd', 'locked'];
  };

  describe.each([
    ['the parent', 'parent' as const],
    ['a chosen node', { nodeId: 'b' }],
    ['the selection', 'selection' as const],
  ])('with %s', (_, reference) => {
    it.each(Object.values(ALIGN_NODES_ALIGN_TO))(
      'matches align %s',
      (alignTo) => {
        const ids = scene();
        const options = { alignTo, reference, moveAs: 'block' as const };

        const preview = arrange.previewAlignNodes(ids, options);
        const result = arrange.alignNodes(ids, options);

        expect(preview.moves.map(({ id }) => id)).toEqual(result.moved);
        expect(preview.skipped).toEqual(result.skipped);
        expect(preview.reason).toEqual(result.reason);
        for (const { id, to } of preview.moves) {
          const points = t.node(id).getSnapPoints();
          to.forEach((corner, index) => {
            expect(corner.x).toBeCloseTo(points[index].x);
            expect(corner.y).toBeCloseTo(points[index].y);
          });
        }
      }
    );
  });
});
