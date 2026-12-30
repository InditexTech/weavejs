// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// A running Weave instance with the real plugins. Only the store and the
// renderer are stand-ins, as theirs live in other packages.

import Konva from 'konva';
import { nanoid } from 'nanoid';
import { commands } from 'vitest/browser';
import type {
  WeaveElementAttributes,
  WeaveStateElement,
  WeaveStoreOptions,
} from '@inditextech/weave-types';
import { WEAVE_STORE_CONNECTION_STATUS } from '@inditextech/weave-types';
// first, so the import cycle between plugins and the core resolves
import { Weave } from '@/weave';
import { WeaveRenderer } from '@/renderer/renderer';
import { WeaveStore } from '@/stores/store';
import { defaultInitialState } from '@/stores/default-initial-state';
import { WeaveStageNode } from '@/nodes/stage/stage';
import { WeaveLayerNode } from '@/nodes/layer/layer';
import { WeaveRectangleNode } from '@/nodes/rectangle/rectangle';
import { WeaveFrameNode } from '@/nodes/frame/frame';
import { WeaveNodesSelectionPlugin } from '@/plugins/nodes-selection/nodes-selection';
import { WeaveStageRulersPlugin } from '@/plugins/stage-rulers/stage-rulers';
import { WeaveSelectionToolAction } from '@/actions/selection-tool/selection-tool';
import { WeaveMoveToolAction } from '@/actions/move-tool/move-tool';
import { WeaveGuideToolAction } from '@/actions/guide-tool/guide-tool';
import { WeaveNodesSnappingPlugin } from '../nodes-snapping';
import { GUIDE_KIND, GUIDE_ORIENTATION } from '../constants';
import type { Guide } from '../types';
import type { MouseStep, TouchStep } from './locking.commands';

declare module 'vitest/browser' {
  interface BrowserCommands {
    mouse: (selector: string, steps: MouseStep[]) => Promise<void>;
    touch: (selector: string, steps: TouchStep[]) => Promise<void>;
  }
}

class TestStore extends WeaveStore {
  protected name = 'testStore';
  protected supportsUndoManager = true;

  connect(): Promise<void> {
    defaultInitialState(this.getDocument());
    this.handleConnectionStatusChange(WEAVE_STORE_CONNECTION_STATUS.CONNECTED);
    return Promise.resolve();
  }
  disconnect(): Promise<void> {
    // nothing is connected
    return Promise.resolve();
  }
  handleAwarenessChange(): void {
    // there are no other users
  }
  setAwarenessInfo(): void {
    // there are no other users
  }
}

// creates the missing nodes of the document and updates the others
class TestRenderer extends WeaveRenderer {
  protected name = 'testRenderer';
  private stageRendered = false;

  init(): void {
    // nothing to prepare
  }

  render(callback?: () => void): void {
    const root = this.instance.getStore().getState().weave as WeaveStateElement;
    if (!root?.props) return;

    const stage = this.instance.getStage();
    if (!this.stageRendered) {
      this.stageRendered = true;
      const { children: _, ...attrs } = root.props;
      this.instance
        .getNodeHandler<WeaveStageNode>(root.type)!
        .onRender(attrs as WeaveElementAttributes);
    }

    const walk = (element: WeaveStateElement, parent: Konva.Container) => {
      const { children = [], ...attrs } = element.props;
      let node = stage.findOne(`#${element.key}`);
      if (!node) {
        node = this.instance
          .getNodeHandler<WeaveLayerNode>(element.type)!
          .onRender({
            ...attrs,
            id: element.key,
          } as WeaveElementAttributes) as unknown as Konva.Group;
        parent.add(node as Konva.Group);
      }
      const container = stage.findOne(`#${element.key}-group-internal`) ?? node;
      for (const child of children) walk(child, container as Konva.Container);
    };
    for (const layer of root.props.children ?? []) walk(layer, stage);

    setTimeout(() => callback?.(), 0);
  }
}

export const sleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function waitFor(condition: () => boolean, timeout = 5000) {
  const start = Date.now();
  while (!condition()) {
    if (Date.now() - start > timeout) throw new Error('timeout');
    await sleep(10);
  }
}

const HOST = '#locking-host';

