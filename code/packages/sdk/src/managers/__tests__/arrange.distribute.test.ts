// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment jsdom

import 'vitest-canvas-mock';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  WeaveArrangeManager,
  type WeaveDistributeNodesOptions,
} from '../arrange';
import {
  DISTRIBUTE_NODES_AXIS,
  DISTRIBUTE_NODES_MODE,
} from '@/actions/distribute-nodes-tool/constants';
import { setupArrange, TEAMMATE } from './arrange.test-helpers';

vi.mock('@/weave', () => ({ Weave: class MockWeave {} }));

let t: ReturnType<typeof setupArrange>;
let arrange: WeaveArrangeManager;

beforeEach(() => {
  t = setupArrange();
  arrange = new WeaveArrangeManager(t.weave);
});

const distribute = (
  ids: string[],
  options: Partial<WeaveDistributeNodesOptions> = {}
) => arrange.distributeNodes(ids, { axis: 'horizontal', ...options });

const xs = (...ids: string[]) => ids.map((id) => t.stored(id).x);

const row = () => {
  t.add.rect('a', { x: 0 });
  t.add.rect('b', { x: 20, width: 40, y: 7 });
  t.add.rect('c', { x: 100 });
};

describe('distribute between the outermost nodes', () => {
  beforeEach(row);

  it('makes the gaps equal, moving only along the axis', () => {
    expect(distribute(['a', 'b', 'c'])).toEqual({
      moved: ['b'],
      skipped: [],
    });

    expect(xs('a', 'b', 'c')).toEqual([0, 35, 100]);
    expect(t.stored('b').y).toBe(7);
    expect(t.weave.emitEvent).toHaveBeenCalledWith('onNodesArranged', {
      operation: 'distribute',
      moved: ['b'],
      skipped: [],
    });
  });

  it('is one undo step', () => {
    distribute(['a', 'b', 'c'], { gap: 24 });
    expect(xs('a', 'b', 'c')).toEqual([0, 34, 98]);

    t.store.undoStateStep();

    expect(xs('a', 'b', 'c')).toEqual([0, 20, 100]);
  });

  it('writes nothing the second time', () => {
    distribute(['a', 'b', 'c']);
    const updates = vi.fn();
    t.doc.on('update', updates);

    expect(distribute(['a', 'b', 'c']).moved).toEqual([]);
    expect(updates).not.toHaveBeenCalled();
  });

  it('neither moves nor counts skipped nodes', () => {
    t.add.rect('locked', { x: 50, locked: true });
    t.add.rect('held', { x: 60 });
    t.locks.set('held', { user: { id: TEAMMATE } });

    const result = distribute(['a', 'missing', 'locked', 'b', 'held', 'c']);

    expect(xs('a', 'b', 'c', 'locked', 'held')).toEqual([0, 35, 100, 50, 60]);
    expect(result.skipped).toEqual([
      { id: 'missing', reason: 'not-found' },
      { id: 'locked', reason: 'locked' },
      { id: 'held', reason: 'held-by-user' },
    ]);
  });

  it('measures the shape of frames and groups', () => {
    t.add.frame('f', { x: 300 });
    t.add.group('g', { x: 700 });
    t.add.rect('inside', { x: 5 }, 'g');

    distribute(['c', 'f', 'g']);

    // from 110 to 705 there is room for the frame, 200 wide
    expect(t.box('f').x).toBeCloseTo(307.5);
  });
});

describe('what distribute refuses', () => {
  beforeEach(() => {
    row();
    t.add.frame('f', { x: 300, y: 300 });
    t.add.rect('in', { x: 10 }, 'f');
  });

  it.each([
    ['not-enough-nodes', ['a', 'b'], {}],
    ['not-enough-nodes', ['a'], { gap: 5 }],
    ['different-containers', ['a', 'b', 'in'], {}],
    ['not-in-frame', ['a', 'b'], { reference: 'parent' }],
    ['invalid-reference', ['a', 'b', 'c'], { reference: { nodeId: 'a' } }],
    ['no-direction', ['a', 'b', 'c'], { axis: undefined }],
    ['no-direction', ['a', 'b', 'c'], { axis: 'sideways' }],
    ['no-direction', ['a', 'b', 'c'], { mode: 'middles' }],
    ['invalid-gap', ['a', 'b', 'c'], { gap: NaN }],
    ['invalid-gap', ['a', 'b', 'c'], { gap: Infinity, mode: 'centers' }],
  ])('%s', (reason, ids, options) => {
    const result = distribute(ids, options as never);

    expect(result).toEqual({ moved: [], skipped: [], reason });
    expect(xs('a', 'b', 'c')).toEqual([0, 20, 100]);
  });

  it('busy', () => {
    t.busy.push('b');

    expect(distribute(['a', 'b', 'c']).reason).toBe('busy');
  });

  it.each([NaN, Infinity])('is said beforehand for a gap of %s', (gap) => {
    expect(arrange.canDistributeNodes(['a', 'b', 'c'], { gap })).toEqual({
      ok: false,
      reason: 'invalid-gap',
    });
  });

  it('can be asked beforehand', () => {
    const ask = (ids: string[], gap?: number) =>
      arrange.canDistributeNodes(ids, { gap });

    expect(ask(['a', 'b'])).toEqual({ ok: false, reason: 'not-enough-nodes' });
    expect(ask(['a', 'b'], 0)).toEqual({ ok: true });
    expect(ask(['a', 'b', 'c'])).toEqual({ ok: true });
  });
});

