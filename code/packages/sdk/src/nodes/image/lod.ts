// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import Konva from 'konva';
import type { WeaveImageDownscaleConfig } from './types';
import { getFullPixelRatio } from '@/utils/stage-motion';
import { WEAVE_LOW_QUALITY_RENDER_ATTR } from '@/constants';
import { WeaveBitmapWorker } from './bitmap-worker';

type LodEntry = {
  key?: string | ImageSource;
  bitmap?: ImageBitmap;
  staleBitmap?: ImageBitmap;
  bitmapWidth: number;
  pendingWidth: number;
  wantedWidth: number;
  timer?: ReturnType<typeof setTimeout>;
  awaitingReady?: boolean;
  waitingSince?: number;
  /** When the job that makes the bitmap started, undefined while queued. */
  jobStartedAt?: number;
  failed?: boolean;
  gaveUp?: boolean;
  destroyed: boolean;
};

type ImageSource = HTMLImageElement | ImageBitmap;

const MIN_BUCKET = 256;
const MAX_IN_FLIGHT = 6;
const FAR_KEEP_WIDTH = 1024;
const MAX_FULL_SIZE_PIXELS = 64_000_000;
const MAX_WAIT_MS = 6000;
const MAX_FAILURES = 5;
const BLOB_CACHE_BYTES = 256 * 1024 * 1024;

const nextPowerOfTwo = (value: number): number =>
  2 ** Math.ceil(Math.log2(Math.max(1, value)));

/**
 * Draws images from a downscaled bitmap, matched to the size they have on the
 * screen, instead of from the full-resolution original.
 *
 * Drawing a large image decodes it on the main thread, and that decode stalls
 * panning. The downscaled bitmap is created off the main thread
 * (`createImageBitmap`), so the original is only drawn until it is ready.
 * Anything not drawn into the on-screen layer canvas (exports, caches) keeps
 * using the original.
 */
export class WeaveImageLod {
  private readonly entries = new Map<string, LodEntry>();
  private readonly queue: Array<{
    shape: Konva.Image;
    job: () => Promise<void>;
  }> = [];
  private inFlight = 0;
  private lastJobDoneAt = 0;
  private failures = 0;
  private supported: boolean;
  private readonly blobs = new Map<string, Blob>();
  private blobBytes = 0;
  private readonly blobRequests = new Map<string, Promise<Blob | undefined>>();

  constructor(
    private readonly config: () => WeaveImageDownscaleConfig,
    private readonly onReady?: (id: string, hasBitmap: boolean) => void,
    private readonly bitmapWorker: WeaveBitmapWorker = new WeaveBitmapWorker()
  ) {
    this.supported =
      typeof createImageBitmap === 'function' && typeof window !== 'undefined';
  }

  isEnabled(): boolean {
    return this.supported && this.config().enabled;
  }

  /**
   * Replaces the draw function of the shape. Besides the downscaled bitmaps,
   * it draws the preview of an adjustment (`getPreview`) on the screen, which
   * has to be possible with downscaled drawing disabled too.
   */
  attach(
    shape: Konva.Image,
    getOriginal: () => ImageSource | undefined,
    getPlaceholderFill: () => string,
    getLiveStage: () => Konva.Stage | null | undefined,
    getPreview?: () => ImageBitmap | undefined
  ) {
    shape.sceneFunc((ctx, node) => {
      const image = node as Konva.Image;
      const original = getOriginal();
      // only the shape the preview is for: clones (exports) share this function
      const preview = image === shape ? getPreview?.() : undefined;

      if (!preview && !this.isEnabled()) {
        Konva.Image.prototype._sceneFunc.call(image, ctx);
        return;
      }

      const source = this.pickSource(
        ctx,
        image,
        original,
        getLiveStage(),
        preview
      );

      // the bitmap is on its way: drawing the original now would decode it on
      // the main thread, so the placeholder stays
      if (source === null) {
        ctx.save();
        ctx.setAttr('fillStyle', getPlaceholderFill());
        ctx.fillRect(0, 0, image.width(), image.height());
        ctx.restore();
        return;
      }

      if (!source || !original || source === original) {
        Konva.Image.prototype._sceneFunc.call(image, ctx);
        return;
      }

      const ratio = source.width / this.sourceWidth(original);
      const attrs = image.attrs;
      const previous = {
        image: attrs.image,
        cropX: attrs.cropX,
        cropY: attrs.cropY,
        cropWidth: attrs.cropWidth,
        cropHeight: attrs.cropHeight,
      };

      attrs.image = source;
      if (attrs.cropWidth && attrs.cropHeight) {
        attrs.cropX = (attrs.cropX ?? 0) * ratio;
        attrs.cropY = (attrs.cropY ?? 0) * ratio;
        attrs.cropWidth = attrs.cropWidth * ratio;
        attrs.cropHeight = attrs.cropHeight * ratio;
      }

      try {
        Konva.Image.prototype._sceneFunc.call(image, ctx);
      } finally {
        Object.assign(attrs, previous);
      }
    });
  }

