// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type { WeaveBitmapWorker } from '../bitmap-worker';
import {
  WEAVE_IMAGE_ADJUSTMENTS_KELVIN_GAINS,
  WEAVE_IMAGE_ADJUSTMENTS_RENDER_TIMEOUT_MS,
} from './constants';
import { adjustmentsKernelSource, normalizeAdjustmentsSource } from './kernel';
import { renderAdjustedBlobSource, sniffImageFileSource } from './pipeline';
import type {
  WeaveImageAdjustmentsNormalized,
  WeaveImageAdjustedRenderOptions,
  WeaveImageAdjustmentErrorCause,
  WeaveImageAdjustments,
  WeaveImageAdjustmentsConfig,
} from './types';

const fail = (message: string, cause: WeaveImageAdjustmentErrorCause) =>
  new Error(message, { cause });

/**
 * Renders adjusted images, in the worker of the image node and, when workers
 * are not available, on the main thread.
 */
export class WeaveImageAdjuster {
  private readonly renders = new Map<string, AbortController>();

  constructor(
    private readonly worker: WeaveBitmapWorker,
    private readonly config: () => WeaveImageAdjustmentsConfig
  ) {}

  /**
   * Renders the adjusted picture of the file at `url` (an absolute URL). A new
   * render of the same node cancels the one that is not finished.
   */
  async render({
    nodeId,
    url,
    adjustments,
    options,
  }: {
    nodeId: string;
    url: string;
    adjustments: Partial<WeaveImageAdjustments> | null | undefined;
    options: WeaveImageAdjustedRenderOptions;
  }): Promise<Blob> {
    const normalized = normalizeAdjustmentsSource(adjustments);
    const renderOptions = {
      type: options.type,
      quality: options.quality,
      maxPixels: this.config().maxPixels,
    };

    this.renders.get(nodeId)?.abort();
    const controller = new AbortController();
    this.renders.set(nodeId, controller);

    const cancelled = new Promise<never>((_, reject) => {
      const reject_ = () =>
        reject(fail('The render was cancelled', 'Cancelled'));
      for (const signal of [controller.signal, options.signal]) {
        if (signal?.aborted) {
          reject_();
        }
        signal?.addEventListener('abort', reject_, { once: true });
      }
    });
    // an abort after the render has ended has nobody left to tell
    cancelled.catch(() => undefined);

    try {
      return await Promise.race([
        this.run(url, normalized, renderOptions),
        cancelled,
      ]);
    } finally {
      if (this.renders.get(nodeId) === controller) {
        this.renders.delete(nodeId);
      }
    }
  }

  private async run(
    url: string,
    adjustments: WeaveImageAdjustmentsNormalized,
    options: { type?: string; quality?: number; maxPixels: number }
  ): Promise<Blob> {
    const reply = await this.worker.request(
      url,
      { type: 'render', url, adjustments, options },
      WEAVE_IMAGE_ADJUSTMENTS_RENDER_TIMEOUT_MS
    );

    if (reply?.ok && reply.blob) {
      return reply.blob;
    }

    if (reply) {
      throw fail(
        reply.error?.message ?? 'The adjusted image could not be rendered',
        (reply.error?.code ?? 'RenderFailed') as WeaveImageAdjustmentErrorCause
      );
    }

    // no worker: the same steps on the main thread
    let file: Blob;
    try {
      const response = await fetch(url, { mode: 'cors', cache: 'force-cache' });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      file = await response.blob();
    } catch {
      throw fail('The image could not be downloaded', 'ErrorLoadingImage');
    }

    return renderAdjustedBlobSource(
      file,
      adjustments,
      WEAVE_IMAGE_ADJUSTMENTS_KELVIN_GAINS,
      adjustmentsKernelSource,
      sniffImageFileSource,
      options
    );
  }
}
