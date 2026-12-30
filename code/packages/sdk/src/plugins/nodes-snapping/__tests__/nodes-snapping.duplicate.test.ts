// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment jsdom

import { describe, it, expect, vi } from 'vitest';
import Konva from 'konva';
import * as Y from 'yjs';

vi.mock('@/weave', () => ({ Weave: class Weave {} }));
import { WeaveNodesSnappingCustomGuides } from '../nodes-snapping.custom-guides';
import {
  DEFAULT_SNAPPING_MANAGER_CONFIG,
  GUIDE_KIND,
  GUIDE_ORIENTATION,
} from '../constants';
import type { Guide } from '../types';

const original: Guide = {
  guideId: 'g1',
  orientation: GUIDE_ORIENTATION.VERTICAL,
  value: 100,
  kind: GUIDE_KIND.CUSTOM,
  containerId: 'mainLayer',
  persist: true,
};

const setup = ({ persistence = true, duplicate = true } = {}) => {
  const stage = new Konva.Stage({
    container: document.createElement('div'),
    width: 800,
    height: 600,
  });
  const layer = new Konva.Layer();
  stage.add(layer);
  const doc = new Y.Doc();
  const instance = {
    getStage: () => stage,
    getMainLayer: () => ({ id: () => 'mainLayer' }),
    getPlugin: () => undefined,
    emitEvent: vi.fn(),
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
    persistence: { enabled: persistence },
  });
  manager.guideDistanceToTargetInfo = {
    handleTarget: vi.fn(),
    cleanup: vi.fn(),
    cleanupTarget: vi.fn(),
  } as never;
  manager.saveCustomGuide({ ...original });
  manager.setCustomGuidesVisible('mainLayer', true);
  manager.setDuplicateOnAltDrag(duplicate);
  const writes = vi.fn();
  doc.on('update', writes);

  const nodes = () => layer.find<Konva.Line>('.custom-snap-guide');
  const node = stage.findOne<Konva.Line>('#g1')!;
  const start = (altKey = true) => node.fire('dragstart', { evt: { altKey } });
  const end = async (x: number, evt: object | undefined = {}) => {
    node.x(x);
    node.fire('dragend', { evt });
    await Promise.resolve();
  };
  const guides = () => manager.getAllCustomGuides()['mainLayer'];

  return { manager, node, nodes, start, end, guides, writes };
};

describe.each([true, false])('Alt-drag of a guide, persistence %s', (on) => {
  it('leaves the original, saves one copy and selects it', async () => {
    const { manager, nodes, start, end, guides, writes } = setup({
      persistence: on,
    });

    start();
    await end(40);

    expect(guides()).toHaveLength(2);
    expect(guides()[0]).toEqual(original);
    expect(guides()[1]).toEqual({
      ...original,
      value: 140,
      guideId: expect.not.stringMatching(/^g1$/),
    });
    expect(manager.getSelectedGuide()?.guideId).toBe(guides()[1].guideId);
    expect(nodes().map((n) => n.points()[0])).toEqual([100, 140]);
    expect(nodes().map((n) => n.x())).toEqual([0, 0]);
    expect(writes).toHaveBeenCalledTimes(on ? 1 : 0);
  });
});

describe('Alt-drag of a guide', () => {
  it('shows the original while the copy is dragged, without saving', () => {
    const { node, nodes, start, guides, writes } = setup();

    start();

    expect(nodes()).toHaveLength(2);
    expect(node.id()).not.toBe('g1');
    expect(guides()).toHaveLength(1);
    expect(writes).not.toHaveBeenCalled();
  });

  it.each([
    ['released on the original value', 0, {}, false],
    ['released on a ruler', 40, {}, true],
    ['interrupted', 40, undefined, false],
  ])('creates nothing when %s', async (_, x, evt, onRuler) => {
    const { manager, node, nodes, guides, writes, start } = setup();
    manager.setDeleteOnDrop(() => onRuler);

    start();
    node.x(x);
    node.fire('dragend', { evt });
    await Promise.resolve();

    expect(guides()).toEqual([original]);
    expect(nodes().map((n) => n.id())).toEqual(['g1']);
    expect(writes).not.toHaveBeenCalled();
    expect(manager.getSelectedGuide()?.guideId).toBe('g1');
  });

  it.each([
    ['Alt is not held at the start', { duplicate: true }, false],
    ['it is switched off', { duplicate: false }, true],
  ])('moves the guide when %s', async (_, options, altKey) => {
    const { start, end, guides } = setup(options);

    start(altKey);
    await end(40);

    expect(guides()).toEqual([{ ...original, value: 140 }]);
  });

  it('can duplicate a copy and move a guide afterwards', async () => {
    const { nodes, start, end, guides } = setup();
    start();
    await end(40);

    const copy = nodes()[1];
    copy.fire('dragstart', { evt: { altKey: false } });
    copy.x(10);
    copy.fire('dragend', { evt: {} });

    expect(guides().map((guide) => guide.value)).toEqual([100, 150]);
  });
});
