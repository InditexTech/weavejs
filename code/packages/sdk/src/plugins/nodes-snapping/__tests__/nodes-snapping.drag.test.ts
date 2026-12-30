// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment jsdom

// Drags with the real Konva: what destroying or updating a dragged node does
// cannot be shown with a mock.

import { describe, it, expect, vi, afterEach } from 'vitest';
import * as Y from 'yjs';
import Konva from 'konva';

vi.mock('../nodes-snapping.guide-distance-to-target-info', () => ({
  WeaveNodesSnappingGuideDistanceToTargetInfo: class {
    handleTarget = vi.fn();
    cleanup = vi.fn();
    cleanupTarget = vi.fn();
    handleDistanceLine = vi.fn();
  },
}));

import { WeaveNodesSnappingCustomGuides } from '../nodes-snapping.custom-guides';
import {
  removeStoredContainerGuides,
  removeStoredGuide,
  saveStoredGuide,
} from '../nodes-snapping.guides-storage';
import { DEFAULT_SNAPPING_MANAGER_CONFIG, GUIDE_KIND } from '../constants';
import type { Guide } from '../types';

const GUIDE: Guide = {
  guideId: 'g',
  orientation: 'V',
  value: 100,
  kind: GUIDE_KIND.CUSTOM,
  containerId: 'mainLayer',
  persist: true,
};

let cleanup: (() => void) | undefined;
afterEach(() => cleanup?.());

function setup({
  guide = GUIDE,
  staticGuides,
}: { guide?: Guide; staticGuides?: () => Guide[] } = {}) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const stage = new Konva.Stage({ container, width: 500, height: 400 });
  const mainLayer = new Konva.Layer({ id: 'mainLayer' });
  const layer = new Konva.Layer({ id: 'snappingLayer' });
  stage.add(mainLayer, layer);
  const frame = new Konva.Group({ id: 'frame', x: 50, y: 50 });
  frame.add(new Konva.Rect({ width: 300, height: 300 }));
  mainLayer.add(frame);

  const doc = new Y.Doc();
  const nodes = new Set(['mainLayer', 'frame']);
  const listeners: Record<string, (() => void)[]> = {};
  const dragends = vi.fn();
  stage.on('dragend', dragends);
  const events = new AbortController();

  const instance = {
    getStage: () => stage,
    getMainLayer: () => mainLayer,
    getMetadata: () => doc.getMap('weaveMetadata').toJSON(),
    getStore: () => ({
      getDocument: () => doc,
      getState: () => ({ weave: { props: {} } }),
    }),
    findNodeById: (_: unknown, id: string) => ({
      node: nodes.has(id) ? {} : null,
    }),
    stateTransactional: (fn: () => void) => doc.transact(fn),
    getHooks: () => ({ hook: vi.fn() }),
    addEventListener: (name: string, cb: () => void) => {
      (listeners[name] ??= []).push(cb);
    },
    removeEventListener: vi.fn(),
    emitEvent: vi.fn(),
    getPlugin: () => undefined,
    getEventsController: () => events,
  };

  doc.transact(() => saveStoredGuide(doc, guide));

  const manager = new WeaveNodesSnappingCustomGuides(instance as never, layer, {
    ...DEFAULT_SNAPPING_MANAGER_CONFIG,
    persistence: { enabled: true },
    getStaticGuides: staticGuides,
  });
  manager.initialize();
  manager.setCustomGuidesVisible(guide.containerId, true);

  const pointer = (type: string, x: number, y: number, altKey = false) => {
    const event = new MouseEvent(type, {
      clientX: x,
      clientY: y,
      button: 0,
      altKey,
      bubbles: true,
    });
    stage.setPointersPositions(event);
    return event;
  };

  cleanup = () => {
    window.dispatchEvent(pointer('mouseup', 0, 0));
    events.abort();
    stage.destroy();
    container.remove();
  };

  const line = (id = guide.guideId) => layer.findOne<Konva.Line>(`#${id}`);
  const lines = () => layer.find<Konva.Line>('.custom-snap-guide');

  return {
    manager,
    stage,
    frame,
    layer,
    nodes,
    dragends,
    line,
    lines,
    at: (id = guide.guideId) => line(id)!.points()[0] + line(id)!.x(),
    stored: () =>
      Object.values(
        (doc.getMap('weaveMetadata').toJSON().guides ?? {}) as Record<
          string,
          Guide[]
        >
      ).flat(),
    press: (x: number, altKey = false) =>
      line()!.fire(
        'mousedown',
        { evt: pointer('mousedown', x, 200, altKey) },
        true
      ),
    move: (x: number, altKey = false) =>
      window.dispatchEvent(pointer('mousemove', x, 200, altKey)),
    release: (x: number) => window.dispatchEvent(pointer('mouseup', x, 200)),
    // what another user does, as this one receives it
    peer: (change?: (doc: Y.Doc) => void) => {
      if (change) doc.transact(() => change(doc));
      listeners['onStateMetadataChange'].forEach((cb) => cb());
    },
  };
}

