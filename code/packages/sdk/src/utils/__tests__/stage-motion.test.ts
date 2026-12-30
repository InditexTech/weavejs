// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type Konva from 'konva';
import {
  beginStageMotion,
  isStageMoving,
  endStageMotion,
  getFullPixelRatio,
  holdStageMotion,
  type WeaveStageMotionOptions,
} from '../stage-motion';

const OPTIONS: WeaveStageMotionOptions = {
  lowResolutionWhileMoving: { enabled: true, pixelRatioFactor: 0.5 },
};

const children: unknown[] = [{}];

function makeLayer(listening: boolean, pixelRatio = 2) {
  let value = listening;
  const canvas = {
    pixelRatio,
    getPixelRatio() {
      return this.pixelRatio;
    },
    setPixelRatio: vi.fn(function (this: { pixelRatio: number }, next: number) {
      this.pixelRatio = next;
    }),
  };
  return {
    canvas,
    getCanvas: () => canvas,
    listening: vi.fn((next?: boolean) => {
      if (next === undefined) return value;
      value = next;
    }),
    batchDraw: vi.fn(),
    draw: vi.fn(),
    getChildren: () => children,
    getAttr: (): boolean | undefined => undefined,
  };
}

function makeStage(layers: ReturnType<typeof makeLayer>[]) {
  return { getLayers: () => layers } as unknown as Konva.Stage;
}

