// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// Real Konva nodes, Yjs document, undo manager and store. Only the parts of
// Weave around them are stand-ins.

import { vi } from 'vitest';
import * as Y from 'yjs';
import Konva from 'konva';
import type {
  WeaveElementAttributes,
  WeaveState,
  WeaveStateElement,
  WeaveStoreOptions,
} from '@inditextech/weave-types';
import type { Weave } from '@/weave';
import { WeaveStore } from '@/stores/store';
import { WeaveStateManager } from '@/managers/state';
import { augmentKonvaNodeClass, type WeaveNode } from '@/nodes/node';
import { WeaveRectangleNode } from '@/nodes/rectangle/rectangle';
import { WeaveFrameNode } from '@/nodes/frame/frame';
import { WeaveStickyNoteNode } from '@/nodes/sticky-note/sticky-note';
import { WeaveStrokeNode } from '@/nodes/stroke/stroke';
import { WeaveEllipseNode } from '@/nodes/ellipse/ellipse';
import { WeaveStarNode } from '@/nodes/star/star';
import { WeaveRegularPolygonNode } from '@/nodes/regular-polygon/regular-polygon';
import { WeavePolygonNode } from '@/nodes/polygon/polygon';
import { WeaveImageNode } from '@/nodes/image/image';
import { WeaveVideoNode } from '@/nodes/video/video';
import {
  createMockInstance,
  makePluginMock,
} from '@/nodes/__tests__/shared/node.test-helpers';

export const USER = 'user-1';
export const TEAMMATE = 'user-2';

class TestStore extends WeaveStore {
  constructor(config: WeaveStoreOptions) {
    super(config);
    this.name = 'testStore';
    this.supportsUndoManager = true;
  }

  connect(): Promise<void> {
    return Promise.resolve();
  }
  disconnect(): Promise<void> {
    return Promise.resolve();
  }
  handleAwarenessChange(): void {}
  setAwarenessInfo(): void {}
}

type Attrs = Record<string, unknown>;

