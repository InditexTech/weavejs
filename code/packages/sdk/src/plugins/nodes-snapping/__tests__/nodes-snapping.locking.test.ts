// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment jsdom

import { describe, it, expect, vi } from 'vitest';
import Konva from 'konva';
import * as Y from 'yjs';

vi.mock('@/weave', () => ({ Weave: class Weave {} }));
import { WeaveNodesSnappingCustomGuides } from '../nodes-snapping.custom-guides';
import { WeaveNodesSnappingPlugin } from '../nodes-snapping';
import {
  DEFAULT_SNAPPING_MANAGER_CONFIG,
  GUIDE_KIND,
  GUIDE_ORIENTATION,
} from '../constants';
import type { Guide } from '../types';

const guide: Guide = {
  guideId: 'g1',
  orientation: GUIDE_ORIENTATION.VERTICAL,
  value: 100,
  kind: GUIDE_KIND.CUSTOM,
  containerId: 'mainLayer',
  persist: true,
};

const staticGuide: Guide = {
  ...guide,
  guideId: 's1',
  value: 300,
  kind: GUIDE_KIND.STATIC,
  persist: false,
};

const setup = () => {
  const stage = new Konva.Stage({
    container: document.createElement('div'),
    width: 800,
    height: 600,
  });
  const layer = new Konva.Layer();
  stage.add(layer);
  const doc = new Y.Doc();
  const emitEvent = vi.fn();
  const events_ = new AbortController();
  const active: { action?: string } = {};
  const instance = {
    getStage: () => stage,
    getMainLayer: () => ({ id: () => 'mainLayer' }),
    getPlugin: () => undefined,
    getActiveAction: () => active.action,
    emitEvent,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    getEventsController: () => events_,
    getStore: () => ({
      getDocument: () => doc,
      getState: () => ({ weave: {} }),
    }),
    stateTransactional: (fn: () => void) => doc.transact(fn),
  };
  const manager = new WeaveNodesSnappingCustomGuides(instance as never, layer, {
    ...DEFAULT_SNAPPING_MANAGER_CONFIG,
    persistence: { enabled: true },
    getStaticGuides: () => [staticGuide],
  });
  manager.saveCustomGuide({ ...guide });
  manager.setCustomGuidesVisible('mainLayer', true);
  const writes = vi.fn();
  doc.on('update', writes);

  const line = (id = 'g1') => layer.findOne<Konva.Line>(`#${id}`)!;
  const events = (name: string) =>
    emitEvent.mock.calls.filter(([n]) => n === name).map(([, p]) => p);

  const pointer = vi.spyOn(stage, 'getRelativePointerPosition');

  return {
    manager,
    line,
    events,
    writes,
    stage,
    layer,
    pointer,
    active,
    instanceEvents: events_,
  };
};

