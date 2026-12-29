// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type Konva from 'konva';
import type { WeavePointSnapGuide } from '@/plugins/nodes-snapping/types';
import { distanceBetween } from './geometry';

type Point = Konva.Vector2d;

export type ResolveMeasurePointParams = {
  pointer: Point;
  /** The other point of the measure, needed to lock the heading. */
  anchor?: Point;
  corners: Point[];
  guides: WeavePointSnapGuide[];
  /** In the same units as the points. */
  tolerance: number;
  /** Keep the point on one of the 8 headings from `anchor`. */
  lock?: boolean;
  /** Ignore node corners and node guides. */
  bypass?: boolean;
};

export type ResolvedMeasurePoint = {
  point: Point;
  corner?: Point;
  guides: WeavePointSnapGuide[];
};

const DIAGONAL = Math.SQRT1_2;

// written out so the axis headings are exact
const HEADINGS: Point[] = [
  { x: 1, y: 0 },
  { x: DIAGONAL, y: DIAGONAL },
  { x: 0, y: 1 },
  { x: -DIAGONAL, y: DIAGONAL },
  { x: -1, y: 0 },
  { x: -DIAGONAL, y: -DIAGONAL },
  { x: 0, y: -1 },
  { x: DIAGONAL, y: -DIAGONAL },
];

const nearest = <T>(
  items: T[],
  distance: (item: T) => number,
  tolerance: number
): T | undefined => {
  let best: T | undefined;
  let bestDistance = tolerance;
  for (const item of items) {
    const itemDistance = distance(item);
    if (itemDistance <= bestDistance) {
      best = item;
      bestDistance = itemDistance;
    }
  }
  return best;
};

const resolveLocked = (
  pointer: Point,
  anchor: Point,
  guides: WeavePointSnapGuide[],
  tolerance: number
): ResolvedMeasurePoint => {
  const angle = Math.atan2(pointer.y - anchor.y, pointer.x - anchor.x);
  const heading = HEADINGS[(Math.round(angle / (Math.PI / 4)) + 8) % 8];
  const length =
    (pointer.x - anchor.x) * heading.x + (pointer.y - anchor.y) * heading.y;

  const projected = {
    x: heading.x === 0 ? anchor.x : anchor.x + heading.x * length,
    y: heading.y === 0 ? anchor.y : anchor.y + heading.y * length,
  };

  const crossings = guides.flatMap((guide) => {
    const vertical = guide.orientation === 'V';
    const along = vertical ? heading.x : heading.y;
    if (along === 0) {
      return [];
    }
    const offset = guide.value - (vertical ? anchor.x : anchor.y);
    if (offset / along < 0) {
      return [];
    }
    // on a diagonal both offsets have the same size
    const slope = (vertical ? heading.y : heading.x) / along;
    const point = vertical
      ? { x: guide.value, y: anchor.y + offset * slope }
      : { x: anchor.x + offset * slope, y: guide.value };
    return [{ guide, point }];
  });

  const crossing = nearest(
    crossings,
    ({ point }) => distanceBetween(point, projected),
    tolerance
  );

  return crossing
    ? { point: crossing.point, guides: [crossing.guide] }
    : { point: projected, guides: [] };
};

export const resolveMeasurePoint = ({
  pointer,
  anchor,
  corners,
  guides,
  tolerance,
  lock,
  bypass,
}: ResolveMeasurePointParams): ResolvedMeasurePoint => {
  const usableGuides = bypass ? guides.filter((g) => !g.fromNode) : guides;

  if (lock && anchor) {
    return resolveLocked(pointer, anchor, usableGuides, tolerance);
  }

  const corner = bypass
    ? undefined
    : nearest(corners, (point) => distanceBetween(point, pointer), tolerance);

  if (corner) {
    return { point: { ...corner }, corner, guides: [] };
  }

  const vertical = nearest(
    usableGuides.filter((g) => g.orientation === 'V'),
    (g) => Math.abs(g.value - pointer.x),
    tolerance
  );
  const horizontal = nearest(
    usableGuides.filter((g) => g.orientation === 'H'),
    (g) => Math.abs(g.value - pointer.y),
    tolerance
  );

  return {
    point: {
      x: vertical?.value ?? pointer.x,
      y: horizontal?.value ?? pointer.y,
    },
    guides: [vertical, horizontal].filter(
      (g): g is WeavePointSnapGuide => g !== undefined
    ),
  };
};
