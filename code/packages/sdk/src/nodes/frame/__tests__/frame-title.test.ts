// @vitest-environment jsdom
// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import 'vitest-canvas-mock';
import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import Konva from 'konva';
import { WeaveFrameNode } from '../frame';
import type { GroupFrame } from '../group-frame';
import { WEAVE_FRAME_NODE_TYPE } from '../constants';
import type { WeaveFrameAttributes, WeaveFrameProperties } from '../types';
import { augmentKonvaNodeClass } from '../../node';
import { createMockInstance } from '../../__tests__/shared/node.test-helpers';

vi.mock('@/weave', () => ({ Weave: class MockWeave {} }));

type Rect = { x: number; y: number; width: number; height: number };

const W = 400;
const H = 300;
const LONG_WIDTH = 3000;

function collectRects(hitFunc: (ctx: never, shape: never) => void): Rect[] {
  const rects: Rect[] = [];
  const ctx = {
    beginPath: vi.fn(),
    rect: (x: number, y: number, width: number, height: number) =>
      rects.push({ x, y, width, height }),
    fillStrokeShape: vi.fn(),
  };
  hitFunc(ctx as never, {} as never);
  return rects;
}

function isHit(rects: Rect[], px: number, py: number) {
  return rects.some(
    (r) =>
      px >= r.x && px <= r.x + r.width && py >= r.y && py <= r.y + r.height
  );
}

function props(
  overrides: Partial<WeaveFrameAttributes> = {}
): WeaveFrameAttributes {
  return {
    id: 'frame-id',
    nodeType: WEAVE_FRAME_NODE_TYPE,
    x: 0,
    y: 0,
    title: 'Test Frame',
    frameWidth: W,
    frameHeight: H,
    frameBackground: '#FFFFFFFF',
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    opacity: 1,
    zIndex: 1,
    children: [],
    ...overrides,
  } as WeaveFrameAttributes;
}

beforeAll(() => {
  augmentKonvaNodeClass();
});

