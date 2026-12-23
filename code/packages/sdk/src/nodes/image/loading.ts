// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import Konva from 'konva';
import { isStageMoving } from '@/utils/stage-motion';
import type { WeaveImageLoadingConfig, WeaveImageState } from './types';

export type WeaveImageLoadingVisualState =
  | 'waiting'
  | 'loading'
  | 'failed'
  | 'ready';

export const WEAVE_IMAGE_LOADING_FADE_MS = 350;
export const WEAVE_IMAGE_LOADING_FRAME_MS = 33;
export const WEAVE_IMAGE_LOADING_FADE_FRAME_MS = 16;
export const WEAVE_IMAGE_LOADING_MAX_ANIMATION_MS = 60_000;

const SWEEP_PERIOD_MS = 1600;
const GLYPH_MIN_WIDTH = 100;
const GLYPH_MIN_HEIGHT = 80;

export type WeaveImageLoadingDependencies = {
  config: () => WeaveImageLoadingConfig | undefined;
  getState: (id: string) => WeaveImageState | undefined;
  getThumbnail: (id: string) => HTMLImageElement | undefined;
  getSource: (id: string) => HTMLImageElement | undefined;
  getLiveStage: () => Konva.Stage | null | undefined;
  /** The image stopped showing effects: what was held back can be done. */
  onSettled: (id: string) => void;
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
  private timer?: ReturnType<typeof setTimeout>;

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

    if (error) {
      return;
    }

    const fade = entry.shown && !entry.settled && !prefersReducedMotion();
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
        this.drawError(ctx, rect);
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
    this.entries.clear();
    this.animated.clear();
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
    if (elapsed < WEAVE_IMAGE_LOADING_FADE_MS) {
      return elapsed / WEAVE_IMAGE_LOADING_FADE_MS;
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
      Date.now() - entry.animatedSince >=
      WEAVE_IMAGE_LOADING_MAX_ANIMATION_MS
    ) {
      return false;
    }

    this.animate(id);

    const stage = shape.getStage();
    return !stage || !isStageMoving(stage);
  }

  private animate(id: string) {
    this.animated.add(id);
    this.schedule();
  }

  private schedule() {
    if (this.timer !== undefined || this.animated.size === 0) {
      return;
    }

    const fading = Array.from(this.animated).some(
      (id) => this.entries.get(id)?.fadeStart !== undefined
    );

    this.timer = setTimeout(
      () => {
        this.timer = undefined;
        this.tick();
      },
      fading ? WEAVE_IMAGE_LOADING_FADE_FRAME_MS : WEAVE_IMAGE_LOADING_FRAME_MS
    );
  }

  private tick() {
    const layers = new Set<Konva.Layer>();
    const now = Date.now();

    for (const id of Array.from(this.animated)) {
      const entry = this.entries.get(id);
      const shape = entry?.shape;
      const layer = shape?.getLayer();

      if (entry?.fadeStart !== undefined) {
        if (layer) {
          layers.add(layer);
        }
        if (now - entry.fadeStart >= WEAVE_IMAGE_LOADING_FADE_MS) {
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

      const stage = shape.getStage();
      if (stage && isStageMoving(stage)) {
        continue;
      }

      layers.add(layer);

      // one last frame, without the movement
      if (expired) {
        this.animated.delete(id);
      }
    }

    layers.forEach((layer) => layer.batchDraw());
    this.schedule();
  }

  private redraw(entry: Entry) {
    entry.shape?.getLayer()?.batchDraw();
  }

  private drawUnderlay(ctx: Konva.Context, shape: Konva.Image, id: string) {
    const thumbnail = this.deps.getThumbnail(id);
    if (!thumbnail) {
      this.drawSkeleton(ctx, shape, id);
      return;
    }

    const width = shape.width();
    const height = shape.height();

    if (!shape.cropWidth() || !shape.cropHeight()) {
      ctx.drawImage(thumbnail, 0, 0, width, height);
      return;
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
  }

  // Moves to the center of the shape, in screen units and never mirrored.
  private toScreenUnits(ctx: Konva.Context, shape: Konva.Shape) {
    const scale = shape.getAbsoluteScale();
    const x = Math.abs(scale.x) || 1;
    const y = Math.abs(scale.y) || 1;

    ctx.translate(shape.width() / 2, shape.height() / 2);
    ctx.scale(
      (shape.scaleX() < 0 ? -1 : 1) / x,
      (shape.scaleY() < 0 ? -1 : 1) / y
    );

    return { width: shape.width() * x, height: shape.height() * y };
  }

  private drawGlyph(
    ctx: Konva.Context,
    shape: Konva.Shape,
    color: string,
    broken: boolean
  ) {
    ctx.save();
    const { width, height } = this.toScreenUnits(ctx, shape);

    if (width >= GLYPH_MIN_WIDTH && height >= GLYPH_MIN_HEIGHT) {
      ctx.setAttr('strokeStyle', color);
      ctx.setAttr('lineWidth', 4);
      ctx.setAttr('lineJoin', 'round');
      ctx.setAttr('lineCap', 'round');

      ctx.beginPath();
      ctx.rect(-34, -27, 68, 54);
      ctx.moveTo(-26, 18);
      ctx.lineTo(-8, -2);
      ctx.lineTo(4, 10);
      ctx.lineTo(14, 1);
      ctx.lineTo(26, 14);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(14, -12, 5, 0, Math.PI * 2, false);
      ctx.stroke();

      if (broken) {
        ctx.beginPath();
        ctx.moveTo(-40, 34);
        ctx.lineTo(40, -34);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  private drawSkeleton(ctx: Konva.Context, shape: Konva.Shape, id: string) {
    const colors = this.deps.config()!.colors;
    const width = shape.width();
    const height = shape.height();

    this.entry(id).shown = true;

    ctx.save();
    ctx.setAttr('fillStyle', colors.background);
    ctx.fillRect(0, 0, width, height);
    ctx.restore();

    this.drawGlyph(ctx, shape, colors.icon, false);

    if (!this.isMoving(shape, id)) {
      return;
    }

    // all images sweep in phase
    const phase = (Date.now() % SWEEP_PERIOD_MS) / SWEEP_PERIOD_MS;
    const band = width * 0.4;
    const center = -band + phase * (width + band * 2);
    const gradient = ctx.createLinearGradient(
      center - band,
      0,
      center + band,
      0
    );
    gradient.addColorStop(0, 'rgba(255,255,255,0)');
    gradient.addColorStop(0.5, colors.highlight);
    gradient.addColorStop(1, 'rgba(255,255,255,0)');

    ctx.save();
    ctx.setAttr('fillStyle', gradient);
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  private drawError(ctx: Konva.Context, shape: Konva.Shape) {
    const colors = this.deps.config()!.colors;

    ctx.save();
    ctx.setAttr('fillStyle', colors.errorBackground);
    ctx.fillRect(0, 0, shape.width(), shape.height());
    ctx.restore();

    this.drawGlyph(ctx, shape, colors.errorIcon, true);
  }

  private drawSpinner(ctx: Konva.Context, shape: Konva.Shape, id: string) {
    const angle = this.isMoving(shape, id) ? (Date.now() / 200) % 7 : 0;

    ctx.save();
    const { width, height } = this.toScreenUnits(ctx, shape);

    if (width >= GLYPH_MIN_WIDTH && height >= GLYPH_MIN_HEIGHT) {
      const x = width / 2 - 24;
      const y = height / 2 - 24;

      ctx.setAttr('fillStyle', 'rgba(15,15,22,0.72)');
      ctx.beginPath();
      ctx.arc(x, y, 14, 0, Math.PI * 2, false);
      ctx.fill();

      ctx.setAttr('strokeStyle', '#ffffff');
      ctx.setAttr('lineWidth', 2.5);
      ctx.setAttr('lineCap', 'round');
      ctx.beginPath();
      ctx.arc(x, y, 7, angle, angle + 4.4, false);
      ctx.stroke();
    }

    ctx.restore();
  }
}
