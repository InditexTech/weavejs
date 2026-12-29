// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as Y from 'yjs';
import Konva from 'konva';
import { type Weave } from '@/weave';
import { WeaveStateManager } from '@/managers/state';
import { WeaveStateManipulation } from '@/state.manipulation';
import { WEAVE_NODE_POSITION, type WeaveStateElement } from '@inditextech/weave-types';

// ─── Helpers ────────────────────────────────────────────────────────────────

function makeMockWeave(doc: Y.Doc) {
  const logger = {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  };
  const mainLayerNode = { id: 'mainLayer' };
  return {
    getChildLogger: vi.fn().mockReturnValue(logger),
    getStore: vi.fn().mockReturnValue({
      getDocument: vi.fn().mockReturnValue(doc),
      getUser: vi.fn().mockReturnValue({ id: 'user-1' }),
    }),
    emitEvent: vi.fn(),
    getMainLayer: vi.fn().mockReturnValue(mainLayerNode),
    _logger: logger,
    _mainLayerNode: mainLayerNode,
  };
}

// Populate doc.getMap('weave') with key/type/props.children structure
function buildYjsRoot(doc: Y.Doc): void {
  const root = doc.getMap<unknown>('weave');
  const propsMap = new Y.Map<unknown>();
  propsMap.set('children', new Y.Array<unknown>());
  root.set('key', 'root');
  root.set('type', 'root');
  root.set('props', propsMap);
}

// Add a node as a direct child of root
function addChildToRoot(doc: Y.Doc, node: WeaveStateElement): Y.Map<unknown> {
  const root = doc.getMap<unknown>('weave');
  const { element } = WeaveStateManipulation.mapNodeToYjs(node);
  root.get('props').get('children').push([element]);
  return element as unknown as Y.Map<unknown>;
}

// ─── Tests ──────────────────────────────────────────────────────────────────

