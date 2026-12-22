// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import throttle from 'lodash/throttle';
import { WeavePlugin } from '@/plugins/plugin';
import {
  type WeaveStageZoomPluginConfig,
  type WeaveStageZoomPluginOnZoomChangeEvent,
  type WeaveStageZoomPluginParams,
  type WeaveStageZoomType,
} from './types';
import { WeaveNodesSelectionPlugin } from '../nodes-selection/nodes-selection';
import {
  WEAVE_STAGE_ZOOM_DEFAULT_CONFIG,
  WEAVE_STAGE_ZOOM_KEY,
  WEAVE_STAGE_ZOOM_TYPE,
} from './constants';
import Konva from 'konva';
import {
  getBoundingBox,
  getTopmostShadowHost,
  isInShadowDOM,
  mergeExceptArrays,
} from '@/utils/utils';
import type { WeaveContextMenuPlugin } from '../context-menu/context-menu';
import type { WeaveStageGridPlugin } from '../stage-grid/stage-grid';
import type { WeaveStagePanningPlugin } from '../stage-panning/stage-panning';
import { DEFAULT_THROTTLE_MS } from '@/constants';
import {
  beginStageMotion,
  endStageMotion,
  holdStageMotion,
} from '@/utils/stage-motion';
import type { BoundingBox } from '@inditextech/weave-types';

const WHEEL_NOTCH_DELTA = 100;
const WHEEL_IMPULSE_LIMIT = 3;
const WHEEL_LINE_HEIGHT_PX = 33;
const WHEEL_PAGE_HEIGHT_PX = 400;
const MAX_SCALE_CHANGE_PER_TICK = 0.15;
const MAX_DIRECT_SCALE_CHANGE = 0.4;

export class WeaveStageZoomPlugin extends WeavePlugin {
  protected previousPointer!: string | null;
  getLayerName = undefined;
  initLayer = undefined;
  onRender: undefined;
  private config!: WeaveStageZoomPluginConfig;
  private actualScale!: number;
  private actualStep!: number;
  private updatedMinimumZoom!: boolean;
  private pinching!: boolean;
  private zooming!: boolean;
  private isTrackpad!: boolean;
  private zoomVelocity!: number;
  private pendingImpulse = 0;
  private pendingZoomFrame: number | undefined;
  private zoomInertiaType: WeaveStageZoomType =
    WEAVE_STAGE_ZOOM_TYPE.MOUSE_WHEEL;
  defaultStep: number = 3;

  constructor(params?: WeaveStageZoomPluginParams) {
    super();

    const { config } = params ?? {};

    this.config = mergeExceptArrays(WEAVE_STAGE_ZOOM_DEFAULT_CONFIG, config);

    if (!this.config.zoomSteps.includes(this.config.defaultZoom)) {
      throw new Error(
        `Default zoom ${this.config.defaultZoom} is not in zoom steps`
      );
    }

    this.initialize();
  }

  initialize(): void {
    this.pinching = false;
    this.zooming = false;
    this.isTrackpad = false;
    this.zoomVelocity = 0;
    this.updatedMinimumZoom = false;
    this.actualStep = this.config.zoomSteps.findIndex(
      (step) => step === this.config.defaultZoom
    );
    this.actualScale = this.config.zoomSteps[this.actualStep];
    this.defaultStep = this.actualStep;
  }

  getName(): string {
    return WEAVE_STAGE_ZOOM_KEY;
  }

  onInit(): void {
    this.initEvents();

    const mainLayer = this.instance.getMainLayer();

    const handleDraw = () => {
      if (this.getStagePanningPlugin()?.isPanning()) {
        return;
      }

      this.updateMinimumZoomStep();
    };

    mainLayer?.on('draw', throttle(handleDraw, DEFAULT_THROTTLE_MS));

    this.setZoom(this.config.zoomSteps[this.actualStep]);
  }

