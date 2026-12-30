// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { afterEach, describe, expect, it, vi } from 'vitest';
import Konva from 'konva';
// first, so the import cycle between plugins and the core resolves
import '@/weave';
import { WEAVE_FULL_RESOLUTION_LAYER_ATTR } from '@/constants';
import { WeaveStageGridPlugin } from '../stage-grid';
import type { WeaveStageGridPluginConfig } from '../types';

const WIDTH = 400;
const HEIGHT = 300;
const RED = 'rgb(255, 0, 0)';
const BLUE = 'rgb(0, 0, 255)';
const GREEN = 'rgb(0, 255, 0)';
const COLORS = {
  gridColor: BLUE,
  gridMajorColor: GREEN,
  gridOriginColor: RED,
};

let dispose: (() => void) | undefined;

afterEach(() => dispose?.());

const frame = () =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
  );

type Options = {
  config?: Partial<WeaveStageGridPluginConfig>;
  withoutLayer?: boolean;
  position?: { x: number; y: number };
};

async function setup(options: Options = {}) {
  const container = document.createElement('div');
  document.body.append(container);
  const stage = new Konva.Stage({ container, width: WIDTH, height: HEIGHT });
  stage.position(options.position ?? { x: 0, y: 0 });

  const gridLayer = new Konva.Layer({ id: 'gridLayer' });
  if (!options.withoutLayer) stage.add(gridLayer);

  const listeners: Record<string, (() => void)[]> = {};
  const events: unknown[] = [];
  const warn = vi.fn();
  const instance = {
    getStage: () => stage,
    getPlugin: () => undefined,
    isServerSide: () => false,
    addEventListener: (event: string, listener: () => void) =>
      (listeners[event] ??= []).push(listener),
    emitEvent: (_event: string, payload: unknown) => events.push(payload),
    getChildLogger: () => ({ debug: vi.fn(), warn }),
  };

  const plugin = new WeaveStageGridPlugin({ config: options.config });
  plugin.register(instance as never);
  plugin.onInit();
  await frame();

  dispose = () => {
    stage.destroy();
    container.remove();
  };

  // the most opaque pixel around a point given in CSS pixels
  const pixel = (x: number, y: number) => {
    const canvas = gridLayer.getCanvas();
    const ratio = canvas.getPixelRatio();
    const data = canvas
      .getContext()
      ._context.getImageData(
        (x - 1) * ratio,
        (y - 1) * ratio,
        2 * ratio,
        2 * ratio
      ).data;
    let best = [0, 0, 0, 0];
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] > best[3]) best = Array.from(data.slice(i, i + 4));
    }
    return best;
  };
  const alpha = (x: number, y: number) => pixel(x, y)[3];
  // the single device pixel where two lines cross
  const crossing = (x: number, y: number) => {
    const canvas = gridLayer.getCanvas();
    const ratio = canvas.getPixelRatio();
    return Array.from(
      canvas.getContext()._context.getImageData(x * ratio, y * ratio, 1, 1).data
    );
  };

  return {
    stage,
    gridLayer,
    plugin,
    listeners,
    events,
    warn,
    pixel,
    alpha,
    crossing,
  };
}

const isRed = ([r, , b, a]: number[]) => r > 200 && b < 90 && a > 0;
const isGreen = ([r, g, , a]: number[]) => g > 200 && r < 90 && a > 0;
const isBlue = ([r, , b, a]: number[]) => b > 200 && r < 90 && a > 0;

