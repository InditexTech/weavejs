// @vitest-environment jsdom
// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
import Konva from 'konva';
import { augmentKonvaNodeClass } from '../../node';
import {
  createMockInstance,
  makePluginMock,
} from '../../__tests__/shared/node.test-helpers';
import { WeaveMeasureNode } from '../measure';
import { prepareForCapture } from '@/utils/capture';
import type { Weave } from '@/weave';
import { WeaveMeasureSnapSession } from '../snap-session';
import {
  WEAVE_MEASURE_NODE_DEFAULT_CONFIG,
  WEAVE_MEASURE_SNAP_MARKER_NAME,
} from '../constants';

vi.mock('@/weave', () => ({ Weave: class MockWeave {} }));

beforeAll(() => {
  vi.spyOn(Konva.Util, 'createCanvasElement').mockReturnValue({
    getContext: () => ({
      measureText: () => ({ width: 50 }),
      save: () => {},
      restore: () => {},
    }),
    width: 0,
    height: 0,
  } as unknown as HTMLCanvasElement);
  augmentKonvaNodeClass();
});

beforeEach(() => {
  vi.spyOn(Konva.Text.prototype, 'measureSize').mockReturnValue({
    width: 50,
    height: 14,
  } as unknown as ReturnType<typeof Konva.Text.prototype.measureSize>);
});

const INTERACTION = WEAVE_MEASURE_NODE_DEFAULT_CONFIG.interaction;

function setup(config?: ConstructorParameters<typeof WeaveMeasureNode>[0]) {
  const mainLayer = new Konva.Group({ id: 'mainLayer' });
  const utility: Konva.Node[] = [];
  const view = { scale: 1 };
  const stage = {
    scaleX: () => view.scale,
    scaleY: () => view.scale,
    x: () => 0,
    y: () => 0,
    position: () => ({ x: 0, y: 0 }),
    width: () => 2000,
    height: () => 2000,
    find: (selector: string) => mainLayer.find(selector),
    findOne: (selector: string) => mainLayer.findOne(selector),
  };
  const selected: Konva.Node[] = [];
  const selection = {
    ...makePluginMock({} as Konva.Transformer),
    getSelectedNodes: vi.fn(() => selected),
    setSelectedNodes: vi.fn(),
    triggerSelectedNodesEvent: vi.fn(),
  };
  const listeners = new Map<string, (node: Konva.Node) => void>();
  const operations: string[] = [];
  const instance = Object.assign(createMockInstance(), {
    getStage: () => stage,
    getMainLayer: () => mainLayer,
    getUtilityLayer: () => ({
      add: (node: Konva.Node) => utility.push(node),
    }),
    getPlugin: vi.fn((key: string) =>
      key === 'nodesSelection' ? selection : undefined
    ),
    addEventListener: vi.fn((event: string, cb: (node: Konva.Node) => void) =>
      listeners.set(event, cb)
    ),
    stateTransactional: vi.fn((callback: () => void) => {
      operations.push('begin');
      callback();
      operations.push('end');
    }),
    removeNodeNT: vi.fn(() => operations.push('remove')),
    addNodeNT: vi.fn(() => operations.push('add')),
  });

  const handler = new WeaveMeasureNode(config);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (handler as any).instance = instance;

  const rect = (attrs: Konva.RectConfig, parent: Konva.Group = mainLayer) => {
    const node = new Konva.Rect({ name: 'node', ...attrs });
    parent.add(node);
    return node;
  };

  const frame = (
    id: string,
    attrs: { x: number; y: number; width: number; height: number },
    parent: Konva.Group = mainLayer,
    rotation = 0
  ) => {
    const node = new Konva.Group({
      id,
      name: 'containerCapable',
      nodeType: 'frame',
      isContainerPrincipal: true,
      containerId: `${id}-internal`,
      x: attrs.x,
      y: attrs.y,
      rotation,
      frameWidth: attrs.width,
      frameHeight: attrs.height,
    });
    parent.add(node);
    return node;
  };

  const measure = (
    props: Record<string, unknown>,
    parent: Konva.Group = mainLayer
  ) => {
    const node = handler.onRender({
      id: 'measure-1',
      nodeType: 'measure',
      fromPoint: { x: 0, y: 0 },
      toPoint: { x: 100, y: 0 },
      separation: 20,
      orientation: -1,
      ...props,
    }) as Konva.Group;
    parent.add(node);
    return node;
  };

  const handles = (node: Konva.Group) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (handler as any).createSelectionHandlers(node);
    return {
      from: node.findOne('#moveFromCircle-measure-1') as Konva.Circle,
      to: node.findOne('#moveToCircle-measure-1') as Konva.Circle,
      separation: node.findOne('#moveSeparationRect-measure-1') as Konva.Rect,
    };
  };

  return {
    handler,
    instance,
    mainLayer,
    utility,
    view,
    selection,
    selected,
    listeners,
    operations,
    rect,
    frame,
    measure,
    handles,
  };
}

