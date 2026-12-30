// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type Konva from 'konva';
import type { Vector2d } from 'konva/lib/types';
import type { BoundingBox } from '@inditextech/weave-types';
import {
  ARRANGE_NODES_DEFAULT_GAP,
  ARRANGE_NODES_LAYOUT,
  ARRANGE_NODES_ORDER,
} from '@/actions/arrange-nodes-tool/constants';
import type {
  WeaveArrangeNodesToolActionLayout,
  WeaveArrangeNodesToolActionOrder,
} from '@/actions/arrange-nodes-tool/types';
import {
  getEnclosingBox,
  getGridMoves,
  getJustifiedBoxes,
  getMasonryBoxes,
  getMasonryOrder,
  getReadingOrder,
} from '@/utils/arrange';
import { WEAVE_FRAME_NODE_TYPE } from '@/nodes/frame/constants';
import type { WeaveNode } from '@/nodes/node';
import {
  WeaveArrangeManager,
  type WeaveAlignPreview,
  type WeaveArrangeGroupPlan,
  type WeaveArrangeMeasured,
  type WeaveArrangeNodeMove,
  type WeaveArrangeRefusal,
  type WeaveArrangeResult,
  type WeaveArrangeTarget,
} from './arrange';

export type WeaveArrangeNodesOptions = {
  layout: WeaveArrangeNodesToolActionLayout;
  /** Columns of the grid. By default, the square root of the number of nodes. */
  columns?: number;
  /**
   * Width at which grid rows wrap, instead of a number of columns, or width
   * that justified rows fill.
   */
  maxWidth?: number;
  /** Width of the masonry columns. By default, the median width. */
  columnWidth?: number;
  /** Height justified rows aim for. By default, the median height. */
  rowHeight?: number;
  /** Space between columns and between rows. Defaults to 20. */
  gap?: number;
  /**
   * `'position'`, the default, fills the layout as the nodes are read now;
   * `'given'` keeps the order the nodes are given in.
   */
  order?: WeaveArrangeNodesToolActionOrder;
  /** `'parent'` lays each node out inside its frame. */
  reference?: 'selection' | 'parent';
};

const RESIZING = new Set<string>([
  ARRANGE_NODES_LAYOUT.MASONRY,
  ARRANGE_NODES_LAYOUT.JUSTIFIED,
]);

type Placed = { item: WeaveArrangeMeasured; resized: BoundingBox };

export class WeaveArrangeLayoutManager extends WeaveArrangeManager {
  arrange(
    selectedNodes: Konva.Node[],
    options: WeaveArrangeNodesOptions
  ): WeaveArrangeResult {
    this.instance.getStore().flushPendingRender();

    return this.applyLayout(this.planLayout(selectedNodes, options), options);
  }

  arrangeNodes(
    nodeIds: string[],
    options: WeaveArrangeNodesOptions
  ): WeaveArrangeResult {
    this.instance.getStore().flushPendingRender();

    return this.applyLayout(this.planLayoutNodes(nodeIds, options), options);
  }

  previewArrangeNodes(
    nodeIds: string[],
    options: WeaveArrangeNodesOptions
  ): WeaveAlignPreview {
    this.instance.getStore().flushPendingRender();

    const plan = this.planLayoutNodes(nodeIds, options);
    const reason = this.getLayoutRefusal(plan, options);
    if (reason) {
      return { moves: [], targets: [], skipped: plan.skipped, reason };
    }

    return this.toPreview(this.getPlacements(plan, options), plan.skipped);
  }

  canArrangeNodes(
    nodeIds: string[],
    options?: Partial<WeaveArrangeNodesOptions>
  ): { ok: boolean; reason?: WeaveArrangeRefusal } {
    return this.canArrange(this.findNodes(nodeIds).nodes, options);
  }

  /** Whether arranging the nodes could move one. Writes and draws nothing. */
  canArrange(
    selectedNodes: Konva.Node[],
    options?: Partial<WeaveArrangeNodesOptions>
  ): { ok: boolean; reason?: WeaveArrangeRefusal } {
    const { reason } = this.planLayout(selectedNodes, options);

    return reason ? { ok: false, reason } : { ok: true };
  }

  private planLayout(
    selectedNodes: Konva.Node[],
    options: Partial<WeaveArrangeNodesOptions> = {}
  ): WeaveArrangeGroupPlan {
    const { reference = 'selection' } = options;

    const resizes =
      options.layout !== undefined && RESIZING.has(options.layout);

    return this.planGroups(
      selectedNodes,
      reference,
      reference === 'parent' ? 1 : 2,
      this.getInvalidLayout(options),
      resizes ? (node) => this.canResize(node) : undefined
    );
  }

  private planLayoutNodes(
    nodeIds: string[],
    options: WeaveArrangeNodesOptions
  ): WeaveArrangeGroupPlan {
    const { nodes, missing } = this.findNodes(nodeIds);
    const plan = this.planLayout(nodes, options);
    plan.skipped.unshift(...missing);

    return plan;
  }

