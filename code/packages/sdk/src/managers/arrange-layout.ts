// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type Konva from 'konva';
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
  getReadingOrder,
  getTidyMoves,
  type ArrangeMove,
} from '@/utils/arrange';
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
  /** Width at which rows wrap, instead of a number of columns. */
  maxWidth?: number;
  /**
   * Space between nodes and between rows. A grid defaults to 20; tidy up keeps
   * the most common one.
   */
  gap?: number;
  /**
   * `'position'`, the default, fills the layout as the nodes are read now;
   * `'given'` keeps the order the nodes are given in.
   */
  order?: WeaveArrangeNodesToolActionOrder;
  /** `'parent'` lays each node out inside its frame. */
  reference?: 'selection' | 'parent';
};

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

    return this.planGroups(
      selectedNodes,
      reference,
      reference === 'parent' ? 1 : 2,
      this.getInvalidLayout(options)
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

  // tidy up takes its rows and order from where the nodes are
  private getTidyConflict({
    columns,
    maxWidth,
    order,
  }: Partial<WeaveArrangeNodesOptions>): WeaveArrangeRefusal | undefined {
    if (order !== ARRANGE_NODES_ORDER.POSITION) return 'invalid-order';
    if (columns !== undefined) return 'invalid-columns';

    return maxWidth === undefined ? undefined : 'invalid-size';
  }

  private getInvalidLayout({
    layout,
    columns,
    maxWidth,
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
    if (layout === ARRANGE_NODES_LAYOUT.TIDY) {
      const conflict = this.getTidyConflict({ columns, maxWidth, order });
      if (conflict) return conflict;
    }
    // a negative gap would change the rows the next time they are read
    if (!Number.isFinite(gap) || gap < 0) return 'invalid-gap';
    if (
      columns !== undefined &&
      (!Number.isInteger(columns) || columns < 1 || maxWidth !== undefined)
    ) {
      return 'invalid-columns';
    }

    return maxWidth !== undefined &&
      !(Number.isFinite(maxWidth) && maxWidth > 0)
      ? 'invalid-size'
      : undefined;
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

    return this.commit('arrange', moves, plan, reason);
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

  private getLayoutMoves(
    measured: WeaveArrangeMeasured[],
    frame: Konva.Node | null,
    { layout, columns, maxWidth, gap }: WeaveArrangeNodesOptions
  ): ArrangeMove[] {
    const boxes = measured.map(({ box }) => box);

    if (layout === ARRANGE_NODES_LAYOUT.TIDY) {
      return getTidyMoves(boxes, {
        gap,
        fallbackGap: ARRANGE_NODES_DEFAULT_GAP,
        inside: frame ? { x: 0, y: 0 } : undefined,
        keys: measured.map(({ node }) => node.getAttrs().id ?? ''),
      });
    }

    const space = gap ?? ARRANGE_NODES_DEFAULT_GAP;
    const wraps = frame && columns === undefined;

    return getGridMoves(boxes, {
      columns,
      maxWidth:
        maxWidth ??
        (wraps ? frame.getAttrs().frameWidth - 2 * space : undefined),
      gap: space,
      origin: frame ? { x: space, y: space } : undefined,
    });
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

      const found = this.getLayoutMoves(measured, frame, options);
      moves.push(
        ...found.map(({ index, delta }) => ({ ...measured[index], delta }))
      );

      if (frame) {
        const box = { x: 0, y: 0, width: frameWidth, height: frameHeight };
        targets.push({ type: 'frame', nodeId: id, box, space });
      } else {
        // the room the nodes take once arranged
        const deltas = new Map(found.map(({ index, delta }) => [index, delta]));
        const box = getEnclosingBox(
          measured.map(({ box }, index) => {
            const delta = deltas.get(index) ?? { x: 0, y: 0 };
            return { ...box, x: box.x + delta.x, y: box.y + delta.y };
          })
        );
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
