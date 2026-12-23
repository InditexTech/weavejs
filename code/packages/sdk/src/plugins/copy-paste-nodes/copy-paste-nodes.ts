// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { WeavePlugin } from '@/plugins/plugin';
import { v4 as uuidv4 } from 'uuid';
import {
  type NodeSerializable,
  type WeaveElementInstance,
  type WeaveStateElement,
} from '@inditextech/weave-types';
import {
  COPY_PASTE_NODES_PLUGIN_STATE,
  WEAVE_COPY_PASTE_CONFIG_DEFAULT,
  WEAVE_COPY_PASTE_ERROR_CAUSES,
  WEAVE_COPY_PASTE_NODES_KEY,
  WEAVE_COPY_PASTE_PASTE_CATCHER_ID,
  WEAVE_COPY_PASTE_PASTE_MODES,
} from './constants';
import { WeaveNodesSelectionPlugin } from '../nodes-selection/nodes-selection';
import {
  buildClipboardItems,
  parseWeavePayload,
  readNativeClipboard,
  toClipboardError,
  type NativeClipboardContent,
} from './clipboard';
import {
  type WeaveCopyPastePasteMode,
  type WeaveCopyPasteNodesPluginOnCopyEvent,
  type WeaveCopyPasteNodesPluginOnPasteEvent,
  type WeaveCopyPasteNodesPluginOnPasteExternalEvent,
  type WeaveCopyPasteNodesPluginState,
  type WeavePasteModel,
  type WeaveToPasteNode,
  type WeaveCopyPasteNodesPluginParams,
  type WeaveCopyPasteNodesPluginConfig,
  type WeaveCopyPasteNodesPluginPasteOptions,
} from './types';
import type { WeaveNode } from '@/nodes/node';
import {
  containerOverCursor,
  getBoundingBox,
  getTopmostShadowHost,
  isInShadowDOM,
  mergeExceptArrays,
} from '@/utils/utils';
import type { WeaveStageGridPlugin } from '../stage-grid/stage-grid';
import type Konva from 'konva';
import type { Weave } from '@/weave';
import { FIT_TO_SELECTION_TOOL_ACTION_NAME } from '@/actions/fit-to-selection-tool/constants';
import { SELECTION_TOOL_ACTION_NAME } from '@/actions/selection-tool/constants';
import type { WeaveFitToSelectionToolActionParams } from '@/actions/fit-to-selection-tool/types';

export class WeaveCopyPasteNodesPlugin extends WeavePlugin {
  protected state!: WeaveCopyPasteNodesPluginState;
  private readonly config: WeaveCopyPasteNodesPluginConfig;
  private readonly getImageBase64!: (
    instance: Weave,
    nodes: Konva.Node[]
  ) => Promise<string>;
  private lastInternalPasteSnapshot!: string;
  private actualInternalPaddingX!: number;
  private actualInternalPaddingY!: number;
  private toPaste: WeavePasteModel | undefined;
  getLayerName: undefined;
  initLayer: undefined;
  onRender: undefined;

  constructor(params: WeaveCopyPasteNodesPluginParams) {
    super();

    this.getImageBase64 = params.getImageBase64;
    this.config = mergeExceptArrays(
      WEAVE_COPY_PASTE_CONFIG_DEFAULT,
      params?.config
    );

    this.initialize();
  }

  initialize(): void {
    this.actualInternalPaddingX = 0;
    this.actualInternalPaddingY = 0;
    this.lastInternalPasteSnapshot = '';
    this.state = COPY_PASTE_NODES_PLUGIN_STATE.IDLE;
  }

  getName(): string {
    return WEAVE_COPY_PASTE_NODES_KEY;
  }

  onInit(): void {
    this.initEvents();
  }

  private writeClipboardImage(base64Data: string) {
    return new Promise<void>((resolve, reject) => {
      setTimeout(async () => {
        if (navigator.clipboard === undefined) {
          return reject(new Error('Clipboard API not supported'));
        }

        const res = await fetch(base64Data);
        const imageBlob = await res.blob();
        const item = new ClipboardItem({
          [imageBlob.type]: imageBlob,
        });

        navigator.clipboard
          .write([item])
          .then(() => {
            resolve();
          })
          .catch((error) => {
            reject(error);
          });
      });
    });
  }