  setZoom(scale: number, centered: boolean = true, pointer?: Konva.Vector2d) {
    const stage = this.instance.getStage();

    const mainLayer = this.instance.getMainLayer();

    if (mainLayer) {
      const oldScale = stage.scaleX();

      if (!this.zooming && !this.pinching) {
        holdStageMotion(
          stage,
          'zoom-step',
          this.config.performance,
          this.config.performance.stepSettleMs
        );
      }

      const actScale = stage.scale();
      actScale.x = scale;
      actScale.y = scale;
      stage.scale(actScale);

      this.actualScale = scale;
      this.actualStep = this.findClosestStepIndex(
        oldScale < scale ? 'zoomOut' : 'zoomIn'
      );

      this.actualScale = scale;

      if (centered) {
        const stageCenter = {
          x: stage.width() / 2,
          y: stage.height() / 2,
        };

        const relatedTo = {
          x: (stageCenter.x - stage.x()) / oldScale,
          y: (stageCenter.y - stage.y()) / oldScale,
        };

        const newPos = {
          x: stageCenter.x - relatedTo.x * scale,
          y: stageCenter.y - relatedTo.y * scale,
        };

        stage.position(newPos);
      }

      if (!centered && pointer) {
        const mousePointTo = {
          x: (pointer.x - stage.x()) / oldScale,
          y: (pointer.y - stage.y()) / oldScale,
        };

        const newPos = {
          x: pointer.x - mousePointTo.x * scale,
          y: pointer.y - mousePointTo.y * scale,
        };

        stage.position(newPos);
      }

      const plugins = this.instance.getPlugins();
      for (const pluginId of Object.keys(plugins)) {
        const pluginInstance = plugins[pluginId];
        pluginInstance.onRender?.();
      }

      const callbackParams = {
        scale,
        zoomSteps: this.config.zoomSteps,
        actualStep: this.actualStep,
        onDefaultStep: this.actualStep === this.defaultStep,
        canZoomIn: this.canZoomIn(),
        canZoomOut: this.canZoomOut(),
      };

      stage.fire('onZoomChange', {}, true);
      stage.batchDraw();

      this.instance.emitEvent<WeaveStageZoomPluginOnZoomChangeEvent>(
        'onZoomChange',
        callbackParams
      );
    }
  }

  canZoomOut(): boolean {
    if (!this.enabled) {
      return false;
    }

    const actualZoomIsStep = this.config.zoomSteps.findIndex(
      (scale) => scale === this.actualScale
    );

    if (actualZoomIsStep === -1) {
      this.actualStep = this.findClosestStepIndex('zoomIn');
    }

    return this.actualStep - 1 >= 0;
  }

  canZoomIn(): boolean {
    if (!this.enabled) {
      return false;
    }

    const actualZoomIsStep = this.config.zoomSteps.findIndex(
      (scale) => scale === this.actualScale
    );
    if (actualZoomIsStep === -1) {
      this.actualStep = this.findClosestStepIndex('zoomOut');
    }

    return this.actualStep + 1 < this.config.zoomSteps.length;
  }

  zoomToStep(step: number): void {
    if (!this.enabled) {
      return;
    }

    if (step < 0 || step >= this.config.zoomSteps.length) {
      throw new Error(`Defined step ${step} is out of bounds`);
    }

    this.actualStep = step;
    this.setZoom(this.config.zoomSteps[step]);
  }

  private findClosestStepIndex(direction: 'zoomIn' | 'zoomOut'): number {
    const nextValue = this.config.zoomSteps
      .filter((scale) =>
        direction === 'zoomIn'
          ? scale >= this.actualScale
          : scale <= this.actualScale
      )
      .sort((a, b) => (direction === 'zoomIn' ? a - b : b - a))[0];

    return this.config.zoomSteps.findIndex((scale) => scale === nextValue);
  }

  zoomIn(pointer?: Konva.Vector2d): void {
    if (!this.enabled) {
      return;
    }

    if (!this.canZoomIn()) {
      return;
    }

    const actualZoomIsStep = this.config.zoomSteps.findIndex(
      (scale) => scale === this.actualScale
    );
    if (actualZoomIsStep === -1) {
      this.actualStep = this.findClosestStepIndex('zoomIn');
    } else {
      this.actualStep += 1;
    }

    this.setZoom(
      this.config.zoomSteps[this.actualStep],
      pointer ? false : true,
      pointer
    );
  }

