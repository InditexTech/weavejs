// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { WEAVE_NO_EDGE_PAN_ATTR } from '@/constants';
import type {
  AllowedObject,
  WeaveSelection,
  WeaveStateElement,
} from '@inditextech/weave-types';
import type {
  Guide,
  MoveOrientation,
  WeaveNodesSnappingCustomGuidesConfig,
  VisibleWorldRect,
  GuideKindOnlyCustomOrStatic,
  WeaveNodesSnappingOnCustomGuidesLockedChangeEvent,
} from './types';
import Konva from 'konva';
import { nanoid } from 'nanoid';
import type { KonvaEventObject } from 'konva/lib/Node';
import type * as Y from 'yjs';
import { Stage } from 'konva/lib/Stage';
import { GUIDE_KIND, GUIDE_ORIENTATION, MOVE_ORIENTATION } from './constants';
import {
  removeStoredContainerGuides,
  removeStoredGuide,
  saveStoredGuide,
  updateStoredGuide,
} from './nodes-snapping.guides-storage';
import { WeaveNodesSnappingGuideDistanceToTargetInfo } from './nodes-snapping.guide-distance-to-target-info';
import { WeaveNodesSnappingLockedGuides } from './nodes-snapping.locked-guides';
import { roundNumber } from './utils';
import type { Weave } from '@/weave';
import type { WeaveNodesSelectionPlugin } from '../nodes-selection/nodes-selection';
import { WEAVE_NODES_SELECTION_KEY } from '../nodes-selection/constants';
import { WEAVE_FRAME_NODE_TYPE } from '@/nodes/frame/constants';

// set on a node dragged as a copy, whose guide is in no list until dropped
const UNSAVED_COPY_ATTR = 'unsavedCopy';
// distance from the pointer to the guide where it was pressed
const GRAB_OFFSET_ATTR = 'grabOffset';

export class WeaveNodesSnappingCustomGuides {
  instance!: Weave;
  config!: WeaveNodesSnappingCustomGuidesConfig;
  guidesRenderLayer!: Konva.Layer;
  customGuidesVisible!: Record<string, boolean>;
  customGuides!: Record<string, Guide[]>;
  selectedGuide: Guide | null = null;
  setupEvents = false;
  isDragging = false;
  guideDistanceToTargetInfo!: WeaveNodesSnappingGuideDistanceToTargetInfo;
  handleOnNodesSelectedChange!: (nodes: WeaveSelection[]) => void;
  handlePointerClick!: (e: KonvaEventObject<PointerEvent, Stage>) => void;
  handleArrowKeys!: (e: KeyboardEvent) => void;
  handleStagePanChange!: () => void;
  handleZoomChange!: () => void;
  private deleteOnDrop: ((guide: Guide) => boolean) | null = null;
  private duplicateOnAltDrag = false;
  private hoveredGuideId: string | null = null;
  private somethingDragged = false;
  private valueTag: Konva.Label | null = null;
  private readonly lockedGuides: WeaveNodesSnappingLockedGuides;
  private readonly handleDragStart = (e: KonvaEventObject<DragEvent>) => {
    // a pan drags the stage itself
    if (e.target !== this.instance.getStage()) this.toggleDragging(true);
  };

  constructor(
    instance: Weave,
    layer: Konva.Layer,
    config: WeaveNodesSnappingCustomGuidesConfig,
    // shared with the plugin, which keeps it between managers
    private readonly lock: { locked: boolean } = { locked: false }
  ) {
    this.instance = instance;
    this.config = config;
    this.customGuidesVisible = {};
    this.customGuides = {};

    this.guidesRenderLayer = layer;
    this.lockedGuides = new WeaveNodesSnappingLockedGuides(instance, layer, {
      isLocked: () => this.areCustomGuidesLocked(),
      onHover: (guide) => this.hoverLockedGuide(guide),
    });

    this.handlePointerClick = this.pointerClickHandler.bind(this);
    this.handleArrowKeys = this.arrowKeysHandler.bind(this);
    this.handleOnNodesSelectedChange = this.onNodesSelectedChange.bind(this);
    this.handleStagePanChange = this.stagePanChangeHandler.bind(this);
    this.handleZoomChange = this.zoomChangeHandler.bind(this);
  }

  private deserialize(data: string | undefined) {
    if (!data) {
      return {};
    }
    try {
      return JSON.parse(data);
    } catch {
      return {};
    }
  }

  // Always returns a plain object: metadata without guides, or with guides
  // that cannot be parsed, must not leave `customGuides` undefined.
  private extractGuidesFromMetadata(
    metadata: AllowedObject
  ): Record<string, Guide[]> {
    const guides =
      typeof metadata?.guides === 'string'
        ? this.deserialize(metadata.guides)
        : metadata?.guides;

    if (!guides || typeof guides !== 'object' || Array.isArray(guides)) {
      return {};
    }

    // a list stays stored after its last guide is removed
    return Object.fromEntries(
      Object.entries(guides as Record<string, Guide[]>).filter(
        ([, containerGuides]) => containerGuides.length > 0
      )
    );
  }

