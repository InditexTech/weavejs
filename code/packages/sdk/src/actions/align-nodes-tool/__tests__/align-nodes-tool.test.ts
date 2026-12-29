// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment jsdom

import 'vitest-canvas-mock';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';

// Break circular dependency: action.ts → @/weave → managers/async → @/index.node → index.common → zoom-out-tool → action.ts
vi.mock('@/weave', () => ({ Weave: class Weave {} }));
// Break circular dependency: nodes-selection → context-menu → nodes-selection
vi.mock('@/plugins/nodes-selection/nodes-selection', () => ({
  WeaveNodesSelectionPlugin: class WeaveNodesSelectionPlugin {},
}));

import { WeaveAlignNodesToolAction } from '../align-nodes-tool';
import {
  ALIGN_NODES_ALIGN_TO,
  ALIGN_NODES_TOOL_ACTION_NAME,
} from '../constants';
import type { WeaveAlignNodesToolActionTriggerParams } from '../types';
import { SELECTION_TOOL_ACTION_NAME } from '../../selection-tool/constants';
import { WeaveActionsManager } from '@/managers/actions';
import {
  setupArrange,
  TEAMMATE,
  USER,
} from '@/managers/__tests__/arrange.test-helpers';

let t: ReturnType<typeof setupArrange>;
let action: WeaveAlignNodesToolAction;
let selectionTool: { trigger: ReturnType<typeof vi.fn> };

beforeEach(() => {
  t = setupArrange();
  action = new WeaveAlignNodesToolAction();
  selectionTool = { trigger: vi.fn() };

  const handlers = {
    [ALIGN_NODES_TOOL_ACTION_NAME]: action,
    [SELECTION_TOOL_ACTION_NAME]: {
      ...selectionTool,
      setForceExecution: vi.fn(),
    },
  };
  Object.assign(t.weave, { getActionsHandlers: () => handlers });
  const actions = new WeaveActionsManager(t.weave);
  Object.assign(t.weave, {
    triggerAction: (name: string, params?: unknown) =>
      actions.triggerAction(name, params),
  });
  Object.assign(action, { instance: t.weave });
});

const align = (
  alignTo: WeaveAlignNodesToolActionTriggerParams['alignTo'] = ALIGN_NODES_ALIGN_TO.LEFT_HORIZONTAL
) => t.weave.triggerAction(ALIGN_NODES_TOOL_ACTION_NAME, { alignTo });

const xs = (...ids: string[]) => ids.map((id) => t.stored(id).x);

// the props of the document that change from now on
const written = () => {
  const changes: string[] = [];
  t.doc.getMap('weave').observeDeep((events) => {
    for (const event of events) {
      const owner = (event.target.parent as Y.Map<unknown>).get('key');
      for (const name of (event as Y.YMapEvent<unknown>).keysChanged) {
        changes.push(`${owner}.${name}`);
      }
    }
  });
  return changes;
};

const change = (id: string, name: string, value: unknown, origin = USER) =>
  t.doc.transact(() => t.propsOf(id).set(name, value), origin);

