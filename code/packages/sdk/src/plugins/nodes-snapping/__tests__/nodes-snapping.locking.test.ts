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
  const instance = {
    getStage: () => stage,
    getMainLayer: () => ({ id: () => 'mainLayer' }),
    getPlugin: () => undefined,
    emitEvent,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    getEventsController: () => new AbortController(),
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

  return { manager, line, events, writes };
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
