// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type Konva from 'konva';
import {
  WeaveImageLoadingEffects,
  WEAVE_IMAGE_LOADING_MAX_ANIMATION_MS,
} from '../loading';
import { WEAVE_IMAGE_DEFAULT_CONFIG } from '../constants';
import {
  defaultImageErrorRender,
  defaultImageLoadingRender,
} from '../loading-renderers';
import type { WeaveImageLoadingConfig, WeaveImageState } from '../types';
import { beginStageMotion, endStageMotion } from '@/utils/stage-motion';

type SceneFunc = (ctx: unknown, node: unknown) => void;

const ID = 'image-1';
const colors = WEAVE_IMAGE_DEFAULT_CONFIG.style.loading!.colors;
const WEAVE_IMAGE_LOADING_FADE_MS =
  WEAVE_IMAGE_DEFAULT_CONFIG.style.loading!.fadeMs;

function setup({
  enabled = true,
  url = 'http://a/b.png' as string | undefined,
  scaleX = 1,
  cropped = false,
  custom = {} as Partial<WeaveImageLoadingConfig>,
} = {}) {
  const calls: unknown[][] = [];
  const context = { globalAlpha: 1 };
  const canvas = {};
  const stage = {
    width: () => 1000,
    height: () => 800,
    getLayers: () => [],
    container: () => container,
  };
  const layer = {
    getCanvas: () => canvas,
    batchDraw: vi.fn(),
    drawScene: vi.fn(),
  };
  const container = document.createElement('div');
  const record =
    (name: string) =>
    (...args: unknown[]) => {
      calls.push([name, ...args]);
    };
  const ctx = new Proxy(
    { canvas, _context: context } as Record<string, unknown>,
    {
      get(target, key: string) {
        if (key in target) return target[key];
        if (key === 'createLinearGradient') {
          return (...args: unknown[]) => {
            calls.push([key, ...args]);
            return { addColorStop: () => {} };
          };
        }
        if (key === 'drawImage') {
          return (...args: unknown[]) => {
            calls.push([key, ...args, context.globalAlpha]);
          };
        }
        return record(key);
      },
    }
  );

  let drawn: unknown;
  const thumbnail = { width: 100, height: 75 } as HTMLImageElement;
  const source = { width: 400, height: 300 } as HTMLImageElement;
  const state: { value?: WeaveImageState } = {
    value: { status: 'loading', loaded: false, error: false },
  };
  const images: { thumbnail?: HTMLImageElement } = {};
  const onSettled = vi.fn();
  const config = {
    ...WEAVE_IMAGE_DEFAULT_CONFIG.style.loading!,
    ...custom,
    enabled,
  };
  const onRenderError = vi.fn();

  const effects = new WeaveImageLoadingEffects({
    config: () => config,
    getState: () => state.value,
    getThumbnail: () => images.thumbnail,
    getSource: () => source,
    getLiveStage: () => stage as unknown as Konva.Stage,
    onSettled,
    onRenderError,
  });

  const makeShape = () => {
    let sceneFunc: SceneFunc | undefined;
    const shape = {
      width: () => 400,
      height: () => 300,
      scaleX: () => scaleX,
      scaleY: () => 1,
      getAbsoluteScale: () => ({ x: scaleX, y: 1 }),
      getLayer: () => layer,
      getStage: () => stage,
      getParent: () => ({ attrs: { imageURL: url } }),
      getClientRect: () => ({ x: 0, y: 0, width: 400, height: 300 }),
      isVisible: () => true,
      image: () => drawn,
      cropX: () => 40,
      cropY: () => 20,
      cropWidth: () => (cropped ? 200 : 0),
      cropHeight: () => (cropped ? 100 : 0),
      sceneFunc: (value?: SceneFunc) => {
        if (value) sceneFunc = value;
        return sceneFunc;
      },
      hitFunc: () => {},
    };
    return shape;
  };

  const placeholder = makeShape();
  const image = makeShape();
  image.sceneFunc(() => calls.push(['base', context.globalAlpha]));
  effects.attachPlaceholder(placeholder as unknown as Konva.Rect, ID);
  effects.attachImage(image as unknown as Konva.Image, ID);

  const draw = (shape: ReturnType<typeof makeShape>, on: unknown = ctx) => {
    calls.length = 0;
    shape.sceneFunc()!(on, shape);
    return calls;
  };
  const showThumbnail = () => {
    images.thumbnail = thumbnail;
    drawn = thumbnail;
  };
  const load = () => {
    drawn = source;
    state.value = { status: 'loaded', loaded: true, error: false };
    effects.ready(ID, false);
  };

  return {
    effects,
    placeholder,
    image,
    draw,
    calls,
    ctx,
    layer,
    container,
    stage,
    state,
    onSettled,
    onRenderError,
    showThumbnail,
    thumbnail,
    load,
  };
}

