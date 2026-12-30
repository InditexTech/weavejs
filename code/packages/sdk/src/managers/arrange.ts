// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import Konva from 'konva';
import type { Vector2d } from 'konva/lib/types';
import type { BoundingBox } from '@inditextech/weave-types';
import type { Weave } from '@/weave';
import type { WeaveNode } from '@/nodes/node';
import { ALIGN_NODES_ALIGN_TO } from '@/actions/align-nodes-tool/constants';
import type { WeaveAlignNodesToolActionAlignTo } from '@/actions/align-nodes-tool/types';
import {
  DISTRIBUTE_NODES_AXIS,
  DISTRIBUTE_NODES_MODE,
} from '@/actions/distribute-nodes-tool/constants';
import type {
  WeaveDistributeNodesToolActionAxis,
  WeaveDistributeNodesToolActionMode,
} from '@/actions/distribute-nodes-tool/types';
import { WEAVE_COMMENT_NODE_TYPE } from '@/nodes/comment/constants';
import { WEAVE_CONNECTOR_NODE_TYPE } from '@/nodes/connector/constants';
import { WEAVE_FRAME_NODE_TYPE } from '@/nodes/frame/constants';
import { WEAVE_MEASURE_NODE_TYPE } from '@/nodes/measure/constants';
import {
  getAlignMoves,
  getDistributeMoves,
  getEnclosingBox,
} from '@/utils/arrange';
import { holdsBusy } from '@/utils/busy';

// their place comes from what they are attached to or were placed on
const FIXED_NODE_TYPES = new Set<string>([
  WEAVE_COMMENT_NODE_TYPE,
  WEAVE_CONNECTOR_NODE_TYPE,
  WEAVE_MEASURE_NODE_TYPE,
]);

/**
 * What nodes are aligned to: the box enclosing them, the frame that holds each
 * one, one of the nodes, which stays put, or a rectangle in board coordinates.
 */
export type WeaveArrangeReference =
  | 'selection'
  | 'parent'
  | { nodeId: string }
  | BoundingBox;

/**
 * Whether each node is aligned on its own, or all of them together, keeping
 * their places among themselves.
 */
export type WeaveArrangeMoveAs = 'each' | 'block';

export type WeaveArrangeSkipReason =
  | 'not-found'
  | 'locked'
  | 'hidden'
  | 'fixed-type'
  | 'held-by-user'
  | 'not-resizable';

export type WeaveArrangeRefusal =
  | 'busy'
  | 'invalid-reference'
  | 'block-needs-reference'
  | 'not-enough-nodes'
  | 'different-containers'
  | 'not-in-frame'
  | 'no-direction'
  | 'invalid-gap'
  | 'invalid-size'
  | 'no-dimension'
  | 'no-layout'
  | 'invalid-columns'
  | 'invalid-order';

export type WeaveArrangeSkipped = {
  id: string;
  reason: WeaveArrangeSkipReason;
};

export type WeaveArrangeResult = {
  /** Ids of the nodes that changed position or size. */
  moved: string[];
  skipped: WeaveArrangeSkipped[];
  /** Why the whole operation did nothing. */
  reason?: WeaveArrangeRefusal;
};

export type WeaveNodesArrangedEvent = WeaveArrangeResult & {
  operation: 'align' | 'distribute' | 'match-size' | 'arrange';
};

export type WeaveAlignNodesOptions = {
  alignTo: WeaveAlignNodesToolActionAlignTo;
  reference?: WeaveArrangeReference;
  moveAs?: WeaveArrangeMoveAs;
};

export type WeaveAlignPreviewMove = {
  id: string;
  /** Corners of the box align measures, now. */
  from: Vector2d[];
  /** Corners of the same box after aligning. */
  to: Vector2d[];
};

export type WeaveAlignPreviewTarget = {
  type: 'selection' | 'frame' | 'node' | 'rect';
  /** The frame or the chosen node. */
  nodeId?: string;
  /** Across frames, the frame in which this copy of the target applies. */
  frameId?: string;
  corners: Vector2d[];
};

