// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment jsdom

import { describe, it, expect, vi } from 'vitest';

vi.mock('@/weave', () => ({ Weave: class Weave {} }));

import { WeaveStageRulersGuides } from '../guides';
import { WEAVE_STAGE_RULERS_DEFAULT_STYLE as STYLE } from '../constants';

const frameNode = (
  id: string,
  rect = { x: 100, y: 200, width: 300, height: 100 },
  rotation = 0
) => ({
  id: () => id,
  getAttr: (name: string) =>
    name === 'nodeType' ? 'frame' : name === 'isContainerPrincipal',
  getAbsoluteRotation: () => rotation,
  getClientRect: () => rect,
});

const setup = ({
  link = true,
  persistence = true,
  withTool = true,
  selected = [] as unknown[],
  pins = [] as Record<string, unknown>[],
  snapped = [] as { guideId: string }[],
} = {}) => {
  const frames = [frameNode('f1')];
  const visible: Record<string, boolean> = {};
  let dropHandler: (() => boolean) | null = null;
  let placing: Record<string, unknown> | null = null;
  const warn = vi.fn();

  const manager = {
    setCustomGuidesVisible: vi.fn((id: string, value: boolean) => {
      visible[id] = value;
    }),
    getAllCustomGuidesVisible: () => visible,
    getSelectedGuide: () => ({ guideId: 'g2' }),
    setDeleteOnDrop: vi.fn((handler: (() => boolean) | null) => {
      dropHandler = handler;
    }),
    setDuplicateOnAltDrag: vi.fn(),
    saveCustomGuide: vi.fn(),
    renderAllVisibleCustomGuides: vi.fn(),
  };
  const kind = {
    default: { stroke: '#aaaaaa', opacity: 0.5 },
    selected: { stroke: '#bbbbbb', opacity: 1 },
  };
  const snapping = {
    getGuidesManager: () => manager,
    getPointSnapGuides: vi.fn(() => pins),
    getSnappedGuides: () => snapped,
    config: {
      persistence: { enabled: persistence },
      style: { custom: kind, static: kind },
      targetDistanceStyle: {
        distance: {
          text: { fill: '#ffffff', fontFamily: 'monospace', fontSize: 10 },
          background: { fill: '#ff0000', cornerRadius: 4 },
        },
      },
    },
  };
  const tool = {
    getPlacingGuide: () => placing,
    commit: vi.fn(),
    discard: vi.fn(),
  };
  const stage = {
    find: () => frames,
    findOne: (selector: string) =>
      frames.find((frame) => `#${frame.id()}` === selector),
  };
  const instance = {
    getStage: () => stage,
    getMainLayer: () => ({ id: () => 'mainLayer' }),
    getActionsHandlers: () => (withTool ? { guideTool: tool } : {}),
    getActiveAction: vi.fn(() => 'rectangleTool'),
    triggerAction: vi.fn(),
    getChildLogger: () => ({ warn }),
    getPlugin: (key: string) =>
      key === 'nodesSnapping' ? snapping : { getSelectedNodes: () => selected },
  };

  const guides = new WeaveStageRulersGuides(
    instance as never,
    link,
    (value) => `${value}`
  );

  return {
    guides,
    instance,
    manager,
    snapping,
    tool,
    frames,
    visible,
    warn,
    drop: () => dropHandler?.(),
    setPlacing: (value: Record<string, unknown>) => {
      placing = value;
    },
  };
};

