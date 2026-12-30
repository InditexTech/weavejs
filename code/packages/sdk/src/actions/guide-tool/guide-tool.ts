// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import { WEAVE_OVERLAY_LAYER_ATTR } from '@/constants';
import { nanoid } from 'nanoid';
import type {
  GuideToolActionConfig,
  GuideToolActionParams,
  GuideToolActionState,
  GuideToolActionTriggerParams,
  GuideToolPlacingGuide,
} from './types';
import {
  DEFAULT_GUIDE_TOOL_ACTION_CONFIG,
  GUIDE_TOOL_ACTION_NAME,
  GUIDE_TOOL_STATE,
} from './constants';
import type { BoundingBox } from '@inditextech/weave-types';
import Konva from 'konva';
import type { WeaveNodesSnappingPlugin } from '@/plugins/nodes-snapping/nodes-snapping';
import {
  GUIDE_KIND,
  GUIDE_ORIENTATION,
  WEAVE_NODES_SNAPPING_PLUGIN_KEY,
} from '@/plugins/nodes-snapping/constants';
import type {
  Guide,
  GuideOrientation,
  VisibleWorldRect,
} from '@/plugins/nodes-snapping/types';
import { WeaveNodesSnappingGuideDistanceToTargetInfo } from '@/plugins/nodes-snapping/nodes-snapping.guide-distance-to-target-info';
import { roundNumber } from '@/plugins/nodes-snapping/utils';
import { WeaveAction } from '../action';
import { mergeExceptArrays } from '@/utils/utils';
import type { WeaveNodesSelectionPlugin } from '@/plugins/nodes-selection/nodes-selection';
import { WEAVE_NODES_SELECTION_KEY } from '@/plugins/nodes-selection/constants';

export class WeaveGuideToolAction extends WeaveAction {
  protected config!: GuideToolActionConfig;
  protected initialized!: boolean;
  protected state!: GuideToolActionState;
  protected guide!: Guide | undefined;
  protected guideLine!: Konva.Line | undefined;
  protected container!: Konva.Layer | Konva.Group | undefined;
  protected cancelAction!: () => void;
  protected guideDistanceToTargetInfo!: WeaveNodesSnappingGuideDistanceToTargetInfo;
  private returnTo: string | undefined;
  onPropsChange = undefined;

  constructor(params?: GuideToolActionParams) {
    super();

    this.config = mergeExceptArrays(
      DEFAULT_GUIDE_TOOL_ACTION_CONFIG,
      params?.config ?? {}
    );

    this.initialize();
  }

  onInit() {
    this.guideDistanceToTargetInfo =
      new WeaveNodesSnappingGuideDistanceToTargetInfo(this.instance, {
        config: {
          style: this.config.style.targetDistance,
        },
      });
  }

  initialize(): void {
    this.initialized = false;
    this.state = GUIDE_TOOL_STATE.IDLE;
    this.guideLine = undefined;
    this.guide = undefined;
    this.container = undefined;
  }

  getName(): string {
    return GUIDE_TOOL_ACTION_NAME;
  }

  private setupEvents() {
    const stage = this.instance.getStage();

    window.addEventListener(
      'keyup',
      (e) => {
        const isOptionAltPressed = e.key === 'Alt' || e.key === 'Option';

        if (isOptionAltPressed) {
          this.guideDistanceToTargetInfo.cleanup();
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

        if (
          isOptionAltPressed &&
          this.instance.getActiveAction() === GUIDE_TOOL_ACTION_NAME &&
          this.state === GUIDE_TOOL_STATE.ADDING
        ) {
          this.moveGuide(true);
        }

        // The listener outlives the tool: leave the keys to the rest of the
        // application unless a guide is being placed.
        if (
          this.instance.getActiveAction() !== GUIDE_TOOL_ACTION_NAME ||
          this.state !== GUIDE_TOOL_STATE.ADDING
        ) {
          return;
        }

        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          this.discard();
          return;
        }

        if (e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          this.commit();
        }
      },
      { signal: this.instance.getEventsController().signal }
    );

    stage.on('pointermove', (e) => {
      if (this.state === GUIDE_TOOL_STATE.IDLE) return;

      this.setCursor();

      if (
        this.instance.getActiveAction() === GUIDE_TOOL_ACTION_NAME &&
        this.state === GUIDE_TOOL_STATE.ADDING
      ) {
        const isOptionAltPressed = e.evt.altKey;
        this.moveGuide(isOptionAltPressed);
      }
    });

    stage.on('pointerup', () => {
      if (this.state === GUIDE_TOOL_STATE.IDLE) return;

      this.setCursor();

      if (
        this.instance.getActiveAction() === GUIDE_TOOL_ACTION_NAME &&
        this.state === GUIDE_TOOL_STATE.ADDING
      ) {
        this.commit();
      }
    });

    this.initialized = true;
  }

  private setState(state: GuideToolActionState) {
    this.state = state;
  }

