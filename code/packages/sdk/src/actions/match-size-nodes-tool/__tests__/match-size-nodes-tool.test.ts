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

import { WeaveMatchSizeNodesToolAction } from '../match-size-nodes-tool';
import { MATCH_SIZE_NODES_TOOL_ACTION_NAME } from '../constants';
import { SELECTION_TOOL_ACTION_NAME } from '../../selection-tool/constants';
import { WeaveActionsManager } from '@/managers/actions';
import { setupArrange } from '@/managers/__tests__/arrange.test-helpers';

let t: ReturnType<typeof setupArrange>;
let action: WeaveMatchSizeNodesToolAction;
let selectionTool: ReturnType<typeof vi.fn>;

beforeEach(() => {
  t = setupArrange();
  action = new WeaveMatchSizeNodesToolAction();
  selectionTool = vi.fn();

  const handlers = {
    [MATCH_SIZE_NODES_TOOL_ACTION_NAME]: action,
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

  t.add.rectangle('a', { width: 100 });
  t.add.rectangle('b', { x: 200, width: 40 });
  t.select('a', 'b');
});

const trigger = (params?: unknown) =>
  t.weave.triggerAction(MATCH_SIZE_NODES_TOOL_ACTION_NAME, params);

const widths = () => ['a', 'b'].map((id) => t.node(id).width());

describe('match size nodes action', () => {
  it('matches the selection and goes back to the selection tool', () => {
    trigger({ dimension: 'width' });

    expect(widths()).toEqual([100, 100]);
    expect(selectionTool).toHaveBeenCalled();
  });

  it('passes the target on', () => {
    trigger({
      dimension: 'width',
      to: 'smallest',
      triggerSelectionTool: false,
    });

    expect(widths()).toEqual([40, 40]);
    expect(selectionTool).not.toHaveBeenCalled();
  });

  it('does nothing without a dimension', () => {
    trigger();
    trigger({});

    expect(widths()).toEqual([100, 40]);
  });

  it('tells whether the selection can be matched', () => {
    expect(action.canMatchSizeSelectedNodes()).toBe(true);

    t.select('a');

    expect(action.canMatchSizeSelectedNodes()).toBe(false);
    expect(action.canMatchSizeSelectedNodes({ to: { width: 9 } })).toBe(true);
  });
});
