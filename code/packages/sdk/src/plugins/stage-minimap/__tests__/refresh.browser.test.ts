// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { afterEach, describe, expect, it } from 'vitest';
import { createHarness, rect, sleep, waitFor, type Harness } from './harness';
import { beginStageMotion, endStageMotion } from '@/utils/stage-motion';

let harness: Harness;

afterEach(() => harness?.dispose());

const image = () => harness.picture().image();

const started = async () => {
  harness = createHarness();
  harness.mainLayer.add(rect());
  harness.start();
  await waitFor(() => !!image());
  return image();
};

const press = (type: string, target: EventTarget) =>
  target.dispatchEvent(new PointerEvent(type, { pointerId: 7, bubbles: true }));

describe('stage minimap refresh', () => {
  it('waits for the pointer to be released', async () => {
    const first = await started();

    press('pointerdown', harness.stage.container());
    harness.emit('onRender');
    await sleep(800);
    expect(image()).toBe(first);

    press('pointerup', window);
    await waitFor(() => image() !== first);
  });

  it('waits for the stage to stop moving', async () => {
    const first = await started();
    const options = {
      lowResolutionWhileMoving: { enabled: false, pixelRatioFactor: 1 },
    };

    beginStageMotion(harness.stage, 'panning', options);
    harness.emit('onRender');
    await sleep(800);
    expect(image()).toBe(first);

    endStageMotion(harness.stage, 'panning');
    await waitFor(() => image() !== first);
  });

  it('draws once for a burst of changes, at most every 500 ms', async () => {
    const first = await started();
    const drawnAt = performance.now();

    harness.emit('onStateChange');
    harness.emit('onRender');
    harness.emit('onRender');
    await waitFor(() => image() !== first);
    expect(performance.now() - drawnAt).toBeGreaterThan(350);

    const second = image();
    await sleep(800);
    expect(image()).toBe(second);
  });

  it('refreshes when something finishes loading', async () => {
    const first = await started();

    harness.emit('onAsyncElementChange');
    await waitFor(() => image() !== first);
    expect(image()).toBeDefined();
  });

  it('shows no content once the board is emptied', async () => {
    await started();

    harness.mainLayer.destroyChildren();
    harness.emit('onRender');
    await waitFor(() => harness.picture().visible() === false);

    // the map repaints on the next animation frame
    await waitFor(() => harness.pixel(50, 37)[3] === 0);
    expect(harness.outline().width()).toBeGreaterThan(0);
  });
});
