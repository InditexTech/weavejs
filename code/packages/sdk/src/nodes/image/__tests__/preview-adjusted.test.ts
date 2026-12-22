// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment jsdom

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
import type { WeaveElementInstance } from '@inditextech/weave-types';
import { WeaveImageNode } from '../image';
import { augmentKonvaNodeClass } from '../../node';
import { WEAVE_IMAGE_ADJUSTMENTS_NEUTRAL } from '../adjustments/constants';
import type { WeaveImageAdjustments } from '../adjustments/types';
import { SELECTION_TOOL_ACTION_NAME } from '@/actions/selection-tool/constants';

vi.mock('@/weave', () => ({ Weave: class MockWeave {} }));

const URL_ADJUSTED = 'https://example.com/adjusted.jpg';
const URL_ORIGINAL = 'https://example.com/original.jpg';
const URL_NEW = 'https://example.com/new.jpg';

const adjustments: WeaveImageAdjustments = {
  ...WEAVE_IMAGE_ADJUSTMENTS_NEUTRAL,
  brightness: 12,
};

type FakeElement = {
  src: string;
  crossOrigin: string;
  width: number;
  height: number;
  onload: (() => void) | null;
  onerror: (() => void) | null;
};

type Reply = { ok: boolean; bitmap?: ImageBitmap };

type NodePrivate = {
  bitmapWorker: {
    request: (url: string, message: Record<string, unknown>) => Promise<Reply>;
    post: (url: string, message: Record<string, unknown>) => void;
  };
  imagePreview: {
    has: (id: string) => boolean;
    get: (id: string) => ImageBitmap | undefined;
  };
  setErrorState: (id: string, image?: Konva.Group) => void;
};

const flush = async () => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};

let elements: FakeElement[];

function setup(
  options: {
    serverSide?: boolean;
    cache?: boolean;
    props?: Record<string, unknown>;
    selected?: boolean;
  } = {}
) {
  const stage = new Konva.Stage({
    container: document.createElement('div'),
    width: 300,
    height: 200,
  });
  const layer = new Konva.Layer();
  stage.add(layer);

  const listeners: Record<string, Array<(payload?: unknown) => void>> = {};
  let selected = options.selected ?? true;
  const holder: { group?: Konva.Group } = {};

  const instance = {
    getStage: () => stage,
    getUtilityLayer: () => undefined,
    getPlugin: (key: string) =>
      key === 'nodesSelection'
        ? {
            getSelectedNodes: () =>
              selected && holder.group ? [holder.group] : [],
            isSelecting: () => true,
            getTransformer: () => ({
              show: vi.fn(),
              hide: vi.fn(),
              forceUpdate: vi.fn(),
              nodes: () => [],
            }),
            getHoverTransformer: () => ({
              forceUpdate: vi.fn(),
              nodes: vi.fn(),
              moveToTop: vi.fn(),
            }),
            getSelectorConfig: () => ({}),
            setSelectedNodes: vi.fn(),
            isDragging: () => false,
            isTransforming: () => false,
            isAreaSelecting: () => false,
          }
        : undefined,
    getEventsController: () => ({ signal: undefined }),
    addEventListener: (event: string, callback: () => void) => {
      (listeners[event] ??= []).push(callback);
    },
    removeEventListener: (event: string, callback: () => void) => {
      listeners[event] = (listeners[event] ?? []).filter((c) => c !== callback);
    },
    emitEvent: vi.fn(),
    loadAsyncElement: vi.fn(),
    resolveAsyncElement: vi.fn(),
    isServerSide: () => options.serverSide ?? false,
    getNodeHandler: () => undefined,
    getActiveAction: () => SELECTION_TOOL_ACTION_NAME,
    getConfiguration: () => ({ behaviors: { axisLockThreshold: 5 } }),
    logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  };

  const node = new WeaveImageNode({
    config: options.cache
      ? { performance: { cache: { enabled: true, pixelRatio: 1 } } }
      : {},
  });
  Object.assign(node as unknown as Record<string, unknown>, {
    instance,
    logger: instance.logger,
  });

  const internals = node as unknown as NodePrivate;
  const requests: Array<{ url: string; message: Record<string, unknown> }> = [];
  const posts: Array<{ url: string; message: Record<string, unknown> }> = [];
  internals.bitmapWorker.request = vi.fn(async (url, message) => {
    requests.push({ url, message });
    return message.type === 'preview-adjust'
      ? {
          ok: true,
          bitmap: {
            width: 10,
            height: 10,
            close: vi.fn(),
          } as unknown as ImageBitmap,
        }
      : { ok: true };
  });
  internals.bitmapWorker.post = vi.fn((url, message) => {
    posts.push({ url, message });
  });

  const props = {
    id: 'img',
    nodeType: 'image',
    x: 0,
    y: 0,
    width: 200,
    height: 150,
    imageURL: URL_ADJUSTED,
    ...options.props,
  };

  const group = node.onRender(props) as Konva.Group;
  holder.group = group;
  layer.add(group);
  // the image loads
  elements[0].onload?.();

  return {
    node,
    internals,
    group,
    layer,
    props,
    requests,
    posts,
    instance,
    select: (value: boolean) => {
      selected = value;
      for (const callback of listeners['onNodesChange'] ?? []) callback([]);
    },
    adjustRequests: () =>
      requests.filter((r) => r.message.type === 'preview-adjust'),
  };
}

