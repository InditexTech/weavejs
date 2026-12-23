// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import Konva from 'konva';
import type { Stage } from 'konva/lib/Stage';
import type { KonvaEventObject } from 'konva/lib/Node';
import throttle from 'lodash/throttle';
import type { Box } from 'konva/lib/shapes/Transformer';
import {
  type WeaveStateElement,
  WEAVE_NODE_CUSTOM_EVENTS,
} from '@inditextech/weave-types';
import type { Weave } from '@/weave';
import type { WeaveNode } from '@/nodes/node';
import type { WeaveElementInstance } from '@inditextech/weave-types';
import type { WeaveNodeChangedContainerEvent } from '@/nodes/types';
import {
  clearContainerTargets,
  containerOverCursor,
  hasFrames,
  moveNodeToContainerNT,
} from '@/utils/utils';
import { DEFAULT_THROTTLE_MS } from '@/constants';
import type { WeaveNodesSelectionConfig } from './types';
import type { GestureDetector } from './gesture-detector';
import type { WeaveContextMenuPlugin } from '../context-menu/context-menu';
import type { WeaveStagePanningPlugin } from '../stage-panning/stage-panning';
import type { WeaveUsersPresencePlugin } from '../users-presence/users-presence';
import type { WeaveNodesMultiSelectionFeedbackPlugin } from '../nodes-multi-selection-feedback/nodes-multi-selection-feedback';

export interface TransformerCallbacks {
  isSelecting(): boolean;
  setSelectedNodes(nodes: Konva.Node[]): void;
  triggerSelectedNodesEvent(): void;
  saveDragSelectedNodes(): void;
  setNodesOpacityOnDrag(): void;
  /** Called when the plugin layer should be temporarily hidden (during hover hit-test). */
  disablePlugin(): void;
  /** Called to restore plugin layer after a temporary hide. */
  enablePlugin(): void;
  getContextMenuPlugin(): WeaveContextMenuPlugin | undefined;
  getUsersPresencePlugin(): WeaveUsersPresencePlugin | undefined;
  getStagePanningPlugin(): WeaveStagePanningPlugin | undefined;
  getNodesSelectionFeedbackPlugin():
    | WeaveNodesMultiSelectionFeedbackPlugin
    | undefined;
}

/**
 * Creates and owns both Konva.Transformer instances (selection + hover) and
 * registers all transformer-level event handlers. Business-logic callbacks are
 * injected to keep this class decoupled from WeaveNodesSelectionPlugin internals.
 */
// If no render follows an undo or redo, the halos are made again after this.
const HALO_REFRESH_FALLBACK_MS = 300;

const NODES_DRAG_LOCK_OPERATION = 'nodes-drag';
const NODES_TRANSFORM_LOCK_OPERATION = 'nodes-transform';

export class TransformerController {
  private readonly instance: Weave;
  private readonly config: WeaveNodesSelectionConfig;
  private readonly gesture: GestureDetector;
  private readonly callbacks: TransformerCallbacks;

  private tr!: Konva.Transformer;
  private trHover!: Konva.Transformer;

  private dragInProcess = false;
  private transformInProcess = false;
  private didMove = false;

  private initialPos: Konva.Vector2d | null = null;
  private originalNodes: Record<string, Konva.Node | null | undefined> = {};
  private originalContainers: Record<string, Konva.Node | null | undefined> =
    {};
  private currentDragSelectedNodes: Konva.Node[] = [];

