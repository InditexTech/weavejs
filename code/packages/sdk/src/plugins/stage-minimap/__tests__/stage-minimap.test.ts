// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment jsdom

// Behavior of the plugin in Node. What depends on the browser engine, such as
// the pixels of the picture, is in the `*.browser.test.ts` files.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Konva from 'konva';
import { createHarness, rect, MAP_WIDTH, type Harness } from './harness';
import { fitTransform, toMap, unionBoxes } from '../geometry';
import { beginStageMotion, endStageMotion } from '@/utils/stage-motion';

let harness: Harness;
const updateMinimumZoomStep = vi.fn();
const getPerformanceConfig = vi.fn(() => ({
  lowResolutionWhileMoving: { enabled: false, pixelRatioFactor: 1 },
}));

beforeEach(() => {
  vi.useFakeTimers();
  updateMinimumZoomStep.mockClear();
});

afterEach(() => {
  harness?.dispose();
  vi.useRealTimers();
});

const settle = () => vi.advanceTimersByTimeAsync(800);

const image = () => harness.picture().image();

const started = async (
  options: Parameters<typeof createHarness>[0] = {},
  attrs: Parameters<typeof rect>[0] = { width: 1600, height: 1200 }
) => {
  harness = createHarness({
    plugins: {
      stageZoom: { updateMinimumZoomStep },
      stagePanning: { getPerformanceConfig },
    },
    ...options,
  });
  harness.mainLayer.add(rect(attrs));
  harness.start();
  // jsdom has no layout
  const element = harness.mapElement();
  if (element) {
    element.getBoundingClientRect = () => new DOMRect(0, 0, MAP_WIDTH, 150);
  }
  await settle();
};