/**
 * What an align would do. Corners are in board coordinates, in the order
 * top-left, top-right, bottom-right and bottom-left of the space the boxes are
 * compared in: the board, or a frame, which may be rotated.
 */
export type WeaveAlignPreview = {
  moves: WeaveAlignPreviewMove[];
  targets: WeaveAlignPreviewTarget[];
  skipped: WeaveArrangeSkipped[];
  reason?: WeaveArrangeRefusal;
};

export type WeaveDistributeNodesOptions = {
  axis: WeaveDistributeNodesToolActionAxis;
  /** What is made equal. Defaults to `'gaps'`. */
  mode?: WeaveDistributeNodesToolActionMode;
  /**
   * Exact distance between neighbours: the space between them with `'gaps'`,
   * otherwise from centre to centre or edge to edge.
   */
  gap?: number;
  /** What the nodes are spread over. Defaults to `'selection'`. */
  reference?: 'selection' | 'parent';
};

export type WeaveArrangeGroupPlan = {
  reason?: WeaveArrangeRefusal;
  skipped: WeaveArrangeSkipped[];
  /** The nodes spread among themselves: one list, or one per frame. */
  groups: Konva.Node[][];
  /** Whether boxes are compared inside each node's own frame. */
  inFrames: boolean;
};

export type WeaveArrangePlan = {
  reason?: WeaveArrangeRefusal;
  skipped: WeaveArrangeSkipped[];
  /** Nodes that may move. */
  units: Konva.Node[];
  anchor?: Konva.Node;
  target: 'selection' | 'parent' | 'anchor' | BoundingBox;
  /** Whether boxes are compared inside each node's own frame. */
  inFrames: boolean;
  moveAs: WeaveArrangeMoveAs;
};

// boxes and deltas are in the coordinates of `space`
export type WeaveArrangeMeasured = {
  node: Konva.Node;
  box: BoundingBox;
  space: Konva.Container;
};

export type WeaveArrangeNodeMove = WeaveArrangeMeasured & {
  delta: Vector2d;
  /** The box the node ends with, when it is also resized. */
  resized?: BoundingBox;
};

export type WeaveArrangeTarget = Omit<WeaveAlignPreviewTarget, 'corners'> & {
  box: BoundingBox;
  space: Konva.Container;
};

export class WeaveArrangeManager {
  protected readonly instance: Weave;

  constructor(instance: Weave) {
    this.instance = instance;
  }

  align(
    selectedNodes: Konva.Node[],
    { alignTo, reference, moveAs }: WeaveAlignNodesOptions
  ): WeaveArrangeResult {
    // measure what the document holds, not what the last frame drew
    this.instance.getStore().flushPendingRender();

    return this.apply(this.plan(selectedNodes, reference, moveAs), alignTo);
  }

  alignNodes(
    nodeIds: string[],
    { alignTo, reference, moveAs }: WeaveAlignNodesOptions
  ): WeaveArrangeResult {
    this.instance.getStore().flushPendingRender();

    return this.apply(this.planNodes(nodeIds, reference, moveAs), alignTo);
  }

  previewAlignNodes(
    nodeIds: string[],
    { alignTo, reference, moveAs }: WeaveAlignNodesOptions
  ): WeaveAlignPreview {
    this.instance.getStore().flushPendingRender();

    const plan = this.planNodes(nodeIds, reference, moveAs);
    const reason = this.getRefusal(plan, alignTo);
    if (reason) {
      return { moves: [], targets: [], skipped: plan.skipped, reason };
    }

    return this.toPreview(this.getMoves(plan, alignTo), plan.skipped);
  }

  canAlignNodes(
    nodeIds: string[],
    reference?: WeaveArrangeReference,
    moveAs?: WeaveArrangeMoveAs
  ): { ok: boolean; reason?: WeaveArrangeRefusal } {
    const { nodes } = this.findNodes(nodeIds);
    const { reason } = this.plan(nodes, reference, moveAs);

    return reason ? { ok: false, reason } : { ok: true };
  }

