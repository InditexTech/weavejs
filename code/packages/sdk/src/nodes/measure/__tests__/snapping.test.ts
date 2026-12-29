// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { describe, it, expect } from 'vitest';
import type { WeavePointSnapGuide } from '@/plugins/nodes-snapping/types';
import { resolveMeasurePoint } from '../snapping';

const guide = (
  orientation: 'H' | 'V',
  value: number,
  fromNode = false
): WeavePointSnapGuide => ({
  orientation,
  value,
  kind: fromNode ? 'static' : 'custom',
  guideId: `${orientation}${value}`,
  fromNode,
});

const resolve = (
  params: Partial<Parameters<typeof resolveMeasurePoint>[0]> & {
    pointer: { x: number; y: number };
  }
) =>
  resolveMeasurePoint({ corners: [], guides: [], tolerance: 5, ...params });

describe('resolveMeasurePoint', () => {
  it('takes both coordinates of the nearest corner', () => {
    const result = resolve({
      pointer: { x: 12, y: 12 },
      corners: [
        { x: 16, y: 12 },
        { x: 10, y: 10 },
      ],
      guides: [guide('V', 13)],
    });

    expect(result.point).toEqual({ x: 10, y: 10 });
    expect(result.corner).toEqual({ x: 10, y: 10 });
    expect(result.guides).toEqual([]);
  });

  it('snaps each axis to a guide on its own', () => {
    expect(
      resolve({ pointer: { x: 12, y: 80 }, guides: [guide('V', 10)] }).point
    ).toEqual({ x: 10, y: 80 });
    expect(
      resolve({
        pointer: { x: 12, y: 48 },
        guides: [guide('V', 10), guide('H', 50)],
      }).point
    ).toEqual({ x: 10, y: 50 });
  });

  it('keeps the pointer outside the tolerance', () => {
    const result = resolve({
      pointer: { x: 20, y: 20 },
      corners: [{ x: 10, y: 10 }],
      guides: [guide('V', 10)],
    });

    expect(result.point).toEqual({ x: 20, y: 20 });
  });

  it('follows the tolerance given for the zoom', () => {
    const corners = [{ x: 0, y: 0 }];
    // 3 screen px at 400% and 8 screen px at 25%, with 5 screen px
    expect(
      resolve({ pointer: { x: 0.75, y: 0 }, corners, tolerance: 5 / 4 }).point
    ).toEqual({ x: 0, y: 0 });
    expect(
      resolve({ pointer: { x: 32, y: 0 }, corners, tolerance: 5 / 0.25 }).point
    ).toEqual({ x: 32, y: 0 });
  });

  it('ignores corners and node guides when bypassed, not custom guides', () => {
    const result = resolve({
      pointer: { x: 12, y: 48 },
      corners: [{ x: 11, y: 47 }],
      guides: [guide('V', 10, true), guide('H', 50)],
      bypass: true,
    });

    expect(result.point).toEqual({ x: 12, y: 50 });
  });

  describe('heading lock', () => {
    const anchor = { x: 0, y: 0 };

    it('is exactly horizontal near the horizontal', () => {
      const result = resolve({
        pointer: { x: 100, y: -8.7 },
        anchor,
        lock: true,
      });

      expect(result.point).toEqual({ x: 100, y: 0 });
    });

    it('is exactly vertical near the vertical', () => {
      const result = resolve({
        pointer: { x: 7, y: -100 },
        anchor,
        lock: true,
      });

      expect(result.point).toEqual({ x: 0, y: -100 });
    });

    it('locks to the 45 degrees heading', () => {
      const { point } = resolve({
        pointer: { x: 64, y: 77 },
        anchor,
        lock: true,
      });

      expect(point.x).toBeCloseTo(point.y);
    });

    it('has no effect without the other point', () => {
      expect(resolve({ pointer: { x: 7, y: 3 }, lock: true }).point).toEqual({
        x: 7,
        y: 3,
      });
    });

    it('snaps where the heading crosses a guide', () => {
      expect(
        resolve({
          pointer: { x: 97, y: 4 },
          anchor,
          lock: true,
          guides: [guide('V', 100, true)],
        }).point
      ).toEqual({ x: 100, y: 0 });
      expect(
        resolve({
          pointer: { x: 52, y: 49 },
          anchor,
          lock: true,
          guides: [guide('H', 50)],
        }).point
      ).toEqual({ x: 50, y: 50 });
    });

    it('never leaves the heading for a corner or a parallel guide', () => {
      const result = resolve({
        pointer: { x: 100, y: 3 },
        anchor,
        lock: true,
        corners: [{ x: 100, y: 4 }],
        guides: [guide('H', 2)],
      });

      expect(result.point).toEqual({ x: 100, y: 0 });
    });

    it('does not snap to a guide behind the other point', () => {
      const result = resolve({
        pointer: { x: 3, y: 0 },
        anchor,
        lock: true,
        guides: [guide('V', -1)],
      });

      expect(result.point).toEqual({ x: 3, y: 0 });
    });
  });
});
