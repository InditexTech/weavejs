// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type { BoundingBox } from '@inditextech/weave-types';
import type { Vector2d } from 'konva/lib/types';
import { ALIGN_NODES_ALIGN_TO } from '@/actions/align-nodes-tool/constants';
import type { WeaveAlignNodesToolActionAlignTo } from '@/actions/align-nodes-tool/types';
import type {
  WeaveDistributeNodesToolActionAxis,
  WeaveDistributeNodesToolActionMode,
} from '@/actions/distribute-nodes-tool/types';

export type WeaveArrangeMove = {
  /** Position of the box in the given list. */
  index: number;
  delta: Vector2d;
};

// `anchor` is the part of a box's size where the edge or centre to line up is
const ALIGNMENTS: Record<
  WeaveAlignNodesToolActionAlignTo,
  { axis: 'x' | 'y'; anchor: number }
> = {
  [ALIGN_NODES_ALIGN_TO.LEFT_HORIZONTAL]: { axis: 'x', anchor: 0 },
  [ALIGN_NODES_ALIGN_TO.CENTER_HORIZONTAL]: { axis: 'x', anchor: 0.5 },
  [ALIGN_NODES_ALIGN_TO.RIGHT_HORIZONTAL]: { axis: 'x', anchor: 1 },
  [ALIGN_NODES_ALIGN_TO.TOP_VERTICAL]: { axis: 'y', anchor: 0 },
  [ALIGN_NODES_ALIGN_TO.CENTER_VERTICAL]: { axis: 'y', anchor: 0.5 },
  [ALIGN_NODES_ALIGN_TO.BOTTOM_VERTICAL]: { axis: 'y', anchor: 1 },
};

const TOLERANCE = 1e-6;

/** The smallest box around the given ones. */
export function getEnclosingBox(boxes: BoundingBox[]): BoundingBox {
  const x = Math.min(...boxes.map((box) => box.x));
  const y = Math.min(...boxes.map((box) => box.y));

  return {
    x,
    y,
    width: Math.max(...boxes.map((box) => box.x + box.width)) - x,
    height: Math.max(...boxes.map((box) => box.y + box.height)) - y,
  };
}

/**
 * Moves that line boxes up on an edge or the centre of `target`, by default the
 * box enclosing them. A box already there gets no move, and neither does any box for an unknown
 * alignment.
 */
export function getAlignMoves(
  boxes: BoundingBox[],
  alignTo: WeaveAlignNodesToolActionAlignTo,
  target?: BoundingBox
): WeaveArrangeMove[] {
  const alignment = ALIGNMENTS[alignTo];
  if (!alignment) return [];

  const { axis, anchor } = alignment;
  const size = axis === 'x' ? 'width' : 'height';
  const reference = target ?? getEnclosingBox(boxes);
  const line = reference[axis] + reference[size] * anchor;

  return boxes.flatMap((box, index) => {
    const offset = line - (box[axis] + box[size] * anchor);
    if (Math.abs(offset) < TOLERANCE) return [];

    return [{ index, delta: { x: 0, y: 0, [axis]: offset } }];
  });
}

export type WeaveDistributeGeometryOptions = {
  axis: WeaveDistributeNodesToolActionAxis;
  mode?: WeaveDistributeNodesToolActionMode;
  gap?: number;
  /** Where the first box starts and the last one ends, instead of where they are. */
  bounds?: { start: number; end: number };
  /** Break ties between boxes in the same place. */
  keys?: string[];
};

type DistributeSequenceOptions = Pick<
  WeaveDistributeGeometryOptions,
  'mode' | 'gap' | 'bounds'
>;

// the part of a box's size that is made equally spaced
const SPACED_PART: Record<WeaveDistributeNodesToolActionMode, number> = {
  gaps: 0.5,
  centers: 0.5,
  starts: 0,
  ends: 1,
};

type Span = { index: number; key: string; start: number; size: number };

const compare = (a: Span, b: Span, part: number): number => {
  const offset = a.start + a.size * part - (b.start + b.size * part);
  if (Math.abs(offset) >= TOLERANCE) return offset;
  if (a.key !== b.key) return a.key < b.key ? -1 : 1;

  return a.index - b.index;
};