describe('WeaveFrameNode title', () => {
  let node: WeaveFrameNode;
  let mock: ReturnType<typeof createMockInstance>;
  let scale: number;

  function make(config?: Partial<WeaveFrameProperties>) {
    node = config ? new WeaveFrameNode({ config }) : new WeaveFrameNode();
    mock = createMockInstance();
    scale = 1;
    mock.getStage().scaleX.mockImplementation(() => scale);
    (mock.getStage() as unknown as { mode: () => string }).mode = () => 'default';
    mock.getStore = vi.fn().mockReturnValue({ getUser: () => ({ id: 'u' }) });
    mock.getInstanceRecursive = vi.fn().mockImplementation((n: unknown) => n);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (node as any).instance = mock;
  }

  function render(overrides: Partial<WeaveFrameAttributes> = {}) {
    return node.onRender(props(overrides)) as GroupFrame;
  }

  function update(frame: GroupFrame, overrides: Partial<WeaveFrameAttributes>) {
    mock.getStage().findOne.mockImplementation((s: string) => frame.findOne(s));
    node.onUpdate(frame, props(overrides));
  }

  function zoomTo(value: number) {
    scale = value;
    mock.addEventListener.mock.calls.find(([ev]) => ev === 'onZoomChange')?.[1]?.();
  }

  const titleOf = (frame: GroupFrame) =>
    frame.findOne('#frame-id-title') as Konva.Text;

  const rectsOf = (frame: GroupFrame) =>
    collectRects(
      (frame.findOne('#frame-id-selection-area') as Konva.Rect).hitFunc() as never
    );

  beforeEach(() => {
    make();
  });

  describe('legacy sizing', () => {
    it('G.1 title position and height do not depend on the zoom at render', () => {
      scale = 1;
      const at100 = titleOf(render());
      const reference = { y: at100.y(), height: at100.height() };

      scale = 0.25;
      const at25 = titleOf(render());

      expect(at25.y()).toBe(reference.y);
      expect(at25.height()).toBe(reference.height);
      expect(at25.fontSize()).toBe(at100.fontSize());
    });

    it('G.2 zoom changes do not move or resize the title', () => {
      const title = titleOf(render());
      const before = { y: title.y(), height: title.height(), size: title.fontSize() };

      zoomTo(0.25);

      expect(title.y()).toBe(before.y);
      expect(title.height()).toBe(before.height);
      expect(title.fontSize()).toBe(before.size);
    });

    it('G.3 default sizing is legacy', () => {
      const frame = render();
      expect(titleOf(frame).fontSize()).toBe(20);
    });
  });

  describe('screen sizing', () => {
    beforeEach(() => {
      make({ titleSizing: 'screen' });
    });

    it('G.4 base size at 100% zoom', () => {
      const title = titleOf(render());
      expect(title.fontSize()).toBe(20);
      expect(title.height()).toBe(60);
      expect(title.y()).toBe(-60);
    });

    it('G.5 font, margin and strip scale by 1/zoom', () => {
      scale = 0.5;
      const title = titleOf(render());
      expect(title.fontSize()).toBe(40);
      expect(title.height()).toBe(120);
      expect(title.y()).toBe(-120);
    });

    it('G.6 onZoomChange re-lays the title out', () => {
      const frame = render();
      const title = titleOf(frame);

      zoomTo(0.25);
      expect(title.fontSize()).toBe(80);
      expect(title.height()).toBe(240);

      zoomTo(1);
      expect(title.fontSize()).toBe(20);
      expect(title.height()).toBe(60);
    });

    it('G.7 onUpdate lays the title out with the current zoom', () => {
      const frame = render();
      scale = 0.5;
      update(frame, { title: 'Renamed' });

      const title = titleOf(frame);
      expect(title.text()).toBe('Renamed');
      expect(title.fontSize()).toBe(40);
      expect(title.height()).toBe(120);
    });

    it('G.8 hit strip follows the strip height at the new zoom', () => {
      const frame = render();
      zoomTo(0.5);
      expect(isHit(rectsOf(frame), W / 2, -100)).toBe(true);
      expect(isHit(rectsOf(frame), W / 2, -130)).toBe(false);
    });
  });

  describe('captures', () => {
    it('G.20 screen sized titles are captured as at 100%, then restored', () => {
      make({ titleSizing: 'screen' });
      scale = 0.1;
      const frame = render();
      const title = titleOf(frame);
      expect(title.fontSize()).toBe(200);

      const restore = node.prepareForCapture(frame) as () => void;
      expect([title.fontSize(), title.height(), title.y()]).toEqual([
        20, 60, -60,
      ]);

      restore();
      expect(title.fontSize()).toBe(200);
      expect(title.height()).toBe(600);
    });

    it('G.22 hidden titles take no space until restored', () => {
      make();
      const frame = render();
      const title = titleOf(frame);
      const before = [title.text(), title.height(), title.y()];

      const restore = node.prepareForCapture(frame, {
        hideFrameTitles: true,
      }) as () => void;
      expect([title.visible(), title.text(), title.height()]).toEqual([
        false,
        '',
        0,
      ]);

      restore();
      expect(title.visible()).toBe(true);
      expect([title.text(), title.height(), title.y()]).toEqual(before);
    });

    it('G.21 legacy sized titles are left alone', () => {
      expect(node.prepareForCapture(render())).toBeUndefined();
    });
  });

  describe('full single-line title', () => {
    function withLongTitle() {
      vi.spyOn(Konva.Text.prototype, 'measureSize').mockReturnValue({
        width: LONG_WIDTH,
        height: 20,
      });
    }

    it('G.9 line breaks are shown as spaces, the stored title keeps them', () => {
      const frame = render({ title: 'a\nb' });
      expect(titleOf(frame).text()).toBe('a b');
      expect(frame.getAttr('title')).toBe('a\nb');
    });

    it('G.10 hit strip covers the overflowing part of a long title', () => {
      withLongTitle();
      const rects = rectsOf(render());
      expect(isHit(rects, W + 1000, -30)).toBe(true);
      expect(isHit(rects, W + 1000, H / 2)).toBe(false);
    });

    it('G.11 a title that fits does not widen the hit strip', () => {
      vi.restoreAllMocks();
      const rects = rectsOf(render({ title: 'ab' }));
      expect(isHit(rects, W + 1000, -30)).toBe(false);
    });

    it('G.12 frame clip includes the whole title', () => {
      withLongTitle();
      const clip = render().clip();
      expect(clip.x + clip.width).toBeGreaterThanOrEqual(LONG_WIDTH);
    });

    it('G.13 the frame client rect (selection outline) ignores the title width', () => {
      vi.restoreAllMocks();
      const short = render({ title: 'ab' }).getClientRect();
      withLongTitle();
      const long = render().getClientRect();
      expect(long.width).toBe(short.width);
      expect(long.height).toBe(short.height);
    });

    it('G.14 a longer title updates the hit strip and the clip', () => {
      vi.restoreAllMocks();
      const frame = render({ title: 'ab' });
      expect(isHit(rectsOf(frame), W + 1000, -30)).toBe(false);

      withLongTitle();
      update(frame, { title: 'much longer' });
      expect(isHit(rectsOf(frame), W + 1000, -30)).toBe(true);
    });

    it('G.15 export rect is at least as wide as the title', () => {
      const frame = render({ title: 'x'.repeat(400) });
      const title = titleOf(frame);
      const exportRect = (
        frame as unknown as { getExportClientRect: (c: unknown) => Rect }
      ).getExportClientRect({ skipTransform: true });
      expect(exportRect.width).toBeGreaterThanOrEqual(title.getClientRect({ skipTransform: true }).width);
    });
  });
});