describe('WeaveStageRulersGuides', () => {
  it('is not available without the guide tool', () => {
    const { guides, manager } = setup({ withTool: false });
    guides.activate(() => false);

    expect(guides.isAvailable()).toBe(false);
    expect(manager.setCustomGuidesVisible).not.toHaveBeenCalled();
    expect(guides.getPins(STYLE)).toEqual([]);
  });

  it('turns Alt-drag duplication on and off', () => {
    const { guides, manager } = setup();

    guides.activate(() => false);
    expect(manager.setDuplicateOnAltDrag).toHaveBeenLastCalledWith(true);

    guides.deactivate();
    expect(manager.setDuplicateOnAltDrag).toHaveBeenLastCalledWith(false);
  });

  it.each([
    ['its snap line style', {}, '#cccccc'],
    ['the ruler style', { color: '#123456' }, '#123456'],
  ])('lights the mark of a snapped guide with %s', (_, own, color) => {
    const { guides, snapping } = setup({
      pins: [
        { guideId: 'g1', kind: 'custom', orientation: 'V', value: 10 },
        { guideId: 'g3', kind: 'custom', orientation: 'V', value: 20 },
      ],
      snapped: [{ guideId: 'g1' }],
    });
    Object.assign(snapping.config.style.custom, {
      snap: { stroke: '#cccccc', opacity: 1 },
    });
    const style = structuredClone(STYLE);
    style.pins.custom.snapped = own;

    const [lit, other] = guides.getPins(style);

    expect(lit).toMatchObject({ lit: true, color, opacity: 1 });
    expect(other).toMatchObject({ color: '#aaaaaa', opacity: 0.5 });
    expect(other.lit).toBeUndefined();
  });

  describe('linked visibility', () => {
    it('shows the guides of the canvas and of frames added later', () => {
      const { guides, frames, visible, manager } = setup();
      guides.activate(() => false);
      expect(visible).toEqual({ mainLayer: true, f1: true });

      visible.f1 = false;
      frames.push(frameNode('f2'));
      guides.activate(() => false);

      expect(visible).toEqual({ mainLayer: true, f1: false, f2: true });
      expect(manager.setCustomGuidesVisible).toHaveBeenCalledTimes(3);
    });

    it('hides them again', () => {
      const { guides, visible } = setup();
      guides.activate(() => false);
      guides.deactivate();

      expect(visible).toEqual({ mainLayer: false, f1: false });
    });

    it('leaves visibility alone when opted out', () => {
      const { guides, manager } = setup({ link: false });
      guides.activate(() => false);
      guides.deactivate();

      expect(manager.setCustomGuidesVisible).not.toHaveBeenCalled();
    });
  });

  describe('pins', () => {
    const pins = [
      { orientation: 'V', value: 10, kind: 'custom', guideId: 'g1' },
      { orientation: 'H', value: 20, kind: 'static', guideId: 'g2' },
    ];

    it('takes the guide style, selected or not, on the ruler it crosses', () => {
      const { guides, snapping } = setup({ pins });
      guides.activate(() => false);

      expect(guides.getPins(STYLE)).toEqual([
        { axis: 'x', value: 10, color: '#aaaaaa', opacity: 0.5 },
        { axis: 'y', value: 20, color: '#bbbbbb', opacity: 1 },
      ]);
      expect(snapping.getPointSnapGuides).toHaveBeenCalledWith({
        containerIds: ['mainLayer', 'f1'],
      });
    });

    it('prefers the ruler style', () => {
      const { guides } = setup({ pins });
      const style = structuredClone(STYLE);
      style.pins.custom.default = { color: '#000000', opacity: 0.1 };

      expect(guides.getPins(style)[0]).toMatchObject({
        color: '#000000',
        opacity: 0.1,
      });
    });
  });

  describe('tag', () => {
    it('shows both values of a frame guide', () => {
      const { guides, setPlacing } = setup();
      setPlacing({
        orientation: 'V',
        containerId: 'f1',
        value: 412,
        frameValue: 312,
      });

      expect(guides.getTag(STYLE)).toMatchObject({
        axis: 'x',
        value: 412,
        text: '412 (frame 312)',
        style: { background: expect.any(String), fontFamily: 'monospace' },
      });
    });

    it('follows a dragged guide', () => {
      const { guides } = setup();
      guides.onDragMove({
        getAttr: () => ({ orientation: 'H', containerId: 'mainLayer' }),
        points: () => [0, 100, 800, 100],
        x: () => 0,
        y: () => 25,
      } as never);

      expect(guides.getTag(STYLE)).toMatchObject({ axis: 'y', text: '125' });
      guides.onDragEnd();
      expect(guides.getTag(STYLE)).toBeNull();
    });
  });

  it('deletes a dropped guide only over a ruler', () => {
    const { guides, drop } = setup();
    let over = true;
    guides.activate(() => over);
    expect(drop()).toBe(true);

    over = false;
    expect(drop()).toBe(false);
  });

  it.each([
    ['x', 'H'],
    ['y', 'V'],
  ] as const)(
    'drags a parallel guide out of the %s ruler and restores the tool',
    (axis, orientation) => {
      const { guides, instance } = setup();
      guides.startDrag(axis);

      expect(instance.triggerAction).toHaveBeenCalledWith('guideTool', {
        orientation,
        returnTo: 'rectangleTool',
      });
    }
  );

  describe('createAt', () => {
    const saved = (context: ReturnType<typeof setup>) =>
      context.manager.saveCustomGuide.mock.calls[0][0];

    it('creates a perpendicular guide on the canvas', () => {
      const context = setup();
      context.guides.createAt('x', 150.3);

      expect(saved(context)).toMatchObject({
        orientation: 'V',
        value: 150.5,
        containerId: 'mainLayer',
        persist: true,
      });
      expect(context.visible.mainLayer).toBe(true);
    });

    it('creates it in the selected frame when within it', () => {
      const context = setup({ selected: [frameNode('f1')] });
      context.guides.createAt('y', 250);

      expect(saved(context)).toMatchObject({
        orientation: 'H',
        value: 50,
        containerId: 'f1',
      });
    });

    it.each([
      ['outside the frame', [frameNode('f1')], 50],
      ['with several nodes selected', [frameNode('f1'), frameNode('f2')], 150],
      ['with a rotated frame', [frameNode('f1', undefined, 45)], 150],
    ])('creates it on the canvas %s', (_, selected, position) => {
      const context = setup({ selected });
      context.guides.createAt('x', position);

      expect(saved(context).containerId).toBe('mainLayer');
    });

    it('warns once that guides will not be saved', () => {
      const context = setup({ persistence: false });
      context.guides.createAt('x', 1);
      context.guides.createAt('x', 2);

      expect(context.warn).toHaveBeenCalledTimes(1);
      expect(context.manager.saveCustomGuide).toHaveBeenCalledTimes(2);
    });
  });
});
