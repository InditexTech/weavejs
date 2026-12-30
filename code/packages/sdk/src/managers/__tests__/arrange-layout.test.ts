// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment jsdom

import 'vitest-canvas-mock';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  WeaveArrangeLayoutManager,
  type WeaveArrangeNodesOptions,
} from '../arrange-layout';
import { WeaveArrangeManager } from '../arrange';
import { setupArrange, TEAMMATE } from './arrange.test-helpers';

vi.mock('@/weave', () => ({ Weave: class MockWeave {} }));

let t: ReturnType<typeof setupArrange>;
let arrange: WeaveArrangeLayoutManager;

beforeEach(() => {
  t = setupArrange();
  arrange = new WeaveArrangeLayoutManager(t.weave);
});

const run = (ids: string[], options: Partial<WeaveArrangeNodesOptions> = {}) =>
  arrange.arrangeNodes(ids, { layout: 'grid', ...options });

const at = (id: string) => [t.node(id).x(), t.node(id).y()];

const add = (
  id: string,
  x: number,
  y: number,
  width = 50,
  height = 40,
  parent?: string
) => t.add.rectangle(id, { x, y, width, height }, parent);

// two uneven rows placed by hand
const messy = () => {
  add('b', 130, 14);
  add('a', 10, 20);
  add('c', 260, 8, 80);
  add('e', 90, 140, 50, 70);
  add('d', 12, 150);
  return ['e', 'c', 'a', 'd', 'b'];
};

describe('grid', () => {
  it('fills columns in reading order from the top-left of the nodes', () => {
    const result = run(messy());

    // five nodes make three columns, each as wide as its widest node
    expect(['a', 'b', 'c', 'd', 'e'].map(at)).toEqual([
      [10, 8],
      [80, 8],
      [150, 8],
      [10, 68],
      [80, 68],
    ]);
    expect(result.moved.toSorted()).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(t.node('c').width()).toBe(80);
  });

  it('takes the number of columns and the gap', () => {
    run(messy(), { columns: 5, gap: 0 });

    expect(['a', 'b', 'c', 'd', 'e'].map(at)).toEqual([
      [10, 8],
      [60, 8],
      [110, 8],
      [190, 8],
      [240, 8],
    ]);
  });

  it('wraps at a width', () => {
    run(messy(), { maxWidth: 200, gap: 10 });

    expect(['a', 'b', 'c', 'd', 'e'].map(at)).toEqual([
      [10, 8],
      [70, 8],
      [130, 8],
      [10, 58],
      [70, 58],
    ]);
  });

  it('gives a node wider than the width its own row', () => {
    add('a', 0, 0, 30);
    add('b', 100, 0, 500);
    add('c', 700, 0, 30);

    run(['a', 'b', 'c'], { maxWidth: 100 });

    expect(['a', 'b', 'c'].map(at)).toEqual([
      [0, 0],
      [0, 60],
      [0, 120],
    ]);
  });

  it('reads a ragged row as one, whichever node is highest', () => {
    add('a', 40, 40, 80, 50);
    add('b', 180, 55, 60, 60);
    add('c', 300, 30, 100, 40);
    add('d', 90, 170);

    run(['a', 'b', 'c', 'd'], { columns: 4, gap: 10 });

    expect(['a', 'b', 'c', 'd'].map((id) => at(id)[0])).toEqual([
      40, 130, 200, 310,
    ]);
  });

  it('keeps the given order when asked', () => {
    run(messy(), { order: 'given', columns: 5 });

    expect(at('e')).toEqual([10, 8]);
    expect(at('b')[0]).toBeGreaterThan(at('d')[0]);
  });

  it.each([
    {},
    { gap: 0 },
    { columns: 2 },
    { maxWidth: 150, gap: 0 },
    { columns: 1 },
  ])('moves nothing the second time with %o', (options) => {
    const ids = messy();
    add('tall', 500, 30, 20, 200);
    add('flat', 600, 40, 40, 0);
    ids.push('tall', 'flat');

    run(ids, options);
    const updates = vi.fn();
    t.doc.on('update', updates);

    expect(run(ids, options).moved).toEqual([]);
    expect(updates).not.toHaveBeenCalled();
  });

  it('writes only positions, in one undo step', () => {
    const ids = messy();
    const before = ids.map((id) => t.stored(id));

    run(ids);

    expect(t.stored('c')).toEqual({ ...before[1], x: 150, y: 8 });
    expect(t.weave.emitEvent).toHaveBeenCalledWith(
      'onNodesArranged',
      expect.objectContaining({ operation: 'arrange' })
    );

    t.store.undoStateStep();

    expect(ids.map((id) => t.stored(id))).toEqual(before);
  });

  it('skips what cannot move and gives it no cell', () => {
    add('a', 0, 0);
    add('b', 200, 0);
    t.add.rectangle('locked', { x: 100, locked: true });
    t.add.rectangle('held', { x: 150 });
    t.locks.set('held', { user: { id: TEAMMATE } });

    const result = run(['a', 'locked', 'held', 'b', 'gone'], { columns: 4 });

    expect(at('b')).toEqual([70, 0]);
    expect(result.skipped).toEqual([
      { id: 'gone', reason: 'not-found' },
      { id: 'locked', reason: 'locked' },
      { id: 'held', reason: 'held-by-user' },
    ]);
  });

  it('arranges a rotated node by its upright box', () => {
    add('a', 0, 0);
    t.add.rectangle('b', { x: 300, y: 0, width: 50, height: 40, rotation: 90 });

    run(['a', 'b'], { gap: 10 });

    expect(at('b')).toEqual([100, 0]);
  });

  it.each([
    ['no-layout', { layout: undefined }],
    ['no-layout', { layout: 'stack' }],
    ['invalid-columns', { columns: 0 }],
    ['invalid-columns', { columns: 1.5 }],
    ['invalid-columns', { columns: 2, maxWidth: 100 }],
    ['invalid-size', { maxWidth: 0 }],
    ['invalid-size', { maxWidth: Infinity }],
    ['invalid-gap', { gap: -1 }],
    ['invalid-gap', { gap: NaN }],
    ['invalid-order', { order: 'random' }],
    ['invalid-reference', { reference: 'page' }],
    ['not-in-frame', { reference: 'parent' }],
  ])('refuses with %s', (reason, options) => {
    add('a', 0, 0);
    add('b', 100, 30);

    expect(run(['a', 'b'], options as never)).toEqual({
      moved: [],
      skipped: [],
      reason,
    });
    expect(at('b')).toEqual([100, 30]);
  });

  it('needs two nodes and a selection that is not busy', () => {
    add('a', 0, 0);
    add('b', 100, 30);

    expect(run(['a']).reason).toBe('not-enough-nodes');
    expect(arrange.canArrangeNodes(['a', 'b'])).toEqual({ ok: true });
    t.busy.push('a');
    expect(run(['a', 'b']).reason).toBe('busy');
  });
});

