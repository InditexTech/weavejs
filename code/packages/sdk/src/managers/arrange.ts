// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import Konva from 'konva';
import type { Vector2d } from 'konva/lib/types';
import type { BoundingBox } from '@inditextech/weave-types';
import type { Weave } from '@/weave';
import { ALIGN_NODES_ALIGN_TO } from '@/actions/align-nodes-tool/constants';
import type { WeaveAlignNodesToolActionAlignTo } from '@/actions/align-nodes-tool/types';
import { WEAVE_COMMENT_NODE_TYPE } from '@/nodes/comment/constants';
import { WEAVE_CONNECTOR_NODE_TYPE } from '@/nodes/connector/constants';
import { WEAVE_FRAME_NODE_TYPE } from '@/nodes/frame/constants';
import { WEAVE_MEASURE_NODE_TYPE } from '@/nodes/measure/constants';
import { getAlignMoves } from '@/utils/arrange';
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

export type WeaveArrangeSkipReason =
  | 'not-found'
  | 'locked'
  | 'hidden'
  | 'fixed-type'
  | 'held-by-user';

export type WeaveArrangeRefusal =
  | 'busy'
  | 'invalid-reference'
  | 'not-enough-nodes'
  | 'different-containers'
  | 'not-in-frame'
  | 'no-direction';

export type WeaveArrangeSkipped = {
  id: string;
  reason: WeaveArrangeSkipReason;
};

export type WeaveArrangeResult = {
  /** Ids of the nodes that changed position. */
  moved: string[];
  skipped: WeaveArrangeSkipped[];
  /** Why the whole operation did nothing. */
  reason?: WeaveArrangeRefusal;
};

export type WeaveNodesArrangedEvent = WeaveArrangeResult & {
  operation: 'align';
};

export type WeaveAlignNodesOptions = {
  alignTo: WeaveAlignNodesToolActionAlignTo;
  reference?: WeaveArrangeReference;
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
};

type NodeMove = { node: Konva.Node; delta: Vector2d };

export class WeaveArrangeManager {
  private readonly instance: Weave;

  constructor(instance: Weave) {
    this.instance = instance;
  }

  align(
    selectedNodes: Konva.Node[],
    { alignTo, reference }: WeaveAlignNodesOptions
  ): WeaveArrangeResult {
    // measure what the document holds, not what the last frame drew
    this.instance.getStore().flushPendingRender();

    return this.apply(this.plan(selectedNodes, reference), alignTo);
  }

  alignNodes(
    nodeIds: string[],
    { alignTo, reference }: WeaveAlignNodesOptions
  ): WeaveArrangeResult {
    this.instance.getStore().flushPendingRender();

    const { nodes, missing } = this.findNodes(nodeIds);
    const plan = this.plan(nodes, reference);
    plan.skipped.unshift(...missing);

    return this.apply(plan, alignTo);
  }

  canAlignNodes(
    nodeIds: string[],
    reference?: WeaveArrangeReference
  ): { ok: boolean; reason?: WeaveArrangeRefusal } {
    const { reason } = this.plan(this.findNodes(nodeIds).nodes, reference);

    return reason ? { ok: false, reason } : { ok: true };
  }

  /** What aligning the nodes would work on. Writes and draws nothing. */
  plan(
    selectedNodes: Konva.Node[],
    reference?: WeaveArrangeReference
  ): WeaveArrangePlan {
    const nodes = new Set(this.getRealNodes(selectedNodes));
    const plan: WeaveArrangePlan = {
      skipped: [],
      units: [],
      target: 'selection',
      inFrames: false,
    };

    if ([...nodes].some((node) => holdsBusy(this.instance, node))) {
      return { ...plan, reason: 'busy' };
    }

    // a node inside a selected container moves with it
    const selected = [...nodes].filter(
      (node) =>
        !this.getContainers(node).some((container) => nodes.has(container))
    );

    const resolved = this.resolveTarget(selected, reference);
    if (!resolved) return { ...plan, reason: 'invalid-reference' };
    Object.assign(plan, resolved);

    for (const node of selected) {
      if (node === plan.anchor) continue;

      const reason = this.getSkipReason(node);
      if (reason) {
        plan.skipped.push({ id: node.getAttrs().id ?? '', reason });
      } else {
        plan.units.push(node);
      }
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
    const known = Object.values(ALIGN_NODES_ALIGN_TO).includes(alignTo);
    const reason = known ? plan.reason : 'no-direction';
    const moves = reason ? [] : this.getMoves(plan, alignTo);

    this.move(moves, plan.inFrames);

    const result: WeaveArrangeResult = {
      moved: moves.map(({ node }) => node.getAttrs().id ?? ''),
      skipped: plan.skipped,
      ...(reason && { reason }),
    };

    this.instance.emitEvent<WeaveNodesArrangedEvent>('onNodesArranged', {
      operation: 'align',
      ...result,
    });

    return result;
  }

  private getMoves(
    { units, anchor, target, inFrames }: WeaveArrangePlan,
    alignTo: WeaveAlignNodesToolActionAlignTo
  ): NodeMove[] {
    const space = (node: Konva.Node) =>
      inFrames ? node.getParent()! : this.instance.getStage();
    const boxes = units.map((unit) => this.getBox(unit, space(unit)));

    if (target === 'parent') {
      return units.flatMap((node, index) => {
        const { frameWidth, frameHeight } = this.getFrame(node)!.getAttrs();
        const frame = {
          x: 0,
          y: 0,
          width: frameWidth,
          height: frameHeight,
        };

        return getAlignMoves([boxes[index]], alignTo, frame).map(
          ({ delta }) => ({ node, delta })
        );
      });
    }

    let box: BoundingBox | undefined;
    if (target === 'anchor') {
      box = this.getBox(anchor!, space(anchor!));
    } else if (target !== 'selection') {
      box = target;
    }

    return getAlignMoves(boxes, alignTo, box).map(({ index, delta }) => ({
      node: units[index],
      delta,
    }));
  }

  private findNodes(nodeIds: string[]): {
    nodes: Konva.Node[];
    missing: WeaveArrangeSkipped[];
  } {
    const stage = this.instance.getStage();
    const nodes: Konva.Node[] = [];
    const missing: WeaveArrangeSkipped[] = [];

    for (const id of nodeIds) {
      const node = stage.findOne(`#${id}`);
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

  private getSkipReason(node: Konva.Node): WeaveArrangeSkipReason | null {
    const containers = this.getContainers(node);
    const { nodeType, locked } = node.getAttrs();

    if (FIXED_NODE_TYPES.has(nodeType)) return 'fixed-type';
    if ([node, ...containers].some((item) => item.getAttrs().visible === false))
      return 'hidden';
    if (locked) return 'locked';
    if (this.isHeldByAnotherUser(node, containers)) return 'held-by-user';

    return null;
  }

  // the frame that directly holds the node
  private getFrame(node: Konva.Node): Konva.Node | null {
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
  private move(moves: NodeMove[], inFrames: boolean): void {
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
