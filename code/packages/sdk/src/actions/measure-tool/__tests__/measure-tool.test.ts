// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment node

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// ── Hoisted Konva shape mocks ──────────────────────────────────────────────────
const { MockGroup, MockLine, MockCircle } = vi.hoisted(() => {
  const makeGroupInstance = () => ({
    add: vi.fn(),
    scale: vi.fn(),
    position: vi.fn(),
    moveToTop: vi.fn(),
    destroy: vi.fn(),
  });

  const makeLineInstance = () => ({
    points: vi.fn(),
    visible: vi.fn(),
    x: vi.fn().mockReturnValue(10),
    y: vi.fn().mockReturnValue(20),
    moveToBottom: vi.fn(),
    destroy: vi.fn(),
  });

  const makeCircleInstance = () => ({
    x: vi.fn().mockReturnValue(50),
    y: vi.fn().mockReturnValue(75),
    moveToTop: vi.fn(),
    destroy: vi.fn(),
  });

  const MockGroup = vi.fn().mockImplementation(function () {
    return makeGroupInstance();
  });
  const MockLine = vi.fn().mockImplementation(function () {
    return makeLineInstance();
  });
  const MockCircle = vi.fn().mockImplementation(function () {
    return makeCircleInstance();
  });

  return { MockGroup, MockLine, MockCircle };
});

vi.mock('@/weave', () => ({ Weave: class Weave {} }));
vi.mock('@/plugins/nodes-selection/nodes-selection', () => ({
  WeaveNodesSelectionPlugin: class WeaveNodesSelectionPlugin {},
}));
vi.mock('konva', () => ({
  default: { Group: MockGroup, Line: MockLine, Circle: MockCircle },
}));
vi.mock('uuid', () => ({ v4: vi.fn().mockReturnValue('test-uuid') }));
vi.mock('@/utils/utils', () => ({
  mergeExceptArrays: vi.fn((a: Record<string, unknown>, b: Record<string, unknown>) => ({ ...a, ...b })),
}));
vi.mock('@/nodes/measure/snap-session', () => ({
  WeaveMeasureSnapSession: vi.fn().mockImplementation(function () {
    return { resolve: (point: unknown) => point, getOutwardOrientation: vi.fn(), clear: vi.fn() };
  }),
}));

if (typeof (globalThis as Record<string, unknown>)['window'] === 'undefined') {
  (globalThis as Record<string, unknown>)['window'] = globalThis;
}

import { type R } from '../../__tests__/shared/action.test-helpers';
import { WeaveMeasureToolAction } from '../measure-tool';
import { MEASURE_TOOL_ACTION_NAME, MEASURE_TOOL_STATE } from '../constants';
import { SELECTION_TOOL_ACTION_NAME } from '../../selection-tool/constants';

function makeMockWeave() {
  const windowHandlers: Record<string, (e?: unknown) => void> = {};
  const stageHandlers: Record<string, (e?: unknown) => void> = {};
  const instanceHandlers: Record<string, (e?: unknown) => void> = {};
  const onceHandlers: Record<string, (e?: unknown) => void> = {};

  const stageContainer = {
    tabIndex: 0,
    focus: vi.fn(),
    blur: vi.fn(),
    style: { cursor: '' },
  };

  const mockFoundNode = {
    getAttrs: vi.fn().mockReturnValue({ id: 'test-uuid' }),
    id: vi.fn().mockReturnValue('test-uuid'),
  };

  const mainLayer = {
    findOne: vi.fn().mockReturnValue(mockFoundNode),
    id: vi.fn().mockReturnValue('mainLayer'),
  };

  const utilityLayer = { add: vi.fn(), batchDraw: vi.fn() };

  const mockMeasureContainer = {
    id: vi.fn().mockReturnValue('someContainer'),
    getAttrs: vi.fn().mockReturnValue({ id: 'someContainer' }),
  };

  const stage = {
    container: vi.fn().mockReturnValue(stageContainer),
    on: vi.fn((event: string, handler: (e?: unknown) => void) => {
      stageHandlers[event] = handler;
    }),
    off: vi.fn(),
    findOne: vi.fn().mockReturnValue(mockFoundNode),
    getRelativePointerPosition: vi.fn().mockReturnValue({ x: 100, y: 200 }),
    scaleX: vi.fn().mockReturnValue(1),
    scaleY: vi.fn().mockReturnValue(1),
  };

  const transformer = { hide: vi.fn() };
  const selectionPlugin = {
    getTransformer: vi.fn().mockReturnValue(transformer),
    setSelectedNodes: vi.fn(),
  };

  const nodeHandler = {
    create: vi.fn().mockReturnValue({ id: 'test-uuid' }),
    getInteractionConfig: vi.fn().mockReturnValue({
      snapping: { enabled: true, tolerance: 5 },
      separationStep: 10,
    }),
    findContainer: vi.fn().mockReturnValue(undefined),
    createPreview: vi.fn().mockReturnValue({ destroy: vi.fn() }),
    updatePreview: vi.fn(),
  };

  return {
    getStage: vi.fn().mockReturnValue(stage),
    getPlugin: vi.fn().mockReturnValue(selectionPlugin),
    getMousePointer: vi.fn().mockReturnValue({
      mousePoint: { x: 50, y: 75 },
      container: mockMeasureContainer,
      measureContainer: mockMeasureContainer,
    }),
    getNodeHandler: vi.fn().mockReturnValue(nodeHandler),
    getMainLayer: vi.fn().mockReturnValue(mainLayer),
    getEventsController: vi.fn().mockReturnValue(new AbortController()),
    getActiveAction: vi.fn().mockReturnValue(MEASURE_TOOL_ACTION_NAME),
    getUtilityLayer: vi.fn().mockReturnValue(utilityLayer),
    emitEvent: vi.fn(),
    addNode: vi.fn(),
    triggerAction: vi.fn(),
    addEventListener: vi.fn((event: string, handler: (e?: unknown) => void) => {
      instanceHandlers[event] = handler;
    }),
    addOnceEventListener: vi.fn((event: string, handler: (e?: unknown) => void) => {
      onceHandlers[event] = handler;
    }),
    removeEventListener: vi.fn(),
    // Internal references
    _stageContainer: stageContainer,
    _stageHandlers: stageHandlers,
    _windowHandlers: windowHandlers,
    _instanceHandlers: instanceHandlers,
    _onceHandlers: onceHandlers,
    _selectionPlugin: selectionPlugin,
    _transformer: transformer,
    _foundNode: mockFoundNode,
    _utilityLayer: utilityLayer,
    _mainLayer: mainLayer,
    _stage: stage,
    _nodeHandler: nodeHandler,
    _measureContainer: mockMeasureContainer,
  };
}

