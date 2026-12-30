// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import Emittery from 'emittery';
import { Hookable } from 'hookable';
import Konva from 'konva';
import type { Vector2d } from 'konva/lib/types';
import { v4 as uuidv4 } from 'uuid';
import pino, { type Logger } from 'pino';
import {
  type WeaveStateElement,
  type WeaveState,
  type WeaveElementInstance,
  type WeavePosition,
  type WeaveExportNodesOptions,
  type WeaveStatus,
  type WeaveElementAttributes,
  WEAVE_INSTANCE_STATUS,
  type WeaveMousePointInfo,
  type WeaveMousePointInfoSimple,
  type WeaveSerializedGroup,
  type WeaveFont,
  type WeaveNodeFound,
  type WeaveNodeConfiguration,
  type WeaveStoreConnectionStatus,
  WEAVE_STORE_CONNECTION_STATUS,
  type WeaveUserMutexLock,
  type WeaveNodeMutexLock,
  type WeaveUser,
  type WeaveNodeChangeType,
  WEAVE_NODE_CHANGE_TYPE,
  type WeaveUserChangeEvent,
  type DeepPartial,
  type WeaveExportReturnFormat,
  WEAVE_EXPORT_RETURN_FORMAT,
  type AllowedObject,
} from '@inditextech/weave-types';
import { WeaveStore } from './stores/store';
import { augmentKonvaNodeClass, WeaveNode } from './nodes/node';
import { WeaveAction } from './actions/action';
import { WeavePlugin } from './plugins/plugin';
import { WeaveRenderer } from './renderer/renderer';
import { WeaveGroupsManager } from './managers/groups';
import { WeaveLogger } from './logger/logger';
import { WeaveTargetingManager } from './managers/targeting';
import { WeaveCloningManager } from './managers/cloning';
import type { WeaveDuplicateNodeOptions } from './managers/cloning.types';
import { WeaveFontsManager } from './managers/fonts';
import { WeaveZIndexManager } from './managers/zindex';
import { WeaveStateManager } from './managers/state';
import {
  WeaveArrangeManager,
  type WeaveAlignNodesOptions,
  type WeaveAlignPreview,
  type WeaveArrangeMoveAs,
  type WeaveArrangeReference,
  type WeaveArrangeRefusal,
  type WeaveArrangeResult,
  type WeaveDistributeNodesOptions,
} from './managers/arrange';
import {
  WeaveArrangeSizeManager,
  type WeaveMatchSizeNodesOptions,
} from './managers/arrange-size';
import {
  WeaveArrangeLayoutManager,
  type WeaveArrangeNodesOptions,
} from './managers/arrange-layout';
import { WeaveRegisterManager } from './managers/register';
import { WeaveSetupManager } from './managers/setup';
import { WeaveStageManager } from './managers/stage';
import { WeaveActionsManager } from './managers/actions';
import { WeaveStoreManager } from './managers/store';
import { WeaveExportManager } from './managers/export/export';
import { WeaveDocumentSettledManager } from './managers/document-settled';
import { WeaveThumbnailExporter } from './managers/export/thumbnail';
import type {
  WeaveExportThumbnailOptions,
  WeaveExportThumbnailResult,
} from './managers/export/types';
import { WeavePluginsManager } from './managers/plugins';
import { WeaveMutexManager } from './managers/mutex/mutex';
import type { WeaveNodesLock } from './managers/mutex/types';
import { WeaveNodesSelectionPlugin } from './plugins/nodes-selection/nodes-selection';
import type { StageConfig } from 'konva/lib/Stage';
import type {
  WeaveInstanceStatusEvent,
  WeaveStoreOnRoomLoadedEvent,
  WeaveStoreOnUndoRedoChangeEvent,
} from './stores/types';
import type { DOMElement, WeaveConfig } from './types';
import {
  getBoundingBox,
  getExportBoundingBox,
  mergeExceptArrays,
} from './utils/utils';
import { WeaveAsyncManager } from './managers/async/async';
import { WeaveHooksManager } from './managers/hooks';
import { WeaveUsersManager } from './managers/users/users';
import {
  DEFAULT_ADD_NODE_OPTIONS,
  DEFAULT_MOVE_NODE_OPTIONS,
  DEFAULT_REMOVE_NODE_OPTIONS,
  DEFAULT_UPDATE_NODE_OPTIONS,
  WEAVE_DEFAULT_CONFIG,
} from './constants';
import { WeaveDragAndDropManager } from './managers/drag-and-drop';
import { endInteractions } from './utils/end-interactions';
import { isBusy } from './utils/busy';

/**
 * Entry point of the Weave.js SDK. A `Weave` instance owns the canvas stage,
 * the registered nodes, actions and plugins, the font loading and the
 * connection to a store, and exposes the API to read and change the shared
 * room state.
 *
 * Create it with a store and renderer, register nodes/actions/plugins through
 * the configuration, then call {@link Weave.start}.
 *
 * @see https://inditextech.github.io/weavejs/latest/sdk/api-reference/weave/
 */
export class Weave {
  private readonly id: string;
  private readonly emitter: Emittery;
  private readonly hooks: Hookable;
  private readonly config: WeaveConfig;
  private readonly logger: WeaveLogger;
  private readonly moduleLogger: Logger;
  private readonly renderer: WeaveRenderer;
  private initialized: boolean = false;

  private status: WeaveStatus = WEAVE_INSTANCE_STATUS.IDLE;
  private readonly setupManager: WeaveSetupManager;
  private readonly registerManager: WeaveRegisterManager;
  private readonly stateManager: WeaveStateManager;
  private readonly storeManager: WeaveStoreManager;
  private readonly stageManager: WeaveStageManager;
  private readonly groupsManager: WeaveGroupsManager;
  private readonly targetingManager: WeaveTargetingManager;
  private readonly cloningManager: WeaveCloningManager;
  private readonly fontsManager: WeaveFontsManager;
  private readonly zIndexManager: WeaveZIndexManager;
  private readonly pluginsManager: WeavePluginsManager;
  private readonly actionsManager: WeaveActionsManager;
  private readonly exportManager: WeaveExportManager;
  private readonly documentSettledManager: WeaveDocumentSettledManager;
  private readonly usersManager: WeaveUsersManager;
  private readonly mutexManager: WeaveMutexManager;
  private readonly asyncManager: WeaveAsyncManager;
  private readonly hooksManager: WeaveHooksManager;
  private readonly dragAndDropManager: WeaveDragAndDropManager;
  private eventsController!: AbortController | undefined;

  /**
   * Creates a Weave instance. Nothing is rendered or connected until
   * {@link Weave.start} is called.
   *
   * @param weaveConfig - Configuration. `store` and `renderer` are required;
   *   `nodes`, `actions`, `plugins`, `fonts`, `logger` and the rest are
   *   optional and merged over the defaults.
   * @param stageConfig - Konva stage configuration, including the `container`
   *   (element or id) and the stage `width` and `height`.
   */
  constructor(
    weaveConfig: Pick<WeaveConfig, 'store' | 'renderer'> &
      DeepPartial<Omit<WeaveConfig, 'store' | 'renderer'>>,
    stageConfig: Konva.StageConfig
  ) {
    globalThis._weave_isServerSide = false;
    if (typeof window === 'undefined') {
      globalThis._weave_isServerSide = true;
    }

    this.eventsController = undefined;

    this.emitter = new Emittery();
    this.hooks = new Hookable();

    Konva.showWarnings = false;

    // Setup instance id
    this.id = uuidv4();
    this.initialized = false;

    // Save in memory the configuration provided
    this.config = mergeExceptArrays(WEAVE_DEFAULT_CONFIG, weaveConfig);
    // Setup the logger
    this.logger = new WeaveLogger(
      this,
      this.config?.logger ?? {
        disabled: false,
        level: 'error',
      }
    );
    // Setup a child logger for this module
    this.moduleLogger = this.logger.getChildLogger('main');

    // Register the renderer
    this.renderer = this.config.renderer;
    this.renderer.register(this);

    // Instantiate the managers
    this.setupManager = new WeaveSetupManager(this);
    this.registerManager = new WeaveRegisterManager(this);
    this.storeManager = new WeaveStoreManager(this);
    this.stateManager = new WeaveStateManager(this);
    this.stageManager = new WeaveStageManager(this, stageConfig);
    this.groupsManager = new WeaveGroupsManager(this);
    this.targetingManager = new WeaveTargetingManager(this);
    this.cloningManager = new WeaveCloningManager(this);
    this.fontsManager = new WeaveFontsManager(this);
    this.zIndexManager = new WeaveZIndexManager(this);
    this.exportManager = new WeaveExportManager(this);
    this.documentSettledManager = new WeaveDocumentSettledManager(this);
    this.actionsManager = new WeaveActionsManager(this);
    this.pluginsManager = new WeavePluginsManager(this);
    this.usersManager = new WeaveUsersManager(this);
    this.mutexManager = new WeaveMutexManager(this);
    this.asyncManager = new WeaveAsyncManager(this);
    this.hooksManager = new WeaveHooksManager(this);
    this.dragAndDropManager = new WeaveDragAndDropManager(this);

    // Render welcome log to console
    this.setupManager.welcomeLog();
  }

  // INSTANCE MANAGEMENT METHODS
  /**
   * Returns the renderer this instance draws with.
   *
   * @returns The registered renderer.
   */
  getRenderer(): WeaveRenderer {
    return this.renderer;
  }

  /**
   * Initializes the renderer and performs the first render. When it completes
   * it sets up the plugins and actions that need a rendered stage, marks the
   * instance as running and emits `onInstanceStatus` and `onRender`.
   */
  setupRenderer(): void {
    // Initialize the renderer
    this.renderer.init();

    // Perform the first render of the instance
    this.renderer.render(() => {
      this.removeEventListener(
        'onStoreConnectionStatusChange',
        this.handleStoreConnectionStatusChange.bind(this)
      );

      // Setup the plugins and actions that needed the first render to work
      this.setupManager.setupPlugins();
      this.setupManager.setupActions();

      this.moduleLogger.info('Instance started');

      this.initialized = true;

      this.status = WEAVE_INSTANCE_STATUS.RUNNING;
      this.emitEvent<WeaveInstanceStatusEvent>('onInstanceStatus', this.status);

      this.emitEvent<undefined>('onRender');
    });
  }

  /**
   * Sets the instance status. Normally managed internally; it does not emit
   * `onInstanceStatus`.
   *
   * @param status - The new status.
   */
  setStatus(status: WeaveStatus): void {
    this.status = status;
  }