const fills = (calls: unknown[][]) =>
  calls.filter((c) => c[1] === 'fillStyle').map((c) => c[2]);
const names = (calls: unknown[][]) => calls.map((c) => c[0]);

describe('WeaveImageLoadingEffects', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: 10_000 });
    window.matchMedia = vi.fn().mockReturnValue({ matches: false });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  describe('visual state', () => {
    it('is waiting without a URL, even after an error', () => {
      const { effects, state } = setup();
      state.value = { status: 'loaded', loaded: true, error: true };
      expect(effects.getVisualState(ID, false)).toBe('waiting');
    });

    it('is loading until the failure is final, and recovers', () => {
      const { effects, state } = setup();
      state.value = { status: 'loading', loaded: true, error: true };
      expect(effects.getVisualState(ID, true)).toBe('loading');
      effects.failed(ID);
      expect(effects.getVisualState(ID, true)).toBe('failed');
      effects.loadStarted(ID);
      expect(effects.getVisualState(ID, true)).toBe('loading');
    });
  });

  describe('static states', () => {
    it('draws the skeleton, or the error card after a failure', () => {
      const { effects, placeholder, draw } = setup();
      expect(fills(draw(placeholder))).toContain(colors.background);
      effects.failed(ID);
      expect(fills(draw(placeholder))).toEqual([colors.errorBackground]);
    });

    it('does not draw the error card without a URL', () => {
      const { effects, placeholder, draw } = setup({ url: '' });
      effects.failed(ID);
      expect(fills(draw(placeholder))).toContain(colors.background);
    });

    it('draws as before on another canvas and when disabled', () => {
      for (const enabled of [true, false]) {
        const { image, draw, ctx } = setup({ enabled });
        const other = enabled
          ? { canvas: {}, _context: { globalAlpha: 1 } }
          : ctx;
        expect(names(draw(image, other))).toEqual(['base']);
      }
    });
  });

  describe('thumbnail', () => {
    it('draws the spinner over a pending thumbnail, never mirrored', () => {
      const { image, draw, showThumbnail } = setup({ scaleX: -1 });
      showThumbnail();
      const calls = draw(image);
      expect(names(calls)[0]).toBe('base');
      expect(names(calls)).toContain('arc');
      // the flip of the shape is undone: -1 for the sign, 1 for the size
      expect(calls).toContainEqual(['scale', -1, 1]);
    });

    it('draws the cropped thumbnail while the bitmap is made', () => {
      const { effects, image, ctx, calls, showThumbnail, thumbnail } = setup({
        cropped: true,
      });
      showThumbnail();
      effects.waiting(ID);
      calls.length = 0;
      const drawn = effects.drawPending(
        ctx as unknown as Konva.Context,
        image as unknown as Konva.Image,
        ID
      );
      expect(drawn).toBe(true);
      // the thumbnail is a quarter of the size of the source
      expect(calls).toEqual([
        ['drawImage', thumbnail, 10, 5, 50, 25, 0, 0, 400, 300, 1],
      ]);
    });
  });

  describe('fade', () => {
    it('fades in an image that was shown as loading', () => {
      const { placeholder, image, draw, load, onSettled, effects } = setup();
      draw(placeholder);
      load();
      vi.advanceTimersByTime(WEAVE_IMAGE_LOADING_FADE_MS / 2);
      const alpha = draw(image).find((c) => c[0] === 'base')![1] as number;
      expect(alpha).toBeGreaterThan(0);
      expect(alpha).toBeLessThan(1);
      vi.advanceTimersByTime(WEAVE_IMAGE_LOADING_FADE_MS);
      expect(draw(image)).toEqual([['base', 1]]);
      expect(vi.getTimerCount()).toBe(0);
      expect(effects.isBusy(ID)).toBe(false);
      expect(onSettled).not.toHaveBeenCalled();
    });

    it('does not fade an image never shown as loading, or loaded again', () => {
      const { image, draw, load, effects } = setup();
      load();
      expect(draw(image)).toEqual([['base', 1]]);
      effects.ready(ID, false);
      expect(draw(image)).toEqual([['base', 1]]);
    });

    it('ends a fade that is reported ready twice', () => {
      const { placeholder, draw, load, onSettled, effects } = setup();
      draw(placeholder);
      expect(effects.isBusy(ID)).toBe(true);
      load();
      effects.ready(ID, false);
      vi.advanceTimersByTime(WEAVE_IMAGE_LOADING_FADE_MS + 20);
      expect(effects.isBusy(ID)).toBe(false);
      expect(onSettled).toHaveBeenCalledExactlyOnceWith(ID);
    });

    it('tells when it can be cached, after the fade', () => {
      const { placeholder, draw, load, onSettled, effects } = setup();
      draw(placeholder);
      expect(effects.isBusy(ID)).toBe(true);
      load();
      expect(effects.isBusy(ID)).toBe(true);
      vi.advanceTimersByTime(WEAVE_IMAGE_LOADING_FADE_MS + 20);
      expect(onSettled).toHaveBeenCalledExactlyOnceWith(ID);
    });
  });

  describe('animation', () => {
    it('runs no frames when nothing is loading', () => {
      setup();
      expect(vi.getTimerCount()).toBe(0);
    });

    it('redraws at about 30 fps while a skeleton is drawn', () => {
      const { placeholder, draw, layer } = setup();
      draw(placeholder);
      vi.advanceTimersByTime(34);
      expect(layer.drawScene).toHaveBeenCalledTimes(1);
      expect(layer.batchDraw).not.toHaveBeenCalled();
    });

    it('is still while the stage moves', () => {
      const { placeholder, draw, layer, stage } = setup();
      const moving = stage as unknown as Konva.Stage;
      draw(placeholder);
      beginStageMotion(moving, 'pan', {
        lowResolutionWhileMoving: { enabled: false, pixelRatioFactor: 1 },
      });
      vi.advanceTimersByTime(100);
      expect(layer.drawScene).not.toHaveBeenCalled();
      expect(names(draw(placeholder))).not.toContain('createLinearGradient');
      endStageMotion(moving, 'pan');
    });

    // makes every draw of the layer take the given time
    const costing = (
      layer: { drawScene: ReturnType<typeof vi.fn> },
      ms: number
    ) => {
      let now = 1000;
      vi.spyOn(performance, 'now').mockImplementation(() => now);
      layer.drawScene.mockImplementation(() => {
        now += ms;
      });
    };

    it('spaces the frames of a costly layer', () => {
      const { placeholder, draw, layer } = setup();
      costing(layer, 10);
      draw(placeholder);
      vi.advanceTimersByTime(34);
      vi.advanceTimersByTime(90);
      expect(layer.drawScene).toHaveBeenCalledTimes(1);
      vi.advanceTimersByTime(20);
      expect(layer.drawScene).toHaveBeenCalledTimes(2);
    });

    it('stops animating and fading a layer that is too costly', () => {
      const { placeholder, image, draw, layer, load } = setup();
      costing(layer, 40);
      draw(placeholder);
      vi.advanceTimersByTime(34);
      expect(names(draw(placeholder))).not.toContain('createLinearGradient');
      vi.advanceTimersByTime(1000);
      expect(vi.getTimerCount()).toBe(0);
      load();
      expect(draw(image)).toEqual([['base', 1]]);
    });

    it('does not redraw while there is input', () => {
      const { placeholder, draw, layer, container } = setup();
      draw(placeholder);
      container.dispatchEvent(new Event('wheel'));
      vi.advanceTimersByTime(100);
      expect(layer.drawScene).not.toHaveBeenCalled();
      vi.advanceTimersByTime(400);
      expect(layer.drawScene).toHaveBeenCalled();
    });

    it.each([
      [400, 40],
      [80, 17.6],
      [20, 0],
    ])('sizes the icon for a short side of %i on screen', (side, width) => {
      const calls: unknown[][] = [];
      const ctx = new Proxy({} as Record<string, unknown>, {
        get: (_, key: string) =>
          key === 'createLinearGradient'
            ? () => ({ addColorStop: () => {} })
            : (...args: unknown[]) => calls.push([key, ...args]),
      });
      defaultImageErrorRender(ctx as unknown as Konva.Context, {
        id: ID,
        width: side,
        height: side,
        state: 'failed',
        colors,
        time: 0,
        scale: { x: 1, y: 1 },
        animate: false,
      });
      const size = calls.filter((c) => c[0] === 'scale')[1]?.[1] as
        | number
        | undefined;
      expect((size ?? 0) * 68).toBeCloseTo(width);
    });

    it('stops after the limit and on destroy', () => {
      const first = setup();
      first.draw(first.placeholder);
      vi.advanceTimersByTime(WEAVE_IMAGE_LOADING_MAX_ANIMATION_MS + 100);
      expect(vi.getTimerCount()).toBe(0);
      expect(names(first.draw(first.placeholder))).not.toContain(
        'createLinearGradient'
      );

      const second = setup();
      second.draw(second.placeholder);
      second.effects.destroy();
      expect(vi.getTimerCount()).toBe(0);
    });

    it('does not move nor fade with reduced motion', () => {
      window.matchMedia = vi.fn().mockReturnValue({ matches: true });
      const { placeholder, image, draw, load } = setup();
      expect(names(draw(placeholder))).not.toContain('createLinearGradient');
      expect(vi.getTimerCount()).toBe(0);
      load();
      expect(draw(image)).toEqual([['base', 1]]);
    });
  });

  describe('custom drawing', () => {
    it('replaces only the state that has a function', () => {
      const renderError = vi.fn();
      const { effects, placeholder, draw } = setup({ custom: { renderError } });
      expect(fills(draw(placeholder))).toContain(colors.background);

      effects.failed(ID);
      expect(fills(draw(placeholder))).toEqual([]);
      expect(renderError).toHaveBeenCalledExactlyOnceWith(
        expect.anything(),
        expect.objectContaining({
          id: ID,
          width: 400,
          height: 300,
          state: 'failed',
          animate: false,
          colors,
        })
      );
    });

    it('can build on the built-in drawing', () => {
      const renderLoading = vi.fn(defaultImageLoadingRender);
      const { placeholder, draw } = setup({ custom: { renderLoading } });
      expect(fills(draw(placeholder))).toContain(colors.background);
      expect(renderLoading.mock.calls[0][1]).toMatchObject({
        state: 'loading',
        animate: true,
      });
    });

    it('tells waiting apart, and asks for a still frame with reduced motion', () => {
      window.matchMedia = vi.fn().mockReturnValue({ matches: true });
      const renderLoading = vi.fn();
      const { placeholder, draw } = setup({
        url: '',
        custom: { renderLoading },
      });
      draw(placeholder);
      expect(renderLoading.mock.calls[0][1]).toMatchObject({
        state: 'waiting',
        animate: false,
      });
    });

    it('draws over the thumbnail, without mirroring a flipped image', () => {
      const renderPending = vi.fn();
      const { image, draw, showThumbnail } = setup({
        scaleX: -1,
        custom: { renderPending },
      });
      showThumbnail();
      const calls = draw(image);
      expect(renderPending).toHaveBeenCalledOnce();
      expect(calls).toContainEqual(['translate', 400, 0]);
      expect(calls).toContainEqual(['scale', -1, 1]);
    });

    it('falls back to the built-in drawing and reports the error once', () => {
      const renderLoading = vi.fn(() => {
        throw new Error('boom');
      });
      const { placeholder, draw, onRenderError } = setup({
        custom: { renderLoading },
      });
      expect(fills(draw(placeholder))).toContain(colors.background);
      expect(fills(draw(placeholder))).toContain(colors.background);
      expect(onRenderError).toHaveBeenCalledOnce();
    });

    it('swaps at once with a fade of 0', () => {
      const { placeholder, image, draw, load } = setup({
        custom: { fadeMs: 0 },
      });
      draw(placeholder);
      load();
      expect(draw(image)).toEqual([['base', 1]]);
    });
  });
});
