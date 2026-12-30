// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// Logic only, what is painted is checked in stage-grid.browser.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/weave', () => ({ Weave: class Weave {} }));
vi.mock('konva', () => {
  class Shape {
    parent: unknown = null;
    constructor(public config: Record<string, never>) {}
    getLayer() {
      return this.parent;
    }
    visible = vi.fn();
  }
  return { default: { Shape } };
});

import { WeaveStageGridPlugin } from '../stage-grid';
import { WEAVE_GRID_DEFAULT_STYLES } from '../constants';
import type { WeaveStageGridPluginConfig } from '../types';

const context = () => ({
  save: vi.fn(),
  restore: vi.fn(),
  setTransform: vi.fn(),
  scale: vi.fn(),
  beginPath: vi.fn(),
  moveTo: vi.fn(),
  lineTo: vi.fn(),
  arc: vi.fn(),
  rect: vi.fn(),
  fill: vi.fn(),
  stroke: vi.fn(),
  fillRect: vi.fn(),
  createPattern: vi.fn(() => ({ setTransform: vi.fn() })),
});

type Shape = {
  visible: ReturnType<typeof vi.fn>;
  parent: unknown;
  config: {
    visible: boolean;
    sceneFunc: (context: unknown, shape: unknown) => void;
  };
};

let tileContext: ReturnType<typeof context>;

beforeEach(() => {
  tileContext = context();
  vi.stubGlobal(
    'Path2D',
    class {
      moveTo = vi.fn();
      lineTo = vi.fn();
    }
  );
  vi.stubGlobal(
    'DOMMatrix',
    class {
      translate = () => this;
      scale = () => this;
    }
  );
  vi.stubGlobal('document', {
    createElement: () => ({
      width: 0,
      height: 0,
      getContext: () => tileContext,
    }),
  });
});

afterEach(() => vi.unstubAllGlobals());

function setup(
  config?: Partial<WeaveStageGridPluginConfig>,
  options: { server?: boolean; withoutLayer?: boolean; scale?: number } = {}
) {
  let shape: Shape | undefined;
  const layer = {
    add: vi.fn((added: Shape) => {
      shape = added;
      added.parent = layer;
    }),
    listening: vi.fn(),
    setAttr: vi.fn(),
    batchDraw: vi.fn(),
    getCanvas: () => ({ getPixelRatio: () => 1 }),
  };
  const scale = options.scale ?? 1;
  const stage = {
    findOne: () => (options.withoutLayer ? undefined : layer),
    width: () => 400,
    height: () => 300,
    x: () => 100,
    y: () => 100,
    scaleX: () => scale,
    scaleY: () => scale,
    getAttr: () => undefined,
  };
  const warn = vi.fn();
  const emitEvent = vi.fn();
  const instance = {
    getStage: () => stage,
    getPlugin: () => undefined,
    isServerSide: () => !!options.server,
    addEventListener: vi.fn(),
    emitEvent,
    getChildLogger: () => ({ debug: vi.fn(), warn }),
  };

  const plugin = new WeaveStageGridPlugin({ config });
  plugin.register(instance as never);
  plugin.onInit();

  const paint = () => {
    const main = context();
    shape!.config.sceneFunc({ _context: main }, shape);
    return main;
  };

  return { plugin, layer, emitEvent, warn, paint, shape: () => shape };
}

describe('WeaveStageGridPlugin', () => {
  it('has its name and layer name', () => {
    const { plugin } = setup();

    expect(plugin.getName()).toBe('stageGrid');
    expect(plugin.getLayerName()).toBe('gridLayer');
  });

  it('adds one shape to the grid layer, which stops listening', () => {
    const { plugin, layer } = setup();

    plugin.onRender();

    expect(layer.add).toHaveBeenCalledOnce();
    expect(layer.listening).toHaveBeenCalledWith(false);
  });

  it('draws nothing on the server', () => {
    const { plugin, layer } = setup(undefined, { server: true });

    plugin.renderGrid();

    expect(layer.add).not.toHaveBeenCalled();
  });

  it('warns once without a grid layer', () => {
    const { plugin, warn } = setup(undefined, { withoutLayer: true });

    plugin.renderGrid();

    expect(warn).toHaveBeenCalledOnce();
  });

  it('strokes the four levels of lines', () => {
    const { paint } = setup(undefined, { scale: 1.5 });

    expect(paint().stroke).toHaveBeenCalledTimes(4);
  });

  it.each([
    ['dots', 'circle', 'arc'],
    ['dots', 'square', 'rect'],
    ['crosses', 'circle', 'lineTo'],
  ] as const)('fills %s of shape %s with one pattern', (type, dot, call) => {
    const { paint } = setup({ type, gridDotType: dot }, { scale: 1.5 });

    const main = paint();
    paint();

    expect(main.fillRect).toHaveBeenCalledOnce();
    // one mark of the grid and three of the finer level, built once
    expect(tileContext[call]).toHaveBeenCalledTimes(call === 'lineTo' ? 8 : 4);
  });

  it.each([
    [0.3, 80],
    [0.5, 40],
    [1, 20],
    [2, 20],
    [4, 10],
    [100, 1.25],
  ])('spaces the grid for zoom %s', (scale, spacing) => {
    const { plugin } = setup(undefined, { scale });

    expect(plugin.getSpacing()).toBe(spacing);
    expect(plugin.getShapeAdaptiveSpacing(20, scale)).toBe(spacing);
  });

  it('uses the ruler ticks in rulers mode', () => {
    const { plugin } = setup({ spacingMode: 'rulers' }, { scale: 1.5 });

    expect(plugin.getSpacing()).toBe(10);
  });

  it('ignores a grid size that is not positive', () => {
    const { plugin } = setup({ gridSize: 0 });

    plugin.setGridSize(-1);

    expect(plugin.getGridSize()).toBe(20);
  });

  it('takes the colors of the theme and type the app did not set', () => {
    const { plugin } = setup({ gridColor: 'red' });

    plugin.setType('dots');
    plugin.setTheme('dark');

    expect(plugin.getStyle()).toEqual({
      ...WEAVE_GRID_DEFAULT_STYLES.dark.points,
      gridColor: 'red',
    });
  });

  it('changes the style and ignores undefined values', () => {
    const { plugin } = setup();

    plugin.setStyle({ gridStroke: 2, gridColor: undefined });

    expect(plugin.getStyle().gridStroke).toBe(2);
    expect(plugin.getStyle().gridColor).toBe(
      WEAVE_GRID_DEFAULT_STYLES.light.lines.gridColor
    );
  });

  it('notifies changes, not repeated nor silent ones', () => {
    const { plugin, emitEvent } = setup();

    plugin.setDotsType('square');
    plugin.setDotsType('square');
    plugin.setSpacingMode('rulers');
    plugin.disable({ silent: true });
    plugin.enable({ silent: true });
    plugin.toggle();
    plugin.enable();

    expect(emitEvent).toHaveBeenCalledTimes(4);
    expect(emitEvent).toHaveBeenLastCalledWith(
      'onStageGridChange',
      expect.objectContaining({
        enabled: true,
        dotType: plugin.getDotsType(),
        spacingMode: plugin.getSpacingMode(),
        theme: plugin.getTheme(),
        type: plugin.getType(),
      })
    );
  });

  it('hides and shows the shape', () => {
    const { plugin, shape } = setup();

    plugin.disable();
    expect(shape()!.visible).toHaveBeenLastCalledWith(false);

    plugin.enable();
    expect(shape()!.visible).toHaveBeenLastCalledWith(true);
  });
});
