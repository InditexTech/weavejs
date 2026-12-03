import { Weave, WeavePolygonNode, WeavePolygonToolAction, type WeaveStore } from '@inditextech/weave-sdk';
import { createWeave } from './base';

export function createBoard(store: WeaveStore): Weave {
  return createWeave(store, {
    nodes: [new WeavePolygonNode()],
    actions: [new WeavePolygonToolAction('hexagon')],
  });
}
