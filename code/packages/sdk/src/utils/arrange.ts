// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type { BoundingBox } from '@inditextech/weave-types';
import type { Vector2d } from 'konva/lib/types';
import { ALIGN_NODES_ALIGN_TO } from '@/actions/align-nodes-tool/constants';
import type { WeaveAlignNodesToolActionAlignTo } from '@/actions/align-nodes-tool/types';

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
