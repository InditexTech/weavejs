// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import isEmpty from 'lodash/isEmpty';
import { Weave } from '@/weave';
import {
  type WeaveState,
  type WeaveStoreBase,
  type WeaveUndoRedoChange,
  type WeaveStoreOptions,
  type WeaveUser,
  type WeaveStoreConnectionStatus,
  type WeaveStoreOnStoreConnectionStatusChangeEvent,
} from '@inditextech/weave-types';
import Y from './../yjs';
import { type Logger } from 'pino';
import type { WeaveNodesSelectionPlugin } from '@/plugins/nodes-selection/nodes-selection';
import type {
  WeaveStoreOnNodeChangeEvent,
  WeaveStoreOnRedoChangeEvent,
  WeaveStoreOnRoomLoadedEvent,
  WeaveStoreOnStateChangeEvent,
  WeaveStoreOnStateMetadataChangeEvent,
  WeaveStoreOnUndoChangeEvent,
  WeaveStoreOnUndoRedoChangeEvent,
} from './types';
import { applyClientInitialState } from './initial-state';

export abstract class WeaveStore implements WeaveStoreBase {
  protected instance!: Weave;
  protected name!: string;
  protected supportsUndoManager!: boolean;
  protected config!: WeaveStoreOptions;
  protected roomId!: string;

  private state!: WeaveState;
  private latestState: WeaveState;
  private document: Y.Doc;

  private logger!: Logger;
  private undoManager!: Y.UndoManager;
  private isRoomLoaded = false;
  private _pendingRender:
    | { kind: 'raf'; id: number }
    | { kind: 'timeout'; id: ReturnType<typeof setTimeout> }
    | null = null;

  constructor(config: WeaveStoreOptions) {
    this.config = config;
    this.latestState = {
      weave: {},
      weaveMetadata: {},
    };
    this.state = {
      weave: {},
      weaveMetadata: {},
    };
    const document = new Y.Doc();
    document.getMap('weave');
    document.getMap('weaveMetadata');
    this.document = document;
  }

  getName(): string {
    return this.name;
  }

  getLogger(): Logger {
    return this.logger;
  }

  register(instance: Weave): WeaveStore {
    this.instance = instance;
    this.logger = this.instance.getChildLogger(this.getName());

    this.instance
      .getMainLogger()
      .info(`Store with name [${this.getName()}] registered`);

    this.emitOnRoomLoadedEvent();

    return this;
  }

  getUser(): WeaveUser {
    return this.config.getUser();
  }

  setState(state: WeaveState): void {
    this.state = state;
  }

  setLatestState(newState: WeaveState): void {
    this.latestState = newState;
  }

  getLatestState(): WeaveState {
    return this.latestState;
  }

  getDocument(): Y.Doc {
    return this.document;
  }

  // Falls back to setTimeout where requestAnimationFrame doesn't exist
  // (e.g. server-side rendering in Node.js).
  private scheduleRender(callback: () => void): void {
    if (typeof requestAnimationFrame === 'function') {
      this._pendingRender = {
        kind: 'raf',
        id: requestAnimationFrame(callback),
      };
      return;
    }

    this._pendingRender = {
      kind: 'timeout',
      id: setTimeout(callback, 0),
    };
  }

  cancelPendingRender(): void {
    const pending = this._pendingRender;
    this._pendingRender = null;

    if (pending === null) return;

    if (pending.kind === 'raf') {
      if (typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(pending.id);
      }
      return;
    }

    clearTimeout(pending.id);
  }

  /**
   * Runs now the render that a document change scheduled for the next frame,
   * so the canvas is up to date when this returns.
   *
   * @internal
   */
  flushPendingRender(): void {
    if (this._pendingRender === null) return;

    this.cancelPendingRender();
    this.emitPendingChanges();
  }

  restartDocument(): void {
    this.document?.destroy();
    this.latestState = {
      weave: {},
      weaveMetadata: {},
    };
    this.state = {
      weave: {},
      weaveMetadata: {},
    };
    const document = new Y.Doc();
    document.getMap('weave');
    document.getMap('weaveMetadata');
    this.document = document;
  }

  loadDocument(roomData: Uint8Array): void {
    Y.applyUpdate(this.document, roomData);
  }

  loadDefaultDocument(setupDefaultDocument?: (doc: Y.Doc) => void): void {
    applyClientInitialState(this.getDocument(), setupDefaultDocument);
  }

  getState(): WeaveState {
    return this.state;
  }

  getRoomId(): string {
    return this.roomId;
  }

  getStateSnapshot(): Uint8Array {
    const doc = this.getDocument();
    return Y.encodeStateAsUpdate(doc);
  }

  private emitOnRoomLoadedEvent(): void {
    this.instance.emitEvent<WeaveStoreOnRoomLoadedEvent>(
      'onRoomLoaded',
      this.isRoomLoaded
    );
  }

