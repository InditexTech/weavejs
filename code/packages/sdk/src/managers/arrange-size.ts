// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import Konva from 'konva';
import type { Vector2d } from 'konva/lib/types';
import type { WeaveNode } from '@/nodes/node';
import { MATCH_SIZE_NODES_DIMENSION } from '@/actions/match-size-nodes-tool/constants';
import type { WeaveMatchSizeNodesToolActionDimension } from '@/actions/match-size-nodes-tool/types';
import {
  WeaveArrangeManager,
  type WeaveAlignPreview,
  type WeaveArrangeRefusal,
  type WeaveArrangeResult,
  type WeaveArrangeSkipped,
} from './arrange';

/**
 * The size nodes are given: the largest or smallest among them, that of one of
 * them, which does not change, or exact numbers in board units.
 */
export type WeaveMatchSizeTarget =
  | 'largest'
  | 'smallest'
  | { nodeId: string }
  | { width?: number; height?: number };

export type WeaveMatchSizeNodesOptions = {
  dimension: WeaveMatchSizeNodesToolActionDimension;
  /** Defaults to `'largest'`. */
  to?: WeaveMatchSizeTarget;
};

// the smallest size a node can be resized to by hand
const MIN_SIZE = 5;
const TOLERANCE = 1e-6;

const SIDES = ['width', 'height'] as const;

type Size = { width: number; height: number };

type Measured = Size & {
  node: Konva.Node;
  /** Corners of the node's shape in board coordinates. */
  corners: Vector2d[];
};

type SizePlan = {
  reason?: WeaveArrangeRefusal;
  skipped: WeaveArrangeSkipped[];
  /** Nodes that may be resized. */
  units: Konva.Node[];
  anchor?: Konva.Node;
  to: WeaveMatchSizeTarget;
};

type Resize = Measured & { scale: Vector2d };

export class WeaveArrangeSizeManager extends WeaveArrangeManager {
  matchSize(
    selectedNodes: Konva.Node[],
    options: WeaveMatchSizeNodesOptions
  ): WeaveArrangeResult {
    this.instance.getStore().flushPendingRender();

    return this.applySizes(
      this.planSizes(selectedNodes, options.to),
      options.dimension
    );
  }

  matchSizeNodes(
    nodeIds: string[],
    options: WeaveMatchSizeNodesOptions
  ): WeaveArrangeResult {
    this.instance.getStore().flushPendingRender();

    return this.applySizes(
      this.planSizeNodes(nodeIds, options.to),
      options.dimension
    );
  }

  previewMatchSizeNodes(
    nodeIds: string[],
    { dimension, to }: WeaveMatchSizeNodesOptions
  ): WeaveAlignPreview {
    this.instance.getStore().flushPendingRender();

    const plan = this.planSizeNodes(nodeIds, to);
    const reason = this.getSizeRefusal(plan, dimension);
    if (reason) {
      return { moves: [], targets: [], skipped: plan.skipped, reason };
    }

    const { resizes, sources } = this.getResizes(plan, dimension);

    return {
      moves: resizes.map(({ node, corners, scale }) => ({
        id: node.getAttrs().id ?? '',
        from: corners,
        to: this.scaleAroundCentre(corners, scale),
      })),
      targets: sources.map(({ node, corners }) => ({
        type: 'node' as const,
        nodeId: node.getAttrs().id,
        corners,
      })),
      skipped: plan.skipped,
    };
  }

  canMatchSizeNodes(
    nodeIds: string[],
    options?: Pick<WeaveMatchSizeNodesOptions, 'to'>
  ): { ok: boolean; reason?: WeaveArrangeRefusal } {
    return this.canMatchSize(this.findNodes(nodeIds).nodes, options);
  }

  /** Whether matching sizes could resize a node. Writes and draws nothing. */
  canMatchSize(
    selectedNodes: Konva.Node[],
    options?: Pick<WeaveMatchSizeNodesOptions, 'to'>
  ): { ok: boolean; reason?: WeaveArrangeRefusal } {
    const { reason } = this.planSizes(selectedNodes, options?.to);

    return reason ? { ok: false, reason } : { ok: true };
  }