  release(id: string) {
    const entry = this.entries.get(id);
    if (!entry) {
      return;
    }
    entry.destroyed = true;
    clearTimeout(entry.timer);
    entry.bitmap?.close();
    entry.staleBitmap?.close();
    this.entries.delete(id);
  }

  releaseAll() {
    for (const id of Array.from(this.entries.keys())) {
      this.release(id);
    }
    this.blobs.clear();
    this.blobBytes = 0;
  }

  private sourceKey(original: ImageSource): string | ImageSource {
    if (
      typeof HTMLImageElement !== 'undefined' &&
      original instanceof HTMLImageElement
    ) {
      return original.currentSrc || original.src || original;
    }

    return original;
  }

  private sourceWidth(original: ImageSource): number {
    return (original as HTMLImageElement).naturalWidth || original.width || 1;
  }

  private pickSource(
    ctx: Konva.Context,
    shape: Konva.Image,
    original: ImageSource | undefined,
    liveStage: Konva.Stage | null | undefined,
    preview?: ImageBitmap
  ): ImageSource | null | undefined {
    // only what is drawn on the screen: clones (exports, thumbnails) and other
    // canvases get the original, unless they ask for low quality
    const layer = shape.getLayer();
    if (!original || !layer) {
      return original;
    }
    if (shape.getStage() !== liveStage) {
      return this.pickCloneSource(shape, original);
    }

    const id = shape.getAttr('nodeId') as string | undefined;

    // the preview of an adjustment is drawn on the screen only
    if (preview && ctx.canvas === layer.getCanvas()) {
      return preview;
    }

    if (!this.isEnabled()) {
      return original;
    }

    if (ctx.canvas !== layer.getCanvas()) {
      // a render that does not need the full quality (the minimap) takes what
      // is already made, and never waits for it
      if (id && liveStage?.getAttr(WEAVE_LOW_QUALITY_RENDER_ATTR)) {
        const entry = this.entries.get(id);
        return entry?.bitmap ?? entry?.staleBitmap ?? original;
      }

      return original;
    }

    if (!id) {
      return original;
    }

    const needed = this.neededWidth(ctx, shape, original);
    this.want(id, shape, original, needed);

    const entry = this.entries.get(id);
    const bitmap = this.bitmapToDraw(entry, needed, shape);
    if (bitmap) {
      return bitmap;
    }

    if (this.isWaitingForBitmap(id, entry, original)) {
      return null;
    }

    return original;
  }

  // A clone of the stage marked as low quality (a thumbnail) never decodes a
  // large original: it takes the bitmap of the node, or draws the placeholder
  // when there is none.
  private pickCloneSource(
    shape: Konva.Image,
    original: ImageSource
  ): ImageSource | null {
    const id = shape.getAttr('nodeId') as string | undefined;

    if (
      !id ||
      !this.isEnabled() ||
      !shape.getStage()?.getAttr?.(WEAVE_LOW_QUALITY_RENDER_ATTR)
    ) {
      return original;
    }

    const entry = this.entries.get(id);
    const bitmap =
      entry?.bitmap ?? (shape.cropWidth() ? undefined : entry?.staleBitmap);
    if (bitmap) {
      return bitmap;
    }

    return this.sourceWidth(original) >= this.config().minSourceWidth
      ? null
      : original;
  }

  private bitmapToDraw(
    entry: LodEntry | undefined,
    needed: number,
    shape: Konva.Image
  ): ImageBitmap | undefined {
    if (!entry) {
      return undefined;
    }

    if (entry.bitmap) {
      // A larger bitmap is on its way: keep drawing the smaller one, a little
      // soft for a moment, instead of decoding the original on the main thread.
      if (
        entry.bitmapWidth >= needed * 0.9 ||
        entry.wantedWidth > entry.bitmapWidth
      ) {
        return entry.bitmap;
      }

      return undefined;
    }

    // The node loaded another image (the final one after a fallback): keep
    // showing the bitmap of the previous one until the new one is ready, so the
    // swap does not go through the placeholder.
    if (entry.staleBitmap && entry.wantedWidth !== 0 && !shape.cropWidth()) {
      return entry.staleBitmap;
    }

    return undefined;
  }

