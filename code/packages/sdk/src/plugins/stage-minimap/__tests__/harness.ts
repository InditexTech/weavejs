// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { vi } from 'vitest';
import Konva from 'konva';
// first, so the import cycle between plugins and the core resolves
import '@/weave';
import { WeaveStageMinimapPlugin } from '../stage-minimap';
import type { WeaveStageMinimapPluginConfig } from '../types';

export const MAP_WIDTH = 200;
export const STAGE_WIDTH = 800;
export const STAGE_HEIGHT = 600;

export const sleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function waitFor(condition: () => boolean, timeout = 3000) {
  const start = Date.now();
  while (!condition()) {
    if (Date.now() - start > timeout) throw new Error('timeout');
    await sleep(10);
  }
}

export function rect(attrs: Konva.RectConfig = {}) {
  return new Konva.Rect({
    nodeType: 'rectangle',
    x: 0,
    y: 0,
    width: 400,
    height: 300,
    fill: 'rgb(255, 0, 0)',
    ...attrs,
  });
}

type Options = {
  config?: Partial<WeaveStageMinimapPluginConfig>;
  containerReady?: boolean;
  /** Leave the container of the map out of the document. */
  detached?: boolean;
  nodeHandlers?: Record<string, unknown>;
  plugins?: Record<string, unknown>;
};

let mapCount = 0;

export function createHarness(options: Options = {}) {
  const stageContainer = document.createElement('div');
  const mapContainer = document.createElement('div');
  document.body.append(stageContainer);
  if (!options.detached) document.body.append(mapContainer);

  const stage = new Konva.Stage({
    container: stageContainer,
    width: STAGE_WIDTH,
    height: STAGE_HEIGHT,
  });
  const mainLayer = new Konva.Layer();
  const gridLayer = new Konva.Layer();
  stage.add(gridLayer, mainLayer);

  const listeners = new Map<string, Set<(payload?: unknown) => void>>();
  let eventsController = new AbortController();
  let ready = options.containerReady ?? true;
  const emitted: string[] = [];

  const emit = (event: string, payload?: unknown) => {
    emitted.push(event);
    listeners.get(event)?.forEach((listener) => listener(payload));
  };

  const instance = {
    getStage: () => stage,
    getMainLayer: () => mainLayer,
    getNodeHandler: (type: string) => options.nodeHandlers?.[type],
    getPlugin: (name: string) => options.plugins?.[name],
    getEventsController: () => eventsController,
    addEventListener: (event: string, listener: () => void) => {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event)!.add(listener);
    },
    removeEventListener: (event: string, listener: () => void) => {
      listeners.get(event)?.delete(listener);
    },
    emitEvent: emit,
    isServerSide: () => false,
    getChildLogger: () => ({
      debug: vi.fn(),
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    }),
  };

  const id = `minimap-${++mapCount}`;
  const plugin = new WeaveStageMinimapPlugin({
    config: {
      getContainer: () => (ready ? mapContainer : (undefined as never)),
      id,
      width: MAP_WIDTH,
      fitToContentPadding: 0,
      style: {
        viewportReference: { fill: 'transparent', strokeWidth: 0 },
      },
      ...options.config,
    },
  });
  plugin.register(instance as never);

  // also finds it while its container is out of the document
  const mapElement = () =>
    mapContainer.querySelector<HTMLElement>(`#${id}`) ??
    document.getElementById(id);

  const mapStage = () =>
    Konva.stages.find(
      (candidate) =>
        candidate.id() === 'minimap' && candidate.container() === mapElement()
    );

  // the pixel of the map at a point given in CSS pixels
  const pixel = (x: number, y: number) => {
    const canvas = mapElement()?.querySelector('canvas');
    if (!canvas) return [0, 0, 0, 0];
    const ratio = canvas.width / parseFloat(canvas.style.width);
    return Array.from(
      canvas
        .getContext('2d')!
        .getImageData(Math.floor(x * ratio), Math.floor(y * ratio), 1, 1).data
    );
  };

  return {
    id,
    stage,
    mainLayer,
    gridLayer,
    plugin,
    emit,
    emitted,
    listeners,
    mapContainer,
    mapElement,
    mapStage,
    pixel,
    outline: () =>
      mapStage()!.findOne('#minimapViewportReference') as Konva.Rect,
    picture: () => mapStage()!.findOne('#minimapStageImage') as Konva.Image,
    setContainerReady: () => (ready = true),
    start: () => {
      plugin.onInit();
      emit('onRender');
    },
    abort: () => {
      eventsController.abort();
      eventsController = new AbortController();
    },
    dispose: () => {
      eventsController.abort();
      stage.destroy();
      stageContainer.remove();
      mapContainer.remove();
    },
  };
}

export type Harness = ReturnType<typeof createHarness>;