  zoomOut(pointer?: Konva.Vector2d): void {
    if (!this.enabled) {
      return;
    }

    if (!this.canZoomOut()) {
      return;
    }

    const actualZoomIsStep = this.config.zoomSteps.findIndex(
      (scale) => scale === this.actualScale
    );

    if (actualZoomIsStep === -1) {
      this.actualStep = this.findClosestStepIndex('zoomOut');
    } else {
      this.actualStep -= 1;
    }

    this.setZoom(
      this.config.zoomSteps[this.actualStep],
      pointer ? false : true,
      pointer
    );
  }

  updateMinimumZoomStep(): void {
    const minimumZoom = this.minimumZoom();
    if (this.updatedMinimumZoom && minimumZoom < this.config.zoomSteps[0]) {
      this.updatedMinimumZoom = true;
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const [_, ...restSteps] = this.config.zoomSteps;
      this.config.zoomSteps = [minimumZoom, ...restSteps];
    }
    if (!this.updatedMinimumZoom && minimumZoom < this.config.zoomSteps[0]) {
      this.updatedMinimumZoom = true;
      this.config.zoomSteps = [minimumZoom, ...this.config.zoomSteps];
    }
  }

  private getStagePanningPlugin() {
    return this.instance.getPlugin<WeaveStagePanningPlugin>('stagePanning');
  }

  minimumZoom(): number {
    if (!this.enabled) {
      return -1;
    }

    const mainLayer = this.instance.getMainLayer();

    if (!mainLayer) {
      return -1;
    }

    if (mainLayer.getChildren().length === 0) {
      return this.config.zoomSteps[this.defaultStep];
    }

    const stage = this.instance.getStage();

    const box = mainLayer.getClientRect({
      relativeTo: stage,
      skipStroke: true,
    });
    const stageBox = {
      width: stage.width(),
      height: stage.height(),
    };

    const availableScreenWidth =
      stageBox.width - 2 * this.config.fitToScreen.padding;
    const availableScreenHeight =
      stageBox.height - 2 * this.config.fitToScreen.padding;

    const scaleX = availableScreenWidth / box.width;
    const scaleY = availableScreenHeight / box.height;
    const scale = Math.min(scaleX, scaleY);

    return scale;
  }

  fitToScreen(options?: { overrideZoom: boolean }): void {
    const finalOptions = mergeExceptArrays(
      {
        overrideZoom: true,
      },
      options
    );

    if (!this.enabled) {
      return;
    }

    const stage = this.instance.getStage();
    const mainLayer = this.instance.getMainLayer();

    if (!mainLayer) {
      return;
    }

    const container = stage.container();
    const rect = container.getBoundingClientRect();
    const containerWidth = rect.width;
    const containerHeight = rect.height;

    const centerPoint = {
      x: containerWidth / 2,
      y: containerHeight / 2,
    };

    if (mainLayer?.getChildren().length === 0) {
      stage.position(centerPoint);
      this.setZoom(this.config.zoomSteps[this.defaultStep]);
      return;
    }

    stage.scale({ x: 1, y: 1 });
    stage.position({ x: 0, y: 0 });

    let realNodes = mainLayer.getChildren();
    realNodes = realNodes.filter(
      (node) =>
        (typeof node.getAttrs().visible === 'undefined' ||
          node.getAttrs().visible) &&
        node.getAttrs().name?.indexOf('node') !== -1
    );

    const bounds = getBoundingBox(realNodes, {
      relativeTo: stage,
    });

    if (bounds.width === 0 || bounds.height === 0) {
      stage.position(centerPoint);
      this.setZoom(this.config.zoomSteps[this.defaultStep]);
      return;
    }

    const upscaleScale = stage.getAttr('upscaleScale');
    const stageWidth = stage.width();
    const stageHeight = stage.height();

    // Calculate scale needed to fit content + padding
    let scaleX =
      (stageWidth -
        // diffX -
        (this.config.fitToScreen.padding * 2) / upscaleScale) /
      bounds.width;
    let scaleY =
      (stageHeight -
        // diffY -
        (this.config.fitToScreen.padding * 2) / upscaleScale) /
      bounds.height;

    if (!finalOptions.overrideZoom) {
      scaleX = this.clamp(
        scaleX,
        this.config.zoomSteps[0],
        this.config.zoomSteps[this.config.zoomSteps.length - 1]
      );
      scaleY = this.clamp(
        scaleY,
        this.config.zoomSteps[0],
        this.config.zoomSteps[this.config.zoomSteps.length - 1]
      );
    }

    const scale = Math.min(scaleX, scaleY);

    // Center content in the stage
    const offsetX = bounds.x + bounds.width / 2;
    const offsetY = bounds.y + bounds.height / 2;

    stage.scale({ x: scale, y: scale });

    stage.position({
      x: stageWidth / 2 - offsetX * scale,
      y: stageHeight / 2 - offsetY * scale,
    });

    this.setZoom(scale, false);
  }

