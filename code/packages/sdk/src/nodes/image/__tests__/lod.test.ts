// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Konva from 'konva';
import { WeaveImageLod } from '../lod';

const CONFIG = { enabled: true, minSourceWidth: 1024, settleMs: 50 };

type Drawn = { image: unknown; crop: number[] | null };

function makeOriginal(width = 4000, height = 3000) {
  return {
    width,
    height,
    naturalWidth: width,
    naturalHeight: height,
  } as unknown as HTMLImageElement;
}

function makeBitmap(width: number, height: number) {
  return { width, height, close: vi.fn() } as unknown as ImageBitmap;
}

const placeholderCalls: unknown[][] = [];

function ctxFor(canvas: unknown) {
  return {
    canvas,
    save: vi.fn(),
    restore: vi.fn(),
    setAttr: (...args: unknown[]) =>
      placeholderCalls.push(['setAttr', ...args]),
    fillRect: (...args: unknown[]) =>
      placeholderCalls.push(['fillRect', ...args]),
  } as unknown as Konva.Context;
}

function drawPlaceholder(ctx: Konva.Context, image: Konva.Image) {
  ctx.save();
  ctx.setAttr('fillStyle', '#aaaaaa');
  ctx.fillRect(0, 0, image.width(), image.height());
  ctx.restore();
}

function setup(
  options: {
    scale?: number;
    pixelRatio?: number;
    original?: HTMLImageElement;
    preview?: () => ImageBitmap | undefined;
    configure?: () => typeof CONFIG;
    liveStage?: () => Konva.Stage | null | undefined;
  } = {}
) {
  const original = options.original ?? makeOriginal();
  const layerCanvas = { getPixelRatio: () => options.pixelRatio ?? 1 };
  const layer = { getCanvas: () => layerCanvas, batchDraw: vi.fn() };
  const shape = new Konva.Image({
    image: original,
    nodeId: 'img-1',
    width: 400,
    height: 300,
  });
  vi.spyOn(shape, 'getLayer').mockReturnValue(layer as unknown as Konva.Layer);
  vi.spyOn(shape, 'getAbsoluteScale').mockReturnValue({
    x: options.scale ?? 1,
    y: options.scale ?? 1,
  });

  const drawn: Drawn[] = [];
  const spy = vi
    .spyOn(Konva.Image.prototype, '_sceneFunc')
    .mockImplementation(function (this: Konva.Image) {
      drawn.push({
        image: this.attrs.image,
        crop: this.attrs.cropWidth
          ? [
              this.attrs.cropX,
              this.attrs.cropY,
              this.attrs.cropWidth,
              this.attrs.cropHeight,
            ]
          : null,
      });
    });

  const lod = new WeaveImageLod(options.configure ?? (() => CONFIG));
  lod.attach(
    shape,
    () => shape.image() as HTMLImageElement,
    drawPlaceholder,
    options.liveStage ?? (() => shape.getStage()),
    options.preview
  );

  const draw = (canvas: unknown = layerCanvas) => {
    const fn = shape.sceneFunc();
    fn(ctxFor(canvas), shape);
  };

  return { lod, shape, layer, draw, drawn, original, spy };
}

