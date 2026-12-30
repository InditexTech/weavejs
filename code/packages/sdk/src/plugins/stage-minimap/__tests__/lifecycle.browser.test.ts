// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { afterEach, describe, expect, it } from 'vitest';
import { createHarness, rect, sleep, waitFor, type Harness } from './harness';

let harness: Harness;

afterEach(() => harness?.dispose());

const listening = () =>
  [...harness.listeners.values()].reduce((sum, set) => sum + set.size, 0);

describe('stage minimap lifecycle', () => {
  it('appears on init, without any other plugin', async () => {
    harness = createHarness();
    harness.mainLayer.add(rect());
    harness.plugin.onInit();

    await waitFor(() => harness.picture()?.visible() === true);
    expect(harness.mapContainer.children).toHaveLength(1);
  });

  it('appears once its container exists', async () => {
    harness = createHarness({ containerReady: false });
    harness.mainLayer.add(rect());
    harness.start();
    expect(harness.mapElement()).toBeNull();

    harness.setContainerReady();
    harness.emit('onRender');

    await waitFor(() => harness.picture()?.visible() === true);
  });

  it('is hidden and idle while disabled, and current once enabled', async () => {
    harness = createHarness();
    harness.mainLayer.add(rect());
    harness.start();
    await waitFor(() => !!harness.picture()?.image());
    const first = harness.picture().image();

    harness.plugin.disable();
    harness.emit('onRender');
    await sleep(700);
    expect(harness.mapElement()!.style.display).toBe('none');
    expect(harness.picture().image()).toBe(first);

    harness.plugin.enable();
    expect(harness.mapElement()!.style.display).toBe('');
    await waitFor(() => harness.picture().image() !== first);
  });

  it('removes what it created when the instance is destroyed', () => {
    harness = createHarness();
    harness.start();
    const stage = harness.mapStage()!;

    harness.abort();

    expect(harness.mapElement()).toBeNull();
    expect(listening()).toBe(0);
    expect(stage.getLayers()).toHaveLength(0);
  });

  it('keeps one map and no extra listeners after switching room', async () => {
    harness = createHarness();
    harness.mainLayer.add(rect());
    harness.start();
    const before = listening();

    harness.abort();
    harness.start();

    expect(listening()).toBe(before);
    expect(harness.mapContainer.children).toHaveLength(1);
    await waitFor(() => harness.picture()?.visible() === true);
  });
});