describe('WeaveStateManager', () => {
  let doc: Y.Doc;
  let mockWeave: ReturnType<typeof makeMockWeave>;
  let manager: WeaveStateManager;

  beforeEach(() => {
    doc = new Y.Doc();
    mockWeave = makeMockWeave(doc);
    manager = new WeaveStateManager(mockWeave as unknown as Weave);
  });

  // ─── Suite 1: constructor ────────────────────────────────────────────────

  describe('constructor', () => {
    it('calls getChildLogger with "state-manager"', () => {
      expect(mockWeave.getChildLogger).toHaveBeenCalledWith('state-manager');
    });

    it('logs debug "State manager created"', () => {
      expect(mockWeave._logger.debug).toHaveBeenCalledWith('State manager created');
    });
  });

  // ─── Suite 2: syncMetadata / updateYjsMapFromObject ──────────────────────

  describe('syncMetadata / updateYjsMapFromObject', () => {
    it('sets new keys from metadata into the Yjs weaveMetadata map', () => {
      manager.syncMetadata({ name: 'test', version: 1 });
      const meta = doc.getMap<unknown>('weaveMetadata');
      expect(meta.get('name')).toBe('test');
      expect(meta.get('version')).toBe(1);
    });

    it('deletes keys that are absent from the new metadata', () => {
      const meta = doc.getMap<unknown>('weaveMetadata');
      meta.set('oldKey', 'oldValue');
      manager.syncMetadata({ name: 'new' });
      expect(meta.has('oldKey')).toBe(false);
      expect(meta.get('name')).toBe('new');
    });

    it('skips the "children" key', () => {
      manager.syncMetadata({ children: ['a', 'b'], title: 'x' } as unknown as Parameters<typeof manager.syncMetadata>[0]);
      const meta = doc.getMap<unknown>('weaveMetadata');
      expect(meta.has('children')).toBe(false);
      expect(meta.get('title')).toBe('x');
    });

    it('converts array values via mapValueToYjs (stores Y.Array)', () => {
      manager.syncMetadata({ tags: ['a', 'b'] });
      const meta = doc.getMap<unknown>('weaveMetadata');
      expect(meta.get('tags')).toBeInstanceOf(Y.Array);
    });

    it('creates a new nested Y.Map for object values when none exists', () => {
      manager.syncMetadata({ settings: { color: 'red' } });
      const meta = doc.getMap<unknown>('weaveMetadata');
      const settings = meta.get('settings');
      expect(settings).toBeInstanceOf(Y.Map);
      expect(settings.get('color')).toBe('red');
    });

    it('updates an existing nested Y.Map in place for object values', () => {
      const meta = doc.getMap<unknown>('weaveMetadata');
      const existing = new Y.Map<unknown>();
      existing.set('color', 'blue');
      meta.set('settings', existing);

      manager.syncMetadata({ settings: { color: 'red' } });
      expect(meta.get('settings')).toBe(existing); // same Y.Map instance
      expect(existing.get('color')).toBe('red');
    });

    it('sets a changed primitive value', () => {
      const meta = doc.getMap<unknown>('weaveMetadata');
      meta.set('count', 1);
      manager.syncMetadata({ count: 2 });
      expect(meta.get('count')).toBe(2);
    });

    it('skips set when primitive value is already equal', () => {
      const meta = doc.getMap<unknown>('weaveMetadata');
      meta.set('count', 42);
      const setSpy = vi.spyOn(meta, 'set');
      manager.syncMetadata({ count: 42 });
      expect(setSpy).not.toHaveBeenCalledWith('count', 42);
    });
  });

  // ─── Suite 3: getInstanceRecursive ──────────────────────────────────────

  describe('getInstanceRecursive', () => {
    function makeNode(id: string, nodeType?: string, parent?: object) {
      return {
        getAttrs: () => ({ id, nodeType }),
        getParent: () => parent ?? null,
      } as unknown as Konva.Node;
    }

    it('returns the node itself when no parent and id is not special', () => {
      const node = makeNode('rect1');
      expect(manager.getInstanceRecursive(node)).toBe(node);
    });

    it('returns getMainLayer() result when node id is "mainLayer"', () => {
      const node = makeNode('mainLayer');
      expect(manager.getInstanceRecursive(node)).toBe(mockWeave._mainLayerNode);
    });

    it('returns getMainLayer() result when node id is "stage"', () => {
      const node = makeNode('stage');
      expect(manager.getInstanceRecursive(node)).toBe(mockWeave._mainLayerNode);
    });

    it('does not recurse when parent nodeType is "stage" (excluded)', () => {
      const parent = makeNode('stageNode', 'stage');
      const child = makeNode('child1', 'rect', parent as unknown as object);
      expect(manager.getInstanceRecursive(child)).toBe(child);
    });

    it('does not recurse when parent nodeType is "layer" (excluded)', () => {
      const parent = makeNode('layerNode', 'layer');
      const child = makeNode('child2', 'rect', parent as unknown as object);
      expect(manager.getInstanceRecursive(child)).toBe(child);
    });

    it('does not recurse when parent nodeType is in filterNodes', () => {
      const parent = makeNode('frame1', 'frame');
      const child = makeNode('child3', 'rect', parent as unknown as object);
      expect(manager.getInstanceRecursive(child, ['frame'])).toBe(child);
    });

    it('does not recurse when parent has no nodeType', () => {
      const parent = makeNode('parentNoType');
      const child = makeNode('child4', 'rect', parent as unknown as object);
      expect(manager.getInstanceRecursive(child)).toBe(child);
    });

    it('recurses when parent nodeType is not excluded', () => {
      const grandparent = makeNode('gp');
      const parent = makeNode('group1', 'group', grandparent as unknown as object);
      const child = makeNode('child5', 'rect', parent as unknown as object);
      // Recurses with parent; grandparent has no nodeType → stops; returns parent
      expect(manager.getInstanceRecursive(child)).toBe(parent);
    });
  });

  // ─── Suite 4: findNodeById ───────────────────────────────────────────────

  describe('findNodeById', () => {
    const root: WeaveStateElement = {
      key: 'root',
      type: 'root',
      props: {
        children: [
          {
            key: 'child1',
            type: 'rect',
            props: {
              children: [{ key: 'grandchild1', type: 'circle', props: {} }],
            },
          },
          { key: 'child2', type: 'rect', props: {} },
        ],
      },
    };

    it('returns root immediately when key matches root', () => {
      const result = manager.findNodeById(root, 'root');
      expect(result.node).toBe(root);
      expect(result.parent).toBeNull();
    });

    it('returns direct child and correct parent', () => {
      const result = manager.findNodeById(root, 'child2');
      expect(result.node?.key).toBe('child2');
      expect(result.parent).toBe(root);
    });

    it('returns nested grandchild', () => {
      const result = manager.findNodeById(root, 'grandchild1');
      expect(result.node?.key).toBe('grandchild1');
    });

    it('returns null node when key not found', () => {
      const result = manager.findNodeById(root, 'missing');
      expect(result.node).toBeNull();
    });

    it('returns null when tree has no children', () => {
      const leaf: WeaveStateElement = { key: 'leaf', type: 'rect', props: {} };
      expect(manager.findNodeById(leaf, 'missing').node).toBeNull();
    });
  });

  // ─── Suite 5: findNodesByType ────────────────────────────────────────────

  describe('findNodesByType', () => {
    it('returns root when its type matches', () => {
      const tree: WeaveStateElement = { key: 'r', type: 'target', props: {} };
      const result = manager.findNodesByType(tree, 'target');
      expect(result).toHaveLength(1);
      expect(result[0]).toBe(tree);
    });

    it('finds matching children', () => {
      const tree: WeaveStateElement = {
        key: 'root', type: 'layer', props: {
          children: [
            { key: 'c1', type: 'target', props: {} },
            { key: 'c2', type: 'other', props: {} },
          ],
        },
      };
      const result = manager.findNodesByType(tree, 'target');
      expect(result).toHaveLength(1);
      expect(result[0].key).toBe('c1');
    });

    it('returns empty array when not found', () => {
      const tree: WeaveStateElement = {
        key: 'r', type: 'other', props: { children: [{ key: 'c', type: 'other', props: {} }] },
      };
      expect(manager.findNodesByType(tree, 'target')).toHaveLength(0);
    });

    it('returns empty array when no children', () => {
      const tree: WeaveStateElement = { key: 'r', type: 'other', props: {} };
      expect(manager.findNodesByType(tree, 'target')).toHaveLength(0);
    });
  });

  // ─── Suite 6: getContainerNodes ─────────────────────────────────────────

  describe('getContainerNodes', () => {
    it('returns tree immediately when it has containerId', () => {
      const tree: WeaveStateElement = { key: 'r', type: 'frame', props: { containerId: 'f1' } };
      const result = manager.getContainerNodes(tree);
      expect(result).toHaveLength(1);
      expect(result[0]).toBe(tree);
    });

    it('finds children with containerId', () => {
      const tree: WeaveStateElement = {
        key: 'root', type: 'layer', props: {
          children: [
            { key: 'c1', type: 'rect', props: { containerId: 'fr1' } },
            { key: 'c2', type: 'rect', props: {} },
          ],
        },
      };
      const result = manager.getContainerNodes(tree);
      expect(result).toHaveLength(1);
      expect(result[0].key).toBe('c1');
    });

    it('returns empty array when no nodes have containerId', () => {
      const tree: WeaveStateElement = {
        key: 'root', type: 'layer', props: {
          children: [{ key: 'c', type: 'rect', props: {} }],
        },
      };
      expect(manager.getContainerNodes(tree)).toHaveLength(0);
    });

    it('returns empty array when no children', () => {
      const tree: WeaveStateElement = { key: 'r', type: 'layer', props: {} };
      expect(manager.getContainerNodes(tree)).toHaveLength(0);
    });
  });

  // ─── Suite 7: getNode ────────────────────────────────────────────────────

  describe('getNode', () => {
    it('returns null result when root is empty', () => {
      const result = manager.getNode('any');
      expect(result).toEqual({ node: null, parent: null, index: -1 });
    });

    it('returns found node and metadata when key exists', () => {
      buildYjsRoot(doc);
      addChildToRoot(doc, { key: 'rect1', type: 'rect', props: {} });
      const result = manager.getNode('rect1');
      expect(result.node?.key).toBe('rect1');
    });

    it('returns null node when key not in tree', () => {
      buildYjsRoot(doc);
      expect(manager.getNode('missing').node).toBeNull();
    });
  });

  // ─── Suite 8: addNode ────────────────────────────────────────────────────

  describe('addNode', () => {
    it('warns and returns when root is empty', () => {
      manager.addNode({ key: 'r1', type: 'rect', props: {} });
      expect(mockWeave._logger.warn).toHaveBeenCalledWith(
        expect.objectContaining({ parentId: 'mainLayer' }),
        'State is empty, cannot add the node'
      );
    });

    it('warns when node key already exists', () => {
      buildYjsRoot(doc);
      addChildToRoot(doc, { key: 'mainLayer', type: 'layer', props: { children: [] } });
      manager.addNode({ key: 'mainLayer', type: 'layer', props: {} });
      expect(mockWeave._logger.warn).toHaveBeenCalledWith(
        expect.any(Object),
        'Node with key [mainLayer] already exists, cannot add it'
      );
    });

    it('warns when parent key not found', () => {
      buildYjsRoot(doc);
      manager.addNode({ key: 'rect1', type: 'rect', props: {} }, 'missingParent');
      expect(mockWeave._logger.warn).toHaveBeenCalledWith(
        expect.any(Object),
        "Parent container with key [missingParent] doesn't exists, cannot add it"
      );
    });

    it('warns when parent has no children array', () => {
      buildYjsRoot(doc);
      // Manually add a node with no 'children' key in props
      const noChildrenMap = new Y.Map<unknown>();
      const noChildrenProps = new Y.Map<unknown>();
      noChildrenMap.set('key', 'parentNoChildren');
      noChildrenMap.set('type', 'rect');
      noChildrenMap.set('props', noChildrenProps);
      doc.getMap<unknown>('weave').get('props').get('children').push([noChildrenMap]);

      manager.addNode({ key: 'child', type: 'rect', props: {} }, 'parentNoChildren');
      expect(mockWeave._logger.warn).toHaveBeenCalledWith(
        expect.any(Object),
        'Parent container with key [parentNoChildren] has no children array'
      );
    });

    it('appends node and sets zIndex when no index provided', () => {
      buildYjsRoot(doc);
      addChildToRoot(doc, { key: 'mainLayer', type: 'layer', props: { children: [] } });
      manager.addNode({ key: 'rect1', type: 'rect', props: { x: 10 } });
      const result = manager.getNode('rect1');
      expect(result.node?.key).toBe('rect1');
      expect(result.node?.props.zIndex).toBe(0);
    });

    it('inserts at given index and re-indexes all siblings', () => {
      buildYjsRoot(doc);
      addChildToRoot(doc, { key: 'mainLayer', type: 'layer', props: { children: [] } });
      manager.addNode({ key: 'r1', type: 'rect', props: {} });
      manager.addNode({ key: 'r2', type: 'rect', props: {} });
      manager.addNode({ key: 'r0', type: 'rect', props: {} }, 'mainLayer', 0);
      // After insert at 0, r0 is first → zIndex 0
      expect(manager.getNode('r0').node?.props.zIndex).toBe(0);
      // r1 and r2 are re-indexed
      expect(manager.getNode('r1').node?.props.zIndex).toBe(1);
    });

    it('emits onNodeAdded event on success', () => {
      buildYjsRoot(doc);
      addChildToRoot(doc, { key: 'mainLayer', type: 'layer', props: { children: [] } });
      const node = { key: 'rect1', type: 'rect', props: {} };
      manager.addNode(node);
      expect(mockWeave.emitEvent).toHaveBeenCalledWith('onNodeAdded', node);
    });
  });

  // ─── Suite 9: updateNode ─────────────────────────────────────────────────

  describe('updateNode', () => {
    it('warns and returns when root is empty', () => {
      manager.updateNode({ key: 'r1', type: 'rect', props: {} });
      expect(mockWeave._logger.warn).toHaveBeenCalledWith(
        expect.any(Object),
        'State is empty, cannot update the node'
      );
    });

    it('warns when node not found', () => {
      buildYjsRoot(doc);
      manager.updateNode({ key: 'missing', type: 'rect', props: {} });
      expect(mockWeave._logger.warn).toHaveBeenCalledWith(
        expect.any(Object),
        "Node with key [missing] doesn't exists, cannot update it"
      );
    });

    it('updates node props', () => {
      buildYjsRoot(doc);
      addChildToRoot(doc, { key: 'mainLayer', type: 'layer', props: { children: [] } });
      manager.addNode({ key: 'rect1', type: 'rect', props: { x: 0 } });
      manager.updateNode({ key: 'rect1', type: 'rect', props: { x: 99 } });
      expect(manager.getNode('rect1').node?.props.x).toBe(99);
    });

    it('never saves listening, and removes a saved one', () => {
      buildYjsRoot(doc);
      addChildToRoot(doc, {
        key: 'mainLayer',
        type: 'layer',
        props: { children: [] },
      });
      manager.addNode({
        key: 'rect1',
        type: 'rect',
        props: { x: 0, listening: false },
      });
      expect(manager.getNode('rect1').node?.props).not.toHaveProperty(
        'listening'
      );

      manager.updateNode({
        key: 'rect1',
        type: 'rect',
        props: { x: 1, listening: false, previousListening: true },
      });

      const saved = manager.getNode('rect1').node?.props;
      expect(saved?.x).toBe(1);
      expect(saved).not.toHaveProperty('listening');
      expect(saved).not.toHaveProperty('previousListening');
    });

    it('emits onNodeUpdated event on success', () => {
      buildYjsRoot(doc);
      addChildToRoot(doc, { key: 'mainLayer', type: 'layer', props: { children: [] } });
      manager.addNode({ key: 'rect1', type: 'rect', props: {} });
      const updated = { key: 'rect1', type: 'rect', props: { x: 5 } };
      manager.updateNode(updated);
      expect(mockWeave.emitEvent).toHaveBeenCalledWith('onNodeUpdated', updated);
    });

    it('propagates child prop updates when parent is updated with children (regression: group/frame serialize)', () => {
      buildYjsRoot(doc);
      addChildToRoot(doc, { key: 'mainLayer', type: 'layer', props: { children: [] } });
      // Add parent group with one child
      manager.addNode({
        key: 'group1',
        type: 'group',
        props: {
          x: 0,
          y: 0,
          children: [{ key: 'child1', type: 'rect', props: { x: 0, y: 0, width: 10 } }],
        },
      });
      manager.addNode({ key: 'child1', type: 'rect', props: { x: 0, y: 0, width: 10 } }, 'group1');

      // Update parent serialised with updated child — simulates group.serialize() output
      manager.updateNode({
        key: 'group1',
        type: 'group',
        props: {
          x: 5,
          y: 5,
          children: [{ key: 'child1', type: 'rect', props: { x: 42, y: 7, width: 10 } }],
        },
      });

      expect(manager.getNode('group1').node?.props.x).toBe(5);
      expect(manager.getNode('child1').node?.props.x).toBe(42);
      expect(manager.getNode('child1').node?.props.y).toBe(7);
    });

    it('propagates grandchild prop updates via recursive updateNode', () => {
      buildYjsRoot(doc);
      addChildToRoot(doc, { key: 'mainLayer', type: 'layer', props: { children: [] } });
      // frame → group → rect hierarchy
      manager.addNode({ key: 'frame1', type: 'frame', props: { x: 0, children: [] } });
      manager.addNode({ key: 'group1', type: 'group', props: { x: 0, children: [] } }, 'frame1');
      manager.addNode({ key: 'rect1', type: 'rect', props: { x: 0 } }, 'group1');

      manager.updateNode({
        key: 'frame1',
        type: 'frame',
        props: {
          x: 1,
          children: [
            {
              key: 'group1',
              type: 'group',
              props: {
                x: 2,
                children: [{ key: 'rect1', type: 'rect', props: { x: 99 } }],
              },
            },
          ],
        },
      });

      expect(manager.getNode('frame1').node?.props.x).toBe(1);
      expect(manager.getNode('group1').node?.props.x).toBe(2);
      expect(manager.getNode('rect1').node?.props.x).toBe(99);
    });
  });

  // ─── Suite 10: updateNodes ───────────────────────────────────────────────

  describe('updateNodes', () => {
    it('calls updateNode for each node', () => {
      buildYjsRoot(doc);
      addChildToRoot(doc, { key: 'mainLayer', type: 'layer', props: { children: [] } });
      manager.addNode({ key: 'r1', type: 'rect', props: { x: 0 } });
      manager.addNode({ key: 'r2', type: 'rect', props: { x: 0 } });
      manager.updateNodes([
        { key: 'r1', type: 'rect', props: { x: 10 } },
        { key: 'r2', type: 'rect', props: { x: 20 } },
      ]);
      expect(manager.getNode('r1').node?.props.x).toBe(10);
      expect(manager.getNode('r2').node?.props.x).toBe(20);
    });

    it('does nothing for empty array', () => {
      manager.updateNodes([]);
      expect(mockWeave.emitEvent).not.toHaveBeenCalled();
    });
  });

  describe('updateNodePosition', () => {
    let element: Y.Map<unknown>;

    const written = () => {
      const keys: string[] = [];
      (element.get('props') as Y.Map<unknown>).observe((event) => {
        keys.push(...event.keysChanged);
      });
      return keys;
    };

    beforeEach(() => {
      buildYjsRoot(doc);
      element = addChildToRoot(doc, {
        key: 'f1',
        type: 'frame',
        props: {
          x: 1,
          y: 2,
          fill: 'red',
          children: [
            { key: 'r1', type: 'rect', props: { x: 5, children: [] } },
          ],
        },
      });
    });

    it('writes only x and y and keeps every other prop', () => {
      const keys = written();

      manager.updateNodePosition('f1', { x: 10, y: 20 });

      expect(keys).toEqual(['x', 'y']);
      expect(manager.getNode('f1').node?.props).toMatchObject({
        x: 10,
        y: 20,
        fill: 'red',
      });
      expect(manager.getNode('r1').node?.props.x).toBe(5);
    });

    it('leaves a coordinate that does not change unwritten', () => {
      const keys = written();

      manager.updateNodePosition('f1', { x: 10, y: 2 });

      expect(keys).toEqual(['x']);
    });

    it('emits one update event with the node as stored', () => {
      manager.updateNodePosition('f1', { x: 10, y: 20 });

      expect(mockWeave.emitEvent).toHaveBeenCalledTimes(1);
      expect(mockWeave.emitEvent).toHaveBeenCalledWith(
        'onNodeUpdated',
        expect.objectContaining({
          key: 'f1',
          type: 'frame',
          props: expect.objectContaining({ x: 10, y: 20, fill: 'red' }),
        })
      );
    });

    it('does nothing for a node that is not in the document', () => {
      manager.updateNodePosition('missing', { x: 10, y: 20 });

      expect(mockWeave.emitEvent).not.toHaveBeenCalled();
      expect(mockWeave._logger.warn).toHaveBeenCalled();
    });
  });

  // ─── Suite 11: stateTransactional ───────────────────────────────────────

  describe('stateTransactional', () => {
    it('calls doc.transact with provided origin', () => {
      const transactSpy = vi.spyOn(doc, 'transact');
      manager.stateTransactional(() => {}, 'my-origin');
      expect(transactSpy).toHaveBeenCalledWith(expect.any(Function), 'my-origin');
    });

    it('uses user.id as origin when no origin provided', () => {
      const transactSpy = vi.spyOn(doc, 'transact');
      manager.stateTransactional(() => {});
      expect(transactSpy).toHaveBeenCalledWith(expect.any(Function), 'user-1');
    });

    it('executes the callback', () => {
      let called = false;
      manager.stateTransactional(() => { called = true; });
      expect(called).toBe(true);
    });
  });

  // ─── Suite 12: removeNode ────────────────────────────────────────────────

  describe('removeNode', () => {
    it('warns when root is empty', () => {
      manager.removeNode({ key: 'r1', type: 'rect', props: {} });
      expect(mockWeave._logger.warn).toHaveBeenCalledWith(
        expect.any(Object),
        'State is empty, cannot remove the node'
      );
    });

    it('warns when node not found', () => {
      buildYjsRoot(doc);
      manager.removeNode({ key: 'missing', type: 'rect', props: {} });
      expect(mockWeave._logger.warn).toHaveBeenCalledWith(
        expect.any(Object),
        "Node with key [missing] doesn't exists, cannot remove it"
      );
    });

    it('warns when parentArray is null (root-level node match)', () => {
      buildYjsRoot(doc);
      // 'root' is the doc.getMap('weave') itself — parentArray is always null for it
      manager.removeNode({ key: 'root', type: 'root', props: {} });
      expect(mockWeave._logger.warn).toHaveBeenCalledWith(
        expect.any(Object),
        "Parent doesn't exists, cannot remove it"
      );
    });

    it('removes node and re-indexes siblings', () => {
      buildYjsRoot(doc);
      addChildToRoot(doc, { key: 'mainLayer', type: 'layer', props: { children: [] } });
      manager.addNode({ key: 'r1', type: 'rect', props: {} });
      manager.addNode({ key: 'r2', type: 'rect', props: {} });
      manager.removeNode({ key: 'r1', type: 'rect', props: {} });
      expect(manager.getNode('r1').node).toBeNull();
      // r2 is now the only child → re-indexed to 0
      expect(manager.getNode('r2').node?.props.zIndex).toBe(0);
    });

    it('emits onNodeRemoved event', () => {
      buildYjsRoot(doc);
      addChildToRoot(doc, { key: 'mainLayer', type: 'layer', props: { children: [] } });
      const node = { key: 'r1', type: 'rect', props: {} };
      manager.addNode(node);
      manager.removeNode(node);
      expect(mockWeave.emitEvent).toHaveBeenCalledWith('onNodeRemoved', node);
    });
  });

  // ─── Suite 13: zMoveNode ─────────────────────────────────────────────────

  describe('zMoveNode', () => {
    // Sets up root + mainLayer + three children: n0 (idx 0), n1 (idx 1), n2 (idx 2)
    function setupThreeChildren() {
      buildYjsRoot(doc);
      addChildToRoot(doc, { key: 'mainLayer', type: 'layer', props: { children: [] } });
      manager.addNode({ key: 'n0', type: 'rect', props: {} });
      manager.addNode({ key: 'n1', type: 'rect', props: {} });
      manager.addNode({ key: 'n2', type: 'rect', props: {} });
    }

    it('warns when root is empty', () => {
      manager.zMoveNode({ key: 'r1', type: 'rect', props: {} }, WEAVE_NODE_POSITION.UP);
      expect(mockWeave._logger.warn).toHaveBeenCalledWith(
        expect.any(Object),
        'State is empty, cannot move the node'
      );
    });

    it('warns when node not found', () => {
      buildYjsRoot(doc);
      manager.zMoveNode({ key: 'missing', type: 'rect', props: {} }, WEAVE_NODE_POSITION.UP);
      expect(mockWeave._logger.warn).toHaveBeenCalledWith(
        expect.any(Object),
        "Node with key [missing] doesn't exists, cannot update it"
      );
    });

    it('warns when parentArray is null', () => {
      buildYjsRoot(doc);
      manager.zMoveNode({ key: 'root', type: 'root', props: {} }, WEAVE_NODE_POSITION.UP);
      expect(mockWeave._logger.warn).toHaveBeenCalledWith(
        expect.any(Object),
        "Parent doesn't exists, cannot move it"
      );
    });

    it('warns when nodeIndex is -1 (mocked private method)', () => {
      buildYjsRoot(doc);
      const fakeNode = new Y.Map<unknown>();
      const fakeParentArray = new Y.Array<unknown>();
      vi.spyOn(
        manager as unknown as { findYjsNodeById: () => unknown },
        'findYjsNodeById'
      ).mockReturnValue({
        node: fakeNode,
        parentArray: fakeParentArray,
        index: -1,
      });
      manager.zMoveNode({ key: 'any', type: 'rect', props: {} }, WEAVE_NODE_POSITION.UP);
      expect(mockWeave._logger.warn).toHaveBeenCalledWith(
        expect.any(Object),
        "Element doesn't exists on parent, cannot move it"
      );
    });

    it('UP: moves node one position up when not at top', () => {
      setupThreeChildren();
      // n0 at index 0 → after UP: moves to index 1
      manager.zMoveNode({ key: 'n0', type: 'rect', props: {} }, WEAVE_NODE_POSITION.UP);
      expect(manager.getNode('n0').node?.props.zIndex).toBe(1);
    });

    it('UP: stays at top position when already at max index', () => {
      setupThreeChildren();
      // n2 at index 2 (top), childrenAmount=3 → insert at childrenAmount-1=2
      manager.zMoveNode({ key: 'n2', type: 'rect', props: {} }, WEAVE_NODE_POSITION.UP);
      expect(manager.getNode('n2').node?.props.zIndex).toBe(2);
    });

    it('DOWN: moves node one position down when not at bottom', () => {
      setupThreeChildren();
      // n2 at index 2 → after DOWN: moves to index 1
      manager.zMoveNode({ key: 'n2', type: 'rect', props: {} }, WEAVE_NODE_POSITION.DOWN);
      expect(manager.getNode('n2').node?.props.zIndex).toBe(1);
    });

    it('DOWN: stays at bottom when already at index 0', () => {
      setupThreeChildren();
      // n0 at index 0 → DOWN → insert at 0 → stays at 0
      manager.zMoveNode({ key: 'n0', type: 'rect', props: {} }, WEAVE_NODE_POSITION.DOWN);
      expect(manager.getNode('n0').node?.props.zIndex).toBe(0);
    });

    it('FRONT: moves node to the top', () => {
      setupThreeChildren();
      // n0 at index 0 → FRONT → insert at childrenAmount-1=2
      manager.zMoveNode({ key: 'n0', type: 'rect', props: {} }, WEAVE_NODE_POSITION.FRONT);
      expect(manager.getNode('n0').node?.props.zIndex).toBe(2);
    });

    it('BACK: moves node to the bottom', () => {
      setupThreeChildren();
      // n2 at index 2 → BACK → insert at 0
      manager.zMoveNode({ key: 'n2', type: 'rect', props: {} }, WEAVE_NODE_POSITION.BACK);
      expect(manager.getNode('n2').node?.props.zIndex).toBe(0);
    });
  });

  // ─── Suite 14: getElementsTree ───────────────────────────────────────────

  describe('getElementsTree', () => {
    it('returns empty array when mainLayer not found in root children', () => {
      buildYjsRoot(doc);
      addChildToRoot(doc, { key: 'otherLayer', type: 'layer', props: { children: [] } });
      expect(manager.getElementsTree()).toEqual([]);
    });

    it('returns empty array when mainLayer has no children', () => {
      buildYjsRoot(doc);
      // mapNodeToYjs with no children prop → no children array in Yjs
      addChildToRoot(doc, { key: 'mainLayer', type: 'layer', props: {} });
      expect(manager.getElementsTree()).toEqual([]);
    });

    it('returns mainLayer children', () => {
      buildYjsRoot(doc);
      addChildToRoot(doc, {
        key: 'mainLayer', type: 'layer', props: {
          children: [{ key: 'rect1', type: 'rect', props: {} }],
        },
      });
      const tree = manager.getElementsTree();
      expect(tree).toHaveLength(1);
      expect(tree[0].key).toBe('rect1');
    });
  });

  // ─── Suite 15: saves made at the same moment ─────────────────────────────

  describe('saves made at the same moment', () => {
    function sync(a: Y.Doc, b: Y.Doc): void {
      Y.applyUpdate(a, Y.encodeStateAsUpdate(b));
      Y.applyUpdate(b, Y.encodeStateAsUpdate(a));
    }

    // The client with the higher id wins a concurrent write of the same key,
    // so every case runs with each of the two winning
    function twoUsers(
      seed: (manager: WeaveStateManager) => void,
      ids: number[]
    ) {
      const first = new Y.Doc();
      first.clientID = ids[0];
      const second = new Y.Doc();
      second.clientID = ids[1];
      const firstManager = new WeaveStateManager(
        makeMockWeave(first) as unknown as Weave
      );
      const secondManager = new WeaveStateManager(
        makeMockWeave(second) as unknown as Weave
      );

      buildYjsRoot(first);
      addChildToRoot(first, {
        key: 'mainLayer',
        type: 'layer',
        props: { children: [] },
      });
      seed(firstManager);
      sync(first, second);

      return {
        first: { doc: first, manager: firstManager },
        second: { doc: second, manager: secondManager },
      };
    }

    const props = (manager: WeaveStateManager, key: string) =>
      manager.getNode(key).node?.props as Record<string, unknown>;

    function save(
      manager: WeaveStateManager,
      key: string,
      type: string,
      changes: Record<string, unknown>
    ): void {
      manager.updateNode({
        key,
        type,
        props: { ...props(manager, key), ...changes },
      });
    }

    describe.each([
      ['the first user wins', [2, 1]],
      ['the second user wins', [1, 2]],
    ])('when %s', (_, ids) => {
      it.each([
        ['points of a line', 'points', [0, 0, 10, 10], [0, 0, 99, 99]],
        [
          'blocks of a text',
          'blocks',
          [{ runs: [{ text: 'Hello' }] }],
          [{ runs: [{ text: 'Hello world' }] }],
        ],
        ['erasures of a stroke', 'erasures', [], [{ size: 8, points: [1, 1] }]],
      ])('keeps a move and new %s', (_name, key, before, after) => {
        const { first, second } = twoUsers((manager) => {
          manager.addNode({
            key: 'node1',
            type: 'node',
            props: { x: 0, [key]: before },
          });
        }, ids);

        save(first.manager, 'node1', 'node', { x: 5 });
        save(second.manager, 'node1', 'node', { [key]: after });
        sync(first.doc, second.doc);

        for (const { manager } of [first, second]) {
          expect(props(manager, 'node1').x).toBe(5);
          expect(props(manager, 'node1')[key]).toEqual(after);
        }
      });

      it('keeps the change of a node inside a moved container', () => {
        const { first, second } = twoUsers((manager) => {
          manager.addNode({
            key: 'frame1',
            type: 'frame',
            props: { x: 0, children: [] },
          });
          manager.addNode(
            {
              key: 'text1',
              type: 'text',
              props: { x: 1, blocks: [{ text: 'Hello' }] },
            },
            'frame1'
          );
        }, ids);

        save(first.manager, 'frame1', 'frame', { x: 5 });
        save(second.manager, 'text1', 'text', {
          blocks: [{ text: 'Hello world' }],
        });
        sync(first.doc, second.doc);

        for (const { manager } of [first, second]) {
          expect(props(manager, 'frame1').x).toBe(5);
          expect(props(manager, 'text1').blocks).toEqual([
            { text: 'Hello world' },
          ]);
        }
      });

      it('keeps the change of a list while other metadata is saved', () => {
        const { first, second } = twoUsers((manager) => {
          manager.syncMetadata({
            title: 'old',
            guides: { mainLayer: [{ value: 1 }] },
          });
        }, ids);
        const metadata = (doc: Y.Doc) => doc.getMap('weaveMetadata').toJSON();

        first.manager.syncMetadata({ ...metadata(first.doc), title: 'new' });
        second.manager.syncMetadata({
          ...metadata(second.doc),
          guides: { mainLayer: [{ value: 1 }, { value: 2 }] },
        });
        sync(first.doc, second.doc);

        for (const { doc } of [first, second]) {
          expect(metadata(doc)).toEqual({
            title: 'new',
            guides: { mainLayer: [{ value: 1 }, { value: 2 }] },
          });
        }
      });
    });

    it.each([
      ['one point of a line', [0, 0, 10, 10], [0, 0, 10, 11]],
      [
        'a value nested in a list',
        [{ runs: [{ text: 'a', bold: false }] }],
        [{ runs: [{ text: 'a', bold: true }] }],
      ],
      ['a removed item', [1, 2, 3], [1, 2]],
    ])('saves %s that changed', (_name, before, after) => {
      const { first, second } = twoUsers(
        (manager) => {
          manager.addNode({
            key: 'node1',
            type: 'node',
            props: { value: before },
          });
        },
        [1, 2]
      );

      save(first.manager, 'node1', 'node', { value: after });
      sync(first.doc, second.doc);

      expect(props(second.manager, 'node1').value).toEqual(after);
    });

    it('sends nothing when a node is saved without changes', () => {
      const { first } = twoUsers(
        (manager) => {
          manager.addNode({
            key: 'node1',
            type: 'node',
            props: {
              x: 0,
              points: [0, 0, 1, 1],
              blocks: [{ runs: [{ text: 'a' }] }],
            },
          });
        },
        [1, 2]
      );
      const onUpdate = vi.fn();
      first.doc.on('update', onUpdate);

      save(first.manager, 'node1', 'node', {});

      expect(onUpdate).not.toHaveBeenCalled();
    });
  });
});
