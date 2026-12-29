// SPDX-FileCopyrightText: 2026 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createFakeContext } from './fake-context';

type FakeLayer = {
  attrs: Record<string, unknown>;
  children: { sceneFunc: (context: unknown) => void }[];
  destroyed: boolean;
  batchDraw: ReturnType<typeof vi.fn>;
  moveToTop: ReturnType<typeof vi.fn>;
};

const layers = vi.hoisted(() => [] as unknown[]);

vi.mock('@/weave', () => ({ Weave: class Weave {} }));
vi.mock('konva', () => ({
  default: {
    Layer: class {
      children: unknown[] = [];
      destroyed = false;
      batchDraw = vi.fn();
      moveToTop = vi.fn(() => {
        layers.splice(layers.indexOf(this), 1);
        layers.push(this);
      });
      constructor(public attrs: Record<string, unknown>) {}
      add(child: unknown) {
        this.children.push(child);
      }
      getCanvas() {
        return { getPixelRatio: () => 2 };
      }
      destroy() {
        this.destroyed = true;
        layers.splice(layers.indexOf(this), 1);
      }
    },
    Shape: class {
      constructor(config: Record<string, unknown>) {
        Object.assign(this, config);
      }
    },
  },
}));

import { WeaveStageRulersPlugin } from '../stage-rulers';
import { WEAVE_STAGE_RULERS_LAYER_ID } from '../constants';
import { WEAVE_OVERLAY_LAYER_ATTR } from '@/constants';

const setup = ({
  config,
  serverSide = false,
  selection,
  frame,
}: {
  config?: ConstructorParameters<typeof WeaveStageRulersPlugin>[0];
  serverSide?: boolean;
  selection?: { x: number; y: number; width: number; height: number }[];
  frame?: {
    width: number;
    height: number;
    x: number;
    y: number;
    zoom: number;
  };
} = {}) => {
  const events: Record<string, (() => void)[]> = {};
  const stageHandlers: Record<string, ((e?: unknown) => void)[]> = {};
  const container = document.createElement('div');
  let pointer: { x: number; y: number } | null = null;

  const stage = {
    on: (name: string, handler: () => void) =>
      (stageHandlers[name] ||= []).push(handler),
    add: (layer: unknown) => {
      layers.push(layer);
      stageHandlers.add?.forEach((h) => h({ child: layer }));
    },
    getLayers: () => layers,
    container: () => container,
    width: () => 800,
    height: () => 600,
    x: () => 100,
    y: () => 100,
    scaleX: () => 2,
    getAttr: () => 1,
    getPointerPosition: () => pointer,
  };

  const instance = {
    getStage: () => stage,
    isServerSide: () => serverSide,
    getEventsController: () => new AbortController(),
    getChildLogger: () => ({ debug: vi.fn(), warn: vi.fn() }),
    addEventListener: (name: string, handler: () => void) =>
      (events[name] ||= []).push(handler),
    getActionsHandlers: () => ({}),
    getActiveAction: () => undefined,
    getPlugin: (key: string) => {
      if (key !== 'nodesSelection') return undefined;
      const nodes = frame
        ? [
            {
              getAttr: () => 'frame',
              width: () => frame.width,
              height: () => frame.height,
              getAbsoluteTransform: () => ({
                point: (p: { x: number; y: number }) => ({
                  x: frame.x + p.x * frame.zoom,
                  y: frame.y + p.y * frame.zoom,
                }),
              }),
            },
          ]
        : selection?.map((box) => ({
            getAttr: () => 'rectangle',
            getClientRect: () => box,
          }));

      return nodes && { getSelectedNodes: () => nodes };
    },
  };

  const plugin = new WeaveStageRulersPlugin(config);
  plugin.register(instance as never);
  plugin.onInit();

  const layer = () =>
    (layers as FakeLayer[]).find(
      (l) => l.attrs?.id === WEAVE_STAGE_RULERS_LAYER_ID
    );

  const paint = () => {
    const fake = createFakeContext();
    layer()?.children[0].sceneFunc({ _context: fake.context });
    return fake;
  };

  return {
    plugin,
    stage,
    container,
    layer,
    paint,
    emit: (name: string) => events[name]?.forEach((h) => h()),
    movePointer: (position: { x: number; y: number }) => {
      pointer = position;
      stageHandlers.pointermove?.forEach((h) => h());
    },
  };
};

const enabled = { config: { enabled: true } };

beforeEach(() => {
  layers.length = 0;
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});

