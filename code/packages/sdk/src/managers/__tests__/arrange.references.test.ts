// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment jsdom

import 'vitest-canvas-mock';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WeaveArrangeManager, type WeaveArrangeReference } from '../arrange';
import { setupArrange, TEAMMATE } from './arrange.test-helpers';

vi.mock('@/weave', () => ({ Weave: class MockWeave {} }));

let t: ReturnType<typeof setupArrange>;
let arrange: WeaveArrangeManager;

beforeEach(() => {
  t = setupArrange();
  arrange = new WeaveArrangeManager(t.weave);
});

const align = (
  ids: string[],
  reference?: WeaveArrangeReference,
  alignTo = 'left-horizontal' as Parameters<typeof arrange.align>[1]['alignTo']
) => arrange.alignNodes(ids, { alignTo, reference });

const xs = (...ids: string[]) => ids.map((id) => t.stored(id).x);
const ys = (...ids: string[]) => ids.map((id) => t.stored(id).y);

describe('align to a rectangle', () => {
  const rect = { x: 0, y: 0, width: 300, height: 200 };

  beforeEach(() => {
    t.add.rect('a', { x: 40 });
    t.add.rect('b', { x: 90, y: 50 });
  });

  it('brings each node to it', () => {
    align(['a', 'b'], rect);

    expect(xs('a', 'b')).toEqual([0, 0]);
  });

  it('works with one node', () => {
    align(['a'], rect, 'right-horizontal');

    expect(xs('a')).toEqual([290]);
  });

  it('reads it in board coordinates inside a group', () => {
    t.add.group('g', { x: 500, scaleX: 2 });
    t.add.rect('grouped', { x: 30 }, 'g');

    align(['grouped'], rect);

    expect(t.box('grouped').x).toBeCloseTo(0);
  });

  it('refuses one that is not a rectangle', () => {
    const result = align(['a', 'b'], { ...rect, width: NaN });

    expect(result.reason).toBe('invalid-reference');
    expect(xs('a', 'b')).toEqual([40, 90]);
  });

  it('refuses nodes of two frames', () => {
    t.add.frame('f', { x: 100, y: 100 });
    t.add.frame('f2', { x: 400 });
    t.add.rect('c', {}, 'f');
    t.add.rect('d', {}, 'f2');

    expect(align(['c', 'd'], rect).reason).toBe('different-containers');
  });

  it('refuses a reference it does not know', () => {
    expect(align(['a', 'b'], 'other' as never).reason).toBe(
      'invalid-reference'
    );
  });
});

describe('align to the frame of each node', () => {
  beforeEach(() => {
    t.add.frame('f', { x: 100, y: 100 });
    t.add.frame('f2', { x: 400, frameWidth: 300 });
    t.add.rect('a', { x: 30, y: 20 }, 'f');
    t.add.rect('b', { x: 50, y: 40 }, 'f2');
  });

  it('brings each one to the edge of its own frame', () => {
    align(['a', 'b'], 'parent', 'right-horizontal');

    expect(xs('a', 'b')).toEqual([190, 290]);
  });

  it('is the default for one node selected in a frame', () => {
    align(['a'], undefined, 'center-horizontal');

    expect(xs('a')).toEqual([95]);
  });

  it('does not apply to one node with the selection as reference', () => {
    expect(align(['a'], 'selection').reason).toBe('not-enough-nodes');
    expect(xs('a')).toEqual([30]);
  });

  it('does not apply when the other selected node is locked', () => {
    t.add.rect('locked', { x: 70, locked: true }, 'f');

    expect(align(['a', 'locked']).reason).toBe('not-enough-nodes');
    expect(xs('a')).toEqual([30]);
  });

  it('refuses a node that is not in a frame', () => {
    t.add.rect('free', { x: 7 });

    expect(align(['a', 'free'], 'parent').reason).toBe('not-in-frame');
    expect(align(['free'], 'parent').reason).toBe('not-in-frame');
    expect(align(['free']).reason).toBe('not-enough-nodes');
    expect(xs('a', 'free')).toEqual([30, 7]);
  });

  it('refuses a node in a group inside a frame', () => {
    t.add.group('g', {}, 'f');
    t.add.rect('grouped', {}, 'g');

    expect(align(['grouped'], 'parent').reason).toBe('not-in-frame');
  });
});