describe('WeaveMeasureToolAction', () => {
  let action: WeaveMeasureToolAction;
  let mockWeave: ReturnType<typeof makeMockWeave>;
  let capturedKeydownHandler: ((e: KeyboardEvent) => void) | undefined;

  beforeEach(() => {
    MockGroup.mockClear();
    MockLine.mockClear();
    MockCircle.mockClear();

    action = new WeaveMeasureToolAction();
    mockWeave = makeMockWeave();
    (action as unknown as R)['instance'] = mockWeave;
    (action as unknown as R)['cancelAction'] = vi.fn();

    // Stub global addEventListener to capture keydown handler
    capturedKeydownHandler = undefined;
    vi.stubGlobal('addEventListener', vi.fn((type: string, handler: unknown) => {
      if (type === 'keydown') {
        capturedKeydownHandler = handler as (e: KeyboardEvent) => void;
      }
    }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  function triggerAction() {
    const cancelFn = vi.fn();
    (action as unknown as R)['cancelAction'] = cancelFn;
    action.trigger(cancelFn);
    return cancelFn;
  }

  // ── Suite 1: constructor / initialize ─────────────────────────────────────────
  describe('Suite 1: constructor / initialize', () => {
    it('1.1 no params → config defined with defaults', () => {
      expect((action as unknown as R)['config']).toBeDefined();
    });

    it('1.2 with params → merged config (custom stroke)', () => {
      const custom = new WeaveMeasureToolAction({ config: { style: { stroke: '#FF0000' } } });
      expect((custom as unknown as R)['config']).toBeDefined();
    });

    it('1.3 initialize() sets all fields to defaults', () => {
      expect((action as unknown as R)['initialized']).toBe(false);
      expect((action as unknown as R)['state']).toBe(MEASURE_TOOL_STATE.IDLE);
      expect((action as unknown as R)['measureId']).toBeNull();
      expect((action as unknown as R)['fromPoint']).toBeNull();
      expect((action as unknown as R)['toPoint']).toBeNull();
      expect((action as unknown as R)['crosshairCursor']).toBeNull();
      expect((action as unknown as R)['firstPoint']).toBeNull();
      expect((action as unknown as R)['measureLine']).toBeNull();
    });

    it('1.4 onPropsChange is undefined', () => {
      expect((action as unknown as R)['onPropsChange']).toBeUndefined();
    });

    it('1.5 onInit is undefined', () => {
      expect((action as unknown as R)['onInit']).toBeUndefined();
    });
  });

  // ── Suite 2: getName / initProps ──────────────────────────────────────────────
  describe('Suite 2: getName / initProps', () => {
    it('2.1 getName returns MEASURE_TOOL_ACTION_NAME', () => {
      expect(action.getName()).toBe(MEASURE_TOOL_ACTION_NAME);
    });

    it('2.2 initProps returns defaults', () => {
      expect(action.initProps()).toEqual({
        orientation: -1,
        separation: 0,
        unit: 'cm',
        unitPerPixel: 10,
      });
    });
  });

  // ── Suite 3: trigger ──────────────────────────────────────────────────────────
  describe('Suite 3: trigger', () => {
    it('3.1 !instance → throws Error', () => {
      (action as unknown as R)['instance'] = undefined;
      expect(() => action.trigger(vi.fn())).toThrow('Instance not defined');
    });

    it('3.2 !initialized → setupEvents called (stage.on pointerclick registered)', () => {
      triggerAction();
      expect(mockWeave._stage.on).toHaveBeenCalledWith('pointerclick', expect.any(Function));
      expect((action as unknown as R)['initialized']).toBe(true);
    });

    it('3.3 already initialized → setupEvents NOT called again', () => {
      triggerAction();
      expect((action as unknown as R)['initialized']).toBe(true);
      // Verify window.addEventListener was called only once (for keydown in setupEvents)
      // The second trigger should not add another keydown listener
      const addEventListenerMock = (globalThis.addEventListener as ReturnType<typeof vi.fn>);
      const keydownCallsAfterFirst = addEventListenerMock.mock.calls.filter(([t]) => t === 'keydown').length;
      triggerAction();
      const keydownCallsAfterSecond = addEventListenerMock.mock.calls.filter(([t]) => t === 'keydown').length;
      expect(keydownCallsAfterSecond).toBe(keydownCallsAfterFirst);
    });

    it('3.4 selectionPlugin present → setSelectedNodes([])', () => {
      triggerAction();
      expect(mockWeave._selectionPlugin.setSelectedNodes).toHaveBeenCalledWith([]);
    });

    it('3.5 selectionPlugin absent → no error', () => {
      mockWeave.getPlugin.mockReturnValue(null);
      expect(() => triggerAction()).not.toThrow();
    });

    it('3.6 addMeasure called → state = SET_FROM', () => {
      triggerAction();
      expect((action as unknown as R)['state']).toBe(MEASURE_TOOL_STATE.SET_FROM);
    });
  });

  // ── Suite 4: addMeasure / onZoomChange ────────────────────────────────────────
  describe('Suite 4: addMeasure / onZoomChange', () => {
    beforeEach(() => {
      triggerAction();
    });

    it('4.1 selectionPlugin present → tr.hide() called', () => {
      expect(mockWeave._transformer.hide).toHaveBeenCalled();
    });

    it('4.2 selectionPlugin absent → no error', () => {
      mockWeave.getPlugin.mockReturnValue(null);
      (action as unknown as R)['initialized'] = false;
      expect(() => triggerAction()).not.toThrow();
    });

    it('4.3 addEventListener("onZoomChange", ...) registered', () => {
      expect(mockWeave.addEventListener).toHaveBeenCalledWith('onZoomChange', expect.any(Function));
    });

    it('4.4 onZoomChange callback + crosshairCursor present → scale set', () => {
      const mockCursor = MockGroup.mock.results[0].value as ReturnType<typeof MockGroup>;
      (action as unknown as R)['crosshairCursor'] = mockCursor;
      mockWeave._instanceHandlers['onZoomChange']?.();
      expect(mockCursor.scale).toHaveBeenCalledWith({
        x: expect.any(Number),
        y: expect.any(Number),
      });
    });

    it('4.5 onZoomChange callback + crosshairCursor null → no error', () => {
      (action as unknown as R)['crosshairCursor'] = null;
      expect(() => mockWeave._instanceHandlers['onZoomChange']?.()).not.toThrow();
    });
  });

  // ── Suite 5: buildCrosshairCursor ─────────────────────────────────────────────
  describe('Suite 5: buildCrosshairCursor', () => {
    beforeEach(() => {
      triggerAction();
    });

    it('5.1 MockGroup created + 2 MockLines + group added to utilityLayer', () => {
      expect(MockGroup).toHaveBeenCalledTimes(1);
      expect(MockLine).toHaveBeenCalledTimes(2);
      expect(mockWeave._utilityLayer.add).toHaveBeenCalled();
    });

    it('5.2 pointermove.measureTool: pos + crosshairCursor → position() + moveToTop()', () => {
      const mockCursor = MockGroup.mock.results[0].value as ReturnType<typeof MockGroup>;
      (action as unknown as R)['crosshairCursor'] = mockCursor;
      mockWeave._stageHandlers['pointermove.measureTool']?.();
      expect(mockCursor.position).toHaveBeenCalledWith({ x: 100, y: 200 });
      expect(mockCursor.moveToTop).toHaveBeenCalled();
    });

    it('5.3 pointermove.measureTool: crosshairCursor null → no position call', () => {
      (action as unknown as R)['crosshairCursor'] = null;
      expect(() => mockWeave._stageHandlers['pointermove.measureTool']?.()).not.toThrow();
      const mockCursor = MockGroup.mock.results[0].value as ReturnType<typeof MockGroup>;
      expect(mockCursor.position).not.toHaveBeenCalled();
    });

    it('5.4 pointermove.measureTool: pos null → no position call', () => {
      const mockCursor = MockGroup.mock.results[0].value as ReturnType<typeof MockGroup>;
      (action as unknown as R)['crosshairCursor'] = mockCursor;
      mockWeave._stage.getRelativePointerPosition.mockReturnValue(null);
      mockWeave._stageHandlers['pointermove.measureTool']?.();
      expect(mockCursor.position).not.toHaveBeenCalled();
    });
  });

  // ── Suite 6: keydown handler ──────────────────────────────────────────────────
  describe('Suite 6: keydown handler', () => {
    beforeEach(() => {
      triggerAction();
    });

    it('6.1 Escape + active=measureTool → cancelAction called', () => {
      const cancelFn = (action as unknown as R)['cancelAction'] as ReturnType<typeof vi.fn>;
      capturedKeydownHandler?.({ code: 'Escape' } as KeyboardEvent);
      expect(cancelFn).toHaveBeenCalled();
    });

    it('6.2 Escape + active≠measureTool → cancelAction NOT called', () => {
      mockWeave.getActiveAction.mockReturnValue('otherTool');
      const cancelFn = (action as unknown as R)['cancelAction'] as ReturnType<typeof vi.fn>;
      capturedKeydownHandler?.({ code: 'Escape' } as KeyboardEvent);
      expect(cancelFn).not.toHaveBeenCalled();
    });

    it('6.3 non-Escape → cancelAction NOT called', () => {
      const cancelFn = (action as unknown as R)['cancelAction'] as ReturnType<typeof vi.fn>;
      capturedKeydownHandler?.({ code: 'Enter' } as KeyboardEvent);
      expect(cancelFn).not.toHaveBeenCalled();
    });
  });

  // ── Suite 7: pointermove handler ──────────────────────────────────────────────
  describe('Suite 7: pointermove handler', () => {
    beforeEach(() => {
      triggerAction();
    });

    it('7.1 state=IDLE → early return (cursor NOT set)', () => {
      (action as unknown as R)['state'] = MEASURE_TOOL_STATE.IDLE;
      mockWeave._stageContainer.style.cursor = '';
      mockWeave._stageHandlers['pointermove']?.();
      expect(mockWeave._stageContainer.style.cursor).toBe('');
    });

    it('7.2 state=SET_FROM → setCursor called but no measureLine.points update', () => {
      (action as unknown as R)['state'] = MEASURE_TOOL_STATE.SET_FROM;
      mockWeave._stageHandlers['pointermove']?.();
      expect(mockWeave._stageContainer.style.cursor).toBe('none');
    });

    it('7.3 state=SET_TO → the preview line follows the pointer', () => {
      mockWeave._stageHandlers['pointerclick']?.();
      const mockLine = MockLine.mock.results.at(-1)?.value as ReturnType<typeof MockLine>;
      mockWeave._stageHandlers['pointermove']?.();
      // stage pointer {100,200}, line at {10,20}
      expect(mockLine.points).toHaveBeenCalledWith([0, 0, 90, 180]);
      expect(mockWeave._stageContainer.style.cursor).toBe('none');
    });
  });

  // ── Suite 7b: modifiers without moving ────────────────────────────────────────
  describe('Suite 7b: modifiers without moving', () => {
    it('7b.1 pressing and releasing a modifier updates the preview', () => {
      triggerAction();
      mockWeave._stageHandlers['pointerclick']?.();
      mockWeave._stageHandlers['pointermove']?.();
      const resolve = vi.fn((point: unknown) => point);
      (action as unknown as R)['snapSession'] = { resolve, clear: vi.fn() };

      capturedKeydownHandler?.({ code: 'ShiftLeft', key: 'Shift', shiftKey: true } as KeyboardEvent);
      expect(resolve).toHaveBeenLastCalledWith(
        { x: 100, y: 200 },
        expect.objectContaining({ shift: true, bypass: false, anchor: { x: 100, y: 200 } })
      );

      capturedKeydownHandler?.({ code: 'MetaLeft', key: 'Meta', metaKey: true } as KeyboardEvent);
      expect(resolve).toHaveBeenLastCalledWith(
        { x: 100, y: 200 },
        expect.objectContaining({ shift: false, bypass: true })
      );
    });

    it('7b.2 cancelling clears the snap marker and guides', () => {
      triggerAction();
      const clear = vi.fn();
      (action as unknown as R)['snapSession'] = { resolve: vi.fn(), clear };
      action.cleanup();
      expect(clear).toHaveBeenCalled();
    });
  });

  // ── Suite 8: pointerclick handler ─────────────────────────────────────────────
  describe('Suite 8: pointerclick handler', () => {
    beforeEach(() => {
      triggerAction();
    });

    it('8.1 state=IDLE → early return (no state change)', () => {
      (action as unknown as R)['state'] = MEASURE_TOOL_STATE.IDLE;
      mockWeave._stageHandlers['pointerclick']?.();
      expect((action as unknown as R)['state']).toBe(MEASURE_TOOL_STATE.IDLE);
    });

    it('8.2 state=SET_FROM → handleSetFrom called (state→SET_TO)', () => {
      (action as unknown as R)['state'] = MEASURE_TOOL_STATE.SET_FROM;
      mockWeave._stageHandlers['pointerclick']?.();
      expect((action as unknown as R)['state']).toBe(MEASURE_TOOL_STATE.SET_TO);
    });

    it('8.3 state=SET_TO → measure created (state→FINISHED)', () => {
      (action as unknown as R)['state'] = MEASURE_TOOL_STATE.SET_TO;
      (action as unknown as R)['fromPoint'] = { x: 0, y: 0 };
      mockWeave._stageHandlers['pointerclick']?.();
      expect((action as unknown as R)['state']).toBe(MEASURE_TOOL_STATE.FINISHED);
    });
  });

  // ── Suite 9: handleSetFrom ────────────────────────────────────────────────────
  describe('Suite 9: handleSetFrom', () => {
    beforeEach(() => {
      triggerAction();
    });

    it('9.1 marks the first point', () => {
      MockCircle.mockClear();
      mockWeave._stageHandlers['pointerclick']?.();
      expect(MockCircle).toHaveBeenCalledWith(
        expect.objectContaining({ x: 100, y: 200, radius: 6 })
      );
      expect(mockWeave._utilityLayer.add).toHaveBeenCalledTimes(3);
      expect((action as unknown as R)['state']).toBe(MEASURE_TOOL_STATE.SET_TO);
    });

    it('9.2 no pointer position → the origin', () => {
      mockWeave._stage.getRelativePointerPosition.mockReturnValue(null);
      mockWeave._stageHandlers['pointerclick']?.();
      expect((action as unknown as R)['fromPoint']).toEqual({ x: 0, y: 0 });
    });
  });

  // ── Suite 10: second point ────────────────────────────────────────────────────
  describe('Suite 10: second point', () => {
    const click = (x: number, y: number, evt?: Record<string, unknown>) => {
      mockWeave._stage.getRelativePointerPosition.mockReturnValue({ x, y });
      mockWeave._stageHandlers['pointerclick']?.(evt ? { evt } : undefined);
    };

    beforeEach(() => {
      triggerAction();
    });

    it('10.1 creates a measure with the default gap on the main layer', () => {
      click(10, 10);
      click(110, 10);
      expect(mockWeave._nodeHandler.create).toHaveBeenCalledWith(
        'test-uuid',
        expect.objectContaining({
          fromPoint: { x: 10, y: 10 },
          toPoint: { x: 110, y: 10 },
          separation: 20,
          orientation: -1,
        })
      );
      expect(mockWeave.addNode).toHaveBeenCalledWith(expect.any(Object), 'mainLayer');
    });

    it('10.2 a second click on the first point is ignored', () => {
      click(10, 10);
      click(10.5, 10);
      expect(mockWeave.addNode).not.toHaveBeenCalled();
      expect((action as unknown as R)['state']).toBe(MEASURE_TOOL_STATE.SET_TO);
    });

    it('10.3 adds it to the container that holds it, in local points', () => {
      const container = {
        id: () => 'frame-1',
        getAbsoluteTransform: () => ({
          copy: () => ({
            invert: () => ({
              point: (p: { x: number; y: number }) => ({ x: p.x - 5, y: p.y - 5 }),
            }),
          }),
        }),
      };
      mockWeave._nodeHandler.findContainer.mockReturnValue(container);
      click(10, 10);
      click(110, 10);
      expect(mockWeave._nodeHandler.create).toHaveBeenCalledWith(
        'test-uuid',
        expect.objectContaining({
          fromPoint: { x: 5, y: 5 },
          toPoint: { x: 105, y: 5 },
        })
      );
      expect(mockWeave.addNode).toHaveBeenCalledWith(expect.any(Object), 'frame-1');
    });

    it('10.4 cancels the action once the measure is rendered', () => {
      click(10, 10);
      click(110, 10);
      const cancel = (action as unknown as R)['cancelAction'] as ReturnType<typeof vi.fn>;
      mockWeave._instanceHandlers['onNodeRenderedAdded']?.({ getAttrs: () => ({ id: 'other' }) });
      expect(cancel).not.toHaveBeenCalled();
      mockWeave._instanceHandlers['onNodeRenderedAdded']?.({ getAttrs: () => ({ id: 'test-uuid' }) });
      expect(cancel).toHaveBeenCalled();
    });

    it('10.5 no node handler → nothing is added', () => {
      mockWeave.getNodeHandler.mockReturnValue(null);
      click(10, 10);
      click(110, 10);
      expect(mockWeave.addNode).not.toHaveBeenCalled();
    });
  });

  // ── Suite 11: three-click mode ────────────────────────────────────────────────
  describe('Suite 11: three-click mode', () => {
    const at = (event: string, x: number, y: number, evt?: Record<string, unknown>) => {
      mockWeave._stage.getRelativePointerPosition.mockReturnValue({ x, y });
      mockWeave._stageHandlers[event]?.(evt ? { evt } : undefined);
    };
    const created = () => mockWeave._nodeHandler.create.mock.calls[0]?.[1];

    beforeEach(() => {
      (action as unknown as R)['config'] = { mode: 'three-click', style: { stroke: '#FF3366' } };
      triggerAction();
      at('pointerclick', 0, 0);
      at('pointerclick', 100, 0);
    });

    it('11.1 the second click only previews', () => {
      expect((action as unknown as R)['state']).toBe(MEASURE_TOOL_STATE.SET_OFFSET);
      expect(mockWeave._nodeHandler.createPreview).toHaveBeenCalled();
      expect(mockWeave.addNode).not.toHaveBeenCalled();
    });

    it('11.2 the preview follows the pointer', () => {
      at('pointermove', 50, 40);
      expect(mockWeave._nodeHandler.updatePreview).toHaveBeenLastCalledWith(
        expect.anything(),
        expect.objectContaining({ separation: 40, orientation: 1 })
      );
    });

    it('11.3 places the measure below the segment', () => {
      at('pointerclick', 50, 40);
      expect(created()).toMatchObject({ separation: 40, orientation: 1 });
    });

    it('11.4 places the measure above the segment', () => {
      at('pointerclick', 50, -40);
      expect(created()).toMatchObject({ separation: 40, orientation: -1 });
    });

    it('11.5 Shift steps the separation', () => {
      at('pointerclick', 50, 27, { shiftKey: true });
      expect(created()).toMatchObject({ separation: 30 });
    });

    it('11.6 Shift steps the separation by the configured step', () => {
      mockWeave._nodeHandler.getInteractionConfig.mockReturnValue({
        snapping: { enabled: true, tolerance: 5 },
        separationStep: 25,
      });
      at('pointerclick', 50, 40, { shiftKey: true });
      expect(created()).toMatchObject({ separation: 50 });
    });

    it('11.7 cancelling leaves no preview', () => {
      const preview = mockWeave._nodeHandler.createPreview.mock.results[0].value;
      action.cleanup();
      expect(preview.destroy).toHaveBeenCalled();
      expect(mockWeave.addNode).not.toHaveBeenCalled();
    });
  });

  // ── Suite 12: setCursor / setFocusStage ───────────────────────────────────────
  describe('Suite 12: setCursor / setFocusStage', () => {
    beforeEach(() => {
      triggerAction();
    });

    it('12.1 setCursor() → stageContainer.style.cursor = "none"', () => {
      (action as unknown as R)['setCursor']();
      expect(mockWeave._stageContainer.style.cursor).toBe('none');
    });

    it('12.2 setFocusStage() → tabIndex=1, blur(), focus()', () => {
      (action as unknown as R)['setFocusStage']();
      expect(mockWeave._stageContainer.tabIndex).toBe(1);
      expect(mockWeave._stageContainer.blur).toHaveBeenCalled();
      expect(mockWeave._stageContainer.focus).toHaveBeenCalled();
    });
  });

  // ── Suite 13: cleanup ─────────────────────────────────────────────────────────
  describe('Suite 13: cleanup', () => {
    beforeEach(() => {
      triggerAction();
    });

    it('13.1 cursor → "default"', () => {
      action.cleanup();
      expect(mockWeave._stageContainer.style.cursor).toBe('default');
    });

    it('13.2 stage.off("pointermove.measureTool") called', () => {
      action.cleanup();
      expect(mockWeave._stage.off).toHaveBeenCalledWith('pointermove.measureTool');
    });

    it('13.3 selectionPlugin + node found → setSelectedNodes([node]) + triggerAction(SELECTION)', () => {
      (action as unknown as R)['measureId'] = 'test-uuid';
      action.cleanup();
      expect(mockWeave._selectionPlugin.setSelectedNodes).toHaveBeenCalledWith([mockWeave._foundNode]);
      expect(mockWeave.triggerAction).toHaveBeenCalledWith(SELECTION_TOOL_ACTION_NAME);
    });

    it('13.4 selectionPlugin + node NOT found → setSelectedNodes NOT called', () => {
      mockWeave._stage.findOne.mockReturnValue(null);
      (action as unknown as R)['measureId'] = 'test-uuid';
      (mockWeave._selectionPlugin.setSelectedNodes as ReturnType<typeof vi.fn>).mockClear();
      action.cleanup();
      expect(mockWeave._selectionPlugin.setSelectedNodes).not.toHaveBeenCalled();
    });

    it('13.5 selectionPlugin absent → no error', () => {
      mockWeave.getPlugin.mockReturnValue(null);
      expect(() => action.cleanup()).not.toThrow();
    });

    it('13.6 crosshairCursor present → destroy() called', () => {
      const mockCursor = MockGroup.mock.results[0].value as ReturnType<typeof MockGroup>;
      (action as unknown as R)['crosshairCursor'] = mockCursor;
      action.cleanup();
      expect(mockCursor.destroy).toHaveBeenCalled();
    });

    it('13.7 crosshairCursor null → no error', () => {
      (action as unknown as R)['crosshairCursor'] = null;
      expect(() => action.cleanup()).not.toThrow();
    });

    it('13.8 firstPoint present → destroy() called', () => {
      const mockCircle = { x: vi.fn(), y: vi.fn(), moveToTop: vi.fn(), destroy: vi.fn() };
      (action as unknown as R)['firstPoint'] = mockCircle;
      action.cleanup();
      expect(mockCircle.destroy).toHaveBeenCalled();
    });

    it('13.9 firstPoint null → no error', () => {
      (action as unknown as R)['firstPoint'] = null;
      expect(() => action.cleanup()).not.toThrow();
    });

    it('13.10 measureLine present → destroy() called', () => {
      const mockLine = { x: vi.fn(), y: vi.fn(), points: vi.fn(), moveToBottom: vi.fn(), destroy: vi.fn() };
      (action as unknown as R)['measureLine'] = mockLine;
      action.cleanup();
      expect(mockLine.destroy).toHaveBeenCalled();
    });

    it('13.11 measureLine null → no error', () => {
      (action as unknown as R)['measureLine'] = null;
      expect(() => action.cleanup()).not.toThrow();
    });

    it('13.12 all fields reset after cleanup', () => {
      (action as unknown as R)['measureId'] = 'test-uuid';
      (action as unknown as R)['fromPoint'] = { x: 1, y: 2 };
      (action as unknown as R)['state'] = MEASURE_TOOL_STATE.SET_TO;
      action.cleanup();
      expect((action as unknown as R)['initialCursor']).toBeNull();
      expect((action as unknown as R)['measureId']).toBeNull();
      expect((action as unknown as R)['fromPoint']).toBeNull();
      expect((action as unknown as R)['firstPoint']).toBeNull();
      expect((action as unknown as R)['measureLine']).toBeNull();
      expect((action as unknown as R)['state']).toBe(MEASURE_TOOL_STATE.IDLE);
    });
  });
  describe('linear direction', () => {
    const create = (
      points: { x: number; y: number }[],
      config: Record<string, unknown> = {}
    ) => {
      action = new WeaveMeasureToolAction({ config });
      (action as unknown as R)['instance'] = mockWeave;
      action.trigger(vi.fn(), config.trigger as never);
      for (const point of points) {
        mockWeave._stage.getRelativePointerPosition.mockReturnValue(point);
        mockWeave._stageHandlers['pointerclick']!();
      }
      return mockWeave._nodeHandler.create.mock.calls.at(-1)![1];
    };

    it('stays aligned unless asked for', () => {
      const props = create([
        { x: 0, y: 0 },
        { x: 200, y: 100 },
      ]);

      expect(props.direction).toBeUndefined();
    });

    it.each([
      [{ x: 200, y: 100 }, 'horizontal', -1],
      [{ x: -200, y: 100 }, 'horizontal', 1],
      [{ x: 100, y: 200 }, 'vertical', 1],
      [{ x: 100, y: -200 }, 'vertical', -1],
    ])(
      'measures the longer side to %o, above or left of it',
      (to, direction, orientation) => {
        const props = create([{ x: 0, y: 0 }, to], {
          trigger: { direction: 'linear' },
        });

        expect(props).toMatchObject({ direction, orientation });
      }
    );

    it.each([
      ['above', { x: 100, y: -50 }, 'horizontal', -1, 50],
      ['below', { x: 100, y: 130 }, 'horizontal', 1, 30],
      ['left', { x: -40, y: 50 }, 'vertical', 1, 40],
      ['right', { x: 260, y: 50 }, 'vertical', -1, 60],
    ])(
      'takes the axis from a pointer %s the points',
      (_side, pointer, direction, orientation, separation) => {
        const props = create(
          [{ x: 0, y: 0 }, { x: 200, y: 100 }, pointer],
          { mode: 'three-click', direction: 'linear' }
        );

        expect(props).toMatchObject({ direction, orientation, separation });
      }
    );

    it('never picks an axis of no length', () => {
      const props = create(
        [
          { x: 0, y: 0 },
          { x: 200, y: 0 },
          { x: 300, y: 0 },
        ],
        { mode: 'three-click', direction: 'linear' }
      );

      expect(props.direction).toBe('horizontal');
    });
  });

  describe('choosing the axis', () => {
    const preview = { destroy: vi.fn(), visible: vi.fn() };

    const at = (
      event: string,
      x: number,
      y: number,
      evt?: Record<string, unknown>
    ) => {
      mockWeave._stage.getRelativePointerPosition.mockReturnValue({ x, y });
      mockWeave._stageHandlers[event]?.(evt ? { evt } : undefined);
    };

    const start = (config: Record<string, unknown>) => {
      action = new WeaveMeasureToolAction({ config });
      (action as unknown as R)['instance'] = mockWeave;
      action.trigger(vi.fn());
      at('pointerclick', 0, 0);
    };

    const created = () => mockWeave._nodeHandler.create.mock.calls.at(-1)?.[1];
    const previewed = () =>
      mockWeave._nodeHandler.createPreview.mock.calls.at(-1)?.[0];

    beforeEach(() => {
      mockWeave._nodeHandler.createPreview.mockReturnValue(preview);
    });

    it.each([
      ['vertical', { x: 200, y: 100 }],
      ['horizontal', { x: 100, y: 200 }],
    ])('measures %s even along the shorter side', (direction, to) => {
      start({ direction });
      at('pointerclick', to.x, to.y);

      expect(created()).toMatchObject({ direction, toPoint: to });
    });

    it('ignores a second point with nothing to measure on the fixed axis', () => {
      start({ direction: 'horizontal' });
      at('pointerclick', 0, 100);

      expect(mockWeave.addNode).not.toHaveBeenCalled();
      expect((action as unknown as R)['state']).toBe(MEASURE_TOOL_STATE.SET_TO);
    });

    it('keeps the fixed axis while the third point is placed', () => {
      start({ mode: 'three-click', direction: 'horizontal' });
      at('pointerclick', 200, 100);
      at('pointerclick', 300, 50);

      expect(created()).toMatchObject({ direction: 'horizontal' });
    });

    it.each([
      [{ x: 200, y: 100 }, 'vertical'],
      [{ x: 100, y: 200 }, 'horizontal'],
      [{ x: 200, y: 0 }, 'horizontal'],
    ])('measures the other axis of %o with Alt', (to, direction) => {
      start({ direction: 'linear' });
      at('pointerclick', to.x, to.y, { altKey: true });

      expect(created()).toMatchObject({ direction });
    });

    it('ignores Alt on a fixed axis', () => {
      start({ direction: 'horizontal' });
      at('pointerclick', 200, 100, { altKey: true });

      expect(created()).toMatchObject({ direction: 'horizontal' });
    });

    it('previews a linear measure while the second point is picked', () => {
      start({ direction: 'linear' });
      at('pointermove', 200, 100);

      expect(previewed()).toMatchObject({
        direction: 'horizontal',
        separation: 20,
        toPoint: { x: 200, y: 100 },
      });
      expect(mockWeave.addNode).not.toHaveBeenCalled();
    });

    it('swaps the preview when Alt is pressed without moving', () => {
      start({ direction: 'linear' });
      at('pointermove', 200, 100);
      const preventDefault = vi.fn();

      capturedKeydownHandler?.({
        code: 'AltLeft',
        key: 'Alt',
        altKey: true,
        preventDefault,
      } as unknown as KeyboardEvent);

      expect(preventDefault).toHaveBeenCalled();
      expect(mockWeave._nodeHandler.updatePreview).toHaveBeenLastCalledWith(
        preview,
        expect.objectContaining({ direction: 'vertical' })
      );
    });

    it('hides the preview when there is nothing to measure', () => {
      start({ direction: 'vertical' });
      at('pointermove', 100, 100);
      at('pointermove', 100, 0);

      expect(preview.visible).toHaveBeenLastCalledWith(false);
    });

    it('does not preview an aligned measure on the second point', () => {
      start({});
      at('pointermove', 200, 100);

      expect(mockWeave._nodeHandler.createPreview).not.toHaveBeenCalled();
    });

    it('goes to the default side when the third point is on the segment', () => {
      start({ mode: 'three-click' });
      at('pointerclick', 100, 0);
      at('pointerclick', 50, 0);

      expect(created()).toMatchObject({ separation: 0, orientation: -1 });
    });

    it('goes away from the node when the third point is on the segment', () => {
      start({ mode: 'three-click' });
      (action as unknown as R)['snapSession'] = {
        resolve: (point: unknown) => point,
        getOutwardOrientation: () => 1,
        clear: vi.fn(),
      };
      at('pointerclick', 100, 0);
      at('pointerclick', 50, 0);

      expect(created()).toMatchObject({ separation: 0, orientation: 1 });
    });
  });
});
