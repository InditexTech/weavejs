// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import Konva from 'konva';
import { isStageMoving } from '@/utils/stage-motion';
import {
  defaultImageErrorRender,
  defaultImageLoadingRender,
  defaultImagePendingRender,
} from './loading-renderers';
import type {
  WeaveImageLoadingConfig,
  WeaveImageLoadingRender,
  WeaveImageLoadingRenderInfo,
  WeaveImageState,
} from './types';

export type WeaveImageLoadingVisualState =
  | 'waiting'
  | 'loading'
  | 'failed'
  | 'ready';

export const WEAVE_IMAGE_LOADING_FRAME_MS = 33;
export const WEAVE_IMAGE_LOADING_FADE_FRAME_MS = 16;
export const WEAVE_IMAGE_LOADING_MAX_ANIMATION_MS = 60_000;

// Every frame redraws the whole layer, so the frames are spaced to keep them
// under a tenth of the time, and a layer that is too costly is not animated.
const FRAME_COST_RATIO = 10;
const MAX_FRAME_MS = 1000;
const HEAVY_DRAW_MS = 16;
const HEAVY_RETRY_MS = 5000;
const INPUT_QUIET_MS = 250;
const INPUT_EVENTS = ['wheel', 'pointerdown', 'pointermove', 'touchmove'];

type RenderKind = 'renderLoading' | 'renderPending' | 'renderError';

const DEFAULT_RENDERERS: Record<RenderKind, WeaveImageLoadingRender> = {
  renderLoading: defaultImageLoadingRender,
  renderPending: defaultImagePendingRender,
  renderError: defaultImageErrorRender,
};

export type WeaveImageLoadingDependencies = {
  config: () => WeaveImageLoadingConfig | undefined;
  getState: (id: string) => WeaveImageState | undefined;
  getThumbnail: (id: string) => HTMLImageElement | undefined;
  getSource: (id: string) => HTMLImageElement | undefined;
  getLiveStage: () => Konva.Stage | null | undefined;
  /** The image stopped showing effects: what was held back can be done. */
  onSettled: (id: string) => void;
  onRenderError?: (kind: string, error: unknown) => void;
};

type Entry = {
  /** The image was shown once: from then on no loading effects are drawn. */
  settled: boolean;
  failed: boolean;
  /** Effects were drawn on screen, so the image fades in when ready. */
  shown: boolean;
  /** Loaded, but its downscaled bitmap is not ready yet. */
  waiting: boolean;
  held: boolean;
  animatedSince?: number;
  fadeStart?: number;
  shape?: Konva.Shape;
};

const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

const isInView = (shape: Konva.Shape): boolean => {
  const stage = shape.getStage();
  if (!stage || !shape.getLayer()) {
    return false;
  }

  const box = shape.getClientRect({ skipShadow: true, skipStroke: true });

  return (
    box.x + box.width > 0 &&
    box.x < stage.width() &&
    box.y + box.height > 0 &&
    box.y < stage.height()
  );
};

/**
 * Draws what an image shows while it loads, when it becomes ready and when it
 * fails. Everything is drawn on the screen only and nothing is stored in the
 * node, so exports, clones, thumbnails and the server draw as without it.
 */
export class WeaveImageLoadingEffects {
  private readonly entries = new Map<string, Entry>();
  private readonly animated = new Set<string>();
  private readonly failedRenderers = new Set<RenderKind>();
  private timer?: ReturnType<typeof setTimeout>;
  private drawCost = 0;
  private drawnAt = 0;
  private lastInput = -Infinity;
  private inputTarget?: HTMLElement;

  constructor(private readonly deps: WeaveImageLoadingDependencies) {}

  isEnabled(): boolean {
    return this.deps.config()?.enabled === true;
  }

  getVisualState(id: string, hasURL: boolean): WeaveImageLoadingVisualState {
    if (!hasURL) {
      return 'waiting';
    }

    const entry = this.entries.get(id);
    if (entry?.failed) {
      return 'failed';
    }
    if (entry?.settled) {
      return 'ready';
    }

    const state = this.deps.getState(id);
    if (state?.status === 'loaded' && !state.error && !entry?.waiting) {
      return 'ready';
    }

    return 'loading';
  }

  /** Whether effects are, or are about to be, on screen for the image. */
  isBusy(id: string): boolean {
    if (!this.isEnabled()) {
      return false;
    }

    const entry = this.entries.get(id);
    if (entry?.fadeStart !== undefined || entry?.waiting) {
      return this.hold(id);
    }
    if (entry?.settled) {
      return false;
    }

    const state = this.deps.getState(id);
    if (state?.status === 'loaded' && !state.error) {
      return false;
    }

    return this.hold(id);
  }

