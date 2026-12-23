// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type { WeaveBitmapWorker } from '../bitmap-worker';
import { WEAVE_IMAGE_ADJUSTMENTS_KELVIN_GAINS } from './constants';
import { adjustmentsKernelSource, normalizeAdjustmentsSource } from './kernel';
import {
  openPreviewSourceSource,
  renderPreviewBitmapSource,
  sniffImageFileSource,
} from './pipeline';
import type {
  WeaveImageAdjustments,
  WeaveImageAdjustmentsConfig,
  WeaveImageAdjustmentsNormalized,
} from './types';

type LocalSource = { width: number; height: number; pixels: Uint8ClampedArray };

type Entry = {
  nodeId: string;
  url: string;
  session: string;
  /** the worker has the pixels of this image */
  opened: boolean;
  /** the pixels, when the work is done on the main thread */
  local?: LocalSource;
  running: boolean;
  /** the values that wait for the one that is being computed */
  queued?: WeaveImageAdjustmentsNormalized;
  bitmap?: ImageBitmap;
  /** removes the preview as soon as the image that replaces it has loaded */
  clearOnLoad: boolean;
  failed: boolean;
  destroyed: boolean;
};

/**
 * The live previews of adjustments, one per image node, shown on this client
 * only. The work is done in the worker of the image node (the main thread when
 * workers are not available): it keeps a reduced copy of the original image,
 * and every change of the values adjusts a copy of it and sends back a bitmap.
 * Values that arrive while one is being computed are replaced by the newest.
 */
export class WeaveImagePreview {
  private readonly entries = new Map<string, Entry>();
  private sequence = 0;

  constructor(
    private readonly worker: WeaveBitmapWorker,
    private readonly config: () => WeaveImageAdjustmentsConfig,
    private readonly onChange: (nodeId: string) => void,
    private readonly onError: (nodeId: string, error: Error) => void
  ) {}

  /** Whether there is a preview on any node. */
  hasAny(): boolean {
    return this.entries.size > 0;
  }

  has(nodeId: string): boolean {
    return this.entries.has(nodeId);
  }

  /** The bitmap to draw instead of the image, if there is one yet. */
  get(nodeId: string): ImageBitmap | undefined {
    return this.entries.get(nodeId)?.bitmap;
  }

  /**
   * Previews the adjustments of the image at `url` (an absolute URL) on the
   * node. Throws a `RangeError` when the tint colour is not a hex colour.
   */
  set(
    nodeId: string,
    url: string,
    adjustments: Partial<WeaveImageAdjustments>
  ): void {
    const normalized = normalizeAdjustmentsSource(adjustments);

    let entry = this.entries.get(nodeId);
    if (entry && entry.url !== url) {
      this.clear(nodeId);
      entry = undefined;
    }

    if (!entry) {
      entry = {
        nodeId,
        url,
        session: `${nodeId}:${++this.sequence}`,
        opened: false,
        running: false,
        clearOnLoad: false,
        failed: false,
        destroyed: false,
      };
      this.entries.set(nodeId, entry);
    }

    entry.clearOnLoad = false;
    entry.queued = normalized;
    void this.pump(entry);
  }

  /** Removes the preview of the node. */
  clear(nodeId: string): void {
    const entry = this.entries.get(nodeId);
    if (!entry) {
      return;
    }

    entry.destroyed = true;
    entry.queued = undefined;
    entry.bitmap?.close();
    entry.bitmap = undefined;
    entry.local = undefined;
    this.entries.delete(nodeId);

    if (entry.opened) {
      this.worker.post(entry.url, {
        type: 'preview-close',
        session: entry.session,
      });
    }

    this.onChange(nodeId);
  }

  /**
   * Removes the preview of the node once the image that replaces the one it
   * was made for has loaded, so the swap does not show the unadjusted image
   * for a moment. It is removed now when `loaded` is true.
   */
  clearWhenLoaded(nodeId: string, loaded = false): void {
    const entry = this.entries.get(nodeId);
    if (!entry) {
      return;
    }

    if (loaded) {
      this.clear(nodeId);
      return;
    }

    entry.clearOnLoad = true;
  }

  /** The image of the node has loaded: a preview that waits for it goes. */
  imageLoaded(nodeId: string): void {
    if (this.entries.get(nodeId)?.clearOnLoad) {
      this.clear(nodeId);
    }
  }

  clearAll(): void {
    for (const nodeId of Array.from(this.entries.keys())) {
      this.clear(nodeId);
    }
  }

  private async pump(entry: Entry): Promise<void> {
    if (entry.running) {
      return;
    }

    entry.running = true;
    try {
      while (entry.queued && !entry.destroyed && !entry.failed) {
        const adjustments = entry.queued;
        entry.queued = undefined;

        const bitmap = await this.compute(entry, adjustments);

        if (entry.destroyed || !bitmap) {
          bitmap?.close();
          continue;
        }

        entry.bitmap?.close();
        entry.bitmap = bitmap;
        this.onChange(entry.nodeId);
      }
    } catch (error) {
      entry.failed = true;
      this.onError(entry.nodeId, error as Error);
    } finally {
      entry.running = false;
    }
  }

  private async compute(
    entry: Entry,
    adjustments: WeaveImageAdjustmentsNormalized
  ): Promise<ImageBitmap | undefined> {
    if (!entry.local) {
      if (!entry.opened && !(await this.open(entry))) {
        // no worker: the same steps on the main thread
        entry.local = await this.openLocal(entry);
      }
    }

    if (entry.destroyed) {
      return undefined;
    }

    if (entry.local) {
      return renderPreviewBitmapSource(
        entry.local,
        adjustments,
        WEAVE_IMAGE_ADJUSTMENTS_KELVIN_GAINS,
        adjustmentsKernelSource
      );
    }

    const reply = await this.worker.request(entry.url, {
      type: 'preview-adjust',
      session: entry.session,
      adjustments,
    });

    if (reply?.ok) {
      return reply.bitmap;
    }

    if (reply?.error?.code === 'SessionLost') {
      // the worker let the pixels go: open them again and go on
      entry.opened = false;
      entry.queued ??= adjustments;
      return undefined;
    }

    throw new Error(
      reply?.error?.message ?? 'The preview could not be computed',
      { cause: reply?.error?.code }
    );
  }

  /** Opens the session in the worker. `false` when no worker can do it. */
  private async open(entry: Entry): Promise<boolean> {
    const reply = await this.worker.request(entry.url, {
      type: 'preview-open',
      session: entry.session,
      url: entry.url,
      maxSide: this.config().previewMaxSide,
    });

    if (!reply) {
      return false;
    }

    if (!reply.ok) {
      throw new Error(
        reply.error?.message ?? 'The preview could not be opened',
        { cause: reply.error?.code }
      );
    }

    entry.opened = true;
    return true;
  }

  private async openLocal(entry: Entry): Promise<LocalSource> {
    let file: Blob;
    try {
      const response = await fetch(entry.url, {
        mode: 'cors',
        cache: 'force-cache',
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      file = await response.blob();
    } catch {
      throw new Error('The image could not be downloaded', {
        cause: 'ErrorLoadingImage',
      });
    }

    return openPreviewSourceSource(
      file,
      this.config().previewMaxSide,
      sniffImageFileSource
    );
  }
}
