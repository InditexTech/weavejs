// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment jsdom

import { describe, it, expect, vi, beforeAll } from 'vitest';
import Konva from 'konva';
import type { WeaveElementAttributes } from '@inditextech/weave-types';
import { WeaveStrokeNode } from '../stroke';
import { WEAVE_STROKE_NODE_TYPE } from '../constants';
import type { WeaveStrokeErasure } from '../render/erasure';
import { augmentKonvaNodeClass } from '../../node';
import { createMockInstance } from '../../__tests__/shared/node.test-helpers';

vi.mock('@/weave', () => ({ Weave: class MockWeave {} }));

beforeAll(() => {
  augmentKonvaNodeClass();
});

const make = (props: Partial<WeaveElementAttributes> = {}) => {
  const node = new WeaveStrokeNode();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (node as any).instance = createMockInstance();
  const shape = node.onRender({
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
  return { node, shape };
};

const disc = (x: number, y: number, radius: number): WeaveStrokeErasure => ({
  shape: 'circle',
  radius,
  points: [x, y],
});

const hitRect = (shape: Konva.Shape) => {
  const rects: number[][] = [];
  const ctx = {
    beginPath: () => undefined,
    rect: (...args: number[]) => rects.push(args),
    closePath: () => undefined,
    fillStrokeShape: () => undefined,
  };
  shape.hitFunc()(ctx as never, shape);
  return rects[0];
};

const inkBox = (shape: Konva.Shape) =>
  shape.getClientRect({ skipTransform: true });

function withDrawnShapes(
  shapes: Konva.Shape[],
  check: (stage: Konva.Stage) => void
) {
  const stage = new Konva.Stage({
    container: document.createElement('div'),
    width: 350,
    height: 200,
  });
  try {
    const layer = new Konva.Layer();
    stage.add(layer);
    layer.add(...shapes);
    layer.draw();
    check(stage);
  } finally {
    stage.destroy();
  }
}

describe('the box of a stroke with erasures', () => {
  it('is the same as without them while nothing is erased', () => {
    expect(inkBox(make({ erasures: [] }).shape)).toEqual(inkBox(make().shape));
    expect(inkBox(make().shape)).toEqual({
      x: -12,
      y: -12,
      width: 224,
      height: 84,
    });
  });

  it('is the box of what is left once the end of the stroke is erased', () => {
    const { shape } = make({ erasures: [disc(200, 60, 30)] });
    const box = inkBox(shape);
    expect(box.x).toBeCloseTo(-12, 6);
    expect(box.y).toBeCloseTo(-12, 6);
    const lineLength = Math.hypot(200, 60);
    const alongToEdge = Math.sqrt(30 ** 2 - 12 ** 2);
    const rightEdge = 200 - (alongToEdge * 200 - 12 * 60) / lineLength;
    expect(box.x + box.width).toBeCloseTo(rightEdge, 0);
    expect(box.height).toBeLessThan(84);
  });

  it('does not shrink while only the middle is erased', () => {
    const { shape } = make({ erasures: [disc(100, 30, 14)] });
    expect(inkBox(shape)).toEqual(inkBox(make().shape));
  });

  it('is in the space asked for, with the transform of the stroke', () => {
    const { shape } = make({ erasures: [disc(200, 60, 30)] });
    const box = shape.getClientRect({});
    expect(box.x).toBeCloseTo(88, 6);
    expect(box.width).toBeLessThan(205);
  });

  it('follows the erasures when they change', () => {
    const { shape } = make({ erasures: [disc(200, 60, 30)] });
    const before = inkBox(shape);
    shape.setAttr('erasures', [disc(200, 60, 30), disc(0, 0, 60)]);
    const after = inkBox(shape);
    expect(after.x).toBeGreaterThan(before.x);
    expect(inkBox(shape)).toEqual(after);
  });

  it('is not changed by what is being dragged', () => {
    const { shape } = make();
    const whole = inkBox(shape);
    shape.setAttr('eraseMask', [disc(200, 60, 40)]);
    expect(inkBox(shape)).toEqual(whole);
  });

  it('keeps the box of the stroke when nothing is left to see', () => {
    const wipe: WeaveStrokeErasure = {
      shape: 'circle',
      radius: 40,
      points: [-20, -10, 220, 70],
    };
    const { shape } = make({ erasures: [wipe] });
    expect(inkBox(shape)).toEqual({ x: -12, y: -12, width: 224, height: 84 });
  });
});

describe('the area a stroke with erasures can be picked in', () => {
  it('is its box without them', () => {
    expect(hitRect(make().shape)).toEqual([0, 0, 200, 60]);
  });

  it('picks the trimmed stroke only where there is still ink', () => {
    const { shape } = make({ erasures: [disc(200, 60, 30)] });
    withDrawnShapes([shape], (stage) => {
      expect(stage.getIntersection({ x: 200, y: 110 })).toBe(shape);
      expect(stage.getIntersection({ x: 290, y: 137 })).toBeNull();
    });
  });
});

describe('resizing a stroke with erasures', () => {
  it('moves them with the points', () => {
    const { node, shape } = make({
      erasures: [
        { shape: 'circle', radius: 4, points: [10, 5, 20, 10] },
        { shape: 'square', axes: [3, 0, 0, 3], points: [30, 12] },
      ],
    });
    shape.scale({ x: 2, y: 8 });
    node.scaleReset(shape);

    const erasures = shape.getAttrs().erasures as WeaveStrokeErasure[];
    expect(erasures[0]).toEqual({
      shape: 'circle',
      radius: 16,
      points: [20, 40, 40, 80],
    });
    expect(erasures[1]).toEqual({
      shape: 'square',
      axes: [6, 0, 0, 24],
      points: [60, 96],
    });
    expect(shape.scaleX()).toBe(1);
    expect(shape.getAttrs().strokeElements[1]).toMatchObject({
      x: 400,
      y: 480,
    });
  });

  it('leaves a stroke without erasures without the attribute', () => {
    const { node, shape } = make();
    shape.scale({ x: 2, y: 2 });
    node.scaleReset(shape);
    expect(shape.getAttrs().erasures).toBeUndefined();
  });
});

describe('saving a stroke with erasures', () => {
  it('keeps what was erased and leaves out what is being dragged', () => {
    const erased = [disc(10, 10, 5)];
    const { node, shape } = make({
      erasures: erased,
      eraseMask: [disc(50, 50, 9)],
    });
    const { props } = node.serialize(shape);
    expect(props.erasures).toEqual(erased);
    expect(props).not.toHaveProperty('eraseMask');
  });
});

describe('what is dragged', () => {
  it('is set on this screen only, and cleared with null', () => {
    const { node, shape } = make();
    const mask = [disc(10, 10, 5)];
    node.setEraseMask(shape, mask);
    expect(node.getEraseMask(shape)).toBe(mask);
    node.setEraseMask(shape, null);
    expect(node.getEraseMask(shape)).toBeNull();
    node.setEraseMask(shape, []);
    expect(node.getEraseMask(shape)).toBeNull();
  });
});

describe('a piece of a stroke', () => {
  // the stroke runs from (0, 0) to (200, 60): x = 100 is halfway along it
  const middle = { x: 100, y: 30, at: 0.5 };
  const cutOffsetX = (12 * 60) / Math.hypot(200, 60);

  it('is the box of its own stretch, to the left of its cut', () => {
    const { shape } = make({ visibleRange: { end: middle } });
    const box = inkBox(shape);
    expect(box.x).toBeCloseTo(-12, 0);
    expect(box.x + box.width).toBeCloseTo(middle.x + cutOffsetX, 0);
  });

  it('is the box of its own stretch, to the right of its cut', () => {
    const { shape } = make({ visibleRange: { start: middle } });
    const box = inkBox(shape);
    expect(box.x).toBeCloseTo(middle.x - cutOffsetX, 0);
    expect(box.x + box.width).toBeCloseTo(212, 0);
  });

  it('keeps its stretch when it is saved', () => {
    const { node, shape } = make({ visibleRange: { end: middle } });
    expect(node.serialize(shape).props.visibleRange).toEqual({ end: middle });
  });

  it('moves its cuts with the points when it is resized', () => {
    const { node, shape } = make({ visibleRange: { end: middle } });
    shape.scale({ x: 2, y: 2 });
    node.scaleReset(shape);
    expect(shape.getAttrs().visibleRange).toEqual({
      end: { x: 200, y: 60, at: 0.5 },
    });
  });
});

describe('clipped ink', () => {
  const strokeElements = [
    { x: 20, y: 80, pressure: 0.2 },
    { x: 220, y: 80, pressure: 0.2 },
  ];
  const erasures: WeaveStrokeErasure[] = [
    { shape: 'square', axes: [12, 0, 0, 12], points: [120, 40, 120, 120] },
  ];
  const cut = { x: 120, y: 80, at: 0.5 };
  const makePiece = (range: { start: typeof cut } | { end: typeof cut }) =>
    make({
      x: 0,
      y: 0,
      width: 200,
      height: 40,
      strokeWidth: 40,
      strokeElements,
      erasures,
      visibleRange: range,
    }).shape;

  it('uses the rendered width and the eraser edge for each selection box', () => {
    const left = makePiece({ end: cut });
    const right = makePiece({ start: cut });
    expect(inkBox(left)).toEqual({ x: 16, y: 76, width: 92, height: 8 });
    expect(inkBox(right)).toEqual({ x: 132, y: 76, width: 92, height: 8 });
    expect(
      left.getClientRect({ skipTransform: true, skipStroke: true })
    ).toEqual(inkBox(left));
  });

  it('picks the two sides independently and misses the gap and old padding', () => {
    const left = makePiece({ end: cut });
    const right = makePiece({ start: cut });
    withDrawnShapes([left, right], (stage) => {
      expect(stage.getIntersection({ x: 60, y: 80 })).toBe(left);
      expect(stage.getIntersection({ x: 180, y: 80 })).toBe(right);
      expect(stage.getIntersection({ x: 120, y: 80 })).toBeNull();
      expect(stage.getIntersection({ x: 60, y: 89 })).toBeNull();
    });
  });

  it('updates the box when the width of the ink changes', () => {
    const left = makePiece({ end: cut });
    expect(inkBox(left).height).toBe(8);
    left.strokeWidth(20);
    expect(inkBox(left)).toEqual({ x: 18, y: 78, width: 90, height: 4 });
  });
});
