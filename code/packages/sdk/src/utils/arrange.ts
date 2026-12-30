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