const endOf = (span: Span) => span.start + span.size;

const getTotalSize = (spans: Span[]) =>
  spans.reduce((total, span) => total + span.size, 0);

// the start of each box, with the same space between neighbours
function placeWithGap(spans: Span[], from: number, gap: number): number[] {
  let start = from;

  return spans.map((span) => {
    const placed = start;
    start += span.size + gap;

    return placed;
  });
}

// the start of each box, with `distance` from `part` of one to that of the next
function placeAtDistance(
  spans: Span[],
  from: number,
  distance: number,
  part: number,
  lead: number
): number[] {
  return spans.map(
    (span, index) => from + lead + distance * index - span.size * part
  );
}

// the start of each box, with `part` of each one evenly spaced
function placeEvenly(
  spans: Span[],
  from: number,
  to: number,
  part: number
): number[] {
  const last = spans.length - 1;
  const first = from + spans[0].size * part;
  const step = (to - spans[last].size * (1 - part) - first) / last;

  return spans.map((span, index) => first + step * index - span.size * part);
}

// boxes too big for equal gaps, whose centres are already evenly spaced
function isSpreadWithoutRoom(spans: Span[]): boolean {
  const sorted = [...spans].sort((a, b) => compare(a, b, 0.5));
  const from = sorted[0].start;
  const to = endOf(sorted.at(-1)!);
  if (getTotalSize(sorted) - (to - from) < TOLERANCE) return false;

  return placeEvenly(sorted, from, to, 0.5).every(
    (start, index) => Math.abs(start - sorted[index].start) < TOLERANCE
  );
}

/**
 * The boxes in the order they are spread in. Without `bounds` the box that
 * starts first stays first and, without a gap, the one that ends last stays
 * last; a box doing both is left out. A gap between centres or edges keeps that
 * order, so the box with the first of them stays.
 */
function getSequence(
  spans: Span[],
  part: number,
  { mode = 'gaps', gap, bounds }: DistributeSequenceOptions
): Span[] {
  const sorted = [...spans].sort((a, b) => compare(a, b, part));
  if (bounds || (gap !== undefined && mode !== 'gaps')) return sorted;

  const first = [...spans].sort((a, b) => compare(a, b, 0))[0];
  const rest = sorted.filter((span) => span !== first);
  if (gap !== undefined) return [first, ...rest];
  if (!rest.length) return [first];

  const last = [...rest].sort((a, b) => compare(b, a, 1))[0];
  if (endOf(first) - endOf(last) >= TOLERANCE) {
    return getSequence(rest, part, { mode });
  }

  return [first, ...rest.filter((span) => span !== last), last];
}

// where each box of the sequence starts once spread
function getStarts(
  sequence: Span[],
  part: number,
  { mode = 'gaps', gap, bounds }: DistributeSequenceOptions
): number[] {
  const from = bounds?.start ?? sequence[0].start;

  if (gap !== undefined) {
    if (mode === 'gaps') return placeWithGap(sequence, from, gap);

    // with no distance all are first, so the widest one is kept in the bounds
    const lead =
      bounds && gap === 0
        ? Math.max(...sequence.map((span) => span.size * part))
        : sequence[0].size * part;
    return placeAtDistance(sequence, from, gap, part, lead);
  }

  const to = bounds?.end ?? endOf(sequence.at(-1)!);
  const equalGap = (to - from - getTotalSize(sequence)) / (sequence.length - 1);

  return mode === 'gaps' && equalGap > -TOLERANCE
    ? placeWithGap(sequence, from, equalGap)
    : placeEvenly(sequence, from, to, part);
}

/**
 * Moves that space boxes along an axis. A box already in its place gets no move.
 * When equal gaps would make boxes overlap, their centres are spaced instead.
 * A `gap` is the exact distance between what the mode spaces.
 */