  // No bitmap yet, and one is being made: wait for it instead of decoding the
  // large original on the main thread. But never for long: an image that does
  // not get its bitmap is drawn from the original.
  private isWaitingForBitmap(
    id: string,
    entry: LodEntry | undefined,
    original: ImageSource
  ): boolean {
    if (
      !this.supported ||
      !entry ||
      entry.bitmap ||
      entry.failed ||
      entry.gaveUp ||
      entry.wantedWidth === 0 ||
      this.sourceWidth(original) < this.config().minSourceWidth
    ) {
      return false;
    }

    entry.waitingSince ??= Date.now();

    // the time spent in the queue does not count, as long as the queue moves
    const since =
      entry.jobStartedAt ?? Math.max(entry.waitingSince, this.lastJobDoneAt);

    if (Date.now() - since < MAX_WAIT_MS) {
      return true;
    }

    entry.gaveUp = true;
    this.notifyReady(id, entry, false);
    return false;
  }

  private neededWidth(
    ctx: Konva.Context,
    shape: Konva.Image,
    original: ImageSource
  ): number {
    return this.neededWidthFor(shape, original, getFullPixelRatio(ctx.canvas));
  }

  private neededWidthFor(
    shape: Konva.Image,
    original: ImageSource,
    pixelRatio: number
  ): number {
    const sourceWidth = this.sourceWidth(original);
    const scale = shape.getAbsoluteScale();
    const shownWidth = shape.width() || sourceWidth;
    const usedSourceWidth = shape.cropWidth() || sourceWidth;
    const sourcePixelsPerDevicePixel =
      (Math.max(Math.abs(scale.x), Math.abs(scale.y)) *
        pixelRatio *
        shownWidth) /
      usedSourceWidth;

    return sourceWidth * Math.min(1, sourcePixelsPerDevicePixel);
  }

  // The width of the bitmap an image needs, or 0 when it is drawn from the
  // original.
  private targetFor(original: ImageSource, needed: number): number {
    const sourceWidth = this.sourceWidth(original);
    const sourceHeight =
      (original as HTMLImageElement).naturalHeight || original.height || 1;

    if (sourceWidth < this.config().minSourceWidth) {
      return 0;
    }

    const bucket = nextPowerOfTwo(Math.max(MIN_BUCKET, needed));
    if (bucket * 1.5 < sourceWidth) {
      return bucket;
    }

    // needs about the whole image: a full-size bitmap still decodes in the
    // background, which the original does not
    return sourceWidth * sourceHeight <= MAX_FULL_SIZE_PIXELS ? sourceWidth : 0;
  }

  private syncEntry(id: string, original: ImageSource): LodEntry {
    let entry = this.entries.get(id);
    if (!entry) {
      entry = {
        bitmapWidth: 0,
        pendingWidth: 0,
        wantedWidth: 0,
        destroyed: false,
      };
      this.entries.set(id, entry);
    }

    // the node loaded another file: start again, the same file loaded again
    // (a new <img>) keeps what was made from it
    const key = this.sourceKey(original);
    if (entry.key !== key) {
      clearTimeout(entry.timer);
      entry.timer = undefined;
      entry.staleBitmap?.close();
      entry.staleBitmap = entry.bitmap;
      entry.bitmap = undefined;
      entry.bitmapWidth = 0;
      entry.pendingWidth = 0;
      entry.wantedWidth = 0;
      entry.waitingSince = undefined;
      entry.jobStartedAt = undefined;
      entry.failed = false;
      entry.gaveUp = false;
      entry.key = key;
    }

    return entry;
  }

