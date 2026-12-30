// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { describe, it, expect } from 'vitest';
import {
  getMeasureBoundsPoints,
  getMeasureLayout,
  measureAngle,
  normalOf,
  outwardOrientation,
  signedDistance,
} from '../geometry';

const params = {
  from: { x: 0, y: 0 },
  to: { x: 100, y: 0 },
  separation: 100,
  orientation: -1,
  textSize: { width: 50, height: 14 },
  separationPadding: 0,
  textPadding: 10,
};

describe('measure geometry', () => {
  it('places the measure line, dots and text beside the measured points', () => {
    const layout = getMeasureLayout(params);

    expect(layout.fromDot).toEqual({ x: 0, y: -100 });
    expect(layout.toDot).toEqual({ x: 100, y: -100 });
    expect(layout.text).toEqual({ x: 50, y: -100 });
    expect(layout.leftEnd).toEqual({ x: 15, y: -100 });
    expect(layout.rightEnd).toEqual({ x: 85, y: -100 });
  });

  it('moves a text that does not fit further out', () => {
    const layout = getMeasureLayout({
      ...params,
      textSize: { width: 500, height: 14 },
    });

    expect(layout.textFits).toBe(false);
    expect(layout.text).toEqual({ x: 50, y: -114 });
    expect(layout.leftEnd).toEqual({ x: 50, y: -100 });
  });

  it('gives no NaN for two equal points', () => {
    const layout = getMeasureLayout({ ...params, to: params.from });

    expect(normalOf(params.from, params.from)).toEqual({ x: 0, y: 0 });
    for (const value of Object.values(layout)) {
      if (typeof value === 'object') {
        expect(Number.isNaN(value.x + value.y)).toBe(false);
      }
    }
  });

  it('keeps the text readable from right to left', () => {
    expect(measureAngle({ x: 100, y: 0 }, { x: 0, y: 0 })).toBe(360);
    expect(measureAngle({ x: 0, y: 0 }, { x: 100, y: 0 })).toBe(0);
  });

  it('signs the distance to the measured line by side', () => {
    expect(signedDistance(params.from, params.to, { x: 40, y: 7 })).toBe(7);
    expect(signedDistance(params.from, params.to, { x: 40, y: -7 })).toBe(-7);
  });

  it.each([-1, 1])(
    'keeps an inline text off the measured points without separation (%s)',
    (orientation) => {
      const layout = getMeasureLayout({
        ...params,
        separation: 0,
        orientation,
      });

      expect(layout.tight).toBe(true);
      expect(layout.fromDot.y).toBeCloseTo(0);
      expect(layout.text.y).toBe(17 * orientation);
      expect(layout.leftEnd).toEqual(layout.rightEnd);
    }
  );

  it('draws as configured from half the text height on', () => {
    const layout = getMeasureLayout({ ...params, separation: 7 });

    expect(layout.tight).toBe(false);
    expect(layout.text.y).toBe(-7);
  });

  it('bounds the text and the dots', () => {
    const points = getMeasureBoundsPoints(params, 3);

    expect(Math.min(...points.map((p) => p.y))).toBeCloseTo(-107);
    expect(Math.min(...points.map((p) => p.x))).toBeCloseTo(-3);
  });
});

describe('outwardOrientation', () => {
  const corners = [
    { x: 0, y: 0 },
    { x: 400, y: 0 },
    { x: 400, y: 300 },
    { x: 0, y: 300 },
  ];

  it.each([
    ['top', 0, 1, -100],
    ['right', 1, 2, 100],
    ['bottom', 2, 3, 100],
    ['left', 3, 0, -100],
  ])('moves a measure of the %s side away', (side, a, b, expected) => {
    for (const [from, to] of [
      [corners[a], corners[b]],
      [corners[b], corners[a]],
    ]) {
      const { fromDot } = getMeasureLayout({
        ...params,
        from,
        to,
        orientation: outwardOrientation(from, to, corners)!,
      });
      const axis = side === 'top' || side === 'bottom' ? 'y' : 'x';
      expect(fromDot[axis] - from[axis]).toBeCloseTo(expected);
    }
  });

  it('has no side for points across the rectangle', () => {
    expect(outwardOrientation(corners[0], corners[2], corners)).toBeUndefined();
  });
});
