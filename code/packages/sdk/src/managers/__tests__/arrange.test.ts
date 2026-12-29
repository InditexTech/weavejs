// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment jsdom

import 'vitest-canvas-mock';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WeaveArrangeManager } from '../arrange';
import { setupArrange, TEAMMATE, USER } from './arrange.test-helpers';

vi.mock('@/weave', () => ({ Weave: class MockWeave {} }));

let t: ReturnType<typeof setupArrange>;
let arrange: WeaveArrangeManager;

beforeEach(() => {
  t = setupArrange();
  arrange = new WeaveArrangeManager(t.weave);
});

const unitsOf = (nodes: Parameters<typeof arrange.plan>[0]) => {
  const plan = arrange.plan(nodes, 'selection');
  return plan.reason ? null : plan.units;
};

const units = (...ids: string[]) =>
  unitsOf(t.select(...ids))?.map((node) => node.getAttrs().id) ?? null;

describe('the nodes an arrange operation works on', () => {
  beforeEach(() => {
    t.add.rect('a');
    t.add.rect('b', { x: 50 });
    t.add.frame('f', { x: 100, y: 100 });
    t.add.rect('inside', { x: 10 }, 'f');
    t.add.rect('inside2', { x: 40 }, 'f');
  });

  it('takes the real frame for its selection area', () => {
    expect(units('f', 'a')).toEqual(['f', 'a']);
  });

  it('counts a node selected twice once', () => {
    expect(units('a', 'a')).toBeNull();
  });

  it('ignores a selected node that is not on the canvas any more', () => {
    const gone = t.add.rect('gone');
    gone.remove();

    expect(unitsOf([t.node('a'), t.node('b'), gone])?.length).toBe(2);
  });

  it('leaves out a node whose frame is selected', () => {
    // before the parent check, so the child does not block the others
    expect(units('f', 'inside', 'a')).toEqual(['f', 'a']);
  });

  it('leaves out a node whose group is selected', () => {
    t.add.group('g');
    t.add.rect('grouped', {}, 'g');

    expect(units('grouped', 'g', 'a')).toEqual(['g', 'a']);
  });

  it.each(['connector', 'measure', 'comment'])(
    'leaves out a %s',
    (nodeType) => {
      t.add.rect('fixed', { nodeType });

      expect(units('a', 'b', 'fixed')).toEqual(['a', 'b']);
    }
  );

  it('leaves out an excluded node before the parent check', () => {
    t.add.rect('line', { nodeType: 'connector' });

    expect(units('inside', 'inside2', 'line')).toEqual(['inside', 'inside2']);
  });

  it('leaves out a locked node', () => {
    t.add.rect('fixed', { locked: true });

    expect(units('a', 'b', 'fixed')).toEqual(['a', 'b']);
  });

  it('leaves out a hidden node', () => {
    t.add.rect('fixed', { visible: false });

    expect(units('a', 'b', 'fixed')).toEqual(['a', 'b']);
  });

  it('leaves out a node whose container is hidden', () => {
    t.add.group('g', { visible: false });
    t.add.rect('grouped', {}, 'g');
    t.add.rect('grouped2', {}, 'g');

    expect(units('grouped', 'grouped2')).toBeNull();
  });

  it.each([
    ['node', 'a'],
    ['container', 'f'],
    ['content', 'inside'],
  ])('leaves out a node when another user holds its %s', (_, held) => {
    t.add.rect('inside3', {}, 'f');
    t.locks.set(held, { user: { id: TEAMMATE } });

    if (held === 'a') {
      expect(units('a', 'b')).toBeNull();
    } else if (held === 'f') {
      expect(units('inside', 'inside2')).toBeNull();
    } else {
      expect(units('f', 'a')).toBeNull();
      expect(units('f', 'a', 'b')).toEqual(['a', 'b']);
    }
  });

  it('keeps the nodes the current user holds', () => {
    t.locks.set('a', { user: { id: USER } });

    expect(units('a', 'b')).toEqual(['a', 'b']);
  });

  it.each([
    ['a selected node is busy', 'a'],
    ['a selected frame holds a busy node', 'inside'],
    ['the frame of a selected node is busy', 'f'],
  ])('moves nothing when %s', (_, id) => {
    t.busy.push(id);

    const selection =
      id === 'f' ? units('inside', 'inside2') : units('a', 'b', 'f');

    expect(selection).toBeNull();
  });

  it('refuses nodes in different containers', () => {
    expect(units('a', 'b', 'inside')).toBeNull();
  });

  it('compares nodes of two frames inside their frames', () => {
    t.add.frame('f2', { x: 400 });
    t.add.rect('elsewhere', {}, 'f2');

    expect(arrange.plan(t.select('inside', 'elsewhere')).inFrames).toBe(true);
  });

  it('needs two nodes that may move', () => {
    t.add.rect('fixed', { locked: true });

    expect(units()).toBeNull();
    expect(units('a')).toBeNull();
    expect(units('a', 'fixed')).toBeNull();
  });
});