  private planSizes(
    selectedNodes: Konva.Node[],
    to: WeaveMatchSizeTarget = 'largest'
  ): SizePlan {
    const plan: SizePlan = { skipped: [], units: [], to };

    const selected = this.getTopNodes(selectedNodes);
    if (!selected) return { ...plan, reason: 'busy' };

    const invalid = this.getInvalidTarget(selected, to);
    if (invalid) return { ...plan, reason: invalid };
    if (typeof to === 'object' && 'nodeId' in to) {
      plan.anchor = selected.find((node) => node.getAttrs().id === to.nodeId);
    }

    const { units, skipped } = this.splitSkipped(
      selected.filter((node) => node !== plan.anchor)
    );
    plan.skipped = skipped;
    for (const node of units) {
      if (this.getResizeHandler(node)) {
        plan.units.push(node);
      } else {
        const id = node.getAttrs().id ?? '';
        plan.skipped.push({ id, reason: 'not-resizable' });
      }
    }

    // largest and smallest compare the nodes among themselves
    const needed = typeof to === 'string' ? 2 : 1;
    if (plan.units.length < needed) {
      return { ...plan, reason: 'not-enough-nodes' };
    }

    return plan;
  }

  private getInvalidTarget(
    selected: Konva.Node[],
    to: WeaveMatchSizeTarget
  ): WeaveArrangeRefusal | undefined {
    if (to === 'largest' || to === 'smallest') return undefined;
    if (typeof to !== 'object' || to === null) return 'invalid-reference';

    if ('nodeId' in to) {
      const anchor = selected.find((node) => node.getAttrs().id === to.nodeId);
      // a locked node or one another user holds can be copied
      const skip = anchor ? this.getSkipReason(anchor) : null;

      return !anchor || skip === 'hidden' || skip === 'fixed-type'
        ? 'invalid-reference'
        : undefined;
    }

    const given = SIDES.filter((side) => to[side] !== undefined);
    if (!given.length) return 'invalid-reference';

    return given.every((side) => Number.isFinite(to[side]) && to[side]! > 0)
      ? undefined
      : 'invalid-size';
  }

  private planSizeNodes(
    nodeIds: string[],
    to?: WeaveMatchSizeTarget
  ): SizePlan {
    const { nodes, missing } = this.findNodes(nodeIds);
    const plan = this.planSizes(nodes, to);
    plan.skipped.unshift(...missing);

    return plan;
  }

  private getSizeRefusal(
    { to, reason }: SizePlan,
    dimension: WeaveMatchSizeNodesToolActionDimension
  ): WeaveArrangeRefusal | undefined {
    if (!Object.values(MATCH_SIZE_NODES_DIMENSION).includes(dimension)) {
      return 'no-dimension';
    }
    if (reason) return reason;

    // exact numbers have to cover what is asked for
    const missing =
      typeof to === 'object' &&
      !('nodeId' in to) &&
      this.getSides(dimension).some((side) => to[side] === undefined);

    return missing ? 'invalid-size' : undefined;
  }

  private getSides(dimension: WeaveMatchSizeNodesToolActionDimension) {
    return dimension === 'both' ? SIDES : [dimension];
  }

  private getResizeHandler(node: Konva.Node): WeaveNode | undefined {
    const handler = this.instance.getNodeHandler<WeaveNode>(
      node.getAttrs().nodeType
    );

    return handler?.getResizedProps ? handler : undefined;
  }

  private measureSize(node: Konva.Node): Measured {
    const corners = node.getSnapPoints();
    const [origin, right, , bottom] = corners;

    return {
      node,
      corners,
      width: Math.hypot(right.x - origin.x, right.y - origin.y),
      height: Math.hypot(bottom.x - origin.x, bottom.y - origin.y),
    };
  }

