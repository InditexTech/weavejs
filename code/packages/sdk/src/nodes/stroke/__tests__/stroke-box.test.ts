// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment jsdom

import { describe, it, expect, vi, beforeAll } from 'vitest';
import Konva from 'konva';
import type { WeaveElementAttributes } from '@inditextech/weave-types';
import { WeaveNodesMultiSelectionFeedbackPlugin } from '@/plugins/nodes-multi-selection-feedback/nodes-multi-selection-feedback';
import { WeaveStrokeNode } from '../stroke';
import { WEAVE_STROKE_LEGACY_LOOK, WEAVE_STROKE_NODE_TYPE } from '../constants';
import { augmentKonvaNodeClass } from '../../node';
import { createMockInstance } from '../../__tests__/shared/node.test-helpers';

vi.mock('@/weave', () => ({ Weave: class MockWeave {} }));

beforeAll(() => {
  augmentKonvaNodeClass();
});

const render = (props: Partial<WeaveElementAttributes> = {}) => {
  const node = new WeaveStrokeNode();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (node as any).instance = createMockInstance();
  return node.onRender({
    id: 'stroke-id',
    nodeType: WEAVE_STROKE_NODE_TYPE,
    x: 100,
    y: 80,
    width: 200,
    height: 60,
    stroke: '#000000ff',
    strokeWidth: 24,
    strokeElements: [
      { x: 0, y: 0, pressure: 1 },
      { x: 200, y: 60, pressure: 1 },
    ],
    ...props,
  }) as Konva.Shape;
};

const frameOf = (shape: Konva.Shape, ignoreStroke: boolean) => {
  const stage = new Konva.Stage({
    container: document.createElement('div'),
    width: 600,
    height: 400,
  });
  const layer = new Konva.Layer();
  stage.add(layer);
  layer.add(shape);
  // as the selection plugin makes its frames: both ignore the stroke of a node
  const frame = new Konva.Transformer({ ignoreStroke });
  layer.add(frame);
  frame.nodes([shape]);
  frame.forceUpdate();
  const bounds = {
    x: frame.x(),
    y: frame.y(),
    width: frame.width(),
    height: frame.height(),
  };
  stage.destroy();
  return bounds;
};

function withDrawnStroke(
  shape: Konva.Shape,
  check: (stage: Konva.Stage) => void
) {
  const stage = new Konva.Stage({
    container: document.createElement('div'),
    width: 400,
    height: 300,
  });
  try {
    const layer = new Konva.Layer();
    stage.add(layer);
    layer.add(shape);
    layer.draw();
    check(stage);
  } finally {
    stage.destroy();
  }
}

describe('the box of a stroke', () => {
  it('includes the round caps, whoever asks', () => {
    const shape = render();
    const ink = { x: -12, y: -12, width: 224, height: 84 };

    expect(shape.getClientRect({ skipTransform: true })).toEqual(ink);
    // a caller that leaves the border of a node out does not leave the ink out
    expect(
      shape.getClientRect({ skipTransform: true, skipStroke: true })
    ).toEqual(ink);
    expect(
      shape.getClientRect({ skipTransform: true, skipStroke: false })
    ).toEqual(ink);
  });

  it('is in the space asked for, and follows the position of the stroke', () => {
    const shape = render();
    expect(shape.getClientRect({ skipStroke: true })).toEqual({
      x: 88,
      y: 68,
      width: 224,
      height: 84,
    });
  });

  it('grows with the rendered width', () => {
    expect(
      render({ strokeWidth: 2 }).getClientRect({
        skipTransform: true,
        skipStroke: true,
      })
    ).toEqual({
      x: -1,
      y: -1,
      width: 202,
      height: 62,
    });
    expect(
      render({ strokeWidth: 40 }).getClientRect({
        skipTransform: true,
        skipStroke: true,
      })
    ).toEqual({
      x: expect.closeTo(-20),
      y: expect.closeTo(-20),
      width: expect.closeTo(240),
      height: expect.closeTo(100),
    });
  });

  it('follows the scale of the stroke', () => {
    const shape = render({ scaleX: 2, scaleY: 0.5 });
    const box = shape.getClientRect({ skipStroke: true });
    // The ink is part of the shape, so its bounds scale with it.
    expect(box.width).toBeCloseTo(224 * 2, 6);
    expect(box.height).toBeCloseTo(84 * 0.5, 6);
  });

  it('is what the frame of a selection and the frame of a hover both show', () => {
    const selected = frameOf(render(), true);
    const hovered = frameOf(render(), true);

    expect(hovered).toEqual(selected);
    // and that frame surrounds the ink of the stroke, not only its points
    expect(selected).toEqual({ x: 88, y: 68, width: 224, height: 84 });
  });

  it('is the same when a frame does not skip the stroke', () => {
    expect(frameOf(render(), false)).toEqual(frameOf(render(), true));
  });
});

