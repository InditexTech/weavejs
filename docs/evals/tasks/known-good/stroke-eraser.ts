import {
  Weave,
  WeaveBrushToolAction,
  WeaveStrokeEraserToolAction,
  WeaveStrokeNode,
  type WeaveStore,
} from '@inditextech/weave-sdk';
import { createWeave } from './base';

export function createBoard(store: WeaveStore): Weave {
  return createWeave(store, {
    nodes: [new WeaveStrokeNode()],
    actions: [
      new WeaveBrushToolAction(),
      new WeaveStrokeEraserToolAction({ config: { shape: 'square', size: 40 } }),
    ],
  });
}

export function startErasing(weave: Weave): void {
  weave.triggerAction('strokeEraserTool');
}