describe('grid in frames', () => {
  const frame = (id: string, x: number) =>
    t.add.frame(id, { x, y: 100, frameWidth: 200, frameHeight: 80 });
  const fill = (name: string) =>
    [0, 1, 2].map((i) => {
      add(`${name}${i}`, 40 + i * 90, 30 + i, 50, 40, name);
      return `${name}${i}`;
    });

  it('wraps inside the frame, one gap in, without resizing it', () => {
    frame('f', 300);
    const ids = fill('f');

    run(ids, { reference: 'parent', gap: 10 });

    expect(ids.map(at)).toEqual([
      [10, 10],
      [70, 10],
      [130, 10],
    ]);
    run(ids, { reference: 'parent', gap: 20 });
    expect(ids.map(at)).toEqual([
      [20, 20],
      [90, 20],
      [20, 80],
    ]);
    expect(t.node('f').getAttrs()).toMatchObject({
      frameWidth: 200,
      frameHeight: 80,
    });
  });

  it('places one node and takes columns', () => {
    frame('f', 0);
    const ids = fill('f');

    run([ids[2]], { reference: 'parent' });
    expect(at('f2')).toEqual([20, 20]);

    run(ids, { reference: 'parent', columns: 1 });
    expect(ids.map((id) => at(id)[0])).toEqual([20, 20, 20]);
  });

  it('arranges each frame by itself', () => {
    frame('f', 0);
    frame('g', 400);
    const ids = [...fill('f'), ...fill('g')];

    run(ids, { columns: 3, gap: 10 });

    expect(at('f1')).toEqual([100, 30]);
    expect(at('g1')).toEqual([100, 30]);
  });

  it('refuses nodes on the board and in a frame', () => {
    frame('f', 0);
    const [inside] = fill('f');
    add('a', 600, 0);

    expect(run(['a', inside]).reason).toBe('different-containers');
  });
});

describe('preview of a grid', () => {
  it('matches the result and writes nothing', () => {
    const ids = messy();
    const updates = vi.fn();
    t.doc.on('update', updates);

    const preview = arrange.previewArrangeNodes(ids, { layout: 'grid' });

    expect(updates).not.toHaveBeenCalled();
    expect(preview.targets).toHaveLength(1);
    expect(run(ids).moved).toEqual(preview.moves.map(({ id }) => id));
    for (const { id, to } of preview.moves) {
      expect([to[0].x, to[0].y]).toEqual(at(id));
    }
  });
});