describe('WeaveImageLod', () => {
  let createBitmap: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.useFakeTimers();
    createBitmap = vi.fn(
      async (
        _source: unknown,
        opts: { resizeWidth: number; resizeHeight: number }
      ) => makeBitmap(opts.resizeWidth, opts.resizeHeight)
    );
    vi.stubGlobal('createImageBitmap', createBitmap);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('draws the placeholder, instead of decoding the large original, until the bitmap is ready', () => {
    placeholderCalls.length = 0;
    const { draw, drawn } = setup({ scale: 1 });
    draw();
    expect(drawn).toHaveLength(0);
    expect(placeholderCalls).toEqual([
      ['setAttr', 'fillStyle', '#aaaaaa'],
      ['fillRect', 0, 0, 400, 300],
    ]);
  });

  it('starts the first bitmap right away, without waiting for the zoom to settle', async () => {
    const { draw } = setup({ scale: 1 });
    draw();
    await vi.advanceTimersByTimeAsync(1);
    expect(createBitmap).toHaveBeenCalledTimes(1);
  });

  it('creates a power-of-two bitmap matched to the size on screen, after the zoom settles', async () => {
    const { draw, layer } = setup({ scale: 1 });
    draw();
    await vi.advanceTimersByTimeAsync(60);
    expect(createBitmap).toHaveBeenCalledTimes(1);
    const opts = createBitmap.mock.calls[0][1];
    // 400 units wide at scale 1 -> 400 device px needed -> 512 bucket
    expect(opts.resizeWidth).toBe(512);
    expect(opts.resizeHeight).toBe(384);
    expect(opts.resizeQuality).toBe('high');
    expect(layer.batchDraw).toHaveBeenCalled();
  });

  it('draws the bitmap once it is ready', async () => {
    const { draw, drawn, original } = setup({ scale: 1 });
    draw();
    await vi.advanceTimersByTimeAsync(60);
    draw();
    expect(drawn[0].image).not.toBe(original);
    expect((drawn[0].image as ImageBitmap).width).toBe(512);
  });

  it('keeps drawing the smaller bitmap while a larger one is being created', async () => {
    const { draw, drawn, shape } = setup({ scale: 1 });
    draw();
    await vi.advanceTimersByTimeAsync(60);
    (shape.getAbsoluteScale as ReturnType<typeof vi.fn>).mockReturnValue({
      x: 3,
      y: 3,
    });
    draw();
    expect((drawn[0].image as ImageBitmap).width).toBe(512);
    await vi.advanceTimersByTimeAsync(160);
    draw();
    expect((drawn[1].image as ImageBitmap).width).toBe(2048);
  });

  it('does not create a new bitmap for every step while the zoom keeps changing', async () => {
    const { draw, shape } = setup({ scale: 1 });
    draw();
    await vi.advanceTimersByTimeAsync(60);
    expect(createBitmap).toHaveBeenCalledTimes(1);
    const setScale = (value: number) =>
      (shape.getAbsoluteScale as ReturnType<typeof vi.fn>).mockReturnValue({
        x: value,
        y: value,
      });
    setScale(2);
    draw();
    await vi.advanceTimersByTimeAsync(30);
    setScale(3);
    draw();
    await vi.advanceTimersByTimeAsync(30);
    expect(createBitmap).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(40);
    expect(createBitmap).toHaveBeenCalledTimes(2);
    expect(createBitmap.mock.calls[1][1].resizeWidth).toBe(2048);
  });

  it('creates a full-size bitmap, without resizing, when about the whole image is needed', async () => {
    const { draw, drawn } = setup({
      scale: 3,
      original: makeOriginal(1200, 900),
    });
    draw();
    await vi.advanceTimersByTimeAsync(60);
    expect(createBitmap).toHaveBeenCalledTimes(1);
    expect(createBitmap.mock.calls[0][1]).toBeUndefined();
    draw();
    expect((drawn[0].image as ImageBitmap).width).toBe(1200);
  });

  it('keeps the original when a full-size bitmap would be too large', async () => {
    const { draw, drawn, original } = setup({
      scale: 40,
      original: makeOriginal(12000, 9000),
    });
    draw();
    await vi.advanceTimersByTimeAsync(60);
    expect(createBitmap).not.toHaveBeenCalled();
    expect(drawn[0].image).toBe(original);
  });

  it('keeps the original for sources smaller than minSourceWidth', async () => {
    const { draw, drawn, original } = setup({
      scale: 0.5,
      original: makeOriginal(800, 600),
    });
    draw();
    await vi.advanceTimersByTimeAsync(60);
    expect(createBitmap).not.toHaveBeenCalled();
    expect(drawn[0].image).toBe(original);
  });

  it('takes the device pixel ratio into account', async () => {
    const { draw } = setup({ scale: 1, pixelRatio: 2 });
    draw();
    await vi.advanceTimersByTimeAsync(60);
    expect(createBitmap.mock.calls[0][1].resizeWidth).toBe(1024);
  });

  it('draws the original when the canvas is not the on-screen layer canvas (exports)', async () => {
    const { draw, drawn, original } = setup({ scale: 1 });
    draw();
    await vi.advanceTimersByTimeAsync(60);
    draw({ getPixelRatio: () => 1 });
    expect(drawn[0].image).toBe(original);
  });

  it('scales the crop to the bitmap and restores the node attributes', async () => {
    const { draw, drawn, shape } = setup({ scale: 1 });
    shape.setAttrs({
      cropX: 400,
      cropY: 200,
      cropWidth: 2000,
      cropHeight: 1500,
      width: 200,
      height: 150,
    });
    // 200 units for 2000 source px at scale 1 -> 0.1 -> needs 400 px
    draw();
    await vi.advanceTimersByTimeAsync(60);
    draw();
    const bitmapDraw = drawn[0];
    const width = (bitmapDraw.image as ImageBitmap).width;
    const ratio = width / 4000;
    expect(bitmapDraw.crop).toEqual([
      400 * ratio,
      200 * ratio,
      2000 * ratio,
      1500 * ratio,
    ]);
    expect(shape.attrs.cropX).toBe(400);
    expect(shape.attrs.cropWidth).toBe(2000);
    expect(shape.attrs.image).not.toBeUndefined();
    expect((shape.attrs.image as HTMLImageElement).width).toBe(4000);
  });

  it('resizes from the fetched file, so the decode does not run on the main thread', async () => {
    const original = document.createElement('img');
    Object.defineProperty(original, 'width', { value: 4000 });
    Object.defineProperty(original, 'height', { value: 3000 });
    Object.defineProperty(original, 'naturalWidth', { value: 4000 });
    Object.defineProperty(original, 'naturalHeight', { value: 3000 });
    Object.defineProperty(original, 'currentSrc', {
      value: 'https://example.com/a.jpg',
    });
    const blob = new Blob(['x']);
    const fetchMock = vi.fn(async () => ({ ok: true, blob: async () => blob }));
    vi.stubGlobal('fetch', fetchMock);
    const { draw } = setup({ scale: 1, original });
    draw();
    await vi.advanceTimersByTimeAsync(60);
    expect(fetchMock).toHaveBeenCalledWith('https://example.com/a.jpg', {
      mode: 'cors',
      cache: 'force-cache',
    });
    expect(createBitmap.mock.calls[0][0]).toBe(blob);
  });

  it('downloads an image file once, however many sizes are made from it', async () => {
    const original = document.createElement('img');
    Object.defineProperty(original, 'width', { value: 4000 });
    Object.defineProperty(original, 'height', { value: 3000 });
    Object.defineProperty(original, 'naturalWidth', { value: 4000 });
    Object.defineProperty(original, 'naturalHeight', { value: 3000 });
    Object.defineProperty(original, 'currentSrc', {
      value: 'https://example.com/a.jpg',
    });
    const blob = new Blob(['x']);
    const fetchMock = vi.fn(async () => ({ ok: true, blob: async () => blob }));
    vi.stubGlobal('fetch', fetchMock);
    const { draw, shape } = setup({ scale: 1, original });
    draw();
    await vi.advanceTimersByTimeAsync(60);
    expect(createBitmap).toHaveBeenCalledTimes(1);

    (shape.getAbsoluteScale as ReturnType<typeof vi.fn>).mockReturnValue({
      x: 3,
      y: 3,
    });
    draw();
    await vi.advanceTimersByTimeAsync(200);
    expect(createBitmap).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('shares one download between images with the same file', async () => {
    const make = () => {
      const original = document.createElement('img');
      Object.defineProperty(original, 'width', { value: 4000 });
      Object.defineProperty(original, 'height', { value: 3000 });
      Object.defineProperty(original, 'naturalWidth', { value: 4000 });
      Object.defineProperty(original, 'naturalHeight', { value: 3000 });
      Object.defineProperty(original, 'currentSrc', {
        value: 'https://example.com/same.jpg',
      });
      return original;
    };
    const blob = new Blob(['x']);
    const fetchMock = vi.fn(async () => ({ ok: true, blob: async () => blob }));
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(Konva.Image.prototype, '_sceneFunc').mockImplementation(
      () => undefined
    );
    const lod = new WeaveImageLod(() => CONFIG);
    const canvas = { getPixelRatio: () => 1 };
    const shapes = ['a', 'b'].map((id) => {
      const original = make();
      const shape = new Konva.Image({
        image: original,
        nodeId: id,
        width: 400,
        height: 300,
      });
      vi.spyOn(shape, 'getLayer').mockReturnValue({
        getCanvas: () => canvas,
        batchDraw: vi.fn(),
      } as unknown as Konva.Layer);
      vi.spyOn(shape, 'getAbsoluteScale').mockReturnValue({ x: 1, y: 1 });
      lod.attach(
        shape,
        () => shape.image() as HTMLImageElement,
        drawPlaceholder,
        () => shape.getStage()
      );
      return shape;
    });
    for (const shape of shapes) {
      shape.sceneFunc()(ctxFor(canvas), shape);
    }
    await vi.advanceTimersByTimeAsync(60);
    expect(createBitmap).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('resizes from the element when the file cannot be fetched', async () => {
    const original = document.createElement('img');
    Object.defineProperty(original, 'width', { value: 4000 });
    Object.defineProperty(original, 'height', { value: 3000 });
    Object.defineProperty(original, 'naturalWidth', { value: 4000 });
    Object.defineProperty(original, 'naturalHeight', { value: 3000 });
    Object.defineProperty(original, 'currentSrc', {
      value: 'https://example.com/a.jpg',
    });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('network');
      })
    );
    const { draw } = setup({ scale: 1, original });
    draw();
    await vi.advanceTimersByTimeAsync(60);
    expect(createBitmap.mock.calls[0][0]).toBe(original);
  });

  it('keeps only a small bitmap for images far from the view, and a larger one once they get close', async () => {
    const { draw, drawn, shape } = setup({ scale: 1 });
    const stage = { width: () => 1000, height: () => 800 };
    vi.spyOn(shape, 'getStage').mockReturnValue(
      stage as unknown as Konva.Stage
    );
    const rect = vi.spyOn(shape, 'getClientRect');
    rect.mockReturnValue({ x: 6000, y: 0, width: 400, height: 300 });
    draw();
    await vi.advanceTimersByTimeAsync(60);
    expect(createBitmap).toHaveBeenCalledTimes(1);
    expect(createBitmap.mock.calls[0][1].resizeWidth).toBe(256);

    // the small bitmap is drawn while the larger one is created
    rect.mockReturnValue({ x: 1500, y: 0, width: 400, height: 300 });
    draw();
    expect((drawn[0].image as ImageBitmap).width).toBe(256);
    await vi.advanceTimersByTimeAsync(200);
    expect(createBitmap).toHaveBeenCalledTimes(2);
    expect(createBitmap.mock.calls[1][1].resizeWidth).toBe(512);
  });

  it('makes the bitmaps of images in or near the view first', async () => {
    const lod = new WeaveImageLod(() => CONFIG);
    const makeShape = (id: string, x: number) => {
      const original = makeOriginal();
      const shape = new Konva.Image({
        image: original,
        nodeId: id,
        width: 400,
        height: 300,
      });
      const layerCanvas = { getPixelRatio: () => 1 };
      vi.spyOn(shape, 'getLayer').mockReturnValue({
        getCanvas: () => layerCanvas,
        batchDraw: vi.fn(),
      } as unknown as Konva.Layer);
      vi.spyOn(shape, 'getAbsoluteScale').mockReturnValue({ x: 1, y: 1 });
      vi.spyOn(shape, 'getStage').mockReturnValue({
        width: () => 1000,
        height: () => 800,
      } as unknown as Konva.Stage);
      vi.spyOn(shape, 'getClientRect').mockReturnValue({
        x,
        y: 0,
        width: 400,
        height: 300,
      });
      lod.attach(
        shape,
        () => shape.image() as HTMLImageElement,
        drawPlaceholder,
        () => shape.getStage()
      );
      return { shape, layerCanvas };
    };
    vi.spyOn(Konva.Image.prototype, '_sceneFunc').mockImplementation(
      () => undefined
    );
    const resolvers: Array<() => void> = [];
    createBitmap.mockImplementation(
      (_input: unknown, opts: { resizeWidth: number; resizeHeight: number }) =>
        new Promise<ImageBitmap>((resolve) => {
          resolvers.push(() =>
            resolve(makeBitmap(opts.resizeWidth, opts.resizeHeight))
          );
        })
    );
    const far = [1, 2, 3, 4, 5, 6, 7, 8].map((i) =>
      makeShape('far-' + i, 9000)
    );
    const near = makeShape('near', 100);
    for (const { shape, layerCanvas } of [...far, near]) {
      shape.sceneFunc()(ctxFor(layerCanvas), shape);
    }
    await vi.advanceTimersByTimeAsync(5);
    // six at a time
    expect(createBitmap).toHaveBeenCalledTimes(6);

    // when a place frees up, the image in the view goes before the far one waiting
    resolvers[0]();
    await vi.advanceTimersByTimeAsync(5);
    expect(createBitmap).toHaveBeenCalledTimes(7);
    expect(createBitmap.mock.calls[6][1].resizeWidth).toBe(512);
  });

  it('does not create another bitmap for an image that stays far from the view', async () => {
    const { draw, shape } = setup({ scale: 1 });
    const stage = { width: () => 1000, height: () => 800 };
    vi.spyOn(shape, 'getStage').mockReturnValue(
      stage as unknown as Konva.Stage
    );
    vi.spyOn(shape, 'getClientRect').mockReturnValue({
      x: 6000,
      y: 0,
      width: 400,
      height: 300,
    });
    draw();
    await vi.advanceTimersByTimeAsync(60);
    draw();
    await vi.advanceTimersByTimeAsync(60);
    draw();
    await vi.advanceTimersByTimeAsync(60);
    expect(createBitmap).toHaveBeenCalledTimes(1);
  });

  it('keeps showing the previous bitmap until the bitmap of the next image is ready', async () => {
    const { draw, drawn, shape } = setup({ scale: 1 });
    draw();
    await vi.advanceTimersByTimeAsync(60);
    const firstBitmap = await createBitmap.mock.results[0].value;
    draw();
    expect(drawn).toHaveLength(1);

    shape.image(makeOriginal(5000, 3000));
    draw();
    // the swap does not go through the placeholder
    expect(drawn).toHaveLength(2);
    expect(drawn[1].image).toBe(firstBitmap);
    expect(firstBitmap.close).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(60);
    expect(createBitmap).toHaveBeenCalledTimes(2);
    expect(firstBitmap.close).toHaveBeenCalled();
    draw();
    expect(drawn).toHaveLength(3);
    expect(drawn[2].image).not.toBe(firstBitmap);
  });

  it('shows the placeholder, not the previous bitmap, when the new image is cropped', async () => {
    placeholderCalls.length = 0;
    const { draw, drawn, shape } = setup({ scale: 1 });
    draw();
    await vi.advanceTimersByTimeAsync(60);
    draw();
    expect(drawn).toHaveLength(1);

    placeholderCalls.length = 0;
    shape.setAttrs({ cropX: 0, cropY: 0, cropWidth: 100, cropHeight: 100 });
    shape.image(makeOriginal(5000, 3000));
    draw();
    expect(drawn).toHaveLength(1);
    expect(placeholderCalls.length).toBeGreaterThan(0);
  });

  it('keeps the bitmap when the same file is loaded again in a new element', async () => {
    const make = () => {
      const original = document.createElement('img');
      Object.defineProperty(original, 'width', { value: 4000 });
      Object.defineProperty(original, 'height', { value: 3000 });
      Object.defineProperty(original, 'naturalWidth', { value: 4000 });
      Object.defineProperty(original, 'naturalHeight', { value: 3000 });
      Object.defineProperty(original, 'currentSrc', {
        value: 'https://example.com/a.jpg',
      });
      return original;
    };
    const blob = new Blob(['x']);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, blob: async () => blob }))
    );
    const { draw, drawn, shape } = setup({ scale: 1, original: make() });
    draw();
    await vi.advanceTimersByTimeAsync(60);
    const bitmap = await createBitmap.mock.results[0].value;
    draw();

    shape.image(make());
    draw();
    await vi.advanceTimersByTimeAsync(200);
    expect(createBitmap).toHaveBeenCalledTimes(1);
    expect(bitmap.close).not.toHaveBeenCalled();
    expect(drawn).toHaveLength(2);
    expect(drawn[1].image).toBe(bitmap);
  });

  it('lets a low quality render, like the minimap, take the bitmap that exists instead of the original', async () => {
    const { draw, drawn, shape, original } = setup({ scale: 1 });
    draw();
    await vi.advanceTimersByTimeAsync(60);
    const bitmap = await createBitmap.mock.results[0].value;
    const stage = {
      getAttr: (name: string) =>
        name === 'weaveLowQualityRender' ? true : undefined,
    };
    vi.spyOn(shape, 'getStage').mockReturnValue(
      stage as unknown as Konva.Stage
    );
    // not the layer canvas, as in stage.toCanvas
    draw({ getPixelRatio: () => 1 });
    expect(drawn.at(-1)?.image).toBe(bitmap);
    expect(drawn.at(-1)?.image).not.toBe(original);
  });

  describe('prepare, for an image that has just loaded', () => {
    it('starts the bitmap without waiting for the image to be drawn, and says the image waits for it', async () => {
      const onReady = vi.fn();
      const lod = new WeaveImageLod(() => CONFIG, onReady);
      const { shape } = setup({ scale: 1 });

      const result = lod.prepare(
        'img-1',
        shape,
        shape.image() as HTMLImageElement
      );

      expect(result).toEqual({ waits: true, hasBitmap: false });
      await vi.advanceTimersByTimeAsync(1);
      expect(createBitmap).toHaveBeenCalledTimes(1);
      expect(onReady).toHaveBeenCalledWith('img-1', true);
      expect(onReady).toHaveBeenCalledTimes(1);
    });

    it('does not wait for images that are drawn from the original', () => {
      const onReady = vi.fn();
      const lod = new WeaveImageLod(() => CONFIG, onReady);
      const { shape } = setup({ original: makeOriginal(800, 600) });

      expect(
        lod.prepare('img-1', shape, shape.image() as HTMLImageElement)
      ).toEqual({ waits: false, hasBitmap: false });
      expect(createBitmap).not.toHaveBeenCalled();
    });

    it('makes only a small bitmap for an image far from the view', async () => {
      const lod = new WeaveImageLod(() => CONFIG, vi.fn());
      const { shape } = setup({ scale: 1 });
      vi.spyOn(shape, 'getStage').mockReturnValue({
        width: () => 1000,
        height: () => 800,
      } as unknown as Konva.Stage);
      vi.spyOn(shape, 'getClientRect').mockReturnValue({
        x: 9000,
        y: 0,
        width: 400,
        height: 300,
      });

      lod.prepare('img-1', shape, shape.image() as HTMLImageElement);
      await vi.advanceTimersByTimeAsync(1);

      expect(createBitmap.mock.calls[0][1].resizeWidth).toBe(256);
    });

    it('says when a bitmap already exists for the same file', async () => {
      const onReady = vi.fn();
      const lod = new WeaveImageLod(() => CONFIG, onReady);
      const { shape } = setup({ scale: 1 });
      const original = shape.image() as HTMLImageElement;

      lod.prepare('img-1', shape, original);
      await vi.advanceTimersByTimeAsync(1);

      expect(lod.prepare('img-1', shape, original)).toEqual({
        waits: false,
        hasBitmap: true,
      });
    });

    it('tells whoever waits that the image is drawn from the original when the bitmap cannot be made', async () => {
      createBitmap.mockRejectedValue(new Error('unsupported'));
      const onReady = vi.fn();
      const lod = new WeaveImageLod(() => CONFIG, onReady);
      const { shape } = setup({ scale: 1 });

      lod.prepare('img-1', shape, shape.image() as HTMLImageElement);
      await vi.advanceTimersByTimeAsync(5);

      expect(onReady).toHaveBeenCalledWith('img-1', false);
      expect(onReady).toHaveBeenCalledTimes(1);
    });

    it('does nothing when the downscaling is disabled', () => {
      const lod = new WeaveImageLod(
        () => ({ ...CONFIG, enabled: false }),
        vi.fn()
      );
      const { shape } = setup({ scale: 1 });

      expect(
        lod.prepare('img-1', shape, shape.image() as HTMLImageElement)
      ).toEqual({ waits: false, hasBitmap: false });
    });
  });

  it('uses a worker for the bitmap, and not the main thread, when workers are available', async () => {
    const received: Array<Record<string, unknown>> = [];
    vi.stubGlobal(
      'Worker',
      vi.fn(function (this: {
        postMessage: (m: Record<string, unknown>) => void;
        onmessage: ((e: MessageEvent) => void) | null;
        terminate: () => void;
      }) {
        this.onmessage = null;
        this.terminate = () => undefined;
        this.postMessage = (message) => {
          received.push(message);
          queueMicrotask(() =>
            this.onmessage?.({
              data: { id: message.id, ok: true, bitmap: makeBitmap(512, 384) },
            } as MessageEvent)
          );
        };
      })
    );
    URL.createObjectURL = vi.fn(() => 'blob:worker');
    URL.revokeObjectURL = vi.fn();
    const original = document.createElement('img');
    Object.defineProperty(original, 'width', { value: 4000 });
    Object.defineProperty(original, 'height', { value: 3000 });
    Object.defineProperty(original, 'naturalWidth', { value: 4000 });
    Object.defineProperty(original, 'naturalHeight', { value: 3000 });
    Object.defineProperty(original, 'currentSrc', {
      value: 'https://example.com/a.jpg',
    });
    const { draw, drawn } = setup({ scale: 1, original });

    draw();
    await vi.advanceTimersByTimeAsync(5);

    expect(received).toHaveLength(1);
    expect(received[0]).toMatchObject({
      url: 'https://example.com/a.jpg',
      width: 512,
    });
    expect(createBitmap).not.toHaveBeenCalled();
    draw();
    expect((drawn[0].image as ImageBitmap).width).toBe(512);
  });

  it('closes the bitmap on release', async () => {
    const { draw, lod } = setup({ scale: 1 });
    draw();
    await vi.advanceTimersByTimeAsync(60);
    const bitmap = await createBitmap.mock.results[0].value;
    lod.release('img-1');
    expect(bitmap.close).toHaveBeenCalled();
  });

  it('draws the original and makes no bitmap when disabled', () => {
    const { draw, drawn, original, lod } = setup({
      configure: () => ({ ...CONFIG, enabled: false }),
    });

    draw();

    expect(lod.isEnabled()).toBe(false);
    expect(drawn.at(-1)?.image).toBe(original);
    expect(createBitmap).not.toHaveBeenCalled();
  });

  it('draws the original and makes no bitmap when createImageBitmap is not available', () => {
    vi.stubGlobal('createImageBitmap', undefined);
    const { draw, drawn, original, lod } = setup();

    draw();

    expect(lod.isEnabled()).toBe(false);
    expect(drawn.at(-1)?.image).toBe(original);
  });

  describe('the preview of an adjustment', () => {
    it('is drawn on the screen instead of the original', () => {
      const preview = makeBitmap(1000, 750);
      const { draw, drawn } = setup({ preview: () => preview });

      draw();

      expect(drawn.at(-1)?.image).toBe(preview);
    });

    it('is drawn with downscaled drawing disabled', () => {
      const preview = makeBitmap(1000, 750);
      const { draw, drawn } = setup({
        preview: () => preview,
        configure: () => ({ ...CONFIG, enabled: false }),
      });

      draw();

      expect(drawn.at(-1)?.image).toBe(preview);
      expect(createBitmap).not.toHaveBeenCalled();
    });

    it('is not drawn on other canvases (exports, caches, the minimap)', () => {
      const preview = makeBitmap(1000, 750);
      const { draw, drawn, original } = setup({ preview: () => preview });

      draw({ getPixelRatio: () => 1 });

      expect(drawn.at(-1)?.image).toBe(original);
    });

    it('is not drawn by a clone of the shape, which shares its draw function', () => {
      const preview = makeBitmap(1000, 750);
      const { drawn, original, shape, layer } = setup({
        preview: () => preview,
        configure: () => ({ ...CONFIG, enabled: false }),
      });
      const clone = shape.clone() as Konva.Image;
      vi.spyOn(clone, 'getLayer').mockReturnValue(
        layer as unknown as Konva.Layer
      );
      vi.spyOn(clone, 'getAbsoluteScale').mockReturnValue({ x: 1, y: 1 });

      shape.sceneFunc()(ctxFor(layer.getCanvas()), clone);

      // what the clone draws is its own image (the original), not the preview
      expect(drawn.at(-1)?.image).not.toBe(preview);
      expect(drawn.at(-1)?.image?.width).toBe(original.width);
    });

    it('is not drawn by a clone of the node', () => {
      const preview = makeBitmap(1000, 750);
      const { draw, drawn, original, shape } = setup({
        preview: () => preview,
        liveStage: () => ({} as Konva.Stage),
      });
      vi.spyOn(shape, 'getStage').mockReturnValue({} as Konva.Stage);
      void shape;

      draw();

      expect(drawn.at(-1)?.image).toBe(original);
    });

    it('scales the crop to the size of the preview', () => {
      const preview = makeBitmap(500, 375);
      const { draw, drawn, shape } = setup({ preview: () => preview });
      shape.setAttrs({
        cropX: 100,
        cropY: 60,
        cropWidth: 400,
        cropHeight: 300,
      });

      draw();

      expect(drawn.at(-1)?.image).toBe(preview);
      // 500 is an eighth of the 4000 pixels of the original
      expect(drawn.at(-1)?.crop).toEqual([12.5, 7.5, 50, 37.5]);
      // and the crop of the node is as it was
      expect(shape.attrs.cropX).toBe(100);
      expect(shape.attrs.cropWidth).toBe(400);
    });

    it('is not drawn when the image is not loaded yet', () => {
      const preview = makeBitmap(500, 375);
      const { draw, drawn, shape } = setup({ preview: () => preview });
      shape.image(undefined as unknown as HTMLImageElement);
      const before = drawn.length;

      draw();

      expect(drawn.slice(before).every((call) => call.image !== preview)).toBe(
        true
      );
    });

    it('is drawn again as the original once it is gone', () => {
      let preview: ImageBitmap | undefined = makeBitmap(1000, 750);
      const { draw, drawn, original } = setup({
        preview: () => preview,
        configure: () => ({ ...CONFIG, enabled: false }),
      });

      draw();
      preview = undefined;
      draw();

      expect(drawn.at(-1)?.image).toBe(original);
    });
  });

  it('draws an image from the original when its bitmap fails, and keeps the others', async () => {
    createBitmap.mockRejectedValue(new Error('broken image'));
    const { draw, drawn, lod, original } = setup({ scale: 1 });
    draw();
    await vi.advanceTimersByTimeAsync(60);
    draw();

    expect(lod.isEnabled()).toBe(true);
    expect(drawn.at(-1)?.image).toBe(original);
  });

  it('gives up the bitmaps after several failures', async () => {
    createBitmap.mockRejectedValue(new Error('unsupported'));
    const lod = new WeaveImageLod(() => CONFIG, vi.fn());
    vi.spyOn(Konva.Image.prototype, '_sceneFunc').mockImplementation(
      () => undefined
    );
    const canvas = { getPixelRatio: () => 1 };
    for (let i = 0; i < 5; i++) {
      const shape = new Konva.Image({
        image: makeOriginal(),
        nodeId: `img-${i}`,
        width: 400,
        height: 300,
      });
      vi.spyOn(shape, 'getLayer').mockReturnValue({
        getCanvas: () => canvas,
        batchDraw: vi.fn(),
      } as unknown as Konva.Layer);
      vi.spyOn(shape, 'getAbsoluteScale').mockReturnValue({ x: 1, y: 1 });
      lod.attach(
        shape,
        () => shape.image() as HTMLImageElement,
        drawPlaceholder,
        () => shape.getStage()
      );
      shape.sceneFunc()(ctxFor(canvas), shape);
    }
    await vi.advanceTimersByTimeAsync(60);

    expect(lod.isEnabled()).toBe(false);
  });

  it('stops waiting for a bitmap that does not come, and draws the original', async () => {
    createBitmap.mockImplementation(
      () => new Promise<ImageBitmap>(() => undefined)
    );
    const onReady = vi.fn();
    const lod = new WeaveImageLod(() => CONFIG, onReady);
    const { shape, original } = setup({ scale: 1 });
    vi.spyOn(Konva.Image.prototype, '_sceneFunc').mockImplementation(
      () => undefined
    );
    const canvas = { getPixelRatio: () => 1 };
    vi.spyOn(shape, 'getLayer').mockReturnValue({
      getCanvas: () => canvas,
      batchDraw: vi.fn(),
    } as unknown as Konva.Layer);
    const drawnImages: unknown[] = [];
    (
      Konva.Image.prototype._sceneFunc as unknown as ReturnType<typeof vi.fn>
    ).mockImplementation(function (this: Konva.Image) {
      drawnImages.push(this.attrs.image);
    });
    lod.attach(
      shape,
      () => shape.image() as HTMLImageElement,
      drawPlaceholder,
      () => shape.getStage()
    );
    lod.prepare('img-1', shape, original);
    const draw = () => shape.sceneFunc()(ctxFor(canvas), shape);

    draw();
    expect(drawnImages).toHaveLength(0);

    await vi.advanceTimersByTimeAsync(7000);
    draw();

    expect(drawnImages).toEqual([original]);
    expect(onReady).toHaveBeenCalledWith('img-1', false);
  });
});

