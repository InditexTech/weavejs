// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { WEAVE_IMAGE_ADJUSTMENTS_KELVIN_GAINS } from './constants';
import { adjustmentsKernelSource } from './kernel';
import {
  inspectImageFileSource,
  openPreviewSourceSource,
  renderAdjustedBlobSource,
  renderPreviewBitmapSource,
  sniffImageFileSource,
} from './pipeline';

export const WEAVE_IMAGE_ADJUSTMENTS_MAX_PREVIEW_SESSIONS = 4;

/**
 * The part of the worker source that handles the adjustments. It is added to
 * the bitmap worker, and uses its `getFile` to download images. The functions
 * are copied from this module as text, so they are self-contained.
 *
 * Messages (all with an `id`, and answered with the same `id`):
 * - `render`: `{ url, adjustments, options }`, answers `{ ok, blob }`.
 * - `inspect`: `{ url, pixels, maxPixels }`, answers `{ ok }` when the image
 *   can be adjusted.
 * - `preview-open`: `{ url, session, maxSide }`, keeps the reduced pixels of
 *   the image in a session and answers `{ ok }`.
 * - `preview-adjust`: `{ session, adjustments }`, answers `{ ok, bitmap }`, or
 *   the error `SessionLost` when the session is not there any more.
 * - `preview-close`: `{ session }`, without an answer.
 *
 * A failure answers `{ ok: false, error: { code, message } }`.
 */
export const WEAVE_IMAGE_ADJUSTMENTS_WORKER_SOURCE = `
const KELVIN = ${JSON.stringify(WEAVE_IMAGE_ADJUSTMENTS_KELVIN_GAINS)};
const MAX_PREVIEW_SESSIONS = ${WEAVE_IMAGE_ADJUSTMENTS_MAX_PREVIEW_SESSIONS};
const adjustmentsKernel = ${adjustmentsKernelSource.toString()};
const sniffImageFile = ${sniffImageFileSource.toString()};
const renderAdjustedBlob = ${renderAdjustedBlobSource.toString()};
const inspectImageFile = ${inspectImageFileSource.toString()};
const openPreviewSource = ${openPreviewSourceSource.toString()};
const renderPreviewBitmap = ${renderPreviewBitmapSource.toString()};
const previewSessions = new Map();

async function handleAdjustmentsMessage(data) {
  const { id, type } = data;
  const fail = (error) => {
    self.postMessage({
      id,
      ok: false,
      error: {
        code: typeof error.cause === 'string' ? error.cause : 'RenderFailed',
        message: String(error.message),
      },
    });
  };

  try {
    if (type === 'render') {
      const file = await getFile(data.url);
      if (!file) {
        fail(new Error('The image could not be downloaded', { cause: 'ErrorLoadingImage' }));
        return;
      }
      const blob = await renderAdjustedBlob(file, data.adjustments, KELVIN, adjustmentsKernel, sniffImageFile, data.options);
      self.postMessage({ id, ok: true, blob });
      return;
    }

    if (type === 'inspect') {
      const file = await getFile(data.url);
      if (!file) {
        fail(new Error('The image could not be downloaded', { cause: 'ErrorLoadingImage' }));
        return;
      }
      await inspectImageFile(file, data.pixels, data.maxPixels, sniffImageFile);
      self.postMessage({ id, ok: true });
      return;
    }

    if (type === 'preview-open') {
      const file = await getFile(data.url);
      if (!file) {
        fail(new Error('The image could not be downloaded', { cause: 'ErrorLoadingImage' }));
        return;
      }
      const source = await openPreviewSource(file, data.maxSide, sniffImageFile);
      previewSessions.delete(data.session);
      previewSessions.set(data.session, source);
      while (previewSessions.size > MAX_PREVIEW_SESSIONS) {
        previewSessions.delete(previewSessions.keys().next().value);
      }
      self.postMessage({ id, ok: true });
      return;
    }

    if (type === 'preview-adjust') {
      const source = previewSessions.get(data.session);
      if (!source) {
        fail(new Error('The preview is not open', { cause: 'SessionLost' }));
        return;
      }
      // most recently used goes last
      previewSessions.delete(data.session);
      previewSessions.set(data.session, source);
      const bitmap = await renderPreviewBitmap(source, data.adjustments, KELVIN, adjustmentsKernel);
      self.postMessage({ id, ok: true, bitmap }, [bitmap]);
      return;
    }

    if (type === 'preview-close') {
      previewSessions.delete(data.session);
      return;
    }

    fail(new Error('Unknown message ' + type));
  } catch (error) {
    fail(error);
  }
}
`;