  setup(): void {
    this.isRoomLoaded = false;

    this.emitOnRoomLoadedEvent();

    if (this.supportsUndoManager) {
      const weaveStateValues = this.document.getMap('weave');

      if (weaveStateValues) {
        this.undoManager = new Y.UndoManager([weaveStateValues], {
          captureTimeout: 250,
          trackedOrigins: new Set([this.config.getUser().id]),
          ...this.config?.undoManagerOptions,
        });

        this.undoManager.addTrackedOrigin(this.config.getUser().id);

        this.undoManager.on('stack-item-added', () => {
          const change: WeaveUndoRedoChange = {
            canUndo: this.undoManager.canUndo(),
            canRedo: this.undoManager.canRedo(),
            redoStackLength: this.undoManager.redoStack.length,
            undoStackLength: this.undoManager.undoStack.length,
          };

          this.instance.emitEvent<WeaveStoreOnUndoRedoChangeEvent>(
            'onUndoManagerStatusChange',
            change
          );
        });

        this.undoManager.on('stack-item-popped', () => {
          const change: WeaveUndoRedoChange = {
            canUndo: this.undoManager.canUndo(),
            canRedo: this.undoManager.canRedo(),
            redoStackLength: this.undoManager.redoStack.length,
            undoStackLength: this.undoManager.undoStack.length,
          };

          this.instance.emitEvent<WeaveStoreOnUndoRedoChangeEvent>(
            'onUndoManagerStatusChange',
            change
          );
        });
      }
    }

    this.document.on('afterTransaction', (transaction: Y.Transaction) => {
      const newState: WeaveState = {
        weave: this.document.getMap('weave').toJSON(),
        weaveMetadata: this.document.getMap('weaveMetadata').toJSON(),
      };

      this.state = newState;

      if (this.isRoomLoaded && transaction?.changedParentTypes.size > 0) {
        this.instance.notifyDocumentChange?.(transaction.local);
      }

      // First-load must run synchronously so the renderer initialises before
      // any deferred callbacks fire.
      if (!this.isRoomLoaded && !isEmpty(this.state.weave)) {
        this.instance.checkForAsyncElements();
        this.instance.setupRenderer();
        this.isRoomLoaded = true;

        this.emitOnRoomLoadedEvent();

        return;
      }

      // Subsequent updates: coalesce all event emissions and the Konva render
      // into a single requestAnimationFrame so that multiple Yjs transactions
      // arriving within the same frame (e.g. stroke drawing, multi-node drag)
      // produce only one React state update and one canvas repaint.
      if (this._pendingRender === null) {
        this.scheduleRender(() => this.emitPendingChanges());
      }
    });
  }

  private emitPendingChanges(): void {
    this._pendingRender = null;

    const latestState = this.state;

    this.instance.emitEvent<WeaveStoreOnStateMetadataChangeEvent>(
      'onStateMetadataChange',
      latestState.weaveMetadata
    );

    this.instance.emitEvent<WeaveStoreOnStateChangeEvent>(
      'onStateChange',
      latestState
    );

    const nodesSelectionPlugin =
      this.instance.getPlugin<WeaveNodesSelectionPlugin>('nodesSelection');

    if (
      this.isRoomLoaded &&
      nodesSelectionPlugin?.getSelectedNodes().length === 1
    ) {
      const selectedNode = nodesSelectionPlugin.getSelectedNodes()[0];
      const nodeInfo = this.instance.getNode(selectedNode.getAttrs().id ?? '');

      if (nodeInfo && nodeInfo.node) {
        this.instance.emitEvent<WeaveStoreOnNodeChangeEvent>('onNodeChange', {
          instance: selectedNode,
          node: JSON.parse(JSON.stringify(nodeInfo.node)),
        });
      }
    }

    if (this.isRoomLoaded && !isEmpty(latestState.weave)) {
      this.instance.render();
    }
  }

  canUndoStateStep(): boolean {
    if (!this.supportsUndoManager) {
      throw new Error('Undo manager not supported');
    }

    return this.undoManager.canUndo();
  }

  canRedoStateStep(): boolean {
    if (!this.supportsUndoManager) {
      throw new Error('Undo manager not supported');
    }

    return this.undoManager.canRedo();
  }

  /**
   * Closes the current undo step, so the changes made before and after this
   * call are undone separately. Does nothing without an undo manager.
   */
  stopUndoCapture(): void {
    this.undoManager?.stopCapturing();
  }

  undoStateStep(): void {
    if (!this.supportsUndoManager) {
      throw new Error('Undo manager not supported');
    }

    this.undoManager.undo();

    this.instance.emitEvent<WeaveStoreOnUndoChangeEvent>('onUndoChange');
  }

  redoStateStep(): void {
    if (!this.supportsUndoManager) {
      throw new Error('Undo manager not supported');
    }

    this.undoManager.redo();

    this.instance.emitEvent<WeaveStoreOnRedoChangeEvent>('onRedoChange');
  }

  handleConnectionStatusChange(status: WeaveStoreConnectionStatus): void {
    this.instance.emitEvent<WeaveStoreOnStoreConnectionStatusChangeEvent>(
      'onStoreConnectionStatusChange',
      status
    );
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  abstract connect(extraParams?: any): Promise<void>;

  abstract disconnect(): Promise<void>;

  abstract handleAwarenessChange(emit: boolean): void;

  abstract setAwarenessInfo(field: string, value: unknown): void;
}
