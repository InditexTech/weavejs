// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { WEAVE_COPY_PASTE_ERROR_CAUSES } from './constants';
import type { WeavePasteModel } from './types';

export function toClipboardError(ex: unknown): Error {
  if (typeof navigator === 'undefined' || !navigator.clipboard) {
    return new Error('Clipboard API not available', {
      cause: WEAVE_COPY_PASTE_ERROR_CAUSES.CLIPBOARD_API_UNAVAILABLE,
    });
  }

  const name = (ex as { name?: string } | undefined)?.name;
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return new Error('Clipboard access was blocked by the browser', {
      cause: WEAVE_COPY_PASTE_ERROR_CAUSES.CLIPBOARD_ACCESS_BLOCKED,
    });
  }

  return ex instanceof Error ? ex : new Error(String(ex));
}

export function parseWeavePayload(text: string): WeavePasteModel | undefined {
  try {
    const object = JSON.parse(text);
    if (object?.weave && object?.weaveMinPoint) {
      return {
        weaveInstanceId: object.weaveInstanceId,
        weave: object.weave,
        weaveMinPoint: object.weaveMinPoint,
      };
    }
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
  } catch (_) {
    return undefined;
  }
  return undefined;
}

export type NativeClipboardContent = {
  text: string;
  html: string;
  files: File[];
};

export function readNativeClipboard(
  data: DataTransfer | null
): NativeClipboardContent {
  const files: File[] = [];

  if (data) {
    for (const file of Array.from(data.files ?? [])) {
      files.push(file);
    }
    if (files.length === 0) {
      for (const item of Array.from(data.items ?? [])) {
        if (item.kind === 'file') {
          const file = item.getAsFile();
          if (file) {
            files.push(file);
          }
        }
      }
    }
  }

  return {
    text: data?.getData('text/plain') ?? '',
    html: data?.getData('text/html') ?? '',
    files,
  };
}

function makeItem(blobs: Record<string, Blob>): ClipboardItem {
  return {
    presentationStyle: 'unspecified',
    types: Object.keys(blobs),
    getType: (type: string) => {
      const blob = blobs[type];
      return blob
        ? Promise.resolve(blob)
        : Promise.reject(new DOMException('Type not found', 'NotFoundError'));
    },
  } as unknown as ClipboardItem;
}

export function buildClipboardItems(
  content: NativeClipboardContent
): ClipboardItem[] {
  const { text, html, files } = content;
  const textBlobs: Record<string, Blob> = {};

  if (text) {
    textBlobs['text/plain'] = new Blob([text], { type: 'text/plain' });
  }
  if (html) {
    textBlobs['text/html'] = new Blob([html], { type: 'text/html' });
  }

  if (text || html) {
    const blobs = { ...textBlobs };
    for (const file of files) {
      const type = file.type || 'application/octet-stream';
      if (!(type in blobs)) {
        blobs[type] = file;
      }
    }
    return [makeItem(blobs)];
  }

  return files.map((file) =>
    makeItem({ [file.type || 'application/octet-stream']: file })
  );
}