beforeAll(() => {
  augmentKonvaNodeClass();
});

beforeEach(() => {
  elements = [];
  // the bitmaps of these tests are not real images: nothing is drawn
  vi.spyOn(Konva.Layer.prototype, 'batchDraw').mockImplementation(function (
    this: Konva.Layer
  ) {
    return this;
  });
  vi.spyOn(Konva.Util, 'createImageElement').mockImplementation(() => {
    const element: FakeElement = {
      src: '',
      crossOrigin: '',
      width: 200,
      height: 150,
      onload: null,
      onerror: null,
    };
    elements.push(element);
    return element as unknown as HTMLImageElement;
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('WeaveImageNode.previewAdjustments', () => {
  describe('the preview', () => {
    it('is computed from the image the node points to when it has no original', async () => {
      const { node, group, internals, requests } = setup();

      node.previewAdjustments(group, adjustments);
      await flush();

      expect(requests.map((r) => r.url)).toEqual([URL_ADJUSTED, URL_ADJUSTED]);
      expect(requests[1].message.adjustments).toMatchObject({ brightness: 12 });
      expect(internals.imagePreview.has('img')).toBe(true);
      expect(internals.imagePreview.get('img')).toBeDefined();
    });

    it('is computed from the original, so previews do not stack', async () => {
      const { node, group, requests } = setup({
        props: {
          originalImageURL: URL_ORIGINAL,
          originalImageId: 'o',
          adjustments,
        },
      });

      node.previewAdjustments(group, { ...adjustments, contrast: 30 });
      await flush();

      expect(requests.every((r) => r.url === URL_ORIGINAL)).toBe(true);
      expect(requests.at(-1)?.message.adjustments).toMatchObject({
        brightness: 12,
        contrast: 30,
      });
    });

    it('is computed from a relative URL made absolute', async () => {
      const { node, group, requests } = setup({
        props: { imageURL: '/api/images/7' },
      });

      node.previewAdjustments(group, adjustments);
      await flush();

      expect(requests[0].url).toBe('http://localhost:3000/api/images/7');
    });

    it('is replaced by the newest values', async () => {
      const { node, group, adjustRequests } = setup();

      for (let brightness = 1; brightness <= 10; brightness++) {
        node.previewAdjustments(group, { ...adjustments, brightness });
      }
      await flush();

      expect(adjustRequests().length).toBeLessThanOrEqual(2);
      expect(adjustRequests().at(-1)?.message.adjustments).toMatchObject({
        brightness: 10,
      });
    });

    it('does not change the node: not its state, nor its attributes', async () => {
      const { node, group } = setup();
      const before = JSON.stringify(group.getAttrs());

      node.previewAdjustments(group, adjustments);
      await flush();

      expect(JSON.stringify(group.getAttrs())).toBe(before);
      const state = node.serialize(group as unknown as WeaveElementInstance);
      expect('adjustments' in state.props).toBe(false);
    });

    it('is removed with null', async () => {
      const { node, group, internals, posts } = setup();
      node.previewAdjustments(group, adjustments);
      await flush();

      node.previewAdjustments(group, null);

      expect(internals.imagePreview.has('img')).toBe(false);
      expect(posts.map((p) => p.message.type)).toEqual(['preview-close']);
    });

    it('does nothing for a node without an image', async () => {
      const { node, group, requests } = setup();
      group.setAttrs({ imageURL: '' });

      node.previewAdjustments(group, adjustments);
      await flush();

      expect(requests).toHaveLength(0);
    });

    it('rejects an element that is not an image node', () => {
      const { node } = setup();
      const other = new Konva.Group({ id: 'x', nodeType: 'rectangle' });

      expect(() => node.previewAdjustments(other, adjustments)).toThrow(
        expect.objectContaining({ cause: 'InvalidImageNode' })
      );
    });

    it('rejects a tint that is not a colour', () => {
      const { node, group } = setup();

      expect(() =>
        node.previewAdjustments(group, {
          ...adjustments,
          recolor: { type: 'tint', color: 'blue' },
        })
      ).toThrow(RangeError);
    });
  });

  describe('on the server', () => {
    it('does nothing and does not throw', async () => {
      const { node, group, requests, internals } = setup({ serverSide: true });

      expect(() => node.previewAdjustments(group, adjustments)).not.toThrow();
      expect(() => node.previewAdjustments(group, null)).not.toThrow();
      await flush();

      expect(requests).toHaveLength(0);
      expect(internals.imagePreview.has('img')).toBe(false);
    });
  });

  describe('lifetime', () => {
    it('ends when the node is removed', async () => {
      const { node, group, internals } = setup();
      node.previewAdjustments(group, adjustments);
      await flush();

      node.onDestroy(group as unknown as WeaveElementInstance);

      expect(internals.imagePreview.has('img')).toBe(false);
    });

    it('ends when the node is deselected', async () => {
      const { node, group, internals, select } = setup();
      node.previewAdjustments(group, adjustments);
      await flush();

      select(false);

      expect(internals.imagePreview.has('img')).toBe(false);
    });

    it('stays while the node is selected', async () => {
      const { node, group, internals, select } = setup();
      node.previewAdjustments(group, adjustments);
      await flush();

      select(true);

      expect(internals.imagePreview.has('img')).toBe(true);
    });

    it('ends once the image that replaces the file has loaded, and not before', async () => {
      const { node, group, internals, props } = setup();
      node.previewAdjustments(group, adjustments);
      await flush();

      node.onUpdate(group as unknown as WeaveElementInstance, {
        ...props,
        imageURL: URL_NEW,
      });
      // the new file is loading: the preview is still what is shown
      expect(internals.imagePreview.has('img')).toBe(true);

      elements.at(-1)?.onload?.();

      expect(internals.imagePreview.has('img')).toBe(false);
    });

    it('ends when the image that replaces the file fails to load', async () => {
      const { node, group, internals, props } = setup();
      node.previewAdjustments(group, adjustments);
      await flush();
      node.onUpdate(group as unknown as WeaveElementInstance, {
        ...props,
        imageURL: URL_NEW,
      });

      internals.setErrorState('img', group);

      expect(internals.imagePreview.has('img')).toBe(false);
    });

    it('waits for the new image when it is removed while the image is replaced', async () => {
      const { node, group, internals, props } = setup();
      node.previewAdjustments(group, adjustments);
      await flush();
      node.onUpdate(group as unknown as WeaveElementInstance, {
        ...props,
        imageURL: URL_NEW,
      });

      // the app updates the node and then removes the preview
      node.previewAdjustments(group, null);
      expect(internals.imagePreview.has('img')).toBe(true);

      elements.at(-1)?.onload?.();

      expect(internals.imagePreview.has('img')).toBe(false);
    });

    it('stays when the node moves, resizes or is updated with the same file', async () => {
      const { node, group, internals, props } = setup();
      node.previewAdjustments(group, adjustments);
      await flush();

      node.onUpdate(group as unknown as WeaveElementInstance, {
        ...props,
        x: 50,
        width: 300,
      });

      expect(internals.imagePreview.has('img')).toBe(true);
    });

    it('keeps a preview that gets new values while the new image loads', async () => {
      const { node, group, internals, props } = setup();
      node.previewAdjustments(group, adjustments);
      await flush();

      node.onUpdate(group as unknown as WeaveElementInstance, {
        ...props,
        imageURL: URL_NEW,
      });
      node.previewAdjustments(group, adjustments);
      await flush();
      elements.at(-1)?.onload?.();

      // new values arrived after the swap began: they are the ones that stay
      expect(internals.imagePreview.has('img')).toBe(true);
    });
  });

  describe('with the node cache', () => {
    beforeEach(() => {
      // a cache needs a real canvas
      vi.spyOn(Konva.Node.prototype, 'cache').mockImplementation(function (
        this: Konva.Node
      ) {
        return this;
      });
    });

    it('clears the cache, does not make one while previewing, and makes it again after', async () => {
      const { node, group, internals } = setup({ cache: true });
      const clearCache = vi.spyOn(group, 'clearCache');
      const cache = vi.spyOn(group, 'cache').mockImplementation(() => group);

      node.previewAdjustments(group, adjustments);
      await flush();
      expect(clearCache).toHaveBeenCalled();

      cache.mockClear();
      node.cacheNode(group as unknown as WeaveElementInstance);
      expect(cache).not.toHaveBeenCalled();

      node.previewAdjustments(group, null);
      expect(internals.imagePreview.has('img')).toBe(false);
      expect(cache).toHaveBeenCalled();
    });

    it('makes the cache of other nodes as always', async () => {
      const { node, group } = setup({ cache: true });
      const other = new Konva.Group({ id: 'other', nodeType: 'image' });
      const cache = vi.spyOn(other, 'cache').mockImplementation(() => other);
      node.previewAdjustments(group, adjustments);
      await flush();

      node.cacheNode(other as unknown as WeaveElementInstance);

      expect(cache).toHaveBeenCalled();
    });
  });

  describe('an image that was never adjusted', () => {
    it('does no preview work, and has none of the new props in its state', async () => {
      const { node, group, requests, posts } = setup();

      node.onUpdate(group as unknown as WeaveElementInstance, {
        ...group.getAttrs(),
        x: 30,
      });
      const state = node.serialize(group as unknown as WeaveElementInstance);
      node.onDestroy(group as unknown as WeaveElementInstance);
      await flush();

      expect(requests).toHaveLength(0);
      expect(posts).toHaveLength(0);
      expect('adjustments' in state.props).toBe(false);
      expect('originalImageId' in state.props).toBe(false);
      expect('originalImageURL' in state.props).toBe(false);
    });
  });
});