  // Guides that are not persisted exist only here. A frame deleted by another
  // user does not run the removal hook, and the canvas has not been updated
  // yet, so the shared state says whether their container is still there
  private getLocalGuides(): Guide[] {
    const localGuides = Object.values(this.customGuides)
      .flat()
      .filter((guide) => !guide.persist);

    if (localGuides.length === 0) {
      return [];
    }

    const tree = this.instance.getStore().getState().weave as WeaveStateElement;

    // there is no tree until the room is loaded
    if (!tree.props) {
      return localGuides;
    }

    return localGuides.filter((guide) =>
      this.containerExists(guide.containerId)
    );
  }

  private containerExists(containerId: string): boolean {
    const tree = this.instance.getStore().getState().weave as WeaveStateElement;

    // there is no tree until the room is loaded
    return !tree.props || !!this.instance.findNodeById(tree, containerId).node;
  }

  private loadGuides(): void {
    const localGuides = this.getLocalGuides();

    this.customGuides = this.extractGuidesFromMetadata(
      this.instance.getMetadata()
    );

    for (const guide of localGuides) {
      this.customGuides[guide.containerId] ??= [];
      this.customGuides[guide.containerId].push(guide);
    }

    this.instance.emitEvent('snappingManager:onCustomGuidesChange', {
      guides: this.customGuides,
    });
  }

  // Nothing in here is asynchronous: keep it synchronous so callers do not
  // end up with a floating promise.
  initialize(): void {
    if (this.config.persistence.enabled) {
      this.loadGuides();

      this.instance
        .getHooks()
        .hook('weave:onRemoveNode', (node: Konva.Node) => {
          if ([WEAVE_FRAME_NODE_TYPE].includes(node.getAttrs().nodeType)) {
            const containerId = node.id();
            this.deleteContainerGuides(containerId);
          }
        });

      this.instance.addEventListener('onStateMetadataChange', () => {
        this.loadGuides();

        // emitted on every change: destroying the guides would end a drag
        this.renderAllVisibleCustomGuides();
      });
    }

    this.guideDistanceToTargetInfo =
      new WeaveNodesSnappingGuideDistanceToTargetInfo(this.instance, {
        config: {
          style: this.config.targetDistanceStyle,
        },
      });

    window.addEventListener(
      'pointermove',
      (e) => {
        const isOptionAltPressed = e.altKey;

        this.cleanupDistanceGuide();

        if (isOptionAltPressed && this.isDragging) {
          this.handleDistanceGuide(isOptionAltPressed);
        }
      },
      {
        signal: this.instance.getEventsController().signal,
      }
    );

    // nodes keep `dragend` from reaching the stage, so the release ends a drag
    for (const event of ['pointerup', 'pointercancel']) {
      window.addEventListener(event, () => this.toggleDragging(false), {
        capture: true,
        signal: this.instance.getEventsController().signal,
      });
    }

    window.addEventListener(
      'keyup',
      (e) => {
        const isOptionAltPressed = e.key === 'Alt' || e.key === 'Option';

        if (isOptionAltPressed) {
          this.cleanupDistanceGuide();
        }
      },
      {
        signal: this.instance.getEventsController().signal,
      }
    );

    window.addEventListener(
      'keydown',
      (e) => {
        const isOptionAltPressed = e.key === 'Alt' || e.key === 'Option';

        if (isOptionAltPressed && this.isDragging) {
          this.cleanupDistanceGuide();
          this.handleDistanceGuide(isOptionAltPressed);
        }
      },
      { signal: this.instance.getEventsController().signal }
    );
  }

  getAllCustomGuides(): Record<string, Guide[]> {
    return this.customGuides;
  }

  getAllCustomGuidesVisible(): Record<string, boolean> {
    return this.customGuidesVisible;
  }

  getCustomGuides(containerId?: string): Guide[] {
    if (!this.isCustomGuidesVisible(containerId ?? '')) {
      return [];
    }

    if (containerId === undefined) {
      const guides = [];
      for (const actContainerID of Object.keys(this.customGuides)) {
        guides.push(...this.customGuides[actContainerID]);
      }
      return guides;
    }
    return this.customGuides?.[containerId] ?? [];
  }

  private writeSharedGuides(write: (doc: Y.Doc) => void): void {
    if (this.config.persistence.enabled) {
      this.instance.stateTransactional(() => {
        write(this.instance.getStore().getDocument());
      });
    }
  }

  saveCustomGuide(guide: Guide): void {
    const containerId = guide.containerId;

    if (!this.customGuides) {
      this.customGuides = {};
    }

    if (!this.customGuides[containerId]) {
      this.customGuides[containerId] = [];
    }
    this.customGuides[containerId].push(guide);

    this.instance.emitEvent('snappingManager:onCustomGuidesChange', {
      guides: this.customGuides,
    });

    if (guide.persist) {
      this.writeSharedGuides((doc) => saveStoredGuide(doc, guide));
    }
  }

  editCustomGuide(editedGuide: Guide): void {
    const containerId = editedGuide.containerId;

    if (!this.customGuides[containerId]) {
      return;
    }

    const index = this.customGuides[containerId].findIndex(
      (guide) => guide.guideId === editedGuide.guideId
    );

    if (index !== -1) {
      const wasPersisted = this.customGuides[containerId][index].persist;
      this.customGuides[containerId][index] = editedGuide;

      this.instance.emitEvent('snappingManager:onCustomGuidesChange', {
        guides: this.customGuides,
      });

      if (editedGuide.persist) {
        // a stored guide is only updated: another user may have deleted it
        const write = wasPersisted ? updateStoredGuide : saveStoredGuide;
        this.writeSharedGuides((doc) => write(doc, editedGuide));
      } else if (wasPersisted) {
        this.writeSharedGuides((doc) =>
          removeStoredGuide(doc, containerId, editedGuide.guideId)
        );
      }
    }
  }