  /** Mirrors the previous transformer node list for undo/redo handling. */
  private prevSelectedNodes: Konva.Node[] = [];
  private haloRefreshPending = false;
  private haloRefreshTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    instance: Weave,
    config: WeaveNodesSelectionConfig,
    gesture: GestureDetector,
    callbacks: TransformerCallbacks
  ) {
    this.instance = instance;
    this.config = config;
    this.gesture = gesture;
    this.callbacks = callbacks;
  }

  /** Create transformers, add to layer, and register all events. Must be called once during onInit. */
  setup(layer: Konva.Layer): void {
    this.tr = new Konva.Transformer({
      id: 'selectionTransformer',
      ...this.config.selection,
      listening: true,
      shouldOverdrawWholeArea: true,
    });
    this.tr.boundBoxFunc(this.getBoundBoxFunc());

    layer.add(this.tr);

    this.trHover = new Konva.Transformer({
      id: 'hoverTransformer',
      ...this.config.hover,
      ignoreStroke: true,
      rotateEnabled: false,
      resizeEnabled: false,
      enabledAnchors: [],
      listening: false,
    });
    layer.add(this.trHover);

    this.registerStagePointerMove();
    this.registerTransformerEvents();
    this.registerInstanceEvents();
  }

  getBoundBoxFunc(): (oldBox: Box, newBox: Box) => Box {
    return (oldBox: Box, newBox: Box): Box => {
      const sx = newBox.width / oldBox.width;
      const sy = newBox.height / oldBox.height;

      const violatesConstraint = this.tr.nodes().some((node) => {
        const rect = node.getClientRect({
          skipStroke: true,
        });

        const { width: minWidth, height: minHeight } = node.getNodeMinSize();

        if (
          ['middle-right', 'middle-left'].includes(
            this.tr.getActiveAnchor() ?? ''
          )
        ) {
          return rect.width * sx < minWidth;
        }

        if (
          ['top-center', 'bottom-center'].includes(
            this.tr.getActiveAnchor() ?? ''
          )
        ) {
          return rect.height * sy < minHeight;
        }

        return rect.width * sx < minWidth || rect.height * sy < minHeight;
      });

      return violatesConstraint ? oldBox : newBox;
    };
  }

  getTransformer(): Konva.Transformer {
    return this.tr;
  }

  getHoverTransformer(): Konva.Transformer {
    return this.trHover;
  }

  isDragging(): boolean {
    return this.dragInProcess;
  }

  isTransforming(): boolean {
    return this.transformInProcess;
  }

  // ---------------------------------------------------------------------------
  // Private helpers
  // ---------------------------------------------------------------------------

  private getStage(): Konva.Stage {
    return this.instance.getStage() as unknown as Konva.Stage;
  }

  // ---------------------------------------------------------------------------
  // Stage-level pointermove (manages the transformer's `back` shape listening
  // for container nodes)
  // ---------------------------------------------------------------------------

  private registerStagePointerMove(): void {
    const stage = this.getStage();

    const handlePointerMoveInit = () => {
      if (this.dragInProcess) return;

      if (
        this.tr.nodes().length === 1 &&
        this.tr.nodes()[0].getAttrs().isContainerPrincipal
      ) {
        const pos = stage.getPointerPosition();
        if (!pos) return;

        // Only the `back` shape's own listening state is toggled here. `back`
        // is a sibling of the resize anchors and rotater (not their parent),
        // so this can never make anchors/rotater non-listening — unlike
        // toggling `this.tr.listening`, which (because Konva's isListening()
        // climbs the parent chain) disables every child of the transformer,
        // including anchors, and can get permanently stuck if the pointer
        // then resolves to an unrelated shape that isn't covered by any of
        // the re-enabling cases below.
        const back = this.tr.findOne<Konva.Shape>('.back');
        if (!back) return;

        const shapeUnder = stage.getIntersection(pos);

        if (shapeUnder === back) {
          // Pointer is over empty space within the bounding box: make `back`
          // transparent to hit-testing so the next check (and any click/drag)
          // falls through to whatever is actually underneath it.
          back.listening(false);
        } else {
          // Pointer is over an anchor, the rotater, a real group member, an
          // unrelated shape, or nothing at all: restore `back` so it's ready
          // to intercept the next hover over genuinely empty space.
          back.listening(true);
        }
        this.tr.forceUpdate();
      }
    };

    (
      stage as unknown as Stage & {
        on: (event: string, handler: () => void) => void;
      }
    ).on('pointermove', throttle(handlePointerMoveInit, DEFAULT_THROTTLE_MS));
  }

  // ---------------------------------------------------------------------------
  // Transformer events
  // ---------------------------------------------------------------------------

  private registerTransformerEvents(): void {
    const stage = this.getStage();
    let nodeHovered: Konva.Node | undefined = undefined;

    // transform ----------------------------------------------------------------

    this.tr.on('transformstart', (e) => {
      this.transformInProcess = true;
      this.callbacks.triggerSelectedNodesEvent();

      const selectedNodes = this.tr.nodes();
      for (const node of selectedNodes) {
        node.handleMouseout(e);
      }

      if (selectedNodes.length > 1) {
        this.instance.setMutexLock({
          nodeIds: selectedNodes.map((node) => node.id()),
          operation: NODES_TRANSFORM_LOCK_OPERATION,
        });
      }

      void this.instance.getHooks().callHook('weave:onTransformerTransformStart', {
        e,
        nodes: selectedNodes,
      });
    });

    const handleTransform = (
      e: KonvaEventObject<PointerEvent, Konva.Transformer>
    ) => {
      const moved = this.gesture.checkMoved(e.evt.clientX, e.evt.clientY);
      if (moved) {
        this.callbacks.getContextMenuPlugin()?.cancelLongPressTimer();
      }

      this.callbacks.triggerSelectedNodesEvent();

      const selectedNodes = this.tr.nodes();
      void this.instance.getHooks().callHook('weave:onTransformerTransform', {
        e,
        nodes: selectedNodes,
      });

      const usersPresence = this.callbacks.getUsersPresencePlugin();
      if (usersPresence) {
        for (const node of this.tr.nodes()) {
          let parentId: string = node.getParent()?.id() ?? '';
          const parent = node.getParent();
          if (parent?.getAttrs().nodeId) {
            parentId = parent.getAttrs().nodeId;
          }
          usersPresence.setPresence(
            node.id(),
            parentId,
            {
              x: node.x(),
              y: node.y(),
              width: node.width(),
              height: node.height(),
              scaleX: node.scaleX(),
              scaleY: node.scaleY(),
              rotation: node.rotation(),
              strokeScaleEnabled: false,
            },
            false
          );
        }
        usersPresence.forceSendPresence();
      }
    };

    this.tr.on('transform', throttle(handleTransform, DEFAULT_THROTTLE_MS));

    this.tr.on('transformend', (e) => {
      this.transformInProcess = false;

      const selectedNodes = this.tr.nodes();
      if (selectedNodes.length > 1) {
        this.releaseOwnMutexLock(NODES_TRANSFORM_LOCK_OPERATION);
      }

      for (const node of selectedNodes) {
        node.handleDeselectNode();
        node.handleSelectNode();
      }

      this.tr.forceUpdate();
      this.callbacks.triggerSelectedNodesEvent();

      void this.instance.getHooks().callHook('weave:onTransformerTransformEnd', {
        e,
        nodes: selectedNodes,
      });
    });

    // hover --------------------------------------------------------------------

    this.tr.on('mousemove', (e) => {
      if (this.dragInProcess) return;

      const pointerPos = stage.getPointerPosition();
      if (!pointerPos) return;

      this.callbacks.disablePlugin();
      const shape = stage.getIntersection(pointerPos);
      this.callbacks.enablePlugin();

      if (shape) {
        const targetNode = this.instance.getInstanceRecursive(shape);
        if (targetNode && targetNode !== nodeHovered) {
          this.instance.getStage().handleMouseover(e);
          nodeHovered?.handleMouseout?.(e);
          targetNode?.handleMouseover?.(e);
          nodeHovered = targetNode as Konva.Node | undefined;
        }
        targetNode?.handleMouseover?.(e);
      } else {
        nodeHovered?.handleMouseout?.(e);
      }
    });

    this.tr.on('mouseover', () => {
      const nodesSelected = this.tr.nodes();
      if (nodesSelected.length > 1) {
        stage.container().style.cursor = 'grab';
      }
    });

    this.tr.on('mouseout', (e) => {
      this.instance.getStage().handleMouseover?.(e);
      nodeHovered = undefined;
    });

    window.addEventListener(
      'mouseout',
      (e) => {
        if (nodeHovered) {
          nodeHovered.handleMouseout?.(e);
          nodeHovered = undefined;
        }
        this.instance.getStage().handleMouseover?.(e);
      },
      { signal: this.instance.getEventsController().signal }
    );

    // drag ---------------------------------------------------------------------

    this.tr.on('dragstart', (e) => {
      this.dragInProcess = true;
      if (!e?.evt) return;

      const isWheelMousePressed = e.evt?.button === 1;

      const mainLayer = this.instance.getMainLayer();
      if (!mainLayer) return;

      this.initialPos = { x: e.target.x(), y: e.target.y() };
      this.didMove = false;

      this.callbacks.saveDragSelectedNodes();
      this.callbacks.setNodesOpacityOnDrag();

      this.currentDragSelectedNodes = this.tr.nodes();

      if (isWheelMousePressed) {
        e.cancelBubble = true;
        e.target.stopDrag();
        return;
      }

      for (const node of this.currentDragSelectedNodes) {
        const originalNode = node.clone();
        let originalContainer: Konva.Node | null | undefined = node.getParent();
        if (originalContainer?.getAttrs().nodeId) {
          originalContainer = stage.findOne(
            `#${originalContainer.getAttrs().nodeId}`
          );
        }
        this.originalNodes[node.getAttrs().id ?? ''] = originalNode;
        this.originalContainers[node.getAttrs().id ?? ''] = originalContainer;
      }

      e.cancelBubble = true;

      void this.instance.getHooks().callHook('weave:onTransformerDragStart', {
        e,
        nodes: this.currentDragSelectedNodes,
      });

      this.tr.forceUpdate();

      if (this.currentDragSelectedNodes.length > 1) {
        this.instance.setMutexLock({
          nodeIds: this.currentDragSelectedNodes.map((node) => node.id()),
          operation: NODES_DRAG_LOCK_OPERATION,
        });
      }
    });

    const handleDragMove = (
      e: KonvaEventObject<DragEvent, Konva.Transformer>
    ) => {
      const actualPos = { x: e.target.x(), y: e.target.y() };
      const isWheelMousePressed = e.evt?.button === 1;

      e.cancelBubble = true;

      void this.instance.getHooks().callHook('weave:onTransformerDragMove', {
        e,
        nodes: this.currentDragSelectedNodes,
      });

      if (this.initialPos) {
        const moved = this.gesture.checkMovedDrag(this.initialPos, actualPos);
        if (moved) {
          this.callbacks.getContextMenuPlugin()?.cancelLongPressTimer();
        }
      }

      if (isWheelMousePressed) {
        e.cancelBubble = true;
        e.target.stopDrag();
        return;
      }

      this.didMove = true;

      let selectionContainsFrames = false;
      for (let i = 0; i < this.currentDragSelectedNodes.length; i++) {
        const node = this.currentDragSelectedNodes[i];
        selectionContainsFrames = selectionContainsFrames || hasFrames(node);
        node.updatePosition(node.getAbsolutePosition());
      }

      if (this.currentDragSelectedNodes.length === 1) {
        this.originalNodes = {};
        this.originalContainers = {};
      }

      if (
        this.callbacks.isSelecting() &&
        this.currentDragSelectedNodes.length > 1
      ) {
        clearContainerTargets(this.instance);
        const layerToMove = containerOverCursor(
          this.instance,
          this.currentDragSelectedNodes
        );

        const usersPresence = this.callbacks.getUsersPresencePlugin();
        if (usersPresence && this.dragInProcess) {
          for (const node of this.currentDragSelectedNodes) {
            let parentId: string = node.getParent()?.id() ?? '';
            const parent = node.getParent();
            if (parent?.getAttrs().nodeId) {
              parentId = parent.getAttrs().nodeId;
            }
            usersPresence.setPresence(
              node.id(),
              parentId,
              { x: node.x(), y: node.y() },
              false
            );
          }
          usersPresence.forceSendPresence();
        }

        if (layerToMove && !selectionContainsFrames) {
          layerToMove.fire(WEAVE_NODE_CUSTOM_EVENTS.onTargetEnter, {
            bubbles: true,
          });
        }
      }

      this.tr.forceUpdate();
    };

    this.tr.on('dragmove', handleDragMove);

    this.tr.on('dragend', (e) => {
      this.dragInProcess = false;

      const mainLayer = this.instance.getMainLayer();
      if (!mainLayer) return;

      this.instance.getSelectionLayer()?.hitGraphEnabled(true);
      this.instance.getMainLayer()?.hitGraphEnabled(true);

      if (!this.didMove) return;

      if (this.currentDragSelectedNodes.length > 1) {
        this.releaseOwnMutexLock(NODES_DRAG_LOCK_OPERATION);
      }

      e.cancelBubble = true;

      void this.instance.getHooks().callHook('weave:onTransformerDragEnd', {
        e,
        nodes: this.currentDragSelectedNodes,
      });

      this.instance.getCloningManager().cleanupClones();
      this.callbacks.getStagePanningPlugin()?.cleanupEdgeMoveIntervals();

      let selectionContainsFrames = false;
      for (let i = 0; i < this.currentDragSelectedNodes.length; i++) {
        const node = this.currentDragSelectedNodes[i];
        selectionContainsFrames = selectionContainsFrames || hasFrames(node);
        node.updatePosition(node.getAbsolutePosition());
      }

      if (
        this.callbacks.isSelecting() &&
        this.currentDragSelectedNodes.length > 1
      ) {
        const toSelect: string[] = [];
        const toUpdate: WeaveStateElement[] = [];

        this.instance.stateTransactional(() => {
          const actualCursor = stage.container().style.cursor;
          stage.container().style.cursor = 'wait';

          clearContainerTargets(this.instance);
          const layerToMove = containerOverCursor(
            this.instance,
            this.currentDragSelectedNodes
          );

          const nodeUpdate = (node: Konva.Node) => {
            const isLockedToContainer = node.getAttrs().lockToContainer;
            let moved = false;

            if (!isLockedToContainer) {
              clearContainerTargets(this.instance);
              const nodeHandler = this.instance.getNodeHandler<WeaveNode>(
                node.getAttrs().nodeType
              );

              let containerToMove: Konva.Layer | Konva.Group | undefined =
                this.instance.getMainLayer();

              if (layerToMove) {
                containerToMove = layerToMove;
              }

              if (containerToMove && !selectionContainsFrames) {
                moved = moveNodeToContainerNT(
                  this.instance,
                  node,
                  containerToMove,
                  this.originalNodes[node.getAttrs().id ?? ''],
                  this.originalContainers[node.getAttrs().id ?? '']
                );

                if (moved) {
                  this.instance.emitEvent<WeaveNodeChangedContainerEvent>(
                    'onNodeChangedContainer',
                    {
                      originalNode:
                        this.originalNodes[node.getAttrs().id ?? ''] ?? null,
                      originalContainer:
                        this.originalContainers[node.getAttrs().id ?? ''] ??
                        null,
                      newNode: node,
                      newContainer: containerToMove,
                    }
                  );
                }

                toSelect.push(node.getAttrs().id ?? '');
                delete this.originalNodes[node.getAttrs().id ?? ''];
                delete this.originalContainers[node.getAttrs().id ?? ''];
              } else {
                toSelect.push(
                  node.getAttrs().nodeId
                    ? node.getAttrs().nodeId ?? ''
                    : node.getAttrs().id ?? ''
                );
              }

              if (containerToMove) {
                containerToMove.fire(WEAVE_NODE_CUSTOM_EVENTS.onTargetLeave, {
                  bubbles: true,
                });
              }

              if (!nodeHandler) return;

              if (!moved) {
                toUpdate.push(
                  nodeHandler.serialize(node as WeaveElementInstance)
                );
              }
            }

            if (isLockedToContainer) {
              clearContainerTargets(this.instance);
              const nodeHandler = this.instance.getNodeHandler<WeaveNode>(
                node.getAttrs().nodeType
              );
              if (!nodeHandler) return;
              toUpdate.push(
                nodeHandler.serialize(node as WeaveElementInstance)
              );
            }
          };

          for (let i = 0; i < this.currentDragSelectedNodes.length; i++) {
            nodeUpdate(this.currentDragSelectedNodes[i]);
          }

          if (toUpdate.length > 0) {
            this.instance.updateNodesNT(toUpdate);
          }

          this.instance.runPhaseHooks<{ nodes: Konva.Node[] }>(
            'onMoveNodesToContainer',
            (hook) => {
              hook({ nodes: this.currentDragSelectedNodes });
            }
          );

          stage.container().style.cursor = actualCursor;
        });

        for (const node of this.currentDragSelectedNodes) {
          node.setAttrs({ isCloned: undefined });
        }

        const finalSelectedNodes: Konva.Node[] = [];
        for (const nodeId of toSelect) {
          const actNode = this.instance.getStage().findOne(`#${nodeId}`);
          if (actNode) {
            finalSelectedNodes.push(actNode);
            actNode.handleDeselectNode();
            actNode.handleSelectNode();
          }
        }

        this.callbacks.setSelectedNodes(finalSelectedNodes);
        this.tr.forceUpdate();
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Weave instance events
  // ---------------------------------------------------------------------------

  private registerInstanceEvents(): void {
    this.instance.addEventListener('onNodesChange', () => {
      const currentSelectedNodes = this.tr.nodes();

      const unselectedNodes = this.prevSelectedNodes.filter(
        (node) =>
          !currentSelectedNodes
            .map((node1) => node1!.getAttrs().id)
            .includes(node.getAttrs().id)
      );

      if (currentSelectedNodes.length > 1) {
        for (const node of currentSelectedNodes) {
          node.handleSelectNode();
        }
      }

      if (currentSelectedNodes.length === 1) {
        currentSelectedNodes[0]?.handleDeselectNode?.();
      }

      for (const node of unselectedNodes) {
        node.handleDeselectNode();
      }

      this.prevSelectedNodes = this.tr.nodes();
    });

    this.instance.addEventListener('onUndoChange', () => {
      this.handleUndoRedoSelectionChange();
    });

    this.instance.addEventListener('onRedoChange', () => {
      this.handleUndoRedoSelectionChange();
    });

    // The undone (or redone) state reaches the nodes in the next render, after
    // the undo event, so the halos are made again once that render is done.
    this.instance.addEventListener('onRender', () => {
      if (this.haloRefreshPending) {
        this.recreateHalosAfterUndoRedo();
      }
    });
  }

  private handleUndoRedoSelectionChange(): void {
    const selectionLayer = this.instance.getSelectionLayer();
    const selectionFeedbackPlugin =
      this.callbacks.getNodesSelectionFeedbackPlugin();

    if (!selectionLayer || !selectionFeedbackPlugin) {
      return;
    }

    // the halos are where the nodes were before the undo
    selectionLayer.find(`.selection-halo`).forEach((node) => node.destroy());
    selectionFeedbackPlugin.cleanupSelectedHalos();

    this.haloRefreshPending = true;
    clearTimeout(this.haloRefreshTimer);
    this.haloRefreshTimer = setTimeout(() => {
      this.recreateHalosAfterUndoRedo();
    }, HALO_REFRESH_FALLBACK_MS);
  }

  private recreateHalosAfterUndoRedo(): void {
    if (!this.haloRefreshPending) {
      return;
    }

    this.haloRefreshPending = false;
    clearTimeout(this.haloRefreshTimer);
    this.haloRefreshTimer = undefined;

    const selectionLayer = this.instance.getSelectionLayer();
    const selectionFeedbackPlugin =
      this.callbacks.getNodesSelectionFeedbackPlugin();

    if (!selectionLayer || !selectionFeedbackPlugin) {
      return;
    }

    selectionLayer.find(`.selection-halo`).forEach((node) => node.destroy());
    selectionFeedbackPlugin.cleanupSelectedHalos();

    const currentSelectedNodes = this.tr.nodes();
    if (currentSelectedNodes.length > 1) {
      for (const node of currentSelectedNodes) {
        node.handleSelectNode();
      }
    }

    if (currentSelectedNodes.length === 1) {
      currentSelectedNodes[0].handleDeselectNode();
    }

    this.prevSelectedNodes = currentSelectedNodes;
  }

  // A lock that this gesture did not take (for example `image-adjust`) stays.
  private releaseOwnMutexLock(operation: string): void {
    const user = this.instance.getStore().getUser();
    const lock = this.instance.getLockDetails(user.id);

    if (lock && lock.operation !== operation) {
      return;
    }

    this.instance.releaseMutexLock();
  }
}