  distribute(
    selectedNodes: Konva.Node[],
    options: WeaveDistributeNodesOptions
  ): WeaveArrangeResult {
    this.instance.getStore().flushPendingRender();

    return this.applyDistribute(
      this.planDistribute(selectedNodes, options),
      options
    );
  }

  distributeNodes(
    nodeIds: string[],
    options: WeaveDistributeNodesOptions
  ): WeaveArrangeResult {
    this.instance.getStore().flushPendingRender();

    return this.applyDistribute(
      this.planDistributeNodes(nodeIds, options),
      options
    );
  }

  previewDistributeNodes(
    nodeIds: string[],
    options: WeaveDistributeNodesOptions
  ): WeaveAlignPreview {
    this.instance.getStore().flushPendingRender();

    const plan = this.planDistributeNodes(nodeIds, options);
    const reason = this.getDistributeRefusal(plan, options);
    if (reason) {
      return { moves: [], targets: [], skipped: plan.skipped, reason };
    }

    return this.toPreview(this.getDistributions(plan, options), plan.skipped);
  }

  canDistributeNodes(
    nodeIds: string[],
    options?: Pick<WeaveDistributeNodesOptions, 'reference' | 'gap'>
  ): { ok: boolean; reason?: WeaveArrangeRefusal } {
    return this.canDistribute(this.findNodes(nodeIds).nodes, options);
  }

  /** Whether distributing the nodes could move one. Writes and draws nothing. */
  canDistribute(
    selectedNodes: Konva.Node[],
    options?: Pick<WeaveDistributeNodesOptions, 'reference' | 'gap'>
  ): { ok: boolean; reason?: WeaveArrangeRefusal } {
    const { reason } = this.planDistribute(selectedNodes, options);

    return reason ? { ok: false, reason } : { ok: true };
  }

  /** What aligning the nodes would work on. Writes and draws nothing. */
  plan(
    selectedNodes: Konva.Node[],
    reference?: WeaveArrangeReference,
    moveAs: WeaveArrangeMoveAs = 'each'
  ): WeaveArrangePlan {
    const plan: WeaveArrangePlan = {
      skipped: [],
      units: [],
      target: 'selection',
      inFrames: false,
      moveAs,
    };

    const selected = this.getTopNodes(selectedNodes);
    if (!selected) return { ...plan, reason: 'busy' };

    const resolved = this.resolveTarget(selected, reference);
    if (!resolved) return { ...plan, reason: 'invalid-reference' };
    Object.assign(plan, resolved);

    Object.assign(
      plan,
      this.splitSkipped(selected.filter((node) => node !== plan.anchor))
    );

    // the box around the nodes is already where the selection is
    if (
      moveAs === 'block' &&
      plan.target === 'selection' &&
      selected.length > 1
    ) {
      return { ...plan, reason: 'block-needs-reference' };
    }

    const needed = plan.target === 'selection' ? 2 : 1;
    if (plan.units.length < needed) {
      return { ...plan, reason: 'not-enough-nodes' };
    }

    return { ...plan, ...this.compareIn(plan) };
  }

  // what the reference stands for, or `null` when it cannot be used
  private resolveTarget(
    selected: Konva.Node[],
    reference?: WeaveArrangeReference
  ): Pick<WeaveArrangePlan, 'target' | 'anchor'> | null {
    if (typeof reference === 'object') {
      return 'nodeId' in reference
        ? this.resolveAnchor(selected, reference.nodeId)
        : this.resolveRect(reference);
    }

    // one node selected inside a frame aligns to it
    const loneInFrame =
      !reference && selected.length === 1 && !!this.getFrame(selected[0]);
    if (reference === 'parent' || loneInFrame) return { target: 'parent' };

    return !reference || reference === 'selection'
      ? { target: 'selection' }
      : null;
  }