const drag = (
  handle: Konva.Node,
  to: { x: number; y: number },
  evt: Record<string, boolean> = {}
) => {
  handle.fire('dragstart', { cancelBubble: false });
  handle.position(to);
  handle.fire('dragmove', { cancelBubble: false, evt });
  handle.fire('dragend', { cancelBubble: false, evt });
};

describe('snap points', () => {
  it('follow the rotation of a node', () => {
    const { rect } = setup();
    const node = rect({ x: 10, y: 10, width: 100, height: 50, rotation: 90 });

    const points = node.getSnapPoints();

    expect(points[1].x).toBeCloseTo(10);
    expect(points[1].y).toBeCloseTo(110);
    expect(points[3].x).toBeCloseTo(-40);
    expect(points[3].y).toBeCloseTo(10);
  });

  it('are in stage coordinates for a node inside a frame', () => {
    const { rect, frame } = setup();
    const container = frame('f', { x: 100, y: 200, width: 400, height: 400 });
    const node = rect({ x: 10, y: 10, width: 20, height: 20 }, container);

    expect(node.getSnapPoints()[0]).toEqual({ x: 110, y: 210 });
  });

  it('are the two measured points of a measure', () => {
    const { measure } = setup();

    expect(measure({ x: 5 }).getSnapPoints()).toEqual([
      { x: 5, y: 0 },
      { x: 105, y: 0 },
    ]);
  });
});

describe('WeaveMeasureSnapSession', () => {
  const session = (
    context: ReturnType<typeof setup>,
    interaction = INTERACTION,
    exclude?: string
  ) =>
    new WeaveMeasureSnapSession(
      context.instance as never,
      interaction,
      exclude
    );

  it('snaps to a corner and marks it until cleared', () => {
    const context = setup();
    context.rect({ x: 100, y: 100, width: 50, height: 50 });
    const snap = session(context);

    expect(snap.resolve({ x: 97, y: 100 })).toEqual({ x: 100, y: 100 });
    expect(context.utility[0].name()).toBe(WEAVE_MEASURE_SNAP_MARKER_NAME);

    const destroy = vi.spyOn(context.utility[0], 'destroy');
    snap.clear();
    expect(destroy).toHaveBeenCalled();
  });

  it.each([
    ['one guide', [['V', 100]], { x: 100, y: 300 }],
    [
      'two crossing guides',
      [
        ['V', 100],
        ['H', 302],
      ],
      { x: 100, y: 302 },
    ],
  ])('marks the point snapped to %s', (_, lines, expected) => {
    const context = setup();
    const guides = (lines as [string, number][]).map(
      ([orientation, value]) => ({
        orientation,
        value,
        kind: 'custom',
        guideId: `${orientation}${value}`,
        fromNode: false,
      })
    );
    context.instance.getPlugin.mockReturnValue({
      isEnabled: () => true,
      getPointSnapGuides: ({ containerIds }: { containerIds?: string[] }) =>
        containerIds ? guides : [],
      showPointSnapGuides: vi.fn(),
    } as never);

    expect(session(context).resolve({ x: 97, y: 300 })).toEqual(expected);
    expect(context.utility[0].position()).toEqual(expected);
  });

  it('keeps 5 screen px at any zoom', () => {
    const context = setup();
    context.rect({ x: 100, y: 100, width: 50, height: 50 });
    context.view.scale = 4;
    expect(session(context).resolve({ x: 99.25, y: 100 })).toEqual({
      x: 100,
      y: 100,
    });
    context.view.scale = 0.25;
    expect(session(context).resolve({ x: 68, y: 100 })).toEqual({
      x: 68,
      y: 100,
    });
  });

  it('does not snap when disabled, but still locks the heading', () => {
    const context = setup();
    context.rect({ x: 100, y: 100, width: 50, height: 50 });
    const snap = session(context, {
      ...INTERACTION,
      snapping: { enabled: false, tolerance: 5 },
    });

    expect(snap.resolve({ x: 98, y: 100 })).toEqual({ x: 98, y: 100 });
    expect(
      snap.resolve({ x: 100, y: 3 }, { anchor: { x: 0, y: 0 }, shift: true })
    ).toEqual({ x: 100, y: 0 });
  });

  it('skips the edited measure and bypassed corners', () => {
    const context = setup();
    context.measure({ y: 100 });
    context.rect({ x: 200, y: 200, width: 50, height: 50 });

    expect(
      session(context, INTERACTION, 'measure-1').resolve({ x: 2, y: 100 })
    ).toEqual({ x: 2, y: 100 });
    expect(session(context).resolve({ x: 2, y: 100 })).toEqual({
      x: 0,
      y: 100,
    });
    expect(
      session(context).resolve({ x: 198, y: 200 }, { bypass: true })
    ).toEqual({ x: 198, y: 200 });
  });
});

