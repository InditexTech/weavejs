// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

// Run by Vitest in Node: they drive the pointer through Playwright, so the
// browser gets real input. Coordinates are relative to the element.

import type { BrowserCommand } from 'vitest/node';

export type MouseStep =
  | { move: [number, number]; steps?: number }
  | { down: true }
  | { up: true };

export type TouchStep =
  | { start: [number, number] }
  | { move: [number, number]; steps?: number }
  | { end: true };

type Context = Parameters<BrowserCommand<[]>>[0];

const toPage = async (context: Context, selector: string) => {
  const frame = await context.frame();
  const element = frame.locator(selector);
  const box = (await element.boundingBox())!;
  // the tester frame may be scaled
  const scale =
    box.width /
    (await element.evaluate((node) => (node as HTMLElement).offsetWidth));

  return ([x, y]: [number, number]) => ({
    x: box.x + x * scale,
    y: box.y + y * scale,
  });
};

export const mouse: BrowserCommand<[string, MouseStep[]]> = async (
  context,
  selector,
  steps
) => {
  const point = await toPage(context, selector);
  for (const step of steps) {
    if ('move' in step) {
      const { x, y } = point(step.move);
      await context.page.mouse.move(x, y, { steps: step.steps ?? 1 });
    } else if ('down' in step) {
      await context.page.mouse.down();
    } else {
      await context.page.mouse.up();
    }
  }
};

// Chromium only: Playwright cannot drag with a finger in other engines
export const touch: BrowserCommand<[string, TouchStep[]]> = async (
  context,
  selector,
  steps
) => {
  const point = await toPage(context, selector);
  const session = await context.page.context().newCDPSession(context.page);
  let current: [number, number] = [0, 0];
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd') =>
    session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ ...point(current), id: 1 }],
    });

  try {
    for (const step of steps) {
      if ('start' in step) {
        current = step.start;
        await send('touchStart');
      } else if ('move' in step) {
        const from = current;
        const count = step.steps ?? 1;
        for (let i = 1; i <= count; i++) {
          current = [
            from[0] + ((step.move[0] - from[0]) * i) / count,
            from[1] + ((step.move[1] - from[1]) * i) / count,
          ];
          await send('touchMove');
        }
      } else {
        await send('touchEnd');
      }
    }
  } finally {
    await session.detach();
  }
};
