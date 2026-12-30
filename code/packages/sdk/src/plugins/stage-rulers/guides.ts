// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type Konva from 'konva';
import { nanoid } from 'nanoid';
import type { Weave } from '@/weave';
import { GUIDE_TOOL_ACTION_NAME } from '@/actions/guide-tool/constants';
import type { WeaveGuideToolAction } from '@/actions/guide-tool/guide-tool';
import { WEAVE_FRAME_NODE_TYPE } from '@/nodes/frame/constants';
import {
  GUIDE_KIND,
  GUIDE_ORIENTATION,
  WEAVE_NODES_SNAPPING_PLUGIN_KEY,
} from '@/plugins/nodes-snapping/constants';
import type { WeaveNodesSnappingPlugin } from '@/plugins/nodes-snapping/nodes-snapping';
import type { Guide } from '@/plugins/nodes-snapping/types';
import { roundNumber } from '@/plugins/nodes-snapping/utils';
import { WEAVE_NODES_SELECTION_KEY } from '@/plugins/nodes-selection/constants';
import type { WeaveNodesSelectionPlugin } from '@/plugins/nodes-selection/nodes-selection';
import type { WeaveStageRulersPin, WeaveStageRulersTag } from './draw';
import type {
  WeaveStageRulersAxis,
  WeaveStageRulersFormatLabel,
  WeaveStageRulersStyle,
} from './types';

export const GUIDE_NODE_NAME = 'custom-snap-guide';

type PlacedValue = {
  axis: WeaveStageRulersAxis;
  value: number;
  frameValue: number | null;
};

// a vertical guide is a position on the x axis, the top ruler
const axisOf = (orientation: Guide['orientation']): WeaveStageRulersAxis =>
  orientation === GUIDE_ORIENTATION.VERTICAL ? 'x' : 'y';

/**
 * The guide features of the rulers. They need the nodes snapping plugin and the
 * guide tool, which are read when used so they can be registered in any order.
 */
export class WeaveStageRulersGuides {
  private readonly shown = new Set<string>();
  private dragged: PlacedValue | null = null;
  private warned = false;

  constructor(
    private readonly instance: Weave,
    private readonly linkVisibility: boolean,
    private readonly formatLabel: WeaveStageRulersFormatLabel
  ) {}

  private getSnapping(): WeaveNodesSnappingPlugin | undefined {
    return this.instance.getPlugin<WeaveNodesSnappingPlugin>(
      WEAVE_NODES_SNAPPING_PLUGIN_KEY
    );
  }

  private getManager() {
    return this.getSnapping()?.getGuidesManager();
  }

  private getTool(): WeaveGuideToolAction | undefined {
    return this.instance.getActionsHandlers()[GUIDE_TOOL_ACTION_NAME] as
      | WeaveGuideToolAction
      | undefined;
  }

  isAvailable(): boolean {
    return !!this.getManager() && !!this.getTool();
  }

  private getContainerIds(): string[] {
    const mainLayerId = this.instance.getMainLayer()?.id();
    const frames = this.instance
      .getStage()
      .find('.containerCapable')
      .filter((node) => node.getAttr('isContainerPrincipal'))
      .map((node) => node.id());

    return mainLayerId ? [mainLayerId, ...frames] : frames;
  }

  /** Attaches to the guides manager and shows the guides not shown yet. */
  activate(isOverRuler: () => boolean): void {
    const manager = this.getManager();
    if (!manager || !this.getTool()) return;

    manager.setDeleteOnDrop(() => {
      this.dragged = null;
      return isOverRuler();
    });
    manager.setDuplicateOnAltDrag(true);

    if (!this.linkVisibility) return;

    for (const containerId of this.getContainerIds()) {
      // only once: the application can still hide one afterwards
      if (this.shown.has(containerId)) continue;
      this.shown.add(containerId);
      manager.setCustomGuidesVisible(containerId, true);
    }
  }

  deactivate(): void {
    const manager = this.getManager();
    this.dragged = null;
    if (!manager) return;

    manager.setDeleteOnDrop(null);
    manager.setDuplicateOnAltDrag(false);

    if (!this.linkVisibility) return;

    for (const containerId of new Set([
      ...this.shown,
      ...this.getContainerIds(),
    ])) {
      manager.setCustomGuidesVisible(containerId, false);
    }
    this.shown.clear();
  }

  getPins(style: WeaveStageRulersStyle): WeaveStageRulersPin[] {
    const snapping = this.getSnapping();
    const manager = this.getManager();
    if (!snapping || !manager || !this.getTool()) return [];

    const containerIds = Object.entries(manager.getAllCustomGuidesVisible())
      .filter(([, visible]) => visible)
      .map(([containerId]) => containerId);
    const selected = manager.getSelectedGuide()?.guideId;

    const snapped = new Set(
      snapping.getSnappedGuides().map((guide) => guide.guideId)
    );

    return snapping.getPointSnapGuides({ containerIds }).map((guide) => {
      const axis = axisOf(guide.orientation);

      if (guide.kind === GUIDE_KIND.CUSTOM && snapped.has(guide.guideId)) {
        const own = style.pins.custom.snapped;
        const { snap, selected: fallback } = snapping.config.style.custom;
        const inherited = snap ?? fallback;

        return {
          axis,
          value: guide.value,
          color: own.color ?? inherited.stroke,
          opacity: own.opacity ?? inherited.opacity,
          lit: true,
        };
      }

      const state = guide.guideId === selected ? 'selected' : 'default';
      const own = style.pins[guide.kind][state];
      const inherited = snapping.config.style[guide.kind][state];

      return {
        axis,
        value: guide.value,
        color: own.color ?? inherited.stroke,
        opacity: own.opacity ?? inherited.opacity,
      };
    });
  }

