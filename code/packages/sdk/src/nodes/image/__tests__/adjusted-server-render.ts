// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { expect, vi } from 'vitest';
import Konva from 'konva';
import { WeaveImageNode } from '../image';
import { augmentKonvaNodeClass } from '../../node';
import { applyImageAdjustments } from '../adjustments/kernel';
import type { WeaveImageAdjustments } from '../adjustments/types';
import {
  createReferencePixels,
  REFERENCE_HEIGHT,
  REFERENCE_WIDTH,
} from '../adjustments/__tests__/reference';

export type ServerCanvas = {
  /** An RGBA canvas of the backend, with the pixels drawn on it. */
  encodePNG: (
    pixels: Uint8ClampedArray,
    width: number,
    height: number
  ) => Promise<Buffer>;
};

const OPAQUE = (pixels: Uint8ClampedArray) => {
  const copy = new Uint8ClampedArray(pixels);
  for (let i = 3; i < copy.length; i += 4) copy[i] = 255;
  return copy;
};

export const adjustments: WeaveImageAdjustments = {
  sharpness: 30,
  brightness: 12,
  contrast: 10,
  saturation: 130,
  temperature: 5200,
  recolor: null,
  version: 1,
};

// Draws an image node that points to a file, the way the server-side renderer
// does, and returns the pixels of the stage.
async function drawServerSide(url: string) {
  augmentKonvaNodeClass();

  const stage = new Konva.Stage({
    width: REFERENCE_WIDTH,
    height: REFERENCE_HEIGHT,
  });
  const layer = new Konva.Layer();
  stage.add(layer);

  let resolveLoaded!: () => void;
  const loaded = new Promise<void>((resolve) => {
    resolveLoaded = resolve;
  });

  const instance = {
    getStage: () => stage,
    getUtilityLayer: () => undefined,
    getPlugin: () => undefined,
    getEventsController: () => ({ signal: undefined }),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    emitEvent: vi.fn(),
    loadAsyncElement: vi.fn(),
    resolveAsyncElement: () => resolveLoaded(),
    isServerSide: () => true,
    getNodeHandler: () => undefined,
    getConfiguration: () => ({ behaviors: { axisLockThreshold: 5 } }),
    logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  };

  const node = new WeaveImageNode({
    config: { imageFallback: { enabled: false } },
  });
  Object.assign(node as unknown as Record<string, unknown>, {
    instance,
    logger: instance.logger,
  });

  const element = node.onRender({
    id: 'img',
    nodeType: 'image',
    x: 0,
    y: 0,
    width: REFERENCE_WIDTH,
    height: REFERENCE_HEIGHT,
    imageURL: url,
  }) as Konva.Group;
  layer.add(element);

  await loaded;
  layer.draw();

  const canvas = layer.getCanvas()._canvas as unknown as {
    getContext: (type: '2d') => CanvasRenderingContext2D;
  };
  const data = canvas
    .getContext('2d')
    .getImageData(0, 0, REFERENCE_WIDTH, REFERENCE_HEIGHT).data;

  return new Uint8ClampedArray(data);
}

/**
 * Makes an adjusted file from the reference image with the function of the
 * SDK, points an image node to it, draws it as a server does, and checks that
 * the pixels are the adjusted ones, and not the original ones.
 */
export async function expectAdjustedFileToRenderAdjusted(canvas: ServerCanvas) {
  const original = OPAQUE(createReferencePixels());
  const adjusted = applyImageAdjustments(
    new Uint8ClampedArray(original),
    REFERENCE_WIDTH,
    REFERENCE_HEIGHT,
    adjustments
  );
  expect(Array.from(adjusted)).not.toEqual(Array.from(original));

  const png = await canvas.encodePNG(
    adjusted,
    REFERENCE_WIDTH,
    REFERENCE_HEIGHT
  );
  const url = `data:image/png;base64,${png.toString('base64')}`;

  const rendered = await drawServerSide(url);

  expect(Array.from(rendered)).toEqual(Array.from(adjusted));
}