describe('WeaveImageLod - low quality clones of the stage', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(
        async (
          _source: unknown,
          opts: { resizeWidth: number; resizeHeight: number }
        ) => makeBitmap(opts.resizeWidth, opts.resizeHeight)
      )
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  // the shape is drawn as a clone would be: on a stage that is not the live one
  const cloneSetup = (lowQuality: boolean, original = makeOriginal()) => {
    let live: Konva.Stage | undefined;
    const result = setup({ original, liveStage: () => live });
    const stage = (attr: boolean) =>
      ({
        getAttr: () => attr,
        width: () => 1000,
        height: () => 800,
      } as unknown as Konva.Stage);
    const liveStage = stage(false);
    const clone = stage(lowQuality);
    const getStage = vi.spyOn(result.shape, 'getStage');
    const drawLive = () => {
      live = liveStage;
      getStage.mockReturnValue(liveStage);
      result.draw();
    };
    const drawClone = () => {
      live = liveStage;
      getStage.mockReturnValue(clone);
      result.draw();
    };
    return { ...result, drawLive, drawClone };
  };

  it('draws the placeholder, not the large original, while there is no bitmap', () => {
    placeholderCalls.length = 0;
    const { drawClone, drawn } = cloneSetup(true);
    drawClone();
    expect(drawn).toHaveLength(0);
    expect(placeholderCalls.length).toBeGreaterThan(0);
  });

  it('draws the bitmap of the node once there is one', async () => {
    const { drawLive, drawClone, drawn, original } = cloneSetup(true);
    drawLive();
    await vi.advanceTimersByTimeAsync(1000);
    drawClone();
    expect(drawn.at(-1)?.image).not.toBe(original);
  });

  it('draws the original of a small image, and for any other clone', () => {
    const small = makeOriginal(400, 300);
    const first = cloneSetup(true, small);
    first.drawClone();
    expect(first.drawn.at(-1)?.image).toBe(small);

    const second = cloneSetup(false);
    second.drawClone();
    expect(second.drawn.at(-1)?.image).toBe(second.original);
  });
});