describe('align', () => {
  it('lines up shapes on screen inside a rotated and scaled group', () => {
    t.add.group('g', {
      x: 300,
      y: 200,
      rotation: 30,
      scaleX: 2,
      scaleY: 3,
    });
    t.add.rect('a', { x: 0, y: 0, width: 20 }, 'g');
    t.add.rect('b', { x: 40, y: 30 }, 'g');
    t.select('a', 'b');
    const before = { a: t.box('a'), b: t.box('b') };

    arrange.align(t.select('a', 'b'), { alignTo: 'left-horizontal' });

    const left = Math.min(before.a.x, before.b.x);
    for (const id of ['a', 'b'] as const) {
      expect(t.box(id).x).toBeCloseTo(left);
      expect(t.box(id).y).toBeCloseTo(before[id].y);
      expect(t.stored(id)).toMatchObject({
        x: t.node(id).x(),
        y: t.node(id).y(),
      });
    }
  });

  it('measures a rectangle without its stroke and a sticky note without its shadow', () => {
    t.add.rectangle('r', { x: 100, strokeWidth: 20, stroke: '#000' });
    t.add.stickyNote('s', { x: 300, y: 200 });

    arrange.align(t.select('r', 's'), { alignTo: 'left-horizontal' });

    expect(t.node('s').x()).toBeCloseTo(100);
    expect(t.node('r').x()).toBeCloseTo(100);
  });

  it('measures a frame without its title or its border', () => {
    t.add.frame('f', { x: 0, y: 200 });
    t.add.rectangle('r', { x: 400, y: 500 });

    arrange.align(t.select('f', 'r'), { alignTo: 'top-vertical' });

    expect(t.node('r').y()).toBeCloseTo(200);
    expect(t.node('f').y()).toBeCloseTo(200);
  });

  it('aligns a node that offers no snap points by its box', () => {
    const custom = t.add.rect('custom', { x: 100, strokeWidth: 8 });
    custom.getSnapPoints = () => [];
    t.add.rect('other', { x: 30, y: 50 });

    arrange.align(t.select('custom', 'other'), { alignTo: 'left-horizontal' });

    expect(t.stored('custom').x).toBeCloseTo(30);
    expect(t.stored('other').x).toBe(30);
  });

  it('measures a freehand stroke by its visible ink', () => {
    t.add.stroke('s', { x: 100 });
    t.add.rectangle('r', { x: 40, y: 200 });
    // the round cap reaches left of the first point
    const ink = t.node('s').getClientRect({ relativeTo: t.stage });
    expect(ink.x).toBeLessThan(99);

    arrange.align(t.select('s', 'r'), { alignTo: 'left-horizontal' });

    expect(t.node('s').x()).toBeCloseTo(100 - (ink.x - 40));
    expect(t.node('r').x()).toBeCloseTo(40);
  });
});
