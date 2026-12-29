// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment jsdom

import 'vitest-canvas-mock';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Vector2d } from 'konva/lib/types';
import {
  WeaveArrangeManager,
  type WeaveAlignPreview,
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

const directions = Object.values(ALIGN_NODES_ALIGN_TO);

const close = (actual: Vector2d[], expected: Vector2d[]) => {
  expect(actual).toHaveLength(expected.length);
  actual.forEach((point, index) => {
    expect(point.x).toBeCloseTo(expected[index].x);
    expect(point.y).toBeCloseTo(expected[index].y);
  });
};

const corners = (x: number, y: number, width: number, height: number) => [
  { x, y },
  { x: x + width, y },
  { x: x + width, y: y + height },
  { x, y: y + height },
];

// on screen, the box of the corners is the box of the node's shape
const boundsOf = (points: Vector2d[]) => {
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  return corners(
    Math.min(...xs),
    Math.min(...ys),
    Math.max(...xs) - Math.min(...xs),
    Math.max(...ys) - Math.min(...ys)
  );
};

const onScreen = (id: string) => {
  const { x, y, width, height } = t.box(id);
  return corners(x, y, width, height);
};

/**
 * Previews, aligns, and checks that the preview told the truth: the same
 * outcome, the listed nodes where they were and where they ended up, and no
 * other node moved.
 */
const expectPreviewMatchesAlign = (
  ids: string[],
  alignTo: (typeof directions)[number],
  reference?: WeaveArrangeReference
): WeaveAlignPreview => {
  const options = { alignTo, reference };
  const found = ids.filter((id) => t.node(id));
  const before = new Map(found.map((id) => [id, onScreen(id)]));

  const preview = arrange.previewAlignNodes(ids, options);
  const result = arrange.alignNodes(ids, options);

  expect(preview.moves.map((move) => move.id)).toEqual(result.moved);
  expect(preview.skipped).toEqual(result.skipped);
  expect(preview.reason).toEqual(result.reason);
  for (const { id, from, to } of preview.moves) {
    close(boundsOf(from), before.get(id)!);
    close(boundsOf(to), onScreen(id));
  }
  for (const id of found.filter((id) => !result.moved.includes(id))) {
    close(onScreen(id), before.get(id)!);
  }

  return preview;
};

const scenes = {
  'on the board': () => {
    t.add.rect('a', { x: 10, y: 5 });
    t.add.rect('b', { x: 90, y: 40, width: 30, height: 20 });
    t.add.rect('c', { x: 200, y: 90, rotation: 30, width: 40 });
    return ['a', 'b', 'c'];
  },
  'in one frame': () => {
    t.add.frame('f', { x: 100, y: 100, rotation: 15, scaleX: 1.5 });
    t.add.rect('a', { x: 10, y: 5 }, 'f');
    t.add.rect('b', { x: 90, y: 40, width: 30, height: 20 }, 'f');
    t.add.rect('c', { x: 150, y: 60 }, 'f');
    return ['a', 'b', 'c'];
  },
  'in a moved, rotated and scaled group': () => {
    t.add.group('g', { x: 300, y: 50, rotation: 40, scaleX: 2, scaleY: 1.5 });
    t.add.rect('a', { x: 10, y: 5 }, 'g');
    t.add.rect('b', { x: 90, y: 40, width: 30, height: 20 }, 'g');
    t.add.rect('c', { x: 150, y: 60 }, 'g');
    return ['a', 'b', 'c'];
  },
  'with frames and groups as the things moved': () => {
    t.add.frame('a', { x: 300, y: 200, rotation: 20 });
    t.add.group('b', { x: 40, y: 30, scaleX: 2 });
    t.add.rect('inside-b', { x: 5, y: 5 }, 'b');
    t.add.rect('c', { x: 500, y: 20 });
    return ['a', 'b', 'c'];
  },
  'in several frames': () => {
    t.add.frame('f', { x: 100, y: 100 });
    t.add.frame('f2', { x: 600, y: 300, rotation: 30, scaleX: 2 });
    t.add.frame('f3', { y: 400, frameWidth: 400 });
    t.add.rect('a', { x: 40, y: 10 }, 'f');
    t.add.rect('b', { x: 120, y: 30, width: 20 }, 'f2');
    t.add.rect('c', { x: 80, y: 50 }, 'f3');
    return ['a', 'b', 'c'];
  },
};

const references: [string, WeaveArrangeReference | undefined][] = [
  ['no reference', undefined],
  ['the selection', 'selection'],
  ['the parent', 'parent'],
  ['a chosen node', { nodeId: 'b' }],
  ['a rectangle', { x: 20, y: 30, width: 300, height: 200 }],
];

describe.each(Object.entries(scenes))('preview %s', (_, build) => {
  describe.each(references)('with %s', (_, reference) => {
    it.each(directions)('matches align %s', (alignTo) => {
      const ids = build();

      expectPreviewMatchesAlign(ids, alignTo, reference);
    });
  });
});

describe('the targets of a preview', () => {
  const left = (ids: string[], reference?: WeaveArrangeReference) =>
    arrange.previewAlignNodes(ids, { alignTo: 'left-horizontal', reference });

  it('is the box of the selection', () => {
    t.add.rect('a', { x: 10, y: 5 });
    t.add.rect('b', { x: 90, y: 40 });

    const [target, ...rest] = left(['a', 'b']).targets;

    expect(rest).toEqual([]);
    expect(target.type).toBe('selection');
    close(target.corners, corners(10, 5, 90, 45));
  });

  it('is the chosen node, also when nothing would move', () => {
    t.add.rect('a', { x: 10 });
    t.add.rect('b', { x: 10, y: 40, locked: true });

    const preview = left(['a', 'b'], { nodeId: 'b' });

    expect(preview.moves).toEqual([]);
    expect(preview.targets).toEqual([
      { type: 'node', nodeId: 'b', corners: corners(10, 40, 10, 10) },
    ]);
  });

  it('is the rectangle', () => {
    t.add.rect('a', { x: 40 });

    expect(left(['a'], { x: 1, y: 2, width: 3, height: 4 }).targets).toEqual([
      { type: 'rect', corners: corners(1, 2, 3, 4) },
    ]);
  });

  it('is each frame, once, with its rotation', () => {
    t.add.frame('f', { x: 100, y: 100 });
    t.add.frame('f2', { x: 400, rotation: 90 });
    t.add.rect('a', { x: 40 }, 'f');
    t.add.rect('a2', { x: 60 }, 'f');
    t.add.rect('b', { x: 50 }, 'f2');

    const { targets } = left(['a', 'a2', 'b'], 'parent');

    expect(targets.map(({ type, nodeId }) => [type, nodeId])).toEqual([
      ['frame', 'f'],
      ['frame', 'f2'],
    ]);
    close(targets[0].corners, corners(100, 100, 200, 100));
    close(targets[1].corners, [
      { x: 400, y: 0 },
      { x: 400, y: 200 },
      { x: 300, y: 200 },
      { x: 300, y: 0 },
    ]);
  });

  it('is repeated in each frame across frames', () => {
    t.add.frame('f', { x: 100, y: 100 });
    t.add.frame('f2', { x: 400 });
    t.add.rect('a', { x: 40, y: 10 }, 'f');
    t.add.rect('b', { x: 120, y: 30 }, 'f2');

    const { targets } = left(['a', 'b']);

    expect(targets.map(({ type, frameId }) => [type, frameId])).toEqual([
      ['selection', 'f'],
      ['selection', 'f2'],
    ]);
    close(targets[0].corners, corners(140, 110, 90, 30));
    close(targets[1].corners, corners(440, 10, 90, 30));
  });

  it('is the chosen node repeated in each frame across frames', () => {
    t.add.frame('f', { x: 100, y: 100 });
    t.add.frame('f2', { x: 400 });
    t.add.rect('a', { x: 40, y: 10 }, 'f');
    t.add.rect('b', { x: 120, y: 30 }, 'f2');

    const { targets } = left(['a', 'b'], { nodeId: 'b' });

    expect(targets.map(({ nodeId, frameId }) => [nodeId, frameId])).toEqual([
      ['b', 'f2'],
      ['b', 'f'],
    ]);
    close(targets[1].corners, corners(220, 130, 10, 10));
  });
});

describe('what a preview skips and refuses', () => {
  beforeEach(() => {
    t.add.rect('a', { x: 10 });
    t.add.rect('b', { x: 90 });
  });

  it('skips the same nodes as align, for the same reasons', () => {
    t.add.rect('locked', { locked: true });
    t.add.rect('hidden', { visible: false });
    t.add.rect('line', { nodeType: 'connector' });
    t.add.rect('held');
    t.locks.set('held', { user: { id: TEAMMATE } });

    const preview = expectPreviewMatchesAlign(
      ['a', 'b', 'missing', 'locked', 'hidden', 'line', 'held'],
      'left-horizontal'
    );

    expect(preview.skipped.map(({ reason }) => reason)).toEqual([
      'not-found',
      'locked',
      'hidden',
      'fixed-type',
      'held-by-user',
    ]);
  });

  it.each([
    ['busy', ['a', 'b'], undefined, () => t.busy.push('a')],
    ['not-enough-nodes', ['a'], undefined, () => {}],
    ['invalid-reference', ['a', 'b'], { nodeId: 'missing' }, () => {}],
    ['not-in-frame', ['a', 'b'], 'parent', () => {}],
    [
      'different-containers',
      ['a', 'inside'],
      undefined,
      () => {
        t.add.frame('f', { x: 100, y: 100 });
        t.add.rect('inside', {}, 'f');
      },
    ],
  ] as const)('refuses with %s', (reason, ids, reference, arrangeScene) => {
    arrangeScene();

    const preview = expectPreviewMatchesAlign(
      [...ids],
      'left-horizontal',
      reference
    );

    expect(preview).toEqual({ moves: [], targets: [], skipped: [], reason });
  });

  it('refuses a missing direction', () => {
    const preview = expectPreviewMatchesAlign(['a', 'b'], null as never);

    expect(preview.reason).toBe('no-direction');
  });
});

describe('a preview changes nothing', () => {
  beforeEach(() => {
    t.add.rect('a', { x: 10 });
    t.add.rect('b', { x: 90 });
  });

  it('writes nothing, adds no undo step and announces no arrange', () => {
    const updates = vi.fn();
    t.doc.on('update', updates);
    const undoSteps = t.store.canUndoStateStep();
    vi.mocked(t.weave.emitEvent).mockClear();

    arrange.previewAlignNodes(['a', 'b'], { alignTo: 'left-horizontal' });

    expect(updates).not.toHaveBeenCalled();
    expect(t.store.canUndoStateStep()).toBe(undoSteps);
    expect(t.node('b').x()).toBe(90);
    expect(t.weave.emitEvent).not.toHaveBeenCalledWith(
      'onNodesArranged',
      expect.anything()
    );
  });

  it('measures a change that is not drawn yet, as align does', () => {
    t.doc.transact(() => t.propsOf('a').set('x', 40), 'user-1');

    const { moves } = arrange.previewAlignNodes(['a', 'b'], {
      alignTo: 'left-horizontal',
    });

    close(moves[0].to, corners(40, 0, 10, 10));
  });
});