  private writeClipboardData(data: string) {
    return new Promise<void>((resolve, reject) => {
      setTimeout(async () => {
        if (navigator.clipboard === undefined) {
          return reject(new Error('Clipboard API not supported'));
        }

        const textBlob = new Blob([data], { type: 'text/plain' });
        const item = new ClipboardItem({
          [textBlob.type]: textBlob,
        });

        navigator.clipboard
          .write([item])
          .then(() => {
            resolve();
          })
          .catch((error) => {
            reject(error);
          });
      });
    });
  }

  private existsPasteCatcher() {
    return document.getElementById(WEAVE_COPY_PASTE_PASTE_CATCHER_ID) !== null;
  }

  private createPasteCatcher() {
    const stage = this.instance.getStage();

    if (!this.existsPasteCatcher()) {
      const catcher = document.createElement('div');
      catcher.id = WEAVE_COPY_PASTE_PASTE_CATCHER_ID;
      catcher.contentEditable = 'true';
      catcher.style.position = 'absolute';
      catcher.style.top = '-1px';
      catcher.style.left = '-1px';
      catcher.style.width = '1px';
      catcher.style.height = '1px';
      catcher.style.zIndex = '-1';
      catcher.style.outline = 'none';
      catcher.style.opacity = '0';
      catcher.onpaste = () => false;
      catcher.oncontextmenu = () => false;
      catcher.tabIndex = 0;

      const stageContainer = stage.container();
      if (stageContainer?.parentNode) {
        stageContainer.parentNode.appendChild(catcher);
      }
    }
  }

  private getCatcherElement(): HTMLElement | null {
    const stage = this.instance.getStage();
    let catcher = document.getElementById(WEAVE_COPY_PASTE_PASTE_CATCHER_ID);
    if (isInShadowDOM(stage.container())) {
      const shadowHost = getTopmostShadowHost(stage.container());
      if (shadowHost) {
        catcher = shadowHost.querySelector(
          `#${WEAVE_COPY_PASTE_PASTE_CATCHER_ID}`
        );
      }
    }
    return catcher;
  }

  private focusPasteCatcher() {
    const catcher = this.getCatcherElement();
    catcher?.focus();
  }

  private checkIfInternalElementsAreNew(newData: string) {
    if (!this.config.paddingOnPaste.enabled) {
      return false;
    }

    if (this.lastInternalPasteSnapshot !== newData) {
      this.lastInternalPasteSnapshot = newData;
      return true;
    }

    return false;
  }

  private updateInternalPastePadding() {
    if (this.config.paddingOnPaste.enabled) {
      this.actualInternalPaddingX =
        this.actualInternalPaddingX + this.config.paddingOnPaste.paddingX;
      this.actualInternalPaddingY =
        this.actualInternalPaddingY + this.config.paddingOnPaste.paddingY;
    }
  }

  private focusStage() {
    this.instance.getStage().container().focus();
  }

  private prepareCatcherForCopy() {
    const catcher = this.getCatcherElement();
    if (!catcher) {
      return;
    }

    catcher.textContent = '\u00a0';
    catcher.focus();

    const selection = window.getSelection();
    if (selection) {
      const range = document.createRange();
      range.selectNodeContents(catcher);
      selection.removeAllRanges();
      selection.addRange(range);
    }
  }

  private handleKeyboardCopy(e: ClipboardEvent) {
    e.preventDefault();

    try {
      if (!this.enabled) {
        return;
      }

      const selectedNodes = this.getNodesSelectionPlugin()?.getSelectedNodes();
      if (!selectedNodes || selectedNodes.length === 0) {
        return;
      }

      this.instance.emitEvent<undefined>('onPrepareCopy');

      const stage = this.instance.getStage();
      stage.container().style.cursor = 'default';
      this.setState(COPY_PASTE_NODES_PLUGIN_STATE.IDLE);

      if (!e.clipboardData) {
        throw new Error('Clipboard data not available');
      }

      e.clipboardData.setData(
        'text/plain',
        JSON.stringify(this.buildCopyPayload(selectedNodes))
      );

      void this.finishHandleCopy();
    } catch (ex) {
      this.instance.emitEvent<WeaveCopyPasteNodesPluginOnCopyEvent>('onCopy', {
        error: ex as Error,
      });
    } finally {
      this.focusStage();
    }
  }

