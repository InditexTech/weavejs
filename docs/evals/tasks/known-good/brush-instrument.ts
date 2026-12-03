import { Weave, WeaveBrushToolAction, WeaveStrokeNode, type WeaveStore } from '@inditextech/weave-sdk';
import { createWeave } from './base';

export function createBoard(store: WeaveStore): Weave {
  return createWeave(store, {
    nodes: [new WeaveStrokeNode()],
    actions: [new WeaveBrushToolAction()],
  });
}

export function startHighlighter(weave: Weave): void {
  const brush = weave.getActionHandler<WeaveBrushToolAction>('brushTool');
  brush?.setInstrument('highlighter');
  weave.triggerAction('brushTool');
}
