// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import Konva from 'konva';
import { WeavePlugin } from '@/plugins/plugin';
import {
  STAGE_MINIMAP_DEFAULT_CONFIG,
  STAGE_MINIMAP_REFRESH_MS,
  STAGE_MINIMAP_RETRY_MS,
  WEAVE_STAGE_MINIMAP_KEY,
} from './constants';
import type {
  WeaveStageMinimapPluginConfig,
  WeaveStageMinimapPluginParams,
} from './types';
import { mergeExceptArrays } from '@/utils/utils';
import { isStageMoving } from '@/utils/stage-motion';
import {
  fitTransform,
  isMapDimension,
  toMap,
  unionBoxes,
  type Box,
  type MapSize,
  type MapTransform,
} from './geometry';
import { renderMinimapPicture, type MinimapPicture } from './render';
import { setupMinimapNavigation } from './navigation';

type Minimap = {
  element: HTMLElement;
  createdElement: boolean;
  stage: Konva.Stage;
  layer: Konva.Layer;
  picture: Konva.Image;
  outline: Konva.Rect;
  controller: AbortController;
  navigation: ReturnType<typeof setupMinimapNavigation>;
};

const STAGE_VIEW_EVENTS = [
  'xChange',
  'yChange',
  'scaleXChange',
  'scaleYChange',
  'widthChange',
  'heightChange',
]
  .map((event) => `${event}.weaveMinimap`)
  .join(' ');

export class WeaveStageMinimapPlugin extends WeavePlugin {
  getLayerName = undefined;
  initLayer = undefined;
  private readonly config: WeaveStageMinimapPluginConfig;
  private minimap: Minimap | undefined;
  private attached = false;
  private content: MinimapPicture | undefined;
  private dirty = false;
  private lastDraw = -Infinity;
  private drawTimer: ReturnType<typeof setTimeout> | undefined;
  private viewFrame: number | undefined;
  private heldTransform: MapTransform | undefined;
  private readonly pointers = new Set<number>();

  constructor(params: WeaveStageMinimapPluginParams) {
    super();

    this.config = mergeExceptArrays(
      STAGE_MINIMAP_DEFAULT_CONFIG,
      params.config
    );
  }

  getName(): string {
    return WEAVE_STAGE_MINIMAP_KEY;
  }

  onInit(): void {
    if (this.instance.isServerSide() || this.attached) return;

    this.attached = true;
    this.instance.addEventListener('onRender', this.handleContentChange);
    this.instance.addEventListener(
      'onAsyncElementChange',
      this.handleContentChange
    );
    // aborted when the instance is destroyed or switches room
    this.instance
      .getEventsController()
      .signal.addEventListener('abort', this.cleanup, { once: true });

    this.setup();
  }

  onRender(): void {
    if (this.attached) this.setup();
  }

  enable(): void {
    this.enabled = true;

    if (!this.minimap) return;

    this.minimap.element.style.display = '';
    this.handleViewChange();
    this.handleContentChange();
  }

  disable(): void {
    this.enabled = false;

    clearTimeout(this.drawTimer);
    this.drawTimer = undefined;

    if (this.minimap) {
      this.minimap.element.style.display = 'none';
    }
  }

  /**
   * Changes the size of the map and redraws it. Without a `height` the map
   * follows the aspect ratio of the stage. Sizes that are not finite and
   * positive are ignored.
   */
  setSize(width: number, height?: number): void {
    if (
      !isMapDimension(width) ||
      (height !== undefined && !isMapDimension(height))
    ) {
      return;
    }

    this.config.width = width;
    this.config.height = height;

    if (!this.minimap) return;

    this.resize();
    this.placeView();
    this.dirty = true;

    if (!this.enabled) return;

    this.draw();
    this.minimap?.layer.draw();
  }

  private readonly handleContentChange = () => {
    this.setup();
    this.dirty = true;
    this.scheduleDraw();
  };

  private setup() {
    if (this.minimap || !this.attached) return;

    const container: HTMLElement | undefined = this.config.getContainer();
    if (!container || !this.instance.getMainLayer()) return;

    let element = document.getElementById(this.config.id);
    const createdElement = !element;

    if (!element) {
      element = document.createElement('div');
      element.id = this.config.id;
      container.appendChild(element);
    }

    const stage = new Konva.Stage({
      id: 'minimap',
      container: element as HTMLDivElement,
      width: this.config.width,
      height: this.config.width,
    });
    const layer = new Konva.Layer({ listening: false });
    stage.add(layer);

    const picture = new Konva.Image({
      id: 'minimapStageImage',
      image: undefined,
      visible: false,
    });
    const outline = new Konva.Rect({
      ...this.config.style.viewportReference,
      id: 'minimapViewportReference',
    });
    layer.add(picture, outline);

    if (!this.enabled) {
      element.style.display = 'none';
    }

    const controller = new AbortController();
    this.watchPointers(controller.signal);
    const navigation = setupMinimapNavigation(element, this.instance, {
      signal: controller.signal,
      isEnabled: () => this.enabled,
      getTransform: () => this.getTransform(),
      getView: () => this.getView(),
      getMapSize: () => stage.size(),
      hold: (transform) => {
        this.heldTransform = transform;
        this.handleViewChange();
      },
    });

    this.minimap = {
      element,
      createdElement,
      stage,
      layer,
      picture,
      outline,
      controller,
      navigation,
    };

    this.instance.getStage().on(STAGE_VIEW_EVENTS, this.handleViewChange);

    this.resize();
    this.placeView();
    this.dirty = true;
    this.scheduleDraw();
  }

