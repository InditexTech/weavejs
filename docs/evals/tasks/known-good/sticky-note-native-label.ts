import { Weave, WeaveStickyNoteNode, WeaveStickyNoteToolAction, type WeaveStore } from '@inditextech/weave-sdk';
import { createWeave } from './base';

export function createBoard(store: WeaveStore): Weave {
  return createWeave(store, {
    nodes: [new WeaveStickyNoteNode({ config: { label: { engine: 'native' } } })],
    actions: [new WeaveStickyNoteToolAction()],
  });
}