  deleteCustomGuide(deletedGuide: Guide): void {
    if (this.hoveredGuideId === deletedGuide.guideId) {
      this.hoveredGuideId = null;
    }

    const containerId = deletedGuide.containerId;

    if (!this.customGuides[containerId]) {
      return;
    }

    this.customGuides[containerId] = this.customGuides[containerId].filter(
      (guide) => guide.guideId !== deletedGuide.guideId
    );

    if (this.customGuides[containerId].length === 0) {
      delete this.customGuides[containerId];
    }

    this.instance.emitEvent('snappingManager:onCustomGuidesChange', {
      guides: this.customGuides,
    });

    if (deletedGuide.persist) {
      this.writeSharedGuides((doc) =>
        removeStoredGuide(doc, containerId, deletedGuide.guideId)
      );
    }
  }

  deleteContainerGuides(containerId: string): void {
    delete this.customGuides[containerId];
    this.hideCustomGuides(containerId);

    this.instance.emitEvent('snappingManager:onCustomGuidesChange', {
      guides: this.customGuides,
    });

    this.writeSharedGuides((doc) =>
      removeStoredContainerGuides(doc, containerId)
    );

    this.renderAllVisibleCustomGuides();
  }

  private areStaticGuidesShown(): boolean {
    return (
      this.config.staticGuidesVisibility !== 'while-dragging' ||
      this.somethingDragged
    );
  }

  // Only static guides are added or removed: drawing the others again would
  // move a guide that is being dragged.
  private toggleDragging(dragging: boolean): void {
    if (this.somethingDragged === dragging) return;

    this.somethingDragged = dragging;
    if (this.config.staticGuidesVisibility !== 'while-dragging') return;

    if (!dragging) {
      this.guidesRenderLayer
        .find('.custom-snap-guide')
        .filter((n) => n.getAttr('guide').kind === GUIDE_KIND.STATIC)
        .forEach((n) => n.destroy());
      this.guidesRenderLayer.batchDraw();
      return;
    }

    for (const [containerId, visible] of Object.entries(
      this.customGuidesVisible
    )) {
      if (!visible) continue;
      this.renderGuides(
        containerId,
        this.config.getStaticGuides?.({
          instance: this.instance,
          containerId,
        }) ?? []
      );
    }
  }

  private getLineAttrs(guide: Guide, state: 'default' | 'selected' | 'hover') {
    const scale = this.instance.getStage().scaleX();
    const styles = this.config.style[guide.kind as GuideKindOnlyCustomOrStatic];
    const style = styles[state] ?? styles.default;

    return {
      stroke: style.stroke,
      strokeWidth: style.strokeWidth / scale,
      dash: style.dash?.map((d) => d / scale) || [],
      lineCap: style.lineCap ?? 'butt',
      opacity: style.opacity,
    };
  }

  private getGuideState(guide: Guide) {
    if (this.selectedGuide?.guideId === guide.guideId) return 'selected';
    return this.hoveredGuideId === guide.guideId ? 'hover' : 'default';
  }

  /** Shows the value of the guide under the pointer, or of the selected one. */
  private updateValueTag(): void {
    this.valueTag?.destroy();
    this.valueTag = null;

    // the rulers show the value of a dragged guide
    if (this.isDragging) return;

    const stage = this.instance.getStage();
    const id = this.hoveredGuideId ?? this.selectedGuide?.guideId;
    const node = id
      ? this.guidesRenderLayer.findOne<Konva.Line>(`#${id}`)
      : undefined;
    const guide = node?.getAttr('guide') as Guide | undefined;
    if (!node || guide?.kind !== GUIDE_KIND.CUSTOM) return;

    const scale = stage.scaleX();
    const visible = this.getVisibleStageRect(stage);
    const vertical = guide.orientation === GUIDE_ORIENTATION.VERTICAL;
    const [x, y] = node.points();

    const label = new Konva.Label({
      name: 'custom-snap-guide-value',
      // away from the rulers, at the top and left edges
      x: vertical ? x : visible.x + visible.width - 48 / scale,
      y: vertical ? visible.y + 36 / scale : y,
      scaleX: 1 / scale,
      scaleY: 1 / scale,
      listening: false,
    });
    label.add(
      new Konva.Tag({
        fill: this.config.style.custom.default.stroke,
        cornerRadius: 4,
      }),
      new Konva.Text({
        text: `${vertical ? 'X' : 'Y'} ${guide.value}`,
        fill: '#ffffff',
        fontSize: 11,
        padding: 4,
      })
    );
    label.offset({ x: label.width() / 2, y: label.height() / 2 });

    this.valueTag = label;
    this.guidesRenderLayer.add(label);
  }

  private hoverLockedGuide(guide: Guide | null): void {
    const id = guide?.guideId ?? null;
    if (id === this.hoveredGuideId) return;

    const previous = this.hoveredGuideId;
    this.hoveredGuideId = id;
    for (const guideId of [previous, id]) {
      const node = guideId
        ? this.guidesRenderLayer.findOne(`#${guideId}`)
        : undefined;
      if (!node) continue;
      const current = node.getAttr('guide') as Guide;
      node.setAttrs(this.getLineAttrs(current, this.getGuideState(current)));
    }
    this.updateValueTag();
  }