  private fitToElements(
    box: { x: number; y: number; width: number; height: number },
    options?: {
      smartZoom?: boolean;
      overrideZoom?: boolean;
      onlyIfNeeded?: boolean;
    }
  ): void {
    const finalOptions = mergeExceptArrays(
      {
        smartZoom: false,
        overrideZoom: true,
        onlyIfNeeded: false,
      },
      options
    );

    const stage = this.instance.getStage();

    const container = stage.container();
    const scale = stage.scale();
    const containerWidth = container.clientWidth;
    const containerHeight = container.clientHeight;

    const visibleStageWidth = containerWidth / scale.x;
    const visibleStageHeight = containerHeight / scale.y;

    const fitsInView =
      box.width + this.config.fitToSelection.padding * 2 <= visibleStageWidth &&
      box.height + this.config.fitToSelection.padding * 2 <= visibleStageHeight;

    const selectionCenter = {
      x: box.x + box.width / 2,
      y: box.y + box.height / 2,
    };

    if (finalOptions.smartZoom && fitsInView) {
      const stagePosition = stage.position();
      const fitPadding = this.config.fitToSelection.padding;
      const alreadyInView =
        box.x - fitPadding >= -stagePosition.x / scale.x &&
        box.y - fitPadding >= -stagePosition.y / scale.y &&
        box.x + box.width + fitPadding <=
          (containerWidth - stagePosition.x) / scale.x &&
        box.y + box.height + fitPadding <=
          (containerHeight - stagePosition.y) / scale.y;

      if (finalOptions.onlyIfNeeded && alreadyInView) {
        return;
      }

      // ✅ Only pan to center selection, keeping current scale
      const newPosition = {
        x: containerWidth / 2 - selectionCenter.x * scale.x,
        y: containerHeight / 2 - selectionCenter.y * scale.y,
      };

      stage.position(newPosition);
      return;
    }

    this.setZoom(1, false);
    stage.setAttrs({ x: 0, y: 0 });

    const upscaleScale = stage.getAttr('upscaleScale');
    const stageBox = {
      width: stage.width(),
      height: stage.height(),
    };

    const availableScreenWidth =
      stageBox.width - (2 * this.config.fitToSelection.padding) / upscaleScale;
    const availableScreenHeight =
      stageBox.height - (2 * this.config.fitToSelection.padding) / upscaleScale;

    let scaleX = availableScreenWidth / box.width;
    let scaleY = availableScreenHeight / box.height;

    if (!finalOptions.overrideZoom) {
      scaleX = this.clamp(
        scaleX,
        this.config.zoomSteps[0],
        this.config.zoomSteps[this.config.zoomSteps.length - 1]
      );
      scaleY = this.clamp(
        scaleY,
        this.config.zoomSteps[0],
        this.config.zoomSteps[this.config.zoomSteps.length - 1]
      );
    }

    const finalScale = Math.min(scaleX, scaleY);

    stage.scale({ x: finalScale, y: finalScale });

    const selectionCenterX = box.x + box.width / 2;
    const selectionCenterY = box.y + box.height / 2;

    const canvasCenterX = stage.width() / (2 * finalScale);
    const canvasCenterY = stage.height() / (2 * finalScale);

    const stageX = (canvasCenterX - selectionCenterX) * finalScale;
    const stageY = (canvasCenterY - selectionCenterY) * finalScale;

    stage.position({ x: stageX, y: stageY });

    this.setZoom(finalScale, false);
  }

