// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import Konva from 'konva';
import { WeavePlugin } from '@/plugins/plugin';
import { WEAVE_FULL_RESOLUTION_LAYER_ATTR } from '@/constants';
import {
  WEAVE_STAGE_RULERS_DEFAULT_STYLE,
  WEAVE_STAGE_RULERS_PLUGIN_KEY,
} from '@/plugins/stage-rulers/constants';
import type { WeaveStageRulersPlugin } from '@/plugins/stage-rulers/stage-rulers';
import { getTickStep } from '@/plugins/stage-rulers/ticks';
import {
  WEAVE_GRID_DEFAULT_CONFIG,
  WEAVE_GRID_DEFAULT_STYLES,
  WEAVE_GRID_LAYER_ID,
  WEAVE_GRID_SPACING_MODES,
  WEAVE_GRID_TYPES,
  WEAVE_STAGE_GRID_PLUGIN_KEY,
} from './constants';
import { drawGrid, type WeaveStageGridTileCache } from './draw';
import type {
  WeaveStageGridChangeEvent,
  WeaveStageGridDotType,
  WeaveStageGridPluginConfig,
  WeaveStageGridPluginParams,
  WeaveStageGridSpacingMode,
  WeaveStageGridStyle,
  WeaveStageGridTheme,
  WeaveStageGridType,
} from './types';

const defined = <T extends object>(values: T): Partial<T> =>
  Object.fromEntries(
    Object.entries(values).filter(([, value]) => value !== undefined)
  ) as Partial<T>;

const isValidSize = (size: number) => Number.isFinite(size) && size > 0;

/**
 * Draws a grid of lines, dots or crosses behind the board.
 *
 * @see https://inditextech.github.io/weavejs/latest/sdk/api-reference/plugins/stage-grid/
 */
export class WeaveStageGridPlugin extends WeavePlugin {
  // only what the app set, the rest follows the theme and the type
  private overrides: Partial<WeaveStageGridPluginConfig>;
  private config!: WeaveStageGridPluginConfig;
  private shape: Konva.Shape | null = null;
  private readonly tileCache: WeaveStageGridTileCache = {};
  private warnedMissingLayer = false;

  constructor(params?: Partial<WeaveStageGridPluginParams>) {
    super();

    this.overrides = defined(
      (params?.config ?? {}) as Partial<WeaveStageGridPluginConfig>
    );
    if (!isValidSize(this.overrides.gridSize ?? 1)) {
      delete this.overrides.gridSize;
    }
    this.resolveConfig();
  }

  getName(): string {
    return WEAVE_STAGE_GRID_PLUGIN_KEY;
  }

  getLayerName(): string {
    return WEAVE_GRID_LAYER_ID;
  }

  onInit(): void {
    if (this.instance.isServerSide()) return;

    this.shape = new Konva.Shape({
      listening: false,
      perfectDrawEnabled: false,
      visible: this.enabled,
      sceneFunc: (context, shape) => this.paint(context._context, shape),
    });

    // the layer comes from the room data, it can be created again
    this.instance.addEventListener('onStateChange', () => this.attach());

    this.attach();
  }

  getLayer(): Konva.Layer | undefined {
    const stage = this.instance.getStage();
    return stage.findOne(`#${WEAVE_GRID_LAYER_ID}`) as Konva.Layer | undefined;
  }

  /**
   * Returns the distance between grid lines for a zoom level in `adaptive`
   * mode: the grid size, doubled or halved to stay on screen between the grid
   * size and twice the grid size.
   *
   * @param scale - The zoom level.
   * @returns The distance in board units.
   */
  getAdaptiveSpacing(scale: number): number {
    const size = this.config.gridSize;

    let spacing = size;
    while (spacing * scale < size) {
      spacing *= 2;
    }
    while (spacing * scale > size * 2 && spacing > size / 16) {
      spacing /= 2;
    }

    return spacing;
  }

  /**
   * @deprecated Lines and dots share one spacing, use `getAdaptiveSpacing`.
   */
  getShapeAdaptiveSpacing(_baseSpacing: number, scale: number): number {
    return this.getAdaptiveSpacing(scale);
  }

  /**
   * Returns the distance between grid lines at the current zoom.
   *
   * @returns The distance in board units.
   */
  getSpacing(): number {
    return this.getLevels(this.instance.getStage()).spacing;
  }

  /** Redraws the grid. It also redraws by itself when the stage moves. */
  renderGrid(): void {
    if (!this.shape) return;

    this.attach();
    this.shape.getLayer()?.batchDraw();
  }

  onRender(): void {
    this.renderGrid();
  }

  enable(options?: { silent?: boolean }): void {
    this.setEnabled(true, options?.silent);
  }

  disable(options?: { silent?: boolean }): void {
    this.setEnabled(false, options?.silent);
  }

  /** Enables the grid when it is disabled and disables it otherwise. */
  toggle(): void {
    this.setEnabled(!this.enabled);
  }

  getType(): WeaveStageGridType {
    return this.config.type;
  }

  setType(type: WeaveStageGridType): void {
    this.set('type', type);
  }

  getDotsType(): WeaveStageGridDotType {
    return this.config.gridDotType;
  }

  setDotsType(type: WeaveStageGridDotType): void {
    this.set('gridDotType', type);
  }

  getTheme(): WeaveStageGridTheme {
    return this.config.theme;
  }

  setTheme(theme: WeaveStageGridTheme): void {
    this.set('theme', theme);
  }

  getSpacingMode(): WeaveStageGridSpacingMode {
    return this.config.spacingMode;
  }