  private handleKeyboardPaste(e: ClipboardEvent) {
    e.preventDefault();

    try {
      if (!this.enabled) {
        return;
      }

      const content = readNativeClipboard(e.clipboardData);

      if (this.isWeaveData(content.text)) {
        this.handlePaste();
        return;
      }

      if (!content.text && !content.html && content.files.length === 0) {
        return;
      }

      this.sendExternalPasteEvent(content);
    } catch (ex) {
      this.instance.emitEvent<WeaveCopyPasteNodesPluginOnPasteEvent>(
        'onPaste',
        { error: ex as Error }
      );
    } finally {
      this.focusStage();
    }
  }

  initEvents(): void {
    const stage = this.instance.getStage();

    this.createPasteCatcher();

    const catcher = this.getCatcherElement();

    window.addEventListener(
      'keydown',
      (e) => {
        if (!stage.isFocused() || !(e.ctrlKey || e.metaKey)) {
          return;
        }

        if (!this.enabled) {
          return;
        }

        if (e.code === 'KeyC') {
          this.prepareCatcherForCopy();
          return;
        }
        if (e.code === 'KeyV') {
          this.focusPasteCatcher();
        }
      },
      { signal: this.instance.getEventsController().signal }
    );

    if (catcher) {
      catcher.addEventListener('copy', (e) => this.handleKeyboardCopy(e), {
        signal: this.instance.getEventsController().signal,
      });
      catcher.addEventListener('paste', (e) => this.handleKeyboardPaste(e), {
        signal: this.instance.getEventsController().signal,
      });
    }
  }

  private sendExternalPasteEvent(content: NativeClipboardContent) {
    const stage = this.instance.getStage();

    // is external data, handle it on app...
    const container = stage.container();
    const scale = stage.scale();
    const position = stage.position();

    const width = container.clientWidth;
    const height = container.clientHeight;

    const centerX = (width / 2 - position.x) / scale.x;
    const centerY = (height / 2 - position.y) / scale.y;

    const pastePosition: Konva.Vector2d = {
      x: centerX,
      y: centerY,
    };

    this.instance.emitEvent<WeaveCopyPasteNodesPluginOnPasteExternalEvent>(
      'onPasteExternal',
      {
        positionCalculated: true,
        position: pastePosition,
        text: content.text || undefined,
        files: content.files,
        items: buildClipboardItems(content),
      }
    );
  }

  private isWeaveData(text: string): boolean {
    const payload = parseWeavePayload(text);
    if (payload) {
      this.toPaste = payload;
      return true;
    }
    return false;
  }

  private mapToPasteNodes() {
    const nodesSelectionPlugin = this.getNodesSelectionPlugin();
    const selectedNodes = nodesSelectionPlugin?.getSelectedNodes();

    return (selectedNodes ?? []).map((node) => ({
      konvaNode: node,
      node: node.getAttrs() as NodeSerializable,
    }));
  }

  private setState(state: WeaveCopyPasteNodesPluginState) {
    this.state = state;
  }

  private recursivelyUpdateKeys(nodes: WeaveStateElement[]) {
    for (const child of nodes) {
      const newNodeId = uuidv4();
      child.key = newNodeId;
      child.props.id = newNodeId;
      if (child.props.children) {
        this.recursivelyUpdateKeys(child.props.children);
      }
    }
  }