  fitToNodes(
    nodes: string[],
    options?: {
      smartZoom?: boolean;
      overrideZoom?: boolean;
      onlyIfNeeded?: boolean;
    }
  ): void {
    const finalOptions = mergeExceptArrays(
      {
        smartZoom: false,
        overrideZoom: true,
        onlyIfNeeded: false,
      },
      options
    );

    if (!this.enabled) {
      return;
    }

    const stage = this.instance.getStage();

    if (nodes.length === 0) {
      return;
    }

    const nodesInstances = nodes
      .map((nodeId) => this.instance.getStage().findOne(`#${nodeId}`))
      .filter((node): node is Konva.Node => node !== null);

    const box = getBoundingBox(nodesInstances, {
      relativeTo: stage,
    });

    if (box.width === 0 || box.height === 0) {
      return;
    }

    this.fitToElements(box, finalOptions);
  }

  fitToSelection(options?: {
    smartZoom?: boolean;
    overrideZoom?: boolean;
    onlyIfNeeded?: boolean;
  }): void {
    const finalOptions = mergeExceptArrays(
      {
        smartZoom: false,
        overrideZoom: true,
        onlyIfNeeded: false,
      },
      options
    );

    if (!this.enabled) {
      return;
    }

    const stage = this.instance.getStage();

    const selectionPlugin = this.getNodesSelectionPlugin();

    if (!selectionPlugin) {
      return;
    }

    const nodes = selectionPlugin.getTransformer().getNodes();

    if (nodes.length === 0) {
      return;
    }

    const box = getBoundingBox(selectionPlugin.getTransformer().getNodes(), {
      relativeTo: stage,
    });

    if (box.width === 0 || box.height === 0) {
      return;
    }

    this.fitToElements(box, finalOptions);
  }

  fitToArea(
    area: BoundingBox,
    options?: {
      smartZoom?: boolean;
      overrideZoom?: boolean;
      onlyIfNeeded?: boolean;
    }
  ): void {
    const finalOptions = mergeExceptArrays(
      {
        smartZoom: false,
        overrideZoom: true,
        onlyIfNeeded: false,
      },
      options
    );

    if (!this.enabled) {
      return;
    }

    if (area.width === 0 || area.height === 0) {
      return;
    }

    this.fitToElements(area, finalOptions);
  }

  enable(): void {
    this.enabled = true;
  }

  disable(): void {
    this.enabled = false;
  }

  getDistance(p1: Konva.Vector2d, p2: Konva.Vector2d) {
    return Math.hypot(p2.x - p1.x, p2.y - p1.y);
  }

  getCenter(p1: Konva.Vector2d, p2: Konva.Vector2d) {
    return {
      x: (p1.x + p2.x) / 2,
      y: (p1.y + p2.y) / 2,
    };
  }

