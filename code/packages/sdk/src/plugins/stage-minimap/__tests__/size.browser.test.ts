// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { afterEach, describe, expect, it } from 'vitest';
import { createHarness, rect, sleep, waitFor, type Harness } from './harness';

let harness: Harness;

afterEach(() => harness?.dispose());

const frame = () =>
  new Promise((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(resolve))
  );

const drawn = () => waitFor(() => !!harness.picture()?.image());

const started = async (
  options: Parameters<typeof createHarness>[0] = {},
  attrs: Parameters<typeof rect>[0] = {}
) => {
  harness = createHarness(options);
  harness.mainLayer.add(rect(attrs));
  harness.start();
  await drawn();
};

const mapCanvas = () => harness.mapElement()!.querySelector('canvas')!;

const expectSize = (width: number, height: number) => {
  const element = harness.mapElement()!;
  expect(element.style.width).toBe(`${width}px`);
  expect(element.style.height).toBe(`${height}px`);
  expect(harness.mapStage()!.size()).toEqual({ width, height });
  expect(mapCanvas().width).toBe(Math.floor(width * window.devicePixelRatio));
  expect(mapCanvas().height).toBe(Math.floor(height * window.devicePixelRatio));
};

// from board coordinates to map pixels, read from the outline
const transform = () => {
  const { stage } = harness;
  const outline = harness.outline();
  const scale = outline.width() / (stage.width() / stage.scaleX());

  return {
    scale,
    x: outline.x() + (stage.x() / stage.scaleX()) * scale,
    y: outline.y() + (stage.y() / stage.scaleY()) * scale,
  };
};

const center = () => {
  const { stage } = harness;
  return {
    x: (stage.width() / 2 - stage.x()) / stage.scaleX(),
    y: (stage.height() / 2 - stage.y()) / stage.scaleY(),
  };
};

const pointer = (type: string, x: number, y: number) => {
  const element = harness.mapElement()!;
  const box = element.getBoundingClientRect();
  const size = harness.mapStage()!.size();
  element.dispatchEvent(
    new PointerEvent(type, {
      pointerId: 1,
      button: 0,
      bubbles: true,
      clientX: box.left + (x * box.width) / size.width,
      clientY: box.top + (y * box.height) / size.height,
    })
  );
};

