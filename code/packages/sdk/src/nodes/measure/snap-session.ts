// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import Konva from 'konva';
import type { Weave } from '@/weave';
import type { WeaveNodesSnappingPlugin } from '@/plugins/nodes-snapping/nodes-snapping';
import { WEAVE_NODES_SNAPPING_PLUGIN_KEY } from '@/plugins/nodes-snapping/constants';
import type { WeavePointSnapGuide } from '@/plugins/nodes-snapping/types';
import { containerOverCursor, getVisibleNodesInViewport } from '@/utils/utils';
import { resolveMeasurePoint } from './snapping';
import { outwardOrientation } from './geometry';
import type { WeaveMeasureInteractionConfig } from './types';
import { WEAVE_MEASURE_SNAP_MARKER_NAME } from './constants';

type Point = Konva.Vector2d;

export type WeaveMeasureSnapOptions = {
  anchor?: Point;
  shift?: boolean;
  bypass?: boolean;
};

type Candidates = {
  view: string;
  nodes: Konva.Node[];
  corners: Point[];
  guides: WeavePointSnapGuide[];
};

/**
 * Snapping for one gesture (creating a measure or dragging an endpoint). All
 * points are in stage coordinates. Candidates are collected once and again when
 * the view moves.
 */
export class WeaveMeasureSnapSession {
  private candidates: Candidates | undefined;
  private marker: Konva.Rect | undefined;
  private guidesShown = false;

  constructor(
    private readonly instance: Weave,
    private readonly config: WeaveMeasureInteractionConfig,
    private readonly excludeId?: string,
    private readonly markerColor: string = '#FF3366'
  ) {}

  resolve(pointer: Point, options: WeaveMeasureSnapOptions = {}): Point {
    const { anchor, shift, bypass } = options;
    const enabled = this.config.snapping.enabled;
    const candidates = enabled ? this.getCandidates() : undefined;
    const scale = this.instance.getStage().scaleX();

    const result = resolveMeasurePoint({
      pointer,
      anchor,
      corners: candidates?.corners ?? [],
      guides: candidates
        ? [...candidates.guides, ...this.getContainerGuides(pointer)]
        : [],
      tolerance: this.config.snapping.tolerance / scale,
      lock: shift,
      bypass,
    });

    const snapped = result.corner !== undefined || result.guides.length > 0;
    this.showMarker(snapped ? result.point : undefined);
    this.showGuides(result.guides);

    return result.point;
  }

  /**
   * Which way to move a measure so it does not cover the node whose side it
   * measures, or `undefined` when it measures none.
   */
  getOutwardOrientation(from: Point, to: Point): 1 | -1 | undefined {
    for (const node of this.candidates?.nodes ?? []) {
      const orientation = outwardOrientation(from, to, node.getSnapPoints());
      if (orientation !== undefined) {
        return orientation;
      }
    }
    return undefined;
  }

  clear(): void {
    this.showMarker(undefined);
    this.showGuides([]);
    this.candidates = undefined;
  }

  private getSnappingPlugin(): WeaveNodesSnappingPlugin | undefined {
    const plugin = this.instance.getPlugin<WeaveNodesSnappingPlugin>(
      WEAVE_NODES_SNAPPING_PLUGIN_KEY
    );
    return plugin?.isEnabled() ? plugin : undefined;
  }

  private getCandidates(): Candidates | undefined {
    const mainLayer = this.instance.getMainLayer();
    if (!mainLayer) {
      return undefined;
    }

    const stage = this.instance.getStage();
    const view = `${stage.scaleX()}:${stage.x()}:${stage.y()}`;
    if (this.candidates?.view === view) {
      return this.candidates;
    }

    const nodes = getVisibleNodesInViewport(stage, mainLayer).filter(
      (node) => node.id() !== this.excludeId
    );

    this.candidates = {
      view,
      nodes,
      corners: nodes.flatMap((node) => node.getSnapPoints()),
      guides: this.getSnappingPlugin()?.getPointSnapGuides({ nodes }) ?? [],
    };

    return this.candidates;
  }

  private getContainerGuides(pointer: Point): WeavePointSnapGuide[] {
    const plugin = this.getSnappingPlugin();
    if (!plugin) {
      return [];
    }

    const mainLayerId = this.instance.getMainLayer()?.id() ?? 'mainLayer';
    const frame = containerOverCursor(this.instance, [], pointer);

    return plugin.getPointSnapGuides({
      containerIds: frame ? [mainLayerId, frame.id()] : [mainLayerId],
    });
  }

  private showMarker(point: Point | undefined): void {
    if (!point) {
      this.marker?.destroy();
      this.marker = undefined;
      return;
    }

    if (!this.marker) {
      this.marker = new Konva.Rect({
        name: WEAVE_MEASURE_SNAP_MARKER_NAME,
        width: 8,
        height: 8,
        offsetX: 4,
        offsetY: 4,
        stroke: this.markerColor,
        strokeWidth: 1.5,
        listening: false,
      });
      this.instance.getUtilityLayer()?.add(this.marker);
    }

    const scale = this.instance.getStage().scaleX();
    this.marker.setAttrs({
      x: point.x,
      y: point.y,
      scaleX: 1 / scale,
      scaleY: 1 / scale,
    });
    this.marker.moveToTop();
  }

  private showGuides(guides: WeavePointSnapGuide[]): void {
    if (guides.length === 0 && !this.guidesShown) {
      return;
    }
    this.getSnappingPlugin()?.showPointSnapGuides(guides);
    this.guidesShown = guides.length > 0;
  }
}
