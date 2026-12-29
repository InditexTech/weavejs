// SPDX-FileCopyrightText: 2026 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { describe, it, expect } from 'vitest';
import { getTicks } from '../ticks';

const ticks = (from: number, to: number, scale: number, minSpacing = 60) =>
  getTicks({ from, to, scale, minSpacing });

describe('getTicks()', () => {
  it.each([
    [1, 100],
    [2, 50],
    [4, 20],
    [8, 10],
    [0.5, 200],
    [0.1, 1000],
  ])('at zoom %s labels every %s', (scale, step) => {
    expect(ticks(0, 1000, scale).step).toBe(step);
  });

  it('keeps labelled ticks at least minSpacing apart at any zoom', () => {
    for (let scale = 0.001; scale < 500; scale *= 1.37) {
      const { step } = ticks(0, 100, scale);
      const lead = step / 10 ** Math.floor(Math.log10(step));
      expect(step * scale).toBeGreaterThanOrEqual(60 - 1e-9);
      expect([1, 2, 5]).toContain(Math.round(lead));
    }
  });

  it('covers a negative range and splits it in minor ticks', () => {
    const { major, minor } = ticks(-250, 100, 1);
    expect(major).toEqual([-200, -100, 0, 100]);
    expect(minor.slice(0, 5)).toEqual([-240, -220, -180, -160, -140]);
    expect(Object.is(major[2], -0)).toBe(false);
  });

  it('splits a step of 200 in four and a step of 500 in five', () => {
    expect(ticks(0, 200, 0.3).minor).toEqual([50, 100, 150]);
    expect(ticks(0, 500, 0.12).minor).toEqual([100, 200, 300, 400]);
  });

  it('returns values without float noise below 1', () => {
    expect(ticks(0, 0.6, 500).major).toEqual([0, 0.2, 0.4, 0.6]);
  });

  it.each([0, -1, NaN, Infinity])('returns no ticks for zoom %s', (scale) => {
    expect(ticks(0, 100, scale)).toEqual({ step: 0, major: [], minor: [] });
  });
});