describe('stage motion', () => {
  it('stops the listening layers and restores only those, redrawing each once', () => {
    const on = makeLayer(true, 1);
    const off = makeLayer(false, 1);
    const stage = makeStage([on, off]);

    beginStageMotion(stage, 'panning', OPTIONS);
    expect(on.listening()).toBe(false);

    endStageMotion(stage, 'panning');
    expect(on.listening()).toBe(true);
    expect(off.listening()).toBe(false);
    expect(on.batchDraw).toHaveBeenCalledTimes(1);
    expect(off.batchDraw).not.toHaveBeenCalled();
  });

  it('draws the canvases at a lower resolution and gives it back', () => {
    const layer = makeLayer(true, 2);
    const stage = makeStage([layer]);

    beginStageMotion(stage, 'panning', OPTIONS);
    expect(layer.canvas.pixelRatio).toBe(1);
    expect(getFullPixelRatio(layer.canvas as never)).toBe(2);

    endStageMotion(stage, 'panning');
    expect(layer.canvas.pixelRatio).toBe(2);
    expect(getFullPixelRatio(layer.canvas as never)).toBe(2);
  });

  it('lowers the resolution of a layer that is only left out of captures', () => {
    const layer = makeLayer(true, 2);
    layer.getAttr = (name: string) => name === 'weaveOverlayLayer';
    const stage = makeStage([layer]);

    beginStageMotion(stage, 'panning', OPTIONS);
    expect(layer.canvas.pixelRatio).toBe(1);
    endStageMotion(stage, 'panning');
  });

  it('keeps the resolution of the layers that ask for it', () => {
    const overlay = makeLayer(false, 2);
    overlay.getAttr = (name: string) => name === 'weaveFullResolutionLayer';
    const stage = makeStage([overlay]);

    beginStageMotion(stage, 'panning', OPTIONS);
    expect(overlay.canvas.pixelRatio).toBe(2);

    endStageMotion(stage, 'panning');
    expect(overlay.canvas.setPixelRatio).not.toHaveBeenCalled();
  });

  it('redraws right away when the resolution changes, so the cleared canvas is never shown', () => {
    const layer = makeLayer(true, 2);
    const stage = makeStage([layer]);

    beginStageMotion(stage, 'panning', OPTIONS);
    expect(layer.draw).toHaveBeenCalledTimes(1);
    expect(layer.batchDraw).not.toHaveBeenCalled();

    endStageMotion(stage, 'panning');
    expect(layer.draw).toHaveBeenCalledTimes(2);
    expect(layer.batchDraw).not.toHaveBeenCalled();
  });

  it('never goes below a pixel ratio of 1', () => {
    const layer = makeLayer(true, 1);
    const stage = makeStage([layer]);

    beginStageMotion(stage, 'panning', OPTIONS);
    expect(layer.canvas.setPixelRatio).not.toHaveBeenCalled();
    endStageMotion(stage, 'panning');
  });

  it('does not draw, or clear, the hit canvas of the layers that stopped listening', () => {
    const layer = makeLayer(true, 1);
    const off = makeLayer(false, 1);
    const stage = makeStage([layer, off]);
    const prototypeDrawHit = vi.fn();
    (layer as unknown as { __proto__: object }).__proto__ = {
      drawHit: prototypeDrawHit,
    };
    (off as unknown as { __proto__: object }).__proto__ = {
      drawHit: prototypeDrawHit,
    };

    beginStageMotion(stage, 'panning', OPTIONS);
    (layer as unknown as { drawHit: () => void }).drawHit();
    expect(prototypeDrawHit).not.toHaveBeenCalled();
    // a layer that was not listening keeps its own behavior
    expect(Object.prototype.hasOwnProperty.call(off, 'drawHit')).toBe(false);

    endStageMotion(stage, 'panning');
    expect(Object.prototype.hasOwnProperty.call(layer, 'drawHit')).toBe(false);
    (layer as unknown as { drawHit: () => void }).drawHit();
    expect(prototypeDrawHit).toHaveBeenCalledTimes(1);
  });

  it('keeps the resolution when lowResolutionWhileMoving is disabled', () => {
    const layer = makeLayer(true, 2);
    const stage = makeStage([layer]);

    beginStageMotion(stage, 'panning', {
      lowResolutionWhileMoving: { enabled: false, pixelRatioFactor: 0.5 },
    });
    expect(layer.canvas.pixelRatio).toBe(2);
    expect(layer.listening()).toBe(false);
    endStageMotion(stage, 'panning');
  });

  it('keeps everything reduced until every reason has ended', () => {
    const layer = makeLayer(true, 2);
    const stage = makeStage([layer]);

    beginStageMotion(stage, 'panning', OPTIONS);
    beginStageMotion(stage, 'zooming', OPTIONS);
    endStageMotion(stage, 'panning');
    expect(layer.listening()).toBe(false);
    expect(layer.canvas.pixelRatio).toBe(1);

    endStageMotion(stage, 'zooming');
    expect(layer.listening()).toBe(true);
    expect(layer.canvas.pixelRatio).toBe(2);
  });

  it('does not draw layers that have nothing to draw while the stage moves', () => {
    const drawScene = vi.fn();
    const layer = makeLayer(true, 1);
    Object.setPrototypeOf(layer, { drawScene });
    const stage = makeStage([layer]);

    beginStageMotion(stage, 'panning', OPTIONS);
    const draw = (layer as unknown as { drawScene: () => unknown }).drawScene;

    children.length = 0;
    draw.call(layer);
    expect(drawScene).not.toHaveBeenCalled();

    children.push({});
    draw.call(layer);
    expect(drawScene).toHaveBeenCalledTimes(1);

    endStageMotion(stage, 'panning');
    expect(Object.prototype.hasOwnProperty.call(layer, 'drawScene')).toBe(
      false
    );
  });

  it('can lower the resolution without stopping the hit testing', () => {
    const layer = makeLayer(true, 2);
    const stage = makeStage([layer]);

    beginStageMotion(stage, 'edge-pan', OPTIONS, { pauseHitTesting: false });
    expect(layer.canvas.pixelRatio).toBe(1);
    expect(layer.listening()).toBe(true);

    endStageMotion(stage, 'edge-pan');
    expect(layer.canvas.pixelRatio).toBe(2);
    expect(layer.listening()).toBe(true);
  });

  it('stops the hit testing when a reason that needs it joins, and gives it back when that one ends', () => {
    const layer = makeLayer(true, 2);
    const stage = makeStage([layer]);

    beginStageMotion(stage, 'edge-pan', OPTIONS, { pauseHitTesting: false });
    beginStageMotion(stage, 'panning', OPTIONS);
    expect(layer.listening()).toBe(false);
    expect(layer.canvas.setPixelRatio).toHaveBeenCalledTimes(1);

    endStageMotion(stage, 'panning');
    expect(layer.listening()).toBe(true);
    expect(layer.canvas.pixelRatio).toBe(1);

    endStageMotion(stage, 'edge-pan');
    expect(layer.canvas.pixelRatio).toBe(2);
    expect(layer.listening()).toBe(true);
  });

  it('ignores an end that was never begun', () => {
    const layer = makeLayer(true);
    const stage = makeStage([layer]);

    endStageMotion(stage, 'panning');
    expect(layer.batchDraw).not.toHaveBeenCalled();
  });

  describe('a movement that stops reporting activity', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('ends by itself, so the stage cannot stay in the cheap mode', () => {
      const layer = makeLayer(true, 2);
      const stage = makeStage([layer]);

      beginStageMotion(stage, 'panning', OPTIONS);
      expect(layer.listening()).toBe(false);

      vi.advanceTimersByTime(2400);
      expect(layer.listening()).toBe(false);
      vi.advanceTimersByTime(200);
      expect(layer.listening()).toBe(true);
      expect(layer.canvas.pixelRatio).toBe(2);
    });

    it('keeps going while it keeps calling beginStageMotion', () => {
      const layer = makeLayer(true, 2);
      const stage = makeStage([layer]);

      for (let i = 0; i < 10; i++) {
        beginStageMotion(stage, 'panning', OPTIONS);
        vi.advanceTimersByTime(1000);
      }

      expect(layer.listening()).toBe(false);
      expect(layer.canvas.setPixelRatio).toHaveBeenCalledTimes(1);

      endStageMotion(stage, 'panning');
      expect(layer.listening()).toBe(true);
    });

    it('starts again, once, when it reports activity after it ended', () => {
      const layer = makeLayer(true, 2);
      const stage = makeStage([layer]);

      beginStageMotion(stage, 'panning', OPTIONS);
      vi.advanceTimersByTime(3000);
      expect(layer.listening()).toBe(true);

      beginStageMotion(stage, 'panning', OPTIONS);
      expect(layer.listening()).toBe(false);
      expect(layer.canvas.pixelRatio).toBe(1);
    });

    it('does not end the others reasons', () => {
      const layer = makeLayer(true, 2);
      const stage = makeStage([layer]);

      beginStageMotion(stage, 'zooming', OPTIONS);
      vi.advanceTimersByTime(2000);
      beginStageMotion(stage, 'panning', OPTIONS);
      vi.advanceTimersByTime(1000);

      expect(layer.listening()).toBe(false);
      expect(layer.canvas.pixelRatio).toBe(1);
    });
  });

  describe('holdStageMotion', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('ends after the settle time without another step', () => {
      const layer = makeLayer(true);
      const stage = makeStage([layer]);

      holdStageMotion(stage, 'zoom-step', OPTIONS, 150);
      expect(layer.listening()).toBe(false);
      vi.advanceTimersByTime(149);
      expect(layer.listening()).toBe(false);
      vi.advanceTimersByTime(2);
      expect(layer.listening()).toBe(true);
      expect(layer.canvas.pixelRatio).toBe(2);
    });

    it('a new step restarts the wait, so quick steps share one return to full quality', () => {
      const layer = makeLayer(true);
      const stage = makeStage([layer]);

      holdStageMotion(stage, 'zoom-step', OPTIONS, 150);
      vi.advanceTimersByTime(100);
      holdStageMotion(stage, 'zoom-step', OPTIONS, 150);
      vi.advanceTimersByTime(100);
      expect(layer.listening()).toBe(false);
      vi.advanceTimersByTime(60);
      expect(layer.listening()).toBe(true);
      expect(layer.canvas.setPixelRatio).toHaveBeenCalledTimes(2);
    });
  });
});

describe('isStageMoving', () => {
  it('is true while any reason is active', () => {
    const stage = makeStage([makeLayer(true)]);
    const options = {
      lowResolutionWhileMoving: { enabled: false, pixelRatioFactor: 1 },
    };
    expect(isStageMoving(stage)).toBe(false);

    beginStageMotion(stage, 'pan', options);
    beginStageMotion(stage, 'zoom', options);
    endStageMotion(stage, 'pan');
    expect(isStageMoving(stage)).toBe(true);

    endStageMotion(stage, 'zoom');
    expect(isStageMoving(stage)).toBe(false);
  });
});