describe('WeaveAlignNodesToolAction', () => {
  it('is registered under its name', () => {
    expect(action.getName()).toBe(ALIGN_NODES_TOOL_ACTION_NAME);
  });

  it('cannot be triggered before it is bound to an instance', () => {
    expect(() => new WeaveAlignNodesToolAction().trigger(vi.fn())).toThrow(
      'Instance not defined'
    );
  });

  it('focuses the canvas and returns to the selection tool', () => {
    const focus = vi.spyOn(t.stage.container(), 'focus');

    align();

    expect(focus).toHaveBeenCalled();
    expect(t.stage.container().tabIndex).toBe(1);
    expect(selectionTool.trigger).toHaveBeenCalledTimes(1);
  });

  it('can stay away from the selection tool', () => {
    t.weave.triggerAction(ALIGN_NODES_TOOL_ACTION_NAME, {
      alignTo: ALIGN_NODES_ALIGN_TO.LEFT_HORIZONTAL,
      triggerSelectionTool: false,
    });

    expect(selectionTool.trigger).not.toHaveBeenCalled();
  });

  it.each([undefined, {}, { triggerSelectionTool: true }])(
    'moves nothing without a direction (%o)',
    (params) => {
      t.add.rect('a');
      t.add.rect('b', { x: 50, y: 50 });
      t.select('a', 'b');
      const changes = written();

      expect(() =>
        t.weave.triggerAction(ALIGN_NODES_TOOL_ACTION_NAME, params)
      ).not.toThrow();

      expect(changes).toEqual([]);
      expect(selectionTool.trigger).toHaveBeenCalledTimes(1);
    }
  );

  it('works without the selection plugin', () => {
    Object.assign(t.weave, { getPlugin: () => undefined });

    expect(() => align()).not.toThrow();
    expect(action.canAlignSelectedNodes()).toBe(false);
  });
});

describe('align the selection', () => {
  it.each([
    [ALIGN_NODES_ALIGN_TO.LEFT_HORIZONTAL, 'x', [10, 10, 10]],
    [ALIGN_NODES_ALIGN_TO.CENTER_HORIZONTAL, 'x', [125, 115, 105]],
    [ALIGN_NODES_ALIGN_TO.RIGHT_HORIZONTAL, 'x', [240, 220, 200]],
    [ALIGN_NODES_ALIGN_TO.TOP_VERTICAL, 'y', [0, 0, 0]],
    [ALIGN_NODES_ALIGN_TO.CENTER_VERTICAL, 'y', [65, 55, 35]],
    [ALIGN_NODES_ALIGN_TO.BOTTOM_VERTICAL, 'y', [130, 110, 70]],
  ] as const)('aligns %s', (alignTo, axis, positions) => {
    // x spans 10-30, 90-130 and 200-260, y spans 0-10, 50-80 and 70-140
    t.add.rect('a', { x: 10, y: 0, width: 20, height: 10 });
    t.add.rect('b', { x: 90, y: 50, width: 40, height: 30 });
    t.add.rect('c', { x: 200, y: 70, width: 60, height: 70 });
    t.select('a', 'b', 'c');
    const other = axis === 'x' ? 'y' : 'x';
    const untouched = ['a', 'b', 'c'].map((id) => t.stored(id)[other]);

    align(alignTo);

    expect(['a', 'b', 'c'].map((id) => t.stored(id)[axis])).toEqual(positions);
    expect(['a', 'b', 'c'].map((id) => t.node(id)[axis]())).toEqual(positions);
    expect(['a', 'b', 'c'].map((id) => t.stored(id)[other])).toEqual(untouched);
  });

  it('uses a change that is not drawn yet', () => {
    t.add.rect('a', { x: 100 });
    t.add.rect('b', { x: 200 });
    t.select('a', 'b');
    change('a', 'x', 500);
    expect(t.node('a').x()).toBe(100);

    align();

    expect(xs('a', 'b')).toEqual([200, 200]);
  });

  it('writes nothing and adds no undo step for aligned nodes', () => {
    t.add.rect('a', { x: 100 });
    t.add.rect('b', { x: 100, y: 50 });
    t.select('a', 'b');
    const changes = written();

    align();

    expect(changes).toEqual([]);
    expect(t.store.canUndoStateStep()).toBe(false);
  });
});

