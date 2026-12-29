// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type Konva from 'konva';
import type { Canvas } from 'konva/lib/Canvas';
import { keepsFullResolution } from './overlay-layers';

export type WeaveStageMotionOptions = {
  lowResolutionWhileMoving: {
    enabled: boolean;
    pixelRatioFactor: number;
  };
};

type SavedLayer = {
  layer: Konva.Layer;
  listening: boolean;
  fullPixelRatio: number;
  reducedPixelRatio: boolean;
};

type StageMotion = {
  reasons: Map<string, boolean>;
  layers: SavedLayer[];
  hitTestingPaused: boolean;
};

export type WeaveStageMotionReasonOptions = {
  /** Stops the layers from hit testing. Not for movements during which something is dragged. */
  pauseHitTesting?: boolean;
};

const motions = new WeakMap<Konva.Stage, StageMotion>();

// A movement that stops reporting activity (a pointer lost outside the window,
// a touch that never ended, an animation that never finished) must not leave
// the stage in the cheap mode: every reason ends by itself after this long
// without a new beginStageMotion call.
const IDLE_END_MS = 2500;
const watchdogs = new WeakMap<
  Konva.Stage,
  Map<string, ReturnType<typeof setTimeout>>
>();

const armWatchdog = (stage: Konva.Stage, reason: string) => {
  let timers = watchdogs.get(stage);
  if (!timers) {
    timers = new Map();
    watchdogs.set(stage, timers);
  }

  clearTimeout(timers.get(reason));
  timers.set(
    reason,
    setTimeout(() => {
      timers.delete(reason);
      // eslint-disable-next-line @typescript-eslint/no-use-before-define
      endStageMotion(stage, reason);
    }, IDLE_END_MS)
  );
};

const disarmWatchdog = (stage: Konva.Stage, reason: string) => {
  const timers = watchdogs.get(stage);
  clearTimeout(timers?.get(reason));
  timers?.delete(reason);
};
const fullPixelRatios = new WeakMap<object, number>();

// Konva clears a layer's hit canvas on every draw even when the layer does not
// listen, which is a full-canvas clear per layer and frame for nothing.
const skipHitDrawing = (layer: Konva.Layer) => {
  (layer as unknown as { drawHit: () => Konva.Layer }).drawHit = function () {
    return layer;
  };
};

const restoreHitDrawing = (layer: Konva.Layer) => {
  delete (layer as unknown as { drawHit?: unknown }).drawHit;
};

// A layer with nothing to draw only clears a canvas that is already blank (the
// canvases are blank after the resolution change), once per frame.
const skipEmptyDrawing = (layer: Konva.Layer) => {
  const prototype = Object.getPrototypeOf(layer) as Konva.Layer;

  (layer as unknown as { drawScene: Konva.Layer['drawScene'] }).drawScene =
    function (
      this: Konva.Layer,
      ...args: Parameters<Konva.Layer['drawScene']>
    ) {
      if (this.getChildren().length === 0) {
        return this;
      }
      return prototype.drawScene.apply(this, args);
    };
};

const restoreEmptyDrawing = (layer: Konva.Layer) => {
  delete (layer as unknown as { drawScene?: unknown }).drawScene;
};

/** Whether the stage is being panned, zoomed or otherwise moved. */
export const isStageMoving = (stage: Konva.Stage): boolean =>
  (motions.get(stage)?.reasons.size ?? 0) > 0;

/**
 * The pixel ratio a layer canvas has when the stage is not moving. While the
 * stage moves the canvases are drawn at a lower resolution, so code that sizes
 * things from the pixel ratio should use this one to avoid reacting to it.
 */
export const getFullPixelRatio = (canvas: Canvas): number =>
  fullPixelRatios.get(canvas) ?? canvas.getPixelRatio();

const anyReasonPausesHitTesting = (motion: StageMotion): boolean =>
  Array.from(motion.reasons.values()).some(Boolean);

const pauseLayersHitTesting = (motion: StageMotion) => {
  for (const saved of motion.layers) {
    if (saved.listening) {
      saved.layer.listening(false);
      skipHitDrawing(saved.layer);
    }
  }
  motion.hitTestingPaused = true;
};

const resumeLayersHitTesting = (motion: StageMotion) => {
  for (const saved of motion.layers) {
    if (saved.listening) {
      restoreHitDrawing(saved.layer);
      saved.layer.listening(true);
    }
  }
  motion.hitTestingPaused = false;
};

