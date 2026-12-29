// SPDX-FileCopyrightText: 2026 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

type Transform = { x: number; y: number; rotated: boolean };

export type Rect = {
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
};

export type Text = { text: string; x: number; y: number; color: string };

/**
 * Records what is painted, in screen coordinates. It follows translate() and
 * the quarter turn the vertical ruler uses for its text.
 */
export const createFakeContext = () => {
  const rects: Rect[] = [];
  const texts: Text[] = [];
  const stack: Transform[] = [];
  let transform: Transform = { x: 0, y: 0, rotated: false };

  const point = (x: number, y: number) =>
    transform.rotated
      ? { x: transform.x + y, y: transform.y - x }
      : { x: transform.x + x, y: transform.y + y };

  const context = {
    fillStyle: '',
    font: '',
    textBaseline: '',
    globalAlpha: 1,
    save: () => stack.push({ ...transform }),
    restore: () => {
      transform = stack.pop() as Transform;
    },
    translate: (x: number, y: number) => {
      transform = { ...transform, ...point(x, y) };
    },
    rotate: () => {
      transform = { ...transform, rotated: true };
    },
    setTransform: () => {},
    beginPath: () => {},
    rect: () => {},
    clip: () => {},
    fill: () => {},
    roundRect: (x: number, y: number, width: number, height: number) => {
      context.fillRect(x, y, width, height);
    },
    fillRect: (x: number, y: number, width: number, height: number) => {
      const from = point(x, y);
      const to = point(x + width, y + height);
      rects.push({
        x: Math.min(from.x, to.x),
        y: Math.min(from.y, to.y),
        width: Math.abs(to.x - from.x),
        height: Math.abs(to.y - from.y),
        color: context.fillStyle,
      });
    },
    fillText: (text: string, x: number, y: number) => {
      texts.push({ text, ...point(x, y), color: context.fillStyle });
    },
    measureText: (text: string) => ({ width: text.length * 6 }),
  };

  return { context, rects, texts };
};