  private initEvents() {
    const stage = this.instance.getStage();

    let lastCenter: Konva.Vector2d | null = null;
    let lastDist = 0;

    stage.getContent().addEventListener(
      'touchstart',
      (e) => {
        e.preventDefault();

        if (e.touches.length === 2) {
          e.preventDefault();
          e.stopPropagation();

          this.pinching = true;
          beginStageMotion(stage, 'pinching', this.config.performance);

          const touch1 = e.touches[0];
          const touch2 = e.touches[1];

          const p1 = {
            x: touch1.clientX,
            y: touch1.clientY,
          };
          const p2 = {
            x: touch2.clientX,
            y: touch2.clientY,
          };

          if (!lastCenter) {
            lastCenter = this.getCenter(p1, p2);
            return;
          }
        }
      },
      { passive: false, signal: this.instance.getEventsController().signal }
    );

    stage.getContent().addEventListener(
      'touchmove',
      (e) => {
        e.preventDefault();

        if (e.touches.length === 2) {
          e.preventDefault();
          e.stopPropagation();

          this.getContextMenuPlugin()?.cancelLongPressTimer();

          const touch1 = e.touches[0];
          const touch2 = e.touches[1];

          const p1 = {
            x: touch1.clientX,
            y: touch1.clientY,
          };
          const p2 = {
            x: touch2.clientX,
            y: touch2.clientY,
          };

          if (!lastCenter) {
            lastCenter = this.getCenter(p1, p2);
            return;
          }
          const newCenter = this.getCenter(p1, p2);

          const dist = this.getDistance(p1, p2);

          if (!lastDist) {
            lastDist = dist;
          }

          const pointTo = {
            x: (newCenter.x - stage.x()) / stage.scaleX(),
            y: (newCenter.y - stage.y()) / stage.scaleX(),
          };

          const newScale = Math.max(
            this.config.zoomSteps[0],
            Math.min(
              this.config.zoomSteps[this.config.zoomSteps.length - 1],
              stage.scaleX() * (dist / lastDist)
            )
          );
          beginStageMotion(stage, 'pinching', this.config.performance);
          this.setZoom(newScale, false, newCenter);

          const dx = newCenter.x - lastCenter.x;
          const dy = newCenter.y - lastCenter.y;

          const newPos = {
            x: newCenter.x - pointTo.x * newScale + dx,
            y: newCenter.y - pointTo.y * newScale + dy,
          };

          stage.position(newPos);

          lastDist = dist;
          lastCenter = newCenter;
        }
      },
      { passive: false, signal: this.instance.getEventsController().signal }
    );

    const handleTouchEnd = () => {
      this.pinching = false;
      endStageMotion(stage, 'pinching');
      lastDist = 0;
      lastCenter = null;
    };

    for (const eventName of ['touchend', 'touchcancel']) {
      stage.getContent().addEventListener(eventName, handleTouchEnd, {
        passive: false,
        signal: this.instance.getEventsController().signal,
      });
    }

    let doZoom = false;

    const handleWheelImmediate = (e: WheelEvent) => {
      const isCtrlOrMetaPressed = e.ctrlKey || e.metaKey;
      const performZoom =
        isCtrlOrMetaPressed ||
        (!isCtrlOrMetaPressed && e.ctrlKey && e.deltaMode === 0);

      const mouseX = e.clientX;
      const mouseY = e.clientY;

      let elementUnderMouse = document.elementFromPoint(mouseX, mouseY);
      if (isInShadowDOM(stage.container())) {
        const shadowHost = getTopmostShadowHost(stage.container());
        if (shadowHost) {
          elementUnderMouse = shadowHost.elementFromPoint(mouseX, mouseY);
        }
      }

      if (
        !this.enabled ||
        !performZoom ||
        this.instance.getClosestParentWithWeaveId(elementUnderMouse) !==
          stage.container()
      ) {
        doZoom = false;
        return;
      }

      e.preventDefault();

      doZoom = true;
    };

    window.addEventListener('wheel', handleWheelImmediate, {
      signal: this.instance.getEventsController().signal,
      passive: false,
    });

    // Zoom with mouse wheel + ctrl / cmd
    const handleWheel = (e: WheelEvent) => {
      if (!doZoom) {
        return;
      }

      this.zoomInertiaType = WEAVE_STAGE_ZOOM_TYPE.MOUSE_WHEEL;
      this.isTrackpad = Math.abs(e.deltaY) < 15 && e.deltaMode === 0;

      // every wheel event adds its own amount, in proportion to how far the
      // wheel moved, so a fast or long movement zooms more than a short one
      const impulse = Math.max(
        -WHEEL_IMPULSE_LIMIT,
        Math.min(
          WHEEL_IMPULSE_LIMIT,
          this.normalizeWheelDelta(e) / WHEEL_NOTCH_DELTA
        )
      );

      if (!this.config.zoomInertia.enabled) {
        this.queueDirectZoom(impulse);
        return;
      }

      const maxVelocity = MAX_SCALE_CHANGE_PER_TICK / this.getInertiaStep();
      this.zoomVelocity = Math.max(
        -maxVelocity,
        Math.min(maxVelocity, this.zoomVelocity + impulse)
      );

      if (!this.zooming) {
        this.zooming = true;
        beginStageMotion(
          this.instance.getStage(),
          'zooming',
          this.config.performance
        );
        requestAnimationFrame(this.zoomTick.bind(this));
      }
    };

    window.addEventListener('wheel', handleWheel, {
      signal: this.instance.getEventsController().signal,
      passive: true,
    });
  }