describe('lock of the custom guides', () => {
  it('is off by default', () => {
    const { manager, line } = setup();

    expect(manager.areCustomGuidesLocked()).toBe(false);
    expect(line().listening()).toBe(true);
    expect(line().draggable()).toBe(true);
  });

  it('makes the lines ignore the pointer, and unlocking restores them', () => {
    const { manager, line } = setup();

    manager.setCustomGuidesLocked(true);

    expect(line().listening()).toBe(false);
    expect(line().draggable()).toBe(false);

    manager.setCustomGuidesLocked(false);

    expect(line().listening()).toBe(true);
    expect(line().draggable()).toBe(true);
  });

  it('leaves static guides as they are', () => {
    const { manager, line } = setup();
    const look = () => ({
      points: line('s1').points(),
      stroke: line('s1').stroke(),
      listening: line('s1').listening(),
      draggable: line('s1').draggable(),
    });
    const before = look();

    manager.setCustomGuidesLocked(true);

    expect(look()).toEqual(before);
  });

  it('locks a guide added afterwards', () => {
    const { manager, line } = setup();
    manager.setCustomGuidesLocked(true);

    manager.saveCustomGuide({ ...guide, guideId: 'g2' });
    manager.renderAllVisibleCustomGuides();

    expect(line('g2').listening()).toBe(false);
    expect(line('g2').draggable()).toBe(false);
  });

  it('reports only changes', () => {
    const { manager, events } = setup();

    manager.setCustomGuidesLocked(false);
    manager.setCustomGuidesLocked(true);
    manager.setCustomGuidesLocked(true);
    manager.setCustomGuidesLocked(false);

    expect(events('snappingManager:onCustomGuidesLockedChange')).toEqual([
      { locked: true },
      { locked: false },
    ]);
  });

  it('clears the selection and ignores new ones', () => {
    const { manager, events } = setup();
    manager.selectGuide(guide);

    manager.setCustomGuidesLocked(true);

    expect(manager.getSelectedGuide()).toBeNull();
    expect(
      events('snappingManager:onCustomGuideSelectedChange').at(-1)
    ).toEqual({ selectedGuide: null });

    manager.selectGuide(guide);

    expect(manager.getSelectedGuide()).toBeNull();
  });

  it('writes nothing, and keeps applying calls from the application', () => {
    const { manager, writes } = setup();

    manager.setCustomGuidesLocked(true);
    expect(writes).not.toHaveBeenCalled();

    manager.editCustomGuide({ ...guide, value: 150 });
    expect(manager.getAllCustomGuides()['mainLayer'][0].value).toBe(150);

    manager.deleteGuide(guide);
    expect(manager.getAllCustomGuides()['mainLayer']).toBeUndefined();
    expect(writes).toHaveBeenCalledTimes(2);
  });
});

describe('lock set on the plugin', () => {
  it('is kept before the plugin is registered', () => {
    const plugin = new WeaveNodesSnappingPlugin({ config: {} });

    expect(plugin.areCustomGuidesLocked()).toBe(false);
    plugin.setCustomGuidesLocked(true);

    expect(plugin.areCustomGuidesLocked()).toBe(true);
  });

  it('is shared with every guides manager it creates', () => {
    const stage = new Konva.Stage({
      container: document.createElement('div'),
      width: 100,
      height: 100,
    });
    const instance = {
      getStage: () => stage,
      getMainLayer: () => undefined,
      getPlugin: () => undefined,
      getMetadata: () => ({}),
      emitEvent: vi.fn(),
      addEventListener: vi.fn(),
      getEventsController: () => new AbortController(),
      getChildLogger: () => ({ debug: vi.fn() }),
      getHooks: () => ({ hook: vi.fn(), removeHook: vi.fn() }),
    };
    const plugin = new WeaveNodesSnappingPlugin({ config: {} });
    plugin.setCustomGuidesLocked(true);
    plugin.register(instance as never);

    plugin.onInit();
    expect(plugin.getGuidesManager().areCustomGuidesLocked()).toBe(true);

    plugin.getGuidesManager().setCustomGuidesLocked(false);
    expect(plugin.areCustomGuidesLocked()).toBe(false);

    // as after switching rooms
    plugin.setCustomGuidesLocked(true);
    plugin.onInit();
    expect(plugin.getGuidesManager().areCustomGuidesLocked()).toBe(true);
  });
});

type Board = ReturnType<typeof setup>;

const windowEvent = (type: string, init: Record<string, unknown> = {}) => {
  const event = new MouseEvent(type, init);
  Object.assign(event, { pointerId: init.pointerId ?? 1 });
  window.dispatchEvent(event);
};

const press = (
  { stage, pointer }: Board,
  evt: Record<string, unknown> = {},
  target: Konva.Node = stage,
  at = { x: 100, y: 300 }
) => {
  pointer.mockReturnValue(at);
  stage.fire('pointerdown', {
    target,
    evt: {
      button: 0,
      isPrimary: true,
      pointerId: 1,
      pointerType: 'mouse',
      clientX: at.x,
      clientY: at.y,
      ...evt,
    },
  });
};

