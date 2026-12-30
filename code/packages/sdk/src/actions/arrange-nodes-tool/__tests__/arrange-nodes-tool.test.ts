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

import { WeaveArrangeNodesToolAction } from '../arrange-nodes-tool';
import { ARRANGE_NODES_TOOL_ACTION_NAME } from '../constants';
import { SELECTION_TOOL_ACTION_NAME } from '../../selection-tool/constants';
import { WeaveActionsManager } from '@/managers/actions';
import { setupArrange } from '@/managers/__tests__/arrange.test-helpers';

let t: ReturnType<typeof setupArrange>;
let action: WeaveArrangeNodesToolAction;
let selectionTool: ReturnType<typeof vi.fn>;

beforeEach(() => {
  t = setupArrange();
  action = new WeaveArrangeNodesToolAction();
  selectionTool = vi.fn();

  const handlers = {
    [ARRANGE_NODES_TOOL_ACTION_NAME]: action,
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

  t.add.rectangle('a', { width: 50, height: 40 });
  t.add.rectangle('b', { x: 200, y: 90, width: 50, height: 40 });
  t.select('a', 'b');
});

const trigger = (params?: unknown) =>
  t.weave.triggerAction(ARRANGE_NODES_TOOL_ACTION_NAME, params);

const at = () => [t.node('b').x(), t.node('b').y()];

describe('arrange nodes action', () => {
  it('arranges the selection and goes back to the selection tool', () => {
    trigger({ layout: 'grid' });

    expect(at()).toEqual([70, 0]);
    expect(selectionTool).toHaveBeenCalled();
  });

  it('passes the settings on', () => {
    trigger({
      layout: 'grid',
      columns: 1,
      gap: 5,
      triggerSelectionTool: false,
    });

    expect(at()).toEqual([0, 45]);
    expect(selectionTool).not.toHaveBeenCalled();
  });

  it('does nothing without a layout', () => {
    trigger();
    trigger({});

    expect(at()).toEqual([200, 90]);
  });

  it('tells whether the selection can be arranged', () => {
    expect(action.canArrangeSelectedNodes()).toBe(true);
    expect(action.canArrangeSelectedNodes({ reference: 'parent' })).toBe(false);

    t.select('a');

    expect(action.canArrangeSelectedNodes()).toBe(false);
  });
});
