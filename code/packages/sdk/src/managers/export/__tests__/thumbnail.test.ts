// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vitest';
import Konva from 'konva';
import type { Weave } from '@/weave';
import { augmentKonvaNodeClass } from '@/nodes/node';
import { WeaveThumbnailExporter } from '../thumbnail';

vi.mock('@/weave', () => ({ Weave: class MockWeave {} }));

augmentKonvaNodeClass();

type Rendered = {
  nodes: Konva.Node[];
  area: { x: number; y: number; width: number; height: number };
  incomplete: string[];
};

function setup(status: (node: Konva.Node) => string = () => 'ready') {
  const children: Konva.Node[] = [];
  const layer = { getChildren: () => children };
  const rendered: Rendered[] = [];
  const exporter = new WeaveThumbnailExporter({
    isServerSide: () => false,
    getMainLayer: () => layer,
    getNodeHandler: () => ({ getCaptureStatus: status }),
  } as unknown as Weave);
  vi.spyOn(exporter as never, 'render').mockImplementation((async (
    nodes: Konva.Node[],
    area: Rendered['area'],
    _settings: unknown,
    incomplete: string[]
  ) => {
    rendered.push({ nodes, area, incomplete });
    return {};
  }) as never);

  const add = (attrs: Konva.RectConfig) => {
    const node = new Konva.Rect({ width: 100, height: 100, ...attrs });
    // a box that does not need a layer to be measured
    node.getExportClientRect = () => ({
      x: node.x(),
      y: node.y(),
      width: node.width(),
      height: node.height(),
    });
    children.push(node);
    return node;
  };

  return { exporter, add, rendered };
}

describe('WeaveThumbnailExporter', () => {
  afterEach(() => vi.useRealTimers());

  it('returns null for an empty board', async () => {
    const { exporter } = setup();
    expect(await exporter.export()).toBeNull();
  });

  it('copies the typed nodes of the area, without comments by default', async () => {
    const { exporter, add, rendered } = setup();
    add({ id: 'a', nodeType: 'rectangle' });
    add({ id: 'b', nodeType: 'rectangle', x: 500 });
    add({ id: 'c', nodeType: 'comment', x: 900 });
    add({ id: 'temporary' });

    await exporter.export();
    await exporter.export({ includeComments: true });
    await exporter.export({
      area: { x: 450, y: 0, width: 200, height: 100 },
    });

    expect(rendered.map((r) => r.nodes.map((n) => n.id()))).toEqual([
      ['a', 'b'],
      ['a', 'b', 'c'],
      ['b'],
    ]);
    expect(rendered[0].area).toEqual({ x: 0, y: 0, width: 600, height: 100 });
  });

  it('waits for pending nodes, and reports them after the timeout', async () => {
    vi.useFakeTimers();
    let ready = false;
    const { exporter, add, rendered } = setup((node) =>
      node.id() === 'broken'
        ? 'unavailable'
        : node.id() === 'slow' && !ready
          ? 'pending'
          : 'ready'
    );
    add({ id: 'slow', nodeType: 'image' });
    add({ id: 'broken', nodeType: 'image' });

    const first = exporter.export({ timeoutMs: 1000 });
    await vi.advanceTimersByTimeAsync(1100);
    await first;

    const second = exporter.export({ timeoutMs: 1000 });
    await vi.advanceTimersByTimeAsync(200);
    ready = true;
    await vi.advanceTimersByTimeAsync(200);
    await second;

    expect(rendered.map((r) => r.incomplete)).toEqual([
      ['slow', 'broken'],
      ['broken'],
    ]);
  });

  it('rejects a size that is not positive', async () => {
    const { exporter } = setup();
    await expect(exporter.export({ maxWidth: 0 })).rejects.toThrow('maxWidth');
  });
});