export function getDistributeMoves(
  boxes: BoundingBox[],
  options: WeaveDistributeGeometryOptions
): WeaveArrangeMove[] {
  const { axis, mode = 'gaps', gap, bounds, keys = [] } = options;
  if (boxes.length < 2) return [];

  const along = axis === 'horizontal' ? 'x' : 'y';
  const size = axis === 'horizontal' ? 'width' : 'height';
  const spans = boxes.map((box, index) => ({
    index,
    key: keys[index] ?? '',
    start: box[along],
    size: box[size],
  }));
  const spreading = mode === 'gaps' && gap === undefined;
  if (spreading && !bounds && isSpreadWithoutRoom(spans)) return [];

  const part = SPACED_PART[mode];
  const sequence = getSequence(spans, part, options);
  if (sequence.length < 2) return [];

  const starts = getStarts(sequence, part, options);

  return sequence
    .map((span, order) => ({
      index: span.index,
      offset: starts[order] - span.start,
    }))
    .filter(({ offset }) => Math.abs(offset) >= TOLERANCE)
    .sort((a, b) => a.index - b.index)
    .map(({ index, offset }) => ({
      index,
      delta: { x: 0, y: 0, [along]: offset },
    }));
}

const overlapOf = (a: BoundingBox, b: BoundingBox) =>
  Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);

// whether two boxes share more than half of the height of the shorter one
function inSameRow(a: BoundingBox, b: BoundingBox): boolean {
  const [shorter, taller] = a.height <= b.height ? [a, b] : [b, a];
  if (shorter.height > TOLERANCE) return overlapOf(a, b) > shorter.height / 2;

  // a flat box, such as a horizontal line, shares no height
  const offset = shorter.y - taller.y;

  return (
    Math.abs(offset) < TOLERANCE ||
    (offset > 0 && offset < taller.height - TOLERANCE)
  );
}

// the band a row takes: the average of its boxes
const getBand = (row: BoundingBox[]): BoundingBox => {
  const average = (side: 'y' | 'height') =>
    row.reduce((total, box) => total + box[side], 0) / row.length;

  return { x: 0, width: 0, y: average('y'), height: average('height') };
};

/**
 * The boxes as they are read: rows from top to bottom and, in a row, from left
 * to right. A box joins a row when it is in line with the boxes already in it,
 * taken from the top.
 *
 * @returns The positions the boxes have in the given list, in reading order.
 */
export function getReadingOrder(
  boxes: BoundingBox[],
  keys: string[] = []
): number[] {
  return getRows(boxes, keys).flat();
}

function getRows(boxes: BoundingBox[], keys: string[]): number[][] {
  const byKey = (a: number, b: number) =>
    (keys[a] ?? '').localeCompare(keys[b] ?? '') || a - b;
  let left = boxes
    .map((_, index) => index)
    .sort(
      (a, b) =>
        boxes[a].y - boxes[b].y || boxes[a].x - boxes[b].x || byKey(a, b)
    );
  const rows: number[][] = [];

  while (left.length) {
    const row: number[] = [];
    const others: number[] = [];
    for (const index of left) {
      const joins =
        !row.length ||
        inSameRow(getBand(row.map((item) => boxes[item])), boxes[index]);
      (joins ? row : others).push(index);
    }
    rows.push(row.toSorted((a, b) => boxes[a].x - boxes[b].x || byKey(a, b)));
    left = others;
  }

  return rows;
}

export type WeaveGridGeometryOptions = {
  columns?: number;
  /** Width at which rows wrap, instead of a number of columns. */
  maxWidth?: number;
  gap: number;
  /** Top-left corner of the grid, by default that of the box around them. */
  origin?: Vector2d;
};

function placeInColumns(
  boxes: BoundingBox[],
  columns: number,
  gap: number,
  origin: Vector2d
): Vector2d[] {
  const widths: number[] = [];
  const heights: number[] = [];
  boxes.forEach((box, index) => {
    const column = index % columns;
    const row = Math.floor(index / columns);
    widths[column] = Math.max(widths[column] ?? 0, box.width);
    heights[row] = Math.max(heights[row] ?? 0, box.height);
  });

  const starts = (from: number, sizes: number[]) => {
    let start = from;

    return sizes.map((size) => {
      const placed = start;
      start += size + gap;

      return placed;
    });
  };
  const xs = starts(origin.x, widths);
  const ys = starts(origin.y, heights);

  return boxes.map((_, index) => ({
    x: xs[index % columns],
    y: ys[Math.floor(index / columns)],
  }));
}