  private handlePaste(
    position?: Konva.Vector2d,
    relativePosition?: Konva.Vector2d,
    options?: WeaveCopyPasteNodesPluginPasteOptions
  ) {
    const fitOnPaste = options?.fit ?? this.config.fitOnPaste;

    this.instance.stateTransactional(() => {
      const stage = this.instance.getStage();

      if (!this.toPaste) {
        return;
      }

      const nodesToSelect: string[] = [];

      const newElements = this.checkIfInternalElementsAreNew(
        JSON.stringify(this.toPaste)
      );

      if (this.config.paddingOnPaste.enabled && newElements) {
        this.actualInternalPaddingX = 0;
        this.actualInternalPaddingY = 0;
      }

      if (!position) {
        this.updateInternalPastePadding();
      }

      const nodesToAddCount = Object.keys(this.toPaste.weave).length;
      let nodesAddedCount = 0;
      const handleOnNodeAdded = (node: Konva.Node) => {
        if (nodesToSelect.includes(node.getAttrs().id ?? '')) {
          nodesAddedCount = nodesAddedCount + 1;
        }

        if (nodesAddedCount >= nodesToAddCount) {
          const realNodes = [];

          for (const id of nodesToSelect) {
            const realNode = this.instance.getStage().findOne(`#${id}`);
            if (realNode) {
              realNodes.push(realNode);
            }
          }

          const nodesSelectionPlugin = this.getNodesSelectionPlugin();
          nodesSelectionPlugin?.setSelectedNodes(realNodes);

          if (fitOnPaste) {
            this.instance?.triggerAction<
              WeaveFitToSelectionToolActionParams,
              void
            >(FIT_TO_SELECTION_TOOL_ACTION_NAME, {
              previousAction: SELECTION_TOOL_ACTION_NAME,
              smartZoom: true,
              onlyIfNeeded: !!position,
            });
          }

          this.instance.emitEvent<WeaveCopyPasteNodesPluginOnPasteEvent>(
            'onPaste',
            {
              error: undefined,
              pastedNodes: realNodes.map((n) => n.getAttrs().id ?? ''),
            }
          );

          this.instance.removeEventListener(
            'onNodeRenderedAdded',
            handleOnNodeAdded
          );

          this.toPaste = undefined;

          this.cancel();
        }
      };

      this.instance.addEventListener('onNodeRenderedAdded', handleOnNodeAdded);

      const nodesToPaste: { node: WeaveStateElement; containerId: string }[] =
        [];

      for (const element of Object.keys(this.toPaste.weave)) {
        const node = this.toPaste.weave[element].element;
        const posRelativeToSelection =
          this.toPaste.weave[element].posRelativeToSelection;
        let containerId: string | undefined =
          this.toPaste.weave[element]?.containerId;

        const nodeHandler = this.instance.getNodeHandler<WeaveNode>(
          node.props.nodeType ?? ''
        );

        if (!nodeHandler) {
          continue;
        }

        if (node.props.children) {
          this.recursivelyUpdateKeys(node.props.children);
        }

        const newNodeId = uuidv4();
        delete node.props.containerId;
        node.key = newNodeId;
        node.props.id = newNodeId;

        if (position) {
          const container = containerOverCursor(
            this.instance,
            [],
            relativePosition
          );

          let localPos = position;

          if (!container) {
            containerId = this.instance.getMainLayer()?.getAttrs().id ?? '';

            const scale = stage.scaleX(); // assume uniform scale
            const stagePos = stage.position(); // stage position (pan)

            localPos = {
              x: (localPos.x - stagePos.x) / scale,
              y: (localPos.y - stagePos.y) / scale,
            };
          }
          if (container && container.getAttrs().nodeType === 'frame') {
            containerId = container.getAttrs().id ?? '';

            localPos = container
              .getAbsoluteTransform()
              .copy()
              .invert()
              .point(position);
          }

          const realOffset = nodeHandler.realOffset(node);

          node.props.x = localPos.x + realOffset.x + posRelativeToSelection.x;
          node.props.y = localPos.y + realOffset.y + posRelativeToSelection.y;
        }
        if (!position) {
          node.props.x =
            node.props.x +
            (this.config.paddingOnPaste.enabled
              ? this.actualInternalPaddingX
              : 0);
          node.props.y =
            node.props.y +
            (this.config.paddingOnPaste.enabled
              ? this.actualInternalPaddingY
              : 0);
        }

        let containerNode = this.instance.getStage().findOne(`#${containerId}`);
        if (!containerNode) {
          containerId = this.instance.getMainLayer()?.getAttrs().id ?? '';
          containerNode = this.instance.getMainLayer();
        }

        const canPasteNodeOntoTarget = this.config.canPasteOnto(
          node,
          containerNode as Konva.Container
        );

        if (!canPasteNodeOntoTarget) {
          throw new Error(
            `Cannot paste node ${node.key} onto target container: ${containerId}`,
            {
              cause: WEAVE_COPY_PASTE_ERROR_CAUSES.INVALID_PASTE_TARGET,
            }
          );
        }

        if (containerId && canPasteNodeOntoTarget) {
          nodesToSelect.push(newNodeId);
          nodesToPaste.push({ node, containerId });
        }

        this.getStageGridPlugin()?.onRender();
      }

      for (const elementToPaste of nodesToPaste) {
        const { node, containerId } = elementToPaste;
        this.instance.addNodeNT(node, containerId);
        this.getStageGridPlugin()?.onRender();
      }
    });
  }

