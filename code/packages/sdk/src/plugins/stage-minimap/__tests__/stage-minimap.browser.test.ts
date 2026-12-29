// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { afterEach, describe, expect, it, vi } from 'vitest';
import Konva from 'konva';
import {
  createHarness,
  rect,
  waitFor,
  MAP_WIDTH,
  type Harness,
} from './harness';

let harness: Harness;

afterEach(() => harness?.dispose());

const isRed = ([r, g, b, a]: number[]) => r > 200 && g < 60 && b < 60 && a > 0;
// the 400x300 rectangle inside the 800x600 view takes a quarter of the map
const inContent = () => harness.pixel(50, 37);

describe('stage minimap picture', () => {
  it('has the configured width and the aspect ratio of the stage', async () => {
    harness = createHarness();
    harness.mainLayer.add(rect());
    harness.start();

    await waitFor(() => isRed(inContent()));
    expect(harness.mapElement()!.style.width).toBe(`${MAP_WIDTH}px`);
    expect(harness.mapElement()!.style.height).toBe('150px');
  });

  it('shows a semi-transparent stroked shape panned past the view', async () => {
    harness = createHarness();
    harness.mainLayer.add(rect({ stroke: 'black', opacity: 0.5 }));
    harness.stage.position({ x: -1200, y: -900 });
    harness.start();

    // content (0..400 x 0..300) and view (1200..2000 x 900..1500)
    await waitFor(() => isRed(harness.pixel(20, 15)));
    expect(harness.picture().visible()).toBe(true);
  });

  it('does not show temporary shapes or comments', async () => {
    harness = createHarness();
    harness.mainLayer.add(rect({ width: 100 }));
    harness.mainLayer.add(rect({ nodeType: undefined, x: 150, width: 100 }));
    harness.mainLayer.add(rect({ nodeType: 'comment', x: 300, width: 100 }));
    harness.start();

    await waitFor(() => harness.picture()?.visible() === true);
    expect(harness.picture().image()).toBeDefined();
    await waitFor(() => harness.pixel(12, 37)[3] > 0);
    expect(harness.pixel(50, 37)[3]).toBe(0);
    expect(harness.pixel(87, 37)[3]).toBe(0);
  });

  it('leaves the live board untouched', async () => {
    harness = createHarness();
    harness.mainLayer.add(rect());
    harness.gridLayer.add(rect());
    harness.stage.draw();
    await new Promise((resolve) => requestAnimationFrame(resolve));

    const hide = vi.spyOn(harness.gridLayer, 'hide');
    const redraws = [harness.mainLayer, harness.gridLayer].map((layer) =>
      vi.spyOn(layer, 'batchDraw')
    );
    harness.start();
    await waitFor(() => isRed(inContent()));

    expect(hide).not.toHaveBeenCalled();
    redraws.forEach((redraw) => expect(redraw).not.toHaveBeenCalled());
    expect(Konva.autoDrawEnabled).toBe(true);
  });

  it('allocates no canvas that grows with the board', async () => {
    harness = createHarness();
    harness.mainLayer.add(rect({ width: 30000, height: 20000 }));

    const descriptor = Object.getOwnPropertyDescriptor(
      HTMLCanvasElement.prototype,
      'width'
    )!;
    let widest = 0;
    Object.defineProperty(HTMLCanvasElement.prototype, 'width', {
      ...descriptor,
      set(value: number) {
        widest = Math.max(widest, value);
        descriptor.set!.call(this, value);
      },
    });

    try {
      harness.start();
      await waitFor(() => isRed(harness.pixel(100, 75)));
    } finally {
      Object.defineProperty(HTMLCanvasElement.prototype, 'width', descriptor);
    }

    expect(widest).toBeLessThanOrEqual(800 * window.devicePixelRatio);
  });

  it('looks the same at any zoom', async () => {
    // a node that keeps its screen size, as a comment or a title does
    const handler = {
      prepareForCapture: (node: Konva.Node) => {
        const scale = node.scale()!;
        node.scale({ x: 1, y: 1 });
        return () => node.scale(scale);
      },
    };
    harness = createHarness({ nodeHandlers: { pin: handler } });
    harness.mainLayer.add(rect());
    const pin = rect({
      nodeType: 'pin',
      x: 500,
      width: 100,
      height: 100,
      fill: 'rgb(0, 0, 255)',
    });
    harness.mainLayer.add(pin);

    harness.stage.scale({ x: 0.5, y: 0.5 });
    pin.scale({ x: 2, y: 2 });
    harness.start();
    await waitFor(() => harness.picture()?.visible() === true);

    const image = () => harness.picture().image() as HTMLCanvasElement;
    const first = image();
    expect(pin.scaleX()).toBe(2);

    harness.stage.scale({ x: 1, y: 1 });
    pin.scale({ x: 1, y: 1 });
    harness.emit('onRender');
    await waitFor(() => image() !== first);

    expect(image().toDataURL()).toBe(first.toDataURL());
  });

  it('draws without the perfect draw buffer, only for the map', async () => {
    harness = createHarness();
    const shape = rect({ stroke: 'black', opacity: 0.5 });
    const buffered: boolean[] = [];
    shape.sceneFunc((context, node) => {
      buffered.push(node._useBufferCanvas());
      context.beginPath();
      context.rect(0, 0, node.width(), node.height());
      context.fillStrokeShape(node);
    });
    harness.mainLayer.add(shape);
    harness.stage.draw();
    buffered.length = 0;
    harness.start();

    await waitFor(() => buffered.includes(false));
    expect(shape._useBufferCanvas()).toBe(true);
  });
});