  loadStarted(id: string) {
    const entry = this.entries.get(id);
    if (entry?.failed) {
      entry.failed = false;
      entry.animatedSince = undefined;
      this.redraw(entry);
    }
  }

  failed(id: string) {
    if (!this.isEnabled()) {
      return;
    }
    const entry = this.entry(id);
    entry.failed = true;
    entry.waiting = false;
    this.redraw(entry);
  }

  /** The image is loaded, and waits for its bitmap to be drawn. */
  waiting(id: string) {
    if (this.isEnabled()) {
      this.entry(id).waiting = true;
    }
  }

  ready(id: string, error: boolean) {
    if (!this.isEnabled()) {
      return;
    }

    const entry = this.entry(id);
    entry.waiting = false;

    // already fading: its last frame and its cache are taken care of
    if (error || entry.fadeStart !== undefined) {
      return;
    }

    const fade =
      entry.shown &&
      !entry.settled &&
      this.fadeMs() > 0 &&
      !this.isHeavy() &&
      !prefersReducedMotion();
    entry.failed = false;
    entry.settled = true;

    if (fade) {
      entry.fadeStart = Date.now();
      this.animate(id);
      this.redraw(entry);
      return;
    }

    this.releaseHeld(id, entry);
  }

  attachPlaceholder(shape: Konva.Rect, id: string) {
    shape.sceneFunc((ctx, node) => {
      const rect = node as Konva.Rect;
      if (!this.isOnScreen(ctx, rect, shape)) {
        Konva.Rect.prototype._sceneFunc.call(rect, ctx);
        return;
      }

      const hasURL = !!rect.getParent()?.attrs.imageURL;
      if (this.getVisualState(id, hasURL) === 'failed') {
        this.entry(id).shape = rect;
        this.drawError(ctx, rect, id);
        return;
      }

      this.drawSkeleton(ctx, rect, id);
    });
    shape.hitFunc((ctx, node) => {
      ctx.beginPath();
      ctx.rect(0, 0, node.width(), node.height());
      ctx.closePath();
      ctx.fillStrokeShape(node);
    });
  }

  /** What to draw while the bitmap of a loaded image is being made. */
  drawPending(ctx: Konva.Context, shape: Konva.Image, id: string): boolean {
    if (!this.isEnabled() || this.entries.get(id)?.settled) {
      return false;
    }

    if (ctx.canvas !== shape.getLayer()?.getCanvas()) {
      return false;
    }

    this.drawUnderlay(ctx, shape, id);
    return true;
  }

  /** Wraps the draw function the image shape already has. */
  attachImage(shape: Konva.Image, id: string) {
    const base = shape.sceneFunc() as
      | ((ctx: Konva.Context, node: Konva.Shape) => void)
      | undefined;

    const drawBase = (ctx: Konva.Context, node: Konva.Image) => {
      if (base) {
        base.call(node, ctx, node);
        return;
      }
      Konva.Image.prototype._sceneFunc.call(node, ctx);
    };

    shape.sceneFunc((ctx, node) => {
      const image = node as Konva.Image;
      if (!this.isOnScreen(ctx, image, shape)) {
        drawBase(ctx, image);
        return;
      }

      const entry = this.entries.get(id);
      const progress = this.fadeProgress(id, entry);

      if (progress !== undefined) {
        this.drawUnderlay(ctx, image, id);
        const context = ctx._context;
        const alpha = context.globalAlpha;
        context.globalAlpha = alpha * progress;
        drawBase(ctx, image);
        context.globalAlpha = alpha;
        return;
      }

      drawBase(ctx, image);

      if (this.isThumbnailPending(image, id, entry)) {
        this.entry(id).shown = true;
        this.drawSpinner(ctx, image, id);
      }
    });
  }

  release(id: string) {
    this.entries.delete(id);
    this.animated.delete(id);
  }

  destroy() {
    clearTimeout(this.timer);
    this.timer = undefined;
    INPUT_EVENTS.forEach((type) =>
      this.inputTarget?.removeEventListener(type, this.onInput, true)
    );
    this.inputTarget = undefined;
    this.entries.clear();
    this.animated.clear();
  }

  // a pointer that moves with no button pressed changes nothing on screen
  private readonly onInput = (event: Event) => {
    if (event.type !== 'pointermove' || (event as PointerEvent).buttons > 0) {
      this.lastInput = performance.now();
    }
  };