  setSpacingMode(mode: WeaveStageGridSpacingMode): void {
    this.set('spacingMode', mode);
  }

  getGridSize(): number {
    return this.config.gridSize;
  }

  /**
   * Changes the grid size. Values that are not positive are ignored.
   *
   * @param size - The new size in board units.
   */
  setGridSize(size: number): void {
    if (!isValidSize(size)) return;
    this.set('gridSize', size);
  }

  /**
   * Changes some values of the style. They stay when the theme or type change.
   *
   * @param style - The values to change. The others keep their value.
   */
  setStyle(style: Partial<WeaveStageGridStyle>): void {
    Object.assign(this.overrides, defined(style));
    this.apply();
  }

  /**
   * Returns the style the grid is drawn with.
   *
   * @returns A copy of the style.
   */
  getStyle(): WeaveStageGridStyle {
    const {
      gridColor,
      gridMajorColor,
      gridOriginColor,
      gridMajorRatio,
      gridStroke,
      gridDotRadius,
      gridDotRectSize,
      gridCrossSize,
    } = this.config;

    return {
      gridColor,
      gridMajorColor,
      gridOriginColor,
      gridMajorRatio,
      gridStroke,
      gridDotRadius,
      gridDotRectSize,
      gridCrossSize,
    };
  }

  private set<K extends keyof WeaveStageGridPluginConfig>(
    key: K,
    value: WeaveStageGridPluginConfig[K]
  ): void {
    if (this.config[key] === value) return;

    this.overrides[key] = value;
    this.apply();
  }

  private setEnabled(enabled: boolean, silent?: boolean): void {
    if (this.enabled === enabled) return;

    this.enabled = enabled;
    this.shape?.visible(enabled);
    this.renderGrid();
    if (!silent) this.notify();
  }

  private apply(): void {
    this.resolveConfig();
    this.renderGrid();
    this.notify();
  }

  private resolveConfig(): void {
    const theme = this.overrides.theme ?? WEAVE_GRID_DEFAULT_CONFIG.theme;
    const type = this.overrides.type ?? WEAVE_GRID_DEFAULT_CONFIG.type;
    const styles = WEAVE_GRID_DEFAULT_STYLES[theme];

    this.config = {
      ...WEAVE_GRID_DEFAULT_CONFIG,
      ...(type === WEAVE_GRID_TYPES.LINES ? styles.lines : styles.points),
      ...this.overrides,
    };
  }

  private notify(): void {
    if (!this.shape) return;

    const event: WeaveStageGridChangeEvent = {
      enabled: this.enabled,
      type: this.config.type,
      dotType: this.config.gridDotType,
      theme: this.config.theme,
      spacingMode: this.config.spacingMode,
      gridSize: this.config.gridSize,
    };
    this.instance.emitEvent<WeaveStageGridChangeEvent>(
      'onStageGridChange',
      event
    );
  }

  private attach(): void {
    if (!this.shape) return;

    const layer = this.getLayer();
    if (!layer) {
      if (!this.warnedMissingLayer) {
        this.warnedMissingLayer = true;
        this.getLogger().warn(
          `The room data has no [${WEAVE_GRID_LAYER_ID}] layer, the grid is not drawn`
        );
      }
      return;
    }

    if (this.shape.getLayer() === layer) return;

    layer.listening(false);
    // cheap to draw, so it stays sharp while the stage moves
    layer.setAttr(WEAVE_FULL_RESOLUTION_LAYER_ATTR, true);
    layer.add(this.shape);
    layer.batchDraw();
  }

  private getLevels(stage: Konva.Stage): {
    spacing: number;
    majorEvery: number;
    fade: number;
  } {
    const scale = stage.scaleX();

    if (this.config.spacingMode === WEAVE_GRID_SPACING_MODES.RULERS) {
      const rulers = this.instance.getPlugin<WeaveStageRulersPlugin>(
        WEAVE_STAGE_RULERS_PLUGIN_KEY
      );
      const minSpacing =
        rulers?.getStyle().labels.minSpacing ??
        WEAVE_STAGE_RULERS_DEFAULT_STYLE.labels.minSpacing;
      const ticks = getTickStep(
        scale,
        minSpacing / (stage.getAttr('upscaleScale') || 1)
      );

      if (ticks) {
        return {
          spacing: ticks.step / ticks.divisions,
          majorEvery: ticks.divisions,
          fade: 0,
        };
      }
    }

    const size = this.config.gridSize;
    const spacing = this.getAdaptiveSpacing(scale);
    // 0 when the finer level is half the grid size on screen, 1 when it is
    // about to become the grid
    const fade =
      spacing / 2 >= size / 16
        ? Math.min(Math.max((spacing * scale) / size - 1, 0), 1)
        : 0;

    return { spacing, majorEvery: this.config.gridMajorEvery, fade };
  }

  private paint(context: CanvasRenderingContext2D, shape: Konva.Shape): void {
    const stage = this.instance.getStage();
    const layer = shape.getLayer();
    if (!layer) return;

    drawGrid(
      context,
      {
        width: stage.width(),
        height: stage.height(),
        x: stage.x(),
        y: stage.y(),
        scaleX: stage.scaleX(),
        scaleY: stage.scaleY(),
        pixelRatio: layer.getCanvas().getPixelRatio(),
        type: this.config.type,
        dotType: this.config.gridDotType,
        style: this.getStyle(),
        ...this.getLevels(stage),
      },
      this.tileCache
    );
  }
}