  private addGuide(orientation: GuideOrientation) {
    this.setCursor();

    this.instance.emitEvent<undefined>('onAddingGuide');

    this.setState(GUIDE_TOOL_STATE.ADDING);

    this.guide = {
      guideId: nanoid(10),
      orientation,
      value: 0,
      kind: GUIDE_KIND.CUSTOM,
      containerId: '',
      persist: true,
    };

    this.guideDistanceToTargetInfo.handleTarget(this.guide);

    const stage = this.instance.getStage();
    const visible = this.getVisibleStageRect(stage);

    const { mousePoint, container } = this.instance.getMousePointer();
    this.container = container as Konva.Layer | Konva.Group;

    const utilityLayer = this.instance.getUtilityLayer();

    if (!utilityLayer) {
      this.cancelAction();
      return;
    }

    let containerRect: BoundingBox | undefined = undefined;
    if (this.container !== this.instance.getMainLayer()) {
      containerRect = (this.container as Konva.Node).getClientRect({
        relativeTo: stage,
      });
    }

    // Over a frame `mousePoint` is relative to the frame, the line is not.
    const point = containerRect
      ? stage.getRelativePointerPosition()
      : mousePoint;

    let addGuide = false;
    let lineSegments: number[] = [];
    if (point && this.guide?.orientation === GUIDE_ORIENTATION.VERTICAL) {
      if (containerRect) {
        lineSegments = [
          point.x,
          containerRect.y,
          point.x,
          containerRect.y + containerRect.height,
        ];
      } else {
        lineSegments = [
          point.x,
          visible.y,
          point.x,
          visible.y + visible.height,
        ];
      }

      addGuide = true;
    }

    if (point && this.guide?.orientation === GUIDE_ORIENTATION.HORIZONTAL) {
      if (containerRect) {
        lineSegments = [
          containerRect.x,
          point.y,
          containerRect.x + containerRect.width,
          point.y,
        ];
      } else {
        lineSegments = [visible.x, point.y, visible.x + visible.width, point.y];
      }

      addGuide = true;
    }

    if (addGuide) {
      this.guideLine = new Konva.Line({
        id: this.guide.guideId,
        name: 'snap-guide',
        [WEAVE_OVERLAY_LAYER_ATTR]: true,
        points: lineSegments,
        stroke: this.config.style.guide.stroke,
        strokeWidth: this.config.style.guide.strokeWidth / stage.scaleX(),
        opacity: this.config.style.guide.opacity,
        dash: this.config.style.guide.dash?.map((d) => d / stage.scaleX()),
        draggable: false,
        listening: false,
      });
      utilityLayer.add(this.guideLine);
      utilityLayer.batchDraw();
    }
  }

  private moveGuide(isOptionAltPressed: boolean) {
    if (!this.guide) return;

    const stage = this.instance.getStage();
    const visible = this.getVisibleStageRect(stage);

    const { mousePoint, container } = this.instance.getMousePointer();
    this.container = container as Konva.Layer | Konva.Group;

    let containerRect = undefined;
    if (this.container !== this.instance.getMainLayer()) {
      containerRect = (this.container as Konva.Node).getClientRect({
        relativeTo: stage,
      });
    }

    if (
      this.guideLine &&
      mousePoint &&
      this.guide.orientation === GUIDE_ORIENTATION.VERTICAL
    ) {
      if (containerRect) {
        const pointerPosition = stage.getRelativePointerPosition();

        if (!pointerPosition) return;

        this.guideLine.points([
          roundNumber(pointerPosition.x),
          containerRect.y,
          roundNumber(pointerPosition.x),
          containerRect.y + containerRect.height,
        ]);
      } else {
        this.guideLine.points([
          roundNumber(mousePoint.x),
          visible.y,
          roundNumber(mousePoint.x),
          visible.y + visible.height,
        ]);
      }
    }

    if (
      this.guideLine &&
      mousePoint &&
      this.guide.orientation === GUIDE_ORIENTATION.HORIZONTAL
    ) {
      if (containerRect) {
        const pointerPosition = stage.getRelativePointerPosition();

        if (!pointerPosition) return;

        this.guideLine.points([
          containerRect.x,
          roundNumber(pointerPosition.y),
          containerRect.x + containerRect.width,
          roundNumber(pointerPosition.y),
        ]);
      } else {
        this.guideLine.points([
          visible.x,
          roundNumber(mousePoint.y),
          visible.x + visible.width,
          roundNumber(mousePoint.y),
        ]);
      }
    }

    this.guideDistanceToTargetInfo.cleanup();
    this.guideDistanceToTargetInfo.handleDistanceLine(
      this.guide,
      isOptionAltPressed
    );
  }

  /** Saves the guide being placed and leaves the tool. */
  commit(): void {
    if (this.state !== GUIDE_TOOL_STATE.ADDING) return;

    this.setState(GUIDE_TOOL_STATE.ADDED);
    this.instance.emitEvent<undefined>('onAddedGuide');
    this.cancelAction();
  }

  /** Leaves the tool without saving the guide being placed. */
  discard(): void {
    if (this.state !== GUIDE_TOOL_STATE.ADDING) return;

    this.setState(GUIDE_TOOL_STATE.NOT_ADDED);
    this.cancelAction();
  }