describe('WeaveImageLod - many images waiting for their bitmap', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // every bitmap takes 4 s to be made
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(
        (
          _source: unknown,
          opts: { resizeWidth: number; resizeHeight: number }
        ) =>
          new Promise((resolve) => {
            setTimeout(
              () =>
                resolve(makeBitmap(opts.resizeWidth, opts.resizeHeight)),
              4000
            );
          })
      )
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('does not give up an image while its job waits in the queue', async () => {
    const lod = new WeaveImageLod(() => CONFIG);
    const layerCanvas = { getPixelRatio: () => 1 };
    const layer = { getCanvas: () => layerCanvas, batchDraw: vi.fn() };
    const drawnWidths: number[] = [];
    vi.spyOn(Konva.Image.prototype, '_sceneFunc').mockImplementation(function (
      this: Konva.Image
    ) {
      drawnWidths.push(this.attrs.image.width);
    });

    const shapes = Array.from({ length: 30 }, (_, index) => {
      const shape = new Konva.Image({
        image: makeOriginal(),
        nodeId: `img-${index}`,
        width: 400,
        height: 300,
      });
      vi.spyOn(shape, 'getLayer').mockReturnValue(
        layer as unknown as Konva.Layer
      );
      vi.spyOn(shape, 'getAbsoluteScale').mockReturnValue({ x: 1, y: 1 });
      lod.attach(
        shape,
        () => shape.image() as HTMLImageElement,
        drawPlaceholder,
        () => shape.getStage()
      );
      return shape;
    });
    const draw = () =>
      shapes.forEach((shape) =>
        shape.sceneFunc()(ctxFor(layerCanvas), shape)
      );

    // 30 images, 6 at a time, 4 s each: the last ones wait 16 s
    for (let second = 0; second < 24; second++) {
      draw();
      await vi.advanceTimersByTimeAsync(1000);
    }
    // the originals are never drawn, not even by the last images in the queue
    expect(drawnWidths.filter((width) => width === 4000)).toEqual([]);
    drawnWidths.length = 0;
    draw();
    expect(drawnWidths).toHaveLength(30);
  });
});

