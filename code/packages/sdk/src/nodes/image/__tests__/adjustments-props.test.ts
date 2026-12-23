// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment jsdom

import { beforeAll, describe, expect, it, vi } from 'vitest';
import Konva from 'konva';
import type { WeaveElementInstance } from '@inditextech/weave-types';
import { WeaveImageNode } from '../image';
import { augmentKonvaNodeClass } from '../../node';
import type { WeaveImageAdjustments } from '../adjustments/types';
import { WEAVE_IMAGE_ADJUSTMENTS_NEUTRAL } from '../adjustments/constants';

vi.mock('@/weave', () => ({ Weave: class MockWeave {} }));

const adjustments: WeaveImageAdjustments = {
  ...WEAVE_IMAGE_ADJUSTMENTS_NEUTRAL,
  brightness: 12,
  temperature: 5200,
  recolor: { type: 'tint', color: '#27466e' },
};

const baseProps = () => {
  const base = WeaveImageNode.defaultState('img');
  return {
    ...base.props,
    imageURL: 'https://example.com/a.jpg',
    imageInfo: { width: 200, height: 100 },
    uncroppedImage: { width: 200, height: 100 },
  };
};

const adjustedProps = () => ({
  ...baseProps(),
  imageURL: 'https://example.com/adjusted.jpg',
  adjustments,
  originalImageId: 'original-id',
  originalImageURL: 'https://example.com/a.jpg',
});

function setup(props: Record<string, unknown>) {
  const node = new WeaveImageNode({ config: {} });
  const instance = {
    getStage: vi.fn(() => ({ findOne: vi.fn(() => null) })),
    updateNode: vi.fn(),
    stateTransactional: vi.fn((fn: () => void) => fn()),
  };
  Object.assign(node as unknown as Record<string, unknown>, { instance });
  (node as unknown as { imageState: Record<string, unknown> }).imageState = {
    img: { status: 'loaded', loaded: true, error: false },
  };

  const group = new Konva.Group({ ...props, id: 'img', nodeType: 'image' });
  const internal = new Konva.Image({
    id: 'img-image',
    image: undefined,
    width: 200,
    height: 100,
  } as Konva.ImageConfig);
  group.add(internal);

  return { node, instance, group, internal };
}

const serialize = (node: WeaveImageNode, group: Konva.Group) =>
  node.serialize(group as unknown as WeaveElementInstance);

beforeAll(() => {
  augmentKonvaNodeClass();
});