const pointer = (
  type: string,
  x: number,
  y: number,
  target: EventTarget = harness.mapElement()!
) => {
  const event = new MouseEvent(type, {
    button: 0,
    bubbles: true,
    cancelable: true,
    clientX: x,
    clientY: y,
  });
  Object.defineProperty(event, 'pointerId', { value: 1 });
  target.dispatchEvent(event);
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

describe('minimap geometry', () => {
  it('unites boxes and fits them in the map with a padding', () => {
    const box = unionBoxes(
      { x: -100, y: 0, width: 100, height: 100 },
      { x: 100, y: 50, width: 100, height: 100 }
    );
    expect(box).toEqual({ x: -100, y: 0, width: 300, height: 150 });

    const transform = fitTransform(box, { width: 320, height: 200 }, 10);
    expect(toMap(box, transform)).toEqual({
      x: 10,
      y: 25,
      width: 300,
      height: 150,
    });
  });

  it('never lets the padding take the whole map', () => {
    const box = { x: 0, y: 0, width: 100, height: 100 };

    expect(
      fitTransform(box, { width: 10, height: 10 }, 50).scale
    ).toBeGreaterThan(0);
  });
});

describe('stage minimap', () => {
  it('draws the board once it starts', async () => {
    await started();

    expect(harness.picture().visible()).toBe(true);
    expect(image()).toBeDefined();
    expect(harness.mapElement()!.style.width).toBe(`${MAP_WIDTH}px`);
    expect(harness.mapElement()!.style.height).toBe('150px');
  });

  it('leaves out temporary shapes and comments', async () => {
    await started({}, { nodeType: 'comment' });

    expect(harness.picture().visible()).toBe(false);
  });

  it('leaves overlay layers out without hiding them', async () => {
    await started({}, { nodeType: 'comment' });
    const overlay = new Konva.Layer();
    overlay.add(rect());
    harness.stage.add(overlay);
    const hide = vi.spyOn(overlay, 'hide');

    harness.emit('onRender');
    await settle();

    expect(harness.picture().visible()).toBe(false);
    expect(hide).not.toHaveBeenCalled();
  });

  it('leaves out overlay items of the board layer', async () => {
    await started({}, { weaveOverlayLayer: true });

    expect(harness.picture().visible()).toBe(false);
  });

  it('waits for its container', async () => {
    await started({ containerReady: false });
    expect(harness.mapElement()).toBeNull();

    harness.setContainerReady();
    harness.emit('onRender');
    await settle();

    expect(harness.picture().visible()).toBe(true);
  });

  it('waits for the board to be still before drawing again', async () => {
    await started();
    const first = image();
    const board = harness.stage.container();

    pointer('pointerdown', 0, 0, board);
    harness.emit('onRender');
    await settle();
    expect(image()).toBe(first);

    pointer('pointerup', 0, 0, window);
    beginStageMotion(harness.stage, 'panning', getPerformanceConfig());
    await settle();
    expect(image()).toBe(first);

    endStageMotion(harness.stage, 'panning');
    await settle();
    expect(image()).not.toBe(first);
  });

  it('keeps the last picture when a draw fails', async () => {
    await started();
    const first = image();
    harness.mainLayer.findOne('Rect')!.getClientRect = () => {
      throw new Error('broken node');
    };

    harness.emit('onRender');
    await settle();

    expect(image()).toBe(first);
  });

  it('is hidden and idle while disabled', async () => {
    await started();
    const first = image();

    harness.plugin.disable();
    harness.emit('onRender');
    pointer('pointerdown', 150, 100);
    await settle();
    expect(harness.mapElement()!.style.display).toBe('none');
    expect(image()).toBe(first);
    expectCenter(400, 300);

    harness.plugin.enable();
    await settle();
    expect(harness.mapElement()!.style.display).toBe('');
    expect(image()).not.toBe(first);
  });

  it('starts hidden when disabled before its container exists', async () => {
    await started({ containerReady: false });
    harness.plugin.disable();

    harness.setContainerReady();
    harness.emit('onRender');

    expect(harness.mapElement()!.style.display).toBe('none');
  });

  it('moves the outline and resizes with the stage', async () => {
    await started();
    const first = image();
    const x = harness.outline().x();

    harness.stage.position({ x: -100, y: 0 });
    await settle();
    expect(harness.outline().x()).not.toBe(x);
    expect(image()).toBe(first);

    harness.stage.size({ width: 800, height: 400 });
    await settle();
    expect(harness.mapElement()!.style.height).toBe('100px');
    expect(image()).not.toBe(first);
  });

  it('removes what it created when the instance is destroyed', async () => {
    await started();
    pointer('pointerdown', 20, 15);
    pointer('pointermove', 70, 40);
    harness.stage.position({ x: -10, y: 0 });

    harness.abort();

    expect(harness.mapElement()).toBeNull();
    expect([...harness.listeners.values()].every((set) => set.size === 0)).toBe(
      true
    );
  });
});

describe('stage minimap size', () => {
  const size = () => harness.mapStage()!.size();

  it('takes the configured height, whatever the stage does', async () => {
    await started({ config: { height: 120 } });
    harness.stage.size({ width: 300, height: 900 });
    await settle();

    expect(size()).toEqual({ width: MAP_WIDTH, height: 120 });
  });

  it('resizes and redraws at once', async () => {
    await started();
    const first = image();

    harness.plugin.setSize(320, 180);
    expect(size()).toEqual({ width: 320, height: 180 });
    expect(image()).not.toBe(first);

    harness.plugin.setSize(400);
    expect(size()).toEqual({ width: 400, height: 300 });
  });

  it('keeps a size set before the map exists', async () => {
    await started({ containerReady: false });
    harness.plugin.setSize(120, 80);
    harness.setContainerReady();
    harness.emit('onRender');

    expect(size()).toEqual({ width: 120, height: 80 });
  });

  it('ignores sizes that are not finite and positive', async () => {
    await started();

    harness.plugin.setSize(0);
    harness.plugin.setSize(100, -1);
    harness.plugin.setSize(Infinity, 100);
    harness.plugin.setSize(100, NaN);

    expect(size()).toEqual({ width: MAP_WIDTH, height: 150 });
  });

  it('only resizes while disabled, and ends a press', async () => {
    await started();
    const first = image();
    pointer('pointerdown', 20, 15);

    harness.plugin.setSize(320, 180);
    harness.plugin.disable();
    harness.plugin.setSize(100, 100);
    pointer('pointermove', 90, 90);

    expectCenter(400, 300);
    expect(size()).toEqual({ width: 100, height: 100 });
    expect(image()).not.toBe(first);
  });
});

describe('stage minimap navigation', () => {
  it('centers the view on a click', async () => {
    await started();

    pointer('pointerdown', 150, 100);
    pointer('pointerup', 150, 100);
    expectCenter(1200, 800);

    await settle();
    pointer('pointerdown', 100, 75);
    pointer('pointerup', 100, 75);
    expect(harness.emitted).toContain('onStageMove');
    expect(updateMinimumZoomStep).toHaveBeenCalledTimes(2);
  });

  it('drags the outline like a pan', async () => {
    await started();

    pointer('pointerdown', 20, 15);
    pointer('pointermove', 21, 15);
    expectCenter(400, 300);
    pointer('pointermove', 70, 40);
    pointer('pointerup', 70, 40);

    expectCenter(800, 500);
    expect(getPerformanceConfig).toHaveBeenCalled();
  });

  it('stops when the pointer is cancelled', async () => {
    await started();

    pointer('pointerdown', 20, 15);
    pointer('pointercancel', 20, 15);
    pointer('pointermove', 70, 40);
    expectCenter(400, 300);

    pointer('pointerdown', 20, 15);
    pointer('lostpointercapture', 20, 15);
    pointer('pointermove', 70, 40);
    expectCenter(400, 300);
  });
});
