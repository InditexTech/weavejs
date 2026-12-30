// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { afterEach, describe, expect, it } from 'vitest';
import { server, userEvent } from 'vitest/browser';
import { createBoard, sleep, type Board } from './locking.harness';

// engines round the position of the mouse differently
const near = (value: number, expected: number) =>
  Math.abs(value - expected) <= 2;

let board: Board;
const valueTag = () => board.stage.findOne('.custom-snap-guide-value');
afterEach(() => board?.dispose());

const locked = async () => {
  board = await createBoard();
  board.manager().setCustomGuidesLocked(true);
  return board;
};

const lineOf = (guideId: string) =>
  board.node(guideId) as never as {
    x: () => number;
    points: () => number[];
  };

const positionOf = (guideId: string) =>
  lineOf(guideId).points()[0] + lineOf(guideId).x();

describe('unlocked guides', () => {
  it('are dragged with the mouse', async () => {
    board = await createBoard();
    const guide = board.addGuide();

    await board.drag([200, 300], [260, 300]);

    await expect.poll(() => near(board.stored()[0].value, 260)).toBe(true);
    expect(board.stored()[0].guideId).toBe(guide.guideId);
    expect(board.events).toEqual([]);
  });
});

describe('locked guides with the mouse', () => {
  it('leave a click to the element under them', async () => {
    await locked();
    await board.addRect();
    board.addGuide();

    await board.click(200, 150);

    await expect.poll(() => board.selected().includes('rect')).toBe(true);
    expect(board.manager().getSelectedGuide()).toBeNull();
  });

  it('leave a drag to the element under them', async () => {
    await locked();
    const rect = await board.addRect();
    const guide = board.addGuide();

    await board.drag([200, 150], [320, 250]);

    await expect.poll(() => near(rect.y(), 200)).toBe(true);
    expect(near(rect.x(), 220)).toBe(true);
    expect(board.stored()).toEqual([guide]);
    expect(board.attempts()).toEqual([]);
  });

  it('report one drag attempt on empty canvas', async () => {
    await locked();
    const guide = board.addGuide();

    await board.drag([201, 300], [300, 320]);

    expect(board.attempts()).toEqual([
      {
        guideId: guide.guideId,
        containerId: 'mainLayer',
        position: expect.objectContaining({ x: expect.any(Number) }),
      },
    ]);
    expect(board.stored()).toEqual([guide]);
    expect(positionOf(guide.guideId)).toBe(200);
  });

  it('report the drag attempt again on the next gesture', async () => {
    await locked();
    board.addGuide();

    await board.drag([200, 300], [300, 320]);
    await board.drag([200, 300], [300, 320]);

    expect(board.attempts()).toHaveLength(2);
  });

  it('report the frame of a guide dragged over its empty area', async () => {
    await locked();
    await board.addFrame();
    board.addGuide({ containerId: 'frame', value: 100 });

    await board.drag([150, 200], [250, 200]);

    expect(board.attempts()).toEqual([
      expect.objectContaining({ containerId: 'frame' }),
    ]);
  });

  it('report nothing on a click', async () => {
    await locked();
    const guide = board.addGuide();

    await board.click(200, 300);
    // the guide keys are read from the canvas
    board.stage.container().focus();
    await userEvent.keyboard('{ArrowRight}{Delete}');

    expect(board.attempts()).toEqual([]);
    expect(board.manager().getSelectedGuide()).toBeNull();
    expect(board.stored()).toEqual([guide]);
  });

  it('report nothing while panning with the move tool', async () => {
    await locked();
    board.addGuide();
    board.instance.triggerAction('moveTool');

    await board.drag([200, 300], [300, 300]);

    expect(board.attempts()).toEqual([]);
  });

  it('show their position on hover', async () => {
    await locked();
    board.addGuide();

    await board.mouse([{ move: [200, 300] }]);

    await expect.poll(valueTag).toBeDefined();

    await board.mouse([{ move: [400, 300] }]);

    await expect.poll(valueTag).toBeUndefined();
  });

  it('are still snapped to', async () => {
    await locked();
    const rect = await board.addRect('rect', { width: 100 });
    board.addGuide({ value: 400 });

    // the right edge is left 3 px short of the guide
    await board.drag([120, 150], [317, 150]);

    await expect.poll(() => rect.x() === 300).toBe(true);
  });

  it('can still be added with the guide tool', async () => {
    await locked();

    board.instance.triggerAction('guideTool', { orientation: 'V' });
    await board.click(250, 300);
    await expect.poll(() => board.stored().length === 1).toBe(true);
    await board.drag([250, 300], [350, 300]);
    await sleep(50);

    expect(near(board.stored()[0].value, 250)).toBe(true);
    expect(board.attempts()).toHaveLength(1);
  });

  it('can be added from a ruler, and not be dropped on one', async () => {
    await locked();
    board.rulers.enable();

    // from the top ruler to the canvas
    await board.drag([300, 8], [300, 200]);
    await expect.poll(() => board.stored().length === 1).toBe(true);
    const [guide] = board.stored();
    await board.drag([300, 200], [300, 8]);
    await sleep(50);

    expect(board.stored()).toEqual([guide]);
    expect(board.attempts()).toEqual([
      expect.objectContaining({ guideId: guide.guideId }),
    ]);
  });

  it('are locked when the lock is set before the start', async () => {
    board = await createBoard({ lockedBeforeStart: true });
    const guide = board.addGuide();

    await board.drag([200, 300], [260, 300]);

    expect(board.manager().areCustomGuidesLocked()).toBe(true);
    expect(board.stored()).toEqual([guide]);
    expect(board.attempts()).toHaveLength(1);
  });

  it('can be dragged again once unlocked', async () => {
    await locked();
    board.addGuide();

    board.manager().setCustomGuidesLocked(false);
    await board.drag([200, 300], [260, 300]);

    await expect.poll(() => near(board.stored()[0].value, 260)).toBe(true);
  });

  it.each([
    ['moved', false],
    ['copied with Alt', true],
  ])('cancel a guide being %s when locked', async (_, alt) => {
    board = await createBoard();
    const guide = board.addGuide();
    board.manager().setDuplicateOnAltDrag(true);

    if (alt) await userEvent.keyboard('{Alt>}');
    await board.mouse([
      { move: [200, 300] },
      { down: true },
      { move: [300, 300], steps: 8 },
    ]);
    // the drag, or the copy, is under way
    expect(board.stage.find('.custom-snap-guide')).toHaveLength(alt ? 2 : 1);
    board.manager().setCustomGuidesLocked(true);
    await board.mouse([{ move: [350, 300], steps: 4 }, { up: true }]);
    if (alt) await userEvent.keyboard('{/Alt}');
    await sleep(50);

    expect(board.stored()).toEqual([guide]);
    expect(board.stage.find('.custom-snap-guide').map((n) => n.id())).toEqual([
      guide.guideId,
    ]);
    expect(positionOf(guide.guideId)).toBe(200);
    expect(board.manager().getSelectedGuide()).toBeNull();
  });

  it('cancel a press when locked before the drag', async () => {
    board = await createBoard();
    const guide = board.addGuide();

    await board.mouse([{ move: [200, 300] }, { down: true }]);
    board.manager().setCustomGuidesLocked(true);
    await board.mouse([{ move: [300, 300], steps: 8 }, { up: true }]);
    await sleep(50);

    expect(board.stored()).toEqual([guide]);
    expect(positionOf(guide.guideId)).toBe(200);
  });
});