  private resolveAnchor(
    selected: Konva.Node[],
    nodeId: string
  ): Pick<WeaveArrangePlan, 'target' | 'anchor'> | null {
    const anchor = selected.find((node) => node.getAttrs().id === nodeId);
    if (!anchor) return null;

    // a locked node or one another user holds can be aligned to
    const skip = this.getSkipReason(anchor);

    return skip === 'hidden' || skip === 'fixed-type'
      ? null
      : { target: 'anchor', anchor };
  }

  private resolveRect(
    rect: BoundingBox
  ): Pick<WeaveArrangePlan, 'target'> | null {
    const { x, y, width, height } = rect;

    return [x, y, width, height].every(Number.isFinite)
      ? { target: rect }
      : null;
  }

  // whether the nodes can be compared, and in which coordinates
  private compareIn({
    units,
    anchor,
    target,
  }: WeaveArrangePlan): Pick<WeaveArrangePlan, 'inFrames' | 'reason'> {
    const compared = anchor ? [anchor, ...units] : units;
    const inFrames = compared.every((node) => this.getFrame(node));

    if (target === 'parent') {
      return inFrames ? { inFrames } : { inFrames, reason: 'not-in-frame' };
    }

    const container = compared[0].getParent();
    if (compared.every((node) => node.getParent() === container)) {
      return { inFrames: false };
    }

    // a board rectangle cannot be read inside each frame
    const comparable = target === 'selection' || target === 'anchor';

    return inFrames && comparable
      ? { inFrames }
      : { inFrames: false, reason: 'different-containers' };
  }

  private apply(
    plan: WeaveArrangePlan,
    alignTo: WeaveAlignNodesToolActionAlignTo
  ): WeaveArrangeResult {
    const reason = this.getRefusal(plan, alignTo);
    const moves = reason ? [] : this.getMoves(plan, alignTo).moves;

    return this.commit('align', moves, plan, reason);
  }

  protected commit(
    operation: WeaveNodesArrangedEvent['operation'],
    moves: WeaveArrangeNodeMove[],
    { inFrames, skipped }: Pick<WeaveArrangePlan, 'inFrames' | 'skipped'>,
    reason?: WeaveArrangeRefusal
  ): WeaveArrangeResult {
    this.move(moves, inFrames);

    return this.report(
      operation,
      moves.map(({ node }) => node),
      skipped,
      reason
    );
  }

  protected report(
    operation: WeaveNodesArrangedEvent['operation'],
    changed: Konva.Node[],
    skipped: WeaveArrangeSkipped[],
    reason?: WeaveArrangeRefusal
  ): WeaveArrangeResult {
    const result: WeaveArrangeResult = {
      moved: changed.map((node) => node.getAttrs().id ?? ''),
      skipped,
      ...(reason && { reason }),
    };

    this.instance.emitEvent<WeaveNodesArrangedEvent>('onNodesArranged', {
      operation,
      ...result,
    });

    return result;
  }

  protected toPreview(
    {
      moves,
      targets,
    }: { moves: WeaveArrangeNodeMove[]; targets: WeaveArrangeTarget[] },
    skipped: WeaveArrangeSkipped[]
  ): WeaveAlignPreview {
    return {
      moves: moves.map(({ node, delta, box, space, resized }) => ({
        id: node.getAttrs().id ?? '',
        from: this.getCorners(box, space),
        to: this.getCorners(
          resized ?? { ...box, x: box.x + delta.x, y: box.y + delta.y },
          space
        ),
      })),
      targets: targets.map(({ box, space, ...target }) => ({
        ...target,
        corners: this.getCorners(box, space),
      })),
      skipped,
    };
  }

  // the nodes to work on, or `null` when one of them is busy
  protected getTopNodes(selectedNodes: Konva.Node[]): Konva.Node[] | null {
    const nodes = new Set(this.getRealNodes(selectedNodes));
    if ([...nodes].some((node) => holdsBusy(this.instance, node))) return null;

    // a node inside a selected container moves with it
    return [...nodes].filter(
      (node) =>
        !this.getContainers(node).some((container) => nodes.has(container))
    );
  }

