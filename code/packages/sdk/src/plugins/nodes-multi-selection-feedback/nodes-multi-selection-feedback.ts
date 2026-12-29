// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import Konva from 'konva';
import { WeavePlugin } from '@/plugins/plugin';
import {
  WEAVE_NODES_MULTI_SELECTION_FEEDBACK_PLUGIN_DEFAULT_CONFIG,
  WEAVE_NODES_MULTI_SELECTION_FEEDBACK_PLUGIN_KEY,
  WEAVE_NODES_MULTI_SELECTION_FEEDBACK_PLUGIN_LAYER_ID,
} from './constants';
import { mergeExceptArrays } from '@/utils/utils';
import type {
  WeaveNodesMultiSelectionFeedbackConfig,
  WeaveNodesMultiSelectionFeedbackPluginParams,
} from './types';

export class WeaveNodesMultiSelectionFeedbackPlugin extends WeavePlugin {
  private readonly config!: WeaveNodesMultiSelectionFeedbackConfig;
  protected selectedHalos!: Record<string, Konva.Rect>;
  private haloNodes!: Record<string, Konva.Node>;

  onRender: undefined;

  constructor(params?: WeaveNodesMultiSelectionFeedbackPluginParams) {
    super();

    this.config = mergeExceptArrays(
      WEAVE_NODES_MULTI_SELECTION_FEEDBACK_PLUGIN_DEFAULT_CONFIG,
      params?.config ?? {}
    );

    this.initialize();
  }

  initialize(): void {
    this.selectedHalos = {};
    this.haloNodes = {};
  }

  onInit(): void {
    this.instance.addEventListener(
      'onNodeRenderedUpdated',
      (node: Konva.Node) => this.updateHalosOf(node)
    );
  }

  // the halos of a node and of everything inside it
  private updateHalosOf(updated: Konva.Node): void {
    for (const node of Object.values(this.haloNodes)) {
      let current: Konva.Node | null = node;
      while (current && current !== updated) {
        current = current.getParent();
      }
      if (current) this.updateSelectionHalo(node);
    }
  }

  getName(): string {
    return WEAVE_NODES_MULTI_SELECTION_FEEDBACK_PLUGIN_KEY;
  }

  getLayerName(): string {
    return WEAVE_NODES_MULTI_SELECTION_FEEDBACK_PLUGIN_LAYER_ID;
  }

  initLayer(): void {
    const stage = this.instance.getStage();

    const findLayer = stage.findOne(`#${this.getLayerName()}`);

    if (!findLayer) {
      const layer = new Konva.Layer({ id: this.getLayerName() });
      stage.add(layer);
    }
  }

  getSelectedHalos() {
    return this.selectedHalos;
  }

  cleanupSelectedHalos() {
    const keys = Object.keys(this.selectedHalos);
    keys.forEach((key) => {
      this.selectedHalos[key].destroy();
      delete this.selectedHalos[key];
    });
    this.haloNodes = {};
  }

  // in stage coordinates, so it holds inside groups and frames
  private getNodeInfo(node: Konva.Node) {
    const stage = node.getStage();
    if (!stage) return null;

    // Konva clones do not retain the node's custom bounds methods.
    const localBox = node.getClientRect({ skipTransform: true });
    const transform = node.getAbsoluteTransform(stage);
    const { rotation, scaleX, scaleY, skewX, skewY } = transform.decompose();

    return {
      ...transform.point({ x: localBox.x, y: localBox.y }),
      width: localBox.width,
      height: localBox.height,
      rotation,
      scaleX,
      scaleY,
      skewX,
      skewY,
    };
  }

  createSelectionHalo(node: Konva.Node): void {
    const nodeId: string = node.getAttrs().id ?? '';

    if (this.selectedHalos[nodeId]) {
      return;
    }

    const info = this.getNodeInfo(node);

    if (info) {
      this.selectedHalos[nodeId] = new Konva.Rect({
        id: `${nodeId}-selection-halo`,
        name: 'selection-halo',
        ...info,
        stroke: this.config.style.stroke,
        strokeWidth: this.config.style.strokeWidth,
        fill: this.config.style.fill,
        strokeScaleEnabled: false,
        draggable: false,
        listening: false,
      });

      this.instance.getSelectionLayer()?.add(this.selectedHalos[nodeId]);
      this.selectedHalos[nodeId].moveToBottom();
      this.haloNodes[nodeId] = node;
    }
  }

  destroySelectionHalo(node: Konva.Node): void {
    const nodeId: string = node.getAttrs().id ?? '';
    if (this.selectedHalos[nodeId]) {
      this.selectedHalos[nodeId].destroy();
      delete this.selectedHalos[nodeId];
      delete this.haloNodes[nodeId];
    }
  }

  updateSelectionHalo(node: Konva.Node): void {
    const nodeId: string = node.getAttrs().id ?? '';

    if (!this.selectedHalos[nodeId]) {
      return;
    }

    const info = this.getNodeInfo(node);

    if (info) {
      const selectionLayer = this.instance.getSelectionLayer();

      if (!selectionLayer) return;

      const groupHalo = selectionLayer.findOne(
        `#${node.getAttrs().id}-selection-halo`
      );

      groupHalo?.setAttrs(info);
    }
  }

  showSelectionHalo(node: Konva.Node): void {
    const selectionLayer = this.instance.getSelectionLayer();

    if (selectionLayer) {
      const groupHalo = selectionLayer.findOne(
        `#${node.getAttrs().id}-selection-halo`
      );
      if (groupHalo) {
        groupHalo.show();
      }
    }
  }

  hideSelectionHalo(node: Konva.Node): void {
    const selectionLayer = this.instance.getSelectionLayer();

    if (selectionLayer) {
      const groupHalo = selectionLayer.findOne(
        `#${node.getAttrs().id}-selection-halo`
      );
      if (groupHalo) {
        groupHalo.hide();
      }
    }
  }

  private getLayer() {
    const stage = this.instance.getStage();
    return stage.findOne(`#${this.getLayerName()}`) as Konva.Layer | undefined;
  }

  enable(): void {
    this.getLayer()?.show();
    this.enabled = true;
  }

  disable(): void {
    this.getLayer()?.hide();
    this.enabled = false;
  }
}
