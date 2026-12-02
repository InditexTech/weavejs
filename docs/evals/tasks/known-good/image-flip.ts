import type Konva from 'konva';
import { Weave, type WeaveNodesSelectionPlugin } from '@inditextech/weave-sdk';

export function flipSelectedImages(weave: Weave): void {
  const selection = weave.getPlugin<WeaveNodesSelectionPlugin>('nodesSelection');
  for (const node of selection?.getSelectedNodes() ?? []) {
    if (node.getAttrs().nodeType === 'image') {
      weave.flipImage(node as Konva.Group, { axis: 'horizontal' });
    }
  }
}