  /**
   * Returns the current lifecycle status of the instance: `idle`, `starting`,
   * `loadingFonts`, `connectingToRoom`, `connectingError`, `loadingRoom` or
   * `running`.
   *
   * @returns The current status.
   */
  getStatus(): WeaveStatus {
    return this.status;
  }

  /**
   * Registers the store the instance synchronizes its state through.
   *
   * @param store - The store to register.
   */
  setStore(store: WeaveStore): void {
    this.storeManager.registerStore(store);
  }

  private handleStoreConnectionStatusChange(
    status: WeaveStoreConnectionStatus
  ): void {
    if (!this.initialized && status === WEAVE_STORE_CONNECTION_STATUS.ERROR) {
      this.status = WEAVE_INSTANCE_STATUS.CONNECTING_ERROR;
      this.emitEvent<WeaveInstanceStatusEvent>('onInstanceStatus', this.status);
    }
    if (
      status === WEAVE_STORE_CONNECTION_STATUS.CONNECTED &&
      !this.initialized
    ) {
      this.status = WEAVE_INSTANCE_STATUS.LOADING_ROOM;
      this.emitEvent<WeaveInstanceStatusEvent>('onInstanceStatus', this.status);
    }
  }

  /**
   * Starts the instance: registers the configured nodes, plugins and actions
   * and the store, loads the fonts, initializes the stage and connects to the
   * room. Progress is reported through `onInstanceStatus` events; the
   * instance is running once the room is loaded and the first render
   * completes.
   *
   * @returns A promise that resolves when the store connection has been
   *   requested.
   */
  async start(): Promise<void> {
    this.moduleLogger.info('Start instance');

    if (!this.isServerSide()) {
      this.eventsController = new AbortController();
      window.weave = this;
    }

    this.emitEvent<WeaveStoreOnRoomLoadedEvent>('onRoomLoaded', false);

    this.status = WEAVE_INSTANCE_STATUS.STARTING;
    this.emitEvent<WeaveInstanceStatusEvent>('onInstanceStatus', this.status);

    // Register all the nodes, plugins and actions that come from the configuration
    await this.registerManager.registerNodesHandlers();
    // Augment the Konva classes
    this.augmentKonvaNodeClass();
    this.registerManager.registerPlugins();
    this.registerManager.registerActionsHandlers();

    // Register the store
    this.storeManager.registerStore(this.config.store as WeaveStore);

    this.status = WEAVE_INSTANCE_STATUS.LOADING_FONTS;
    this.emitEvent<WeaveInstanceStatusEvent>('onInstanceStatus', this.status);

    // Start loading the fonts, this operation can be asynchronous
    await this.fontsManager.loadFonts();
    this.setupManager.setupLog();

    // Setup stage
    this.stageManager.initStage();

    this.status = WEAVE_INSTANCE_STATUS.CONNECTING_TO_ROOM;
    this.emitEvent<WeaveInstanceStatusEvent>('onInstanceStatus', this.status);
    // Setup and connect to the store
    const store = this.storeManager.getStore();

    this.addEventListener(
      'onStoreConnectionStatusChange',
      this.handleStoreConnectionStatusChange.bind(this)
    );

    store.setup();
    await store.connect();
  }

  /**
   * Prepares the instance to join another room: destroys the stage and main
   * layer, clears event listeners, registered nodes, plugins, actions and
   * hooks, reloads the fonts and initializes a new stage. Use it instead of
   * creating a second instance when the user changes rooms.
   *
   * @returns A promise that resolves when the new stage is initialized.
   */
  async switchRoom() {
    this.moduleLogger.info(`Switching room`);

    const nodeHandlers = this.registerManager.getNodesHandlers();
    for (const nodeHandlerKey of Object.keys(nodeHandlers)) {
      const nodeHandler = nodeHandlers[nodeHandlerKey];
      nodeHandler?.onDestroyInstance();
    }

    // destroy the main layer from memory
    const mainLayer = this.stageManager.getMainLayer();
    if (mainLayer) {
      mainLayer.destroy();
    }

    // destroy the stage from memory
    const stage = this.getStage();
    if (stage) {
      stage.destroy();
    }

    // clear events listeners
    if (this.eventsController) {
      this.eventsController.abort();
    }

    // reset events controller
    if (!this.isServerSide()) {
      this.eventsController = new AbortController();
    }

    this.registerManager.reset();

    this.asyncManager.reset();
    this.documentSettledManager.destroy();

    this.moduleLogger.info('Switching room instance');

    if (!this.isServerSide()) {
      // Setup the instance on the weave global variable
      if (!window.weave) {
        window.weave = this;
      }
    }

    this.emitEvent<WeaveStoreOnRoomLoadedEvent>('onRoomLoaded', false);

    this.status = WEAVE_INSTANCE_STATUS.STARTING;
    this.emitEvent<WeaveInstanceStatusEvent>('onInstanceStatus', this.status);

    // Resets all the nodes, plugins and actions registered
    this.registerManager.reset();

    // Resets all hooks
    this.hooks.removeAllHooks();
    this.hooksManager.reset();

    this.status = WEAVE_INSTANCE_STATUS.LOADING_FONTS;
    this.emitEvent<WeaveInstanceStatusEvent>('onInstanceStatus', this.status);

    // Start loading the fonts, this operation can be asynchronous
    await this.fontsManager.loadFonts();

    this.setupManager.setupLog();

    // Setup stage
    this.stageManager.initStage();

    this.status = WEAVE_INSTANCE_STATUS.CONNECTING_TO_ROOM;
    this.emitEvent<WeaveInstanceStatusEvent>('onInstanceStatus', this.status);

    this.emitEvent<WeaveStoreOnUndoRedoChangeEvent>(
      'onUndoManagerStatusChange',
      { canUndo: false, canRedo: false, redoStackLength: 0, undoStackLength: 0 }
    );

    this.addEventListener(
      'onStoreConnectionStatusChange',
      this.handleStoreConnectionStatusChange.bind(this)
    );
  }

