// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  handlers: null as null | Record<string, (...args: never[]) => unknown>,
  activate: vi.fn(),
  deactivate: vi.fn(),
  createAt: vi.fn(),
}));

vi.mock('@/weave', () => ({ Weave: class Weave {} }));
vi.mock('konva', () => ({
  default: {
    Layer: class {
      add() {}
      batchDraw() {}
      moveToTop() {}
      destroy() {}
    },
    Shape: class {},
  },
}));
vi.mock('../gestures', () => ({
  attachRulerGestures: (
    _: unknown,
    __: unknown,
    handlers: Record<string, (...args: never[]) => unknown>
  ) => {
    mocks.handlers = handlers;
  },
}));
vi.mock('../guides', () => ({
  GUIDE_NODE_NAME: 'custom-snap-guide',
  WeaveStageRulersGuides: class {
    isAvailable = () => true;
    activate = mocks.activate;
    deactivate = mocks.deactivate;
    createAt = mocks.createAt;
  },
}));

import { WeaveStageRulersPlugin } from '../stage-rulers';

const setup = () => {
  let activeAction = 'selectionTool';
  let pointer = { x: 0, y: 0 };
  const stage = {
    on: () => {},
    add: () => {},
    getLayers: () => [],
    container: () => document.createElement('div'),
    width: () => 800,
    height: () => 600,
    getAttr: () => 1,
    setPointersPositions: (event: { clientX: number; clientY: number }) => {
      pointer = { x: event.clientX, y: event.clientY };
    },
    getPointerPosition: () => pointer,
    getRelativePointerPosition: () => ({
      x: pointer.x * 2,
      y: pointer.y * 2,
    }),
  };
  const instance = {
    getStage: () => stage,
    isServerSide: () => false,
    getEventsController: () => new AbortController(),
    addEventListener: () => {},
    getActiveAction: () => activeAction,
    getChildLogger: () => ({ warn: () => {}, debug: () => {} }),
  };

  const plugin = new WeaveStageRulersPlugin({
    config: { enabled: true, style: { inset: { left: 100, top: 50 } } },
  });
  plugin.register(instance as never);
  plugin.onInit();

  const at = (name: 'rulerAt' | 'isOutside', x: number, y: number) =>
    (mocks.handlers![name] as (event: unknown) => unknown)({
      clientX: x,
      clientY: y,
    });

  return {
    plugin,
    at,
    call: (name: string, ...args: unknown[]) =>
      (mocks.handlers![name] as (...a: unknown[]) => unknown)(...args),
    setAction: (name: string) => {
      activeAction = name;
    },
  };
};

beforeEach(() => vi.clearAllMocks());

describe('WeaveStageRulersPlugin guide features', () => {
  it.each([
    [300, 60, 'x'],
    [110, 300, 'y'],
    [110, 60, 'corner'],
    [300, 300, null],
    [50, 300, null],
    [300, 20, null],
  ])('finds the ruler at %i,%i with an inset: %s', (x, y, area) => {
    expect(setup().at('rulerAt', x, y)).toBe(area);
  });

  it('knows when the pointer left the canvas', () => {
    const { at } = setup();

    expect(at('isOutside', 400, 300)).toBe(false);
    expect(at('isOutside', 900, 300)).toBe(true);
  });

  it('leaves the rulers to the move tool and takes no gesture while disabled', () => {
    const { plugin, call, setAction } = setup();
    expect(call('isActive')).toBe(true);

    setAction('moveTool');
    expect(call('isActive')).toBe(false);

    setAction('selectionTool');
    plugin.disable();
    expect(call('isActive')).toBe(false);
  });

  it('creates a guide at the canvas position of a click', () => {
    const { call } = setup();
    call('onClick', 'x', { clientX: 300, clientY: 60 });

    expect(mocks.createAt).toHaveBeenCalledWith('x', 600);
  });

  it('activates the guides with the rulers and deactivates them once', () => {
    const { plugin } = setup();
    expect(mocks.activate).toHaveBeenCalledTimes(1);

    plugin.disable();
    plugin.disable();
    expect(mocks.deactivate).toHaveBeenCalledTimes(1);

    plugin.enable();
    expect(mocks.activate).toHaveBeenCalledTimes(2);
  });
});