  private setHoveredGuide(guide: Guide, hovered: boolean): void {
    if (guide.kind !== GUIDE_KIND.CUSTOM) return;

    this.hoveredGuideId = hovered ? guide.guideId : null;
    this.guidesRenderLayer
      .findOne(`#${guide.guideId}`)
      ?.setAttrs(this.getLineAttrs(guide, this.getGuideState(guide)));
    this.updateValueTag();
  }

  hideAllCustomGuides(): void {
    const renderedGuides = this.guidesRenderLayer.find('.custom-snap-guide');

    renderedGuides.forEach((n) => {
      n.destroy();
    });
    this.updateValueTag();
    this.guidesRenderLayer.listening(false);
    this.guidesRenderLayer.batchDraw();
  }

  hideCustomGuides(containerId: string): void {
    const renderedGuides = this.guidesRenderLayer.find('.custom-snap-guide');

    renderedGuides.forEach((n) => {
      if (
        n.getAttr('guide').containerId === containerId &&
        containerId !== undefined
      ) {
        n.destroy();
      }
    });
    this.updateValueTag();
    this.guidesRenderLayer.listening(false);
    this.guidesRenderLayer.batchDraw();
  }

  renderAllVisibleCustomGuides(): void {
    for (const containerId of Object.keys(this.customGuidesVisible)) {
      if (this.customGuidesVisible[containerId]) {
        this.renderCustomGuides(containerId);
      }
    }
  }

  private stagePanChangeHandler(): void {
    this.renderAllVisibleCustomGuides();
  }

  private zoomChangeHandler(): void {
    this.renderAllVisibleCustomGuides();
  }

  // the value of a guide of a container is relative to it
  private getWorldValue(guide: Guide): number {
    if (guide.containerId === this.instance.getMainLayer()?.id()) {
      return guide.value;
    }

    const stage = this.instance.getStage();
    const containerNode = stage.findOne(`#${guide.containerId}`);
    if (!containerNode) return guide.value;

    const { x, y } = containerNode.getClientRect({ relativeTo: stage });
    const vertical = guide.orientation === GUIDE_ORIENTATION.VERTICAL;
    return (vertical ? x : y) + guide.value;
  }

  private renderGuide(guide: Guide, visible: VisibleWorldRect): void {
    const stage = this.instance.getStage();

    const value = this.getWorldValue(guide);

    let points: number[] = [];
    if (guide.orientation === GUIDE_ORIENTATION.VERTICAL) {
      points = [value, visible.y, value, visible.y + visible.height];
    }
    if (guide.orientation === GUIDE_ORIENTATION.HORIZONTAL) {
      points = [visible.x, value, visible.x + visible.width, value];
    }

    let createGuide = true;
    const guideNode = stage.findOne(`#${guide.guideId}`) as
      | Konva.Line
      | undefined;
    if (guideNode) {
      const dragged = guideNode.isDragging();
      // the pointer owns the position of a dragged guide: only its length changes
      if (dragged) {
        const current = guideNode.points();
        const across = guide.orientation === GUIDE_ORIENTATION.VERTICAL ? 0 : 1;
        points[across] = current[across];
        points[across + 2] = current[across + 2];
      }
      guideNode.setAttrs({
        ...(!dragged && { x: 0, y: 0 }),
        points,
        hitStrokeWidth: this.getHitWidth(guide),
        ...this.getLineAttrs(guide, this.getGuideState(guide)),
        guide,
        draggable: this.isInteractive(guide),
        listening: this.isInteractive(guide),
      });
      // a pan or zoom would take it away from the pointer
      if (dragged) this.followPointer(guideNode);
      createGuide = false;
    }

    if (createGuide) {
      this.createGuideNode(guide, points);
    }
  }

  private getPointerOn(guideNode: Konva.Line): number | undefined {
    const pointer = this.instance.getStage().getRelativePointerPosition?.();
    const guide = guideNode.getAttr('guide') as Guide;

    return guide.orientation === GUIDE_ORIENTATION.VERTICAL
      ? pointer?.x
      : pointer?.y;
  }

  // Konva keeps the pressed offset in screen pixels, which a zoom makes wrong
  private followPointer(guideNode: Konva.Line): void {
    const offset = guideNode.getAttr(GRAB_OFFSET_ATTR) as number | undefined;
    if (offset === undefined) return;

    const pointer = this.getPointerOn(guideNode);
    if (pointer === undefined) return;

    const guide = guideNode.getAttr('guide') as Guide;
    const vertical = guide.orientation === GUIDE_ORIENTATION.VERTICAL;
    const position = roundNumber(
      pointer + offset - guideNode.points()[vertical ? 0 : 1]
    );

    if (vertical) guideNode.x(position);
    else guideNode.y(position);
  }

  renderCustomGuides(containerId: string): void {
    const noStaticGuides = () => [];
    const getStaticGuides = this.config.getStaticGuides ?? noStaticGuides;

    const staticGuides = getStaticGuides({
      instance: this.instance,
      containerId,
    });

    const hasAnyGuides = Object.values(this.customGuides ?? {}).some(
      (arr) => arr.length
    );

    if (hasAnyGuides) {
      this.guidesRenderLayer.listening(true);
    }

    const guides = [
      ...(this.customGuides?.[containerId] ?? []),
      ...staticGuides,
    ].filter(
      (guide) => guide.kind !== GUIDE_KIND.STATIC || this.areStaticGuidesShown()
    );

    this.removeStaleGuideNodes(containerId, guides);
    this.renderGuides(containerId, guides);
    this.updateValueTag();
  }