describe('measure container', () => {
  const props = (
    from: [number, number],
    to: [number, number],
    separation = 20
  ) => ({
    fromPoint: { x: from[0], y: from[1] },
    toPoint: { x: to[0], y: to[1] },
    separation,
    orientation: -1,
  });

  const frameArea = { x: 0, y: 0, width: 400, height: 400 };

  it('is the frame that holds everything the measure draws', () => {
    const { handler, frame } = setup();
    frame('f', frameArea);

    expect(handler.findContainer(props([50, 100], [350, 100]))?.id()).toBe('f');
  });

  it('is the main layer when the separated line leaves the frame', () => {
    const { handler, frame } = setup();
    frame('f', frameArea);

    expect(handler.findContainer(props([50, 30], [350, 30], 60))?.id()).toBe(
      'mainLayer'
    );
  });

  it('is the main layer for a measure along the frame edge', () => {
    const { handler, frame } = setup();
    frame('f', frameArea);

    expect(handler.findContainer(props([0, 0], [400, 0], 0))?.id()).toBe(
      'mainLayer'
    );
  });

  it('is the inner one of two nested frames', () => {
    const { handler, frame } = setup();
    const outer = frame('outer', frameArea);
    frame('inner', { x: 50, y: 50, width: 300, height: 300 }, outer);

    expect(handler.findContainer(props([100, 150], [300, 150]))?.id()).toBe(
      'inner'
    );
  });

  it('is tested in the space of a rotated frame', () => {
    const { handler, frame, mainLayer } = setup();
    // covers x from -200 to 0 and y from 0 to 400
    frame('f', { x: 0, y: 0, width: 400, height: 200 }, mainLayer, 90);

    expect(handler.findContainer(props([-100, 50], [-100, 300]))?.id()).toBe(
      'f'
    );
    expect(handler.findContainer(props([50, 100], [300, 100]))?.id()).toBe(
      'mainLayer'
    );
  });
});

