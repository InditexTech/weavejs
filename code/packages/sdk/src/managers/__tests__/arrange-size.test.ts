// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment jsdom

import 'vitest-canvas-mock';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type Konva from 'konva';
import {
  WeaveArrangeSizeManager,
  type WeaveMatchSizeNodesOptions,
} from '../arrange-size';
import { setupArrange, TEAMMATE } from './arrange.test-helpers';

vi.mock('@/weave', () => ({ Weave: class MockWeave {} }));

let t: ReturnType<typeof setupArrange>;
let arrange: WeaveArrangeSizeManager;

beforeEach(() => {
  t = setupArrange();
  arrange = new WeaveArrangeSizeManager(t.weave);
});

const match = (
  ids: string[],
  options: Partial<WeaveMatchSizeNodesOptions> = {}
) => arrange.matchSizeNodes(ids, { dimension: 'width', ...options });

const size = (id: string) => {
  const [origin, right, , bottom] = t.node(id).getSnapPoints();
  return [
    Math.hypot(right.x - origin.x, right.y - origin.y),
    Math.hypot(bottom.x - origin.x, bottom.y - origin.y),
  ].map((value) => Math.round(value * 1000) / 1000);
};

const centre = (id: string) => {
  const [a, , c] = t.node(id).getSnapPoints();
  return [(a.x + c.x) / 2, (a.y + c.y) / 2];
};

const expectCentre = (id: string, expected: number[]) => {
  centre(id).forEach((value, index) =>
    expect(value).toBeCloseTo(expected[index])
  );
};

const two = () => {
  t.add.rectangle('a', { x: 0, width: 100, height: 40 });
  t.add.rectangle('b', { x: 200, width: 40, height: 90 });
};

describe('match size', () => {
  beforeEach(two);

  it.each([
    ['width', undefined, [100, 40], [100, 90]],
    ['height', undefined, [100, 90], [40, 90]],
    ['both', undefined, [100, 90], [100, 90]],
    ['width', 'smallest', [40, 40], [40, 90]],
    ['both', 'smallest', [40, 40], [40, 40]],
    ['both', { nodeId: 'a' }, [100, 40], [100, 40]],
    ['both', { width: 60, height: 70 }, [60, 70], [60, 70]],
    ['height', { height: 2 }, [100, 5], [40, 5]],
  ] as const)('matches %s to %o', (dimension, to, a, b) => {
    const centres = [centre('a'), centre('b')];

    match(['a', 'b'], { dimension, to });

    expect(size('a')).toEqual(a);
    expect(size('b')).toEqual(b);
    expectCentre('a', centres[0]);
    expectCentre('b', centres[1]);
  });

  it('writes only size and position, in one undo step', () => {
    const before = t.stored('b');

    expect(match(['a', 'b'])).toEqual({ moved: ['b'], skipped: [] });
    expect(t.stored('b')).toEqual({ ...before, width: 100, height: 90, x: 170 });
    expect(t.weave.emitEvent).toHaveBeenCalledWith('onNodesArranged', {
      operation: 'match-size',
      moved: ['b'],
      skipped: [],
    });

    t.store.undoStateStep();

    expect(t.stored('b')).toEqual(before);
  });

  it('writes nothing the second time', () => {
    match(['a', 'b'], { dimension: 'both' });
    const updates = vi.fn();
    t.doc.on('update', updates);

    expect(match(['a', 'b'], { dimension: 'both' }).moved).toEqual([]);
    expect(updates).not.toHaveBeenCalled();
  });

  it('skips what it cannot resize and does not count it', () => {
    t.add.rectangle('locked', { width: 900, locked: true });
    t.add.rectangle('held', { width: 900 });
    t.locks.set('held', { user: { id: TEAMMATE } });
    t.add.stroke('stroke', { width: 900 });
    t.add.group('group');
    t.add.rect('line', { nodeType: 'connector' });

    const result = match([
      'a',
      'b',
      'locked',
      'held',
      'stroke',
      'group',
      'line',
    ]);

    expect(size('b')).toEqual([100, 90]);
    expect(result.skipped).toEqual([
      { id: 'locked', reason: 'locked' },
      { id: 'held', reason: 'held-by-user' },
      { id: 'line', reason: 'fixed-type' },
      { id: 'stroke', reason: 'not-resizable' },
      { id: 'group', reason: 'not-resizable' },
    ]);
  });

  it('copies a locked node that is chosen', () => {
    t.add.rectangle('locked', { width: 300, locked: true });

    match(['a', 'locked'], { to: { nodeId: 'locked' } });

    expect(size('a')).toEqual([300, 40]);
    expect(size('locked')).toEqual([300, 50]);
  });

  it.each([
    ['not-enough-nodes', ['a'], {}],
    ['invalid-reference', ['a', 'b'], { to: { nodeId: 'x' } }],
    ['invalid-reference', ['a', 'b'], { to: 'biggest' }],
    ['invalid-reference', ['a', 'b'], { to: {} }],
    ['invalid-size', ['a', 'b'], { to: { width: 0 } }],
    ['invalid-size', ['a', 'b'], { to: { width: NaN } }],
    ['invalid-size', ['a', 'b'], { dimension: 'both', to: { width: 10 } }],
    ['no-dimension', ['a', 'b'], { dimension: undefined }],
    ['no-dimension', ['a', 'b'], { dimension: 'depth' }],
  ])('refuses with %s', (reason, ids, options) => {
    const result = match(ids, options as never);

    expect(result).toEqual({ moved: [], skipped: [], reason });
    expect(size('b')).toEqual([40, 90]);
  });

  it('refuses a busy selection', () => {
    t.busy.push('a');

    expect(match(['a', 'b']).reason).toBe('busy');
  });

  it('can be asked beforehand', () => {
    expect(arrange.canMatchSizeNodes(['a'])).toEqual({
      ok: false,
      reason: 'not-enough-nodes',
    });
    expect(arrange.canMatchSizeNodes(['a'], { to: { width: 5 } })).toEqual({
      ok: true,
    });
  });
});