  // frames do not scale their content, so they keep their size
  private canResize(node: Konva.Node): boolean {
    const { nodeType } = node.getAttrs();
    const handler = this.instance.getNodeHandler<WeaveNode>(nodeType);

    return nodeType !== WEAVE_FRAME_NODE_TYPE && !!handler?.getResizedProps;
  }

  private getInvalidLayout({
    layout,
    columns,
    maxWidth,
    columnWidth,
    rowHeight,
    gap = ARRANGE_NODES_DEFAULT_GAP,
    order = ARRANGE_NODES_ORDER.POSITION,
    reference = 'selection',
  }: Partial<WeaveArrangeNodesOptions>): WeaveArrangeRefusal | undefined {
    if (reference !== 'selection' && reference !== 'parent') {
      return 'invalid-reference';
    }
    if (!Object.values(ARRANGE_NODES_ORDER).includes(order)) {
      return 'invalid-order';
    }
    // a negative gap would change the rows the next time they are read
    if (!Number.isFinite(gap) || gap < 0) return 'invalid-gap';
    if (
      columns !== undefined &&
      (!Number.isInteger(columns) ||
        columns < 1 ||
        maxWidth !== undefined ||
        layout === ARRANGE_NODES_LAYOUT.JUSTIFIED)
    ) {
      return 'invalid-columns';
    }

    // each size belongs to one layout or two
    const misplaced =
      (maxWidth !== undefined && layout === ARRANGE_NODES_LAYOUT.MASONRY) ||
      (columnWidth !== undefined && layout !== ARRANGE_NODES_LAYOUT.MASONRY) ||
      (rowHeight !== undefined && layout !== ARRANGE_NODES_LAYOUT.JUSTIFIED);
    const wrong = [maxWidth, columnWidth, rowHeight].some(
      (size) => size !== undefined && !(Number.isFinite(size) && size > 0)
    );

    return misplaced || wrong ? 'invalid-size' : undefined;
  }

  private getLayoutRefusal(
    plan: WeaveArrangeGroupPlan,
    { layout }: WeaveArrangeNodesOptions
  ): WeaveArrangeRefusal | undefined {
    return Object.values(ARRANGE_NODES_LAYOUT).includes(layout)
      ? plan.reason
      : 'no-layout';
  }

  private applyLayout(
    plan: WeaveArrangeGroupPlan,
    options: WeaveArrangeNodesOptions
  ): WeaveArrangeResult {
    const reason = this.getLayoutRefusal(plan, options);
    const moves = reason ? [] : this.getPlacements(plan, options).moves;

    if (!RESIZING.has(options.layout)) {
      return this.commit('arrange', moves, plan, reason);
    }
    this.moveAndResize(moves, plan.inFrames);

    return this.report(
      'arrange',
      moves.map(({ node }) => node),
      plan.skipped,
      reason
    );
  }

  private moveAndResize(
    moves: WeaveArrangeNodeMove[],
    inFrames: boolean
  ): void {
    if (!moves.length) return;

    const stage = this.instance.getStage();
    const store = this.instance.getStore();
    const changes = moves.map(({ node, box, delta, resized }) => {
      const to = resized ?? { ...box, x: box.x + delta.x, y: box.y + delta.y };
      const scale = to.width / box.width;
      const toParent = inFrames
        ? null
        : node.getParent()!.getAbsoluteTransform(stage).copy().invert();
      const corner = toParent?.point(box) ?? box;
      const target = toParent?.point(to) ?? to;
      const handler = this.instance.getNodeHandler<WeaveNode>(
        node.getAttrs().nodeType
      )!;

      return {
        id: node.getAttrs().id ?? '',
        props: {
          ...handler.getResizedProps!(node, { x: scale, y: scale }),
          // the shape scales about the node's position
          x: target.x - scale * (corner.x - node.x()),
          y: target.y - scale * (corner.y - node.y()),
        },
      };
    });

    store.stopUndoCapture();
    this.instance.stateTransactional(() => {
      for (const { id, props } of changes) {
        this.instance.updateNodePropsNT(id, props);
      }
    });
    // a label that no longer fits grows its node while drawing: same undo step
    store.flushPendingRender();
    store.stopUndoCapture();
  }

  private getResizingMoves(
    measured: WeaveArrangeMeasured[],
    frame: Konva.Node | null,
    options: WeaveArrangeNodesOptions
  ): WeaveArrangeNodeMove[] {
    const gap = options.gap ?? ARRANGE_NODES_DEFAULT_GAP;
    const sized = measured.filter(({ box }) => box.width > 0 && box.height > 0);
    // the width of the frame, one gap in
    const inner = frame ? frame.getAttrs().frameWidth - 2 * gap : undefined;
    if (!sized.length || (inner !== undefined && inner <= 0)) return [];

    const origin = frame ? { x: gap, y: gap } : undefined;
    const placed =
      options.layout === ARRANGE_NODES_LAYOUT.MASONRY
        ? this.placeMasonry(sized, { ...options, gap }, inner, origin)
        : this.placeJustified(sized, { ...options, gap }, inner, origin);

    return placed.flatMap(({ item, resized }) => {
      const changed = (['x', 'y', 'width', 'height'] as const).some(
        (key) => Math.abs(resized[key] - item.box[key]) >= 0.01
      );
      const delta = {
        x: resized.x - item.box.x,
        y: resized.y - item.box.y,
      };

      return changed ? [{ ...item, delta, resized }] : [];
    });
  }