function placeWrapped(
  boxes: BoundingBox[],
  maxWidth: number,
  gap: number,
  origin: Vector2d
): Vector2d[] {
  let { x, y } = origin;
  let tallest = 0;

  return boxes.map((box) => {
    if (x > origin.x && x + box.width - origin.x > maxWidth + TOLERANCE) {
      x = origin.x;
      y += tallest + gap;
      tallest = 0;
    }
    const placed = { x, y };
    x += box.width + gap;
    tallest = Math.max(tallest, box.height);

    return placed;
  });
}

/**
 * Moves that lay boxes out, in the order given, in rows. With `maxWidth` rows
 * wrap at that width; otherwise there are `columns` of them, by default the
 * square root of their number, rounded up. A box already in its place gets no
 * move.
 */
export function getGridMoves(
  boxes: BoundingBox[],
  { columns, maxWidth, gap, origin }: WeaveGridGeometryOptions
): WeaveArrangeMove[] {
  if (!boxes.length) return [];

  const from = origin ?? getEnclosingBox(boxes);
  const places =
    maxWidth === undefined
      ? placeInColumns(
          boxes,
          columns ?? Math.ceil(Math.sqrt(boxes.length)),
          gap,
          from
        )
      : placeWrapped(boxes, maxWidth, gap, from);

  return places.flatMap((place, index) => {
    const delta = { x: place.x - boxes[index].x, y: place.y - boxes[index].y };

    return Math.abs(delta.x) < TOLERANCE && Math.abs(delta.y) < TOLERANCE
      ? []
      : [{ index, delta }];
  });
}

/**
 * Where each size goes in a grid that starts at `origin`, filled from left to
 * right and top to bottom. Without a positive number of columns there is one
 * row.
 */
export function getGridPositions(
  sizes: { width: number; height: number }[],
  columns: number,
  gap: number,
  origin: Vector2d
): Vector2d[] {
  const boxes = sizes.map(({ width, height }) => ({
    ...origin,
    width,
    height,
  }));
  const positions = boxes.map(() => ({ ...origin }));
  const moves = getGridMoves(boxes, {
    columns: columns > 0 ? columns : boxes.length,
    gap,
    origin,
  });
  for (const { index, delta } of moves) {
    positions[index] = { x: origin.x + delta.x, y: origin.y + delta.y };
  }

  return positions;
}

// sizes this close are the same: resized nodes carry rounding errors
const SIZE_TOLERANCE = 0.01;

const isNear = (a: number, b: number) => Math.abs(a - b) < SIZE_TOLERANCE;

function getMedian(values: number[]): number {
  return values.toSorted((a, b) => a - b)[Math.floor((values.length - 1) / 2)];
}

export type WeaveMasonryGeometryOptions = {
  /** By default, the square root of the number of boxes, rounded up. */
  columns?: number;
  /** By default, the median width of the boxes. */
  columnWidth?: number;
  gap: number;
  origin?: Vector2d;
};

/**
 * Where boxes go, in the order given, in columns of one width: each one takes
 * that width, keeps its proportions and goes to the shortest column.
 *
 * @returns The new box of each one.
 */
export function getMasonryBoxes(
  boxes: BoundingBox[],
  { columns, columnWidth, gap, origin }: WeaveMasonryGeometryOptions
): BoundingBox[] {
  if (!boxes.length) return [];

  const from = origin ?? getEnclosingBox(boxes);
  const width = columnWidth ?? getMedian(boxes.map((box) => box.width));
  const bottoms = Array.from(
    { length: columns ?? Math.ceil(Math.sqrt(boxes.length)) },
    () => from.y
  );

  return boxes.map((box) => {
    const column = bottoms.reduce(
      (best, bottom, index) =>
        bottom < bottoms[best] - SIZE_TOLERANCE ? index : best,
      0
    );
    const placed = {
      x: from.x + column * (width + gap),
      y: bottoms[column],
      width,
      height: (box.height * width) / box.width,
    };
    bottoms[column] += placed.height + gap;

    return placed;
  });
}

/**
 * The order to fill masonry columns with: the reading order, or, for boxes that
 * already are in columns of one width, from top to bottom, which is the order
 * they were placed in.
 *
 * @returns The positions the boxes have in the given list.
 */