// Saves what each layer had, and lowers its resolution when asked to. The
// canvases are blank after the change, the caller draws them.
const saveLayers = (
  stage: Konva.Stage,
  options: WeaveStageMotionOptions
): SavedLayer[] => {
  const { enabled, pixelRatioFactor } = options.lowResolutionWhileMoving;

  return stage.getLayers().map((layer) => {
    const canvas = layer.getCanvas();
    const fullPixelRatio = canvas.getPixelRatio();
    const reducedRatio = Math.max(1, fullPixelRatio * pixelRatioFactor);
    const reducePixelRatio =
      enabled && reducedRatio < fullPixelRatio && !keepsFullResolution(layer);

    if (reducePixelRatio) {
      fullPixelRatios.set(canvas, fullPixelRatio);
      canvas.setPixelRatio(reducedRatio);
    }

    skipEmptyDrawing(layer);

    return {
      layer,
      listening: layer.listening(),
      fullPixelRatio,
      reducedPixelRatio: reducePixelRatio,
    };
  });
};

/**
 * Makes the stage cheaper to draw while it moves continuously (panning,
 * zooming): the layers stop drawing and hit testing their hit canvases, and
 * their canvases are drawn at a lower resolution. Everything is restored, and
 * the layers redrawn once, when the last reason ends (see endStageMotion).
 *
 * Calling it again for a reason that is already active keeps it going: call it
 * while the movement continues.
 */
export const beginStageMotion = (
  stage: Konva.Stage,
  reason: string,
  options: WeaveStageMotionOptions,
  reasonOptions: WeaveStageMotionReasonOptions = {}
) => {
  let motion = motions.get(stage);

  if (!motion) {
    motion = { reasons: new Map(), layers: [], hitTestingPaused: false };
    motions.set(stage, motion);
  }

  const firstReason = motion.reasons.size === 0;

  if (firstReason) {
    motion.layers = saveLayers(stage, options);
  }

  motion.reasons.set(reason, reasonOptions.pauseHitTesting ?? true);

  if (!motion.hitTestingPaused && anyReasonPausesHitTesting(motion)) {
    pauseLayersHitTesting(motion);
  }

  if (firstReason) {
    // resizing a canvas clears it: redraw right away, so it is never shown empty
    motion.layers
      .filter((saved) => saved.reducedPixelRatio)
      .forEach((saved) => saved.layer.draw());
  }

  armWatchdog(stage, reason);
};

const restoreLayers = (layers: SavedLayer[]) => {
  for (const saved of layers) {
    if (saved.reducedPixelRatio) {
      const canvas = saved.layer.getCanvas();
      fullPixelRatios.delete(canvas);
      canvas.setPixelRatio(saved.fullPixelRatio);
      // resizing a canvas clears it, and this may run inside an animation
      // frame callback, where a deferred redraw would show an empty frame
      saved.layer.draw();
    } else if (saved.listening) {
      saved.layer.batchDraw();
    }
  }
};

/**
 * Releases a reason added with beginStageMotion. When it was the last one, the
 * layers get their listening state and resolution back and are redrawn once.
 */
export const endStageMotion = (stage: Konva.Stage, reason: string) => {
  const motion = motions.get(stage);

  disarmWatchdog(stage, reason);

  if (!motion?.reasons.delete(reason)) {
    return;
  }

  if (motion.reasons.size > 0) {
    if (motion.hitTestingPaused && !anyReasonPausesHitTesting(motion)) {
      resumeLayersHitTesting(motion);
      for (const saved of motion.layers) {
        if (saved.listening) {
          saved.layer.batchDraw();
        }
      }
    }
    return;
  }

  const layers = motion.layers;
  for (const saved of layers) {
    restoreEmptyDrawing(saved.layer);
  }
  if (motion.hitTestingPaused) {
    resumeLayersHitTesting(motion);
  }
  motion.layers = [];

  restoreLayers(layers);
};

const holdTimers = new WeakMap<
  Konva.Stage,
  Map<string, ReturnType<typeof setTimeout>>
>();

/**
 * For single steps that are not a gesture (a zoom button, fit to screen): moves
 * the stage in the cheap mode and leaves it after `settleMs` without another
 * step, so a series of quick steps shares one return to full quality.
 */
export const holdStageMotion = (
  stage: Konva.Stage,
  reason: string,
  options: WeaveStageMotionOptions,
  settleMs: number
) => {
  let timers = holdTimers.get(stage);

  if (!timers) {
    timers = new Map();
    holdTimers.set(stage, timers);
  }

  clearTimeout(timers.get(reason));
  beginStageMotion(stage, reason, options);

  const timersOfStage = timers;
  timersOfStage.set(
    reason,
    setTimeout(() => {
      timersOfStage.delete(reason);
      endStageMotion(stage, reason);
    }, settleMs)
  );
};