  private placeMasonry(
    measured: WeaveArrangeMeasured[],
    {
      columns,
      columnWidth,
      order,
      gap,
    }: WeaveArrangeNodesOptions & { gap: number },
    inner?: number,
    origin?: Vector2d
  ): Placed[] {
    const ordered =
      order === ARRANGE_NODES_ORDER.GIVEN
        ? measured
        : getMasonryOrder(
            measured.map(({ box }) => box),
            columns,
            measured.map(({ node }) => node.getAttrs().id ?? '')
          ).map((index) => measured[index]);
    const count = columns ?? Math.ceil(Math.sqrt(measured.length));
    const fitted =
      inner === undefined ? undefined : (inner - gap * (count - 1)) / count;
    const width = columnWidth ?? fitted;
    // a frame too narrow for the columns
    if (width !== undefined && width <= 0) return [];

    const targets = getMasonryBoxes(
      ordered.map(({ box }) => box),
      { columns, columnWidth: width, gap, origin }
    );

    return ordered.map((item, index) => ({ item, resized: targets[index] }));
  }

  private placeJustified(
    measured: WeaveArrangeMeasured[],
    {
      rowHeight,
      maxWidth,
      order,
      gap,
    }: WeaveArrangeNodesOptions & { gap: number },
    inner?: number,
    origin?: Vector2d
  ): Placed[] {
    const ordered = this.inOrder(measured, order);
    const targets = getJustifiedBoxes(
      ordered.map(({ box }) => box),
      { rowHeight, maxWidth: maxWidth ?? inner, gap, origin }
    );

    return ordered.map((item, index) => ({ item, resized: targets[index] }));
  }

  private inOrder(
    measured: WeaveArrangeMeasured[],
    order?: WeaveArrangeNodesToolActionOrder
  ): WeaveArrangeMeasured[] {
    if (order === ARRANGE_NODES_ORDER.GIVEN) return measured;

    return getReadingOrder(
      measured.map(({ box }) => box),
      measured.map(({ node }) => node.getAttrs().id ?? '')
    ).map((index) => measured[index]);
  }

  private getGridNodeMoves(
    measured: WeaveArrangeMeasured[],
    frame: Konva.Node | null,
    {
      columns,
      maxWidth,
      gap = ARRANGE_NODES_DEFAULT_GAP,
    }: WeaveArrangeNodesOptions
  ): WeaveArrangeNodeMove[] {
    // in a frame, rows wrap one gap before its right side
    const wraps = frame && columns === undefined;

    return getGridMoves(
      measured.map(({ box }) => box),
      {
        columns,
        maxWidth:
          maxWidth ??
          (wraps ? frame.getAttrs().frameWidth - 2 * gap : undefined),
        gap,
        origin: frame ? { x: gap, y: gap } : undefined,
      }
    ).map(({ index, delta }) => ({ ...measured[index], delta }));
  }

  // the room the nodes take once arranged
  private getArrangedBox(
    measured: WeaveArrangeMeasured[],
    moves: WeaveArrangeNodeMove[]
  ): BoundingBox {
    const moved = new Map(moves.map((move) => [move.node, move]));

    return getEnclosingBox(
      measured.map(({ node, box }) => {
        const move = moved.get(node);
        if (!move) return box;
        const { delta, resized } = move;

        return resized ?? { ...box, x: box.x + delta.x, y: box.y + delta.y };
      })
    );
  }

  private getPlacements(
    { groups, inFrames }: WeaveArrangeGroupPlan,
    options: WeaveArrangeNodesOptions
  ): { moves: WeaveArrangeNodeMove[]; targets: WeaveArrangeTarget[] } {
    const { order, reference } = options;
    const moves: WeaveArrangeNodeMove[] = [];
    const targets: WeaveArrangeTarget[] = [];

    for (const group of groups) {
      const measured = this.inOrder(
        group.map((node) => this.measure(node, inFrames)),
        order
      );
      const { space } = measured[0];
      const frame =
        reference === 'parent' ? this.getFrame(measured[0].node)! : null;
      const { id, frameWidth, frameHeight } = frame?.getAttrs() ?? {};
      const found = RESIZING.has(options.layout)
        ? this.getResizingMoves(measured, frame, options)
        : this.getGridNodeMoves(measured, frame, options);
      moves.push(...found);

      if (frame) {
        const box = { x: 0, y: 0, width: frameWidth, height: frameHeight };
        targets.push({ type: 'frame', nodeId: id, box, space });
      } else {
        const box = this.getArrangedBox(measured, found);
        targets.push({
          type: 'selection',
          ...(inFrames && { frameId: space.getAttrs().nodeId }),
          box,
          space,
        });
      }
    }

    return { moves, targets };
  }
}