const hover = (
  { stage, pointer }: Board,
  x: number,
  evt: Record<string, unknown> = {}
) => {
  pointer.mockReturnValue({ x, y: 300 });
  stage.fire('pointermove', {
    evt: { pointerType: 'mouse', buttons: 0, ...evt },
  });
};

const attempts = ({ events }: Board) =>
  events('snappingManager:onLockedGuideDragAttempt');

const move = (clientX: number, pointerId = 1) =>
  windowEvent('pointermove', { clientX, clientY: 300, pointerId });

const locked = () => {
  const board = setup();
  board.manager.setCustomGuidesLocked(true);
  return board;
};

describe('drag attempt of a locked guide', () => {
  it('is reported once, past the threshold', () => {
    const board = locked();

    press(board);
    move(103);
    expect(attempts(board)).toEqual([]);

    move(120, 2);
    expect(attempts(board)).toEqual([]);

    move(120);
    move(140);

    expect(attempts(board)).toEqual([
      {
        guideId: 'g1',
        containerId: 'mainLayer',
        position: { x: 120, y: 300 },
      },
    ]);
  });

  it('needs a longer move with a finger', () => {
    const board = locked();

    press(board, { pointerType: 'touch' });
    move(106);
    expect(attempts(board)).toEqual([]);

    move(110);
    expect(attempts(board)).toHaveLength(1);
  });

  it.each(['pointerup', 'pointercancel'])('ends with %s', (type) => {
    const board = locked();

    press(board);
    windowEvent(type);
    move(150);

    expect(attempts(board)).toEqual([]);
  });

  it.each([
    ['unlocked', (board: Board) => board.manager.setCustomGuidesLocked(false)],
    ['destroyed', (board: Board) => board.instanceEvents.abort()],
  ])('ends when the board is %s', (_, end) => {
    const board = locked();

    press(board);
    end(board);
    move(150);

    expect(attempts(board)).toEqual([]);
  });

  it.each([
    ['another button', { button: 2 }],
    ['a second finger', { isPrimary: false }],
  ])('is not started by %s', (_, evt) => {
    const board = locked();

    press(board, evt);
    move(150);

    expect(attempts(board)).toEqual([]);
  });

  it('is not started with another tool, on an element or away from it', () => {
    const board = locked();

    board.active.action = 'moveTool';
    press(board);
    move(150);
    board.active.action = undefined;

    press(board, {}, board.layer);
    move(150);

    press(board, {}, board.stage, { x: 130, y: 300 });
    move(180);

    expect(attempts(board)).toEqual([]);
  });

  it('is not started while the space key pans', () => {
    const board = locked();

    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
    press(board);
    move(150);
    expect(attempts(board)).toEqual([]);

    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' }));
    press(board);
    move(150);
    expect(attempts(board)).toHaveLength(1);
  });
});

describe('hover of a locked guide', () => {
  const tag = ({ layer }: Board) => layer.findOne('.custom-snap-guide-value');

  it('shows the value while the pointer is on it', () => {
    const board = locked();

    hover(board, 101);
    expect(tag(board)).toBeDefined();

    hover(board, 300);
    expect(tag(board)).toBeUndefined();
  });

  it('ends with a pressed button or when the pointer leaves', () => {
    const board = locked();

    hover(board, 100);
    hover(board, 100, { buttons: 1 });
    expect(tag(board)).toBeUndefined();

    hover(board, 100);
    board.stage.container().dispatchEvent(new Event('pointerleave'));
    expect(tag(board)).toBeUndefined();
  });

  it('is not followed by a finger', () => {
    const board = locked();

    hover(board, 100, { pointerType: 'touch' });

    expect(tag(board)).toBeUndefined();
  });
});

describe('cursor of a locked guide', () => {
  it('is reset when locking', () => {
    const { manager, stage } = setup();
    stage.container().style.cursor = 'ew-resize';

    manager.setCustomGuidesLocked(true);

    expect(stage.container().style.cursor).toBe('default');
  });
});
