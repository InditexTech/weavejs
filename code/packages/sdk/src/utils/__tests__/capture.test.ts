// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment jsdom

import { describe, expect, it, vi } from 'vitest';
import Konva from 'konva';
import type { Weave } from '@/weave';
import { prepareForCapture } from '../capture';
import { WeaveVideoNode } from '@/nodes/video/video';
import { WeaveCommentNode } from '@/nodes/comment/comment';

vi.mock('@/weave', () => ({ Weave: class MockWeave {} }));

const instanceWith = (handlers: Record<string, unknown>) =>
  ({
    getNodeHandler: (type: string) => handlers[type],
  }) as unknown as Weave;

describe('prepareForCapture', () => {
  it('prepares every node of the tree and undoes it in reverse order', () => {
    const calls: string[] = [];
    const handler = {
      prepareForCapture: (node: Konva.Node) => {
        calls.push(`prepare ${node.id()}`);
        return () => calls.push(`restore ${node.id()}`);
      },
    };
    const group = new Konva.Group({ id: 'a', nodeType: 'x' });
    group.add(new Konva.Rect({ id: 'b', nodeType: 'x' }));
    group.add(new Konva.Rect({ id: 'c' }));

    const restore = prepareForCapture(instanceWith({ x: handler }), [group]);
    restore();

    expect(calls).toEqual(['prepare a', 'prepare b', 'restore b', 'restore a']);
  });

  it('gives the video progress bar its height at 100%', () => {
    const video = { config: { style: { track: { height: 10 } } } };
    const group = new Konva.Group({ id: 'v', height: 200 });
    const progress = new Konva.Rect({
      id: 'v-video-progress',
      height: 100,
      y: 100,
    });
    group.add(progress);

    const restore = WeaveVideoNode.prototype.prepareForCapture.call(
      video,
      progress
    ) as () => void;

    expect([progress.height(), progress.y()]).toEqual([10, 190]);
    restore();
    expect([progress.height(), progress.y()]).toEqual([100, 100]);
  });

  it('gives a comment pin its size at 100%', () => {
    const pin = new Konva.Group({ name: 'comment', scaleX: 4, scaleY: 4 });
    const child = new Konva.Rect({ scaleX: 0.5, scaleY: 0.5 });
    pin.add(child);

    const restore = WeaveCommentNode.prototype.prepareForCapture.call(
      {},
      pin
    ) as () => void;

    expect([pin.scaleX(), child.scaleX()]).toEqual([1, 1]);
    restore();
    expect([pin.scaleX(), child.scaleX()]).toEqual([4, 0.5]);
  });
});
