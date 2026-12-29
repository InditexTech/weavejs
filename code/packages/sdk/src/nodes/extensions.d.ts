// SPDX-FileCopyrightText: 2025 2025 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import 'konva';
import type Konva from 'konva';
import 'konva/lib/Node';

declare module 'konva/lib/Node' {
  interface Node {
    getTransformerProperties(): WeaveNodeTransformerProperties;
    getExportClientRect(
      config?:
        | {
            skipTransform?: boolean;
            skipShadow?: boolean;
            skipStroke?: boolean;
            relativeTo?: Container;
          }
        | undefined
    ): {
      x: number;
      y: number;
      width: number;
      height: number;
    };
    getRealClientRect(
      config?:
        | {
            skipTransform?: boolean;
            skipShadow?: boolean;
            skipStroke?: boolean;
            relativeTo?: Container;
          }
        | undefined
    ): {
      x: number;
      y: number;
      width: number;
      height: number;
    };
    updatePosition(position: Vector2d): void;
    triggerCrop(): void;
    closeCrop(type: WeaveImageCropEndType): void;
    resetCrop(): void;
    flipHorizontal(): void;
    flipVertical(): void;
    dblClick(): void;
    click(payload: { wasSelected: boolean; ctrlOrMetaPressed: boolean }): void;
    allowedAnchors(): string[];
    isSelectable(): boolean;
    handleMouseover(e: KonvaEventObject): void;
    handleMouseout(e: KonvaEventObject): void;
    handleSelectNode(): void;
    handleDeselectNode(): void;
    defineMousePointer(): string;
    canBeHovered(): boolean;
    canDrag(): boolean;
    canMoveToContainer(node: Konva.Node): boolean;
    getSnapPoints(): Vector2d[];
    getNodeAnchors(): WeaveConnectorAnchor[];
    lockMutex(user: WeaveUser): void;
    releaseMutex(): void;
    getNodeMinSize(): { width: number; height: number };
  }
  interface Layer {
    canMoveToContainer(node: Konva.Node): boolean;
  }
}

declare module 'konva/lib/Stage' {
  interface Stage {
    _mode: string;
    _allowActions: string[];
    _allowSelectNodeTypes: string[];
    _allowSelection: boolean;
    mode(mode?: WeaveStageMode): string;
    allowActions(actions?: string[]): string[];
    allowSelectNodes(nodeTypes?: string[]): string[];
    allowSelection(allowSelection?: boolean): boolean;
    isFocused(): boolean;
    handleMouseover(e: KonvaEventObject): void;
    handleMouseout(e: KonvaEventObject): void;
  }
}
