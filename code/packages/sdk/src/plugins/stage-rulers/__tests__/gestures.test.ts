// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment jsdom

import { describe, it, expect, vi, afterEach } from 'vitest';
import { attachRulerGestures, type WeaveRulerGestureHandlers } from '../gestures';

const controllers: AbortController[] = [];

const setup = (overrides: Partial<WeaveRulerGestureHandlers> = {}) => {
  const container = document.createElement('div');
  const canvas = document.createElement('canvas');
  container.appendChild(canvas);
  document.body.appendChild(container);

  const controller = new AbortController();
  controllers.push(controller);

  let placing = false;
  const handlers: WeaveRulerGestureHandlers = {
    isActive: vi.fn(() => true),
    // the top ruler is y < 20, the left one x < 20
    rulerAt: vi.fn((event) => {
      if (event.clientY < 20) return event.clientX < 20 ? 'corner' : 'x';
      return event.clientX < 20 ? 'y' : null;
    }),
    isOutside: vi.fn((event) => event.clientX > 500),
    onClick: vi.fn(),
    onDragStart: vi.fn(() => {
      placing = true;
    }),
    isPlacing: vi.fn(() => placing),
    onCommit: vi.fn(() => {
      placing = false;
    }),
    onCancel: vi.fn(() => {
      placing = false;
    }),
    ...overrides,
  };

  attachRulerGestures(container, controller.signal, handlers);

  // what the canvas, and the tools bound to it, get to see
  const seen: string[] = [];
  for (const type of [
    'pointerdown',
    'pointermove',
    'pointerup',
    'mousedown',
    'click',
    'dblclick',
    'contextmenu',
    'touchstart',
  ]) {
    canvas.addEventListener(type, () => seen.push(type));
  }

  const send = (
    type: string,
    x: number,
    y: number,
    init: Record<string, unknown> = {}
  ) => {
    const event = new MouseEvent(type, {
      clientX: x,
      clientY: y,
      bubbles: true,
      cancelable: true,
      button: (init.button as number) ?? 0,
    });
    Object.defineProperty(event, 'pointerId', {
      value: init.pointerId ?? 1,
    });
    canvas.dispatchEvent(event);
    return event;
  };

  return { handlers, send, seen };
};

afterEach(() => {
  controllers.splice(0).forEach((c) => c.abort());
  document.body.innerHTML = '';
});

describe('attachRulerGestures', () => {
  it('turns a click on a ruler into a click the canvas does not see', () => {
    const { handlers, send, seen } = setup();

    send('pointerdown', 100, 10);
    send('mousedown', 100, 10);
    send('pointerup', 101, 10);
    send('click', 101, 10);

    expect(handlers.onClick).toHaveBeenCalledWith('x', expect.anything());
    expect(seen).toEqual([]);
  });

  it('starts a drag beyond the threshold and commits it on release', () => {
    const { handlers, send, seen } = setup();

    send('pointerdown', 10, 100);
    send('pointermove', 12, 100);
    expect(handlers.onDragStart).not.toHaveBeenCalled();

    send('pointermove', 40, 100);
    send('pointermove', 60, 100);
    send('pointerup', 60, 100);

    expect(handlers.onDragStart).toHaveBeenCalledTimes(1);
    expect(handlers.onDragStart).toHaveBeenCalledWith('y', expect.anything());
    expect(handlers.onCommit).toHaveBeenCalledTimes(1);
    expect(handlers.onClick).not.toHaveBeenCalled();
    // only the moves of the drag reach the canvas
    expect(seen).toEqual(['pointermove', 'pointermove']);
  });

  it.each([
    ['on a ruler', 100, 10],
    ['outside the canvas', 600, 100],
  ])('cancels a drag released %s', (_, x, y) => {
    const { handlers, send } = setup();

    send('pointerdown', 100, 10);
    send('pointermove', 100, 200);
    send('pointerup', x, y);

    expect(handlers.onCancel).toHaveBeenCalledTimes(1);
    expect(handlers.onCommit).not.toHaveBeenCalled();
  });

  it.each(['pointercancel', 'blur'])('cancels a drag on %s', (type) => {
    const { handlers, send } = setup();

    send('pointerdown', 100, 10);
    send('pointermove', 100, 200);
    if (type === 'blur') window.dispatchEvent(new Event('blur'));
    else send(type, 100, 200);

    expect(handlers.onCancel).toHaveBeenCalledTimes(1);
  });

  it('drops a click not yet released on Escape', () => {
    const { handlers, send } = setup();

    send('pointerdown', 100, 10);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    send('pointerup', 100, 10);

    expect(handlers.onClick).not.toHaveBeenCalled();
  });

  it('leaves a gesture that starts on the canvas alone, also over a ruler', () => {
    const { handlers, send, seen } = setup();

    send('pointerdown', 100, 100);
    send('mousedown', 100, 100);
    send('pointermove', 100, 10);
    send('pointerup', 100, 10);
    send('click', 100, 10);

    expect(seen).toEqual([
      'pointerdown',
      'mousedown',
      'pointermove',
      'pointerup',
      'click',
    ]);
    expect(handlers.onClick).not.toHaveBeenCalled();
    expect(handlers.onCancel).not.toHaveBeenCalled();
  });

  it('passes the events of the next gesture after one on a ruler', () => {
    const { send, seen } = setup();

    send('pointerdown', 100, 10);
    send('pointerup', 100, 10);
    send('pointerdown', 100, 100);
    send('mousedown', 100, 100);

    expect(seen).toEqual(['pointerdown', 'mousedown']);
  });

  it.each([
    ['the middle button', {}, { button: 1 }],
    ['the rulers are not active', { isActive: () => false }, {}],
  ])('ignores the ruler with %s', (_, overrides, init) => {
    const { handlers, send, seen } = setup(overrides);

    send('pointerdown', 100, 10, init);
    send('pointerup', 100, 10, init);

    expect(seen).toEqual(['pointerdown', 'pointerup']);
    expect(handlers.onClick).not.toHaveBeenCalled();
  });

  it('pans with the space bar held', () => {
    const { handlers, send, seen } = setup();

    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
    send('pointerdown', 100, 10);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' }));

    expect(seen).toEqual(['pointerdown']);
    expect(handlers.onClick).not.toHaveBeenCalled();
  });

  it('does nothing on the corner, and keeps it from the canvas', () => {
    const { handlers, send, seen } = setup();

    send('pointerdown', 10, 10);
    send('pointermove', 100, 100);
    send('pointerup', 100, 100);

    expect(handlers.onDragStart).not.toHaveBeenCalled();
    expect(handlers.onClick).not.toHaveBeenCalled();
    expect(seen).toEqual([]);
  });

  it('cancels when a second pointer goes down', () => {
    const { handlers, send } = setup();

    send('pointerdown', 100, 10);
    send('pointermove', 100, 200);
    send('pointerdown', 200, 200, { pointerId: 2 });

    expect(handlers.onCancel).toHaveBeenCalledTimes(1);
  });
});