describe('custom types that opt out', () => {
  beforeEach(() => {
    t.handlers.set('pinned', { canBeArranged: () => false } as never);
    add('a', 0, 0);
    add('b', 100, 30);
    t.add.rect('p', { nodeType: 'pinned', x: 400, y: 70 });
  });

  it.each([
    ['grid', () => run(['a', 'b', 'p'])],
    [
      'align',
      () =>
        new WeaveArrangeManager(t.weave).alignNodes(['a', 'b', 'p'], {
          alignTo: 'left-horizontal',
        }),
    ],
    [
      'distribute',
      () =>
        new WeaveArrangeManager(t.weave).distributeNodes(['a', 'b', 'p'], {
          axis: 'horizontal',
          gap: 5,
        }),
    ],
  ])('are skipped by %s', (_, operation) => {
    const result = operation();

    expect(result.skipped).toEqual([{ id: 'p', reason: 'fixed-type' }]);
    expect(result.moved).not.toContain('p');
    expect(at('p')).toEqual([400, 70]);
  });

  it('cannot be the chosen node', () => {
    const result = new WeaveArrangeManager(t.weave).alignNodes(['a', 'p'], {
      alignTo: 'left-horizontal',
      reference: { nodeId: 'p' },
    });

    expect(result.reason).toBe('invalid-reference');
  });
});

describe('tidy up', () => {
  const tidy = (
    ids: string[],
    options: Partial<WeaveArrangeNodesOptions> = {}
  ) => run(ids, { layout: 'tidy', ...options });
  const ids = ['a', 'b', 'c', 'd', 'e'];
  // rows of three and two, placed by hand with gaps of 30 twice
  const rows = () => {
    add('a', 40, 40, 50, 40);
    add('b', 120, 52, 60, 30);
    add('c', 210, 34, 50, 60);
    add('d', 55, 140, 80, 40);
    add('e', 175, 152, 50, 40);
    return ids;
  };

  it('keeps rows and order, lines them up with the most common gap', () => {
    tidy(rows());

    expect(ids.map(at)).toEqual([
      [40, 34],
      [120, 34],
      [210, 34],
      [40, 124],
      [150, 124],
    ]);
  });

  it('takes a gap', () => {
    tidy(rows(), { gap: 0 });

    expect(ids.map(at)).toEqual([
      [40, 34],
      [90, 34],
      [150, 34],
      [40, 94],
      [120, 94],
    ]);
  });

  it('takes the middle gap when none repeats', () => {
    add('a', 0, 0);
    add('b', 60, 0);
    add('c', 140, 0);
    add('d', 280, 0);

    tidy(['a', 'b', 'c', 'd']);

    // gaps of 10, 30 and 90
    expect(['a', 'b', 'c', 'd'].map((id) => at(id)[0])).toEqual([
      0, 80, 160, 240,
    ]);
  });

  it('splits a pile in rows', () => {
    ['a', 'b', 'c', 'd', 'e'].forEach((id, i) => add(id, i * 2, i * 2));

    tidy(ids);

    expect(ids.map(at)).toEqual([
      [0, 0],
      [70, 0],
      [140, 0],
      [0, 60],
      [70, 60],
    ]);
  });

  it.each([{}, { gap: 0 }, { gap: 7 }])(
    'moves nothing the second time with %o',
    (options) => {
      rows();
      add('tall', 500, 30, 20, 200);
      add('flat', 600, 40, 40, 0);
      const all = [...ids, 'tall', 'flat'];

      tidy(all, options);

      expect(tidy(all, options).moved).toEqual([]);
    }
  );

  it('starts one gap inside the frame', () => {
    t.add.frame('f', { x: 500, y: 0, frameWidth: 400, frameHeight: 300 });
    add('a', 100, 80, 50, 40, 'f');
    add('b', 180, 90, 50, 40, 'f');

    tidy(['a', 'b'], { reference: 'parent' });

    expect(['a', 'b'].map(at)).toEqual([
      [30, 30],
      [110, 30],
    ]);
  });

  it('previews what it does', () => {
    rows();
    const preview = arrange.previewArrangeNodes(ids, { layout: 'tidy' });

    expect(tidy(ids).moved).toEqual(preview.moves.map(({ id }) => id));
  });

  it.each([
    ['invalid-columns', { columns: 2 }],
    ['invalid-size', { maxWidth: 100 }],
    ['invalid-order', { order: 'given' }],
  ])('refuses with %s', (reason, options) => {
    expect(tidy(rows(), options as never).reason).toBe(reason);
  });
});