  // Nodes are kept between renders, as destroying a pressed or dragged one ends
  // its drag: only those whose guide is gone are removed
  private removeStaleGuideNodes(containerId: string, guides: Guide[]): void {
    const ids = new Set(guides.map((guide) => guide.guideId));

    for (const node of this.guidesRenderLayer.find('.custom-snap-guide')) {
      const guide = node.getAttr('guide') as Guide | undefined;
      if (guide?.containerId !== containerId || ids.has(guide.guideId)) {
        continue;
      }
      if (
        node.getAttr(UNSAVED_COPY_ATTR) &&
        this.containerExists(containerId)
      ) {
        continue;
      }

      if (this.hoveredGuideId === guide.guideId) {
        this.hoveredGuideId = null;
      }
      node.destroy();
    }
  }

  private renderGuides(containerId: string, guides: Guide[]): void {
    const stage = this.instance.getStage();
    const stageVisible = this.getVisibleStageRect(stage);

    for (const guide of guides) {
      let containerRect = stageVisible;
      if (guide.containerId !== this.instance.getMainLayer()?.id()) {
        const containerNode = stage.findOne(
          `#${guide.containerId}`
        ) as Konva.Node;
        if (containerNode) {
          containerRect = containerNode.getClientRect({ relativeTo: stage });
        }
      }

      this.renderGuide(guide, containerRect);
    }

    this.guidesRenderLayer.listening(true);
    this.guidesRenderLayer.batchDraw();
    this.guidesRenderLayer.show();
  }

  private onNodesSelectedChange(nodes: WeaveSelection[]): void {
    if (nodes.length > 0) {
      this.selectedGuide = null;

      this.renderAllVisibleCustomGuides();
    }
  }

  private pointerClickHandler(e: KonvaEventObject<PointerEvent, Stage>): void {
    const stage = this.instance.getStage();

    if (e.target === stage && !this.isDragging) {
      this.selectGuide(null);
    }
  }

  private arrowKeysHandler(e: KeyboardEvent): void {
    const isShiftPressed = e.shiftKey || e.code === 'Shift';

    if ((e.code === 'Backspace' || e.code === 'Delete') && this.selectedGuide) {
      this.deleteGuide(this.selectedGuide);
    }

    if (e.code === 'ArrowUp') {
      this.handleSelectedGuideMovement(MOVE_ORIENTATION.UP, {
        isShiftPressed,
      });
    }
    if (e.code === 'ArrowLeft') {
      this.handleSelectedGuideMovement(MOVE_ORIENTATION.LEFT, {
        isShiftPressed,
      });
    }
    if (e.code === 'ArrowRight') {
      this.handleSelectedGuideMovement(MOVE_ORIENTATION.RIGHT, {
        isShiftPressed,
      });
    }
    if (e.code === 'ArrowDown') {
      this.handleSelectedGuideMovement(MOVE_ORIENTATION.DOWN, {
        isShiftPressed,
      });
    }
  }

  toggleCustomGuides(containerId: string): void {
    const stage = this.instance.getStage();

    if (this.customGuidesVisible?.[containerId]) {
      this.customGuidesVisible[containerId] = false;

      this.selectedGuide = null;
      this.hideCustomGuides(containerId);
    } else {
      this.customGuidesVisible[containerId] = true;

      this.renderCustomGuides(containerId);
    }

    if (this.noGuidesVisible() && this.setupEvents) {
      stage.container().removeEventListener('keydown', this.handleArrowKeys);
      stage.off('pointerclick', this.handlePointerClick);
      stage.off('dragstart', this.handleDragStart);
      this.lockedGuides.detach();
      this.instance.removeEventListener(
        'onNodesChange',
        this.handleOnNodesSelectedChange
      );
      this.instance.removeEventListener(
        'onStageMove',
        this.handleStagePanChange
      );
      this.instance.removeEventListener('onZoomChange', this.handleZoomChange);
      this.setupEvents = false;
    }
    if (!this.noGuidesVisible() && !this.setupEvents) {
      stage.container().addEventListener('keydown', this.handleArrowKeys, {
        signal: this.instance.getEventsController().signal,
      });
      stage.on('pointerclick', this.handlePointerClick);
      stage.on('dragstart', this.handleDragStart);
      this.lockedGuides.attach();
      this.instance.addEventListener(
        'onNodesChange',
        this.handleOnNodesSelectedChange
      );
      this.instance.addEventListener('onStageMove', this.handleStagePanChange);
      this.instance.addEventListener('onZoomChange', this.handleZoomChange);
      this.setupEvents = true;
    }

    this.instance.emitEvent('snappingManager:onCustomGuidesChange', {
      guides: this.customGuides,
      visibility: this.customGuidesVisible,
    });
  }

  /** Shows or hides the guides of a container. */
  setCustomGuidesVisible(containerId: string, visible: boolean): void {
    if (this.isCustomGuidesVisible(containerId) !== visible) {
      this.toggleCustomGuides(containerId);
    }
  }

  /**
   * Sets a check asked when a dragged guide is dropped: if it returns `true`
   * the guide is deleted. `null` removes it.
   */
  setDeleteOnDrop(handler: ((guide: Guide) => boolean) | null): void {
    this.deleteOnDrop = handler;
  }