  private async finishHandleCopy() {
    this.actualInternalPaddingX = 0;
    this.actualInternalPaddingY = 0;
    this.lastInternalPasteSnapshot = '';

    this.instance.emitEvent<WeaveCopyPasteNodesPluginOnCopyEvent>('onCopy');
  }

  private async handleCopyAsImage(selectedNodes: Konva.Node[]) {
    try {
      const imageBase64Data = await this.getImageBase64(
        this.instance,
        selectedNodes
      );
      await this.writeClipboardImage(imageBase64Data);
      void this.finishHandleCopy();
    } catch (ex) {
      this.instance.emitEvent<WeaveCopyPasteNodesPluginOnCopyEvent>('onCopy', {
        error: toClipboardError(ex),
      });
    }
  }

  private buildCopyPayload(selectedNodes: Konva.Node[]): WeavePasteModel {
    const stage = this.instance.getStage();

    const box = getBoundingBox(selectedNodes, {
      relativeTo: stage,
    });

    const copyClipboard: WeavePasteModel = {
      weaveInstanceId: this.instance.getId(),
      weave: {},
      weaveMinPoint: { x: 0, y: 0 },
    };

    const selectedNodesSortedByZIndexAsc = [...selectedNodes].sort((a, b) => {
      const aZ = a.getZIndex() ?? 0;
      const bZ = b.getZIndex() ?? 0;

      return aZ - bZ;
    });

    for (const node of selectedNodesSortedByZIndexAsc) {
      const nodeHandler = this.instance.getNodeHandler<WeaveNode>(
        node.getAttrs().nodeType
      );

      if (!nodeHandler) {
        continue;
      }

      const parentNode = node.getParent();
      let parentId = parentNode?.getAttrs().id;
      if (parentNode?.getAttrs().nodeId) {
        const realParent = this.instance
          .getStage()
          .findOne(`#${parentNode.getAttrs().nodeId}`);
        if (realParent) {
          parentId = realParent.getAttrs().id;
        }
      }

      if (!parentId) {
        continue;
      }

      const serializedNode = nodeHandler.serialize(
        node as WeaveElementInstance
      );
      const nodeBox = node.getClientRect({ relativeTo: stage });

      copyClipboard.weave[serializedNode.key ?? ''] = {
        element: serializedNode,
        posRelativeToSelection: {
          x: nodeBox.x - (box?.x ?? 0),
          y: nodeBox.y - (box?.y ?? 0),
        },
        containerId: parentId,
      };
    }

    return copyClipboard;
  }

  private async handleCopyAsWeaveData(selectedNodes: Konva.Node[]) {
    try {
      await this.writeClipboardData(
        JSON.stringify(this.buildCopyPayload(selectedNodes))
      );
      void this.finishHandleCopy();
    } catch (ex) {
      this.instance.emitEvent<WeaveCopyPasteNodesPluginOnCopyEvent>('onCopy', {
        error: toClipboardError(ex),
      });
    }
  }

  private async handleCopy(toImage?: true) {
    if (!this.enabled) {
      return;
    }

    const stage = this.instance.getStage();

    stage.container().style.cursor = 'default';
    stage.container().focus();

    this.setState(COPY_PASTE_NODES_PLUGIN_STATE.IDLE);

    const nodesSelectionPlugin = this.getNodesSelectionPlugin();
    const selectedNodes = nodesSelectionPlugin?.getSelectedNodes();
    if (!selectedNodes || selectedNodes.length === 0) {
      return;
    }

    this.instance.emitEvent<undefined>('onPrepareCopy');

    if (toImage) {
      await this.handleCopyAsImage(selectedNodes);
      return;
    }

    await this.handleCopyAsWeaveData(selectedNodes);
  }

  async copy(toImage?: true): Promise<void> {
    await this.handleCopy(toImage);
  }

