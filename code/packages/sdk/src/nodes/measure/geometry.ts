// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type Konva from 'konva';

type Point = Konva.Vector2d;

/** Axis of a linear measure. A measure without one is aligned to its points. */
export type WeaveMeasureDirection = 'horizontal' | 'vertical';

export type MeasureLayoutParams = {
  from: Point;
  to: Point;
  separation: number;
  orientation: number;
  textSize: { width: number; height: number };
  /** Distance from the end of the extension lines to the measure line. */
  separationPadding: number;
  /** Gap between the measure line and its text. */
  textPadding: number;
  /** Space between a measured point and the start of its extension line. */
  extensionGap?: number;
  /** `above` keeps the line unbroken and the text beside it. */
  textPosition?: 'inline' | 'above';
  direction?: WeaveMeasureDirection;
};

export type MeasureLayout = {
  angle: number;
  distance: number;
  textFits: boolean;
  /** An inline text would cross the measured points. */
  tight: boolean;
  fromBase: Point;
  toBase: Point;
  fromStart: Point;
  toStart: Point;
  fromTip: Point;
  toTip: Point;
  fromDot: Point;
  toDot: Point;
  text: Point;
  leftEnd: Point;
  rightEnd: Point;
};

export const distanceBetween = (from: Point, to: Point): number =>
  Math.hypot(to.x - from.x, to.y - from.y);

export const midPoint = (from: Point, to: Point): Point => ({
  x: (from.x + to.x) / 2,
  y: (from.y + to.y) / 2,
});

/** Unit vector perpendicular to `from` -> `to`, zero when both points match. */
export const normalOf = (from: Point, to: Point): Point => {
  const length = distanceBetween(from, to);
  if (length === 0) {
    return { x: 0, y: 0 };
  }
  return { x: -(to.y - from.y) / length, y: (to.x - from.x) / length };
};

export const offsetPoint = (
  point: Point,
  normal: Point,
  distance: number
): Point => ({
  x: point.x + normal.x * distance,
  y: point.y + normal.y * distance,
});

/** Distance from `point` to the line `from` -> `to`, positive on the side of its normal. */
export const signedDistance = (
  from: Point,
  to: Point,
  point: Point
): number => {
  const normal = normalOf(from, to);
  return (point.x - from.x) * normal.x + (point.y - from.y) * normal.y;
};

/** Angle of the measure in degrees, turned so its text is never upside down. */
export const measureAngle = (from: Point, to: Point): number => {
  const angle = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
  return from.x > to.x ? angle + 180 : angle;
};

/**
 * The two points the measure line is offset from. They are the measured points,
 * or for a linear measure both are taken level with the one furthest towards the
 * side of the measure line.
 */
export const getMeasureBase = (
  from: Point,
  to: Point,
  orientation: number,
  direction?: WeaveMeasureDirection
): [Point, Point] => {
  if (!direction) {
    return [from, to];
  }
  const horizontal = direction === 'horizontal';
  const [along, across] = horizontal
    ? (['x', 'y'] as const)
    : (['y', 'x'] as const);
  const normal = normalOf({ ...from, [across]: 0 }, { ...to, [across]: 0 })[
    across
  ];
  const level = (normal * orientation > 0 ? Math.max : Math.min)(
    from[across],
    to[across]
  );
  return [
    { ...from, [along]: from[along], [across]: level },
    { ...to, [along]: to[along], [across]: level },
  ];
};

export const getMeasureLayout = ({
  from,
  to,
  separation,
  orientation,
  textSize,
  separationPadding,
  textPadding,
  extensionGap = 0,
  textPosition = 'inline',
  direction: axis,
}: MeasureLayoutParams): MeasureLayout => {
  const [fromBase, toBase] = getMeasureBase(from, to, orientation, axis);
  const normal = normalOf(fromBase, toBase);
  const tipDistance = (separation + separationPadding) * orientation;
  const fromDot = offsetPoint(fromBase, normal, separation * orientation);
  const toDot = offsetPoint(toBase, normal, separation * orientation);
  const middle = midPoint(fromDot, toDot);
  const distance = distanceBetween(fromBase, toBase);
  // an extension line never starts beyond the measure line
  const startOf = (point: Point, base: Point) =>
    offsetPoint(
      point,
      normal,
      Math.min(extensionGap, separation + distanceBetween(point, base)) *
        orientation
    );
  const textFits = textSize.width <= distanceBetween(fromDot, toDot);

  const tight = separation < textSize.height / 2;
  const above = textPosition === 'above' || tight;
  const gap = textFits && !above ? textSize.width / 2 + textPadding : 0;
  const length = distanceBetween(fromDot, toDot);
  const direction =
    length === 0
      ? { x: 0, y: 0 }
      : {
          x: (toDot.x - fromDot.x) / length,
          y: (toDot.y - fromDot.y) / length,
        };

  return {
    angle: measureAngle(fromBase, toBase),
    distance,
    textFits,
    tight,
    fromBase,
    toBase,
    fromStart: startOf(from, fromBase),
    toStart: startOf(to, toBase),
    fromTip: offsetPoint(fromBase, normal, tipDistance),
    toTip: offsetPoint(toBase, normal, tipDistance),
    fromDot,
    toDot,
    text: !textFits
      ? offsetPoint(
          middle,
          normal,
          (textSize.height + separationPadding) * orientation
        )
      : above
      ? offsetPoint(
          middle,
          normal,
          (textSize.height / 2 + textPadding) * orientation
        )
      : middle,
    leftEnd: offsetPoint(middle, direction, -gap),
    rightEnd: offsetPoint(middle, direction, gap),
  };
};

/** Points enclosing everything a measure draws, in the space of `from` and `to`. */
export const getMeasureBoundsPoints = (
  params: MeasureLayoutParams,
  dotRadius: number
): Point[] => {
  const layout = getMeasureLayout(params);
  const radians = (layout.angle * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const halfWidth = params.textSize.width / 2;
  const halfHeight = params.textSize.height / 2;

  const textCorners = [
    [-halfWidth, -halfHeight],
    [halfWidth, -halfHeight],
    [halfWidth, halfHeight],
    [-halfWidth, halfHeight],
  ].map(([x, y]) => ({
    x: layout.text.x + x * cos - y * sin,
    y: layout.text.y + x * sin + y * cos,
  }));

  const dots = [layout.fromDot, layout.toDot].flatMap(({ x, y }) => [
    { x: x - dotRadius, y },
    { x: x + dotRadius, y },
    { x, y: y - dotRadius },
    { x, y: y + dotRadius },
  ]);

  return [
    params.from,
    params.to,
    layout.fromTip,
    layout.toTip,
    ...dots,
    ...textCorners,
  ];
};

const isOnSegment = (point: Point, start: Point, end: Point): boolean =>
  distanceBetween(start, point) +
    distanceBetween(point, end) -
    distanceBetween(start, end) <
  0.01;

/**
 * Orientation that puts a measure outside the rectangle given by `corners`, or
 * `undefined` when `from` and `to` are not on the same side of it.
 */
export const outwardOrientation = (
  from: Point,
  to: Point,
  corners: Point[]
): 1 | -1 | undefined => {
  if (corners.length !== 4) {
    return undefined;
  }
  const onSide = corners.some((start, index) => {
    const end = corners[(index + 1) % 4];
    return isOnSegment(from, start, end) && isOnSegment(to, start, end);
  });
  if (!onSide) {
    return undefined;
  }
  const inside = signedDistance(from, to, midPoint(corners[0], corners[2]));
  return inside > 0 ? -1 : 1;
};