describe('editing a measure', () => {
  const inFrame = () => {
    const context = setup();
    const container = context.frame('f', {
      x: 100,
      y: 100,
      width: 400,
      height: 400,
    });
    const node = context.measure(
      { fromPoint: { x: 50, y: 100 }, toPoint: { x: 350, y: 100 } },
      container
    );
    return { ...context, node };
  };

  it('saves in place while it still fits', () => {
    const { node, handles, instance } = inFrame();

    drag(handles(node).to, { x: 300, y: 100 });

    expect(instance.updateNode).toHaveBeenCalled();
    expect(instance.addNodeNT).not.toHaveBeenCalled();
  });

  it('moves to the main layer, in one transaction, and selects it again', () => {
    const { node, handles, instance, operations, selection, selected } =
      inFrame();
    selected.push(node);
    const { separation } = handles(node);

    // past the top edge of the frame
    drag(separation, { x: 200, y: -80 });

    expect(operations).toEqual(['begin', 'remove', 'add', 'end']);
    const [state, parentId] = instance.addNodeNT.mock.calls[0] as unknown as [
      { props: Record<string, unknown> },
      string
    ];
    expect(parentId).toBe('mainLayer');
    expect(state.props.fromPoint).toEqual({ x: 150, y: 200 });
    expect(state.props.toPoint).toEqual({ x: 450, y: 200 });
    expect(selection.setSelectedNodes).toHaveBeenCalledWith([]);
  });

  it('selects the moved measure once it is rendered', () => {
    const { node, handles, listeners, selection, selected, measure } =
      inFrame();
    selected.push(node);

    drag(handles(node).separation, { x: 200, y: -80 });
    const added = measure({});
    listeners.get('onNodeRenderedAdded')?.(added);

    expect(selection.setSelectedNodes).toHaveBeenLastCalledWith([added]);
    expect(selection.triggerSelectedNodesEvent).toHaveBeenCalled();
  });

  it('moves into a frame that now holds it', () => {
    const { frame, measure, handles, instance } = setup();
    frame('f', { x: 0, y: 0, width: 400, height: 400 });
    const node = measure({
      fromPoint: { x: 50, y: 100 },
      toPoint: { x: 600, y: 100 },
    });

    drag(handles(node).to, { x: 300, y: 100 });

    expect(instance.addNodeNT.mock.calls[0]).toEqual([
      expect.anything(),
      'f',
      expect.anything(),
    ]);
  });

  it('does not take a measure out of a group', () => {
    const { frame, measure, handles, instance, mainLayer } = setup();
    frame('f', { x: 0, y: 0, width: 400, height: 400 });
    const group = new Konva.Group({ id: 'g', nodeType: 'group' });
    mainLayer.add(group);
    const node = measure(
      { fromPoint: { x: 50, y: 100 }, toPoint: { x: 600, y: 100 } },
      group
    );

    drag(handles(node).to, { x: 300, y: 100 });

    expect(instance.addNodeNT).not.toHaveBeenCalled();
    expect(instance.updateNode).toHaveBeenCalled();
  });

  it('is not moved by an update from the shared state', () => {
    const { node, handler, instance } = inFrame();

    handler.onUpdate(node as never, {
      ...node.getAttrs(),
      separation: 500,
    });

    expect(instance.addNodeNT).not.toHaveBeenCalled();
  });

  it('is checked again when flipped', () => {
    const { frame, measure, handler, instance } = setup();
    const container = frame('f', { x: 0, y: 0, width: 400, height: 400 });
    const node = measure(
      {
        fromPoint: { x: 50, y: 30 },
        toPoint: { x: 350, y: 30 },
        separation: 60,
        orientation: 1,
      },
      container
    );

    handler.flipOrientation(node);

    expect(instance.addNodeNT.mock.calls[0]).toEqual([
      expect.anything(),
      'mainLayer',
      expect.anything(),
    ]);
  });

  it('snaps an endpoint and locks it from the other one', () => {
    const { rect, measure, handles } = setup();
    rect({ x: 300, y: 300, width: 50, height: 50 });
    const node = measure({});
    const { to } = handles(node);

    drag(to, { x: 298, y: 301 });
    expect(node.getAttrs().toPoint).toEqual({ x: 300, y: 300 });
    expect(to.position()).toEqual({ x: 300, y: 300 });

    drag(to, { x: 200, y: 8 }, { shiftKey: true });
    expect(node.getAttrs().toPoint).toEqual({ x: 200, y: 0 });
  });

  it('follows Shift pressed mid-drag and leaves no marker after release', () => {
    const { rect, measure, handles, utility } = setup();
    rect({ x: 300, y: 300, width: 50, height: 50 });
    const node = measure({});
    const { to } = handles(node);

    to.fire('dragstart', { cancelBubble: false });
    to.position({ x: 200, y: 8 });
    to.fire('dragmove', { cancelBubble: false, evt: {} });
    window.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Shift', shiftKey: true })
    );
    expect(node.getAttrs().toPoint).toEqual({ x: 200, y: 0 });

    to.position({ x: 299, y: 300 });
    to.fire('dragmove', { cancelBubble: false, evt: {} });
    const destroy = vi.spyOn(utility[0], 'destroy');
    to.fire('dragend', { cancelBubble: false, evt: {} });
    expect(destroy).toHaveBeenCalled();
  });

  it('restores an endpoint dropped on the other one', () => {
    const { measure, handles } = setup();
    const node = measure({});
    const { to } = handles(node);

    drag(to, { x: 0, y: 0 });

    expect(node.getAttrs().toPoint).toEqual({ x: 100, y: 0 });
    expect(to.position()).toEqual({ x: 100, y: 0 });
  });

  it('does not jump on a separation drag after an endpoint drag', () => {
    const { measure, handles } = setup();
    const node = measure({});
    const { to, separation } = handles(node);

    drag(to, { x: 0, y: 200 });
    const before = separation.position();
    drag(separation, before);

    expect(node.getAttrs().separation).toBeCloseTo(20);
  });

  it.each([
    [undefined, 40],
    [25, 50],
  ])('steps the separation with Shift (step %s)', (step, expected) => {
    const { measure, handles } = setup(
      step ? { config: { interaction: { separationStep: step } } } : undefined
    );
    const node = measure({});
    const { separation } = handles(node);

    // the handle sits 30 beyond the measure line
    drag(separation, { x: 50, y: -(42 + 30) }, { shiftKey: true });

    expect(node.getAttrs().separation).toBe(expected);
  });
});

