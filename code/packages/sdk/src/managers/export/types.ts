// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

export type WeaveExportThumbnailOptions = {
  /** Area in document coordinates, or `content` for every node. */
  area?: { x: number; y: number; width: number; height: number } | 'content';
  /** Largest width in pixels. The picture is never upscaled. */
  maxWidth?: number;
  maxHeight?: number;
  mimeType?: string;
  /** Between 0 and 1, for lossy types. */
  quality?: number;
  backgroundColor?: string;
  hideFrameTitles?: boolean;
  includeComments?: boolean;
  /** How long to wait for images that are still loading. */
  timeoutMs?: number;
};

export type WeaveExportThumbnailResult = {
  blob: Blob;
  width: number;
  height: number;
  /** Ids of the nodes that are not drawn as they should be. */
  incomplete: string[];
};
