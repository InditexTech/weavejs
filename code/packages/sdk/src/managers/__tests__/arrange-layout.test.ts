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

const size = (id: string) => {
  const node = t.node(id);
  return [node.x(), node.y(), node.width(), node.height()].map(Math.round);
};

describe('masonry', () => {
  const ids = ['a', 'b', 'c', 'd'];
  const messy = () => {
    add('a', 0, 0, 100, 100);
    add('b', 150, 10, 200, 100);
    add('c', 400, 5, 100, 50);
    add('d', 20, 200, 50, 50);
    return ids;
  };
  const masonry = (options: Partial<WeaveArrangeNodesOptions> = {}) =>
    run(ids, { layout: 'masonry', gap: 10, ...options });

  it('gives one width and fills the shortest column', () => {
    messy();

    masonry({ columns: 2, columnWidth: 100 });

    expect(ids.map(size)).toEqual([
      [0, 0, 100, 100],
      [110, 0, 100, 50],
      [110, 60, 100, 50],
      [0, 110, 100, 100],
    ]);
  });

  it('takes the median width and moves nothing the second time', () => {
    messy();
    masonry();

    expect(ids.map((id) => t.node(id).width())).toEqual([100, 100, 100, 100]);
    const updates = vi.fn();
    t.doc.on('update', updates);
    expect(masonry().moved).toEqual([]);
    expect(updates).not.toHaveBeenCalled();
  });

  it('is one undo step', () => {
    messy();
    const before = ids.map((id) => t.stored(id));

    masonry();
    t.store.undoStateStep();

    expect(ids.map((id) => t.stored(id))).toEqual(before);
  });

  it('fits the columns in the frame', () => {
    t.add.frame('f', { x: 500, y: 0, frameWidth: 230, frameHeight: 100 });
    add('a', 50, 50, 40, 40, 'f');
    add('b', 150, 60, 80, 40, 'f');

    run(['a', 'b'], { layout: 'masonry', reference: 'parent', gap: 10 });

    expect(['a', 'b'].map(size)).toEqual([
      [10, 10, 100, 100],
      [120, 10, 100, 50],
    ]);
  });

  it('resizes round shapes too and skips frames', () => {
    t.add.ellipse('e', { x: 500, y: 500, radiusX: 50, radiusY: 50 });
    add('a', 0, 0, 50, 50);
    t.add.frame('f', { x: 900, y: 0 });

    const result = run(['a', 'e', 'f'], {
      layout: 'masonry',
      columnWidth: 50,
      columns: 2,
      gap: 0,
    });

    expect(result.skipped).toEqual([{ id: 'f', reason: 'not-resizable' }]);
    expect(t.node('e').getAttrs()).toMatchObject({
      x: 50,
      y: 0,
      radiusX: 25,
      radiusY: 25,
    });
  });
});

describe('justified rows', () => {
  const ids = ['a', 'b', 'c'];
  const messy = () => {
    add('a', 0, 0, 100, 100);
    add('b', 150, 10, 200, 100);
    add('c', 30, 200, 50, 100);
    return ids;
  };
  const justified = (options: Partial<WeaveArrangeNodesOptions> = {}) =>
    run(ids, { layout: 'justified', gap: 10, ...options });

  it('gives each row one height and fills the width', () => {
    messy();

    justified({ rowHeight: 100, maxWidth: 310 });

    expect(ids.map(size)).toEqual([
      [0, 0, 100, 100],
      [110, 0, 200, 100],
      [0, 110, 50, 100],
    ]);
  });

  it.each([{}, { rowHeight: 80 }, { rowHeight: 100, maxWidth: 500 }])(
    'moves nothing the second time with %o',
    (options) => {
      messy();
      add('d', 500, 0, 300, 90);
      const all = [...ids, 'd'];
      const go = () => run(all, { layout: 'justified', gap: 10, ...options });

      go();

      expect(go().moved).toEqual([]);
    }
  );

  it('previews the new boxes', () => {
    messy();
    const preview = arrange.previewArrangeNodes(ids, {
      layout: 'justified',
      maxWidth: 200,
    });

    run(ids, { layout: 'justified', maxWidth: 200 });

    for (const { id, to } of preview.moves) {
      expect(to[2].x - to[0].x).toBeCloseTo(t.node(id).width());
      expect(to[0].y).toBeCloseTo(t.node(id).y());
    }
  });
});

describe('sizes of the layouts', () => {
  it.each([
    ['invalid-size', { layout: 'grid', columnWidth: 10 }],
    ['invalid-size', { layout: 'masonry', maxWidth: 10 }],
    ['invalid-size', { layout: 'masonry', columnWidth: 0 }],
    ['invalid-size', { layout: 'justified', rowHeight: -1 }],
    ['invalid-columns', { layout: 'justified', columns: 2 }],
  ])('refuses with %s', (reason, options) => {
    add('a', 0, 0);
    add('b', 100, 30);

    expect(run(['a', 'b'], options as never).reason).toBe(reason);
  });
});
