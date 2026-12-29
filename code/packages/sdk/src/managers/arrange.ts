// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import Konva from 'konva';
import type { Vector2d } from 'konva/lib/types';
import type { BoundingBox } from '@inditextech/weave-types';
import type { Weave } from '@/weave';
import type { WeaveAlignNodesToolActionAlignTo } from '@/actions/align-nodes-tool/types';
import { WEAVE_COMMENT_NODE_TYPE } from '@/nodes/comment/constants';
import { WEAVE_CONNECTOR_NODE_TYPE } from '@/nodes/connector/constants';
import { WEAVE_MEASURE_NODE_TYPE } from '@/nodes/measure/constants';
import { getAlignMoves } from '@/utils/arrange';
import { holdsBusy } from '@/utils/busy';

// their place comes from what they are attached to or were placed on
const FIXED_NODE_TYPES: string[] = [
  WEAVE_COMMENT_NODE_TYPE,
  WEAVE_CONNECTOR_NODE_TYPE,
  WEAVE_MEASURE_NODE_TYPE,
];

type NodeMove = { node: Konva.Node; delta: Vector2d };

export class WeaveArrangeManager {
  private readonly instance: Weave;

  constructor(instance: Weave) {
    this.instance = instance;
  }

  align(
    selectedNodes: Konva.Node[],
    alignTo: WeaveAlignNodesToolActionAlignTo
  ): void {
    // measure what the document holds, not what the last frame drew
    this.instance.getStore().flushPendingRender();

    const units = this.getUnits(selectedNodes);
    if (!units) return;

    const moves = getAlignMoves(
      units.map((unit) => this.getBox(unit)),
      alignTo
    );

    this.move(moves.map(({ index, delta }) => ({ node: units[index], delta })));
  }

  /**
   * The nodes an arrange operation works on for a selection, or `null` when it
   * must move nothing: a node is busy, or fewer than two nodes of one same
   * container may move.
   */
  getUnits(selectedNodes: Konva.Node[]): Konva.Node[] | null {
    const nodes = new Set(this.getRealNodes(selectedNodes));

    if ([...nodes].some((node) => holdsBusy(this.instance, node))) return null;

    // a node inside a selected container moves with it
    const units = [...nodes].filter((node) => {
      const containers = this.getContainers(node);
      return (
        !containers.some((container) => nodes.has(container)) &&
        this.canMove(node, containers)
      );
    });

    if (units.length < 2) return null;

    const container = units[0].getParent();
    return units.every((unit) => unit.getParent() === container) ? units : null;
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

  private canMove(node: Konva.Node, containers: Konva.Node[]): boolean {
    const { nodeType, locked } = node.getAttrs();

    return (
      !FIXED_NODE_TYPES.includes(nodeType) &&
      !locked &&
      [node, ...containers].every(
        (item) => item.getAttrs().visible !== false
      ) &&
      !this.isHeldByAnotherUser(node, containers)
    );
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

  // the box of the node's shape, in stage coordinates
  private getBox(node: Konva.Node): BoundingBox {
    const points = node.getSnapPoints();
    // a node can opt out of snapping and still be aligned
    if (!points.length) {
      return node.getClientRect({
        relativeTo: this.instance.getStage(),
        skipStroke: true,
        skipShadow: true,
      });
    }

    const xs = points.map((point) => point.x);
    const ys = points.map((point) => point.y);
    const x = Math.min(...xs);
    const y = Math.min(...ys);

    return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
  }

  private move(moves: NodeMove[]): void {
    if (!moves.length) return;

    const stage = this.instance.getStage();
    const store = this.instance.getStore();

    store.stopUndoCapture();
    this.instance.stateTransactional(() => {
      for (const { node, delta } of moves) {
        const toContainer = node
          .getParent()!
          .getAbsoluteTransform(stage)
          .copy()
          .invert();
        const from = toContainer.point({ x: 0, y: 0 });
        const to = toContainer.point(delta);
        const position = {
          x: node.x() + to.x - from.x,
          y: node.y() + to.y - from.y,
        };

        node.position(position);
        this.instance.updateNodePositionNT(node.getAttrs().id ?? '', position);
      }
    });
    store.stopUndoCapture();
  }
}