// Playwright can only drag with a finger in Chromium
describe.runIf(server.browser === 'chromium')('locked guides by touch', () => {
  it('leave a tap to the element under them', async () => {
    await locked();
    await board.addRect();
    board.addGuide();

    await board.tap(200, 150);

    await expect.poll(() => board.selected().includes('rect')).toBe(true);
    expect(board.manager().getSelectedGuide()).toBeNull();
  });

  it('leave a drag to the element under them', async () => {
    await locked();
    const rect = await board.addRect();
    const guide = board.addGuide();

    await board.swipe([200, 150], [320, 250]);

    await expect.poll(() => rect.y() > 150).toBe(true);
    expect(board.stored()).toEqual([guide]);
    expect(board.attempts()).toEqual([]);
  });

  it('report one drag attempt on empty canvas and nothing on a tap', async () => {
    await locked();
    const guide = board.addGuide();

    await board.tap(200, 300);
    expect(board.attempts()).toEqual([]);

    await board.swipe([202, 300], [300, 320]);

    expect(board.attempts()).toEqual([
      expect.objectContaining({ guideId: guide.guideId }),
    ]);
    expect(board.stored()).toEqual([guide]);
  });

  it('can be dragged while unlocked', async () => {
    board = await createBoard();
    board.addGuide();

    await board.swipe([200, 300], [260, 300]);

    await expect.poll(() => board.stored()[0].value !== 200).toBe(true);
  });
});
