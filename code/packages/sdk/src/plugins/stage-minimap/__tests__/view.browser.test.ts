// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { afterEach, describe, expect, it } from 'vitest';
import {
  createHarness,
  rect,
  sleep,
  waitFor,
  MAP_WIDTH,
  type Harness,
} from './harness';

let harness: Harness;

afterEach(() => harness?.dispose());

const frame = () =>
  new Promise((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(resolve))
  );

const boxOf = (node: {
  x(): number;
  y(): number;
  width(): number;
  height(): number;
}) => ({
  x: node.x(),
  y: node.y(),
  width: node.width(),
  height: node.height(),
});

const started = async (
  attrs: Parameters<typeof rect>[0],
  config?: { fitToContentPadding: number }
) => {
  harness = createHarness({ config });
  harness.mainLayer.add(rect(attrs));
  harness.start();
  await waitFor(() => !!harness.picture()?.image());
};

const insideMap = () => {
  const { x, y, width, height } = boxOf(harness.outline());
  expect(x).toBeGreaterThanOrEqual(-0.01);
  expect(y).toBeGreaterThanOrEqual(-0.01);
  expect(x + width).toBeLessThanOrEqual(MAP_WIDTH + 0.01);
  expect(y + height).toBeLessThanOrEqual(150 + 0.01);
};

describe('stage minimap view', () => {
  it('aligns picture and outline with a padding', async () => {
    // content exactly as large as the view
    await started({ width: 800, height: 600 }, { fitToContentPadding: 10 });

    const outline = boxOf(harness.outline());
    const picture = boxOf(harness.picture());
    expect(outline.x).toBeCloseTo(picture.x, 3);
    expect(outline.y).toBeCloseTo(picture.y, 3);
    expect(outline.width).toBeCloseTo(picture.width, 3);
    expect(outline.height).toBeCloseTo(picture.height, 3);
    expect(outline.y).toBeCloseTo(10, 3);
  });

  it('shows the content and the view when they are far apart', async () => {
    await started({});

    harness.stage.position({ x: -8000, y: -6000 });
    await frame();

    insideMap();
    expect(harness.picture().x()).toBeCloseTo(0, 1);
    expect(harness.picture().width()).toBeLessThan(20);
  });

  it('keeps the whole outline inside the map when zoomed out', async () => {
    await started({});

    harness.stage.scale({ x: 0.1, y: 0.1 });
    await frame();

    insideMap();
    expect(harness.outline().width()).toBeCloseTo(MAP_WIDTH, 3);
  });

  it('does not redraw the picture when the view moves', async () => {
    await started({});
    const first = harness.picture().image();
    const x = harness.outline().x();

    harness.stage.position({ x: -100, y: 0 });
    harness.stage.scale({ x: 2, y: 2 });
    await sleep(700);

    expect(harness.outline().x()).not.toBe(x);
    expect(harness.picture().image()).toBe(first);
  });

  it('follows the size of the stage', async () => {
    await started({});

    harness.stage.size({ width: 800, height: 400 });
    await frame();

    expect(harness.mapElement()!.style.height).toBe('100px');
    expect(harness.mapStage()!.height()).toBe(100);
    expect(harness.outline().height()).toBeCloseTo(100, 3);
  });
});