  // the size asked for, and the nodes it is taken from
  private getTargetSize(
    { to, anchor }: SizePlan,
    measured: Measured[],
    dimension: WeaveMatchSizeNodesToolActionDimension
  ): { size: Size; sources: Measured[] } {
    if (anchor) {
      const source = this.measureSize(anchor);

      return { size: source, sources: [source] };
    }
    if (typeof to === 'object') {
      const { width = 0, height = 0 } = to as Partial<Size>;

      return { size: { width, height }, sources: [] };
    }

    const sign = to === 'smallest' ? -1 : 1;
    const size = { width: 0, height: 0 };
    const sources = new Set<Measured>();
    for (const side of this.getSides(dimension)) {
      const source = measured.reduce(
        (best, item) => ((item[side] - best[side]) * sign > 0 ? item : best),
        measured[0]
      );
      size[side] = source[side];
      sources.add(source);
    }

    return { size, sources: [...sources] };
  }

  private getScale(
    measured: Measured,
    target: Size,
    dimension: WeaveMatchSizeNodesToolActionDimension
  ): Vector2d {
    const sides = this.getSides(dimension);
    const factor = (side: keyof Size) =>
      Math.max(MIN_SIZE, target[side]) / measured[side];

    // a node with corner handles only is resized proportionally
    const anchors = measured.node.allowedAnchors?.() ?? [];
    if (anchors.length && !anchors.includes('middle-right')) {
      const scale = Math.min(...sides.map(factor));

      return { x: scale, y: scale };
    }

    return {
      x: sides.includes('width') ? factor('width') : 1,
      y: sides.includes('height') ? factor('height') : 1,
    };
  }

  private getResizes(
    plan: SizePlan,
    dimension: WeaveMatchSizeNodesToolActionDimension
  ): { resizes: Resize[]; sources: Measured[] } {
    const measured = plan.units.map((node) => this.measureSize(node));
    const { size, sources } = this.getTargetSize(plan, measured, dimension);

    const resizes = measured.flatMap((item) => {
      const scale = this.getScale(item, size, dimension);
      const unchanged =
        Math.abs(item.width * (scale.x - 1)) < TOLERANCE &&
        Math.abs(item.height * (scale.y - 1)) < TOLERANCE;

      return unchanged ? [] : [{ ...item, scale }];
    });

    return { resizes, sources };
  }

  private scaleAroundCentre(corners: Vector2d[], scale: Vector2d): Vector2d[] {
    const [origin, right, , bottom] = corners;
    const u = { x: (right.x - origin.x) / 2, y: (right.y - origin.y) / 2 };
    const v = { x: (bottom.x - origin.x) / 2, y: (bottom.y - origin.y) / 2 };
    const centre = { x: origin.x + u.x + v.x, y: origin.y + u.y + v.y };

    return [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([i, j]) => ({
      x: centre.x + i * u.x * scale.x + j * v.x * scale.y,
      y: centre.y + i * u.y * scale.x + j * v.y * scale.y,
    }));
  }

  // where the node goes so the centre of its shape does not move
  private getResizedPosition({ node, corners, scale }: Resize): Vector2d {
    const centre = {
      x: (corners[0].x + corners[2].x) / 2,
      y: (corners[0].y + corners[2].y) / 2,
    };
    const local = node
      .getAbsoluteTransform(this.instance.getStage())
      .copy()
      .invert()
      .point(centre);
    const transform = node.getTransform();
    const before = transform.point(local);
    const after = transform.point({
      x: local.x * scale.x,
      y: local.y * scale.y,
    });

    return {
      x: node.x() + before.x - after.x,
      y: node.y() + before.y - after.y,
    };
  }

  private applySizes(
    plan: SizePlan,
    dimension: WeaveMatchSizeNodesToolActionDimension
  ): WeaveArrangeResult {
    const reason = this.getSizeRefusal(plan, dimension);
    const resizes = reason ? [] : this.getResizes(plan, dimension).resizes;

    this.resize(resizes);

    return this.report(
      'match-size',
      resizes.map(({ node }) => node),
      plan.skipped,
      reason
    );
  }

  private resize(resizes: Resize[]): void {
    if (!resizes.length) return;

    const store = this.instance.getStore();
    const changes = resizes.map((item) => ({
      id: item.node.getAttrs().id ?? '',
      props: {
        ...this.getResizeHandler(item.node)!.getResizedProps!(
          item.node,
          item.scale
        ),
        ...this.getResizedPosition(item),
      },
    }));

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
}