  /** The tag of the guide being created or dragged, if any. */
  getTag(style: WeaveStageRulersStyle): WeaveStageRulersTag | null {
    const snapping = this.getSnapping();
    const placed = this.getTool()?.getPlacingGuide();
    const current = placed
      ? { ...placed, axis: axisOf(placed.orientation) }
      : this.dragged;

    if (!snapping || !current) return null;

    const { axis, value, frameValue } = current;
    const { text, background } = snapping.config.targetDistanceStyle.distance;
    const frame =
      frameValue === null
        ? ''
        : ` (frame ${this.formatLabel(frameValue, axis)})`;

    return {
      axis,
      value,
      text: `${this.formatLabel(value, axis)}${frame}`,
      style: {
        background:
          style.tag.background ?? snapping.config.style.custom.default.stroke,
        color: style.tag.color ?? String(text.fill),
        fontFamily: style.tag.fontFamily ?? String(text.fontFamily),
        fontSize: style.tag.fontSize ?? Number(text.fontSize),
        radius: style.tag.radius ?? Number(background.cornerRadius),
        padding: style.tag.padding,
      },
    };
  }

  isDragging(): boolean {
    return !!this.dragged;
  }

  /** Follows a guide node while the user drags it. */
  onDragMove(node: Konva.Node): void {
    const guide = node.getAttr('guide') as Guide;
    const axis = axisOf(guide.orientation);
    const points = (node as Konva.Line).points();
    const value = roundNumber(
      axis === 'x' ? points[0] + node.x() : points[1] + node.y()
    );
    const origin = this.getFrameRect(guide.containerId);

    this.dragged = {
      axis,
      value,
      frameValue: origin ? roundNumber(value - origin[axis]) : null,
    };
  }

  onDragEnd(): void {
    this.dragged = null;
  }

  private getFrameRect(containerId: string) {
    if (containerId === this.instance.getMainLayer()?.id()) return null;

    const stage = this.instance.getStage();

    return (
      stage.findOne(`#${containerId}`)?.getClientRect({ relativeTo: stage }) ??
      null
    );
  }

  /** Starts creating a guide parallel to the ruler it is dragged from. */
  startDrag(axis: WeaveStageRulersAxis): void {
    const previous = this.instance.getActiveAction();

    this.instance.triggerAction(GUIDE_TOOL_ACTION_NAME, {
      orientation:
        axis === 'x'
          ? GUIDE_ORIENTATION.HORIZONTAL
          : GUIDE_ORIENTATION.VERTICAL,
      returnTo: previous === GUIDE_TOOL_ACTION_NAME ? undefined : previous,
    });
  }

  isPlacing(): boolean {
    return !!this.getTool()?.getPlacingGuide();
  }

  commit(): void {
    this.getTool()?.commit();
    this.warnWithoutPersistence();
  }

  cancel(): void {
    this.getTool()?.discard();
  }

  // the only selected node, when it is a frame that is not rotated
  private getSelectedFrame(): Konva.Node | undefined {
    const nodes = this.instance
      .getPlugin<WeaveNodesSelectionPlugin>(WEAVE_NODES_SELECTION_KEY)
      ?.getSelectedNodes();
    const [node] = nodes ?? [];

    return nodes?.length === 1 &&
      node.getAttr('nodeType') === WEAVE_FRAME_NODE_TYPE &&
      node.getAbsoluteRotation() === 0
      ? node
      : undefined;
  }

  /**
   * Creates a guide perpendicular to a ruler at a canvas position: in the
   * selected frame when the position is within it, otherwise on the canvas.
   */
  createAt(axis: WeaveStageRulersAxis, position: number): void {
    const manager = this.getManager();
    let containerId = this.instance.getMainLayer()?.id();
    if (!manager || !containerId) return;

    let value = position;
    const frame = this.getSelectedFrame();

    if (frame) {
      const rect = frame.getClientRect({
        relativeTo: this.instance.getStage(),
      });
      const size = axis === 'x' ? rect.width : rect.height;
      if (position >= rect[axis] && position <= rect[axis] + size) {
        containerId = frame.id();
        value = position - rect[axis];
      }
    }

    manager.saveCustomGuide({
      guideId: nanoid(10),
      orientation:
        axis === 'x'
          ? GUIDE_ORIENTATION.VERTICAL
          : GUIDE_ORIENTATION.HORIZONTAL,
      value: roundNumber(value),
      kind: GUIDE_KIND.CUSTOM,
      containerId,
      persist: true,
    });
    manager.setCustomGuidesVisible(containerId, true);
    manager.renderAllVisibleCustomGuides();
    this.warnWithoutPersistence();
  }

  private warnWithoutPersistence(): void {
    if (this.warned || this.getSnapping()?.config.persistence.enabled) return;

    this.warned = true;
    this.instance
      .getChildLogger('stage-rulers')
      .warn(
        'Guides will not be saved: persistence is disabled in the nodes snapping plugin'
      );
  }
}
