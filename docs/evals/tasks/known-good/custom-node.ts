import Konva from 'konva';
import { Weave, WeaveNode, type WeaveStore } from '@inditextech/weave-sdk';
import type { WeaveElementAttributes, WeaveElementInstance } from '@inditextech/weave-types';
import { createWeave } from './base';

export class WeaveBadgeNode extends WeaveNode {
  protected nodeType = 'badge';

  onRender(props: WeaveElementAttributes): WeaveElementInstance {
    const group = new Konva.Group({ ...props });
    group.add(
      new Konva.Rect({ width: 120, height: 32, cornerRadius: 16, fill: '#e0e7ff' }),
      new Konva.Text({ text: String(props.label ?? 'Badge'), x: 12, y: 8, fontSize: 14 })
    );
    this.setupDefaultNodeAugmentation(group);
    this.setupDefaultNodeEvents(group);
    return group;
  }

  onUpdate(nodeInstance: WeaveElementInstance, nextProps: WeaveElementAttributes): void {
    nodeInstance.setAttrs({ ...nextProps });
  }
}

export function createBoard(store: WeaveStore): Weave {
  return createWeave(store, { nodes: [new WeaveBadgeNode()] });
}
