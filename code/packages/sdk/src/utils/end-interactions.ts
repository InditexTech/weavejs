// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type Konva from 'konva';
import type { Weave } from '@/weave';
import type { WeaveNodesSelectionPlugin } from '@/plugins/nodes-selection/nodes-selection';
import { WEAVE_IMAGE_CROP_END_TYPE } from '@/nodes/image/constants';

type Cropping = Konva.Node & {
  closeCrop?: (type: string) => void;
};

/** Stops the drag of a node and its containers, and returns them all. */
function stopDragOfLineage(node: Konva.Node): Set<Konva.Node> {
  const lineage = new Set<Konva.Node>();

  let current: Konva.Node | null = node;
  while (current) {
    lineage.add(current);
    if (current.isDragging?.()) {
      current.stopDrag();
    }
    current = current.getParent();
  }

  return lineage;
}

function stopTransformer(
  transformer: Konva.Transformer,
  nodes: Set<Konva.Node>
): void {
  if (!transformer.nodes().some((selected) => nodes.has(selected))) {
    return;
  }
  if (transformer.isTransforming()) {
    transformer.stopTransform();
  }
  if (transformer.isDragging()) {
    transformer.stopDrag();
  }
}

/** Ends the crop, drag or transform the current user has on the nodes. */
export function endInteractions(instance: Weave, nodeIds: string[]): void {
  const transformer = instance
    .getPlugin<WeaveNodesSelectionPlugin>('nodesSelection')
    ?.getTransformer();

  for (const nodeId of nodeIds) {
    const node = instance.getStage().findOne(`#${nodeId}`) as
      | Cropping
      | undefined;
    if (!node) {
      continue;
    }

    if (node.getAttrs().cropping) {
      node.closeCrop?.(WEAVE_IMAGE_CROP_END_TYPE.CANCEL);
    }

    const lineage = stopDragOfLineage(node);
    if (transformer) {
      stopTransformer(transformer, lineage);
    }
  }
}