describe('stage minimap size', () => {
  it('has exactly the configured size, whatever the stage does', async () => {
    await started({ config: { width: 320, height: 180 } });
    expectSize(320, 180);

    harness.stage.size({ width: 300, height: 900 });
    await frame();

    expectSize(320, 180);
  });

  it('fits a tall stage in a wide map without stretching it', async () => {
    harness = createHarness({
      config: { width: 320, height: 180, fitToContentPadding: 10 },
    });
    harness.stage.size({ width: 300, height: 900 });
    harness.mainLayer.add(rect({ width: 300, height: 900 }));
    harness.start();
    await drawn();

    const picture = harness.picture();
    const outline = harness.outline();
    expect(picture.width() / picture.height()).toBeCloseTo(1 / 3, 5);
    expect(outline.width() / outline.height()).toBeCloseTo(1 / 3, 5);
    expect(outline.y()).toBeCloseTo(10, 5);
    expect(outline.height()).toBeCloseTo(160, 5);
    expect(outline.x() + outline.width() / 2).toBeCloseTo(160, 5);
    expect(picture.x()).toBeCloseTo(outline.x(), 5);

    await waitFor(() => harness.pixel(160, 90)[0] > 200);
    expect(harness.pixel(40, 90)[3]).toBe(0);
    expect(harness.pixel(280, 90)[3]).toBe(0);
  });

  it('resizes and redraws at once', async () => {
    await started();
    const first = harness.picture().image();

    harness.plugin.setSize(400, 100);

    expectSize(400, 100);
    expect(harness.picture().image()).not.toBe(first);
    // the rectangle is the top left quarter of the view, centred in the map
    expect(harness.pixel(166, 25)[0]).toBeGreaterThan(200);
    const image = harness.picture().image() as HTMLCanvasElement;
    expect(image.height).toBeCloseTo(100 * window.devicePixelRatio, -1);
  });

  it('follows the stage again without a height', async () => {
    await started({ config: { height: 50 } });
    expectSize(200, 50);

    harness.plugin.setSize(400);
    expectSize(400, 300);

    harness.stage.size({ width: 800, height: 400 });
    await frame();
    expectSize(400, 200);
  });

  it('takes a size set before the map exists', async () => {
    harness = createHarness({ containerReady: false });
    harness.mainLayer.add(rect());
    harness.start();

    harness.plugin.setSize(120, 80);
    harness.setContainerReady();
    harness.emit('onRender');
    await drawn();

    expectSize(120, 80);
  });

  it('ignores sizes that are not finite and positive', async () => {
    await started({ config: { height: 120 } });
    const first = harness.picture().image();

    for (const bad of [0, -1, NaN, Infinity]) {
      harness.plugin.setSize(bad, 100);
      harness.plugin.setSize(100, bad);
      harness.plugin.setSize(bad);
    }

    expectSize(200, 120);
    expect(harness.picture().image()).toBe(first);
  });

  it('keeps a size set while disabled for when it is enabled', async () => {
    await started();
    const first = harness.picture().image();
    harness.plugin.disable();

    harness.plugin.setSize(320, 180);
    await sleep(700);
    expectSize(320, 180);
    expect(harness.mapElement()!.style.display).toBe('none');
    expect(harness.picture().image()).toBe(first);

    harness.plugin.enable();
    await waitFor(() => harness.picture().image() !== first);
  });

  it.each(['none', 'scale(1.5)', 'scale(2, 0.5)'])(
    'reaches the point under the pointer on a tall stage, CSS %s',
    async (css) => {
      harness = createHarness({ config: { width: 320, height: 180 } });
      harness.stage.size({ width: 300, height: 900 });
      harness.mainLayer.add(rect({ width: 1600, height: 1200 }));
      harness.start();
      await drawn();
      harness.mapElement()!.style.transform = css;

      const { scale, x, y } = transform();
      pointer('pointerdown', 250, 40);
      pointer('pointerup', 250, 40);

      expect(center().x).toBeCloseTo((250 - x) / scale, 0);
      expect(center().y).toBeCloseTo((40 - y) / scale, 0);

      await frame();
      const after = transform();
      const outline = harness.outline();
      const start = {
        x: outline.x() + outline.width() / 2,
        y: outline.y() + outline.height() / 2,
      };
      const before = center();
      pointer('pointerdown', start.x, start.y);
      pointer('pointermove', start.x - 30, start.y + 20);
      pointer('pointerup', start.x - 30, start.y + 20);

      expect(center().x).toBeCloseTo(before.x - 30 / after.scale, 0);
      expect(center().y).toBeCloseTo(before.y + 20 / after.scale, 0);
    }
  );

  it('ends a press when the size changes', async () => {
    await started({}, { width: 1600, height: 1200 });
    pointer('pointerdown', 20, 15);

    harness.plugin.setSize(320, 180);
    const before = center();
    pointer('pointermove', 100, 90);

    expect(center()).toEqual(before);
  });

  it('works in a container that starts detached and is moved', async () => {
    await started(
      { detached: true, config: { width: 320, height: 180 } },
      { width: 1600, height: 1200 }
    );
    expect(harness.mapContainer.isConnected).toBe(false);
    const sidebar = document.createElement('div');
    const card = document.createElement('div');
    card.style.cssText = 'position:fixed;right:0;bottom:0';
    document.body.append(sidebar, card);

    try {
      for (const parent of [sidebar, card]) {
        parent.appendChild(harness.mapContainer);
        expectSize(320, 180);
        expect(harness.mapContainer.children).toHaveLength(1);
        await waitFor(() => harness.pixel(160, 90)[3] > 0);

        const { scale, x, y } = transform();
        pointer('pointerdown', 40, 30);
        pointer('pointerup', 40, 30);
        expect(center().x).toBeCloseTo((40 - x) / scale, 0);
        expect(center().y).toBeCloseTo((30 - y) / scale, 0);
        await frame();
      }
    } finally {
      sidebar.remove();
      card.remove();
    }
  });
});