  /** Makes a drag that starts with `Alt` move a copy of the guide. */
  setDuplicateOnAltDrag(enabled: boolean): void {
    this.duplicateOnAltDrag = enabled;
  }

  /**
   * Locks or unlocks all custom guides for this user. Locked guides cannot be
   * selected, dragged, moved or deleted by the user; calls from the
   * application and changes from other users still apply. Locking clears the
   * selected guide and cancels a drag in progress.
   */
  setCustomGuidesLocked(locked: boolean): void {
    if (this.lock.locked === locked) return;
    this.lock.locked = locked;

    if (locked) {
      this.releaseGuides();
    } else {
      this.lockedGuides.cancelAttempt();
      this.hoverLockedGuide(null);
    }
    this.renderAllVisibleCustomGuides();

    this.instance.emitEvent<WeaveNodesSnappingOnCustomGuidesLockedChangeEvent>(
      'snappingManager:onCustomGuidesLockedChange',
      { locked }
    );
  }

  /** Whether the custom guides are locked. */
  areCustomGuidesLocked(): boolean {
    return this.lock.locked;
  }

  private isInteractive(guide: Guide): boolean {
    return guide.kind === GUIDE_KIND.CUSTOM && !this.lock.locked;
  }

  // ends what the user was doing with a guide, without writing anything
  private releaseGuides(): void {
    for (const node of this.guidesRenderLayer.find('.custom-snap-guide')) {
      if ((node.getAttr('guide') as Guide).kind !== GUIDE_KIND.CUSTOM) continue;
      // a drag stopped like this has no pointer event, so it saves nothing
      if (node.isDragging()) node.stopDrag();
      node.draggable(false);
    }
    this.guideDistanceToTargetInfo?.cleanupTarget();
    this.cleanupDistanceGuide();

    const { style } = this.instance.getStage().container();
    if (style.cursor === 'ew-resize' || style.cursor === 'ns-resize') {
      style.cursor = 'default';
    }

    this.hoveredGuideId = null;
    if (this.selectedGuide) this.selectGuide(null);
  }

  private handleSelectedGuideMovement(
    movementOrientation: MoveOrientation,
    { isShiftPressed }: { isShiftPressed: boolean }
  ): void {
    const stage = this.instance.getStage();

    const movementDelta = isShiftPressed
      ? this.config.movement.shiftDelta
      : this.config.movement.delta;

    if (!this.selectedGuide) {
      return;
    }

    const guideNode = stage.findOne(
      `#${this.selectedGuide.guideId}`
    ) as Konva.Line;
    if (!guideNode) {
      return;
    }

    if (!guideNode) {
      return;
    }

    const guide = guideNode.getAttr('guide') as Guide;

    switch (movementOrientation) {
      case 'up': {
        if (guide.orientation === GUIDE_ORIENTATION.VERTICAL) {
          break;
        }

        const editedGuide = {
          ...guide,
          value: roundNumber(guide.value - movementDelta),
        };

        this.editCustomGuide(editedGuide);

        this.renderAllVisibleCustomGuides();
        return;
      }
      case 'down': {
        if (guide.orientation === GUIDE_ORIENTATION.VERTICAL) {
          break;
        }

        const editedGuide = {
          ...guide,
          value: roundNumber(guide.value + movementDelta),
        };

        this.editCustomGuide(editedGuide);

        this.renderAllVisibleCustomGuides();
        return;
      }
      case 'left': {
        if (guide.orientation === GUIDE_ORIENTATION.HORIZONTAL) {
          break;
        }

        const editedGuide = {
          ...guide,
          value: roundNumber(guide.value - movementDelta),
        };

        this.editCustomGuide(editedGuide);

        this.renderAllVisibleCustomGuides();
        return;
      }
      case 'right': {
        if (guide.orientation === GUIDE_ORIENTATION.HORIZONTAL) {
          break;
        }

        const editedGuide = {
          ...guide,
          value: roundNumber(guide.value + movementDelta),
        };

        this.editCustomGuide(editedGuide);

        this.renderAllVisibleCustomGuides();
        return;
      }
    }
  }

  private getVisibleStageRect(stage: Konva.Stage): VisibleWorldRect {
    const scaleX = stage.scaleX();
    const scaleY = stage.scaleY();
    const pos = stage.position();

    return {
      x: -pos.x / scaleX,
      y: -pos.y / scaleY,
      width: stage.width() / scaleX,
      height: stage.height() / scaleY,
    };
  }

  private noGuidesVisible(): boolean {
    return Object.keys(this.customGuidesVisible).every(
      (key) => !this.customGuidesVisible[key]
    );
  }

  isCustomGuidesVisible(containerId: string): boolean {
    return this.customGuidesVisible[containerId] ?? false;
  }

  getCustomGuidesOfContainer(containerId: string): Guide[] {
    return this.customGuides[containerId] || [];
  }

  selectGuide(guide: Guide | null): void {
    if (this.lock.locked && guide?.kind === GUIDE_KIND.CUSTOM) return;

    this.selectedGuide = guide;

    const nodesSelectionPlugin = this.getNodesSelectionPlugin();
    if (nodesSelectionPlugin && guide) {
      nodesSelectionPlugin.setSelectedNodes([]);
    }

    if (guide && !this.isCustomGuidesVisible(guide.containerId)) {
      this.toggleCustomGuides(guide.containerId);
    }
    this.renderAllVisibleCustomGuides();

    this.instance.emitEvent('snappingManager:onCustomGuideSelected', {
      guide,
    });
    this.instance.emitEvent('snappingManager:onCustomGuideSelectedChange', {
      selectedGuide: this.selectedGuide,
    });
  }

