import { Weave, WeaveTextToolAction, WeaveTextV2Node, type WeaveStore } from '@inditextech/weave-sdk';
import { createWeave } from './base';

export function createBoard(store: WeaveStore): Weave {
  return createWeave(store, {
    nodes: [new WeaveTextV2Node()],
    actions: [
      new WeaveTextToolAction(),
      new WeaveTextToolAction({ name: 'richTextTool', props: { richText: true } }),
    ],
  });
}

export function startRichText(weave: Weave): void {
  weave.triggerAction('richTextTool');
}