describe('nodes that stay in place', () => {
  beforeEach(() => {
    t.add.rect('fixed', { x: 0 });
    t.add.rect('a', { x: 100 });
    t.add.rect('b', { x: 200 });
  });

  it('leaves a locked node, which does not count for the edge', () => {
    t.node('fixed').setAttr('locked', true);
    t.select('fixed', 'a', 'b');

    align();

    expect(xs('fixed', 'a', 'b')).toEqual([0, 100, 100]);
  });

  it.each(['connector', 'measure', 'comment'])('leaves a %s', (nodeType) => {
    t.node('fixed').setAttr('nodeType', nodeType);
    t.select('a', 'b', 'fixed');

    align();

    expect(xs('fixed', 'a', 'b')).toEqual([0, 100, 100]);
  });

  it('leaves a node another user edits', () => {
    t.locks.set('fixed', { user: { id: TEAMMATE } });
    t.select('fixed', 'a', 'b');

    align();

    expect(xs('fixed', 'a', 'b')).toEqual([0, 100, 100]);
  });

  it('moves nothing when only one node may move', () => {
    t.node('fixed').setAttr('locked', true);
    t.select('fixed', 'b');

    align();

    expect(xs('fixed', 'b')).toEqual([0, 200]);
    expect(t.store.canUndoStateStep()).toBe(false);
  });
});

describe('frames and groups', () => {
  beforeEach(() => {
    t.add.rect('a', { x: 500 });
    t.add.rect('b', { x: 600 });
    t.add.frame('f', { x: 100, y: 100 });
    t.add.rect('inside', { x: 10 }, 'f');
    t.add.rect('inside2', { x: 40, y: 20 }, 'f');
  });

  it('moves a selected frame as one node and writes only its position', () => {
    t.select('f', 'inside', 'a');
    const changes = written();
    vi.mocked(t.weave.emitEvent).mockClear();

    align();

    expect(xs('f', 'a', 'inside')).toEqual([100, 100, 10]);
    expect(changes).toEqual(['a.x']);
    expect(
      vi
        .mocked(t.weave.emitEvent)
        .mock.calls.filter(([event]) => event === 'onNodeUpdated')
    ).toEqual([['onNodeUpdated', expect.objectContaining({ key: 'a' })]]);
  });

  it('writes nothing of the content of a frame it moves', () => {
    t.add.rect('left', { x: 0 });
    t.select('f', 'left');
    const changes = written();
    vi.mocked(t.weave.emitEvent).mockClear();

    align();

    expect(changes).toEqual(['f.x']);
    expect(
      vi
        .mocked(t.weave.emitEvent)
        .mock.calls.filter(([event]) => event === 'onNodeUpdated')
    ).toEqual([['onNodeUpdated', expect.objectContaining({ key: 'f' })]]);
  });

  it('moves nothing when the nodes are inside and outside a frame', () => {
    t.select('a', 'b', 'inside');

    align();

    expect(xs('a', 'b', 'inside')).toEqual([500, 600, 10]);
  });

  it('lines nodes of two frames up inside their frames', () => {
    t.add.frame('f2', { x: 400 });
    t.add.rect('elsewhere', { x: 90 }, 'f2');
    t.select('inside', 'elsewhere');

    align();

    expect(xs('inside', 'elsewhere')).toEqual([10, 10]);
  });

  it('aligns the nodes of a frame when an excluded node is elsewhere', () => {
    t.add.rect('line', { nodeType: 'connector' });
    t.select('inside', 'inside2', 'line');

    align();

    expect(xs('inside', 'inside2')).toEqual([10, 10]);
  });

  it('moves nothing when a selected frame holds a busy node', () => {
    t.busy.push('inside');
    t.select('f', 'a');

    align();

    expect(xs('f', 'a')).toEqual([100, 500]);
  });
});

