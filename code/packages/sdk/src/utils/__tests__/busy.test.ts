// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import Konva from 'konva';
import type { Weave } from '@/weave';
import { holdsBusy, isBusy } from '../busy';
import { endInteractions } from '../end-interactions';

// a frame holding an image, and a rectangle beside it
function setup(busyIds: string[]) {
  const stage = new Konva.Stage({
    container: document.createElement('div'),
    width: 10,
    height: 10,
  });
  const layer = new Konva.Layer();
  const frame = new Konva.Group({ id: 'frame' });
  const image = new Konva.Group({ id: 'image' });
  const rect = new Konva.Rect({ id: 'rect' });
  frame.add(image);
  layer.add(frame, rect);
  stage.add(layer);

  const transformer = {
    nodes: vi.fn().mockReturnValue([frame]),
    isTransforming: vi.fn().mockReturnValue(true),
    isDragging: vi.fn().mockReturnValue(true),
    stopTransform: vi.fn(),
    stopDrag: vi.fn(),
  };
  const instance = {
    getStage: () => stage,
    getBusyNodeIds: () => busyIds,
    getPlugin: () => ({ getTransformer: () => transformer }),
  } as unknown as Weave;

  return { instance, frame, image, rect, transformer };
}

describe('busy nodes', () => {
  it('blocks the node and what it contains', () => {
    const { instance, frame, image, rect } = setup(['frame']);

    expect(isBusy(instance, frame)).toBe(true);
    expect(isBusy(instance, image)).toBe(true);
    expect(isBusy(instance, rect)).toBe(false);
  });

  it('does not let a container of a busy node be moved', () => {
    const { instance, frame, rect } = setup(['image']);

    expect(isBusy(instance, frame)).toBe(false);
    expect(holdsBusy(instance, frame)).toBe(true);
    expect(holdsBusy(instance, rect)).toBe(false);
  });

  it('ends the drag, transform and crop on the nodes', () => {
    const { instance, frame, image, transformer } = setup([]);
    const closeCrop = vi.fn();
    Object.assign(image, { closeCrop });
    image.setAttr('cropping', true);
    vi.spyOn(frame, 'isDragging').mockReturnValue(true);
    const stopDrag = vi.spyOn(frame, 'stopDrag');

    endInteractions(instance, ['image', 'missing']);

    expect(closeCrop).toHaveBeenCalledWith('cancel');
    expect(stopDrag).toHaveBeenCalled();
    expect(transformer.stopTransform).toHaveBeenCalled();
    expect(transformer.stopDrag).toHaveBeenCalled();
  });

  it('leaves the gestures on other nodes', () => {
    const { instance, transformer } = setup([]);

    endInteractions(instance, ['rect']);

    expect(transformer.stopDrag).not.toHaveBeenCalled();
  });
});