describe('selection of an untouched brush stroke', () => {
  const thinLine = (props: Partial<WeaveElementAttributes> = {}) =>
    render({
      height: 24,
      strokeElements: [
        { x: 0, y: 12, pressure: 0.25 },
        { x: 200, y: 12, pressure: 0.25 },
      ],
      ...props,
    });

  it('frames the visible width instead of the configured brush width', () => {
    expect(frameOf(thinLine(), true)).toEqual({
      x: 97,
      y: 89,
      width: 206,
      height: 6,
    });
  });

  it('uses the flat caps and the last visible dash, not the last point', () => {
    const shape = thinLine({
      width: 110,
      strokeElements: [
        { x: 0, y: 12, pressure: 0.25 },
        { x: 110, y: 12, pressure: 0.25 },
      ],
      dash: [20, 20],
      look: {
        ...WEAVE_STROKE_LEGACY_LOOK,
        curve: 'none',
        outline: 'round',
        ends: 'flat',
      },
    });
    expect(shape.getClientRect()).toEqual({
      x: 100,
      y: 89,
      width: 100,
      height: 6,
    });
    withDrawnStroke(shape, (stage) => {
      expect(stage.getIntersection({ x: 110, y: 92 })).toBe(shape);
      expect(stage.getIntersection({ x: 130, y: 92 })).toBeNull();
    });
  });

  it('picks near the ink but not in the old rectangular padding', () => {
    const shape = thinLine();
    withDrawnStroke(shape, (stage) => {
      expect(stage.getIntersection({ x: 160, y: 92 })).toBe(shape);
      expect(stage.getIntersection({ x: 160, y: 96 })).toBe(shape);
      expect(stage.getIntersection({ x: 160, y: 102 })).toBeNull();
    });
  });

  it('does not pick empty space inside the frame of a bent stroke', () => {
    const shape = render({
      height: 90,
      strokeElements: [
        { x: 20, y: 20, pressure: 0.25 },
        { x: 100, y: 80, pressure: 0.25 },
        { x: 180, y: 20, pressure: 0.25 },
      ],
      look: { ...WEAVE_STROKE_LEGACY_LOOK, curve: 'none', outline: 'round' },
    });
    withDrawnStroke(shape, (stage) => {
      expect(stage.getIntersection({ x: 200, y: 160 })).toBe(shape);
      expect(stage.getIntersection({ x: 200, y: 110 })).toBeNull();
    });
  });

  it('keeps the click tolerance in screen pixels under a scaled transform', () => {
    const shape = thinLine({ scaleY: 2 });
    withDrawnStroke(shape, (stage) => {
      expect(stage.getIntersection({ x: 160, y: 112 })).toBe(shape);
      expect(stage.getIntersection({ x: 160, y: 114 })).toBeNull();
    });
  });
});

describe('the box of a brush dot', () => {
  const dot = (props: Partial<WeaveElementAttributes> = {}) =>
    render({
      width: 24,
      height: 24,
      strokeElements: [{ x: 12, y: 12, pressure: 0.25 }],
      ...props,
    });

  it.each([true, false])(
    'uses the rendered diameter when ignoreStroke is %s',
    (ignoreStroke) => {
      expect(frameOf(dot(), ignoreStroke)).toEqual({
        x: 109,
        y: 89,
        width: 6,
        height: 6,
      });
    }
  );

  it('uses the width rule from the saved look', () => {
    const shape = dot({
      look: {
        ...WEAVE_STROKE_LEGACY_LOOK,
        outline: 'round',
        width: { ...WEAVE_STROKE_LEGACY_LOOK.width, min: 0.5, max: 0.5 },
      },
    });
    expect(frameOf(shape, true)).toEqual({
      x: 106,
      y: 86,
      width: 12,
      height: 12,
    });
  });

  it('keeps the saved size and a hit target outside the visible ink', () => {
    const shape = dot();
    withDrawnStroke(shape, (stage) => {
      expect(shape.size()).toEqual({ width: 24, height: 24 });
      expect(stage.getIntersection({ x: 119, y: 92 })).toBe(shape);
    });
  });
});

describe('the red selection halo', () => {
  it.each([
    { kind: 'dot', width: 24, points: [{ x: 12, y: 12, pressure: 0.25 }] },
    {
      kind: 'stroke',
      width: 200,
      points: [
        { x: 0, y: 12, pressure: 0.25 },
        { x: 200, y: 12, pressure: 0.25 },
      ],
    },
  ])('uses the rendered ink bounds for a $kind', ({ width, points }) => {
    const shape = render({ width, height: 24, strokeElements: points });
    withDrawnStroke(shape, (stage) => {
      const selectionLayer = new Konva.Layer();
      stage.add(selectionLayer);
      const instance = createMockInstance();
      instance.getSelectionLayer.mockReturnValue(selectionLayer);
      const feedback = new WeaveNodesMultiSelectionFeedbackPlugin();
      feedback.register(
        instance as unknown as Parameters<typeof feedback.register>[0]
      );

      feedback.createSelectionHalo(shape);
      const halo = feedback.getSelectedHalos()[shape.id()];
      expect(halo.stroke()).toBe('#ff2c2cff');
      expect(halo.getClientRect({ skipStroke: true })).toEqual(
        shape.getClientRect()
      );
    });
  });
});