describe('a gap in the other modes', () => {
  beforeEach(row);

  it.each([
    ['centers', [0, 9, 48]],
    ['starts', [0, 24, 48]],
    ['ends', [0, -6, 48]],
  ] as const)('is exact between %s', (mode, expected) => {
    distribute(['a', 'b', 'c'], { mode, gap: 24 });

    expect(xs('a', 'b', 'c')).toEqual(expected);
  });

  it.each(['centers', 'starts', 'ends'] as const)(
    'needs only two nodes by %s',
    (mode) => {
      expect(distribute(['a', 'c'], { mode, gap: 24 }).moved).toEqual(['c']);
      expect(xs('a', 'c')).toEqual([0, 24]);
    }
  );

  it('still skips nodes and is one undo step', () => {
    t.add.rect('locked', { x: 50, locked: true });

    distribute(['a', 'b', 'locked', 'c'], { mode: 'starts', gap: 24 });
    expect(xs('a', 'b', 'c', 'locked')).toEqual([0, 24, 48, 50]);

    t.store.undoStateStep();
    expect(xs('a', 'b', 'c')).toEqual([0, 20, 100]);
  });

  it('works down a rotated frame and from its start', () => {
    t.add.frame('f', { x: 600, y: 300, rotation: 90 });
    t.add.rect('d', { x: 10, y: 30 }, 'f');
    t.add.rect('e', { x: 20, y: 60, height: 40 }, 'f');

    distribute(['d', 'e'], {
      axis: 'vertical',
      mode: 'centers',
      gap: 50,
      reference: 'parent',
    });

    expect(t.stored('d').y).toBeCloseTo(0);
    expect(t.stored('e').y).toBeCloseTo(35);
    expect(t.stored('e').x).toBeCloseTo(20);
  });
});

describe('distribute across frames', () => {
  beforeEach(() => {
    t.add.frame('f', { x: 100, y: 100 });
    t.add.frame('f2', { x: 600, y: 300, rotation: 90, scaleX: 2 });
    for (const [frame, offset] of [
      ['f', 0],
      ['f2', 5],
    ] as const) {
      t.add.rect(`${frame}-a`, { x: 10 + offset, y: 10 }, frame);
      t.add.rect(`${frame}-b`, { x: 30 + offset, y: 20 }, frame);
      t.add.rect(`${frame}-c`, { x: 90 + offset, y: 80 }, frame);
    }
  });

  const all = ['f-a', 'f-b', 'f-c', 'f2-a', 'f2-b', 'f2-c'];

  it('spreads over each frame with the parent', () => {
    distribute(all, { reference: 'parent' });

    expect(xs(...all)).toEqual([0, 95, 190, 0, 95, 190]);
    distribute(all, { axis: 'vertical', reference: 'parent' });
    all.forEach((id, index) => {
      expect(t.stored(id).y).toBeCloseTo([0, 45, 90][index % 3]);
    });
  });

  it('spreads each frame along its own axes without a reference', () => {
    distribute(all);

    expect(t.stored('f-b').x).toBeCloseTo(50);
    expect(t.stored('f2-b').x).toBeCloseTo(55);
    expect(t.stored('f2-b').y).toBeCloseTo(20);
  });

  it('leaves a frame with too few nodes', () => {
    const result = distribute(['f-a', 'f-b', 'f-c', 'f2-a', 'f2-b']);

    expect(result.moved).toEqual(['f-b']);
    expect(distribute(['f-a', 'f-b', 'f2-a']).reason).toBe('not-enough-nodes');
  });
});