  private createGuideNode(guide: Guide, points: number[]): void {
    const stage = this.instance.getStage();

    const guideNode = new Konva.Line({
      id: guide.guideId,
      name: 'custom-snap-guide',
      points,
      hitStrokeWidth: this.getHitWidth(guide),
      ...this.getLineAttrs(guide, this.getGuideState(guide)),
      guide,
      draggable: this.isInteractive(guide),
      // static and locked guides cannot be selected: clicks reach what is under
      listening: this.isInteractive(guide),
    });

    // the node's guide is newer than the one it was created with
    const getGuide = (): Guide =>
      (guideNode.getAttr('guide') as Guide | undefined) ?? guide;
    // set while the node is dragged as a copy of this guide
    let duplicated: Guide | null = null;

    const handleCursor = () => {
      const isEditable = guide.kind === GUIDE_KIND.CUSTOM;

      if (!isEditable) {
        stage.container().style.cursor = 'pointer';
      }
      if (isEditable && guide.orientation === GUIDE_ORIENTATION.VERTICAL) {
        stage.container().style.cursor = 'ew-resize';
      }
      if (isEditable && guide.orientation === GUIDE_ORIENTATION.HORIZONTAL) {
        stage.container().style.cursor = 'ns-resize';
      }
    };

    guideNode.on('pointerover', () => {
      handleCursor();
      this.setHoveredGuide(getGuide(), true);
    });
    guideNode.on('pointerout', () => {
      this.setHoveredGuide(getGuide(), false);
    });
    guideNode.on('pointerdown', () => {
      handleCursor();

      this.deselectAllGuides();

      guideNode.setAttrs(this.getLineAttrs(guide, 'selected'));

      const nodesSelectionPlugin = this.getNodesSelectionPlugin();

      const current = getGuide();

      // Define target for distance info
      this.guideDistanceToTargetInfo.handleTarget(current);

      this.selectedGuide = current;

      nodesSelectionPlugin?.setSelectedNodes([]);

      if (current && !this.isCustomGuidesVisible(current.containerId)) {
        this.toggleCustomGuides(current.containerId);
      }

      this.instance.emitEvent('snappingManager:onCustomGuideSelected', {
        guide: current,
      });
      this.instance.emitEvent('snappingManager:onCustomGuideSelectedChange', {
        selectedGuide: this.selectedGuide,
      });
    });
    guideNode.on('pointerup', () => {
      const isEditable = guide.kind === GUIDE_KIND.CUSTOM;

      this.guideDistanceToTargetInfo.cleanupTarget();

      if (!isEditable) {
        stage.container().style.cursor = 'pointer';
      }
      if (isEditable && guide.orientation === GUIDE_ORIENTATION.VERTICAL) {
        stage.container().style.cursor = 'ew-resize';
      }
      if (isEditable && guide.orientation === GUIDE_ORIENTATION.HORIZONTAL) {
        stage.container().style.cursor = 'ns-resize';
      }
    });
    guideNode.on('pointermove', () => {
      const isEditable = guide.kind === GUIDE_KIND.CUSTOM;

      if (!isEditable) {
        stage.container().style.cursor = 'pointer';
      }
      if (isEditable && guide.orientation === GUIDE_ORIENTATION.VERTICAL) {
        stage.container().style.cursor = 'ew-resize';
      }
      if (isEditable && guide.orientation === GUIDE_ORIENTATION.HORIZONTAL) {
        stage.container().style.cursor = 'ns-resize';
      }
    });
    guideNode.on('mousedown touchstart', () => {
      const pointer = this.getPointerOn(guideNode);
      if (pointer === undefined) return;

      const across = guide.orientation === GUIDE_ORIENTATION.VERTICAL ? 0 : 1;
      guideNode.setAttr(GRAB_OFFSET_ATTR, guideNode.points()[across] - pointer);
    });
    let fixedAxisValue = 0;
    guideNode.on('dragstart', (e) => {
      this.isDragging = true;
      duplicated = null;
      // the drop target that deletes is at the edge, where panning starts
      guideNode.setAttr(WEAVE_NO_EDGE_PAN_ATTR, !!this.deleteOnDrop);
      if (guide.orientation === GUIDE_ORIENTATION.VERTICAL) {
        fixedAxisValue = roundNumber(guideNode.y());
      }
      if (guide.orientation === GUIDE_ORIENTATION.HORIZONTAL) {
        fixedAxisValue = roundNumber(guideNode.x());
      }
      if (this.duplicateOnAltDrag && e?.evt?.altKey) {
        duplicated = getGuide();
        this.turnIntoCopy(guideNode);
      }
    });
    guideNode.on('dragmove', (e) => {
      // the rulers show the value while it moves
      this.valueTag?.destroy();
      if (guide.orientation === GUIDE_ORIENTATION.VERTICAL) {
        guideNode.y(fixedAxisValue);
        guideNode.x(roundNumber(guideNode.x()));
      }
      if (guide.orientation === GUIDE_ORIENTATION.HORIZONTAL) {
        guideNode.x(fixedAxisValue);
        guideNode.y(roundNumber(guideNode.y()));
      }
      this.followPointer(guideNode);

      const isOptionAltPressed = e.evt.altKey;

      if (isOptionAltPressed && this.isDragging) {
        this.handleDistanceGuide(isOptionAltPressed);
      }
    });
    guideNode.on('dragend', (e) => {
      this.isDragging = false;

      this.cleanupDistanceGuide();

      // destroying a dragged node ends its drag without a pointer event
      const released = !!e?.evt && e.evt.type !== 'touchcancel';
      if (!released) {
        this.guideDistanceToTargetInfo.cleanupTarget();
      }

      if (duplicated) {
        this.endDuplicate(guideNode, duplicated, !released);
        duplicated = null;
        return;
      }

      if (!released) {
        // back to where it was, when the node is not being destroyed
        if (e?.evt) this.renderAllVisibleCustomGuides();
        return;
      }

      const current = getGuide();

      if (this.deleteOnDrop?.(current)) {
        // destroying the node now would keep `dragend` from reaching the stage
        queueMicrotask(() => this.deleteGuide(current));
        return;
      }

      const value = this.getDroppedValue(guideNode, current);
      guideNode.x(0);
      guideNode.y(0);
      this.editCustomGuide({ ...current, value });

      this.renderAllVisibleCustomGuides();
    });

    this.guidesRenderLayer.add(guideNode);
  }

