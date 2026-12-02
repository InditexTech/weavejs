import { Weave, WeaveFrameNode, type WeaveStore } from '@inditextech/weave-sdk';
import { createWeave } from './base';

export function createBoard(store: WeaveStore): Weave {
  return createWeave(store, {
    nodes: [new WeaveFrameNode({ config: { edgeHitWidth: 12 } })],
  });
}