describe('image adjustments props', () => {
  describe('state helpers', () => {
    it('carry the props when they are defined', () => {
      const props = adjustedProps();
      const added = WeaveImageNode.addNodeState(
        WeaveImageNode.defaultState('img'),
        props
      );
      expect(added.props.adjustments).toEqual(adjustments);
      expect(added.props.originalImageId).toBe('original-id');
      expect(added.props.originalImageURL).toBe('https://example.com/a.jpg');

      const updated = WeaveImageNode.updateNodeState(
        WeaveImageNode.defaultState('img'),
        props
      );
      expect(updated.props.adjustments).toEqual(adjustments);
      expect(updated.props.originalImageId).toBe('original-id');
      expect(updated.props.originalImageURL).toBe('https://example.com/a.jpg');
    });

    it('do not add them when they are not defined', () => {
      const props = baseProps();
      for (const state of [
        WeaveImageNode.addNodeState(WeaveImageNode.defaultState('img'), props),
        WeaveImageNode.updateNodeState(
          WeaveImageNode.defaultState('img'),
          props
        ),
      ]) {
        expect('adjustments' in state.props).toBe(false);
        expect('originalImageId' in state.props).toBe(false);
        expect('originalImageURL' in state.props).toBe(false);
      }
    });
  });

  describe('schema', () => {
    const parse = (props: Record<string, unknown>) =>
      WeaveImageNode.getSchema().safeParse({
        ...WeaveImageNode.defaultState('img'),
        props,
      });

    it('accepts a legacy state without the props', () => {
      const result = parse(baseProps());
      expect(result.success).toBe(true);
      if (result.success) {
        expect('adjustments' in result.data.props).toBe(false);
      }
    });

    it('accepts the props', () => {
      expect(parse(adjustedProps()).success).toBe(true);
      expect(
        parse({
          ...adjustedProps(),
          adjustments: { ...adjustments, recolor: null },
        }).success
      ).toBe(true);
      expect(
        parse({
          ...adjustedProps(),
          adjustments: { ...adjustments, recolor: { type: 'sepia' } },
        }).success
      ).toBe(true);
    });

    it('rejects values out of range and unknown recolours', () => {
      expect(
        parse({
          ...adjustedProps(),
          adjustments: { ...adjustments, brightness: 500 },
        }).success
      ).toBe(false);
      expect(
        parse({
          ...adjustedProps(),
          adjustments: { ...adjustments, recolor: { type: 'neon' } },
        }).success
      ).toBe(false);
    });
  });

  describe('onUpdate', () => {
    it('removes the props that are not in the next state', () => {
      const { node, group } = setup(adjustedProps());
      expect(group.getAttr('adjustments')).toEqual(adjustments);

      node.onUpdate(group as unknown as WeaveElementInstance, baseProps());

      expect('adjustments' in group.getAttrs()).toBe(false);
      expect('originalImageId' in group.getAttrs()).toBe(false);
      expect('originalImageURL' in group.getAttrs()).toBe(false);
    });

    it('keeps the state written by a later move free of the props', () => {
      const { node, group } = setup(adjustedProps());

      node.onUpdate(group as unknown as WeaveElementInstance, baseProps());
      group.x(250);
      const state = serialize(node, group);

      expect(state.props.x).toBe(250);
      expect('adjustments' in state.props).toBe(false);
      expect('originalImageId' in state.props).toBe(false);
      expect('originalImageURL' in state.props).toBe(false);
    });

    it('keeps the props that are still in the state', () => {
      const { node, group } = setup(adjustedProps());
      const next = { ...adjustedProps(), x: 40 };

      node.onUpdate(group as unknown as WeaveElementInstance, next);

      expect(group.getAttr('adjustments')).toEqual(adjustments);
      expect(group.getAttr('originalImageId')).toBe('original-id');
      expect(group.getAttr('originalImageURL')).toBe(
        'https://example.com/a.jpg'
      );
    });

    it('adds the props when the state gets them', () => {
      const { node, group } = setup(baseProps());

      node.onUpdate(group as unknown as WeaveElementInstance, adjustedProps());

      expect(group.getAttr('adjustments')).toEqual(adjustments);
      expect(serialize(node, group).props.originalImageId).toBe('original-id');
    });

    it('does not touch the crop and the flip when the props are removed', () => {
      const cropInfo = {
        x: 10,
        y: 5,
        width: 100,
        height: 50,
        scaleX: 1,
        scaleY: 1,
      };
      const props = {
        ...adjustedProps(),
        flipX: true,
        cropInfo,
        cropSize: { width: 100, height: 50 },
      };
      const { node, group, internal } = setup(props);

      node.onUpdate(group as unknown as WeaveElementInstance, {
        ...baseProps(),
        flipX: true,
        cropInfo,
        cropSize: { width: 100, height: 50 },
      });

      expect(group.getAttr('flipX')).toBe(true);
      expect(group.getAttr('cropInfo')).toEqual(cropInfo);
      expect(internal.scaleX()).toBe(-1);
      expect(group.width()).toBe(props.width);
      expect(group.getAttr('imageInfo')).toEqual({ width: 200, height: 100 });
    });

    it('does not add the props to an image that never had them', () => {
      const { node, group } = setup(baseProps());

      node.onUpdate(group as unknown as WeaveElementInstance, {
        ...baseProps(),
        x: 30,
      });
      const state = serialize(node, group);

      expect('adjustments' in state.props).toBe(false);
      expect('originalImageId' in state.props).toBe(false);
      expect('originalImageURL' in state.props).toBe(false);
    });
  });
});