  // the position of a dragged guide, relative to its frame when it has one
  private getDroppedValue(guideNode: Konva.Line, guide: Guide): number {
    const stage = this.instance.getStage();
    const container =
      guide.containerId === this.instance.getMainLayer()?.id()
        ? undefined
        : stage.findOne(`#${guide.containerId}`);
    const offset = container?.getClientRect({ relativeTo: stage }) ?? {
      x: 0,
      y: 0,
    };
    const rect = guideNode.getClientRect({
      relativeTo: stage,
      skipStroke: true,
    });

    return guide.orientation === GUIDE_ORIENTATION.VERTICAL
      ? roundNumber(rect.x - offset.x)
      : roundNumber(rect.y - offset.y);
  }

  // The dragged node takes a new guide, not stored until it is dropped, and
  // the original is drawn again because it has no node
  private turnIntoCopy(guideNode: Konva.Line): void {
    const copy: Guide = {
      ...(guideNode.getAttr('guide') as Guide),
      guideId: nanoid(10),
    };

    guideNode.setAttrs({
      id: copy.guideId,
      guide: copy,
      [UNSAVED_COPY_ATTR]: true,
    });
    this.hoveredGuideId = null;
    this.selectedGuide = copy;
    this.renderAllVisibleCustomGuides();
    this.instance.emitEvent('snappingManager:onCustomGuideSelectedChange', {
      selectedGuide: copy,
    });
  }

  private endDuplicate(
    guideNode: Konva.Line,
    original: Guide,
    interrupted: boolean
  ): void {
    const copy = guideNode.getAttr('guide') as Guide;
    const value = this.getDroppedValue(guideNode, copy);
    const discard =
      !!this.deleteOnDrop?.(copy) || interrupted || value === original.value;

    // destroying the node now would keep `dragend` from reaching the stage
    queueMicrotask(() => {
      guideNode.destroy();

      if (!discard) {
        const saved = { ...copy, value };
        this.saveCustomGuide(saved);
        this.selectGuide(saved);
        return;
      }

      // another user may have deleted the original meanwhile
      const kept = this.customGuides[original.containerId]?.find(
        (guide) => guide.guideId === original.guideId
      );
      this.selectGuide(kept ?? null);
    });
  }

  getSelectedGuide(): Guide | null {
    return this.selectedGuide;
  }

  deleteGuide(guide: Guide): void {
    if (guide.kind === GUIDE_KIND.CUSTOM) {
      this.deleteCustomGuide(guide);
    }

    const guideNode = this.guidesRenderLayer.findOne(`#${guide.guideId}`);
    if (guideNode) {
      guideNode.destroy();
    }

    if (
      this.selectedGuide?.guideId === guide.guideId &&
      guide.kind === GUIDE_KIND.CUSTOM
    ) {
      this.selectedGuide = null;
    }

    this.renderAllVisibleCustomGuides();
  }

  private getNodesSelectionPlugin(): WeaveNodesSelectionPlugin | undefined {
    return this.instance.getPlugin<WeaveNodesSelectionPlugin>(
      WEAVE_NODES_SELECTION_KEY
    );
  }

  private deselectAllGuides(): void {
    const stage = this.instance.getStage();

    const guideNodes = stage.find('.custom-snap-guide');
    guideNodes.forEach((n) => {
      n.setAttrs(this.getLineAttrs(n.getAttr('guide') as Guide, 'default'));
    });
  }

  private getHitWidth(guide: Guide): number {
    const { strokeWidth } =
      this.config.style[guide.kind as GuideKindOnlyCustomOrStatic].default;

    return (
      (Math.max(strokeWidth, 0.8) * 10) / this.instance.getStage().scaleX()
    );
  }

  private handleDistanceGuide(isOptionAltPressed: boolean): void {
    const guide = this.selectedGuide;

    if (!guide) {
      return;
    }

    this.guideDistanceToTargetInfo.handleDistanceLine(
      guide,
      isOptionAltPressed
    );
  }

  private cleanupDistanceGuide(): void {
    this.guideDistanceToTargetInfo?.cleanup();
  }
}