export function setupArrange() {
  augmentKonvaNodeClass();

  const stage = new Konva.Stage({
    container: document.createElement('div'),
    width: 800,
    height: 600,
  });
  const layer = new Konva.Layer({ id: 'mainLayer', nodeType: 'layer' });
  stage.add(layer);

  const store = new TestStore({ getUser: () => ({ id: USER } as never) });
  const doc = store.getDocument();

  const selected: Konva.Node[] = [];
  const locks = new Map<string, { user: { id: string } }>();
  const busy: string[] = [];
  const selectionPlugin = {
    ...makePluginMock(),
    getSelectedNodes: () => selected,
  };

  // one handler for each node type, and the nodes rendered by it
  const handlers = new Map<string, WeaveNode>();
  const rendered = new WeakSet<Konva.Node>();
  const stand = new WeakSet<Konva.Node>();

  const draw = () => {
    const walk = (element: WeaveStateElement) => {
      const { children = [], ...attrs } = element.props;
      const found = stage.findOne(`#${element.key}`);
      if (found && rendered.has(found) && isResized(found, attrs)) {
        handlers.get(found.getAttrs().nodeType)!.onUpdate(
          found as never,
          {
            ...found.getAttrs(),
            ...attrs,
          } as WeaveElementAttributes
        );
      } else {
        found?.setAttrs(attrs);
        // the shape of a stand-in follows its size
        if (found instanceof Konva.Group && stand.has(found)) {
          found.findOne('Rect')?.size(found.size());
        }
      }
      children.forEach(walk);
    };
    walk((store.getState() as WeaveState).weave as WeaveStateElement);
  };

  const isResized = (node: Konva.Node, attrs: Attrs) =>
    Object.entries(attrs).some(
      ([name, value]) =>
        !['x', 'y'].includes(name) &&
        JSON.stringify(node.getAttr(name)) !== JSON.stringify(value)
    );

  const weave = {
    ...createMockInstance(),
    getNodeHandler: (type: string) => handlers.get(type),
    getStage: () => stage,
    getStore: () => store,
    getMainLayer: () => layer,
    getMainLogger: () => ({ info: vi.fn() }),
    getPlugin: (name: string) =>
      name === 'nodesSelection' ? selectionPlugin : undefined,
    getNode: vi.fn(),
    getNodeMutexLock: (id: string) => locks.get(id),
    getBusyNodeIds: () => busy,
    render: vi.fn(draw),
    checkForAsyncElements: vi.fn(),
    setupRenderer: vi.fn(),
    notifyDocumentChange: vi.fn(),
    triggerAction: vi.fn(),
  };

  const state = new WeaveStateManager(weave as unknown as Weave);
  Object.assign(weave, {
    stateTransactional: (callback: () => void, origin?: string) =>
      state.stateTransactional(callback, origin),
    updateNodePositionNT: (id: string, position: { x: number; y: number }) =>
      state.updateNodePosition(id, position),
    updateNodePropsNT: (id: string, props: Attrs) =>
      state.updateNodeProps(id, props),
    updateNode: (element: WeaveStateElement) =>
      state.stateTransactional(() => state.updateNode(element)),
  });

  store.register(weave as unknown as Weave);
  store.setup();

  const elements = new Map<string, Y.Map<unknown>>();
  const element = (key: string, type: string, props: Attrs) => {
    const map = new Y.Map<unknown>();
    const propsMap = new Y.Map<unknown>();
    for (const [name, value] of Object.entries(props)) {
      propsMap.set(name, value);
    }
    propsMap.set('children', new Y.Array<unknown>());
    map.set('key', key);
    map.set('type', type);
    map.set('props', propsMap);
    elements.set(key, map);
    return map;
  };
  const propsOf = (key: string) =>
    elements.get(key)!.get('props') as Y.Map<unknown>;

  doc.transact(() => {
    const root = doc.getMap<unknown>('weave');
    const rootProps = new Y.Map<unknown>();
    const children = new Y.Array<unknown>();
    rootProps.set('children', children);
    root.set('key', 'stage');
    root.set('type', 'stage');
    root.set('props', rootProps);
    children.push([element('mainLayer', 'layer', { id: 'mainLayer' })]);
  }, 'load');

  const handler = <T extends WeaveNode>(node: T): T => {
    Object.assign(node, { instance: weave, logger: weave.getChildLogger() });
    return node;
  };

  for (const [type, node] of Object.entries({
    rectangle: new WeaveRectangleNode(),
    frame: new WeaveFrameNode(),
    'sticky-note': new WeaveStickyNoteNode(),
    stroke: new WeaveStrokeNode(),
    ellipse: new WeaveEllipseNode(),
    star: new WeaveStarNode(),
    'regular-polygon': new WeaveRegularPolygonNode(),
    polygon: new WeavePolygonNode(),
    image: new WeaveImageNode(),
    video: new WeaveVideoNode(),
  })) {
    handlers.set(type, handler(node));
  }

  const render = (
    type: string,
    id: string,
    attrs: Attrs,
    parent: string
  ): Konva.Group | Konva.Shape => {
    const node = handlers.get(type)!.onRender(props(id, type, attrs)) as
      | Konva.Group
      | Konva.Shape;
    rendered.add(node);
    attach(node, type, parent, attrs);
    return node;
  };

  const track = <T extends Konva.Node>(node: T): T => {
    rendered.add(node);
    return node;
  };

  // images and videos need their files to render: a group stands in
  const media = (type: string, id: string, attrs: Attrs, parent: string) => {
    const node = new Konva.Group({ ...props(id, type, attrs) });
    node.add(
      new Konva.Rect({ width: node.width(), height: node.height(), nodeId: id })
    );
    node.allowedAnchors = () => [
      'top-left',
      'top-right',
      'bottom-left',
      'bottom-right',
    ];
    stand.add(node);
    attach(node, type, parent, attrs);
    return node;
  };

  // adds the node to the canvas and its element to the document
  const attach = (
    node: Konva.Group | Konva.Shape,
    type: string,
    parent: string,
    extra: Attrs = {}
  ) => {
    const container = (stage.findOne(`#${parent}-group-internal`) ??
      stage.findOne(`#${parent}`)) as Konva.Group;
    container.add(node);

    const id = node.getAttrs().id!;
    doc.transact(() => {
      (propsOf(parent).get('children') as Y.Array<unknown>).push([
        element(id, type, { id, x: node.x(), y: node.y(), ...extra }),
      ]);
    }, 'load');
    store.flushPendingRender();

    return node;
  };

  const props = (id: string, nodeType: string, attrs: Attrs) =>
    ({ id, nodeType, x: 0, y: 0, ...attrs } as WeaveElementAttributes);

  const add = {
    rect: (id: string, attrs: Attrs = {}, parent = 'mainLayer') => {
      const { nodeType = 'rect', ...rest } = attrs;
      return attach(
        new Konva.Rect({
          id,
          nodeType: nodeType as string,
          width: 10,
          height: 10,
          ...rest,
        }),
        nodeType as string,
        parent
      );
    },
    group: (id: string, attrs: Attrs = {}, parent = 'mainLayer') =>
      attach(
        new Konva.Group({ id, nodeType: 'group', ...attrs }),
        'group',
        parent
      ),
    rectangle: (id: string, attrs: Attrs = {}, parent = 'mainLayer') =>
      track(
        attach(
          handler(new WeaveRectangleNode()).onRender(
            props(id, 'rectangle', {
              width: 100,
              height: 50,
              strokeWidth: 0,
              ...attrs,
            })
          ) as Konva.Group,
          'rectangle',
          parent
        )
      ),
    frame: (id: string, attrs: Attrs = {}, parent = 'mainLayer') =>
      track(
        attach(
          handler(new WeaveFrameNode()).onRender(
            props(id, 'frame', {
              frameWidth: 200,
              frameHeight: 100,
              title: 'A frame',
              ...attrs,
            })
          ) as Konva.Group,
          'frame',
          parent
        )
      ),
    stickyNote: (id: string, attrs: Attrs = {}, parent = 'mainLayer') =>
      track(
        attach(
          handler(new WeaveStickyNoteNode()).onRender(
            props(id, 'sticky-note', {
              width: 100,
              height: 100,
              text: 'note',
              ...attrs,
            })
          ) as Konva.Group,
          'sticky-note',
          parent
        )
      ),
    ellipse: (id: string, attrs: Attrs = {}, parent = 'mainLayer') =>
      render(
        'ellipse',
        id,
        { radiusX: 50, radiusY: 25, strokeWidth: 0, ...attrs },
        parent
      ),
    star: (id: string, attrs: Attrs = {}, parent = 'mainLayer') =>
      render(
        'star',
        id,
        {
          numPoints: 5,
          outerRadius: 50,
          innerRadius: 20,
          strokeWidth: 0,
          ...attrs,
        },
        parent
      ),
    regularPolygon: (id: string, attrs: Attrs = {}, parent = 'mainLayer') =>
      render(
        'regular-polygon',
        id,
        { sides: 6, radius: 50, strokeWidth: 0, ...attrs },
        parent
      ),
    polygon: (id: string, attrs: Attrs = {}, parent = 'mainLayer') =>
      render(
        'polygon',
        id,
        {
          width: 100,
          height: 80,
          strokeWidth: 0,
          points: [
            { x: 0, y: 80 },
            { x: 50, y: 0 },
            { x: 100, y: 80 },
          ],
          ...attrs,
        },
        parent
      ),
    image: (id: string, attrs: Attrs = {}, parent = 'mainLayer') =>
      media(
        'image',
        id,
        {
          width: 200,
          height: 100,
          uncroppedImage: { width: 400, height: 200 },
          ...attrs,
        },
        parent
      ),
    video: (id: string, attrs: Attrs = {}, parent = 'mainLayer') =>
      media('video', id, { width: 160, height: 90, ...attrs }, parent),
    stroke: (id: string, attrs: Attrs = {}, parent = 'mainLayer') =>
      track(
        attach(
          handler(new WeaveStrokeNode()).onRender(
            props(id, 'stroke', {
              width: 200,
              height: 60,
              stroke: '#000000ff',
              strokeWidth: 24,
              strokeElements: [
                { x: 0, y: 0, pressure: 0.5 },
                { x: 100, y: 30, pressure: 0.5 },
                { x: 200, y: 60, pressure: 0.5 },
              ],
              ...attrs,
            })
          ) as Konva.Shape,
          'stroke',
          parent
        )
      ),
  };

  const node = (id: string) => stage.findOne(`#${id}`) as Konva.Node;

  return {
    handlers,
    weave: weave as unknown as Weave,
    stage,
    layer,
    store,
    doc,
    add,
    node,
    locks,
    busy,
    select: (...ids: string[]) => {
      // a selected frame is represented by its selection area
      const nodes = ids.map(
        (id) => stage.findOne(`#${id}-selection-area`) ?? node(id)
      );
      selected.splice(0, selected.length, ...nodes);
      return selected;
    },
    // the box of the node's shape on screen
    box: (id: string) => {
      const points = node(id).getSnapPoints();
      const xs = points.map((point) => point.x);
      const ys = points.map((point) => point.y);
      const x = Math.min(...xs);
      const y = Math.min(...ys);
      return {
        x,
        y,
        width: Math.max(...xs) - x,
        height: Math.max(...ys) - y,
      };
    },
    stored: (id: string) => propsOf(id).toJSON(),
    propsOf,
  };
}