describe('measure style', () => {
  const shapes = (config?: Parameters<typeof setup>[0]) => {
    const { measure } = setup(config);
    const node = measure({});
    return {
      node,
      find: <T extends Konva.Node>(name: string) =>
        node.findOne(`#${name}-measure-1`) as T,
    };
  };

  it('puts the text in a box of the line color by default', () => {
    const { node, find } = shapes();
    const box = find<Konva.Rect>('measureLabel');

    expect(box.fill()).toBe('#FF3366');
    expect([box.width(), box.height()]).toEqual([62, 20]);
    expect(box.position()).toEqual(find('measureText').position());
    expect(node.getChildren().indexOf(box)).toBeLessThan(
      node.getChildren().indexOf(find<Konva.Text>('measureText'))
    );
    expect(find<Konva.Line>('lineLeft').points()).toEqual([0, -20, 19, -20]);
  });

  it('follows the colors an application already overrides', () => {
    const { find } = shapes({
      config: {
        style: {
          measureLine: { stroke: 'blue' },
          intersectionCircle: { fill: 'green' },
        },
      },
    });

    expect(find<Konva.Rect>('measureLabel').fill()).toBe('blue');
    expect(find<Konva.Line>('fromCircle').stroke()).toBe('green');
  });

  it('starts the extension lines at the points and runs them past the measure line', () => {
    const { find } = shapes();

    expect(find<Konva.Line>('linePerpFrom').points()).toEqual([0, 0, 0, -28]);
  });

  it.each([
    ['arrow', Konva.Line, 180],
    ['dot', Konva.Circle, 180],
  ] as const)('draws %s ends', (type, shape, rotation) => {
    const { find } = shapes({ config: { style: { ends: { type } } } });

    expect(find('fromCircle')).toBeInstanceOf(shape);
    expect(find('toCircle').rotation()).toBe(rotation);
  });

  it('can drop the box, keep the line whole and resize the gap', () => {
    const { find } = shapes({
      config: {
        style: {
          label: { enabled: false },
          text: { position: 'above' },
          separationLine: { gap: 4 },
        },
      },
    });

    expect(find('measureLabel')).toBeUndefined();
    expect(find<Konva.Line>('lineLeft').points()).toEqual([0, -20, 50, -20]);
    expect(find('measureText').y()).toBe(-33);
    expect(find<Konva.Line>('linePerpFrom').points()).toEqual([0, -4, 0, -28]);
  });
});

describe('tight separation', () => {
  it.each([
    [-1, [0, 0, 0, -4.5], [0, 0, 0, 4.5]],
    [1, [0, 0, 0, 4.5], [0, 0, 0, -4.5]],
  ])('draws ticks outward only (%s)', (orientation, from, to) => {
    const { measure } = setup();
    const node = measure({ separation: 0, orientation });
    const tick = (name: string) =>
      (node.findOne(`#${name}-measure-1`) as Konva.Line).points();

    expect(tick('fromCircle')).toEqual(from);
    expect(tick('toCircle')).toEqual(to);
  });

  it('draws whole ticks otherwise', () => {
    const { measure } = setup();
    const node = measure({ separation: 20 });

    expect(
      (node.findOne('#fromCircle-measure-1') as Konva.Line).points()
    ).toEqual([0, -4.5, 0, 4.5]);
  });
});