describe('undo and writes', () => {
  beforeEach(() => {
    t.add.rect('a', { x: 100, fill: 'red' });
    t.add.rect('b', { x: 200 });
    t.add.rect('c', { x: 300 });
    t.select('a', 'b', 'c');
  });

  it('is one undo step, apart from the change before it', () => {
    change('a', 'fill', 'green');

    align();
    expect(xs('a', 'b', 'c')).toEqual([100, 100, 100]);
    t.store.undoStateStep();

    expect(xs('a', 'b', 'c')).toEqual([100, 200, 300]);
    expect(t.stored('a').fill).toBe('green');
  });

  it('is one undo step, apart from the change after it', () => {
    align();
    change('a', 'fill', 'green');

    t.store.undoStateStep();

    expect(t.stored('a').fill).toBeUndefined();
    expect(xs('a', 'b', 'c')).toEqual([100, 100, 100]);
  });

  it('keeps a change of a teammate that is not drawn yet', () => {
    change('b', 'fill', 'blue', TEAMMATE);
    const changes = written();

    align();

    expect(t.stored('b')).toMatchObject({ x: 100, fill: 'blue' });
    expect(changes).toEqual(['b.x', 'c.x']);
  });
});

describe('align to a reference', () => {
  it('passes it on', () => {
    t.add.rect('a', { x: 40 });
    t.select('a');

    t.weave.triggerAction(ALIGN_NODES_TOOL_ACTION_NAME, {
      alignTo: ALIGN_NODES_ALIGN_TO.LEFT_HORIZONTAL,
      reference: { x: 5, y: 0, width: 10, height: 10 },
    });

    expect(xs('a')).toEqual([5]);
  });
});

describe('align as a block', () => {
  beforeEach(() => {
    t.add.rect('a', { x: 40 });
    t.add.rect('b', { x: 90 });
    t.select('a', 'b');
  });

  it('passes it on', () => {
    t.weave.triggerAction(ALIGN_NODES_TOOL_ACTION_NAME, {
      alignTo: ALIGN_NODES_ALIGN_TO.LEFT_HORIZONTAL,
      reference: { x: 0, y: 0, width: 10, height: 10 },
      moveAs: 'block',
    });

    expect(xs('a', 'b')).toEqual([0, 50]);
  });

  it('is part of the check', () => {
    expect(action.canAlignSelectedNodes({ moveAs: 'block' })).toBe(false);
    expect(action.canAlignSelectedNodes({ moveAs: 'each' })).toBe(true);
  });
});

describe('canAlignSelectedNodes', () => {
  beforeEach(() => {
    t.add.rect('a');
    t.add.rect('locked', { locked: true });
    t.add.frame('f', { x: 100, y: 100 });
    t.add.rect('inside', {}, 'f');
    t.add.rect('inside2', {}, 'f');
  });

  it.each([
    ['nothing is selected', [], false],
    ['one node of the board is selected', ['a'], false],
    ['one node of a frame is selected', ['inside'], true],
    ['one locked node is selected', ['locked'], false],
    ['two nodes of one frame are selected', ['inside', 'inside2'], true],
    ['one of the two is locked', ['a', 'locked'], false],
    ['the nodes are in different containers', ['a', 'inside'], false],
  ])('when %s', (_, ids, expected) => {
    t.select(...ids);

    expect(action.canAlignSelectedNodes()).toBe(expected);
  });

  it('is true with a node in each of two frames', () => {
    t.add.frame('f2', { x: 400 });
    t.add.rect('elsewhere', {}, 'f2');
    t.select('inside', 'elsewhere');

    expect(action.canAlignSelectedNodes()).toBe(true);
  });

  it('checks the given reference', () => {
    t.select('inside');

    expect(action.canAlignSelectedNodes({ reference: 'selection' })).toBe(
      false
    );
    expect(action.canAlignSelectedNodes({ reference: 'parent' })).toBe(true);
  });

  it('is false when a selected node is busy', () => {
    t.busy.push('inside');
    t.select('a', 'f');

    expect(action.canAlignSelectedNodes()).toBe(false);
  });

  it('draws nothing', () => {
    t.select('a', 'f');
    change('a', 'x', 500);
    vi.mocked(t.weave.render).mockClear();

    action.canAlignSelectedNodes();

    expect(t.weave.render).not.toHaveBeenCalled();
  });
});