  private normalizeWheelDelta(e: WheelEvent): number {
    if (e.deltaMode === 1) {
      return e.deltaY * WHEEL_LINE_HEIGHT_PX;
    }
    if (e.deltaMode === 2) {
      return e.deltaY * WHEEL_PAGE_HEIGHT_PX;
    }
    return e.deltaY;
  }

  // Without inertia the zoom stops with the wheel. Each wheel event still zooms
  // as much as it would with inertia once the glide has finished, and the
  // events of one frame are applied together.
  private queueDirectZoom(impulse: number) {
    this.pendingImpulse += impulse;

    if (this.pendingZoomFrame !== undefined) {
      return;
    }

    this.pendingZoomFrame = requestAnimationFrame(() => {
      this.pendingZoomFrame = undefined;

      const impulseToApply = this.pendingImpulse;
      this.pendingImpulse = 0;

      const stage = this.instance.getStage();
      const pointer = stage.getPointerPosition();
      if (!pointer || impulseToApply === 0) {
        return;
      }

      const glide = 1 / Math.max(0.01, 1 - this.config.zoomInertia.friction);
      const change = Math.max(
        -MAX_DIRECT_SCALE_CHANGE,
        Math.min(
          MAX_DIRECT_SCALE_CHANGE,
          impulseToApply * this.getInertiaStep() * glide
        )
      );

      const zoomSteps = this.config.zoomSteps;
      const newScale = Math.max(
        zoomSteps[0],
        Math.min(zoomSteps.at(-1) ?? 1, stage.scaleX() * (1 - change))
      );

      this.setZoom(newScale, false, pointer);
    });
  }

  private getInertiaStep(): number {
    if (this.zoomInertiaType !== WEAVE_STAGE_ZOOM_TYPE.MOUSE_WHEEL) {
      return 1;
    }

    return this.isTrackpad
      ? this.config.zoomInertia.trackpadStep
      : this.config.zoomInertia.mouseWheelStep;
  }

  getInertiaScale() {
    const stage = this.instance.getStage();

    const step = this.getInertiaStep();

    const oldScale = stage.scaleX();
    let newScale = oldScale * (1 - this.zoomVelocity * step);
    newScale = Math.max(
      this.config.zoomSteps[0],
      Math.min(
        this.config.zoomSteps[this.config.zoomSteps.length - 1],
        newScale
      )
    );

    return newScale;
  }

  zoomTick() {
    if (Math.abs(this.zoomVelocity) < 0.001) {
      this.zooming = false;
      endStageMotion(this.instance.getStage(), 'zooming');
      return;
    }

    let pointer: Konva.Vector2d | null = null;
    if (this.zoomInertiaType === WEAVE_STAGE_ZOOM_TYPE.MOUSE_WHEEL) {
      const stage = this.instance.getStage();
      pointer = stage.getPointerPosition();
    }

    if (!pointer) {
      this.zooming = false;
      this.zoomVelocity = 0;
      endStageMotion(this.instance.getStage(), 'zooming');
      return;
    }

    beginStageMotion(
      this.instance.getStage(),
      'zooming',
      this.config.performance
    );
    this.setZoom(this.getInertiaScale(), false, pointer);
    this.zoomVelocity *= this.config.zoomInertia.friction;

    requestAnimationFrame(this.zoomTick.bind(this));
  }

  isPinching(): boolean {
    return this.pinching;
  }

  getStageGridPlugin() {
    const gridPlugin =
      this.instance.getPlugin<WeaveStageGridPlugin>('stageGrid');
    return gridPlugin;
  }

  getNodesSelectionPlugin() {
    const selectionPlugin =
      this.instance.getPlugin<WeaveNodesSelectionPlugin>('nodesSelection');
    return selectionPlugin;
  }

  getContextMenuPlugin() {
    const contextMenuPlugin =
      this.instance.getPlugin<WeaveContextMenuPlugin>('contextMenu');
    return contextMenuPlugin;
  }

  getZoomSteps() {
    return this.config.zoomSteps;
  }

  private clamp(value: number, min: number, max: number): number {
    return Math.min(Math.max(value, min), max);
  }
}
