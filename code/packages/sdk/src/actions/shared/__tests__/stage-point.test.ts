// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment jsdom

import { describe, expect, it } from 'vitest';
import Konva from 'konva';
import { resolveActionPoint } from '../stage-point';

function setup() {
  const stage = new Konva.Stage({
    container: document.createElement('div'),
    width: 1000,
    height: 800,
    scaleX: 0.3,
    scaleY: 0.3,
    x: 120,
    y: 40,
  });
  const mainLayer = new Konva.Layer();
  stage.add(mainLayer);
  const frame = new Konva.Group({ x: -3000, y: -2500 });
  mainLayer.add(frame);
  return { mainLayer, frame };
}

describe('resolveActionPoint', () => {
  it('stage point over a frame → local to the frame, whatever the stage zoom and pan', () => {
    const { mainLayer, frame } = setup();
    const position = { x: -2300, y: -1800 };

    const result = resolveActionPoint({
      position,
      mousePoint: position,
      explicitContainer: undefined,
      container: frame,
      mainLayer,
    });

    expect(result.x).toBeCloseTo(700);
    expect(result.y).toBeCloseTo(700);
  });

  it('stage point over the main layer → unchanged', () => {
    const { mainLayer } = setup();
    const position = { x: 10, y: 20 };

    expect(
      resolveActionPoint({
        position,
        mousePoint: position,
        explicitContainer: undefined,
        container: mainLayer,
        mainLayer,
      })
    ).toBe(position);
  });

  it('explicit container (stage drop) → position stays local, not converted again', () => {
    const { mainLayer, frame } = setup();
    const local = { x: 50, y: 60 };

    expect(
      resolveActionPoint({
        position: local,
        mousePoint: local,
        explicitContainer: frame,
        container: frame,
        mainLayer,
      })
    ).toBe(local);
  });

  it('no position → mouse point unchanged', () => {
    const { mainLayer, frame } = setup();
    const mousePoint = { x: 5, y: 6 };

    expect(
      resolveActionPoint({
        position: undefined,
        mousePoint,
        explicitContainer: undefined,
        container: frame,
        mainLayer,
      })
    ).toBe(mousePoint);
  });
});