describe('linear measure', () => {
  const linear = (props: Record<string, unknown>) => {
    const { measure } = setup();
    const node = measure({
      fromPoint: { x: 0, y: 0 },
      toPoint: { x: 200, y: 100 },
      separation: 20,
      unitPerPixel: 1,
      ...props,
    });
    return (name: string) => node.findOne(`#${name}-measure-1`) as Konva.Line;
  };

  it('reads the width, outside both points', () => {
    const find = linear({ direction: 'horizontal', orientation: -1 });

    expect((find('measureText') as unknown as Konva.Text).text()).toBe(
      '200.00 cms'
    );
    expect(find('fromCircle').position()).toEqual({ x: 0, y: -20 });
    expect(find('toCircle').position()).toEqual({ x: 200, y: -20 });
    expect(find('linePerpFrom').points()).toEqual([0, 0, 0, -28]);
    expect(find('linePerpTo').points()).toEqual([200, 100, 200, -28]);
  });

  it('reads the height, beside both points', () => {
    const find = linear({ direction: 'vertical', orientation: -1 });

    expect((find('measureText') as unknown as Konva.Text).text()).toBe(
      '100.00 cms'
    );
    expect(find('fromCircle').position()).toEqual({ x: 220, y: 0 });
    expect(find('toCircle').position()).toEqual({ x: 220, y: 100 });
  });
});

describe('selected measure', () => {
  const selected = (toX = 200, config?: Parameters<typeof setup>[0]) => {
    const { handler, measure } = setup(config);
    const node = measure({ toPoint: { x: toX, y: 0 } });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (handler as any).createSelectionHandlers(node);
    const find = <T extends Konva.Node>(name: string) =>
      node.findOne(`#${name}-measure-1`) as T;
    return { handler, node, find };
  };

  it('turns to the selection color and back', () => {
    const { handler, node, find } = selected();

    expect(find<Konva.Line>('lineLeft').stroke()).toBe('#1a1aff');
    expect(find<Konva.Line>('fromCircle').stroke()).toBe('#1a1aff');
    expect(find<Konva.Rect>('measureLabel').fill()).toBe('#1a1aff');
    for (const name of ['moveFromCircle', 'moveSeparationRect']) {
      const handle = find<Konva.Shape>(name);
      expect([handle.fill(), handle.stroke(), handle.strokeWidth()]).toEqual([
        '#FFFFFF',
        '#27272a',
        1,
      ]);
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (handler as any).destroySelectionHandlers(node);

    expect(find<Konva.Line>('lineLeft').stroke()).toBe('#FF3366');
    expect(find<Konva.Rect>('measureLabel').fill()).toBe('#FF3366');
  });

  it('puts the separation grip on the line when it fits there', () => {
    const { find } = selected(400);

    expect(find('moveSeparationRect').y()).toBe(
      find<Konva.Circle>('fromCircle').y()
    );
  });

  it('puts the separation grip beyond the line on a short measure', () => {
    const { find } = selected(80);

    expect(find('moveSeparationRect').y()).toBeLessThan(
      find<Konva.Circle>('fromCircle').y()
    );
  });

  it('is captured as an unselected one', () => {
    const { handler, node, find } = selected();

    const restore = handler.prepareForCapture(node) as () => void;

    expect(find<Konva.Line>('lineLeft').stroke()).toBe('#FF3366');
    expect(find('moveFromCircle').visible()).toBe(false);

    restore();

    expect(find<Konva.Line>('lineLeft').stroke()).toBe('#1a1aff');
    expect(find('moveFromCircle').visible()).toBe(true);
  });

  it.each([false, true])(
    'survives the capture walk over its whole tree, selected: %s',
    (isSelected) => {
      const { handler, node, find } = selected();
      if (!isSelected) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (handler as any).destroySelectionHandlers(node);
      }
      const instance = { getNodeHandler: () => handler } as unknown as Weave;

      const restore = prepareForCapture(instance, [node]);

      expect(find<Konva.Line>('lineLeft').stroke()).toBe('#FF3366');
      for (const name of [
        'moveFromCircle',
        'moveToCircle',
        'moveSeparationRect',
      ]) {
        expect(find(name)?.visible() ?? false).toBe(false);
      }

      restore();

      expect(find<Konva.Line>('lineLeft').stroke()).toBe(
        isSelected ? '#1a1aff' : '#FF3366'
      );
      expect(find('moveFromCircle')?.visible() ?? false).toBe(isSelected);
    }
  );
});
