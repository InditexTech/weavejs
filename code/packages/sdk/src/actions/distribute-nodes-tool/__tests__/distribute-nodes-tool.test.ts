// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment jsdom

import 'vitest-canvas-mock';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// Break circular dependency: action.ts → @/weave → managers/async → @/index.node → index.common → zoom-out-tool → action.ts
vi.mock('@/weave', () => ({ Weave: class Weave {} }));
// Break circular dependency: nodes-selection → context-menu → nodes-selection
vi.mock('@/plugins/nodes-selection/nodes-selection', () => ({
  WeaveNodesSelectionPlugin: class WeaveNodesSelectionPlugin {},
}));

import { WeaveDistributeNodesToolAction } from '../distribute-nodes-tool';
import { DISTRIBUTE_NODES_TOOL_ACTION_NAME } from '../constants';
import { SELECTION_TOOL_ACTION_NAME } from '../../selection-tool/constants';
import { WeaveActionsManager } from '@/managers/actions';
import { setupArrange } from '@/managers/__tests__/arrange.test-helpers';

let t: ReturnType<typeof setupArrange>;
let action: WeaveDistributeNodesToolAction;
let selectionTool: ReturnType<typeof vi.fn>;

beforeEach(() => {
  t = setupArrange();
  action = new WeaveDistributeNodesToolAction();
  selectionTool = vi.fn();

  const handlers = {
    [DISTRIBUTE_NODES_TOOL_ACTION_NAME]: action,
    [SELECTION_TOOL_ACTION_NAME]: {
      trigger: selectionTool,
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

  t.add.rect('a', { x: 0 });
  t.add.rect('b', { x: 20 });
  t.add.rect('c', { x: 100 });
  t.select('a', 'b', 'c');
});

const trigger = (params?: unknown) =>
  t.weave.triggerAction(DISTRIBUTE_NODES_TOOL_ACTION_NAME, params);

const xs = () => ['a', 'b', 'c'].map((id) => t.stored(id).x);

describe('distribute nodes action', () => {
  it('distributes the selection and goes back to the selection tool', () => {
    trigger({ axis: 'horizontal' });

    expect(xs()).toEqual([0, 50, 100]);
    expect(selectionTool).toHaveBeenCalled();
  });

  it('passes the gap on', () => {
    trigger({ axis: 'horizontal', gap: 2, triggerSelectionTool: false });

    expect(xs()).toEqual([0, 12, 24]);
    expect(selectionTool).not.toHaveBeenCalled();
  });

  it('does nothing without an axis', () => {
    trigger();
    trigger({});

    expect(xs()).toEqual([0, 20, 100]);
  });

  it('tells whether the selection can be distributed', () => {
    expect(action.canDistributeSelectedNodes()).toBe(true);

    t.select('a', 'b');

    expect(action.canDistributeSelectedNodes()).toBe(false);
    expect(action.canDistributeSelectedNodes({ gap: 8 })).toBe(true);
  });
});