  async paste(
    position?: Konva.Vector2d,
    relativePosition?: Konva.Vector2d,
    options?: WeaveCopyPasteNodesPluginPasteOptions
  ): Promise<void> {
    const stage = this.instance.getStage();

    let readText: string;
    try {
      readText = await navigator.clipboard.readText();
    } catch (ex) {
      this.instance.emitEvent<WeaveCopyPasteNodesPluginOnPasteEvent>(
        'onPaste',
        { error: toClipboardError(ex) }
      );
      return;
    }

    if (this.isWeaveData(readText)) {
      try {
        this.handlePaste(position, relativePosition, options);
      } catch (ex) {
        this.instance.emitEvent<WeaveCopyPasteNodesPluginOnPasteEvent>(
          'onPaste',
          { error: ex as Error }
        );
      }
      return;
    }

    try {
      const items = await navigator.clipboard.read();

      let positionCalculated = false;
      let pastePosition = relativePosition;

      if (typeof pastePosition === 'undefined') {
        positionCalculated = true;

        const container = stage.container();
        const scale = stage.scale();
        const position = stage.position();

        const centerClientX = container.clientWidth / 2;
        const centerClientY = container.clientHeight / 2;

        const centerX = (centerClientX - position.x) / scale.x;
        const centerY = (centerClientY - position.y) / scale.y;

        pastePosition = {
          x: centerX,
          y: centerY,
        };
      }

      this.instance.emitEvent<WeaveCopyPasteNodesPluginOnPasteExternalEvent>(
        'onPasteExternal',
        { positionCalculated, position: pastePosition, items }
      );
    } catch (ex) {
      this.instance.emitEvent<WeaveCopyPasteNodesPluginOnPasteEvent>(
        'onPaste',
        { error: toClipboardError(ex) }
      );
    }
  }

  getSelectedNodes(): WeaveToPasteNode[] {
    return this.mapToPasteNodes();
  }

  isPasting(): boolean {
    return this.state === COPY_PASTE_NODES_PLUGIN_STATE.PASTING;
  }

  private cancel() {
    const stage = this.instance.getStage();

    stage.container().style.cursor = 'default';
    stage.container().focus();

    this.toPaste = undefined;
    this.setState(COPY_PASTE_NODES_PLUGIN_STATE.IDLE);
  }

  private getNodesSelectionPlugin() {
    const nodesSelectionPlugin =
      this.instance.getPlugin<WeaveNodesSelectionPlugin>('nodesSelection');

    return nodesSelectionPlugin;
  }

  isClipboardApiEnabled(): boolean {
    return (
      typeof navigator !== 'undefined' &&
      !!navigator.clipboard &&
      typeof navigator.clipboard.readText === 'function' &&
      window.isSecureContext
    );
  }

  async getAvailablePasteMode(
    canHandleExternal: (items: ClipboardItems) => Promise<boolean>
  ): Promise<WeaveCopyPastePasteMode> {
    if (!this.isClipboardApiEnabled()) {
      return WEAVE_COPY_PASTE_PASTE_MODES.CLIPBOARD_API_NOT_SUPPORTED;
    }

    try {
      const readText = await navigator.clipboard.readText();
      const allowPaste = this.isWeaveData(readText);
      if (allowPaste) {
        return WEAVE_COPY_PASTE_PASTE_MODES.INTERNAL;
      }

      const items = await navigator.clipboard.read();
      if (await canHandleExternal(items)) {
        return WEAVE_COPY_PASTE_PASTE_MODES.EXTERNAL;
      }
    } catch (e) {
      this.getLogger().error({ error: e }, 'Error reading clipboard data');
      return WEAVE_COPY_PASTE_PASTE_MODES.CLIPBOARD_API_ERROR;
    }

    return WEAVE_COPY_PASTE_PASTE_MODES.NOT_ALLOWED;
  }

  enable(): void {
    this.enabled = true;
  }

  disable(): void {
    this.enabled = false;
  }

  isClipboardAPIAvailable() {
    return !!navigator.clipboard;
  }

  detectBrowser() {
    const ua = navigator.userAgent;

    return {
      isSafari: /^((?!chrome|android).)*safari/i.test(ua),
      isFirefox: ua.toLowerCase().includes('firefox'),
      isChrome:
        ua.toLowerCase().includes('chrome') &&
        !ua.toLowerCase().includes('edge'),
      isEdge: ua.toLowerCase().includes('edg'),
      isIOS: /iP(ad|hone|od)/.test(navigator.userAgent),
    };
  }

  getStageGridPlugin() {
    const gridPlugin =
      this.instance.getPlugin<WeaveStageGridPlugin>('stageGrid');
    return gridPlugin;
  }
}