describe('match size across containers', () => {
  it('compares sizes on the board and follows each node’s axes', () => {
    t.add.group('g', { x: 300, y: 100, scaleX: 2, scaleY: 2 });
    t.add.rectangle('a', { width: 50, height: 20 }, 'g');
    t.add.rectangle('b', { x: 500, width: 60, height: 30, rotation: 30 });
    const centres = [centre('a'), centre('b')];

    match(['a', 'b'], { dimension: 'both' });

    expect(size('a')).toEqual([100, 40]);
    expect(size('b')).toEqual([100, 40]);
    expect(t.node('b').rotation()).toBe(30);
    expectCentre('a', centres[0]);
    expectCentre('b', centres[1]);
  });

  it('resizes a frame around its centre, carrying its content', () => {
    t.add.frame('f', { x: 100, y: 100 });
    t.add.rect('in', { x: 10, y: 10 }, 'f');
    t.add.rectangle('a', { x: 600, width: 300, height: 50 });

    match(['f', 'a']);

    expect(t.stored('f')).toMatchObject({ frameWidth: 300, x: 50, y: 100 });
    expect(t.stored('in')).toMatchObject({ x: 10, y: 10 });
    expect(size('f')).toEqual([300, 100]);
  });
});

describe('match size by type', () => {
  const types = [
    ['rectangle', () => t.add.rectangle('n', { x: 400, y: 300 }), false],
    ['ellipse', () => t.add.ellipse('n', { x: 400, y: 300 }), false],
    [
      'round ellipse',
      () => t.add.ellipse('n', { x: 400, keepAspectRatio: true }),
      true,
    ],
    ['star', () => t.add.star('n', { x: 400, y: 300 }), true],
    ['regular polygon', () => t.add.regularPolygon('n', { x: 400 }), true],
    ['polygon', () => t.add.polygon('n', { x: 400, rotation: 20 }), false],
    ['sticky note', () => t.add.stickyNote('n', { x: 400 }), false],
    ['frame', () => t.add.frame('n', { x: 400 }), false],
    ['image', () => t.add.image('n', { x: 400 }), true],
    ['video', () => t.add.video('n', { x: 400 }), true],
  ] as const;

  it.each(types)('matches the width of a %s', (_, add, proportional) => {
    add();
    const [width, height] = size('n');
    const before = centre('n');

    const result = match(['n'], { to: { width: width * 2 } });

    expect(result.moved).toEqual(['n']);
    expect(size('n')[0]).toBeCloseTo(width * 2, 2);
    expect(size('n')[1]).toBeCloseTo(proportional ? height * 2 : height, 2);
    expectCentre('n', before);
  });

  it.each(types)('fits a %s in both', (_, add, proportional) => {
    add();
    const [width, height] = size('n');

    match(['n'], {
      dimension: 'both',
      to: { width: width * 3, height: height * 2 },
    });

    expect(size('n')[0]).toBeCloseTo(width * (proportional ? 2 : 3), 2);
    expect(size('n')[1]).toBeCloseTo(height * 2, 2);
  });

  // the same as dragging a handle
  it.each(types.filter(([name]) => name !== 'frame'))(
    'gives a %s the props a hand resize does',
    (_, add) => {
      add();
      const node = t.node('n') as Konva.Group;
      const handler = t.handlers.get(node.getAttrs().nodeType)!;
      const scale = { x: 2, y: 2 };
      const expected = handler.getResizedProps!(node, scale);

      node.scale(scale);
      handler.scaleReset(node);

      for (const [name, value] of Object.entries(expected)) {
        expect(node.getAttr(name)).toEqual(value);
      }
    }
  );
});

describe('preview of a match', () => {
  beforeEach(() => {
    two();
    t.add.star('s', { x: 500, y: 100, rotation: 15 });
  });

  it.each(['width', 'height', 'both'] as const)('matches %s', (dimension) => {
    for (const to of ['largest', 'smallest', { nodeId: 'a' }] as const) {
      const options = { dimension, to };
      const preview = arrange.previewMatchSizeNodes(['a', 'b', 's'], options);
      const result = arrange.matchSizeNodes(['a', 'b', 's'], options);

      expect(preview.moves.map(({ id }) => id)).toEqual(result.moved);
      for (const { id, to: corners } of preview.moves) {
        t.node(id)
          .getSnapPoints()
          .forEach((point, index) => {
            expect(point.x).toBeCloseTo(corners[index].x);
            expect(point.y).toBeCloseTo(corners[index].y);
          });
      }
      t.store.undoStateStep();
    }
  });

  it('writes nothing and names the nodes the size comes from', () => {
    const updates = vi.fn();
    t.doc.on('update', updates);

    const preview = arrange.previewMatchSizeNodes(['a', 'b'], {
      dimension: 'both',
    });

    expect(preview.targets.map(({ nodeId }) => nodeId)).toEqual(['a', 'b']);
    expect(updates).not.toHaveBeenCalled();
  });
});