export async function createBoard({
  lockedBeforeStart = false,
}: { lockedBeforeStart?: boolean } = {}) {
  document.querySelectorAll(HOST).forEach((n) => n.remove());
  const host = document.createElement('div');
  host.id = HOST.slice(1);
  host.style.cssText =
    'position:fixed;left:0;top:0;width:600px;height:450px;touch-action:none';
  const container = document.createElement('div');
  host.append(container);
  document.body.append(host);
  container.id = `stage-${nanoid(5)}`;

  const snapping = new WeaveNodesSnappingPlugin({
    config: { persistence: { enabled: true } },
  });
  if (lockedBeforeStart) snapping.setCustomGuidesLocked(true);
  const selection = new WeaveNodesSelectionPlugin();
  const rulers = new WeaveStageRulersPlugin({ config: { enabled: false } });

  const instance = new Weave(
    {
      store: new TestStore({
        getUser: () => ({ id: 'user-1', name: 'User', email: 'u@weave.js' }),
      } as WeaveStoreOptions),
      renderer: new TestRenderer(),
      nodes: [
        new WeaveStageNode(),
        new WeaveLayerNode(),
        new WeaveRectangleNode(),
        new WeaveFrameNode(),
      ],
      actions: [
        new WeaveSelectionToolAction(),
        new WeaveMoveToolAction(),
        new WeaveGuideToolAction(),
      ],
      plugins: [selection, snapping, rulers],
      logger: { disabled: true },
      fonts: [],
    },
    { container: container.id, width: 600, height: 450 }
  );
  container.style.cssText = 'width:600px;height:450px';

  const events: { name: string; payload: unknown }[] = [];
  for (const name of [
    'snappingManager:onCustomGuidesLockedChange',
    'snappingManager:onLockedGuideDragAttempt',
  ]) {
    instance.addEventListener(name, (payload: unknown) =>
      events.push({ name, payload })
    );
  }

  await instance.start();
  await waitFor(() => instance.getStatus() === 'running');
  instance.triggerAction('selectionTool');

  const stage = instance.getStage();
  const manager = () => snapping.getGuidesManager();
  const node = (id: string) => stage.findOne(`#${id}`) as Konva.Node;

  const addGuide = (guide: Partial<Guide> = {}) => {
    const saved: Guide = {
      guideId: nanoid(10),
      orientation: GUIDE_ORIENTATION.VERTICAL,
      value: 200,
      kind: GUIDE_KIND.CUSTOM,
      containerId: 'mainLayer',
      persist: true,
      ...guide,
    };
    manager().saveCustomGuide(saved);
    manager().setCustomGuidesVisible(saved.containerId, true);
    manager().renderAllVisibleCustomGuides();
    stage.draw();
    return saved;
  };

  const addElement = async (
    type: 'rectangle' | 'frame',
    id: string,
    props: Record<string, unknown>
  ) => {
    const handler = instance.getNodeHandler<WeaveRectangleNode>(type)!;
    instance.addNode(handler.create(id, props), 'mainLayer');
    await waitFor(() => !!node(id));
    stage.draw();
    return node(id);
  };

  const mouse = (steps: MouseStep[]) => commands.mouse(HOST, steps);
  const touch = (steps: TouchStep[]) => commands.touch(HOST, steps);

  return {
    instance,
    stage,
    snapping,
    rulers,
    manager,
    events,
    node,
    addGuide,
    addRect: (id = 'rect', props: Record<string, unknown> = {}) =>
      addElement('rectangle', id, {
        x: 100,
        y: 100,
        width: 200,
        height: 100,
        fill: '#ff0000ff',
        strokeWidth: 0,
        ...props,
      }),
    addFrame: (id = 'frame') =>
      addElement('frame', id, {
        x: 50,
        y: 50,
        frameWidth: 400,
        frameHeight: 300,
        title: 'Frame',
      }),
    stored: (containerId = 'mainLayer') =>
      manager().getAllCustomGuides()[containerId] ?? [],
    selected: () => selection.getSelectedNodes().map((n) => n.getAttrs().id),
    attempts: () =>
      events
        .filter((e) => e.name === 'snappingManager:onLockedGuideDragAttempt')
        .map((e) => e.payload),
    click: (x: number, y: number) =>
      mouse([{ move: [x, y] }, { down: true }, { up: true }]),
    drag: (from: [number, number], to: [number, number]) =>
      mouse([
        { move: from },
        { down: true },
        { move: to, steps: 8 },
        { up: true },
      ]),
    tap: (x: number, y: number) => touch([{ start: [x, y] }, { end: true }]),
    swipe: (from: [number, number], to: [number, number]) =>
      touch([{ start: from }, { move: to, steps: 8 }, { end: true }]),
    mouse,
    touch,
    dispose: async () => {
      await instance.destroy().catch(() => undefined);
      host.remove();
    },
  };
}

export type Board = Awaited<ReturnType<typeof createBoard>>;
