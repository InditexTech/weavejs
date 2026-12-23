// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import Konva from 'konva';
import { WeaveImageNode } from '../image';
import { augmentKonvaNodeClass } from '../../node';
import { WEAVE_IMAGE_ADJUSTMENTS_NEUTRAL } from '../adjustments/constants';

const WIDTH = 64;
const HEIGHT = 48;

async function createPNG(
  paint?: (context: CanvasRenderingContext2D) => void
): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext('2d')!;
  context.fillStyle = 'rgb(40, 60, 90)';
  context.fillRect(0, 0, WIDTH, HEIGHT);
  paint?.(context);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject()), 'image/png')
  );
}

const wait = async (condition: () => boolean, timeout = 5000) => {
  const start = Date.now();
  while (!condition()) {
    if (Date.now() - start > timeout) throw new Error('timeout');
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
};

const pixelOf = (canvas: HTMLCanvasElement, x: number, y: number) =>
  Array.from(
    canvas.getContext('2d')!.getImageData(x, y, 1, 1).data.slice(0, 3)
  );

type NodePrivate = {
  imagePreview: { get: (id: string) => ImageBitmap | undefined };
};

const container = document.createElement('div');
const urls: string[] = [];

beforeAll(() => {
  augmentKonvaNodeClass();
  document.body.appendChild(container);
});

afterAll(() => {
  container.remove();
  for (const url of urls) URL.revokeObjectURL(url);
});

async function setup(paint?: (context: CanvasRenderingContext2D) => void) {
  const url = URL.createObjectURL(await createPNG(paint));
  urls.push(url);

  const stage = new Konva.Stage({ container, width: WIDTH, height: HEIGHT });
  const layer = new Konva.Layer();
  stage.add(layer);

  let loaded!: () => void;
  const imageLoaded = new Promise<void>((resolve) => {
    loaded = resolve;
  });
  const noop = () => undefined;
  const instance = {
    getStage: () => stage,
    getUtilityLayer: () => undefined,
    getPlugin: () => undefined,
    getEventsController: () => ({ signal: undefined }),
    addEventListener: noop,
    removeEventListener: noop,
    emitEvent: noop,
    loadAsyncElement: noop,
    resolveAsyncElement: () => loaded(),
    stateTransactional: (fn: () => void) => fn(),
    updateNode: noop,
    isServerSide: () => false,
    getNodeHandler: () => undefined,
    getActiveAction: () => undefined,
    getConfiguration: () => ({ behaviors: { axisLockThreshold: 5 } }),
    logger: { info: noop, warn: noop, error: noop, debug: noop },
  };

  const node = new WeaveImageNode({ config: {} });
  Object.assign(node as unknown as Record<string, unknown>, {
    instance,
    logger: instance.logger,
  });

  const group = node.onRender({
    id: 'img',
    nodeType: 'image',
    x: 0,
    y: 0,
    width: WIDTH,
    height: HEIGHT,
    imageURL: url,
  }) as Konva.Group;
  layer.add(group);
  await imageLoaded;

  return { node, group, stage, layer };
}

describe('the preview of an adjustment, in a browser', () => {
  it('is drawn on this canvas, and not in a clone of the stage or an export', async () => {
    const { node, group, stage, layer } = await setup();
    layer.draw();
    const before = pixelOf(layer.getCanvas()._canvas, 32, 24);
    expect(before).toEqual([40, 60, 90]);

    node.previewAdjustments(group, {
      ...WEAVE_IMAGE_ADJUSTMENTS_NEUTRAL,
      brightness: 100,
    });
    await wait(
      () => !!(node as unknown as NodePrivate).imagePreview.get('img')
    );
    layer.draw();

    // this canvas shows the preview
    expect(pixelOf(layer.getCanvas()._canvas, 32, 24)).toEqual([255, 255, 255]);

    // an export of this stage draws on another canvas: the image as it is
    const exported = stage.toCanvas({ pixelRatio: 1 }) as HTMLCanvasElement;
    expect(pixelOf(exported, 32, 24)).toEqual([40, 60, 90]);

    // so does a clone of the stage (what the export manager draws)
    const cloned = stage.clone() as Konva.Stage;
    const clonedCanvas = cloned.toCanvas({
      pixelRatio: 1,
    }) as HTMLCanvasElement;
    expect(pixelOf(clonedCanvas, 32, 24)).toEqual([40, 60, 90]);

    // and a clone of the node added to the same stage, as exports do
    const exportLayer = new Konva.Layer();
    stage.add(exportLayer);
    const clone = group.clone({ id: 'export-clone' }) as Konva.Group;
    exportLayer.add(clone);
    layer.hide();
    exportLayer.draw();
    expect(pixelOf(exportLayer.getCanvas()._canvas, 32, 24)).toEqual([
      40, 60, 90,
    ]);
    layer.show();
    exportLayer.destroy();

    // the preview does not change the state of the node
    expect(node.serialize(group).props.adjustments).toBeUndefined();

    // removing it draws the image as it is again
    node.previewAdjustments(group, null);
    layer.draw();
    expect(pixelOf(layer.getCanvas()._canvas, 32, 24)).toEqual([40, 60, 90]);
  });

  it('is drawn with the crop and the flip of the node', async () => {
    const { node, group, layer } = await setup();
    node.flipImage(group, { axis: 'horizontal' });

    node.previewAdjustments(group, {
      ...WEAVE_IMAGE_ADJUSTMENTS_NEUTRAL,
      recolor: { type: 'grayscale' },
    });
    await wait(
      () => !!(node as unknown as NodePrivate).imagePreview.get('img')
    );
    layer.draw();

    const [r, g, b] = pixelOf(layer.getCanvas()._canvas, 32, 24);
    expect(r).toBe(g);
    expect(g).toBe(b);
    expect(group.getAttr('flipX')).toBe(true);
  });

  // a left half and a right half, so that a mirrored preview can be told apart
  it('shows the visible part of a cropped and flipped image, mirrored', async () => {
    const { node, group, layer } = await setup((context) => {
      context.fillStyle = 'rgb(200, 0, 0)';
      context.fillRect(0, 0, WIDTH / 2, HEIGHT);
      context.fillStyle = 'rgb(0, 0, 200)';
      context.fillRect(WIDTH / 2, 0, WIDTH / 2, HEIGHT);
    });
    // the middle half of the picture: red on its left, blue on its right
    group.setAttrs({
      cropInfo: {
        x: WIDTH / 4,
        y: 0,
        width: WIDTH / 2,
        height: HEIGHT,
        scaleX: 1,
        scaleY: 1,
      },
      cropSize: { width: WIDTH / 2, height: HEIGHT },
      width: WIDTH / 2,
    });
    node.updateImageCrop(group);
    const at = (x: number) => pixelOf(layer.getCanvas()._canvas, x, 24);
    layer.draw();
    expect(at(4)).toEqual([200, 0, 0]);
    expect(at(28)).toEqual([0, 0, 200]);

    node.flipImage(group, { axis: 'horizontal' });
    node.previewAdjustments(group, {
      ...WEAVE_IMAGE_ADJUSTMENTS_NEUTRAL,
      negate: true,
    });
    await wait(
      () => !!(node as unknown as NodePrivate).imagePreview.get('img')
    );
    layer.draw();

    // mirrored and inverted, in the same box
    expect(at(4)).toEqual([255, 255, 55]);
    expect(at(28)).toEqual([55, 255, 255]);
    expect(at(40)).toEqual([0, 0, 0]);
  });
});