describe('a drag on a guide while the document changes', () => {
  it('goes on after a change on the board', () => {
    const t = setup();
    t.press(100);
    t.move(160);
    t.peer();
    expect(t.stored()[0].value).toBe(100);
    expect(t.line()!.isDragging()).toBe(true);

    t.move(220);
    t.release(220);
    expect(t.stored()[0].value).toBe(220);
    expect(t.at()).toBe(220);
  });

  it('starts when the change arrives between the press and the movement', () => {
    const t = setup();
    t.press(100);
    t.peer();
    t.move(220);
    t.release(220);
    expect(t.stored()[0].value).toBe(220);
  });

  it('stays under the pointer when another user moves the same guide', () => {
    const t = setup();
    t.press(100);
    t.move(160);
    t.peer((doc) => saveStoredGuide(doc, { ...GUIDE, value: 400 }));
    expect(t.at()).toBe(160);

    t.release(160);
    expect(t.stored()[0].value).toBe(160);
  });

  it.each([
    ['moves no line', () => undefined],
    ['is zoomed', (stage: Konva.Stage) => stage.scale({ x: 2, y: 2 })],
    ['is panned', (stage: Konva.Stage) => stage.position({ x: -40, y: 30 })],
  ])('keeps the line under the pointer when the view %s', (_, change) => {
    const t = setup();
    t.press(100);
    t.move(160);
    change(t.stage);
    t.manager.renderAllVisibleCustomGuides();
    const pointer = t.stage.getRelativePointerPosition()!.x;
    expect(t.at()).toBe(pointer);
    expect(t.layer.findOne('.custom-snap-guide-value')).toBeUndefined();
  });

  it('stays under the pointer after a zoom', () => {
    const t = setup();
    t.press(100);
    t.move(160);
    t.stage.scale({ x: 2, y: 2 });
    t.stage.setPointersPositions(
      new MouseEvent('mousemove', { clientX: 160, clientY: 200 })
    );
    t.manager.renderAllVisibleCustomGuides();
    expect(t.at()).toBe(80);

    t.move(200);
    expect(t.at()).toBe(100);
    t.release(200);
    expect(t.stored()[0].value).toBe(100);
  });

  it('saves a frame guide relative to a frame moved during the drag', () => {
    const t = setup({ guide: { ...GUIDE, containerId: 'frame' } });
    t.press(150);
    t.move(200);
    t.frame.x(80);
    t.peer();
    expect(t.at()).toBe(200);

    t.release(200);
    expect(t.stored()[0].value).toBe(120);
    expect(t.at()).toBe(200);
  });
});

describe('a dragged guide that is deleted', () => {
  it('disappears and stays deleted when another user deletes it', () => {
    const t = setup();
    t.press(100);
    t.move(160);
    t.peer((doc) => removeStoredGuide(doc, 'mainLayer', 'g'));
    expect(t.lines()).toHaveLength(0);
    expect(t.dragends).toHaveBeenCalledTimes(1);

    t.release(160);
    expect(t.stored()).toEqual([]);
  });

  it('disappears when another user deletes its frame', () => {
    const t = setup({ guide: { ...GUIDE, containerId: 'frame' } });
    t.press(150);
    t.move(200);
    t.nodes.delete('frame');
    t.peer((doc) => removeStoredContainerGuides(doc, 'frame'));
    expect(t.lines()).toHaveLength(0);
    expect(t.stored()).toEqual([]);
  });
});

describe('a drag the user does not release', () => {
  it('saves nothing when the guides are hidden', () => {
    const t = setup();
    t.press(100);
    t.move(160);
    t.manager.setCustomGuidesVisible('mainLayer', false);
    expect(t.stored()[0].value).toBe(100);
  });

  it('does not delete the guide over a ruler', async () => {
    const t = setup();
    const overRuler = vi.fn().mockReturnValue(true);
    t.manager.setDeleteOnDrop(overRuler);
    t.press(100);
    t.move(160);
    t.manager.setCustomGuidesVisible('mainLayer', false);
    await Promise.resolve();
    expect(overRuler).not.toHaveBeenCalled();
    expect(t.stored()).toHaveLength(1);
  });

  it('saves nothing when the system cancels the touch', () => {
    const t = setup();
    t.press(100);
    t.move(160);
    window.dispatchEvent(new Event('touchcancel'));
    expect(t.stored()[0].value).toBe(100);
    expect(t.at()).toBe(100);
  });
});

describe('a copy being dragged while the document changes', () => {
  const startCopy = (guide = GUIDE, from = 100) => {
    const t = setup({ guide });
    t.manager.setDuplicateOnAltDrag(true);
    t.press(from, true);
    t.move(from + 60, true);
    return t;
  };

  it('is created on release', async () => {
    const t = startCopy();
    t.peer();
    expect(t.lines()).toHaveLength(2);
    t.move(220);
    t.release(220);
    await Promise.resolve();
    expect(t.stored().map((g) => g.value)).toEqual([100, 220]);
    expect(t.lines()).toHaveLength(2);
  });

  it('is dropped when its frame is deleted', async () => {
    const t = startCopy({ ...GUIDE, containerId: 'frame' }, 150);
    t.nodes.delete('frame');
    t.peer((doc) => removeStoredContainerGuides(doc, 'frame'));
    await Promise.resolve();
    t.release(210);
    await Promise.resolve();
    expect(t.lines()).toHaveLength(0);
    expect(t.stored()).toEqual([]);
  });
});

describe('guides that no longer exist', () => {
  it('leave no line when another user deletes one', () => {
    const t = setup();
    t.peer((doc) => removeStoredGuide(doc, 'mainLayer', 'g'));
    expect(t.lines()).toHaveLength(0);
  });

  it('leave no line when a static guide is no longer returned', () => {
    let statics: Guide[] = [
      { ...GUIDE, guideId: 's', kind: GUIDE_KIND.STATIC, persist: false },
    ];
    const t = setup({ staticGuides: () => statics });
    expect(t.lines()).toHaveLength(2);
    statics = [];
    t.peer();
    expect(t.lines()).toHaveLength(1);
  });
});
