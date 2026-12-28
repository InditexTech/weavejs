// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment jsdom

import 'vitest-canvas-mock';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Konva from 'konva';
import type { Weave } from '@/weave';
import { augmentKonvaNodeClass } from '@/nodes/node';
import { WeaveThumbnailExporter } from '../thumbnail';

vi.mock('@/weave', () => ({ Weave: class MockWeave {} }));

augmentKonvaNodeClass();

function setup(isServerSide = false) {
  const layer = new Konva.Layer();
  const stage = new Konva.Stage({
    container: document.createElement('div'),
    width: 100,
    height: 100,
  });
  stage.add(layer);
  let mainLayer: Konva.Layer | undefined = layer;
  const exporter = new WeaveThumbnailExporter({
    isServerSide: () => isServerSide,
    getMainLayer: () => mainLayer,
    getNodeHandler: () => undefined,
  } as unknown as Weave);
  const rect = (id: string, x = 0) =>
    new Konva.Rect({
      id,
      nodeType: 'rectangle',
      x,
      width: 800,
      height: 400,
      fill: 'red',
    });

  return {
    exporter,
    layer,
    rect,
    removeLayer: () => (mainLayer = undefined),
  };
}

describe('WeaveThumbnailExporter rendering', () => {
  afterEach(() => vi.restoreAllMocks());

  it('draws copies scaled to fit, without touching the live nodes', async () => {
    const { exporter, layer, rect } = setup();
    const group = new Konva.Group({ id: 'g', nodeType: 'group' });
    group.add(rect('a'));
    group.add(new Konva.Rect({ id: 'pin', nodeType: 'comment' }));
    layer.add(group);
    layer.add(rect('b', 800));
    // every node takes longer than a batch, so it yields between them
    let now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => (now += 100));

    const result = await exporter.export({ maxWidth: 400, maxHeight: 300 });

    expect(result).toMatchObject({ width: 400, height: 100, incomplete: [] });
    expect(result?.blob).toBeInstanceOf(Blob);
    expect(layer.getChildren()).toHaveLength(2);
    expect(group.getChildren()).toHaveLength(2);
  });

  it('never upscales', async () => {
    const { exporter, layer, rect } = setup();
    layer.add(rect('a'));

    expect(await exporter.export({ maxWidth: 4000 })).toMatchObject({
      width: 800,
      height: 400,
    });
  });

  it('fails when no blob can be made', async () => {
    const { exporter, layer, rect } = setup();
    layer.add(rect('a'));
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(
      (callback) => callback(null)
    );

    await expect(exporter.export()).rejects.toThrow('blob');
  });

  it('needs a browser and a main layer', async () => {
    await expect(setup(true).exporter.export()).rejects.toThrow('browser');

    const { exporter, removeLayer } = setup();
    removeLayer();
    await expect(exporter.export()).rejects.toThrow('Main layer');
  });
});
