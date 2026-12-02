import {
  Weave,
  WeaveGroupNode,
  WeaveLayerNode,
  WeaveStageNode,
  type WeaveAction,
  type WeaveNode,
  type WeavePlugin,
  type WeaveStore,
} from '@inditextech/weave-sdk';
import { WeaveKonvaBaseRenderer } from '@inditextech/weave-renderer-konva-base';

export type Extras = {
  nodes?: WeaveNode[];
  actions?: WeaveAction[];
  plugins?: WeavePlugin[];
};

/**
 * Builds a Weave instance for the board: the renderer, the stage, a layer and groups are
 * already set up. Pass what else the board needs.
 */
export function createWeave(store: WeaveStore, extras: Extras = {}): Weave {
  return new Weave(
    {
      store,
      renderer: new WeaveKonvaBaseRenderer(),
      nodes: [new WeaveStageNode(), new WeaveLayerNode(), new WeaveGroupNode(), ...(extras.nodes ?? [])],
      actions: extras.actions ?? [],
      plugins: extras.plugins ?? [],
      fonts: [],
    },
    { container: 'board', width: 1280, height: 720 }
  );
}
