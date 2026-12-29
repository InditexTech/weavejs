// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import Konva from 'konva';
import { WeaveExportManager } from '../export';
import { augmentKonvaNodeClass } from '../../../nodes/node';

const AREA = { x: 0, y: 0, width: 200, height: 200 };
const PENDING = 'still pending';

const settled = <T>(promise: Promise<T>) =>
  Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(PENDING)), 2000)
    ),
  ]);

const rejection = async (promise: Promise<unknown>) => {
  const error = await settled(promise).then(
    () => undefined,
    (error: Error) => error
  );
  expect(error).toBeDefined();
  expect(error?.message).not.toBe(PENDING);
};

let container: HTMLDivElement;
let stage: Konva.Stage;
let manager: WeaveExportManager;
let rect: Konva.Rect;

beforeAll(() => {
  augmentKonvaNodeClass();
});

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  stage = new Konva.Stage({ container, width: 300, height: 300 });
  const layer = new Konva.Layer({ id: 'mainLayer' });
  stage.add(layer);
  rect = new Konva.Rect({
    id: 'rect',
    width: 100,
    height: 100,
    fill: '#ff0000',
  });
  layer.add(rect);

  const logger = { debug: () => undefined };
  manager = new WeaveExportManager({
    getChildLogger: () => logger,
    getStage: () => stage,
    getNodeHandler: () => undefined,
    getPlugin: () => undefined,
  } as never);
});

afterEach(() => {
  vi.restoreAllMocks();
  stage.destroy();
  container.remove();
});

const all = (nodes: Konva.Node[]) => nodes;

const exports = {
  'nodes as image': () => manager.exportNodesAsImage([rect as never], all, {}),
  'nodes as blob': () => manager.exportNodesAsBlob([rect as never], all, {}),
  'nodes as canvas': () =>
    manager.exportNodesAsCanvas([rect as never], all, {}),
  'area as image': () => manager.exportAreaAsImage(AREA, {}),
  'area as blob': () => manager.exportAreaAsBlob(AREA, {}),
  'area as canvas': () => manager.exportAreaAsCanvas(AREA, {}),
};

describe('client export settles', () => {
  it.each(Object.entries(exports))(
    '%s resolves and leaves no stage behind',
    async (name, run) => {
      const stages = Konva.stages.length;
      const children =
        stage.findOne<Konva.Layer>('#mainLayer')!.children.length;

      const result = await settled<unknown>(run());

      const type = name.endsWith('image')
        ? HTMLImageElement
        : name.endsWith('blob')
        ? Blob
        : HTMLCanvasElement;
      expect(result).toBeInstanceOf(type);
      expect(Konva.stages).toHaveLength(stages);
      expect(
        stage.findOne<Konva.Layer>('#mainLayer')!.children
      ).toHaveLength(children);
    }
  );

  const securityError = () => {
    throw new DOMException('Tainted canvas', 'SecurityError');
  };

  it.each(Object.entries(exports).filter(([name]) => !name.endsWith('canvas')))(
    '%s rejects when the canvas cannot be read',
    async (_name, run) => {
      const stages = Konva.stages.length;
      vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(
        securityError
      );
      vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(
        securityError
      );

      await rejection(run());
      expect(Konva.stages).toHaveLength(stages);
    }
  );

  it.each(Object.entries(exports).filter(([name]) => name.endsWith('blob')))(
    '%s rejects when there is no blob',
    async (_name, run) => {
      vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(
        (callback) => callback(null)
      );

      await rejection(run());
    }
  );

  it.each(Object.entries(exports).filter(([name]) => name.endsWith('image')))(
    '%s rejects when the image cannot be loaded',
    async (_name, run) => {
      vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(
        'data:,'
      );

      await rejection(run());
    }
  );

  it('releases the stage when the export cannot be set up', async () => {
    const stages = Konva.stages.length;

    await rejection(
      manager.exportNodesAsCanvas(
        [rect as never],
        () => {
          throw new Error('bounds');
        },
        {}
      )
    );
    expect(Konva.stages).toHaveLength(stages);
  });
});

const RED = [255, 0, 0, 255];
const GREEN = [0, 255, 0, 255];

const pixelOf = (canvas: HTMLCanvasElement, x: number, y: number) =>
  Array.from(canvas.getContext('2d')!.getImageData(x, y, 1, 1).data);

describe('area export content', () => {
  const options = { backgroundColor: '#00ff00' };

  const exportArea = () => settled(manager.exportAreaAsCanvas(AREA, options));

  it('draws the nodes over the background color', async () => {
    const canvas = await exportArea();

    expect(pixelOf(canvas, 50, 50)).toEqual(RED);
    expect(pixelOf(canvas, 150, 150)).toEqual(GREEN);
  });

  it('leaves out overlay layers and overlay items', async () => {
    const overlay = new Konva.Layer({ weaveOverlayLayer: true });
    overlay.add(new Konva.Rect({ width: 200, height: 200, fill: '#0000ff' }));
    const utility = new Konva.Layer();
    utility.add(
      new Konva.Rect({
        width: 200,
        height: 200,
        fill: '#0000ff',
        weaveOverlayLayer: true,
      })
    );
    stage.add(overlay, utility);

    const canvas = await exportArea();

    expect(pixelOf(canvas, 50, 50)).toEqual(RED);
    expect(pixelOf(canvas, 150, 150)).toEqual(GREEN);
    expect(overlay.visible()).toBe(true);
  });

  // the rect is seen from (-50, -30) to (150, 170)
  it('holds what is on screen on a zoomed board panned up and left', async () => {
    stage.scale({ x: 2, y: 2 });
    stage.position({ x: -50, y: -30 });

    const canvas = await exportArea();

    expect(pixelOf(canvas, 2, 2)).toEqual(RED);
    expect(pixelOf(canvas, 147, 167)).toEqual(RED);
    expect(pixelOf(canvas, 153, 100)).toEqual(GREEN);
    expect(pixelOf(canvas, 100, 173)).toEqual(GREEN);
    expect(pixelOf(canvas, 197, 197)).toEqual(GREEN);
  });

  // the rect is seen from (60, 40) to (110, 90)
  it('holds what is on screen on a zoomed board panned down and right', async () => {
    stage.scale({ x: 0.5, y: 0.5 });
    stage.position({ x: 60, y: 40 });

    const canvas = await exportArea();

    expect(pixelOf(canvas, 63, 43)).toEqual(RED);
    expect(pixelOf(canvas, 107, 87)).toEqual(RED);
    expect(pixelOf(canvas, 2, 2)).toEqual(GREEN);
    expect(pixelOf(canvas, 57, 60)).toEqual(GREEN);
    expect(pixelOf(canvas, 113, 60)).toEqual(GREEN);
    expect(pixelOf(canvas, 197, 197)).toEqual(GREEN);
  });
});