export function getMasonryOrder(
  boxes: BoundingBox[],
  columns = Math.ceil(Math.sqrt(boxes.length)),
  keys: string[] = []
): number[] {
  const lefts: number[] = [];
  for (const box of boxes) {
    if (!lefts.some((left) => isNear(left, box.x))) lefts.push(box.x);
  }
  const inColumns =
    lefts.length <= columns &&
    boxes.every((box) => isNear(box.width, boxes[0].width));
  if (!inColumns) return getReadingOrder(boxes, keys);

  return boxes
    .map((_, index) => index)
    .sort((a, b) =>
      isNear(boxes[a].y, boxes[b].y)
        ? boxes[a].x - boxes[b].x
        : boxes[a].y - boxes[b].y
    );
}

export type WeaveJustifiedGeometryOptions = {
  /** By default, the median height of the boxes. */
  rowHeight?: number;
  /** Width the rows fill. By default, that of the box around the boxes. */
  maxWidth?: number;
  gap: number;
  origin?: Vector2d;
};

// whether the boxes already are justified rows of that width
function isJustified(
  boxes: BoundingBox[],
  width: number,
  gap: number,
  origin: Vector2d
): boolean {
  const rows = getRows(boxes, []);
  let y = origin.y;

  return rows.every((row, index) => {
    const height = boxes[row[0]].height;
    let x = origin.x;
    const inLine = row.every((item) => {
      const box = boxes[item];
      const fits =
        isNear(box.x, x) && isNear(box.y, y) && isNear(box.height, height);
      x += box.width + gap;

      return fits;
    });
    y += height + gap;
    const filled = isNear(x - gap - origin.x, width);

    return inLine && (filled || index === rows.length - 1);
  });
}

// boxes in rows that fill the width at a height close to the wanted one
function getJustifiedRows(
  aspects: number[],
  height: number,
  width: number,
  gap: number
): { row: number[]; height: number }[] {
  const fitted = (row: number[]) => {
    const total = row.reduce((sum, item) => sum + aspects[item], 0);
    const space = width - gap * (row.length - 1);

    return space > 0 ? space / total : height;
  };
  const rows: { row: number[]; height: number }[] = [];
  let row: number[] = [];
  const close = () => {
    rows.push({ row, height: fitted(row) });
    row = [];
  };

  aspects.forEach((_, index) => {
    const longer = [...row, index];
    if (fitted(longer) >= height - SIZE_TOLERANCE) {
      row = longer;
      return;
    }
    // shrink the row with this box, or stretch it without: whichever is closer
    if (!row.length || height / fitted(longer) <= fitted(row) / height) {
      row = longer;
      close();
    } else {
      close();
      row = [index];
      if (fitted(row) < height) close();
    }
  });
  if (row.length) {
    rows.push({ row, height: Math.min(height, fitted(row)) });
  }

  return rows;
}

/**
 * Where boxes go, in the order given, in rows of one height each that fill a
 * width, keeping their proportions. The last row is not stretched. Without a
 * `rowHeight`, boxes already in justified rows stay.
 *
 * @returns The new box of each one.
 */
export function getJustifiedBoxes(
  boxes: BoundingBox[],
  { rowHeight, maxWidth, gap, origin }: WeaveJustifiedGeometryOptions
): BoundingBox[] {
  if (!boxes.length) return [];

  const enclosing = getEnclosingBox(boxes);
  const from = origin ?? enclosing;
  const width = maxWidth ?? enclosing.width;
  if (rowHeight === undefined && isJustified(boxes, width, gap, from)) {
    return boxes;
  }

  const aspects = boxes.map((box) => box.width / box.height);
  const placed: BoundingBox[] = [];
  let y = from.y;
  const target = rowHeight ?? getMedian(boxes.map((box) => box.height));
  for (const { row, height } of getJustifiedRows(aspects, target, width, gap)) {
    let x = from.x;
    for (const index of row) {
      placed[index] = { x, y, width: aspects[index] * height, height };
      x += placed[index].width + gap;
    }
    y += height + gap;
  }

  return placed;
}
