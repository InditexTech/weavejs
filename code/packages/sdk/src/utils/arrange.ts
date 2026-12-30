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

export type ArrangeMove = {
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
): ArrangeMove[] {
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

export type DistributeOptions = {
  axis: WeaveDistributeNodesToolActionAxis;
  mode?: WeaveDistributeNodesToolActionMode;
  gap?: number;
  /** Where the first box starts and the last one ends, instead of where they are. */
  bounds?: { start: number; end: number };
  /** Break ties between boxes in the same place. */
  keys?: string[];
};

type DistributeSequenceOptions = Pick<
  DistributeOptions,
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
  options: DistributeOptions
): ArrangeMove[] {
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

export type GridOptions = {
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
  { columns, maxWidth, gap, origin }: GridOptions
): ArrangeMove[] {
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

  return getMovesTo(boxes, places);
}

function getMovesTo(boxes: BoundingBox[], places: Vector2d[]): ArrangeMove[] {
  return places.flatMap((place, index) => {
    const delta = { x: place.x - boxes[index].x, y: place.y - boxes[index].y };

    return Math.abs(delta.x) < TOLERANCE && Math.abs(delta.y) < TOLERANCE
      ? []
      : [{ index, delta }];
  });
}

// boxes that all share some area are a pile, with no rows to keep
function isPile(boxes: BoundingBox[]): boolean {
  const shared = (axis: 'x' | 'y', size: 'width' | 'height') =>
    Math.min(...boxes.map((box) => box[axis] + box[size])) -
    Math.max(...boxes.map((box) => box[axis]));

  return (
    boxes.length > 1 &&
    shared('x', 'width') > TOLERANCE &&
    shared('y', 'height') > TOLERANCE
  );
}

// the space most often found between neighbours of a row and between rows;
// among equally common ones, the middle one
function getCommonGap(
  boxes: BoundingBox[],
  rows: number[][]
): number | undefined {
  const gaps: number[] = [];
  rows.forEach((row, index) => {
    for (let i = 1; i < row.length; i++) {
      const previous = boxes[row[i - 1]];
      gaps.push(boxes[row[i]].x - previous.x - previous.width);
    }
    if (index === 0) return;
    const above = rows[index - 1].map((item) => boxes[item]);
    gaps.push(
      Math.min(...row.map((item) => boxes[item].y)) -
        Math.max(...above.map((box) => box.y + box.height))
    );
  });

  const counts = new Map<number, number>();
  for (const gap of gaps) {
    const rounded = Math.round(gap);
    if (rounded >= 0) counts.set(rounded, (counts.get(rounded) ?? 0) + 1);
  }
  const most = Math.max(0, ...counts.values());
  const common = [...counts.keys()]
    .filter((gap) => counts.get(gap) === most)
    .toSorted((a, b) => a - b);

  return common[Math.floor((common.length - 1) / 2)];
}

export type TidyOptions = {
  /** By default, the most common space between the boxes, or `fallbackGap`. */
  gap?: number;
  fallbackGap: number;
  /** Puts the corner one gap inside this point, instead of where the boxes are. */
  inside?: Vector2d;
  keys?: string[];
};

/**
 * Moves that keep the rows the boxes are in and their order, line up the top of
 * each row and its left side, and put the same gap between neighbours and
 * between rows. A pile of overlapping boxes is split in rows of the square root
 * of their number.
 */
export function getTidyMoves(
  boxes: BoundingBox[],
  { gap, fallbackGap, inside, keys = [] }: TidyOptions
): ArrangeMove[] {
  if (!boxes.length) return [];

  let rows = getRows(boxes, keys);
  const pile = isPile(boxes);
  if (pile) {
    const columns = Math.ceil(Math.sqrt(boxes.length));
    const order = rows.flat();
    rows = Array.from({ length: Math.ceil(order.length / columns) }, (_, row) =>
      order.slice(row * columns, (row + 1) * columns)
    );
  }
  const space =
    gap ?? (pile ? undefined : getCommonGap(boxes, rows)) ?? fallbackGap;
  const corner = inside
    ? { x: inside.x + space, y: inside.y + space }
    : getEnclosingBox(boxes);

  const places: Vector2d[] = [];
  let y = corner.y;
  for (const row of rows) {
    let x = corner.x;
    for (const index of row) {
      places[index] = { x, y };
      x += boxes[index].width + space;
    }
    y += Math.max(...row.map((index) => boxes[index].height)) + space;
  }

  return getMovesTo(boxes, places);
}
