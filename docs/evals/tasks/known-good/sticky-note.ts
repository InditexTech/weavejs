import { Weave, WeaveStickyNoteNode, WeaveStickyNoteToolAction, type WeaveStore } from '@inditextech/weave-sdk';
import { createWeave } from './base';

export function createBoard(store: WeaveStore): Weave {
  return createWeave(store, {
    nodes: [new WeaveStickyNoteNode()],
    actions: [new WeaveStickyNoteToolAction()],
  });
}

export function startPlacingStickyNote(weave: Weave): void {
  weave.triggerAction('stickyNoteTool');
}
