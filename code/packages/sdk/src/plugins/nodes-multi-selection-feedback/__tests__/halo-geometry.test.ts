// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment jsdom

import 'vitest-canvas-mock';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Konva from 'konva';

vi.mock('@/weave', () => ({ Weave: class Weave {} }));

import { WeaveNodesMultiSelectionFeedbackPlugin } from '../nodes-multi-selection-feedback';

const corners = (node: Konva.Node, stage: Konva.Stage) => {
  const { x, y, width, height } = node.getClientRect({
    skipTransform: true,
    skipStroke: true,
  });
  const transform = node.getAbsoluteTransform(stage);
  return [
    { x, y },
    { x: x + width, y },
    { x: x + width, y: y + height },
    { x, y: y + height },
  ].map((point) => transform.point(point));
};

describe('multi selection halo on a real canvas', () => {
  let stage: Konva.Stage;
  let group: Konva.Group;
  let node: Konva.Rect;
  let plugin: WeaveNodesMultiSelectionFeedbackPlugin;
  let rendered: (node: Konva.Node) => void;

  beforeEach(() => {
    stage = new Konva.Stage({
      container: document.createElement('div'),
      width: 800,
      height: 600,
      x: 30,
      scaleX: 2,
      scaleY: 2,
    });
    const layer = new Konva.Layer();
    const selectionLayer = new Konva.Layer();
    group = new Konva.Group();
    node = new Konva.Rect({ id: 'a', x: 40, y: 60, width: 80, height: 40 });
    group.add(node);
    layer.add(group);
    stage.add(layer, selectionLayer);

    plugin = new WeaveNodesMultiSelectionFeedbackPlugin();
    plugin.register({
      getChildLogger: () => ({ debug: vi.fn() }),
      getStage: () => stage,
      getSelectionLayer: () => selectionLayer,
      addEventListener: (_: string, callback: typeof rendered) => {
        rendered = callback;
      },
    } as never);
    plugin.onInit();
  });

  const expectHaloOnNode = () => {
    const halo = corners(plugin.getSelectedHalos()['a'], stage);
    corners(node, stage).forEach((corner, index) => {
      expect(halo[index].x).toBeCloseTo(corner.x);
      expect(halo[index].y).toBeCloseTo(corner.y);
    });
  };

  it.each([
    ['a moved group', { x: 100, y: 50 }, {}],
    ['a rotated and scaled group', { rotation: 20, scaleX: 1.5 }, {}],
    ['a rotated node in a stretched group', { scaleX: 2 }, { rotation: 30 }],
    ['a flipped node', {}, { scaleX: -1 }],
  ])('covers the node in %s', (_, groupAttrs, nodeAttrs) => {
    group.setAttrs(groupAttrs);
    node.setAttrs(nodeAttrs);

    plugin.createSelectionHalo(node);

    expectHaloOnNode();
  });

  it.each([
    ['the node', () => node],
    ['its container', () => group],
  ])('follows when %s is rendered again', (_, updated) => {
    plugin.createSelectionHalo(node);
    updated().position({ x: 200, y: 90 });

    rendered(updated());

    expectHaloOnNode();
  });

  it('forgets the halos it cleans up', () => {
    plugin.createSelectionHalo(node);
    plugin.cleanupSelectedHalos();

    expect(() => rendered(node)).not.toThrow();
    expect(plugin.getSelectedHalos()).toEqual({});
  });
});