  protected splitSkipped(
    nodes: Konva.Node[]
  ): Pick<WeaveArrangePlan, 'units' | 'skipped'> {
    const units: Konva.Node[] = [];
    const skipped: WeaveArrangeSkipped[] = [];
    for (const node of nodes) {
      const reason = this.getSkipReason(node);
      if (reason) {
        skipped.push({ id: node.getAttrs().id ?? '', reason });
      } else {
        units.push(node);
      }
    }

    return { units, skipped };
  }

  private planDistribute(
    selectedNodes: Konva.Node[],
    options?: Pick<WeaveDistributeNodesOptions, 'reference' | 'gap'>
  ): WeaveArrangeGroupPlan {
    const { reference = 'selection', gap } = options ?? {};

    // two are enough when neither has to stay where it is
    return this.planGroups(
      selectedNodes,
      reference,
      reference === 'parent' || gap !== undefined ? 2 : 3,
      this.getInvalidOption(reference, gap)
    );
  }

  // the nodes of an operation that works on each container by itself
  protected planGroups(
    selectedNodes: Konva.Node[],
    reference: string,
    needed: number,
    invalid?: WeaveArrangeRefusal,
    canResize?: (node: Konva.Node) => boolean
  ): WeaveArrangeGroupPlan {
    const plan: WeaveArrangeGroupPlan = {
      skipped: [],
      groups: [],
      inFrames: false,
    };

    const selected = this.getTopNodes(selectedNodes);
    if (!selected) return { ...plan, reason: 'busy' };
    if (invalid) return { ...plan, reason: invalid };

    const split = this.splitSkipped(selected);
    plan.skipped = split.skipped;
    let { units } = split;
    if (canResize) {
      const resizable = units.filter(canResize);
      plan.skipped.push(
        ...units
          .filter((node) => !resizable.includes(node))
          .map((node) => ({
            id: node.getAttrs().id ?? '',
            reason: 'not-resizable' as const,
          }))
      );
      units = resizable;
    }
    if (units.length < needed) return { ...plan, reason: 'not-enough-nodes' };

    const inFrames = units.every((node) => this.getFrame(node));
    if (reference === 'parent' && !inFrames) {
      return { ...plan, reason: 'not-in-frame' };
    }

    const containers = new Map<Konva.Node, Konva.Node[]>();
    for (const node of units) {
      const container = node.getParent()!;
      const group = containers.get(container);
      if (group) group.push(node);
      else containers.set(container, [node]);
    }
    if (containers.size > 1 && !inFrames) {
      return { ...plan, reason: 'different-containers' };
    }

    plan.groups = [...containers.values()].filter(
      (group) => group.length >= needed
    );
    plan.inFrames = reference === 'parent' || containers.size > 1;

    return plan.groups.length ? plan : { ...plan, reason: 'not-enough-nodes' };
  }

  private getInvalidOption(
    reference: string,
    gap?: number
  ): WeaveArrangeRefusal | undefined {
    if (reference !== 'selection' && reference !== 'parent') {
      return 'invalid-reference';
    }

    return gap !== undefined && !Number.isFinite(gap)
      ? 'invalid-gap'
      : undefined;
  }

  private planDistributeNodes(
    nodeIds: string[],
    options: WeaveDistributeNodesOptions
  ): WeaveArrangeGroupPlan {
    const { nodes, missing } = this.findNodes(nodeIds);
    const plan = this.planDistribute(nodes, options);
    plan.skipped.unshift(...missing);

    return plan;
  }

  private getDistributeRefusal(
    plan: WeaveArrangeGroupPlan,
    { axis, mode = 'gaps', gap }: WeaveDistributeNodesOptions
  ): WeaveArrangeRefusal | undefined {
    if (
      !Object.values(DISTRIBUTE_NODES_AXIS).includes(axis) ||
      !Object.values(DISTRIBUTE_NODES_MODE).includes(mode)
    ) {
      return 'no-direction';
    }
    if (gap !== undefined && !Number.isFinite(gap)) {
      return 'invalid-gap';
    }

    return plan.reason;
  }

