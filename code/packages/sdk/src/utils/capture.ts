// SPDX-FileCopyrightText: 2026 INDUSTRIA DE DISEÑO TEXTIL S.A. (INDITEX S.A.)
//
// SPDX-License-Identifier: Apache-2.0

import type Konva from 'konva';
import type { Weave } from '@/weave';
import type { WeaveCaptureOptions, WeaveNode } from '@/nodes/node';

/**
 * Lays out the given nodes and their descendants as at 100% zoom, so that what
 * is captured does not depend on the zoom of the user. Returns how to undo it;
 * capture, or clone, and call it without yielding in between.
 */
export const prepareForCapture = (
  instance: Weave,
  roots: Konva.Node[],
  options?: WeaveCaptureOptions
): (() => void) => {
  const restores: (() => void)[] = [];

  const visit = (node: Konva.Node) => {
    const nodeType = node.getAttrs?.().nodeType;
    const restore = nodeType
      ? instance.getNodeHandler<WeaveNode>(nodeType)?.prepareForCapture?.(node, options)
      : undefined;
    if (restore) {
      restores.push(restore);
    }

    (node as Konva.Container).getChildren?.().forEach(visit);
  };

  roots.forEach(visit);

  return () => {
    restores.reverse().forEach((restore) => restore());
    restores.length = 0;
  };
};