  /** The guide being placed, `null` when there is none. */
  getPlacingGuide(): GuideToolPlacingGuide | null {
    if (
      this.state !== GUIDE_TOOL_STATE.ADDING ||
      !this.guide ||
      !this.guideLine ||
      !this.container
    ) {
      return null;
    }

    const axis = this.guide.orientation === GUIDE_ORIENTATION.VERTICAL ? 0 : 1;
    const value = roundNumber(this.guideLine.points()[axis]);
    const containerId = this.container.id();

    let frameValue: number | null = null;
    if (containerId !== this.instance.getMainLayer()?.id()) {
      const rect = (this.container as Konva.Node).getClientRect({
        relativeTo: this.instance.getStage(),
      });
      frameValue = roundNumber(value - (axis === 0 ? rect.x : rect.y));
    }

    return {
      orientation: this.guide.orientation,
      containerId,
      value,
      frameValue,
    };
  }

  trigger(cancelAction: () => void, params: GuideToolActionTriggerParams) {
    if (!this.instance) {
      throw new Error('Instance not defined');
    }

    if (!this.initialized) {
      this.setupEvents();
    }
    const stage = this.instance.getStage();

    stage.container().tabIndex = 1;
    stage.container().focus();

    this.cancelAction = cancelAction;
    this.returnTo = params.returnTo;

    if (!this.getSnappingManagerPlugin()) {
      console.warn(
        'Snapping Manager Plugin not found. Guide Tool requires Snapping Manager Plugin to work properly.'
      );
      this.cancelAction();
      return;
    }

    if (!this.instance.getUtilityLayer()) {
      console.warn(
        'Utility layer not found. Guide Tool requires a utility layer to work properly.'
      );
      this.cancelAction();
      return;
    }

    this.getSnappingManagerPlugin()
      ?.getGuidesManager()
      .renderAllVisibleCustomGuides();

    this.addGuide(params.orientation);
  }

  cleanup() {
    const stage = this.instance.getStage();

    this.guideDistanceToTargetInfo.cleanup();
    this.guideDistanceToTargetInfo.cleanupTarget();

    stage.container().style.cursor = 'default';

    // Anything but a confirmed guide is discarded, also when another action
    // takes over while it is being placed.
    if (this.state !== GUIDE_TOOL_STATE.ADDED && this.guide && this.guideLine) {
      this.guideLine.destroy();

      this.getSnappingManagerPlugin()
        ?.getGuidesManager()
        .renderAllVisibleCustomGuides();
    }

    if (
      this.state === GUIDE_TOOL_STATE.ADDED &&
      this.guide &&
      this.guideLine &&
      this.container
    ) {
      let guideContainer = this.container;
      if (this.container === this.instance.getMainLayer()) {
        guideContainer = stage;
      }

      let offset: Konva.Vector2d = { x: 0, y: 0 };
      const containerRect = guideContainer.getClientRect({
        relativeTo: stage,
      });
      if (this.container.id() !== this.instance.getMainLayer()?.id()) {
        offset = {
          x: containerRect.x,
          y: containerRect.y,
        };
      }

      const nodeRect = this.guideLine.getClientRect({
        relativeTo: stage,
        skipStroke: true,
      });

      // it has the id of the guide, so a redraw would take it for the guide
      this.guideLine.destroy();

      const snappingManager = this.getSnappingManagerPlugin();
      if (nodeRect && snappingManager) {
        const guidesManager = snappingManager.getGuidesManager();

        const valueX = roundNumber(nodeRect.x - offset.x);
        const valueY = roundNumber(nodeRect.y - offset.y);

        guidesManager.saveCustomGuide({
          ...this.guide,
          value:
            this.guide.orientation === GUIDE_ORIENTATION.VERTICAL
              ? valueX
              : valueY,
          containerId: this.container.id(),
        });

        // showing the guides draws them; guides already shown need a redraw
        if (guidesManager.isCustomGuidesVisible(this.container.id())) {
          guidesManager.renderAllVisibleCustomGuides();
        } else {
          guidesManager.toggleCustomGuides(this.container.id());
        }
      }
    }

    const next =
      this.returnTo ??
      (this.getNodeSelectionPlugin() ? 'selectionTool' : undefined);
    this.returnTo = undefined;

    this.guide = undefined;
    this.guideLine = undefined;
    this.container = undefined;
    this.setState(GUIDE_TOOL_STATE.IDLE);

    if (next) {
      this.instance.triggerAction(next);
    }
  }

  private getNodeSelectionPlugin() {
    return this.instance.getPlugin<WeaveNodesSelectionPlugin>(
      WEAVE_NODES_SELECTION_KEY
    );
  }

  private getSnappingManagerPlugin() {
    return this.instance.getPlugin<WeaveNodesSnappingPlugin>(
      WEAVE_NODES_SNAPPING_PLUGIN_KEY
    );
  }

  private setCursor() {
    const stage = this.instance.getStage();
    stage.container().style.cursor = 'crosshair';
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
}