  private watchInput() {
    if (this.inputTarget) {
      return;
    }
    this.inputTarget = this.deps.getLiveStage()?.container?.();
    INPUT_EVENTS.forEach((type) =>
      this.inputTarget?.addEventListener(type, this.onInput, {
        capture: true,
        passive: true,
      })
    );
  }

  private isBusyWith(stage: Konva.Stage | null | undefined): boolean {
    return (
      performance.now() - this.lastInput < INPUT_QUIET_MS ||
      (!!stage && isStageMoving(stage))
    );
  }

  private isHeavy(): boolean {
    return (
      this.drawCost > HEAVY_DRAW_MS &&
      performance.now() - this.drawnAt < HEAVY_RETRY_MS
    );
  }

  private fadeMs(): number {
    return this.deps.config()?.fadeMs ?? 0;
  }

  private entry(id: string): Entry {
    let entry = this.entries.get(id);
    if (!entry) {
      entry = {
        settled: false,
        failed: false,
        shown: false,
        waiting: false,
        held: false,
      };
      this.entries.set(id, entry);
    }
    return entry;
  }

  private hold(id: string): boolean {
    this.entry(id).held = true;
    return true;
  }

  private releaseHeld(id: string, entry: Entry) {
    this.animated.delete(id);
    if (entry.held) {
      entry.held = false;
      this.deps.onSettled(id);
    }
  }

  private isOnScreen(
    ctx: Konva.Context,
    node: Konva.Shape,
    attached: Konva.Shape
  ): boolean {
    if (!this.isEnabled() || node !== attached) {
      return false;
    }

    const layer = node.getLayer();

    return (
      !!layer &&
      node.getStage() === this.deps.getLiveStage() &&
      ctx.canvas === layer.getCanvas()
    );
  }

  private isThumbnailPending(
    shape: Konva.Image,
    id: string,
    entry: Entry | undefined
  ): boolean {
    const thumbnail = this.deps.getThumbnail(id);
    if (!thumbnail || entry?.settled || entry?.failed) {
      return false;
    }

    if (entry?.waiting) {
      return true;
    }

    return (
      shape.image() === thumbnail && this.deps.getState(id)?.status !== 'loaded'
    );
  }

  private fadeProgress(
    id: string,
    entry: Entry | undefined
  ): number | undefined {
    if (entry?.fadeStart === undefined) {
      return undefined;
    }

    const elapsed = Date.now() - entry.fadeStart;
    if (elapsed < this.fadeMs()) {
      return elapsed / this.fadeMs();
    }

    return undefined;
  }

  // Whether the sweep or the spinner moves, keeping the animation running.
  private isMoving(shape: Konva.Shape, id: string): boolean {
    if (prefersReducedMotion()) {
      return false;
    }

    const entry = this.entry(id);
    entry.shape = shape;
    entry.animatedSince ??= Date.now();

    if (
      this.isHeavy() ||
      Date.now() - entry.animatedSince >= WEAVE_IMAGE_LOADING_MAX_ANIMATION_MS
    ) {
      return false;
    }

    this.animate(id);

    return !this.isBusyWith(shape.getStage());
  }

  private animate(id: string) {
    this.animated.add(id);
    this.watchInput();
    this.schedule();
  }

  private schedule() {
    if (this.timer !== undefined || this.animated.size === 0) {
      return;
    }

    const fading = Array.from(this.animated).some(
      (id) => this.entries.get(id)?.fadeStart !== undefined
    );

    this.timer = setTimeout(() => {
      this.timer = undefined;
      this.tick();
    }, Math.min(MAX_FRAME_MS, Math.max(fading ? WEAVE_IMAGE_LOADING_FADE_FRAME_MS : WEAVE_IMAGE_LOADING_FRAME_MS, this.drawCost * FRAME_COST_RATIO)));
  }