describe('align across frames', () => {
  beforeEach(() => {
    t.add.frame('f', { x: 100, y: 100 });
    t.add.frame('f2', { x: 600, y: 300, rotation: 30, scaleX: 2 });
    t.add.frame('f3', { y: 400, frameWidth: 400 });
    t.add.rect('a', { x: 40, y: 10 }, 'f');
    t.add.rect('b', { x: 120, y: 30 }, 'f2');
    t.add.rect('c', { x: 80, y: 50 }, 'f3');
  });

  it('gives the nodes the same position inside their frames', () => {
    align(['a', 'b']);

    expect(xs('a', 'b')).toEqual([40, 40]);
    expect(ys('a', 'b')).toEqual([10, 30]);
  });

  it('counts right edges from the left of each frame', () => {
    align(['a', 'c'], 'selection', 'right-horizontal');

    expect(xs('a', 'c')).toEqual([80, 80]);
  });

  it('takes the position of a chosen node', () => {
    const result = align(['a', 'b', 'c'], { nodeId: 'b' }, 'top-vertical');

    expect(ys('a', 'b', 'c')).toEqual([30, 30, 30]);
    expect(result.moved).toEqual(['a', 'c']);
  });

  it('is one undo step', () => {
    align(['a', 'b', 'c']);

    t.store.undoStateStep();

    expect(xs('a', 'b', 'c')).toEqual([40, 120, 80]);
  });

  it('refuses a node in a group of a frame', () => {
    t.add.group('g', {}, 'f');
    t.add.rect('grouped', {}, 'g');

    expect(align(['grouped', 'b']).reason).toBe('different-containers');
  });
});

describe('align to a chosen node', () => {
  beforeEach(() => {
    t.add.rect('a', { x: 10 });
    t.add.rect('b', { x: 90, locked: true });
    t.add.rect('c', { x: 200 });
  });

  it('moves the others to it and leaves a locked one where it is', () => {
    const result = align(['a', 'b', 'c'], { nodeId: 'b' });

    expect(xs('a', 'b', 'c')).toEqual([90, 90, 90]);
    expect(result).toEqual({ moved: ['a', 'c'], skipped: [] });
  });

  it('can be a node another user holds', () => {
    t.locks.set('c', { user: { id: TEAMMATE } });

    align(['a', 'c'], { nodeId: 'c' });

    expect(xs('a')).toEqual([200]);
  });

  it.each([
    ['not one of the nodes', { nodeId: 'missing' }, {}],
    ['hidden', { nodeId: 'd' }, { visible: false }],
    ['a connector', { nodeId: 'd' }, { nodeType: 'connector' }],
  ])('moves nothing when it is %s', (_, reference, attrs) => {
    t.add.rect('d', { x: 300, ...attrs });

    expect(align(['a', 'c', 'd'], reference).reason).toBe('invalid-reference');
    expect(xs('a', 'c')).toEqual([10, 200]);
  });

  it('needs another node that may move', () => {
    expect(align(['b'], { nodeId: 'b' }).reason).toBe('not-enough-nodes');
  });

  it('refuses an anchor in another container', () => {
    t.add.frame('f', { x: 100, y: 100 });
    t.add.rect('inside', {}, 'f');

    expect(align(['a', 'inside'], { nodeId: 'inside' }).reason).toBe(
      'different-containers'
    );
  });
});

describe('the result and the event', () => {
  beforeEach(() => {
    t.add.rect('a', { x: 10 });
    t.add.rect('b', { x: 90 });
  });

  it('reports what was skipped and why', () => {
    t.add.rect('locked', { locked: true });
    t.add.rect('hidden', { visible: false });
    t.add.rect('line', { nodeType: 'connector' });
    t.add.rect('held');
    t.locks.set('held', { user: { id: TEAMMATE } });

    const result = align([
      'a',
      'b',
      'missing',
      'mainLayer-nope',
      'locked',
      'hidden',
      'line',
      'held',
    ]);

    expect(result).toEqual({
      moved: ['b'],
      skipped: [
        { id: 'missing', reason: 'not-found' },
        { id: 'mainLayer-nope', reason: 'not-found' },
        { id: 'locked', reason: 'locked' },
        { id: 'hidden', reason: 'hidden' },
        { id: 'line', reason: 'fixed-type' },
        { id: 'held', reason: 'held-by-user' },
      ],
    });
  });

  it('works without a selection plugin', () => {
    Object.assign(t.weave, { getPlugin: () => undefined });

    expect(align(['a', 'b']).moved).toEqual(['b']);
  });

  it.each([
    ['nodes move', ['a', 'b'], { moved: ['b'], skipped: [] }],
    [
      'it is refused',
      ['a'],
      { moved: [], skipped: [], reason: 'not-enough-nodes' },
    ],
  ])('is announced once when %s', (_, ids, result) => {
    vi.mocked(t.weave.emitEvent).mockClear();

    align(ids);

    const events = vi
      .mocked(t.weave.emitEvent)
      .mock.calls.filter(([name]) => name === 'onNodesArranged');
    expect(events).toEqual([
      ['onNodesArranged', { operation: 'align', ...result }],
    ]);
  });

  it('refuses a missing direction', () => {
    expect(align(['a', 'b'], undefined, null as never).reason).toBe(
      'no-direction'
    );
  });

  it('refuses a busy node', () => {
    t.busy.push('a');

    expect(align(['a', 'b']).reason).toBe('busy');
  });

  it('can be asked beforehand without writing', () => {
    expect(arrange.canAlignNodes(['a', 'b'])).toEqual({ ok: true });
    expect(arrange.canAlignNodes(['a'])).toEqual({
      ok: false,
      reason: 'not-enough-nodes',
    });
    expect(xs('a', 'b')).toEqual([10, 90]);
  });
});