  /**
   * Destroys the instance: removes event listeners, disconnects from the
   * store and destroys its document, destroys the node handlers and the
   * stage. The instance cannot be reused afterwards.
   *
   * @returns A promise that resolves when the store is disconnected.
   */
  async destroy(): Promise<void> {
    this.moduleLogger.info(`Destroying the instance`);

    // clear events listeners
    if (this.eventsController) {
      this.eventsController.abort();
    }

    this.documentSettledManager.destroy();

    // clear listeners
    this.emitter.clearListeners();

    this.status = WEAVE_INSTANCE_STATUS.IDLE;
    this.emitEvent<WeaveInstanceStatusEvent>('onInstanceStatus', this.status);

    // disconnect from the store
    const store = this.storeManager.getStore();
    store.cancelPendingRender();
    await store.disconnect();
    store.getDocument()?.destroy();

    const nodeHandlers = this.registerManager.getNodesHandlers();
    for (const nodeHandlerKey of Object.keys(nodeHandlers)) {
      const nodeHandler = nodeHandlers[nodeHandlerKey];
      nodeHandler?.onDestroyInstance();
    }

    // destroy the stage from memory
    const stage = this.getStage();
    if (stage) {
      stage.destroy();
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (globalThis as any).Konva = undefined;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (globalThis as any)['__ $YJS$ __'] = undefined;

    this.moduleLogger.info(`Instance destroyed`);
  }

  /**
   * Returns the unique id generated for this instance.
   *
   * @returns The instance id.
   */
  getId(): string {
    return this.id;
  }

  /**
   * Called by the store on every change of the shared document, so
   * `onDocumentSettled` can be emitted.
   *
   * @internal
   * @param local - Whether this instance made the change.
   */
  notifyDocumentChange(local: boolean): void {
    this.documentSettledManager.changed(local);
  }

  // CONFIGURATION

  /**
   * Returns the merged configuration of the instance (defaults plus the
   * provided configuration).
   *
   * @returns The configuration.
   */
  getConfiguration(): WeaveConfig {
    return this.config;
  }

  /**
   * Adds the Weave.js helper methods to Konva's node prototype: transformer
   * properties from the default node configuration, export and real client
   * rects, and default (mostly no-op) implementations of the per-node hooks
   * that node handlers override.
   *
   * @param config - Optional default node configuration; its `transform`
   *   properties become the default transformer properties.
   */
  augmentKonvaNodeClass(config?: WeaveNodeConfiguration): void {
    augmentKonvaNodeClass(config);
  }

  // EVENTS METHODS

  /**
   * Emits an instance event to its listeners.
   *
   * @param event - Event name (for example `onRender`).
   * @param payload - Optional event payload.
   */
  emitEvent<T>(event: string, payload?: T): void {
    this.moduleLogger.debug({ payload }, `Emitted event [${event}]`);
    void this.emitter.emit(event, payload);
  }

  /**
   * Subscribes a callback to an instance event.
   *
   * @param event - Event name.
   * @param callback - Called with the event payload each time the event is
   *   emitted.
   */
  addEventListener<T>(event: string, callback: (payload: T) => void): void {
    this.moduleLogger.debug(`Listening event [${event}]`);
    this.emitter.on(event, callback);
  }

  /**
   * Subscribes a callback that runs only the first time the event is emitted.
   *
   * @param event - Event name.
   * @param callback - Called once with the event payload.
   */
  addOnceEventListener<T>(event: string, callback: (payload: T) => void): void {
    this.moduleLogger.debug(`Listening once event [${event}]`);
    void this.emitter.once(event).then(callback);
  }

  /**
   * Unsubscribes a callback previously added with
   * {@link Weave.addEventListener}.
   *
   * @param event - Event name.
   * @param callback - The same callback reference used to subscribe.
   */
  removeEventListener<T>(event: string, callback: (payload: T) => void): void {
    this.moduleLogger.debug(`Removing listening to event [${event}]`);
    this.emitter.off(event, callback);
  }

  /**
   * Emits the `onUserChange` event describing a change made by the current
   * user, including the serialized parent of the node. Does nothing when the
   * parent cannot be resolved.
   *
   * @param data - The changed node and, optionally, the id of its parent.
   * @param changeType - Whether the node was created, updated or deleted.
   */
  emitUserChangeEvent(
    data: {
      node: WeaveStateElement;
      parentId?: string;
    },
    changeType: WeaveNodeChangeType
  ): void {
    const stage = this.getStage();
    const user = this.getStore().getUser();

    const node = data.node;

    let parent: WeaveStateElement | undefined = undefined;
    let nodeParent: Konva.Node | null | undefined = undefined;
    if (nodeParent === undefined && data?.parentId !== undefined && stage) {
      nodeParent = stage.findOne(`#${data.parentId}`);
    }
    if (nodeParent === undefined && data?.parentId === undefined && stage) {
      const parentNode = stage.findOne(`#${node.key}`);
      if (parentNode) {
        nodeParent = this.getNodeContainer(parentNode);
      }
    }

    if (nodeParent !== undefined) {
      const handler = this.getNodeHandler<WeaveNode>(
        nodeParent?.getAttrs().nodeType
      );
      if (handler) {
        parent = handler.serialize(nodeParent as WeaveElementInstance);
      }
    }

    if (!parent) {
      return;
    }

    this.emitEvent<WeaveUserChangeEvent>('onUserChange', {
      user,
      changeType,
      parent,
      node,
    });
    this.cleanupTransactionIdToInstance(node);
  }

  private setTransactionIdToInstance(node: WeaveStateElement): void {
    const realNode = this.getStage().findOne(`#${node.key}`);
    if (realNode) {
      node.props.transactionId = uuidv4();
      realNode.setAttr('transactionId', node.props.transactionId);
    }
  }

  private cleanupTransactionIdToInstance(node: WeaveStateElement): void {
    const realNode = this.getStage().findOne(`#${node.key}`);
    if (realNode) {
      realNode.setAttr('transactionId', undefined);
    }
  }

  private decorateWithZIndex(node: WeaveStateElement): WeaveStateElement {
    const realNode = this.getStage().findOne(`#${node.key}`);
    if (realNode) {
      const zIndex = realNode.zIndex();
      node.props = { ...node.props, zIndex };
    }
    return node;
  }

  // LOGGING MANAGEMENT METHODS PROXIES

  /**
   * Returns the logger manager of the instance.
   *
   * @returns The Weave logger.
   */
  getLogger(): WeaveLogger {
    return this.logger;
  }

  /**
   * Returns the logger used by the instance itself.
   *
   * @returns The main module logger.
   */
  getMainLogger(): Logger {
    return this.moduleLogger;
  }

  /**
   * Creates a named child logger, so a node, action or plugin can log under
   * its own name.
   *
   * @param name - Name for the child logger.
   * @returns The child logger.
   */
  getChildLogger(name: string): pino.Logger<never, boolean> {
    return this.logger.getChildLogger(name);
  }

  // STAGE MANAGEMENT METHODS PROXIES

  /**
   * Returns the manager that owns the stage and its layers.
   *
   * @returns The stage manager.
   */
  getStageManager(): WeaveStageManager {
    return this.stageManager;
  }

  /**
   * Returns the Konva stage.
   *
   * @returns The stage.
   */
  getStage(): Konva.Stage {
    return this.stageManager.getStage();
  }

  /**
   * Returns the main layer, where the nodes of the room live.
   *
   * @returns The main layer, or `undefined` if the stage is not initialized.
   */
  getMainLayer(): Konva.Layer | undefined {
    return this.stageManager.getMainLayer();
  }

  /**
   * Returns the layer used for selection feedback.
   *
   * @returns The selection layer, or `undefined` if not available.
   */
  getSelectionLayer(): Konva.Layer | undefined {
    return this.stageManager.getSelectionLayer();
  }

  /**
   * Returns the layer used to render comments.
   *
   * @returns The comments layer, or `undefined` if not available.
   */
  getCommentsLayer(): Konva.Layer | undefined {
    return this.stageManager.getCommentsLayer();
  }

  /**
   * Returns the layer used to render the reference grid.
   *
   * @returns The grid layer, or `undefined` if not available.
   */
  getGridLayer(): Konva.Layer | undefined {
    return this.stageManager.getGridLayer();
  }

  /**
   * Returns the layer used for temporary, non-persisted drawing.
   *
   * @returns The utility layer, or `undefined` if not available.
   */
  getUtilityLayer(): Konva.Layer | undefined {
    return this.stageManager.getUtilityLayer();
  }

  /**
   * Replaces the Konva stage managed by the instance.
   *
   * @param stage - The stage to use.
   */
  setStage(stage: Konva.Stage): void {
    this.stageManager.setStage(stage);
  }

  /**
   * Returns the Konva stage configuration the instance was created with.
   *
   * @returns The stage configuration.
   */
  getStageConfiguration(): StageConfig {
    return this.stageManager.getConfiguration();
  }

  /**
   * Walks up the parent chain to the top-level Weave node that contains an
   * instance, ignoring parents whose node type is `stage`, `layer` or listed
   * in `filterInstanceType`. The stage and main layer resolve to the main
   * layer.
   *
   * @param instance - Konva node to start from.
   * @param filterInstanceType - Additional node types to walk past.
   * @param stopAtGroupId - Optional group id or ids; the walk stops at the
   *   direct child of any of them (used while editing inside a group).
   * @returns The resolved Konva node.
   */
  getInstanceRecursive(
    instance: Konva.Node,
    filterInstanceType: string[] = [],
    stopAtGroupId?: string | string[]
  ): Konva.Node {
    return this.stageManager.getInstanceRecursive(
      instance,
      filterInstanceType,
      stopAtGroupId
    );
  }

  /**
   * Returns the nodes of the main layer that can hold other nodes (those with
   * a `containerId` attribute).
   *
   * @returns The container node instances.
   */
  getContainerNodes(): WeaveElementInstance[] {
    return this.stageManager.getContainerNodes();
  }

  /**
   * Walks up the DOM from an element to the Weave container element.
   *
   * @param el - DOM element to start from.
   * @returns The container element, or `null` if the element is not inside
   *   it.
   */
  getClosestParentWithWeaveId(el: DOMElement): DOMElement {
    const weaveContainer = this.getStageConfiguration().container;
    let weaveId: string | undefined = undefined;
    if (weaveContainer instanceof HTMLElement) {
      weaveId = weaveContainer.id;
    }
    if (typeof weaveContainer === 'string') {
      weaveId = weaveContainer;
    }
    while (el) {
      if (el.id && el.id === weaveId) return el;
      el = el.parentElement;
    }
    return null;
  }

  // REGISTERS MANAGEMENT METHODS PROXIES

  /**
   * Returns the manager that holds the registered nodes, actions and plugins.
   *
   * @returns The register manager.
   */
  getRegisterManager(): WeaveRegisterManager {
    return this.registerManager;
  }

  /**
   * Returns every registered plugin, keyed by plugin name.
   *
   * @returns Registered plugins.
   */
  getPlugins(): Record<string, WeavePlugin> {
    return this.registerManager.getPlugins();
  }

  /**
   * Returns a registered plugin by name.
   *
   * @param pluginName - The plugin name (for example `nodesSelection`).
   * @returns The plugin cast to `T`, or `undefined` if not registered.
   */
  getPlugin<T>(pluginName: string): T | undefined {
    return this.registerManager.getPlugin(pluginName) as T;
  }

  /**
   * Returns every registered node handler, keyed by node type.
   *
   * @returns Registered node handlers.
   */
  getNodesHandlers(): Record<string, WeaveNode> {
    return this.registerManager.getNodesHandlers();
  }

  /**
   * Returns the handler registered for a node type.
   *
   * @param nodeType - The node type (for example `rectangle`).
   * @returns The handler cast to `T`, or `undefined` if none is registered.
   */
  getNodeHandler<T>(nodeType: string): T | undefined {
    return this.registerManager.getNodeHandler(nodeType);
  }

  /**
   * Returns every registered action, keyed by action name.
   *
   * @returns Registered actions.
   */
  getActionsHandlers(): Record<string, WeaveAction> {
    return this.registerManager.getActionsHandlers();
  }

  /**
   * Returns a registered action by name.
   *
   * @param actionName - The action name.
   * @returns The action cast to `T`, or `undefined` if not registered.
   */
  getActionHandler<T>(actionName: string): T | undefined {
    return this.registerManager.getActionHandler(actionName);
  }

  /**
   * Returns the registered store.
   *
   * @returns The store cast to `T`.
   */
  getStore<T extends WeaveStore>() {
    return this.storeManager.getStore() as T;
  }

  /**
   * Registers a plugin on the instance.
   *
   * @param plugin - The plugin to register.
   */
  registerPlugin(plugin: WeavePlugin): void {
    this.registerManager.registerPlugin(plugin);
  }

  /**
   * Registers a node handler on the instance, so nodes of its type can be
   * rendered.
   *
   * @param node - The node handler to register.
   */
  registerNodeHandler(node: WeaveNode): void {
    void this.registerManager.registerNodeHandler(node);
  }

  /**
   * Registers an action on the instance, so it can be triggered by name.
   *
   * @param action - The action to register.
   */
  registerActionHandler(action: WeaveAction): void {
    this.registerManager.registerActionHandler(action);
  }

  /**
   * Registers the store the instance synchronizes its state through. Same
   * effect as {@link Weave.setStore}.
   *
   * @param store - The store to register.
   */
  registerStore(store: WeaveStore): void {
    this.storeManager.registerStore(store);
  }

  // PLUGINS MANAGEMENT METHODS PROXIES
  /**
   * Tells whether a plugin is enabled.
   *
   * @param pluginName - The plugin name.
   * @returns `true` if the plugin is enabled.
   */
  public isPluginEnabled(pluginName: string): boolean {
    return this.pluginsManager.isEnabled(pluginName);
  }

  /**
   * Enables a plugin.
   *
   * @param pluginName - The plugin name.
   */
  public enablePlugin(pluginName: string): void {
    this.pluginsManager.enable(pluginName);
  }

  /**
   * Disables a plugin.
   *
   * @param pluginName - The plugin name.
   */
  public disablePlugin(pluginName: string): void {
    this.pluginsManager.disable(pluginName);
  }

  // ACTIONS MANAGEMENT METHODS PROXIES

  /**
   * Returns the name of the action currently active.
   *
   * @returns The active action name, or `undefined` if none is active.
   */
  getActiveAction(): string | undefined {
    return this.actionsManager.getActiveAction();
  }

  /**
   * Triggers a registered action by name. Unless `forceExecution` is set, the
   * currently active action is cancelled first, the new one becomes the
   * active action and `onActiveActionChange` is emitted.
   *
   * @param actionName - Name of the action to trigger.
   * @param params - Optional parameters passed to the action.
   * @param forceExecution - Run the action without cancelling or replacing
   *   the active action.
   * @returns The value returned by the action's trigger.
   * @throws If the name is missing or no action is registered under it.
   */
  triggerAction<T, P>(
    actionName: string,
    params?: T,
    forceExecution: boolean = false
  ): P {
    return this.actionsManager.triggerAction<T, P>(
      actionName,
      params,
      forceExecution
    );
  }

  /**
   * Returns the current properties of an action.
   *
   * @param actionName - The action name.
   * @returns The action properties.
   */
  getPropsAction(actionName: string): WeaveElementAttributes {
    return this.actionsManager.getPropsAction(actionName);
  }

  /**
   * Updates the properties of an action.
   *
   * @param actionName - The action name.
   * @param params - The properties to set.
   */
  updatePropsAction(actionName: string, params: WeaveElementAttributes): void {
    this.actionsManager.updatePropsAction(actionName, params);
  }

  /**
   * Cancels an action.
   *
   * @param actionName - The action name.
   */
  cancelAction(actionName: string): void {
    this.actionsManager.cancelAction(actionName);
  }

  // STATE MANAGEMENT METHODS PROXIES

  /**
   * Replaces the shared state with a new one and re-renders.
   *
   * @param newState - The full state to set.
   */
  update(newState: WeaveState): void {
    this.getStore().setState(newState);
    this.renderer.render(() => {
      this.emitEvent<undefined>('onRender');
    });
  }

  /**
   * Re-renders the instance from the current state and emits `onRender` when
   * done.
   */
  render(): void {
    this.renderer.render(() => {
      this.emitEvent<undefined>('onRender');
    });
  }

  /**
   * Searches a state tree for the node with the given key.
   *
   * @param tree - Root element to search from.
   * @param key - Key (id) of the node to find.
   * @param parent - Parent of `tree`, used while recursing.
   * @param index - Index of `tree` in its parent, used while recursing.
   * @returns The node, its parent and its index; `node` is `null` when not
   *   found.
   */
  findNodeById(
    tree: WeaveStateElement,
    key: string,
    parent: WeaveStateElement | null = null,
    index = -1
  ): WeaveNodeFound {
    return this.stateManager.findNodeById(tree, key, parent, index);
  }

  /**
   * Searches a state tree for every node of a type.
   *
   * @param tree - Root element to search from.
   * @param nodeType - The node type to match.
   * @returns The matching state elements.
   */
  findNodesByType(
    tree: WeaveStateElement,
    nodeType: string
  ): WeaveStateElement[] {
    return this.stateManager.findNodesByType(tree, nodeType);
  }

  /**
   * Finds a node in the shared state by key.
   *
   * @param nodeKey - Key (id) of the node.
   * @returns The node, its parent and its index in the parent; `node` is
   *   `null` when not found.
   */
  getNode(nodeKey: string): {
    node: WeaveStateElement | null;
    parent: WeaveStateElement | null;
    index: number;
  } {
    return this.stateManager.getNode(nodeKey);
  }

  /**
   * Adds a node to the shared state inside a single transaction.
   *
   * @param node - The node state to add.
   * @param parentId - Id of the container to add it to. Defaults to
   *   `mainLayer`.
   * @param options - `origin` labels the transaction, `index` sets the
   *   position among the siblings, `emitUserChangeEvent` controls the
   *   `onUserChange` event and `overrideUserChangeType` changes the change
   *   type reported.
   */
  addNode(
    node: WeaveStateElement,
    parentId = 'mainLayer',
    options: {
      origin?: string;
      index?: number;
      emitUserChangeEvent?: boolean;
      overrideUserChangeType?: WeaveNodeChangeType;
    } = DEFAULT_ADD_NODE_OPTIONS
  ): void {
    const { origin, ...restOptions } = options;

    this.stateTransactional(() => {
      this.addNodeNT(node, parentId, restOptions);
    }, origin);
  }

  /**
   * Adds a node to the shared state without opening a transaction. Use it
   * inside {@link Weave.stateTransactional} to group several changes.
   *
   * @param node - The node state to add.
   * @param parentId - Id of the container to add it to. Defaults to
   *   `mainLayer`.
   * @param options - `index`, `emitUserChangeEvent` and
   *   `overrideUserChangeType`, as in {@link Weave.addNode}.
   */
  addNodeNT(
    node: WeaveStateElement,
    parentId = 'mainLayer',
    options: {
      index?: number;
      emitUserChangeEvent?: boolean;
      overrideUserChangeType?: WeaveNodeChangeType;
    } = DEFAULT_ADD_NODE_OPTIONS
  ): void {
    const { index, emitUserChangeEvent, overrideUserChangeType } =
      mergeExceptArrays(DEFAULT_ADD_NODE_OPTIONS, options);

    if (emitUserChangeEvent) {
      this.setTransactionIdToInstance(node);
    }

    this.stateManager.addNode(node, parentId, index);

    if (emitUserChangeEvent) {
      const handleSendEvent = (addedNode: WeaveElementInstance) => {
        if (node.props.transactionId === addedNode.getAttrs().transactionId) {
          const decoratedNode = this.decorateWithZIndex(node);
          this.emitUserChangeEvent(
            { node: decoratedNode, parentId },
            overrideUserChangeType ?? WEAVE_NODE_CHANGE_TYPE.CREATE
          );
          this.removeEventListener('onNodeRenderedAdded', handleSendEvent);
        }
      };

      this.addEventListener('onNodeRenderedAdded', handleSendEvent);
    }
  }

  /**
   * Updates a node in the shared state inside a single transaction.
   *
   * @param node - The node state with the new props.
   * @param options - `origin` labels the transaction; `emitUserChangeEvent`
   *   controls the `onUserChange` event.
   */
  updateNode(
    node: WeaveStateElement,
    options: {
      origin?: string;
      emitUserChangeEvent?: boolean;
    } = DEFAULT_UPDATE_NODE_OPTIONS
  ): void {
    const { origin, ...restOptions } = options;

    this.stateTransactional(() => {
      this.updateNodeNT(node, restOptions);
    }, origin);
  }

  /**
   * Updates a node in the shared state without opening a transaction.
   *
   * @param node - The node state with the new props.
   * @param options - `emitUserChangeEvent` controls the `onUserChange` event.
   */
  updateNodeNT(
    node: WeaveStateElement,
    options: {
      emitUserChangeEvent?: boolean;
    } = DEFAULT_UPDATE_NODE_OPTIONS
  ): void {
    const { emitUserChangeEvent } = mergeExceptArrays(
      DEFAULT_UPDATE_NODE_OPTIONS,
      options
    );

    if (emitUserChangeEvent) {
      this.setTransactionIdToInstance(node);
    }

    this.stateManager.updateNode(node);

    if (emitUserChangeEvent) {
      const handleSendEvent = (updatedNode: WeaveElementInstance) => {
        if (node.props.transactionId === updatedNode.getAttrs().transactionId) {
          const decoratedNode = this.decorateWithZIndex(node);
          this.emitUserChangeEvent(
            { node: decoratedNode },
            WEAVE_NODE_CHANGE_TYPE.UPDATE
          );
          this.removeEventListener('onNodeRenderedUpdated', handleSendEvent);
        }
      };

      this.addEventListener('onNodeRenderedUpdated', handleSendEvent);
    }
  }

  /**
   * Updates several nodes in the shared state inside a single transaction.
   *
   * @param nodes - The node states with the new props.
   * @param options - `origin` labels the transaction; `emitUserChangeEvent`
   *   controls the `onUserChange` event.
   */
  updateNodes(
    nodes: WeaveStateElement[],
    options: {
      origin?: string;
      emitUserChangeEvent?: boolean;
    } = DEFAULT_UPDATE_NODE_OPTIONS
  ): void {
    const { origin, ...restOptions } = options;

    this.stateTransactional(() => {
      this.updateNodesNT(nodes, restOptions);
    }, origin);
  }

  /**
   * Updates several nodes in the shared state without opening a transaction.
   *
   * @param nodes - The node states with the new props.
   * @param options - `emitUserChangeEvent` controls the `onUserChange` event.
   */
  updateNodesNT(
    nodes: WeaveStateElement[],
    options: {
      emitUserChangeEvent?: boolean;
    } = DEFAULT_UPDATE_NODE_OPTIONS
  ): void {
    const { emitUserChangeEvent } = mergeExceptArrays(
      DEFAULT_UPDATE_NODE_OPTIONS,
      options
    );

    const transactionsIds: Record<string, string> = {};
    if (emitUserChangeEvent) {
      for (const node of nodes) {
        this.setTransactionIdToInstance(node);
        transactionsIds[node.key] = node.props.transactionId;
      }
    }

    this.stateManager.updateNodes(nodes);

    if (emitUserChangeEvent) {
      const handleSendEvent = (updatedNode: WeaveElementInstance) => {
        for (const node of nodes) {
          if (
            transactionsIds[node.key] === updatedNode.getAttrs().transactionId
          ) {
            const decoratedNode = this.decorateWithZIndex(node);
            this.emitUserChangeEvent(
              {
                node: decoratedNode,
              },
              WEAVE_NODE_CHANGE_TYPE.UPDATE
            );
            delete transactionsIds[node.key];
            if (Object.keys(transactionsIds).length === 0) {
              this.removeEventListener(
                'onNodeRenderedUpdated',
                handleSendEvent
              );
            }
            break;
          }
        }
      };

      this.addEventListener('onNodeRenderedUpdated', handleSendEvent);
    }
  }

  /**
   * Writes only the position of a node to the shared state, without opening a
   * transaction.
   *
   * @internal
   * @param nodeId - Id of the node.
   * @param position - The position in its container.
   */
  updateNodePositionNT(nodeId: string, position: Vector2d): void {
    this.stateManager.updateNodePosition(nodeId, position);
  }

  /** @internal Writes only those props, without opening a transaction. */
  updateNodePropsNT(nodeId: string, props: Record<string, unknown>): void {
    this.stateManager.updateNodeProps(nodeId, props);
  }

  /**
   * Aligns nodes by id, as the align action does with a selection. It needs no
   * selection, so it also works server-side. All moves are one undo step.
   *
   * @param nodeIds - Ids of the nodes to align.
   * @param options - Where to align to, and the reference.
   * @returns The ids moved, the nodes skipped and, when nothing could be done,
   *   why.
   */
  alignNodes(
    nodeIds: string[],
    options: WeaveAlignNodesOptions
  ): WeaveArrangeResult {
    return new WeaveArrangeManager(this).alignNodes(nodeIds, options);
  }

  /**
   * Whether `alignNodes` with these nodes and options could move one of them.
   * Nothing is written.
   */
  canAlignNodes(
    nodeIds: string[],
    options?: {
      reference?: WeaveArrangeReference;
      moveAs?: WeaveArrangeMoveAs;
    }
  ): { ok: boolean; reason?: WeaveArrangeRefusal } {
    return new WeaveArrangeManager(this).canAlignNodes(
      nodeIds,
      options?.reference,
      options?.moveAs
    );
  }

  /**
   * What `alignNodes` would do with these nodes, to show it before doing it.
   * The shared document is not changed. A document change still waiting to be
   * drawn is drawn first, so the preview matches what align would measure.
   *
   * @param nodeIds - Ids of the nodes.
   * @param options - Where to align to, and the reference.
   * @returns The boxes of the nodes that would move, now and after, what they
   *   would be aligned to, the nodes skipped and, when align would do nothing
   *   at all, why.
   */
  previewAlignNodes(
    nodeIds: string[],
    options: WeaveAlignNodesOptions
  ): WeaveAlignPreview {
    return new WeaveArrangeManager(this).previewAlignNodes(nodeIds, options);
  }

  /**
   * Distributes nodes by id, as the distribute action does with a selection. It
   * needs no selection plugin or registered action.
   *
   * @param nodeIds - Ids of the nodes to distribute.
   * @param options - Axis, mode, gap and reference.
   * @returns The nodes moved, the nodes skipped and, when nothing could be done,
   *   why.
   */
  distributeNodes(
    nodeIds: string[],
    options: WeaveDistributeNodesOptions
  ): WeaveArrangeResult {
    return new WeaveArrangeManager(this).distributeNodes(nodeIds, options);
  }

  /**
   * Whether `distributeNodes` with these nodes and options could move one of
   * them. Nothing is written.
   */
  canDistributeNodes(
    nodeIds: string[],
    options?: Pick<WeaveDistributeNodesOptions, 'reference' | 'gap'>
  ): { ok: boolean; reason?: WeaveArrangeRefusal } {
    return new WeaveArrangeManager(this).canDistributeNodes(nodeIds, options);
  }

  /**
   * What `distributeNodes` would do with these nodes, to show it before doing
   * it. The shared document is not changed.
   *
   * @param nodeIds - Ids of the nodes.
   * @param options - Axis, mode, gap and reference.
   */
  previewDistributeNodes(
    nodeIds: string[],
    options: WeaveDistributeNodesOptions
  ): WeaveAlignPreview {
    return new WeaveArrangeManager(this).previewDistributeNodes(
      nodeIds,
      options
    );
  }

  /**
   * Gives nodes the same width, height or both, as the match size action does
   * with a selection. It needs no selection plugin or registered action.
   *
   * @param nodeIds - Ids of the nodes.
   * @param options - What to match, and the size to take.
   * @returns The nodes resized, the nodes skipped and, when nothing could be
   *   done, why.
   */
  matchSizeNodes(
    nodeIds: string[],
    options: WeaveMatchSizeNodesOptions
  ): WeaveArrangeResult {
    return new WeaveArrangeSizeManager(this).matchSizeNodes(nodeIds, options);
  }

  /**
   * Whether `matchSizeNodes` with these nodes and target could resize one of
   * them. Nothing is written.
   */
  canMatchSizeNodes(
    nodeIds: string[],
    options?: Pick<WeaveMatchSizeNodesOptions, 'to'>
  ): { ok: boolean; reason?: WeaveArrangeRefusal } {
    return new WeaveArrangeSizeManager(this).canMatchSizeNodes(
      nodeIds,
      options
    );
  }

  /**
   * What `matchSizeNodes` would do with these nodes, to show it before doing
   * it. The shared document is not changed.
   *
   * @param nodeIds - Ids of the nodes.
   * @param options - What to match, and the size to take.
   */
  previewMatchSizeNodes(
    nodeIds: string[],
    options: WeaveMatchSizeNodesOptions
  ): WeaveAlignPreview {
    return new WeaveArrangeSizeManager(this).previewMatchSizeNodes(
      nodeIds,
      options
    );
  }

  /**
   * Arranges nodes in a layout, as the arrange action does with a selection.
   * It needs no selection plugin or registered action.
   *
   * @param nodeIds - Ids of the nodes.
   * @param options - The layout and its settings.
   * @returns The nodes moved, the nodes skipped and, when nothing could be
   *   done, why.
   */
  arrangeNodes(
    nodeIds: string[],
    options: WeaveArrangeNodesOptions
  ): WeaveArrangeResult {
    return new WeaveArrangeLayoutManager(this).arrangeNodes(nodeIds, options);
  }

  /**
   * Whether `arrangeNodes` with these nodes and options could move one of them.
   * Nothing is written.
   */
  canArrangeNodes(
    nodeIds: string[],
    options?: Partial<WeaveArrangeNodesOptions>
  ): { ok: boolean; reason?: WeaveArrangeRefusal } {
    return new WeaveArrangeLayoutManager(this).canArrangeNodes(
      nodeIds,
      options
    );
  }

  /**
   * What `arrangeNodes` would do with these nodes, to show it before doing it.
   * The shared document is not changed.
   *
   * @param nodeIds - Ids of the nodes.
   * @param options - The layout and its settings.
   */
  previewArrangeNodes(
    nodeIds: string[],
    options: WeaveArrangeNodesOptions
  ): WeaveAlignPreview {
    return new WeaveArrangeLayoutManager(this).previewArrangeNodes(
      nodeIds,
      options
    );
  }

  /**
   * Removes a node from the shared state inside a single transaction and
   * clears the selection.
   *
   * @param node - The node state to remove.
   * @param options - `origin` labels the transaction; `emitUserChangeEvent`
   *   controls the `onUserChange` event.
   */
  removeNode(
    node: WeaveStateElement,
    options: {
      origin?: string;
      emitUserChangeEvent?: boolean;
    } = DEFAULT_REMOVE_NODE_OPTIONS
  ): void {
    const { origin, ...restOptions } = options;

    this.stateTransactional(() => {
      this.removeNodeNT(node, restOptions);

      const selectionPlugin =
        this.getPlugin<WeaveNodesSelectionPlugin>('nodesSelection');
      if (selectionPlugin) {
        selectionPlugin.setSelectedNodes([]);
      }
    }, origin);
  }

  /**
   * Removes a node from the shared state without opening a transaction and
   * runs the `onRemoveNode` hooks.
   *
   * @param node - The node state to remove.
   * @param options - `emitUserChangeEvent` controls the `onUserChange` event.
   */
  removeNodeNT(
    node: WeaveStateElement,
    options: {
      emitUserChangeEvent?: boolean;
    } = DEFAULT_REMOVE_NODE_OPTIONS
  ): void {
    const { emitUserChangeEvent } = mergeExceptArrays(
      DEFAULT_REMOVE_NODE_OPTIONS,
      options
    );

    let parentId: string | undefined = undefined;
    let decoratedNode: WeaveStateElement | undefined = undefined;

    if (emitUserChangeEvent) {
      this.setTransactionIdToInstance(node);
      decoratedNode = this.decorateWithZIndex(node);
      parentId = this.getContainerByNodeId(node.key);
    }

    const nodeInstance = this.getStage().findOne(`#${node.key}`);

    this.stateManager.removeNode(node);

    if (decoratedNode && emitUserChangeEvent) {
      const handleSendEvent = (removedNode: WeaveElementInstance) => {
        if (node.props.transactionId === removedNode.getAttrs().transactionId) {
          this.emitUserChangeEvent(
            { node: decoratedNode, parentId },
            WEAVE_NODE_CHANGE_TYPE.DELETE
          );
          this.removeEventListener('onNodeRenderedRemoved', handleSendEvent);
        }
      };

      this.addEventListener('onNodeRenderedRemoved', handleSendEvent);
    }

    if (nodeInstance) {
      void this.getHooks().callHook('weave:onRemoveNode', nodeInstance);
    }

    this.runPhaseHooks<{
      node: Konva.Node;
    }>('onRemoveNode', (hook) => {
      if (nodeInstance) {
        hook({
          node: nodeInstance,
        });
      }
    });
  }

  /**
   * Removes several nodes from the shared state inside a single transaction
   * and clears the selection.
   *
   * @param nodes - The node states to remove.
   * @param options - `origin` labels the transaction; `emitUserChangeEvent`
   *   controls the `onUserChange` event.
   */
  removeNodes(
    nodes: WeaveStateElement[],
    options: {
      origin?: string;
      emitUserChangeEvent?: boolean;
    } = DEFAULT_REMOVE_NODE_OPTIONS
  ): void {
    const { origin, ...restOptions } = options;

    this.stateTransactional(() => {
      this.removeNodesNT(nodes, restOptions);

      const selectionPlugin =
        this.getPlugin<WeaveNodesSelectionPlugin>('nodesSelection');
      if (selectionPlugin) {
        selectionPlugin.setSelectedNodes([]);
      }
    }, origin);
  }

  /**
   * Removes several nodes from the shared state without opening a
   * transaction.
   *
   * @param nodes - The node states to remove.
   * @param options - `emitUserChangeEvent` controls the `onUserChange` event.
   */
  removeNodesNT(
    nodes: WeaveStateElement[],
    options: {
      emitUserChangeEvent?: boolean;
    } = DEFAULT_REMOVE_NODE_OPTIONS
  ): void {
    const { ...nodeOptions } = options;

    for (const node of nodes) {
      this.removeNodeNT(node, { ...nodeOptions });
    }
  }

  /**
   * Moves a node in the z-order inside a single transaction.
   *
   * @param node - The node state to move.
   * @param position - Where to move it among its siblings.
   * @param options - `origin` labels the transaction; `emitUserChangeEvent`
   *   controls the `onUserChange` event.
   */
  zMoveNode(
    node: WeaveStateElement,
    position: WeavePosition,
    options: {
      origin?: string;
      emitUserChangeEvent?: boolean;
    } = DEFAULT_MOVE_NODE_OPTIONS
  ): void {
    const { origin, ...restOptions } = options;

    this.stateTransactional(() => {
      this.zMoveNodeNT(node, position, restOptions);
    }, origin);
  }

  /**
   * Moves a node in the z-order without opening a transaction.
   *
   * @param node - The node state to move.
   * @param position - Where to move it among its siblings.
   * @param options - `emitUserChangeEvent` controls the `onUserChange` event.
   */
  zMoveNodeNT(
    node: WeaveStateElement,
    position: WeavePosition,
    options: {
      emitUserChangeEvent?: boolean;
    } = DEFAULT_MOVE_NODE_OPTIONS
  ): void {
    const { emitUserChangeEvent } = mergeExceptArrays(
      DEFAULT_MOVE_NODE_OPTIONS,
      options
    );

    if (emitUserChangeEvent) {
      this.setTransactionIdToInstance(node);
    }

    this.updateNodeNT(node, { emitUserChangeEvent: false });
    this.stateManager.zMoveNode(node, position);

    if (emitUserChangeEvent) {
      const handleSendEvent = (movedNode: WeaveElementInstance) => {
        if (node.props.transactionId === movedNode.getAttrs().transactionId) {
          const decoratedNode = this.decorateWithZIndex(node);
          this.emitUserChangeEvent(
            { node: decoratedNode },
            WEAVE_NODE_CHANGE_TYPE.UPDATE
          );
          this.removeEventListener('onNodeRenderedUpdated', handleSendEvent);
        }
      };

      this.addEventListener('onNodeRenderedUpdated', handleSendEvent);
    }
  }

  /**
   * Returns the tree of node states in the room.
   *
   * @returns The top-level state elements.
   */
  getElementsTree(): WeaveStateElement[] {
    return this.stateManager.getElementsTree();
  }

  /**
   * Tells whether the room has no nodes.
   *
   * @returns `true` if the elements tree is empty.
   */
  isEmpty(): boolean {
    return this.getElementsTree().length === 0;
  }

  /**
   * Returns the id of the container that holds a node.
   *
   * @param nodeId - Id of the node.
   * @returns The container id, or `undefined` if the node or its container is
   *   not found.
   */
  getContainerByNodeId(nodeId: string): string | undefined {
    let parentId: string | undefined = undefined;
    const nodeParent = this.getStage().findOne(`#${nodeId}`);
    if (nodeParent) {
      const parent = this.getNodeContainer(nodeParent);
      if (parent) {
        parentId = parent.getAttrs().id;
      }
    }

    return parentId;
  }

  /**
   * Returns the id of the container of a node instance, resolving internal
   * containers to the node that owns them.
   *
   * @param node - The node instance.
   * @returns The container id, or an empty string if there is none.
   */
  getNodeContainerId(node: WeaveElementInstance | Konva.Node): string {
    const stage = this.getStage();
    let nodeContainer = node.getParent()?.getAttrs().id ?? '';

    if (typeof node?.getParent()?.getAttrs().nodeId !== 'undefined') {
      const realContainer = stage.findOne(
        `#${node.getParent()?.getAttrs().nodeId}`
      );
      if (realContainer) {
        nodeContainer = realContainer.getAttrs().id ?? '';
      }
    }

    return nodeContainer;
  }

  /**
   * Returns the container of a node instance, resolving internal containers
   * to the node that owns them.
   *
   * @param node - The node instance.
   * @returns The container node, or `null` if there is none.
   */
  getNodeContainer(node: WeaveElementInstance | Konva.Node): Konva.Node | null {
    const stage = this.getStage();
    let nodeContainer: Konva.Node | null = node?.getParent();

    if (typeof node?.getParent()?.getAttrs().nodeId !== 'undefined') {
      const realContainer = stage.findOne(
        `#${node.getParent()?.getAttrs().nodeId}`
      );
      if (realContainer) {
        nodeContainer = realContainer;
      }
    }

    return nodeContainer;
  }

  /**
   * Computes the bounding box that encloses a set of nodes.
   *
   * @param nodes - Nodes to measure.
   * @param config - Optional: `skipTransform`, `skipShadow`, `skipStroke` and
   *   `relativeTo` (a container to measure relative to).
   * @returns The box as `x`, `y`, `width` and `height`.
   */
  getBoundingBox(
    nodes: Konva.Node[],
    config?:
      | {
          skipTransform?: boolean;
          skipShadow?: boolean;
          skipStroke?: boolean;
          relativeTo?: Konva.Container;
        }
      | undefined
  ): {
    x: number;
    y: number;
    width: number;
    height: number;
  } {
    return getBoundingBox(nodes, config);
  }

  /**
   * Flips an image node. Does nothing if the image node type is not
   * registered.
   *
   * @param node - The image node group.
   * @param options - `axis`: `horizontal` or `vertical`.
   */
  flipImage(
    node: Konva.Group,
    options: { axis: 'horizontal' | 'vertical' }
  ): void {
    const handler = this.getNodeHandler<{
      flipImage: (
        node: Konva.Group,
        options: { axis: 'horizontal' | 'vertical' }
      ) => void;
    }>('image');
    handler?.flipImage(node, options);
  }

  /**
   * Runs several state changes as a single transaction (one undo step, one
   * sync message).
   *
   * @param callback - Function that makes the changes, usually with the `NT`
   *   methods.
   * @param origin - Optional label for the transaction.
   */
  stateTransactional(callback: () => void, origin?: string): void {
    this.stateManager.stateTransactional(callback, origin);
  }

  // ZINDEX MANAGEMENT METHODS PROXIES

  /**
   * Moves a node one position up in the z-order.
   *
   * @param node - The node instance.
   */
  moveUp(node: WeaveElementInstance): void {
    this.zIndexManager.moveUp(node);
  }

  /**
   * Moves a node one position down in the z-order.
   *
   * @param node - The node instance.
   */
  moveDown(node: WeaveElementInstance): void {
    this.zIndexManager.moveDown(node);
  }

  /**
   * Sends nodes to the back of the z-order.
   *
   * @param nodes - A node instance or several.
   */
  sendToBack(nodes: WeaveElementInstance | WeaveElementInstance[]): void {
    this.zIndexManager.sendToBack(nodes);
  }

  /**
   * Brings nodes to the front of the z-order.
   *
   * @param nodes - A node instance or several.
   */
  bringToFront(nodes: WeaveElementInstance | WeaveElementInstance[]): void {
    this.zIndexManager.bringToFront(nodes);
  }

  // GROUP MANAGEMENT METHODS PROXIES

  /**
   * Groups nodes into a single group node.
   *
   * @param nodes - The node states to group.
   */
  group(nodes: WeaveStateElement[]): void {
    this.groupsManager.group(nodes);
  }

  /**
   * Dissolves a group, leaving its nodes in place.
   *
   * @param group - The group node state.
   */
  unGroup(group: WeaveStateElement): void {
    this.groupsManager.unGroup(group);
  }

  // TARGETING MANAGEMENT METHODS PROXIES

  /**
   * Returns the manager that resolves which node is under the pointer or
   * intersects another.
   *
   * @returns The targeting manager.
   */
  getTargetingManager(): WeaveTargetingManager {
    return this.targetingManager;
  }

  /**
   * Resolves a Konva node to the Weave node that represents it, skipping
   * internal containers and layers.
   *
   * @param node - A Konva node.
   * @returns The Weave node instance, or `undefined` if there is none.
   */
  resolveNode(node: Konva.Node): WeaveElementInstance | undefined {
    const resolvedNode = this.targetingManager.resolveNode(node);
    if (resolvedNode) {
      return resolvedNode as WeaveElementInstance;
    }
    return undefined;
  }

  /**
   * Finds the element of the main layer at a point.
   *
   * @param point - Position on the stage. Defaults to the current pointer
   *   position.
   * @returns The intersected node, or `null`.
   */
  pointIntersectsElement(point?: Konva.Vector2d): Konva.Node | null {
    return this.targetingManager.pointIntersectsElement(point);
  }

  /**
   * Finds the container node that a node (or a transformer's selection)
   * intersects.
   *
   * @param node - The node or transformer to test.
   * @param actualLayer - Optional layer or group the node currently belongs
   *   to.
   * @returns The intersected container, or `undefined`.
   */
  nodeIntersectsContainerElement(
    node: Konva.Node | Konva.Transformer,
    actualLayer?: Konva.Layer | Konva.Group
  ): Konva.Node | undefined {
    return this.targetingManager.nodeIntersectsContainerElement(
      node,
      actualLayer
    );
  }

  /**
   * Returns the pointer position and the container under it.
   *
   * @param point - Optional position to use instead of the current pointer
   *   position.
   * @returns The pointer information.
   */
  getMousePointer(point?: Konva.Vector2d): WeaveMousePointInfo {
    return this.targetingManager.getMousePointer(point);
  }

  /**
   * Returns the pointer position relative to a container.
   *
   * @param container - The container node or layer.
   * @returns The pointer position relative to it.
   */
  getMousePointerRelativeToContainer(
    container: Konva.Node | Konva.Layer
  ): WeaveMousePointInfoSimple {
    return this.targetingManager.getMousePointerRelativeToContainer(container);
  }

  /**
   * Selects nodes by id. Does nothing if the nodes selection plugin is not
   * registered.
   *
   * @param nodesIds - Ids of the nodes to select.
   */
  selectNodesByKey(nodesIds: string[]): void {
    const selectionPlugin =
      this.getPlugin<WeaveNodesSelectionPlugin>('nodesSelection');
    if (selectionPlugin) {
      const stage = this.getStage();
      const instanceNodes: WeaveElementInstance[] = nodesIds.map((nodeId) => {
        const nodeInstance = stage.findOne(
          `#${nodeId}`
        ) as WeaveElementInstance;

        return nodeInstance;
      });

      selectionPlugin.setSelectedNodes(instanceNodes);
    }
  }

  /**
   * Resolves the node that is really targeted when the pointer hits a
   * transformer or an internal container: looks through the transformer to
   * the node under the pointer and maps internal containers to the node that
   * owns them.
   *
   * @param nodeTarget - The targeted Konva node.
   * @returns The node that should be selected.
   */
  getRealSelectedNode = (nodeTarget: Konva.Node) => {
    return this.targetingManager.getRealSelectedNode(nodeTarget);
  };

  // CLONING MANAGEMENT METHODS PROXIES

  /**
   * Returns the manager that serializes nodes for cloning.
   *
   * @returns The cloning manager.
   */
  getCloningManager(): WeaveCloningManager {
    return this.cloningManager;
  }

  /**
   * Serializes nodes into a group, as used to clone or copy them.
   *
   * @param instancesToClone - The node instances to serialize.
   * @returns The serialized group.
   */
  nodesToGroupSerialized(instancesToClone: Konva.Node[]): WeaveSerializedGroup {
    return this.cloningManager.nodesToGroupSerialized(instancesToClone);
  }

  /**
   * Adds a copy of a node, in the same container and on top of it, as one undo
   * step. The copy gets new ids (also for its children), is not locked and is
   * selected once it is on the canvas.
   *
   * @param nodeId - Id of the node to copy.
   * @param options - The distance from the original, properties to change on
   *   the copy and whether to select it.
   * @returns The id of the copy, or `undefined` when there is no such node.
   */
  duplicateNode(
    nodeId: string,
    options?: WeaveDuplicateNodeOptions
  ): string | undefined {
    return this.cloningManager.duplicateNode(nodeId, options);
  }

  // FONTS MANAGEMENT METHODS PROXIES

  /**
   * Returns the fonts that have been loaded for the instance.
   *
   * @returns The loaded fonts.
   */
  getFonts(): WeaveFont[] {
    return this.fontsManager.getFonts();
  }

  // EXPORT MANAGEMENT METHODS PROXIES

  /**
   * Converts an image element to a base64 data URL.
   *
   * @param img - The loaded image element.
   * @param mimeType - Output MIME type (for example `image/png`).
   * @returns The base64 data URL.
   * @throws If the image has no content or a canvas context cannot be
   *   created.
   */
  public imageToBase64(img: HTMLImageElement, mimeType: string): string {
    return this.exportManager.imageToBase64(img, mimeType);
  }

  /**
   * Renders nodes server-side. Returns the composite layers and the output
   * size instead of an image; the caller combines them.
   *
   * @param nodes - Ids of the nodes to export.
   * @param boundingNodes - Function that picks the nodes used to compute the
   *   export bounds.
   * @param options - Export options.
   * @returns The composites (buffer plus offset) and the width and height.
   */
  public async exportNodesServerSide(
    nodes: string[],
    boundingNodes: (nodes: Konva.Node[]) => Konva.Node[],
    options: WeaveExportNodesOptions
  ): Promise<{
    composites: { input: Buffer; left: number; top: number }[];
    width: number;
    height: number;
  }> {
    return await this.exportManager.exportNodesServerSide(
      nodes,
      boundingNodes,
      options
    );
  }

  /**
   * Renders a small picture of the board, for example to show it in a list.
   * It does not clone the stage nor block the main thread for long, uses the
   * downscaled bitmaps of the images and does not depend on the zoom or the
   * position of the user. Browser only.
   *
   * @param options - Area in document coordinates (all the content by
   *   default), size limits, format and what to leave out.
   * @returns The picture, its size and the ids of the nodes that are not drawn
   *   as they should be, or `null` when there is nothing to draw.
   */
  public async exportThumbnail(
    options?: WeaveExportThumbnailOptions
  ): Promise<WeaveExportThumbnailResult | null> {
    return await new WeaveThumbnailExporter(this).export(options);
  }

  /**
   * Renders an area of the stage server-side. Returns the composite layers
   * and the output size instead of an image.
   *
   * @param area - The area to export (`x`, `y`, `width`, `height`).
   * @param options - Export options.
   * @returns The composites (buffer plus offset) and the width and height.
   */
  public async exportAreaServerSide(
    area: { x: number; y: number; width: number; height: number },
    options: WeaveExportNodesOptions
  ): Promise<{
    composites: { input: Buffer; left: number; top: number }[];
    width: number;
    height: number;
  }> {
    return await this.exportManager.exportAreaServerSide(area, options);
  }

  /**
   * Exports nodes as an image, blob, canvas or data URL.
   *
   * @param nodes - The node instances to export.
   * @param boundingNodes - Function that picks the nodes used to compute the
   *   export bounds.
   * @param options - Export options.
   * @param returnFormat - Output format. Defaults to an image element.
   * @returns The exported image, blob, canvas or data URL string.
   */
  public async exportNodes(
    nodes: WeaveElementInstance[],
    boundingNodes: (nodes: Konva.Node[]) => Konva.Node[],
    options: WeaveExportNodesOptions,
    returnFormat: WeaveExportReturnFormat = WEAVE_EXPORT_RETURN_FORMAT.IMAGE
  ): Promise<HTMLImageElement | Blob | HTMLCanvasElement | string> {
    switch (returnFormat) {
      case WEAVE_EXPORT_RETURN_FORMAT.BLOB: {
        return await this.exportManager.exportNodesAsBlob(
          nodes,
          boundingNodes,
          options
        );
      }

      case WEAVE_EXPORT_RETURN_FORMAT.CANVAS: {
        return await this.exportManager.exportNodesAsCanvas(
          nodes,
          boundingNodes,
          options
        );
      }

      case WEAVE_EXPORT_RETURN_FORMAT.DATA_URL: {
        const blob = await this.exportManager.exportNodesAsBlob(
          nodes,
          boundingNodes,
          options
        );
        return await this.exportManager.blobToDataURL(blob);
      }

      case WEAVE_EXPORT_RETURN_FORMAT.IMAGE: {
        return await this.exportManager.exportNodesAsImage(
          nodes,
          boundingNodes,
          options
        );
      }
    }
  }

  /**
   * Exports an area of the stage as an image, blob, canvas or data URL.
   *
   * @param area - The area to export (`x`, `y`, `width`, `height`).
   * @param options - Export options.
   * @param returnFormat - Output format. Defaults to an image element.
   * @returns The exported image, blob, canvas or data URL string.
   */
  public async exportArea(
    area: { x: number; y: number; width: number; height: number },
    options: WeaveExportNodesOptions,
    returnFormat: WeaveExportReturnFormat = WEAVE_EXPORT_RETURN_FORMAT.IMAGE
  ): Promise<HTMLImageElement | Blob | HTMLCanvasElement | string> {
    switch (returnFormat) {
      case WEAVE_EXPORT_RETURN_FORMAT.BLOB: {
        return await this.exportManager.exportAreaAsBlob(area, options);
      }

      case WEAVE_EXPORT_RETURN_FORMAT.CANVAS: {
        return await this.exportManager.exportAreaAsCanvas(area, options);
      }

      case WEAVE_EXPORT_RETURN_FORMAT.DATA_URL: {
        const blob = await this.exportManager.exportAreaAsBlob(area, options);
        return await this.exportManager.blobToDataURL(blob);
      }

      case WEAVE_EXPORT_RETURN_FORMAT.IMAGE: {
        return await this.exportManager.exportAreaAsImage(area, options);
      }
    }
  }

  /**
   * Computes the bounding box used to export a set of nodes.
   *
   * @param nodesIds - Ids of the nodes.
   * @returns The box as `x`, `y`, `width` and `height`.
   */
  public getExportBoundingBox(nodesIds: string[]): {
    x: number;
    y: number;
    width: number;
    height: number;
  } {
    const nodes = [];
    for (const nodeId of nodesIds) {
      const nodeInstance = this.getStage().findOne(`#${nodeId}`);
      if (nodeInstance) {
        nodes.push(nodeInstance);
      }
    }
    return getExportBoundingBox(nodes);
  }

  // LOCK / UNLOCK METHODS

  /**
   * Tells whether every given node is locked. Nodes without a registered
   * handler are ignored.
   *
   * @param nodes - The node instances.
   * @returns `true` if all are locked.
   */
  public allNodesLocked(nodes: Konva.Node[]): boolean {
    let allNodesLocked = true;

    for (const node of nodes) {
      const nodeHandler = this.getNodeHandler<WeaveNode>(
        node.getAttrs().nodeType
      );

      if (!nodeHandler) {
        continue;
      }

      allNodesLocked = allNodesLocked && nodeHandler.isLocked(node);
    }

    return allNodesLocked;
  }

  /**
   * Tells whether every given node is unlocked. Nodes without a registered
   * handler are ignored.
   *
   * @param nodes - The node instances.
   * @returns `true` if none is locked.
   */
  public allNodesUnlocked(nodes: Konva.Node[]): boolean {
    let allNodesUnlocked = true;

    for (const node of nodes) {
      const nodeHandler = this.getNodeHandler<WeaveNode>(
        node.getAttrs().nodeType
      );

      if (!nodeHandler) {
        continue;
      }

      allNodesUnlocked = allNodesUnlocked && !nodeHandler.isLocked(node);
    }

    return allNodesUnlocked;
  }

  /**
   * Locks a node so it cannot be moved or edited. Does nothing if its type
   * has no handler.
   *
   * @param node - The node instance.
   */
  public lockNode(node: Konva.Node): void {
    const nodeHandler = this.getNodeHandler<WeaveNode>(
      node.getAttrs().nodeType
    );

    if (!nodeHandler) {
      return;
    }

    nodeHandler.lock(node);
  }

  /**
   * Locks several nodes.
   *
   * @param nodes - The node instances.
   */
  public lockNodes(nodes: Konva.Node[]): void {
    for (const node of nodes) {
      const nodeHandler = this.getNodeHandler<WeaveNode>(
        node.getAttrs().nodeType
      );

      if (!nodeHandler) {
        continue;
      }

      nodeHandler.lock(node);
    }
  }

  /**
   * Unlocks a node. Does nothing if its type has no handler.
   *
   * @param node - The node instance.
   */
  public unlockNode(node: Konva.Node): void {
    const nodeHandler = this.getNodeHandler<WeaveNode>(
      node.getAttrs().nodeType
    );

    if (!nodeHandler) {
      return;
    }

    nodeHandler.unlock(node);
  }

  /**
   * Unlocks several nodes.
   *
   * @param nodes - The node instances.
   */
  public unlockNodes(nodes: Konva.Node[]): void {
    for (const node of nodes) {
      const nodeHandler = this.getNodeHandler<WeaveNode>(
        node.getAttrs().nodeType
      );

      if (!nodeHandler) {
        continue;
      }

      nodeHandler.unlock(node);
    }
  }

  // SHOW / HIDE METHODS

  /**
   * Tells whether every given node is visible. Nodes without a registered
   * handler are ignored.
   *
   * @param nodes - The node instances.
   * @returns `true` if all are visible.
   */
  public allNodesVisible(nodes: Konva.Node[]): boolean {
    let allNodesVisible = true;

    for (const node of nodes) {
      const nodeHandler = this.getNodeHandler<WeaveNode>(
        node.getAttrs().nodeType
      );

      if (!nodeHandler) {
        continue;
      }

      allNodesVisible = allNodesVisible && nodeHandler.isVisible(node);
    }

    return allNodesVisible;
  }

  /**
   * Tells whether every given node is hidden. Nodes without a registered
   * handler are ignored.
   *
   * @param nodes - The node instances.
   * @returns `true` if all are hidden.
   */
  public allNodesHidden(nodes: Konva.Node[]): boolean {
    let allNodesHidden = true;

    for (const node of nodes) {
      const nodeHandler = this.getNodeHandler<WeaveNode>(
        node.getAttrs().nodeType
      );

      if (!nodeHandler) {
        continue;
      }

      allNodesHidden = allNodesHidden && !nodeHandler.isVisible(node);
    }

    return allNodesHidden;
  }

  /**
   * Hides a node. Does nothing if its type has no handler.
   *
   * @param node - The node instance.
   */
  public hideNode(node: Konva.Node): void {
    const nodeHandler = this.getNodeHandler<WeaveNode>(
      node.getAttrs().nodeType
    );

    if (!nodeHandler) {
      return;
    }

    nodeHandler.hide(node);
  }

  /**
   * Hides several nodes.
   *
   * @param nodes - The node instances.
   */
  public hideNodes(nodes: Konva.Node[]): void {
    for (const node of nodes) {
      const nodeHandler = this.getNodeHandler<WeaveNode>(
        node.getAttrs().nodeType
      );

      if (!nodeHandler) {
        continue;
      }

      nodeHandler.hide(node);
    }
  }

  /**
   * Shows a node. Does nothing if its type has no handler.
   *
   * @param node - The node instance.
   */
  public showNode(node: Konva.Node): void {
    const nodeHandler = this.getNodeHandler<WeaveNode>(
      node.getAttrs().nodeType
    );

    if (!nodeHandler) {
      return;
    }

    nodeHandler.show(node);
  }

  /**
   * Shows several nodes.
   *
   * @param nodes - The node instances.
   */
  public showNodes(nodes: Konva.Node[]): void {
    for (const node of nodes) {
      const nodeHandler = this.getNodeHandler<WeaveNode>(
        node.getAttrs().nodeType
      );

      if (!nodeHandler) {
        continue;
      }

      nodeHandler.show(node);
    }
  }

  // ASYNC ELEMENTS METHODS
  /**
   * Scans a state for nodes that load asynchronously (such as images) so the
   * instance can tell when all of them have loaded. Emits
   * `onAsyncElementsIdle`, and `onAsyncElementsLoaded` when there is nothing
   * to wait for.
   *
   * @param elements - The state to scan.
   */
  public checkForAsyncElements(elements?: WeaveState): void {
    this.asyncManager.checkForAsyncElements(elements);
  }

  /**
   * Tells whether every registered asynchronous element has finished loading.
   *
   * @returns `true` if all are loaded.
   */
  public asyncElementsLoaded(): boolean {
    return this.asyncManager.asyncElementsLoaded();
  }

  /**
   * Marks an element as loading.
   *
   * @param nodeId - Id of the element.
   * @param type - Node type of the element.
   */
  public loadAsyncElement(nodeId: string, type: string): void {
    this.asyncManager.loadAsyncElement(nodeId, type);
  }

  /**
   * Marks an element as loaded.
   *
   * @param nodeId - Id of the element.
   * @param type - Node type of the element.
   */
  public resolveAsyncElement(nodeId: string, type: string): void {
    this.asyncManager.resolveAsyncElement(nodeId, type);
  }

  /**
   * Tells whether the instance runs outside a browser (no `window`).
   *
   * @returns `true` when running server-side.
   */
  public isServerSide(): boolean {
    return globalThis._weave_isServerSide === true;
  }

  // HOOKS MANAGEMENT METHODS

  /**
   * Registers a hook. A hook already registered under the same name is kept.
   *
   * @param hookName - Name in the form `phaseName:instanceName`.
   * @param hook - Function run when the phase executes.
   */
  registerHook<T>(hookName: string, hook: (params: T) => void): void {
    this.hooksManager.registerHook<T>(hookName, hook);
  }

  /**
   * Runs every hook whose name starts with `phaseName:`, calling `execution`
   * with each hook function.
   *
   * @param phaseName - The phase to run.
   * @param execution - Callback that receives each hook function and decides
   *   how to call it.
   */
  runPhaseHooks<T>(
    phaseName: string,
    execution: (hook: (params: T) => void) => void
  ): void {
    this.hooksManager.runPhaseHooks<T>(phaseName, execution);
  }

  /**
   * Returns a registered hook.
   *
   * @param hookName - Name in the form `phaseName:instanceName`.
   * @returns The hook cast to `T`, or `undefined` if not registered.
   */
  getHook<T>(hookName: string): T | undefined {
    return this.hooksManager.getHook<T>(hookName);
  }

  /**
   * Removes a registered hook. Does nothing if it is not registered.
   *
   * @param hookName - Name in the form `phaseName:instanceName`.
   */
  unregisterHook(hookName: string): void {
    this.hooksManager.unregisterHook(hookName);
  }

  // MUTEX MANAGEMENT METHODS

  /**
   * Runs a function while holding a mutex lock on nodes: sets the lock before
   * and releases it after.
   *
   * @param lock - `nodeIds` to lock and the `operation` name.
   * @param action - Function to run while the lock is held.
   * @returns A promise that resolves when the action has finished and the
   *   lock is released.
   */
  async acquireMutexLock(
    { nodeIds, operation }: { nodeIds: string[]; operation: string },
    action: () => void | Promise<void>
  ): Promise<void> {
    return await this.mutexManager.acquireMutexLock(
      { nodeIds, operation },
      action
    );
  }

  /**
   * Locks nodes for a named operation on behalf of the current user until
   * released. This lock is one per user; use {@link Weave.lockNodes} to hold
   * several.
   *
   * @param lock - `nodeIds` to lock, the `operation` name and optional
   *   `metadata`.
   * @returns `true` if the lock was acquired, `false` otherwise.
   */
  setMutexLock<T>({
    nodeIds,
    operation,
    metadata,
  }: {
    nodeIds: string[];
    operation: string;
    metadata?: T;
  }): boolean {
    return this.mutexManager.setMutexLock<T>({
      nodeIds,
      operation,
      metadata,
    });
  }

  /**
   * Releases the lock taken with {@link Weave.setMutexLock}, if any. Locks
   * from {@link Weave.lockNodes} stay.
   */
  releaseMutexLock(): void {
    this.mutexManager.releaseMutexLock();
  }

  /**
   * Locks nodes until the returned handle is released. A user can hold any
   * number of these locks.
   *
   * @param nodeIds - Ids of the nodes to lock.
   * @param options - The `operation` name and optional `metadata`.
   * @returns The handle, or `null` when any of the nodes is already locked, in
   *   which case none is locked.
   */
  acquireNodesLock<T>(
    nodeIds: string[],
    options: { operation: string; metadata?: T }
  ): WeaveNodesLock | null {
    return this.mutexManager.acquireNodesLock<T>(nodeIds, options);
  }

  /**
   * Marks nodes as busy until the returned handle is released: nobody, their
   * owner included, can select, move, resize, edit or delete them from the
   * canvas. Changes through the API still apply. A crop or drag of the current
   * user on those nodes ends.
   *
   * @param nodeIds - Ids of the nodes.
   * @param options - The `operation` name, optional `metadata` and
   *   `keepSelected` to keep them selected, without transformer handles.
   * @returns The handle, or `null` when any of the nodes is already locked, in
   *   which case none is marked.
   */
  setNodesBusy<T>(
    nodeIds: string[],
    options: { operation: string; metadata?: T; keepSelected?: boolean }
  ): WeaveNodesLock | null {
    endInteractions(this, nodeIds);

    return this.mutexManager.setNodesBusy<T>(nodeIds, options);
  }

  /**
   * Tells whether a node, or a container of it, is busy for any user.
   *
   * @param nodeId - Id of the node.
   */
  isNodeBusy(nodeId: string): boolean {
    const node = this.getStage().findOne(`#${nodeId}`);

    return node ? isBusy(this, node) : this.getBusyNodeIds().includes(nodeId);
  }

  /** Returns the ids of the nodes marked as busy by any user. */
  getBusyNodeIds(): string[] {
    return this.mutexManager.getBusyNodeIds();
  }

  /**
   * Returns the details of a user's mutex lock.
   *
   * @param lockId - The lock id (the user id).
   * @returns The lock details, or `undefined` if it does not exist.
   */
  getLockDetails<T>(lockId: string): WeaveUserMutexLock<T> | undefined {
    return this.mutexManager.getUserMutexLock<T>(lockId);
  }

  /**
   * Returns the mutex lock affecting a node.
   *
   * @param nodeId - Id of the node.
   * @returns The lock details, or `undefined` if the node is not locked.
   */
  getNodeMutexLock<T>(nodeId: string): WeaveNodeMutexLock<T> | undefined {
    return this.mutexManager.getNodeMutexLock<T>(nodeId);
  }

  // USERS MANAGEMENT METHODS
  /**
   * Returns the users currently connected to the room.
   *
   * @returns The connected users.
   */
  getUsers(): WeaveUser[] {
    return this.usersManager.getUsers();
  }

  // DRAG AND DROP MANAGEMENT METHODS

  /**
   * Returns the id of the drag in progress.
   *
   * @returns The id, or `null` if no drag is in progress.
   */
  getDragStartedId(): string | null {
    return this.dragAndDropManager.getDragStartedId();
  }

  /**
   * Tells whether a drag is in progress.
   *
   * @returns `true` if a drag has started.
   */
  isDragStarted(): boolean {
    return this.dragAndDropManager.isDragStarted();
  }

  /**
   * Marks the start of a drag and clears any stored drag properties.
   *
   * @param id - Identifier of the drag.
   * @throws If a drag is already in progress.
   */
  startDrag(id: string): void {
    this.dragAndDropManager.startDrag(id);
  }

  /**
   * Marks the end of a drag.
   *
   * @param id - Identifier the drag was started with.
   * @throws If a drag was started with a different id.
   */
  endDrag(id: string): void {
    this.dragAndDropManager.endDrag(id);
  }

  /**
   * Stores data associated with the drag in progress.
   *
   * @param properties - Data to keep.
   * @throws If no drag has been started.
   */
  setDragProperties<T>(properties: T): void {
    this.dragAndDropManager.setDragProperties<T>(properties);
  }

  /**
   * Returns the data stored for the drag in progress.
   *
   * @returns The stored data, or `null`.
   */
  getDragProperties<T>(): T | null {
    return this.dragAndDropManager.getDragProperties();
  }

  // EVENTS CONTROLLER METHODS

  /**
   * Returns the abort controller whose signal ends the DOM listeners
   * registered by the instance's editors.
   *
   * @returns The controller.
   * @throws If the instance has not been started.
   */
  getEventsController(): AbortController {
    if (!this.eventsController) {
      throw new Error('Events controller not initialized');
    }

    return this.eventsController;
  }

  // HOOKS

  /**
   * Returns the Hookable instance used for lifecycle hooks (for example
   * `weave:onRemoveNode`).
   *
   * @returns The hooks.
   */
  getHooks(): Hookable {
    return this.hooks;
  }

  // METADATA METHODS

  /**
   * Returns the room metadata stored in the shared document.
   *
   * @returns The metadata cast to `T`.
   */
  getMetadata<T extends AllowedObject>(): T {
    return this.getStore().getDocument().getMap('weaveMetadata').toJSON() as T;
  }

  /**
   * Saves room metadata into the shared document in a transaction.
   *
   * @param metadata - The metadata to save.
   */
  saveMetadata<T extends AllowedObject>(metadata: T): void {
    this.stateTransactional(() => {
      this.stateManager.syncMetadata(metadata);
    });
  }
}
