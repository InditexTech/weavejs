// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment jsdom

import 'vitest-canvas-mock';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Konva from 'konva';
import { WeaveKonvaReactReconcilerRenderer } from '../renderer';

// the real react-reconciler, so the commit timing is the production one

const logger = {
  debug: vi.fn(),
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
};

const handlers: Record<string, unknown> = Object.fromEntries(
  Object.entries({
    stage: (props: Konva.StageConfig) => new Konva.Stage(props),
    layer: (props: Konva.LayerConfig) => new Konva.Layer(props),
    rectangle: (props: Konva.RectConfig) => new Konva.Rect(props),
  }).map(([type, create]) => [
    type,
    {
      onRender: create,
      onUpdate: (instance: Konva.Node, props: Record<string, unknown>) => {
        const attrs = { ...props };
        delete attrs.children;
        instance.setAttrs(attrs);
      },
    },
  ])
);

function makeState(x: number) {
  const rect = {
    key: 'rect',
    type: 'rectangle',
    props: {
      id: 'rect',
      nodeType: 'rectangle',
      x,
      y: 0,
      width: 10,
      height: 10,
    },
  };
  const layer = {
    key: 'mainLayer',
    type: 'layer',
    props: { id: 'mainLayer', nodeType: 'layer', children: [rect] },
  };
  return {
    weave: {
      key: 'stage',
      type: 'stage',
      props: { id: 'stage', nodeType: 'stage', children: [layer] },
    },
    weaveMetadata: {},
  };
}

describe('render with the real reconciler', () => {
  let stage: Konva.Stage;
  let state: ReturnType<typeof makeState>;
  let renderer: WeaveKonvaReactReconcilerRenderer;

  beforeEach(() => {
    const container = document.createElement('div');
    container.id = 'container';
    document.body.replaceChildren(container);

    state = makeState(1);
    const weave = {
      getChildLogger: () => logger,
      getMainLogger: () => logger,
      getStore: () => ({ getState: () => state }),
      getStageConfiguration: () => ({
        container: 'container',
        width: 100,
        height: 100,
      }),
      getStageManager: () => ({
        setStage: (instance: Konva.Stage) => {
          stage = instance;
        },
      }),
      getNodeHandler: (type: string) => handlers[type],
      emitEvent: vi.fn(),
    };

    renderer = new WeaveKonvaReactReconcilerRenderer();
    renderer.register(weave as never);
    renderer.init();
  });

  // flushing the pending render before an align relies on this
  it('has the new state on the canvas when render returns', () => {
    renderer.render();
    expect(stage.findOne('#rect')?.x()).toBe(1);

    state = makeState(50);
    renderer.render();

    expect(stage.findOne('#rect')?.x()).toBe(50);
  });
});