describe('distribute in one container', () => {
  it('uses the axes of the screen in a rotated group', () => {
    t.add.group('g', { x: 300, y: 100, rotation: 90 });
    t.add.rect('a', { x: 0, y: 0 }, 'g');
    t.add.rect('b', { x: 20, y: -20 }, 'g');
    t.add.rect('c', { x: 40, y: -100 }, 'g');

    distribute(['a', 'b', 'c']);

    expect(t.box('b').x - t.box('a').x).toBeCloseTo(
      t.box('c').x - t.box('b').x
    );
    expect(t.stored('b').x).toBeCloseTo(20);
  });

  it('puts one gap from the start of the frame', () => {
    t.add.frame('f', { x: 100, y: 100 });
    t.add.rect('a', { x: 40 }, 'f');
    t.add.rect('b', { x: 90 }, 'f');

    distribute(['a', 'b'], { reference: 'parent', gap: 8 });

    expect(xs('a', 'b')).toEqual([0, 18]);
  });
});

describe('preview of a distribute', () => {
  const scenes = {
    'on the board': () => {
      row();
      return ['a', 'b', 'c'];
    },
    'in several frames': () => {
      t.add.frame('f', { x: 100, y: 100 });
      t.add.frame('f2', { x: 600, y: 300, rotation: 30, scaleX: 2 });
      for (const frame of ['f', 'f2']) {
        t.add.rect(`${frame}-a`, { x: 10, y: 10 }, frame);
        t.add.rect(`${frame}-b`, { x: 30, y: 20 }, frame);
        t.add.rect(`${frame}-c`, { x: 90, y: 80 }, frame);
      }
      return ['f-a', 'f-b', 'f-c', 'f2-a', 'f2-b', 'f2-c'];
    },
  };

  describe.each(Object.entries(scenes))('%s', (name, build) => {
    const references =
      name === 'on the board'
        ? (['selection'] as const)
        : (['selection', 'parent'] as const);
    const options = references.flatMap((reference) =>
      Object.values(DISTRIBUTE_NODES_AXIS).flatMap((axis) => [
        ...Object.values(DISTRIBUTE_NODES_MODE).map((mode) => ({
          reference,
          axis,
          mode,
        })),
        ...Object.values(DISTRIBUTE_NODES_MODE).map((mode) => ({
          reference,
          axis,
          mode,
          gap: 3,
        })),
      ])
    );

    it.each(options)('matches the result of %o', (option) => {
      const ids = build();
      const preview = arrange.previewDistributeNodes(ids, option);
      const result = arrange.distributeNodes(ids, option);

      expect(preview.moves.map(({ id }) => id)).toEqual(result.moved);
      expect(preview.skipped).toEqual(result.skipped);
      for (const { id, to } of preview.moves) {
        const points = t.node(id).getSnapPoints();
        to.forEach((corner, index) => {
          expect(corner.x).toBeCloseTo(points[index].x);
          expect(corner.y).toBeCloseTo(points[index].y);
        });
      }
    });
  });

  it('gives the room of the selection, or each frame, as targets', () => {
    row();
    t.add.frame('f', { x: 100, y: 100 });
    t.add.rect('d', { x: 10 }, 'f');
    t.add.rect('e', { x: 50 }, 'f');

    const selection = arrange.previewDistributeNodes(['a', 'b', 'c'], {
      axis: 'horizontal',
    });
    const parent = arrange.previewDistributeNodes(['d', 'e'], {
      axis: 'horizontal',
      reference: 'parent',
    });

    expect(selection.targets).toEqual([
      {
        type: 'selection',
        corners: [
          { x: 0, y: 0 },
          { x: 110, y: 0 },
          { x: 110, y: 17 },
          { x: 0, y: 17 },
        ],
      },
    ]);
    expect(parent.targets.map(({ type, nodeId }) => [type, nodeId])).toEqual([
      ['frame', 'f'],
    ]);
  });

  it('writes and announces nothing, and gives the refusal', () => {
    row();
    const updates = vi.fn();
    t.doc.on('update', updates);
    vi.mocked(t.weave.emitEvent).mockClear();

    arrange.previewDistributeNodes(['a', 'b', 'c'], { axis: 'horizontal' });
    const refused = arrange.previewDistributeNodes(['a', 'b'], {
      axis: 'horizontal',
    });

    expect(refused).toEqual({
      moves: [],
      targets: [],
      skipped: [],
      reason: 'not-enough-nodes',
    });
    expect(updates).not.toHaveBeenCalled();
    expect(t.weave.emitEvent).not.toHaveBeenCalledWith(
      'onNodesArranged',
      expect.anything()
    );
  });
});