describe('WeaveStageRulersPlugin lifecycle', () => {
  it('is disabled by default and adds nothing', () => {
    const { plugin, layer } = setup();

    expect(plugin.isEnabled()).toBe(false);
    expect(layer()).toBeUndefined();
  });

  it('adds a non-listening overlay layer when enabled by config', () => {
    const { layer } = setup({ config: enabled });

    expect(layer()?.attrs).toMatchObject({
      listening: false,
      [WEAVE_OVERLAY_LAYER_ATTR]: true,
    });
  });

  it('adds and removes its layer with enable() and disable()', () => {
    const { plugin, layer } = setup();

    plugin.enable();
    plugin.enable();
    expect(layers).toHaveLength(1);
    const added = layer();

    plugin.disable();
    expect(added?.destroyed).toBe(true);
    expect(layer()).toBeUndefined();
  });

  it('stays above layers added later', () => {
    const { stage, layer } = setup({ config: enabled });

    stage.add({ attrs: { id: 'later' } });

    expect(layers.at(-1)).toBe(layer());
  });

  it('adds no layer server side', () => {
    const { layer } = setup({ config: enabled, serverSide: true });

    expect(layer()).toBeUndefined();
  });
});

describe('WeaveStageRulersPlugin updates', () => {
  it.each([
    'onNodesChange',
    'onSelectionSet',
    'onDrag',
    'onTransform',
    'onStateChange',
    'onFontsLoaded',
  ])('redraws its layer on %s', (event) => {
    const { layer, emit } = setup({ config: enabled });
    layer()?.batchDraw.mockClear();

    emit(event);

    expect(layer()?.batchDraw).toHaveBeenCalled();
  });

  it('shows the extent of all selected nodes in canvas coordinates', () => {
    const { paint } = setup({
      config: enabled,
      selection: [
        { x: 120, y: 140, width: 20, height: 20 },
        { x: 200, y: 110, width: 40, height: 10 },
      ],
    });

    const values = paint().texts.map((t) => t.text);

    // screen 120..240 and 110..160 at stage 100,100 and zoom 2
    expect(values).toEqual(expect.arrayContaining(['10', '70', '5', '30']));
    expect(
      paint().rects.filter((r) => r.color === 'rgba(13, 153, 255, 0.18)')
    ).toHaveLength(2);
  });

  it('measures a selected frame by its own area, without its border', () => {
    const { paint } = setup({
      config: enabled,
      // stage 100,100 and zoom 2: canvas 10..310 x 20..220
      frame: { width: 300, height: 200, x: 120, y: 140, zoom: 2 },
    });

    const values = paint().texts.map((t) => t.text);

    expect(values).toEqual(expect.arrayContaining(['10', '310', '20', '220']));
  });

  it('shows no band without a selection plugin', () => {
    const { paint } = setup({ config: enabled });

    expect(
      paint().rects.filter((r) => r.color === 'rgba(13, 153, 255, 0.18)')
    ).toEqual([]);
  });

  it('follows the pointer and hides it when it leaves the canvas', () => {
    const { container, movePointer, paint } = setup({ config: enabled });
    const hover = () =>
      paint()
        .texts.filter((t) => t.color === '#ffffff')
        .map((t) => t.text);

    movePointer({ x: 306, y: 142 });
    expect(hover()).toEqual(['103', '21']);

    container.dispatchEvent(new Event('pointerleave'));
    expect(hover()).toEqual([]);
  });
});

describe('WeaveStageRulersPlugin style', () => {
  it('merges setStyle() into the configured style and redraws', () => {
    const { plugin, layer, paint } = setup({
      config: { config: { enabled: true, style: { strip: { size: 30 } } } },
    });
    layer()?.batchDraw.mockClear();

    plugin.setStyle({ corner: { background: '#123456' } });

    expect(layer()?.batchDraw).toHaveBeenCalled();
    expect(plugin.getStyle().strip.size).toBe(30);
    expect(paint().rects.find((r) => r.color === '#123456')?.width).toBe(30);
  });

  it('keeps a style set while disabled', () => {
    const { plugin, paint } = setup();

    plugin.setStyle({ corner: { background: '#123456' } });
    plugin.enable();

    expect(paint().rects.some((r) => r.color === '#123456')).toBe(true);
  });

  it('does not let the returned style change the plugin', () => {
    const { plugin } = setup();

    plugin.getStyle().strip.size = 99;

    expect(plugin.getStyle().strip.size).toBe(20);
  });

  it('uses the configured label format', () => {
    const { paint } = setup({
      config: {
        config: { enabled: true, formatLabel: (value) => `${value}px` },
      },
    });

    expect(paint().texts.every((t) => t.text.endsWith('px'))).toBe(true);
  });
});