  // a pointer held down on the board means it is being worked on
  private watchPointers(signal: AbortSignal) {
    const container = this.instance.getStage().container();
    const release = (event: PointerEvent) =>
      this.pointers.delete(event.pointerId);

    container.addEventListener(
      'pointerdown',
      (event) => this.pointers.add(event.pointerId),
      { capture: true, signal }
    );
    window.addEventListener('pointerup', release, { capture: true, signal });
    window.addEventListener('pointercancel', release, {
      capture: true,
      signal,
    });
    window.addEventListener('blur', () => this.pointers.clear(), { signal });
  }

  private isBoardStill(): boolean {
    return (
      this.pointers.size === 0 &&
      !this.heldTransform &&
      !Konva.isDragging() &&
      !isStageMoving(this.instance.getStage())
    );
  }

  private scheduleDraw(delay?: number) {
    if (!this.enabled || !this.minimap || this.drawTimer !== undefined) return;

    this.drawTimer = setTimeout(() => {
      this.drawTimer = undefined;

      if (!this.dirty) return;

      if (!this.isBoardStill()) {
        this.scheduleDraw(STAGE_MINIMAP_RETRY_MS);
        return;
      }

      this.draw();
    }, delay ?? Math.max(0, this.lastDraw + STAGE_MINIMAP_REFRESH_MS - performance.now()));
  }

  private draw() {
    const { minimap } = this;
    if (!minimap) return;

    this.dirty = false;
    this.lastDraw = performance.now();

    try {
      this.content = renderMinimapPicture(
        this.instance,
        minimap.stage.size(),
        this.config.fitToContentPadding,
        window.devicePixelRatio || 1
      );
    } catch (error) {
      this.getLogger().error({ error }, 'Could not draw the minimap');
      return;
    }

    minimap.picture.image(this.content?.canvas);
    minimap.picture.visible(!!this.content);
    this.placeView();
  }

  // the visible area of the board, in board coordinates
  private getView(): Box {
    const stage = this.instance.getStage();
    const scaleX = stage.scaleX() || 1;
    const scaleY = stage.scaleY() || 1;

    return {
      x: -stage.x() / scaleX,
      y: -stage.y() / scaleY,
      width: stage.width() / scaleX,
      height: stage.height() / scaleY,
    };
  }

  private getTransform(): MapTransform {
    if (this.heldTransform) return this.heldTransform;

    const view = this.getView();

    return fitTransform(
      this.content ? unionBoxes(this.content.box, view) : view,
      this.minimap!.stage.size(),
      this.config.fitToContentPadding
    );
  }

  private readonly handleViewChange = () => {
    if (this.viewFrame !== undefined) return;

    this.viewFrame = requestAnimationFrame(() => {
      this.viewFrame = undefined;

      if (!this.minimap || !this.enabled) return;

      if (this.resize()) {
        this.dirty = true;
        this.scheduleDraw();
      }
      this.placeView();
    });
  };

  // the configured size, or the aspect ratio of the board view without a height
  private getMapSize(): MapSize {
    const board = this.instance.getStage();
    const ratio =
      board.width() > 0 && board.height() > 0
        ? board.height() / board.width()
        : 9 / 16;
    const width = Math.max(1, this.config.width);
    const height = isMapDimension(this.config.height)
      ? this.config.height
      : Math.round(width * ratio);

    return { width, height: Math.max(1, height) };
  }

  private resize(): boolean {
    const { element, stage, layer, navigation } = this.minimap!;
    const { width, height } = this.getMapSize();
    // Konva reads it only once, when it is loaded
    const pixelRatio = window.devicePixelRatio || 1;

    if (
      stage.width() === width &&
      stage.height() === height &&
      layer.getCanvas().getPixelRatio() === pixelRatio &&
      element.style.width &&
      element.style.height
    ) {
      return false;
    }

    // the transform held by a press belongs to the old size
    navigation.cancel();

    element.style.width = `${width}px`;
    element.style.height = `${height}px`;
    layer.getCanvas().setPixelRatio(pixelRatio);
    stage.size({ width, height });

    return true;
  }

  private placeView() {
    const { minimap, content } = this;
    if (!minimap) return;

    const transform = this.getTransform();

    if (content) {
      minimap.picture.setAttrs(toMap(content.box, transform));
    }
    minimap.outline.setAttrs(toMap(this.getView(), transform));
  }

  private readonly cleanup = () => {
    this.instance.removeEventListener('onRender', this.handleContentChange);
    this.instance.removeEventListener(
      'onAsyncElementChange',
      this.handleContentChange
    );

    clearTimeout(this.drawTimer);
    this.drawTimer = undefined;
    if (this.viewFrame !== undefined) {
      cancelAnimationFrame(this.viewFrame);
      this.viewFrame = undefined;
    }

    if (this.minimap) {
      const { element, createdElement, stage, controller } = this.minimap;
      controller.abort();
      // on switch room the board stage may already be destroyed
      this.instance.getStage()?.off('.weaveMinimap');
      stage.destroy();
      if (createdElement) element.remove();
      this.minimap = undefined;
    }

    this.content = undefined;
    this.heldTransform = undefined;
    this.pointers.clear();
    this.dirty = false;
    this.lastDraw = -Infinity;
    this.attached = false;
  };
}
