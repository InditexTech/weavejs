// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it, vi } from 'vitest';
import type Konva from 'konva';
import {
  enableViewportCulling,
  type WeaveViewportCullingConfig,
} from '../viewport-culling';

const CONFIG: WeaveViewportCullingConfig = {
  enabled: true,
  margin: 0.5,
  minChildren: 2,
};

type Rect = { x: number; y: number; width: number; height: number };

function makeChild(rect: Rect, visible = true) {
  return {
    isVisible: () => visible,
    getClientRect: vi.fn(() => rect),
  };
}

function setup(
  children: ReturnType<typeof makeChild>[],
  config: Partial<WeaveViewportCullingConfig> = {}
) {
  const drawnChildren: unknown[][] = [];
  const prototypeDrawChildren = vi.fn(function (this: { children: unknown[] }) {
    drawnChildren.push([...this.children]);
  });
  const stage = { width: () => 1000, height: () => 800 };
  const sceneCanvas = {};
  const hitCanvas = {};
  const layer = {
    children,
    getStage: () => stage,
    getCanvas: () => sceneCanvas,
    getHitCanvas: () => hitCanvas,
  };
  Object.setPrototypeOf(layer, { _drawChildren: prototypeDrawChildren });
  const cfg = { ...CONFIG, ...config };
  enableViewportCulling(
    layer as unknown as Konva.Layer,
    () => stage as unknown as Konva.Stage,
    () => cfg
  );
  const draw = (canvas: unknown, top?: unknown, drawMethod = 'drawScene') =>
    (
      layer as unknown as {
        _drawChildren: (m: string, c: unknown, t?: unknown) => void;
      }
    )._drawChildren(drawMethod, canvas, top);
  return {
    layer,
    children,
    drawnChildren,
    draw,
    sceneCanvas,
    hitCanvas,
    stage,
  };
}

describe('viewport culling', () => {
  it('draws only the children in or near the view', () => {
    const inside = makeChild({ x: 100, y: 100, width: 50, height: 50 });
    const near = makeChild({ x: 1200, y: 100, width: 50, height: 50 });
    const far = makeChild({ x: 5000, y: 100, width: 50, height: 50 });
    const above = makeChild({ x: 100, y: -3000, width: 50, height: 50 });
    const { draw, sceneCanvas, drawnChildren } = setup([
      inside,
      near,
      far,
      above,
    ]);

    draw(sceneCanvas);

    expect(drawnChildren[0]).toEqual([inside, near]);
  });

  it('puts every child back after drawing', () => {
    const a = makeChild({ x: 0, y: 0, width: 10, height: 10 });
    const b = makeChild({ x: 9000, y: 0, width: 10, height: 10 });
    const { layer, draw, sceneCanvas } = setup([a, b]);
    const original = (layer as unknown as { children: unknown[] }).children;

    draw(sceneCanvas);

    expect((layer as unknown as { children: unknown[] }).children).toBe(
      original
    );
    expect(original).toEqual([a, b]);
  });

  it('culls the hit canvas the same way', () => {
    const inside = makeChild({ x: 0, y: 0, width: 10, height: 10 });
    const far = makeChild({ x: 9000, y: 0, width: 10, height: 10 });
    const { draw, hitCanvas, drawnChildren } = setup([inside, far]);

    draw(hitCanvas, undefined, 'drawHit');

    expect(drawnChildren[0]).toEqual([inside]);
  });

  it('draws every child on a canvas that is not the layer canvas (exports)', () => {
    const inside = makeChild({ x: 0, y: 0, width: 10, height: 10 });
    const far = makeChild({ x: 9000, y: 0, width: 10, height: 10 });
    const { draw, drawnChildren } = setup([inside, far]);

    draw({});

    expect(drawnChildren[0]).toEqual([inside, far]);
  });

  it('draws every child when it draws as part of something else (top is set)', () => {
    const inside = makeChild({ x: 0, y: 0, width: 10, height: 10 });
    const far = makeChild({ x: 9000, y: 0, width: 10, height: 10 });
    const { draw, sceneCanvas, drawnChildren } = setup([inside, far]);

    draw(sceneCanvas, {});

    expect(drawnChildren[0]).toEqual([inside, far]);
  });

  it('draws every child when the layer is not on the live stage (clones)', () => {
    const inside = makeChild({ x: 0, y: 0, width: 10, height: 10 });
    const far = makeChild({ x: 9000, y: 0, width: 10, height: 10 });
    const { layer, draw, sceneCanvas, drawnChildren } = setup([inside, far]);
    (layer as unknown as { getStage: () => unknown }).getStage = () => ({
      width: () => 1000,
      height: () => 800,
    });

    draw(sceneCanvas);

    expect(drawnChildren[0]).toEqual([inside, far]);
  });

  it('draws every child when disabled, or when the layer has few children', () => {
    const inside = makeChild({ x: 0, y: 0, width: 10, height: 10 });
    const far = makeChild({ x: 9000, y: 0, width: 10, height: 10 });

    const disabled = setup([inside, far], { enabled: false });
    disabled.draw(disabled.sceneCanvas);
    expect(disabled.drawnChildren[0]).toEqual([inside, far]);

    const few = setup([inside, far], { minChildren: 10 });
    few.draw(few.sceneCanvas);
    expect(few.drawnChildren[0]).toEqual([inside, far]);
  });

  it('leaves invisible children out, as drawing would', () => {
    const hidden = makeChild({ x: 0, y: 0, width: 10, height: 10 }, false);
    const shown = makeChild({ x: 0, y: 0, width: 10, height: 10 });
    const { draw, sceneCanvas, drawnChildren } = setup([hidden, shown]);

    draw(sceneCanvas);

    expect(drawnChildren[0]).toEqual([shown]);
  });

  it('keeps a child that is partly in view', () => {
    const partly = makeChild({ x: -200, y: 0, width: 400, height: 100 });
    const far = makeChild({ x: 9000, y: 0, width: 10, height: 10 });
    const { draw, sceneCanvas, drawnChildren } = setup([partly, far]);

    draw(sceneCanvas);

    expect(drawnChildren[0]).toEqual([partly]);
  });
});
