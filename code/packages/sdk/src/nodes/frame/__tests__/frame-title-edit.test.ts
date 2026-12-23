// @vitest-environment jsdom
// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import 'vitest-canvas-mock';
import {
  describe,
  it,
  expect,
  vi,
  beforeAll,
  beforeEach,
  afterEach,
} from 'vitest';
import Konva from 'konva';
import { WeaveFrameNode } from '../frame';
import type { GroupFrame } from '../group-frame';
import {
  WEAVE_FRAME_NODE_DEFAULT_CONFIG,
  WEAVE_FRAME_NODE_TYPE,
} from '../constants';
import type { WeaveFrameAttributes, WeaveFrameProperties } from '../types';
import { WEAVE_FRAME_TITLE_EDIT_LOCK_OPERATION } from '../title-editor';
import { augmentKonvaNodeClass } from '../../node';
import {
  createMockInstance,
  makePluginMock,
} from '../../__tests__/shared/node.test-helpers';
import { SELECTION_TOOL_ACTION_NAME } from '@/actions/selection-tool/constants';

vi.mock('@/weave', () => ({ Weave: class MockWeave {} }));

const W = 400;
const H = 300;

function props(
  overrides: Partial<WeaveFrameAttributes> = {}
): WeaveFrameAttributes {
  return {
    id: 'frame-id',
    nodeType: WEAVE_FRAME_NODE_TYPE,
    x: 100,
    y: 100,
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

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const microtasks = () => Promise.resolve();

describe('WeaveFrameNode title edit', () => {
  let node: WeaveFrameNode;
  let mock: ReturnType<typeof createMockInstance>;
  let stage: Konva.Stage;
  let layer: Konva.Layer;
  let container: HTMLDivElement;
  let selectionPlugin: ReturnType<typeof makePluginMock>;
  let pointer: Konva.Vector2d | null;
  let lockResult: boolean;

  function make(config?: Partial<WeaveFrameProperties>) {
    node = new WeaveFrameNode({ config });
    mock = createMockInstance();

    container = document.createElement('div');
    document.body.appendChild(container);
    stage = new Konva.Stage({ container, width: 1200, height: 900 });
    layer = new Konva.Layer();
    stage.add(layer);
    stage.setAttr('upscaleScale', 1);
    pointer = null;
    vi.spyOn(stage, 'getPointerPosition').mockImplementation(
      () => pointer as Konva.Vector2d
    );

    selectionPlugin = makePluginMock();
    lockResult = true;

    mock.getStage = vi.fn().mockReturnValue(stage);
    mock.getStore = vi.fn().mockReturnValue({ getUser: () => ({ id: 'u' }) });
    mock.getInstanceRecursive = vi.fn().mockImplementation((n: unknown) => n);
    mock.getActiveAction = vi.fn().mockReturnValue(SELECTION_TOOL_ACTION_NAME);
    mock.getPlugin = vi.fn().mockImplementation((name: string) => {
      return name === 'nodesSelection' ? selectionPlugin : undefined;
    });
    mock.releaseNodesLock = vi.fn();
    mock.acquireNodesLock = vi.fn().mockImplementation(() =>
      lockResult ? { release: mock.releaseNodesLock } : null
    );
    mock.disablePlugin = vi.fn();
    mock.enablePlugin = vi.fn();
    mock.getEventsController = vi.fn().mockReturnValue(new AbortController());
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (node as any).instance = mock;
  }

  function render(overrides: Partial<WeaveFrameAttributes> = {}) {
    const frame = node.onRender(props(overrides)) as GroupFrame;
    layer.add(frame);
    return frame;
  }

  function select(frame: GroupFrame) {
    selectionPlugin.getSelectedNodes.mockReturnValue([frame]);
  }

  const titleOf = (frame: GroupFrame) =>
    frame.findOne('#frame-id-title') as Konva.Text;

  const inputEl = () =>
    container.querySelector('input') as HTMLInputElement | null;

  const eventsOf = (name: string) =>
    mock.emitEvent.mock.calls.filter(([ev]) => ev === name).map(([, p]) => p);

  async function openByDoubleClick(frame: GroupFrame) {
    select(frame);
    pointer = { x: 110, y: 100 - 10 };
    frame.dblClick();
    await flush();
    return inputEl() as HTMLInputElement;
  }

  function pressKey(input: HTMLInputElement, code: string) {
    const event = new KeyboardEvent('keydown', {
      code,
      key: code,
      bubbles: true,
      cancelable: true,
    });
    input.dispatchEvent(event);
    return event;
  }

  function pointerEvent(type: string, target: EventTarget) {
    const event = new Event(type, { bubbles: true, composed: true });
    target.dispatchEvent(event);
  }

  beforeEach(() => {
    make({ titleEdit: { enabled: true } });
  });

  afterEach(() => {
    container.remove();
    vi.restoreAllMocks();
  });

  describe('configuration', () => {
    it('T.1 title editing is off by default', () => {
      expect(WEAVE_FRAME_NODE_DEFAULT_CONFIG.titleEdit.enabled).toBe(false);
    });

    it('T.2 a configured titleEdit overrides the default', () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((node as any).config.titleEdit.enabled).toBe(true);
    });

    it('T.3 disabled: double-click and triggerTitleEdit do nothing', async () => {
      make();
      const frame = render();
      select(frame);
      pointer = { x: 110, y: 90 };
      frame.dblClick();
      expect(inputEl()).toBeNull();
      expect(node.triggerTitleEdit(frame)).toBe(false);
      expect(inputEl()).toBeNull();
      expect(mock.acquireNodesLock).not.toHaveBeenCalled();
    });
  });

  describe('activation', () => {
    it('A.1 double-click on the title of a selected frame opens the editor with the title selected', async () => {
      const frame = render();
      const input = await openByDoubleClick(frame);

      expect(input).not.toBeNull();
      expect(input.value).toBe('Test Frame');
      expect(input.selectionStart).toBe(0);
      expect(input.selectionEnd).toBe('Test Frame'.length);
      expect(eventsOf('onFrameTitleEditStart')).toEqual([
        { nodeId: 'frame-id' },
      ]);
    });

    it('A.2 double-click inside the frame body does nothing', async () => {
      const frame = render();
      select(frame);
      pointer = { x: 300, y: 300 };
      frame.dblClick();
      await flush();
      expect(inputEl()).toBeNull();
    });

    it('A.3 an unselected frame does not open', async () => {
      const frame = render();
      pointer = { x: 110, y: 90 };
      frame.dblClick();
      await flush();
      expect(inputEl()).toBeNull();
    });

    it('A.4 a second double-click while editing does not open another editor', async () => {
      const frame = render();
      await openByDoubleClick(frame);
      frame.dblClick();
      await flush();
      expect(container.querySelectorAll('input')).toHaveLength(1);
      expect(mock.acquireNodesLock).toHaveBeenCalledTimes(1);
    });

    it('A.5 triggerTitleEdit opens without a double-click', async () => {
      const frame = render();
      expect(node.triggerTitleEdit(frame)).toBe(true);
      await flush();
      expect(inputEl()?.value).toBe('Test Frame');
    });

    it('A.6 a refused lock does not open the editor', async () => {
      const frame = render();
      lockResult = false;
      expect(node.triggerTitleEdit(frame)).toBe(false);
      expect(inputEl()).toBeNull();
      expect(titleOf(frame).visible()).toBe(true);
      expect(eventsOf('onFrameTitleEditStart')).toHaveLength(0);
    });

    it('A.7 the lock uses the frame-title-edit operation on the frame', async () => {
      const frame = render();
      node.triggerTitleEdit(frame);
      expect(mock.acquireNodesLock).toHaveBeenCalledWith(['frame-id'], {
        operation: WEAVE_FRAME_TITLE_EDIT_LOCK_OPERATION,
      });
    });
  });

  describe('saving and cancelling', () => {
    it('S.1 Enter saves the trimmed text with one update and closes', async () => {
      const frame = render();
      const input = await openByDoubleClick(frame);
      input.value = '  Moodboard  ';
      pressKey(input, 'Enter');

      expect(mock.updateNode).toHaveBeenCalledTimes(1);
      expect(mock.updateNode.mock.calls[0][0].props.title).toBe('Moodboard');
      expect(inputEl()).toBeNull();
      expect(eventsOf('onFrameTitleEditEnd')).toEqual([
        { nodeId: 'frame-id', title: 'Moodboard', cancelled: false },
      ]);
    });

    it('S.2 a click outside saves', async () => {
      const frame = render();
      const input = await openByDoubleClick(frame);
      input.value = 'Outside';
      pointerEvent('pointerdown', document.body);
      pointerEvent('pointerup', document.body);

      expect(mock.updateNode).toHaveBeenCalledTimes(1);
      expect(mock.updateNode.mock.calls[0][0].props.title).toBe('Outside');
      expect(inputEl()).toBeNull();
    });

    it('S.3 Escape cancels and writes nothing', async () => {
      const frame = render();
      const input = await openByDoubleClick(frame);
      input.value = 'Discarded';
      pressKey(input, 'Escape');

      expect(mock.updateNode).not.toHaveBeenCalled();
      expect(frame.getAttr('title')).toBe('Test Frame');
      expect(inputEl()).toBeNull();
      expect(eventsOf('onFrameTitleEditEnd')).toEqual([
        { nodeId: 'frame-id', title: 'Test Frame', cancelled: true },
      ]);
    });

    it('S.4 an unchanged title writes nothing', async () => {
      const frame = render();
      const input = await openByDoubleClick(frame);
      pressKey(input, 'Enter');

      expect(mock.updateNode).not.toHaveBeenCalled();
      expect(eventsOf('onFrameTitleEditEnd')).toEqual([
        { nodeId: 'frame-id', title: 'Test Frame', cancelled: false },
      ]);
    });

    it('S.5 an empty title keeps the previous one', async () => {
      const frame = render();
      const input = await openByDoubleClick(frame);
      input.value = '   ';
      pressKey(input, 'Enter');

      expect(mock.updateNode).not.toHaveBeenCalled();
      expect(eventsOf('onFrameTitleEditEnd')).toEqual([
        { nodeId: 'frame-id', title: 'Test Frame', cancelled: true },
      ]);
    });

    it('S.6 a selection drag that ends outside the input keeps the editor open', async () => {
      const frame = render();
      const input = await openByDoubleClick(frame);
      pointerEvent('pointerdown', input);
      pointerEvent('pointerup', document.body);

      expect(inputEl()).toBe(input);
      expect(mock.updateNode).not.toHaveBeenCalled();
    });

    it('S.7 a click inside the input keeps the editor open', async () => {
      const frame = render();
      const input = await openByDoubleClick(frame);
      pointerEvent('pointerdown', input);
      pointerEvent('pointerup', input);
      expect(inputEl()).toBe(input);
    });

    it('S.7b works when the stage is inside a shadow DOM', async () => {
      const host = document.createElement('div');
      document.body.appendChild(host);
      host.attachShadow({ mode: 'open' }).appendChild(container);

      const frame = render();
      const input = await openByDoubleClick(frame);
      expect(input).not.toBeNull();

      pointerEvent('pointerdown', input);
      pointerEvent('pointerup', input);
      expect(container.querySelector('input')).toBe(input);

      input.value = 'In shadow';
      pointerEvent('pointerdown', document.body);
      pointerEvent('pointerup', document.body);
      expect(mock.updateNode).toHaveBeenCalledTimes(1);
      expect(container.querySelector('input')).toBeNull();
      host.remove();
    });

    it('S.8 Backspace and Delete never reach the canvas shortcuts', async () => {
      const frame = render();
      const input = await openByDoubleClick(frame);
      const onContainerKeydown = vi.fn();
      container.addEventListener('keydown', onContainerKeydown);
      const onWindowKeydown = vi.fn();
      window.addEventListener('keydown', onWindowKeydown);

      pressKey(input, 'Backspace');
      pressKey(input, 'Delete');
      pressKey(input, 'KeyA');

      expect(onContainerKeydown).not.toHaveBeenCalled();
      expect(onWindowKeydown).not.toHaveBeenCalled();
      window.removeEventListener('keydown', onWindowKeydown);
    });

    it('S.9 the saved title is applied to the frame right away', async () => {
      const frame = render();
      const input = await openByDoubleClick(frame);
      input.value = 'Fresh';
      pressKey(input, 'Enter');

      expect(frame.getAttr('title')).toBe('Fresh');
      expect(titleOf(frame).text()).toBe('Fresh');
    });

    it('S.10 closing twice does not write twice', async () => {
      const frame = render();
      const input = await openByDoubleClick(frame);
      input.value = 'Once';
      pressKey(input, 'Enter');
      node.triggerTitleEdit(frame);
      await flush();
      expect(mock.updateNode).toHaveBeenCalledTimes(1);
    });
  });

  describe('lifecycle', () => {
    it('L.1 hides the canvas title while editing and shows it after', async () => {
      const frame = render();
      const input = await openByDoubleClick(frame);
      expect(titleOf(frame).visible()).toBe(false);
      pressKey(input, 'Escape');
      expect(titleOf(frame).visible()).toBe(true);
    });

    it('L.2 releases the lock on save and on cancel', async () => {
      const frame = render();
      let input = await openByDoubleClick(frame);
      pressKey(input, 'Escape');
      expect(mock.releaseNodesLock).toHaveBeenCalledTimes(1);

      input = await openByDoubleClick(frame);
      input.value = 'Next';
      pressKey(input, 'Enter');
      expect(mock.releaseNodesLock).toHaveBeenCalledTimes(2);
    });

    it('L.3 suspends the node selection while editing and restores it', async () => {
      const frame = render();
      const input = await openByDoubleClick(frame);
      expect(mock.disablePlugin).toHaveBeenCalledWith('nodesSelection');

      pressKey(input, 'Escape');
      expect(mock.enablePlugin).toHaveBeenCalledWith('nodesSelection');
      await new Promise((resolve) => requestAnimationFrame(resolve));
      expect(selectionPlugin.setSelectedNodes).toHaveBeenCalledWith([frame]);
    });

    it('L.4 removes the stage listeners when it closes', async () => {
      const frame = render();
      const input = await openByDoubleClick(frame);
      pressKey(input, 'Escape');

      const before = input.style.left;
      stage.x(500);
      await microtasks();
      expect(input.style.left).toBe(before);
    });

    it('L.5 destroying the frame while editing closes the editor without writing', async () => {
      const frame = render();
      await openByDoubleClick(frame);
      node.onDestroy(frame);

      expect(inputEl()).toBeNull();
      expect(mock.updateNode).not.toHaveBeenCalled();
      expect(mock.releaseNodesLock).toHaveBeenCalledTimes(1);
    });

    it('L.6 a remote update does not overwrite the text being typed', async () => {
      const frame = render();
      const input = await openByDoubleClick(frame);
      input.value = 'Typing';

      node.onUpdate(frame, props({ title: 'Remote title' }));

      expect(input.value).toBe('Typing');
      expect(titleOf(frame).visible()).toBe(false);
      expect(titleOf(frame).text()).toBe('Remote title');
    });
  });

  describe('position and size', () => {
    const expectedAt = (frame: GroupFrame, upscale = 1) => {
      const title = titleOf(frame);
      const pos = title.getAbsoluteTransform().point({ x: 0, y: 0 });
      const scale = title.getAbsoluteScale();
      return {
        left: pos.x * upscale,
        top: pos.y * upscale,
        height: title.height() * scale.y * upscale,
        fontSize: title.fontSize() * scale.x * upscale,
      };
    };

    const actual = (input: HTMLInputElement) => ({
      left: parseFloat(input.style.left),
      top: parseFloat(input.style.top),
      height: parseFloat(input.style.height),
      fontSize: parseFloat(input.style.fontSize),
    });

    it('P.1 sits over the title at zoom 1', async () => {
      const frame = render();
      const input = await openByDoubleClick(frame);
      expect(actual(input)).toEqual(expectedAt(frame));
    });

    it('P.2 follows zoom and pan', async () => {
      const frame = render();
      const input = await openByDoubleClick(frame);

      stage.scale({ x: 2, y: 2 });
      await microtasks();
      expect(actual(input)).toEqual(expectedAt(frame));
      expect(actual(input).fontSize).toBeCloseTo(40);

      stage.position({ x: 50, y: 70 });
      await microtasks();
      expect(actual(input)).toEqual(expectedAt(frame));

      stage.scale({ x: 0.5, y: 0.5 });
      await microtasks();
      expect(actual(input)).toEqual(expectedAt(frame));
    });

    it('P.3 applies the upscale scale', async () => {
      stage.setAttr('upscaleScale', 2);
      const frame = render();
      const input = await openByDoubleClick(frame);
      expect(actual(input)).toEqual(expectedAt(frame, 2));
      expect(actual(input).fontSize).toBeCloseTo(40);
    });

    it('P.4 screen sizing keeps the on-screen size and follows zoom', async () => {
      make({ titleEdit: { enabled: true }, titleSizing: 'screen' });
      const frame = render();
      const input = await openByDoubleClick(frame);
      expect(actual(input)).toEqual(expectedAt(frame));

      stage.scale({ x: 0.5, y: 0.5 });
      await microtasks();
      expect(actual(input)).toEqual(expectedAt(frame));
    });

    it('P.5 uses the frame font', async () => {
      make({
        titleEdit: { enabled: true },
        fontFamily: 'Georgia',
        fontStyle: 'italic bold',
        fontColor: '#ff0000',
      });
      const frame = render();
      const input = await openByDoubleClick(frame);
      expect(input.style.fontFamily).toContain('Georgia');
      expect(input.style.fontWeight).toBe('bold');
      expect(input.style.fontStyle).toBe('italic');
      expect(input.style.color).toBe('rgb(255, 0, 0)');
    });

    it('P.6 is at least as wide as the frame and as the whole title', async () => {
      vi.spyOn(Konva.Text.prototype, 'getTextWidth').mockReturnValue(3000);
      const frame = render({ title: 'x'.repeat(300) });
      const input = await openByDoubleClick(frame);
      expect(parseFloat(input.style.width)).toBeGreaterThanOrEqual(3000);
    });

    it('P.7 is at least as wide as the frame for a short title', async () => {
      const frame = render({ title: 'ab' });
      const input = await openByDoubleClick(frame);
      expect(parseFloat(input.style.width)).toBeGreaterThanOrEqual(W);
    });
  });
});