describe('stage grid drawing', () => {
  it('draws the grid on load, without any interaction', async () => {
    const { pixel } = await setup({ config: COLORS });

    expect(isBlue(pixel(20, 10))).toBe(true);
    expect(isRed(pixel(0, 10))).toBe(true);
  });

  it('covers the whole board after it grows', async () => {
    const { stage, pixel } = await setup({ config: COLORS });

    stage.size({ width: WIDTH * 8, height: HEIGHT });
    await frame();

    expect(isBlue(pixel(3020, 10))).toBe(true);
  });

  it('keeps the origin axes on top of the grid lines', async () => {
    const { crossing } = await setup({
      config: COLORS,
      position: { x: 100, y: 100 },
    });

    expect(isRed(crossing(100, 140))).toBe(true);
    expect(isRed(crossing(140, 100))).toBe(true);
  });

  it('draws major lines every gridMajorEvery lines', async () => {
    const { pixel } = await setup({ config: { ...COLORS, gridMajorEvery: 5 } });

    expect(isGreen(pixel(100, 10))).toBe(true);
    expect(isBlue(pixel(120, 10))).toBe(true);
  });

  it.each([0.25, 3])('covers the same area with gridStroke %s', async (w) => {
    const { pixel } = await setup({ config: { ...COLORS, gridStroke: w } });

    expect(pixel(380, 290)[3]).toBeGreaterThan(0);
  });

  it.each(['lines', 'dots', 'crosses'] as const)(
    'spaces %s by the same rule, with a fading finer level',
    async (type) => {
      const { stage, alpha, plugin } = await setup({
        config: { ...COLORS, type, gridDotRadius: 3 },
        position: { x: 10, y: 10 },
      });
      stage.scale({ x: 1.5, y: 1.5 });
      await frame();

      expect(plugin.getSpacing()).toBe(20);
      // 30px is the grid, 15px the finer level at half opacity
      const lines = type === 'lines';
      const solid = lines ? alpha(40, 33) : alpha(40, 40);
      const faded = lines ? alpha(25, 33) : alpha(25, 40);
      expect(solid).toBeGreaterThan(200);
      expect(faded).toBeGreaterThan(60);
      expect(faded).toBeLessThan(200);
      expect(alpha(33, 48)).toBe(0);
    }
  );

  it('marks the origin of dots with a cross only', async () => {
    const { pixel } = await setup({
      config: { ...COLORS, type: 'dots' },
      position: { x: 100, y: 100 },
    });

    expect(isRed(pixel(106, 100))).toBe(true);
    expect(isBlue(pixel(100, 140))).toBe(true);
  });

  it('follows the ruler steps in rulers mode', async () => {
    const { stage, pixel, plugin } = await setup({
      config: { ...COLORS, spacingMode: 'rulers' },
    });
    stage.scale({ x: 1.5, y: 1.5 });
    await frame();

    // labels every 50, ticks every 10
    expect(plugin.getSpacing()).toBe(10);
    expect(isGreen(pixel(75, 10))).toBe(true);
    expect(isBlue(pixel(15, 10))).toBe(true);
  });

  it('keeps the colors of the app across themes', async () => {
    const { pixel, plugin } = await setup({ config: { gridColor: BLUE } });

    plugin.setTheme('dark');
    await frame();

    expect(isBlue(pixel(20, 10))).toBe(true);
    expect(plugin.getStyle().gridMajorColor).toBe('rgba(226, 232, 245, 0.16)');
  });

  it('is removed while disabled and comes back', async () => {
    const { alpha, plugin } = await setup({ config: COLORS });

    plugin.toggle();
    await frame();
    expect(alpha(20, 10)).toBe(0);

    plugin.toggle();
    await frame();
    expect(alpha(20, 10)).toBeGreaterThan(0);
  });

  it('never takes pointer input and stays sharp while moving', async () => {
    const { stage, gridLayer } = await setup();

    expect(gridLayer.listening()).toBe(false);
    expect(gridLayer.getAttr(WEAVE_FULL_RESOLUTION_LAYER_ATTR)).toBe(true);
    expect(stage.getIntersection({ x: 20, y: 10 })).toBeNull();
  });

  it('draws again on a new grid layer', async () => {
    const { stage, gridLayer, listeners } = await setup({ config: COLORS });

    gridLayer.destroy();
    const next = new Konva.Layer({ id: 'gridLayer' });
    stage.add(next);
    listeners.onStateChange.forEach((listener) => listener());

    expect(next.getChildren()).toHaveLength(1);
  });

  it('warns once when the room has no grid layer', async () => {
    const { plugin, warn } = await setup({ withoutLayer: true });

    plugin.renderGrid();
    plugin.renderGrid();

    expect(warn).toHaveBeenCalledOnce();
  });
});

describe('stage grid changes', () => {
  it('notifies each change once', async () => {
    const { plugin, events } = await setup();

    plugin.setGridSize(8);
    plugin.setGridSize(8);
    plugin.setGridSize(0);

    expect(events).toEqual([
      {
        enabled: true,
        type: 'lines',
        dotType: 'circle',
        theme: 'light',
        spacingMode: 'adaptive',
        gridSize: 8,
      },
    ]);
  });

  it('does not notify silent changes', async () => {
    const { plugin, events } = await setup();

    plugin.disable({ silent: true });
    plugin.enable({ silent: true });

    expect(events).toHaveLength(0);
  });
});