  private tick() {
    const layers = new Set<Konva.Layer>();
    const now = Date.now();

    for (const id of Array.from(this.animated)) {
      const entry = this.entries.get(id);
      const shape = entry?.shape;
      const layer = shape?.getLayer();

      if (entry?.fadeStart !== undefined) {
        // the last frame has to be drawn: wait for the input to end
        if (this.isBusyWith(shape?.getStage())) {
          continue;
        }
        if (layer) {
          layers.add(layer);
        }
        if (now - entry.fadeStart >= this.fadeMs()) {
          entry.fadeStart = undefined;
          this.releaseHeld(id, entry);
        }
        continue;
      }

      const expired =
        now - (entry?.animatedSince ?? now) >=
        WEAVE_IMAGE_LOADING_MAX_ANIMATION_MS;

      if (
        !entry ||
        entry.settled ||
        entry.failed ||
        !shape ||
        !layer ||
        !shape.isVisible() ||
        !isInView(shape)
      ) {
        this.animated.delete(id);
        continue;
      }

      if (this.isBusyWith(shape.getStage())) {
        continue;
      }

      layers.add(layer);

      // one last frame, without the movement
      if (expired || this.isHeavy()) {
        this.animated.delete(id);
      }
    }

    if (layers.size > 0) {
      const start = performance.now();
      // the animation changes nothing that can be clicked: leave the hit canvas
      layers.forEach((layer) => layer.drawScene());
      this.drawnAt = performance.now();
      this.drawCost = this.drawnAt - start;
    }
    this.schedule();
  }

  private redraw(entry: Entry) {
    entry.shape?.getLayer()?.batchDraw();
  }

  /** Draws the thumbnail of the image, cropped as the image. */
  drawThumbnail(ctx: Konva.Context, shape: Konva.Image, id: string): boolean {
    const thumbnail = this.deps.getThumbnail(id);
    if (!thumbnail) {
      return false;
    }

    const width = shape.width();
    const height = shape.height();

    if (!shape.cropWidth() || !shape.cropHeight()) {
      ctx.drawImage(thumbnail, 0, 0, width, height);
      return true;
    }

    // the crop is in pixels of the final image
    const source = this.deps.getSource(id);
    const sourceWidth = source?.naturalWidth || source?.width;
    const ratio = sourceWidth ? thumbnail.width / sourceWidth : 1;

    ctx.drawImage(
      thumbnail,
      shape.cropX() * ratio,
      shape.cropY() * ratio,
      shape.cropWidth() * ratio,
      shape.cropHeight() * ratio,
      0,
      0,
      width,
      height
    );
    return true;
  }

  private drawUnderlay(ctx: Konva.Context, shape: Konva.Image, id: string) {
    if (!this.drawThumbnail(ctx, shape, id)) {
      this.drawSkeleton(ctx, shape, id);
    }
  }

  private drawSkeleton(ctx: Konva.Context, shape: Konva.Shape, id: string) {
    this.entry(id).shown = true;
    this.render(ctx, shape, id, 'renderLoading', this.isMoving(shape, id));
  }

  private drawError(ctx: Konva.Context, shape: Konva.Shape, id: string) {
    this.render(ctx, shape, id, 'renderError', false);
  }

  private drawSpinner(ctx: Konva.Context, shape: Konva.Shape, id: string) {
    this.render(ctx, shape, id, 'renderPending', this.isMoving(shape, id));
  }

  // Draws with the function of the app when there is one, and with the built-in
  // one when there is none or it throws.
  private render(
    ctx: Konva.Context,
    shape: Konva.Shape,
    id: string,
    kind: RenderKind,
    animate: boolean
  ) {
    const config = this.deps.config()!;
    const scale = shape.getAbsoluteScale();
    const hasURL = !!shape.getParent()?.attrs.imageURL;
    const state = this.getVisualState(id, hasURL);
    const info: WeaveImageLoadingRenderInfo = {
      id,
      width: shape.width(),
      height: shape.height(),
      state: state === 'ready' ? 'loading' : state,
      colors: config.colors,
      time: Date.now(),
      scale: { x: Math.abs(scale.x) || 1, y: Math.abs(scale.y) || 1 },
      animate,
    };

    const draw = (renderer: WeaveImageLoadingRender) => {
      ctx.save();
      try {
        // a flipped image is drawn mirrored: the effects are not
        if (shape.scaleX() < 0) {
          ctx.translate(info.width, 0);
          ctx.scale(-1, 1);
        }
        if (shape.scaleY() < 0) {
          ctx.translate(0, info.height);
          ctx.scale(1, -1);
        }
        renderer(ctx, info);
      } finally {
        ctx.restore();
      }
    };

    const custom = config[kind];
    if (custom) {
      try {
        draw(custom);
        return;
      } catch (error) {
        // it is called on every frame: report it once
        if (!this.failedRenderers.has(kind)) {
          this.failedRenderers.add(kind);
          this.deps.onRenderError?.(kind, error);
        }
      }
    }

    draw(DEFAULT_RENDERERS[kind]);
  }
}