  /**
   * Starts the bitmap of an image that has just loaded, without waiting for it
   * to be drawn (images out of the view are not drawn). `waits` is true when
   * the image is shown as a placeholder until its bitmap is ready, and then
   * `onReady` is called.
   */
  prepare(
    id: string,
    shape: Konva.Image,
    original: ImageSource
  ): { waits: boolean; hasBitmap: boolean } {
    if (
      !this.isEnabled() ||
      this.sourceWidth(original) < this.config().minSourceWidth
    ) {
      return { waits: false, hasBitmap: false };
    }

    const entry = this.syncEntry(id, original);
    if (entry.bitmap) {
      return { waits: false, hasBitmap: true };
    }
    if (entry.failed) {
      return { waits: false, hasBitmap: false };
    }

    const pixelRatio =
      (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
    let target = this.targetFor(
      original,
      this.neededWidthFor(shape, original, pixelRatio)
    );
    if (target === 0) {
      return { waits: false, hasBitmap: false };
    }

    if (!this.isNearViewport(shape)) {
      target = Math.min(target, MIN_BUCKET);
    }

    entry.wantedWidth = target;
    entry.awaitingReady = true;
    if (!entry.pendingWidth) {
      this.apply(id, shape, original, target);
    }

    return { waits: true, hasBitmap: false };
  }

  /**
   * Tells whether an image can be drawn without decoding a large original,
   * and starts a small bitmap for it when there is none.
   */
  ensure(
    id: string,
    shape: Konva.Image,
    original: ImageSource
  ): 'ready' | 'pending' | 'unavailable' {
    if (
      !this.isEnabled() ||
      this.sourceWidth(original) < this.config().minSourceWidth
    ) {
      return 'ready';
    }

    const entry = this.syncEntry(id, original);
    if (entry.bitmap) {
      return 'ready';
    }
    if (entry.failed) {
      return 'unavailable';
    }
    if (!entry.pendingWidth) {
      entry.wantedWidth = MIN_BUCKET;
      this.apply(id, shape, original, MIN_BUCKET);
    }

    return 'pending';
  }

  private notifyReady(id: string, entry: LodEntry, hasBitmap: boolean) {
    if (!entry.awaitingReady) {
      return;
    }
    entry.awaitingReady = false;
    this.onReady?.(id, hasBitmap);
  }

  private want(
    id: string,
    shape: Konva.Image,
    original: ImageSource,
    needed: number
  ) {
    const config = this.config();
    const entry = this.syncEntry(id, original);
    if (entry.failed) {
      return;
    }
    const target = this.targetFor(original, needed);

    const current = entry.pendingWidth || entry.bitmapWidth;
    const keep =
      target === current ||
      (target !== 0 &&
        current !== 0 &&
        current >= target &&
        current <= target * 2);

    if (keep) {
      clearTimeout(entry.timer);
      entry.timer = undefined;
      entry.wantedWidth = current;
      return;
    }

    if (entry.wantedWidth === target && entry.timer) {
      return;
    }

    entry.wantedWidth = target;
    clearTimeout(entry.timer);
    entry.timer = setTimeout(
      () => {
        entry.timer = undefined;

        let target = entry.wantedWidth;
        const current = entry.pendingWidth || entry.bitmapWidth;

        // images far from the view only keep a small bitmap, so they can be
        // drawn without decoding the original when they come back into view
        if (target !== 0 && !this.isNearViewport(shape)) {
          if (current !== 0 && current <= FAR_KEEP_WIDTH) {
            return;
          }
          target = Math.min(target, MIN_BUCKET);
        }

        if (target === current) {
          return;
        }

        this.apply(id, shape, original, target);
      },
      entry.bitmap || entry.pendingWidth ? config.settleMs : 0
    );
  }

  private isNearViewport(shape: Konva.Image): boolean {
    const stage = shape.getStage();
    if (!stage) {
      return true;
    }

    const box = shape.getClientRect({ skipShadow: true, skipStroke: true });
    const marginX = stage.width();
    const marginY = stage.height();

    return (
      box.x + box.width > -marginX &&
      box.x < stage.width() + marginX &&
      box.y + box.height > -marginY &&
      box.y < stage.height() + marginY
    );
  }

  private apply(
    id: string,
    shape: Konva.Image,
    original: ImageSource,
    target: number
  ) {
    const entry = this.entries.get(id);
    if (!entry || entry.destroyed) {
      return;
    }

    if (target === 0) {
      entry.bitmap?.close();
      entry.bitmap = undefined;
      entry.staleBitmap?.close();
      entry.staleBitmap = undefined;
      entry.bitmapWidth = 0;
      this.notifyReady(id, entry, false);
      return;
    }

    const key = this.sourceKey(original);
    entry.pendingWidth = target;
    const job = async () => {
      if (
        entry.destroyed ||
        entry.pendingWidth !== target ||
        entry.key !== key
      ) {
        return;
      }

      try {
        entry.jobStartedAt = Date.now();
        const bitmap = await this.makeBitmap(original, target);

        if (
          entry.destroyed ||
          entry.pendingWidth !== target ||
          entry.key !== key
        ) {
          bitmap.close();
          return;
        }

        entry.bitmap?.close();
        entry.staleBitmap?.close();
        entry.staleBitmap = undefined;
        entry.bitmap = bitmap;
        entry.bitmapWidth = target;
        entry.waitingSince = undefined;
        shape.getLayer()?.batchDraw();
        this.notifyReady(id, entry, true);
      } catch {
        // this image is drawn from the original; only if it keeps happening
        // the bitmaps are given up
        entry.failed = true;
        this.notifyReady(id, entry, false);

        this.failures++;
        if (this.failures >= MAX_FAILURES) {
          this.supported = false;
          for (const [entryId, other] of this.entries) {
            this.notifyReady(entryId, other, false);
          }
        }
      } finally {
        entry.jobStartedAt = undefined;
        this.lastJobDoneAt = Date.now();
        if (entry.pendingWidth === target) {
          entry.pendingWidth = 0;
        }
      }
    };
    this.queue.push({ shape, job });
    this.drain();
  }

  // In a worker when it can, so neither the download nor the decode touch the
  // main thread. If it cannot, here with the file fetched on the main thread.
  private async makeBitmap(
    original: ImageSource,
    target: number
  ): Promise<ImageBitmap> {
    const sourceWidth = this.sourceWidth(original);
    const url = this.imageURL(original);

    if (url && this.bitmapWorker.isAvailable()) {
      const bitmap = await this.bitmapWorker.create(
        url,
        target >= sourceWidth ? undefined : target
      );
      if (bitmap) {
        return bitmap;
      }
    }

    const sourceHeight =
      (original as HTMLImageElement).naturalHeight || original.height;
    const input = await this.getInput(original);

    return target >= sourceWidth
      ? createImageBitmap(input)
      : createImageBitmap(input, {
          resizeWidth: target,
          resizeHeight: Math.max(
            1,
            Math.round((sourceHeight * target) / sourceWidth)
          ),
          resizeQuality: 'high',
        });
  }

  private imageURL(original: ImageSource): string | undefined {
    if (
      typeof HTMLImageElement !== 'undefined' &&
      original instanceof HTMLImageElement
    ) {
      return original.currentSrc || original.src || undefined;
    }

    return undefined;
  }

  // Resizing from an <img> decodes the whole image on the main thread, while
  // resizing from a Blob decodes it in the background. The files are kept, up
  // to a limit, so zooming does not download an image again for every size.
  private async getInput(original: ImageSource): Promise<ImageBitmapSource> {
    if (
      typeof HTMLImageElement !== 'undefined' &&
      original instanceof HTMLImageElement
    ) {
      const url = original.currentSrc || original.src;
      if (url && typeof fetch === 'function') {
        const blob = await this.getBlob(url);
        if (blob) {
          return blob;
        }
      }
    }

    return original;
  }

  private getBlob(url: string): Promise<Blob | undefined> {
    const cached = this.blobs.get(url);
    if (cached) {
      // most recently used goes last
      this.blobs.delete(url);
      this.blobs.set(url, cached);
      return Promise.resolve(cached);
    }

    let request = this.blobRequests.get(url);
    if (!request) {
      request = (async () => {
        try {
          // the <img> that just loaded this file has left it in the HTTP cache
          const response = await fetch(url, {
            mode: 'cors',
            cache: 'force-cache',
          });
          if (!response.ok) {
            return undefined;
          }
          const blob = await response.blob();
          this.storeBlob(url, blob);
          return blob;
        } catch {
          // falls back to the element
          return undefined;
        } finally {
          this.blobRequests.delete(url);
        }
      })();
      this.blobRequests.set(url, request);
    }

    return request;
  }

  private storeBlob(url: string, blob: Blob) {
    if (blob.size > BLOB_CACHE_BYTES) {
      return;
    }

    this.blobs.set(url, blob);
    this.blobBytes += blob.size;

    for (const [key, stored] of this.blobs) {
      if (this.blobBytes <= BLOB_CACHE_BYTES) {
        break;
      }
      this.blobs.delete(key);
      this.blobBytes -= stored.size;
    }
  }

  private drain() {
    while (this.inFlight < MAX_IN_FLIGHT && this.queue.length > 0) {
      // images in or near the view first
      let index = this.queue.findIndex((item) =>
        this.isNearViewport(item.shape)
      );
      if (index === -1) {
        index = 0;
      }

      const [item] = this.queue.splice(index, 1);
      this.inFlight++;
      void item.job().finally(() => {
        this.inFlight--;
        this.drain();
      });
    }
  }
}
