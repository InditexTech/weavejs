// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { afterEach, describe, expect, it, vi } from 'vitest';
import { createHarness, rect, waitFor, type Harness } from './harness';
import { isStageMoving } from '@/utils/stage-motion';

let harness: Harness;
const updateMinimumZoomStep = vi.fn();

afterEach(() => harness?.dispose());

// content 0..1600 x 0..1200 and view 0..800 x 0..600: 8 board units per pixel
const started = async () => {
  updateMinimumZoomStep.mockClear();
  harness = createHarness({
    plugins: { stageZoom: { updateMinimumZoomStep } },
  });
  harness.mainLayer.add(rect({ width: 1600, height: 1200 }));
  harness.start();
  await waitFor(() => !!harness.picture()?.image());
};

const pointer = (type: string, x: number, y: number) => {
  const element = harness.mapElement()!;
  const { left, top } = element.getBoundingClientRect();
  element.dispatchEvent(
    new PointerEvent(type, {
      pointerId: 1,
      button: 0,
      bubbles: true,
      clientX: left + x,
      clientY: top + y,
    })
  );
};

const center = () => {
  const { stage } = harness;
  return {
    x: (stage.width() / 2 - stage.x()) / stage.scaleX(),
    y: (stage.height() / 2 - stage.y()) / stage.scaleY(),
  };
};

const expectCenter = (x: number, y: number) => {
  expect(center().x).toBeCloseTo(x, -1);
  expect(center().y).toBeCloseTo(y, -1);
};

describe('stage minimap navigation', () => {
  it('centers the view on a click outside the outline', async () => {
    await started();

    pointer('pointerdown', 150, 100);
    pointer('pointerup', 150, 100);

    expectCenter(1200, 800);
    expect(harness.emitted).toContain('onStageMove');
    expect(updateMinimumZoomStep).toHaveBeenCalled();
  });

  it('centers the view on a click inside the outline', async () => {
    await started();

    pointer('pointerdown', 20, 15);
    expectCenter(400, 300);
    pointer('pointerup', 21, 15);

    expectCenter(160, 120);
  });

  it('drags the outline keeping the grabbed point', async () => {
    await started();

    pointer('pointerdown', 20, 15);
    pointer('pointermove', 70, 40);

    expectCenter(800, 500);
    expect(isStageMoving(harness.stage)).toBe(true);
    pointer('pointerup', 70, 40);
    expectCenter(800, 500);
    expect(isStageMoving(harness.stage)).toBe(false);
  });

  it('keeps the scale of the map until the pointer is released', async () => {
    await started();
    const width = harness.picture().width();

    pointer('pointerdown', 20, 15);
    // out of the map
    pointer('pointermove', 420, 15);
    await new Promise((resolve) => setTimeout(resolve, 100));
    expectCenter(3600, 300);
    expect(harness.picture().width()).toBe(width);
    pointer('pointermove', 420, 15);
    expectCenter(3600, 300);

    pointer('pointerup', 420, 15);
    await waitFor(() => harness.picture().width() < width);
  });

  it('centers first when the drag starts outside the outline', async () => {
    await started();

    pointer('pointerdown', 150, 100);
    expectCenter(1200, 800);
    pointer('pointermove', 160, 100);
    expectCenter(1280, 800);
    pointer('pointerup', 160, 100);
  });

  it('does not scroll the page on touch', async () => {
    await started();

    expect(harness.mapElement()!.style.touchAction).toBe('none');
  });

  it('does nothing while disabled', async () => {
    await started();
    harness.plugin.disable();
    harness.mapElement()!.style.display = '';

    pointer('pointerdown', 150, 100);
    pointer('pointerup', 150, 100);

    expectCenter(400, 300);
  });
});