describe('WeaveImageLod - ensure', () => {
  beforeEach(() => vi.useFakeTimers());

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const stubBitmaps = (result: () => Promise<ImageBitmap>) =>
    vi.stubGlobal('createImageBitmap', vi.fn(result));

  it('is ready for a small image, or when downscaling is off', () => {
    stubBitmaps(async () => makeBitmap(1, 1));
    const small = setup({ original: makeOriginal(400, 300) });
    expect(small.lod.ensure('img-1', small.shape, small.original)).toBe(
      'ready'
    );

    const off = setup({ configure: () => ({ ...CONFIG, enabled: false }) });
    expect(off.lod.ensure('img-1', off.shape, off.original)).toBe('ready');
  });

  it('is pending until the bitmap is made', async () => {
    stubBitmaps(async () => makeBitmap(256, 192));
    const { lod, shape, original } = setup();

    expect(lod.ensure('img-1', shape, original)).toBe('pending');
    expect(lod.ensure('img-1', shape, original)).toBe('pending');
    await vi.advanceTimersByTimeAsync(1000);
    expect(lod.ensure('img-1', shape, original)).toBe('ready');
  });

  it('is unavailable when the bitmap cannot be made', async () => {
    stubBitmaps(async () => {
      throw new Error('decode failed');
    });
    const { lod, shape, original } = setup();

    lod.ensure('img-1', shape, original);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(lod.ensure('img-1', shape, original)).toBe('unavailable');
  });
});
