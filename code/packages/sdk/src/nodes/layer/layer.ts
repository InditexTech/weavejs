// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import Konva from 'konva';
import {
  type WeaveElementAttributes,
  type WeaveElementInstance,
  type WeaveStateElement,
} from '@inditextech/weave-types';
import { WeaveNode } from '../node';
import {
  WEAVE_LAYER_NODE_DEFAULT_CONFIG,
  WEAVE_LAYER_NODE_TYPE,
} from './constants';
import type { WeaveLayerNodeParams, WeaveLayerNodeProperties } from './types';
import { mergeExceptArrays } from '@/utils/utils';
import { enableViewportCulling } from '@/utils/viewport-culling';

export class WeaveLayerNode extends WeaveNode {
  protected nodeType: string = WEAVE_LAYER_NODE_TYPE;
  protected config: WeaveLayerNodeProperties;
  initialize = undefined;

  constructor(params?: WeaveLayerNodeParams) {
    super();

    this.config = mergeExceptArrays(
      WEAVE_LAYER_NODE_DEFAULT_CONFIG,
      params?.config ?? {}
    );
  }

  onRender(props: WeaveElementAttributes): WeaveElementInstance {
    const layer = new Konva.Layer({
      ...props,
    });

    layer.canMoveToContainer = function (): boolean {
      return true;
    };

    if (!this.instance.isServerSide()) {
      enableViewportCulling(
        layer,
        () => this.instance.getStage(),
        () => this.config.performance.viewportCulling
      );
    }

    return layer;
  }

  onUpdate(
    nodeInstance: WeaveElementInstance,
    nextProps: WeaveElementAttributes
  ): void {
    nodeInstance.setAttrs({
      ...nextProps,
    });
  }

  serialize(instance: WeaveElementInstance): WeaveStateElement {
    const attrs = instance.getAttrs();

    const childrenMapped: WeaveStateElement[] = [];
    const children: WeaveElementInstance[] = [
      ...(instance as Konva.Group).getChildren(),
    ];
    for (const node of children) {
      const handler = this.instance.getNodeHandler<WeaveNode>(
        node.getAttr('nodeType')
      );
      if (!handler) {
        continue;
      }
      childrenMapped.push(handler.serialize(node));
    }

    const cleanedAttrs = { ...attrs };
    delete cleanedAttrs.mutexLocked;
    delete cleanedAttrs.mutexUserId;
    delete cleanedAttrs.draggable;
    delete cleanedAttrs.overridesMouseControl;
    delete cleanedAttrs.dragBoundFunc;
    delete cleanedAttrs.listening;
    delete cleanedAttrs.previousListening;

    return {
      key: attrs.id ?? '',
      type: attrs.nodeType,
      props: {
        ...cleanedAttrs,
        id: attrs.id ?? '',
        nodeType: attrs.nodeType,
        children: childrenMapped,
      },
    };
  }
}