  private applyDistribute(
    plan: WeaveArrangeGroupPlan,
    options: WeaveDistributeNodesOptions
  ): WeaveArrangeResult {
    const reason = this.getDistributeRefusal(plan, options);
    const moves = reason ? [] : this.getDistributions(plan, options).moves;

    return this.commit('distribute', moves, plan, reason);
  }

  private getDistributions(
    { groups, inFrames }: WeaveArrangeGroupPlan,
    { axis, mode, gap, reference }: WeaveDistributeNodesOptions
  ): { moves: WeaveArrangeNodeMove[]; targets: WeaveArrangeTarget[] } {
    const moves: WeaveArrangeNodeMove[] = [];
    const targets: WeaveArrangeTarget[] = [];

    for (const group of groups) {
      const measured = group.map((node) => this.measure(node, inFrames));
      const { space } = measured[0];
      const frame =
        reference === 'parent' ? this.getFrame(measured[0].node)! : null;
      const { id, frameWidth, frameHeight } = frame?.getAttrs() ?? {};

      const found = getDistributeMoves(
        measured.map(({ box }) => box),
        {
          axis,
          mode,
          gap,
          keys: measured.map(({ node }) => node.getAttrs().id ?? ''),
          ...(frame && {
            bounds: {
              start: 0,
              end: axis === 'horizontal' ? frameWidth : frameHeight,
            },
          }),
        }
      );
      const moved = found.map(({ index, delta }) => ({
        ...measured[index],
        delta,
      }));
      moves.push(...moved);

      if (frame) {
        const box = { x: 0, y: 0, width: frameWidth, height: frameHeight };
        targets.push({ type: 'frame', nodeId: id, box, space });
      } else {
        // the room the nodes take once spread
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

  private planNodes(
    nodeIds: string[],
    reference?: WeaveArrangeReference,
    moveAs?: WeaveArrangeMoveAs
  ): WeaveArrangePlan {
    const { nodes, missing } = this.findNodes(nodeIds);
    const plan = this.plan(nodes, reference, moveAs);
    plan.skipped.unshift(...missing);

    return plan;
  }

  private getRefusal(
    plan: WeaveArrangePlan,
    alignTo: WeaveAlignNodesToolActionAlignTo
  ): WeaveArrangeRefusal | undefined {
    return Object.values(ALIGN_NODES_ALIGN_TO).includes(alignTo)
      ? plan.reason
      : 'no-direction';
  }

  private getMoves(
    plan: WeaveArrangePlan,
    alignTo: WeaveAlignNodesToolActionAlignTo
  ): { moves: WeaveArrangeNodeMove[]; targets: WeaveArrangeTarget[] } {
    const measured = plan.units.map((node) =>
      this.measure(node, plan.inFrames)
    );

    // what moves by one same amount: a node, or the nodes of one space
    const groups =
      plan.moveAs === 'block'
        ? this.groupBySpace(measured)
        : measured.map((unit) => [unit]);

    if (plan.target === 'parent') {
      return this.getParentMoves(groups, alignTo);
    }

    const targets = this.getTargets(plan, measured);

    return {
      // the box of the target is the same in every space
      moves: groups.flatMap((group) =>
        this.moveTogether(group, alignTo, targets[0].box)
      ),
      targets,
    };
  }

  private groupBySpace(
    measured: WeaveArrangeMeasured[]
  ): WeaveArrangeMeasured[][] {
    const groups = new Map<Konva.Container, WeaveArrangeMeasured[]>();
    for (const unit of measured) {
      const group = groups.get(unit.space);
      if (group) group.push(unit);
      else groups.set(unit.space, [unit]);
    }

    return [...groups.values()];
  }

  // lines the box around the nodes up with the target
  private moveTogether(
    group: WeaveArrangeMeasured[],
    alignTo: WeaveAlignNodesToolActionAlignTo,
    target: BoundingBox
  ): WeaveArrangeNodeMove[] {
    const box = getEnclosingBox(group.map((unit) => unit.box));

    return getAlignMoves([box], alignTo, target).flatMap(({ delta }) =>
      group.map((unit) => ({ ...unit, delta }))
    );
  }

  protected measure(node: Konva.Node, inFrames: boolean) {
    const space = inFrames ? node.getParent()! : this.instance.getStage();

    return { node, space, box: this.getBox(node, space) };
  }

  private getParentMoves(
    groups: WeaveArrangeMeasured[][],
    alignTo: WeaveAlignNodesToolActionAlignTo
  ): { moves: WeaveArrangeNodeMove[]; targets: WeaveArrangeTarget[] } {
    const targets = new Map<Konva.Node, WeaveArrangeTarget>();
    const moves = groups.flatMap((group) => {
      const [{ node, space }] = group;
      const frame = this.getFrame(node)!;
      const { id, frameWidth, frameHeight } = frame.getAttrs();
      const box = { x: 0, y: 0, width: frameWidth, height: frameHeight };
      targets.set(frame, {
        type: 'frame',
        nodeId: id,
        box,
        space,
      });

      return this.moveTogether(group, alignTo, box);
    });

    return { moves, targets: [...targets.values()] };
  }

  // one target for the whole board, or a copy of it in each frame involved
  private getTargets(
    { target, anchor, inFrames }: WeaveArrangePlan,
    measured: WeaveArrangeMeasured[]
  ): WeaveArrangeTarget[] {
    let found: Pick<WeaveArrangeTarget, 'type' | 'nodeId' | 'box'>;
    let compared: WeaveArrangeMeasured[] = measured;

    if (target === 'anchor') {
      const reference = this.measure(anchor!, inFrames);
      compared = [reference, ...measured];
      found = {
        type: 'node',
        nodeId: anchor!.getAttrs().id,
        box: reference.box,
      };
    } else if (typeof target === 'object') {
      found = { type: 'rect', box: target };
    } else {
      found = {
        type: 'selection',
        box: getEnclosingBox(measured.map(({ box }) => box)),
      };
    }

    if (!inFrames) {
      return [{ ...found, space: this.instance.getStage() }];
    }

    return [...new Set(compared.map(({ space }) => space))].map((space) => ({
      ...found,
      frameId: space.getAttrs().nodeId,
      space,
    }));
  }

  private getCorners(box: BoundingBox, space: Konva.Container): Vector2d[] {
    const { x, y, width, height } = box;
    const corners = [
      { x, y },
      { x: x + width, y },
      { x: x + width, y: y + height },
      { x, y: y + height },
    ];
    const stage = this.instance.getStage();
    if (space === stage) return corners;

    const toBoard = space.getAbsoluteTransform(stage);
    return corners.map((corner) => toBoard.point(corner));
  }

  protected findNodes(nodeIds: string[]): {
    nodes: Konva.Node[];
    missing: WeaveArrangeSkipped[];
  } {
    // one walk of the canvas, however many ids there are
    const wanted = new Set(nodeIds);
    const found = new Map<string, Konva.Node>();
    for (const node of this.instance
      .getStage()
      .find((item: Konva.Node) => wanted.has(item.getAttrs().id ?? ''))) {
      const { id } = node.getAttrs();
      if (!found.has(id!)) found.set(id!, node);
    }

    const nodes: Konva.Node[] = [];
    const missing: WeaveArrangeSkipped[] = [];
    for (const id of nodeIds) {
      const node = found.get(id);
      if (node?.getAttrs().nodeType || node?.getAttrs().nodeId) {
        nodes.push(node);
      } else {
        missing.push({ id, reason: 'not-found' });
      }
    }

    return { nodes, missing };
  }

  // a selected frame can be represented by its selection area
  private getRealNodes(selectedNodes: Konva.Node[]): Konva.Node[] {
    const stage = this.instance.getStage();

    return selectedNodes.flatMap((node) => {
      const { nodeId } = node.getAttrs();
      const realNode = nodeId ? stage.findOne(`#${nodeId}`) : node;
      return realNode?.getParent() ? [realNode] : [];
    });
  }

  private getContainers(node: Konva.Node): Konva.Node[] {
    const containers: Konva.Node[] = [];
    for (let parent = node.getParent(); parent; parent = parent.getParent()) {
      containers.push(parent);
    }
    return containers;
  }

  protected getSkipReason(node: Konva.Node): WeaveArrangeSkipReason | null {
    const containers = this.getContainers(node);
    const { nodeType, locked } = node.getAttrs();

    if (FIXED_NODE_TYPES.has(nodeType) || this.hasOptedOut(node)) {
      return 'fixed-type';
    }
    if ([node, ...containers].some((item) => item.getAttrs().visible === false))
      return 'hidden';
    if (locked) return 'locked';
    if (this.isHeldByAnotherUser(node, containers)) return 'held-by-user';

    return null;
  }

  private hasOptedOut(node: Konva.Node): boolean {
    const handler = this.instance.getNodeHandler<WeaveNode>(
      node.getAttrs().nodeType
    );

    return handler?.canBeArranged?.(node) === false;
  }

  // the frame that directly holds the node
  protected getFrame(node: Konva.Node): Konva.Node | null {
    const parent = node.getParent();
    const { id, nodeId } = parent?.getAttrs() ?? {};
    if (!nodeId || id !== `${nodeId}-group-internal`) return null;

    const frame = parent!.getParent();
    return frame?.getAttrs().nodeType === WEAVE_FRAME_NODE_TYPE ? frame : null;
  }

  // moving a container also moves the nodes inside it
  private isHeldByAnotherUser(
    node: Konva.Node,
    containers: Konva.Node[]
  ): boolean {
    const userId = this.instance.getStore().getUser().id;
    const content =
      node instanceof Konva.Container
        ? node.find((child: Konva.Node) => !!child.getAttrs().id)
        : [];

    return [node, ...containers, ...content].some((item) => {
      const lock = this.instance.getNodeMutexLock(item.getAttrs().id ?? '');
      return !!lock && lock.user.id !== userId;
    });
  }

  // the box of the node's shape, in the coordinates of `space`
  private getBox(node: Konva.Node, space: Konva.Container): BoundingBox {
    const stage = this.instance.getStage();
    let points = node.getSnapPoints();
    // a node can opt out of snapping and still be aligned
    if (!points.length) {
      return node.getClientRect({
        relativeTo: space,
        skipStroke: true,
        skipShadow: true,
      });
    }

    if (space !== stage) {
      const toSpace = space.getAbsoluteTransform(stage).copy().invert();
      points = points.map((point) => toSpace.point(point));
    }

    const xs = points.map((point) => point.x);
    const ys = points.map((point) => point.y);
    const x = Math.min(...xs);
    const y = Math.min(...ys);

    return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
  }

  // `delta` is in board coordinates unless the boxes were compared in frames
  private move(moves: WeaveArrangeNodeMove[], inFrames: boolean): void {
    if (!moves.length) return;

    const stage = this.instance.getStage();
    const store = this.instance.getStore();

    store.stopUndoCapture();
    this.instance.stateTransactional(() => {
      for (const { node, delta } of moves) {
        let local = delta;
        if (!inFrames) {
          const toContainer = node
            .getParent()!
            .getAbsoluteTransform(stage)
            .copy()
            .invert();
          const from = toContainer.point({ x: 0, y: 0 });
          const to = toContainer.point(delta);
          local = { x: to.x - from.x, y: to.y - from.y };
        }
        const position = { x: node.x() + local.x, y: node.y() + local.y };

        node.position(position);
        this.instance.updateNodePositionNT(node.getAttrs().id ?? '', position);
      }
    });
    store.stopUndoCapture();
  }
}
